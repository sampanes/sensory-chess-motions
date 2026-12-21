import assert from 'node:assert/strict';
import { test } from 'node:test';
import { HELP_LEVELS } from '../src/content/helpers.ts';
import { HELP2_LEVELS } from '../src/content/helpers2.ts';
import {
  GONE, answerTo, branches, catchesAll, falseMates, friendMoves, helperMoves, moveFriend, mustParseHelp, parseHelp,
  sideReplies, slimeHit, slimeSteps, twoMovePlans, winningMoves,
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
  assert.equal(parseHelp(['k..p.', '.....', '.....', '..Q..']).ok, false, 'a helper pawn on its own back row');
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
  const lonely = mustParseHelp(['k....', '....p', '.Q...', '.....']);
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

test('two moves: a forced block, then the friend takes the blocker and it is checkmate', () => {
  const pz = mustParseHelp(['......', '...Q..', '....K.', '..r...', '....k.']);
  assert.deepEqual(winningMoves(pz, pz.start), [], 'nothing wins at once');
  // The queen slides to the bottom row; the slime has no square, so the helper rook must step in.
  assert.deepEqual(twoMovePlans(pz, pz.start), [[0, at(pz, 4, 0)]]);
  const list = branches(pz, after(pz, 0, 4, 0));
  assert.deepEqual(list.map((b) => b.reply), [{ kind: 'helper', helper: 0, to: at(pz, 4, 2), takes: -1 }]);
  assert.deepEqual(list[0].wins, [[0, at(pz, 4, 2)]]);
  assert.deepEqual(list[0].s.helpers, [at(pz, 4, 2)]);
  assert.ok(catchesAll(list));
  // A first move with an answer that has no finish is not a plan.
  const loose = branches(pz, after(pz, 0, 1, 4));
  assert.ok(loose.length > 0 && !catchesAll(loose));
  assert.ok(!catchesAll([]), 'no answer at all is checkmate or a stuck slime, not a plan');
});

test('two moves: the slime steps or a helper blocks, and each answer has its own finish', () => {
  // The knight hops away and the queen behind it hits the slime.
  const pz = mustParseHelp(['.Q...', '..N..', '.....', '...rk']);
  assert.deepEqual(twoMovePlans(pz, pz.start), [[1, at(pz, 3, 1)]]);
  const list = branches(pz, after(pz, 1, 3, 1));
  assert.deepEqual(list.map((b) => b.reply), [
    { kind: 'step', to: at(pz, 2, 4), eats: -1 },
    { kind: 'helper', helper: 0, to: at(pz, 2, 3), takes: -1 },
  ]);
  // After a step the slime stands somewhere new, and the finish is found from there.
  assert.equal(list[0].pz.slime, at(pz, 2, 4));
  assert.deepEqual(list[0].wins, [[0, at(pz, 0, 4)]]);
  assert.deepEqual(list[1].wins, [[0, at(pz, 2, 3)]]);
});

test('two moves: a slime with no square that is not hit must move a helper', () => {
  const pz = mustParseHelp(['..N..k', '......', '..p...', '......', '....R.']);
  const quiet = after(pz, 0, 2, 3);
  assert.ok(!slimeHit(pz, quiet) && slimeSteps(pz, quiet).length === 0);
  assert.deepEqual(sideReplies(pz, quiet), [{ kind: 'helper', helper: 0, to: at(pz, 3, 2), takes: -1 }]);
  assert.deepEqual(twoMovePlans(pz, pz.start), [[0, at(pz, 2, 3)]]);
  assert.deepEqual(branches(pz, quiet)[0].wins, [[1, at(pz, 0, 4)]]);
  // Without the pawn the same move leaves nothing to move, and that is not a win.
  const bare = without(pz.start, 'helpers', 0);
  assert.deepEqual(sideReplies(pz, moveFriend(pz, bare, 0, at(pz, 2, 3))), []);
  assert.deepEqual(twoMovePlans(pz, bare), []);
});

test('every two-move helper level: one right first move, a helper among the answers, each answer its own finish', () => {
  assert.equal(HELP2_LEVELS.length, 12);
  const ids = new Set<string>();
  const key = (list: [number, number][]) => list.map((m) => m.join(':')).sort().join(' ');
  for (const level of HELP2_LEVELS) {
    assert.ok(!ids.has(level.id), `duplicate id ${level.id}`);
    ids.add(level.id);
    const pz = mustParseHelp(level.grid);
    const s = pz.start;
    assert.ok(!helperMoves(pz, s).some((m) => m.takes >= 0), `${level.id}: a friend can be taken before the first move`);
    assert.ok(!slimeSteps(pz, s).some((pos) => s.friends.includes(pos)), `${level.id}: the slime can eat a friend before the first move`);
    assert.deepEqual(winningMoves(pz, s), [], `${level.id}: a move wins at once`);
    const plans = twoMovePlans(pz, s);
    assert.equal(plans.length, 1, `${level.id}: ${plans.length} right first moves`);
    const list = branches(pz, moveFriend(pz, s, plans[0][0], plans[0][1]));
    assert.ok(catchesAll(list), `${level.id}: an answer has no finish`);
    assert.equal(list.length, level.answers, `${level.id}: answers`);
    assert.ok(list.some((b) => b.reply.kind === 'helper'), `${level.id}: no helper among the answers`);
    for (const b of list) {
      const pawnHome = b.reply.kind === 'helper' && pz.helpers[b.reply.helper] === 'pawn' && b.reply.to >= (pz.rows - 1) * pz.cols;
      assert.ok(!pawnHome, `${level.id}: a helper pawn reaches the bottom row`);
    }
    if (list.length > 1) {
      const shared = list[0].wins.some(([f, to]) => list.every((b) => b.wins.some(([g, t]) => f === g && to === t)));
      assert.ok(!shared, `${level.id}: one second move finishes every answer`);
    }
    pz.helpers.forEach((_, h) => {
      const bare = without(s, 'helpers', h);
      assert.ok(winningMoves(pz, bare).length > 0 || key(twoMovePlans(pz, bare)) !== key(plans), `${level.id}: helper ${h} changes nothing`);
    });
    if (pz.kinds.length > 1) {
      pz.kinds.forEach((_, i) => {
        const alone = without(s, 'friends', i);
        assert.ok(winningMoves(pz, alone).length === 0 && twoMovePlans(pz, alone).length === 0, `${level.id}: friend ${i} is not needed`);
      });
    }
  }
});
