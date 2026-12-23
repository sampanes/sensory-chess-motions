# Cute Chess Roadmap

## North star

A 2-4 year old picks up a tablet, plays alone for ten happy minutes, and is never told the word
"chess". Later, sitting at a real board, they already know how every piece moves because they
learned it from the friends.

## Rules that never change

Every milestone has to keep these true. A feature that breaks one of them does not ship.

1. **No words on kid screens.** Text only appears in the grown-up panel and the puzzle maker.
2. **No losing.** There are no scores, timers, lives, fail screens or "wrong" buzzers. If a puzzle
   can no longer be finished, it rewinds gently.
3. **No bugs a kid can hit.** Every built-in puzzle is proven solvable by the solver in `npm test`.
   Anything new, like a mechanic or a generated puzzle, gets the same guarantee before it ships.
4. **Real chess rules.** A friend moves exactly like its piece. We may simplify, but we never teach a
   move that is wrong on a real board.
5. **Nothing for sale and no tracking.** No ads, no purchases, no accounts, no analytics. Progress
   stays in the browser.
6. **Toddler hands first.** Big targets, forgiving taps, and a playable one-handed tablet layout.

---

## M1 -- Trust on real devices

The game works in a desktop browser. Next it has to survive real toddlers on real tablets.

- Play-test on an iPad, a cheap Android tablet and a phone. Fix every layout, touch and audio problem.
- Make it hard to tap by accident. Ignore a second finger and a resting palm. Make sure an
  accidental swipe cannot leave the game.
- Bring back offline play. Add a new, versioned service worker that updates safely, so the game
  runs on a plane and installs to the home screen.
- Add a shape to every treat as well as a color, so color-blind kids can tell treats apart. Check
  that every screen still works with reduced motion.
- Add a grown-up note on locking a kid into the app: iOS Guided Access and Android screen pinning.

**Done when:** three kids each play ten minutes with no adult help and never get stuck or leave
the app. The game installs and plays offline.

**Status (2026-09-24):** everything that can be built and checked without a real child is done:
- Board touch is tracked per finger, so a resting thumb no longer blocks taps. A second finger or a
  palm is ignored, and the board can't get stuck.
- Pinch zoom is off on kid screens.
- The grown-up panel no longer closes the moment the finger holding the gear lifts. That was a
  touch-only bug.
- An offline service worker (network first) and PNG / maskable / apple-touch icons are in place.
- The service worker requires the game shell before activating, keeps cache failures away from online
  play, and only cleans up caches owned by Cute Chess.
- The grown-up panel has tips for Guided Access and App pinning.
- Treats were already told apart by shape, and hop spots are dots or rings, so no color-only cues.

**Status (2026-11-09):** phone or big screen. John's home touchscreen is a PC on a stand used like a
giant tablet, so the game picks its look from the screen itself (`src/ui/screenMode.ts`): a short
side of 700 css px or more (tablets, touchscreen PCs) gets the big-screen look, with the board up to
220px a square and bigger buttons, stars and bubbles. Any landscape big screen puts the buttons beside the
board so it fills the height, as a landscape phone already did. The grown-up panel can force Phone
or Big screen (saved on that device), and has a Full screen button and a tip for touchscreen
computers. Phones look exactly as before, except that a landscape phone no longer overflows with 15
stars in one column (they wrap into two). Checked in headless Chrome at 1536x864 (1080p at 125%),
1920x1080, an upright iPad and both phone orientations, including a puzzle played to a win with taps.

Still open: the play-tests on real devices and with real kids, now including the big touchscreen.

## M2 -- Meet the friends

Right now a new friend shows up with no introduction.

- **Meet-the-friend intro.** The first time a world opens, the friend hops around an empty board
  to show its move, then invites the kid to tap it.
- **First-run tutorial with no words.** A hand shows tap, then hop, then munch on the very first
  puzzle.
- **World-unlock moment.** When a sleeping friend wakes up on the home screen, it yawns, stretches
  and waves.

**Done when:** a kid who has never seen the game finishes the first puzzle of every world
without an adult showing them how.

**Status (2026-09-24):** the meet-the-friend intro is built and move-rule checked. The first time
a world opens, every friend in it demonstrates legal moves on an empty board and waits for a tap.
The introduction is remembered on the device; existing completed worlds do not replay it.

**Status (2026-11-06):** the world-unlock wake-up moment is built. On the home screen, a friend
whose world just opened (and has not been visited yet) is still asleep for a moment, then stretches
tall, waves side to side with a yawn-and-hello sound, and wakes up in color. It replays on each visit
to the home screen until the kid opens that world.

**Status (2026-11-06):** the home screen keeps one bubble per mode. The seven friend worlds live in a
friends folder (John's idea, like an app drawer): a bubble with a tiny face per friend, sleepy until
that world opens, a star per finished world, and a wiggle when a friend just woke up inside. It opens
to the full world grid (`#/friends`); back from a world returns to the folder.

**Status (2026-11-12):** the first-run lesson is built (`src/core/lesson.ts`). The very first puzzle
a kid ever plays (king 1, while nothing at all is finished) is taught in three wordless beats, each
with one thing to do: only the king and his berry are on the board and a hand taps the king; the
king's spots light up with a wave and the hand taps the one with the berry; he hops and munches,
and the hand taps the green go button. The lesson only changes what is shown, never what is
allowed, so a kid who taps the berry straight away is not held up. It never shows again once any
tap-and-hop puzzle is finished (a daily or tiptoe puzzle counts; a bedtime puzzle, dragged from a
tray, does not).

Every build item is done. Still open: kid testing.

## M3 -- More puzzles, a smoother climb

The game started with 45 hand-made puzzles. Aim for about 120, with difficulty that rises steadily.

- **Difficulty score from the solver**, based on the fewest moves needed, how many tempting wrong
  hops there are, and how many dead ends a puzzle has. `scripts/solve-all.ts` prints it for
  every level.
- **Curve test.** `npm test` checks that difficulty goes up only gently inside each world.
- **Puzzle generator script.** It makes random boards, keeps the ones the solver likes, and prints
  ASCII grids ready to review and paste into `worlds.ts`.
- **Daily puzzle.** Each day gets a fresh puzzle, generated from the date and checked by the solver.
- **Replay without pressure.** Puzzles that are already finished stay fun to replay, for example
  with a different treat or music each time.

**Done when:** there are at least 15 puzzles per world. The curve test passes. The daily puzzle
has been solvable for 365 dates in a row in a test.

**Status (2026-11-29):** the climb is built. There are 133 levels, including 14 recovered from the
first generator run. A bridge level fills a gap in the pawn curve and every world still finishes
on an 8x8 board.

- **Difficulty score** (`src/core/difficulty.ts`, printed by `node scripts/solve-all.ts`): fewest
  moves, plus "guess bits" (how much luck a random tapper needs to stay on a shortest route), plus
  the share of dead-end positions. Score = moves + guess bits, to be tuned by watching kids.
- **Permanent level ids.** Saved stars are kept by id, so ids are names now, not positions
  (`lv('king-9', ...)` in `worlds.ts`). Levels moved freely and every star stayed on its puzzle. A
  finished level stays open wherever it moves, and a world opens after half of the one before it,
  or four levels, whichever is fewer (so 15-level worlds open as fast as the old 7-level ones).
- **Curve test** (`tests/curve.test.ts`): each world is in score order and no step is bigger than
  4 points. `node scripts/sort-levels.ts` puts the worlds back in order.
- **Generator** (`src/core/generate.ts`, `node scripts/generate.ts <world>`): seeded random boards
  aimed at the widest gaps in a world's climb. It keeps a board only if every rock matters, every
  friend is needed, few positions are dead ends, and it is not a long walk across an empty board
  (the score rates empty boards as hard, but they are just dull). 60 of the levels came from it.

- **Replays stay lively** (`src/content/looks.ts`): the first play of a puzzle always looks like its
  world. Every play after that (and every "again" after a win) rolls a surprise treat, one of 7
  board themes (frame, squares and sky), and a key and instrument for the munch notes and win tune.

- **Today's puzzle** (`src/core/daily.ts`): the sunny bubble on the home screen, always open. Made
  from the local date with the generator, so it needs no server: Sunday king, Monday rook, and so
  on, Saturday two friends at once, always in a friendly middle range (score 5 to 14), with a
  look (treat, board, music) that is also picked by the date. `tests/daily.test.ts` checks 365
  dates in a row.

Every "done when" box is checked except watching real kids play. Today's puzzle may star a friend
the kid has not met yet, with no intro first; that is fine (John, 2026-11-06).

The first difficulty pass separated detours (hops without a treat) from traps (first hops that
leave no route to a win). Detours give a solo piece a longer route to plan. Pawn promotion,
blocking and watched squares can make the choice of move matter in ways a reversible solo hop
cannot. The original tally and generator are preserved in
[`docs/pre-pull-work-2026-11-20.patch`](docs/pre-pull-work-2026-11-20.patch).

**Status (2026-12-16):** "count the hops" is in the lab (`#/lab/count`, 26 puzzles in
`src/content/hopcount.ts`), for a kid who has outgrown the friend worlds. Why they feel easy to her,
measured (`src/core/budget.ts`): almost no friend-world puzzle has a dead end, so any hop still
wins, and in 114 of the 133 the plan "always eat the nearest treat" is already a quickest way. The
difficulty score counts luck for a random tapper; a kid who can see the board needs none. So a
higher score would only be a longer walk. Here the board shows one footprint per hop of the quickest
way and no more, and every puzzle is one where eating the nearest treat ALWAYS runs out, so the
order has to be planned. Out of footprints with treats left: the usual puzzled wiggle and everything
floats home (no fail screen, no score). The hint hand waits for three run-outs. The puzzles climb
from 4 hops to 10, with one or two friends; `node scripts/generate-count.ts` makes more (about 280
pass from 100,000 random boards), and `tests/hopcount.test.ts` proves each one needs a plan.
John played it on the big screen (2026-12-21): "could be good" if running out were more obvious,
maybe already fine on a phone. So the last two footprints now turn red and throb, and the very
last one throbs faster with a glow. Waiting on his kid's turn with it, on a phone.

## M4 -- Chess ideas, secretly

Bring in real chess ideas one at a time, each disguised as a new game mechanic. Each one gets its
own world, solver support and tests.

| Mechanic | Secretly teaches |
|----------|------------------|
| Sleepy guards: squares a sleeping guard "watches" glow softly, and stepping there wakes it | Attacked squares |
| Friends block each other (already in the game) | Blocking and paths |
| Shoo the grumpy guard: hop onto a guard to send it home | Captures |
| Stay safe: a treat sits on a watched square, so eat it with the right friend | Which captures are safe |
| Tuck the grumpy king into bed (the falling-block style checkmate idea, built as "bedtime puzzles"): drag friends from a tray and watch the squares they cover turn red until the king has nowhere to step (plan: `docs/CHECKMATE_MODE.md`) | Checkmate patterns |
| Walk the pawn home: move a little friend all the way up past guards | Pawn races and promotion |
| Cross with a team (older kids, about 8): get every friend across a field where each stretch suits a different friend; the queen is earned (plan: `docs/TEAM_CROSSING.md`) | What each piece is good and bad at; the knight lands where rook and bishop can't |

New modes get their own always-open bubble on the home screen: nobody has to finish the friend
worlds to reach them (John, 2026-11-02).

**The lab.** A new mechanic is first built as a prototype at `#/lab` (one link, nothing to unlock or
navigate), with a thin grown-up strip to switch puzzles and compare variants. It moves to a home
bubble only once it plays well. An earlier sleepy-guard attempt (March 2026, an older codebase) made
watched squares into red walls and was not a game; the lab is how we avoid repeating that.

**Status (2026-11-06):** tiptoe puzzles graduated from the lab to their own always-open home bubble
(the green one; John: "worked great as is"), with nothing shown before a guard wakes. Tiptoe puzzles (sleepy guards, rules in
`src/core/sneak.ts`, 8 puzzles in `src/content/tiptoe.ts`). Guards watch the squares they attack in
real chess. Landing on one wakes the guard: he shows what he watches and the friend scurries back.
Landing ON a guard from a square he does not watch boops him home (a capture), unless another guard
watches him.

**Status (2026-11-12):** the captures rows of the table are built, folded into tiptoe (same engine,
same green bubble, now 24 puzzles in three sets of eight, shown as three blocks in the picker):
- **Shoo** (captures, ids `shoo-1`..`8`): the treat cannot be had until a guard is sent home. One
  puzzle per way of taking: the rook down its lane, the bishop along its diagonal, the knight's
  jump onto a rook guard, the king walking up to a knight guard, the pawn eating diagonally (and
  becoming a queen), then two and three captures. `tests/tiptoe-sets.test.ts` proves each one is
  stuck without a capture and that no capture in the set is a trap.
- **Stay safe** (which captures are safe, ids `safe-1`..`8`): a guard that another guard watches is
  protected, so the protector goes home first: a bishop behind a pawn, a pawn chain taken from the
  back, chains of three, and a rook-and-bishop team. The tests prove a capture is needed and that an
  unsafe capture is on offer at the start (or one hop later), so the lesson cannot be missed; they
  also prove every guard matters and that a team puzzle needs both friends.
Candidates came from a random search (kept only when a capture is required) and were then cut down
to clean boards by hand. Still open for these two: kid testing.

**Status (2026-11-30):** two fixes from John watching tiptoe. The hint hand there (and in the pawn
walk) waits until the kid has missed three times: woken a guard, hit a dead end, or lost a race.
After that it comes after a quiet spell, and soon after each further miss; the first puzzle of a set
no longer brings it early. And when two or more friends could move, none is picked for the kid:
they take turns hopping up with a glow at their feet until one is tapped, and the others keep a
faint glow after that (`choose` on `src/ui/Board.tsx`). With only one friend that can move, it is
picked as before. The choice cue is on every tap-to-hop board (friend worlds, today's puzzle,
tiptoe, the pawn walk, and the crossing and chase in the lab); the other modes keep their hint timing.

**Status (2026-11-06):** walk the pawn home graduated from the lab to its own always-open home
bubble (the blue one, `#/pawn`), 8 puzzles in
`src/content/pawnwalk.ts`, same engine as tiptoe (`src/core/sneak.ts`, goal `home`). The pawn
friend walks straight up, eats diagonally, and becomes a queen on the gold top row. In race puzzles
a gray guard pawn is awake and walks one square down after every hop toward its own gray row; if it
gets there first, it grows into an angry gray queen (John's idea) and everyone starts over (a lost
race plays out so the kid sees why). Helpers stop it
by booping it or by standing in front of it (a blockade: pawns only watch diagonally). When the gray
pawn steps next to a friend it does not wake anyone: like in chess it is the kid's move, the threat
shows as pulsing red stripes, and the next hop must answer it (eat the gray pawn or move away). John
(2026-11-06) caught the first version waking on the gray pawn's step, which made no chess sense.
Tests prove every helper friend is needed.

**Status (2026-11-19):** the pawn walk grew from 8 to 16 puzzles: a second block of eight "big
races" (`pawn-race-1`..`8`, ids kept separate so saved stars stay). Wider boards where the gray
racer starts off to the side and one helper (rook, knight, king, bishop) has to get in its way or
boop it in time, then two racers at once, and last two racers past a sleeping knight. Found by a
random search and kept only when the pawn cannot win alone and every guard and rock matters
(`tests/pawnwalk.test.ts` checks both). All 16 were played to a win by tapping in headless Chrome.

**Status (2026-11-06):** cross with a team is in the lab (`#/lab`; plan `docs/TEAM_CROSSING.md`):
8 fields in `src/content/crossing.ts`, rules in `src/core/cross.ts` (the usual moves; won when every
friend stands on a gold home square). Fields teach the rook's lane, the bishop's color, the knight's
hedge, then pairs and the whole team sharing one gap; in field 7 the pawn earns its queen by
promotion (the plan's proposed default). Variants: talking spots (John's idea: with a friend picked,
each gold spot it can ever reach holds its faint ghost, and one it never can goes gray and dashed;
this replaced a hatch over every never-reachable square, which read as "not in one hop") or plain.

**Status (2026-11-12):** footprints are built as a third crossing variant in the lab ("steps"): a
gold spot the picked friend can reach also shows one footprint per hop that friend needs alone, so
picking the rook and then the knight shows who is fast across open ground. The anti-queen knight
idea is taught in tiptoe (tiptoe 5 and shoo 3) rather than as crossing fields. Waiting on John's
verdict before the crossing gets a home bubble.

**Status (2026-11-02):** tuck the king into bed is built as "bedtime puzzles": 8 solver-checked
checkmates, drag or tap-to-place from a tray, red preview of watched squares, the king shoos an
unprotected friend, and the friends float back if they are all placed without a checkmate.
What it is for (John): a wiggly kid who won't settle gets one quick puzzle that feels like
staying up late, and learns a checkmate while she's at it.
Still open: kid testing, and the other mechanics in the table.

**Status (2026-11-19):** bedtime grew from 8 to 24 puzzles in three sets of eight, shown as three
blocks in its picker like tiptoe (`src/content/bedtime.ts`; the first set keeps its ids, so saved
stars stay):
- **First beds** (`bed-1`..`8`): the original eight.
- **Helpers** (`bed-help-1`..`8`): a friend already stands on the board and never moves; the one in
  the tray must land where the helper protects it, or where the helper fences the king in. Your
  king holds the queen, a rook or bishop or pawn holds the queen from afar, the king or a rook
  fences a row, a knight holds the rook next to a cornered king, and a rook fences a corner so only
  the knight can reach him. Secretly: protect your piece.
- **Big beds** (`bed-big-1`..`8`): 6x6 boards with two or three tray friends (two rooks, king and
  rook, king and queen, queen and knight, rook and bishop around rocks, two queens in the open, two
  rooks and a king one row in from the edge, and king, bishop and knight in the corner).
`tests/bedtime-sets.test.ts` proves every tray friend is needed (none can be left in the tray), and
every helper is needed (the puzzle cannot be won without it). The grown-up table has a row per set.

**Status (2026-11-23):** "slime" is in the lab (`#/lab/slime`, John's idea): the same 24 bedtime
puzzles with a slime in the grumpy king's place, explained with no words. When the last friend
lands, every friend fires magic at the slime's patch (a straight sparkly beam along its lines; the
knight lobs a ball) and sparkles land where it reaches. All hit: the slime pops. A square left open:
the slime oozes a copy onto it; if the slime itself was hit, it leaves its own square and only the
copies are left (John, 2026-11-24). Everything around it hit but not the slime: it sticks its tongue out
(stalemate). A friend dropped next to it with no protector gets gobbled (the slime hops onto it, chomps, hops home and leaves goo; the friend goes back to the tray). Order matters, so the protector has to land first; when the
gobble is on the last drop, that bite is the slime's way out: it stays on the square it ate and
celebrates, no showdown (John, 2026-11-24); for
a protected one, the protector throws a magic bubble around it and the slime bonks off (John's
idea, same day). Variants: glow (squares light while a friend is held, as bedtime) or beams (the
held friend shows its own magic from where it would land, no red squares; friends already down keep
their beams showing, faint, the way glow keeps its lit squares). The slime body, its
goo and the sparkle are traced from art sheet 8 (face in code, like the friends); the beams, the
lob and the bubble stay code because they move along a path.

**Status (2026-11-24):** the slime graduated into Bedtime itself (John): `#/bed/N` is the slime in
the beams variant, and the words on screen that explained a failed bed (which the kids cannot read)
are gone. The home bubble, the picker and the grown-up panel show the slime instead of the grumpy
king; stars, the "alone" count and the set dots work as before. A screen reader still hears one
line after each showdown. `#/lab/slime` stays, to compare glow. A friend whose magic reaches none of
the slime's squares fizzles in the showdown (along its OWN lines toward the slime, so a rook goes up
and sideways, never diagonally: a few blobs of its color that shrink, droop and end in a gray poof,
on the rock or friend in the way if there is one) and shrugs, so a kid sees which friend did not help (2026-11-24).
The slime is purple, not the sheet's lime green, so it stands out on the green board (John, 2026-11-24;
recolored as it is drawn, so the traced art is untouched).

**Status (2026-11-24):** two more slime ideas are in the lab (John picked both):
- **Chase the slime** (`#/lab/chase`, 8 puzzles, `src/core/chase.ts`): the slime moves now. The friends
  start on the board and the kid moves one per turn, the way it always moves; then the slime takes one
  step to a square no friend watches. Checkmate pops it, as in bedtime. A friend left next to it with
  nobody protecting it gets eaten and a stalemate gets the tongue; either way that move is undone, so
  the kid just tries another. Secretly: the real endgames, king and queen, king and rook, two rooks.
  Every position is worked out when the puzzle opens (an endgame table, under a second on a 6x6
  board), so the slime always runs the longest way and the hint hand knows the quickest win. The
  puzzles climb from a one-move finish to six moves on a 6x6 board; tests prove each wins in exactly
  the moves it says, against every slime reply.
  **2026-11-30:** snacks (`*`) are the slime's own: it never steps on one and they block lines; a friend
  that lands on one munches it (a capture, so a real game could reach every chase win). Four snack
  levels sit in the climb (12 in all); a test proves each needs its bite to win as quickly as it says.
  A friend moved next to the slime that is protected gets the protector's bubble, and the slime bonks
  off it, as in bedtime. Each snack doubles the endgame table, so a board over 125,000 positions is
  refused (5x5 with two friends takes three snacks; 6x6 with two friends takes one). Why snacks went
  into chase and not bedtime: a dropped friend did not move from anywhere, so eating on landing would
  not make an impossible bedtime finish a real one (John, 2026-11-30: either place is fine).
- **A slime boss for each friend world** (`#/boss`, `src/content/bosses.ts`): a bedtime puzzle with
  a crowned slime that only that world's friend can finish (three rooks, two bishops, a wall of four
  pawns...). The king cannot catch a slime alone, so his boss has a rook already zapping it and the
  king closes the gaps. The crowned slime on the home screen opens all seven bosses. Each boss
  also sits at the end of its friend world's picker and follows the last treat puzzle.

**Status (2026-12-17):** the road from bedtime (drop a friend anywhere, the slime stands still) to
real checkmate puzzles, one new thing per step, all in the lab:
1. **Walk instead of drop**: chase 1 to 5, one-move finishes; the slime never moves if she is right.
2. **The slime steps, to the only square left**: eight new chase puzzles (`chase-step-1`..`8`, king
   and queen, king and rook, two rooks, then queen with rook or knight). Two moves, and the right
   first move leaves exactly one square, so its step can be seen coming. A test proves that, and
   that each also offers a loose move to compare. Chase is 20 puzzles now.
3. **The split** (chase variant, on by default; `#/lab/chase/N/plain` is without): before it steps,
   the slime oozes a copy onto every square it could step to, one after another, as it does in
   bedtime when a square is left open. The copies are a count of the ways out (four is loose, one is
   forced, none is the pop). Then they slide into the square it picks and play goes on. Nothing is
   undone and nothing gets harder: a pile of slimes to chase would punish a mistake with a bigger
   job, and no real board has three kings.
4. **Catch each one** (`#/lab/catch`, 8 puzzles in `src/content/catch.ts`): the copies stay. The
   right first move leaves two or three, each needing its own finishing move; each copy gets the
   board in turn, and after a pop the friends slide back to where it split. A first move that leaves
   a copy with no one-move finish is undone (that copy sticks its tongue out), and so is a finishing
   try that does not pop its copy. Secretly: what "mate in two" means, an answer to every reply. It
   cannot snowball: the count only goes down after the split.
Both sets come from the endgame table itself (`node scripts/generate-chase.ts step|catch`: one table
per board and team covers every way of standing on it). John played these (2026-12-17): good.

5. **The slime's helpers** (`#/lab/help`, 12 puzzles in `src/content/helpers.ts`, rules in
   `src/core/helpers.ts`, built 2026-12-17): gray pieces on the slime's side. One move to pop it, as
   in rung 1, but a move only wins when no helper can take the friend that hit the slime and none
   can step into the line of magic. A wrong try is answered so she sees why (the helper hops onto
   the friend, or steps in the way with a bubble; the slime still eats a lonely friend, oozes copies
   onto its free squares, or just wiggles when it was not hit), and then the move comes back.
   Real chess throughout: a helper may only answer if the slime is not hit afterwards (so a pinned
   helper cannot), helpers wall the slime in like its own pieces (the back-rank checkmate), a
   friend takes a helper by landing on it and another helper may take back, a helper pawn walks and
   bites downward, and no move may leave your own king in a helper's reach. Every puzzle has exactly
   one winning move and at least one "false checkmate" (slime hit, no square of its own, saved by a
   helper): four where a helper takes, four where one blocks, four with both. Tests prove that, and
   that every helper and every friend on the board matters. `node scripts/generate-help.ts` makes
   more (about 770 pass from three million random boards). All twelve were played in headless
   Chrome. Waiting on John's verdict.

6. **Helpers, two moves** (`#/lab/help2`, 12 puzzles in `src/content/helpers2.ts`, built
   2026-12-17): rungs 4 and 5 together, which is a real mate in two. The kid moves, the slime's
   side takes a real turn (the slime steps, or one helper moves, anything the rules allow), and the
   second move must be checkmate. A first move is right only when every answer has a finish. With
   one answer it simply happens (the helper must block; then pop). With two or three they all show
   at once, faint (a slime copy on a square it could step to, a ghost helper where a helper could
   go), then come true one at a time; she pops the slime after each and the board goes back to just
   after her first move for the next. A first move that leaves an answer with no finish plays that
   answer, the slime sticks its tongue out, and both moves come back. A wrong second move is
   answered as in rung 5. The twelve, in order: four where a helper has the only answer to a hit
   (in the last she gives a friend away to pull a helper off its post), five with two or three
   answers (one starts by hopping a knight out of the queen's way), and three "quiet" ones where
   the first move does not hit the slime but leaves it no square, so its pawn has to walk and the
   second move pops it. Tests prove: nothing wins at once, exactly one right first move, a helper
   among the answers, no single second move that finishes them all, every helper and friend
   matters. `node scripts/generate-help2.ts` makes more (about 1,080 pass from 1.2 million boards;
   three quarters are the quiet kind). All twelve were played in headless Chrome. A helper pawn
   never reaches the bottom row in these (no promotion here). Waiting on John's verdict.

7. **The real look** (`#/lab/help/N/real` and `#/lab/help2/N/real`, the "real" button in the lab
   strip, built 2026-12-18): the same 24 puzzles as a chess book would print them. Wooden board;
   the friends are the white pieces, the slime's helpers the black pieces, and the slime is the
   black king. Rules, answers and take-backs are unchanged, so she finds out she has been solving
   real mate-in-ones and mate-in-twos. Everyone kept their eyes (John: fine "as long as it looks
   intentional"): the standard Staunton drawings, untouched, with round stick-on eyes on each
   (`src/ui/RealPiece.tsx`; the knight gets one, in profile). The black king has purple rims and
   all of the slime's moods (worried with a sweat drop, heavy-lidded smug, tongue out). A
   checkmated king does not pop: it tips over toward the middle of the board and stays down. The
   lines of magic, dots, bubble and ghost answers are the same as in the friends look. John
   (2026-12-21): the king's eyes were too high, now where the queen's are; and helper pawns stood
   on the top row, their own back row, where a real pawn can never be. The rules now refuse that
   (`parseHelp`, both generators), and helpers 2, 3, 11 and helpers-2 10 were re-set. A pawn
   one row above the bottom may still land on the bottom row when it answers (helpers 1, 5, 6, 9,
   11); that was not his complaint. He liked the helper puzzles he played. A lab link he opened
   landed on the home screen, so links now forgive a trailing slash, a missing slash or capitals,
   and `?go=lab/help` works where an app drops the # part. John's idea (2026-12-21): as the
   footprints say "four hops", a crossroads at the bottom says "path 1 of 2". Built in helpers 2
   (`src/ui/ForkSign.tsx`): one road forks into a path per answer (two or three, never more), the
   end of the path being played throbs, and a flag is planted on each finished one. The crossroads
   is John's picture (`art/sheets/09-crossroads.png`, sheet 9 of `docs/ART_PROMPTS.md`, baked by
   `scripts/bake-art.py crossroads`); the markers are code, drawn on its empty clearings.
   Beside it (John, 2026-12-21, thinking ahead to puzzles in three moves): a road that does not
   fork says which move this is, a clearing per move (`RoadSign`, sheet 10, `bake-art.py road`).
   Every two-move puzzle shows the road of two; the road of three is baked and waits for puzzles
   in three moves, which should be kept to three lines in all so the crossroads still covers them.
   Both labs
   were played through in this look in headless Chrome. Not built: the plain look with no eyes
   and no lines of magic (the actual chess book). John played every rung by 2026-12-21 and liked
   them all (helpers 2 "went smooth", both real looks "great").

**Getting the ladder to the kids: a home screen that stays small** (`src/ui/Trail.tsx`; a lab
prototype and THE HOME SCREEN on the same day, 2026-12-22). None of the ladder could be found from
the old home screen, and John's worry was that a home screen only gets muddier as modes are added
(seven bubbles and 87 star outlines, already scrolling on a phone). The rule: nothing new ever
gets its own home bubble. Home is four doors, two by two, with today's puzzle centered under them (John's
layout), and every mode is a stretch of road behind a door:

- **Friends** (133 puzzles): the seven friend worlds.
- **Tricky hops** (66): pawn walk, tiptoe, count the hops.
- **Slime** (65): bedtime, the bosses, catch, helpers, helpers 2.
- **Real board** (31): set up the board, then both helper sets in the real look. Three-move
  puzzles and the plain look would go here.

A road runs bottom to top, a clearing per puzzle, a patch of meadow per chapter under that
chapter's sky. A flag stands on each finished clearing and the first unfinished one throbs (the
marks of the crossroads and road signs); the door opens scrolled to it. No stars on home: the
white rim of a door fills with gold as its road is walked. Everything is open, no locks, and the
lab's own modes are saved as finished from here (the real look under the level id plus `-real`).
Each clearing is a raised button, and a chapter's round picture plays that chapter's next puzzle
(John, 2026-12-22: flat dots read as scenery, and he took the upper ones for locked). The road is
John's art, stacked by the game (he did not want a map put together from circles and lines): a
chapter is one meadow made of drawn slices, strips with three or four clearings and a rounded cap
at each end, turned over as needed so the road snakes, with his stickers set on the free grass,
different on every slice. The slices tile: the bake straightens every cut to the same
cross-section, so no join shows (`docs/ART_PROMPTS.md`, sheets 11 and 13; a first try with closed
islands, sheet 12, showed its joins). When the throbbing clearing is scrolled out of sight, a round
button with the same mark and an arrow floats at the edge it went off, and a tap rolls the road
back to it. John made it the real home screen the day it was built: the app opens on the doors
(`#/`), a road is `#/road/<door>`, and the lab links of the prototype still work. The home screen
it replaced, with the pickers under it, is kept at `#/classic` for a grown-up; no kid screen leads
there, and its screens send their home button to the doors. Nothing is locked any more (the old
home opened the friend worlds one at a time). Still open: one shared set of progress for several
kids, and the puzzle pictures the old pickers showed, which the roads do not have.

How it is put together, so that more puzzles stay cheap to add (2026-12-22): `src/content/roads.ts`
is the one table of which puzzle is on which road; `src/ui/roadMap.ts` lays a chapter's map out
(plain arithmetic, nothing random); `src/ui/PlayStop.tsx` holds the screen of each kind of puzzle,
and the roads and the old pickers both play through it; `src/ui/Trail.tsx` only draws.
`tests/roads.test.ts` checks the table and the layout (every puzzle on a road, no id twice, the
road meeting itself at every cut for a chapter of any length), and `npm run walk`
(`scripts/walk.ts`) opens the home screen, every road and every clearing in a headless browser;
the deploy runs both and publishes nothing if either trips. What to touch for a new puzzle, list
or kind of puzzle: README, "Where a puzzle shows up".

Considered, not built: a sticker book (John 2026-11-24: worried that churn and saved progress being
lost, or stickers a kid does not remember earning after a month away, would confuse more than help).

**Done when:** each mechanic has at least 8 solver-checked puzzles. A 4-5 year old can finish a
tuck-the-king-into-bed puzzle, which is a real mate in one, without help.

### Mission map proposal

The mission map is a proposal for ages 4 to 6. Jobs are explained in pictures. A path leads
through a meadow, forest, river and castle hill. Finishing a job changes a spot on the map:
a bridge appears, a lantern lights up or flowers bloom. Neighbours show what they need in a
thought bubble and stay happy when the player returns. Friends wait on a bench until a job
needs them.

The first prototype would let a child choose the friend that can do the job. Other candidates
are delivering a parcel, handing it from one piece to another, making room for a blocked friend
and catching a butterfly that moves after each hop. A mission solver would reuse the movement
rules and track what the goal needs, such as the parcel's position or the butterfly's next step.
Build the map once the friend choice plays well, then add each mission type with at least six
solver-checked puzzles. In a play session, look for a deliberate choice of friend, a mate-in-one
finished without help and a child who wants to visit the neighbours again.

## M5 -- Bridge to the real board

Let kids see, gently, that the friends *are* chess pieces.

- **Board reveal.** In later worlds the grass slowly becomes a checkerboard, and boards grow to 8x8.
- **Friends into pieces.** In the final world, each friend "dresses up" as its Staunton piece and
  keeps its face at first.
- **Set up the board puzzle.** The kid drags every friend to its starting square on an 8x8 board.
- **Printable grown-up card.** One page that shows each friend next to its real piece, to keep
  beside a real chess set.

**Done when:** a kid who finished the game can set up a real board and move every piece correctly
when an adult points to it.

**Status (2026-11-12):** the printable grown-up card is built (`?card`, linked from the grown-up
panel; `src/ui/Card.tsx`). One sheet of US Letter or A4: each friend beside its real piece (the
printed chess symbol), a sentence on how it moves, and a little move picture drawn from the game's
own rules (`src/core/setup.ts`), then a picture of both sides set up with the four setup rules, and
a table of game words against chess words (shooing a guard = capturing, tucking the king in =
checkmate). It also says what the game does not teach yet. The starting squares are tested (rooks
in the corners, a light square on the right, each queen on her own color).

**Set up the board** (`#/setup`) has a chessboard bubble on the home screen. A real 8x8 board with the gray side already
set up and asleep at the top; the friends start mixed up in the middle and each goes on a starting
square of its kind (either rook may take either corner). Seven levels build the position from the
corners in: rooks, knights, bishops, queen and king (the queen has exactly one square), pawns, the
whole back row, everybody. A friend put on a wrong home square just hops back. Variants to compare:
ghosts (a faint friend waits on every square still to fill, and the picked friend's squares get a
ring) or copy (nothing shown: copy the sleeping side). The home screen version uses ghost
pieces and saves a star for each finished puzzle. Both variants are available at `#/lab/setup`.

When the whole side of sixteen stands in Set up the board (levels 5 to 7), the meadow fades to
a wooden chessboard and both sides change into Cburnett's standard Staunton illustrations.
The artwork is bundled with the game and credited in the grown-up panel.

**Status (2026-11-19):** the board reveal reaches the friend worlds. In the last world (all the
friends together, `REVEAL_WORLD` in `src/content/looks.ts`), a first play of each puzzle sits on a
board a little further from the meadow: puzzle 1 is grass, the middle ones dry to golden straw, and
puzzle 15 is the wooden chessboard of the set-up reveal. The colors turn through hue, so the middle
never goes muddy. Replays still roll a surprise theme.

**Status (2026-11-19):** boards grow to 8x8. The same world now ends with three 8x8 puzzles
(`friends-16`..`18`), its friends starting on the bottom row like a real back rank: queen and rook,
queen and bishop around one rock, then bishop and knight. They sit on the wooden board, last in the
climb (the curve test passes: 16.5, 17.7, 20.5, 21.5), and every friend and rock in them is needed.
The size limit is now 8 everywhere (`LIMITS.maxSize`), so the maker offers 7x7 and 8x8 too, and share
links allow the longer code. Random search rarely finds good 8x8 team puzzles (an open board seldom
needs every friend), so these were tuned by hand. Every one-friend world also ends on an 8x8 board
now (`king-16` .. `pawn-16`, on the meadow): one friend, two to five treats, each one the top of its
world's climb (the pawn's needs the queen it becomes, for a treat behind it). These came from a
random search kept only when the score sits just above the world's hardest puzzle and every rock
matters. Played to a win by tapping in headless Chrome, phone and PC.

**Status (2026-11-13):** prompts for the art these need (and for the rest of the game's pictures)
are in `docs/ART_PROMPTS.md`: one image-generator sheet per set, flat colors traced to small SVG.

## M6 -- Grown-up tools

This is for parents and teachers. All of it lives behind the gear-hold gate and stays on the device.

- **What they know.** For each piece, show how many puzzles the kid solved without the hint hand.
  Nothing is uploaded.
- **Maker upgrades.** Add undo, starter templates, a "make it harder" suggestion from the solver,
  and a way to play a short series of shared puzzles from a single link.
- **Classroom share.** A link opens a set of puzzles a teacher picked, in order.

**Done when:** a parent can answer "does my kid know how the knight moves?" from the panel.

**Status (2026-11-12):** "what they know" is built. Every win now records whether the hint hand
showed since the puzzle was opened (`own` in the saved progress). "Start over" or a rewind does not
wipe that: a kid who saw the answer and started again did not find it alone. Opening the puzzle
again later is a fresh chance, and a puzzle finished alone then counts from then on. The grown-up panel has a "What they know" table
(`src/core/knows.ts`): one row per friend, plus rows for attacked squares, captures, safe captures,
pawn races and checkmate, each with "N of M alone" and a badge that turns to "Knows it" after 5
different puzzles finished alone. Wins from before this was counted are simply not known until the
puzzle is played again.

**Status (2026-11-12):** the maker upgrades and the classroom share are built, so every build item
of this milestone is done:
- **Undo** in the maker (one paint stroke is one step, up to 200 steps).
- **Start from** any built-in puzzle, now grouped by friend and numbered easiest to hardest.
- **Make it a bit harder** (`src/core/harder.ts`): the solver tries a rock or a treat on every empty
  square and takes the smallest change that raises the difficulty score by at least half a point
  while the puzzle still finishes in 10 moves or fewer, so pressing it again climbs gently. It says
  what it added, and when nothing small is left.
- **A set of puzzles in one link** (`?p=<code>_<code>_...`, up to 12; `decodeSet` in
  `src/core/share.ts`): built in the maker with "Add this puzzle to the set", kept on that device
  across reloads, played in order with a star per puzzle. This is the classroom share: nothing is
  uploaded, the puzzles are in the link itself. Old single-puzzle links still open.
Still open: a real parent or teacher trying it.

An independent review of that night's commits (2026-11-12) found ten defects, none of which could
leave a kid stuck: the "alone" count was too generous after a hint and wrong around a slow drag in
bedtime, the table overflowed narrow phones, undo missed some paint strokes, "make it a bit harder"
could freeze the page or give a misleading message on big puzzles, and the high-contrast board did
not reach bedtime. All are fixed, each with a check.

Dropped (John, 2026-11-06): a "wind down after a set playtime" timer. It would guess wrong about
when a kid is done more often than it helped.

## M7 -- Wider reach (someday)

- **Other languages.** Kid screens have no words, so only the grown-up panel and the maker need
  translating.
- **App stores.** Wrap the web app as a store app only if that adds no ads and no tracking.
- **More senses.** Try a subtle vibration on each hop and a high-contrast board theme. Make sure
  the tune and the treat sounds carry meaning on their own.

**Status (2026-11-12):** both "more senses" tries are built as grown-up toggles, off by default and
saved on the device (`src/ui/senses.ts`):
- **High-contrast board**: white and slate squares in a near-black frame on every board in the
  game, a line between squares, and a dark edge around friends, guards, treats, rocks and hop spots.
- **A tiny buzz on each hop** (12 ms), a longer one for a treat and a little pattern for a win.
  Only offered where the browser can vibrate (most Android devices; iPhone and iPad cannot).
Still to do: check on a real low-vision screen and a real Android tablet, and the "sounds carry
meaning on their own" listen-through.

---

## How we work

- Every milestone starts and ends with `npm test` green.
- Do a real-toddler play-test before calling a milestone done. Adult play-testing does not count.
  What to watch for is in `docs/PLAY_TEST.md`.
- Keep new mechanics in `src/core` as pure, tested code before they get any art.
- Cut scope before breaking a rule from "Rules that never change".
