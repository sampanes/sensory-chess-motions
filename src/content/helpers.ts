// The slime's helpers (lab, #/lab/help): one move to pop the slime, but it has
// gray helpers of its own now. Rules and grid legend in src/core/helpers.ts
// (capitals are the friends, small letters the slime's helpers).
//
// Every puzzle has exactly one winning move, and at least one move that LOOKS
// like it wins (the slime is hit and has no square to go to) until a helper
// answers. `lesson` says how: a helper takes the friend, a helper steps in the
// way, or the board offers both mistakes. tests/helpers.test.ts proves all of
// it, and that every helper on the board matters.
// Made by `node scripts/generate-help.ts`; ids are permanent names.
//
// No helper pawn stands on the top row: that is the slime side's own back row,
// where a real pawn can never be (John, 2026-12-21). Puzzles 2, 3 and 11 had
// one and were re-set with a knight, bishop or rook doing the pawn's job; a
// bishop in 11 would give two winning moves, and a rook there makes it a mate
// in two.

export interface HelpLevel {
  id: string;
  lesson: 'take' | 'block' | 'both';
  grid: readonly string[];
}

export const HELP_LEVELS: readonly HelpLevel[] = [
  // RN/np: 2 ways to hit the slime; a helper walls it in; the winning move takes a helper
  { id: 'help-1', lesson: 'take', grid: ['.....', 'NR...', 'n.p..', 'k....'] },
  // KQ/b: 2 ways to hit the slime
  { id: 'help-2', lesson: 'take', grid: ['kb...', '....Q', 'K....', '.....'] },
  // RN/br: 2 ways to hit the slime; a helper walls it in
  { id: 'help-3', lesson: 'take', grid: ['..Nbkr', 'R.....', '......', '......', '......'] },
  // RN/bn: 2 ways to hit the slime; a helper walls it in
  { id: 'help-4', lesson: 'take', grid: ['.....', '..N..', '.....', '...R.', 'bkn..'] },
  // RN/p: 2 ways to hit the slime; a helper walls it in
  { id: 'help-5', lesson: 'block', grid: ['....', '...R', '..N.', '.p..', 'k...'] },
  // KQ/p: 2 ways to hit the slime; the winning move takes a helper
  { id: 'help-6', lesson: 'block', grid: ['....', '...Q', 'K...', '.p..', 'k...'] },
  // KQ/r: 2 ways to hit the slime; the winning move takes a helper
  { id: 'help-7', lesson: 'block', grid: ['...Q.', 'K....', '.r...', 'k....'] },
  // QN/b: 3 ways to hit the slime; the winning move takes a helper
  { id: 'help-8', lesson: 'block', grid: ['....', '....', '.N..', '....', '.Qbk'] },
  // KQ/p: 3 ways to hit the slime; the winning move takes a helper
  { id: 'help-9', lesson: 'both', grid: ['.....', '..QK.', '...p.', '....k'] },
  // QB/rb: 3 ways to hit the slime; a helper walls it in
  { id: 'help-10', lesson: 'both', grid: ['kb...', '.....', '.B..Q', 'r....', '.....'] },
  // QR/np: 4 ways to hit the slime; a helper walls it in
  { id: 'help-11', lesson: 'both', grid: ['Q.nR.', '.....', '....p', '....k'] },
  // KQ/b: 4 ways to hit the slime; the winning move takes a helper
  { id: 'help-12', lesson: 'both', grid: ['.....', '...K.', '.Q.b.', '....k'] },
];

export const HELP_SKY = '#fce7f3';
/** The sky behind the wooden board, when the same puzzles are shown as real chess pieces. */
export const REAL_SKY = '#efe4d3';
