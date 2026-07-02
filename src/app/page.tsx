import MainMenu from "@/components/MainMenu";

const VOICES = [
  {
    coach: "The Royal Coach",
    mode: "Crown",
    color: "var(--gold)",
    text: "Your bishop was in danger, but you had a braver idea waiting: a check that attacks their knight at the same time. You answered their question — next time, ask one back.",
  },
  {
    coach: "The Analyst",
    mode: "Classic",
    color: "var(--ivory-dim)",
    text: "Passive defense. A forcing option existed: Qa4+ wins the knight. Retreating handed over the initiative for free.",
  },
  {
    coach: "The Operator",
    mode: "Founder",
    color: "var(--violet)",
    text: "Frame Loss. They applied pressure and you instantly accepted their frame — 'save the bishop.' You had counter-leverage. They touched your bishop; you could have touched their queen.",
  },
];

export default function Home() {
  return (
    <main className="flex-1">
      {/* ---- main menu ---- */}
      <MainMenu />

      {/* ---- one move, three voices ---- */}
      <section className="mx-auto max-w-6xl px-5 py-16 md:py-20">
        <p className="eyebrow">One engine · three voices</p>
        <h2 className="font-display text-3xl md:text-4xl mt-2 mb-3">
          The same mistake, coached three ways
        </h2>
        <p className="max-w-xl text-[var(--ivory-dim)] mb-8">
          Move 17 — your bishop is attacked, and you retreat. Here&apos;s how each
          coach tells you why.
        </p>
        <div className="grid gap-4 md:grid-cols-3">
          {VOICES.map((v) => (
            <article key={v.mode} className="card p-6 flex flex-col gap-3">
              <div className="flex items-center justify-between">
                <span
                  className="font-mono2 text-[11px] tracking-[0.18em] uppercase"
                  style={{ color: v.color }}
                >
                  {v.mode} mode
                </span>
                <span className="chip chip-pattern">Counterplay Miss</span>
              </div>
              <h3 className="font-display text-xl">{v.coach}</h3>
              <p className="text-[15px] leading-relaxed text-[var(--ivory-dim)] italic">
                “{v.text}”
              </p>
            </article>
          ))}
        </div>
      </section>

      {/* ---- three layers ---- */}
      <section className="border-y border-[var(--hair)] bg-[var(--obsidian-2)]/60">
        <div className="mx-auto max-w-6xl px-5 py-16">
          <p className="eyebrow">How it works</p>
          <h2 className="font-display text-3xl md:text-4xl mt-2 mb-10">
            Three layers on every move
          </h2>
          <div className="grid gap-8 md:grid-cols-3">
            <div>
              <span className="chip chip-good mb-3">Layer 1 · Engine</span>
              <h3 className="font-display text-lg mb-2">What happened</h3>
              <p className="text-sm leading-relaxed text-[var(--ivory-dim)]">
                Stockfish grades every move. Everyone stops here.
              </p>
            </div>
            <div>
              <span className="chip chip-pattern mb-3">Layer 2 · Mind Mirror</span>
              <h3 className="font-display text-lg mb-2">Why your mind did it</h3>
              <p className="text-sm leading-relaxed text-[var(--ivory-dim)]">
                Greed Trap. Tunnel Vision. Hope Chess. Frame Loss. The habit
                gets a name.
              </p>
            </div>
            <div>
              <span className="chip chip-inaccuracy mb-3">Layer 3 · Your coach</span>
              <h3 className="font-display text-lg mb-2">Said your way</h3>
              <p className="text-sm leading-relaxed text-[var(--ivory-dim)]">
                A royal coach for kids, an analyst for purists, an operator for
                deal-makers.
              </p>
            </div>
          </div>
        </div>
      </section>
    </main>
  );
}
