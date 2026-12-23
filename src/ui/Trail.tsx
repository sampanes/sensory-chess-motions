// The home screen (since 2026-12-22; before that a lab prototype at #/lab/home),
// made for John's worry that a home screen only gets muddier as modes are added.
// Its rule: nothing new ever gets its own home bubble. Home is four doors and
// today's puzzle, and every mode is a stretch of road behind one of the doors.
//
//   #/                the five bubbles
//   #/road/slime      a door's road: a clearing per puzzle, bottom to top
//   #/road/slime/27   puzzle 27 of that road
//   #/today           today's puzzle (App.tsx)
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
// The puzzles that came from the lab (count the hops, catch, helpers, helpers 2
// and their real look) are saved as finished from here, under their level ids
// (the real look adds "-real"); the lab's own screens save nothing.
//
// Which puzzles are on which road: src/content/roads.ts. Where a chapter's
// slices, clearings and stickers go: roadMap.ts. The screen of each kind of
// puzzle: PlayStop.tsx. This file draws the doors and the roads.

import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { DOOR_IDS, DOORS, stopsOf, type Chapter, type DoorId, type SignKind, type Stop } from '../content/roads.ts';
import { TIPTOE_SKY } from '../content/tiptoe.ts';
import { WORLDS } from '../content/worlds.ts';
import { markFinished, markWorldMet, needsFriendIntro, type Progress } from '../core/progress.ts';
import { FriendArt, GRUMPY, HomeIcon, StarIcon } from './art.tsx';
import { HoldButton, TodayBubble } from './Home.tsx';
import { MeadowBit } from './Meadow.tsx';
import { MeetFriend } from './MeetFriend.tsx';
import { reducedMotion } from './motion.ts';
import { PlayStop } from './PlayStop.tsx';
import { RealPiece } from './RealPiece.tsx';
import { chapterMap, MAP_W, MARGIN, SIDE } from './roadMap.ts';
import { SetupPicture } from './SetupScreen.tsx';
import { SlimeArt } from './slime.tsx';
import { sfx, wakeAudio } from './sound.ts';
import { STRIP_PATHS, STRIP_TAGS } from './stripArt.ts';
import { WORLD_LEVEL_IDS } from './useProgress.ts';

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

/** What stands in a chapter's round sign: pieces sized by the bubble classes. */
interface Sign {
  picture: ReactNode;
  /** A class that paints the sign's bubble in place of the sky (the night sky, the wooden board). */
  bubble?: string;
}

const SIGNS: Record<Exclude<SignKind, 'world'>, Sign> = {
  pawn: {
    picture: (
      <>
        <FriendArt kind="pawn" colors={GRUMPY} className="bubble-friend pair-0" />
        <FriendArt kind="pawn" className="bubble-friend pair-1" />
      </>
    ),
  },
  tiptoe: { picture: tiptoePair },
  count: { picture: <FriendArt kind="knight" className="bubble-friend" /> },
  bed: {
    bubble: 'night',
    picture: (
      <>
        <div className="bubble-moon" />
        <SlimeArt className="bubble-friend" />
      </>
    ),
  },
  boss: { picture: <SlimeArt crown className="bubble-friend" /> },
  catch: {
    picture: (
      <>
        <SlimeArt className="bubble-friend pair-0" />
        <SlimeArt className="bubble-friend pair-1" />
      </>
    ),
  },
  help: { picture: slimeAndHelper },
  help2: { picture: slimeAndHelper },
  setup: { picture: <SetupPicture /> },
  'help-real': { bubble: 'trail-wood', picture: realPair },
  'help2-real': {
    bubble: 'trail-wood',
    picture: (
      <>
        <RealPiece side="white" kind="knight" className="bubble-friend pair-0" />
        <RealPiece side="white" kind="rook" className="bubble-friend pair-1" />
      </>
    ),
  },
};

function signOf(chapter: Chapter): Sign {
  if (chapter.sign !== 'world') return SIGNS[chapter.sign];
  // A friend world's chapter is named after it: its faces stand in the sign.
  const faces = WORLDS.find((w) => w.id === chapter.key)?.faces ?? [];
  return { picture: faces.map((k, i) => <FriendArt key={k} kind={k} className={faces.length > 1 ? `bubble-friend pair-${i}` : 'bubble-friend'} />) };
}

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
  if (id === 'hops') return <div className="bubble" style={{ background: TIPTOE_SKY }}>{tiptoePair}</div>;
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

export function Doors({ progress, onGrownUps }: { progress: Progress; onGrownUps: () => void }) {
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
              onClick={() => { wakeAudio(); sfx.tap(); go(`#/road/${id}`); }}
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
          <TodayBubble progress={progress} onOpen={() => go('#/today')} />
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

function Patch({ chapter, done, now, onPlay, nowRef }: {
  chapter: Chapter;
  done: readonly string[];
  /** The id of the clearing that throbs, if it is in this chapter. */
  now: string | null;
  onPlay: (stop: Stop) => void;
  nowRef: (el: HTMLButtonElement | null) => void;
}) {
  const map = useMemo(() => chapterMap(chapter.key, chapter.stops.length), [chapter]);
  const sign = useMemo(() => signOf(chapter), [chapter]);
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
        <div className={`bubble ${sign.bubble ?? ''}`} style={sign.bubble ? undefined : { background: chapter.sky }}>{sign.picture}</div>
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
        <button className="round-btn" onClick={() => { sfx.tap(); go('#/'); }} aria-label="Home">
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
            onPlay={(s) => go(`#/road/${id}/${stops.indexOf(s) + 1}`)}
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
  const road = `#/road/${id}`;
  const home = () => go(road);
  // The last clearing of a chapter goes back to the road, to see the flag go up.
  const lastOfChapter = chapter.stops[chapter.stops.length - 1] === stop;
  const play = stop.play;
  if (play.kind === 'world') {
    const world = WORLDS[play.wi];
    if (needsFriendIntro(progress, world.id, WORLD_LEVEL_IDS[play.wi])) {
      return <MeetFriend key={world.id} world={world} onMet={() => update((was) => markWorldMet(was, world.id))} onHome={home} />;
    }
  }
  return (
    <PlayStop
      key={`${id}-${index}`}
      play={play}
      progress={progress}
      top={<StarIcon filled={progress.done.includes(stop.id)} className="dot-star current" />}
      win={(own) => update((was) => markFinished(was, stop.id, own))}
      next={() => go(lastOfChapter ? road : `${road}/${index + 2}`, true)}
      home={home}
    />
  );
}
