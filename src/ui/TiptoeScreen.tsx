// Sneak screens: tiptoe puzzles (sneak past sleepy guards to the treats) and
// the pawn walk (get the little pawn home to the gold top row, sometimes
// racing a gray guard pawn to the bottom). Rules live in src/core/sneak.ts.
// Land where a guard is watching and he wakes up, shows what he watches, and
// your friend scurries back. Boop a guard by landing on him from a square he
// does not watch.
//
// The hint hand waits until the kid has missed three times (woken a guard, hit a dead end, or lost
// a race). With two friends that could move, nobody is picked for the kid: both hop "me!" in turn.

import { useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import {
  isRacer, mustParseSneak, stillRacing, watchedBy, watchers, sneakHop, sneakHops, sneakStart, sneakWon, solveSneak, watchedSquares,
  type SneakRules, type SneakState,
} from '../core/sneak.ts';
import { TIPTOE_SKY } from '../content/tiptoe.ts';
import { AgainIcon, FriendArt, GoIcon, GRUMPY, HomeIcon } from './art.tsx';
import { Board, type FriendMood } from './Board.tsx';
import { Confetti } from './Confetti.tsx';
import { moveDuration, REWIND_MS } from './motion.ts';
import { sfx, wakeAudio } from './sound.ts';
import { useTimers } from './timers.ts';

/** How much of what the guards watch is shown before anything wakes up. */
export type Peek = 'never' | 'dots' | 'always';

/** Misses (a woken guard, a dead end, a lost race) before the hint hand may show. */
export const HINT_AFTER_MISSES = 3;
const HINT_MS = 7000;
/** Right after a miss (once there have been enough), or after following the hand. */
const SOON_HINT_MS = 1200;
const WAKE_MS = 1500;
/** A racing gray pawn takes its step this long after the friend lands. */
const STEP_MS = 250;

export function TiptoeScreen({ grid, rules, sky = TIPTOE_SKY, peek, top, onWin, onNext, onHome }: {
  grid: readonly string[];
  /** Default: tiptoe (eat every treat, guards stay put). */
  rules?: Partial<SneakRules>;
  sky?: string;
  peek: Peek;
  /** Middle of the top bar (the lab puts its controls here). */
  top?: ReactNode;
  /** `own` is true when no hint hand showed since the puzzle was opened. */
  onWin?: (own: boolean) => void;
  onNext?: () => void;
  onHome: () => void;
}) {
  const later = useTimers();
  const goal = rules?.goal;
  const race = rules?.race;
  const puzzle = useMemo(() => mustParseSneak(grid, { goal, race }), [grid, goal, race]);
  const [game, setGame] = useState<SneakState>(() => sneakStart(puzzle));
  /** What the board draws: the real game, or the friend caught on a watched square. */
  const [shown, setShown] = useState<SneakState | null>(null);
  /** The friend the kid picked (null: none yet). See `sel` for the one actually in hand. */
  const [selected, setSelected] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [won, setWon] = useState(false);
  const [showGo, setShowGo] = useState(false);
  const [mood, setMood] = useState<FriendMood>('idle');
  const [motion, setMotion] = useState<'normal' | 'rewind'>('normal');
  const [round, setRound] = useState(0);
  const [gulp, setGulp] = useState<{ index: number; delay: number } | null>(null);
  const [awake, setAwake] = useState<{ guards: number[]; squares: number[] } | null>(null);
  /** Racing guard pawns that just got home first (they grow into angry queens). */
  const [cheer, setCheer] = useState<number[]>([]);
  const [booped, setBooped] = useState<number | null>(null);
  const [hint, setHint] = useState<number | null>(null);
  const [hintSoon, setHintSoon] = useState(false);
  /** Misses since the puzzle opened (a fresh play after a win starts again at 0). */
  const [misses, setMisses] = useState(0);
  const [idleKey, setIdleKey] = useState(0);
  const [nudgeKey, setNudgeKey] = useState(0);
  const [pokeKey, setPokeKey] = useState(0);
  const dragFrom = useRef<number | null>(null);
  const hinted = useRef(false);

  // Friends with somewhere to go. Only one: it is in hand already. Two or more: the kid picks.
  const movers = useMemo(
    () => game.friends.flatMap((_, i) => (sneakHops(puzzle, game, i).length > 0 ? [i] : [])),
    [puzzle, game],
  );
  const sel = selected !== null && movers.includes(selected) ? selected : movers.length === 1 ? movers[0] : null;
  const hops = useMemo(
    () => (busy || won || sel === null ? [] : sneakHops(puzzle, game, sel)),
    [busy, won, puzzle, game, sel],
  );
  const wakers = useMemo(
    () => new Set(peek === 'dots' && sel !== null ? hops.filter((to) => sneakHop(puzzle, game, { friend: sel, to }).kind === 'wake') : []),
    [peek, hops, puzzle, game, sel],
  );
  // A gray pawn stepped next to a friend: it is the kid's move, so show the threat until it is answered.
  const threat = useMemo(() => {
    if (busy || won) return null;
    const by = watchers(puzzle, game);
    if (by.length === 0) return null;
    const lines = watchedBy(puzzle, game);
    const squares = game.friends.map((f) => f.at).filter((at) => by.some((gi) => lines.get(gi)?.includes(at)));
    return { by, squares };
  }, [busy, won, puzzle, game]);
  const guardRings = useMemo(
    () => puzzle.guards.flatMap((_, gi) => ((game.guards >> gi) & 1 ? [game.gpos[gi]] : [])),
    [puzzle, game],
  );

  // The hint hand: never before the kid has missed a few times, then after a quiet spell (sooner
  // right after a miss, or while following the hand), pointing at the friend to pick or its hop.
  useEffect(() => {
    if (won || busy || misses < HINT_AFTER_MISSES) return;
    const t = window.setTimeout(() => {
      const res = solveSneak(puzzle, game);
      if (res.status !== 'solved' || res.moves.length === 0) return;
      const m = res.moves[0];
      hinted.current = true;
      setHint(m.friend === sel ? m.to : game.friends[m.friend].at);
    }, hintSoon ? SOON_HINT_MS : HINT_MS);
    return () => window.clearTimeout(t);
  }, [won, busy, misses, hintSoon, puzzle, game, sel, idleKey]);

  const missed = () => {
    setMisses((n) => n + 1);
    setHintSoon(true);
  };

  const distance = (a: number, b: number) =>
    Math.max(Math.abs((a % puzzle.cols) - (b % puzzle.cols)), Math.abs(Math.floor(a / puzzle.cols) - Math.floor(b / puzzle.cols)));

  const move = (fi: number, to: number) => {
    const from = game.friends[fi];
    const travel = moveDuration(from.kind, distance(from.at, to));
    const arrive = Math.round(travel * 0.85);
    const res = sneakHop(puzzle, game, { friend: fi, to });
    setSelected(fi);
    setBusy(true);
    setMotion('normal');
    setNudgeKey(0);
    setPokeKey(0);
    sfx.hop(from.kind);

    if (res.kind === 'beaten') {
      // Hop there, the gray pawn takes its last step home and grows into an angry queen, and
      // everyone starts over.
      setShown(res.hopped);
      later(() => { setShown(res.shown); sfx.hop('pawn'); }, arrive + STEP_MS);
      later(() => { setCheer(res.by); setMood('confused'); sfx.promote(); }, arrive + 2 * STEP_MS);
      later(() => sfx.uhoh(), arrive + 2 * STEP_MS + 700);
      later(() => { missed(); rewind(); }, arrive + 2 * STEP_MS + 1900);
      return;
    }

    if (res.kind === 'wake') {
      // Hop there (nothing gets eaten), the guard wakes and shows his lines, the friend scurries home.
      setShown(res.shown);
      later(() => {
        setAwake({ guards: res.by, squares: res.watched });
        setMood('confused');
        sfx.shoo();
      }, arrive);
      later(() => {
        setShown(null);
        setMood('idle');
        sfx.hop(from.kind);
      }, arrive + 700);
      later(() => {
        setAwake(null);
        sfx.snore();
        missed();
        setBusy(false);
        setIdleKey((n) => n + 1);
      }, arrive + WAKE_MS);
      return;
    }

    const step = res.walked.length > 0 ? STEP_MS : 0;
    setGame(step ? res.hopped : res.state);
    if (step) later(() => { setGame(res.state); sfx.hop('pawn'); }, arrive + step);
    if (res.ate >= 0) {
      setGulp({ index: res.ate, delay: arrive });
      later(() => sfx.munch(puzzle.treats.length - popCount(res.state.left) - 1), arrive);
    }
    if (res.booped >= 0) {
      later(() => { setBooped(res.booped); sfx.promote(); }, arrive);
    }
    if (res.promoted) later(() => sfx.promote(), travel);
    later(() => {
      setBooped(null);
      if (sneakWon(puzzle, res.state)) {
        setWon(true);
        setMood('dance');
        sfx.win();
        onWin?.(!hinted.current);
        later(() => setShowGo(true), 1100);
        return;
      }
      if (solveSneak(puzzle, res.state).status === 'stuck' && !stillRacing(puzzle, res.state)) {
        setMood('confused');
        sfx.uhoh();
        later(() => { missed(); rewind(); }, 1000);
        return;
      }
      setBusy(false);
    }, travel + 450 + step);
  };

  const rewind = () => {
    setMood('idle');
    setMotion('rewind');
    setGame(sneakStart(puzzle));
    setShown(null);
    setAwake(null);
    setCheer([]);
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
    if (won) {
      setMisses(0);
      setHintSoon(false);
    }
    setWon(false);
    setShowGo(false);
    rewind();
  };

  const friendAt = (pos: number) => game.friends.findIndex((f) => f.at === pos);

  const press = (pos: number) => {
    wakeAudio();
    if (won || busy) return;
    setHintSoon(hint !== null);
    setHint(null);
    setIdleKey((n) => n + 1);
    const fi = friendAt(pos);
    if (fi >= 0) {
      setSelected(fi);
      setPokeKey((n) => n + 1);
      dragFrom.current = fi;
      sfx.select(game.friends[fi].kind);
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

  const release = (pos: number) => {
    const fi = dragFrom.current;
    dragFrom.current = null;
    if (fi === null || won || busy) return;
    if (friendAt(pos) === fi) return;
    if (sneakHops(puzzle, game, fi).includes(pos)) move(fi, pos);
  };

  const cell = (pos: number): CSSProperties => ({
    left: `${((pos % puzzle.cols) * 100) / puzzle.cols}%`,
    top: `${(Math.floor(pos / puzzle.cols) * 100) / puzzle.rows}%`,
    width: `${100 / puzzle.cols}%`,
    height: `${100 / puzzle.rows}%`,
  });

  const quiet = peek === 'always' && !busy && !won ? [...watchedSquares(puzzle, game)] : [];
  const board = shown ?? game;
  const band = (row: number): CSSProperties => ({
    left: 0, width: '100%', top: `${(row * 100) / puzzle.rows}%`, height: `${100 / puzzle.rows}%`,
  });
  const extra = (
    <>
      {puzzle.goal === 'home' && <div className="home-row" style={band(0)} />}
      {puzzle.race && <div className="home-row rival" style={band(puzzle.rows - 1)} />}
      {quiet.map((sq) => <div key={`q${sq}`} className="watch-zone quiet" style={cell(sq)} />)}
      {awake?.squares.map((sq) => <div key={`w${sq}`} className="watch-zone awake" style={cell(sq)} />)}
      {threat?.squares.map((sq) => <div key={`x${sq}`} className="watch-zone threat" style={cell(sq)} />)}
      {[...wakers].map((sq) => <div key={`z${sq}`} className="watch-zone dot" style={cell(sq)} />)}
      {puzzle.guards.map((g, gi) => {
        const here = ((board.guards >> gi) & 1) === 1;
        if (!here && booped !== gi) return null;
        const isAwake = awake?.guards.includes(gi) ?? false;
        const cheering = cheer.includes(gi);
        const cls = `guard ${isRacer(puzzle, gi) && !cheering ? 'racer' : ''} ${isAwake ? 'awake' : ''} ${cheering ? 'crowned' : ''} ${booped === gi ? 'booped' : ''}`;
        const face = isAwake || cheering || threat?.by.includes(gi) ? 'grumpy' : isRacer(puzzle, gi) ? 'happy' : 'sleepy';
        return (
          <div key={`g${gi}`} className={cls} style={cell(board.gpos[gi])}>
            <FriendArt kind={cheering ? 'queen' : g.kind} colors={GRUMPY} mood={face} className="fill" />
          </div>
        );
      })}
    </>
  );

  return (
    <div className="screen play" style={{ background: sky }}>
      <div className="topbar">
        <button className="round-btn" onClick={() => { sfx.tap(); onHome(); }} aria-label="Home">
          <HomeIcon className="icon" />
        </button>
        <div className="dots-row">{top}</div>
        <button className="round-btn" onClick={again} aria-label="Start over">
          <AgainIcon className="icon" />
        </button>
      </div>

      <div className="board-wrap">
        <Board
          puzzle={puzzle}
          state={shown ?? game}
          treat="berry"
          selected={sel}
          choose={busy || won ? undefined : movers}
          hops={hops}
          hint={hint}
          mood={mood}
          gulp={gulp}
          motion={motion}
          round={round}
          nudgeKey={nudgeKey}
          pokeKey={pokeKey}
          extra={extra}
          rings={guardRings}
          onPress={press}
          onRelease={release}
        />
        {won && <Confetti />}
      </div>

      <div className="bottombar">
        {showGo && (
          <button
            className="go-btn"
            onClick={() => { sfx.tap(); if (onNext) onNext(); else again(); }}
            aria-label={onNext ? 'Next puzzle' : 'Play again'}
          >
            {onNext ? <GoIcon className="icon-lg" /> : <AgainIcon className="icon-lg invert" />}
          </button>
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
