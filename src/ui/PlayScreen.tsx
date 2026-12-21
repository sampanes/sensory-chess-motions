import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { pickLook, PLAIN_MUSIC, type BoardTheme, type Look } from '../content/looks.ts';
import type { TreatKind } from '../content/worlds.ts';
import { fewestHops } from '../core/budget.ts';
import { lessonAfterHop, lessonAfterPress, lessonHint, lessonShowsSpots, type Lesson } from '../core/lesson.ts';
import { startState } from '../core/puzzle.ts';
import { applyMove, friendIndexAt, hopsFor, isWon } from '../core/rules.ts';
import { solve, type SolveResult } from '../core/solver.ts';
import type { GameState, Move, Puzzle } from '../core/types.ts';
import { AgainIcon, GoIcon, HandIcon, HomeIcon } from './art.tsx';
import { Board, type FriendMood } from './Board.tsx';
import { Confetti } from './Confetti.tsx';
import { moveDuration, REWIND_MS } from './motion.ts';
import { setMusic, sfx, wakeAudio } from './sound.ts';
import { useTimers } from './timers.ts';

export interface PlayScreenProps {
  puzzle: Puzzle;
  /** The world's own treat and sky, used the first time a puzzle is played. */
  treat: TreatKind;
  sky: string;
  /** The board on a first play (the meadow unless given: the board reveal). */
  board?: BoardTheme;
  /** Already finished before: start with a surprise treat, board and music. */
  replay?: boolean;
  /** A set look for the first play instead of the world's own (today's puzzle). */
  look?: Look;
  /** Show the hint hand sooner (first level of a world). */
  eagerHint?: boolean;
  /** The very first puzzle ever: teach tap, hop, munch (src/core/lesson.ts). */
  lesson?: Lesson;
  /** Little row of dots showing where you are in the world. */
  dots?: ReactNode;
  /**
   * Count the hops (lab): only as many hops as the quickest way needs, shown as footprints under
   * the board. Out of footprints with treats left: the usual puzzled wiggle and everything floats
   * home. The hint hand stays away until that has happened COUNT_MISSES times.
   */
  count?: boolean;
  /** `own` is true when no hint hand showed since the puzzle was opened. */
  onWin?: (own: boolean) => void;
  /** Where the big "go" button leads after a win. Omit to only offer replay. */
  onNext?: () => void;
  onHome: () => void;
}

const HINT_MS = 7000;
const EAGER_HINT_MS = 2500;
const FOLLOW_UP_HINT_MS = 1200;
const LESSON_HINT_MS = 700;
const NO_HOPS: readonly number[] = [];
/** Count the hops: run out this many times before the hint hand offers a route. */
const COUNT_MISSES = 3;

export function PlayScreen({ puzzle, treat, sky, board, replay, look: firstLook, eagerHint, lesson: firstLesson = 'done', dots, count, onWin, onNext, onHome }: PlayScreenProps) {
  const later = useTimers();
  // Every play after a win rolls a new surprise look (src/content/looks.ts).
  const [look, setLook] = useState(() => firstLook ?? pickLook({ treat, sky, board }, replay === true));
  useEffect(() => {
    setMusic(look.music);
  }, [look]);
  useEffect(() => () => setMusic(PLAIN_MUSIC), []);
  const [game, setGame] = useState(() => startState(puzzle));
  /** The friend the kid picked (null: none yet). See `sel` for the one actually in hand. */
  const [selected, setSelected] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [won, setWon] = useState(false);
  const [showGo, setShowGo] = useState(false);
  const [mood, setMood] = useState<FriendMood>('idle');
  const [motion, setMotion] = useState<'normal' | 'rewind'>('normal');
  const [round, setRound] = useState(0);
  const [gulp, setGulp] = useState<{ index: number; delay: number } | null>(null);
  const [hint, setHint] = useState<number | null>(null);
  const [hintSoon, setHintSoon] = useState(false);
  const [idleKey, setIdleKey] = useState(0);
  const [nudgeKey, setNudgeKey] = useState(0);
  const [pokeKey, setPokeKey] = useState(0);
  const dragFrom = useRef<number | null>(null);
  // The first lesson only changes what is shown (see src/core/lesson.ts).
  const [lesson, setLesson] = useState<Lesson>(firstLesson);
  const taught = useRef(firstLesson !== 'done');
  // Did the hint hand show since this puzzle was opened? (What they know, in the grown-up panel.)
  // It is never reset by "start over" or a rewind: a kid who saw the answer and started again did
  // not find it alone. Opening the puzzle again later is a fresh chance.
  const hinted = useRef(false);
  // Count the hops: the budget is the quickest way, `used` is how many hops are gone.
  const par = useMemo(() => (count ? fewestHops(puzzle) : null), [count, puzzle]);
  const [used, setUsed] = useState(0);
  const misses = useRef(0);

  // The latest known way to finish from a given state. A kid who follows it
  // (or the hint hand) never waits on another search; only a detour does.
  const plan = useRef<{ state: GameState; moves: readonly Move[] } | null>(null);
  const planFrom = (s: GameState): SolveResult => {
    if (plan.current?.state === s) return { status: 'solved', moves: [...plan.current.moves] };
    const res = solve(puzzle, s);
    plan.current = res.status === 'solved' ? { state: s, moves: res.moves } : null;
    return res;
  };

  // Friends with somewhere to go. Only one: it is in hand already. Two or more: the kid picks
  // (they hop "me!" in turn until one is tapped).
  const movers = useMemo(
    () => game.friends.flatMap((_, i) => (hopsFor(puzzle, game, i).length > 0 ? [i] : [])),
    [puzzle, game],
  );
  const sel = selected !== null && movers.includes(selected) ? selected : movers.length === 1 ? movers[0] : null;
  const hops = useMemo(
    () => (busy || won || sel === null ? [] : hopsFor(puzzle, game, sel)),
    [busy, won, puzzle, game, sel],
  );

  // Idle hint: after a quiet spell, a hand taps the next square of a shortest
  // solution (or the friend to pick, when another friend should move).
  useEffect(() => {
    if (won || busy) return;
    if (par !== null && misses.current < COUNT_MISSES) return;
    const wait = lesson !== 'done' ? LESSON_HINT_MS : hintSoon ? FOLLOW_UP_HINT_MS : eagerHint ? EAGER_HINT_MS : HINT_MS;
    const t = window.setTimeout(() => {
      const res = planFrom(game);
      if (res.status !== 'solved' || res.moves.length === 0) return;
      // Too few footprints left for any route: nothing honest to point at.
      if (par !== null && res.moves.length > par - used) return;
      const m = res.moves[0];
      hinted.current = true;
      setHint(lessonHint(lesson, sel, m, game.friends[m.friend].at));
    }, wait);
    return () => window.clearTimeout(t);
  }, [won, busy, hintSoon, eagerHint, lesson, puzzle, game, sel, idleKey, par, used]);

  const eatenSoFar = puzzle.treats.length - popCount(game.left);

  const move = (fi: number, to: number) => {
    const from = game.friends[fi];
    const res = applyMove(puzzle, game, { friend: fi, to });
    if (!res) return;
    const dist = Math.max(
      Math.abs((from.at % puzzle.cols) - (to % puzzle.cols)),
      Math.abs(Math.floor(from.at / puzzle.cols) - Math.floor(to / puzzle.cols)),
    );
    const travel = moveDuration(from.kind, dist);

    const known = plan.current;
    if (known?.state === game && known.moves[0]?.friend === fi && known.moves[0].to === to) {
      plan.current = { state: res.state, moves: known.moves.slice(1) };
    }
    const arrive = Math.round(travel * 0.85);

    const spent = used + 1;
    setGame(res.state);
    setUsed(spent);
    setSelected(fi);
    setLesson(lessonAfterHop());
    setBusy(true);
    setMotion('normal');
    setNudgeKey(0);
    setPokeKey(0);
    sfx.hop(from.kind);

    if (res.ate >= 0) {
      setGulp({ index: res.ate, delay: arrive });
      later(() => sfx.munch(eatenSoFar), arrive);
    }
    if (res.promoted) later(() => sfx.promote(), travel);

    later(() => {
      if (isWon(res.state)) {
        setWon(true);
        setMood('dance');
        sfx.win();
        onWin?.(!hinted.current);
        later(() => setShowGo(true), 1100);
        return;
      }
      if ((par !== null && spent >= par) || planFrom(res.state).status === 'stuck') {
        // No way to finish from here (a pawn walked past its treats, or the
        // footprints ran out). Never a "you lose": a puzzled wiggle, then
        // everything floats home.
        misses.current++;
        setMood('confused');
        sfx.uhoh();
        later(() => rewind(), 1000);
        return;
      }
      setBusy(false);
    }, travel + (res.ate >= 0 ? 120 : 0));
  };

  const rewind = () => {
    setMood('idle');
    setMotion('rewind');
    setGame(startState(puzzle));
    setUsed(0);
    setSelected(null);
    setGulp(null);
    setHint(null);
    setRound((n) => n + 1);
    setBusy(true);
    sfx.rewind();
    later(() => {
      setBusy(false);
      setMotion('normal');
    }, REWIND_MS);
  };

  const again = () => {
    wakeAudio();
    if (busy && !won) return;
    later.clear(); // nothing an old win had planned may land on the fresh board
    if (won) setLook(pickLook({ treat, sky }, true));
    setWon(false);
    setShowGo(false);
    rewind();
  };

  const press = (pos: number) => {
    wakeAudio();
    if (won || busy) return;
    setHintSoon(hint !== null);
    setHint(null);
    setIdleKey((n) => n + 1);

    const fi = friendIndexAt(game, pos);
    if (fi >= 0) {
      setSelected(fi);
      setPokeKey((n) => n + 1);
      dragFrom.current = fi;
      sfx.select(game.friends[fi].kind);
      if (lesson === 'tap') {
        // The friend was tapped: its spots light up with a little wave.
        setLesson(lessonAfterPress(lesson, true));
        setNudgeKey((n) => n + 1);
      }
      return;
    }
    dragFrom.current = null;
    if (sel !== null && hops.includes(pos)) {
      move(sel, pos);
      return;
    }
    setNudgeKey((n) => n + 1);
    sfx.nudge();
  };

  // Dragging a friend onto a glowing spot works too.
  const release = (pos: number) => {
    const fi = dragFrom.current;
    dragFrom.current = null;
    if (fi === null || won || busy || pos === game.friends[fi].at) return;
    if (hopsFor(puzzle, game, fi).includes(pos)) move(fi, pos);
  };

  return (
    <div className="screen play" style={{ background: look.sky }}>
      <div className="topbar">
        <button className="round-btn" onClick={() => { sfx.tap(); onHome(); }} aria-label="Home">
          <HomeIcon className="icon" />
        </button>
        <div className="dots-row">{dots}</div>
        <button className="round-btn" onClick={again} aria-label="Start over">
          <AgainIcon className="icon" />
        </button>
      </div>

      <div className="board-wrap">
        <Board
          puzzle={puzzle}
          state={game}
          treat={look.treat}
          theme={look.board}
          selected={sel}
          choose={busy || won ? undefined : movers}
          hops={lessonShowsSpots(lesson) ? hops : NO_HOPS}
          hint={hint}
          mood={mood}
          gulp={gulp}
          motion={motion}
          round={round}
          nudgeKey={nudgeKey}
          pokeKey={pokeKey}
          onPress={press}
          onRelease={release}
        />
        {won && <Confetti />}
      </div>

      <div className="bottombar">
        {par !== null && !showGo && (
          <div className="hop-pips" role="img" aria-label={`${par - used} of ${par} hops left`}>
            {/* The last two footprints turn red and throb, the very last one faster: running out should be loud. */}
            {Array.from({ length: par }, (_, i) => (
              <span key={i} className={i < used ? 'hop-pip used' : `hop-pip ${par - used <= 2 ? 'low' : ''} ${par - used === 1 ? 'last' : ''}`} />
            ))}
          </div>
        )}
        {showGo && (
          <div className="go-wrap">
            <button
              className="go-btn"
              onClick={() => { sfx.tap(); if (onNext) onNext(); else again(); }}
              aria-label={onNext ? 'Next puzzle' : 'Play again'}
            >
              {onNext ? <GoIcon className="icon-lg" /> : <AgainIcon className="icon-lg invert" />}
            </button>
            {/* The lesson's last beat: the hand shows where the next puzzle is. */}
            {taught.current && onNext && <HandIcon className="go-hand" />}
          </div>
        )}
      </div>
    </div>
  );
}

function popCount(n: number): number {
  let c = 0;
  for (let x = n; x; x &= x - 1) c++;
  return c;
}
