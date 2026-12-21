// The crossroads (helpers in two moves, #/lab/help2): which line we are in.
// When the slime's side has two or three answers, the kid plays each one out in
// turn; this sits at the bottom, as the footprints do in "count the hops", and
// says "path 1 of 2" without a word: one road forks into a path per answer, a
// flag stands at the end of every path already finished, and the end of the
// path being played now throbs.
//
// The crossroads is John's picture (art/sheets/09-crossroads.png, baked into
// crossroadsArt.ts; docs/ART_PROMPTS.md, sheet 9). It is scenery: the round
// clearings where the paths end are empty, and the markers are drawn on them
// here, at ENDS.

import { CROSSROADS_PATHS } from './crossroadsArt.ts';

/** The middle of each clearing, in the picture's 0..100 box, for the fork of two and of three. */
const ENDS: Record<2 | 3, [number, number][]> = {
  2: [[28.5, 31.5], [71.7, 31.5]],
  3: [[25.8, 34.3], [50, 26], [73.2, 34.7]],
};
const ROAD_DARK = '#8c3c02';

export function ForkSign({ count, cur, done }: {
  /** How many paths: 2 or 3 (one answer needs no crossroads). */
  count: number;
  /** The path being played now, or -1 while they are all only being shown. */
  cur: number;
  /** How many paths are finished (they are played in order, so the first `done`). */
  done: number;
}) {
  const ends = ENDS[count === 2 ? 2 : 3];
  const label = cur < 0 ? `${count} paths` : `Path ${Math.min(cur + 1, count)} of ${count}, ${done} finished`;
  return (
    <svg className="fork-sign" viewBox="5 5 90 90" role="img" aria-label={label}>
      {CROSSROADS_PATHS[count === 2 ? 'two' : 'three'].map(([fill, d], i) => <path key={i} d={d} fill={fill} />)}
      {ends.map(([x, y], i) => {
        const state = i < done ? 'done' : i === cur ? 'now' : 'wait';
        // A clearing still to come stays empty, as drawn.
        if (state === 'wait') return null;
        return (
          <g key={`${i}${state}`} className={`fork-end ${state}`} style={{ transformOrigin: `${x}px ${y}px` }}>
            {state === 'now' && <circle cx={x} cy={y} r={7.5} fill="#fde047" stroke={ROAD_DARK} strokeWidth={2} />}
            {state === 'done' && (
              // A little flag planted at the end of a finished path.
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
