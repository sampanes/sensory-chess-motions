// Walk through the built game in a headless browser, the way a kid's finger
// would: `npm run build`, then `npm run walk`. The deploy runs it too, so a home
// screen that does not open, a road with a puzzle that crashes, or a win that
// is not saved never reaches the kids.
//
// It uses Playwright's own browser if there is one (`npx playwright install chromium`), and
// otherwise a Chrome or Edge that is installed on the computer, as on the deploy's runner.
//
// What it checks, on the real `dist/index.html`:
//   - home is four doors and today's puzzle, and fits a small phone without scrolling
//   - every door opens its road, with a clearing per puzzle and one that throbs
//   - EVERY stop of EVERY road opens its puzzle (no crash, a board on the screen)
//   - a win is saved, plants a flag, and "next" goes to the next clearing
//   - the find-my-spot button shows when the throbbing clearing is out of sight
//   - the links of the old home screen still work, and its pickers lead home to the doors
//   - nothing threw an error on the way

import { existsSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { chromium, type Browser, type Page } from 'playwright';
import { BEDTIME_LEVELS } from '../src/content/bedtime.ts';
import { HELP_LEVELS } from '../src/content/helpers.ts';
import { DOOR_IDS, DOORS, roadLength, stopsOf } from '../src/content/roads.ts';
import { WORLDS } from '../src/content/worlds.ts';
import { mustParseHelp, winningMoves } from '../src/core/helpers.ts';
import { STORAGE_KEY, type Progress } from '../src/core/progress.ts';

const built = fileURLToPath(new URL('../dist/index.html', import.meta.url));
if (!existsSync(built)) {
  console.error('dist/index.html is not there: run `npm run build` first');
  process.exit(1);
}
const base = pathToFileURL(built).href;

const errors: string[] = [];
let failed = 0;
function check(what: string, ok: boolean, saw = ''): void {
  if (!ok) failed++;
  if (!ok || process.argv.includes('--all')) console.log(ok ? 'ok  ' : 'FAIL', what, saw);
}

async function launch(): Promise<Browser> {
  const tried: string[] = [];
  for (const channel of [undefined, 'chrome', 'msedge', 'chromium']) {
    try {
      const browser = await chromium.launch(channel ? { channel } : {});
      console.log(`walking with ${channel ?? "Playwright's own browser"} ${browser.version()}`);
      return browser;
    } catch (e) {
      tried.push(`${channel ?? 'own'}: ${String(e).split('\n')[0]}`);
    }
  }
  console.error(`no browser to walk with\n${tried.join('\n')}`);
  process.exit(1);
}
const browser = await launch();
const PHONE = { width: 390, height: 844 };

async function open(viewport: { width: number; height: number }, saved?: Progress): Promise<Page> {
  const context = await browser.newContext({ viewport, hasTouch: true });
  const page = await context.newPage();
  page.on('pageerror', (e) => errors.push(`${page.url().replace(base, '')}: ${e}`));
  if (saved) {
    await page.goto(base);
    await page.evaluate(([key, value]) => localStorage.setItem(key, value), [STORAGE_KEY, JSON.stringify(saved)]);
  }
  await page.goto(base);
  await page.waitForSelector('.screen');
  return page;
}

const hash = (page: Page) => page.evaluate(() => window.location.hash);
/** The screen is drawn a moment after the address changes: wait two frames for it. */
const drawn = (page: Page) => page.evaluate(() => new Promise<void>((done) => requestAnimationFrame(() => requestAnimationFrame(() => done()))));
/** Go to a screen by its address, without loading the page again. */
async function go(page: Page, to: string): Promise<void> {
  await page.evaluate((h) => { window.location.hash = h; }, to);
  await page.waitForFunction((h) => window.location.hash === h, to);
  await drawn(page);
}
/** Wait until the address is `to` (true), or give up after a few seconds (false). */
async function arrives(page: Page, to: string | RegExp): Promise<boolean> {
  const source = typeof to === 'string' ? null : to.source;
  return page
    .waitForFunction(([want, re]) => (re ? new RegExp(re).test(window.location.hash) : ['', '#/'].includes(want!) ? ['', '#/'].includes(window.location.hash) : window.location.hash === want), [typeof to === 'string' ? to : null, source] as const, { timeout: 5000 })
    .then(() => drawn(page).then(() => true), () => false);
}
const count = (page: Page, selector: string) => page.locator(selector).count();
/** Wait until the four doors are on the screen (true), or give up (false): the screen is drawn a moment after the address changes. */
const doors = (page: Page) => page.waitForFunction(() => document.querySelectorAll('.trail-door').length === 4, undefined, { timeout: 5000 }).then(() => true, () => false);
const homeButton = (page: Page) => page.locator('[aria-label="Home"]').first();
const met = WORLDS.map((w) => w.id);
const fresh: Progress = { done: [], own: [], metWorlds: [], unlockAll: false, muted: true };

// ---- Home, at three sizes ----------------------------------------------------
for (const [name, viewport] of [['a small phone', { width: 320, height: 568 }], ['a phone on its side', { width: 844, height: 390 }], ['a desktop', { width: 1280, height: 800 }]] as const) {
  const page = await open(viewport, fresh);
  check(`home on ${name}: four doors and today`, (await count(page, '.trail-door')) === 4 && (await count(page, '.trail-today .world-bubble')) === 1);
  const tall = await page.evaluate(() => document.documentElement.scrollHeight);
  check(`home on ${name} does not scroll`, tall <= viewport.height, `${tall} of ${viewport.height}`);
  await page.context().close();
}

// ---- A new player: every door, its road, a puzzle, and back -------------------
{
  const page = await open(PHONE, fresh);
  for (const [i, id] of DOOR_IDS.entries()) {
    await go(page, '#/');
    await page.locator('.trail-door').nth(i).click();
    check(`${id}: the door opens its road`, await arrives(page, `#/road/${id}`), await hash(page));
    await page.waitForSelector('.trail-stop');
    check(`${id}: a clearing per puzzle`, (await count(page, '.trail-stop')) === roadLength(id), `${await count(page, '.trail-stop')} of ${roadLength(id)}`);
    check(`${id}: one clearing throbs, and it is the first`, (await count(page, '.trail-stop.now')) === 1 && (await page.locator('.trail-stop').first().getAttribute('class'))!.includes('now'));
    check(`${id}: a sign per chapter`, (await count(page, '.trail-sign')) === DOORS[id].chapters.length);
    await page.locator('.trail-stop.now').click();
    check(`${id}: the clearing opens its puzzle`, await arrives(page, `#/road/${id}/1`), await hash(page));
    await homeButton(page).click();
    check(`${id}: the puzzle goes back to its road`, await arrives(page, `#/road/${id}`), await hash(page));
    await homeButton(page).click();
    check(`${id}: the road goes back to the doors`, (await arrives(page, '#/')) && (await doors(page)), await hash(page));
  }
  // A friend nobody has met yet says hello first.
  await go(page, '#/road/friends/1');
  check('a new friend is met before its first puzzle', (await count(page, '.screen.meet')) === 1);
  await go(page, '#/');
  await page.locator('.trail-today .world-bubble').click();
  check("today's bubble opens today's puzzle", (await arrives(page, '#/today')) && (await page.waitForSelector('.board', { timeout: 5000 }).then(() => true, () => false)));
  await homeButton(page).click();
  check('today goes back to the doors', (await arrives(page, '#/')) && (await doors(page)));
  await page.context().close();
}

// ---- Every stop of every road opens its puzzle ---------------------------------
{
  const page = await open(PHONE, { ...fresh, metWorlds: met });
  for (const id of DOOR_IDS) {
    let opened = 0;
    const stops = stopsOf(DOORS[id]);
    for (const [i, stop] of stops.entries()) {
      const before = errors.length;
      await go(page, `#/road/${id}/${i + 1}`);
      const ok = await page.waitForSelector('.screen.play .board, .screen.play .board-layer, .screen.play svg', { timeout: 5000 }).then(() => true, () => false);
      if (ok && errors.length === before) opened++;
      else check(`${id} ${i + 1} (${stop.id}) opens`, false, errors.slice(before).join(' | '));
    }
    check(`${id}: all ${stops.length} puzzles open`, opened === stops.length, `${opened} of ${stops.length}`);
  }
  // A number past the end of a road is the road itself.
  await go(page, `#/road/slime/${roadLength('slime') + 1}`);
  check('a puzzle number past the end shows the road', (await count(page, '.trail-stop')) === roadLength('slime'));
  await page.context().close();
}

// ---- A win: saved, a flag on the road, and on to the next clearing --------------
{
  const page = await open(PHONE, { ...fresh, metWorlds: met });
  const stops = stopsOf(DOORS.slime);
  const at = stops.findIndex((s) => s.id === HELP_LEVELS[0].id);
  await go(page, `#/road/slime/${at + 1}`);
  await page.waitForSelector('.board-layer');
  await page.waitForTimeout(500);
  const puzzle = mustParseHelp(HELP_LEVELS[0].grid);
  const [friend, to] = winningMoves(puzzle, puzzle.start)[0];
  const tap = async (square: number) => {
    const box = (await page.locator('.board-layer').boundingBox())!;
    await page.mouse.click(box.x + (((square % puzzle.cols) + 0.5) * box.width) / puzzle.cols, box.y + ((Math.floor(square / puzzle.cols) + 0.5) * box.height) / puzzle.rows);
    await page.waitForTimeout(160);
  };
  await tap(puzzle.start.friends[friend]);
  await tap(to);
  const won = await page.waitForSelector('.go-btn', { timeout: 15000 }).then(() => true, () => false);
  check('the winning move of the first helper puzzle wins it', won);
  const saved = await page.evaluate((key) => JSON.parse(localStorage.getItem(key) ?? '{}').done, STORAGE_KEY);
  check('the win is saved under the puzzle id', JSON.stringify(saved) === JSON.stringify([HELP_LEVELS[0].id]), JSON.stringify(saved));
  if (won) await page.locator('.go-btn').click({ force: true });
  check('"next" goes to the next clearing', await arrives(page, `#/road/slime/${at + 2}`), await hash(page));
  await homeButton(page).click();
  await arrives(page, '#/road/slime');
  await page.waitForSelector('.trail-stop');
  check('a flag stands on the finished clearing', (await count(page, '.trail-stop.done')) === 1 && (await count(page, '.trail-stop[aria-label$=", done"]')) === 1);
  await go(page, '#/');
  check('the door of that road shows the progress', (await doors(page)) && (await count(page, '.trail-door .trail-ring')) === 1);
  await page.context().close();
}

// ---- Find my spot ---------------------------------------------------------------
{
  // Part of the way up the Friends road, so there is road on both sides of the spot.
  const ids = (levels: readonly { id: string }[], n = levels.length) => levels.slice(0, n).map((l) => l.id);
  const done = [...WORLDS.slice(0, 3).flatMap((w) => ids(w.levels)), ...ids(WORLDS[3].levels, 7), ...ids(BEDTIME_LEVELS, 11)];
  for (const [name, viewport] of [['phone', PHONE], ['desktop', { width: 1280, height: 800 }]] as const) {
    const page = await open(viewport, { ...fresh, done, own: done, metWorlds: met });
    await go(page, '#/road/friends');
    await page.waitForSelector('.trail-stop.now');
    await page.waitForTimeout(400);
    const inSight = () => page.evaluate(() => { const r = document.querySelector('.trail-stop.now')!.getBoundingClientRect(); return r.top > 84 && r.bottom < window.innerHeight; });
    const button = (way: string) => page.waitForSelector(`.trail-find.${way}`, { timeout: 5000 }).then(() => true, () => false);
    const back = () => page.waitForFunction(() => {
      const r = document.querySelector('.trail-stop.now')!.getBoundingClientRect();
      return r.top > 84 && r.bottom < window.innerHeight && !document.querySelector('.trail-find');
    }, undefined, { timeout: 8000 }).then(() => true, () => false);
    check(`find my spot, ${name}: the road opens on the spot, with no button`, (await inSight()) && (await count(page, '.trail-find')) === 0);
    check(`find my spot, ${name}: every finished clearing has a flag`, (await count(page, '.trail-stop.done')) === done.length - 11, `${await count(page, '.trail-stop.done')}`);
    await page.evaluate(() => window.scrollBy(0, -1400));
    check(`find my spot, ${name}: scrolled up the road, the button points down`, await button('down'));
    await page.locator('.trail-find').click();
    check(`find my spot, ${name}: a tap brings the spot back and the button goes`, await back());
    await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
    check(`find my spot, ${name}: at the foot of the road, the button points up`, await button('up'));
    await page.locator('.trail-find').click();
    check(`find my spot, ${name}: a tap brings the spot back again`, await back());
    await page.context().close();
  }
}

// ---- The links and pickers from before the doors ---------------------------------
{
  const page = await open(PHONE, { ...fresh, metWorlds: met });
  for (const old of ['#/lab/home', '#/home', '#/nonsense']) {
    await go(page, '#/bed');
    await go(page, old);
    check(`${old} shows the doors`, await doors(page));
  }
  await go(page, '#/lab/road/friends');
  check('#/lab/road/friends shows the Friends road', (await count(page, '.trail-stop')) === roadLength('friends'));
  await go(page, '#/lab/today');
  check("#/lab/today opens today's puzzle", await page.waitForSelector('.board', { timeout: 5000 }).then(() => true, () => false));
  for (const old of ['#/bed', '#/bed/3', '#/friends', '#/tiptoe', '#/tiptoe/2', '#/pawn/2', '#/setup', '#/setup/2', '#/boss', '#/boss/rook', '#/w/rook', '#/w/rook/2', '#/lab/help2', '#/lab/count']) {
    const before = errors.length;
    await go(page, old);
    check(`${old} still opens its own screen`, (await count(page, '.trail-door')) === 0 && (await count(page, '.screen')) === 1 && errors.length === before);
  }
  await go(page, '#/bed');
  await homeButton(page).click();
  check('the old bedtime picker goes home to the doors', (await arrives(page, '#/')) && (await doors(page)), await hash(page));
  await go(page, '#/classic');
  check('#/classic shows the home screen from before the doors', (await count(page, '.trail-door')) === 0 && (await count(page, '.world-bubble')) >= 6);
  await page.context().close();
}

await browser.close();
check('nothing threw an error', errors.length === 0, errors.join(' | '));
console.log(failed ? `${failed} FAILED` : 'the walk went through: every check passed');
process.exit(failed ? 1 : 0);
