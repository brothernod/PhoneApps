// Zoomies Week (v1.65) in the browser at 390×844, with the clock set to the event dates:
//   node tools/zoom.pw.mjs [--chrome /path] [--out /tmp/zoom]
// Needs Playwright, Chrome, `python3 -m http.server 8765` in this folder, and `npm install` in server/ once (it
// starts its own fresh board with `wrangler dev --local` on port 8792; Halina's runs are posted to it).
// Checks: the welcome takeover and the home card; a Hard run with a spin-out on lap 2 (taps locked, the board
// cleared, turned and recolored, the clock still running); the finish card; the Family card hidden, then shown;
// the next morning's results sheet paying once; the Monday goggles, Sunday's all-7 paw and the Dec 21 final
// with a helmet; ballast on (the fade-in with taps locked); a run started at 11:58 pm finishing after
// midnight for its date, one left open past 3 am closing, results waiting until 3 am; kids see nothing; no
// console errors. Mockups for review: 1-home-card, 2-spin-out, 3-finish-card, 4-results (in --out).
import { mkdirSync, readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { testPage } from './page.mjs';
import { startWorker } from './family-seed.mjs';
import { transformBoard } from '../engine.js';
import { SCENES, FRAMES, zoomLadder } from '../shop.js';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const arg = (k, d) => { const i = process.argv.indexOf(`--${k}`); return i > 0 ? process.argv[i + 1] : d; };
const URL = arg('url', 'http://localhost:8765/'), OUT = arg('out', '/tmp/zoom');
mkdirSync(OUT, { recursive: true });
const Z = JSON.parse(readFileSync(join(ROOT, 'zoomies.json'), 'utf8'));
const run = (date, md) => Z.days.find((d) => d.date === date)[md];
const PRE = { cozy: 'z', hard: 'hz', extreme: 'xz' };
const DAYS = Z.days.map((d) => d.date);
const CODE = 'Cheddar-Zoom-Test', ADMIN = 'admin-test-token', ORIGIN = 'http://localhost:8765';

// ---------- the board, with Halina on it ----------
const W = await startWorker(8792, { code: CODE, admin: ADMIN });
const API = W.api;
const post = async (path, body, key) => { const r = await fetch(API + path, { method: body ? 'POST' : 'GET', headers: { 'Content-Type': 'application/json', Origin: ORIGIN, ...(key ? { Authorization: `Bearer ${key}` } : {}) }, body: body ? JSON.stringify(body) : undefined }); return { status: r.status, j: await r.json() }; };
const join_ = async (uid, name, fit = {}) => (await post('/join', { code: CODE, uid, name, fit })).j;
const HAL = await join_('aa00000000000001', 'Halina', { head: 'tiara', face: 'heartglasses' });
// A posted run: tt tenths split over the laps; sh spin-outs.
const RUN = (md, d, tt, o = {}) => { const r = run(d, md), a = Math.round(tt * 0.27), b = Math.round(tt * 0.33); return { id: `${PRE[md]}:${d}`, k: 'zoom', md, d, at: `${d}T23:30:00.000Z`, n: r[2].n, t: Math.round(tt / 10), tt, sp: [a, b, tt - a - b], sh: 0, ns: r.map((x) => x.n), bal: 0, st: r.reduce((s, x) => s + x.st, 0), fit: { head: 'tiara', face: 'heartglasses' }, v: '1.63', pass: 1, ...o }; };
const halRuns = (list) => post('/sync', { entries: list, fit: { head: 'tiara', face: 'heartglasses' } }, HAL.key);

const browser = await chromium.launch({ executablePath: arg('chrome', '/usr/bin/google-chrome') });
const errors = [];
// (zoomCatchHi: the v1.70 catch-up pop-up is put off in sections that aren't about it.)
const base = (extra = {}) => ({ weekHi: '9999-12-31', zoomCatchHi: '9999-12-31', seenHelp: true, seenExtreme: true, seenPaws: true, seenWild: true, shopV: 3, coins: 500, settings: { mode: 'hard', timer: true, name: 'Jonathan' }, progress: {}, paid: {}, summits: {}, log: [], owned: ['pirate'], worn: { head: 'pirate' }, ...extra });
// Jonathan's phone on the board: its own player key.
async function jonFam(uid) { const j = await join_(uid, `Jon${uid.slice(-2)}`, { head: 'pirate' }); return { api: API, key: j.key, pid: j.pid, name: j.name, mine: 'Jonathan', sent: [] }; }

let ctxN = 0;
async function open(store, at, { fam = null, player = null } = {}) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, serviceWorkers: 'block', timezoneId: 'America/New_York' });
  await testPage(ctx, errors, { blank: false });
  await ctx.addInitScript(([s, f, p]) => {
    if (sessionStorage.getItem('seeded')) return;
    sessionStorage.setItem('seeded', '1');
    localStorage.clear();
    for (const [k, v] of Object.entries(s)) localStorage.setItem(k, JSON.stringify(v));
    if (f) localStorage.setItem('corgidoku:fam', JSON.stringify(f));
    if (p) localStorage.setItem('corgidoku:player', p);
  }, [store, fam, player]);
  const page = await ctx.newPage();
  page.setDefaultTimeout(15000);
  await page.clock.install({ time: new Date(at) });
  const tag = ++ctxN;
  page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errors.push(`[${tag}] ${m.text()}`); });
  page.on('pageerror', (e) => errors.push(`[${tag}] ${e}`));
  page.on('response', (r) => { if (r.status() >= 400 && !r.url().endsWith('/favicon.ico')) errors.push(`[${tag}] ${r.status()} ${r.url()}`); });
  await page.goto(URL);
  await page.waitForSelector('#go-climb');
  await pause(page);
  await page.clock.runFor(400);
  return { ctx, page };
}
// The fake clock stands still unless the test moves it (runFor / fastForward), so real waits (CSS
// animations, screenshots, the network) never eat into a run's time.
// (v1.70: retried with more room; on a slow machine the clock could pass t + 20 before pauseAt ran, and Playwright
// refuses to pause in the past.)
async function pause(page) {
  for (const room of [20, 250, 1000]) {
    const t = await page.evaluate(() => Date.now());
    try { await page.clock.pauseAt(t + room); return; } catch (e) { if (!/past/.test(String(e))) throw e; }
  }
  throw new Error('could not pause the page clock');
}
// Reload the same storage at a new time.
async function reopen(page, at) {
  await page.clock.setSystemTime(new Date(at));
  await page.reload();
  await page.waitForSelector('#go-climb');
  await pause(page);
  await page.clock.runFor(400);
}
const save = (page) => page.evaluate(() => JSON.parse(localStorage.getItem('corgidoku:v1')));
const cell = (page, i) => page.locator('#board > *').nth(i);
const tap2 = (page, i) => cell(page, i).dblclick();
// The board on screen right now, from the save: the lap's board turned and shifted as saved.
async function lapBoard(page, pid) {
  const p = (await save(page)).progress[pid], [pre, d] = pid.split(':'), md = Object.keys(PRE).find((k) => PRE[k] === pre);
  const b = run(d, md)[p.zl];
  return { ...(p.zt || p.zf ? transformBoard(b, p.zt, p.zf) : b), p };
}
async function solveLap(page, pid, skip = []) {
  const b = await lapBoard(page, pid), s = [...b.s].map(Number);
  for (let r = 0; r < b.n; r++) if (!skip.includes(r)) { if ((await cell(page, r * b.n + s[r]).getAttribute('data-v')) !== 'c') await tap2(page, r * b.n + s[r]); }
  return b;
}
async function startRun(page, pid) {
  await page.click('#go-zoom');
  await page.waitForSelector('#zoom.on');
  await page.locator(`.wtb[data-pid="${pid}"]`).click();
  await page.waitForSelector('#zs-go');
  await page.click('#zs-go');
  await page.waitForSelector('#play.on #board > *');
}
const elapsed = async (page, pid) => (await save(page)).progress[pid]?.ze;
// The closing flier (v1.73): it comes before the final, says who won, and counts as seen only once it's closed.
async function flier(page, words, shot) {
  assert.ok(await until(page, '#zflier'), 'the closing flier');
  assert.equal(await page.locator('#zr-ok').count(), 0, 'nothing under or over it');
  assert.equal((await save(page)).zoomFlier, undefined, 'held until it is closed');
  const img = page.locator('#zflimg'), alt = await img.getAttribute('alt');
  assert.deepEqual(await img.evaluate((x) => [x.naturalWidth, x.naturalHeight]), [1080, 1620]);
  for (const w of words) assert.match(alt, w);
  assert.doesNotMatch(alt, /\b[Yy]ou\b/, 'the same words on every phone');
  await page.waitForTimeout(4200);
  const fits = await page.evaluate(() => { const a = document.getElementById('zflimg').getBoundingClientRect(), b = document.getElementById('zf-ok').getBoundingClientRect(); return a.top >= 0 && a.left >= 0 && a.right <= innerWidth && b.top >= a.bottom && b.bottom <= innerHeight; });
  assert.ok(fits, 'the whole flier and its button fit the screen');
  if (shot) await page.screenshot({ path: `${OUT}/${shot}.png` });
  await page.click('#zf-ok'); await page.clock.runFor(500); await page.waitForSelector('#zflier', { state: 'detached' });
  assert.match((await save(page)).zoomFlier, /^2026-12-\d\d$/);
}
// A results party that shows on load (an earlier run's results): close it.
async function dismiss(page) { await page.clock.runFor(1500); await page.waitForTimeout(300); if (await page.locator('#zr-ok').count()) { await page.click('#zr-ok'); await page.clock.runFor(300); } if (await page.locator('#zh-later').count()) await page.click('#zh-later'); }

// ---------- 1. the welcome takeover and the home card; kids see nothing ----------
console.log('1.');
{
  const fam = await jonFam('0123456789abcd01');
  const { ctx, page } = await open({ 'corgidoku:v1': base({ uid: '0123456789abcd01' }), 'corgidoku:v1:holden': base({ uid: 'fedcba9876543210', settings: { mode: 'kids', relaxed: true, timer: false } }) }, '2026-12-14T08:00:00-05:00', { fam });
  await page.waitForSelector('#zintro');
  assert.match(await page.locator('#zintro').innerText(), /ZOOMIES|WEEK/);
  await page.clock.runFor(3000);
  await page.waitForTimeout(3300); // the takeover's CSS
  await page.screenshot({ path: `${OUT}/5-welcome.png` });
  await page.click('#zi-later');
  await page.clock.runFor(1200);
  assert.equal(await page.locator('#zintro').count(), 0);
  assert.ok((await save(page)).seenZoom, 'shown once');
  const card = await page.locator('#go-zoom').innerText();
  assert.match(card, /Zoomies Week/); assert.match(card, /Ends Sun Dec 20, 11:59 pm/); assert.match(card, /3 to go/);
  await reopen(page, '2026-12-14T09:00:00-05:00');
  assert.equal(await page.locator('#zintro').count(), 0, 'the takeover shows once');
  // Saturday and Sunday pills (v1.70: no more "Start by midnight": a run not started today can be caught up on).
  await reopen(page, '2026-12-19T10:00:00-05:00'); assert.match(await page.locator('#go-zoom .wpill').innerText(), /2 days left/);
  await reopen(page, '2026-12-20T10:00:00-05:00'); assert.match(await page.locator('#go-zoom .wpill').innerText(), /Last day! · catch up till Fri/);
  await reopen(page, '2026-12-20T23:31:00-05:00'); assert.match(await page.locator('#go-zoom .wpill').innerText(), /Last day!/);
  assert.match(await page.locator('#go-zoom').innerText(), /⏪ 18 to catch up/, 'Monday to Saturday, all 18 (a chip next to today\'s runs)');
  // The catch-up days (v1.70): the card stays until the grace runs out.
  await reopen(page, '2026-12-21T09:00:00-05:00');
  assert.match(await page.locator('#go-zoom .wpill').innerText(), /Catch up by Fri Dec 25/);
  assert.match(await page.locator('#go-zoom').innerText(), /⏪ 21 earlier races to catch up on/);
  await reopen(page, '2026-12-24T09:00:00-05:00'); assert.match(await page.locator('#go-zoom .wpill').innerText(), /Catch up · 2 days left/);
  await reopen(page, '2026-12-25T09:00:00-05:00'); assert.match(await page.locator('#go-zoom .wpill').innerText(), /Last day to catch up!/);
  await reopen(page, '2026-12-26T01:00:00-05:00'); assert.match(await page.locator('#go-zoom .wpill').innerText(), /Finish by 3 am/);
  assert.doesNotMatch(await page.locator('#go-zoom').innerText(), /catch up on/, 'nothing left to start after Dec 25');
  await reopen(page, '2026-12-26T03:00:00-05:00'); assert.equal(await page.locator('#go-zoom').count(), 0, 'gone when the grace runs out');
  // Kids never see it.
  await page.evaluate(() => localStorage.setItem('corgidoku:player', 'holden'));
  await reopen(page, '2026-12-14T09:00:00-05:00');
  assert.equal(await page.locator('#go-zoom').count(), 0, 'no card for kids');
  assert.equal(await page.locator('#zintro').count(), 0, 'no takeover for kids');
  assert.equal(await page.evaluate(() => JSON.parse(localStorage.getItem('corgidoku:v1:holden')).seenZoom), undefined);
  await ctx.close();
}

// ---------- 2. a Hard run on Monday: a spin-out on lap 2, the finish card, the Family card, the goggles ----------
const MON = '2026-12-14', TUE = '2026-12-15';
console.log('2.');
{
  await halRuns([RUN('hard', MON, 7512, { sh: 1 })]); // Halina: 12:31.2 with a spin-out
  const fam = await jonFam('0123456789abcd02');
  const { ctx, page } = await open({ 'corgidoku:v1': base({ uid: '0123456789abcd02', seenZoom: true }) }, `${MON}T19:00:00-05:00`, { fam });
  // The Family card before: Halina finished, time hidden; Start today's run.
  await page.click('#go-rec'); await page.click('[data-view=fam]');
  await page.locator('#records .rmodes [data-rm=hard]').click();
  await page.waitForSelector('#records .zfcard');
  let fc = await page.locator('#records .zfcard').innerText();
  assert.match(fc, /Times stay hidden until you finish/); assert.match(fc, /finished, time hidden/); assert.doesNotMatch(fc, /12:31/);
  assert.equal(await page.locator('#records .zfcard [data-zgo]').count(), 1);
  await page.click('#records .bar .back');
  // Start: the sheet, then Go.
  const pid = `hz:${MON}`;
  await startRun(page, pid);
  assert.equal(await page.locator('#hint').count(), 0, 'no Sniff');
  assert.equal(await page.locator('#restart').count(), 0, 'no Start over');
  await page.clock.fastForward(161000); // a believable lap 1
  await solveLap(page, pid);
  await page.waitForSelector('#zsplit');
  assert.match(await page.locator('#zsplit').innerText(), /Lap 1 ✓/);
  const t1 = await elapsed(page, pid);
  await page.clock.runFor(1400);
  assert.equal(await page.locator('#board > *').count(), 64, 'still lap 1\'s board during the pause');
  await page.clock.runFor(400);
  assert.equal(await page.locator('#board > *').count(), 81, 'lap 2 slid in');
  assert.ok(Math.abs((await elapsed(page, pid)) - t1) <= 3, 'the clock waited between laps');
  // Lap 2: two right corgis, then a wrong one.
  await page.clock.fastForward(120000);
  const b2 = await lapBoard(page, pid), s2 = [...b2.s].map(Number);
  await tap2(page, 0 * 9 + s2[0]); await tap2(page, 1 * 9 + s2[1]);
  const colorsBefore = await page.$$eval('#board > *', (els) => els.map((e) => e.style.background));
  const wrong = 5 * 9 + ((s2[5] + 4) % 9);
  await tap2(page, wrong);
  let sv = await save(page);
  assert.equal(sv.progress[pid].zsh, 1, 'a spin-out');
  assert.ok(sv.progress[pid].zt >= 1 && sv.progress[pid].zt <= 3, 'turned');
  assert.ok(/^0+$/.test(sv.progress[pid].cells), 'the lap starts again');
  assert.equal(sv.progress[pid].zl, 1, 'earlier laps stay done');
  const e0 = sv.progress[pid].ze;
  await page.clock.runFor(1600);
  // Mid-shake: everything flying off. Taps are locked.
  await page.waitForTimeout(1150); // real time for the CSS flight to get going
  await page.screenshot({ path: `${OUT}/2-spin-out.png` });
  assert.equal(await page.locator('#bframe.zshake').count(), 1, 'the board shakes');
  const nb = await lapBoard(page, pid), ns = [...nb.s].map(Number);
  await tap2(page, 3 * 9 + ns[3]);
  assert.notEqual(await cell(page, 3 * 9 + ns[3]).getAttribute('data-v'), 'c', 'taps are locked during the spin-out');
  await page.clock.runFor(2800);
  assert.equal(await page.locator('#bframe.zshake').count(), 0);
  sv = await save(page);
  assert.ok(sv.progress[pid].ze - e0 >= 40, `the clock kept running (${sv.progress[pid].ze - e0} tenths)`);
  assert.equal(sv.progress[pid].zw, 0);
  const colorsAfter = await page.$$eval('#board > *', (els) => els.map((e) => e.style.background));
  assert.notDeepEqual(colorsAfter, colorsBefore, 'turned and recolored');
  assert.equal((await page.$$eval('#board > *', (els) => els.filter((e) => e.innerHTML).length)), 0, 'the board is cleared');
  // The turned board on screen is the saved one (its yards match transformBoard).
  const yards = await page.$$eval('#board > *', (els) => els.map((e) => e.style.background));
  for (let i = 0; i < 81; i++) for (const j of [i + 1, i + 9]) if (j < 81 && (j !== i + 1 || j % 9)) assert.equal(yards[i] === yards[j], nb.r[i] === nb.r[j], `yard ${i}/${j}`);
  await page.clock.fastForward(110000);
  await solveLap(page, pid);
  await page.clock.runFor(1900);
  await page.clock.fastForward(200000);
  await solveLap(page, pid);
  // v1.65: Cheddar's kart lap first (real-time animation; the card waits on the page clock), then the card.
  await page.clock.runFor(200);
  await page.waitForSelector('.klap .kcar svg.kart');
  assert.equal(await page.locator('.zwin').count(), 0, 'no card during the lap');
  assert.match(await page.locator('.klap').innerHTML(), /zgoggles|<g/, 'the kart is drawn');
  // Walk the page clock along with real time, so the flag's timer and the kart's animation stay in step.
  const step = async (ms) => { for (let t = 0; t < ms; t += 100) { await page.clock.runFor(100); await page.waitForTimeout(100); } };
  await step(1000);
  await page.screenshot({ path: `${OUT}/3a-kart-lap.png` });
  for (let i = 0; i < 30 && !(await page.locator('.klap.wave').count()); i++) await step(100);
  assert.equal(await page.locator('.klap.wave').count(), 1, 'the flag waves as he crosses the line');
  await step(200);
  await page.screenshot({ path: `${OUT}/3b-kart-flag.png` });
  assert.equal(await page.locator('.zwin').count(), 0, 'no card until the flag is done');
  // The finish card.
  await page.clock.runFor(1500);
  await page.waitForSelector('.zwin');
  await page.clock.runFor(500); await page.waitForTimeout(400);
  assert.equal(await page.locator('.klap').count(), 0, 'the lap is gone');
  assert.equal(await page.locator('.wfly .zz').count(), 0, 'no zooming corgis behind the card (v1.65)');
  assert.ok(await page.locator('.wfly .conf.chk').count() > 0, 'checkered confetti');
  await page.waitForTimeout(1300); // let the card pop in (CSS)
  await page.screenshot({ path: `${OUT}/3-finish-card.png` });
  const fin = await page.locator('.zwin').innerText();
  assert.match(fin, /FINISH!/); assert.match(fin, /Lap 1/); assert.match(fin, /1 spin-out/); assert.match(fin, /Paid with the results after 3 am/); assert.match(fin, /50/);
  sv = await save(page);
  const e = sv.log.find((x) => x.id === pid);
  assert.deepEqual([e.k, e.md, e.d, e.sh, e.m, e.ns.join(), e.sp.length], ['zoom', 'hard', MON, 1, 1, '8,9,9', 3]);
  assert.equal(e.sp.reduce((a, b) => a + b, 0), e.tt);
  assert.equal(sv.coins, 500, 'runs pay with the results, not now');
  assert.ok(sv.owned.includes('zgoggles'), 'Monday goggles');
  // See today's race: the goggles sheet first, then the Family card with times.
  await page.click('#zw-race');
  await page.waitForSelector('#zp-use');
  assert.match(await page.locator('#sheet').innerText(), /Racing goggles/);
  await page.click('#zp-use'); // wear them
  assert.equal((await save(page)).worn.face, 'zgoggles');
  await page.waitForSelector('#records .zfcard');
  for (let i = 0; i < 30 && !/12:31\.2/.test(await page.locator('#records .zfcard').innerText()); i++) { await page.clock.runFor(500); await page.waitForTimeout(100); }
  fc = await page.locator('#records .zfcard').innerText();
  assert.match(fc, /12:31\.2/, 'finished: Halina\'s time shows'); assert.match(fc, /results at 3 am/); assert.doesNotMatch(fc, /hidden/);
  await page.locator('#records .zfcard').scrollIntoViewIfNeeded();
  await page.screenshot({ path: `${OUT}/7-family-card.png` });
  // The next morning: the results sheet pays once. Not before 3 am.
  await reopen(page, `${TUE}T02:30:00-05:00`);
  await page.clock.runFor(2000); await page.waitForTimeout(400);
  assert.equal(await page.locator('.cparty').count() + await page.locator('#zr-ok').count(), 0, 'results wait until 3 am');
  await reopen(page, `${TUE}T07:30:00-05:00`);
  await page.waitForSelector('.cparty #zr-ok', { timeout: 8000 });
  const res = await page.locator('.cparty').innerText();
  assert.match(res, /Yesterday's Zoomies/); assert.match(res, /Hard · Mon/); assert.match(res, /You won by/);
  assert.equal((await save(page)).coins, 550, 'Monday pays 50');
  await page.click('#zr-ok');
  await reopen(page, `${TUE}T08:00:00-05:00`);
  await page.clock.runFor(2000); await page.waitForTimeout(400);
  assert.equal(await page.locator('.cparty').count(), 0, 'paid once');
  assert.equal((await save(page)).coins, 550);
  // Tapping the finished run shows its summary, not the board.
  await page.click('#go-zoom'); await page.locator(`.wtb[data-pid="${pid}"]`).click();
  assert.match(await page.locator('#sheet').innerText(), /You won this one/);
  await ctx.close();
}

// ---------- 3. 11:58 pm start, finished after midnight; one left open past 3 am closes ----------
console.log('3.');
{
  const fam = await jonFam('0123456789abcd03');
  const { ctx, page } = await open({ 'corgidoku:v1': base({ uid: '0123456789abcd03', seenZoom: true }) }, '2026-12-16T23:58:00-05:00', { fam });
  const pid = 'z:2026-12-16';
  await startRun(page, pid);
  await solveLap(page, pid); await page.clock.runFor(1900);
  await page.clock.fastForward(150000); // past midnight
  assert.equal(await page.evaluate(() => new Date().getDate()), 17);
  await solveLap(page, pid); await page.clock.runFor(1900);
  await solveLap(page, pid);
  await page.clock.runFor(3800); // v1.65: the kart lap and the flag come first
  await page.waitForSelector('.zwin');
  let sv = await save(page);
  assert.ok(sv.progress[pid].solved && sv.progress[pid].solvedAt === '2026-12-17', 'finished after midnight');
  assert.equal(sv.log.find((x) => x.id === pid).d, '2026-12-16', 'counts for its date');
  await page.click('#zw-home');
  // A Hard run started at 11:50 pm and left. v1.70: it doesn't close at 3 am any more; it can be finished
  // until the grace runs out (3 am Dec 26), and only then closes.
  await reopen(page, '2026-12-17T23:50:00-05:00');
  await dismiss(page); // Wednesday's Cozy result
  const h = 'hz:2026-12-17';
  await startRun(page, h);
  await page.click('#play .bar .back');
  await reopen(page, '2026-12-18T02:00:00-05:00');
  assert.match(await page.locator('#go-zoom').innerText(), /⏪ \d+ to catch up/, 'last night\'s run is a catch-up now');
  await page.click('#go-zoom'); await page.locator(`.wtb[data-pid="${h}"]`).click();
  await page.waitForSelector('#play.on #board > *');
  await page.clock.fastForward(61 * 60000); // 3:01 am
  await page.clock.runFor(200);
  assert.equal(await page.locator('#okzc').count(), 0, 'not closed at 3 am');
  await page.click('#play .bar .back');
  // Yesterday's run never started: a catch-up, with its own start sheet.
  await page.locator('.wtb[data-pid="xz:2026-12-17"]').click();
  let sh = await page.locator('#sheet').innerText();
  assert.match(sh, /catch-up/); assert.match(sh, /Thu, Dec 17's race/); assert.match(sh, /80 to the winner, .*20 to every other finisher/);
  await page.click('#zs-no');
  // Dec 26, 2:30 am: the started one can still be finished; at 3 am it closes and posts nothing.
  await reopen(page, '2026-12-26T02:30:00-05:00');
  await dismiss(page);
  await page.click('#go-zoom'); await page.locator(`.wtb[data-pid="${h}"]`).click();
  await page.waitForSelector('#play.on #board > *');
  await page.clock.fastForward(31 * 60000); // 3:01 am
  await page.clock.runFor(200);
  await page.waitForSelector('#okzc');
  assert.match(await page.locator('#sheet').innerText(), /closed at 3 am[\s\S]*catch-up days ended Fri Dec 25/);
  await page.click('#okzc');
  sv = await save(page);
  assert.ok(!sv.progress[h].solved && !sv.log.some((x) => x.id === h), 'posts nothing');
  await reopen(page, '2026-12-26T02:59:00-05:00'); // the screen can't be opened after 3 am; check the sheets just before
  await page.click('#go-zoom');
  await page.locator('.wtb[data-pid="xz:2026-12-17"]').click();
  assert.match(await page.locator('#sheet').innerText(), /catch-up days ended Fri Dec 25/, 'too late to start one after Dec 25');
  await ctx.close();
}

// ---------- 4. ballast on: the fade-in with taps locked ----------
console.log('4.');
{
  // Tuesday's Cozy: Jonathan 3:00.0, Halina 4:00.0, so he carries 30.0 s on Wednesday (10.0 s a lap).
  const fam = await jonFam('0123456789abcd04');
  const done = { cells: '0'.repeat(64), solved: true, best: 180, ze: 1800, solvedAt: TUE, zl: 2, zsp: [500, 1100, 1800], zsh: 0, zt: 0, zf: 0, zb: 0, zbw: 0, zw: 0, lg: 1 };
  const log = [RUN('cozy', TUE, 1800, { fit: { head: 'pirate' } })];
  await halRuns([RUN('cozy', TUE, 2400)]);
  assert.equal((await post('/admin/zoom', { from: '2026-12-16' }, ADMIN)).j.from, '2026-12-16');
  const { ctx, page } = await open({ 'corgidoku:v1': base({ uid: '0123456789abcd04', seenZoom: true, progress: { [`z:${TUE}`]: done }, paid: { [`zr:${TUE}:cozy`]: 60 }, log }) }, '2026-12-16T09:00:00-05:00', { fam });
  await page.clock.runFor(3000); await page.waitForTimeout(300);
  const pid = 'z:2026-12-16';
  await page.click('#go-zoom'); await page.locator(`.wtb[data-pid="${pid}"]`).click();
  await page.waitForSelector('#zs-go');
  for (let i = 0; i < 20 && !(await page.locator('.zbalnote').count()); i++) { await page.clock.runFor(300); await page.waitForTimeout(100); }
  assert.match(await page.locator('.zbalnote').innerText(), /Ballast 0:30/);
  await page.click('#zs-go');
  await page.waitForSelector('#play.on #board > *');
  await page.clock.runFor(2000);
  assert.ok(await page.locator('#zbal').isVisible(), 'the countdown');
  assert.match(await page.locator('#zbal').innerText(), /Ballast 0:0[78]/);
  const op = Number(await page.locator('#board').evaluate((b) => b.style.opacity));
  assert.ok(op > 0.1 && op < 0.6, `fading in (${op})`);
  const b = await lapBoard(page, pid);
  await tap2(page, Number(b.s[0]));
  assert.notEqual(await cell(page, Number(b.s[0])).getAttribute('data-v'), 'c', 'no taps during the fade-in');
  await page.clock.runFor(8200);
  assert.ok(!(await page.locator('#zbal').isVisible()));
  await tap2(page, Number(b.s[0]));
  assert.equal(await cell(page, Number(b.s[0])).getAttribute('data-v'), 'c', 'taps after it');
  const sv = await save(page);
  assert.equal(sv.progress[pid].zb, 300, 'ballast 30.0 s for the run');
  assert.ok(sv.progress[pid].ze >= 100, 'the clock ran through it');
  await post('/admin/zoom', { from: null }, ADMIN);
  await ctx.close();
}

// ---------- 5. Sunday's all-7 paw; the Dec 21 final with a helmet; the home card and results mockups ----------
console.log('5.');
{
  // Only Halina and this Jonathan on the board from here (the other test phones leave, with their runs).
  const all = (await post('/admin/players', null, ADMIN)).j.players;
  for (const p of all.filter((x) => x.name.startsWith('Jon'))) await post('/admin/remove', { pid: p.pid }, ADMIN);
  const fam = await jonFam('0123456789abcd05');
  const uidJ = '0123456789abcd05';
  // Jonathan raced Cozy Mon-Sat (won 4 of them), Hard Mon-Wed. Halina raced everything.
  const prog = {}, log = [], times = { cozy: [2712, 2850, 3001, 3050, 3100, 3410], hard: [8451, 7700, 9120] };
  const halT = { cozy: [2900, 2700, 3200, 3100, 3300, 3500, 3600], hard: [7512, 8000, 8900], extreme: [11200, 12500, 13000] };
  for (const [md, ts] of Object.entries(times)) ts.forEach((tt, i) => {
    const d = DAYS[i], r = run(d, md), a = Math.round(tt * 0.27), b = Math.round(tt * 0.33);
    prog[`${PRE[md]}:${d}`] = { cells: '0'.repeat(r[2].n ** 2), solved: true, best: tt / 10, ze: tt, solvedAt: d, zl: 2, zsp: [a, a + b, tt], zsh: i % 3 === 1 ? 1 : 0, zt: 0, zf: 0, zb: 0, zbw: 0, zw: 0, lg: 1 };
    log.push(RUN(md, d, tt, { sh: i % 3 === 1 ? 1 : 0, fit: { head: 'pirate' } }));
  });
  const halList = [];
  for (const [md, ts] of Object.entries(halT)) ts.forEach((tt, i) => halList.push(RUN(md, DAYS[i], tt)));
  await halRuns(halList);
  // Mockup: the home card on Thursday afternoon (Mon-Wed final), Cozy raced today.
  const thu = DAYS[3];
  const thuProg = Object.fromEntries(Object.entries(prog).filter(([k]) => k.split(':')[1] <= thu && !(k.startsWith('hz:') && k.endsWith(thu))));
  // What each of Jonathan's runs was paid (v1.70 re-settles to the result, so the seed has to be right): the
  // ladder for his place against Halina's time that day.
  const paidFor = (md, i) => zoomLadder(DAYS[i], halT[md]?.[i] == null || times[md][i] <= halT[md][i] ? 1 : 2);
  const paidMW = Object.fromEntries(['cozy', 'hard'].flatMap((md) => DAYS.slice(0, 3).map((d, i) => [`zr:${d}:${md}`, paidFor(md, i)])));
  // For the Records mockups (all three views): both on the Extreme Climb. Halina's progress comes from her phone.
  const xcDay = (i) => new Date(Date.parse('2026-11-20T00:00:00Z') + Math.floor(i / 2) * 864e5).toISOString().slice(0, 10);
  const xcLog = Array.from({ length: 44 }, (_, k) => ({ id: `xc:${k + 1}`, k: 'climb', md: 'extreme', n: 9, st: 22, t: 420 + k * 3, m: k % 5 ? 0 : 1, sl: 0, sa: 0, rx: 0, at: `${xcDay(k)}T21:00:00.000Z`, fit: { head: 'pirate' }, v: '1.64' }));
  const xcProg = Object.fromEntries(xcLog.map((e) => [e.id, { solved: true, best: e.t, cells: '' }]));
  await post('/sync', { entries: [], climbs: { xc: { n: 52, d0: '2026-11-18', d: Array.from({ length: 52 }, (_, k) => Math.floor(k / 2)), p: 1, h: 52 } } }, HAL.key);
  const { ctx, page } = await open({ 'corgidoku:v1': base({ uid: uidJ, seenZoom: true, coins: 1240, settings: { mode: 'hard', timer: true, name: 'Jonathan' }, progress: { ...thuProg, ...xcProg }, scenes: SCENES.map((x) => x.id), frames: FRAMES.map((x) => x.id), paid: paidMW, log: [...xcLog, ...log.filter((e) => e.d <= thu)], owned: ['pirate', 'zgoggles'], worn: { head: 'pirate', face: 'zgoggles' } }) }, `${thu}T17:40:00-05:00`, { fam });
  // (Small clock steps with real waits: the board's 10 s fetch timeout runs on the page clock.)
  for (let i = 0; i < 80 && !(await page.locator('#go-zoom').innerText()).includes('you'); i++) { await page.clock.runFor(200); await page.waitForTimeout(150); }
  const card = await page.locator('#go-zoom').innerText();
  assert.match(card, /Cozy: you 2–1 Halina/); assert.match(card, /Hard: you 1–2 Halina/);
  assert.doesNotMatch(card, /Extreme:/, 'only modes you raced');
  assert.match(card, /✓ 5:05/);
  assert.match(card, /⏪ 3 to catch up/, 'v1.70: Extreme Mon-Wed');
  await page.locator('#go-zoom').scrollIntoViewIfNeeded();
  await page.screenshot({ path: `${OUT}/1-home-card.png` });
  await page.click('#go-zoom'); await page.waitForSelector('#zoom.on'); await page.waitForTimeout(200);
  await page.evaluate(() => { document.getElementById('zoom').scrollTop = 0; });
  await page.screenshot({ path: `${OUT}/6-zoomies-screen.png` });
  await page.click('#zoom .back');
  // v1.65: the Closet's locked Zoomies tiles. Head: the three helmets, with the series score where raced.
  await page.click('#go-closet'); await page.waitForSelector('#closet.on');
  await page.click('#closet .ctab[data-t="head"]');
  let cb = await page.locator('#closet .cbody').innerText();
  assert.match(cb, /Cozy champion helmet\s*Win the Cozy series\s*you 2–1/);
  assert.match(cb, /Hard champion helmet\s*Win the Hard series\s*you 1–2/);
  assert.match(cb, /Extreme champion helmet\s*Win the Extreme series/);
  await page.locator('#closet .ctile[data-id="zhelm-cozy"]').click();
  assert.match(await page.locator('#closet .cact').innerText(), /Win the Cozy best of 7 · you 2–1/);
  await page.locator('#closet .ctile[data-id="zhelm-cozy"]').scrollIntoViewIfNeeded();
  await page.screenshot({ path: `${OUT}/9-closet-helmets.png` });
  // Paws: Cozy 4 of 7 and Hard 3 of 7 (Thursday's still open); v1.70: Extreme's missed days can be caught up on.
  await page.click('#closet .ctab[data-t="paws"]');
  cb = await page.locator('#closet .cbody').innerText();
  assert.match(cb, /Cozy zoomies\s*All 7 Cozy runs\s*4 of 7/); assert.match(cb, /Hard zoomies\s*All 7 Hard runs\s*3 of 7/);
  assert.match(cb, /Extreme zoomies\s*All 7 Extreme runs\s*0 of 7/);
  await page.locator('#closet .ptile[data-look="zoomcozy"]').click();
  assert.match(await page.locator('#closet .cact').innerText(), /Finish all 7 Cozy runs · 4 of 7/);
  await page.locator('#closet .ptile[data-look="zoomcozy"]').scrollIntoViewIfNeeded();
  await page.screenshot({ path: `${OUT}/10-closet-paws.png` });
  await page.click('#closet .back');
  // Mockups: the Records switch with all three views (🏆 Me · 👪 Family · 🧗 Climbs); the Zoomies card tops Family.
  await page.click('#go-rec'); await page.waitForSelector('#records.on .rcard');
  assert.deepEqual(await page.locator('#records .rview .mode').allInnerTexts(), ['🏆 Me', '👪 Family', '🧗 Climbs']);
  await page.waitForTimeout(300);
  await page.screenshot({ path: `${OUT}/11-records-me.png` });
  await page.click('#records [data-view=fam]');
  await page.waitForSelector('#records .zfcard', { timeout: 8000 });
  for (let i = 0; i < 20 && !(await page.locator('#records .zfcard').innerText()).includes('Best of 7'); i++) { await page.clock.runFor(500); await page.waitForTimeout(100); }
  assert.equal(await page.locator('#records .fcard').first().evaluate((e) => e.classList.contains('zfcard')), true, 'the Zoomies card comes first');
  await page.waitForTimeout(300);
  await page.screenshot({ path: `${OUT}/12-records-family.png` });
  await page.click('#records [data-view=race]');
  await page.waitForTimeout(2500); await page.clock.runFor(2500);
  assert.match(await page.locator('#records').innerText(), /Halina/);
  await page.screenshot({ path: `${OUT}/13-records-climbs.png` });
  await page.click('#records .bar .back');
  // Mockup: Friday morning's results sheet (Thursday's Cozy).
  await reopen(page, `${DAYS[4]}T07:15:00-05:00`);
  await page.waitForSelector('.cparty #zr-ok', { timeout: 8000 });
  await page.waitForTimeout(3200); // let the count-up and rows land (CSS)
  await page.clock.runFor(3000);
  await page.screenshot({ path: `${OUT}/4-results.png` });
  assert.match(await page.locator('.cparty').innerText(), /Cozy · Thu/);
  await page.click('#zr-ok');
  await ctx.close();
  // Sunday: the 7th Cozy run earns the paw.
  const sunProg = { ...prog }, sun = DAYS[6];
  const paidAll = Object.fromEntries(Object.keys(prog).map((k) => { const [pre, d] = k.split(':'), md = pre === 'z' ? 'cozy' : 'hard'; return [`zr:${d}:${md}`, paidFor(md, DAYS.indexOf(d))]; }));
  const s2 = await open({ 'corgidoku:v1': base({ uid: uidJ, seenZoom: true, progress: sunProg, paid: paidAll, log, owned: ['pirate', 'zgoggles'] }) }, `${sun}T20:00:00-05:00`, { fam });
  const pid = `z:${sun}`;
  await startRun(s2.page, pid);
  for (let k = 0; k < 3; k++) { await solveLap(s2.page, pid); await s2.page.clock.runFor(1900); }
  await s2.page.clock.runFor(1800);
  await s2.page.waitForSelector('.zwin');
  assert.match(await s2.page.locator('.zwin').innerText(), /7 of 7/);
  await s2.page.click('#zw-home');
  await s2.page.waitForSelector('#zp-use');
  assert.match(await s2.page.locator('#sheet').innerText(), /New paw!/);
  await s2.page.click('#zp-later');
  assert.ok((await save(s2.page)).owned.includes('paw:zoomcozy'));
  // Monday Dec 21 after 3 am: Sunday's ladder, but no final yet (v1.70: nobody has run all 21, so the week runs
  // through the catch-up days). Jonathan won Sunday's Cozy (Halina 6:00.0).
  await reopen(s2.page, '2026-12-21T08:00:00-05:00');
  await s2.page.waitForSelector('.cparty #zr-ok', { timeout: 8000 });
  let fin = await s2.page.locator('.cparty').innerText();
  assert.match(fin, /Yesterday's Zoomies/); assert.match(fin, /Cozy · Sun/); assert.doesNotMatch(fin, /final|best of 7/);
  assert.equal(await s2.page.locator('.zchamp').count(), 0);
  let sv = await save(s2.page);
  assert.equal(sv.paid[`zr:${sun}:cozy`], 200, 'Sunday pays 200 to the winner');
  assert.ok(!sv.owned.includes('zhelm-cozy') && sv.zoomFinal === undefined);
  await s2.page.click('#zr-ok');
  assert.match(await s2.page.locator('#go-zoom').innerText(), /earlier races to catch up on/, 'the card stays for the catch-up days');
  // Dec 26 after 3 am: the grace is over, so the final. Jonathan won Cozy 5-2; Halina took Hard 2-1.
  await reopen(s2.page, '2026-12-26T08:00:00-05:00');
  await flier(s2.page, [/Cozy champion: /, /Hard champion: Halina/, /The track is closed/], '8a-flier-dec-26');
  await s2.page.waitForSelector('#sheet #zr-ok', { timeout: 8000 });
  fin = await s2.page.locator('#sheet').innerText();
  assert.match(fin, /Zoomies Week final/); assert.match(fin, /Cozy · best of 7/); assert.match(fin, /You're the champion/); assert.match(fin, /Halina takes the helmet/);
  // v1.65: the champions podium: each champion's head in the mode's helmet and goggles.
  assert.equal(await s2.page.locator('.zchamp').count(), 2, 'Cozy and Hard (Extreme not raced)');
  assert.match(await s2.page.locator('.zchamp').first().innerHTML(), /You/);
  assert.doesNotMatch(fin, /Sunday's race/, 'Sunday was paid on Monday');
  await s2.page.waitForTimeout(400);
  await s2.page.screenshot({ path: `${OUT}/8-final.png` });
  sv = await save(s2.page);
  assert.ok(sv.owned.includes('zhelm-cozy') && !sv.owned.includes('zhelm-hard'));
  assert.equal(sv.zoomFinal, 2);
  await s2.page.click('#zr-ok');
  await s2.page.waitForSelector('#zh-wear');
  assert.match(await s2.page.locator('#sheet').innerText(), /Champion helmet/);
  await s2.page.click('#zh-wear');
  assert.equal((await save(s2.page)).worn.head, 'zhelm-cozy');
  await reopen(s2.page, '2026-12-26T09:00:00-05:00');
  await s2.page.clock.runFor(2000); await s2.page.waitForTimeout(300);
  assert.equal(await s2.page.locator('.cparty').count() + await s2.page.locator('#sheet #zr-ok').count() + await s2.page.locator('#zflier').count(), 0, 'the flier and the final show once');
  assert.equal(await s2.page.locator('#go-zoom').count(), 0);
  // The Closet keeps the earned prizes, tagged.
  await s2.page.click('#go-closet');
  assert.match(await s2.page.locator('#closet .cbody').innerText(), /Cozy champion helmet[\s\S]*Zoomies Week 2026/);
  await s2.page.click('#closet .back');
  // The field report lists runs as zoom-<mode>: the three sizes, the highest level, the steps added up.
  await s2.page.evaluate(() => { try { delete navigator.share; } catch {} navigator.clipboard.writeText = () => Promise.reject(new Error('no clipboard here')); });
  await s2.page.click('#go-set'); await s2.page.click('#s-report');
  await s2.page.waitForSelector('#sheet textarea');
  const rep = await s2.page.locator('#sheet textarea').inputValue();
  assert.match(rep, new RegExp(`zoom-cozy,z:${sun},${run(sun, 'cozy').map((b) => b.n).join('/')},`));
  await s2.ctx.close();
}

// ---------- 6. v1.65: an entry the board refuses stays queued, and goes once the board takes it ----------
console.log('6.');
{
  const fam = await jonFam('0123456789abcd06');
  const d = DAYS[0], r = run(d, 'cozy'), tt = 3000;
  const runE = RUN('cozy', d, tt, { fit: { head: 'pirate' } });
  const prog = { [`z:${d}`]: { cells: '0'.repeat(r[2].n ** 2), solved: true, best: tt / 10, ze: tt, solvedAt: d, zl: 2, zsp: [810, 1800, tt], zsh: 0, zt: 0, zf: 0, zb: 0, zbw: 0, zw: 0, lg: 1 } };
  const store = { 'corgidoku:v1': base({ uid: '0123456789abcd06', seenZoom: true, progress: prog, log: [runE], owned: ['pirate', 'zgoggles'] }) };
  const key = `z:${d}#1`;
  // First launch: the board acts like a Worker without the Zoomies code (it drops the run and says so).
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block', timezoneId: 'America/New_York' });
  await testPage(ctx, errors, { blank: false });
  await ctx.addInitScript(([s, f]) => { if (sessionStorage.getItem('seeded')) return; sessionStorage.setItem('seeded', '1'); localStorage.clear(); for (const [k, v] of Object.entries(s)) localStorage.setItem(k, JSON.stringify(v)); localStorage.setItem('corgidoku:fam', JSON.stringify(f)); }, [store, fam]);
  let sends = 0;
  await ctx.route(`${API}/sync`, async (route) => {
    const body = JSON.parse(route.request().postData() || '{}');
    if (body.entries?.some((e) => e.id === runE.id)) sends++;
    const res = await route.fetch({ postData: JSON.stringify({ ...body, entries: (body.entries || []).filter((e) => e.k !== 'zoom') }) });
    const j = await res.json();
    route.fulfill({ response: res, json: { ...j, refused: (body.entries || []).filter((e) => e.k === 'zoom').map((e) => `${e.id}#${e.pass}`) } });
  });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => errors.push(`[6] ${e}`));
  await page.clock.install({ time: new Date(`${d}T21:00:00-05:00`) });
  await page.goto(URL); await page.waitForSelector('#go-climb');
  for (let i = 0; i < 20 && !sends; i++) { await page.clock.runFor(500); await page.waitForTimeout(100); }
  await page.clock.runFor(1000); await page.waitForTimeout(300);
  let f = JSON.parse(await page.evaluate(() => localStorage.getItem('corgidoku:fam')));
  assert.equal(sends, 1);
  assert.ok(!f.sent.includes(key), 'the refused run isn\'t marked sent');
  // The same launch doesn't keep resending it (Settings → Done syncs again).
  await page.evaluate(() => window.dispatchEvent(new Event('online')));
  await page.clock.runFor(1000); await page.waitForTimeout(300);
  assert.equal(sends, 1, 'not resent in the same launch');
  // Next launch, the board has been updated: it goes, and now it's sent.
  await ctx.unroute(`${API}/sync`);
  await page.reload(); await page.waitForSelector('#go-climb');
  for (let i = 0; i < 20; i++) { f = JSON.parse(await page.evaluate(() => localStorage.getItem('corgidoku:fam'))); if (f.sent.includes(key)) break; await page.clock.runFor(500); await page.waitForTimeout(100); }
  assert.ok(f.sent.includes(key), 'sent once the board takes it');
  const mine = (await post('/admin/players', null, ADMIN)).j.players.find((p) => p.pid === fam.pid);
  assert.equal(mine.solves, 1, 'stored on the board');
  await ctx.close();
}

// ---------- 7. v1.70, the grace period end to end ----------
// Jonathan raced all 21. Halina (out of town) missed Thursday to Sunday's Hard and Extreme. On Dec 22 her phone
// asks her to catch up; Jonathan's times stay hidden from her; she races Saturday's Hard, wins it and is paid;
// his phone gives the 150 back; she runs the other 7 and the week ends early: the final on both phones.
const MDS = ['cozy', 'hard', 'extreme'];
const doneProg = (md, d, tt, o = {}) => { const r = run(d, md), a = Math.round(tt * 0.27), b = Math.round(tt * 0.33); return { cells: '0'.repeat(r[2].n ** 2), solved: true, best: tt / 10, ze: tt, solvedAt: d, zl: 2, zsp: [a, a + b, tt], zsh: 0, zt: 0, zf: 0, zb: 0, zbw: 0, zw: 0, lg: 1, ...o }; };
const T7 = { cozy: 5000, hard: 8000, extreme: 12000 };
const halT7 = (d, md) => (d <= DAYS[2] ? T7[md] - 1000 : T7[md] + 1000); // faster Mon-Wed, slower after
const missed7 = (d, md) => d > DAYS[2] && md !== 'cozy'; // her 8 missed races
// Two fresh players with the week as above (every other player and run removed first).
async function graceBoard(tag) {
  for (const p of (await post('/admin/players', null, ADMIN)).j.players) await post('/admin/remove', { pid: p.pid }, ADMIN);
  const J = await join_(`0123456789abcd${tag}`, 'Jonathan', { head: 'pirate' }), Hh = await join_(`aa000000000000${tag}`, 'Halina', { head: 'tiara', face: 'heartglasses' });
  assert.equal((await post('/sync', { entries: DAYS.flatMap((d) => MDS.map((md) => RUN(md, d, T7[md], { fit: { head: 'pirate' } }))), fit: { head: 'pirate' } }, J.key)).j.added, 21);
  assert.equal((await post('/sync', { entries: DAYS.flatMap((d) => MDS.filter((md) => !missed7(d, md)).map((md) => RUN(md, d, halT7(d, md)))) }, Hh.key)).j.added, 13);
  const famOf = (j, mine) => ({ api: API, key: j.key, pid: j.pid, name: j.name, mine, sent: [] });
  // What each was paid during the week (the ladder for their place; Jonathan alone on her missed races).
  const jonPaid = {}, halPaid = {}, jonProg = {}, halProg = {};
  for (const d of DAYS) for (const md of MDS) {
    jonProg[`${PRE[md]}:${d}`] = doneProg(md, d, T7[md]);
    jonPaid[`zr:${d}:${md}`] = zoomLadder(d, missed7(d, md) || T7[md] <= halT7(d, md) ? 1 : 2);
    if (missed7(d, md)) continue;
    halProg[`${PRE[md]}:${d}`] = doneProg(md, d, halT7(d, md));
    halPaid[`zr:${d}:${md}`] = zoomLadder(d, halT7(d, md) <= T7[md] ? 1 : 2);
  }
  const jonSave = base({ uid: `0123456789abcd${tag}`, seenZoom: true, coins: 1000, progress: jonProg, paid: jonPaid, owned: ['pirate', 'zgoggles', 'paw:zoomcozy', 'paw:zoomhard', 'paw:zoomext'] });
  const halSave = base({ uid: `aa000000000000${tag}`, seenZoom: true, zoomCatchHi: '', thanks: { 'cord-2026': '2026-12-14' }, coins: 800, settings: { mode: 'hard', timer: true, name: 'Halina' }, progress: halProg, paid: halPaid, owned: ['zgoggles', 'paw:zoomcozy'], worn: {} });
  return { J, Hh, jonFam: famOf(J, 'Jonathan'), halFam: famOf(Hh, 'Halina'), jonSave, halSave };
}
// Wait (page clock and real time) until a selector shows.
async function until(page, sel, n = 60) { for (let i = 0; i < n && !(await page.locator(sel).count()); i++) { await page.clock.runFor(300); await page.waitForTimeout(120); } return page.locator(sel).count(); }
console.log('7.');
{
  const g = await graceBoard('07');
  // Halina's phone, Tue Dec 22: the catch-up pop-up, once the board has answered.
  const hal = await open({ 'corgidoku:v1': g.halSave }, '2026-12-22T10:00:00-05:00', { fam: g.halFam });
  assert.ok(await until(hal.page, '#zc-go'), 'the catch-up pop-up');
  const pop = await hal.page.locator('#sheet').innerText();
  assert.match(pop, /Catch up, Halina!/); assert.match(pop, /8 races/); assert.match(pop, /1,100\s*up for grabs/);
  assert.match(pop, /Race them by Fri Dec 25/); assert.match(pop, /Final as soon as you \(8 to go\) have raced them all/);
  assert.deepEqual(await hal.page.locator('.zcd b').allInnerTexts(), ['Thu', 'Fri', 'Sat', 'Sun']);
  assert.equal(await hal.page.locator('.zcd em').count(), 8);
  assert.equal((await save(hal.page)).zoomCatchHi, '2026-12-22');
  await hal.page.waitForTimeout(300);
  await hal.page.screenshot({ path: `${OUT}/14-catch-up-popup.png` });
  await hal.page.click('#zc-go');
  await hal.page.waitForSelector('#zoom.on');
  assert.equal(await hal.page.locator('.wtb.s-catch').count(), 8);
  assert.match(await hal.page.locator('.zcatchbox').innerText(), /8 races to catch up on/);
  await hal.page.waitForTimeout(200);
  await hal.page.screenshot({ path: `${OUT}/15-zoomies-catch-up.png` });
  await hal.page.evaluate(() => { document.getElementById('zoom').scrollTop = 9999; });
  await hal.page.waitForTimeout(200);
  await hal.page.screenshot({ path: `${OUT}/15b-zoomies-days.png` });
  // The Family card: who finished the races she missed, but not his times (13:20.0 = his Hard time).
  await hal.page.click('#zoom .back');
  await hal.page.click('#go-rec'); await hal.page.click('[data-view=fam]');
  await hal.page.locator('#records .rmodes [data-rm=hard]').click();
  await hal.page.waitForSelector('#records .zfcard');
  let fc = await hal.page.locator('#records .zfcard').innerText();
  assert.match(fc, /Catch up · until Fri Dec 25/i); assert.equal((fc.match(/Jonathan finished · time hidden/g) || []).length, 4);
  assert.doesNotMatch(fc, /13:20\.0/, 'his times on the days she missed stay hidden');
  assert.match(fc, /You 11:40\.0 · by 1:40\.0/, 'the days she raced show');
  await hal.page.locator('#records .zfcard').scrollIntoViewIfNeeded();
  await hal.page.screenshot({ path: `${OUT}/16-family-catch-up.png` });
  await hal.page.click('#records .bar .back');
  // Saturday's Hard: the catch-up start sheet, then the race.
  const sat = 'hz:2026-12-19';
  await hal.page.click('#go-zoom'); await hal.page.waitForSelector('#zoom.on');
  await hal.page.locator(`.wtb[data-pid="${sat}"]`).click();
  await hal.page.waitForSelector('#zs-go');
  const ss = await hal.page.locator('#sheet').innerText();
  assert.match(ss, /catch-up/); assert.match(ss, /Sat, Dec 19's race/); assert.match(ss, /150 to the winner\./); assert.doesNotMatch(ss, /every other finisher/, 'Saturday pays second nothing');
  await hal.page.screenshot({ path: `${OUT}/17-catch-up-start.png` });
  await hal.page.click('#zs-go');
  await hal.page.waitForSelector('#play.on #board > *');
  for (let k = 0; k < 3; k++) { await hal.page.clock.fastForward(100000); await solveLap(hal.page, sat); await hal.page.clock.runFor(1900); }
  await hal.page.clock.runFor(1800);
  await hal.page.waitForSelector('.zwin');
  const fin7 = await hal.page.locator('.zwin').innerText();
  assert.match(fin7, /Sat's race: 150 to the winner\. Paid as soon as it's on the family board\./);
  let sv = await save(hal.page);
  assert.deepEqual([sv.log.find((x) => x.id === sat)?.cu, sv.progress[sat].zlt, sv.log.find((x) => x.id === sat)?.d], [1, 1, '2026-12-19'], 'logged as a catch-up for Saturday');
  await hal.page.click('#zw-home');
  await hal.page.waitForSelector('#zoom.on');
  await hal.page.click('#zoom .back'); // (v1.73: no waiting out the board's 2-minute freshness: a posted run asks it again)
  assert.ok(await until(hal.page, '.cparty #zr-ok'), 'her catch-up\'s result');
  const res7 = await hal.page.locator('.cparty').innerText();
  assert.match(res7, /Catch-up results/); assert.match(res7, /Hard · Sat ⏪/); assert.match(res7, /\+150/); assert.match(res7, /You won by/);
  await hal.page.waitForTimeout(3200); await hal.page.clock.runFor(3000);
  await hal.page.screenshot({ path: `${OUT}/18-catch-up-results.png` });
  sv = await save(hal.page);
  assert.deepEqual([sv.coins, sv.paid[`zr:2026-12-19:hard`]], [950, 150]);
  await hal.page.click('#zr-ok');
  await hal.ctx.close();

  // Jonathan's phone: the 150 goes back (he'd been paid as the only finisher; second pays 0 on Saturday).
  const jon = await open({ 'corgidoku:v1': g.jonSave }, '2026-12-22T11:00:00-05:00', { fam: g.jonFam });
  assert.ok(await until(jon.page, '#sheet #zr-ok'), 'the catch-up update');
  const up = await jon.page.locator('#sheet').innerText();
  assert.match(up, /Halina caught up!/); assert.match(up, /−150/); assert.match(up, /back to the bank/);
  assert.match(up, /Hard · Sat/); assert.match(up, /you'd been paid 150, it's worth 0 now/); assert.match(up, /Halina caught up on this race/);
  await jon.page.screenshot({ path: `${OUT}/19-jonathan-caught-up.png` });
  sv = await save(jon.page);
  assert.deepEqual([sv.coins, sv.paid['zr:2026-12-19:hard']], [850, 0]);
  assert.deepEqual(sv.zoomSeen, [`2026-12-19:hard:${g.Hh.pid}`]);
  await jon.page.click('#zr-ok');
  const jc = await jon.page.locator('#go-zoom').innerText();
  assert.match(jc, /All raced! Final as soon as Halina \(7 to go\) has raced them all, or after Fri Dec 25/);
  assert.match(jc, /Hard: you 3–4 Halina/, 'the series follows');
  await jon.page.locator('#go-zoom').scrollIntoViewIfNeeded();
  await jon.page.screenshot({ path: `${OUT}/20-jonathan-card.png` });
  await reopen(jon.page, '2026-12-22T11:30:00-05:00');
  await jon.page.clock.runFor(3000); await jon.page.waitForTimeout(400);
  assert.equal(await jon.page.locator('#zr-ok').count(), 0, 'settled once');
  assert.equal((await save(jon.page)).coins, 850);

  // She runs the other 7 (slower than him); the week ends early, on Dec 23.
  const rest = DAYS.flatMap((d) => MDS.filter((md) => missed7(d, md) && `${PRE[md]}:${d}` !== sat).map((md) => RUN(md, d, halT7(d, md), { at: '2026-12-23T01:00:00.000Z', cu: 1 })));
  assert.equal((await post('/sync', { entries: rest }, g.Hh.key)).j.added, 7);
  await reopen(jon.page, '2026-12-23T09:00:00-05:00');
  // Closed mid-flier: it comes back.
  assert.ok(await until(jon.page, '#zflier'), 'the flier'); await reopen(jon.page, '2026-12-23T09:00:30-05:00');
  await flier(jon.page, [/Daily wins: Jonathan 1\d, Halina \d/, /Cozy champion: Jonathan, won it 4–3/, /Hard champion: Halina, won it 4–3/, /Extreme champion: Jonathan, won it 4–3/, /Closest race: /, /Cleanest driver: Jonathan & Halina, no spin-outs/, /Fastest lap: /], '21a-flier-jonathan');
  assert.ok(await until(jon.page, '#sheet #zr-ok'), 'the final');
  const f7 = await jon.page.locator('#sheet').innerText();
  assert.match(f7, /Zoomies Week final/); assert.equal(await jon.page.locator('.zchamp').count(), 3);
  assert.match(f7, /Halina takes the helmet/, 'Hard: her 4 to his 3'); assert.equal((f7.match(/You're the champion!/g) || []).length, 2);
  assert.match(f7, /The last results/); assert.match(f7, /you held on!/);
  await jon.page.screenshot({ path: `${OUT}/21-final-early.png` });
  sv = await save(jon.page);
  assert.equal(sv.zoomFinal, 2); assert.equal(sv.coins, 850, 'he held on in all 7: nothing moves');
  assert.ok(sv.owned.includes('zhelm-cozy') && sv.owned.includes('zhelm-extreme') && !sv.owned.includes('zhelm-hard'));
  await jon.page.click('#zr-ok');
  for (let k = 0; k < 2; k++) { await jon.page.waitForSelector('#zh-later'); await jon.page.click('#zh-later'); }
  assert.equal(await jon.page.locator('#go-zoom').count(), 0, 'the card goes once the week is over');
  // The Family tab can open the flier again.
  await jon.page.click('#go-rec'); await jon.page.click('[data-view=fam]'); await jon.page.waitForSelector('[data-flier]');
  assert.match(await jon.page.locator('#records .zfcard').innerText(), /The week is over: thanks for racing!/); assert.doesNotMatch(await jon.page.locator('#records .zfcard').innerText(), /Catch up until|The final comes/); await jon.page.click('[data-flier]');
  await jon.page.waitForSelector('#zflbox img'); await jon.page.waitForTimeout(300); await jon.page.screenshot({ path: `${OUT}/21b-flier-family.png` });
  await jon.page.click('#zf-close'); await jon.page.click('#records .bar .back');
  await jon.page.click('#go-closet'); await jon.page.click('#closet .ctab[data-t="head"]');
  assert.doesNotMatch(await jon.page.locator('#closet .cbody').innerText(), /Win the Hard series/, 'no locked tiles after the early end');
  await jon.ctx.close();

  // Her phone the same morning: her 7 catch-ups (second: 20 + 20 on Thursday, 30 + 30 on Friday, nothing on the
  // weekend) and the final with the Hard helmet.
  // (Her save as it stands after racing them on her phone: all 8 done, Saturday's 150 paid.)
  const halDone = Object.fromEntries([[sat, doneProg('hard', '2026-12-19', 3100, { zlt: 1 })], ...DAYS.flatMap((d) => MDS.filter((md) => missed7(d, md) && `${PRE[md]}:${d}` !== sat).map((md) => [`${PRE[md]}:${d}`, doneProg(md, d, halT7(d, md), { zlt: 1 })]))]);
  const hal2 = await open({ 'corgidoku:v1': { ...g.halSave, coins: 950, zoomCatchHi: '2026-12-23', progress: { ...g.halSave.progress, ...halDone }, paid: { ...g.halSave.paid, 'zr:2026-12-19:hard': 150 }, owned: [...g.halSave.owned, 'paw:zoomhard', 'paw:zoomext'] } }, '2026-12-23T09:05:00-05:00', { fam: g.halFam });
  await flier(hal2.page, [/Hard champion: Halina/], '21c-flier-halina');
  assert.ok(await until(hal2.page, '.cparty #zr-ok'), 'her results and the final');
  const fh = await hal2.page.locator('.cparty').innerText();
  assert.match(fh, /Zoomies Week final/); assert.match(fh, /You're the champion!/);
  sv = await save(hal2.page);
  assert.equal(sv.coins, 1050); assert.ok(sv.owned.includes('zhelm-hard')); assert.equal(sv.zoomFinal, 2);
  await hal2.page.waitForTimeout(3200); await hal2.page.clock.runFor(3000);
  await hal2.page.screenshot({ path: `${OUT}/22-final-halina.png` });
  await hal2.page.click('#zr-ok');
  await hal2.page.waitForSelector('#zh-wear');
  await hal2.page.click('#zh-wear');
  assert.equal((await save(hal2.page)).worn.head, 'zhelm-hard');
  await hal2.ctx.close();
}

// ---------- 8. v1.70 on a board that hasn't been updated yet (the app can ship first) ----------
// The old board says the week is over on Dec 21 and shows every day's times after 3 am. The app keeps the
// days she can catch up on hidden itself, and holds the final until the grace is over.
console.log('8.');
{
  const g = await graceBoard('08');
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, serviceWorkers: 'block', timezoneId: 'America/New_York' });
  await testPage(ctx, errors, { blank: false });
  // What a v1.65-v1.69 board answers on Dec 22: everything out (as if over), over: true, no grace fields.
  await ctx.route(`${API}/boards*`, async (route) => {
    const u = new globalThis.URL(route.request().url());
    u.searchParams.set('today', '2026-12-26'); u.searchParams.set('now', '2026-12-26T09:00');
    const res = await route.fetch({ url: u.toString() });
    const j = await res.json();
    const { grace, racers, early, runs, ...z } = j.zoom;
    for (const d of z.days) for (const m of Object.values(d.modes)) { delete m.closed; delete m.fixed; }
    for (const s of Object.values(z.series)) s.rows.forEach((x) => delete x.total);
    route.fulfill({ response: res, json: { ...j, today: '2026-12-22', zoom: { ...z, over: true } } });
  });
  const store = { 'corgidoku:v1': g.halSave };
  await ctx.addInitScript(([s, f]) => { if (sessionStorage.getItem('seeded')) return; sessionStorage.setItem('seeded', '1'); localStorage.clear(); for (const [k, v] of Object.entries(s)) localStorage.setItem(k, JSON.stringify(v)); localStorage.setItem('corgidoku:fam', JSON.stringify(f)); }, [store, g.halFam]);
  const page = await ctx.newPage();
  page.on('pageerror', (e) => errors.push(`[8] ${e}`));
  await page.clock.install({ time: new Date('2026-12-22T10:00:00-05:00') });
  await page.goto(URL); await page.waitForSelector('#go-climb');
  assert.ok(await until(page, '#zc-go'), 'the pop-up still comes');
  assert.match(await page.locator('#sheet').innerText(), /The final comes once everyone has raced all 21, or after Fri Dec 25/, 'no racers from an old board');
  await page.click('#zc-later');
  await page.clock.runFor(2000); await page.waitForTimeout(300);
  assert.equal(await page.locator('.zchamp').count() + await page.locator('#zr-ok').count() + await page.locator('#zflier').count(), 0, 'no flier or final: the old board\'s "over" means nothing in the grace');
  assert.equal((await save(page)).zoomFinal, undefined);
  await page.click('#go-rec'); await page.click('[data-view=fam]');
  await page.locator('#records .rmodes [data-rm=hard]').click();
  await page.waitForSelector('#records .zfcard');
  const fc = await page.locator('#records .zfcard').innerText();
  assert.doesNotMatch(fc, /13:20\.0/, 'the app hides his times on her missed days itself');
  assert.doesNotMatch(fc, /Champion:/, 'no champion before the grace is over');
  assert.match(fc, /Jonathan finished · time hidden/);
  assert.ok(await page.locator('[data-zgo="hz:2026-12-17"]').count(), 'catch up from the card');
  await ctx.close();
}

// ---------- 8b. v1.73: she finishes her last race, and the week closes there and then ----------
// Seven of her eight are on the board. She races the eighth on her phone and goes home: the flier, with no waiting.
// Jonathan's app was left open on home: coming back to it is enough. A final already seen on v1.72 still gets the
// flier.
console.log('8b.');
{
  const g = await graceBoard('08b'.replace('b', '')), last = 'hz:2026-12-19', L8 = DAYS.flatMap((d) => MDS.filter((md) => missed7(d, md) && `${PRE[md]}:${d}` !== last).map((md) => [d, md]));
  const jon = await open({ 'corgidoku:v1': { ...g.jonSave, zoomCatchHi: '9999-12-31' } }, '2026-12-22T19:00:00-05:00', { fam: g.jonFam });
  await jon.page.clock.runFor(3000); await jon.page.waitForTimeout(500);
  assert.equal(await jon.page.locator('#zflier').count(), 0, 'not yet');
  assert.equal((await post('/sync', { entries: L8.map(([d, md]) => RUN(md, d, halT7(d, md), { at: '2026-12-22T23:00:00.000Z', cu: 1 })) }, g.Hh.key)).j.added, 7);
  const prog = Object.fromEntries(L8.map(([d, md]) => [`${PRE[md]}:${d}`, doneProg(md, d, halT7(d, md), { zlt: 1 })])), paid = Object.fromEntries(L8.map(([d, md]) => [`zr:${d}:${md}`, zoomLadder(d, 2)]));
  const hal = await open({ 'corgidoku:v1': { ...g.halSave, zoomCatchHi: '9999-12-31', progress: { ...g.halSave.progress, ...prog }, paid: { ...g.halSave.paid, ...paid }, owned: [...g.halSave.owned, 'paw:zoomext'] } }, '2026-12-22T19:05:00-05:00', { fam: g.halFam });
  await hal.page.clock.runFor(3000); await hal.page.waitForTimeout(500); await dismiss(hal.page);
  assert.equal(await hal.page.locator('#zflier').count(), 0, 'one race to go');
  await hal.page.click('#go-zoom'); await hal.page.waitForSelector('#zoom.on');
  await hal.page.locator(`.wtb[data-pid="${last}"]`).click(); await hal.page.click('#zs-go'); await hal.page.waitForSelector('#play.on #board > *');
  for (let k = 0; k < 3; k++) { await hal.page.clock.fastForward(20000); await solveLap(hal.page, last); await hal.page.clock.runFor(1900); }
  await hal.page.clock.runFor(1800); await hal.page.waitForSelector('.zwin'); await hal.page.click('#zw-home');
  await hal.page.waitForSelector('#zp-later'); await hal.page.click('#zp-later'); // the all-7 Hard paw she just earned
  await flier(hal.page, [/Hard champion: Halina/, /Zoomies Week, that’s a wrap!/], '23-flier-as-she-finishes');
  assert.ok(await until(hal.page, '#zr-ok'), 'then her coins and the final');
  await hal.ctx.close();
  // Jonathan's phone wakes up on home.
  await jon.page.clock.fastForward(240000);
  await jon.page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
  await flier(jon.page, [/Hard champion: Halina/]);
  // Seen the final on v1.72, before the flier existed.
  const s0 = await save(jon.page); delete s0.zoomFlier; s0.zoomFinal = 2;
  const jon2 = await open({ 'corgidoku:v1': s0 }, '2026-12-22T20:00:00-05:00', { fam: g.jonFam });
  await flier(jon2.page, [/Hard champion: Halina/]);
  await jon.ctx.close(); await jon2.ctx.close();
}

// ---------- 9. v1.70: the first open of a day, with the daily welcome due too ----------
// The board's first answer comes first: the catch-up pop-up, then "Good morning" on the next visit home.
console.log('9.');
{
  const g = await graceBoard('09');
  const { ctx, page } = await open({ 'corgidoku:v1': { ...g.halSave, weekHi: '' } }, '2026-12-22T08:30:00-05:00', { fam: g.halFam });
  assert.ok(await until(page, '#zc-go'), 'the catch-up pop-up');
  assert.equal(await page.locator('#wk-later').count(), 0, 'not the daily welcome first');
  await page.click('#zc-later');
  await page.click('#go-zoom'); await page.waitForSelector('#zoom.on');
  await page.click('#zoom .back');
  assert.ok(await until(page, '#wk-later'), 'then the daily welcome');
  assert.match(await page.locator('#sheet').innerText(), /Good morning, Halina!/);
  await ctx.close();
}

await browser.close();
W.stop();
assert.deepEqual(errors, [], 'no console errors');
console.log(`zoom.pw: all passed · mockups in ${OUT}`);
process.exit(0);
