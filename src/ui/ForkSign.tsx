// The two signs at the bottom of the helper puzzles (#/lab/help2). They sit where
// the footprints do in "count the hops", and say it without a word.
//
// The crossroads (ForkSign): which line we are in. When the slime's side has two
// or three answers, the kid plays each one out in turn: one road forks into a
// path per answer.
//
// The road (RoadSign): which move we are on. One winding road runs through a
// round clearing per move, bottom to top.
//
// On both, a flag stands on every clearing already finished and the one being
// played now throbs. The pictures are John's (art/sheets/09-crossroads.png and
// 10-road.png, baked into crossroadsArt.ts and roadArt.ts; docs/ART_PROMPTS.md,
// sheets 9 and 10). They are scenery: the clearings are empty, and the markers
// are drawn on them here, at ENDS and STEPS.

import { CROSSROADS_PATHS } from './crossroadsArt.ts';
import { ROAD_PATHS } from './roadArt.ts';

type Spots = [number, number][];
type Art = readonly (readonly [string, string])[];

/** The middle of each clearing, in the picture's 0..100 box, for the fork of two and of three. */
const ENDS: Record<2 | 3, Spots> = {
  2: [[28.5, 31.5], [71.7, 31.5]],
  3: [[25.8, 34.3], [50, 26], [73.2, 34.7]],
};
/** The same for the road of two clearings and of three, in walking order (the road starts at the bottom). */
const STEPS: Record<2 | 3, Spots> = {
  2: [[35.2, 58], [66.3, 29]],
  3: [[27.3, 67.3], [66.5, 49.7], [33.7, 28.3]],
};
const ROAD_DARK = '#8c3c02';

function Sign({ art, spots, cur, done, label }: { art: Art; spots: Spots; cur: number; done: number; label: string }) {
  return (
    <svg className="fork-sign" viewBox="5 5 90 90" role="img" aria-label={label}>
      {art.map(([fill, d], i) => <path key={i} d={d} fill={fill} />)}
      {spots.map(([x, y], i) => {
        const state = i < done ? 'done' : i === cur ? 'now' : 'wait';
        // A clearing still to come stays empty, as drawn.
        if (state === 'wait') return null;
        return (
          <g key={`${i}${state}`} className={`fork-end ${state}`} style={{ transformOrigin: `${x}px ${y}px` }}>
            {state === 'now' && <circle cx={x} cy={y} r={7.5} fill="#fde047" stroke={ROAD_DARK} strokeWidth={2} />}
            {state === 'done' && (
              // A little flag planted on a finished clearing.
              <g>
                <path d={`M${x - 3} ${y + 7} L${x - 3} ${y - 9}`} stroke="#15803d" strokeWidth={2.4} strokeLinecap="round" />
                <path d={`M${x - 3} ${y - 9} L${x + 7} ${y - 5} L${x - 3} ${y - 1} Z`} fill="#ef4444" stroke="#b91c1c" strokeWidth={1.4} strokeLinejoin="round" />
              </g>
            )}
            {state === 'now' && <circle cx={x} cy={y} r={3} fill={ROAD_DARK} />}
          </g>
        );
      })}
    </svg>
  );
}

export function ForkSign({ count, cur, done }: {
  /** How many paths: 2 or 3 (one answer needs no crossroads). */
  count: number;
  /** The path being played now, or -1 while they are all only being shown. */
  cur: number;
  /** How many paths are finished (they are played in order, so the first `done`). */
  done: number;
}) {
  const n = count === 2 ? 2 : 3;
  const label = cur < 0 ? `${count} paths` : `Path ${Math.min(cur + 1, count)} of ${count}, ${done} finished`;
  return <Sign art={CROSSROADS_PATHS[n === 2 ? 'two' : 'three']} spots={ENDS[n]} cur={cur} done={done} label={label} />;
}

export function RoadSign({ count, done }: {
  /** How many moves the puzzle takes: 2 or 3. */
  count: number;
  /** How many of them are made. The next one throbs. */
  done: number;
}) {
  const n = count === 2 ? 2 : 3;
  const label = done >= n ? `All ${n} moves made` : `Move ${done + 1} of ${n}`;
  return <Sign art={ROAD_PATHS[n === 2 ? 'two' : 'three']} spots={STEPS[n]} cur={done} done={done} label={label} />;
}
