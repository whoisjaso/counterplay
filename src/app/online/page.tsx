"use client";

import { Chess, type Square } from "chess.js";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import Avatar from "@/components/Avatar";
import CpBoard from "@/components/CpBoard";
import ParticleLayer, { squareToPct, type Burst } from "@/components/ParticleLayer";
import { OnlineGame, newRoomCode, type GameEvent, type Role } from "@/lib/online";
import { sounds } from "@/lib/sound";
import { THEMES, loadTheme, type BoardTheme } from "@/lib/themes";

type Stage = "menu" | "waiting" | "joining" | "playing";
type PlayerColor = "w" | "b";

interface Outcome {
  kind: "win" | "lose" | "draw";
  title: string;
  sub: string;
}

export default function OnlinePage() {
  const router = useRouter();
  const gameRef = useRef(new Chess());
  const onlineRef = useRef<OnlineGame | null>(null);

  const [stage, setStage] = useState<Stage>("menu");
  const [code, setCode] = useState("");
  const [joinCode, setJoinCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [opponentHere, setOpponentHere] = useState(false);
  const [copied, setCopied] = useState(false);

  const [playerColor, setPlayerColor] = useState<PlayerColor>("w");
  const playerColorRef = useRef<PlayerColor>("w");
  const roleRef = useRef<Role>("host");
  const startedRef = useRef(false);
  const ackedRef = useRef(false);

  const [fen, setFen] = useState(gameRef.current.fen());
  const [lastMove, setLastMove] = useState<{ from: string; to: string } | null>(null);
  const [sans, setSans] = useState<string[]>([]);
  const [checkSquare, setCheckSquare] = useState<string | null>(null);
  const [outcome, setOutcome] = useState<Outcome | null>(null);
  const [theme, setTheme] = useState<BoardTheme>(THEMES[0]);
  const [bursts, setBursts] = useState<Burst[]>([]);
  const burstId = useRef(0);
  const [rematchMine, setRematchMine] = useState(false);
  const [rematchTheirs, setRematchTheirs] = useState(false);

  useEffect(() => {
    setTheme(loadTheme());
    const urlCode = new URLSearchParams(window.location.search).get("code");
    if (urlCode && /^[A-Z2-9]{5}$/i.test(urlCode)) {
      setJoinCode(urlCode.toUpperCase());
      void joinRoom(urlCode.toUpperCase());
    }
    return () => {
      onlineRef.current?.dispose();
      onlineRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const spawnBurst = useCallback((square: string, kind: Burst["kind"]) => {
    const { xPct, yPct } = squareToPct(
      square,
      playerColorRef.current === "w" ? "white" : "black",
    );
    const id = ++burstId.current;
    setBursts((b) => [...b, { id, xPct, yPct, kind }]);
    window.setTimeout(() => setBursts((b) => b.filter((x) => x.id !== id)), 900);
  }, []);

  const syncBoard = useCallback(() => {
    const g = gameRef.current;
    setFen(g.fen());
    const verbose = g.history({ verbose: true });
    setSans(verbose.map((m) => m.san));
    const last = verbose[verbose.length - 1];
    setLastMove(last ? { from: last.from, to: last.to } : null);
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
    } else setCheckSquare(null);
  }, []);

  const checkGameOver = useCallback((): boolean => {
    const g = gameRef.current;
    if (!g.isGameOver()) return false;
    let o: Outcome;
    if (g.isCheckmate()) {
      const playerWon = g.turn() !== playerColorRef.current;
      o = playerWon
        ? { kind: "win", title: "Checkmate", sub: "The crown is yours. Royal thinking." }
        : { kind: "lose", title: "Checkmate", sub: "They got you — the review will show where the frame slipped." };
    } else if (g.isStalemate()) o = { kind: "draw", title: "Stalemate", sub: "Nobody wins, everybody learns." };
    else o = { kind: "draw", title: "Draw", sub: "An even fight." };
    setOutcome(o);
    window.setTimeout(() => sounds.play(o.kind), 350);
    return true;
  }, []);

  const applyMove = useCallback(
    (opts: { from: string; to: string; promotion?: string }, mine: boolean): boolean => {
      const g = gameRef.current;
      let mv;
      try {
        mv = g.move({ from: opts.from, to: opts.to, promotion: (opts.promotion as "q") ?? "q" });
      } catch {
        return false;
      }
      sounds.playForMove(mv.san, { captured: !!mv.captured, promotion: !!mv.promotion });
      if (mv.captured) spawnBurst(mv.to, "capture");
      if (mv.san.includes("#")) spawnBurst(mv.to, "royal");
      syncBoard();
      if (mine) onlineRef.current?.send({ type: "move", uci: mv.from + mv.to + (mv.promotion ?? "") });
      checkGameOver();
      return true;
    },
    [spawnBurst, syncBoard, checkGameOver],
  );

  const resetBoard = useCallback(() => {
    gameRef.current = new Chess();
    setOutcome(null);
    setRematchMine(false);
    setRematchTheirs(false);
    setCheckSquare(null);
    sounds.play("start");
    syncBoard();
  }, [syncBoard]);

  const handleEvent = useCallback(
    (e: GameEvent) => {
      switch (e.type) {
        case "start":
          if (roleRef.current === "guest") {
            onlineRef.current?.send({ type: "ack" });
            if (!startedRef.current) {
              startedRef.current = true;
              const myColor = e.hostColor === "w" ? "b" : "w";
              playerColorRef.current = myColor;
              setPlayerColor(myColor);
              resetBoard();
              setStage("playing");
            }
          }
          break;
        case "ack":
          ackedRef.current = true;
          break;
        case "move":
          applyMove(
            { from: e.uci.slice(0, 2), to: e.uci.slice(2, 4), promotion: e.uci[4] },
            false,
          );
          break;
        case "resign":
          setOutcome({ kind: "win", title: "They resigned", sub: "Your pressure told the story." });
          sounds.play("win");
          break;
        case "rematch":
          setRematchTheirs(true);
          break;
      }
    },
    [applyMove, resetBoard],
  );

  const handlersRef = useRef({ handleEvent });
  handlersRef.current = { handleEvent };

  const connect = useCallback(
    async (roomCode: string, role: Role) => {
      setError(null);
      roleRef.current = role;
      const game = await OnlineGame.connect(roomCode, role, {
        onEvent: (e) => handlersRef.current.handleEvent(e),
        onOpponentPresence: (present) => setOpponentHere(present),
      });
      onlineRef.current = game;
      return game;
    },
    [],
  );

  const createRoom = useCallback(async () => {
    const roomCode = newRoomCode();
    setCode(roomCode);
    setStage("waiting");
    try {
      await connect(roomCode, "host");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Connection failed.");
      setStage("menu");
    }
  }, [connect]);

  const joinRoom = useCallback(
    async (roomCode: string) => {
      setStage("joining");
      setCode(roomCode);
      try {
        await connect(roomCode, "guest");
        // wait for host's start broadcast
      } catch (e) {
        setError(e instanceof Error ? e.message : "Connection failed.");
        setStage("menu");
      }
    },
    [connect],
  );

  // Host: once the guest arrives, pick colors and start (retry until acked).
  useEffect(() => {
    if (stage !== "waiting" || !opponentHere || roleRef.current !== "host") return;
    const hostColor: PlayerColor = Math.random() < 0.5 ? "w" : "b";
    playerColorRef.current = hostColor;
    setPlayerColor(hostColor);
    startedRef.current = true;
    resetBoard();
    setStage("playing");
    ackedRef.current = false;
    const send = () => onlineRef.current?.send({ type: "start", hostColor });
    send();
    const iv = window.setInterval(() => {
      if (ackedRef.current) window.clearInterval(iv);
      else send();
    }, 1200);
    return () => window.clearInterval(iv);
  }, [stage, opponentHere, resetBoard]);

  // Rematch when both sides asked.
  useEffect(() => {
    if (rematchMine && rematchTheirs) resetBoard();
  }, [rematchMine, rematchTheirs, resetBoard]);

  const getLegalTargets = useCallback(
    (square: string): string[] => {
      const g = gameRef.current;
      if (outcome || g.turn() !== playerColorRef.current) return [];
      const piece = g.get(square as Square);
      if (!piece || piece.color !== playerColorRef.current) return [];
      return g.moves({ square: square as Square, verbose: true }).map((m) => m.to);
    },
    [outcome],
  );

  const onMoveAttempt = useCallback(
    (from: string, to: string): boolean => {
      const g = gameRef.current;
      if (outcome || g.turn() !== playerColorRef.current || !opponentHere) return false;
      return applyMove({ from, to }, true);
    },
    [outcome, opponentHere, applyMove],
  );

  const resign = useCallback(() => {
    if (outcome || sans.length === 0) return;
    onlineRef.current?.send({ type: "resign" });
    setOutcome({ kind: "lose", title: "You resigned", sub: "Every resignation is a review waiting." });
    sounds.play("lose");
  }, [outcome, sans.length]);

  const requestRematch = useCallback(() => {
    setRematchMine(true);
    onlineRef.current?.send({ type: "rematch" });
  }, []);

  const reviewGame = useCallback(() => {
    const g = gameRef.current;
    g.setHeader("White", playerColor === "w" ? "You" : "Challenger");
    g.setHeader("Black", playerColor === "b" ? "You" : "Challenger");
    g.setHeader("Event", "Counterplay online duel");
    try {
      sessionStorage.setItem("cp:lastpgn", g.pgn());
      sessionStorage.setItem("cp:playercolor", playerColor);
    } catch {
      // storage unavailable
    }
    router.push("/review?src=last");
  }, [playerColor, router]);

  const shareInvite = useCallback(async () => {
    const url = `${window.location.origin}/online?code=${code}`;
    const nav = navigator as Navigator & { share?: (d: { title: string; url: string }) => Promise<void> };
    try {
      if (nav.share) await nav.share({ title: "Play me on Counterplay", url });
      else {
        await navigator.clipboard.writeText(url);
        setCopied(true);
        window.setTimeout(() => setCopied(false), 1800);
      }
    } catch {
      // share cancelled
    }
  }, [code]);

  /* ---------------- menu / waiting / joining ---------------- */
  if (stage !== "playing") {
    return (
      <main className="game-scene flex flex-col items-center justify-center px-5 py-12">
        <Link
          href="/"
          className="absolute top-4 left-5 font-mono2 text-[11px] tracking-[0.2em] uppercase text-[var(--dim)] hover:text-[var(--gold)]"
        >
          ← Counterplay
        </Link>
        <div className="text-3xl mb-2" aria-hidden="true">⚔️</div>
        <h1 className="game-title text-5xl md:text-6xl text-center mb-2">Online Duel</h1>
        <p className="text-[var(--ivory-dim)] mb-9 text-center max-w-sm">
          Challenge a friend anywhere. One creates, one joins. Free.
        </p>

        {error && (
          <div className="card p-4 mb-6 text-sm max-w-sm w-full text-center" style={{ borderColor: "var(--crimson)", color: "var(--crimson)" }} role="alert">
            {error}
          </div>
        )}

        {stage === "menu" && (
          <div className="w-full max-w-sm flex flex-col gap-6">
            <button className="btn btn-gold !py-4 text-base" onClick={createRoom}>
              ♞ Create a game
            </button>
            <div className="flex items-center gap-3">
              <div className="h-px flex-1 bg-[var(--hair)]" />
              <span className="font-mono2 text-[10.5px] tracking-[0.2em] uppercase text-[var(--dim)]">or join</span>
              <div className="h-px flex-1 bg-[var(--hair)]" />
            </div>
            <div className="flex gap-2">
              <input
                value={joinCode}
                onChange={(e) => setJoinCode(e.target.value.toUpperCase().slice(0, 5))}
                placeholder="CODE"
                aria-label="Room code"
                className="card flex-1 px-4 py-3 font-mono2 text-xl tracking-[0.4em] text-center text-[var(--gold)] placeholder:text-[var(--dim)] focus:outline-none focus:border-[var(--gold)]"
              />
              <button
                className="btn !px-6"
                disabled={joinCode.length !== 5}
                onClick={() => joinRoom(joinCode)}
              >
                Join
              </button>
            </div>
          </div>
        )}

        {stage === "waiting" && (
          <div className="card p-8 w-full max-w-sm text-center rise-in">
            <p className="eyebrow mb-3">Your room code</p>
            <p className="font-mono2 text-5xl tracking-[0.3em] text-[var(--gold)] mb-5 select-all">{code}</p>
            <button className="btn btn-gold w-full mb-2" onClick={shareInvite}>
              {copied ? "Link copied!" : "⤴ Share invite link"}
            </button>
            <p className="font-mono2 text-[11px] tracking-[0.14em] uppercase text-[var(--dim)] mt-4 thinking-dots">
              Waiting for your challenger<span>.</span><span>.</span><span>.</span>
            </p>
            <button className="btn w-full mt-5" onClick={() => { onlineRef.current?.dispose(); setStage("menu"); }}>
              Cancel
            </button>
          </div>
        )}

        {stage === "joining" && (
          <div className="card p-8 w-full max-w-sm text-center rise-in">
            <p className="font-mono2 text-[12px] tracking-[0.14em] uppercase text-[var(--ivory-dim)] thinking-dots">
              Entering room {code}<span>.</span><span>.</span><span>.</span>
            </p>
          </div>
        )}
      </main>
    );
  }

  /* ---------------- playing ---------------- */
  const myTurn = !outcome && gameRef.current.turn() === playerColor;
  const boardWidth = "min(92vw, 540px, calc(100dvh - 290px))";

  return (
    <main className="game-scene flex flex-col items-center justify-center px-4 py-5 relative">
      <Link href="/" className="absolute top-4 left-5 font-mono2 text-[11px] tracking-[0.2em] uppercase text-[var(--dim)] hover:text-[var(--gold)]">
        ← Counterplay
      </Link>
      <span className="absolute top-4 right-5 font-mono2 text-[11px] tracking-[0.2em] uppercase text-[var(--dim)]">
        Room {code}
      </span>

      <div style={{ width: boardWidth }} className="flex flex-col gap-3">
        <div className="hud-card px-4 py-3 flex items-center gap-3 rise-in rise-in-1" data-turn={!myTurn && !outcome}>
          <Avatar glyph="♟" hues={["#875a54", "#372423"]} size={46} alt="Challenger" glow={!myTurn && !outcome} />
          <div>
            <div className="font-display text-lg leading-tight">Challenger</div>
            <div className="font-mono2 text-[10.5px] tracking-[0.14em] uppercase" style={{ color: opponentHere ? "var(--green)" : "var(--crimson)" }}>
              {opponentHere ? "connected" : "disconnected"}
            </div>
          </div>
        </div>

        <div className="flex justify-center -my-0.5">
          <span className="ribbon !py-1.5 !px-6 !text-[10.5px]">
            {outcome ? "✦ Game over ✦" : myTurn ? "✦ Your turn ✦" : "✦ Their turn ✦"}
          </span>
        </div>

        <div className="board-aura rise-in rise-in-2" style={{ "--aura": theme.aura } as React.CSSProperties}>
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
          </div>
        </div>

        <div className="hud-card px-4 py-3 flex items-center gap-3 rise-in rise-in-3" data-turn={myTurn}>
          <Avatar glyph={playerColor === "w" ? "♔" : "♚"} hues={["#8a6f33", "#3a2e17"]} size={46} alt="You" src="/avatars/king.png" glow={myTurn} />
          <div>
            <div className="font-display text-lg leading-tight">You</div>
            <div className="font-mono2 text-[10.5px] tracking-[0.14em] uppercase text-[var(--gold)]">
              {outcome ? "game over" : myTurn ? "your move" : "waiting"}
            </div>
          </div>
          <div className="ml-auto flex gap-2">
            <button className="btn !py-1.5 !px-3" onClick={resign} disabled={!!outcome || sans.length === 0}>
              Resign
            </button>
          </div>
        </div>
      </div>

      {outcome && (
        <div className="overlay" role="dialog" aria-modal="true" aria-label="Game over">
          <div className="overlay-card card">
            <span className="crown-burst">
              {outcome.kind === "win" ? "👑" : outcome.kind === "lose" ? "♚" : "🤝"}
            </span>
            <h2 className="font-display text-4xl mt-4 mb-2" style={{ color: outcome.kind === "win" ? "var(--gold)" : outcome.kind === "lose" ? "var(--crimson)" : "var(--ivory)" }}>
              {outcome.title}
            </h2>
            <p className="text-[var(--ivory-dim)] mb-7">{outcome.sub}</p>
            <div className="flex flex-col gap-2">
              <button className="btn btn-gold !py-3.5" onClick={reviewGame} disabled={sans.length === 0}>
                Review with Mind Mirror
              </button>
              <div className="flex gap-2">
                <button className="btn flex-1" onClick={requestRematch} disabled={rematchMine || !opponentHere}>
                  {rematchMine ? (rematchTheirs ? "Starting…" : "Waiting…") : rematchTheirs ? "Accept rematch" : "Rematch"}
                </button>
                <Link className="btn flex-1" href="/">
                  Exit
                </Link>
              </div>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
