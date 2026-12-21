// Find two-move "slime's helpers" puzzles (src/content/helpers2.ts) by random search.
// Kept only when: no move wins at once; exactly one first move has a finish
// ready for every answer; that move leaves the slime's side one, two or three
// answers and a helper makes at least one of them; every helper on the board
// matters; with two friends, both are needed; and nobody stands where they
// could be taken before the first move.
// Run: node scripts/generate-help2.ts [how-many] [--seed N] [--tries N] [--all]
// Prints levels ready to paste: one forced answer first, then two or three, then
// the quiet first moves (the slime is not hit, but a helper is all it can move).
// --all prints everything kept instead of a pick.
import { HELP2_LEVELS } from '../src/content/helpers2.ts';
import { seededRandom, shapeKey } from '../src/core/generate.ts';
import {
  GONE, branches, helperMoves, moveFriend, parseHelp, slimeHit, slimeSteps, twoMovePlans, winningMoves,
  type HelpPuzzle, type HelpState,
} from '../src/core/helpers.ts';

const args = process.argv.slice(2);
const flag = (name: string) => {
  const i = args.indexOf(name);
  return i >= 0 ? args.splice(i, 2)[1] : null;
};
const all = args.includes('--all') && args.splice(args.indexOf('--all'), 1).length > 0;
const seed = Number(flag('--seed') ?? 1);
const tryCount = Number(flag('--tries') ?? 150000);
const count = Number(args[0] ?? 12);
const rand = seededRandom(seed);
const int = (lo: number, hi: number) => lo + Math.floor(rand() * (hi - lo + 1));
const pick = <T>(from: readonly T[]) => from[int(0, from.length - 1)];

const TEAMS = ['Q', 'QR', 'RR', 'QN', 'QB', 'RB', 'RN', 'KQ', 'KR', 'BN', 'QR', 'RR', 'RRN', 'RRB', 'QRN', 'RBN', 'QBN'];
const HELPERS = ['r', 'b', 'n', 'p', 'p', 'rp', 'bp', 'np', 'pp', 'rb', 'rn', 'bn', 'ppp', 'rpp', 'bpp', 'npp'];
const SIZES: [number, number][] = [[5, 5], [5, 5], [4, 5], [5, 4], [5, 6]];

const without = (s: HelpState, part: 'friends' | 'helpers', k: number): HelpState =>
  ({ ...s, [part]: s[part].map((at, j) => (j === k ? GONE : at)) });
const keyOf = (moves: [number, number][]) => moves.map(([f, to]) => `${f}:${to}`).sort().join(' ');

interface Found { grid: string[]; answers: number; who: string; hit: boolean; how: string; gift: boolean; own: boolean }
const taken = new Set(HELP2_LEVELS.map((l) => shapeKey(l.grid)));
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
  // A quiet start: no friend where a helper or the slime could take it.
  if (helperMoves(pz, s).some((m) => m.takes >= 0)) continue;
  if (slimeSteps(pz, s).some((pos) => s.friends.includes(pos))) continue;
  if (winningMoves(pz, s).length > 0) continue;
  const plans = twoMovePlans(pz, s);
  if (plans.length !== 1) continue;
  const [f, to] = plans[0];
  const after = moveFriend(pz, s, f, to);
  const list = branches(pz, after);
  if (list.length > 3) continue;
  const helped = list.filter((b) => b.reply.kind === 'helper');
  if (helped.length === 0) continue;
  // A helper pawn that reaches the bottom row would become something else in real chess: not here.
  if (list.some((b) => b.reply.kind === 'helper' && pz.helpers[b.reply.helper] === 'pawn' && b.reply.to >= (rows - 1) * cols)) continue;
  // With several answers, each needs its own finish: no one second move works against them all.
  const own = list.length > 1 && !list[0].wins.some(([a, b]) => list.every((x) => x.wins.some(([c, d]) => a === c && b === d)));
  if (list.length > 1 && !own) continue;
  // Every helper matters: without it the puzzle changes (a move wins at once, or the first move differs).
  const answer = keyOf(plans);
  let matters = true;
  for (let h = 0; h < pz.helpers.length && matters; h++) {
    const bare = without(s, 'helpers', h);
    if (winningMoves(pz, bare).length === 0 && keyOf(twoMovePlans(pz, bare)) === answer) matters = false;
  }
  if (!matters) continue;
  // Both friends needed: neither can do it alone, in one move or two.
  if (pz.kinds.length > 1 && pz.kinds.some((_, i) => {
    const alone = without(s, 'friends', i);
    return winningMoves(pz, alone).length > 0 || twoMovePlans(pz, alone).length > 0;
  })) continue;
  const key = shapeKey(grid);
  if (taken.has(key)) continue;
  taken.add(key);
  const hit = slimeHit(pz, after);
  const how = helped.map((b) => (b.reply.kind === 'helper' && b.reply.takes >= 0 ? 'takes' : hit ? 'blocks' : 'moves')).sort().join('+');
  pool.push({
    grid, answers: list.length, who: `${team}/${help}`, hit, how,
    gift: list.some((b) => (b.reply.kind === 'helper' ? b.reply.takes : b.reply.eats) >= 0), own,
  });
}

// A third with one forced answer, a third with two or three, a third quiet; no team twice in a group.
// Within a group: a friend given away first (the rarest kind), then the most answers.
const groupOf = (p: Found) => (!p.hit ? 'quiet' : p.answers === 1 ? 'forced' : 'each');
const picked: Found[] = [];
for (const group of ['forced', 'each', 'quiet']) {
  const from = pool.filter((p) => groupOf(p) === group).sort((a, b) => Number(b.gift) - Number(a.gift) || b.answers - a.answers);
  const used = new Set<string>();
  const mine: Found[] = [];
  for (const p of from) {
    if (!all && mine.length >= Math.ceil(count / 3)) break;
    if (!all && used.has(p.who)) continue;
    used.add(p.who);
    mine.push(p);
  }
  picked.push(...mine);
}

let n = HELP2_LEVELS.length;
for (const p of picked) {
  n++;
  const notes = [
    p.answers === 1 ? 'one forced answer' : `${p.answers} answers`, `a helper ${p.how}`,
    p.hit ? '' : 'a quiet first move', p.gift ? 'a friend is given away' : '',
  ].filter(Boolean).join('; ');
  console.log(`  // ${p.who}: ${notes}`);
  console.log(`  { id: 'help2-${n}', answers: ${p.answers}, grid: [${p.grid.map((r) => `'${r}'`).join(', ')}] },`);
}
const tally = (k: number) => pool.filter((p) => p.answers === k).length;
console.log(`// ${picked.length} of ${pool.length} kept from ${tryCount} tries (seed ${seed}): one answer ${tally(1)}, two ${tally(2)}, three ${tally(3)}; quiet first moves ${pool.filter((p) => !p.hit).length}, gifts ${pool.filter((p) => p.gift).length}.`);
