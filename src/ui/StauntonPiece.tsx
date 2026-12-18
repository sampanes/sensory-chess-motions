import whiteBishop from '../assets/staunton/Chess_blt45.svg?inline';
import blackBishop from '../assets/staunton/Chess_bdt45.svg?inline';
import whiteKing from '../assets/staunton/Chess_klt45.svg?inline';
import blackKing from '../assets/staunton/Chess_kdt45.svg?inline';
import whiteKnight from '../assets/staunton/Chess_nlt45.svg?inline';
import blackKnight from '../assets/staunton/Chess_ndt45.svg?inline';
import whitePawn from '../assets/staunton/Chess_plt45.svg?inline';
import blackPawn from '../assets/staunton/Chess_pdt45.svg?inline';
import whiteQueen from '../assets/staunton/Chess_qlt45.svg?inline';
import blackQueen from '../assets/staunton/Chess_qdt45.svg?inline';
import whiteRook from '../assets/staunton/Chess_rlt45.svg?inline';
import blackRook from '../assets/staunton/Chess_rdt45.svg?inline';
import type { Kind } from '../core/types.ts';

// Keep the images inside the single-file game so its offline copy can reveal the full set.
export const STAUNTON = {
  white: { king: whiteKing, queen: whiteQueen, rook: whiteRook, bishop: whiteBishop, knight: whiteKnight, pawn: whitePawn },
  black: { king: blackKing, queen: blackQueen, rook: blackRook, bishop: blackBishop, knight: blackKnight, pawn: blackPawn },
} satisfies Record<'white' | 'black', Record<Kind, string>>;

export function StauntonPiece({ side, kind }: { side: keyof typeof STAUNTON; kind: Kind }) {
  return <img className="fill staunton-piece" src={STAUNTON[side][kind]} alt={`${side} ${kind}`} draggable={false} />;
}
