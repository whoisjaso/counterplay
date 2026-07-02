export type Layer1 =
  | "best"
  | "excellent"
  | "good"
  | "inaccuracy"
  | "mistake"
  | "blunder";

export type PatternId =
  | "greed-trap"
  | "tunnel-vision"
  | "hope-chess"
  | "counterplay-miss"
  | "frame-loss"
  | "mission-drift"
  | "phantom-threat";

export type CoachId = "royal" | "classic" | "founder";

export type Color = "w" | "b";

export interface MoveAnalysis {
  ply: number; // 1-based
  moveNumber: number;
  color: Color;
  san: string;
  from: string;
  to: string;
  piece: string;
  captured?: string;
  fenBefore: string;
  fenAfter: string;
  /** centipawns from White's point of view (mate mapped to ±10000-ish) */
  evalBefore: number;
  evalAfter: number;
  mateBefore: number | null; // moves to mate, White POV sign
  mateAfter: number | null;
  bestUci: string;
  bestSan: string;
  /** centipawn loss for the mover, >= 0 */
  cpl: number;
  label: Layer1;
  patterns: PatternId[];
  /** move creates pressure: check, capture, or new threat */
  forcing: boolean;
  /** move reacts to opponent pressure: retreat/defense of an attacked piece */
  responding: boolean;
  /** inferred top priority of the played move */
  priority: string;
  /** what the engine's best move prioritized */
  requiredPriority: string;
}

export interface KeyMoment {
  ply: number; // index into moves is ply-1
  kind: "mistake" | "bright"; // worst swings vs. best find
}

export interface GameAnalysis {
  headers: Record<string, string>;
  moves: MoveAnalysis[];
  accuracy: { w: number; b: number };
  /** 0-100: share of initiative — above 50 means forcing more than reacting */
  frameControl: { w: number; b: number };
  keyMoments: KeyMoment[];
  patternCounts: { w: PatternCount[]; b: PatternCount[] };
}

export interface PatternCount {
  id: PatternId;
  count: number;
}

export interface SearchResult {
  /** centipawns, side-to-move POV; null when a mate score was reported */
  cp: number | null;
  /** moves to mate, side-to-move POV; null when cp was reported */
  mate: number | null;
  bestUci: string | null;
}
