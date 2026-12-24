// Solve log (v1.53) in the browser at 390×844: node tools/stats.pw.mjs [--chrome /path] [--out /tmp/stats]
// Needs Playwright and a static server for this folder (default http://localhost:8765/):
//   python3 -m http.server 8765        (from corgidoku/)
// Checks: db.uid and the backfill on first launch (steps filled once the files load, idempotent on reload);
// a real solve of today's Cozy daily with a wrong paw, its take-back, Start over, a mistake and a Sniff,
// logged once with the right counts and outfit; a replay doesn't log; Snack break keeps the counts; a
// re-climbed hold logs rc: 1; the kids are logged; the field report has the new columns; no console errors.
import { mkdirSync, readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { testPage, versionOf } from './page.mjs';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const arg = (k, d) => { const i = process.argv.indexOf(`--${k}`); return i > 0 ? process.argv[i + 1] : d; };
const URL = arg('url', 'http://localhost:8765/'), OUT = arg('out', '/tmp/stats');
mkdirSync(OUT, { recursive: true });
const VERSION = versionOf(ROOT);
const FILE = { cozy: 'puzzles.json', hard: 'puzzles-hard.json', kids: 'puzzles-kids.json' };
const DATA = Object.fromEntries(Object.entries(FILE).map(([k, f]) => [k, JSON.parse(readFileSync(join(ROOT, f)))]));
const sol = (p) => [...p.s].map(Number);
const pad = (x) => String(x).padStart(2, '0');
const d0 = new Date(), TODAY = `${d0.getFullYear()}-${pad(d0.getMonth() + 1)}-${pad(d0.getDate())}`;
const dailyOf = (m, iso) => DATA[m].daily.find((x) => x.date === iso);

const browser = await chromium.launch({ executablePath: arg('chrome', '/usr/bin/google-chrome') });
const errors = [];
// seenZoom and thanks: Zoomies Week (Dec 14-20) and Halina's special delivery (v1.67; a blank name is Halina) would
// open their takeovers over the test's taps. tools/zoom.pw.mjs and tools/thanks.pw.mjs cover those.
// zoomCatchHi (v1.70): the once-a-day Zoomies catch-up pop-up, which would open over the first tap until Dec 25.
const base = (extra = {}) => ({ weekHi: '9999-12-31', zoomCatchHi: '9999-12-31', seenHelp: true, seenExtreme: true, seenPaws: true, seenWild: true, seenZoom: true, thanks: { 'cord-2026': '2026-12-14' }, shopV: 3, coins: 500, settings: { mode: 'cozy', timer: true }, progress: {}, paid: {}, summits: {}, ...extra });

async function open(store, player = null) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, serviceWorkers: 'block' });
  await testPage(ctx, errors, { blank: false });
  await ctx.addInitScript(([s, p]) => {
    if (sessionStorage.getItem('seeded')) return;
    sessionStorage.setItem('seeded', '1');
    localStorage.clear();
    for (const [k, v] of Object.entries(s)) localStorage.setItem(k, JSON.stringify(v));
    if (p) localStorage.setItem('corgidoku:player', p);
  }, [store, player]);
  const page = await ctx.newPage();
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('response', (r) => { if (r.status() >= 400 && !r.url().endsWith('/favicon.ico')) errors.push(`${r.status()} ${r.url()}`); });
  await page.goto(URL);
  await page.waitForSelector('#go-climb');
  await page.waitForTimeout(300);
  return { ctx, page };
}
const db = (page, key = 'corgidoku:v1') => page.evaluate((k) => JSON.parse(localStorage.getItem(k)), key);
const cell = (page, i) => page.locator('#board > *').nth(i);
const tapOnce = async (page, i) => { await cell(page, i).click(); await page.waitForTimeout(650); }; // past the 560 ms double-tap window
const tapTwice = (page, i) => cell(page, i).dblclick();
async function solveBoard(page, s, n) { for (let r = 0; r < n; r++) { const v = await cell(page, r * n + s[r]).getAttribute('data-v'); if (v !== 'c') await tapTwice(page, r * n + s[r]); } }
const winSheet = (page) => page.waitForSelector('#home3', { timeout: 9000 });
const closeAny = async (page) => { for (const id of ['#home3', '#home2', '#no']) if (await page.locator(id).isVisible().catch(() => false)) await page.click(id); };

// ---------- 1. backfill on first launch, today's Cozy daily, replay ----------
{
  const worn = { head: 'tiara', neck: 'bandana', scene: 'lawn' };
  const store = { 'corgidoku:v1': base({
    worn, owned: ['tiara', 'bandana'], scenes: ['lawn'],
    progress: {
      'd:2026-12-01': { cells: '0'.repeat(36), solved: true, solvedAt: '2026-12-01', best: 211, mistakes: 2, hints: 1 },
      'hd:2026-11-20': { cells: '0'.repeat(81), solved: false, solvedAt: '2026-11-22', best: 640, mistakes: 0, hints: 0 },
    },
    paid: { 'd:2026-12-01': 20, 'hd:2026-11-20': 6, 'c:4': 2 },
  }) };
  const { ctx, page } = await open(store);
  let D = await db(page);
  assert.match(D.uid, /^[0-9a-f]{16}$/, 'uid made');
  const uid = D.uid;
  assert.deepEqual(D.log.map((e) => e.id).sort(), ['c:4', 'd:2026-12-01', 'hd:2026-11-20']);
  for (const e of D.log) assert.equal(e.bf, 1);
  const bd = D.log.find((e) => e.id === 'd:2026-12-01');
  assert.deepEqual([bd.k, bd.md, bd.at, bd.t, bd.n, bd.st], ['daily', 'cozy', '2026-12-01', 211, dailyOf('cozy', '2026-12-01').n, dailyOf('cozy', '2026-12-01').st], 'backfill + steps filled');
  assert.equal(bd.m, undefined, 'no mistakes on a backfilled entry');
  assert.equal(D.log.find((e) => e.id === 'hd:2026-11-20').k, 'past');
  assert.equal(D.log.find((e) => e.id === 'c:4').st, DATA.cozy.campaign[3].st);
  await page.screenshot({ path: `${OUT}/1-home.png` });
  // Reload: nothing new.
  await page.reload(); await page.waitForSelector('#go-climb'); await page.waitForTimeout(300);
  D = await db(page);
  assert.equal(D.uid, uid, 'uid kept'); assert.equal(D.log.length, 3, 'backfill is idempotent');

  // Today's Cozy daily, played for real.
  const P = dailyOf('cozy', TODAY), s = sol(P), n = P.n, spot = (r) => r * n + s[r];
  await page.click('#go-daily'); await page.waitForSelector('#board > *');
  await tapOnce(page, spot(0)); // a No corgi paw on a corgi spot
  let pr = (await db(page)).progress[`d:${TODAY}`];
  assert.deepEqual([pr.ct.pw, pr.ct.pwx, pr.ct.pwr, pr.ct.tp], [1, 1, 0, 1], 'wrong paw counted when placed');
  await page.waitForTimeout(1500); // past the 2 s tap-off grace (v1.55), so this is a take-back
  await tapOnce(page, spot(0)); // taken back
  pr = (await db(page)).progress[`d:${TODAY}`];
  assert.deepEqual([pr.ct.pwx, pr.ct.pwr], [1, 1]);
  await page.click('#restart'); await page.click('#ok');
  pr = (await db(page)).progress[`d:${TODAY}`];
  assert.deepEqual([pr.ct.pwx, pr.ct.pwr, pr.ct.tp], [1, 1, 2], 'Start over keeps the counts');
  // A Maybe paw on a corgi spot, then Undo.
  await page.click('#swatches .sw[data-k="1"]');
  await tapOnce(page, spot(1));
  await page.waitForTimeout(1500); // past the 2 s grace (v1.56), so this Undo is a take-back
  await page.click('#undo');
  await page.click('#swatches .sw[data-k="0"]');
  pr = (await db(page)).progress[`d:${TODAY}`];
  assert.deepEqual([pr.ct.pwx, pr.ct.pxb, pr.ct.pwr, pr.ct.un], [2, 1, 2, 1], 'brainstorm wrong paw, taken back by Undo');
  // v1.55: tapping off a paw within 2 s of putting it down (a swipe or a tap) cancels it; later it's a take-back.
  const dragRow = async (r) => {
    const a = await cell(page, r * n).boundingBox(), b = await cell(page, r * n + n - 1).boundingBox();
    await page.mouse.move(a.x + a.width / 2, a.y + a.height / 2); await page.mouse.down();
    for (let k = 1; k <= 12; k++) await page.mouse.move(a.x + a.width / 2 + ((b.x - a.x) * k) / 12, a.y + a.height / 2, { steps: 2 });
    await page.mouse.up();
  };
  await dragRow(3);
  pr = (await db(page)).progress[`d:${TODAY}`];
  assert.deepEqual([pr.ct.pw, pr.ct.pwx], [2 + n, 3], 'the swipe counted');
  await tapOnce(page, spot(3)); // the swipe's paw on the corgi spot, tapped off at once
  pr = (await db(page)).progress[`d:${TODAY}`];
  assert.deepEqual([pr.ct.pw, pr.ct.pwx, pr.ct.pwr], [1 + n, 2, 2], 'a quick tap-off cancels the swiped paw');
  const miss = 4 * n + (s[4] === 0 ? 1 : 0);
  await tapOnce(page, miss); await tapOnce(page, miss); // a misclick, tapped off 0.65 s later
  pr = (await db(page)).progress[`d:${TODAY}`];
  assert.deepEqual([pr.ct.pw, pr.ct.pwr], [1 + n, 2], 'a quick tap-off cancels a misclick');
  await page.waitForTimeout(2100);
  const late = 3 * n + [...Array(n).keys()].find((c) => c !== s[3]);
  await tapOnce(page, late);
  pr = (await db(page)).progress[`d:${TODAY}`];
  assert.deepEqual([pr.ct.pw, pr.ct.pwr], [1 + n, 3], 'after 2 s it counts as taking it back');
  // v1.56: a swipe undone at once doesn't count at all.
  await dragRow(4);
  await page.click('#undo');
  pr = (await db(page)).progress[`d:${TODAY}`];
  assert.deepEqual([pr.ct.pw, pr.ct.pwx, pr.ct.pwr, pr.ct.un], [1 + n, 2, 3, 2], 'a quick Undo cancels the swipe');
  await page.click('#clearpaws'); // the other n - 2 swiped paws: taken back
  pr = (await db(page)).progress[`d:${TODAY}`];
  assert.deepEqual([pr.ct.pw, pr.ct.pwx, pr.ct.pxb, pr.ct.pwr, pr.ct.un], [1 + n, 2, 1, n + 1, 2]);
  // A wrong corgi: a mistake.
  const wrong = s[0] === 0 ? 1 : 0;
  await tapTwice(page, wrong); await page.waitForTimeout(800);
  // Sniff (free in Cozy): where to look, then the answer, then the answer again (still 1).
  await page.click('#hint'); await page.waitForTimeout(200);
  await page.click('#hint'); await page.waitForTimeout(200);
  await page.click('#hint'); await page.waitForTimeout(200);
  pr = (await db(page)).progress[`d:${TODAY}`];
  assert.deepEqual([pr.mistakes, pr.hints, pr.ct.sa], [1, 1, 1], 'Sniff look 1, answer 1');
  await page.waitForTimeout(1200); // a little clock
  await solveBoard(page, s, n);
  await winSheet(page);
  await page.screenshot({ path: `${OUT}/2-win.png` });
  D = await db(page);
  assert.equal(D.log.length, 4);
  const e = D.log.at(-1);
  assert.deepEqual([e.id, e.k, e.md, e.d, e.n, e.st, e.m, e.sl, e.sa, e.cp, e.pwx, e.pxb, e.pwr, e.un, e.ap, e.rx, e.v], [`d:${TODAY}`, 'daily', 'cozy', TODAY, n, P.st, 1, 1, 1, n, 2, 1, n + 1, 2, 1, 0, VERSION]);
  assert.equal(e.pw, 1 + n); assert.ok(e.tp >= 3 + 2 + 2 * n, `taps ${e.tp}`);
  assert.deepEqual(e.fit, worn, 'outfit snapshot');
  assert.ok(e.t >= 1 && Math.abs(e.t - D.progress[`d:${TODAY}`].best) <= 1, 'time = the game clock');
  assert.match(e.at, /^\d{4}-\d\d-\d\dT/);
  assert.equal(e.bf, undefined); assert.equal(e.rc, undefined); assert.equal(e.ps, undefined);
  assert.ok(JSON.stringify(e).length < 300, `entry size ${JSON.stringify(e).length}`);
  // Replay: Start over on the solved board and solve again. Not logged.
  await page.click('#home3'); await page.click('#go-daily'); await page.waitForSelector('#board > *');
  await page.click('#restart'); await page.click('#ok');
  await solveBoard(page, s, n);
  await winSheet(page);
  assert.equal((await db(page)).log.length, 4, 'a replay is not logged');
  // The field report carries the logged stats as extra columns (blank for backfilled solves).
  await page.click('#home3');
  await page.evaluate(() => { window.__rep = null; Object.defineProperty(navigator, 'share', { value: undefined, configurable: true }); navigator.clipboard.writeText = (t) => { window.__rep = t; return Promise.resolve(); }; });
  await page.click('#go-set'); await page.click('#s-report');
  const rep = await page.evaluate(() => window.__rep);
  const [, head, ...rows] = rep.split('\n');
  assert.match(head, /,flips,taps,corgis,paws,wrongpaws,brainstormwrong,pawsback,undos,answers,autopaws,relaxed$/);
  const row = rows.find((r) => r.includes(`d:${TODAY}`)).split(',');
  assert.deepEqual(row.slice(-8), [1 + n, 2, 1, n + 1, 2, 1, 1, 0].map(String), 'report columns');
  assert.ok(rows.find((r) => r.includes('d:2026-12-01')).endsWith(',,,,,,,,,,'), 'backfilled: blank');
  await ctx.close();
}

// ---------- 2. Snack break keeps the counts; Hard daily logged once ----------
{
  const { ctx, page } = await open({ 'corgidoku:v1': base({ settings: { mode: 'hard', timer: true, relaxed: false } }) });
  const P = dailyOf('hard', TODAY), s = sol(P), n = P.n, spot = (r) => r * n + s[r];
  await page.click('#go-daily'); await page.waitForSelector('#board > *');
  await tapOnce(page, spot(2)); // wrong paw
  // Three wrong corgis in row 1: Snack break.
  const wrongs = [...Array(n).keys()].filter((c) => c !== s[1]).slice(0, 3);
  for (const c of wrongs) { await tapTwice(page, 1 * n + c); await page.waitForTimeout(800); }
  await page.waitForSelector('#again');
  await page.screenshot({ path: `${OUT}/3-snack.png` });
  await page.click('#again');
  const pr = (await db(page)).progress[`hd:${TODAY}`];
  assert.deepEqual([pr.mistakes, pr.ct.pwx, pr.ct.pw], [3, 1, 1], 'Snack break keeps mistakes and paw counts');
  await solveBoard(page, s, n);
  await winSheet(page);
  const D = await db(page);
  assert.equal(D.log.length, 1);
  assert.deepEqual([D.log[0].k, D.log[0].md, D.log[0].m, D.log[0].pwx, D.log[0].cp, D.log[0].rx], ['daily', 'hard', 3, 1, n, 0]);
  await ctx.close();
}

// ---------- 3. a re-climbed hold logs rc: 1 (Holden, Chill Climb); a puzzle in progress before v1.53 gets ps ----------
{
  const P1 = DATA.kids.campaign[0], P2 = DATA.kids.campaign[1];
  const kid = base({ settings: { mode: 'kids', relaxed: true, timer: false, easyTap: true, dressBoard: true }, shopV: 3, coins: 100,
    paid: { 'kc:1': 15 }, // hold 1 paid, then Restart Climb dropped its progress
    log: [{ id: 'kc:1', k: 'climb', md: 'chill', at: '2026-12-05T10:00:00.000Z', n: 4, st: P1.st, t: 30, m: 2, bf: undefined }], uid: '0123456789abcdef',
    progress: { 'kc:2': { cells: '1' + '0'.repeat(P2.n * P2.n - 1), elapsed: 20, treats: 3, mistakes: 0, hints: 0 } }, // in progress before the update
  });
  const { ctx, page } = await open({ 'corgidoku:v1': base(), 'corgidoku:v1:holden': kid }, 'holden');
  const K = 'corgidoku:v1:holden';
  let D = await db(page, K);
  assert.equal(D.uid, '0123456789abcdef', 'kid uid kept');
  assert.equal(D.log.length, 1, 'nothing to backfill: kc:1 is already logged');
  await page.click('#go-climb');
  await page.locator('.hold[data-i="1"]').click(); await page.waitForSelector('#board > *');
  await solveBoard(page, sol(P1), P1.n);
  await winSheet(page);
  D = await db(page, K);
  assert.equal(D.log.length, 2); assert.equal(D.log[1].rc, 1, 're-climb marked');
  assert.deepEqual([D.log[1].md, D.log[1].k, D.log[1].rx, D.log[1].m], ['chill', 'climb', 1, 0]);
  await page.screenshot({ path: `${OUT}/4-kid.png` });
  await page.click('#next'); await page.waitForSelector('#board > *');
  await solveBoard(page, sol(P2), P2.n);
  await winSheet(page);
  D = await db(page, K);
  assert.equal(D.log.at(-1).id, 'kc:2'); assert.equal(D.log.at(-1).ps, 1, 'started before v1.53'); assert.equal(D.log.at(-1).rc, undefined);
  await ctx.close();
}

await browser.close();
assert.deepEqual(errors.filter((e) => !/^Failed to load resource: .* 404/.test(e)), [], 'no console errors'); // 404s are checked by URL above
console.log(`stats browser tests passed (screenshots in ${OUT})`);
