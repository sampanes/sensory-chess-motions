// Find "the slime's helpers" puzzles (src/content/helpers.ts) by random search.
// Kept only when: exactly one move wins; at least one other move LOOKS like it
// wins (slime hit, no square of its own) until a helper takes or blocks; every
// helper on the board matters; with two friends, both are needed; and nobody
// stands where they could be taken before the first move.
// Run: node scripts/generate-help.ts [how-many] [--seed N] [--tries N]
// Prints levels ready to paste: the take lesson, then block, then both.
import { HELP_LEVELS } from '../src/content/helpers.ts';
import { seededRandom, shapeKey } from '../src/core/generate.ts';
import {
  GONE, falseMates, helperMoves, parseHelp, slimeHit, slimeSteps, tries, winningMoves, type HelpPuzzle, type HelpState,
} from '../src/core/helpers.ts';

const args = process.argv.slice(2);
const flag = (name: string) => {
  const i = args.indexOf(name);
  return i >= 0 ? args.splice(i, 2)[1] : null;
};
const seed = Number(flag('--seed') ?? 1);
const tryCount = Number(flag('--tries') ?? 150000);
const count = Number(args[0] ?? 12);
const rand = seededRandom(seed);
const int = (lo: number, hi: number) => lo + Math.floor(rand() * (hi - lo + 1));
const pick = <T>(from: readonly T[]) => from[int(0, from.length - 1)];

const TEAMS = ['Q', 'R', 'QR', 'RR', 'QN', 'QB', 'RB', 'RN', 'KQ', 'KR', 'BN'];
const HELPERS = ['r', 'b', 'n', 'p', 'p', 'rp', 'bp', 'np', 'pp', 'rb', 'rn', 'bn', 'ppp', 'rpp', 'bpp', 'npp', 'q'];
const SIZES: [number, number][] = [[5, 5], [5, 5], [4, 5], [5, 4], [5, 6]];

const without = (s: HelpState, part: 'friends' | 'helpers', k: number): HelpState =>
  ({ ...s, [part]: s[part].map((at, j) => (j === k ? GONE : at)) });
const keyOf = (moves: [number, number][]) => moves.map(([f, to]) => `${f}:${to}`).sort().join(' ');

interface Found { grid: string[]; lesson: 'take' | 'block' | 'both'; checks: number; who: string; wall: boolean; bite: boolean }
const taken = new Set(HELP_LEVELS.map((l) => shapeKey(l.grid)));
const pool: Found[] = [];

for (let n = 0; n < tryCount; n++) {
  if (n > 0 && n % 25000 === 0) console.error(`${n} tries, ${pool.length} kept`);
  const [rows, cols] = pick(SIZES);
  const team = pick(TEAMS);
  const help = pick(HELPERS);
  const cells: string[] = new Array(rows * cols).fill('.');
  let ok = true;
  for (const ch of `k${team}${help}`) {
    // A pawn never stands on the top row (its own back row) or the bottom row (it would be something else by then).
    const free = cells.flatMap((c, pos) => (c === '.' && !(ch === 'p' && (pos >= (rows - 1) * cols || pos < cols)) ? [pos] : []));
    if (free.length === 0) { ok = false; break; }
    cells[pick(free)] = ch;
  }
  if (!ok) continue;
  const grid = Array.from({ length: rows }, (_, r) => cells.slice(r * cols, (r + 1) * cols).join(''));
  const parsed = parseHelp(grid);
  if (!parsed.ok) continue;
  const pz: HelpPuzzle = parsed.puzzle;
  const s = pz.start;
  // A quiet start: no friend where a helper or the slime could take it, and the slime not yet stuck.
  if (helperMoves(pz, s).some((m) => m.takes >= 0)) continue;
  if (slimeSteps(pz, s).some((pos) => s.friends.includes(pos))) continue;
  const wins = winningMoves(pz, s);
  if (wins.length !== 1) continue;
  const fakes = falseMates(pz, s);
  if (fakes.length === 0) continue;
  // Every helper matters: without it the answer changes (another move wins too, or this one no longer does).
  const answer = keyOf(wins);
  let wall = false;
  let matters = true;
  for (let h = 0; h < pz.helpers.length && matters; h++) {
    const others = winningMoves(pz, without(s, 'helpers', h));
    if (keyOf(others) === answer) matters = false;
    if (!others.some(([f, to]) => f === wins[0][0] && to === wins[0][1])) wall = true;
  }
  if (!matters) continue;
  // Both friends needed: neither can do it alone.
  if (pz.kinds.length > 1 && pz.kinds.some((_, i) => winningMoves(pz, without(s, 'friends', i)).length > 0)) continue;
  const key = shapeKey(grid);
  if (taken.has(key)) continue;
  taken.add(key);
  const takes = fakes.some((f) => f.saved === 'take');
  const blocks = fakes.some((f) => f.saved === 'block');
  const checks = tries(pz, s).filter((t) => slimeHit(pz, { friends: s.friends.map((at, j) => (j === t.friend ? t.to : at)), helpers: s.helpers.map((at) => (at === t.to ? GONE : at)) })).length;
  pool.push({
    grid, lesson: takes && blocks ? 'both' : takes ? 'take' : 'block', checks, who: `${team}/${help}`,
    wall, bite: s.helpers.includes(wins[0][1]),
  });
}

// A third of each lesson, fewest ways to hit the slime first (fewer to tell apart), no team twice in a lesson.
const picked: Found[] = [];
for (const lesson of ['take', 'block', 'both'] as const) {
  const from = pool.filter((f) => f.lesson === lesson).sort((a, b) => a.checks - b.checks);
  const used = new Set<string>();
  const mine: Found[] = [];
  for (const f of from) {
    if (mine.length >= Math.ceil(count / 3)) break;
    if (used.has(f.who)) continue;
    used.add(f.who);
    mine.push(f);
  }
  picked.push(...mine);
}

let n = HELP_LEVELS.length;
for (const f of picked) {
  n++;
  const notes = [`${f.checks} ways to hit the slime`, f.wall ? 'a helper walls it in' : '', f.bite ? 'the winning move takes a helper' : ''].filter(Boolean).join('; ');
  console.log(`  // ${f.who}: ${notes}`);
  console.log(`  { id: 'help-${n}', lesson: '${f.lesson}', grid: [${f.grid.map((r) => `'${r}'`).join(', ')}] },`);
}
const tally = (l: string) => pool.filter((f) => f.lesson === l).length;
console.log(`// ${picked.length} of ${pool.length} kept from ${tryCount} tries (seed ${seed}): take ${tally('take')}, block ${tally('block')}, both ${tally('both')}.`);
