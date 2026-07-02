"use client";

/**
 * Persona medallion. Procedural SVG today; when AI-painted portraits land in
 * /public/avatars/<id>.png, pass `src` and the medallion frames the image
 * with the same ring — zero refactor.
 */

export interface AvatarProps {
  glyph: string;
  /** persona accent hues, e.g. ["#5b4b8a", "#2e2749"] */
  hues?: [string, string];
  size?: number;
  src?: string;
  alt?: string;
  glow?: boolean;
}

export default function Avatar({
  glyph,
  hues = ["#544679", "#2e2749"],
  size = 48,
  src,
  alt = "",
  glow = false,
}: AvatarProps) {
  const id = `av-${hues[0].replace("#", "")}`;
  return (
    <span
      className="inline-block shrink-0"
      style={{
        width: size,
        height: size,
        filter: glow ? "drop-shadow(0 0 10px rgba(201,169,106,0.45))" : undefined,
        transition: "filter 0.3s ease",
      }}
    >
      <svg viewBox="0 0 100 100" width={size} height={size} role="img" aria-label={alt}>
        <defs>
          <radialGradient id={`${id}-bg`} cx="38%" cy="30%" r="80%">
            <stop offset="0%" stopColor={hues[0]} />
            <stop offset="100%" stopColor={hues[1]} />
          </radialGradient>
          <linearGradient id={`${id}-ring`} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#e3c98f" />
            <stop offset="45%" stopColor="#b08a3e" />
            <stop offset="70%" stopColor="#8f6e2c" />
            <stop offset="100%" stopColor="#d9bc7d" />
          </linearGradient>
          {src && (
            <clipPath id={`${id}-clip`}>
              <circle cx="50" cy="50" r="42" />
            </clipPath>
          )}
        </defs>
        <circle cx="50" cy="50" r="47" fill={`url(#${id}-ring)`} />
        <circle cx="50" cy="50" r="43.5" fill="#17131f" />
        <circle cx="50" cy="50" r="42" fill={`url(#${id}-bg)`} />
        {src ? (
          <image
            href={src}
            x="8"
            y="8"
            width="84"
            height="84"
            clipPath={`url(#${id}-clip)`}
            preserveAspectRatio="xMidYMid slice"
          />
        ) : (
          <text
            x="50"
            y="50"
            textAnchor="middle"
            dominantBaseline="central"
            fontSize="46"
            fill="#e9dcbd"
            style={{ fontFamily: "'Segoe UI Symbol', serif" }}
          >
            {glyph}
          </text>
        )}
        {/* top-left sheen */}
        <ellipse cx="38" cy="26" rx="24" ry="12" fill="rgba(255,255,255,0.10)" />
      </svg>
    </span>
  );
}
