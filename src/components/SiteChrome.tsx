"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect } from "react";
import { sounds } from "@/lib/sound";

/** Every button in the app clicks with sound — one listener, zero wiring. */
export function GlobalClickSound() {
  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      const el = e.target as HTMLElement | null;
      if (el?.closest?.(".btn, .img-btn, .seg button, .swatch, .menu-tile")) {
        sounds.play("select");
      }
    };
    document.addEventListener("click", onClick, true);
    return () => document.removeEventListener("click", onClick, true);
  }, []);
  return null;
}

/** Header and footer hide on /play — the game owns the whole screen there. */

export function SiteHeader() {
  const pathname = usePathname();
  if (pathname?.startsWith("/play")) return null;
  return (
    <header className="border-b border-[var(--hair)] bg-[var(--obsidian-2)]/80 backdrop-blur sticky top-0 z-50">
      <div className="mx-auto max-w-6xl px-5 h-14 flex items-center justify-between">
        <Link href="/" className="flex items-center gap-2.5 font-display text-xl tracking-tight text-[var(--ivory)]">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/avatars/lion.png"
            alt=""
            width={30}
            height={30}
            className="rounded-full border border-[var(--gold-deep)]"
          />
          Counter<span className="text-[var(--gold)] -ml-2">play</span>
        </Link>
        <nav className="flex items-center gap-2">
          <Link href="/play" className="btn !py-2 !px-4">
            Play
          </Link>
          <Link href="/online" className="btn !py-2 !px-4">
            Online
          </Link>
          <Link href="/mind" className="btn !py-2 !px-4">
            Mind
          </Link>
          <Link href="/review" className="btn btn-gold !py-2 !px-4">
            Review
          </Link>
        </nav>
      </div>
    </header>
  );
}

export function SiteFooter() {
  const pathname = usePathname();
  if (pathname?.startsWith("/play")) return null;
  return (
    <footer className="border-t border-[var(--hair)] mt-16">
      <div className="mx-auto max-w-6xl px-5 py-6 flex flex-wrap items-center justify-between gap-3 font-mono2 text-[11px] tracking-wider text-[var(--dim)]">
        <span>COUNTERPLAY · BEFORE YOU RETREAT, FIND THE COUNTER.</span>
        <span>
          ANALYSIS BY{" "}
          <a
            className="underline hover:text-[var(--gold)]"
            href="https://github.com/official-stockfish/Stockfish"
            target="_blank"
            rel="noopener noreferrer"
          >
            STOCKFISH
          </a>{" "}
          (GPLv3 ·{" "}
          <a className="underline hover:text-[var(--gold)]" href="/engine/LICENSE-stockfish.txt" target="_blank">
            LICENSE
          </a>
          ) · RUNS IN YOUR BROWSER — YOUR GAMES NEVER LEAVE YOUR DEVICE
        </span>
      </div>
    </footer>
  );
}
