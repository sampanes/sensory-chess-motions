// The slime's helpers (lab, #/lab/help): the last step from bedtime to real
// checkmate puzzles. The slime has gray helpers of its own, and they answer:
//
//   - a helper TAKES the friend that hit the slime (or any friend left in reach),
//   - a helper STEPS IN THE WAY of the magic (a block),
//   - the slime itself eats a friend beside it that nobody protects, or steps
//     to a square nobody watches, exactly as in the chase.
//
// One move to win: the kid moves one friend, and it is checkmate only when the
// slime is hit and NONE of those answers exists. Otherwise the answer is played
// out so the kid sees why, and the move comes back.
//
// Everything is real chess. A helper may only answer if the slime is not hit
// afterwards, so a helper that is pinned cannot take, and two friends hitting
// at once cannot both be blocked. Helpers stand in the slime's way like its own
// pieces do (a slime walled in by its helpers is the back-rank checkmate), and
// a friend can take a helper by landing on it; another helper may take back.
//
// Grid text: '.' grass, '#' rock, 'k' the slime, capitals (K Q R B N) for the
// friends, small letters (q r b n p) for the slime's helpers. A helper pawn
// walks DOWN the board and takes diagonally down, like the gray pawn in the
// pawn walk, so the top row is its side's back row and it never stands there.
// Friend pawns do not play here.

import { coverage, escapes, type MatePuzzle } from './mate.ts';
import { KIND_BY_CHAR, LIMITS } from './puzzle.ts';
import type { Friend, Kind } from './types.ts';

export interface HelpPuzzle {
  rows: number;
  cols: number;
  rocks: readonly boolean[];
  slime: number;
  /** The friends, in a fixed order; a state lists their squares in the same order. */
  kinds: readonly Kind[];
  /** The slime's helpers, in a fixed order. */
  helpers: readonly Kind[];
  start: HelpState;
}

/** Squares of the friends and of the helpers; GONE for one that was taken. */
export interface HelpState {
  friends: readonly number[];
  helpers: readonly number[];
}

export const GONE = -1;
export const HELP_LIMITS = { maxFriends: 3, maxHelpers: 4 };

type Dir = readonly [number, number];
const STRAIGHT: readonly Dir[] = [[-1, 0], [1, 0], [0, -1], [0, 1]];
const DIAGONAL: readonly Dir[] = [[-1, -1], [-1, 1], [1, -1], [1, 1]];
const ALL_DIRS: readonly Dir[] = [...STRAIGHT, ...DIAGONAL];
const KNIGHT_JUMPS: readonly Dir[] = [[-2, -1], [-2, 1], [-1, -2], [-1, 2], [1, -2], [1, 2], [2, -1], [2, 1]];
const SLIDES: Partial<Record<Kind, readonly Dir[]>> = { rook: STRAIGHT, bishop: DIAGONAL, queen: ALL_DIRS };

export type HelpParse = { ok: true; puzzle: HelpPuzzle } | { ok: false; error: string };

export function parseHelp(grid: readonly string[]): HelpParse {
  const rows = grid.length;
  const cols = grid[0]?.length ?? 0;
  if (rows < LIMITS.minSize || cols < LIMITS.minSize || rows > LIMITS.maxSize || cols > LIMITS.maxSize) {
    return { ok: false, error: `Board must be ${LIMITS.minSize}-${LIMITS.maxSize} each way.` };
  }
  const rocks: boolean[] = [];
  const kinds: Kind[] = [];
  const friends: number[] = [];
  const helpers: Kind[] = [];
  const helperAt: number[] = [];
  let slime = -1;
  for (let r = 0; r < rows; r++) {
    if (grid[r].length !== cols) return { ok: false, error: `Row ${r + 1} has the wrong length.` };
    for (let c = 0; c < cols; c++) {
      const ch = grid[r][c];
      const pos = r * cols + c;
      rocks.push(ch === '#');
      if (ch === '.' || ch === '#') continue;
      if (ch === 'k') {
        if (slime >= 0) return { ok: false, error: 'Only one slime.' };
        slime = pos;
        continue;
      }
      const kind = KIND_BY_CHAR[ch.toUpperCase()];
      if (!kind) return { ok: false, error: `Unknown square "${ch}".` };
      if (ch === ch.toUpperCase()) {
        if (kind === 'pawn') return { ok: false, error: 'Friend pawns do not play here.' };
        kinds.push(kind);
        friends.push(pos);
      } else {
        if (kind === 'pawn' && r === rows - 1) return { ok: false, error: 'A helper pawn on the bottom row has nowhere to go.' };
        if (kind === 'pawn' && r === 0) return { ok: false, error: 'A helper pawn cannot stand on its own back row (the top).' };
        helpers.push(kind);
        helperAt.push(pos);
      }
    }
  }
  if (slime < 0) return { ok: false, error: 'Needs a slime (k).' };
  if (kinds.length === 0 || kinds.length > HELP_LIMITS.maxFriends) return { ok: false, error: `Needs 1-${HELP_LIMITS.maxFriends} friends.` };
  if (helpers.length > HELP_LIMITS.maxHelpers) return { ok: false, error: `At most ${HELP_LIMITS.maxHelpers} helpers.` };
  const puzzle: HelpPuzzle = { rows, cols, rocks, slime, kinds, helpers, start: { friends, helpers: helperAt } };
  if (slimeHit(puzzle, puzzle.start)) return { ok: false, error: 'The slime is already hit at the start.' };
  if (kinds.some((k, i) => k === 'king' && near(cols, friends[i], slime))) return { ok: false, error: 'The kings stand side by side.' };
  if (kingHit(puzzle, puzzle.start)) return { ok: false, error: 'Your king is already watched by a helper.' };
  return { ok: true, puzzle };
}

export function mustParseHelp(grid: readonly string[]): HelpPuzzle {
  const res = parseHelp(grid);
  if (!res.ok) throw new Error(`Bad helper puzzle: ${res.error}\n${grid.join('\n')}`);
  return res.puzzle;
}

const near = (cols: number, a: number, b: number) =>
  Math.max(Math.abs((a % cols) - (b % cols)), Math.abs(Math.floor(a / cols) - Math.floor(b / cols))) <= 1;

/** The friends still on the board, each with its index in the puzzle's order. */
export function liveFriends(pz: HelpPuzzle, s: HelpState): (Friend & { i: number })[] {
  return pz.kinds.flatMap((kind, i) => (s.friends[i] === GONE ? [] : [{ kind, at: s.friends[i], i }]));
}

/**
 * The same position as a bedtime board, so the bedtime rules answer for the
 * friends' side of it. Helpers count as rocks there: the slime cannot step on
 * its own helper, and a helper stops every line of magic.
 */
export function asMate(pz: HelpPuzzle, s: HelpState): MatePuzzle {
  const rocks = pz.rocks.slice();
  for (const at of s.helpers) if (at !== GONE) rocks[at] = true;
  return { rows: pz.rows, cols: pz.cols, rocks, king: pz.slime, fixed: liveFriends(pz, s), tray: [] };
}

/** Is the slime hit (in check)? */
export function slimeHit(pz: HelpPuzzle, s: HelpState): boolean {
  return coverage(asMate(pz, s), liveFriends(pz, s)).has(pz.slime);
}

/** Where the slime could step: unwatched squares, or a friend beside it that nobody protects. */
export function slimeSteps(pz: HelpPuzzle, s: HelpState): number[] {
  return escapes(asMate(pz, s), liveFriends(pz, s));
}

const onBoard = (pz: HelpPuzzle, r: number, c: number) => r >= 0 && r < pz.rows && c >= 0 && c < pz.cols;

/** What stands on a square: 'F' a friend, 'h' a helper, 'k' the slime, '#' a rock, '' nothing. */
function standing(pz: HelpPuzzle, s: HelpState, pos: number): '' | '#' | 'k' | 'F' | 'h' {
  if (pz.rocks[pos]) return '#';
  if (pos === pz.slime) return 'k';
  if (s.friends.includes(pos)) return 'F';
  if (s.helpers.includes(pos)) return 'h';
  return '';
}

/** Squares friend `i` can move to. Landing on a helper takes it. Your king never walks into a helper's reach. */
export function friendMoves(pz: HelpPuzzle, s: HelpState, i: number): number[] {
  const from = s.friends[i];
  if (from === GONE) return [];
  const kind = pz.kinds[i];
  const r0 = Math.floor(from / pz.cols);
  const c0 = from % pz.cols;
  const out: number[] = [];
  const slides = SLIDES[kind];
  if (slides) {
    for (const [dr, dc] of slides) {
      for (let r = r0 + dr, c = c0 + dc; onBoard(pz, r, c); r += dr, c += dc) {
        const pos = r * pz.cols + c;
        const what = standing(pz, s, pos);
        if (what === '' || what === 'h') out.push(pos);
        if (what !== '') break;
      }
    }
  } else {
    for (const [dr, dc] of kind === 'king' ? ALL_DIRS : KNIGHT_JUMPS) {
      const r = r0 + dr;
      const c = c0 + dc;
      if (!onBoard(pz, r, c)) continue;
      const pos = r * pz.cols + c;
      const what = standing(pz, s, pos);
      if (what !== '' && what !== 'h') continue;
      if (kind === 'king' && near(pz.cols, pos, pz.slime)) continue; // kings never stand side by side
      out.push(pos);
    }
  }
  // Real chess: no move may leave your own king where a helper could take it.
  return pz.kinds.includes('king') ? out.filter((to) => !kingHit(pz, moveFriend(pz, s, i, to))) : out;
}

/** Friend `i` moves to `to`; a helper standing there is taken. */
export function moveFriend(pz: HelpPuzzle, s: HelpState, i: number, to: number): HelpState {
  void pz;
  return {
    friends: s.friends.map((at, j) => (j === i ? to : at)),
    helpers: s.helpers.map((at) => (at === to ? GONE : at)),
  };
}

/** One move a helper could make: where to, and which friend it takes there (or -1). */
export interface HelperMove {
  helper: number;
  to: number;
  takes: number;
}

/** Every move of helper `h`, before asking whether it leaves the slime hit. */
function rawHelperMoves(pz: HelpPuzzle, s: HelpState, h: number): HelperMove[] {
  const from = s.helpers[h];
  if (from === GONE) return [];
  const kind = pz.helpers[h];
  const r0 = Math.floor(from / pz.cols);
  const c0 = from % pz.cols;
  const out: HelperMove[] = [];
  const land = (pos: number, mayStep: boolean, mayTake: boolean) => {
    const what = standing(pz, s, pos);
    if (what === '' && mayStep) out.push({ helper: h, to: pos, takes: -1 });
    if (what === 'F' && mayTake) out.push({ helper: h, to: pos, takes: s.friends.indexOf(pos) });
    return what;
  };
  const slides = SLIDES[kind];
  if (slides) {
    for (const [dr, dc] of slides) {
      for (let r = r0 + dr, c = c0 + dc; onBoard(pz, r, c); r += dr, c += dc) {
        if (land(r * pz.cols + c, true, true) !== '') break;
      }
    }
    return out;
  }
  if (kind === 'pawn') {
    // Down the board: a step onto grass, or a bite diagonally.
    if (onBoard(pz, r0 + 1, c0)) land((r0 + 1) * pz.cols + c0, true, false);
    for (const dc of [-1, 1]) if (onBoard(pz, r0 + 1, c0 + dc)) land((r0 + 1) * pz.cols + c0 + dc, false, true);
    return out;
  }
  for (const [dr, dc] of kind === 'king' ? ALL_DIRS : KNIGHT_JUMPS) {
    if (onBoard(pz, r0 + dr, c0 + dc)) land((r0 + dr) * pz.cols + c0 + dc, true, true);
  }
  return out;
}

export function applyHelper(s: HelpState, m: HelperMove): HelpState {
  return {
    friends: s.friends.map((at, i) => (i === m.takes ? GONE : at)),
    helpers: s.helpers.map((at, h) => (h === m.helper ? m.to : at)),
  };
}

/** Every helper move the rules allow: one that does not leave the slime hit. */
export function helperMoves(pz: HelpPuzzle, s: HelpState): HelperMove[] {
  return pz.helpers.flatMap((_, h) => rawHelperMoves(pz, s, h)).filter((m) => !slimeHit(pz, applyHelper(s, m)));
}

/** Could a helper take your king where it stands? (The slime's own reach is kept apart by `near`.) */
export function kingHit(pz: HelpPuzzle, s: HelpState): boolean {
  const k = pz.kinds.indexOf('king');
  if (k < 0 || s.friends[k] === GONE) return false;
  return pz.helpers.some((_, h) => rawHelperMoves(pz, s, h).some((m) => m.takes === k));
}

/** How the slime's side answers a kid move. 'mate' means it has no answer: the kid won. */
export type Answer =
  | { kind: 'mate' }
  /** A helper takes a friend: the one that hit the slime, or one left where a helper reaches. */
  | { kind: 'take'; helper: number; to: number; friend: number }
  /** The slime eats a friend beside it that nobody protects. */
  | { kind: 'eat'; friend: number }
  /** A helper steps into the line of magic. */
  | { kind: 'block'; helper: number; to: number }
  /** The slime is hit and steps away: every square it could go to. */
  | { kind: 'steps'; squares: number[] }
  /** The slime was not hit at all. */
  | { kind: 'calm' };

/**
 * The answer shown for the position after a kid move (`moved` is the friend
 * that moved). The most telling answer first: a helper takes, the slime eats, a
 * helper blocks, the slime steps aside.
 */
export function answerTo(pz: HelpPuzzle, after: HelpState, moved: number): Answer {
  const steps = slimeSteps(pz, after);
  const eat = steps.find((pos) => after.friends.includes(pos));
  const replies = helperMoves(pz, after);
  if (!slimeHit(pz, after)) {
    // Not hit: nothing to answer, unless the friend walked into a helper's reach (or the slime's).
    const take = replies.find((m) => m.takes === moved);
    if (take) return { kind: 'take', helper: take.helper, to: take.to, friend: moved };
    if (eat !== undefined && after.friends.indexOf(eat) === moved) return { kind: 'eat', friend: moved };
    return { kind: 'calm' };
  }
  const take = replies.find((m) => m.takes >= 0);
  if (take) return { kind: 'take', helper: take.helper, to: take.to, friend: take.takes };
  if (eat !== undefined) return { kind: 'eat', friend: after.friends.indexOf(eat) };
  const block = replies.find((m) => m.takes < 0);
  if (block) return { kind: 'block', helper: block.helper, to: block.to };
  if (steps.length > 0) return { kind: 'steps', squares: steps };
  return { kind: 'mate' };
}

/** Every kid move from `s`, with the slime side's answer to it. */
export function tries(pz: HelpPuzzle, s: HelpState): { friend: number; to: number; answer: Answer }[] {
  return pz.kinds.flatMap((_, i) => friendMoves(pz, s, i).map((to) => ({ friend: i, to, answer: answerTo(pz, moveFriend(pz, s, i, to), i) })));
}

/** The moves that win at once: [friend, square] pairs. */
export function winningMoves(pz: HelpPuzzle, s: HelpState): [number, number][] {
  return tries(pz, s).filter((t) => t.answer.kind === 'mate').map((t) => [t.friend, t.to]);
}

/**
 * A "false checkmate": the slime is hit and has no square of its own to go to,
 * yet a helper saves it. These are the moves that teach the lesson.
 */
export function falseMates(pz: HelpPuzzle, s: HelpState): { friend: number; to: number; saved: 'take' | 'block' }[] {
  const out: { friend: number; to: number; saved: 'take' | 'block' }[] = [];
  for (const t of tries(pz, s)) {
    if (t.answer.kind !== 'take' && t.answer.kind !== 'block') continue;
    const after = moveFriend(pz, s, t.friend, t.to);
    if (slimeHit(pz, after) && slimeSteps(pz, after).length === 0) out.push({ friend: t.friend, to: t.to, saved: t.answer.kind });
  }
  return out;
}

// ---- Two moves (#/lab/help2): the slime's side takes a real turn in between ----
//
// The kid moves, the slime's side answers with ANY move the rules allow (the
// slime steps, or one helper moves), and the kid's second move must be
// checkmate. So a first move is right only when there is a finishing move ready
// for every answer: "catch each one", with helpers among the answers.

/** One thing the slime's side may do on its turn. */
export type Reply =
  /** The slime steps to a square; `eats` is the friend it eats there, or -1. */
  | { kind: 'step'; to: number; eats: number }
  /** A helper moves; `takes` is the friend it takes there, or -1. */
  | { kind: 'helper'; helper: number; to: number; takes: number };

/** Every move the slime's side may make. None at all: checkmate if the slime is hit, else it is stuck. */
export function sideReplies(pz: HelpPuzzle, s: HelpState): Reply[] {
  const steps: Reply[] = slimeSteps(pz, s).map((to) => ({ kind: 'step', to, eats: s.friends.indexOf(to) }));
  return [...steps, ...helperMoves(pz, s).map((m): Reply => ({ kind: 'helper', ...m }))];
}

/** The board after a reply. The slime's square lives in the puzzle, so a step makes a new one. */
export function afterReply(pz: HelpPuzzle, s: HelpState, r: Reply): { pz: HelpPuzzle; s: HelpState } {
  if (r.kind === 'helper') return { pz, s: applyHelper(s, r) };
  return { pz: { ...pz, slime: r.to }, s: { ...s, friends: s.friends.map((at, i) => (i === r.eats ? GONE : at)) } };
}

/** One answer to the kid's first move, the board it leaves, and the moves that finish it. */
export interface Branch {
  reply: Reply;
  pz: HelpPuzzle;
  s: HelpState;
  wins: [number, number][];
}

/** Every answer to the position `after` a first move. */
export function branches(pz: HelpPuzzle, after: HelpState): Branch[] {
  return sideReplies(pz, after).map((reply) => {
    const next = afterReply(pz, after, reply);
    return { reply, ...next, wins: winningMoves(next.pz, next.s) };
  });
}

/** Is the first move right? The slime's side has an answer, and every answer has a finish. */
export function catchesAll(list: readonly Branch[]): boolean {
  return list.length > 0 && list.every((b) => b.wins.length > 0);
}

/** The first moves that win in two: [friend, square] pairs. Stops at a move's first answer with no finish. */
export function twoMovePlans(pz: HelpPuzzle, s: HelpState): [number, number][] {
  const out: [number, number][] = [];
  pz.kinds.forEach((_, i) => {
    for (const to of friendMoves(pz, s, i)) {
      const after = moveFriend(pz, s, i, to);
      const list = sideReplies(pz, after);
      if (list.length === 0) continue;
      const ok = list.every((reply) => {
        const next = afterReply(pz, after, reply);
        return winningMoves(next.pz, next.s).length > 0;
      });
      if (ok) out.push([i, to]);
    }
  });
  return out;
}
