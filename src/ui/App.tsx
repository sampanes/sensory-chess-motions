// Screens are addressed by the URL hash so the phone's back button works:
//   #/              home: four doors and today's puzzle (Trail.tsx)
//   #/road/slime    the road behind a door: a clearing per puzzle (#/road/slime/27 = puzzle 27 of it)
//   #/classic       the home screen before the doors, with its pickers below (kept for grown-ups; no kid screen leads here)
//   #/friends       the friends folder: every friend world
//   #/w/rook        a friend's puzzles
//   #/w/rook/3      puzzle 3 of that friend
//   #/w/rook/boss   a friend's world finale
//   #/bed           bedtime puzzles with the slime (always open)
//   #/bed/2         bedtime puzzle 2
//   #/today         today's puzzle (always open, new every day)
//   #/tiptoe        tiptoe puzzles: sneak past sleepy guards (always open)
//   #/tiptoe/2      tiptoe puzzle 2
//   #/pawn          walk the pawn home (always open), #/pawn/2 = puzzle 2
//   #/setup         set up the board (always open), #/setup/2 = puzzle 2
//   #/boss          slime boss picker (always open), #/boss/rook = the rook's boss
//   #/lab           the lab: prototypes of new ideas, now the team crossing (#/lab/3/spots = puzzle 3, a variant)
//   #/lab/setup     the lab's second prototype: set up a real board (#/lab/setup/4/copy = puzzle 4, a variant)
//   #/lab/slime     bedtime's slime, both variants (#/lab/slime/5/glow = puzzle 5, glow); beams is the real one
//   #/lab/chase     chase the slime: it moves now (#/lab/chase/3 = puzzle 3, #/lab/chase/3/plain = without the split)
//   #/lab/catch     catch each one: the slime splits and every copy is caught in turn (#/lab/catch/3 = puzzle 3)
//   #/lab/help      the slime's helpers: they take the friend or step in the way (#/lab/help/3 = puzzle 3, #/lab/help/3/real = as real chess pieces)
//   #/lab/help2     the helpers in two moves: the slime's side answers in between (#/lab/help2/3 = puzzle 3, also with /real)
//   #/lab/boss      a slime boss for each friend world (#/lab/boss/5 = the knight's)
//   #/lab/count     count the hops: treat puzzles with a hop budget, for a bigger kid (#/lab/count/3 = puzzle 3)
//   #/lab/home      where the doors lived as a prototype: #/lab/home, #/lab/road/... and #/lab/today still open the real ones

import { useEffect, useMemo, useState } from 'react';
import { BEDTIME_LEVELS, BEDTIME_SKY } from '../content/bedtime.ts';
import { BOSS_LEVELS } from '../content/bosses.ts';
import { firstBoard } from '../content/looks.ts';
import { SETUP_LEVELS, SETUP_SKY } from '../content/setup.ts';
import { WORLDS } from '../content/worlds.ts';
import { firstLesson, type Lesson } from '../core/lesson.ts';
import { markDone, markFinished, markWorldMet, needsFriendIntro } from '../core/progress.ts';
import { mustParse } from '../core/puzzle.ts';
import { makeSetup } from '../core/setup.ts';
import { StarIcon, SunIcon } from './art.tsx';
import { BedtimeWorld } from './BedtimeWorld.tsx';
import { GrownUps } from './GrownUps.tsx';
import { FriendsDrawer, Home } from './Home.tsx';
import {
  LAB_BOSS_LEVELS, LAB_CATCH_LEVELS, LAB_CHASE_LEVELS, LAB_COUNT_LEVELS, LAB_HELP2_LEVELS, LAB_HELP_LEVELS, LAB_LEVELS, LAB_SETUP_LEVELS, LAB_SLIME_LEVELS,
  LabBossScreen, LabCatchScreen, LabChaseScreen, LabCountScreen, LabHelp2Screen, LabHelpScreen, LabScreen, LabSetupScreen, LabSlimeScreen,
} from './LabScreen.tsx';
import { TiptoeScreen } from './TiptoeScreen.tsx';
import { Doors, RoadScreen, roadLength, TrailPlay, type DoorId } from './Trail.tsx';
import { TiptoeWorld } from './TiptoeWorld.tsx';
import { MeetFriend } from './MeetFriend.tsx';
import { PlayScreen } from './PlayScreen.tsx';
import { PuzzlePicker } from './PuzzlePicker.tsx';
import { SetupPicture, SetupScreen } from './SetupScreen.tsx';
import { SlimeArt } from './slime.tsx';
import { today, TODAY_SKY } from './today.ts';
import { useProgress, WORLD_LEVEL_IDS } from './useProgress.ts';
import { BossPicture, WorldScreen } from './WorldScreen.tsx';
import type { ChaseVariant, HelpVariant, LabVariant, SetupVariant } from './LabScreen.tsx';
import { SlimeScreen, type SlimeVariant } from './SlimeScreen.tsx';
import { SNEAK_MODES, PAWN_MODE, type SneakMode } from './sneakModes.tsx';

type Route =
  | { screen: 'home' }
  | { screen: 'classic' }
  | { screen: 'friends' }
  | { screen: 'world'; wi: number }
  | { screen: 'play'; wi: number; li: number }
  | { screen: 'bedtime' }
  | { screen: 'bed'; li: number }
  | { screen: 'today' }
  | { screen: 'trailRoad'; door: DoorId }
  | { screen: 'trailPlay'; door: DoorId; index: number }
  | { screen: 'sneakWorld'; mode: SneakMode }
  | { screen: 'sneak'; mode: SneakMode; li: number }
  | { screen: 'setupWorld' }
  | { screen: 'setup'; li: number }
  | { screen: 'bossWorld' }
  | { screen: 'boss'; li: number; fromWorld: boolean }
  | { screen: 'lab'; li: number; variant: LabVariant }
  | { screen: 'labSetup'; li: number; variant: SetupVariant }
  | { screen: 'labSlime'; li: number; variant: SlimeVariant }
  | { screen: 'labChase'; li: number; variant: ChaseVariant }
  | { screen: 'labCatch'; li: number }
  | { screen: 'labHelp'; li: number; variant: HelpVariant }
  | { screen: 'labHelp2'; li: number; variant: HelpVariant }
  | { screen: 'labBoss'; li: number }
  | { screen: 'labCount'; li: number };

/**
 * A link as it arrives: pasted or tapped links pick up a trailing slash or full stop, lose the
 * slash after the #, or change case. None of that should drop a grown-up on the home screen.
 */
function tidyHash(raw: string): string {
  const path = raw.trim().toLowerCase().replace(/^#\/*/, '').replace(/[\/.,;:)\s]+$/, '');
  return path ? `#/${path}` : '';
}

function parseHash(raw: string): Route {
  const hash = tidyHash(raw);
  if (hash === '#/today' || hash === '#/lab/today') return { screen: 'today' };
  if (hash === '#/friends') return { screen: 'friends' };
  if (hash === '#/classic') return { screen: 'classic' };
  // The roads behind the home screen's doors (and the lab links they had as a prototype).
  const trail = /^#\/(?:lab\/)?(?:home|road(?:\/(friends|hops|slime|real)(?:\/(\d+))?)?)$/.exec(hash);
  if (trail) {
    const door = trail[1] as DoorId | undefined;
    if (!door) return { screen: 'home' };
    const index = trail[2] ? Number(trail[2]) - 1 : -1;
    return index >= 0 && index < roadLength(door) ? { screen: 'trailPlay', door, index } : { screen: 'trailRoad', door };
  }
  const sneak = /^#\/(tiptoe|pawn)(?:\/(\d+))?$/.exec(hash);
  if (sneak) {
    const mode = SNEAK_MODES[sneak[1] as 'tiptoe' | 'pawn'];
    const li = sneak[2] ? Number(sneak[2]) - 1 : -1;
    return li >= 0 && li < mode.levels.length ? { screen: 'sneak', mode, li } : { screen: 'sneakWorld', mode };
  }
  const mainSetup = /^#\/setup(?:\/(\d+))?$/.exec(hash);
  if (mainSetup) {
    const li = Number(mainSetup[1]) - 1;
    return li >= 0 && li < SETUP_LEVELS.length ? { screen: 'setup', li } : { screen: 'setupWorld' };
  }
  const mainBoss = /^#\/boss(?:\/([a-z]+))?$/.exec(hash);
  if (mainBoss) {
    const li = BOSS_LEVELS.findIndex((level) => level.world === mainBoss[1]);
    return li >= 0 ? { screen: 'boss', li, fromWorld: false } : { screen: 'bossWorld' };
  }
  const setup = /^#\/lab\/setup(?:\/(\d+))?(?:\/(ghosts|copy))?$/.exec(hash);
  if (setup) {
    const li = Math.min(Math.max(Number(setup[1] ?? 1) - 1, 0), LAB_SETUP_LEVELS.length - 1);
    return { screen: 'labSetup', li, variant: setup[2] === 'copy' ? 'copy' : 'ghosts' };
  }
  const slime = /^#\/lab\/slime(?:\/(\d+))?(?:\/(glow|beams))?$/.exec(hash);
  if (slime) {
    const li = Math.min(Math.max(Number(slime[1] ?? 1) - 1, 0), LAB_SLIME_LEVELS.length - 1);
    return { screen: 'labSlime', li, variant: slime[2] === 'beams' ? 'beams' : 'glow' };
  }
  const chase = /^#\/lab\/(chase|catch|boss)(?:\/(\d+))?(?:\/(split|plain))?$/.exec(hash);
  if (chase) {
    const n = chase[1] === 'chase' ? LAB_CHASE_LEVELS.length : chase[1] === 'catch' ? LAB_CATCH_LEVELS.length : LAB_BOSS_LEVELS.length;
    const li = Math.min(Math.max(Number(chase[2] ?? 1) - 1, 0), n - 1);
    if (chase[1] === 'chase') return { screen: 'labChase', li, variant: chase[3] === 'plain' ? 'plain' : 'split' };
    return chase[1] === 'catch' ? { screen: 'labCatch', li } : { screen: 'labBoss', li };
  }
  const help = /^#\/lab\/help(?:\/(\d+))?(?:\/(friends|real))?$/.exec(hash);
  if (help) {
    return { screen: 'labHelp', li: Math.min(Math.max(Number(help[1] ?? 1) - 1, 0), LAB_HELP_LEVELS.length - 1), variant: help[2] === 'real' ? 'real' : 'friends' };
  }
  const help2 = /^#\/lab\/help2(?:\/(\d+))?(?:\/(friends|real))?$/.exec(hash);
  if (help2) {
    return { screen: 'labHelp2', li: Math.min(Math.max(Number(help2[1] ?? 1) - 1, 0), LAB_HELP2_LEVELS.length - 1), variant: help2[2] === 'real' ? 'real' : 'friends' };
  }
  const count = /^#\/lab\/count(?:\/(\d+))?$/.exec(hash);
  if (count) {
    return { screen: 'labCount', li: Math.min(Math.max(Number(count[1] ?? 1) - 1, 0), LAB_COUNT_LEVELS.length - 1) };
  }
  const lab = /^#\/lab(?:\/(\d+))?(?:\/(plain|spots|steps|reach))?$/.exec(hash);
  if (lab) {
    const li = Math.min(Math.max(Number(lab[1] ?? 1) - 1, 0), LAB_LEVELS.length - 1);
    return { screen: 'lab', li, variant: lab[2] === 'plain' ? 'plain' : lab[2] === 'steps' ? 'steps' : 'spots' };
  }
  const bed = /^#\/bed(?:\/(\d+))?$/.exec(hash);
  if (bed) {
    const li = bed[1] ? Number(bed[1]) - 1 : -1;
    return li >= 0 && li < BEDTIME_LEVELS.length ? { screen: 'bed', li } : { screen: 'bedtime' };
  }
  const m = /^#\/w\/([a-z]+)(?:\/(\d+|boss))?$/.exec(hash);
  if (!m) return { screen: 'home' };
  const wi = WORLDS.findIndex((w) => w.id === m[1]);
  if (wi < 0) return { screen: 'home' };
  if (m[2] === 'boss') return { screen: 'boss', li: wi, fromWorld: true };
  if (!m[2]) return { screen: 'world', wi };
  const li = Number(m[2]) - 1;
  if (li < 0 || li >= WORLDS[wi].levels.length) return { screen: 'world', wi };
  return { screen: 'play', wi, li };
}

function go(hash: string, replace = false) {
  if (replace) window.location.replace(hash);
  else window.location.hash = hash;
}

export function App() {
  const [route, setRoute] = useState(() => parseHash(window.location.hash));
  const [progress, update] = useProgress();
  const [grownUps, setGrownUps] = useState(false);

  useEffect(() => {
    const onHash = () => setRoute(parseHash(window.location.hash));
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  if (route.screen === 'setupWorld') {
    return (
      <PuzzlePicker
        sky={SETUP_SKY}
        hero={<SetupPicture />}
        levels={SETUP_LEVELS.map((level, i) => {
          const { fixed, loose } = makeSetup(level, i + 1);
          return { id: level.id, label: `Set up the board puzzle ${i + 1}`, picture: <SetupPicture pieces={[...fixed, ...loose]} /> };
        })}
        done={progress.done}
        onPlay={(li) => go(`#/setup/${li + 1}`)}
        onHome={() => go('#/')}
      />
    );
  }

  if (route.screen === 'setup') {
    const { li } = route;
    const level = SETUP_LEVELS[li];
    return (
      <SetupScreen
        key={level.id}
        level={level}
        seed={li + 1}
        ghosts
        sky={SETUP_SKY}
        eagerHint={li === 0}
        top={SETUP_LEVELS.map((l, i) => (
          <StarIcon key={l.id} filled={progress.done.includes(l.id)} className={i === li ? 'dot-star current' : 'dot-star'} />
        ))}
        onWin={() => update((p) => markDone(p, level.id))}
        onNext={() => go(li === SETUP_LEVELS.length - 1 ? '#/setup' : `#/setup/${li + 2}`, true)}
        onHome={() => go('#/setup')}
      />
    );
  }

  if (route.screen === 'bossWorld') {
    return (
      <PuzzlePicker
        sky={BEDTIME_SKY}
        hero={<SlimeArt crown className="hero-friend" />}
        levels={BOSS_LEVELS.map((level, i) => ({
          id: level.id,
          label: `${level.world} slime boss`,
          picture: <BossPicture world={WORLDS[i]} />,
        }))}
        done={progress.done}
        onPlay={(li) => go(`#/boss/${BOSS_LEVELS[li].world}`)}
        onHome={() => go('#/')}
      />
    );
  }

  if (route.screen === 'boss') {
    const { li, fromWorld } = route;
    const level = BOSS_LEVELS[li];
    const next = BOSS_LEVELS[li + 1];
    return (
      <SlimeScreen
        key={level.id}
        grid={level.grid}
        tray={level.tray}
        sky={WORLDS[li].sky}
        variant="beams"
        boss
        top={<StarIcon filled={progress.done.includes(level.id)} className="dot-star current" />}
        onWin={(own) => update((p) => markFinished(p, level.id, own))}
        onNext={() => go(fromWorld ? '#/friends' : next ? `#/boss/${next.world}` : '#/boss', true)}
        onHome={() => go(fromWorld ? `#/w/${level.world}` : '#/boss')}
      />
    );
  }

  if (route.screen === 'bedtime') {
    return <BedtimeWorld progress={progress} onPlay={(li) => go(`#/bed/${li + 1}`)} onHome={() => go('#/')} />;
  }

  if (route.screen === 'bed') {
    const li = route.li;
    const level = BEDTIME_LEVELS[li];
    const last = li === BEDTIME_LEVELS.length - 1;
    return (
      <SlimeScreen
        key={level.id}
        grid={level.grid}
        tray={level.tray}
        queenChecks={level.queenChecks}
        sky={BEDTIME_SKY}
        variant="beams"
        eagerHint={BEDTIME_LEVELS.findIndex((l) => l.set === level.set) === li}
        top={BEDTIME_LEVELS.map((l, i) => (l.set !== level.set ? null : (
          <StarIcon key={l.id} filled={progress.done.includes(l.id)} className={i === li ? 'dot-star current' : 'dot-star'} />
        )))}
        onWin={(own) => update((p) => markFinished(p, level.id, own))}
        onNext={() => go(last ? '#/bed' : `#/bed/${li + 2}`, true)}
        onHome={() => go('#/bed')}
      />
    );
  }

  if (route.screen === 'classic') {
    return (
      <>
        <Home
          progress={progress}
          onFriends={() => go('#/friends')}
          onBedtime={() => go('#/bed')}
          onToday={() => go('#/today')}
          onTiptoe={() => go('#/tiptoe')}
          onPawn={() => go(`#/${PAWN_MODE.path}`)}
          onSetup={() => go('#/setup')}
          onBosses={() => go('#/boss')}
          onGrownUps={() => setGrownUps(true)}
        />
        {grownUps && <GrownUps progress={progress} update={update} onClose={() => setGrownUps(false)} />}
      </>
    );
  }

  if (route.screen === 'trailRoad') return <RoadScreen key={route.door} door={route.door} progress={progress} />;

  if (route.screen === 'trailPlay') return <TrailPlay door={route.door} index={route.index} progress={progress} update={update} />;

  if (route.screen === 'lab') {
    return <LabScreen li={route.li} variant={route.variant} go={(li, v) => go(`#/lab/${li + 1}/${v}`, true)} />;
  }

  if (route.screen === 'labSetup') {
    return <LabSetupScreen li={route.li} variant={route.variant} go={(li, v) => go(`#/lab/setup/${li + 1}/${v}`, true)} />;
  }

  if (route.screen === 'labSlime') {
    return <LabSlimeScreen li={route.li} variant={route.variant} go={(li, v) => go(`#/lab/slime/${li + 1}/${v}`, true)} />;
  }

  if (route.screen === 'labChase') {
    return <LabChaseScreen li={route.li} variant={route.variant} go={(li, v) => go(`#/lab/chase/${li + 1}/${v}`, true)} />;
  }

  if (route.screen === 'labHelp') {
    return <LabHelpScreen li={route.li} variant={route.variant} go={(li, v) => go(`#/lab/help/${li + 1}/${v}`, true)} />;
  }

  if (route.screen === 'labHelp2') {
    return <LabHelp2Screen li={route.li} variant={route.variant} go={(li, v) => go(`#/lab/help2/${li + 1}/${v}`, true)} />;
  }

  if (route.screen === 'labCatch') {
    return <LabCatchScreen li={route.li} go={(li) => go(`#/lab/catch/${li + 1}`, true)} />;
  }

  if (route.screen === 'labBoss') {
    return <LabBossScreen li={route.li} go={(li) => go(`#/lab/boss/${li + 1}`, true)} />;
  }

  if (route.screen === 'labCount') {
    return <LabCountScreen li={route.li} go={(li) => go(`#/lab/count/${li + 1}`, true)} />;
  }

  if (route.screen === 'sneakWorld') {
    const { mode } = route;
    return <TiptoeWorld mode={mode} progress={progress} onPlay={(li) => go(`#/${mode.path}/${li + 1}`)} onHome={() => go('#/')} />;
  }

  if (route.screen === 'sneak') {
    const { mode, li } = route;
    const level = mode.levels[li];
    const last = li === mode.levels.length - 1;
    return (
      <TiptoeScreen
        key={level.id}
        grid={level.grid}
        rules={mode.rules(level)}
        sky={mode.sky}
        peek="never"
        top={mode.levels.map((l, i) => (l.set !== level.set ? null : (
          <StarIcon key={l.id} filled={progress.done.includes(l.id)} className={i === li ? 'dot-star current' : 'dot-star'} />
        )))}
        onWin={(own) => update((p) => markFinished(p, level.id, own))}
        onNext={() => go(last ? `#/${mode.path}` : `#/${mode.path}/${li + 2}`, true)}
        onHome={() => go(`#/${mode.path}`)}
      />
    );
  }

  if (route.screen === 'today') {
    return <TodayLevel home="#/" progress={progress.done} onDone={(id, own) => update((p) => markFinished(p, id, own))} />;
  }

  if (route.screen === 'world' || route.screen === 'play') {
    const world = WORLDS[route.wi];
    if (needsFriendIntro(progress, world.id, WORLD_LEVEL_IDS[route.wi])) {
      return (
        <MeetFriend
          key={world.id}
          world={world}
          onMet={() => update((p) => markWorldMet(p, world.id))}
          onHome={() => go('#/friends')}
        />
      );
    }
  }

  if (route.screen === 'play') {
    return <Level key={`${route.wi}-${route.li}`} wi={route.wi} li={route.li} progress={progress.done} lesson={firstLesson(progress, route.wi, route.li)} onDone={(id, own) => update((p) => markFinished(p, id, own))} />;
  }

  if (route.screen === 'world') {
    const w = WORLDS[route.wi];
    return (
      <WorldScreen
        world={w}
        worldIndex={route.wi}
        progress={progress}
        boss={BOSS_LEVELS[route.wi]}
        onPlay={(li) => go(`#/w/${w.id}/${li + 1}`)}
        onBoss={() => go(`#/w/${w.id}/boss`)}
        onHome={() => go('#/friends')}
      />
    );
  }

  if (route.screen === 'friends') {
    return <FriendsDrawer progress={progress} onOpenWorld={(id) => go(`#/w/${id}`)} onHome={() => go('#/')} />;
  }

  return (
    <>
      <Doors progress={progress} onGrownUps={() => setGrownUps(true)} />
      {grownUps && <GrownUps progress={progress} update={update} onClose={() => setGrownUps(false)} />}
    </>
  );
}

function Level({ wi, li, progress, lesson, onDone }: { wi: number; li: number; progress: readonly string[]; lesson: Lesson; onDone: (id: string, own: boolean) => void }) {
  const world = WORLDS[wi];
  const level = world.levels[li];
  const puzzle = useMemo(() => mustParse(level.grid), [level]);
  const last = li === world.levels.length - 1;

  const dots = world.levels.map((l, i) => (
    <StarIcon key={l.id} filled={progress.includes(l.id)} className={i === li ? 'dot-star current' : 'dot-star'} />
  ));

  return (
    <PlayScreen
      puzzle={puzzle}
      treat={world.treat}
      sky={world.sky}
      board={firstBoard(world.id, li, world.levels.length)}
      replay={progress.includes(level.id)}
      eagerHint={li === 0}
      lesson={lesson}
      dots={dots}
      onWin={(own) => onDone(level.id, own)}
      onNext={() => go(last ? `#/w/${world.id}/boss` : `#/w/${world.id}/${li + 2}`, true)}
      onHome={() => go(`#/w/${world.id}`)}
    />
  );
}

function TodayLevel({ home, progress, onDone }: { home: string; progress: readonly string[]; onDone: (id: string, own: boolean) => void }) {
  const t = useMemo(() => today(), []);
  const puzzle = useMemo(() => mustParse(t.grid), [t]);
  return (
    <PlayScreen
      puzzle={puzzle}
      treat={t.look.treat}
      sky={TODAY_SKY}
      look={t.look}
      dots={<SunIcon filled={progress.includes(t.id)} className="dot-star current" />}
      onWin={(own) => onDone(t.id, own)}
      onNext={() => go(home, true)}
      onHome={() => go(home)}
    />
  );
}
