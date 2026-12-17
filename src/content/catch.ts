// Catch each one (lab, #/lab/catch): two-move chase puzzles where the right
// first move leaves the slime two or three squares. It splits into a copy on
// each, and the kid pops them one at a time: each copy gets its own board, one
// move from checkmate, and each needs its own finishing move. Secretly: what
// "mate in two" means, an answer ready for every reply.
//
// A first move that leaves a copy with no one-move finish is taken back: that
// copy sticks its tongue out. tests/chase.test.ts proves every level here.
// Made by `node scripts/generate-chase.ts catch`; ids are permanent names.

import type { ChaseLevel } from './chase.ts';

export const CATCH_LEVELS: readonly ChaseLevel[] = [
  // KQ: 2 copies; one right first move
  { id: 'catch-1', moves: 2, grid: ['......', 'k.....', '......', '.K....', '.Q....'] },
  // QR, rocks: 2 copies; one right first move
  { id: 'catch-2', moves: 2, grid: ['.....', '....k', 'R..#.', '.....', 'Q....'] },
  // QN: 2 copies; one right first move
  { id: 'catch-3', moves: 2, grid: ['......', 'k.....', '......', '....N.', '.Q....'] },
  // QB: 2 copies; one right first move
  { id: 'catch-4', moves: 2, grid: ['......', 'k.B.Q.', '......', '......', '......'] },
  // KQ: 2 copies; one right first move
  { id: 'catch-5', moves: 2, grid: ['.k...', '....Q', '.....', '...K.', '.....'] },
  // QN, rocks: 2 copies; one right first move
  { id: 'catch-6', moves: 2, grid: ['....Q', '.....', '....N', '..#..', '.k...'] },
  // QR, rocks: 3 copies; one right first move
  { id: 'catch-7', moves: 2, grid: ['.....', '....k', '.Q.#.', '.....', 'R....'] },
  // QB, rocks: 3 copies; one right first move
  { id: 'catch-8', moves: 2, grid: ['..B..', '.....', '....Q', '.k...', '.#...'] },
];

export const CATCH_SKY = '#e0e7ff';
