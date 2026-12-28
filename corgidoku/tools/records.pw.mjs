// Records (v1.57) in the browser at 390×844: node tools/records.pw.mjs [--chrome /path] [--out /tmp/records]
// Needs Playwright and a static server for this folder (default http://localhost:8765/):
//   python3 -m http.server 8765        (from corgidoku/)
// Checks: the 🏆 Records tile on home (bottom pills still on screen); the Records screen from a seeded
// log matches records.js (streak, fastest per size with tags, pace, Climb passes and laps, play style);
// mode tabs and empty states; Holden re-climbing the Chill Climb gets the ghost line on hold 5's win
// sheet; the kid's Records (Cozy and Hard only, no times on Cozy); the weekly-bonus welcome
// (v1.58; Mondays and after a missed day since v1.78); no console errors.
import { mkdirSync, readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { testPage } from './page.mjs';
import { recordsFor, ghostLap } from '../records.js';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const arg = (k, d) => { const i = process.argv.indexOf(`--${k}`); return i > 0 ? process.argv[i + 1] : d; };
const URL = arg('url', 'http://localhost:8765/'), OUT = arg('out', '/tmp/records');
mkdirSync(OUT, { recursive: true });
const KIDS = JSON.parse(readFileSync(join(ROOT, 'puzzles-kids.json')));
const sol = (p) => [...p.s].map(Number);

const browser = await chromium.launch({ executablePath: arg('chrome', '/usr/bin/google-chrome') });
const errors = [];
// seenZoom and thanks: Zoomies Week (Dec 14-20) and Halina's special delivery (v1.67; a blank name is Halina) would
// open their takeovers over the test's taps. tools/zoom.pw.mjs and tools/thanks.pw.mjs cover those.
// zoomCatchHi (v1.70): the once-a-day Zoomies catch-up pop-up, which would open over the first tap until Dec 25.
const base = (extra = {}) => ({ weekHi: '9999-12-31', zoomCatchHi: '9999-12-31', seenHelp: true, seenExtreme: true, seenPaws: true, seenWild: true, seenZoom: true, thanks: { 'cord-2026': '2026-12-14' }, shopV: 3, coins: 500, settings: { mode: 'cozy', timer: true }, progress: {}, paid: {}, summits: {}, uid: '0123456789abcdef', ...extra });

async function open(store, player = null, now = null) {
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
  if (now) await page.clock.install({ time: new Date(now) });
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('response', (r) => { if (r.status() >= 400 && !r.url().endsWith('/favicon.ico')) errors.push(`${r.status()} ${r.url()}`); });
  await page.goto(URL);
  await page.waitForSelector('#go-climb');
  await page.waitForTimeout(300);
  return { ctx, page };
}
const cell = (page, i) => page.locator('#board > *').nth(i);
async function solveBoard(page, s, n) { for (let r = 0; r < n; r++) { const v = await cell(page, r * n + s[r]).getAttribute('data-v'); if (v !== 'c') await cell(page, r * n + s[r]).dblclick(); } }
const card = (page, i) => page.locator('#records .rcard').nth(i);
const texts = (page, sel) => page.locator(sel).allInnerTexts();

// ---------- 1. the Default player's Records from a seeded log ----------
const E = (id, k, o) => ({ id, k, md: 'cozy', n: 6, st: 12, t: 120, m: 0, sl: 0, sa: 0, tp: 30, cp: 6, pw: 14, pwb: 2, un: 1, pwx: 2, pxb: 1, pwr: 2, ap: 1, rx: 0, fit: { head: 'tiara', face: 'shades' }, v: '1.57', at: '2026-12-08T15:00:00Z', ...o });
const LOG = [
  { id: 'd:2026-11-20', k: 'daily', md: 'cozy', d: '2026-11-20', at: '2026-11-20', n: 7, st: 18, t: 141, bf: 1 },
  ...Array.from({ length: 12 }, (_, i) => ({ id: `c:${i + 1}`, k: 'climb', md: 'cozy', n: 5, st: 8 + i, t: 40 + i * 9, bf: 1, at: '2026-11-15' })),
  E('d:2026-12-01', 'daily', { n: 6, st: 14, t: 95 }),
  E('d:2026-12-02', 'daily', { n: 8, st: 26, t: 260, m: 2, fit: { head: 'crown' } }),
  E('d:2026-12-03', 'daily', { n: 6, st: 16, t: 60, sl: 1 }), // a Sniff look: not fastest, breaks the streak
  E('d:2026-11-28', 'past', { n: 7, st: 19, t: 132, fit: { head: 'beanie' }, ap: 0, pw: 20, pwb: 0, pwx: 5, pxb: 0 }),
  ...Array.from({ length: 6 }, (_, i) => E(`c:${i + 1}`, 'climb', { n: 5, st: 8 + i, t: 30 + i * 8, rc: 1 })),
  E('d:2026-12-07', 'daily', { n: 6, st: 13, t: 71 }),
  E('xd:2026-12-07', 'daily', { md: 'extreme', n: 10, st: 40, t: 900, m: 1 }),
];
{
  const R = recordsFor(LOG, 'cozy');
  const { ctx, page } = await open({ 'corgidoku:v1': base({ owned: ['tiara', 'shades', 'crown', 'beanie'], worn: { head: 'tiara', face: 'shades' }, log: LOG }) });
  // The tile sits in the stats row, and the bottom pills stay on screen.
  const tile = await page.locator('#go-rec').boundingBox(), gear = await page.locator('#go-set').boundingBox();
  assert.ok(tile && gear && gear.y + gear.height <= 844 && tile.y < gear.y, 'Records tile above the pills, all on screen');
  assert.equal((await page.locator('.stats > *').count()), 3);
  await page.screenshot({ path: `${OUT}/1-home.png` });
  await page.click('#go-rec');
  await page.waitForSelector('#records.on .rcard');
  assert.match(await page.locator('.rhero').innerText(), /24 Cozy solves logged/);
  // Streak (dailies on their day only): Dec 1 clean, Dec 2 mistakes, Dec 3 a Sniff, Dec 7 clean = 1 now, best 1.
  assert.deepEqual([R.streak.cur, R.streak.best, R.streak.n], [1, 1, 4]);
  assert.deepEqual(await texts(page, '.rpair b'), ['1', '1']);
  // Fastest per size: 6×6 1:11 clean, 7×7 the backfilled 2:21 (marked), 8×8 4:20 with 2 mistakes.
  const rows = await card(page, 1).locator('.rrow').allInnerTexts();
  assert.equal(rows.length, 3);
  assert.match(rows[0], /6×6[\s\S]*1:11[\s\S]*Dec 7 daily[\s\S]*clean/);
  assert.match(rows[1], /7×7[\s\S]*2:12[\s\S]*Nov 28 \(past day\)/, 'the past day (2:12) beats the backfilled 2:21');
  assert.match(rows[2], /8×8[\s\S]*4:20[\s\S]*2 mistakes/);
  assert.equal(await card(page, 1).locator('.rhead svg').count(), 3, 'a Cheddar head per row');
  // Pace: best is the 1st re-climbed hold, 30 s / 8 steps.
  assert.equal(R.pace.best.id, 'c:1'); assert.equal(R.pace.best.rc, 1);
  assert.match(await card(page, 2).innerText(), /3\.8 s \/ step[\s\S]*Hold 1 \(re-climb\)[\s\S]*Usually/);
  // Climb: two passes, lap at hold 5 with the ghost (pass 2 is ahead), pass 1's time marked ≈.
  const climb = await card(page, 3).innerText();
  assert.match(climb, /Pass 1[\s\S]*12 of 60[\s\S]*Pass 2[\s\S]*6 of 60/);
  const lap5 = R.climb[1].laps[0];
  assert.equal(lap5.diff, (30 + 38 + 46 + 54 + 62) - (40 + 49 + 58 + 67 + 76));
  assert.match(climb, /4:50≈[\s\S]*3:50[\s\S]*−1:00/);
  assert.equal(await page.locator('.rlaps .ahead').count(), 1);
  // Play style: No corgi accuracy (auto on); Maybe paws are left out (v1.72).
  const style = await card(page, 4).innerText();
  const a = R.play.auto;
  assert.match(style, new RegExp(`${Math.round(a.pct * 100)}%\\s*ACCURACY · AUTO PAWS ON`, 'i'));
  assert.match(style, /From 11 solves since v1\.53/);
  await page.screenshot({ path: `${OUT}/2-records-top.png` });
  await page.evaluate(() => { document.getElementById('records').scrollTop = 99999; });
  await page.waitForTimeout(150);
  await page.screenshot({ path: `${OUT}/3-records-bottom.png` });
  // Hard has nothing yet: every empty state shows.
  await page.click('[data-rm="hard"]');
  const hard = await page.locator('#records').innerText();
  assert.match(hard, /0 Hard solves logged[\s\S]*starts with your next daily[\s\S]*Solve a daily[\s\S]*see your pace[\s\S]*Climb a hold[\s\S]*after your next solve/);
  await page.click('[data-rm="extreme"]');
  assert.match(await card(page, 1).innerText(), /Pounces/); // v1.76: Extreme has one more card, after the clean streak
  assert.match(await card(page, 2).innerText(), /10×10[\s\S]*15:00[\s\S]*1 mistake/);
  await page.click('#records .back');
  await page.waitForSelector('#home.on');
  await ctx.close();
}

// ---------- 2. Holden re-climbs the Chill Climb: the ghost at hold 5 ----------
{
  const K = 'corgidoku:v1:holden';
  const pass1 = Array.from({ length: 6 }, (_, i) => ({ id: `kc:${i + 1}`, k: 'climb', md: 'chill', n: KIDS.campaign[i].n, st: KIDS.campaign[i].st, t: 60, m: 3, sl: 0, sa: 0, tp: 9, cp: 4, pw: 0, pwb: 0, un: 0, pwx: 0, pxb: 0, pwr: 0, ap: 1, rx: 1, fit: {}, v: '1.56', at: '2026-12-05T10:00:00.000Z' }));
  const pass2 = Array.from({ length: 4 }, (_, i) => ({ ...pass1[i], t: 20, m: 0, rc: 1, at: '2026-12-08T10:00:00.000Z' }));
  const progress = Object.fromEntries(pass2.map((e) => [e.id, { solved: true, solvedAt: '2026-12-08', best: 20, lg: 1, mistakes: 0, hints: 0 }]));
  const paid = Object.fromEntries(pass1.map((e) => [e.id, 15]));
  // Cozy for the kid: a first pass to hold 5 at 60 s a hold, a re-climb at 20 s, and one clean daily.
  const cz1 = Array.from({ length: 5 }, (_, i) => ({ ...pass1[i], id: `c:${i + 1}`, md: 'cozy' }));
  const cz2 = cz1.map((e) => ({ ...e, t: 20, m: 0, rc: 1 }));
  const czd = { ...pass1[0], id: 'd:2026-12-07', md: 'cozy', k: 'daily', m: 0, t: 90 };
  const kid = base({ settings: { mode: 'kids', relaxed: true, timer: false, easyTap: true, dressBoard: true }, coins: 100, log: [...cz1, ...pass1, ...pass2, ...cz2, czd], progress, paid });
  const { ctx, page } = await open({ 'corgidoku:v1': base(), [K]: kid }, 'holden');
  await page.click('#go-climb');
  await page.locator('.hold[data-i="5"]').click(); await page.waitForSelector('#board > *');
  const P = KIDS.campaign[4];
  await page.waitForTimeout(1600); // a real time on the clock (a sub-second solve logs t 0, which has no lap)
  await solveBoard(page, sol(P), P.n);
  await page.waitForSelector('#home3', { timeout: 9000 });
  const D = await page.evaluate((k) => JSON.parse(localStorage.getItem(k)), K);
  const e = D.log.at(-1);
  assert.deepEqual([e.id, e.rc, e.k], ['kc:5', 1, 'climb']);
  const g = ghostLap(D.log, e);
  assert.ok(g && g.pass === 2 && g.then === 300 && g.diff < 0, 'ahead of pass 1');
  const line = await page.locator('.ghostl').innerText();
  assert.match(line, /👻 Hold 5: faster than your last climb!/);
  assert.ok(!/\d:\d\d/.test(line), `no times for a kid on Chill: ${line}`);
  await page.screenshot({ path: `${OUT}/4-kid-ghost.png` });
  // Hold 6 is not a lap: no ghost line.
  await page.click('#next'); await page.waitForSelector('#board > *');
  const P6 = KIDS.campaign[5];
  await solveBoard(page, sol(P6), P6.n);
  await page.waitForSelector('#home3', { timeout: 9000 });
  assert.equal(await page.locator('.ghostl').count(), 0, 'hold 6: no ghost');
  await page.click('#home3');
  await page.click('#go-rec');
  await page.waitForSelector('#records.on .rcard');
  const tabs = await texts(page, '#records [data-rm]');
  assert.deepEqual(tabs.map((t) => t.trim()), ['🌈 Cozy', '🔥 Hard'], 'no Chill Records for kids; opens on Cozy');
  assert.equal(await page.locator('#records [data-rm="cozy"].on').count(), 1);
  assert.equal(await page.locator('#records .rcard').count(), 2, 'kid on Cozy: streak and Climb only');
  assert.match(await card(page, 0).innerText(), /1\s*Now\s*1\s*Best/i, 'one clean daily (Climb holds are not in the streak)');
  const climb = await card(page, 1).innerText();
  assert.match(climb, /The Climb[\s\S]*Pass 1[\s\S]*5 of 60[\s\S]*Pass 2[\s\S]*5 of 60[\s\S]*Faster 👻/);
  assert.ok(!/\d:\d\d/.test(climb), `no times on a kid's Cozy: ${climb}`);
  await page.screenshot({ path: `${OUT}/5-kid-records.png` });
  await page.click('[data-rm="hard"]');
  assert.equal(await page.locator('#records .rcard').count(), 5, 'kid on Hard: everything, with times');
  await ctx.close();
}

// ---------- 3. the weekly-bonus welcome (v1.58): grown-ups, on Monday and after a missed day (v1.78) ----------
// The week of Mon 2027-01-11, on a set clock (8:30 am).
{
  const day = (k) => `2027-01-${11 + k}`, at = (k) => `${day(k)}T08:30:00`;
  const solvedOn = (...ks) => Object.fromEntries(ks.map((k) => [`d:${day(k)}`, { solved: true, solvedAt: day(k), best: 60, lg: 1 }]));
  const hi = (x = {}) => ({ 'corgidoku:v1': base({ weekHi: '2027-01-10', settings: { mode: 'extreme', timer: true }, ...x }) });
  const shown = (page) => page.locator('.wkpips').count(), text = (page) => page.locator('#sheet').innerText();
  // Monday: the new week, one button, no puzzle suggested; once a day.
  const mon = await open(hi(), null, at(0));
  assert.equal(await shown(mon.page), 1, 'Monday: the new week');
  assert.equal(await mon.page.locator('.wkp').count(), 7);
  assert.equal(await mon.page.locator('.wkp.today').count(), 1);
  assert.match(await text(mon.page), /Good morning, Halina![\s\S]*New week![\s\S]*You can miss two/);
  assert.equal(await mon.page.locator('#sheet button').count(), 1, 'one button');
  await mon.page.screenshot({ path: `${OUT}/6-weekly-monday.png` });
  await mon.page.click('#wk-later');
  assert.equal(await mon.page.locator('#overlay.on').count(), 0);
  assert.ok(await mon.page.locator('#home.on').count(), 'still on home');
  await mon.page.reload(); await mon.page.waitForSelector('#go-climb'); await mon.page.waitForTimeout(400);
  assert.equal(await shown(mon.page), 0, 'once a day');
  await mon.ctx.close();
  // Every day so far played: quiet, Tuesday to Friday.
  for (let k = 1; k <= 4; k++) {
    const o = await open(hi({ progress: solvedOn(...Array(k).keys()) }), null, at(k));
    assert.equal(await shown(o.page), 0, `${day(k)}: nothing missed, no welcome`);
    await o.ctx.close();
  }
  // Wednesday missed: Thursday says so.
  const thu = await open(hi({ progress: solvedOn(0, 1) }), null, at(3));
  assert.equal(await shown(thu.page), 1, 'a missed day');
  assert.deepEqual([await thu.page.locator('.wkp.done').count(), await thu.page.locator('.wkp.missed').count()], [2, 1]);
  assert.match(await text(thu.page), /2 of 5\s*days this week[\s\S]*You can miss 1 more day\./);
  await thu.page.screenshot({ path: `${OUT}/6-weekly-missed.png` });
  await thu.ctx.close();
  // Friday's daily, played for real, is the 5th day (v1.79): the win pays 50, and home shows the full card once.
  const fri = await open(hi({ progress: solvedOn(0, 1, 2, 3), settings: { mode: 'cozy', timer: true } }), null, at(4));
  assert.equal(await shown(fri.page), 0, 'four of four: quiet');
  const PZ = JSON.parse(readFileSync(join(ROOT, 'puzzles.json'))).daily.find((x) => x.date === day(4));
  await fri.page.click('#go-daily'); await fri.page.waitForSelector('#board > *');
  await solveBoard(fri.page, sol(PZ), PZ.n);
  await fri.page.waitForSelector('#earn', { timeout: 9000 });
  assert.match(await fri.page.locator('#earn').innerText(), /50/);
  const coins = await fri.page.evaluate(() => JSON.parse(localStorage.getItem('corgidoku:v1')).coins);
  await fri.page.reload(); await fri.page.waitForSelector('.wkpips.yay'); // the app closed on the win sheet: still due
  assert.match(await text(fri.page), /You did it, Halina![\s\S]*\+50 coins/);
  assert.equal(await fri.page.locator('.wkp.done').count(), 5);
  await fri.page.waitForTimeout(1200);
  await fri.page.screenshot({ path: `${OUT}/6-weekly-earned.png` });
  await fri.page.click('#wk-later');
  await fri.page.reload(); await fri.page.waitForSelector('#go-climb'); await fri.page.waitForTimeout(400);
  assert.equal(await shown(fri.page), 0, 'once');
  const after = await fri.page.evaluate(() => JSON.parse(localStorage.getItem('corgidoku:v1')));
  assert.deepEqual([after.coins, after.weekYay], [coins, undefined], 'the card pays nothing more');
  await fri.ctx.close();
  // Already earned this week, even with a missed day: no sheet. A kid never sees it.
  const o2 = await open(hi({ progress: solvedOn(1, 2, 3, 4, 5), weeks: { '2027-W02': 1 } }), null, at(6));
  assert.equal(await shown(o2.page), 0, 'earned: no welcome');
  await o2.ctx.close();
  const o3 = await open({ 'corgidoku:v1': base(), 'corgidoku:v1:holden': base({ weekHi: undefined, settings: { mode: 'kids' } }) }, 'holden', at(0));
  assert.equal(await shown(o3.page), 0, 'kids: no weekly');
  await o3.ctx.close();
}

await browser.close();
assert.deepEqual(errors.filter((e) => !/^Failed to load resource: .* 404/.test(e)), [], 'no console errors');
console.log(`records browser tests passed (screenshots in ${OUT})`);
