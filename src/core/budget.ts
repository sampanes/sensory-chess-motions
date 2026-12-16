// "Count the hops" (lab): the same treat puzzles, but with only as many hops
// as the quickest way needs. For a bigger kid the plain puzzles are too kind:
// almost none has a dead end, so any hop still leads to a win and there is
// nothing to plan. A hop budget makes the ORDER matter.
//
// How much it matters is measured with the most natural plan there is:
// "always go for the treat I can reach soonest". `grabChance` is the chance
// that plan lands on a quickest route (picking evenly whenever two treats are
// as near as each other). 1 means the puzzle solves itself; 0 means grabbing
// the nearest treat ALWAYS runs out of hops, so the kid has to look ahead.

import { parseGrid, startState } from './puzzle.ts';
import { applyHop, hopsFor, isWon } from './rules.ts';
import { solve, stateKey } from './solver.ts';
import type { GameState, Puzzle } from './types.ts';

/** Fewest hops to finish from `from` (the start when not given), or null when it cannot be finished. */
export function fewestHops(p: Puzzle, from: GameState = startState(p)): number | null {
  const res = solve(p, from);
  return res.status === 'solved' ? res.moves.length : null;
}

/** What is left of the budget after `used` hops, from a position `from`: can it still be finished? */
export function canStillFinish(p: Puzzle, from: GameState, hopsLeft: number): boolean {
  const need = fewestHops(p, from);
  return need !== null && need <= hopsLeft;
}

/** Every position one treat further on that is reachable soonest, and how many hops that takes. */
function nearestBites(p: Puzzle, from: GameState): { hops: number; next: GameState[] } | null {
  const seen = new Set<number>([stateKey(from)]);
  let ring: GameState[] = [from];
  for (let hops = 1; ring.length > 0; hops++) {
    const bites = new Map<number, GameState>();
    const walk: GameState[] = [];
    for (const s of ring) {
      for (let fi = 0; fi < s.friends.length; fi++) {
        for (const to of hopsFor(p, s, fi)) {
          const res = applyHop(p, s, { friend: fi, to });
          const key = stateKey(res.state);
          if (res.ate >= 0) {
            bites.set(key, res.state);
          } else if (!seen.has(key)) {
            seen.add(key);
            walk.push(res.state);
          }
        }
      }
    }
    if (bites.size > 0) return { hops, next: [...bites.values()] };
    ring = walk;
  }
  return null;
}

export interface Grab {
  /** Fewest hops to finish: the budget. */
  min: number;
  /** Chance that "always the nearest treat" finishes in `min` hops. */
  chance: number;
  /** Hops the nearest-treat plan takes at its best and at its worst (Infinity: it can get stuck). */
  best: number;
  worst: number;
}

/** Null when the puzzle cannot be finished. */
export function rateGrab(p: Puzzle): Grab | null {
  const min = fewestHops(p);
  if (min === null) return null;
  // For each position: the hops the plan still takes from there, with the chance of each total.
  const memo = new Map<number, Map<number, number>>();
  const from = (s: GameState): Map<number, number> => {
    if (isWon(s)) return new Map([[0, 1]]);
    const key = stateKey(s);
    const known = memo.get(key);
    if (known) return known;
    const out = new Map<number, number>();
    const bite = nearestBites(p, s);
    if (!bite) {
      out.set(Infinity, 1);
    } else {
      for (const next of bite.next) {
        for (const [more, chance] of from(next)) {
          const total = bite.hops + more;
          out.set(total, (out.get(total) ?? 0) + chance / bite.next.length);
        }
      }
    }
    memo.set(key, out);
    return out;
  };
  const totals = from(startState(p));
  const hops = [...totals.keys()];
  return {
    min,
    chance: Math.round((totals.get(min) ?? 0) * 1000) / 1000,
    best: Math.min(...hops),
    worst: Math.max(...hops),
  };
}

export function rateGrabGrid(grid: readonly string[]): Grab | null {
  const res = parseGrid(grid);
  return res.ok ? rateGrab(res.puzzle) : null;
}
