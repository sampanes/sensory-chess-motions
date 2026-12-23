// The home screen's roads: the table that puts every puzzle behind a door
// (src/content/roads.ts) and the arithmetic that lays a chapter's map out of
// drawn slices (src/ui/roadMap.ts).

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BEDTIME_LEVELS } from '../src/content/bedtime.ts';
import { BOSS_LEVELS } from '../src/content/bosses.ts';
import { CATCH_LEVELS } from '../src/content/catch.ts';
import { HELP_LEVELS } from '../src/content/helpers.ts';
import { HELP2_LEVELS } from '../src/content/helpers2.ts';
import { HOPCOUNT_LEVELS } from '../src/content/hopcount.ts';
import { PAWN_LEVELS } from '../src/content/pawnwalk.ts';
import { DOOR_IDS, DOORS, roadLength, stopsOf, type Play } from '../src/content/roads.ts';
import { SETUP_LEVELS } from '../src/content/setup.ts';
import { TIPTOE_LEVELS } from '../src/content/tiptoe.ts';
import { WORLDS } from '../src/content/worlds.ts';
import { chapterMap, lay, MAP_W, roadAt, stripsFor } from '../src/ui/roadMap.ts';
import { STRIP_TAGS } from '../src/ui/stripArt.ts';

const allStops = DOOR_IDS.flatMap((id) => stopsOf(DOORS[id]));
const allChapters = DOOR_IDS.flatMap((id) => DOORS[id].chapters.map((c) => ({ door: id, ...c })));

/** The id of the puzzle a stop plays, looked up in that kind's own list. */
function played(play: Play): string | undefined {
  switch (play.kind) {
    case 'world': return WORLDS[play.wi]?.levels[play.li]?.id;
    case 'sneak': return (play.mode === 'pawn' ? PAWN_LEVELS : TIPTOE_LEVELS)[play.li]?.id;
    case 'count': return HOPCOUNT_LEVELS[play.li]?.id;
    case 'bed': return BEDTIME_LEVELS[play.li]?.id;
    case 'boss': return BOSS_LEVELS[play.li]?.id;
    case 'catch': return CATCH_LEVELS[play.li]?.id;
    case 'help': return (play.two ? HELP2_LEVELS : HELP_LEVELS)[play.li]?.id;
    case 'setup': return SETUP_LEVELS[play.li]?.id;
  }
}

test('no two stops are saved under the same id', () => {
  const seen = new Set<string>();
  for (const stop of allStops) {
    assert.ok(!seen.has(stop.id), `two stops are saved as ${stop.id}`);
    seen.add(stop.id);
  }
});

test('every puzzle of every list is on a road', () => {
  const on = new Set(allStops.map((s) => s.id));
  const lists: Record<string, readonly { id: string }[]> = {
    friends: WORLDS.flatMap((w) => w.levels),
    'pawn walk': PAWN_LEVELS,
    tiptoe: TIPTOE_LEVELS,
    'count the hops': HOPCOUNT_LEVELS,
    bedtime: BEDTIME_LEVELS,
    bosses: BOSS_LEVELS,
    catch: CATCH_LEVELS,
    helpers: HELP_LEVELS,
    'helpers in two': HELP2_LEVELS,
    'set up the board': SETUP_LEVELS,
  };
  for (const [name, levels] of Object.entries(lists)) {
    assert.ok(levels.length > 0, `${name} is empty`);
    for (const level of levels) assert.ok(on.has(level.id), `${name}: ${level.id} is on no road`);
  }
  // The helper puzzles stand on the real board's road a second time, in the real look.
  for (const level of [...HELP_LEVELS, ...HELP2_LEVELS]) assert.ok(on.has(`${level.id}-real`), `${level.id} is missing in the real look`);
  assert.equal(allStops.length, Object.values(lists).reduce((n, l) => n + l.length, 0) + HELP_LEVELS.length + HELP2_LEVELS.length);
});

test('a stop plays the puzzle it is saved as', () => {
  for (const stop of allStops) {
    const id = played(stop.play);
    assert.ok(id, `${stop.id} plays a puzzle that is not there`);
    const real = stop.play.kind === 'help' && stop.play.real;
    assert.equal(stop.id, real ? `${id}-real` : id);
  }
});

test('every door has a road, and a chapter is named once on it', () => {
  for (const id of DOOR_IDS) {
    const door = DOORS[id];
    assert.equal(door.id, id);
    assert.ok(door.chapters.length > 0);
    assert.equal(roadLength(id), door.chapters.reduce((n, c) => n + c.stops.length, 0));
    const keys = door.chapters.map((c) => c.key);
    assert.equal(new Set(keys).size, keys.length, `${id}: two chapters share a key`);
    for (const c of door.chapters) assert.ok(c.stops.length > 0, `${id}/${c.key} is empty`);
  }
  // A friend chapter's sign shows that friend's faces: it is found by the chapter's key.
  for (const c of allChapters) if (c.sign === 'world') assert.ok(WORLDS.some((w) => w.id === c.key), `${c.key} is no friend world`);
});

const drawn = (n: number) => stripsFor(n).reduce((sum, kind) => sum + STRIP_TAGS[kind].stops.length, 0);

test('the strips of a chapter hold all its puzzles', () => {
  for (let n = 1; n <= 80; n++) {
    assert.ok(drawn(n) >= n, `${n} puzzles get ${drawn(n)} clearings`);
    // Threes and fours add up to anything but one, two and five.
    if (![1, 2, 5].includes(n)) assert.equal(drawn(n), n, `${n} puzzles`);
    assert.ok(!stripsFor(n).includes('cap'));
  }
});

test('no chapter of today leaves a clearing empty', () => {
  for (const c of allChapters) {
    const { spots } = chapterMap(c.key, c.stops.length);
    assert.equal(spots.length, c.stops.length, `${c.door}/${c.key}: ${c.stops.length} puzzles on ${spots.length} clearings`);
  }
});

/** Chapters to lay out: every one of today, and made-up ones of every length under many names. */
const cases: [string, number][] = [
  ...allChapters.map((c): [string, number] => [c.key, c.stops.length]),
  ...Array.from({ length: 60 }, (_, i) => ['abcdefgh'.split('').map((k): [string, number] => [`${k}${i}`, i + 1])]).flat(2),
];

const near = (a: number, b: number) => Math.abs(a - b) < 0.011;

test('slices stack without a gap, and the road meets itself at every cut', () => {
  for (const [key, n] of cases) {
    const { slices, h } = lay(stripsFor(n), key);
    assert.equal(slices[0].kind, 'cap');
    assert.equal(slices[slices.length - 1].kind, 'cap');
    // Bottom first: the first slice ends at the foot of the map, the last starts at its top.
    assert.ok(near(slices[0].top + slices[0].h, h) && slices[slices.length - 1].top === 0, `${key}/${n}: the map's ends`);
    // The road starts and stops inside a cap: its round end has no road.
    assert.equal(roadAt(slices[0], 'lower'), null, `${key}/${n}: a road runs off the foot of the map`);
    assert.equal(roadAt(slices[slices.length - 1], 'upper'), null, `${key}/${n}: a road runs off the top of the map`);
    for (let i = 0; i + 1 < slices.length; i++) {
      const [under, over] = [slices[i], slices[i + 1]];
      assert.ok(near(over.top + over.h, under.top), `${key}/${n}: a gap over slice ${i}`);
      const [out, into] = [roadAt(under, 'upper'), roadAt(over, 'lower')];
      assert.ok(out && into, `${key}/${n}: no road at the cut over slice ${i}`);
      assert.ok(near(out[0], into[0]) && near(out[1], into[1]), `${key}/${n}: the road jumps from ${out} to ${into} over slice ${i}`);
    }
  }
});

test('the walk goes up the map from clearing to clearing without a jump', () => {
  // Along a strip clearings are 30 apart at most, and over a cut 34 (the arch's road runs 17 from
  // its end clearing to the cut). A slice turned the wrong way would put the next clearing on the
  // other side of the map, 56 away or more.
  for (const [key, n] of cases) {
    const { spots, h } = chapterMap(key, n);
    for (let i = 0; i + 1 < spots.length; i++) {
      const [a, b] = [spots[i].at, spots[i + 1].at];
      assert.ok(Math.hypot(a[0] - b[0], a[1] - b[1]) < 40, `${key}/${n}: from clearing ${i + 1} to the next is ${Math.hypot(a[0] - b[0], a[1] - b[1]).toFixed(1)}`);
    }
    // The first clearing is in the lowest strip, the last in the highest.
    assert.ok(spots[0].at[1] > spots[spots.length - 1].at[1] || spots.length < 5, `${key}/${n}: the road does not climb`);
    assert.ok(spots[0].at[1] > h - 45, `${key}/${n}: the first clearing is not at the foot`);
  }
});

test('clearings and stickers are on the map, and no sticker stands on a clearing', () => {
  for (const [key, n] of cases) {
    const { spots, bits, h } = chapterMap(key, n);
    for (const s of spots) {
      assert.ok(s.r > 3 && s.at[0] - s.r > 0 && s.at[0] + s.r < MAP_W && s.at[1] - s.r > 0 && s.at[1] + s.r < h, `${key}/${n}: a clearing at ${s.at} is off the map`);
    }
    for (const b of bits) {
      assert.ok(b.x > 0 && b.x < MAP_W && b.y > 0 && b.y < h, `${key}/${n}: a ${b.kind} at ${b.x}, ${b.y} is off the map`);
      for (const s of spots) assert.ok(Math.hypot(b.x - s.at[0], b.y - s.at[1]) > s.r * 1.1, `${key}/${n}: a ${b.kind} stands on a clearing`);
    }
  }
});

test('a chapter is laid out the same every time, and differently from its neighbor', () => {
  assert.deepEqual(chapterMap('bed', 26), chapterMap('bed', 26));
  assert.notDeepEqual(chapterMap('bed', 26).bits, chapterMap('boss', 26).bits);
});
