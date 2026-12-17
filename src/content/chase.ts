// Chase the slime (#/lab/chase): the friends start on the board and the slime
// runs. Grid legend is in src/core/chase.ts. tests/chase.test.ts proves each
// one can be won against the slime's best running, and checks how many moves
// the quickest win takes (`moves`), so the climb stays gentle.
//
// '*' is a snack, the slime's own: a friend that lands on one eats it (a
// capture). Each snack level needs a bite to win as quickly as it says.

export interface ChaseLevel {
  id: string;
  grid: readonly string[];
  /** Kid moves to win against the slime's best running. */
  moves: number;
}

export const CHASE_LEVELS: readonly ChaseLevel[] = [
  // One move: the queen slides up to the slime's row; your king guards the row below.
  { id: 'chase-1', moves: 1, grid: ['..k..', '.....', '..K..', '.....', 'Q....'] },
  // The same with a rook.
  { id: 'chase-2', moves: 1, grid: ['..k..', '.....', '..K..', '.....', 'R....'] },
  // Two rooks: one already fences off the row below, the other closes the top.
  { id: 'chase-3', moves: 1, grid: ['..k..', 'R....', '.....', '.....', '....R'] },
  // A snack on the square the rook needs: eat it, and that is the win.
  { id: 'chase-snack-1', moves: 1, grid: ['*.k..', '.....', '..K..', '.....', 'R....'] },
  // Which rook eats? The far one: the near one is already fencing the row above.
  { id: 'chase-snack-2', moves: 1, grid: ['.....', '.....', '.....', '..R..', 'R.*.k'] },
  // Two moves: the slime gets one step first.
  { id: 'chase-4', moves: 2, grid: ['.k...', '.....', '.....', '..K..', 'Q....'] },
  // The ladder with a snack in it: the first bite lands next to the slime, and the other rook keeps it safe.
  { id: 'chase-snack-3', moves: 2, grid: ['.....', '.....', '..R..', '.R*..', '...k.'] },
  // Two moves, and the slime's step can be seen coming: the right first move
  // leaves it exactly one square (made by `node scripts/generate-chase.ts step`).
  // KQ: one square left; one right first move
  { id: 'chase-step-1', moves: 2, grid: ['.....Q', 'k.....', '......', '..K...', '......'] },
  // KR: one square left; one right first move
  { id: 'chase-step-2', moves: 2, grid: ['.k...', '.....', 'R..K.', '.....'] },
  // RR: one square left; one right first move
  { id: 'chase-step-3', moves: 2, grid: ['..R...', '....R.', 'k.....', '......', '......'] },
  // KQ, rocks: one square left; one right first move
  { id: 'chase-step-4', moves: 2, grid: ['....Q', '....K', '.....', '...#.', '....k'] },
  // KR, rocks: one square left; one right first move
  { id: 'chase-step-5', moves: 2, grid: ['k#...', '.....', '.....', '..K..', '.R...'] },
  // RR: one square left; one right first move
  { id: 'chase-step-6', moves: 2, grid: ['.k...', '.....', '.....', '..RR.'] },
  // QR: one square left; one right first move
  { id: 'chase-step-7', moves: 2, grid: ['..k..', '.....', '....R', '.Q...', '.....'] },
  // QN: one square left; one right first move
  { id: 'chase-step-8', moves: 2, grid: ['k.....', '....Q.', '......', '.....N', '......'] },
  // The rook ladder: fence a row, then the next.
  { id: 'chase-5', moves: 3, grid: ['..k..', '.....', '.....', 'R....', '....R'] },
  // King and queen with snacks about: the queen eats one, then your king eats one too.
  { id: 'chase-snack-4', moves: 3, grid: ['.....', '.k..*', '..*..', '..K.Q', '...*.'] },
  // A rock in the middle; corner it with king and queen.
  { id: 'chase-6', moves: 4, grid: ['k....', '.....', '.#...', '.....', 'K..Q.'] },
  // King and rook, rocks under the slime's row.
  { id: 'chase-7', moves: 5, grid: ['..k..', '.#.#.', '.....', '.....', 'K...R'] },
  // A bigger field: king and queen from the far corners.
  { id: 'chase-8', moves: 6, grid: ['......', '..k...', '......', '......', '......', 'Q....K'] },
];

export const CHASE_SKY = '#ede9fe';
