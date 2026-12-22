// The meadow stickers (John's art, sheet 11: meadowArt.ts): the flag that stands
// on a finished clearing, and scenery for the grass of a road.

import { MEADOW_BOX, MEADOW_PATHS, type MeadowKind } from './meadowArt.ts';

/** One sticker inside an SVG: its middle at (x, y), `size` across its longer side. */
export function MeadowBit({ kind, x, y, size }: { kind: MeadowKind; x: number; y: number; size: number }) {
  const [bx, by, bw, bh] = MEADOW_BOX[kind];
  const k = size / Math.max(bw, bh);
  return (
    <g transform={`translate(${x - (bx + bw / 2) * k} ${y - (by + bh / 2) * k}) scale(${k})`}>
      {MEADOW_PATHS[kind].map(([fill, d], i) => <path key={i} d={d} fill={fill} />)}
    </g>
  );
}
