// The crossroads (helpers in two moves, #/lab/help2): which line we are in.
// When the slime's side has two or three answers, the kid plays each one out in
// turn; this sits at the bottom, as the footprints do in "count the hops", and
// says "path 1 of 2" without a word: one road forks into a path per answer, a
// flag stands at the end of every path already finished, and the end of the
// path being played now throbs.
//
// PLACEHOLDER ART (John, 2026-12-21): the roads here are plain strokes, to be
// replaced by a drawn crossroads (docs/ART_PROMPTS.md, sheet 9). What stays code
// is ENDS (where each path ends, per picture) and the markers drawn on them.

/** Where each path ends, in the picture's 0..100 box, for a fork of two and of three. */
const ENDS: Record<2 | 3, [number, number][]> = {
  2: [[25, 24], [75, 24]],
  3: [[17, 26], [50, 20], [83, 26]],
};
const ROAD = '#e7c48d';
const ROAD_DARK = '#92400e';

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
  const roads = ends.map(([x, y]) => `M50 96 L50 70 Q50 50 ${x} ${y}`);
  return (
    <svg className="fork-sign" viewBox="0 0 100 100" role="img" aria-label={label}>
      {roads.map((d, i) => <path key={`o${i}`} d={d} stroke={ROAD_DARK} strokeWidth={17} strokeLinecap="round" fill="none" />)}
      {roads.map((d, i) => <path key={`r${i}`} d={d} stroke={ROAD} strokeWidth={12} strokeLinecap="round" fill="none" />)}
      {ends.map(([x, y], i) => {
        const state = i < done ? 'done' : i === cur ? 'now' : 'wait';
        return (
          <g key={i} className={`fork-end ${state}`} style={{ transformOrigin: `${x}px ${y}px` }}>
            <circle cx={x} cy={y} r={11} fill={state === 'wait' ? '#fff7ed' : state === 'now' ? '#fde047' : '#bbf7d0'} stroke={state === 'done' ? '#15803d' : ROAD_DARK} strokeWidth={2.5} />
            {state === 'done' && (
              // A little flag planted at the end of a finished path.
              <g>
                <path d={`M${x - 3} ${y + 7} L${x - 3} ${y - 9}`} stroke="#15803d" strokeWidth={2.4} strokeLinecap="round" />
                <path d={`M${x - 3} ${y - 9} L${x + 7} ${y - 5} L${x - 3} ${y - 1} Z`} fill="#ef4444" stroke="#b91c1c" strokeWidth={1.4} strokeLinejoin="round" />
              </g>
            )}
            {state === 'now' && <circle cx={x} cy={y} r={4.5} fill={ROAD_DARK} />}
          </g>
        );
      })}
    </svg>
  );
}
