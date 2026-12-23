// One puzzle, played: the screen for each kind of `Play` (src/content/roads.ts).
// Every way into a puzzle comes through here, a clearing on a road (Trail.tsx)
// and the older pickers alike (App.tsx), so a puzzle is the same puzzle from
// both. The caller says what sits in the top bar, what a win saves, and where
// "next" and "home" lead.
//
// A new kind of puzzle is a new `Play` and a new case here: the switch ends in
// a check that no kind is left over, so the build stops until it has its screen.

import { useMemo, type ReactNode } from 'react';
import { BEDTIME_LEVELS, BEDTIME_SKY } from '../content/bedtime.ts';
import { BOSS_LEVELS } from '../content/bosses.ts';
import { CATCH_LEVELS, CATCH_SKY } from '../content/catch.ts';
import { HELP_LEVELS, HELP_SKY, REAL_SKY } from '../content/helpers.ts';
import { HELP2_LEVELS, HELP2_SKY } from '../content/helpers2.ts';
import { COUNT_TREATS, HOPCOUNT_LEVELS, HOPCOUNT_SKY } from '../content/hopcount.ts';
import { firstBoard } from '../content/looks.ts';
import type { Play } from '../content/roads.ts';
import { SETUP_LEVELS, SETUP_SKY } from '../content/setup.ts';
import { WORLDS } from '../content/worlds.ts';
import { firstLesson } from '../core/lesson.ts';
import type { Progress } from '../core/progress.ts';
import { mustParse } from '../core/puzzle.ts';
import { ChaseScreen } from './ChaseScreen.tsx';
import { HelpScreen } from './HelpScreen.tsx';
import { PlayScreen } from './PlayScreen.tsx';
import { SetupScreen } from './SetupScreen.tsx';
import { SlimeScreen } from './SlimeScreen.tsx';
import { SNEAK_MODES } from './sneakModes.tsx';
import { TiptoeScreen } from './TiptoeScreen.tsx';

interface Around {
  /** What sits in the top bar: the star of this puzzle, or a row of them. */
  top: ReactNode;
  /** The puzzle was finished; `own` says no hint hand showed during that try. */
  win: (own: boolean) => void;
  next: () => void;
  home: () => void;
}

function WorldPuzzle({ wi, li, progress, top, win, next, home }: Around & { wi: number; li: number; progress: Progress }) {
  const world = WORLDS[wi];
  const level = world.levels[li];
  const puzzle = useMemo(() => mustParse(level.grid), [level]);
  return (
    <PlayScreen
      puzzle={puzzle}
      treat={world.treat}
      sky={world.sky}
      board={firstBoard(world.id, li, world.levels.length)}
      replay={progress.done.includes(level.id)}
      eagerHint={li === 0}
      lesson={firstLesson(progress, wi, li)}
      dots={top}
      onWin={win}
      onNext={next}
      onHome={home}
    />
  );
}

function CountPuzzle({ li, top, win, next, home }: Around & { li: number }) {
  const level = HOPCOUNT_LEVELS[li];
  const puzzle = useMemo(() => mustParse(level.grid), [level]);
  return (
    <PlayScreen
      puzzle={puzzle}
      treat={COUNT_TREATS[li % COUNT_TREATS.length]}
      sky={HOPCOUNT_SKY}
      count
      dots={top}
      onWin={win}
      onNext={next}
      onHome={home}
    />
  );
}

/** Give it a `key` that changes with the puzzle, so each one starts fresh. */
export function PlayStop({ play, progress, ...around }: Around & { play: Play; progress: Progress }) {
  const { top, win, next, home } = around;
  switch (play.kind) {
    case 'world':
      return <WorldPuzzle wi={play.wi} li={play.li} progress={progress} {...around} />;
    case 'count':
      return <CountPuzzle li={play.li} {...around} />;
    case 'sneak': {
      const mode = SNEAK_MODES[play.mode];
      const level = mode.levels[play.li];
      return <TiptoeScreen grid={level.grid} rules={mode.rules(level)} sky={mode.sky} peek="never" top={top} onWin={win} onNext={next} onHome={home} />;
    }
    case 'bed': {
      const level = BEDTIME_LEVELS[play.li];
      return (
        <SlimeScreen
          grid={level.grid}
          tray={level.tray}
          queenChecks={level.queenChecks}
          sky={BEDTIME_SKY}
          variant="beams"
          eagerHint={BEDTIME_LEVELS.findIndex((l) => l.set === level.set) === play.li}
          top={top}
          onWin={win}
          onNext={next}
          onHome={home}
        />
      );
    }
    case 'boss': {
      const level = BOSS_LEVELS[play.li];
      return <SlimeScreen grid={level.grid} tray={level.tray} sky={WORLDS[play.li].sky} variant="beams" boss top={top} onWin={win} onNext={next} onHome={home} />;
    }
    case 'catch': {
      const level = CATCH_LEVELS[play.li];
      return <ChaseScreen grid={level.grid} sky={CATCH_SKY} catchEach eagerHint={play.li === 0} top={top} onWin={win} onNext={next} onHome={home} />;
    }
    case 'help': {
      const level = (play.two ? HELP2_LEVELS : HELP_LEVELS)[play.li];
      return (
        <HelpScreen
          grid={level.grid}
          sky={play.real ? REAL_SKY : play.two ? HELP2_SKY : HELP_SKY}
          two={play.two}
          real={play.real}
          eagerHint={play.li === 0}
          top={top}
          onWin={win}
          onNext={next}
          onHome={home}
        />
      );
    }
    case 'setup': {
      const level = SETUP_LEVELS[play.li];
      // The set-up screen does not say whether its hint showed: a win counts as the kid's own.
      return <SetupScreen level={level} seed={play.li + 1} ghosts sky={SETUP_SKY} eagerHint={play.li === 0} top={top} onWin={() => win(true)} onNext={next} onHome={home} />;
    }
    default: {
      const left: never = play;
      return left;
    }
  }
}
