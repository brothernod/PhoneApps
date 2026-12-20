// Special delivery (v1.67): Halina's thank-you takeover and gift in the browser, at 390×844 and 390×664:
//   node tools/thanks.pw.mjs [--chrome /path] [--out /tmp/thanks]
// Needs Playwright, Chrome, `python3 -m http.server 8765` in this folder, and `npm install` in server/ once (it
// starts its own board with `wrangler dev --local` on port 8793, so Halina has a Zoomies results sheet due on
// Dec 15). app.js is served with FAMILY_API blank and the live Worker is blocked: nothing here reaches the real
// board (her phone uses the local board through corgidoku:fam, like zoom.pw).
// Checks: the takeover is the first thing on launch for the Default player named Halina (blank name and
// "halina "), with nothing under it; both items owned as soon as it shows; Wear it puts on the cap and uniform;
// the Zoomies results sheet comes next; no repeat on reload. Later: owned, not worn, no repeat. A reload mid-van
// shows it again without adding the items twice. "Sam" and a kid (Holden, on Halina's phone) see nothing and
// their Closet doesn't list the items, also during Wild Week. The Closet tags and no Buy button. The cap on
// dressed-up board corgis. Reduce Motion: the card within 1 s, nothing running, no vibration. The temporary
// Settings replay (only after she's seen it, only for Halina, gone after Dec 22; Later changes nothing, Wear it
// only `worn`). No console errors. Mockups (in --out): takeover-844, takeover-664, mid-van, reduce-motion,
// closet-head, closet-neck, home-worn, board-dressed, settings-replay.
import { mkdirSync, readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { startWorker } from './family-seed.mjs';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const arg = (k, d) => { const i = process.argv.indexOf(`--${k}`); return i > 0 ? process.argv[i + 1] : d; };
const URL = arg('url', 'http://localhost:8765/'), OUT = arg('out', '/tmp/thanks');
mkdirSync(OUT, { recursive: true });
const Z = JSON.parse(readFileSync(join(ROOT, 'zoomies.json'), 'utf8'));
const run = (date, md) => Z.days.find((d) => d.date === date)[md];
const DAILY = JSON.parse(readFileSync(join(ROOT, 'puzzles.json'), 'utf8')).daily;
const CODE = 'Cheddar-Thanks-Test', ADMIN = 'admin-test-token', ORIGIN = 'http://localhost:8765';
const MON = '2026-12-14', TUE = '2026-12-15', AT = `${TUE}T08:00:00-05:00`;
const ITEMS = ['dcap', 'duniform'];

// ---------- the board: Halina finished Monday's Cozy run, so Tuesday morning has her results ----------
const W = await startWorker(8793, { code: CODE, admin: ADMIN });
const API = W.api;
const post = async (path, body, key) => { const r = await fetch(API + path, { method: body ? 'POST' : 'GET', headers: { 'Content-Type': 'application/json', Origin: ORIGIN, ...(key ? { Authorization: `Bearer ${key}` } : {}) }, body: body ? JSON.stringify(body) : undefined }); return { status: r.status, j: await r.json() }; };
const HAL = (await post('/join', { code: CODE, uid: 'aa00000000000001', name: 'Halina', fit: { head: 'tiara' } })).j;
const TT = 3120, r0 = run(MON, 'cozy'), A = Math.round(TT * 0.27), B = Math.round(TT * 0.33);
const RUN = { id: `z:${MON}`, k: 'zoom', md: 'cozy', d: MON, at: `${MON}T23:30:00.000Z`, n: r0[2].n, t: Math.round(TT / 10), tt: TT, sp: [A, B, TT - A - B], sh: 0, ns: r0.map((x) => x.n), bal: 0, st: r0.reduce((s, x) => s + x.st, 0), fit: { head: 'tiara' }, v: '1.66', pass: 1 };
assert.equal((await post('/sync', { entries: [RUN], fit: { head: 'tiara' } }, HAL.key)).status, 200);

const browser = await chromium.launch({ executablePath: arg('chrome', '/usr/bin/google-chrome') });
const errors = [];
// zoomCatchHi (v1.70): the once-a-day Zoomies catch-up pop-up, which would open over the first tap until Dec 25.
const base = (extra = {}) => ({ weekHi: '9999-12-31', zoomCatchHi: '9999-12-31', seenHelp: true, seenExtreme: true, seenPaws: true, seenWild: true, seenZoom: true, shopV: 3, coins: 500, settings: { mode: 'cozy', timer: true }, progress: {}, paid: {}, summits: {}, log: [], owned: ['tiara', 'heartglasses', 'zgoggles'], worn: { head: 'tiara', face: 'heartglasses' }, ...extra });
// Halina's phone: her Monday run done, on the board. name = what's in Settings ('' = the default, Halina).
const halSave = (name, extra = {}) => base({ uid: 'aa00000000000001', settings: { mode: 'cozy', timer: true, name }, progress: { [`z:${MON}`]: { cells: '0'.repeat(r0[2].n ** 2), solved: true, best: TT / 10, ze: TT, solvedAt: MON, zl: 2, zsp: [A, A + B, TT], zsh: 0, zt: 0, zf: 0, zb: 0, zbw: 0, zw: 0, lg: 1 } }, ...extra });
const halFam = (name) => ({ api: API, key: HAL.key, pid: HAL.pid, name: HAL.name, mine: name.trim() || 'Halina', sent: [] });

let ctxN = 0;
async function open(store, at, { fam = null, player = null, h = 844, rm = false } = {}) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: h }, deviceScaleFactor: 2, serviceWorkers: 'block', timezoneId: 'America/New_York', reducedMotion: rm ? 'reduce' : 'no-preference' });
  await ctx.addInitScript(([s, f, p]) => {
    window.__buzz = [];
    navigator.vibrate = (x) => { window.__buzz.push(x); return true; };
    if (sessionStorage.getItem('seeded')) return;
    sessionStorage.setItem('seeded', '1');
    localStorage.clear();
    for (const [k, v] of Object.entries(s)) localStorage.setItem(k, JSON.stringify(v));
    if (f) localStorage.setItem('corgidoku:fam', JSON.stringify(f));
    if (p) localStorage.setItem('corgidoku:player', p);
  }, [store, fam, player]);
  // FAMILY_API blank (as in family.pw) and the live Worker blocked (as in upgrade.pw).
  await ctx.route('**/app.js', async (r) => {
    const res = await r.fetch();
    r.fulfill({ response: res, body: (await res.text()).replace(/const FAMILY_API = '[^']*';/, "const FAMILY_API = '';") });
  });
  const live = [];
  await ctx.route('https://corgidoku-board.brothernod.workers.dev/**', (r) => { live.push(r.request().url()); r.abort(); });
  const page = await ctx.newPage();
  page.setDefaultTimeout(15000);
  await page.clock.install({ time: new Date(at) });
  const tag = ++ctxN;
  page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errors.push(`[${tag}] ${m.text()}`); });
  page.on('pageerror', (e) => errors.push(`[${tag}] ${e}`));
  page.on('response', (r) => { if (r.status() >= 400 && !r.url().endsWith('/favicon.ico')) errors.push(`[${tag}] ${r.status()} ${r.url()}`); });
  ctx.on('close', () => assert.deepEqual(live, [], 'nothing sent to the live board'));
  await page.goto(URL);
  await page.waitForSelector('#go-climb', { state: 'attached' });
  return { ctx, page };
}
async function reopen(page, at) {
  if (at) await page.clock.setSystemTime(new Date(at));
  await page.reload();
  await page.waitForSelector('#go-climb', { state: 'attached' });
}
const raw = (page, key = 'corgidoku:v1') => page.evaluate((k) => localStorage.getItem(k), key);
const save = async (page, key) => JSON.parse(await raw(page, key));
const count = (arr, id) => arr.filter((x) => x === id).length;
// Let the takeover play: real time for the Web Animations, the page clock for its timers.
async function play(page, ms = 2700) { for (let t = 0; t < ms; t += 300) { await page.clock.runFor(300); await page.waitForTimeout(300); } }
async function closeTakeover(page, btn) {
  await page.click(btn);
  await page.clock.runFor(400); await page.waitForTimeout(100);
  await page.waitForSelector('#dintro', { state: 'detached' });
}
const nothingUnder = async (page) => {
  assert.equal(await page.locator('#overlay.on').count(), 0, 'no sheet under the takeover');
  assert.equal(await page.locator('.cparty').count(), 0, 'no coin party under the takeover');
  assert.equal(await page.locator('.wintro').count(), 1, 'only this takeover');
};
const settingsRow = async (page) => {
  await page.evaluate(() => document.getElementById('go-set').click()); // works under a takeover too
  await page.waitForSelector('#s-done');
  const n = await page.locator('#s-thanks').count();
  return n;
};
const closeSettings = (page) => page.evaluate(() => document.getElementById('s-done').click());

// ---------- 1. Wear it: blank name at 390×844, "halina " at 390×664 ----------
for (const [name, h] of [['', 844], ['halina ', 664]]) {
  console.log(`1. name "${name}", ${h}`);
  const { ctx, page } = await open({ 'corgidoku:v1': halSave(name) }, AT, { fam: halFam(name), h });
  await page.waitForSelector('#dintro');
  assert.equal(await page.locator('#dintro').getAttribute('aria-label'), 'A special delivery for you');
  assert.equal(await page.locator('#dintro').getAttribute('role'), 'dialog');
  await nothingUnder(page);
  let sv = await save(page);
  for (const id of ITEMS) assert.equal(count(sv.owned, id), 1, `${id} owned as soon as it shows`);
  assert.equal(sv.thanks, undefined, 'not marked until a button');
  if (h === 844) { await page.waitForTimeout(700); await page.screenshot({ path: `${OUT}/mid-van.png` }); }
  await play(page);
  // The board loaded meanwhile (her results are due): still nothing under the takeover.
  await nothingUnder(page);
  const txt = await page.locator('#dintro').innerText();
  const nm = name.trim() || 'Halina';
  assert.match(txt, /Special delivery/i); assert.match(txt, /Thank\s*you!/); assert.match(txt, /beep beep!/);
  assert.match(txt, new RegExp(`You saved the day, ${nm}!`));
  assert.match(txt, /drove a power cord all the way out/); assert.match(txt, /Delivery cap \+ uniform/);
  assert.match(txt, /Thank-you gift · yours forever/); assert.match(txt, /— Jonathan/);
  assert.match(await page.locator('#dintro .dgift').innerHTML(), new RegExp(`>FOR<.*>${nm}<`, 's'), 'FOR <name> on the gift tag');
  assert.deepEqual(await page.evaluate(() => window.__buzz), [[60, 80, 60]], 'the honk buzzes on phones that can (Android)');
  // It fits: the whole card on screen at this height.
  const box = await page.locator('#dintro .dcard').boundingBox();
  assert.ok(box.y >= 0 && box.y + box.height <= h + 1, `the card fits at ${h} (${Math.round(box.y)}–${Math.round(box.y + box.height)})`);
  assert.equal(await page.locator('#dintro .dcard').evaluate((e) => getComputedStyle(e).opacity), '1');
  await page.screenshot({ path: `${OUT}/takeover-${h}.png` });
  await closeTakeover(page, '#di-wear');
  sv = await save(page);
  assert.deepEqual(sv.worn, { head: 'dcap', neck: 'duniform', face: 'heartglasses' }, 'Wear it: cap and uniform on, face untouched');
  assert.equal(sv.thanks['cord-2026'], TUE, 'marked seen');
  assert.ok((await page.locator('#home .cheddar-loaf').first().innerHTML()).includes('HALINA'), 'the home Cheddar wears the uniform');
  // Next: the Zoomies results sheet. (Small clock steps with real waits: the board's fetch runs on the page clock.)
  for (let i = 0; i < 60 && !(await page.locator('.cparty #zr-ok').count()); i++) { await page.clock.runFor(200); await page.waitForTimeout(150); }
  assert.match(await page.locator('.cparty').innerText(), /Cozy · Mon/, 'the Zoomies results come next');
  if (h === 844) { await page.click('#zr-ok'); await page.clock.runFor(400); await page.waitForTimeout(300); await page.screenshot({ path: `${OUT}/home-worn.png` }); }
  await reopen(page, `${TUE}T09:00:00-05:00`);
  await play(page, 1200);
  assert.equal(await page.locator('#dintro').count(), 0, 'no takeover on reload');
  sv = await save(page);
  for (const id of ITEMS) assert.equal(count(sv.owned, id), 1);
  await ctx.close();
}

// ---------- 2. Later; the Closet; the cap on dressed-up board corgis ----------
console.log('2. Later, the Closet, the board');
{
  const { ctx, page } = await open({ 'corgidoku:v1': halSave('Halina') }, AT, { fam: halFam('Halina') });
  await page.waitForSelector('#dintro');
  await play(page);
  await closeTakeover(page, '#di-later');
  let sv = await save(page);
  for (const id of ITEMS) assert.equal(count(sv.owned, id), 1, `${id} kept`);
  assert.deepEqual(sv.worn, { head: 'tiara', face: 'heartglasses' }, 'Later: nothing put on');
  assert.equal(sv.thanks['cord-2026'], TUE);
  for (let i = 0; i < 60 && !(await page.locator('.cparty #zr-ok').count()); i++) { await page.clock.runFor(200); await page.waitForTimeout(150); }
  await page.click('#zr-ok'); await page.clock.runFor(400); await page.waitForTimeout(300);
  await reopen(page);
  await play(page, 1200);
  assert.equal(await page.locator('#dintro').count(), 0, 'no repeat after Later');
  // The Closet: tagged, no Buy button, wears with a tap.
  await page.click('#go-closet'); await page.waitForSelector('#closet.on');
  await page.click('#closet .ctab[data-t="head"]');
  const cap = page.locator('#closet .ctile[data-id="dcap"]');
  assert.match(await cap.innerText(), /Delivery cap\s*Yours\s*Thank-you gift · Dec 2026/);
  assert.equal(await cap.locator('.lock').count(), 0);
  await cap.click();
  assert.equal((await save(page)).worn.head, 'dcap', 'a tap wears it');
  assert.equal(await page.locator('#c-buy').count(), 0, 'no Buy button');
  await cap.scrollIntoViewIfNeeded(); await page.waitForTimeout(200);
  await page.screenshot({ path: `${OUT}/closet-head.png` });
  await page.click('#closet .ctab[data-t="neck"]');
  const uni = page.locator('#closet .ctile[data-id="duniform"]');
  assert.match(await uni.innerText(), /Delivery uniform\s*Yours\s*Thank-you gift · Dec 2026/);
  await uni.click();
  assert.equal(await page.locator('#c-buy').count(), 0);
  await uni.scrollIntoViewIfNeeded(); await page.waitForTimeout(200);
  await page.screenshot({ path: `${OUT}/closet-neck.png` });
  await page.click('#closet .back');
  // Board corgis (Dress up board corgis on) wear the cap; neck items never show on heads.
  await page.evaluate(() => { const d = JSON.parse(localStorage.getItem('corgidoku:v1')); d.settings.dressBoard = true; localStorage.setItem('corgidoku:v1', JSON.stringify(d)); });
  await reopen(page);
  await page.click('#go-daily'); await page.waitForSelector('#play.on #board > *');
  const d = DAILY.find((x) => x.date === TUE), s = [...d.s].map(Number);
  for (let r = 0; r < d.n - 1; r++) await page.locator('#board > *').nth(r * d.n + s[r]).dblclick();
  await page.clock.runFor(600); await page.waitForTimeout(400);
  const heads = page.locator('#board svg.corgi');
  assert.ok(await heads.count() >= d.n - 1, 'corgis placed');
  const hh = await heads.first().innerHTML();
  assert.ok(hh.includes('#6E4526') && !hh.includes('HALINA'), 'the cap on board heads, never the uniform');
  await page.screenshot({ path: `${OUT}/board-dressed.png` });
  await ctx.close();
}

// ---------- 3. Closed mid-van: shows again, items not added twice ----------
console.log('3. reload mid-van');
{
  const { ctx, page } = await open({ 'corgidoku:v1': halSave('Halina') }, AT);
  await page.waitForSelector('#dintro');
  await page.clock.runFor(500);
  await reopen(page);
  await page.waitForSelector('#dintro');
  let sv = await save(page);
  for (const id of ITEMS) assert.equal(count(sv.owned, id), 1, `${id} once`);
  assert.equal(sv.thanks, undefined);
  assert.equal(await settingsRow(page), 0, 'no replay row before she has seen it');
  await closeSettings(page);
  await play(page);
  await closeTakeover(page, '#di-later');
  sv = await save(page);
  assert.equal(sv.owned.length, base().owned.length + 2);
  await ctx.close();
}

// ---------- 4. Not Halina: "Sam", and a kid on Halina's phone; the Closet also during Wild Week ----------
console.log('4. Sam, Holden, Wild Week');
for (const [label, store, player, at] of [
  ['Sam', { 'corgidoku:v1': base({ settings: { mode: 'cozy', name: 'Sam' } }) }, null, AT],
  ['Holden', { 'corgidoku:v1': base({ settings: { mode: 'cozy', name: 'Halina' } }), 'corgidoku:v1:holden': base({ uid: 'fedcba9876543210', settings: { mode: 'kids', relaxed: true, timer: false } }) }, 'holden', AT],
  ['Sam in Wild Week', { 'corgidoku:v1': base({ settings: { mode: 'cozy', name: 'Sam' } }) }, null, '2026-11-25T10:00:00-05:00'],
]) {
  const key = player ? `corgidoku:v1:${player}` : 'corgidoku:v1';
  const { ctx, page } = await open(store, at, { player });
  const before = await raw(page, 'corgidoku:v1');
  await play(page, 1500);
  assert.equal(await page.locator('#dintro').count(), 0, `${label}: no takeover`);
  const sv = await save(page, key);
  for (const id of ITEMS) assert.ok(!sv.owned.includes(id), `${label}: no ${id}`);
  assert.equal(sv.thanks, undefined);
  if (player) assert.equal(await raw(page, 'corgidoku:v1'), before, 'Halina\'s own save untouched while the kid plays');
  await page.click('#go-closet'); await page.waitForSelector('#closet.on');
  for (const t of ['head', 'neck']) {
    await page.click(`#closet .ctab[data-t="${t}"]`);
    const body = await page.locator('#closet .cbody').innerText();
    assert.doesNotMatch(body, /Delivery|Thank-you/, `${label}: no ${t} tile`);
  }
  if (label.includes('Wild')) {
    await page.click('#closet .ctab[data-t="face"]');
    assert.match(await page.locator('#closet .cbody').innerText(), /Pink rave shades/, 'inside the Wild Week window (locked shades show)');
  }
  await page.click('#closet .back');
  if (!player) { assert.equal(await settingsRow(page), 0, `${label}: no replay row`); await closeSettings(page); }
  await ctx.close();
}

// ---------- 5. Reduce Motion ----------
console.log('5. Reduce Motion');
{
  const { ctx, page } = await open({ 'corgidoku:v1': halSave('Halina') }, AT, { rm: true });
  await page.waitForSelector('#dintro.still');
  await page.waitForTimeout(1000);
  assert.equal(await page.locator('#dintro .dcard').evaluate((e) => getComputedStyle(e).opacity), '1', 'the card within 1 s');
  assert.equal(await page.locator('#dintro').evaluate((e) => e.getAnimations({ subtree: true }).filter((a) => a.playState === 'running').length), 0, 'nothing running');
  assert.equal(await page.locator('#dintro .dvan.go').count(), 0, 'wheels still');
  await page.clock.runFor(3000);
  assert.deepEqual(await page.evaluate(() => window.__buzz), [], 'no vibration');
  await page.screenshot({ path: `${OUT}/reduce-motion.png` });
  await closeTakeover(page, '#di-wear');
  assert.equal((await save(page)).worn.neck, 'duniform');
  await ctx.close();
}

// ---------- 6. The temporary Settings replay (TEMP: special-delivery replay, remove after 2026-12-22) ----------
console.log('6. replay');
{
  const seen = halSave('Halina', { owned: [...base().owned, ...ITEMS], thanks: { 'cord-2026': TUE } });
  const { ctx, page } = await open({ 'corgidoku:v1': seen }, `${TUE}T19:00:00-05:00`);
  await play(page, 900);
  assert.equal(await page.locator('#dintro').count(), 0);
  assert.equal(await settingsRow(page), 1, 'the row once she has seen it');
  assert.match(await page.locator('#s-thanks').innerText(), /📦 Replay the special delivery/);
  await page.screenshot({ path: `${OUT}/settings-replay.png` });
  const before = await raw(page);
  await page.click('#s-thanks');
  await page.waitForSelector('#dintro');
  await play(page);
  assert.match(await page.locator('#dintro').innerText(), /You saved the day, Halina!/);
  await closeTakeover(page, '#di-later');
  await play(page, 600);
  assert.equal(await raw(page), before, 'a replay with Later: the save is byte-for-byte unchanged');
  // Wear it from a replay: only `worn` changes.
  assert.equal(await settingsRow(page), 1);
  await page.click('#s-thanks');
  await page.waitForSelector('#dintro');
  await play(page);
  await closeTakeover(page, '#di-wear');
  const a = JSON.parse(before), b = await save(page);
  assert.deepEqual(b.worn, { head: 'dcap', neck: 'duniform', face: 'heartglasses' });
  delete a.worn; delete b.worn;
  assert.deepEqual(b, a, 'Wear it changes only worn');
  // The last day, then gone by itself.
  await reopen(page, '2026-12-22T21:00:00-05:00'); await play(page, 600);
  assert.equal(await settingsRow(page), 1, 'still there on Dec 22'); await closeSettings(page);
  await reopen(page, '2026-12-23T08:00:00-05:00'); await play(page, 600);
  assert.equal(await settingsRow(page), 0, 'gone on Dec 23'); await closeSettings(page);
  await ctx.close();
}

assert.deepEqual(errors, [], 'no console errors');
console.log(`thanks.pw passed (mockups in ${OUT})`);
await browser.close();
W.stop();
process.exit(0);
