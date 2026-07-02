"use client";

import { useEffect, useState } from "react";
import { Chessboard } from "react-chessboard";
import { sounds } from "@/lib/sound";

/* eslint-disable @next/next/no-img-element */
const PIECE_IDS = ["wK", "wQ", "wR", "wB", "wN", "wP", "bK", "bQ", "bR", "bB", "bN", "bP"] as const;
const CUSTOM_PIECES = Object.fromEntries(
  PIECE_IDS.map((id) => [
    id,
    ({ squareWidth, isDragging }: { squareWidth: number; isDragging: boolean }) => (
      <img
        src={`/pieces/${id}.png`}
        alt={id}
        draggable={false}
        style={{
          width: squareWidth,
          height: squareWidth,
          objectFit: "contain",
          padding: squareWidth * 0.05,
          filter: isDragging
            ? "drop-shadow(0 10px 12px rgba(0,0,0,0.6))"
            : "drop-shadow(0 5px 6px rgba(0,0,0,0.5))",
          pointerEvents: "none",
        }}
      />
    ),
  ]),
);

export interface CpBoardProps {
  fen: string;
  orientation?: "white" | "black";
  arePiecesDraggable?: boolean;
  lastMove?: { from: string; to: string } | null;
  /** draw an arrow for the engine's better idea */
  arrow?: { from: string; to: string } | null;
  animationMs?: number;
  /* ---- interactive (click-to-move) mode ---- */
  interactive?: boolean;
  /** legal destination squares for the piece on `square`; [] if not selectable */
  getLegalTargets?: (square: string) => string[];
  /** attempt a move; return true if it was legal and applied */
  onMoveAttempt?: (from: string, to: string) => boolean;
  /** square of a king currently in check (gets the red glow) */
  checkSquare?: string | null;
  /** board theme colors */
  lightColor?: string;
  darkColor?: string;
}

const S = {
  lastFrom: { boxShadow: "inset 0 0 0 999px rgba(201,169,106,0.26)" },
  lastTo: { boxShadow: "inset 0 0 0 999px rgba(201,169,106,0.38)" },
  selected: {
    boxShadow: "inset 0 0 0 3px rgba(201,169,106,0.95), inset 0 0 22px rgba(201,169,106,0.35)",
  },
  dot: {
    background: "radial-gradient(circle, rgba(201,169,106,0.55) 21%, transparent 24%)",
    cursor: "pointer",
  },
  ring: {
    background:
      "radial-gradient(circle, transparent 56%, rgba(196,100,90,0.65) 60%, rgba(196,100,90,0.65) 72%, transparent 76%)",
    cursor: "pointer",
  },
  check: {
    animation: "checkpulse 1.15s ease-in-out infinite",
  },
} as const;

export default function CpBoard({
  fen,
  orientation = "white",
  arePiecesDraggable = false,
  lastMove,
  arrow,
  animationMs = 180,
  interactive = false,
  getLegalTargets,
  onMoveAttempt,
  checkSquare,
  lightColor = "#eae0c9",
  darkColor = "#43385e",
}: CpBoardProps) {
  const [selected, setSelected] = useState<string | null>(null);
  const [targets, setTargets] = useState<string[]>([]);

  // Position changed under us (engine replied, review seek) — drop stale selection.
  useEffect(() => {
    setSelected(null);
    setTargets([]);
  }, [fen]);

  const clearSelection = () => {
    setSelected(null);
    setTargets([]);
  };

  const trySelect = (square: string) => {
    const t = getLegalTargets?.(square) ?? [];
    if (t.length > 0) {
      setSelected(square);
      setTargets(t);
      sounds.play("select");
    } else {
      clearSelection();
    }
  };

  const handleSquareClick = (square: string) => {
    if (!interactive || !onMoveAttempt) return;
    if (selected) {
      if (square === selected) {
        clearSelection();
        return;
      }
      if (targets.includes(square)) {
        const ok = onMoveAttempt(selected, square);
        clearSelection();
        if (!ok) sounds.play("illegal");
        return;
      }
    }
    trySelect(square);
  };

  const handleDrop = (source: string, target: string): boolean => {
    if (!onMoveAttempt) return false;
    clearSelection();
    return onMoveAttempt(source, target);
  };

  // Capture targets = target squares that hold a piece; detect from FEN board part.
  const occupied = new Set<string>();
  {
    const rows = fen.split(" ")[0].split("/");
    for (let r = 0; r < 8; r++) {
      let file = 0;
      for (const ch of rows[r]) {
        if (/\d/.test(ch)) file += parseInt(ch, 10);
        else {
          occupied.add(String.fromCharCode(97 + file) + (8 - r));
          file++;
        }
      }
    }
  }

  const squareStyles: Record<string, Record<string, string>> = {};
  const put = (sq: string, style: object) => {
    squareStyles[sq] = { ...(squareStyles[sq] ?? {}), ...style } as Record<string, string>;
  };
  if (lastMove) {
    put(lastMove.from, S.lastFrom);
    put(lastMove.to, S.lastTo);
  }
  if (checkSquare) put(checkSquare, S.check);
  if (selected) put(selected, S.selected);
  for (const t of targets) put(t, occupied.has(t) ? S.ring : S.dot);

  return (
    <div className="board-frame">
      <Chessboard
        position={fen}
        boardOrientation={orientation}
        onSquareClick={interactive ? (sq) => handleSquareClick(sq as string) : undefined}
        onPieceDrop={interactive ? (s, t) => handleDrop(s, t) : undefined}
        arePiecesDraggable={interactive && arePiecesDraggable}
        animationDuration={animationMs}
        customLightSquareStyle={{ backgroundColor: lightColor }}
        customDarkSquareStyle={{ backgroundColor: darkColor }}
        customSquareStyles={squareStyles}
        customBoardStyle={{ borderRadius: "5px" }}
        customPieces={CUSTOM_PIECES}
        customArrows={arrow ? [[arrow.from as never, arrow.to as never, "#8d7bc4"]] : []}
        customNotationStyle={{ fontFamily: "Consolas, monospace", fontSize: "11px" }}
      />
    </div>
  );
}
