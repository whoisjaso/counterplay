"use client";

/**
 * Capture particles. Bursts are positioned in board-percentage space so they
 * track any board size. Pure CSS animation — cheap enough for mobile.
 */

export interface Burst {
  id: number;
  xPct: number;
  yPct: number;
  kind: "capture" | "royal";
}

const CAPTURE_COLORS = ["#c9a96a", "#e3c98f", "#8d7bc4", "#eae0c9", "#b08a3e"];
const ROYAL_COLORS = ["#e3c98f", "#c9a96a", "#fdf3d7", "#b08a3e"];

/** deterministic pseudo-random so renders stay stable per burst */
function prand(seed: number): number {
  const x = Math.sin(seed * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
}

export default function ParticleLayer({ bursts }: { bursts: Burst[] }) {
  return (
    <div className="particle-layer" aria-hidden="true">
      {bursts.map((b) => {
        const colors = b.kind === "royal" ? ROYAL_COLORS : CAPTURE_COLORS;
        const n = b.kind === "royal" ? 18 : 12;
        return (
          <div key={b.id} className="burst" style={{ left: `${b.xPct}%`, top: `${b.yPct}%` }}>
            <span className="flash" />
            {Array.from({ length: n }, (_, i) => {
              const angle = (i / n) * Math.PI * 2 + prand(b.id + i) * 0.9;
              const dist = 26 + prand(b.id * 7 + i) * 44;
              const dx = Math.cos(angle) * dist;
              const dy = Math.sin(angle) * dist - 10;
              return (
                <span
                  key={i}
                  style={
                    {
                      "--dx": `${dx.toFixed(0)}px`,
                      "--dy": `${dy.toFixed(0)}px`,
                      "--clr": colors[i % colors.length],
                      "--dur": `${(0.45 + prand(b.id * 13 + i) * 0.35).toFixed(2)}s`,
                    } as React.CSSProperties
                  }
                />
              );
            })}
          </div>
        );
      })}
    </div>
  );
}

/** board square -> percentage coordinates, honoring orientation */
export function squareToPct(
  square: string,
  orientation: "white" | "black",
): { xPct: number; yPct: number } {
  const file = square.charCodeAt(0) - 97;
  const rank = parseInt(square[1], 10);
  const col = orientation === "white" ? file : 7 - file;
  const row = orientation === "white" ? 8 - rank : rank - 1;
  return { xPct: (col + 0.5) * 12.5, yPct: (row + 0.5) * 12.5 };
}
