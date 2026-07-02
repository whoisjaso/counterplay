"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import Avatar from "@/components/Avatar";
import { buildProfile, loadHistory, type MindProfile } from "@/lib/profile";
import { PATTERN_NAMES } from "@/lib/voice";

export default function MindPage() {
  const [profile, setProfile] = useState<MindProfile | null>(null);

  useEffect(() => {
    setProfile(buildProfile(loadHistory()));
  }, []);

  if (!profile) return null;
  const a = profile.archetype;
  const locked = profile.games < 3;

  return (
    <main className="flex-1 mx-auto w-full max-w-3xl px-5 py-14">
      {/* archetype hero */}
      <div className="card p-8 md:p-10 text-center rise-in">
        <div className="flex justify-center mb-4">
          <Avatar glyph={a.glyph} hues={a.hues} size={96} alt={a.name} glow />
        </div>
        <p className="eyebrow mb-1">Your chess mind</p>
        <h1 className="font-display text-4xl md:text-5xl mb-3">{a.name}</h1>
        <p className="text-lg text-[var(--ivory-dim)] italic max-w-md mx-auto">“{a.line}”</p>

        {/* stat pills */}
        <div className="flex justify-center gap-3 mt-7 flex-wrap">
          <StatPill label="games" value={String(profile.games)} />
          <StatPill label="accuracy" value={locked ? "—" : `${profile.avgAccuracy}%`} />
          <StatPill label="frame control" value={locked ? "—" : `${profile.avgFrame}`} />
        </div>
      </div>

      {locked ? (
        <div className="card p-8 mt-6 text-center rise-in rise-in-1">
          <p className="font-display text-2xl mb-2">
            {3 - profile.games} more reviewed {profile.games === 2 ? "game" : "games"} to unlock your archetype
          </p>
          <p className="text-[var(--ivory-dim)] mb-6">
            Play, finish, review. The board does the rest.
          </p>
          <Link href="/play" className="btn btn-gold !px-10 !py-4">
            Play now
          </Link>
        </div>
      ) : (
        <>
          {/* strengths & blind spots — one line each, no essays */}
          <div className="grid gap-4 sm:grid-cols-2 mt-6">
            <div className="card p-6 rise-in rise-in-1">
              <p className="eyebrow mb-3" style={{ color: "var(--green)" }}>
                ⚡ Strengths
              </p>
              <ul className="space-y-2">
                {profile.strengths.map((s) => (
                  <li key={s} className="text-[15px] text-[var(--ivory)]">
                    {s}
                  </li>
                ))}
              </ul>
            </div>
            <div className="card p-6 rise-in rise-in-2">
              <p className="eyebrow mb-3" style={{ color: "var(--crimson)" }}>
                ◎ Blind spots
              </p>
              {profile.blindspots.length > 0 ? (
                <ul className="space-y-2">
                  {profile.blindspots.map((s) => (
                    <li key={s} className="text-[15px] text-[var(--ivory)]">
                      {s}
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-[15px] text-[var(--ivory-dim)]">None recurring yet. Keep playing.</p>
              )}
              <div className="flex flex-wrap gap-1.5 mt-4">
                {profile.topPatterns.map((p) => (
                  <span key={p.id} className="chip chip-pattern">
                    {PATTERN_NAMES[p.id]} × {p.count}
                  </span>
                ))}
              </div>
            </div>
          </div>

          {/* life translations — one sentence each */}
          <p className="eyebrow mt-10 mb-4">How this mind may show up off the board</p>
          <div className="grid gap-4 sm:grid-cols-3">
            <LifeCard emoji="💘" title="Dating" text={a.dating} delay="rise-in-1" />
            <LifeCard emoji="💼" title="Business" text={a.business} delay="rise-in-2" />
            <LifeCard emoji="🎯" title="Goals" text={a.goals} delay="rise-in-3" />
          </div>
          <p className="font-mono2 text-[10.5px] tracking-[0.14em] uppercase text-[var(--dim)] mt-4">
            Based on {profile.games} reviewed games — patterns, not prophecy.
          </p>
        </>
      )}
    </main>
  );
}

function StatPill({ label, value }: { label: string; value: string }) {
  return (
    <div className="px-5 py-2.5 rounded-full border border-[var(--hair)] bg-[var(--obsidian-2)]">
      <span className="font-display text-xl mr-2" style={{ fontVariantNumeric: "tabular-nums" }}>
        {value}
      </span>
      <span className="font-mono2 text-[10.5px] tracking-[0.14em] uppercase text-[var(--dim)]">
        {label}
      </span>
    </div>
  );
}

function LifeCard({
  emoji,
  title,
  text,
  delay,
}: {
  emoji: string;
  title: string;
  text: string;
  delay: string;
}) {
  return (
    <div className={`card p-6 rise-in ${delay}`}>
      <div className="text-3xl mb-2">{emoji}</div>
      <div className="font-display text-lg mb-1.5">{title}</div>
      <p className="text-[14px] leading-relaxed text-[var(--ivory-dim)]">{text}</p>
    </div>
  );
}
