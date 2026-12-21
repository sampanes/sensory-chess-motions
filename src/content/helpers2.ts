// The slime's helpers, two moves (lab, #/lab/help2). Rules and grid legend in
// src/core/helpers.ts (capitals are the friends, small letters the helpers).
//
// No move wins at once. Exactly one first move has a finishing move ready for
// every answer the slime's side can make, and a helper makes at least one of
// those answers. `answers` is how many there are: one (a forced move, as in the
// chase "step" puzzles), or two or three (each needs its own finish, as in
// "catch each one"). tests/helpers.test.ts proves all of it.
//
// In order: four where the first move hits the slime and a helper has the only
// answer (the last gives a friend away); five with two or three answers; three
// "quiet" ones, where the first move does not hit the slime but leaves it no
// square, so a helper must move and the second move pops it.
// Made by `node scripts/generate-help2.ts`; ids are permanent names.

export interface Help2Level {
  id: string;
  answers: 1 | 2 | 3;
  grid: readonly string[];
}

export const HELP2_LEVELS: readonly Help2Level[] = [
  // KQ/r: one forced answer; a helper blocks
  { id: 'help2-1', answers: 1, grid: ['......', '...Q..', '....K.', '..r...', '....k.'] },
  // RR/b: one forced answer; a helper blocks
  { id: 'help2-2', answers: 1, grid: ['.....k', '......', '....R.', '......', '...bR.'] },
  // QB/b: one forced answer; a helper blocks
  { id: 'help2-3', answers: 1, grid: ['..B...', '....Q.', '......', '....b.', '.....k'] },
  // QRN/b: one forced answer; a helper takes; a friend is given away
  { id: 'help2-4', answers: 1, grid: ['k....', '....Q', '.bNR.', '.....', '.....'] },
  // QR/r: 2 answers; a helper blocks
  { id: 'help2-5', answers: 2, grid: ['...Q.', '.....', '....R', '.r...', 'k....'] },
  // QN/r: 2 answers; a helper blocks (the knight hops away and the queen behind it hits)
  { id: 'help2-6', answers: 2, grid: ['.Q...', '..N..', '.....', '...rk'] },
  // QB/n: 2 answers; a helper blocks
  { id: 'help2-7', answers: 2, grid: ['nQ..', '...k', '....', 'B...', '....'] },
  // QR/p: 3 answers; a helper blocks
  { id: 'help2-8', answers: 3, grid: ['.Q....', 'R.....', '....p.', '.....k', '......'] },
  // KQ/bn: 3 answers; a helper blocks+blocks
  { id: 'help2-9', answers: 3, grid: ['Q.nb.', '...K.', '.....', '....k'] },
  // RN/p: one forced answer; a helper moves; a quiet first move
  { id: 'help2-10', answers: 1, grid: ['..N..k', '......', '..p...', '......', '....R.'] },
  // QB/p: one forced answer; a helper moves; a quiet first move
  { id: 'help2-11', answers: 1, grid: ['......', '......', '.B..p.', '..Q...', '....k.'] },
  // RR/p: one forced answer; a helper moves; a quiet first move
  { id: 'help2-12', answers: 1, grid: ['k...', 'p...', '...R', '..R.', '....'] },
];

export const HELP2_SKY = '#ffe4e6';
