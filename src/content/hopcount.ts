// "Count the hops" puzzles (lab, #/lab/count): treat puzzles for a bigger kid.
// The board shows one footprint per hop of the quickest way, and that is all
// the hops there are. Every puzzle here is one where grabbing the nearest
// treat each time ALWAYS runs out (src/core/budget.ts), so the order has to
// be thought out first. tests/hopcount.test.ts proves both for every level.
//
// Made by `node scripts/generate-count.ts`; ids are permanent names.

import type { Level, TreatKind } from './worlds.ts';

function lv(id: string, ...grid: string[]): Level {
  return { id, grid };
}

export const HOPCOUNT_SKY = 'linear-gradient(180deg, #fde68a 0%, #fdba74 100%)';
/** The treat of each puzzle, in turn. */
export const COUNT_TREATS: readonly TreatKind[] = ['star', 'cupcake', 'apple', 'candy', 'cookie', 'berry', 'carrot'];

export const HOPCOUNT_LEVELS: readonly Level[] = [
  // bishop+knight: 4 hops; nearest-treat takes 5 to 5; score 13.32
  lv('count-1',
    '.*..',
    '...*',
    'B...',
    '.*.N',
    '....'),
  // knight+queen: 4 hops; nearest-treat takes 5 to 5; score 15.27
  lv('count-2',
    '*.NQ',
    '...*',
    '....',
    '..*.'),
  // king+knight: 5 hops; nearest-treat takes 6 to 7; score 15.76
  lv('count-3',
    '.**.K',
    'N....',
    '.....',
    '*....'),
  // bishop+rook: 5 hops; nearest-treat takes 6 to 6; score 17.1
  lv('count-4',
    '.**B',
    '*...',
    '...*',
    '..R.'),
  // knight+rook: 5 hops; nearest-treat takes 6 to 6; score 17.37
  lv('count-5',
    '.**..',
    '....*',
    '.....',
    'R..N.',
    '..*..'),
  // bishop+king: 5 hops; nearest-treat takes 7 to 7; score 17.39
  lv('count-6',
    '...**B',
    '......',
    'K.....',
    '..*...'),
  // pawn: 6 hops; nearest-treat takes 7 to 7; score 13.32
  lv('count-7',
    '....',
    '*...',
    '.*..',
    '..*.',
    '*...',
    '.P..'),
  // king: 6 hops; nearest-treat takes 7 to 7; score 17.09
  lv('count-8',
    '...*',
    '....',
    '..*K',
    '....',
    '...*',
    '....'),
  // rook: 6 hops; nearest-treat takes 7 to 7; score 20.94
  lv('count-9',
    '#.R*.*',
    '*...#*',
    '....#.',
    '.#....'),
  // bishop+queen: 6 hops; nearest-treat takes 7 to 8; score 22.67
  lv('count-10',
    '.*..',
    '....',
    '....',
    '...*',
    '**QB',
    '..*.'),
  // pawn: 7 hops; nearest-treat takes 8 to 8; score 18.44
  lv('count-11',
    '......',
    '.*....',
    '...*..',
    '..*..*',
    '...P..'),
  // king+knight: 7 hops; nearest-treat takes 9 to 9; score 18.47
  lv('count-12',
    '***N',
    '**..',
    '...*',
    'K.#.'),
  // knight: 7 hops; nearest-treat takes 8 to 9; score 18.75
  lv('count-13',
    '....',
    '....',
    '*.*.',
    '*.N*'),
  // king+rook: 7 hops; nearest-treat takes 8 to 8; score 24.75
  lv('count-14',
    '...*',
    '..*.',
    '#*..',
    '....',
    '*R.K',
    '...*'),
  // knight: 8 hops; nearest-treat takes 9 to 9; score 19.17
  lv('count-15',
    '*.*.',
    '..**',
    '#**#',
    '..N.'),
  // bishop+knight: 8 hops; nearest-treat takes 9 to 9; score 22.03
  lv('count-16',
    '.....',
    '....*',
    '....N',
    '.#.*.',
    'B....',
    '**...'),
  // king: 8 hops; nearest-treat takes 9 to 9; score 22.26
  lv('count-17',
    '....#',
    '...*K',
    '..*..',
    '*.*.*'),
  // rook: 8 hops; nearest-treat takes 9 to 9; score 22.47
  lv('count-18',
    '*...',
    'R...',
    '*#.*',
    '.*#*'),
  // knight: 9 hops; nearest-treat takes 11 to 11; score 21.75
  lv('count-19',
    '*.**',
    'N*..',
    '...*',
    '...*'),
  // king: 9 hops; nearest-treat takes 11 to 13; score 23.69
  lv('count-20',
    '....',
    '...*',
    '....',
    '..#*',
    '##**',
    '*.K*'),
  // knight+rook: 9 hops; nearest-treat takes 10 to 10; score 23.71
  lv('count-21',
    '*.*.',
    '....',
    '*#..',
    '#.*#',
    'NR#*'),
  // bishop+king: 9 hops; nearest-treat takes 10 to 10; score 27.62
  lv('count-22',
    '*...*.',
    '.....B',
    '**...K',
    '.....*'),
  // bishop+knight: 10 hops; nearest-treat takes 11 to 11; score 22.31
  lv('count-23',
    '*#B.',
    '*##.',
    '#**.',
    '.*N*'),
  // knight: 10 hops; nearest-treat takes 11 to 11; score 25.57
  lv('count-24',
    '*.**.',
    'N....',
    '.#.*.',
    '.#..*'),
  // knight+rook: 10 hops; nearest-treat takes 11 to 11; score 25.9
  lv('count-25',
    '*.**',
    '...#',
    '..#N',
    '##R.',
    '.*.*'),
  // rook: 10 hops; nearest-treat takes 11 to 11; score 30.9
  lv('count-26',
    '.R.*',
    '*...',
    '.#*.',
    '#.**',
    '..#.',
    '..*#'),
];
