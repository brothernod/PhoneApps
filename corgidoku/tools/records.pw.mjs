// Records (v1.57) in the browser at 390×844: node tools/records.pw.mjs [--chrome /path] [--out /tmp/records]
// Needs Playwright and a static server for this folder (default http://localhost:8765/):
//   python3 -m http.server 8765        (from corgidoku/)
// Checks: the 🏆 Records tile on home (bottom pills still on screen); the Records screen from a seeded
// log matches records.js (streak, fastest per size with tags, pace, Climb passes and laps, play style);
// mode tabs and empty states; Holden re-climbing the Chill Climb gets the ghost line on hold 5's win
// sheet; the kid's Records; no console errors.
import { mkdirSync, readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { recordsFor, ghostLap } from '../records.js';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const arg = (k, d) => { const i = process.argv.indexOf(`--${k}`); return i > 0 ? process.argv[i + 1] : d; };
const URL = arg('url', 'http://localhost:8765/'), OUT = arg('out', '/tmp/records');
mkdirSync(OUT, { recursive: true });
const KIDS = JSON.parse(readFileSync(join(ROOT, 'puzzles-kids.json')));
const sol = (p) => [...p.s].map(Number);

const browser = await chromium.launch({ executablePath: arg('chrome', '/usr/bin/google-chrome') });
const errors = [];
const base = (extra = {}) => ({ seenHelp: true, seenExtreme: true, seenPaws: true, seenWild: true, shopV: 3, coins: 500, settings: { mode: 'cozy', timer: true }, progress: {}, paid: {}, summits: {}, uid: '0123456789abcdef', ...extra });

async function open(store, player = null) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, serviceWorkers: 'block' });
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
  // Streak: backfilled skipped; the Sniff on Dec 3 broke it; then 1 + 6 re-climbs + 1 = 8 now.
  assert.deepEqual([R.streak.cur, R.streak.best], [8, 8]);
  assert.deepEqual(await texts(page, '.rpair b'), ['8', '8']);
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
  // Play style: Prime accuracy (auto on) and all colors.
  const style = await card(page, 4).innerText();
  const a = R.play.auto;
  assert.match(style, new RegExp(`${Math.round(a.prime * 100)}%\\s*all colors ${Math.round(a.all * 100)}%`));
  assert.match(style, /From 11 solves since v1\.53/);
  await page.screenshot({ path: `${OUT}/2-records-top.png` });
  await page.evaluate(() => { document.getElementById('records').scrollTop = 99999; });
  await page.waitForTimeout(150);
  await page.screenshot({ path: `${OUT}/3-records-bottom.png` });
  // Hard has nothing yet: every empty state shows.
  await page.click('[data-rm="hard"]');
  const hard = await page.locator('#records').innerText();
  assert.match(hard, /0 Hard solves logged[\s\S]*starts with your next solve[\s\S]*Solve a daily[\s\S]*see your pace[\s\S]*Climb a hold[\s\S]*after your next solve/);
  await page.click('[data-rm="extreme"]');
  assert.match(await card(page, 1).innerText(), /10×10[\s\S]*15:00[\s\S]*1 mistake/);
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
  const kid = base({ settings: { mode: 'kids', relaxed: true, timer: false, easyTap: true, dressBoard: true }, coins: 100, log: [...pass1, ...pass2], progress, paid });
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
  assert.match(line, /👻 Hold 5: .* ahead of your last climb/);
  assert.ok(line.includes('vs 5:00'), line);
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
  assert.deepEqual(tabs.map((t) => t.trim()), ['🐣 Chill', '🌈 Cozy', '🔥 Hard'], "the kid's modes");
  const climb = await card(page, 3).innerText();
  assert.match(climb, /The Chill Climb[\s\S]*Pass 1[\s\S]*6 of 40[\s\S]*Pass 2[\s\S]*6 of 40/);
  assert.match(await card(page, 0).innerText(), /6\s*Now\s*6\s*Best/i, 'pass 1 had mistakes; the re-climb is 6 clean in a row');
  await page.screenshot({ path: `${OUT}/5-kid-records.png` });
  await ctx.close();
}

await browser.close();
assert.deepEqual(errors.filter((e) => !/^Failed to load resource: .* 404/.test(e)), [], 'no console errors');
console.log(`records browser tests passed (screenshots in ${OUT})`);
