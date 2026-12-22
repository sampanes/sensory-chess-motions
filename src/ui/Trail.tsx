// The lab's home screen prototype (#/lab/home), for John's worry that the home
// screen only gets muddier as modes are added. The rule it tries: nothing new
// ever gets its own home bubble. Home is four doors and today's puzzle, and
// every mode is a stretch of road behind one of the doors.
//
//   #/lab/home            the five bubbles
//   #/lab/road/slime      a door's road: a clearing per puzzle, bottom to top
//   #/lab/road/slime/27   puzzle 27 of that road
//   #/lab/today           today's puzzle, coming back to this home
//
// A road is cut into chapters (one per mode, or per friend), each on its own
// patch of meadow under its own sky. A flag stands on every finished clearing
// and the first unfinished one throbs, the same marks as the crossroads and
// road signs of the helper puzzles (ForkSign.tsx). The door opens scrolled to
// the throbbing one, and whenever that one is scrolled out of sight a round
// button with the same throbbing mark and an arrow floats at the edge it went
// off: a tap rolls the road back to it. Everything is open: there are no locks.
//
// The road is John's art, stacked by the game: each chapter is a pile of drawn
// slices of one long meadow (sheet 13, stripArt.ts): strips with three or four
// clearings, cut straight across, and a rounded cap at each end. The bake made
// every cut the same across (or its mirror image), so the slices join without a
// seam, turned over as needed, and the road snakes up the screen. It also found
// each strip's clearings and free grass: the buttons sit on the drawn clearings,
// and the stickers of sheet 11 (the flag, and scenery set on the free grass,
// different on every slice) need no placing by hand.
//
// The puzzles behind the lab's own modes (count the hops, catch, helpers,
// helpers 2 and their real look) are saved as finished from here, under their
// level ids (the real look adds "-real"); they had no saved progress before.

import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { BEDTIME_LEVELS, BEDTIME_SKY } from '../content/bedtime.ts';
import { BOSS_LEVELS } from '../content/bosses.ts';
import { CATCH_LEVELS, CATCH_SKY } from '../content/catch.ts';
import { HELP_LEVELS, HELP_SKY } from '../content/helpers.ts';
import { HELP2_LEVELS, HELP2_SKY } from '../content/helpers2.ts';
import { HOPCOUNT_LEVELS, HOPCOUNT_SKY } from '../content/hopcount.ts';
import { firstBoard } from '../content/looks.ts';
import { SETUP_LEVELS, SETUP_SKY } from '../content/setup.ts';
import { WORLDS } from '../content/worlds.ts';
import { firstLesson } from '../core/lesson.ts';
import { markFinished, markWorldMet, needsFriendIntro, type Progress } from '../core/progress.ts';
import { mustParse } from '../core/puzzle.ts';
import { FriendArt, GRUMPY, HomeIcon, StarIcon } from './art.tsx';
import { ChaseScreen } from './ChaseScreen.tsx';
import { HelpScreen } from './HelpScreen.tsx';
import { HoldButton, TodayBubble } from './Home.tsx';
import { COUNT_TREATS, REAL_SKY } from './LabScreen.tsx';
import { MeadowBit } from './Meadow.tsx';
import type { MeadowKind } from './meadowArt.ts';
import { MeetFriend } from './MeetFriend.tsx';
import { reducedMotion } from './motion.ts';
import { PlayScreen } from './PlayScreen.tsx';
import { RealPiece } from './RealPiece.tsx';
import { SetupPicture, SetupScreen } from './SetupScreen.tsx';
import { SlimeArt } from './slime.tsx';
import { SlimeScreen } from './SlimeScreen.tsx';
import { STRIP_PATHS, STRIP_TAGS, type StripKind } from './stripArt.ts';
import { PAWN_MODE, TIPTOE_MODE, type SneakMode } from './sneakModes.tsx';
import { sfx, wakeAudio } from './sound.ts';
import { TiptoeScreen } from './TiptoeScreen.tsx';
import { WORLD_LEVEL_IDS } from './useProgress.ts';

export type DoorId = 'friends' | 'hops' | 'slime' | 'real';
export const DOOR_IDS: readonly DoorId[] = ['friends', 'hops', 'slime', 'real'];

type Play =
  | { kind: 'world'; wi: number; li: number }
  | { kind: 'sneak'; mode: SneakMode; li: number }
  | { kind: 'count'; li: number }
  | { kind: 'bed'; li: number }
  | { kind: 'boss'; li: number }
  | { kind: 'catch'; li: number }
  | { kind: 'help'; li: number; two: boolean; real: boolean }
  | { kind: 'setup'; li: number };

interface Stop {
  /** The id it is saved as finished under. */
  id: string;
  play: Play;
}

interface Chapter {
  key: string;
  /** Grown-up name, for screen readers only. */
  name: string;
  sky: string;
  /** What stands in its round sign: pieces sized by the bubble classes. */
  picture: ReactNode;
  /** A class that paints the sign's bubble in place of the sky (the night sky, the wooden board). */
  bubble?: string;
  stops: Stop[];
}

interface Door {
  id: DoorId;
  name: string;
  chapters: Chapter[];
}

const slimeAndHelper = (
  <>
    <FriendArt kind="rook" colors={GRUMPY} className="bubble-friend pair-0" />
    <SlimeArt className="bubble-friend pair-1" />
  </>
);
const realPair = <RealPiece side="white" kind="knight" className="bubble-friend" />;
const tiptoePair = (
  <>
    <FriendArt kind="rook" colors={GRUMPY} mood="sleepy" className="bubble-friend pair-0" />
    <FriendArt kind="king" className="bubble-friend pair-1 tiptoe" />
  </>
);

const DOORS: Record<DoorId, Door> = {
  friends: {
    id: 'friends',
    name: 'Friends',
    chapters: WORLDS.map((w, wi) => ({
      key: w.id,
      name: `${w.id} puzzles`,
      sky: w.sky,
      picture: w.faces.map((k, i) => <FriendArt key={k} kind={k} className={w.faces.length > 1 ? `bubble-friend pair-${i}` : 'bubble-friend'} />),
      stops: w.levels.map((l, li) => ({ id: l.id, play: { kind: 'world', wi, li } })),
    })),
  },
  hops: {
    id: 'hops',
    name: 'Tricky hops',
    chapters: [
      {
        key: 'pawn',
        name: PAWN_MODE.name,
        sky: PAWN_MODE.sky,
        picture: (
          <>
            <FriendArt kind="pawn" colors={GRUMPY} className="bubble-friend pair-0" />
            <FriendArt kind="pawn" className="bubble-friend pair-1" />
          </>
        ),
        stops: PAWN_MODE.levels.map((l, li) => ({ id: l.id, play: { kind: 'sneak', mode: PAWN_MODE, li } })),
      },
      {
        key: 'tiptoe',
        name: TIPTOE_MODE.name,
        sky: TIPTOE_MODE.sky,
        picture: tiptoePair,
        stops: TIPTOE_MODE.levels.map((l, li) => ({ id: l.id, play: { kind: 'sneak', mode: TIPTOE_MODE, li } })),
      },
      {
        key: 'count',
        name: 'Count the hops puzzles',
        sky: HOPCOUNT_SKY,
        picture: <FriendArt kind="knight" className="bubble-friend" />,
        stops: HOPCOUNT_LEVELS.map((l, li) => ({ id: l.id, play: { kind: 'count', li } })),
      },
    ],
  },
  slime: {
    id: 'slime',
    name: 'Slime',
    chapters: [
      {
        key: 'bed',
        name: 'Bedtime puzzles',
        sky: BEDTIME_SKY,
        bubble: 'night',
        picture: (
          <>
            <div className="bubble-moon" />
            <SlimeArt className="bubble-friend" />
          </>
        ),
        stops: BEDTIME_LEVELS.map((l, li) => ({ id: l.id, play: { kind: 'bed', li } })),
      },
      {
        key: 'boss',
        name: 'Slime bosses',
        sky: BEDTIME_SKY,
        picture: <SlimeArt crown className="bubble-friend" />,
        stops: BOSS_LEVELS.map((l, li) => ({ id: l.id, play: { kind: 'boss', li } })),
      },
      {
        key: 'catch',
        name: 'Catch each slime puzzles',
        sky: CATCH_SKY,
        picture: (
          <>
            <SlimeArt className="bubble-friend pair-0" />
            <SlimeArt className="bubble-friend pair-1" />
          </>
        ),
        stops: CATCH_LEVELS.map((l, li) => ({ id: l.id, play: { kind: 'catch', li } })),
      },
      {
        key: 'help',
        name: 'Slime helper puzzles',
        sky: HELP_SKY,
        picture: slimeAndHelper,
        stops: HELP_LEVELS.map((l, li) => ({ id: l.id, play: { kind: 'help', li, two: false, real: false } })),
      },
      {
        key: 'help2',
        name: 'Slime helper puzzles in two moves',
        sky: HELP2_SKY,
        picture: slimeAndHelper,
        stops: HELP2_LEVELS.map((l, li) => ({ id: l.id, play: { kind: 'help', li, two: true, real: false } })),
      },
    ],
  },
  real: {
    id: 'real',
    name: 'Real board',
    chapters: [
      {
        key: 'setup',
        name: 'Set up the board puzzles',
        sky: SETUP_SKY,
        picture: <SetupPicture />,
        stops: SETUP_LEVELS.map((l, li) => ({ id: l.id, play: { kind: 'setup', li } })),
      },
      {
        key: 'help-real',
        name: 'Checkmate puzzles in one move',
        sky: REAL_SKY,
        bubble: 'trail-wood',
        picture: realPair,
        stops: HELP_LEVELS.map((l, li) => ({ id: `${l.id}-real`, play: { kind: 'help', li, two: false, real: true } })),
      },
      {
        key: 'help2-real',
        name: 'Checkmate puzzles in two moves',
        sky: REAL_SKY,
        bubble: 'trail-wood',
        picture: (
          <>
            <RealPiece side="white" kind="knight" className="bubble-friend pair-0" />
            <RealPiece side="white" kind="rook" className="bubble-friend pair-1" />
          </>
        ),
        stops: HELP2_LEVELS.map((l, li) => ({ id: `${l.id}-real`, play: { kind: 'help', li, two: true, real: true } })),
      },
    ],
  },
};

const stopsOf = (door: Door): Stop[] => door.chapters.flatMap((c) => c.stops);
/** How many puzzles a door's road holds. */
export const roadLength = (id: DoorId): number => stopsOf(DOORS[id]).length;

function go(hash: string, replace = false) {
  if (replace) window.location.replace(hash);
  else window.location.hash = hash;
}

// ---- Home: four doors and today ------------------------------------------

/** What stands in each door's bubble on the home screen. */
function DoorPicture({ id }: { id: DoorId }) {
  if (id === 'friends') {
    return (
      <div className="bubble folder">
        <div className="folder-grid">
          {WORLDS.slice(0, 6).map((w) => (
            <div key={w.id} className="folder-mini" style={{ background: w.sky }}>
              <FriendArt kind={w.faces[0]} className="fill" />
            </div>
          ))}
        </div>
      </div>
    );
  }
  if (id === 'hops') return <div className="bubble" style={{ background: TIPTOE_MODE.sky }}>{tiptoePair}</div>;
  if (id === 'slime') {
    return (
      <div className="bubble night">
        <div className="bubble-moon" />
        <SlimeArt className="bubble-friend" />
      </div>
    );
  }
  return <div className="bubble trail-wood">{realPair}</div>;
}

export function LabHome({ progress, onGrownUps }: { progress: Progress; onGrownUps: () => void }) {
  return (
    <div className="screen home trail-home">
      <div className="hills" aria-hidden="true" />
      <div className="world-grid trail-grid">
        {DOOR_IDS.map((id) => {
          const stops = stopsOf(DOORS[id]);
          const done = stops.filter((s) => progress.done.includes(s.id)).length;
          return (
            <button
              key={id}
              className="world-bubble trail-door"
              aria-label={`${DOORS[id].name}: ${done} of ${stops.length} done`}
              onClick={() => { wakeAudio(); sfx.tap(); go(`#/lab/road/${id}`); }}
            >
              <div className="trail-door-pic">
                <DoorPicture id={id} />
                {/* The white rim fills with gold as the road behind the door is walked. */}
                {done > 0 && (
                  <svg className="trail-ring" viewBox="0 0 100 100" aria-hidden="true">
                    <circle cx={50} cy={50} r={48.4} pathLength={100} strokeDasharray={`${(done / stops.length) * 100} 100`} />
                  </svg>
                )}
              </div>
            </button>
          );
        })}
        <div className="trail-today">
          <TodayBubble progress={progress} onOpen={() => go('#/lab/today')} />
        </div>
      </div>
      <HoldButton onHeld={onGrownUps} />
    </div>
  );
}

// ---- A door's road ---------------------------------------------------------

const ROAD_DARK = '#8c3c02';

/** A clearing's button is a little bigger than the drawn clearing it sits on. */
const BUTTON = 1.1;
/** The slices lie over each other a little (their art runs on past its cuts), so no line of sky shows between them. */
const LAP = 0.15;
/**
 * The colors a slice is painted in, bottom first. A chapter is painted a color at a time, every
 * slice's grass and then every slice's outlines: a slice painted whole would let the grass under
 * its road show as a hairline along the soft edge it is clipped at.
 */
const COATS: readonly string[] = [...new Set(STRIP_PATHS.wave.map(([fill]) => fill))];
/** The meadow's left and right edge at a cut: the bake made them the same on every slice. */
const SIDE = STRIP_TAGS.wave.side;
/** Room at each side for the bumps of the meadow's edge, which stand out past it. */
const MARGIN = 3.6;
const MAP_W = SIDE[1] - SIDE[0] + 2 * MARGIN;

/**
 * The strips for a chapter of `n` puzzles, bottom first: fours and threes that add up to `n`
 * (any `n` from six up; a shorter chapter gets fours and leaves its last clearings empty).
 */
function stripsFor(n: number): StripKind[] {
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

interface Laid {
  kind: StripKind;
  /** Turned left to right, and upside down. */
  flipH: boolean;
  flipV: boolean;
  /** Where its upper edge sits on the map, and how tall it is. */
  top: number;
  h: number;
}

/** A point of a slice's art, on the map. */
function onMap(l: Laid, [x, y]: readonly [number, number]): [number, number] {
  const [c0, c1] = STRIP_TAGS[l.kind].cut;
  return [(l.flipH ? SIDE[0] + SIDE[1] - x : x) - SIDE[0] + MARGIN, l.top + (l.flipV ? c1 - y : y - c0)];
}

/**
 * Stack a chapter, bottom first: the cap where the road starts, its strips, the cap turned over
 * where the road ends. Every cut is the same across or its mirror image (the road at the left, or
 * at the right), so a slice only has to be turned until its lower cut has the road where the
 * slice under it left it. There are two ways to turn it each time; which one changes along the road.
 */
function lay(kinds: readonly StripKind[], seed: string): { slices: Laid[]; strips: Laid[]; h: number } {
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

const BIG: readonly MeadowKind[] = ['tree', 'pond', 'bush', 'stump', 'pebbles'];
const SMALL: readonly MeadowKind[] = ['pink', 'tuft', 'blue', 'mushroom', 'pink', 'pebbles', 'blue', 'tuft'];

interface Bit { kind: MeadowKind; x: number; y: number; size: number }

/**
 * Scenery for a chapter: stickers on some of the free grass of its slices. The same strip comes
 * around many times, so which spots are used, and what stands on them, turns on the chapter and
 * on where the slice is in it.
 */
function scenery(slices: readonly Laid[], seed: string): Bit[] {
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

function Patch({ chapter, done, now, onPlay, nowRef }: {
  chapter: Chapter;
  done: readonly string[];
  /** The id of the clearing that throbs, if it is in this chapter. */
  now: string | null;
  onPlay: (stop: Stop) => void;
  nowRef: (el: HTMLButtonElement | null) => void;
}) {
  const map = useMemo(() => {
    const { slices, strips, h } = lay(stripsFor(chapter.stops.length), chapter.key);
    // Every drawn clearing in walking order: where it is and how big. A strip turned upside
    // down is walked from the other end.
    const spots = strips.flatMap((l) => {
      const { stops, r } = STRIP_TAGS[l.kind];
      return (l.flipV ? [...stops].reverse() : stops).map((p) => ({ at: onMap(l, p), r }));
    });
    return { slices, h, spots, bits: scenery(slices, chapter.key) };
  }, [chapter]);
  const { h, spots } = map;
  const w = MAP_W;
  const finished = chapter.stops.every((s) => done.includes(s.id));
  // The sign is a button too: it plays this chapter's next puzzle (the first again, once all are done).
  const next = chapter.stops.find((s) => !done.includes(s.id)) ?? chapter.stops[0];
  return (
    <section className="trail-chapter" style={{ background: chapter.sky }} aria-label={chapter.name}>
      <div className="trail-patch">
        <div className="trail-map" style={{ aspectRatio: `${w} / ${h}` }}>
          <svg viewBox={`0 0 ${w} ${h}`} aria-hidden="true">
            {COATS.map((coat) => map.slices.map((l, i) => {
              const [c0, c1] = STRIP_TAGS[l.kind].cut;
              // The art runs on past its cuts; each slice is shown from cut to cut.
              return (
                <svg key={`${coat}${i}`} x={0} y={l.top - LAP} width={w} height={l.h + 2 * LAP} viewBox={`${SIDE[0] - MARGIN} ${c0 - LAP} ${w} ${l.h + 2 * LAP}`} preserveAspectRatio="none">
                  <g transform={`translate(${l.flipH ? SIDE[0] + SIDE[1] : 0} ${l.flipV ? c0 + c1 : 0}) scale(${l.flipH ? -1 : 1} ${l.flipV ? -1 : 1})`}>
                    {STRIP_PATHS[l.kind].map(([fill, d], k) => fill === coat && <path key={k} d={d} fill={fill} />)}
                  </g>
                </svg>
              );
            }))}
            {map.bits.map((b, i) => <MeadowBit key={i} kind={b.kind} x={b.x} y={b.y} size={b.size} />)}
          </svg>
          {/* Each clearing is a raised button: one puzzle. */}
          {chapter.stops.map((s, k) => {
            const { at: [x, y], r } = spots[k];
            const state = done.includes(s.id) ? 'done' : s.id === now ? 'now' : 'wait';
            return (
              <button
                key={s.id}
                ref={s.id === now ? nowRef : undefined}
                className={`trail-stop ${state}`}
                style={{ left: `${(x / w) * 100}%`, top: `${(y / h) * 100}%`, width: `${((2 * r * BUTTON) / w) * 100}%` }}
                aria-label={`${chapter.name}, puzzle ${k + 1}${state === 'done' ? ', done' : ''}`}
                onClick={() => { wakeAudio(); sfx.tap(); onPlay(s); }}
              >
                {state === 'done' && (
                  <svg viewBox="-50 -50 100 100" aria-hidden="true">
                    <MeadowBit kind="flag" x={6} y={0} size={82} />
                  </svg>
                )}
                {state === 'now' && (
                  <svg viewBox="-50 -50 100 100" className="trail-now" aria-hidden="true">
                    <circle r={30} fill="#fde047" stroke={ROAD_DARK} strokeWidth={9} />
                    <circle r={11} fill={ROAD_DARK} />
                  </svg>
                )}
              </button>
            );
          })}
        </div>
      </div>
      <button
        className="trail-sign"
        aria-label={`${chapter.name}: play the next one`}
        onClick={() => { wakeAudio(); sfx.tap(); onPlay(next); }}
      >
        <div className={`bubble ${chapter.bubble ?? ''}`} style={chapter.bubble ? undefined : { background: chapter.sky }}>{chapter.picture}</div>
        {finished && <StarIcon className="trail-sign-star" />}
      </button>
    </section>
  );
}

export function RoadScreen({ door: id, progress }: { door: DoorId; progress: Progress }) {
  const door = DOORS[id];
  const stops = useMemo(() => stopsOf(door), [door]);
  const now = stops.find((s) => !progress.done.includes(s.id))?.id ?? null;
  const nowEl = useRef<HTMLButtonElement | null>(null);
  const end = useRef<HTMLDivElement | null>(null);
  // Open on the clearing to play next (or the far end, when the whole road is walked).
  useEffect(() => {
    (nowEl.current ?? end.current)?.scrollIntoView({ block: 'center' });
  }, [id]);
  // Which way the clearing to play next lies, once it is scrolled out of sight.
  const [lost, setLost] = useState<'up' | 'down' | null>(null);
  useEffect(() => {
    const el = nowEl.current;
    if (!el || typeof IntersectionObserver === 'undefined') return;
    // The top bar covers the first of the screen, so a clearing under it counts as out of sight.
    const io = new IntersectionObserver(([e]) => {
      const { top, height } = e.boundingClientRect;
      setLost(e.isIntersecting ? null : top + height / 2 < window.innerHeight / 2 ? 'up' : 'down');
    }, { rootMargin: '-84px 0px 0px 0px', threshold: 0.3 });
    io.observe(el);
    return () => { io.disconnect(); setLost(null); };
  }, [id, now]);
  return (
    <div className="screen trail">
      <div className="topbar trail-top">
        <button className="round-btn" onClick={() => { sfx.tap(); go('#/lab/home'); }} aria-label="Home">
          <HomeIcon className="icon" />
        </button>
      </div>
      <div className="trail-road" aria-label={`${door.name} road`}>
        {door.chapters.map((c) => (
          <Patch
            key={c.key}
            chapter={c}
            done={progress.done}
            now={now}
            nowRef={(el) => { nowEl.current = el; }}
            onPlay={(s) => go(`#/lab/road/${id}/${stops.indexOf(s) + 1}`)}
          />
        ))}
        <div ref={end} />
      </div>
      {lost && (
        <button
          className={`trail-find ${lost}`}
          aria-label="Go to the next puzzle"
          onClick={() => { wakeAudio(); sfx.tap(); nowEl.current?.scrollIntoView({ block: 'center', behavior: reducedMotion ? 'auto' : 'smooth' }); }}
        >
          <svg viewBox="-50 -50 100 100" aria-hidden="true">
            <g transform={lost === 'up' ? 'scale(1 -1)' : undefined}>
              <g className="trail-find-mark">
                <circle cy={-13} r={18} fill="#fde047" stroke={ROAD_DARK} strokeWidth={6} />
                <circle cy={-13} r={6.5} fill={ROAD_DARK} />
              </g>
              <path className="trail-find-arrow" d="M-17 20 L0 35 L17 20" fill="none" stroke={ROAD_DARK} strokeWidth={10} strokeLinecap="round" strokeLinejoin="round" />
            </g>
          </svg>
        </button>
      )}
    </div>
  );
}

// ---- Playing a clearing ------------------------------------------------------

interface StopProps {
  top: ReactNode;
  win: (own?: boolean) => void;
  next: () => void;
  home: () => void;
}

function WorldStop({ wi, li, progress, top, win, next, home }: StopProps & { wi: number; li: number; progress: Progress }) {
  const world = WORLDS[wi];
  const level = world.levels[li];
  const puzzle = useMemo(() => mustParse(level.grid), [level]);
  return (
    <PlayScreen
      puzzle={puzzle}
      treat={world.treat}
      sky={world.sky}
      board={firstBoard(world.id, li, world.levels.length)}
      replay={progress.done.includes(level.id)}
      eagerHint={li === 0}
      lesson={firstLesson(progress, wi, li)}
      dots={top}
      onWin={win}
      onNext={next}
      onHome={home}
    />
  );
}

function CountStop({ li, top, win, next, home }: StopProps & { li: number }) {
  const level = HOPCOUNT_LEVELS[li];
  const puzzle = useMemo(() => mustParse(level.grid), [level]);
  return (
    <PlayScreen
      puzzle={puzzle}
      treat={COUNT_TREATS[li % COUNT_TREATS.length]}
      sky={HOPCOUNT_SKY}
      count
      dots={top}
      onWin={win}
      onNext={next}
      onHome={home}
    />
  );
}

export function TrailPlay({ door: id, index, progress, update }: {
  door: DoorId;
  index: number;
  progress: Progress;
  update: (fn: (p: Progress) => Progress) => void;
}) {
  const door = DOORS[id];
  const stops = stopsOf(door);
  const stop = stops[index];
  const chapter = door.chapters.find((c) => c.stops.includes(stop))!;
  const road = `#/lab/road/${id}`;
  // The last clearing of a chapter goes back to the road, to see the flag go up.
  const lastOfChapter = chapter.stops[chapter.stops.length - 1] === stop;
  const p: StopProps = {
    top: <StarIcon filled={progress.done.includes(stop.id)} className="dot-star current" />,
    win: (own = true) => update((was) => markFinished(was, stop.id, own)),
    next: () => go(lastOfChapter ? road : `${road}/${index + 2}`, true),
    home: () => go(road),
  };
  const play = stop.play;
  const key = `${id}-${index}`;
  if (play.kind === 'world') {
    const world = WORLDS[play.wi];
    if (needsFriendIntro(progress, world.id, WORLD_LEVEL_IDS[play.wi])) {
      return <MeetFriend key={world.id} world={world} onMet={() => update((was) => markWorldMet(was, world.id))} onHome={p.home} />;
    }
    return <WorldStop key={key} wi={play.wi} li={play.li} progress={progress} {...p} />;
  }
  if (play.kind === 'count') return <CountStop key={key} li={play.li} {...p} />;
  if (play.kind === 'sneak') {
    const level = play.mode.levels[play.li];
    return <TiptoeScreen key={key} grid={level.grid} rules={play.mode.rules(level)} sky={play.mode.sky} peek="never" top={p.top} onWin={p.win} onNext={p.next} onHome={p.home} />;
  }
  if (play.kind === 'bed') {
    const level = BEDTIME_LEVELS[play.li];
    return (
      <SlimeScreen
        key={key}
        grid={level.grid}
        tray={level.tray}
        queenChecks={level.queenChecks}
        sky={BEDTIME_SKY}
        variant="beams"
        eagerHint={BEDTIME_LEVELS.findIndex((l) => l.set === level.set) === play.li}
        top={p.top}
        onWin={p.win}
        onNext={p.next}
        onHome={p.home}
      />
    );
  }
  if (play.kind === 'boss') {
    const level = BOSS_LEVELS[play.li];
    return <SlimeScreen key={key} grid={level.grid} tray={level.tray} sky={WORLDS[play.li].sky} variant="beams" boss top={p.top} onWin={p.win} onNext={p.next} onHome={p.home} />;
  }
  if (play.kind === 'catch') {
    const level = CATCH_LEVELS[play.li];
    return <ChaseScreen key={key} grid={level.grid} sky={CATCH_SKY} catchEach eagerHint={play.li === 0} top={p.top} onWin={p.win} onNext={p.next} onHome={p.home} />;
  }
  if (play.kind === 'help') {
    const level = (play.two ? HELP2_LEVELS : HELP_LEVELS)[play.li];
    return (
      <HelpScreen
        key={key}
        grid={level.grid}
        sky={play.real ? REAL_SKY : play.two ? HELP2_SKY : HELP_SKY}
        two={play.two}
        real={play.real}
        eagerHint={play.li === 0}
        top={p.top}
        onWin={p.win}
        onNext={p.next}
        onHome={p.home}
      />
    );
  }
  const level = SETUP_LEVELS[play.li];
  return <SetupScreen key={key} level={level} seed={play.li + 1} ghosts sky={SETUP_SKY} eagerHint={play.li === 0} top={p.top} onWin={() => p.win(true)} onNext={p.next} onHome={p.home} />;
}
