import { Chess, type Square } from "chess.js";
import type { MoveAnalysis, PatternId } from "./types";

const VALUE: Record<string, number> = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 };

function opp(c: "w" | "b"): "w" | "b" {
  return c === "w" ? "b" : "w";
}

function fileOf(square: string): number {
  return square.charCodeAt(0) - 97;
}

export interface MoveFacts {
  isCapture: boolean;
  givesCheck: boolean;
  wasAttacked: boolean; // the moved piece stood attacked before the move
  attackWasReal: boolean; // that attack actually won material if ignored
  threatCreated: boolean; // the move creates a new material threat
  bestWasForcing: boolean; // engine's best move was check/capture/threat
  bestIsCapture: boolean;
  priority: string;
  requiredPriority: string;
}

/** Cheap board-level facts about one played move, used by the pattern detectors. */
export function moveFacts(m: {
  from: string;
  to: string;
  piece: string;
  color: "w" | "b";
  san: string;
  captured?: string;
  fenBefore: string;
  fenAfter: string;
  bestUci: string;
  bestSan: string;
}): MoveFacts {
  const before = new Chess(m.fenBefore);
  const after = new Chess(m.fenAfter);
  const mover = m.color;
  const enemy = opp(mover);

  const isCapture = !!m.captured;
  const givesCheck = m.san.includes("+") || m.san.includes("#");

  // Was the moved piece attacked before the move?
  const attackers = before.attackers(m.from as Square, enemy);
  const defenders = before.attackers(m.from as Square, mover);
  const wasAttacked = attackers.length > 0;
  // The threat was "real" if an attacker was cheaper than the piece,
  // or the piece was outnumbered.
  let attackWasReal = false;
  if (wasAttacked) {
    const movedValue = VALUE[m.piece] ?? 0;
    const cheapest = Math.min(
      ...attackers.map((sq) => VALUE[before.get(sq as Square)?.type ?? "p"] ?? 0),
    );
    attackWasReal = cheapest < movedValue || attackers.length > defenders.length;
  }

  // Does the moved piece now threaten something bigger or loose?
  let threatCreated = false;
  for (const row of after.board()) {
    for (const cell of row) {
      if (!cell || cell.color !== enemy || cell.type === "k") continue;
      const atk = after.attackers(cell.square as Square, mover);
      if (!atk.includes(m.to as Square)) continue;
      const def = after.attackers(cell.square as Square, enemy);
      const targetValue = VALUE[cell.type];
      const movedValue = VALUE[m.piece] ?? 0;
      if (targetValue > movedValue || def.length === 0) {
        threatCreated = true;
      }
    }
  }

  // Facts about the engine's preferred move in the same position.
  const bestFrom = m.bestUci.slice(0, 2) as Square;
  const bestTo = m.bestUci.slice(2, 4) as Square;
  const bestIsCapture = !!before.get(bestTo);
  let bestGivesCheck = false;
  try {
    const probe = new Chess(m.fenBefore);
    probe.move({ from: bestFrom, to: bestTo, promotion: "q" });
    bestGivesCheck = probe.inCheck();
  } catch {
    // unplayable probe — leave as false
  }
  const bestWasForcing = bestIsCapture || bestGivesCheck;

  const priority = inferPriority({
    isCapture,
    givesCheck,
    threatCreated,
    wasAttacked,
    piece: m.piece,
    from: m.from,
    color: mover,
  });
  const requiredPriority = inferPriority({
    isCapture: bestIsCapture,
    givesCheck: bestGivesCheck,
    threatCreated: false,
    wasAttacked: false,
    piece: before.get(bestFrom)?.type ?? "p",
    from: bestFrom,
    color: mover,
  });

  return {
    isCapture,
    givesCheck,
    wasAttacked,
    attackWasReal,
    threatCreated,
    bestWasForcing,
    bestIsCapture,
    priority,
    requiredPriority,
  };
}

function inferPriority(f: {
  isCapture: boolean;
  givesCheck: boolean;
  threatCreated: boolean;
  wasAttacked: boolean;
  piece: string;
  from: string;
  color: "w" | "b";
}): string {
  if (f.givesCheck || f.threatCreated) return "Attack";
  if (f.isCapture) return "Material";
  if (f.wasAttacked) return "Safety";
  const homeRank = f.color === "w" ? "1" : "8";
  if ((f.piece === "n" || f.piece === "b") && f.from.endsWith(homeRank)) {
    return "Development";
  }
  if (f.piece === "k") return "King safety";
  return "Position";
}

/**
 * Layer-2 pattern detection for one move.
 * Heuristic by design — the language layer always says "suggests", never "was".
 */
export function detectPatterns(
  move: Pick<
    MoveAnalysis,
    "cpl" | "san" | "to" | "bestUci" | "evalBefore" | "mateBefore" | "mateAfter" | "color"
  >,
  facts: MoveFacts,
): PatternId[] {
  const out: PatternId[] = [];
  const { cpl } = move;
  const moverSign = move.color === "w" ? 1 : -1;
  const evalBeforeMover = move.evalBefore * moverSign;
  const hadMate = move.mateBefore !== null && move.mateBefore * moverSign > 0;
  const keptMate = move.mateAfter !== null && move.mateAfter * moverSign > 0;

  // Greed Trap — captured, badly, when the best move wasn't a capture.
  if (facts.isCapture && cpl >= 110 && !facts.bestIsCapture) {
    out.push("greed-trap");
  }

  // Counterplay Miss — retreated/reacted to pressure while a forcing move existed.
  if (
    facts.wasAttacked &&
    !facts.isCapture &&
    !facts.givesCheck &&
    facts.bestWasForcing &&
    cpl >= 80
  ) {
    out.push("counterplay-miss");
  }

  // Phantom Threat — answered a "threat" that couldn't actually hurt.
  if (facts.wasAttacked && !facts.attackWasReal && !facts.isCapture && cpl >= 90) {
    out.push("phantom-threat");
  }

  // Tunnel Vision — the answer lived on the other side of the board.
  const playedFile = fileOf(move.to);
  const bestFile = fileOf(move.bestUci.slice(2, 4));
  if (Math.abs(playedFile - bestFile) >= 4 && cpl >= 110) {
    out.push("tunnel-vision");
  }

  // Hope Chess — created a one-move threat that loses to the obvious reply.
  if (facts.threatCreated && !facts.isCapture && !facts.givesCheck && cpl >= 140) {
    out.push("hope-chess");
  }

  // Mission Drift — clearly winning (or had mate) and wandered off the win.
  if ((hadMate && !keptMate) || (evalBeforeMover >= 600 && cpl >= 140)) {
    out.push("mission-drift");
  }

  return out;
}

/**
 * Frame Loss is a sequence pattern: three or more consecutive moves by the
 * same player that only react to pressure. Tags the move that started it.
 */
export function detectFrameLoss(moves: MoveAnalysis[]): void {
  for (const color of ["w", "b"] as const) {
    const own = moves.filter((m) => m.color === color);
    let streakStart = -1;
    let streak = 0;
    for (let i = 0; i < own.length; i++) {
      if (own[i].responding && !own[i].forcing) {
        if (streak === 0) streakStart = i;
        streak++;
        if (streak === 3 && !own[streakStart].patterns.includes("frame-loss")) {
          own[streakStart].patterns.push("frame-loss");
        }
      } else {
        streak = 0;
      }
    }
  }
}
