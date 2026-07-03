"use client";

import { Chess, type Square } from "chess.js";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import Avatar from "@/components/Avatar";
import CpBoard from "@/components/CpBoard";
import ParticleLayer, { squareToPct, type Burst } from "@/components/ParticleLayer";
import { banterLine, type BanterEvent } from "@/lib/banter";
import { Engine } from "@/lib/engine";
import { sounds } from "@/lib/sound";
import { THEMES, loadTheme, saveTheme, type BoardTheme } from "@/lib/themes";

interface Persona {
  id: string;
  name: string;
  glyph: string;
  blurb: string;
  skill: number;
  movetime: number;
  strength: string;
  hues: [string, string];
  src?: string;
}

const PERSONAS: Persona[] = [
  { id: "page", name: "The Page", glyph: "♙", blurb: "Just learning the ropes. Blunders happily.", skill: 0, movetime: 120, strength: "~600", hues: ["#5d7a5f", "#28352b"] },
  { id: "squire", name: "The Squire", glyph: "♘", blurb: "Eager, greedy, loves a capture.", skill: 3, movetime: 160, strength: "~900", hues: ["#7a6a4a", "#332c1e"] },
  { id: "knight", name: "The Knight", glyph: "♞", blurb: "Solid basics, occasional tunnel vision.", skill: 7, movetime: 220, strength: "~1250", hues: ["#546587", "#232a3a"] },
  { id: "baron", name: "The Baron", glyph: "♗", blurb: "Patient and positional. Punishes hope chess.", skill: 11, movetime: 300, strength: "~1600", hues: ["#6d5580", "#2c2236"] },
  { id: "duke", name: "The Duke", glyph: "♖", blurb: "Sharp, forcing, controls the frame.", skill: 16, movetime: 380, strength: "~2000", hues: ["#875a54", "#372423"] },
  { id: "crown", name: "The Crown", glyph: "♕", blurb: "Full strength. No mercy, all lessons.", skill: 20, movetime: 500, strength: "2400+", hues: ["#8a6f33", "#3a2e17"], src: "/avatars/queen.png" },
];

const CONFETTI = Array.from({ length: 26 }, (_, i) => ({
  left: `${(i * 37 + 13) % 100}%`,
  delay: `${((i * 53) % 140) / 100}s`,
  dur: `${2 + ((i * 29) % 120) / 100}s`,
  color: ["#c9a96a", "#e3c98f", "#8d7bc4", "#eae0c9"][i % 4],
}));

const GLYPH: Record<string, string> = { p: "♟", n: "♞", b: "♝", r: "♜", q: "♛", k: "♚" };
const VALUE: Record<string, number> = { p: 1, n: 3, b: 3, r: 5, q: 9 };

type PlayerColor = "w" | "b";
interface Outcome {
  kind: "win" | "lose" | "draw";
  title: string;
  sub: string;
}

export default function PlayPage() {
  const router = useRouter();
  const gameRef = useRef(new Chess());
  const engineRef = useRef<Engine | null>(null);
  const [engineReady, setEngineReady] = useState(false);

  const [started, setStarted] = useState(false);
  const [persona, setPersona] = useState<Persona>(PERSONAS[2]);
  const personaRef = useRef(persona);
  personaRef.current = persona;
  const [colorChoice, setColorChoice] = useState<"w" | "b" | "random">("w");
  const [playerColor, setPlayerColor] = useState<PlayerColor>("w");
  const playerColorRef = useRef<PlayerColor>("w");

  const [fen, setFen] = useState(gameRef.current.fen());
  const [lastMove, setLastMove] = useState<{ from: string; to: string } | null>(null);
  const [sans, setSans] = useState<string[]>([]);
  const [captured, setCaptured] = useState<{ byPlayer: string[]; byCoach: string[] }>({
    byPlayer: [],
    byCoach: [],
  });
  const [checkSquare, setCheckSquare] = useState<string | null>(null);
  const [thinking, setThinking] = useState(false);
  const [outcome, setOutcome] = useState<Outcome | null>(null);
  const [muted, setMuted] = useState(false);
  const [bursts, setBursts] = useState<Burst[]>([]);
  const burstId = useRef(0);
  const [theme, setTheme] = useState<BoardTheme>(THEMES[0]);
  const [bubble, setBubble] = useState<string | null>(null);
  const bubbleTimer = useRef<number | null>(null);

  useEffect(() => {
    setTheme(loadTheme());
  }, []);

  const pickTheme = useCallback((t: BoardTheme) => {
    setTheme(t);
    saveTheme(t.id);
  }, []);

  const say = useCallback((event: BanterEvent, chance = 1) => {
    if (Math.random() > chance) return;
    if (bubbleTimer.current !== null) return; // don't interrupt a live bubble
    const line = banterLine(personaRef.current.id, event);
    if (!line) return;
    setBubble(line);
    bubbleTimer.current = window.setTimeout(() => {
      setBubble(null);
      bubbleTimer.current = null;
    }, 2600);
  }, []);

  const spawnBurst = useCallback((square: string, kind: Burst["kind"]) => {
    const { xPct, yPct } = squareToPct(
      square,
      playerColorRef.current === "w" ? "white" : "black",
    );
    const id = ++burstId.current;
    setBursts((b) => [...b, { id, xPct, yPct, kind }]);
    window.setTimeout(() => {
      setBursts((b) => b.filter((x) => x.id !== id));
    }, 900);
  }, []);

  const quickRef = useRef(false);

  useEffect(() => {
    setMuted(sounds.isMuted);
    // restore last opponent; check for quick-play entry
    try {
      const savedPersona = localStorage.getItem("cp:persona");
      const found = PERSONAS.find((p) => p.id === savedPersona);
      if (found) setPersona(found);
      quickRef.current =
        new URLSearchParams(window.location.search).get("quick") === "1";
    } catch {
      // storage unavailable
    }
    let disposed = false;
    Engine.create().then((e) => {
      if (disposed) {
        e.dispose();
        return;
      }
      engineRef.current = e;
      setEngineReady(true);
    });
    return () => {
      disposed = true;
      engineRef.current?.dispose();
      engineRef.current = null;
    };
  }, []);

  const syncBoard = useCallback(() => {
    const g = gameRef.current;
    setFen(g.fen());
    const verbose = g.history({ verbose: true });
    setSans(verbose.map((m) => m.san));
    const last = verbose[verbose.length - 1];
    setLastMove(last ? { from: last.from, to: last.to } : null);

    const byPlayer: string[] = [];
    const byCoach: string[] = [];
    for (const m of verbose) {
      if (!m.captured) continue;
      if (m.color === playerColorRef.current) byPlayer.push(m.captured);
      else byCoach.push(m.captured);
    }
    setCaptured({ byPlayer, byCoach });

    if (g.inCheck()) {
      const turn = g.turn();
      outer: for (const row of g.board()) {
        for (const cell of row) {
          if (cell && cell.type === "k" && cell.color === turn) {
            setCheckSquare(cell.square);
            break outer;
          }
        }
      }
    } else {
      setCheckSquare(null);
    }
  }, []);

  const checkGameOver = useCallback((): boolean => {
    const g = gameRef.current;
    if (!g.isGameOver()) return false;
    let o: Outcome;
    if (g.isCheckmate()) {
      const playerWon = g.turn() !== playerColorRef.current;
      o = playerWon
        ? { kind: "win", title: "Checkmate", sub: "The crown is yours. Royal thinking." }
        : {
            kind: "lose",
            title: "Checkmate",
            sub: "The coach takes this one — and the review will show you exactly where the frame slipped.",
          };
    } else if (g.isStalemate()) {
      o = { kind: "draw", title: "Stalemate", sub: "Nobody wins, everybody learns." };
    } else if (g.isThreefoldRepetition()) {
      o = { kind: "draw", title: "Draw by repetition", sub: "The same question three times is a peace treaty." };
    } else if (g.isInsufficientMaterial()) {
      o = { kind: "draw", title: "Draw", sub: "Not enough firepower left on either side." };
    } else {
      o = { kind: "draw", title: "Draw", sub: "An even fight." };
    }
    setOutcome(o);
    window.setTimeout(() => sounds.play(o.kind), 350);
    return true;
  }, []);

  const engineMove = useCallback(async () => {
    const e = engineRef.current;
    const g = gameRef.current;
    if (!e || g.isGameOver()) return;
    setThinking(true);
    try {
      e.setSkill(personaRef.current.skill);
      const res = await e.search(g.fen(), personaRef.current.movetime);
      if (!res.bestUci) return;
      const mv = g.move({
        from: res.bestUci.slice(0, 2),
        to: res.bestUci.slice(2, 4),
        promotion: (res.bestUci[4] as "q" | "r" | "b" | "n" | undefined) ?? "q",
      });
      sounds.playForMove(mv.san, { captured: !!mv.captured, promotion: !!mv.promotion });
      if (mv.captured) {
        spawnBurst(mv.to, "capture");
        const value = VALUE[mv.captured] ?? 0;
        const playerHungIt = lastPlayerTo.current === mv.to && value >= 3;
        say(playerHungIt ? "punish" : "coachCapture", playerHungIt ? 0.9 : 0.45);
      }
      if (mv.san.includes("+")) say("coachCheck", 0.6);
      syncBoard();
      checkGameOver();
    } finally {
      setThinking(false);
    }
  }, [syncBoard, checkGameOver, spawnBurst, say]);

  const lastPlayerTo = useRef<string | null>(null);

  const getLegalTargets = useCallback(
    (square: string): string[] => {
      const g = gameRef.current;
      if (outcome || thinking) return [];
      if (g.turn() !== playerColorRef.current) return [];
      const piece = g.get(square as Square);
      if (!piece || piece.color !== playerColorRef.current) return [];
      return g.moves({ square: square as Square, verbose: true }).map((m) => m.to);
    },
    [outcome, thinking],
  );

  const onMoveAttempt = useCallback(
    (from: string, to: string): boolean => {
      const g = gameRef.current;
      if (outcome || thinking) return false;
      if (g.turn() !== playerColorRef.current) return false;
      let mv;
      try {
        mv = g.move({ from, to, promotion: "q" });
      } catch {
        return false;
      }
      sounds.playForMove(mv.san, { captured: !!mv.captured, promotion: !!mv.promotion });
      lastPlayerTo.current = mv.to;
      if (mv.captured) {
        spawnBurst(mv.to, "capture");
        say("playerCapture", 0.45);
      }
      if (mv.san.includes("+") && !mv.san.includes("#")) say("playerCheck", 0.6);
      if (mv.san.includes("#")) spawnBurst(mv.to, "royal");
      syncBoard();
      if (!checkGameOver()) void engineMove();
      return true;
    },
    [outcome, thinking, syncBoard, checkGameOver, engineMove, spawnBurst, say],
  );

  const startGame = useCallback(() => {
    const color: PlayerColor =
      colorChoice === "random" ? (Math.random() < 0.5 ? "w" : "b") : colorChoice;
    playerColorRef.current = color;
    setPlayerColor(color);
    gameRef.current = new Chess();
    setOutcome(null);
    setStarted(true);
    try {
      localStorage.setItem("cp:persona", personaRef.current.id);
    } catch {
      // storage unavailable
    }
    sounds.play("start");
    say("greet", 0.9);
    syncBoard();
    if (color === "b") void engineMove();
  }, [colorChoice, syncBoard, engineMove, say]);

  // Quick play: PLAY on the main menu skips the setup screen entirely.
  useEffect(() => {
    if (engineReady && quickRef.current && !started) {
      quickRef.current = false;
      startGame();
    }
  }, [engineReady, started, startGame]);

  // First-time nudge: if no move after 12s, the coach explains the board.
  useEffect(() => {
    if (!started || outcome || sans.length > 0 || thinking) return;
    const t = window.setTimeout(() => {
      if (bubbleTimer.current !== null) return;
      setBubble("Tap any of your pieces — I'll show you every square it can reach.");
      bubbleTimer.current = window.setTimeout(() => {
        setBubble(null);
        bubbleTimer.current = null;
      }, 3400);
    }, 12000);
    return () => window.clearTimeout(t);
  }, [started, outcome, sans.length, thinking]);

  const resign = useCallback(() => {
    if (!outcome && sans.length > 0) {
      setOutcome({
        kind: "lose",
        title: "You resigned",
        sub: "Every resignation is a review waiting to happen.",
      });
      sounds.play("lose");
    }
  }, [outcome, sans.length]);

  const newGame = useCallback(() => {
    setStarted(false);
    setOutcome(null);
    gameRef.current = new Chess();
    setSans([]);
    setLastMove(null);
    setCheckSquare(null);
    setCaptured({ byPlayer: [], byCoach: [] });
    setFen(gameRef.current.fen());
  }, []);

  const rematch = useCallback(() => {
    gameRef.current = new Chess();
    setOutcome(null);
    setCheckSquare(null);
    sounds.play("start");
    syncBoard();
    if (playerColorRef.current === "b") void engineMove();
  }, [syncBoard, engineMove]);

  const reviewGame = useCallback(() => {
    const g = gameRef.current;
    g.setHeader("White", playerColor === "w" ? "You" : persona.name);
    g.setHeader("Black", playerColor === "b" ? "You" : persona.name);
    g.setHeader("Event", "Counterplay training game");
    try {
      sessionStorage.setItem("cp:lastpgn", g.pgn());
      sessionStorage.setItem("cp:playercolor", playerColor);
    } catch {
      // storage unavailable — review page will ask for a paste instead
    }
    router.push("/review?src=last");
  }, [persona.name, playerColor, router]);

  const toggleMute = useCallback(() => setMuted(sounds.toggleMuted()), []);

  const materialDiff =
    captured.byPlayer.reduce((s, p) => s + (VALUE[p] ?? 0), 0) -
    captured.byCoach.reduce((s, p) => s + (VALUE[p] ?? 0), 0);

  /* ---------------- setup screen ---------------- */
  if (!started) {
    return (
      <main className="game-scene flex flex-col items-center px-5 py-10">
        <div className="w-full max-w-4xl">
          <Link
            href="/"
            className="font-mono2 text-[11px] tracking-[0.2em] uppercase text-[var(--dim)] hover:text-[var(--gold)]"
          >
            ← Counterplay
          </Link>
          <p className="eyebrow mt-8">New game</p>
          <h1 className="font-display text-4xl md:text-5xl mt-2 mb-3">Choose your opponent</h1>
          <p className="text-[var(--ivory-dim)] max-w-lg mb-10">
            Every coach plays like a person, not an engine — and every finished
            game becomes a free Mind Mirror review.
          </p>

          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 mb-10">
            {PERSONAS.map((p) => (
              <button
                key={p.id}
                onClick={() => setPersona(p)}
                className="menu-tile text-left cursor-pointer"
                style={{
                  borderColor: persona.id === p.id ? "var(--gold)" : undefined,
                  background:
                    persona.id === p.id
                      ? "linear-gradient(170deg, rgba(201,169,106,0.14), var(--panel))"
                      : undefined,
                }}
              >
                <div className="flex items-center justify-between">
                  <Avatar glyph={p.glyph} hues={p.hues} size={52} alt={p.name} src={p.src} glow={persona.id === p.id} />
                  <span className="font-mono2 text-[11px] tracking-widest text-[var(--dim)]">
                    {p.strength}
                  </span>
                </div>
                <div className="font-display text-xl">{p.name}</div>
                <div className="text-sm text-[var(--ivory-dim)]">{p.blurb}</div>
              </button>
            ))}
          </div>

          <div className="flex items-center gap-3 mb-8">
            <span className="font-mono2 text-[11px] tracking-[0.18em] uppercase text-[var(--dim)]">
              Board
            </span>
            {THEMES.map((t) => (
              <button
                key={t.id}
                className="swatch"
                data-active={theme.id === t.id}
                onClick={() => pickTheme(t)}
                aria-label={t.name}
                title={t.name}
                style={{
                  background: `linear-gradient(135deg, ${t.light} 50%, ${t.dark} 50%)`,
                }}
              />
            ))}
            <span className="font-mono2 text-[11px] text-[var(--ivory-dim)] ml-1">{theme.name}</span>
          </div>

          <div className="flex flex-wrap items-center gap-6">
            <div className="seg" role="group" aria-label="Choose your color">
              <button data-active={colorChoice === "w"} onClick={() => setColorChoice("w")}>
                White
              </button>
              <button data-active={colorChoice === "b"} onClick={() => setColorChoice("b")}>
                Black
              </button>
              <button data-active={colorChoice === "random"} onClick={() => setColorChoice("random")}>
                Random
              </button>
            </div>
            <button className="btn btn-gold !px-10 !py-4 text-base" onClick={startGame} disabled={!engineReady}>
              {engineReady ? `Face ${persona.name}` : "Summoning the engine…"}
            </button>
            <Link
              href="/online"
              className="font-mono2 text-[11px] tracking-[0.18em] uppercase text-[var(--dim)] hover:text-[var(--gold)]"
            >
              ⚔️ or challenge a friend online →
            </Link>
          </div>
        </div>
      </main>
    );
  }

  /* ---------------- game scene ---------------- */
  const playerTurn = !outcome && !thinking;
  const boardWidth = "min(92vw, 540px, calc(100dvh - 290px))";

  return (
    <main className="game-scene flex flex-col items-center justify-center px-4 py-5 relative">
      <Link
        href="/"
        className="absolute top-4 left-5 font-mono2 text-[11px] tracking-[0.2em] uppercase text-[var(--dim)] hover:text-[var(--gold)]"
      >
        ← Counterplay
      </Link>
      <button
        onClick={toggleMute}
        className="absolute top-4 right-5 btn !py-1.5 !px-3"
        aria-label={muted ? "Unmute sounds" : "Mute sounds"}
        title={muted ? "Unmute" : "Mute"}
      >
        {muted ? "🔇" : "🔊"}
      </button>

      <div style={{ width: boardWidth }} className="flex flex-col gap-3">
        {/* opponent HUD */}
        <div
          className="hud-card px-4 py-3 flex items-center gap-3 rise-in rise-in-1"
          data-turn={!playerTurn && !outcome}
        >
          <Avatar glyph={persona.glyph} hues={persona.hues} size={46} alt={persona.name} src={persona.src} glow={!playerTurn && !outcome} />
          <div className="min-w-0">
            <div className="font-display text-lg leading-tight">{persona.name}</div>
            <div className="font-mono2 text-[10.5px] tracking-[0.14em] uppercase text-[var(--dim)]">
              {persona.strength}
              {thinking && (
                <span className="thinking-dots text-[var(--violet)] ml-2">
                  thinking<span>.</span>
                  <span>.</span>
                  <span>.</span>
                </span>
              )}
            </div>
          </div>
          <div className="ml-auto text-right">
            <CapturedRow pieces={captured.byCoach} light={playerColor === "w"} />
            {materialDiff < 0 && (
              <span className="font-mono2 text-[11px] text-[var(--crimson)]">+{-materialDiff}</span>
            )}
          </div>
        </div>

        {/* turn ribbon */}
        <div className="flex justify-center -my-0.5">
          <span className="ribbon !py-1.5 !px-6 !text-[10.5px]">
            {outcome ? "✦ Game over ✦" : thinking ? "✦ Coach is thinking ✦" : "✦ Your turn ✦"}
          </span>
        </div>

        {/* board */}
        <div
          className="board-aura rise-in rise-in-2"
          style={{ "--aura": theme.aura } as React.CSSProperties}
        >
          <div className="relative">
            <CpBoard
              fen={fen}
              orientation={playerColor === "w" ? "white" : "black"}
              interactive
              arePiecesDraggable
              getLegalTargets={getLegalTargets}
              onMoveAttempt={onMoveAttempt}
              lastMove={lastMove}
              checkSquare={checkSquare}
              animationMs={220}
              lightColor={theme.light}
              darkColor={theme.dark}
            />
            <ParticleLayer bursts={bursts} />
            {bubble && <div className="coach-bubble">{bubble}</div>}
          </div>
        </div>

        {/* player HUD */}
        <div className="hud-card px-4 py-3 flex items-center gap-3 rise-in rise-in-3" data-turn={playerTurn}>
          <Avatar
            glyph={playerColor === "w" ? "♔" : "♚"}
            hues={["#8a6f33", "#3a2e17"]}
            size={46}
            alt="You"
            src="/avatars/king.png"
            glow={playerTurn}
          />
          <div>
            <div className="font-display text-lg leading-tight">You</div>
            <div className="font-mono2 text-[10.5px] tracking-[0.14em] uppercase text-[var(--gold)]">
              {outcome ? "game over" : playerTurn ? "your move" : "waiting"}
            </div>
          </div>
          <div className="ml-auto text-right">
            <CapturedRow pieces={captured.byPlayer} light={playerColor === "b"} />
            {materialDiff > 0 && (
              <span className="font-mono2 text-[11px] text-[var(--green)]">+{materialDiff}</span>
            )}
          </div>
        </div>

        {/* action strip */}
        <div className="flex items-center justify-between gap-3">
          <span className="font-mono2 text-[11px] text-[var(--dim)] truncate">
            {sans.length > 0
              ? sans.slice(-6).join("  ")
              : "the board is yours"}
          </span>
          <div className="flex gap-2 shrink-0">
            <button className="btn !py-1.5 !px-3" onClick={resign} disabled={!!outcome || sans.length === 0}>
              Resign
            </button>
            <button className="btn !py-1.5 !px-3" onClick={newGame}>
              Exit
            </button>
          </div>
        </div>
      </div>

      {/* game-over overlay */}
      {outcome && (
        <div className="overlay" role="dialog" aria-modal="true" aria-label="Game over">
          {outcome.kind === "win" && (
            <div className="confetti absolute inset-0 overflow-hidden pointer-events-none" aria-hidden="true">
              {CONFETTI.map((c, i) => (
                <span
                  key={i}
                  style={
                    {
                      left: c.left,
                      background: c.color,
                      "--delay": c.delay,
                      "--dur": c.dur,
                    } as React.CSSProperties
                  }
                />
              ))}
            </div>
          )}
          <div className="overlay-card card">
            <span className="crown-burst">
              {outcome.kind === "win" ? "👑" : outcome.kind === "lose" ? "♚" : "🤝"}
            </span>
            <h2
              className="font-display text-4xl mt-4 mb-2"
              style={{
                color:
                  outcome.kind === "win"
                    ? "var(--gold)"
                    : outcome.kind === "lose"
                      ? "var(--crimson)"
                      : "var(--ivory)",
              }}
            >
              {outcome.title}
            </h2>
            <p className="text-[var(--ivory-dim)] mb-7">{outcome.sub}</p>
            <div className="flex flex-col gap-2">
              <button className="btn btn-gold !py-3.5" onClick={reviewGame} disabled={sans.length === 0}>
                Review with Mind Mirror
              </button>
              <div className="flex gap-2">
                <button className="btn flex-1" onClick={rematch}>
                  Rematch
                </button>
                <button className="btn flex-1" onClick={newGame}>
                  Change opponent
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}

function CapturedRow({ pieces, light }: { pieces: string[]; light: boolean }) {
  if (pieces.length === 0) return <span className="text-[var(--dim)] text-xs">—</span>;
  const order = ["q", "r", "b", "n", "p"];
  const sorted = [...pieces].sort((a, b) => order.indexOf(a) - order.indexOf(b));
  return (
    <span
      className="text-[17px] leading-none tracking-tight"
      style={{ color: light ? "#eae0c9" : "#8d7bc4" }}
    >
      {sorted.map((p, i) => (
        <span key={i}>{GLYPH[p]}</span>
      ))}
    </span>
  );
}
