// Chase the slime (#/lab/chase/N): the slime moves now. Rules in src/core/chase.ts.
//
// Tap a friend to see where it can go (its dots), then tap a dot (or drag the
// friend there). Then the slime takes one step to a square no friend watches.
// Friends keep their magic showing, faint, on the slime's squares, as in
// bedtime. Checkmate: the magic flies and the slime pops. A friend left next to
// the slime with nobody protecting it gets eaten, and a slime with nowhere to
// go that is not hit sticks its tongue out; either way that move is undone.
// A friend moved next to the slime that IS protected: the slime lunges and
// bonks off the magic bubble its protector throws around it, as in bedtime.
// Snacks are the slime's own; a friend that lands on one munches it.
//
// `split` (a lab variant): before it steps, the slime oozes a copy onto EVERY
// square it could step to, as it does in bedtime when a square is left open.
// The copies are a count of the ways out: then they slide into the one square
// it picks, and play goes on as usual.
//
// `catchEach` (#/lab/catch): the copies stay. The first move is good when every
// copy can be popped with one more move; then each copy gets its own turn on
// its own board, and after a pop the friends slide back to where the split
// happened. A copy that cannot be popped in one sticks its tongue out and the
// first move comes back. A finishing try that does not pop the copy comes back too.

import { useEffect, useMemo, useRef, useState, type CSSProperties, type PointerEvent as ReactPointerEvent, type ReactNode } from 'react';
import {
  asMate, bestMove, catchesAll, eatenBy, friendMoves, friendsIn, hasSnack, moveFriend, mustParseChase, replies, slimeChoice, snackAt,
  solveChase, statusOf,
  type ChaseState, type ChaseTable, type Reply,
} from '../core/chase.ts';
import { beams as beamsOf, defenders, touchesKing } from '../core/mate.ts';
import type { Beam } from '../core/mate.ts';
import type { TreatKind } from '../content/worlds.ts';
import type { Friend } from '../core/types.ts';
import { AgainIcon, FriendArt, GoIcon, HandIcon, HomeIcon, PALETTE, RockArt, TreatArt } from './art.tsx';
import { Confetti } from './Confetti.tsx';
import { HIGH_CONTRAST } from '../content/looks.ts';
import { highContrast } from './senses.ts';
import { BeamArt, beamPath } from './SlimeScreen.tsx';
import { SlimeArt, Sparkle, type SlimeMood } from './slime.tsx';
import { sfx, wakeAudio } from './sound.ts';
import { useTimers } from './timers.ts';

const LIGHT = '#eaf7d8';
const DARK = '#bfe6a4';
const HINT_MS = 7000;
const EAGER_HINT_MS = 2500;
/** How long a friend or the slime takes to slide to its new square (matches .chase-piece in the CSS). */
const SLIDE_MS = 340;
const SLIME_THINK_MS = 380;
const BEAM_STAGGER_MS = 110;
const BEAM_DRAW_MS = 380;
const UNDO_MS = 1700;
/** The protector's bubble, from the slime's lunge to the bubble fading (as in bedtime). */
const THWART_MS = 1550;
/** When the lunging slime meets the bubble. */
const BONK_MS = 950;
/** The split: each copy oozes out a beat after the one before, so they can be counted. */
const COPY_STAGGER_MS = 150;
const COPY_OOZE_MS = 600;
const COPY_HOLD_MS = 550;
/** A copy that cannot be caught sticks its tongue out this long before the move comes back. */
const TONGUE_MS = 1300;
/** A finishing try that did not pop the copy: the slime wiggles, then the friend goes back. */
const DODGE_MS = 750;
/** Snacks on the board, in order. */
const SNACKS: readonly TreatKind[] = ['berry', 'cupcake', 'cookie'];

const bitsIn = (mask: number) => {
  let n = 0;
  for (let m = mask; m; m &= m - 1) n++;
  return n;
};

/** What the slime is doing right now. */
type Act = 'none' | 'eat' | 'nyah' | 'zap' | 'hit' | 'pop' | 'dodge';

/** A copy of the slime on a square it could step to. `id` is that square; `at` is where it is drawn. */
interface Copy {
  id: number;
  at: number;
  from: number;
  n: number;
  look: 'fresh' | 'wait' | 'nyah' | 'gone';
}

export function ChaseScreen({ grid, sky, split, catchEach, eagerHint, top, onWin, onNext, onHome }: {
  grid: readonly string[];
  sky: string;
  /** Show a copy on every square the slime could step to, before it steps. */
  split?: boolean;
  /** The copies stay, and each is caught on its own board (two-move puzzles). */
  catchEach?: boolean;
  eagerHint?: boolean;
  top?: ReactNode;
  onWin?: (own: boolean) => void;
  onNext?: () => void;
  onHome: () => void;
}) {
  const pz = useMemo(() => mustParseChase(grid), [grid]);
  const later = useTimers();
  const tableRef = useRef<ChaseTable | null>(null);
  const table = () => (tableRef.current ??= solveChase(pz));
  const [s, setS] = useState<ChaseState>(pz.start);
  const [prev, setPrev] = useState<ChaseState | null>(null);
  const [picked, setPicked] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [act, setAct] = useState<Act>('none');
  const [zap, setZap] = useState<{ beams: Beam[]; friends: Friend[] } | null>(null);
  const [eaten, setEaten] = useState<number | null>(null);
  const [won, setWon] = useState(false);
  const [showGo, setShowGo] = useState(false);
  const [hint, setHint] = useState<[number, number] | null>(null);
  const [idleKey, setIdleKey] = useState(0);
  const [said, setSaid] = useState('');
  /** A protected friend next to the slime: the bubble its protector throws. */
  const [reach, setReach] = useState<{ at: number; by: Friend } | null>(null);
  const [bonked, setBonked] = useState(false);
  /** The snack being munched right now. */
  const [gulp, setGulp] = useState<number | null>(null);
  /** Bumps when snacks come back (start over, or an undone move), so they pop in. */
  const [round, setRound] = useState(0);
  const [copies, setCopies] = useState<Copy[]>([]);
  /** The slime itself is squashed away while only its copies show. */
  const [hidden, setHidden] = useState(false);
  /** Catch each one: the position at the split, the copies' squares, and whose turn it is. */
  const [branch, setBranch] = useState<{ base: ChaseState; steps: number[]; cur: number } | null>(null);
  const layer = useRef<HTMLDivElement>(null);
  const pressed = useRef<number | null>(null);
  const hinted = useRef(false);

  // Work the endgame table out just after the first paint, so the board shows at once.
  useEffect(() => {
    const t = window.setTimeout(() => { table(); }, 60);
    return () => window.clearTimeout(t);
  }, [pz]); // eslint-disable-line react-hooks/exhaustive-deps

  const friends = friendsIn(pz, s);
  const mate = asMate(pz, s);
  const status = statusOf(pz, s);

  const cellStyle = (pos: number): CSSProperties => ({
    left: `${((pos % pz.cols) * 100) / pz.cols}%`,
    top: `${(Math.floor(pos / pz.cols) * 100) / pz.rows}%`,
    width: `${100 / pz.cols}%`,
    height: `${100 / pz.rows}%`,
  });

  const squareAt = (x: number, y: number): number | null => {
    const box = layer.current?.getBoundingClientRect();
    if (!box) return null;
    const c = Math.floor(((x - box.left) / box.width) * pz.cols);
    const r = Math.floor(((y - box.top) / box.height) * pz.rows);
    if (r < 0 || r >= pz.rows || c < 0 || c >= pz.cols) return null;
    return r * pz.cols + c;
  };

  useEffect(() => {
    if (won || busy) return;
    const t = window.setTimeout(() => {
      const way = bestMove(pz, table(), s);
      if (way) {
        hinted.current = true;
        setHint(way);
      }
    }, eagerHint && !prev ? EAGER_HINT_MS : HINT_MS);
    return () => window.clearTimeout(t);
  }, [won, busy, s, idleKey, eagerHint]); // eslint-disable-line react-hooks/exhaustive-deps

  const touched = () => {
    wakeAudio();
    setHint(null);
    setIdleKey((n) => n + 1);
  };

  /** Back to the position before the kid's last move (a munched snack comes back). */
  const undo = (to: ChaseState, refill: boolean) => {
    setS(to);
    setAct('none');
    setEaten(null);
    setBusy(false);
    setSaid('');
    if (refill) {
      setGulp(null);
      setRound((r) => r + 1);
    }
    sfx.rewind();
  };

  const win = (after: ChaseState) => {
    const fr = friendsIn(pz, after);
    const list = beamsOf(asMate(pz, after), fr);
    const more = branch !== null && branch.cur + 1 < branch.steps.length;
    setZap({ beams: list, friends: fr });
    setAct('zap');
    if (!more) onWin?.(!hinted.current);
    list.slice(0, 10).forEach((_, i) => later(() => sfx.zap(i), i * BEAM_STAGGER_MS + 60));
    const land = list.length * BEAM_STAGGER_MS + BEAM_DRAW_MS;
    later(() => setAct('hit'), land);
    later(() => {
      setAct('pop');
      sfx.splat();
      setSaid(more ? 'Checkmate! That copy pops. Now the next one.' : 'Checkmate! The slime pops.');
    }, land + 650);
    if (more) {
      // Back to where it split: the friends slide home and the next copy takes its turn.
      later(() => {
        const cur = branch!.cur + 1;
        setBranch({ ...branch!, cur });
        setZap(null);
        setAct('none');
        setS({ ...branch!.base, slime: branch!.steps[cur] });
        setCopies((cs) => cs.filter((c) => c.id !== branch!.steps[cur]));
        if (after.snacks !== branch!.base.snacks) {
          setGulp(null);
          setRound((r) => r + 1);
        }
        setBusy(false);
        sfx.rewind();
      }, land + 1350);
      return;
    }
    later(() => {
      setWon(true);
      sfx.win();
    }, land + 1150);
    later(() => setShowGo(true), land + 2350);
  };

  /** A copy oozes onto each square, one after another. Returns how long until all have been seen. */
  const showCopies = (squares: readonly number[], from: number): number => {
    setCopies(squares.map((at, n) => ({ id: at, at, from, n, look: 'fresh' })));
    squares.forEach((_, n) => later(() => sfx.cover(n), n * COPY_STAGGER_MS + 120));
    return (squares.length - 1) * COPY_STAGGER_MS + COPY_OOZE_MS + COPY_HOLD_MS;
  };

  /** Catch each one, after the first move: the slime splits into a copy for every step it has. */
  const splitForCatch = (before: ChaseState, after: ChaseState, list: readonly Reply[], refill: boolean) => {
    setHidden(true);
    const hold = showCopies(list.map((r) => r.to), after.slime);
    if (catchesAll(list)) {
      later(() => {
        const steps = list.map((r) => r.to);
        setBranch({ base: after, steps, cur: 0 });
        setCopies((cs) => cs.filter((c) => c.id !== steps[0]).map((c) => ({ ...c, look: 'wait' })));
        setS({ ...after, slime: steps[0] });
        setHidden(false);
        setBusy(false);
      }, hold);
      return;
    }
    // A copy that cannot be popped in one move sticks its tongue out; then the first move comes back.
    later(() => {
      setCopies((cs) => cs.map((c) => (list.find((r) => r.to === c.id)?.moves === 1 ? c : { ...c, look: 'nyah' })));
      sfx.raspberry();
      setSaid('A copy got away: it cannot be caught in one move from there.');
    }, hold);
    later(() => setCopies((cs) => cs.map((c) => ({ ...c, at: after.slime, look: 'gone' }))), hold + TONGUE_MS);
    later(() => {
      setCopies([]);
      setHidden(false);
      undo(before, refill);
    }, hold + TONGUE_MS + SLIDE_MS);
  };

  const move = (i: number, to: number) => {
    const before = s;
    const after = moveFriend(pz, s, i, to);
    const munched = snackAt(pz, s, to);
    setPicked(null);
    setHint(null);
    setPrev(before);
    setS(after);
    setBusy(true);
    sfx.hop(pz.kinds[i]);
    if (munched >= 0) {
      setGulp(munched);
      later(() => sfx.munch(bitsIn(pz.start.snacks & ~after.snacks) - 1), SLIDE_MS - 60);
    }
    // Next to the slime and protected: the slime lunges, and bonks off the protector's bubble.
    const m = asMate(pz, after);
    const fr = friendsIn(pz, after);
    const guards = touchesKing(m, to) ? defenders(m, fr, i) : [];
    let wait = 0;
    if (guards.length > 0) {
      const t0 = SLIDE_MS + 60;
      later(() => { setReach({ at: to, by: fr[guards[0]] }); sfx.zap(2); }, t0);
      later(() => { setBonked(true); sfx.boing(); }, t0 + BONK_MS);
      later(() => { setReach(null); setBonked(false); }, t0 + THWART_MS);
      wait = THWART_MS + 100;
    }
    const st = statusOf(pz, after);
    if (st === 'mate') {
      later(() => win(after), SLIDE_MS + 150 + wait);
      return;
    }
    if (st === 'stalemate') {
      later(() => {
        setAct('nyah');
        sfx.raspberry();
        setSaid('Stalemate: the slime is not hit, but cannot move.');
      }, SLIDE_MS + 200 + wait);
      later(() => undo(before, munched >= 0), SLIDE_MS + 200 + wait + UNDO_MS);
      return;
    }
    later(() => {
      const step = slimeChoice(pz, table(), after);
      if (step === null) return; // cannot happen: no steps is mate or stalemate
      const victim = eatenBy(after, step);
      if (victim >= 0) {
        setS({ ...after, slime: step });
        setAct('eat');
        sfx.gobble();
        later(() => setEaten(victim), SLIDE_MS - 60);
        setSaid('The slime eats a friend nobody protects.');
        later(() => undo(before, munched >= 0), SLIDE_MS + UNDO_MS);
        return;
      }
      if (branch) {
        // A copy's own board: one move was all it needed, and this was not it.
        setAct('dodge');
        sfx.nudge();
        setSaid('Not caught: try another move.');
        later(() => undo(before, munched >= 0), DODGE_MS);
        return;
      }
      if (catchEach) {
        splitForCatch(before, after, replies(pz, table(), after), munched >= 0);
        return;
      }
      if (split) {
        // Every way out, counted; then they all slide into the one it takes.
        const hold = showCopies(replies(pz, table(), after).map((r) => r.to), after.slime);
        later(() => {
          setCopies((cs) => cs.map((c) => (c.id === step ? c : { ...c, at: step, look: 'gone' })));
          setS({ ...after, slime: step });
          sfx.hop('king');
        }, hold);
        later(() => {
          setCopies([]);
          setBusy(false);
        }, hold + SLIDE_MS + 40);
        return;
      }
      setS({ ...after, slime: step });
      sfx.hop('king');
      later(() => setBusy(false), SLIDE_MS);
    }, SLIDE_MS + SLIME_THINK_MS + wait);
  };

  const down = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (won || busy || e.button > 0) return;
    const pos = squareAt(e.clientX, e.clientY);
    if (pos === null) return;
    touched();
    const f = s.friends.indexOf(pos);
    if (f >= 0) {
      pressed.current = f;
      setPicked((p) => (p === f ? null : f));
      sfx.select(pz.kinds[f]);
      return;
    }
    pressed.current = null;
    if (picked !== null && friendMoves(pz, s, picked).includes(pos)) {
      move(picked, pos);
      return;
    }
    sfx.nudge();
  };

  // Drag: let go of a pressed friend over one of its dots.
  const up = (e: ReactPointerEvent<HTMLDivElement>) => {
    const f = pressed.current;
    pressed.current = null;
    if (f === null || won || busy) return;
    const pos = squareAt(e.clientX, e.clientY);
    if (pos === null || pos === s.friends[f]) return;
    if (friendMoves(pz, s, f).includes(pos)) move(f, pos);
  };

  const again = () => {
    wakeAudio();
    if (busy && !won) return;
    later.clear();
    setS(pz.start);
    setPrev(null);
    setPicked(null);
    setAct('none');
    setZap(null);
    setEaten(null);
    setWon(false);
    setShowGo(false);
    setBusy(false);
    setHint(null);
    setSaid('');
    setReach(null);
    setBonked(false);
    setCopies([]);
    setHidden(false);
    setBranch(null);
    if (s.snacks !== pz.start.snacks) {
      setGulp(null);
      setRound((r) => r + 1);
    }
    sfx.rewind();
  };

  const contrast = highContrast() ? HIGH_CONTRAST : null;
  const dots = picked !== null && !busy ? friendMoves(pz, s, picked) : [];
  // Two friends that could move: until one is picked they hop "me!" in turn (as on the Board).
  const movers = busy || won ? [] : friends.flatMap((_, i) => (friendMoves(pz, s, i).length > 0 ? [i] : []));
  const cueOf = (i: number) => (movers.length < 2 || !movers.includes(i) || picked === i ? null : picked === null ? 'call' : 'faint');
  const standing = !busy && !won ? beamsOf(mate, friends) : [];
  const standingSparks = [...new Set(standing.map((b) => b.to))];
  let mood: SlimeMood = status === 'check' ? 'scared' : 'idle';
  if (act === 'eat' || act === 'dodge') mood = 'smug';
  if (act === 'nyah') mood = 'nyah';
  if (act === 'zap') mood = 'scared';
  if (act === 'hit') mood = 'hit';
  if (reach) mood = bonked ? 'hit' : 'smug';
  const slimeAnim = hidden ? 'split-away' : reach ? 'lunge' : act === 'nyah' ? 'nyah' : act === 'hit' ? 'flinch' : act === 'eat' || act === 'dodge' ? 'dance' : 'bob';
  const lunge = reach
    ? {
      '--lx': `${((reach.at % pz.cols) - (s.slime % pz.cols)) * 30}%`,
      '--ly': `${(Math.floor(reach.at / pz.cols) - Math.floor(s.slime / pz.cols)) * 30}%`,
    } as CSSProperties
    : undefined;
  const hits = zap ? [...new Set(zap.beams.map((b) => b.to))] : [];

  return (
    <div className="screen play bedtime slime-lab chase" style={{ background: sky }}>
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
        <div
          className="board"
          style={{ '--rows': pz.rows, '--cols': pz.cols, ...(contrast ? { '--rim': contrast.rim, '--rim-dark': contrast.rimDark } : {}) } as CSSProperties}
        >
          <div ref={layer} className="board-layer" onPointerDown={down} onPointerUp={up} onContextMenu={(e) => e.preventDefault()}>
            <div className="squares">
              {Array.from({ length: pz.rows * pz.cols }, (_, pos) => {
                const r = Math.floor(pos / pz.cols);
                const c = pos % pz.cols;
                return (
                  <div key={pos} className="square" style={{ ...cellStyle(pos), background: (r + c) % 2 ? contrast?.dark ?? DARK : contrast?.light ?? LIGHT }}>
                    {pz.rocks[pos] && <RockArt className="fill" at={pos} />}
                  </div>
                );
              })}
            </div>

            {pz.snacks.map((sq, k) => {
              const eating = !hasSnack(s, k) && gulp === k;
              if (!hasSnack(s, k) && !eating) return null;
              return (
                <div
                  key={`t${round}-${k}`}
                  className={eating ? 'treat gulp' : round > 0 ? 'treat pop-in' : 'treat'}
                  style={{ ...cellStyle(sq), animationDelay: eating ? `${SLIDE_MS - 120}ms` : undefined }}
                >
                  <div className="treat-bob" style={{ animationDelay: `${(k * 173) % 900}ms` }}>
                    <TreatArt kind={SNACKS[k % SNACKS.length]} className="fill" />
                  </div>
                </div>
              );
            })}

            <svg className="zap-layer" viewBox={`0 0 ${pz.cols * 100} ${pz.rows * 100}`} aria-hidden="true">
              {standing.map((b, i) => {
                const f = friends[b.friend];
                return <path key={`st${i}`} d={beamPath(mate, f.at, b.to, f.kind)} className={`beam-preview standing ${f.kind === 'knight' ? 'lob' : ''}`} stroke={PALETTE[f.kind].dark} />;
              })}
              {zap?.beams.map((b, i) => (
                <BeamArt key={`b${i}`} p={mate} from={zap.friends[b.friend].at} to={b.to} kind={zap.friends[b.friend].kind} delay={i * BEAM_STAGGER_MS} />
              ))}
            </svg>

            {copies.map((c) => (
              <div key={`c${c.id}`} className={`friend chase-piece chase-copy ${c.look}`} style={cellStyle(c.at)}>
                <div className={`friend-body ${c.look === 'nyah' ? 'nyah' : ''}`}>
                  <div
                    className="ooze"
                    style={{
                      '--dx': `${((c.from % pz.cols) - (c.id % pz.cols)) * 100}%`,
                      '--dy': `${(Math.floor(c.from / pz.cols) - Math.floor(c.id / pz.cols)) * 100}%`,
                      animationDelay: `${c.n * COPY_STAGGER_MS}ms`,
                    } as CSSProperties}
                  >
                    <SlimeArt mood={c.look === 'nyah' ? 'nyah' : c.look === 'wait' ? 'idle' : 'scared'} className="fill" />
                  </div>
                </div>
              </div>
            ))}

            {act !== 'pop' && !won && (
              <div key={`slime-${branch ? branch.cur : 'one'}`} className={`friend chase-piece ${act === 'eat' ? 'on-top' : ''}`} style={cellStyle(s.slime)}>
                <div key={`s-${act}-${slimeAnim}`} className={`friend-body ${slimeAnim}`} style={lunge}>
                  <SlimeArt mood={mood} className="fill" />
                </div>
              </div>
            )}
            {act === 'pop' && (
              <div className="friend" style={cellStyle(s.slime)}>
                {Array.from({ length: 10 }, (_, i) => {
                  const a = (i / 10) * Math.PI * 2;
                  return <span key={i} className="splat-drop" style={{ '--dx': `${Math.cos(a) * 120}%`, '--dy': `${Math.sin(a) * 120}%` } as CSSProperties} />;
                })}
                <Sparkle className="fill splat-star" />
              </div>
            )}

            {friends.map((f, i) => {
              const cue = cueOf(i);
              const delay = cue === 'call' ? `${Math.round((movers.indexOf(i) * 2000) / movers.length)}ms` : undefined;
              return (
                <div key={`f${i}`} className={`friend chase-piece ${eaten === i ? 'slimed' : ''}`} style={cellStyle(f.at)}>
                  {cue && <div className={`friend-glow ${cue}`} style={{ background: PALETTE[f.kind].fill, animationDelay: delay }} />}
                  <div
                    className={`friend-body ${won ? 'dance' : picked === i ? 'bob chase-picked' : cue === 'call' ? 'pickme' : ''}`}
                    style={{ animationDelay: delay }}
                  >
                    <FriendArt kind={f.kind} mood={won ? 'wow' : 'happy'} className="fill" />
                  </div>
                </div>
              );
            })}

            {dots.map((pos) => (
              <div key={`d${pos}`} className="hop-spot" style={cellStyle(pos)}>
                <div
                  className={snackAt(pz, s, pos) >= 0 ? 'hop-ring' : 'hop-dot'}
                  style={{ '--dot': PALETTE[pz.kinds[picked!]].fill, '--dot-dark': PALETTE[pz.kinds[picked!]].dark } as CSSProperties}
                />
              </div>
            ))}

            {/* The protector's zap and bubble, over everyone: next-door squares would hide them. */}
            {reach && (
              <>
                <svg className="zap-layer over" viewBox={`0 0 ${pz.cols * 100} ${pz.rows * 100}`} aria-hidden="true">
                  <BeamArt p={mate} from={reach.by.at} to={reach.at} kind={reach.by.kind} delay={0} />
                </svg>
                <div
                  key={`sh${reach.at}`}
                  className="shield"
                  style={{ ...cellStyle(reach.at), '--sh': PALETTE[reach.by.kind].dark, '--shf': PALETTE[reach.by.kind].fill } as CSSProperties}
                >
                  <div className="shield-bubble" />
                </div>
              </>
            )}

            {(act === 'hit' || act === 'pop') && hits.map((pos) => (
              <div key={`h${pos}`} className={`hit-spark ${pos === s.slime ? 'on-slime' : ''}`} style={cellStyle(pos)}>
                <Sparkle className="fill" />
              </div>
            ))}
            {standingSparks.map((pos) => (
              <div key={`ss${pos}`} className="hit-spark preview-spark standing" style={cellStyle(pos)}>
                <Sparkle className="fill" />
              </div>
            ))}

            {hint && (
              <>
                <div className="hint" style={cellStyle(s.friends[hint[0]])}>
                  <div className="hint-ripple" />
                  <HandIcon className="hint-hand" />
                </div>
                <div className="hop-spot" style={cellStyle(hint[1])}>
                  <div className="hop-ring" style={{ '--dot': PALETTE[pz.kinds[hint[0]]].fill, '--dot-dark': PALETTE[pz.kinds[hint[0]]].dark } as CSSProperties} />
                </div>
              </>
            )}
          </div>
        </div>
        {won && <Confetti />}
        <div className="sr-status" role="status" aria-live="polite">{said}</div>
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
