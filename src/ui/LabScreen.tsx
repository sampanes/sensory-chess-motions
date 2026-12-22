// The lab: prototypes of new game ideas, one link away (#/lab), never on the
// kid home screen. A thin grown-up strip in the top bar switches prototypes,
// puzzles and variants, so trying an idea needs no setup at all.
//
// Now in the lab:
//   crossing  (#/lab)        cross with a team. Variants: home spots that say whether
//                            the picked friend can ever land there, the same plus
//                            footprints (how many hops it needs alone), or plain.
//   set up    (#/lab/setup)  put every friend on its starting square of a real board.
//                            Variants: ghosts on the squares to fill, or copy the far side.
//   slime     (#/lab/slime)  the bedtime puzzles with a slime instead of the grumpy king,
//                            explained with magic beams, oozing and a tongue, no words.
//                            Variants: glow (squares light while a friend is held) or beams.
//                            Beams graduated into Bedtime itself (2026-11-24); glow stays here.
//   chase     (#/lab/chase)  the slime moves now: move king and queen (or rooks) one at a
//                            time and corner it, a real endgame (src/core/chase.ts). Friends
//                            munch the slime's snacks (captures) on the way.
//                            Variants: split (a copy of the slime oozes onto every square it
//                            could step to, a count of the ways out, then they slide into the
//                            one it picks) or plain.
//   catch     (#/lab/catch)  two-move chase puzzles where the copies stay: the slime splits
//                            and each copy is caught on its own board, one move each.
//   helpers   (#/lab/help)   the slime has gray helpers of its own: one move to pop it, but a
//                            helper may take the friend or step in the way (src/core/helpers.ts).
//                            Both helpers labs have a "real" variant: the same puzzle as real chess
//                            pieces with eyes on a wooden board, the slime as the black king.
//   helpers 2 (#/lab/help2)  the same in two moves: the slime's side takes a real turn in between,
//                            and every answer it has needs a finish (src/content/helpers2.ts).
//   boss      (#/lab/boss)   a slime boss with a crown for each friend world: a bedtime
//                            puzzle only that world's friend can finish.
//   count     (#/lab/count)  treat puzzles for a bigger kid: one footprint per hop of the
//                            quickest way and no more, on boards where grabbing the nearest
//                            treat every time always runs out (src/core/budget.ts).
// (Tiptoe puzzles and the pawn walk graduated to their own home bubbles.)

import { BEDTIME_LEVELS, BEDTIME_SKY } from '../content/bedtime.ts';
import { BOSS_LEVELS } from '../content/bosses.ts';
import { CATCH_LEVELS, CATCH_SKY } from '../content/catch.ts';
import { CHASE_LEVELS, CHASE_SKY } from '../content/chase.ts';
import { HELP_LEVELS, HELP_SKY } from '../content/helpers.ts';
import { HELP2_LEVELS, HELP2_SKY } from '../content/helpers2.ts';
import { HOPCOUNT_LEVELS, HOPCOUNT_SKY } from '../content/hopcount.ts';
import { WORLDS, type TreatKind } from '../content/worlds.ts';
import { useMemo } from 'react';
import { mustParse } from '../core/puzzle.ts';
import { PlayScreen } from './PlayScreen.tsx';
import { ChaseScreen } from './ChaseScreen.tsx';
import { HelpScreen } from './HelpScreen.tsx';
import { CROSS_LEVELS } from '../content/crossing.ts';
import { SETUP_LEVELS, SETUP_SKY } from '../content/setup.ts';
import { CrossScreen } from './CrossScreen.tsx';
import { SetupScreen } from './SetupScreen.tsx';
import { SlimeScreen, type SlimeVariant } from './SlimeScreen.tsx';

export type LabVariant = 'plain' | 'spots' | 'steps';
export type SetupVariant = 'ghosts' | 'copy';
export type ChaseVariant = 'split' | 'plain';
/** The helpers labs: the friends and the slime, or the same puzzle as real chess pieces on a wooden board. */
export type HelpVariant = 'friends' | 'real';

const VARIANTS: { id: LabVariant; label: string }[] = [
  { id: 'spots', label: 'spots' },
  { id: 'steps', label: 'steps' },
  { id: 'plain', label: 'plain' },
];

const SETUP_VARIANTS: { id: SetupVariant; label: string }[] = [
  { id: 'ghosts', label: 'ghosts' },
  { id: 'copy', label: 'copy' },
];

const HELP_VARIANTS: { id: HelpVariant; label: string }[] = [
  { id: 'friends', label: 'friends' },
  { id: 'real', label: 'real' },
];
/** The sky behind the wooden board. */
export const REAL_SKY = '#efe4d3';
const CHASE_VARIANTS: { id: ChaseVariant; label: string }[] = [
  { id: 'split', label: 'split' },
  { id: 'plain', label: 'plain' },
];

const SLIME_VARIANTS: { id: SlimeVariant; label: string }[] = [
  { id: 'glow', label: 'glow' },
  { id: 'beams', label: 'beams' },
];

export const LAB_LEVELS = CROSS_LEVELS;
export const LAB_SETUP_LEVELS = SETUP_LEVELS;
export const LAB_SLIME_LEVELS = BEDTIME_LEVELS;
export const LAB_CHASE_LEVELS = CHASE_LEVELS;
export const LAB_BOSS_LEVELS = BOSS_LEVELS;
export const LAB_CATCH_LEVELS = CATCH_LEVELS;
export const LAB_HELP_LEVELS = HELP_LEVELS;
export const LAB_HELP2_LEVELS = HELP2_LEVELS;
export const LAB_COUNT_LEVELS = HOPCOUNT_LEVELS;

export const COUNT_TREATS: readonly TreatKind[] = ['star', 'cupcake', 'apple', 'candy', 'cookie', 'berry', 'carrot'];

const home = () => window.location.assign(window.location.pathname);

/** The grown-up strip: which prototype, which puzzle, which variant. */
function Strip<V extends string>({ proto, li, n, variant, variants, go }: {
  proto: 'crossing' | 'setup' | 'slime' | 'chase' | 'catch' | 'help' | 'help2' | 'boss' | 'count';
  li: number;
  n: number;
  variant: V;
  variants: { id: V; label: string }[];
  go: (li: number, v: V) => void;
}) {
  return (
    <div className="lab-strip">
      <button className={proto === 'crossing' ? 'on' : ''} onClick={() => { window.location.hash = '#/lab'; }}>crossing</button>
      <button className={proto === 'setup' ? 'on' : ''} onClick={() => { window.location.hash = '#/lab/setup'; }}>set up</button>
      <button className={proto === 'slime' ? 'on' : ''} onClick={() => { window.location.hash = '#/lab/slime'; }}>slime</button>
      <button className={proto === 'chase' ? 'on' : ''} onClick={() => { window.location.hash = '#/lab/chase'; }}>chase</button>
      <button className={proto === 'catch' ? 'on' : ''} onClick={() => { window.location.hash = '#/lab/catch'; }}>catch</button>
      <button className={proto === 'help' ? 'on' : ''} onClick={() => { window.location.hash = '#/lab/help'; }}>helpers</button>
      <button className={proto === 'help2' ? 'on' : ''} onClick={() => { window.location.hash = '#/lab/help2'; }}>helpers 2</button>
      <button className={proto === 'boss' ? 'on' : ''} onClick={() => { window.location.hash = '#/lab/boss'; }}>boss</button>
      <button className={proto === 'count' ? 'on' : ''} onClick={() => { window.location.hash = '#/lab/count'; }}>count</button>
      <span className="lab-gap" />
      <button onClick={() => go((li + n - 1) % n, variant)} aria-label="Previous puzzle">&lt;</button>
      <span>{li + 1}/{n}</span>
      <button onClick={() => go((li + 1) % n, variant)} aria-label="Next puzzle">&gt;</button>
      <span className="lab-gap" />
      {variants.map((v) => (
        <button key={v.id} className={v.id === variant ? 'on' : ''} onClick={() => go(li, v.id)}>
          {v.label}
        </button>
      ))}
    </div>
  );
}

export function LabScreen({ li, variant, go }: { li: number; variant: LabVariant; go: (li: number, v: LabVariant) => void }) {
  const n = LAB_LEVELS.length;
  const level = LAB_LEVELS[li];
  return (
    <CrossScreen
      key={`${level.id}-${variant}`}
      grid={level.grid}
      spots={variant !== 'plain'}
      steps={variant === 'steps'}
      eagerHint={li === 0}
      top={<Strip proto="crossing" li={li} n={n} variant={variant} variants={VARIANTS} go={go} />}
      onNext={() => go((li + 1) % n, variant)}
      onHome={home}
    />
  );
}

export function LabSetupScreen({ li, variant, go }: { li: number; variant: SetupVariant; go: (li: number, v: SetupVariant) => void }) {
  const n = LAB_SETUP_LEVELS.length;
  const level = LAB_SETUP_LEVELS[li];
  return (
    <SetupScreen
      key={`${level.id}-${variant}`}
      level={level}
      seed={li + 1}
      ghosts={variant === 'ghosts'}
      sky={SETUP_SKY}
      eagerHint={li === 0}
      top={<Strip proto="setup" li={li} n={n} variant={variant} variants={SETUP_VARIANTS} go={go} />}
      onNext={() => go((li + 1) % n, variant)}
      onHome={home}
    />
  );
}

export function LabSlimeScreen({ li, variant, go }: { li: number; variant: SlimeVariant; go: (li: number, v: SlimeVariant) => void }) {
  const n = LAB_SLIME_LEVELS.length;
  const level = LAB_SLIME_LEVELS[li];
  return (
    <SlimeScreen
      key={`${level.id}-${variant}`}
      grid={level.grid}
      tray={level.tray}
      sky={BEDTIME_SKY}
      variant={variant}
      eagerHint={li === 0}
      top={<Strip proto="slime" li={li} n={n} variant={variant} variants={SLIME_VARIANTS} go={go} />}
      onNext={() => go((li + 1) % n, variant)}
      onHome={home}
    />
  );
}

export function LabChaseScreen({ li, variant, go }: { li: number; variant: ChaseVariant; go: (li: number, v: ChaseVariant) => void }) {
  const n = LAB_CHASE_LEVELS.length;
  const level = LAB_CHASE_LEVELS[li];
  return (
    <ChaseScreen
      key={`${level.id}-${variant}`}
      grid={level.grid}
      sky={CHASE_SKY}
      split={variant === 'split'}
      eagerHint={li === 0}
      top={<Strip proto="chase" li={li} n={n} variant={variant} variants={CHASE_VARIANTS} go={go} />}
      onNext={() => go((li + 1) % n, variant)}
      onHome={home}
    />
  );
}

export function LabCatchScreen({ li, go }: { li: number; go: (li: number) => void }) {
  const n = LAB_CATCH_LEVELS.length;
  const level = LAB_CATCH_LEVELS[li];
  return (
    <ChaseScreen
      key={level.id}
      grid={level.grid}
      sky={CATCH_SKY}
      catchEach
      eagerHint={li === 0}
      top={<Strip proto="catch" li={li} n={n} variant="" variants={[]} go={(l) => go(l)} />}
      onNext={() => go((li + 1) % n)}
      onHome={home}
    />
  );
}

export function LabBossScreen({ li, go }: { li: number; go: (li: number) => void }) {
  const n = LAB_BOSS_LEVELS.length;
  const level = LAB_BOSS_LEVELS[li];
  const sky = WORLDS.find((w) => w.id === level.world)?.sky ?? BEDTIME_SKY;
  return (
    <SlimeScreen
      key={level.id}
      grid={level.grid}
      tray={level.tray}
      sky={sky}
      variant="beams"
      boss
      top={<Strip proto="boss" li={li} n={n} variant="" variants={[]} go={(l) => go(l)} />}
      onNext={() => go((li + 1) % n)}
      onHome={home}
    />
  );
}

export function LabCountScreen({ li, go }: { li: number; go: (li: number) => void }) {
  const n = LAB_COUNT_LEVELS.length;
  const level = LAB_COUNT_LEVELS[li];
  const puzzle = useMemo(() => mustParse(level.grid), [level]);
  return (
    <PlayScreen
      key={level.id}
      puzzle={puzzle}
      treat={COUNT_TREATS[li % COUNT_TREATS.length]}
      sky={HOPCOUNT_SKY}
      count
      dots={<Strip proto="count" li={li} n={n} variant="" variants={[]} go={(l) => go(l)} />}
      onNext={() => go((li + 1) % n)}
      onHome={home}
    />
  );
}

export function LabHelpScreen({ li, variant, go }: { li: number; variant: HelpVariant; go: (li: number, v: HelpVariant) => void }) {
  const n = LAB_HELP_LEVELS.length;
  const level = LAB_HELP_LEVELS[li];
  return (
    <HelpScreen
      key={`${level.id}-${variant}`}
      grid={level.grid}
      sky={variant === 'real' ? REAL_SKY : HELP_SKY}
      real={variant === 'real'}
      eagerHint={li === 0}
      top={<Strip proto="help" li={li} n={n} variant={variant} variants={HELP_VARIANTS} go={go} />}
      onNext={() => go((li + 1) % n, variant)}
      onHome={home}
    />
  );
}

export function LabHelp2Screen({ li, variant, go }: { li: number; variant: HelpVariant; go: (li: number, v: HelpVariant) => void }) {
  const n = LAB_HELP2_LEVELS.length;
  const level = LAB_HELP2_LEVELS[li];
  return (
    <HelpScreen
      key={`${level.id}-${variant}`}
      grid={level.grid}
      sky={variant === 'real' ? REAL_SKY : HELP2_SKY}
      two
      real={variant === 'real'}
      eagerHint={li === 0}
      top={<Strip proto="help2" li={li} n={n} variant={variant} variants={HELP_VARIANTS} go={go} />}
      onNext={() => go((li + 1) % n, variant)}
      onHome={home}
    />
  );
}
