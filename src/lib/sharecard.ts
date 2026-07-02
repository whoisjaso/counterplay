/**
 * Share cards — 1080×1080 PNGs drawn on canvas, no server round-trip.
 * The viral loop: a moment, its mindset diagnosis, and the reset phrase.
 */

export interface MomentCardOpts {
  title: string; // "Treasure Trap"
  chipLabel: string; // "Oops Moment" / "Blunder" / …
  moveText: string; // "Move 18 … Qxe5"
  coachLine: string;
  reset: string | null;
  fen: string;
  boardLight?: string;
  boardDark?: string;
}

const GLYPHS: Record<string, string> = {
  p: "♟", n: "♞", b: "♝", r: "♜", q: "♛", k: "♚",
  P: "♟", N: "♞", B: "♝", R: "♜", Q: "♛", K: "♚",
};

function wrapText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
): string[] {
  const words = text.split(" ");
  const lines: string[] = [];
  let line = "";
  for (const w of words) {
    const probe = line ? `${line} ${w}` : w;
    if (ctx.measureText(probe).width > maxWidth && line) {
      lines.push(line);
      line = w;
    } else {
      line = probe;
    }
  }
  if (line) lines.push(line);
  return lines;
}

function drawBoard(
  ctx: CanvasRenderingContext2D,
  fen: string,
  x: number,
  y: number,
  size: number,
  light: string,
  dark: string,
): void {
  const sq = size / 8;
  const rows = fen.split(" ")[0].split("/");
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      ctx.fillStyle = (r + c) % 2 === 0 ? light : dark;
      ctx.fillRect(x + c * sq, y + r * sq, sq, sq);
    }
  }
  // gold frame
  ctx.strokeStyle = "#b08a3e";
  ctx.lineWidth = 4;
  ctx.strokeRect(x - 2, y - 2, size + 4, size + 4);

  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  for (let r = 0; r < 8; r++) {
    let c = 0;
    for (const ch of rows[r]) {
      if (/\d/.test(ch)) {
        c += parseInt(ch, 10);
        continue;
      }
      const cx = x + c * sq + sq / 2;
      const cy = y + r * sq + sq / 2 + sq * 0.04;
      const isWhite = ch === ch.toUpperCase();
      ctx.font = `${sq * 0.82}px "Segoe UI Symbol", serif`;
      if (isWhite) {
        ctx.fillStyle = "#f5f1e6";
        ctx.fillText(GLYPHS[ch], cx, cy);
        ctx.strokeStyle = "rgba(23,19,31,0.75)";
        ctx.lineWidth = 1.5;
        ctx.strokeText(GLYPHS[ch], cx, cy);
      } else {
        ctx.fillStyle = "#1d1728";
        ctx.fillText(GLYPHS[ch], cx, cy);
        ctx.strokeStyle = "rgba(201,169,106,0.55)";
        ctx.lineWidth = 1.25;
        ctx.strokeText(GLYPHS[ch], cx, cy);
      }
      c++;
    }
  }
}

export async function generateMomentCard(opts: MomentCardOpts): Promise<Blob> {
  const W = 1080;
  const H = 1080;
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas unavailable");

  // background
  const bg = ctx.createLinearGradient(0, 0, W, H);
  bg.addColorStop(0, "#1b1526");
  bg.addColorStop(1, "#14101b");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);
  // ambient glow
  const glow = ctx.createRadialGradient(W / 2, 300, 60, W / 2, 300, 700);
  glow.addColorStop(0, "rgba(201,169,106,0.10)");
  glow.addColorStop(1, "rgba(201,169,106,0)");
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, W, H);
  // gold border
  ctx.strokeStyle = "#b08a3e";
  ctx.lineWidth = 3;
  ctx.strokeRect(28, 28, W - 56, H - 56);

  // wordmark
  ctx.textAlign = "center";
  ctx.textBaseline = "alphabetic";
  ctx.font = "600 34px 'Palatino Linotype', Georgia, serif";
  ctx.fillStyle = "#f5f1e6";
  ctx.fillText("Counterplay", W / 2, 96);
  ctx.font = "22px Consolas, monospace";
  ctx.fillStyle = "#857b9e";
  ctx.fillText("M I N D   M I R R O R", W / 2, 130);

  // title
  ctx.font = "600 74px 'Palatino Linotype', Georgia, serif";
  ctx.fillStyle = "#c9a96a";
  ctx.fillText(opts.title, W / 2, 226);

  // chip + move
  ctx.font = "24px Consolas, monospace";
  ctx.fillStyle = "#8d7bc4";
  ctx.fillText(`${opts.chipLabel.toUpperCase()}  ·  ${opts.moveText}`, W / 2, 272);

  // board
  const boardSize = 430;
  drawBoard(
    ctx,
    opts.fen,
    (W - boardSize) / 2,
    310,
    boardSize,
    opts.boardLight ?? "#eae0c9",
    opts.boardDark ?? "#43385e",
  );

  // coach line
  ctx.font = "italic 31px Georgia, serif";
  ctx.fillStyle = "#d9d3e4";
  const lines = wrapText(ctx, `“${opts.coachLine}”`, W - 220);
  let ty = 810;
  for (const line of lines.slice(0, 4)) {
    ctx.fillText(line, W / 2, ty);
    ty += 44;
  }

  // reset phrase
  if (opts.reset) {
    ctx.font = "26px Consolas, monospace";
    ctx.fillStyle = "#c9a96a";
    ctx.fillText(`RESET · “${opts.reset}”`, W / 2, ty + 26);
  }

  // footer
  ctx.font = "21px Consolas, monospace";
  ctx.fillStyle = "#857b9e";
  ctx.fillText("chess that shows how your mind moves", W / 2, H - 66);

  return new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("toBlob failed"))), "image/png");
  });
}

/** Native share on mobile, download on desktop. */
export async function shareBlob(blob: Blob, filename: string, title: string): Promise<void> {
  const file = new File([blob], filename, { type: "image/png" });
  const nav = navigator as Navigator & {
    canShare?: (d: { files: File[] }) => boolean;
    share?: (d: { files: File[]; title: string }) => Promise<void>;
  };
  if (nav.canShare?.({ files: [file] }) && nav.share) {
    try {
      await nav.share({ files: [file], title });
      return;
    } catch {
      // user cancelled or share failed — fall through to download
    }
  }
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}
