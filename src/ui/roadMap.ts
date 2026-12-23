// Where everything goes on a chapter's map: which drawn slices it is stacked
// from (stripArt.ts), how each is turned, where its clearings and its scenery
// land. Plain arithmetic, no drawing (Trail.tsx draws it), so that
// tests/roads.test.ts can check a chapter of any length: enough clearings, no
// gap between slices, the road meeting itself at every cut.
//
// Nothing here is random. A chapter's layout turns on its key and on how many
// puzzles it holds, so it is the same on every visit and every device, and it
// changes when a puzzle is added to the chapter.

import type { MeadowKind } from './meadowArt.ts';
import { STRIP_TAGS, type StripKind } from './stripArt.ts';

/** The meadow's left and right edge at a cut: the bake made them the same on every slice. */
export const SIDE = STRIP_TAGS.wave.side;
/** Room at each side for the bumps of the meadow's edge, which stand out past it. */
export const MARGIN = 3.6;
/** How wide a map is, in the units of the art. */
export const MAP_W = SIDE[1] - SIDE[0] + 2 * MARGIN;

/**
 * The strips for a chapter of `n` puzzles, bottom first: fours and threes that add up to `n`
 * (any `n` from six up, and three and four; a chapter of one, two or five gets fours and leaves
 * its last clearings empty).
 */
export function stripsFor(n: number): StripKind[] {
  let threes = (4 - (n % 4)) % 4;
  if (threes * 3 > n) threes = 0;
  const count = threes + Math.ceil((n - threes * 3) / 4);
  const kinds: StripKind[] = [];
  let fours = 0;
  for (let i = 0; i < count; i++) {
    // The threes are spread along the road, and the two fours take turns.
    const three = Math.floor(((i + 1) * threes) / count) > Math.floor((i * threes) / count);
    kinds.push(three ? 'three' : fours++ % 2 === 0 ? 'wave' : 'arch');
  }
  return kinds;
}

function hash(text: string): number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  return h >>> 0;
}

/** A slice as it lies on the map. */
export interface Laid {
  kind: StripKind;
  /** Turned left to right, and upside down. */
  flipH: boolean;
  flipV: boolean;
  /** Where its upper edge sits on the map, and how tall it is. */
  top: number;
  h: number;
}

/** A point of a slice's art, on the map. */
export function onMap(l: Laid, [x, y]: readonly [number, number]): [number, number] {
  const [c0, c1] = STRIP_TAGS[l.kind].cut;
  return [(l.flipH ? SIDE[0] + SIDE[1] - x : x) - SIDE[0] + MARGIN, l.top + (l.flipV ? c1 - y : y - c0)];
}

/**
 * Stack a chapter, bottom first: the cap where the road starts, its strips, the cap turned over
 * where the road ends. Every cut is the same across or its mirror image (the road at the left, or
 * at the right), so a slice only has to be turned until its lower cut has the road where the
 * slice under it left it. There are two ways to turn it each time; which one changes along the road.
 */
export function lay(kinds: readonly StripKind[], seed: string): { slices: Laid[]; strips: Laid[]; h: number } {
  const strips: Laid[] = kinds.map((kind, i) => {
    const turned = hash(`${seed}/turn/${i}`) % 2 === 1;
    // An even strip takes the road in at the left: as drawn, or turned both ways. An odd one at the right.
    return { kind, flipH: turned, flipV: (i % 2 === 1) !== turned, top: 0, h: 0 };
  });
  const slices: Laid[] = [
    { kind: 'cap', flipH: false, flipV: false, top: 0, h: 0 },
    ...strips,
    // The last strip lets the road out at the right if it is an even one.
    { kind: 'cap', flipH: (kinds.length - 1) % 2 === 0, flipV: true, top: 0, h: 0 },
  ];
  let y = 0;
  for (const l of [...slices].reverse()) {
    const [c0, c1] = STRIP_TAGS[l.kind].cut;
    l.top = y;
    l.h = c1 - c0;
    y += l.h;
  }
  return { slices, strips, h: y };
}

/** A drawn clearing on the map: its middle, and its radius. */
export interface Spot { at: [number, number]; r: number }

/** Every drawn clearing of the strips in walking order. A strip turned upside down is walked from its other end. */
export function clearings(strips: readonly Laid[]): Spot[] {
  return strips.flatMap((l) => {
    const { stops, r } = STRIP_TAGS[l.kind];
    return (l.flipV ? [...stops].reverse() : stops).map((p) => ({ at: onMap(l, p), r }));
  });
}

/** Where the road crosses a slice's lower or upper edge, on the map. Null at the round end of a cap. */
export function roadAt(l: Laid, edge: 'lower' | 'upper'): [number, number] | null {
  const { cut, road } = STRIP_TAGS[l.kind];
  // As drawn, the top cut is the upper edge; turned upside down, the lower one.
  const which = (edge === 'upper') !== l.flipV ? 0 : 1;
  const x = road[which];
  return x === null ? null : onMap(l, [x, cut[which]]);
}

const BIG: readonly MeadowKind[] = ['tree', 'pond', 'bush', 'stump', 'pebbles'];
const SMALL: readonly MeadowKind[] = ['pink', 'tuft', 'blue', 'mushroom', 'pink', 'pebbles', 'blue', 'tuft'];

/** A sticker on the map: its middle, and how big. */
export interface Bit { kind: MeadowKind; x: number; y: number; size: number }

/**
 * Scenery for a chapter: stickers on some of the free grass of its slices. The same strip comes
 * around many times, so which spots are used, and what stands on them, turns on the chapter and
 * on where the slice is in it.
 */
export function scenery(slices: readonly Laid[], seed: string): Bit[] {
  const bits: Bit[] = [];
  let big = hash(seed) % BIG.length;
  let small = hash(`${seed}!`) % SMALL.length;
  for (const [i, l] of slices.entries()) {
    const want = 2 + (hash(`${seed}/${i}`) % 2);
    let put = 0;
    for (const [k, [x, y, r]] of STRIP_TAGS[l.kind].grass.entries()) {
      if (put >= want) break;
      // Leave some of the grass empty, a different part each time.
      if (hash(`${seed}/${i}/${k}`) % 5 < 2) continue;
      const kind = r >= 5.6 ? BIG[big++ % BIG.length] : SMALL[small++ % SMALL.length];
      const most = kind === 'pink' || kind === 'blue' || kind === 'tuft' ? 7 : kind === 'mushroom' || kind === 'pebbles' ? 8.5 : 12;
      const [mx, my] = onMap(l, [x, y]);
      bits.push({ kind, x: mx, y: my, size: Math.min(r * 1.65, most) });
      put++;
    }
  }
  return bits;
}

/** A whole chapter's map: its slices, how tall it is, its clearings in walking order, its scenery. */
export function chapterMap(key: string, puzzles: number): { slices: Laid[]; h: number; spots: Spot[]; bits: Bit[] } {
  const { slices, strips, h } = lay(stripsFor(puzzles), key);
  return { slices, h, spots: clearings(strips), bits: scenery(slices, key) };
}
