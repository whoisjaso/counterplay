import type { PatternId } from "./types";

/**
 * The Mind Profile — a persistent picture of how this player thinks,
 * built from their reviewed games. Framed as "your games suggest",
 * never as clinical claims. Simple on the surface, layered underneath.
 */

export interface GameRecord {
  at: string; // ISO date
  accuracy: number;
  frame: number; // frame control 0-100
  patterns: Partial<Record<PatternId, number>>;
  result: "win" | "loss" | "draw" | "unknown";
  moves: number;
}

const KEY = "cp:history";
const MAX_RECORDS = 200;

export function saveGameRecord(rec: GameRecord): void {
  try {
    const list = loadHistory();
    list.push(rec);
    localStorage.setItem(KEY, JSON.stringify(list.slice(-MAX_RECORDS)));
  } catch {
    // storage unavailable
  }
}

export function loadHistory(): GameRecord[] {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export interface Archetype {
  id: string;
  name: string;
  glyph: string;
  hues: [string, string];
  line: string; // one sentence
  dating: string;
  business: string;
  goals: string;
}

const ARCHETYPES: Record<PatternId | "operator" | "unwritten", Archetype> = {
  "greed-trap": {
    id: "treasure-hunter",
    name: "The Treasure Hunter",
    glyph: "♛",
    hues: ["#8a6f33", "#3a2e17"],
    line: "You see value everywhere. Sometimes that is the trap.",
    dating: "You fall fast for shiny signals. Vet the whole person, not the highlight reel.",
    business: "You chase visible upside. Price the hidden liability before you sign.",
    goals: "You collect quick wins. Pick one crown and march to it.",
  },
  "tunnel-vision": {
    id: "laser",
    name: "The Laser",
    glyph: "♜",
    hues: ["#546587", "#232a3a"],
    line: "Deep focus, narrow beam.",
    dating: "You lock onto one thing about someone. Scan the whole board before you commit.",
    business: "You grind the deal in front of you and miss the better one beside it.",
    goals: "One goal at full brightness. Schedule a weekly wide-angle check.",
  },
  "hope-chess": {
    id: "dreamer",
    name: "The Dreamer",
    glyph: "♝",
    hues: ["#6d5580", "#2c2236"],
    line: "Your plans need the other side to blink.",
    dating: "You hint and hope. Say the quiet part — force the clarity.",
    business: "Your deals work only if nobody reads the fine print. Build ones that survive sharp eyes.",
    goals: "Wishes need enforcement. Attach a deadline that doesn't need luck.",
  },
  "counterplay-miss": {
    id: "guardian",
    name: "The Guardian",
    glyph: "♞",
    hues: ["#5d7a5f", "#28352b"],
    line: "You protect first and punch rarely.",
    dating: "You step back when pressed. State a need instead of retreating.",
    business: "You accept their frame under pressure. Counter before you concede.",
    goals: "You defend routines instead of attacking milestones. One bold move a week.",
  },
  "frame-loss": {
    id: "diplomat",
    name: "The Diplomat",
    glyph: "♟",
    hues: ["#7a6a4a", "#332c1e"],
    line: "You answer every question but ask few.",
    dating: "You mirror their agenda. Bring your own question to the table.",
    business: "Whoever asks the questions owns the room. Start asking.",
    goals: "Your calendar answers other people. Block hours that answer you.",
  },
  "mission-drift": {
    id: "wanderer",
    name: "The Wanderer",
    glyph: "♚",
    hues: ["#875a54", "#372423"],
    line: "Strong starts, drifting finishes.",
    dating: "You ease off once it's going well. Keep courting after the win.",
    business: "You chase side metrics mid-close. Finish the deal first.",
    goals: "You start five and finish one. Close before you open.",
  },
  "phantom-threat": {
    id: "sentinel",
    name: "The Sentinel",
    glyph: "♖",
    hues: ["#4a6a75", "#1e2c31"],
    line: "You see danger that isn't there.",
    dating: "You defend against ghosts. Verify before you retreat.",
    business: "You pay real money for bluffs. Price a threat before answering it.",
    goals: "Imagined obstacles cost real time. Test the fear, then move.",
  },
  operator: {
    id: "operator",
    name: "The Operator",
    glyph: "♔",
    hues: ["#8a6f33", "#3a2e17"],
    line: "You ask the questions. They answer.",
    dating: "You lead with intent. Keep the warmth in the frame.",
    business: "You control tempo. Teach it. Scale it.",
    goals: "You convert. Raise the target.",
  },
  unwritten: {
    id: "unwritten",
    name: "The Unwritten",
    glyph: "♙",
    hues: ["#544679", "#2e2749"],
    line: "Your chess mind hasn't shown itself yet.",
    dating: "Play a few games — the board will talk.",
    business: "Every review adds a page to this profile.",
    goals: "Three reviewed games unlock your archetype.",
  },
};

export interface MindProfile {
  games: number;
  wins: number;
  avgAccuracy: number;
  avgFrame: number;
  topPatterns: { id: PatternId; count: number }[];
  archetype: Archetype;
  strengths: string[];
  blindspots: string[];
}

export function buildProfile(history: GameRecord[]): MindProfile {
  const games = history.length;
  const wins = history.filter((h) => h.result === "win").length;
  const avg = (xs: number[]) =>
    xs.length ? Math.round((xs.reduce((a, b) => a + b, 0) / xs.length) * 10) / 10 : 0;
  const avgAccuracy = avg(history.map((h) => h.accuracy));
  const avgFrame = avg(history.map((h) => h.frame));

  const totals = new Map<PatternId, number>();
  for (const h of history) {
    for (const [id, n] of Object.entries(h.patterns)) {
      totals.set(id as PatternId, (totals.get(id as PatternId) ?? 0) + (n ?? 0));
    }
  }
  const topPatterns = [...totals.entries()]
    .map(([id, count]) => ({ id, count }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 3);

  let archetype: Archetype;
  if (games < 3) archetype = ARCHETYPES.unwritten;
  else if (topPatterns.length === 0 || (avgFrame >= 58 && avgAccuracy >= 78))
    archetype = ARCHETYPES.operator;
  else archetype = ARCHETYPES[topPatterns[0].id];

  const strengths: string[] = [];
  if (avgFrame >= 55) strengths.push("You set the agenda — opponents react to you.");
  if (avgAccuracy >= 78) strengths.push("Precise under pressure.");
  if (wins / Math.max(1, games) >= 0.5) strengths.push("You convert games into wins.");
  if (strengths.length === 0 && games >= 3)
    strengths.push("You show up and review — that habit beats talent.");

  const blindspots = topPatterns
    .slice(0, 2)
    .map((p) => PATTERN_BLURB[p.id]);

  return { games, wins, avgAccuracy, avgFrame, topPatterns, archetype, strengths, blindspots };
}

const PATTERN_BLURB: Record<PatternId, string> = {
  "greed-trap": "Captures pull your attention off the mission.",
  "tunnel-vision": "One zone of the board goes dark while you focus.",
  "hope-chess": "Some moves only work if they don't notice.",
  "counterplay-miss": "Under pressure, you retreat before checking for a counter.",
  "frame-loss": "You slide into answering their threats move after move.",
  "mission-drift": "Winning positions loosen your grip.",
  "phantom-threat": "You spend moves on threats that weren't real.",
};
