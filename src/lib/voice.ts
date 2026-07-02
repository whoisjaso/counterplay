import type { CoachId, Layer1, MoveAnalysis, PatternId } from "./types";

/**
 * The voice layer. One detection engine, many voices.
 * Every string here is a template — {san}, {best}, {piece} get filled in.
 * Coaches never claim to read minds: language is "suggests", "looks like".
 */

export interface CoachMeta {
  id: CoachId;
  name: string;
  tagline: string;
}

export const COACHES: CoachMeta[] = [
  { id: "royal", name: "The Royal Coach", tagline: "Kind, clear, crown-focused" },
  { id: "classic", name: "The Analyst", tagline: "Straight chess talk" },
  { id: "founder", name: "The Operator", tagline: "Leverage, frames, deals" },
];

/** Layer-3 label names per coach — the same engine event, three skins. */
export const LABEL_NAMES: Record<CoachId, Record<Layer1, string>> = {
  royal: {
    best: "Royal Move",
    excellent: "Bright Move",
    good: "Steady Move",
    inaccuracy: "Wobble",
    mistake: "Stumble",
    blunder: "Oops Moment",
  },
  classic: {
    best: "Best",
    excellent: "Excellent",
    good: "Good",
    inaccuracy: "Inaccuracy",
    mistake: "Mistake",
    blunder: "Blunder",
  },
  founder: {
    best: "Clean Execution",
    excellent: "Strong Position",
    good: "Acceptable",
    inaccuracy: "Slippage",
    mistake: "Bad Trade",
    blunder: "Unforced Collapse",
  },
};

export interface PatternVoice {
  title: string;
  line: string;
  reset: string;
}

export const PATTERN_NAMES: Record<PatternId, string> = {
  "greed-trap": "Greed Trap",
  "tunnel-vision": "Tunnel Vision",
  "hope-chess": "Hope Chess",
  "counterplay-miss": "Counterplay Miss",
  "frame-loss": "Frame Loss",
  "mission-drift": "Mission Drift",
  "phantom-threat": "Phantom Threat",
};

export const PATTERN_VOICES: Record<CoachId, Record<PatternId, PatternVoice>> = {
  royal: {
    "greed-trap": {
      title: "Treasure Trap",
      line: "You saw something shiny and took it with {san} — but the king was the real treasure. The stronger idea was {best}.",
      reset: "Before I take, what do I leave?",
    },
    "tunnel-vision": {
      title: "Tunnel Moment",
      line: "Your eyes camped on one side of the board. Danger and opportunity were waiting on the other side: {best}.",
      reset: "Look wide before I look deep.",
    },
    "hope-chess": {
      title: "Wishing Move",
      line: "{san} asked your opponent to make a mistake instead of forcing one. {best} would not have needed any luck.",
      reset: "My move should work even if they see it.",
    },
    "counterplay-miss": {
      title: "Backed Up Too Soon",
      line: "You were threatened and stepped back — but you had a braver answer: {best} makes them worry about you.",
      reset: "Before I retreat, what can I threaten?",
    },
    "frame-loss": {
      title: "Lost the Tempo",
      line: "For a few moves your army only answered their questions. Time to ask one back.",
      reset: "Ask a question, don't just answer theirs.",
    },
    "mission-drift": {
      title: "Forgot the Crown",
      line: "You were winning pieces, but the crown mission faded. {best} kept marching toward checkmate.",
      reset: "The goal is the crown, not the treasure.",
    },
    "phantom-threat": {
      title: "Shadow Monster",
      line: "You defended against a scary-looking move — but it could not actually hurt you. {best} kept your plan alive.",
      reset: "Is this threat real, or just loud?",
    },
  },
  classic: {
    "greed-trap": {
      title: "Material over position",
      line: "{san} wins material but concedes the position. The engine preferred {best}, keeping structure and safety intact.",
      reset: "Count consequences, not just captures.",
    },
    "tunnel-vision": {
      title: "Board vision",
      line: "The decisive resource was on the opposite wing. {best} exploits it; {san} suggests your candidate search stayed local.",
      reset: "Scan the whole board for candidates first.",
    },
    "hope-chess": {
      title: "Non-forcing threat",
      line: "{san} creates a threat with an adequate reply available. It only works if the opponent misses it. {best} was forcing.",
      reset: "Assume the opponent finds the best answer.",
    },
    "counterplay-miss": {
      title: "Passive defense",
      line: "A forcing option existed: {best}. Retreating with {san} handed over the initiative for free.",
      reset: "Check forcing moves before defending.",
    },
    "frame-loss": {
      title: "Initiative conceded",
      line: "Three consecutive reactive moves. The opponent is dictating; look for a move that makes them respond to you.",
      reset: "Whose threats are driving this game?",
    },
    "mission-drift": {
      title: "Conversion error",
      line: "From a winning position, {san} loosened the grip. {best} converts directly toward the win.",
      reset: "Winning positions still demand precision.",
    },
    "phantom-threat": {
      title: "False threat",
      line: "The attacked piece was adequately defended — the threat was not real. {san} spent a tempo on it; {best} carried on.",
      reset: "Verify a threat works before answering it.",
    },
  },
  founder: {
    "greed-trap": {
      title: "Bad Acquisition",
      line: "You took visible upside with {san} and inherited the hidden liability. {best} was the deal that kept your downside covered.",
      reset: "What does this acquisition cost me later?",
    },
    "tunnel-vision": {
      title: "Narrow Diligence",
      line: "All your attention sat on one part of the deal. The decisive term was on the other side of the table: {best}.",
      reset: "Audit the whole board before committing.",
    },
    "hope-chess": {
      title: "Hope Is Not a Strategy",
      line: "{san} only works if the other party doesn't read the contract. {best} forces the outcome regardless of what they notice.",
      reset: "Structure the deal so it works even against a sharp counterparty.",
    },
    "counterplay-miss": {
      title: "Frame Loss",
      line: "They applied pressure and you instantly accepted their frame — 'save the piece.' You had counter-leverage: {best} makes them answer you. They touched your bishop; you could have touched their queen.",
      reset: "Before I retreat, what can I threaten?",
    },
    "frame-loss": {
      title: "They Own the Agenda",
      line: "Three straight moves spent answering their questions. In a negotiation, whoever asks the questions controls the room. Take the tempo back.",
      reset: "Stop answering. Start asking.",
    },
    "mission-drift": {
      title: "Optimizing the Wrong Metric",
      line: "You were closing the deal and started chasing side revenue. {best} closes. Everything else is vanity metrics.",
      reset: "Win the game, not the pieces.",
    },
    "phantom-threat": {
      title: "Bluff Accepted",
      line: "You paid real tempo to answer a bluff. Their 'threat' had no execution path. {best} calls it and keeps your plan moving.",
      reset: "Price the threat before you pay for it.",
    },
  },
};

/** One-line coach comment for a key moment. */
export function narrateMoment(coach: CoachId, move: MoveAnalysis): {
  title: string;
  text: string;
  reset: string | null;
} {
  const fill = (s: string) =>
    s
      .replaceAll("{san}", move.san)
      .replaceAll("{best}", move.bestSan)
      .replaceAll("{piece}", PIECE_NAMES[move.piece] ?? "piece");

  const pattern = move.patterns[0];
  if (pattern) {
    const v = PATTERN_VOICES[coach][pattern];
    return { title: v.title, text: fill(v.line), reset: v.reset };
  }

  // No pattern detected — fall back to label-level narration.
  const label = LABEL_NAMES[coach][move.label];
  if (move.label === "best" || move.label === "excellent") {
    const praise: Record<CoachId, string> = {
      royal: `{san} was exactly right — that is royal thinking.`,
      classic: `{san} matches the engine's top choice.`,
      founder: `{san} was the high-leverage move. Executed clean.`,
    };
    return { title: label, text: fill(praise[coach]), reset: null };
  }
  const generic: Record<CoachId, string> = {
    royal: `{san} let some of your advantage slip away. The stronger idea was {best}.`,
    classic: `{san} loses ground. {best} was stronger here.`,
    founder: `{san} gave away position without compensation. {best} was the better trade.`,
  };
  return { title: label, text: fill(generic[coach]), reset: null };
}

/* ---------------- the Deal Table (Founder-mode business intel) ---------------- */

export interface DealRow {
  q: string;
  chess: string;
  biz: string;
}

const PRIORITY_DEAL: Record<string, { chess: string; biz: string }> = {
  Material: { chess: "Win material", biz: "Capture visible upside" },
  Attack: { chess: "Create threats", biz: "Apply pressure, set the agenda" },
  Safety: { chess: "Save the attacked piece", biz: "Protect the exposed asset" },
  "King safety": { chess: "Shelter the king", biz: "Secure the core before expanding" },
  Development: { chess: "Activate pieces", biz: "Build capacity before committing" },
  Position: { chess: "Improve the structure", biz: "Strengthen your standing terms" },
};

const PATTERN_STRUCTURE: Record<PatternId, { chess: string; biz: string }> = {
  "greed-trap": {
    chess: "Check what the capture exposes first",
    biz: "Price the liability before booking the upside",
  },
  "tunnel-vision": {
    chess: "Scan the full board before committing",
    biz: "Audit every term, not just the one under discussion",
  },
  "hope-chess": {
    chess: "Prefer forcing moves that work against best play",
    biz: "Structure deals that survive a sharp counterparty",
  },
  "counterplay-miss": {
    chess: "Answer their threat with a bigger one",
    biz: "Counter-offer before conceding — transfer the risk back",
  },
  "frame-loss": {
    chess: "Break the reaction chain with a forcing move",
    biz: "Stop answering their questions; make them answer yours",
  },
  "mission-drift": {
    chess: "Convert the win directly",
    biz: "Close the deal; ignore vanity metrics",
  },
  "phantom-threat": {
    chess: "Verify the threat before defending",
    biz: "Call the bluff before paying for it",
  },
};

/** Founder-mode analysis of one moment as a negotiation post-mortem. */
export function dealTable(move: MoveAnalysis): DealRow[] {
  const wanted = PRIORITY_DEAL[move.priority] ?? PRIORITY_DEAL.Position;
  const required = PRIORITY_DEAL[move.requiredPriority] ?? PRIORITY_DEAL.Position;
  const structure = move.patterns[0]
    ? PATTERN_STRUCTURE[move.patterns[0]]
    : { chess: `Play ${move.bestSan} first`, biz: "Sequence the safe structure before the upside" };
  return [
    { q: "You optimized for", chess: wanted.chess, biz: wanted.biz },
    { q: "The position wanted", chess: required.chess, biz: required.biz },
    { q: "The counter on the table", chess: move.bestSan, biz: "The offer you didn't make" },
    { q: "The lesson", chess: structure.chess, biz: structure.biz },
  ];
}

const PIECE_NAMES: Record<string, string> = {
  p: "pawn",
  n: "knight",
  b: "bishop",
  r: "rook",
  q: "queen",
  k: "king",
};

/** Post-game one-paragraph summary in the coach's voice. */
export function narrateSummary(
  coach: CoachId,
  args: {
    playerName: string;
    accuracy: number;
    frameControl: number;
    topPattern: PatternId | null;
    mistakes: number;
    brights: number;
  },
): string {
  const patternName = args.topPattern ? PATTERN_NAMES[args.topPattern] : null;
  if (coach === "royal") {
    return [
      args.accuracy >= 80
        ? "You played with real focus today."
        : "You fought hard, and every stumble left a clue.",
      args.frameControl >= 55
        ? "For most of the game, your opponent was answering your questions — that is how champions play."
        : "Your opponent asked most of the questions this game. Next time, ask first.",
      patternName
        ? `Your biggest blind spot was a ${patternName} habit — we found it, so now we can train it.`
        : "No repeating blind spots this game. Splendid.",
      "You found a pattern. That is progress.",
    ].join(" ");
  }
  if (coach === "founder") {
    return [
      `Accuracy ${args.accuracy}%. Frame control ${args.frameControl}/100 — ${
        args.frameControl >= 55
          ? "you set the agenda and they reacted. That is negotiating from strength."
          : "they set the agenda and you reacted. You were negotiating from their frame."
      }`,
      patternName
        ? `Recurring pattern on the table: ${patternName}. That is not a chess bug, it is a decision habit — and it is fixable.`
        : "No recurring decision leaks detected this game.",
      "Review the moments below like deal post-mortems.",
    ].join(" ");
  }
  return [
    `Overall accuracy: ${args.accuracy}%.`,
    `Initiative score: ${args.frameControl}/100.`,
    patternName
      ? `Most frequent error pattern: ${patternName} (${args.mistakes} significant mistakes total).`
      : `${args.mistakes} significant mistakes, no dominant pattern.`,
    args.brights > 0 ? `Best-move highlights: ${args.brights}.` : "",
  ]
    .filter(Boolean)
    .join(" ");
}
