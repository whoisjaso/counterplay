import { Chess } from "chess.js";
import { Engine } from "./engine";
import { detectFrameLoss, detectPatterns, moveFacts } from "./patterns";
import type {
  GameAnalysis,
  KeyMoment,
  Layer1,
  MoveAnalysis,
  PatternCount,
  PatternId,
  SearchResult,
} from "./types";

const MATE_CP = 10000;

/** Convert a side-to-move POV search result to a White-POV centipawn number. */
function toWhiteCp(result: SearchResult, sideToMove: "w" | "b"): number {
  const sign = sideToMove === "w" ? 1 : -1;
  if (result.mate !== null) {
    const mag = MATE_CP - Math.min(Math.abs(result.mate), 100) * 10;
    return sign * (result.mate > 0 ? mag : -mag);
  }
  return sign * (result.cp ?? 0);
}

function toWhiteMate(result: SearchResult, sideToMove: "w" | "b"): number | null {
  if (result.mate === null) return null;
  return sideToMove === "w" ? result.mate : -result.mate;
}

/** Lichess-style win percentage from a White-POV centipawn eval. */
export function winPercent(cp: number): number {
  const clamped = Math.max(-1500, Math.min(1500, cp));
  return 50 + 50 * (2 / (1 + Math.exp(-0.00368208 * clamped)) - 1);
}

function classify(cpl: number, playedBest: boolean): Layer1 {
  if (playedBest || cpl <= 15) return "best";
  if (cpl <= 45) return "excellent";
  if (cpl <= 90) return "good";
  if (cpl <= 160) return "inaccuracy";
  if (cpl <= 320) return "mistake";
  return "blunder";
}

function moveAccuracy(wpBefore: number, wpAfter: number): number {
  const drop = Math.max(0, wpBefore - wpAfter);
  return Math.max(0, Math.min(100, 103.1668 * Math.exp(-0.04354 * drop) - 3.1669));
}

export interface AnalyzeOptions {
  movetimeMs?: number;
  onProgress?: (done: number, total: number, label: string) => void;
  signal?: { cancelled: boolean };
}

export async function analyzeGame(
  pgn: string,
  engine: Engine,
  opts: AnalyzeOptions = {},
): Promise<GameAnalysis> {
  const movetime = opts.movetimeMs ?? 260;

  const game = new Chess();
  game.loadPgn(pgn); // throws on invalid PGN
  const history = game.history({ verbose: true });
  if (history.length === 0) throw new Error("This PGN contains no moves.");
  const headers = game.getHeaders();

  // One evaluation per unique position: N moves -> N+1 positions.
  const fens = [history[0].before, ...history.map((m) => m.after)];
  const total = fens.length;
  const results: SearchResult[] = new Array(total);

  await engine.newGame();
  engine.setSkill(20);

  for (let i = 0; i < total; i++) {
    if (opts.signal?.cancelled) throw new Error("cancelled");
    const probe = new Chess(fens[i]);
    if (probe.isCheckmate()) {
      // Side to move is mated.
      results[i] = { cp: null, mate: -1, bestUci: null };
    } else if (probe.isGameOver()) {
      results[i] = { cp: 0, mate: null, bestUci: null };
    } else {
      results[i] = await engine.search(fens[i], movetime);
    }
    opts.onProgress?.(
      i + 1,
      total,
      i === 0 ? "opening" : history[i - 1].san,
    );
  }

  const moves: MoveAnalysis[] = [];
  let accSumW = 0;
  let accCountW = 0;
  let accSumB = 0;
  let accCountB = 0;

  for (let i = 0; i < history.length; i++) {
    const h = history[i];
    const stmBefore = h.color;
    const stmAfter = stmBefore === "w" ? "b" : "w";
    const before = results[i];
    const after = results[i + 1];

    const evalBefore = toWhiteCp(before, stmBefore);
    const evalAfter = toWhiteCp(after, stmAfter);
    const moverSign = h.color === "w" ? 1 : -1;
    const cpl = Math.max(
      0,
      Math.min(2000, evalBefore * moverSign - evalAfter * moverSign),
    );

    const bestUci = before.bestUci ?? h.from + h.to;
    let bestSan = h.san;
    try {
      const probe = new Chess(h.before);
      const bm = probe.move({
        from: bestUci.slice(0, 2),
        to: bestUci.slice(2, 4),
        promotion: (bestUci[4] as "q" | "r" | "b" | "n" | undefined) ?? "q",
      });
      bestSan = bm.san;
    } catch {
      // keep played SAN as fallback
    }

    const playedBest = bestUci === h.from + h.to + (h.promotion ?? "");
    const label = classify(cpl, playedBest);

    const partial = {
      ply: i + 1,
      moveNumber: Math.floor(i / 2) + 1,
      color: h.color,
      san: h.san,
      from: h.from,
      to: h.to,
      piece: h.piece,
      captured: h.captured,
      fenBefore: h.before,
      fenAfter: h.after,
      evalBefore,
      evalAfter,
      mateBefore: toWhiteMate(before, stmBefore),
      mateAfter: toWhiteMate(after, stmAfter),
      bestUci,
      bestSan,
      cpl,
      label,
    };

    const facts = moveFacts({ ...partial, bestUci, bestSan });
    const patterns: PatternId[] = playedBest ? [] : detectPatterns(partial, facts);

    moves.push({
      ...partial,
      patterns,
      forcing: facts.isCapture || facts.givesCheck || facts.threatCreated,
      responding: facts.wasAttacked && !facts.isCapture && !facts.givesCheck,
      priority: facts.priority,
      requiredPriority: facts.requiredPriority,
    });

    // accuracy from the mover's perspective
    const wpBefore =
      h.color === "w" ? winPercent(evalBefore) : 100 - winPercent(evalBefore);
    const wpAfter =
      h.color === "w" ? winPercent(evalAfter) : 100 - winPercent(evalAfter);
    const acc = moveAccuracy(wpBefore, wpAfter);
    if (h.color === "w") {
      accSumW += acc;
      accCountW++;
    } else {
      accSumB += acc;
      accCountB++;
    }
  }

  detectFrameLoss(moves);

  // Frame control: initiative share per side.
  const frameControl = { w: 50, b: 50 };
  for (const color of ["w", "b"] as const) {
    const own = moves.filter((m) => m.color === color);
    if (own.length === 0) continue;
    const forcing = own.filter((m) => m.forcing).length;
    const reacting = own.filter((m) => m.responding).length;
    frameControl[color] = Math.round(
      Math.max(0, Math.min(100, 50 + (50 * (forcing - reacting)) / own.length)),
    );
  }

  // Key moments: worst three swings plus the best forcing find.
  const mistakes = [...moves]
    .filter((m) => m.cpl >= 110)
    .sort((a, b) => b.cpl - a.cpl)
    .slice(0, 3)
    .map((m): KeyMoment => ({ ply: m.ply, kind: "mistake" }));
  const bright = [...moves]
    .filter((m) => m.label === "best" && m.forcing && m.cpl <= 10)
    .sort((a, b) => Math.abs(b.evalAfter) - Math.abs(a.evalAfter))
    .slice(0, 1)
    .map((m): KeyMoment => ({ ply: m.ply, kind: "bright" }));
  const keyMoments = [...mistakes, ...bright].sort((a, b) => a.ply - b.ply);

  const patternCounts = {
    w: countPatterns(moves, "w"),
    b: countPatterns(moves, "b"),
  };

  return {
    headers,
    moves,
    accuracy: {
      w: accCountW ? Math.round((accSumW / accCountW) * 10) / 10 : 100,
      b: accCountB ? Math.round((accSumB / accCountB) * 10) / 10 : 100,
    },
    frameControl,
    keyMoments,
    patternCounts,
  };
}

function countPatterns(moves: MoveAnalysis[], color: "w" | "b"): PatternCount[] {
  const map = new Map<PatternId, number>();
  for (const m of moves) {
    if (m.color !== color) continue;
    for (const p of m.patterns) map.set(p, (map.get(p) ?? 0) + 1);
  }
  return [...map.entries()]
    .map(([id, count]) => ({ id, count }))
    .sort((a, b) => b.count - a.count);
}
