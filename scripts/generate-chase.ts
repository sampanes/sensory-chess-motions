// Find two-move chase puzzles of two kinds, from the endgame table itself
// (one table per board and team covers every way of standing on it):
//   step   the right first move leaves the slime exactly ONE square, so a kid
//          can see its step coming  (src/content/chase.ts, ids chase-step-N)
//   catch  the right first move leaves it two or three squares, each needing
//          its own finishing move   (src/content/catch.ts, ids catch-N)
// Run: node scripts/generate-chase.ts <step|catch> [how-many] [--seed N]
// Prints levels ready to paste. tests/chase.test.ts proves what is pasted.
import { CATCH_LEVELS } from '../src/content/catch.ts';
import { CHASE_LEVELS } from '../src/content/chase.ts';
import {
  friendMoves, legalForKid, moveFriend, quickestMoves, replies, solveChase, stateAt, tableSize,
  type ChasePuzzle, type ChaseState,
} from '../src/core/chase.ts';
import { seededRandom, shapeKey } from '../src/core/generate.ts';
import { CHAR_BY_KIND, KIND_BY_CHAR } from '../src/core/puzzle.ts';

const args = process.argv.slice(2);
const flag = (name: string) => {
  const i = args.indexOf(name);
  return i >= 0 ? args.splice(i, 2)[1] : null;
};
const seed = Number(flag('--seed') ?? 1);
const want = args[0] === 'catch' ? 'catch' : 'step';
const count = Number(args[1] ?? 8);
const rand = seededRandom(seed);
const int = (lo: number, hi: number) => lo + Math.floor(rand() * (hi - lo + 1));

// Teams that can checkmate. ORDER is who gets each level, in turn: the real
// endgames (king and queen, king and rook, two rooks) come round twice.
const TEAMS = ['KQ', 'KR', 'RR', 'QR', 'QN', 'QB', 'RB', 'RN'];
// (A rook team almost never leaves two squares that need different answers, so catch has none.)
const ORDER = want === 'step'
  ? ['KQ', 'KR', 'RR', 'KQ', 'KR', 'RR', 'QR', 'QN', 'QB', 'RB', 'RN']
  : ['KQ', 'QR', 'QN', 'QB'];
// [rows, cols, rocks to scatter]: mostly open 5x5 boards.
const SIZES: [number, number, number][] = [[5, 5, 0], [5, 5, 1], [5, 5, 2], [4, 5, 0], [5, 4, 0], [5, 6, 0]];

const near = (cols: number, a: number, b: number) =>
  Math.max(Math.abs((a % cols) - (b % cols)), Math.abs(Math.floor(a / cols) - Math.floor(b / cols))) <= 1;

function gridOf(pz: ChasePuzzle, s: ChaseState): string[] {
  const cells: string[] = pz.rocks.map((rock) => (rock ? '#' : '.'));
  cells[s.slime] = 'k';
  s.friends.forEach((at, i) => { cells[at] = CHAR_BY_KIND[pz.kinds[i]]; });
  return Array.from({ length: pz.rows }, (_, r) => cells.slice(r * pz.cols, (r + 1) * pz.cols).join(''));
}

interface Found { grid: string[]; team: string; rocks: number; keys: number; copies: number }
const taken = new Set([...CHASE_LEVELS, ...CATCH_LEVELS].map((l) => shapeKey(l.grid)));
const pool: Found[] = [];

for (const team of TEAMS) {
  for (const [rows, cols, scatter] of SIZES) {
    const rocks: boolean[] = new Array(rows * cols).fill(false);
    for (let n = scatter; n > 0; n--) rocks[int(0, rows * cols - 1)] = true;
    const pz: ChasePuzzle = {
      rows, cols, rocks, kinds: [...team].map((ch) => KIND_BY_CHAR[ch]), snacks: [],
      start: { slime: 0, friends: [], snacks: 0 },
    };
    const t = solveChase(pz);
    const size = tableSize(rows * cols, pz.kinds.length, 0);
    for (let i = 0; i < size; i++) {
      if (t.kid[i] !== 3) continue; // two kid moves, with the slime's step between
      const s = stateAt(pz, i);
      if (!legalForKid(pz, s)) continue;
      // Two friends of a kind: keep one of the two ways round.
      if (pz.kinds[0] === pz.kinds[1] && s.friends[0] > s.friends[1]) continue;
      // A friend already beside the slime looks like a move has been played.
      if (s.friends.some((at) => near(cols, at, s.slime))) continue;
      // A rock has to be part of the puzzle: beside the slime, walling it in.
      if (rocks.some((rock, pos) => rock && !near(cols, pos, s.slime))) continue;
      const keys = quickestMoves(pz, t, s);
      if (keys.length > 2) continue;
      const after = keys.map(([f, to]) => moveFriend(pz, s, f, to));
      const lists = after.map((a) => replies(pz, t, a));
      let copies = 1;
      if (want === 'step') {
        if (!lists.every((l) => l.length === 1)) continue;
        // The lesson needs a tempting move that lets it loose: one that leaves two squares or more.
        const loose = pz.kinds.some((_, f) => friendMoves(pz, s, f).some((to) => replies(pz, t, moveFriend(pz, s, f, to)).length >= 2));
        if (!loose) continue;
      } else {
        if (!lists.every((l) => l.length >= 2 && l.length <= 3)) continue;
        copies = Math.max(...lists.map((l) => l.length));
        // Each copy needs its own answer: no one finishing move pops them all.
        const own = after.every((a, k) => {
          const finishes = lists[k].map((r) => new Set(quickestMoves(pz, t, { ...a, slime: r.to }).map(([f, to]) => `${f}:${to}`)));
          return ![...finishes[0]].some((m) => finishes.every((set) => set.has(m)));
        });
        if (!own) continue;
      }
      const grid = gridOf(pz, s);
      const key = shapeKey(grid);
      if (taken.has(key)) continue;
      taken.add(key);
      pool.push({ grid, team, rocks: rocks.filter(Boolean).length, keys: keys.length, copies });
    }
    console.error(`${team} ${rows}x${cols}: pool ${pool.length}`);
  }
}

// One from each team in turn (so no team crowds the rest out), a single right
// first move before two, and for catch the two-copy ones before the three.
const picked: Found[] = [];
const byTeam = new Map(TEAMS.map((team) => [team, pool.filter((f) => f.team === team)]));
for (let k = 0; picked.length < count && k < count * 4; k++) {
  const team = ORDER[k % ORDER.length];
  const from = byTeam.get(team)!;
  if (from.length === 0) continue;
  // An open board before a rocky one, the second time round a rocky one first.
  const rocky = k >= ORDER.length || picked.some((p) => p.team === team) ? -1 : 1;
  // Catch: two copies for the first five, three for the rest. Never the same team on the same size twice.
  const copies = (f: Found) => (want === 'catch' && picked.length >= 5 ? -f.copies : f.copies);
  const seen = (f: Found) => picked.some((p) => p.team === f.team && p.grid.length === f.grid.length && p.grid[0].length === f.grid[0].length);
  const cost = (f: Found) => f.keys * 100 + copies(f) * 10 + rocky * Math.min(f.rocks, 1) + (seen(f) ? 1000 : 0);
  const best = Math.min(...from.map(cost));
  const top = from.filter((f) => cost(f) === best);
  const f = top[int(0, top.length - 1)];
  from.splice(from.indexOf(f), 1);
  picked.push(f);
}
if (want === 'catch') picked.sort((a, b) => a.copies - b.copies);

const idOf = (n: number) => (want === 'step' ? `chase-step-${n}` : `catch-${n}`);
let n = (want === 'step' ? CHASE_LEVELS.filter((l) => l.id.startsWith('chase-step-')) : CATCH_LEVELS).length;
for (const f of picked) {
  n++;
  const note = want === 'step' ? 'one square left' : `${f.copies} copies`;
  console.log(`  // ${f.team}${f.rocks ? ', rocks' : ''}: ${note}; ${f.keys === 1 ? 'one right first move' : 'two right first moves'}`);
  console.log(`  { id: '${idOf(n)}', moves: 2, grid: [${f.grid.map((r) => `'${r}'`).join(', ')}] },`);
}
console.log(`// ${picked.length} of ${pool.length} found (seed ${seed}).`);
const tally = new Map<string, number>();
for (const f of pool) tally.set(`${f.team}x${f.copies}`, (tally.get(`${f.team}x${f.copies}`) ?? 0) + 1);
console.log(`// pool by team and copies: ${[...tally].map(([k, v]) => `${k}:${v}`).join('  ')}`);
