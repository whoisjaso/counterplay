"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import CpBoard from "@/components/CpBoard";
import { analyzeGame, winPercent } from "@/lib/analyze";
import { Engine } from "@/lib/engine";
import { saveGameRecord } from "@/lib/profile";
import { generateMomentCard, shareBlob } from "@/lib/sharecard";
import { sounds } from "@/lib/sound";
import { loadTheme, type BoardTheme } from "@/lib/themes";
import type { CoachId, GameAnalysis, MoveAnalysis, PatternId } from "@/lib/types";
import {
  COACHES,
  LABEL_NAMES,
  PATTERN_NAMES,
  PATTERN_VOICES,
  dealTable,
  narrateMoment,
  narrateSummary,
} from "@/lib/voice";

const SAMPLE_PGN = `[Event "A Night at the Opera"]
[Site "Paris"]
[Date "1858.11.02"]
[White "Paul Morphy"]
[Black "Duke Karl / Count Isouard"]
[Result "1-0"]

1. e4 e5 2. Nf3 d6 3. d4 Bg4 4. dxe5 Bxf3 5. Qxf3 dxe5 6. Bc4 Nf6 7. Qb3 Qe7
8. Nc3 c6 9. Bg5 b5 10. Nxb5 cxb5 11. Bxb5+ Nbd7 12. O-O-O Rd8 13. Rxd7 Rxd7
14. Rd1 Qe6 15. Bxd7+ Nxd7 16. Qb8+ Nxb8 17. Rd8# 1-0`;

type Stage = "input" | "analyzing" | "done" | "error";

export default function ReviewPage() {
  const [stage, setStage] = useState<Stage>("input");
  const [pgn, setPgn] = useState("");
  const [hasLastGame, setHasLastGame] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [progress, setProgress] = useState({ done: 0, total: 1, label: "" });
  const [analysis, setAnalysis] = useState<GameAnalysis | null>(null);

  const [coach, setCoach] = useState<CoachId>("royal");
  const [reportColor, setReportColor] = useState<"w" | "b">("w");
  const [ply, setPly] = useState(0); // 0 = starting position
  const [arrow, setArrow] = useState<{ from: string; to: string } | null>(null);
  const [theme, setTheme] = useState<BoardTheme | null>(null);

  const engineRef = useRef<Engine | null>(null);
  const fromPlayRef = useRef(false);
  const playerColorRef = useRef<"w" | "b">("w");
  const autoRan = useRef(false);

  // Pick up a game handed over from /play — and run it immediately.
  useEffect(() => {
    setTheme(loadTheme());
    try {
      const last = sessionStorage.getItem("cp:lastpgn");
      setHasLastGame(!!last);
      const src = new URLSearchParams(window.location.search).get("src");
      if (src === "last" && last && !autoRan.current) {
        autoRan.current = true;
        setPgn(last);
        const pc = sessionStorage.getItem("cp:playercolor");
        if (pc === "w" || pc === "b") {
          setReportColor(pc);
          playerColorRef.current = pc;
        }
        fromPlayRef.current = true;
        void runAnalysis(last);
      }
    } catch {
      // sessionStorage unavailable
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    return () => {
      engineRef.current?.dispose();
      engineRef.current = null;
    };
  }, []);

  const runAnalysis = useCallback(
    async (source: string) => {
      setStage("analyzing");
      setError(null);
      setProgress({ done: 0, total: 1, label: "waking the engine" });
      try {
        if (!engineRef.current) engineRef.current = await Engine.create();
        const plies = source.split(/\d+\./).length;
        const movetimeMs = plies > 60 ? 180 : 260;
        const result = await analyzeGame(source, engineRef.current, {
          movetimeMs,
          onProgress: (done, total, label) => setProgress({ done, total, label }),
        });
        setAnalysis(result);
        setPly(result.moves.length);
        setArrow(null);
        setStage("done");

        // Games you actually played feed the Mind Profile.
        if (fromPlayRef.current) {
          fromPlayRef.current = false;
          const color = playerColorRef.current;
          const headerResult = result.headers["Result"] ?? "";
          const won =
            (color === "w" && headerResult === "1-0") ||
            (color === "b" && headerResult === "0-1");
          const lost =
            (color === "w" && headerResult === "0-1") ||
            (color === "b" && headerResult === "1-0");
          const patterns: Partial<Record<PatternId, number>> = {};
          for (const p of result.patternCounts[color]) patterns[p.id] = p.count;
          saveGameRecord({
            at: new Date().toISOString(),
            accuracy: result.accuracy[color],
            frame: result.frameControl[color],
            patterns,
            result: won ? "win" : lost ? "loss" : headerResult === "1/2-1/2" ? "draw" : "unknown",
            moves: result.moves.filter((m) => m.color === color).length,
          });
        }
      } catch (e) {
        setError(
          e instanceof Error && e.message !== "cancelled"
            ? e.message
            : "That PGN could not be read.",
        );
        setStage("error");
      }
    },
    [],
  );

  /* ------------------------------ input ------------------------------ */
  if (stage === "input" || stage === "error") {
    return (
      <main className="flex-1 mx-auto w-full max-w-3xl px-5 py-14">
        <p className="eyebrow">Mind Mirror · free forever</p>
        <h1 className="font-display text-4xl md:text-5xl mt-2 mb-3">
          Review a game
        </h1>
        <p className="text-[var(--ivory-dim)] max-w-xl mb-8">
          Paste any PGN — from Chess.com, Lichess, or a game you played here.
          The engine runs in your browser: your games never leave your device,
          and there is no daily limit.
        </p>

        {error && (
          <div
            className="card p-4 mb-6 text-sm"
            style={{ borderColor: "var(--crimson)", color: "var(--crimson)" }}
            role="alert"
          >
            {error}
          </div>
        )}

        <textarea
          value={pgn}
          onChange={(e) => setPgn(e.target.value)}
          placeholder={'1. e4 e5 2. Nf3 Nc6 3. Bb5 a6 …\n\nor a full PGN with [Event "…"] headers'}
          spellCheck={false}
          className="w-full h-52 card p-4 font-mono2 text-[13px] leading-relaxed text-[var(--ivory)] placeholder:text-[var(--dim)] focus:outline-none focus:border-[var(--gold)] resize-y"
        />

        <div className="mt-6 flex flex-wrap gap-3">
          <button
            className="btn btn-gold !px-8"
            onClick={() => runAnalysis(pgn)}
            disabled={pgn.trim().length === 0}
          >
            Run the Mind Mirror
          </button>
          {hasLastGame && (
            <button
              className="btn"
              onClick={() => {
                const last = sessionStorage.getItem("cp:lastpgn");
                if (last) {
                  setPgn(last);
                  const pc = sessionStorage.getItem("cp:playercolor");
                  if (pc === "w" || pc === "b") {
                    setReportColor(pc);
                    playerColorRef.current = pc;
                  }
                  fromPlayRef.current = true;
                  void runAnalysis(last);
                }
              }}
            >
              Review my last game
            </button>
          )}
          <button className="btn" onClick={() => setPgn(SAMPLE_PGN)}>
            Load a famous game
          </button>
        </div>
        <p className="mt-6 font-mono2 text-[11px] tracking-[0.16em] uppercase text-[var(--dim)]">
          First run downloads the engine (~7 MB) once.
        </p>
      </main>
    );
  }

  /* ---------------------------- analyzing ---------------------------- */
  if (stage === "analyzing") {
    const pct = Math.round((progress.done / Math.max(1, progress.total)) * 100);
    return (
      <main className="flex-1 mx-auto w-full max-w-xl px-5 py-28 text-center">
        <p className="eyebrow mb-4">Mind Mirror at work</p>
        <h1 className="font-display text-3xl mb-8">
          Reading the game… <span className="text-[var(--gold)]">{pct}%</span>
        </h1>
        <div className="progress-track mb-4">
          <div className="progress-fill" style={{ width: `${pct}%` }} />
        </div>
        <p className="font-mono2 text-[12px] tracking-[0.14em] uppercase text-[var(--dim)]">
          {progress.label
            ? `position ${progress.done}/${progress.total} · after ${progress.label}`
            : "preparing"}
        </p>
      </main>
    );
  }

  /* ------------------------------ done ------------------------------ */
  if (!analysis) return null;
  return (
    <ReviewResults
      analysis={analysis}
      theme={theme}
      coach={coach}
      setCoach={setCoach}
      reportColor={reportColor}
      setReportColor={setReportColor}
      ply={ply}
      setPly={(p) => {
        if (p !== ply) sounds.play("tick");
        setPly(p);
        setArrow(null);
      }}
      arrow={arrow}
      showMoment={(m) => {
        setPly(m.ply - 1);
        setArrow({ from: m.bestUci.slice(0, 2), to: m.bestUci.slice(2, 4) });
      }}
      onNewReview={() => {
        setStage("input");
        setAnalysis(null);
        setPgn("");
        setArrow(null);
      }}
    />
  );
}

/* ====================== results ====================== */

function ReviewResults(props: {
  analysis: GameAnalysis;
  theme: BoardTheme | null;
  coach: CoachId;
  setCoach: (c: CoachId) => void;
  reportColor: "w" | "b";
  setReportColor: (c: "w" | "b") => void;
  ply: number;
  setPly: (p: number) => void;
  arrow: { from: string; to: string } | null;
  showMoment: (m: MoveAnalysis) => void;
  onNewReview: () => void;
}) {
  const { analysis, coach, ply } = props;
  const moves = analysis.moves;
  const current = ply > 0 ? moves[ply - 1] : null;
  const fen = current ? current.fenAfter : moves[0].fenBefore;

  // keyboard navigation
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "ArrowLeft") props.setPly(Math.max(0, ply - 1));
      if (e.key === "ArrowRight") props.setPly(Math.min(moves.length, ply + 1));
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [ply, moves.length, props]);

  const white = analysis.headers["White"] || "White";
  const black = analysis.headers["Black"] || "Black";
  const result = analysis.headers["Result"] || "";

  const reportMoves = moves.filter((m) => m.color === props.reportColor);
  const mistakes = reportMoves.filter((m) => m.cpl >= 110).length;
  const brights = reportMoves.filter((m) => m.label === "best" && m.forcing).length;
  const topPattern =
    analysis.patternCounts[props.reportColor][0]?.id ?? null;
  const summary = useMemo(
    () =>
      narrateSummary(coach, {
        playerName: props.reportColor === "w" ? white : black,
        accuracy: analysis.accuracy[props.reportColor],
        frameControl: analysis.frameControl[props.reportColor],
        topPattern,
        mistakes,
        brights,
      }),
    [coach, props.reportColor, analysis, topPattern, mistakes, brights, white, black],
  );

  const momentMoves = analysis.keyMoments
    .map((k) => moves[k.ply - 1])
    .filter(Boolean);

  // "The One Thing" — the single reset phrase worth remembering.
  const oneThing = (() => {
    const worst = [...reportMoves]
      .filter((m) => m.patterns.length > 0)
      .sort((a, b) => b.cpl - a.cpl)[0];
    if (!worst) return null;
    const v = PATTERN_VOICES[coach][worst.patterns[0]];
    return { reset: v.reset, pattern: PATTERN_NAMES[worst.patterns[0]] };
  })();

  return (
    <main className="flex-1 mx-auto w-full max-w-6xl px-5 py-10">
      {/* header strip */}
      <div className="flex flex-wrap items-end justify-between gap-4 mb-8">
        <div className="flex items-center gap-3">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/avatars/mirror.png"
            alt=""
            width={52}
            height={52}
            className="rounded-full border-2 border-[var(--gold-deep)] shrink-0"
          />
          <div>
            <p className="eyebrow">Mind Mirror review</p>
            <h1 className="font-display text-3xl md:text-4xl mt-1">
              {white} <span className="text-[var(--dim)]">vs</span> {black}{" "}
              {result && <span className="text-[var(--gold)] text-2xl">{result}</span>}
            </h1>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <div className="seg" role="group" aria-label="Coach voice">
            {COACHES.map((c) => (
              <button
                key={c.id}
                data-active={coach === c.id}
                onClick={() => props.setCoach(c.id)}
                title={c.tagline}
              >
                {c.name.replace("The ", "")}
              </button>
            ))}
          </div>
          <button className="btn !py-2 !px-4" onClick={props.onNewReview}>
            New review
          </button>
        </div>
      </div>

      {/* the one thing */}
      {oneThing && (
        <div
          className="card p-6 md:p-7 mb-6 text-center rise-in"
          style={{ borderColor: "var(--gold-deep)" }}
        >
          <p className="font-mono2 text-[10.5px] tracking-[0.22em] uppercase text-[var(--dim)] mb-2">
            If you remember one thing · {oneThing.pattern}
          </p>
          <p className="font-display text-2xl md:text-3xl text-[var(--gold)]" style={{ textWrap: "balance" }}>
            “{oneThing.reset}”
          </p>
        </div>
      )}

      {/* stat cards */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4 mb-8">
        <StatCard
          label={`${white} · accuracy`}
          value={`${analysis.accuracy.w}%`}
          active={props.reportColor === "w"}
          onClick={() => props.setReportColor("w")}
        />
        <StatCard
          label={`${black} · accuracy`}
          value={`${analysis.accuracy.b}%`}
          active={props.reportColor === "b"}
          onClick={() => props.setReportColor("b")}
        />
        <FrameCard label={`${white} · frame control`} value={analysis.frameControl.w} />
        <FrameCard label={`${black} · frame control`} value={analysis.frameControl.b} />
      </div>

      <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_340px] items-start">
        {/* left: board + graph */}
        <div className="mx-auto w-full max-w-[640px]">
          <CpBoard
            fen={fen}
            lastMove={current ? { from: current.from, to: current.to } : null}
            arrow={props.arrow}
            lightColor={props.theme?.light}
            darkColor={props.theme?.dark}
          />
          <div className="flex items-center justify-between mt-3 mb-2">
            <div className="flex gap-2">
              <button className="btn !py-1.5 !px-3" onClick={() => props.setPly(0)} aria-label="Start">
                ⏮
              </button>
              <button className="btn !py-1.5 !px-3" onClick={() => props.setPly(Math.max(0, ply - 1))} aria-label="Back">
                ◀
              </button>
              <button className="btn !py-1.5 !px-3" onClick={() => props.setPly(Math.min(moves.length, ply + 1))} aria-label="Forward">
                ▶
              </button>
              <button className="btn !py-1.5 !px-3" onClick={() => props.setPly(moves.length)} aria-label="End">
                ⏭
              </button>
            </div>
            {current && (
              <div className="flex items-center gap-2">
                <span className="font-mono2 text-[12px] text-[var(--dim)]">
                  {current.moveNumber}.{current.color === "b" ? ".." : ""} {current.san}
                </span>
                <LabelChip coach={coach} move={current} />
              </div>
            )}
          </div>
          <AdvantageGraph moves={moves} ply={ply} onSeek={props.setPly} />
          {props.arrow && (
            <p className="mt-2 font-mono2 text-[11px] tracking-[0.12em] uppercase text-[var(--violet)]">
              violet arrow = the stronger idea from this position
            </p>
          )}
        </div>

        {/* right: move list */}
        <aside className="card p-4">
          <p className="eyebrow mb-3">Every move, every layer</p>
          <div className="movelist max-h-[560px] overflow-y-auto pr-1">
            {moves.map((m) => (
              <button
                key={m.ply}
                onClick={() => props.setPly(m.ply)}
                className="w-full flex items-center justify-between gap-2 rounded-md px-2 py-1.5 text-left cursor-pointer"
                style={{
                  background: ply === m.ply ? "rgba(201,169,106,0.12)" : "transparent",
                }}
              >
                <span className="font-mono2 text-[13px]">
                  <span className="text-[var(--dim)] inline-block w-8">
                    {m.color === "w" ? `${m.moveNumber}.` : ""}
                  </span>
                  <span className="text-[var(--ivory)]">{m.san}</span>
                </span>
                <span className="flex items-center gap-1.5">
                  {m.patterns[0] && (
                    <span className="chip chip-pattern">{PATTERN_NAMES[m.patterns[0]]}</span>
                  )}
                  {m.label !== "good" && m.label !== "excellent" && (
                    <LabelChip coach={coach} move={m} />
                  )}
                </span>
              </button>
            ))}
          </div>
        </aside>
      </div>

      {/* moments */}
      <section className="mt-12">
        <p className="eyebrow">The moments that decided it</p>
        <h2 className="font-display text-2xl md:text-3xl mt-1 mb-6">
          Crown moments
        </h2>
        <div className="grid gap-4 md:grid-cols-2">
          {momentMoves.map((m) => (
            <MomentCard
              key={m.ply}
              move={m}
              coach={coach}
              theme={props.theme}
              onShow={() => props.showMoment(m)}
            />
          ))}
          {momentMoves.length === 0 && (
            <p className="text-[var(--ivory-dim)]">
              A remarkably clean game — no decisive swings found.
            </p>
          )}
        </div>
      </section>

      {/* mind report */}
      <section className="mt-12">
        <p className="eyebrow">Mind report</p>
        <h2 className="font-display text-2xl md:text-3xl mt-1 mb-6">
          {props.reportColor === "w" ? white : black}&apos;s chess mind, this game
        </h2>
        <div className="card p-6 md:p-8">
          <p className="text-lg leading-relaxed max-w-3xl mb-6 italic text-[var(--ivory)]">
            “{summary}”
            <span className="not-italic block mt-2 font-mono2 text-[11px] tracking-[0.18em] uppercase text-[var(--dim)]">
              — {COACHES.find((c) => c.id === coach)?.name}
            </span>
          </p>
          {analysis.patternCounts[props.reportColor].length > 0 && (
            <div className="flex flex-wrap gap-2">
              {analysis.patternCounts[props.reportColor].map((p) => (
                <span key={p.id} className="chip chip-pattern">
                  {PATTERN_NAMES[p.id]} × {p.count}
                </span>
              ))}
            </div>
          )}
        </div>
      </section>
    </main>
  );
}

/* ====================== pieces ====================== */

function LabelChip({ coach, move }: { coach: CoachId; move: MoveAnalysis }) {
  return (
    <span className={`chip chip-${move.label}`}>{LABEL_NAMES[coach][move.label]}</span>
  );
}

function StatCard(props: {
  label: string;
  value: string;
  active?: boolean;
  onClick?: () => void;
}) {
  return (
    <button
      onClick={props.onClick}
      className="card p-4 text-left cursor-pointer"
      style={{ borderColor: props.active ? "var(--gold)" : undefined }}
      title="Show the Mind Report for this player"
    >
      <div className="font-mono2 text-[10.5px] tracking-[0.14em] uppercase text-[var(--dim)] mb-1">
        {props.label}
      </div>
      <div className="font-display text-3xl" style={{ fontVariantNumeric: "tabular-nums" }}>
        {props.value}
      </div>
    </button>
  );
}

function FrameCard({ label, value }: { label: string; value: number }) {
  return (
    <div className="card p-4">
      <div className="font-mono2 text-[10.5px] tracking-[0.14em] uppercase text-[var(--dim)] mb-2">
        {label}
      </div>
      <div className="flex items-center gap-3">
        <div className="progress-track flex-1">
          <div
            className="progress-fill"
            style={{
              width: `${value}%`,
              background:
                value >= 50
                  ? "linear-gradient(90deg, var(--gold-deep), var(--gold))"
                  : "linear-gradient(90deg, #6d4a44, var(--crimson))",
            }}
          />
        </div>
        <span
          className="font-display text-xl w-10 text-right"
          style={{ fontVariantNumeric: "tabular-nums" }}
        >
          {value}
        </span>
      </div>
    </div>
  );
}

function MomentCard({
  move,
  coach,
  theme,
  onShow,
}: {
  move: MoveAnalysis;
  coach: CoachId;
  theme: BoardTheme | null;
  onShow: () => void;
}) {
  const n = narrateMoment(coach, move);
  const isBright = move.cpl <= 15;
  const [sharing, setSharing] = useState(false);

  const share = async () => {
    setSharing(true);
    try {
      const blob = await generateMomentCard({
        title: n.title,
        chipLabel: LABEL_NAMES[coach][move.label],
        moveText: `Move ${move.moveNumber}${move.color === "b" ? "…" : "."} ${move.san}`,
        coachLine: n.text,
        reset: n.reset,
        fen: move.fenAfter,
        boardLight: theme?.light,
        boardDark: theme?.dark,
      });
      await shareBlob(blob, `counterplay-${n.title.toLowerCase().replace(/\s+/g, "-")}.png`, n.title);
    } catch {
      // canvas or share unavailable — nothing to clean up
    } finally {
      setSharing(false);
    }
  };
  return (
    <article
      className="card p-6 flex flex-col gap-3"
      style={{ borderColor: isBright ? "rgba(127,176,138,0.45)" : "rgba(196,100,90,0.4)" }}
    >
      <div className="flex items-center justify-between gap-2">
        <span className="font-mono2 text-[12px] text-[var(--dim)]">
          Move {move.moveNumber}
          {move.color === "b" ? "…" : "."} <span className="text-[var(--ivory)]">{move.san}</span>
        </span>
        <span className="flex gap-1.5">
          {move.patterns[0] && (
            <span className="chip chip-pattern">{PATTERN_NAMES[move.patterns[0]]}</span>
          )}
          <LabelChip coach={coach} move={move} />
        </span>
      </div>
      <h3 className="font-display text-xl">{n.title}</h3>
      <p className="text-[15px] leading-relaxed text-[var(--ivory-dim)]">{n.text}</p>
      {n.reset && (
        <p className="font-mono2 text-[12px] tracking-[0.08em] text-[var(--gold)]">
          RESET · “{n.reset}”
        </p>
      )}
      {move.priority !== move.requiredPriority && move.cpl >= 80 && coach !== "founder" && (
        <p className="font-mono2 text-[11px] tracking-[0.1em] uppercase text-[var(--dim)]">
          You prioritized {move.priority} — the position wanted {move.requiredPriority}
        </p>
      )}
      {coach === "founder" && !isBright && (
        <div className="mt-1 border border-[var(--hair)] rounded-lg overflow-hidden">
          <div className="font-mono2 text-[10px] tracking-[0.18em] uppercase text-[var(--violet)] px-3 py-2 bg-[var(--obsidian-2)]">
            The Deal Table
          </div>
          <table className="w-full text-[12.5px]">
            <tbody>
              {dealTable(move).map((r) => (
                <tr key={r.q} className="border-t border-[var(--hair)]">
                  <td className="px-3 py-1.5 font-mono2 text-[10.5px] uppercase tracking-[0.08em] text-[var(--dim)] whitespace-nowrap align-top">
                    {r.q}
                  </td>
                  <td className="px-2 py-1.5 text-[var(--ivory)] align-top">{r.chess}</td>
                  <td className="px-3 py-1.5 text-[var(--violet)] italic align-top">{r.biz}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <div className="flex gap-2">
        <button className="btn !py-2" onClick={onShow}>
          Show me
        </button>
        <button className="btn !py-2" onClick={share} disabled={sharing}>
          {sharing ? "Making card…" : "⤴ Share"}
        </button>
      </div>
    </article>
  );
}

function AdvantageGraph({
  moves,
  ply,
  onSeek,
}: {
  moves: MoveAnalysis[];
  ply: number;
  onSeek: (p: number) => void;
}) {
  const W = 600;
  const H = 110;
  const points = useMemo(() => {
    const pts: string[] = [];
    for (let i = 0; i <= moves.length; i++) {
      const cp = i === 0 ? moves[0].evalBefore : moves[i - 1].evalAfter;
      const x = (i / moves.length) * W;
      const y = H - (winPercent(cp) / 100) * H;
      pts.push(`${x.toFixed(1)},${y.toFixed(1)}`);
    }
    return pts;
  }, [moves]);

  const cx = (ply / moves.length) * W;

  return (
    <svg
      viewBox={`0 0 ${W} ${H}`}
      className="w-full mt-2 card cursor-crosshair"
      style={{ height: 110 }}
      role="img"
      aria-label="Advantage graph — click to jump to a move"
      onClick={(e) => {
        const rect = (e.currentTarget as SVGSVGElement).getBoundingClientRect();
        const frac = (e.clientX - rect.left) / rect.width;
        onSeek(Math.round(frac * moves.length));
      }}
    >
      <line x1="0" y1={H / 2} x2={W} y2={H / 2} stroke="var(--hair)" strokeDasharray="4 4" />
      <polygon
        points={`0,${H} ${points.join(" ")} ${W},${H}`}
        fill="rgba(201,169,106,0.10)"
      />
      <polyline
        points={points.join(" ")}
        fill="none"
        stroke="var(--gold)"
        strokeWidth="1.75"
      />
      <line x1={cx} y1="0" x2={cx} y2={H} stroke="var(--violet)" strokeWidth="1.5" />
    </svg>
  );
}
