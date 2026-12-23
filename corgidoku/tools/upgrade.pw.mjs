// Upgrade safety (v1.59, Jonathan: "make 10000% sure my sister's game doesn't wipe"):
//   node tools/upgrade.pw.mjs [--from 8e924f2] [--chrome /path] [--port 8766]
// Puts the old release (git archive of --from, default v1.75 = dfac101; it was v1.74 = d82e7c6 for v1.75, v1.73 = 0741f36 for v1.74, v1.72 = d68a7cf for v1.73, v1.71 = 0c1cf1e for v1.72, v1.69 = e22f8cd for v1.70, v1.66 = 8e924f2 for v1.67, v1.64 = b9b055e for v1.65, v1.62 = 06befe7 for the Zoomies branch, v1.58 = c8199f6 for v1.59) and this folder side by side on ONE origin
// (http://localhost:8766/old/ and /new/, so they share localStorage like a real update), then:
//   (v1.67: the save is named Marc, not Halina: a save named Halina gets the special-delivery takeover and
//   its two items on purpose; tools/thanks.pw.mjs covers that.)
//   1. plays the old version for real: a save with puzzles from before the solve log, today's Cozy daily
//      solved, a kid player, renamed kids; reloads it so it settles.
//   2. opens the new version on the same storage: every key is still there and every player's save is
//      byte-for-byte the same (v1.72: except the two paw fields); nothing new is written (the family board is off until it's set up);
//      Records, the kid player, coins and progress all read the same.
//   3. a save that can't be read is copied to corgidoku:rescue:<player> before anything writes over it.
// Starts its own static server. Needs Playwright and Chrome.
import { execFileSync, spawn } from 'node:child_process';
import { mkdtempSync, mkdirSync, symlinkSync, rmSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { connect } from 'node:net';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';
import { chromium } from 'playwright';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const arg = (k, d) => { const i = process.argv.indexOf(`--${k}`); return i > 0 ? process.argv[i + 1] : d; };
const FROM = arg('from', 'dfac101'), PORT = Number(arg('port', 8766)), BASE = `http://localhost:${PORT}`;
const pad = (x) => String(x).padStart(2, '0');
const d0 = new Date(), TODAY = `${d0.getFullYear()}-${pad(d0.getMonth() + 1)}-${pad(d0.getDate())}`;
const daily = JSON.parse(readFileSync(join(ROOT, 'puzzles.json'))).daily.find((x) => x.date === TODAY);

// old/ = the old release's corgidoku folder, new/ = this folder.
const dir = mkdtempSync(join(tmpdir(), 'corgi-up-'));
const tar = execFileSync('git', ['-C', ROOT, 'archive', FROM, '.'], { maxBuffer: 1 << 30 });
mkdirSync(join(dir, 'old'));
execFileSync('tar', ['-x', '-C', join(dir, 'old')], { input: tar });
symlinkSync(ROOT, join(dir, 'new'));
const oldVer = readFileSync(join(dir, 'old', 'app.js'), 'utf8').match(/const VERSION = '([\d.]+)'/)[1];
const newVer = readFileSync(join(ROOT, 'app.js'), 'utf8').match(/const VERSION = '([\d.]+)'/)[1];
const http = spawn('python3', ['-m', 'http.server', String(PORT)], { cwd: dir, stdio: 'ignore', detached: true });
const stop = () => { try { process.kill(-http.pid); } catch {} rmSync(dir, { recursive: true, force: true }); };
process.on('exit', stop);
const up = () => new Promise((r) => { const s = connect(PORT, '127.0.0.1', () => { s.end(); r(true); }); s.on('error', () => r(false)); });
for (let i = 0; i < 40 && !(await up()); i++) await new Promise((r) => setTimeout(r, 150));

const browser = await chromium.launch({ executablePath: arg('chrome', '/usr/bin/google-chrome') });
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, serviceWorkers: 'block' });
const page = await ctx.newPage();
// Never reach the live family board from a test (v1.63 baked its URL into FAMILY_API).
const liveHits = [];
await ctx.route('https://corgidoku-board.brothernod.workers.dev/**', (r) => { liveHits.push(r.request().url()); r.abort(); });
const errors = [];
page.on('pageerror', (e) => errors.push(String(e)));
page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errors.push(m.text()); });
page.on('response', (r) => { if (r.status() >= 400 && !r.url().endsWith('/favicon.ico')) errors.push(`${r.status()} ${r.url()}`); });
const all = () => page.evaluate(() => Object.fromEntries(Object.keys(localStorage).sort().map((k) => [k, localStorage.getItem(k)])));
const home = async (v) => { await page.goto(`${BASE}/${v}/`); await page.waitForSelector('#go-climb'); await page.waitForTimeout(500); };

// ---------- 1. the old release, played for real ----------
const yesterday = new Date(Date.parse(TODAY + 'T00:00:00Z') - 864e5).toISOString().slice(0, 10);
await page.goto(`${BASE}/old/manifest.webmanifest`); // seed from a page of the same origin that isn't the app
await page.evaluate(([t, y]) => {
  localStorage.clear();
  const base = { weekHi: '9999-12-31', seenHelp: true, seenExtreme: true, seenPaws: true, seenWild: true, seenZoom: true, shopV: 3, coins: 1234, // seenZoom: Zoomies Week (Dec 14-20) would open its takeover over the first tap owned: ['tiara', 'heartglasses'], worn: { head: 'tiara', face: 'heartglasses' },
    settings: { mode: 'cozy', timer: true, name: 'Marc' }, paid: { [`d:${y}`]: 10, 'c:1': 2, 'c:2': 2 }, summits: {},
    progress: { [`d:${y}`]: { solved: true, solvedAt: y, best: 133, cells: '0'.repeat(49), mistakes: 0 }, 'c:1': { solved: true, solvedAt: '2026-11-30', best: 41 }, 'c:2': { solved: true, solvedAt: '2026-11-30', best: 55 } } };
  localStorage.setItem('corgidoku:v1', JSON.stringify(base));
  localStorage.setItem('corgidoku:v1:holden', JSON.stringify({ seenHelp: true, seenPaws: true, seenWild: true, weekHi: '9999-12-31', shopV: 3, coins: 77, settings: { mode: 'kids' }, progress: { 'kc:1': { solved: true, solvedAt: '2026-12-01', best: 20 } }, paid: { 'kc:1': 3 } }));
  localStorage.setItem('corgidoku:names', JSON.stringify({ holden: 'Holden', quentin: 'Q' }));
}, [TODAY, yesterday]);
await home('old');
assert.equal(await page.locator('#ver').innerText(), `v${oldVer}`);
await page.click('#go-daily');
await page.waitForSelector('#board > *');
const s = [...daily.s].map(Number);
for (let r = 0; r < daily.n; r++) await page.locator('#board > *').nth(r * daily.n + s[r]).dblclick();
await page.waitForSelector('#home3', { timeout: 9000 });
await page.click('#home3');
// The kid plays on the old version too (their first load fills in their defaults, as every release does).
await page.click('#go-set'); await page.click('.players [data-p=holden]'); await page.waitForSelector('#go-climb');
await page.click('#go-set'); await page.click('.players [data-p=main]'); await page.waitForSelector('#go-climb');
await home('old'); // settle: a second launch of the old version writes nothing new
const before = await all();
assert.ok(JSON.parse(before['corgidoku:v1']).progress[`d:${TODAY}`].solved, 'today solved on the old version');
assert.equal(JSON.parse(before['corgidoku:v1']).log.filter((e) => !e.bf).length, 1, 'and logged');

// ---------- 2. the update: same storage, the new release ----------
await home('new');
assert.equal(await page.locator('#ver').innerText(), `v${newVer}`);
const after = await all();
assert.deepEqual(Object.keys(after), Object.keys(before), 'no key lost, none added');
// v1.72 turns five paw slots into two (db.paws, db.pawEdge; shop.js fromFiveSlots). Those two fields are the only
// ones that may change: with them taken out, every save must still be byte-for-byte the same.
const rest = (raw) => { let o; try { o = JSON.parse(raw); } catch { return raw; } if (!Array.isArray(o?.paws)) return raw; const { paws, pawEdge, ...x } = o; return JSON.stringify(x); };
for (const k of Object.keys(before)) {
  assert.equal(rest(after[k]), rest(before[k]), `${k} is byte-for-byte the same`);
  const [a, b] = [after[k], before[k]].map((x) => { try { return JSON.parse(x); } catch { return null; } });
  if (Array.isArray(b?.paws)) { assert.equal(a.paws[0], b.paws[0], 'No corgi keeps its paw'); assert.ok([2, b.paws.length].includes(a.paws.length), 'two slots, or not rewritten yet (opening the app alone saves nothing)'); assert.ok(b.paws.slice(1).includes(a.paws[1]), 'Maybe is one of the old four'); }
}
assert.match(await page.locator('.subtitle').innerText(), /Marc/);
assert.equal(await page.locator('#go-coins').getAttribute('aria-label'), `${JSON.parse(before['corgidoku:v1']).coins} coins`, 'coins read the same');
await page.click('#go-rec'); await page.waitForSelector('#records.on .rcard');
// Since v1.63 the board is on (FAMILY_API), so the switch shows; not joined, nothing is fetched or written.
assert.equal(await page.locator('.rview').count(), 1, 'the Records switch (Me · Family · Climbs)');
assert.equal(await page.evaluate(() => localStorage.getItem('corgidoku:fam')), null, 'nothing written for the board');
assert.deepEqual(liveHits, [], 'nothing sent to the live board');
await page.click('#records .bar .back');
// Switch to the kid and back: still nothing changes.
await page.click('#go-set'); await page.click('.players [data-p=holden]');
await page.waitForSelector('#go-climb');
await page.click('#go-set'); await page.click('.players [data-p=main]');
await page.waitForSelector('#go-climb');
const after2 = await all();
for (const k of Object.keys(before)) if (k !== 'corgidoku:player') assert.equal(rest(after2[k]), rest(before[k]), `${k} unchanged after switching players`);
console.log(`✓ v${oldVer} → v${newVer}: every save byte-for-byte the same (but for the two paw slots), nothing added`);

// ---------- 3. an unreadable save is kept aside ----------
await page.evaluate(() => localStorage.setItem('corgidoku:v1', '{"coins": 99, broken'));
await home('new');
assert.equal(await page.evaluate(() => localStorage.getItem('corgidoku:rescue:main')), '{"coins": 99, broken', 'the unreadable save is kept in corgidoku:rescue:main');
console.log('✓ an unreadable save is copied to corgidoku:rescue:main before anything writes over it');

assert.deepEqual(errors, [], 'no console errors');
await browser.close();
stop();
process.exit(0);
