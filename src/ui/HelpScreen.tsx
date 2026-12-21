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
//
// `two` (#/lab/help2): two moves. After the kid's first move the slime's side
// takes a real turn (the slime steps, or a helper moves), and the second move
// must be checkmate. When the slime's side has several answers they all show
// at once, faint (a slime copy on a square it could step to, a ghost helper
// where a helper could go), and then come true one at a time: the kid pops the
// slime after each, and the board goes back to just after the first move for
// the next one. A first move that leaves an answer with no finish plays that
// answer, the slime sticks its tongue out, and everything comes back.
//
// `real` (#/lab/help/N/real): the same puzzle as a chess book would print it,
// on the wooden board. The friends are the white pieces, the helpers the black
// ones, and the slime is the black king; all of them kept their eyes
// (RealPiece.tsx). A checkmated king does not pop: it tips over.

import { useEffect, useMemo, useRef, useState, type CSSProperties, type PointerEvent as ReactPointerEvent, type ReactNode } from 'react';
import {
  GONE, answerTo, asMate, branches, catchesAll, friendMoves, liveFriends, moveFriend, mustParseHelp, slimeHit,
  twoMovePlans, winningMoves, type Branch, type HelpPuzzle, type HelpState,
} from '../core/helpers.ts';
import { beams as beamsOf } from '../core/mate.ts';
import type { Beam } from '../core/mate.ts';
import type { Friend } from '../core/types.ts';
import { HIGH_CONTRAST, WOOD } from '../content/looks.ts';
import { AgainIcon, FriendArt, GoIcon, GRUMPY, HandIcon, HomeIcon, PALETTE, RockArt } from './art.tsx';
import { Confetti } from './Confetti.tsx';
import { ForkSign, RoadSign } from './ForkSign.tsx';
import { RealPiece } from './RealPiece.tsx';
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
/** Two moves: how long the slime side's answer takes to play before the kid's turn. */
const REPLY_MS = SLIDE_MS + 650;
/** Two moves: the beat between one answer popped and the next one starting. */
const NEXT_MS = 500;

type Act = 'none' | 'eat' | 'zap' | 'hit' | 'pop' | 'dodge' | 'nyah';

interface Copy {
  id: number;
  at: number;
  n: number;
  look: 'fresh' | 'nyah' | 'gone';
}

/** Two moves: an answer the slime's side could make, shown faint until its turn. */
interface Ghost {
  n: number;
  at: number;
  /** The helper that would move there, or -1 for a copy of the slime. */
  helper: number;
  look: 'fresh' | 'wait';
}

/** Two moves, after a right first move: the answers, and which one is on the board. */
interface Stage {
  /** The board after the first move, before any answer. */
  base: HelpState;
  list: Branch[];
  cur: number;
}

/** Where a wrong move goes back to. */
interface Spot {
  home: number;
  s: HelpState;
}

export function HelpScreen({ grid, sky, two, real, eagerHint, top, onWin, onNext, onHome }: {
  grid: readonly string[];
  sky: string;
  two?: boolean;
  real?: boolean;
  eagerHint?: boolean;
  top?: ReactNode;
  onWin?: (own: boolean) => void;
  onNext?: () => void;
  onHome: () => void;
}) {
  const pz0 = useMemo(() => mustParseHelp(grid), [grid]);
  const later = useTimers();
  /** The slime's square. It only changes in two-move puzzles, when the slime's answer is a step. */
  const [home, setHome] = useState(pz0.slime);
  const pz: HelpPuzzle = useMemo(() => (home === pz0.slime ? pz0 : { ...pz0, slime: home }), [pz0, home]);
  const [s, setS] = useState<HelpState>(pz0.start);
  /** Where the slime is drawn: off its square only while it eats a friend and the move comes back. */
  const [slimeAt, setSlimeAt] = useState(pz0.slime);
  const [stage, setStage] = useState<Stage | null>(null);
  const [ghosts, setGhosts] = useState<Ghost[]>([]);
  const [picked, setPicked] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [act, setAct] = useState<Act>('none');
  const [zap, setZap] = useState<{ beams: Beam[]; friends: Friend[] } | null>(null);
  /** The friend a helper (or the slime) just took: it fades. */
  const [taken, setTaken] = useState<number | null>(null);
  /** The helper answering right now, and how. */
  const [answering, setAnswering] = useState<{ helper: number; how: 'take' | 'block' | 'move' } | null>(null);
  /** A helper a friend just landed on: it pops away from that square. */
  const [poof, setPoof] = useState<{ helper: number; at: number } | null>(null);
  const [copies, setCopies] = useState<Copy[]>([]);
  const [hidden, setHidden] = useState(false);
  const [won, setWon] = useState(false);
  const [showGo, setShowGo] = useState(false);
  const [hint, setHint] = useState<[number, number] | null>(null);
  const [idleKey, setIdleKey] = useState(0);
  const [tried, setTried] = useState(false);
  const [said, setSaidPlain] = useState('');
  const setSaid = (text: string) => setSaidPlain(real ? text.replace(/[Tt]he slime's side/g, 'Black').replace(/slime/g, 'black king').replace(/helper/g, 'black piece').replace(/pops/g, 'tips over').replace(/[Pp]op /g, 'Checkmate ') : text);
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
      const way = (two && !stage ? twoMovePlans(pz, s) : winningMoves(pz, s))[0];
      if (way) {
        hinted.current = true;
        setHint(way);
      }
    }, eagerHint && !tried ? EAGER_HINT_MS : HINT_MS);
    return () => window.clearTimeout(t);
  }, [won, busy, s, idleKey, eagerHint, tried, pz, two, stage]);

  const touched = () => {
    wakeAudio();
    setHint(null);
    setIdleKey((n) => n + 1);
  };

  /** Back to the position before the kid's move: everyone slides home. */
  const undo = (to: Spot) => {
    setS(to.s);
    setHome(to.home);
    setSlimeAt(to.home);
    setAct('none');
    setTaken(null);
    setAnswering(null);
    setPoof(null);
    setBusy(false);
    setSaid('');
    sfx.rewind();
  };

  /** Two moves: one answer of the slime's side comes true on the board. `from` is the board before it. */
  const playReply = (b: Branch, from: HelpState) => {
    const r = b.reply;
    if (r.kind === 'step') {
      setHome(r.to);
      setSlimeAt(r.to);
      if (r.eats >= 0) {
        setAct('eat');
        sfx.gobble();
        later(() => setTaken(r.eats), SLIDE_MS - 60);
        setSaid('The slime eats a friend.');
      } else {
        sfx.cover(0);
        setSaid('The slime steps aside.');
      }
      return;
    }
    const how = r.takes >= 0 ? 'take' : slimeHit(pz0, from) ? 'block' : 'move';
    setAnswering({ helper: r.helper, how });
    setS({ ...from, helpers: from.helpers.map((at, h) => (h === r.helper ? r.to : at)) });
    sfx.hop(pz0.helpers[r.helper]);
    if (r.takes >= 0) later(() => { setTaken(r.takes); sfx.shoo(); }, SLIDE_MS - 60);
    else if (how === 'block') later(() => sfx.boing(), SLIDE_MS);
    setSaid(how === 'take' ? 'A helper takes a friend.' : how === 'block' ? 'A helper steps in the way.' : 'A helper moves.');
  };

  /** Two moves: answer `st.cur` comes true, and then it is the kid's turn again. */
  const begin = (st: Stage) => {
    const b = st.list[st.cur];
    setStage(st);
    setGhosts((gs) => gs.filter((g) => g.n !== st.cur).map((g) => ({ ...g, look: 'wait' })));
    playReply(b, st.base);
    later(() => {
      setS(b.s);
      setTaken(null);
      setAnswering(null);
      setAct('none');
      setBusy(false);
      setIdleKey((n) => n + 1);
    }, REPLY_MS);
  };

  /** Two moves: the first move. Right when every answer of the slime's side has a finish. */
  const firstMove = (after: HelpState, back: Spot) => {
    const list = branches(pz, after);
    const t0 = SLIDE_MS + THINK_MS;
    if (list.length === 0) {
      if (slimeHit(pz, after)) {
        later(() => win(after), SLIDE_MS + 150);
        return;
      }
      // Nobody on the slime's side may move at all, and it is not hit: no win here.
      later(() => { setAct('dodge'); sfx.nudge(); setSaid('The slime is not hit, and nothing of its side can move.'); }, SLIDE_MS + 120);
      later(() => undo(back), SLIDE_MS + 120 + DODGE_MS);
      return;
    }
    if (!catchesAll(list)) {
      // The answer that gets away, the most telling kind first: a helper takes, the slime eats, a helper moves, the slime steps.
      const rank = (b: Branch) => (b.reply.kind === 'helper' ? (b.reply.takes >= 0 ? 0 : 2) : b.reply.eats >= 0 ? 1 : 3);
      const away = list.filter((b) => b.wins.length === 0).sort((a, b) => rank(a) - rank(b))[0];
      later(() => playReply(away, after), t0);
      later(() => {
        setAct('nyah');
        sfx.raspberry();
        setSaid('After that answer there is no checkmate. Try another first move.');
      }, t0 + REPLY_MS);
      later(() => undo(back), t0 + REPLY_MS + TONGUE_MS);
      return;
    }
    const st: Stage = { base: after, list, cur: 0 };
    if (list.length === 1) {
      later(() => begin(st), t0);
      return;
    }
    // Several answers: all of them show, faint, before the first comes true.
    const hold = (list.length - 1) * COPY_STAGGER_MS + COPY_OOZE_MS + COPY_HOLD_MS + 350;
    later(() => {
      setGhosts(list.map((b, n) => ({ n, at: b.reply.to, helper: b.reply.kind === 'helper' ? b.reply.helper : -1, look: 'fresh' })));
      list.forEach((_, n) => later(() => sfx.cover(n), n * COPY_STAGGER_MS + 120));
      setSaid(`The slime's side has ${list.length} answers. Pop the slime after each one.`);
    }, t0);
    later(() => begin(st), t0 + hold);
  };

  const win = (after: HelpState) => {
    const fr = liveFriends(pz, after);
    const list = beamsOf(asMate(pz, after), fr);
    setZap({ beams: list, friends: fr });
    setAct('zap');
    list.slice(0, 10).forEach((_, i) => later(() => sfx.zap(i), i * BEAM_STAGGER_MS + 60));
    const land = list.length * BEAM_STAGGER_MS + BEAM_DRAW_MS;
    later(() => setAct('hit'), land);
    later(() => {
      setAct('pop');
      sfx.splat();
      setSaid('Checkmate! No helper can save it, and the slime pops.');
    }, land + 650);
    if (stage && stage.cur + 1 < stage.list.length) {
      // Popped after this answer; back to just after the first move for the next one.
      const next: Stage = { ...stage, cur: stage.cur + 1 };
      later(() => {
        setZap(null);
        setAct('none');
        // The signs move on in the same beat, so the flag just planted never blinks away.
        setStage(next);
        setPoof(null);
        setS(stage.base);
        setHome(pz0.slime);
        setSlimeAt(pz0.slime);
        sfx.rewind();
      }, land + 1350);
      later(() => begin(next), land + 1350 + NEXT_MS);
      return;
    }
    onWin?.(!hinted.current);
    later(() => {
      setGhosts([]);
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
    const back: Spot = { home, s: before };
    if (two && !stage) {
      firstMove(after, back);
      return;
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
        later(() => undo(back), t0 + SLIDE_MS + UNDO_MS);
        return;
      case 'block':
        later(() => {
          setAnswering({ helper: a.helper, how: 'block' });
          setS(helperTo(a.helper, a.to));
          sfx.hop(pz.helpers[a.helper]);
          setSaid('A helper steps in the way of the magic.');
        }, t0);
        later(() => sfx.boing(), t0 + SLIDE_MS);
        later(() => undo(back), t0 + SLIDE_MS + UNDO_MS);
        return;
      case 'eat':
        later(() => {
          setSlimeAt(after.friends[a.friend]);
          setAct('eat');
          sfx.gobble();
          setSaid('The slime eats a friend nobody protects.');
        }, t0);
        later(() => setTaken(a.friend), t0 + SLIDE_MS - 60);
        later(() => undo(back), t0 + SLIDE_MS + UNDO_MS);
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
          undo(back);
        }, t0 + hold + TONGUE_MS + SLIDE_MS);
        return;
      }
      default:
        later(() => {
          setAct('dodge');
          sfx.nudge();
          setSaid('The slime is not hit.');
        }, SLIDE_MS + 120);
        later(() => undo(back), SLIDE_MS + 120 + DODGE_MS);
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
    setS(pz0.start);
    setHome(pz0.slime);
    setSlimeAt(pz0.slime);
    setStage(null);
    setGhosts([]);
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
  // blocks, so the line can be seen stopping at the helper, and while the answers show (two moves),
  // so the hit they answer can be seen.
  const standing = (!busy || answering?.how === 'block' || (ghosts.length > 0 && act === 'none')) && !won ? beamsOf(mate, friends) : [];
  const standingSparks = [...new Set(standing.map((b) => b.to))];
  const hit = standing.some((b) => b.to === pz.slime);
  let mood: SlimeMood = hit ? 'scared' : 'idle';
  if (act === 'eat' || act === 'dodge' || answering) mood = 'smug';
  if (act === 'zap') mood = 'scared';
  if (act === 'hit') mood = 'hit';
  if (act === 'nyah') mood = 'nyah';
  /** The real look: a checkmated king tips over and stays down. */
  const fallen = !!real && (act === 'pop' || won);
  const slimeAnim = fallen ? 'king-down' : hidden ? 'split-away' : act === 'hit' ? 'flinch' : act === 'nyah' ? 'nyah' : act === 'eat' || act === 'dodge' ? 'dance' : 'bob';
  const light = contrast?.light ?? (real ? WOOD.light : LIGHT);
  const dark = contrast?.dark ?? (real ? WOOD.dark : DARK);
  const rim = contrast ?? (real ? WOOD : null);
  const slimeArt = (m: SlimeMood) => (real ? <RealPiece side="black" kind="king" slime mood={m} className="fill" /> : <SlimeArt mood={m} className="fill" />);
  const helperArt = (h: number) => (real ? <RealPiece side="black" kind={pz.helpers[h]} className="fill" /> : <FriendArt kind={pz.helpers[h]} colors={GRUMPY} className="fill" />);
  const hits = zap ? [...new Set(zap.beams.map((b) => b.to))] : [];
  const blockAt = answering?.how === 'block' ? s.helpers[answering.helper] : null;
  // Two moves with several answers: the crossroads at the bottom says which path this is.
  const paths = stage ? stage.list.length : ghosts.length;
  const pathsDone = !stage ? 0 : won ? paths : stage.cur + (act === 'pop' ? 1 : 0);
  // Two moves: the road beside it says which move this is. It starts over for each answer.
  const movesDone = won || act === 'pop' ? 2 : stage || ghosts.length > 0 ? 1 : 0;

  return (
    <div className={`screen play bedtime slime-lab chase ${real ? 'real-board' : ''}`} style={{ background: sky }}>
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
          style={{ '--rows': pz.rows, '--cols': pz.cols, ...(rim ? { '--rim': rim.rim, '--rim-dark': rim.rimDark } : {}) } as CSSProperties}
        >
          <div ref={layer} className="board-layer" onPointerDown={down} onPointerUp={up} onContextMenu={(e) => e.preventDefault()}>
            <div className="squares">
              {Array.from({ length: pz.rows * pz.cols }, (_, pos) => {
                const r = Math.floor(pos / pz.cols);
                const c = pos % pz.cols;
                return (
                  <div key={pos} className="square" style={{ ...cellStyle(pos), background: (r + c) % 2 ? dark : light }}>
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
                    {slimeArt(c.look === 'nyah' ? 'nyah' : 'scared')}
                  </div>
                </div>
              </div>
            ))}

            {/* Two moves: the answers still to come, faint. */}
            {ghosts.map((g) => (
              <div key={`gh${g.n}`} className={`friend chase-piece chase-copy answer-ghost ${g.look}`} style={cellStyle(g.at)}>
                <div className="friend-body">
                  <div
                    className="ooze"
                    style={{
                      '--dx': `${(((g.helper < 0 ? pz0.slime : stage?.base.helpers[g.helper] ?? s.helpers[g.helper]) % pz.cols) - (g.at % pz.cols)) * 100}%`,
                      '--dy': `${(Math.floor((g.helper < 0 ? pz0.slime : stage?.base.helpers[g.helper] ?? s.helpers[g.helper]) / pz.cols) - Math.floor(g.at / pz.cols)) * 100}%`,
                      animationDelay: `${g.n * COPY_STAGGER_MS}ms`,
                    } as CSSProperties}
                  >
                    {g.helper < 0 ? slimeArt('scared') : helperArt(g.helper)}
                  </div>
                </div>
              </div>
            ))}

            {(fallen || (act !== 'pop' && !won)) && (
              <div className={`friend chase-piece ${act === 'eat' ? 'on-top' : ''}`} style={cellStyle(slimeAt)}>
                <div
                  key={fallen ? 'fallen' : `s-${act}-${slimeAnim}`}
                  className={`friend-body ${slimeAnim}`}
                  // It falls toward the middle of the board, never off the edge.
                  style={fallen ? ({ '--fall': pz.slime % pz.cols > (pz.cols - 1) / 2 ? -1 : 1 } as CSSProperties) : undefined}
                >
                  {slimeArt(fallen ? 'hit' : mood)}
                </div>
              </div>
            )}
            {act === 'pop' && !real && (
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
                    {real
                      ? <RealPiece side="white" kind={kind} mood={won ? 'wow' : 'happy'} className="fill" />
                      : <FriendArt kind={kind} mood={won ? 'wow' : 'happy'} className="fill" />}
                  </div>
                </div>
              );
            })}

            {pz.helpers.map((_, h) => {
              if (s.helpers[h] === GONE) return null;
              const mine = answering?.helper === h;
              return (
                <div key={`g${h}`} className={`friend chase-piece slime-helper ${mine ? 'on-top' : ''}`} style={cellStyle(s.helpers[h])}>
                  <div key={mine ? 'ans' : 'idle'} className={`friend-body ${mine ? 'poke' : ''}`}>
                    {helperArt(h)}
                  </div>
                </div>
              );
            })}
            {poof && (
              <div key={`poof${poof.helper}`} className="friend slime-helper helper-poof" style={{ ...cellStyle(poof.at), animationDelay: `${SLIDE_MS - 120}ms`, animationDuration: `${POOF_MS}ms` }}>
                <div className="friend-body">
                  {helperArt(poof.helper)}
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

            {(act === 'hit' || act === 'pop') && hits.filter((pos) => !(fallen && pos === pz.slime)).map((pos) => (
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
        {!showGo && two && (
          <div className="signs">
            <RoadSign count={2} done={movesDone} />
            {paths > 1 && <ForkSign count={paths} cur={stage ? stage.cur : -1} done={pathsDone} />}
          </div>
        )}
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
