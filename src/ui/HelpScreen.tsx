// The slime's helpers (#/lab/help/N). Rules in src/core/helpers.ts.
//
// One move to pop the slime, as in the first chase puzzles, but the slime has
// gray helpers. A move that is not checkmate is answered so the kid sees why,
// and then it comes back:
//   - a helper hops onto the friend and sends it home (a capture),
//   - a helper steps into the line of magic, with a bubble (a block),
//   - the slime eats a friend beside it that nobody protects,
//   - the slime oozes a copy onto every square it could step to, tongues out,
//   - or it was not hit at all, and wiggles.
// A friend that lands on a helper sends the helper home.

import { useEffect, useMemo, useRef, useState, type CSSProperties, type PointerEvent as ReactPointerEvent, type ReactNode } from 'react';
import {
  GONE, answerTo, asMate, friendMoves, liveFriends, moveFriend, mustParseHelp, winningMoves, type HelpState,
} from '../core/helpers.ts';
import { beams as beamsOf } from '../core/mate.ts';
import type { Beam } from '../core/mate.ts';
import type { Friend } from '../core/types.ts';
import { HIGH_CONTRAST } from '../content/looks.ts';
import { AgainIcon, FriendArt, GoIcon, GRUMPY, HandIcon, HomeIcon, PALETTE, RockArt } from './art.tsx';
import { Confetti } from './Confetti.tsx';
import { highContrast } from './senses.ts';
import { BeamArt, beamPath } from './SlimeScreen.tsx';
import { SlimeArt, Sparkle, type SlimeMood } from './slime.tsx';
import { sfx, wakeAudio } from './sound.ts';
import { useTimers } from './timers.ts';

const LIGHT = '#eaf7d8';
const DARK = '#bfe6a4';
const HINT_MS = 7000;
const EAGER_HINT_MS = 2500;
/** How long a piece takes to slide to its new square (matches .chase-piece in the CSS). */
const SLIDE_MS = 340;
/** The beat between the kid's move landing and the answer. */
const THINK_MS = 420;
const BEAM_STAGGER_MS = 110;
const BEAM_DRAW_MS = 380;
const UNDO_MS = 1500;
const COPY_STAGGER_MS = 150;
const COPY_OOZE_MS = 600;
const COPY_HOLD_MS = 450;
const TONGUE_MS = 1200;
const DODGE_MS = 800;
const POOF_MS = 600;

type Act = 'none' | 'eat' | 'zap' | 'hit' | 'pop' | 'dodge';

interface Copy {
  id: number;
  at: number;
  n: number;
  look: 'fresh' | 'nyah' | 'gone';
}

export function HelpScreen({ grid, sky, eagerHint, top, onWin, onNext, onHome }: {
  grid: readonly string[];
  sky: string;
  eagerHint?: boolean;
  top?: ReactNode;
  onWin?: (own: boolean) => void;
  onNext?: () => void;
  onHome: () => void;
}) {
  const pz = useMemo(() => mustParseHelp(grid), [grid]);
  const later = useTimers();
  const [s, setS] = useState<HelpState>(pz.start);
  /** The slime only leaves its square to eat a friend; then the move comes back. */
  const [slimeAt, setSlimeAt] = useState(pz.slime);
  const [picked, setPicked] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [act, setAct] = useState<Act>('none');
  const [zap, setZap] = useState<{ beams: Beam[]; friends: Friend[] } | null>(null);
  /** The friend a helper (or the slime) just took: it fades. */
  const [taken, setTaken] = useState<number | null>(null);
  /** The helper answering right now, and how. */
  const [answering, setAnswering] = useState<{ helper: number; how: 'take' | 'block' } | null>(null);
  /** A helper a friend just landed on: it pops away from that square. */
  const [poof, setPoof] = useState<{ helper: number; at: number } | null>(null);
  const [copies, setCopies] = useState<Copy[]>([]);
  const [hidden, setHidden] = useState(false);
  const [won, setWon] = useState(false);
  const [showGo, setShowGo] = useState(false);
  const [hint, setHint] = useState<[number, number] | null>(null);
  const [idleKey, setIdleKey] = useState(0);
  const [tried, setTried] = useState(false);
  const [said, setSaid] = useState('');
  const layer = useRef<HTMLDivElement>(null);
  const pressed = useRef<number | null>(null);
  const hinted = useRef(false);

  const friends = liveFriends(pz, s);
  const mate = asMate(pz, s);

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
      const way = winningMoves(pz, s)[0];
      if (way) {
        hinted.current = true;
        setHint(way);
      }
    }, eagerHint && !tried ? EAGER_HINT_MS : HINT_MS);
    return () => window.clearTimeout(t);
  }, [won, busy, s, idleKey, eagerHint, tried, pz]);

  const touched = () => {
    wakeAudio();
    setHint(null);
    setIdleKey((n) => n + 1);
  };

  /** Back to the position before the kid's move: everyone slides home. */
  const undo = (to: HelpState) => {
    setS(to);
    setSlimeAt(pz.slime);
    setAct('none');
    setTaken(null);
    setAnswering(null);
    setPoof(null);
    setBusy(false);
    setSaid('');
    sfx.rewind();
  };

  const win = (after: HelpState) => {
    const fr = liveFriends(pz, after);
    const list = beamsOf(asMate(pz, after), fr);
    setZap({ beams: list, friends: fr });
    setAct('zap');
    onWin?.(!hinted.current);
    list.slice(0, 10).forEach((_, i) => later(() => sfx.zap(i), i * BEAM_STAGGER_MS + 60));
    const land = list.length * BEAM_STAGGER_MS + BEAM_DRAW_MS;
    later(() => setAct('hit'), land);
    later(() => {
      setAct('pop');
      sfx.splat();
      setSaid('Checkmate! No helper can save it, and the slime pops.');
    }, land + 650);
    later(() => {
      setWon(true);
      sfx.win();
    }, land + 1150);
    later(() => setShowGo(true), land + 2350);
  };

  const move = (i: number, to: number) => {
    const before = s;
    const after = moveFriend(pz, s, i, to);
    const bit = s.helpers.indexOf(to);
    setPicked(null);
    setHint(null);
    setTried(true);
    setS(after);
    setBusy(true);
    sfx.hop(pz.kinds[i]);
    if (bit >= 0) {
      setPoof({ helper: bit, at: to });
      later(() => sfx.shoo(), SLIDE_MS - 80);
    }
    const a = answerTo(pz, after, i);
    const t0 = SLIDE_MS + THINK_MS;
    const helperTo = (helper: number, sq: number): HelpState => ({ ...after, helpers: after.helpers.map((at, h) => (h === helper ? sq : at)) });
    switch (a.kind) {
      case 'mate':
        later(() => win(after), SLIDE_MS + 150);
        return;
      case 'take':
        // The helper hops onto the friend; the friend goes home.
        later(() => {
          setAnswering({ helper: a.helper, how: 'take' });
          setS(helperTo(a.helper, a.to));
          sfx.hop(pz.helpers[a.helper]);
          setSaid('A helper takes that friend.');
        }, t0);
        later(() => { setTaken(a.friend); sfx.shoo(); }, t0 + SLIDE_MS - 60);
        later(() => undo(before), t0 + SLIDE_MS + UNDO_MS);
        return;
      case 'block':
        later(() => {
          setAnswering({ helper: a.helper, how: 'block' });
          setS(helperTo(a.helper, a.to));
          sfx.hop(pz.helpers[a.helper]);
          setSaid('A helper steps in the way of the magic.');
        }, t0);
        later(() => sfx.boing(), t0 + SLIDE_MS);
        later(() => undo(before), t0 + SLIDE_MS + UNDO_MS);
        return;
      case 'eat':
        later(() => {
          setSlimeAt(after.friends[a.friend]);
          setAct('eat');
          sfx.gobble();
          setSaid('The slime eats a friend nobody protects.');
        }, t0);
        later(() => setTaken(a.friend), t0 + SLIDE_MS - 60);
        later(() => undo(before), t0 + SLIDE_MS + UNDO_MS);
        return;
      case 'steps': {
        // A copy on every square it could step to, tongues out; then they slide back.
        const hold = (a.squares.length - 1) * COPY_STAGGER_MS + COPY_OOZE_MS + COPY_HOLD_MS;
        later(() => {
          setHidden(true);
          setCopies(a.squares.map((at, n) => ({ id: at, at, n, look: 'fresh' })));
          a.squares.forEach((_, n) => later(() => sfx.cover(n), n * COPY_STAGGER_MS + 120));
          setSaid('The slime has a square to step to.');
        }, t0);
        later(() => {
          setCopies((cs) => cs.map((c) => ({ ...c, look: 'nyah' })));
          sfx.raspberry();
        }, t0 + hold);
        later(() => setCopies((cs) => cs.map((c) => ({ ...c, at: pz.slime, look: 'gone' }))), t0 + hold + TONGUE_MS);
        later(() => {
          setCopies([]);
          setHidden(false);
          undo(before);
        }, t0 + hold + TONGUE_MS + SLIDE_MS);
        return;
      }
      default:
        later(() => {
          setAct('dodge');
          sfx.nudge();
          setSaid('The slime is not hit.');
        }, SLIDE_MS + 120);
        later(() => undo(before), SLIDE_MS + 120 + DODGE_MS);
    }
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
    setSlimeAt(pz.slime);
    setPicked(null);
    setAct('none');
    setZap(null);
    setTaken(null);
    setAnswering(null);
    setPoof(null);
    setCopies([]);
    setHidden(false);
    setWon(false);
    setShowGo(false);
    setBusy(false);
    setHint(null);
    setSaid('');
    sfx.rewind();
  };

  const contrast = highContrast() ? HIGH_CONTRAST : null;
  const dots = picked !== null && !busy ? friendMoves(pz, s, picked) : [];
  const movers = busy || won ? [] : pz.kinds.flatMap((_, i) => (friendMoves(pz, s, i).length > 0 ? [i] : []));
  const cueOf = (i: number) => (movers.length < 2 || !movers.includes(i) || picked === i ? null : picked === null ? 'call' : 'faint');
  // The friends' magic on the slime's squares, faint, as in the chase. It stays up while a helper
  // blocks, so the line can be seen stopping at the helper.
  const standing = (!busy || answering?.how === 'block') && !won ? beamsOf(mate, friends) : [];
  const standingSparks = [...new Set(standing.map((b) => b.to))];
  const hit = standing.some((b) => b.to === pz.slime);
  let mood: SlimeMood = hit ? 'scared' : 'idle';
  if (act === 'eat' || act === 'dodge' || answering) mood = 'smug';
  if (act === 'zap') mood = 'scared';
  if (act === 'hit') mood = 'hit';
  const slimeAnim = hidden ? 'split-away' : act === 'hit' ? 'flinch' : act === 'eat' || act === 'dodge' ? 'dance' : 'bob';
  const hits = zap ? [...new Set(zap.beams.map((b) => b.to))] : [];
  const blockAt = answering?.how === 'block' ? s.helpers[answering.helper] : null;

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
                      '--dx': `${((pz.slime % pz.cols) - (c.id % pz.cols)) * 100}%`,
                      '--dy': `${(Math.floor(pz.slime / pz.cols) - Math.floor(c.id / pz.cols)) * 100}%`,
                      animationDelay: `${c.n * COPY_STAGGER_MS}ms`,
                    } as CSSProperties}
                  >
                    <SlimeArt mood={c.look === 'nyah' ? 'nyah' : 'scared'} className="fill" />
                  </div>
                </div>
              </div>
            ))}

            {act !== 'pop' && !won && (
              <div className={`friend chase-piece ${act === 'eat' ? 'on-top' : ''}`} style={cellStyle(slimeAt)}>
                <div key={`s-${act}-${slimeAnim}`} className={`friend-body ${slimeAnim}`}>
                  <SlimeArt mood={mood} className="fill" />
                </div>
              </div>
            )}
            {act === 'pop' && (
              <div className="friend" style={cellStyle(pz.slime)}>
                {Array.from({ length: 10 }, (_, i) => {
                  const a = (i / 10) * Math.PI * 2;
                  return <span key={i} className="splat-drop" style={{ '--dx': `${Math.cos(a) * 120}%`, '--dy': `${Math.sin(a) * 120}%` } as CSSProperties} />;
                })}
                <Sparkle className="fill splat-star" />
              </div>
            )}

            {pz.kinds.map((kind, i) => {
              if (s.friends[i] === GONE) return null;
              const cue = cueOf(i);
              const delay = cue === 'call' ? `${Math.round((movers.indexOf(i) * 2000) / movers.length)}ms` : undefined;
              return (
                <div key={`f${i}`} className={`friend chase-piece ${taken === i ? 'slimed' : ''}`} style={cellStyle(s.friends[i])}>
                  {cue && <div className={`friend-glow ${cue}`} style={{ background: PALETTE[kind].fill, animationDelay: delay }} />}
                  <div
                    className={`friend-body ${won ? 'dance' : picked === i ? 'bob chase-picked' : cue === 'call' ? 'pickme' : ''}`}
                    style={{ animationDelay: delay }}
                  >
                    <FriendArt kind={kind} mood={won ? 'wow' : 'happy'} className="fill" />
                  </div>
                </div>
              );
            })}

            {pz.helpers.map((kind, h) => {
              if (s.helpers[h] === GONE) return null;
              const mine = answering?.helper === h;
              return (
                <div key={`g${h}`} className={`friend chase-piece slime-helper ${mine ? 'on-top' : ''}`} style={cellStyle(s.helpers[h])}>
                  <div key={mine ? 'ans' : 'idle'} className={`friend-body ${mine ? 'poke' : ''}`}>
                    <FriendArt kind={kind} colors={GRUMPY} className="fill" />
                  </div>
                </div>
              );
            })}
            {poof && (
              <div key={`poof${poof.helper}`} className="friend slime-helper helper-poof" style={{ ...cellStyle(poof.at), animationDelay: `${SLIDE_MS - 120}ms`, animationDuration: `${POOF_MS}ms` }}>
                <div className="friend-body">
                  <FriendArt kind={pz.helpers[poof.helper]} colors={GRUMPY} className="fill" />
                </div>
              </div>
            )}

            {dots.map((pos) => (
              <div key={`d${pos}`} className="hop-spot" style={cellStyle(pos)}>
                <div
                  className={s.helpers.includes(pos) ? 'hop-ring' : 'hop-dot'}
                  style={{ '--dot': PALETTE[pz.kinds[picked!]].fill, '--dot-dark': PALETTE[pz.kinds[picked!]].dark } as CSSProperties}
                />
              </div>
            ))}

            {/* The blocking helper's bubble, over everyone. */}
            {blockAt !== null && blockAt !== GONE && (
              <div key={`sh${blockAt}`} className="shield" style={{ ...cellStyle(blockAt), '--sh': GRUMPY.dark, '--shf': GRUMPY.fill } as CSSProperties}>
                <div className="shield-bubble" />
              </div>
            )}

            {(act === 'hit' || act === 'pop') && hits.map((pos) => (
              <div key={`h${pos}`} className={`hit-spark ${pos === pz.slime ? 'on-slime' : ''}`} style={cellStyle(pos)}>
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
