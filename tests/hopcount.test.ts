import assert from 'node:assert/strict';
import { test } from 'node:test';
import { HOPCOUNT_LEVELS } from '../src/content/hopcount.ts';
import { WORLDS } from '../src/content/worlds.ts';
import { canStillFinish, fewestHops, rateGrab, rateGrabGrid } from '../src/core/budget.ts';
import { judge, shapeKey } from '../src/core/generate.ts';
import { mustParse, parseGrid, startState } from '../src/core/puzzle.ts';
import { applyHop } from '../src/core/rules.ts';

test('the budget is the quickest way, and it shrinks as hops are spent well', () => {
  const p = mustParse(['*.#', '...', 'R.*']);
  assert.equal(fewestHops(p), 3);
  assert.ok(canStillFinish(p, startState(p), 3));
  assert.ok(!canStillFinish(p, startState(p), 2));
  // Up the lane onto the first treat: two hops are enough from there.
  const bite = applyHop(p, startState(p), { friend: 0, to: 0 }).state;
  assert.equal(fewestHops(p, bite), 2);
  // A sideways step that eats nothing costs a hop: three are still needed.
  const stroll = applyHop(p, startState(p), { friend: 0, to: 7 }).state;
  assert.ok(!canStillFinish(p, stroll, 2));
  assert.equal(fewestHops(mustParse(['*..', '...', '.B.'])), null);
});

test('nearest-treat plan: fine on a kind board, never enough on a planned one', () => {
  // Either treat first costs the same: the puzzle solves itself.
  const kind = rateGrabGrid(['*.#', '...', 'R.*'])!;
  assert.deepEqual(kind, { min: 3, chance: 1, best: 3, worst: 3 });
  // A treat sits right beside the king, but eating it first means crossing the
  // board twice: the far treats first is the only six-hop way.
  const planned = rateGrabGrid(['...*', '....', '..*K', '....', '...*', '....'])!;
  assert.deepEqual(planned, { min: 6, chance: 0, best: 7, worst: 7 });
  assert.equal(rateGrabGrid(['*..', '...', '.B.']), null);
  // A pawn that eats the nearest treat can walk past the others for good: stuck, not just slow.
  const pawn = rateGrab(mustParse(WORLDS.flatMap((w) => w.levels).find((l) => l.id === 'pawn-4')!.grid))!;
  assert.equal(pawn.chance, 0);
  assert.equal(pawn.worst, Infinity);
});

test('every count-the-hops level needs a plan', () => {
  assert.ok(HOPCOUNT_LEVELS.length >= 16, 'a lab prototype needs enough to judge');
  for (const l of HOPCOUNT_LEVELS) {
    const res = parseGrid(l.grid);
    assert.ok(res.ok, `${l.id}: ${res.ok ? '' : res.error}`);
    if (!res.ok) continue;
    const g = rateGrab(res.puzzle);
    assert.ok(g, `${l.id} cannot be finished`);
    assert.ok(g.min >= 4 && g.min <= 10, `${l.id} takes ${g.min} hops`);
    assert.equal(g.chance, 0, `${l.id}: grabbing the nearest treat can still win`);
    assert.ok(g.best > g.min, `${l.id}: the nearest-treat plan must overspend`);
    assert.ok(Number.isFinite(g.worst), `${l.id}: the nearest-treat plan gets stuck`);
    assert.ok(judge(l.grid), `${l.id} does not pass the generator's bar`);
  }
});

test('count-the-hops levels climb, have their own ids, and copy nothing', () => {
  const ids = HOPCOUNT_LEVELS.map((l) => l.id);
  assert.equal(new Set(ids).size, ids.length);
  const worldIds = new Set(WORLDS.flatMap((w) => w.levels.map((l) => l.id)));
  for (const id of ids) assert.ok(!worldIds.has(id), `${id} is a friend-world id`);
  const keys = HOPCOUNT_LEVELS.map((l) => shapeKey(l.grid));
  assert.equal(new Set(keys).size, keys.length, 'two levels are the same board turned around');
  const worldKeys = new Set(WORLDS.flatMap((w) => w.levels.map((l) => shapeKey(l.grid))));
  for (const [i, k] of keys.entries()) assert.ok(!worldKeys.has(k), `${ids[i]} copies a friend-world level`);
  const mins = HOPCOUNT_LEVELS.map((l) => rateGrabGrid(l.grid)!.min);
  for (let i = 1; i < mins.length; i++) assert.ok(mins[i] >= mins[i - 1], `${ids[i]} is shorter than the one before it`);
});
