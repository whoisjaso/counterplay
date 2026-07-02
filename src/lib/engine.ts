import type { SearchResult } from "./types";

const ENGINE_URL = "/engine/stockfish-18-lite-single.js";

/**
 * Thin promise wrapper around the Stockfish UCI worker.
 * All commands are serialized — one search at a time.
 */
export class Engine {
  private worker: Worker;
  private chain: Promise<unknown> = Promise.resolve();

  private constructor(worker: Worker) {
    this.worker = worker;
  }

  static async create(): Promise<Engine> {
    const worker = new Worker(ENGINE_URL);
    const engine = new Engine(worker);
    await engine.exchange("uci", (l) => l === "uciok");
    await engine.exchange("isready", (l) => l === "readyok");
    return engine;
  }

  /** Send a command and collect lines until `done` matches. */
  private exchange(cmd: string, done: (line: string) => boolean): Promise<string[]> {
    const run = () =>
      new Promise<string[]>((resolve) => {
        const lines: string[] = [];
        const onMessage = (e: MessageEvent) => {
          const line = typeof e.data === "string" ? e.data : "";
          lines.push(line);
          if (done(line)) {
            this.worker.removeEventListener("message", onMessage);
            resolve(lines);
          }
        };
        this.worker.addEventListener("message", onMessage);
        this.worker.postMessage(cmd);
      });
    const p = this.chain.then(run);
    this.chain = p.catch(() => {});
    return p;
  }

  /** Fire-and-forget command (no reply expected). */
  private send(cmd: string): void {
    this.chain = this.chain.then(() => this.worker.postMessage(cmd));
  }

  async newGame(): Promise<void> {
    this.send("ucinewgame");
    await this.exchange("isready", (l) => l === "readyok");
  }

  /** 0 (weakest) … 20 (full strength). */
  setSkill(level: number): void {
    this.send(`setoption name Skill Level value ${Math.max(0, Math.min(20, level))}`);
  }

  /** Evaluate a position. Score is from the side-to-move's point of view. */
  async search(fen: string, movetimeMs: number): Promise<SearchResult> {
    let cp: number | null = null;
    let mate: number | null = null;
    let bestUci: string | null = null;
    let bestDepth = -1;

    this.send(`position fen ${fen}`);
    const lines = await this.exchange(`go movetime ${movetimeMs}`, (l) =>
      l.startsWith("bestmove"),
    );

    for (const line of lines) {
      if (line.startsWith("info ")) {
        const depthMatch = line.match(/\bdepth (\d+)/);
        const scoreMatch = line.match(/\bscore (cp|mate) (-?\d+)/);
        if (!depthMatch || !scoreMatch) continue;
        const depth = parseInt(depthMatch[1], 10);
        if (depth < bestDepth) continue;
        bestDepth = depth;
        if (scoreMatch[1] === "cp") {
          cp = parseInt(scoreMatch[2], 10);
          mate = null;
        } else {
          mate = parseInt(scoreMatch[2], 10);
          cp = null;
        }
      } else if (line.startsWith("bestmove")) {
        const m = line.match(/^bestmove (\S+)/);
        bestUci = m && m[1] !== "(none)" ? m[1] : null;
      }
    }
    return { cp, mate, bestUci };
  }

  dispose(): void {
    try {
      this.worker.postMessage("quit");
    } catch {
      // worker already gone
    }
    this.worker.terminate();
  }
}
