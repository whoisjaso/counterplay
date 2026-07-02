/**
 * Coach banter — the personality layer during play.
 * Short lines only. Never reveals the best move, never coaches mid-game;
 * pure presence and emotion. That's the fair-play wall.
 */

export type BanterEvent =
  | "greet"
  | "playerCapture" // you took the coach's piece
  | "playerCheck" // you checked the coach
  | "coachCapture" // the coach took yours
  | "coachCheck" // the coach checked you
  | "punish"; // you hung something big and the coach took it

const B: Record<string, Record<BanterEvent, string[]>> = {
  page: {
    greet: ["Hi! I just learned how the horsey moves!", "Let's have fun! I'll try my best!"],
    playerCapture: ["Hey! I liked that piece…", "Oops. Was I supposed to protect that?"],
    playerCheck: ["Eek! My king!", "Wait wait wait—"],
    coachCapture: ["I got one! I got one!", "Yoink!"],
    coachCheck: ["Check! …did I do that right?", "Heads up, your majesty!"],
    punish: ["Even I saw that one!", "Free pieces? For me?"],
  },
  squire: {
    greet: ["Fresh pieces. Fresh plunder.", "Hope you brought spare pawns."],
    playerCapture: ["Take it. There's more where that came from.", "A trade? Fine by me."],
    playerCheck: ["A check? Bold.", "My king has seen worse."],
    coachCapture: ["Mine now.", "Shiny. Keeping it."],
    coachCheck: ["Check! Pay up.", "Knock knock."],
    punish: ["You LEFT that there?", "A gift! You shouldn't have."],
  },
  knight: {
    greet: ["A fair fight. My favorite kind.", "Show me something sharp."],
    playerCapture: ["Well taken.", "Hm. I felt that."],
    playerCheck: ["Good pressure.", "Noted. And parried."],
    coachCapture: ["The lance strikes.", "One for the keep."],
    coachCheck: ["Check. Mind the gate.", "Your king calls for you."],
    punish: ["You looked away for one move.", "Discipline, friend. Discipline."],
  },
  baron: {
    greet: ["Sit. This will be instructive.", "Patience wins castles."],
    playerCapture: ["A concession. Deliberate, I assure you.", "You may have that one."],
    playerCheck: ["Spirited.", "Yes, yes. And now?"],
    coachCapture: ["Quietly, the ledger tilts.", "Position first. Material follows."],
    coachCheck: ["Check. No rush.", "Your king grows lonely."],
    punish: ["Hope is not a defense.", "That pawn was bait, of course."],
  },
  duke: {
    greet: ["I set the tempo here.", "Keep up, if you can."],
    playerCapture: ["Irrelevant.", "You bought that. Full price."],
    playerCheck: ["Cute.", "That cost you time."],
    coachCapture: ["Tempo and material. Greedy of me.", "I'll take that — and the initiative."],
    coachCheck: ["Check. Answer me.", "Again. Answer."],
    punish: ["You blinked.", "That's the whole game, right there."],
  },
  crown: {
    greet: ["Every move is a question. Answer well.", "The board reveals the mind. Show me yours."],
    playerCapture: ["Interesting choice.", "You saw the piece. Did you see the price?"],
    playerCheck: ["Yes. Now finish the thought.", "Forcing. Good."],
    coachCapture: ["Necessary.", "The position demanded it."],
    coachCheck: ["Check. What does your king need?", "Check. Stay calm."],
    punish: ["Attention is everything. Yours wandered.", "You answered the wrong question."],
  },
};

export function banterLine(personaId: string, event: BanterEvent): string | null {
  const lines = B[personaId]?.[event];
  if (!lines || lines.length === 0) return null;
  return lines[Math.floor(Math.random() * lines.length)];
}
