// The family board (v1.59) in the browser at 390×844: node tools/family.pw.mjs [--chrome /path] [--out /tmp/family]
// Needs Playwright, Chrome, `python3 -m http.server 8765` in this folder, and `npm install` in server/ once
// (the test starts its own fresh board with `wrangler dev --local` on port 8791 and seeds four relatives).
// Checks: no Family switch until the board exists, and never for kids; joining (wrong code, a taken name,
// then in); today's times hidden until you solve, then ranked; Just me; mode tabs; a real solve posts;
// offline queue then sent when back online; renames follow Your name; a removed player can join again;
// invite links (desktop joins, an iPhone Safari tab offers to copy); a dead server never breaks the game.
// Throughout, the player's save (corgidoku:v1) must stay byte-for-byte the same: the board only writes
// corgidoku:fam.
import { mkdirSync, readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { startWorker, seed, FAMILY } from './family-seed.mjs';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const arg = (k, d) => { const i = process.argv.indexOf(`--${k}`); return i > 0 ? process.argv[i + 1] : d; };
const URL = arg('url', 'http://localhost:8765/'), OUT = arg('out', '/tmp/family');
mkdirSync(OUT, { recursive: true });
const CODE = 'Cheddar-Fam-Test', ADMIN = 'admin-test-token';
const pad = (x) => String(x).padStart(2, '0');
const d0 = new Date(), TODAY = `${d0.getFullYear()}-${pad(d0.getMonth() + 1)}-${pad(d0.getDate())}`;
const addDays = (iso, k) => new Date(Date.parse(iso + 'T00:00:00Z') + k * 864e5).toISOString().slice(0, 10);
const DATA = { cozy: JSON.parse(readFileSync(join(ROOT, 'puzzles.json'))), hard: JSON.parse(readFileSync(join(ROOT, 'puzzles-hard.json'))) };
const dailyOf = (m, iso) => DATA[m].daily.find((x) => x.date === iso);
const sol = (p) => [...p.s].map(Number);

const W = await startWorker(8791, { code: CODE, admin: ADMIN });
const API = W.api;
await seed(API, CODE, TODAY);
const adminList = async () => (await (await fetch(`${API}/admin/players`, { headers: { Authorization: `Bearer ${ADMIN}` } })).json()).players;
const solvesOf = async (name) => (await adminList()).find((p) => p.name === name)?.solves;

const browser = await chromium.launch({ executablePath: arg('chrome', '/usr/bin/google-chrome') });
const errors = [];
// seenZoom and thanks: Zoomies Week (Dec 14-20) and Halina's special delivery (v1.67; a blank name is Halina) would
// open their takeovers over the test's taps. tools/zoom.pw.mjs and tools/thanks.pw.mjs cover those.
// zoomCatchHi (v1.70): the once-a-day Zoomies catch-up pop-up, which would open over the first tap until Dec 25.
const base = (extra = {}) => ({ weekHi: '9999-12-31', zoomCatchHi: '9999-12-31', seenHelp: true, seenExtreme: true, seenPaws: true, seenWild: true, seenZoom: true, thanks: { 'cord-2026': '2026-12-14' }, shopV: 3, coins: 500, settings: { mode: 'cozy', timer: true }, progress: {}, paid: {}, summits: {}, uid: '0123456789abcdef', ...extra });
const E = (id, k, o) => ({ id, k, md: 'cozy', n: 6, st: 14, t: 150, m: 0, sl: 0, sa: 0, tp: 30, cp: 6, pw: 14, pwb: 2, un: 1, pwx: 2, pxb: 1, pwr: 2, ap: 1, rx: 0, fit: { head: 'pirate' }, v: '1.58', ...o });
// Jonathan's log: 3 solves that post, a backfilled one and a Wild one that don't.
const JLOG = [
  { id: 'd:2026-11-20', k: 'daily', md: 'cozy', d: '2026-11-20', at: '2026-11-20', n: 7, st: 18, t: 141, bf: 1 },
  E(`d:${addDays(TODAY, -3)}`, 'daily', { d: addDays(TODAY, -3), at: `${addDays(TODAY, -3)}T13:00:00.000Z`, t: 118 }),
  E(`d:${addDays(TODAY, -2)}`, 'daily', { d: addDays(TODAY, -2), at: `${addDays(TODAY, -2)}T13:00:00.000Z`, t: 131, n: 7 }),
  E('c:1', 'climb', { at: `${addDays(TODAY, -2)}T14:00:00.000Z`, n: 4, st: 5, t: 33 }),
  E('w:2026-11-23', 'wild', { d: '2026-11-23', at: '2026-11-23T12:00:00.000Z', n: 8, t: 400, fl: 20 }),
];
const JON = () => ({ 'corgidoku:v1': base({ owned: ['pirate', 'bowtie'], worn: { head: 'pirate', neck: 'bowtie' }, settings: { mode: 'cozy', timer: true, name: 'Jonathan' }, log: JLOG }),
  'corgidoku:v1:holden': base({ uid: 'fedcba9876543210', settings: { mode: 'kids', relaxed: true, timer: false }, log: [] }) });

async function open(store, { fam = null, player = null, hash = '', ua = null, ignore = [] } = {}) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, serviceWorkers: 'block', ...(ua ? { userAgent: ua } : {}) });
  await ctx.addInitScript(([s, f, p]) => {
    if (sessionStorage.getItem('seeded')) return;
    sessionStorage.setItem('seeded', '1');
    localStorage.clear();
    for (const [k, v] of Object.entries(s)) localStorage.setItem(k, JSON.stringify(v));
    if (f) localStorage.setItem('corgidoku:fam', JSON.stringify(f));
    if (p) localStorage.setItem('corgidoku:player', p);
  }, [store, fam, player]);
  // v1.63 baked the live board into FAMILY_API. These tests run against their own Worker (an invite's &api= or
  // fam.api), so serve app.js with FAMILY_API blank: "no board yet" still means no switch, and nothing here can
  // reach the live board.
  await ctx.route('**/app.js', async (r) => {
    const res = await r.fetch();
    r.fulfill({ response: res, body: (await res.text()).replace(/const FAMILY_API = '[^']*';/, "const FAMILY_API = '';") });
  });
  const page = await ctx.newPage();
  page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errors.push(m.text()); });
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('response', (r) => { if (r.status() >= 400 && !r.url().endsWith('/favicon.ico') && !r.url().startsWith(API) && !ignore.some((x) => r.url().startsWith(x))) errors.push(`${r.status()} ${r.url()}`); });
  await page.goto(URL + hash);
  await page.waitForSelector('#go-climb');
  await page.waitForTimeout(300);
  return { ctx, page };
}
const ls = (page, key) => page.evaluate((k) => localStorage.getItem(k), key);
const cell = (page, i) => page.locator('#board > *').nth(i);
async function solveBoard(page, s, n) { for (let r = 0; r < n; r++) { const v = await cell(page, r * n + s[r]).getAttribute('data-v'); if (v !== 'c') await cell(page, r * n + s[r]).dblclick(); } }
const famView = async (page) => { await page.click('#go-rec'); await page.waitForSelector('#records.on'); await page.click('[data-view=fam]'); };
// .fcard:not(.zfcard): during Zoomies Week (Dec 14-20) a Zoomies card sits on top of the Family view.
const waitRows = (page) => page.waitForSelector('#records .fcard:not(.zfcard) .frow', { timeout: 8000 });
const names = (page, i) => page.locator('#records .fcard:not(.zfcard)').nth(i).locator('.frow .rmid b').allInnerTexts();
const strip = (t) => t.replace(/\s*you$/, '');

// ---------- 1. hidden until the board exists; never for kids ----------
{
  const { ctx, page } = await open(JON());
  const snap = await ls(page, 'corgidoku:v1');
  await page.click('#go-rec'); await page.waitForSelector('#records.on .rcard');
  assert.equal(await page.locator('.rview').count(), 0, 'no Me/Family switch without a board');
  await page.click('#records .bar .back'); await page.click('#go-set');
  assert.equal(await page.locator('#s-fam').count(), 0, 'no Family board row in Settings');
  assert.equal(await ls(page, 'corgidoku:fam'), null, 'nothing written for the board');
  assert.equal(await ls(page, 'corgidoku:v1'), snap);
  await ctx.close();
  const kid = await open(JON(), { fam: { api: API }, player: 'holden' });
  await kid.page.click('#go-rec'); await kid.page.waitForSelector('#records.on .rcard');
  assert.equal(await kid.page.locator('.rview').count(), 0, 'kids never see the Family switch');
  await kid.ctx.close();
  console.log('✓ hidden until the board exists; never for kids');
}

// ---------- 2. Jonathan joins, races, gets queued offline, renames, is removed and rejoins ----------
{
  const { ctx, page } = await open(JON(), { fam: { api: API } });
  const snap = await ls(page, 'corgidoku:v1');
  const same = async (what) => assert.equal(await ls(page, 'corgidoku:v1'), snap, `the save is untouched: ${what}`);
  await famView(page);
  await page.waitForSelector('#f-join');
  assert.equal(await page.inputValue('#f-name'), 'Jonathan', 'the board name starts as Your name');
  await page.screenshot({ path: `${OUT}/1-join.png` });
  await page.fill('#f-code', 'wrong-code'); await page.click('#f-join');
  await page.waitForSelector('#records .fjoin p.bad');
  assert.match(await page.locator('#records .fjoin p.bad').innerText(), /doesn't match/);
  assert.equal(await page.inputValue('#f-code'), 'wrong-code', 'what you typed stays');
  await page.fill('#f-code', CODE.toLowerCase()); await page.fill('#f-name', 'halina'); await page.click('#f-join');
  await page.locator('#records .fjoin p.bad', { hasText: 'already called' }).waitFor();
  assert.match(await page.locator('#records .fjoin p.bad').innerText(), /already called halina/);
  await same('failed joins');
  await page.fill('#f-name', 'Jonathan'); await page.click('#f-join');
  await waitRows(page);
  // Posted: the 3 logged solves (not the backfilled or Wild one).
  assert.equal(await solvesOf('Jonathan'), 3);
  const fam = JSON.parse(await ls(page, 'corgidoku:fam'));
  assert.ok(/^[0-9a-f]{48}$/.test(fam.key) && fam.name === 'Jonathan' && fam.sent.length === 3);
  await same('join and sync');
  // Gallery: me first and ringed, then the family.
  assert.deepEqual(await page.locator('.fgal span').allInnerTexts(), ['Jonathan', ...FAMILY.map((p) => p.name)]);
  assert.equal(await page.locator('.fgal .me').count(), 1);
  // Today's Cozy: hidden until I solve it (Eric hasn't solved; the other three have).
  assert.equal(await page.locator('#f-play').count(), 1);
  assert.deepEqual((await names(page, 0)).sort(), ['David', 'Halina', 'Marc']);
  assert.equal(await page.locator('#records .fcard:not(.zfcard)').nth(0).locator('.rold', { hasText: 'time hidden' }).count(), 3);
  assert.doesNotMatch(await page.locator('#records .fcard:not(.zfcard)').nth(0).innerText(), /\d:\d\d/, 'no times leak');
  await page.screenshot({ path: `${OUT}/2-today-hidden.png` });
  // Just me on Fastest: only my rows (6×6 and 7×7), still with their rank.
  await page.locator('[data-just=fastest]').click();
  const mine = page.locator('#records .fcard:not(.zfcard)').nth(1).locator('.frow');
  assert.equal(await mine.count(), 2);
  assert.equal(await page.locator('#records .fcard:not(.zfcard)').nth(1).locator('.frow.me').count(), 2);
  await page.locator('[data-just=fastest]').click();
  // Hard tab: Halina, Marc and David play Hard.
  await page.click('[data-rm=hard]');
  await waitRows(page);
  assert.deepEqual((await names(page, 2)).map(strip).sort(), ['David', 'Halina', 'Marc'], 'Hard streaks');
  await page.click('[data-rm=cozy]'); await waitRows(page);

  // Play today's Cozy daily for real from the card; it posts, and the race opens up.
  await page.click('#f-play');
  await page.waitForSelector('#board > *');
  const dp = dailyOf('cozy', TODAY);
  await solveBoard(page, sol(dp), dp.n);
  await page.waitForSelector('#home3', { timeout: 9000 });
  for (let i = 0; i < 40 && (await solvesOf('Jonathan')) < 4; i++) await page.waitForTimeout(200);
  assert.equal(await solvesOf('Jonathan'), 4, 'the solve posted after the win');
  await page.click('#home3');
  const snap2 = await ls(page, 'corgidoku:v1'); // the solve itself changed the save, as always
  await famView(page);
  await page.waitForSelector('#records .fcard:not(.zfcard) .frow.me');
  const today = page.locator('#records .fcard:not(.zfcard)').nth(0);
  assert.equal(await page.locator('#f-play').count(), 0);
  assert.equal(await today.locator('.frow').count(), 4);
  const ranks = await today.locator('.frank').allInnerTexts(), times = await today.locator('.fright > b').allInnerTexts();
  assert.ok(times.every((t) => /^\d+:\d\d$/.test(t)), 'times shown once solved');
  const secs = times.map((t) => t.split(':').reduce((m, s) => m * 60 + Number(s), 0));
  const ranked = ranks.map((r, i) => [r, secs[i]]).filter(([r]) => r);
  assert.deepEqual(ranked.map(([, s]) => s), [...ranked.map(([, s]) => s)].sort((a, b) => a - b), 'fastest first');
  await page.screenshot({ path: `${OUT}/3-today-raced.png` });

  // Offline: Hard's daily solved with the board unreachable is queued, then sent when back online.
  await page.route(`${API}/**`, (r) => r.abort());
  await page.click('[data-rm=hard]');
  await page.waitForSelector('#f-play');
  await page.click('#f-play');
  await page.waitForSelector('#board > *');
  const hp = dailyOf('hard', TODAY);
  await solveBoard(page, sol(hp), hp.n);
  await page.waitForSelector('#home3', { timeout: 9000 });
  await page.waitForTimeout(2000);
  await page.click('#home3');
  await famView(page);
  await page.waitForSelector('.ffoot');
  assert.match(await page.locator('.ffoot').innerText(), /1 solve waiting to send/);
  assert.equal(await solvesOf('Jonathan'), 4);
  await page.unroute(`${API}/**`);
  await page.evaluate(() => window.dispatchEvent(new Event('online')));
  for (let i = 0; i < 40 && (await solvesOf('Jonathan')) < 5; i++) await page.waitForTimeout(200);
  assert.equal(await solvesOf('Jonathan'), 5, 'the queued solve went out when back online');
  const snap3 = await ls(page, 'corgidoku:v1');
  assert.notEqual(snap3, snap2, 'the Hard solve was saved like any solve');

  // Renames follow Your name; a taken name keeps the old one and says so.
  await page.click('#records .bar .back'); await page.click('#go-set');
  assert.match(await page.locator('#s-fam').innerText(), /On the board as Jonathan/);
  await page.fill('#s-name', 'Jon'); await page.click('#s-done');
  for (let i = 0; i < 30 && !(await adminList()).some((p) => p.name === 'Jon'); i++) await page.waitForTimeout(200);
  assert.ok((await adminList()).some((p) => p.name === 'Jon'), 'renamed on the board');
  await page.click('#go-set'); await page.fill('#s-name', 'Halina'); await page.click('#s-done');
  await page.waitForTimeout(1200);
  assert.ok((await adminList()).some((p) => p.name === 'Jon'), 'a taken name keeps the old one');
  await famView(page);
  await page.waitForSelector('.ffoot .bad');
  assert.match(await page.locator('.ffoot').innerText(), /“Halina” is taken/);

  // Removed by the admin: the Family view offers to join again; the game is untouched; rejoining reposts.
  const before = JSON.parse(await ls(page, 'corgidoku:v1'));
  const pid = (await adminList()).find((p) => p.name === 'Jon').pid;
  await fetch(`${API}/admin/remove`, { method: 'POST', headers: { Authorization: `Bearer ${ADMIN}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ pid }) });
  await page.click('#records .bar .back');
  await page.evaluate(() => { document.dispatchEvent(new Event('visibilitychange')); });
  await page.waitForTimeout(800);
  await famView(page);
  await page.waitForSelector('#f-join');
  assert.match(await page.locator('.fjoin').innerText(), /Join again/);
  const after = JSON.parse(await ls(page, 'corgidoku:v1'));
  assert.deepEqual([after.log, after.progress, after.coins, after.owned], [before.log, before.progress, before.coins, before.owned], 'removal never touches the game');
  await page.fill('#f-code', CODE); await page.fill('#f-name', 'Jonathan'); await page.click('#f-join');
  await waitRows(page);
  assert.equal(await solvesOf('Jonathan'), 5, 'everything posted again from the log');
  await ctx.close();
  console.log('✓ join, hidden then raced, Just me, a real solve, offline queue, renames, removal and rejoin; the save untouched by the board');
}

// ---------- 3. invite links ----------
{
  const link = `#join=${encodeURIComponent(CODE)}&api=${encodeURIComponent(API)}`;
  const { ctx, page } = await open({ 'corgidoku:v1': base({ uid: '1111222233334444', log: [E(`d:${addDays(TODAY, -1)}`, 'daily', { d: addDays(TODAY, -1), at: `${addDays(TODAY, -1)}T12:00:00.000Z` })] }) }, { hash: link });
  await page.waitForSelector('#fj-go');
  assert.equal(await page.evaluate(() => location.hash), '', 'the code leaves the address bar');
  assert.equal(await page.inputValue('#fj-name'), 'Halina', 'the default name');
  await page.click('#fj-go');
  await page.waitForSelector('#sheet p.bad');
  assert.match(await page.locator('#sheet p.bad').innerText(), /already called Halina/);
  await page.fill('#fj-name', 'Gran'); await page.click('#fj-go');
  await waitRows(page);
  assert.equal(await solvesOf('Gran'), 1);
  assert.equal(JSON.parse(await ls(page, 'corgidoku:fam')).api, API, 'the link\'s board is kept');
  await ctx.close();
  const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1';
  const ios = await open({ 'corgidoku:v1': base() }, { hash: link, ua: IPHONE });
  await ios.page.waitForSelector('#fi-copy');
  assert.match(await ios.page.locator('#sheet').innerText(), /Home Screen/);
  await ios.page.screenshot({ path: `${OUT}/4-iphone-safari.png` });
  await ios.page.click('#fi-here');
  await ios.page.waitForSelector('#fj-go');
  await ios.ctx.close();
  console.log('✓ invite links: desktop joins; an iPhone Safari tab offers to copy the invite first');
}

// ---------- 4. a dead server never breaks the game ----------
{
  const DEAD = 'http://localhost:8799';
  const { ctx, page } = await open(JON(), { fam: { api: DEAD, key: 'a'.repeat(48), pid: 9, name: 'Jonathan', mine: 'Jonathan', sent: [] }, ignore: [DEAD] });
  const snap = await ls(page, 'corgidoku:v1');
  await page.click('#go-rec'); await page.waitForSelector('#records.on .rcard');
  assert.equal(await page.locator('#records .rcard').count(), 5, 'my Records still work');
  await page.click('[data-view=fam]');
  await page.waitForSelector('#f-retry', { timeout: 15000 });
  assert.match(await page.locator('#records').innerText(), /Couldn't reach the family board/);
  await page.click('#records .bar .back');
  await page.click('#go-daily'); await page.waitForSelector('#board > *');
  const fam = JSON.parse(await ls(page, 'corgidoku:fam'));
  assert.equal(fam.gone, undefined, 'a server that can\'t be reached never drops the key');
  assert.equal(JSON.parse(await ls(page, 'corgidoku:v1')).log.length, JSON.parse(snap).log.length);
  await ctx.close();
  console.log('✓ a dead server: Records, home and play work; the key is kept');
}

// ---------- 5. the mockup: a member who solved today's Cozy in 2:32 ----------
{
  for (const p of await adminList()) if (['Jonathan', 'Gran'].includes(p.name)) await fetch(`${API}/admin/remove`, { method: 'POST', headers: { Authorization: `Bearer ${ADMIN}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ pid: p.pid }) });
  const j = await (await fetch(`${API}/join`, { method: 'POST', headers: { 'Content-Type': 'application/json', Origin: 'http://localhost:8765' }, body: JSON.stringify({ code: CODE, uid: '5555666677778888', name: 'Jonathan' }) })).json();
  const log = [...JLOG, E(`d:${TODAY}`, 'daily', { d: TODAY, at: `${TODAY}T23:00:00.000Z`, n: 7, st: 19, t: 152, fit: { head: 'pirate', neck: 'bowtie' } })];
  const { ctx, page } = await open({ 'corgidoku:v1': base({ uid: '5555666677778888', owned: ['pirate', 'bowtie'], worn: { head: 'pirate', neck: 'bowtie' }, settings: { mode: 'cozy', timer: true, name: 'Jonathan' }, log }) },
    { fam: { api: API, key: j.key, pid: j.pid, name: 'Jonathan', mine: 'Jonathan', sent: [] } });
  await famView(page);
  await page.waitForSelector('#records .fcard:not(.zfcard) .frow.me');
  await page.waitForTimeout(300);
  await page.screenshot({ path: `${OUT}/mockup-390x844.png` });
  await page.locator('#records').evaluate((el) => (el.scrollTop = 860));
  await page.waitForTimeout(200);
  await page.screenshot({ path: `${OUT}/mockup-2-streaks-pace.png` });
  await ctx.close();
}

assert.deepEqual(errors, [], 'no console errors');
console.log(`\nfamily.pw: all passed. Screenshots in ${OUT}`);
await browser.close();
W.stop();
process.exit(0);
