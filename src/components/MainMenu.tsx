"use client";

import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import { sounds } from "@/lib/sound";

/**
 * The game main menu. PLAY drops you straight into a match (quick play);
 * BOTS opens the opponent picker. Locked buttons react — nothing plays dead.
 */
export default function MainMenu() {
  const [shaking, setShaking] = useState(false);
  const [storyNote, setStoryNote] = useState(false);

  const storyLocked = () => {
    sounds.play("illegal");
    setShaking(true);
    setStoryNote(true);
    window.setTimeout(() => setShaking(false), 500);
    window.setTimeout(() => setStoryNote(false), 2200);
  };

  return (
    <section className="main-menu-bg min-h-[calc(100dvh-56px)] flex flex-col items-center justify-center px-5 py-12">
      <div className="text-3xl mb-1 rise-in" aria-hidden="true">
        👑
      </div>
      <h1 className="game-title text-6xl md:text-8xl leading-none text-center rise-in">
        Counterplay
      </h1>
      <div className="ribbon mt-5 mb-9 rise-in rise-in-1">
        ✦ Before you retreat, find the counter ✦
      </div>

      <nav className="w-full max-w-[420px] flex flex-col gap-3.5" aria-label="Main menu">
        <Link href="/play?quick=1" className="img-btn rise-in rise-in-1">
          <Image src="/ui/btn-play.png" alt="Play — jump straight into a game" width={1080} height={212} priority />
        </Link>
        <Link href="/review" className="img-btn rise-in rise-in-2">
          <Image src="/ui/btn-mind.png" alt="Mind Mirror — review any game free" width={1080} height={168} />
        </Link>
        <Link href="/play" className="img-btn rise-in rise-in-2">
          <Image src="/ui/btn-bots.png" alt="Bots — choose your opponent" width={1080} height={168} />
        </Link>
        <Link href="/mind" className="img-btn rise-in rise-in-3">
          <Image src="/ui/btn-profile.png" alt="Profile — your chess mind" width={1080} height={168} />
        </Link>
        <button
          className="img-btn rise-in rise-in-3 relative !cursor-pointer"
          style={{
            opacity: 0.62,
            animation: shaking ? "shake 0.45s ease" : undefined,
          }}
          onClick={storyLocked}
          aria-label="Story Mode — coming soon"
        >
          <Image src="/ui/btn-story.png" alt="" width={1080} height={172} />
          <span className="absolute top-1/2 right-14 -translate-y-1/2 chip chip-inaccuracy">
            Soon
          </span>
        </button>
        {storyNote && (
          <p className="text-center font-mono2 text-[11.5px] tracking-[0.12em] text-[var(--gold)] -mt-1">
            The kingdoms are still being built. Story Mode is coming.
          </p>
        )}
        <Link href="/online" className="btn btn-gold !py-3.5 rise-in rise-in-3">
          ⚔️ Challenge a friend online
        </Link>
      </nav>

      <p className="mt-8 font-mono2 text-[10.5px] tracking-[0.2em] uppercase text-[var(--ivory-dim)]">
        Free forever · no account · runs in your browser
      </p>
    </section>
  );
}
