import assert from 'node:assert/strict';
import { test } from 'node:test';
import { HELP_LEVELS } from '../src/content/helpers.ts';
import {
  GONE, answerTo, falseMates, friendMoves, helperMoves, moveFriend, mustParseHelp, parseHelp, slimeHit, winningMoves,
  type HelpPuzzle, type HelpState,
} from '../src/core/helpers.ts';

const at = (pz: HelpPuzzle, r: number, c: number) => r * pz.cols + c;
const after = (pz: HelpPuzzle, friend: number, r: number, c: number) => moveFriend(pz, pz.start, friend, at(pz, r, c));

test('a start with the slime already hit, kings side by side, or your king in reach is refused', () => {
  assert.equal(parseHelp(['k...R', '.....', '.....', '.....']).ok, false);
  assert.equal(parseHelp(['k....', '.K...', '.....', '...Q.']).ok, false);
  assert.equal(parseHelp(['k....', '.....', '..r.K', '.Q...']).ok, false);
  assert.equal(parseHelp(['k....', '.....', '.....', '.P.Q.']).ok, false, 'friend pawns do not play');
  assert.equal(parseHelp(['k....', '.....', '.....', '.pQ..']).ok, false, 'a helper pawn on the bottom row');
  assert.equal(parseHelp(['k.r..', '.....', '.....', '.Q...']).ok, true);
});

test('checkmate with no helper about, and the same move answered when a helper can take', () => {
  // Back rank: the rook slides to the top row and the slime's own rocks hem it in.
  const plain = mustParseHelp(['..k..', '.###.', '.....', 'R....']);
  assert.deepEqual(answerTo(plain, after(plain, 0, 0, 0), 0), { kind: 'mate' });
  // A helper knight watches that corner: it takes the rook.
  const guarded = mustParseHelp(['..k..', '.###.', '.n...', 'R....']);
  const a = answerTo(guarded, after(guarded, 0, 0, 0), 0);
  assert.deepEqual(a, { kind: 'take', helper: 0, to: at(guarded, 0, 0), friend: 0 });
  assert.deepEqual(winningMoves(guarded, guarded.start), []);
});

test('a helper steps in the way; a helper that is pinned cannot', () => {
  // The rook hits along the top row from far away; the helper rook steps up in between.
  const pz = mustParseHelp(['k....', '#r...', '.....', '....R']);
  const a = answerTo(pz, after(pz, 0, 0, 4), 0);
  assert.deepEqual(a, { kind: 'block', helper: 0, to: at(pz, 0, 1) });
  // The same, but a bishop already holds that helper in line with the slime: if it left, the slime would be hit.
  const pinned = mustParseHelp(['k.....', '#r....', '......', '...B..', '.....R']);
  assert.ok(!slimeHit(pinned, pinned.start), 'the helper shields the slime at the start');
  assert.deepEqual(answerTo(pinned, after(pinned, 1, 0, 5), 1), { kind: 'mate' });
});

test('helpers wall the slime in like its own pieces, and can be taken', () => {
  // Helper pawns under the slime: the back-rank checkmate with real pieces.
  const pz = mustParseHelp(['..k..', '.ppp.', '.....', 'R....']);
  assert.deepEqual(winningMoves(pz, pz.start), [[0, at(pz, 0, 0)]]);
  // A friend lands on a helper and it is gone.
  const bite = mustParseHelp(['k....', '.....', '..n..', '..R..']);
  const s = after(bite, 0, 2, 2);
  assert.deepEqual(s.helpers, [GONE]);
  assert.ok(friendMoves(bite, bite.start, 0).includes(at(bite, 2, 2)) && !friendMoves(bite, bite.start, 0).includes(at(bite, 1, 2)), 'onto it, not past it');
  // ...unless another helper takes back.
  const back = mustParseHelp(['k....', '...b.', '..n..', '..R..']);
  assert.equal(answerTo(back, after(back, 0, 2, 2), 0).kind, 'take');
});

test('a helper pawn walks down and bites diagonally down', () => {
  const pz = mustParseHelp(['k....', '..p..', '.....', '.....', '..RQ.']);
  const moves = helperMoves(pz, pz.start);
  assert.deepEqual(moves, [{ helper: 0, to: at(pz, 2, 2), takes: -1 }]);
  // A queen that stops diagonally below it gets bitten; one straight below does not.
  assert.equal(answerTo(pz, after(pz, 1, 2, 3), 1).kind, 'take');
  assert.equal(answerTo(pz, after(pz, 0, 2, 2), 0).kind, 'calm');
});

test('the slime still eats a lonely friend and steps to a free square', () => {
  const pz = mustParseHelp(['k....', '.....', '..p..', '....Q']);
  assert.deepEqual(answerTo(pz, after(pz, 0, 0, 4), 0).kind, 'steps');
  const lonely = mustParseHelp(['k...p', '.....', '.Q...', '.....']);
  assert.deepEqual(answerTo(lonely, after(lonely, 0, 1, 1), 0), { kind: 'eat', friend: 0 });
});

test('your king never walks into a helper\'s reach, and no friend may uncover it', () => {
  const pz = mustParseHelp(['k....', '.....', '..r..', '.....', '.K..Q']);
  const king = friendMoves(pz, pz.start, 0);
  assert.ok(!king.includes(at(pz, 4, 2)) && !king.includes(at(pz, 3, 2)), 'the helper rook watches that line');
  assert.ok(king.includes(at(pz, 4, 0)));
  // A knight shielding the king from a helper rook must stay put.
  const shield = mustParseHelp(['k....', '.....', '.....', '.....', 'r.N.K']);
  assert.deepEqual(friendMoves(shield, shield.start, 0), []);
});

const without = (s: HelpState, part: 'friends' | 'helpers', k: number): HelpState =>
  ({ ...s, [part]: s[part].map((sq, j) => (j === k ? GONE : sq)) });

test('every helper level: one winning move, a false checkmate of its lesson, and every piece matters', () => {
  assert.equal(HELP_LEVELS.length, 12);
  const ids = new Set<string>();
  for (const level of HELP_LEVELS) {
    assert.ok(!ids.has(level.id), `duplicate id ${level.id}`);
    ids.add(level.id);
    const pz = mustParseHelp(level.grid);
    const s = pz.start;
    assert.ok(pz.helpers.length >= 1, `${level.id}: no helper`);
    assert.ok(!helperMoves(pz, s).some((m) => m.takes >= 0), `${level.id}: a friend can be taken before the first move`);
    const wins = winningMoves(pz, s);
    assert.equal(wins.length, 1, `${level.id}: ${wins.length} winning moves`);
    const fakes = falseMates(pz, s);
    const takes = fakes.some((f) => f.saved === 'take');
    const blocks = fakes.some((f) => f.saved === 'block');
    assert.equal(takes && blocks ? 'both' : takes ? 'take' : blocks ? 'block' : 'none', level.lesson, `${level.id}: lesson`);
    const key = (list: [number, number][]) => list.map((m) => m.join(':')).sort().join(' ');
    pz.helpers.forEach((_, h) => {
      assert.notEqual(key(winningMoves(pz, without(s, 'helpers', h))), key(wins), `${level.id}: helper ${h} changes nothing`);
    });
    if (pz.kinds.length > 1) {
      pz.kinds.forEach((_, i) => assert.equal(winningMoves(pz, without(s, 'friends', i)).length, 0, `${level.id}: friend ${i} is not needed`));
    }
  }
});
