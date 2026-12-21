// Real chess pieces that kept their eyes (lab: the "real" look of the slime's
// helpers, #/lab/help/N/real). The bridge from friends to a chess book: the
// standard Staunton drawings, untouched, with a pair of round stick-on eyes
// drawn over each, so the piece is plainly the real one and plainly still the
// same character. The black king is the slime: purple rims on its eyes, and all
// of the slime's moods (scared, hit, smug, tongue out).

import type { Kind } from '../core/types.ts';
import { SLIME, type SlimeMood } from './slime.tsx';
import { STAUNTON } from './StauntonPiece.tsx';

export type RealMood = 'happy' | 'wow' | SlimeMood;

/**
 * Where the eyes go on each drawing (its own 45 x 45 box), one for the knight in profile. The king's
 * and the queen's sit at the same spot, where the crown meets the body (John, 2026-12-21: the king's
 * were too high, up on the lobes of its crown).
 */
const EYES: Record<Kind, { x: number[]; y: number; r: number }> = {
  king: { x: [18.3, 26.7], y: 28.6, r: 3.7 },
  queen: { x: [18.3, 26.7], y: 28.6, r: 3.7 },
  rook: { x: [18.6, 26.4], y: 23.2, r: 3.2 },
  bishop: { x: [18.9, 26.1], y: 20.2, r: 2.9 },
  knight: { x: [16], y: 16.5, r: 3 },
  pawn: { x: [19.2, 25.8], y: 21.2, r: 2.6 },
};

const INK = '#1f2937';

function Eye({ x, y, r, mood, rim, left }: { x: number; y: number; r: number; mood: RealMood; rim: string; left: boolean }) {
  const white = <circle cx={x} cy={y} r={r} fill="#fff" stroke={rim} strokeWidth={r * 0.22} />;
  if (mood === 'hit') {
    // squeezed shut: > <
    const d = left ? `M${x - r * 0.45} ${y - r * 0.5} L${x + r * 0.4} ${y} L${x - r * 0.45} ${y + r * 0.5}` : `M${x + r * 0.45} ${y - r * 0.5} L${x - r * 0.4} ${y} L${x + r * 0.45} ${y + r * 0.5}`;
    return <g>{white}<path d={d} stroke={INK} strokeWidth={r * 0.3} strokeLinecap="round" strokeLinejoin="round" fill="none" /></g>;
  }
  if (mood === 'nyah') {
    // happy closed arcs
    return <g>{white}<path d={`M${x - r * 0.55} ${y + r * 0.2} Q${x} ${y - r * 0.7} ${x + r * 0.55} ${y + r * 0.2}`} stroke={INK} strokeWidth={r * 0.3} strokeLinecap="round" fill="none" /></g>;
  }
  const pupil = mood === 'scared' ? 0.28 : mood === 'wow' ? 0.58 : 0.5;
  const dx = mood === 'scared' || mood === 'wow' ? 0 : mood === 'smug' ? 0.3 : 0.25;
  const dy = mood === 'scared' ? 0 : mood === 'wow' ? -0.05 : mood === 'smug' ? 0.3 : 0.2;
  return (
    <g>
      {white}
      <circle cx={x + r * dx} cy={y + r * dy} r={r * pupil} fill={INK} />
      {mood !== 'scared' && <circle cx={x + r * (dx + 0.18)} cy={y + r * (dy - 0.2)} r={r * 0.16} fill="#fff" />}
      {/* Smug: a heavy lid over the top of the eye. */}
      {mood === 'smug' && <path d={`M${x - r} ${y - r * 0.15} A${r} ${r} 0 0 1 ${x + r} ${y - r * 0.15} Z`} fill={rim} />}
    </g>
  );
}

export function RealPiece({ side, kind, mood = 'happy', slime, className }: {
  side: 'white' | 'black';
  kind: Kind;
  mood?: RealMood;
  /** The black king that is the slime: purple rims, and a tongue or a sweat drop when the mood calls for one. */
  slime?: boolean;
  className?: string;
}) {
  const e = EYES[kind];
  const rim = slime ? SLIME.dark : INK;
  const mid = (e.x[0] + e.x[e.x.length - 1]) / 2;
  return (
    <svg viewBox="0 0 45 45" className={className} aria-hidden="true">
      <image href={STAUNTON[side][kind]} width={45} height={45} />
      {e.x.map((x, i) => <Eye key={x} x={x} y={e.y} r={e.r} mood={mood} rim={rim} left={i === 0} />)}
      {slime && mood === 'nyah' && (
        <g>
          <path d={`M${mid - 2.6} ${e.y + 4.4} Q${mid - 2.6} ${e.y + 9.8} ${mid} ${e.y + 9.8} Q${mid + 2.6} ${e.y + 9.8} ${mid + 2.6} ${e.y + 4.4} Z`} fill="#f472b6" stroke="#be185d" strokeWidth={0.8} />
          <path d={`M${mid} ${e.y + 5.5} L${mid} ${e.y + 8.3}`} stroke="#be185d" strokeWidth={0.6} />
        </g>
      )}
      {slime && mood === 'scared' && (
        <path d="M38.5 9 Q36.6 12.4 38.5 13.8 Q40.4 12.4 38.5 9 Z" fill="#7dd3fc" stroke="#0369a1" strokeWidth={0.7} />
      )}
    </svg>
  );
}
