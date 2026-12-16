// Make "count the hops" puzzles (src/content/hopcount.ts): boards where grabbing
// the nearest treat every time runs out of hops, so the order has to be planned.
// Run: node scripts/generate-count.ts [how-many] [--seed N] [--tries N]
// Prints levels ready to paste, easiest first. Every one passes the usual bar
// (src/core/generate.ts) and the plan test (src/core/budget.ts, chance 0).
import { HOPCOUNT_LEVELS } from '../src/content/hopcount.ts';
import { rateGrabGrid, type Grab } from '../src/core/budget.ts';
import type { Difficulty } from '../src/core/difficulty.ts';
import { judge, randomGrid, seededRandom, shapeKey, type Shape } from '../src/core/generate.ts';
import { parseGrid, startState } from '../src/core/puzzle.ts';
import { solve } from '../src/core/solver.ts';
import type { Kind } from '../src/core/types.ts';

const args = process.argv.slice(2);
const flag = (name: string) => {
  const i = args.indexOf(name);
  return i >= 0 ? args.splice(i, 2)[1] : null;
};
const seed = Number(flag('--seed') ?? 1);
const tries = Number(flag('--tries') ?? 20000);
const count = Number(args[0] ?? 24);
const rand = seededRandom(seed);
const int = (lo: number, hi: number) => lo + Math.floor(rand() * (hi - lo + 1));

const SOLO: readonly Kind[] = ['king', 'rook', 'bishop', 'queen', 'knight', 'pawn'];
const TEAM: readonly Kind[] = ['king', 'rook', 'bishop', 'queen', 'knight'];

function randomShape(): Shape {
  let kinds: Kind[] = [SOLO[int(0, SOLO.length - 1)]];
  if (rand() < 0.35) {
    const a = TEAM[int(0, TEAM.length - 1)];
    const rest = TEAM.filter((k) => k !== a);
    kinds = [a, rest[int(0, rest.length - 1)]];
  }
  const shape = { kinds, rows: int(4, 6), cols: int(4, 6), treats: int(3, 6), rocks: int(0, 4) };
  // Two friends on a big board with many treats reach more positions than the
  // bar will map (src/core/generate.ts gives up at 20,000): fewer treats there.
  const area = shape.rows * shape.cols;
  while (kinds.length > 1 && area * area * 2 ** shape.treats > 20000 && shape.treats > 3) shape.treats--;
  return shape;
}

interface Found { grid: string[]; d: Difficulty; g: Grab; who: string }
const taken = new Set(HOPCOUNT_LEVELS.map((l) => shapeKey(l.grid)));
const pool: Found[] = [];
for (let i = 0; i < tries; i++) {
  if (i > 0 && i % 2000 === 0) console.error(`${i} tries, ${pool.length} kept`);
  const shape = randomShape();
  const grid = randomGrid(shape, rand);
  if (!grid) continue;
  const key = shapeKey(grid);
  if (taken.has(key)) continue;
  taken.add(key);
  // Cheapest test first: one search for a quickest way throws out most boards.
  const parsed = parseGrid(grid);
  if (!parsed.ok) continue;
  const quick = solve(parsed.puzzle, startState(parsed.puzzle), 20000);
  if (quick.status !== 'solved' || quick.moves.length < 4 || quick.moves.length > 10) continue;
  const g = rateGrabGrid(grid);
  // The nearest-treat plan must always overspend, and never get stuck doing it
  // (a stuck pawn is a different lesson: the pawn walk teaches that one).
  if (!g || g.chance > 0 || g.worst === Infinity) continue;
  const d = judge(grid);
  if (!d) continue;
  pool.push({ grid, d, g, who: [...shape.kinds].sort().join('+') });
}

// An even spread: the same number for each hop count from 4 to 10, and inside
// each, whichever friend (or pair) has been used least so far, easiest first.
const used = new Map<string, number>();
const picked: Found[] = [];
const perStep = Math.max(1, Math.ceil(count / 7));
for (let min = 4; min <= 10 && picked.length < count; min++) {
  const step = pool.filter((f) => f.g.min === min);
  for (let k = 0; k < perStep && step.length > 0 && picked.length < count; k++) {
    step.sort((x, y) => (used.get(x.who) ?? 0) - (used.get(y.who) ?? 0) || x.d.score - y.d.score);
    const f = step.shift()!;
    used.set(f.who, (used.get(f.who) ?? 0) + 1);
    picked.push(f);
  }
}
picked.sort((x, y) => x.g.min - y.g.min || x.d.score - y.d.score);

let n = HOPCOUNT_LEVELS.length;
for (const f of picked) {
  n++;
  console.log(`  // ${f.who}: ${f.g.min} hops; nearest-treat takes ${f.g.best} to ${f.g.worst}; score ${f.d.score}`);
  console.log(`  lv('count-${n}',\n${f.grid.map((r) => `    '${r}'`).join(',\n')}),`);
}
console.log(`// ${picked.length} of ${pool.length} that need a plan, from ${tries} tries (seed ${seed}).`);
const tally = new Map<number, number>();
for (const f of pool) tally.set(f.g.min, (tally.get(f.g.min) ?? 0) + 1);
console.log(`// by fewest hops: ${[...tally].sort((a, b) => a[0] - b[0]).map(([m, c]) => `${m}:${c}`).join('  ')}`);
