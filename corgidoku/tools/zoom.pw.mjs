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
import { startWorker } from './family-seed.mjs';
import { transformBoard } from '../engine.js';
import { SCENES, FRAMES } from '../shop.js';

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
const base = (extra = {}) => ({ weekHi: '9999-12-31', seenHelp: true, seenExtreme: true, seenPaws: true, seenWild: true, shopV: 3, coins: 500, settings: { mode: 'hard', timer: true, name: 'Jonathan' }, progress: {}, paid: {}, summits: {}, log: [], owned: ['pirate'], worn: { head: 'pirate' }, ...extra });
// Jonathan's phone on the board: its own player key.
async function jonFam(uid) { const j = await join_(uid, `Jon${uid.slice(-2)}`, { head: 'pirate' }); return { api: API, key: j.key, pid: j.pid, name: j.name, mine: 'Jonathan', sent: [] }; }

let ctxN = 0;
async function open(store, at, { fam = null, player = null } = {}) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, serviceWorkers: 'block', timezoneId: 'America/New_York' });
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
async function pause(page) { const t = await page.evaluate(() => Date.now()); await page.clock.pauseAt(t + 20); }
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
  // Saturday and Sunday pills, and "Start by midnight" from 11:30 pm.
  await reopen(page, '2026-12-19T10:00:00-05:00'); assert.match(await page.locator('#go-zoom .wpill').innerText(), /2 days left/);
  await reopen(page, '2026-12-20T10:00:00-05:00'); assert.match(await page.locator('#go-zoom .wpill').innerText(), /Last day!/);
  await reopen(page, '2026-12-20T23:31:00-05:00'); assert.match(await page.locator('#go-zoom .wpill').innerText(), /Start by midnight/);
  await reopen(page, '2026-12-21T09:00:00-05:00'); assert.equal(await page.locator('#go-zoom').count(), 0, 'gone after the week');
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
  assert.match(fc, /12:31\.2/, 'finished: Halina\'s time shows'); assert.match(fc, /final at 3 am/); assert.doesNotMatch(fc, /hidden/);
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
  // A Hard run started at 11:50 pm and left: open until 3 am, then closed.
  await reopen(page, '2026-12-17T23:50:00-05:00');
  await dismiss(page); // Wednesday's Cozy result
  const h = 'hz:2026-12-17';
  await startRun(page, h);
  await page.click('#play .bar .back');
  await reopen(page, '2026-12-18T02:00:00-05:00');
  assert.match(await page.locator('#go-zoom').innerText(), /Finish Thu's/, 'last night\'s run is offered until 3 am');
  await page.click('#go-zoom'); await page.locator(`.wtb[data-pid="${h}"]`).click();
  await page.waitForSelector('#play.on #board > *');
  await page.clock.fastForward(61 * 60000); // 3:01 am
  await page.clock.runFor(200);
  await page.waitForSelector('#okzc');
  assert.match(await page.locator('#sheet').innerText(), /closed at 3 am/);
  await page.click('#okzc');
  sv = await save(page);
  assert.ok(!sv.progress[h].solved && !sv.log.some((x) => x.id === h), 'posts nothing');
  await page.locator(`.wtb[data-pid="${h}"]`).click();
  assert.match(await page.locator('#sheet').innerText(), /Run closed/);
  // Today's runs are open; yesterday's missed ones can't be caught up.
  await page.click('#okz');
  await page.locator('.wtb[data-pid="xz:2026-12-17"]').click();
  assert.match(await page.locator('#sheet').innerText(), /can only be started on its own day/);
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
  const paidMW = Object.fromEntries(['cozy', 'hard'].flatMap((md) => DAYS.slice(0, 3).map((d) => [`zr:${d}:${md}`, 50])));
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
  // Paws: Cozy 4 of 7 and Hard 3 of 7 (Thursday's still open); Extreme was missed, so it's gone.
  await page.click('#closet .ctab[data-t="paws"]');
  cb = await page.locator('#closet .cbody').innerText();
  assert.match(cb, /Cozy zoomies\s*All 7 Cozy runs\s*4 of 7/); assert.match(cb, /Hard zoomies\s*All 7 Hard runs\s*3 of 7/);
  assert.doesNotMatch(cb, /Extreme zoomies/);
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
  const paidAll = Object.fromEntries(Object.keys(prog).map((k) => { const [pre, d] = k.split(':'); return [`zr:${d}:${pre === 'z' ? 'cozy' : 'hard'}`, 50]; }));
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
  // Monday Dec 21 after 3 am: Sunday's ladder and the final. Jonathan won Cozy 5-2 (Sunday too: Halina 6:00.0).
  await reopen(s2.page, '2026-12-21T08:00:00-05:00');
  await s2.page.waitForSelector('.cparty #zr-ok', { timeout: 8000 });
  const fin = await s2.page.locator('.cparty').innerText();
  assert.match(fin, /Zoomies Week final/); assert.match(fin, /Cozy · best of 7/); assert.match(fin, /You're the champion/); assert.match(fin, /Halina takes the helmet/);
  // v1.65: the champions podium: each champion's head in the mode's helmet and goggles, then Sunday's race.
  assert.equal(await s2.page.locator('.zchamp').count(), 2, 'Cozy and Hard (Extreme not raced)');
  assert.match(await s2.page.locator('.zchamp').first().innerHTML(), /You/);
  assert.match(fin, /Sunday's race/);
  await s2.page.waitForTimeout(3200); await s2.page.clock.runFor(3000);
  await s2.page.screenshot({ path: `${OUT}/8-final.png` });
  const sv = await save(s2.page);
  assert.equal(sv.paid[`zr:${sun}:cozy`], 200, 'Sunday pays 200 to the winner');
  assert.ok(sv.owned.includes('zhelm-cozy') && !sv.owned.includes('zhelm-hard'));
  await s2.page.click('#zr-ok');
  await s2.page.waitForSelector('#zh-wear');
  assert.match(await s2.page.locator('#sheet').innerText(), /Champion helmet/);
  await s2.page.click('#zh-wear');
  assert.equal((await save(s2.page)).worn.head, 'zhelm-cozy');
  await reopen(s2.page, '2026-12-21T09:00:00-05:00');
  await s2.page.clock.runFor(2000); await s2.page.waitForTimeout(300);
  assert.equal(await s2.page.locator('.cparty').count(), 0, 'the final shows once');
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

await browser.close();
W.stop();
assert.deepEqual(errors, [], 'no console errors');
console.log(`zoom.pw: all passed · mockups in ${OUT}`);
process.exit(0);
