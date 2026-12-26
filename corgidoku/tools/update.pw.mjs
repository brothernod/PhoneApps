// New releases and the offline copy (sw.js, ui/update.js), in Chrome: node tools/update.pw.mjs [--from 85308d5] [--chrome /path]
// Serves whole releases, one at a time, the way GitHub Pages does (10 minutes of browser cache), with files that can be
// slow, missing or offline. The old one comes from git (--from, v1.76: the last with the old sw.js); the ones after
// this are copies of this folder with the next version numbers.
//   1. a first visit; then no signal at all: it opens, and plays.
//   2. from the old release to this one: the save is untouched, home shows the new version, only our caches are cleaned.
//   3. the next release: it comes in on the home screen by itself; not over a sheet, not in a puzzle, not right after a tap.
//   4. a release that's slow, or that loses a file on the way: nobody gets half of it, and it arrives when it can.
//   5. another app on the site clears our copy: the game still opens, and the copy comes back.
//   6. a release that can't start: the next one gets in without help.
//   7. the version label fetches a fresh copy, and doesn't throw the only copy away without a signal.
// Runs on app.localhost: on plain localhost the game keeps no offline copy.
import { execFileSync } from 'node:child_process';
import { cpSync, existsSync, mkdtempSync, mkdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { dirname, extname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { LIVE, versionOf } from './page.mjs';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const arg = (k, d) => { const i = process.argv.indexOf(`--${k}`); return i > 0 ? process.argv[i + 1] : d; };
const FROM = arg('from', '85308d5'), PORT = Number(arg('port', 8790)), HOME = `http://app.localhost:${PORT}/corgidoku/`;
const dir = mkdtempSync(join(tmpdir(), 'corgi-rel-'));
process.on('exit', () => rmSync(dir, { recursive: true, force: true }));

// ---------- the releases ----------
const old = join(dir, 'old'), now = versionOf(ROOT), next = (k) => now.replace(/\d+$/, (x) => Number(x) + k);
mkdirSync(old);
execFileSync('tar', ['-x', '-C', old], { input: execFileSync('git', ['-C', ROOT, 'archive', FROM, '.'], { maxBuffer: 1 << 30 }) });
// Each copy is a whole release of its own: tools/release.mjs sets its version, and one shared function has another name
// in every release, so a page that got files from two of them can't even start.
const copy = (name, version, edit) => {
  const to = join(dir, name);
  cpSync(ROOT, to, { recursive: true, filter: (f) => !/node_modules|\/(docs|server)(\/|$)/.test(f.slice(ROOT.length)) });
  execFileSync(process.execPath, [join(to, 'tools/release.mjs'), version], { stdio: 'pipe' });
  for (const f of readFileSync(join(to, 'sw.js'), 'utf8').match(/'[\w/-]+\.js'/g).map((x) => join(to, x.slice(1, -1)))) writeFileSync(f, readFileSync(f, 'utf8').replace(/\bplural\b/g, `plural_${version.replace('.', '_')}`));
  rmSync(join(to, 'tools'), { recursive: true });
  edit?.(to);
  return to;
};
const R = { old, now: copy('now', now), next: copy('next', next(1)), third: copy('third', next(2)), broken: copy('broken', next(3), (d) => writeFileSync(join(d, 'main.js'), 'throw new Error("broken on purpose");\n')), fixed: copy('fixed', next(4)) };

// ---------- the server ----------
const TYPE = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.css': 'text/css', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };
const S = { root: R.now, down: false, slow: {}, gone: new Set(), log: [] };
const server = createServer((q, r) => {
  let p = decodeURIComponent(q.url.split('?')[0]).replace(/^\/corgidoku/, ''); if (p.endsWith('/')) p += 'index.html';
  const name = p.slice(1), root = S.root; S.log.push(q.url.replace('/corgidoku/', ''));
  if (S.down) return q.socket.destroy();
  const send = () => {
    const f = join(root, p);
    if (S.gone.has(name) || !existsSync(f) || statSync(f).isDirectory()) { r.writeHead(404); return r.end(); }
    r.writeHead(200, { 'Content-Type': TYPE[extname(f)] || 'text/plain', 'Cache-Control': 'max-age=600' }); r.end(readFileSync(f));
  };
  S.slow[name] ? setTimeout(send, S.slow[name]) : send();
});
await new Promise((ok) => server.listen(PORT, ok));

// ---------- the phone ----------
const browser = await chromium.launch({ executablePath: arg('chrome', '/usr/bin/google-chrome') });
const day = new Date(), pad = (x) => String(x).padStart(2, '0'), TODAY = `${day.getFullYear()}-${pad(day.getMonth() + 1)}-${pad(day.getDate())}`;
// A save with nothing to announce, so home stays quiet.
const quiet = JSON.stringify({ weekHi: '9999-12-31', zoomCatchHi: '9999-12-31', zoomFlier: 'x', zoomFinal: 2, seenHelp: true, seenExtreme: true, seenPaws: true, seenWild: true, seenZoom: true, thanks: { 'cord-2026': TODAY }, twoPaws: { asked: 1 }, shopV: 3, coins: 321, owned: ['cap'], worn: { head: 'cap' }, scenes: [], frames: [], paid: { 'c:1': 2 }, summits: {}, weeks: {}, uid: '00112233445566aa', log: [], logV: 1,
  progress: { 'c:1': { solved: true, solvedAt: '2026-11-30', best: 41, cells: '0'.repeat(25) } }, lessonSnooze: Object.fromEntries([1, 2, 3, 4, 5, '6a', '6b', '6c'].map((k) => [k, '2099-01-01'])), settings: { mode: 'cozy', timer: true, name: 'Marc' } });
async function phone(root) {
  S.root = root; S.down = false; S.slow = {}; S.gone.clear();
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } }), errors = [];
  await ctx.route(`${LIVE}/**`, (r) => { errors.push('reached the live board'); r.abort(); });
  await ctx.addInitScript((s) => { if (!localStorage.getItem('corgidoku:v1')) localStorage.setItem('corgidoku:v1', s); }, quiet);
  const open = async () => { const page = await ctx.newPage(); page.errors = []; page.on('pageerror', (e) => page.errors.push(String(e))); await page.goto(HOME).catch((e) => page.errors.push(String(e))); return page; };
  return { ctx, open, errors };
}
const ver = (page) => page.locator('#ver').innerText({ timeout: 100 }).catch(() => '');
const until = async (what, fn, ms = 15000) => { for (const t = Date.now(); Date.now() - t < ms;) { if (await fn().catch(() => false)) return; await new Promise((r) => setTimeout(r, 80)); } throw new Error(`waited ${ms / 1000} s: ${what}`); };
const isHome = (page, v) => until(`home on v${v}`, async () => (await ver(page)) === `v${v}`);
const sets = (page) => page.evaluate(async () => (await caches.keys()).filter((k) => k.startsWith('corgidoku')).sort());
const whole = (page, v) => until(`a whole copy of v${v}`, () => page.evaluate(async (k) => !!(await caches.has(k)) && !!(await (await caches.open(k)).match('index.html')), `corgidoku-${v}`));
const save = (page) => page.evaluate(() => localStorage.getItem('corgidoku:v1'));
const nap = (ms) => new Promise((r) => setTimeout(r, ms));

// ---------- 1. a first visit, then no signal ----------
{
  const { ctx, open, errors } = await phone(R.now);
  let p = await open(); await isHome(p, now); await whole(p, now);
  assert.deepEqual(await sets(p), [`corgidoku-${now}`]);
  await nap(2500); assert.equal(await p.evaluate(() => performance.getEntriesByType('navigation')[0].type), 'navigate', 'the first visit never reloads by itself');
  await p.close(); S.down = true; S.log = [];
  p = await open(); await isHome(p, now);
  await p.click('#go-climb'); await p.waitForSelector('#climb.on .hold'); await p.locator('.hold:not(.locked)').last().click(); await p.waitForSelector('#play.on .cell');
  assert.deepEqual(p.errors, []); assert.ok(S.log.every((u) => /^sw\.js/.test(u)), `offline, only the check for a new release tries the network: ${[...new Set(S.log)].join(' ')}`);
  assert.deepEqual(errors, []); await ctx.close();
  console.log('1. first visit, then no signal: opens and plays');
}
// ---------- 2. the old release to this one ----------
{
  const { ctx, open, errors } = await phone(R.old);
  let p = await open(); await p.waitForSelector('#go-climb'); await nap(1500); await p.close();
  p = await open(); await p.waitForSelector('#go-climb'); const was = await ver(p), before = await save(p);
  await p.evaluate(() => caches.open('cptd-study-v5')); await p.close();
  S.root = R.now; p = await open(); await isHome(p, now); await whole(p, now);
  await until('the old copy is gone', async () => (await sets(p)).join() === `corgidoku-${now}`);
  assert.ok(await p.evaluate(() => caches.has('cptd-study-v5')), 'another app\'s copy stays');
  assert.equal(await save(p), before, 'the save: byte for byte the same');
  await p.close(); S.down = true; p = await open(); await isHome(p, now); assert.deepEqual(p.errors, []);
  assert.deepEqual(errors, []); await ctx.close();
  console.log(`2. ${was} to v${now}: same save, one clean copy`);
}
// ---------- 3. the next release ----------
{
  const { ctx, open, errors } = await phone(R.now);
  let p = await open(); await isHome(p, now); await whole(p, now); await p.close();
  // On home with nothing open: by itself, within seconds of opening the app.
  S.root = R.next; p = await open(); await isHome(p, now); const t = Date.now();
  await isHome(p, next(1)); console.log(`   on home: ${((Date.now() - t) / 1000).toFixed(1)} s after opening`); assert.deepEqual(await sets(p), [`corgidoku-${next(1)}`]); await p.close();
  // In a puzzle it waits; the marks are kept; back on home it comes in.
  S.root = R.third; p = await open(); await isHome(p, next(1)); await p.click('#go-climb'); await p.locator('.hold:not(.locked)').last().click(); await p.waitForSelector('#play.on .cell');
  await whole(p, next(2)); await p.locator('#board .cell').first().click(); await nap(3500);
  assert.ok(await p.locator('#play.on').count(), 'still in the puzzle'); assert.equal(await p.locator('#board .cell').first().getAttribute('data-v') !== '', true, 'with the mark');
  await p.click('#play .back'); await p.waitForSelector('#climb.on'); await nap(2500); assert.ok(await p.locator('#climb.on').count(), 'nor on the Climb');
  await p.click('#climb .back'); await p.waitForSelector('#home.on'); assert.equal(await ver(p), `v${next(1)}`);
  // …but not over a sheet, and not while someone is tapping.
  await p.click('#go-help'); await nap(3000); assert.ok(await p.locator('#overlay.on').count(), 'a sheet is open: it waits'); assert.equal(await ver(p), `v${next(1)}`);
  await p.locator('#gotit').click();
  for (let i = 0; i < 5; i++) { await p.mouse.click(195, 8); await nap(500); }
  assert.equal(await ver(p), `v${next(1)}`, 'a finger on the screen: it waits');
  await isHome(p, next(2)); const s = JSON.parse(await save(p)); assert.ok(Object.values(s.progress).some((x) => !x.solved && /[15]/.test(x.cells)), 'the mark is in the save');
  assert.deepEqual(p.errors, []); assert.deepEqual(errors, []); await ctx.close();
  console.log('3. the next release waits for a quiet home screen');
}
// ---------- 4. slow, and cut short ----------
{
  const { ctx, open, errors } = await phone(R.now);
  let p = await open(); await isHome(p, now); await whole(p, now); await p.close();
  S.root = R.next; S.slow = { 'engine.js': 6000 }; p = await open(); await isHome(p, now); await nap(3500);
  assert.equal(await ver(p), `v${now}`, 'one slow file: still all of the old release'); assert.deepEqual(p.errors, []); await p.close(); await nap(200);
  S.slow = {}; S.gone.add('ui/win.js'); p = await open(); await isHome(p, now); await nap(4000);
  assert.equal(await ver(p), `v${now}`, 'a file that never came: still all of the old release'); assert.deepEqual(p.errors, []); await p.close();
  S.gone.clear(); S.log = []; p = await open(); await isHome(p, next(1)); assert.deepEqual(p.errors, []);
  const again = S.log.filter((u) => /\?v=/.test(u)); assert.ok(again.length < 20, `picks up where it stopped (${again.length} files fetched)`);
  // A server that still has the old files next to the new sw.js: nothing is taken from it.
  S.root = join(dir, 'half'); cpSync(R.next, S.root, { recursive: true }); cpSync(join(R.third, 'sw.js'), join(S.root, 'sw.js'));
  await p.close(); S.log = []; p = await open(); await isHome(p, next(1)); await nap(2500); assert.equal(await ver(p), `v${next(1)}`);
  assert.ok(S.log.filter((u) => /\?v=/.test(u)).every((u) => u.startsWith('config.js')), 'only config.js was looked at'); await p.close();
  S.root = R.third; p = await open(); await isHome(p, next(2)); assert.deepEqual(p.errors, []); assert.deepEqual(errors, []); await ctx.close();
  console.log('4. slow or cut short: never half a release');
}
// ---------- 5. another app clears our copy ----------
{
  const { ctx, open, errors } = await phone(R.now);
  let p = await open(); await isHome(p, now); await whole(p, now); await p.close(); p = await open(); await isHome(p, now);
  await p.evaluate(async () => { for (const k of await caches.keys()) await caches.delete(k); }); await p.close();
  p = await open(); await isHome(p, now); assert.deepEqual(p.errors, []); await whole(p, now); await p.close();
  S.down = true; p = await open(); await isHome(p, now); assert.deepEqual(p.errors, []); await p.close();
  // Cleared, and a new release out as well: the page comes from the network whole.
  S.down = false; p = await open(); await isHome(p, now); await p.evaluate(async () => { for (const k of await caches.keys()) await caches.delete(k); }); await p.close();
  S.root = R.next; p = await open(); await isHome(p, next(1)); assert.deepEqual(p.errors, []); await whole(p, next(1)); assert.deepEqual(errors, []); await ctx.close();
  console.log('5. the copy cleared by another app: opens, and comes back');
}
// ---------- 6. a release that can't start ----------
{
  const { ctx, open } = await phone(R.now);
  let p = await open(); await isHome(p, now); await whole(p, now); await p.close();
  S.root = R.broken; p = await open(); await until('the broken release is in', async () => p.errors.some((e) => /broken on purpose/.test(e)), 20000); assert.equal(await ver(p), '');
  S.root = R.fixed; await p.reload(); await until('the fixed release is in, by itself', async () => (await ver(p)) === `v${next(4)}`, 40000); await ctx.close();
  console.log('6. a release that can\'t start: the next one gets in');
}
// ---------- 7. the version label ----------
{
  const { ctx, open, errors } = await phone(R.now);
  const p = await open(); await isHome(p, now); await whole(p, now); S.log = [];
  await p.click('#ver'); await until('everything fetched again', async () => S.log.filter((u) => u.startsWith('ui/')).length > 20); await isHome(p, now); await whole(p, now);
  S.down = true; await p.click('#ver'); await nap(800); await isHome(p, now); assert.deepEqual(p.errors, []); assert.deepEqual(errors, []); await ctx.close();
  console.log('7. the version label');
}
await browser.close(); server.close();
console.log('update.pw: all good');
