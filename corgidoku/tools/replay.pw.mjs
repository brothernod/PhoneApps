// Zoomies replays (v1.74) in the browser at 390×844: node tools/replay.pw.mjs [--chrome /path] [--out /tmp/replay]
// Needs what zoom.pw.mjs needs (Playwright, Chrome, `python3 -m http.server 8765` in this folder, `npm install` in
// server/); its own fresh board on port 8794.
// Checks: the Settings row (until Dec 30, grown-ups who raced); the list with both racers' race-day times and the
// highlights; a race's laps side by side; a whole replay with a spin-out, left and carried on after a reload, and one
// lap on its own; that the race, the log, coins and the board never change; a race not run yet staying closed; after
// Dec 26 and offline; gone (and out of the save) on Dec 31. Screenshots in --out.
import { mkdirSync, readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { startWorker } from './family-seed.mjs';
import { transformBoard } from '../engine.js';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const arg = (k, d) => { const i = process.argv.indexOf(`--${k}`); return i > 0 ? process.argv[i + 1] : d; };
const URL = arg('url', 'http://localhost:8765/'), OUT = arg('out', '/tmp/replay');
mkdirSync(OUT, { recursive: true });
const Z = JSON.parse(readFileSync(join(ROOT, 'zoomies.json'), 'utf8')), DAYS = Z.days.map((d) => d.date);
const PRE = { cozy: 'z', hard: 'hz', extreme: 'xz' }, MDS = Object.keys(PRE);
const run = (date, md) => Z.days.find((d) => d.date === date)[md];
const CODE = 'Cheddar-Replay-Test', ADMIN = 'admin-test-token', ORIGIN = 'http://localhost:8765';
const W = await startWorker(8794, { code: CODE, admin: ADMIN }), API = W.api;
const post = async (path, body, key) => (await fetch(API + path, { method: 'POST', headers: { 'Content-Type': 'application/json', Origin: ORIGIN, ...(key ? { Authorization: `Bearer ${key}` } : {}) }, body: JSON.stringify(body) })).json();

// Both racers' weeks: made-up times that vary, Halina quicker on Hard, Jonathan on Extreme, a few spin-outs.
const BASE = { cozy: [500, 750, 1150], hard: [1900, 2900, 4300], extreme: [2500, 3600, 5200] };
const wob = (i, k) => 0.84 + ((i * 37 + k * 53) % 31) / 100;
const lapsOf = (who, d, md) => { const i = DAYS.indexOf(d) * 3 + MDS.indexOf(md) + (who === 'hal' ? 11 : 0), f = who === 'hal' ? { cozy: 0.93, hard: 0.9, extreme: 1.06 }[md] : 1; return BASE[md].map((b, k) => Math.round(b * f * wob(i, k) * (1 + DAYS.indexOf(d) * 0.05))); };
const shOf = (who, d, md) => { const i = DAYS.indexOf(d) * 3 + MDS.indexOf(md); return who === 'jon' ? (i % 5 === 4 ? 1 + (i % 2) : 0) : i % 7 === 3 ? 1 : 0; };
const sum = (a) => a.reduce((x, y) => x + y, 0);
const entry = (who, d, md) => { const r = run(d, md), sp = lapsOf(who, d, md), tt = sum(sp), sh = shOf(who, d, md); return { id: `${PRE[md]}:${d}`, k: 'zoom', md, d, at: `${d}T23:30:00.000Z`, n: r[2].n, t: Math.round(tt / 10), tt, sp, sh, m: sh, ns: r.map((x) => x.n), bal: 0, st: sum(r.map((x) => x.st)), fit: {}, v: '1.73', pass: 1 }; };
const progOf = (who, d, md) => { const sp = lapsOf(who, d, md), tt = sum(sp); return { cells: '0'.repeat(run(d, md)[2].n ** 2), solved: true, best: tt / 10, ze: tt, solvedAt: d, zl: 2, zsp: [sp[0], sp[0] + sp[1], tt], zsh: shOf(who, d, md), zt: 0, zf: 0, zb: 0, zbw: 0, zw: 0, lg: 1 }; };
const clock = (t) => `${Math.floor(t / 600)}:${String(Math.floor((t % 600) / 10)).padStart(2, '0')}`, tclock = (t) => `${clock(t)}.${t % 10}`;

const ALL = DAYS.flatMap((d) => MDS.map((md) => [d, md]));
const J = await post('/join', { code: CODE, uid: '0123456789abcd01', name: 'Jonathan', fit: { head: 'pirate' } }), H = await post('/join', { code: CODE, uid: 'aa00000000000001', name: 'Halina', fit: { head: 'tiara' } });
assert.equal((await post('/sync', { entries: ALL.map(([d, md]) => entry('jon', d, md)), fit: {} }, J.key)).added, 21);
// Halina still has Sunday's Extreme to run at first.
const LAST = ['2026-12-20', 'extreme'], isLast = ([d, md]) => d === LAST[0] && md === LAST[1];
assert.equal((await post('/sync', { entries: ALL.filter((x) => !isLast(x)).map(([d, md]) => entry('hal', d, md)), fit: {} }, H.key)).added, 20);
const famOf = (j, name, who, list) => ({ api: API, key: j.key, pid: j.pid, name, mine: name, sent: list.map(([d, md]) => `${PRE[md]}:${d}#1`), fit: JSON.stringify({}), climbs: '' });
// Everything already paid and seen, so home has nothing to say.
const { zoomLadder } = await import('../shop.js');
const saveOf = (who, name, list) => {
  const paid = {}; for (const [d, md] of list) { const a = sum(lapsOf('jon', d, md)), b = sum(lapsOf('hal', d, md)), me = who === 'jon' ? a : b, other = who === 'jon' ? b : a; paid[`zr:${d}:${md}`] = zoomLadder(d, me <= other || isLast([d, md]) ? 1 : 2); }
  return { weekHi: '9999-12-31', zoomCatchHi: '9999-12-31', seenZoom: true, seenHelp: true, seenExtreme: true, seenPaws: true, seenWild: true, twoPaws: true, shopV: 3, coins: 500, uid: who === 'jon' ? '0123456789abcd01' : 'aa00000000000001', settings: { mode: 'hard', timer: true, name, autoPaws: true }, summits: {},
    progress: Object.fromEntries(list.map(([d, md]) => [`${PRE[md]}:${d}`, progOf(who, d, md)])), paid, log: list.map(([d, md]) => entry(who, d, md)), owned: ['pirate', 'zgoggles', 'paw:zoomcozy', 'paw:zoomhard', 'paw:zoomext'], worn: who === 'jon' ? { head: 'pirate' } : {}, zoomSeen: [], thanks: { 'cord-2026': '2026-12-14' } };
};
const browser = await chromium.launch({ executablePath: arg('chrome', '/usr/bin/google-chrome') });
const errors = [];
async function pause(page) { for (const room of [20, 250, 1000]) { const t = await page.evaluate(() => Date.now()); try { await page.clock.pauseAt(t + room); return; } catch (e) { if (!/past/.test(String(e))) throw e; } } throw new Error('could not pause the page clock'); }
let tag = 0;
async function open(store, at, { fam = null, offline = false, kid = false, height = 844 } = {}) {
  const ctx = await browser.newContext({ viewport: { width: 390, height }, deviceScaleFactor: 2, serviceWorkers: 'block', timezoneId: 'America/New_York' });
  await ctx.route('https://corgidoku-board.brothernod.workers.dev/**', (r) => { errors.push('reached the live board'); r.abort(); });
  if (offline) await ctx.route(`${API}/**`, (r) => r.abort());
  await ctx.addInitScript(([s, f, k]) => { if (sessionStorage.getItem('seeded')) return; sessionStorage.setItem('seeded', '1'); localStorage.clear(); for (const [a, b] of Object.entries(s)) localStorage.setItem(a, JSON.stringify(b)); if (f) localStorage.setItem('corgidoku:fam', JSON.stringify(f)); if (k) localStorage.setItem('corgidoku:player', 'holden'); }, [store, fam, kid]);
  const page = await ctx.newPage(), n = ++tag;
  page.setDefaultTimeout(15000);
  page.on('pageerror', (e) => errors.push(`[${n}] ${e}`));
  page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errors.push(`[${n}] ${m.text()}`); });
  await page.clock.install({ time: new Date(at) });
  await page.goto(URL); await page.waitForSelector('#go-climb'); await pause(page); await page.clock.runFor(400);
  return { ctx, page };
}
const until = async (page, sel, n = 60) => { for (let i = 0; i < n && !(await page.locator(sel).count()); i++) { await page.clock.runFor(300); await page.waitForTimeout(120); } return page.locator(sel).count(); };
const save = (page) => page.evaluate(() => JSON.parse(localStorage.getItem('corgidoku:v1')));
const settle = async (page) => { await page.clock.runFor(3000); await page.waitForTimeout(400); };
const list = async (page) => { await page.click('#go-set'); await page.click('#s-zrep'); await page.waitForSelector('#zreplay.on'); };
const tile = (page, pid) => page.locator(`#zreplay .zrpt[data-pid="${pid}"]`);
// The board on screen: from the replay's own progress.
async function boardOf(page, key) { const [pid, k] = key.split('/'), p = (await save(page)).zrep.cur[key], [pre, d] = pid.split(':'), md = MDS.find((m) => PRE[m] === pre), b = run(d, md)[k ? Number(k) - 1 : p.zl]; return { ...(p.zt || p.zf ? transformBoard(b, p.zt, p.zf) : b), p }; }
async function solve(page, key) { const b = await boardOf(page, key), s = [...b.s].map(Number); for (let r = 0; r < b.n; r++) await page.locator('#board > *').nth(r * b.n + s[r]).dblclick(); }
// Everything a replay must never touch.
const race = (s) => { const { zrep, settings, ...x } = s; return JSON.stringify(x); };
const boardRuns = async () => { const r = await fetch(`${API}/boards?today=2026-12-22&now=2026-12-22T18:00`, { headers: { Origin: ORIGIN, Authorization: `Bearer ${J.key}` } }); return JSON.stringify((await r.json()).zoom); };

// ---------- 1. Jonathan, Dec 22, with Halina one race short ----------
console.log('1.');
const PID = 'hz:2026-12-17', D = '2026-12-17';
{
  const { ctx, page } = await open({ 'corgidoku:v1': saveOf('jon', 'Jonathan', ALL) }, '2026-12-22T18:00:00-05:00', { fam: famOf(J, 'Jonathan', 'jon', ALL) });
  await settle(page);
  await page.click('#go-set');
  const row = page.locator('#s-zrep');
  assert.match(await row.innerText(), /Replay the Zoomies races[\s\S]*With race-day times · until Dec 30/);
  await row.scrollIntoViewIfNeeded(); await page.waitForTimeout(300);
  await page.screenshot({ path: `${OUT}/1-settings.png` });
  await row.click();
  await page.waitForSelector('#zreplay.on');
  assert.ok(await until(page, '.zhl'), 'the highlights, once the board has answered');
  assert.equal(await page.locator('.zrpt').count(), 21, 'all 21 races');
  for (const [d, md] of ALL) {
    const t = await tile(page, `${PRE[md]}:${d}`).innerText();
    assert.ok(t.includes(clock(sum(lapsOf('jon', d, md)))), `${d} ${md}: my race-day time`);
    if (!isLast([d, md])) assert.ok(t.replace(/\s+/g, ' ').includes(`Halina ${clock(sum(lapsOf('hal', d, md)))}`), `${d} ${md}: hers`);
  }
  await page.waitForTimeout(300);
  await page.screenshot({ path: `${OUT}/2-list.png` });
  assert.ok(await page.evaluate(() => document.getElementById('zreplay').scrollWidth <= innerWidth), 'no sideways scroll');

  // A race: its laps side by side.
  await tile(page, PID).click();
  await page.waitForSelector('#zrp-go');
  const s1 = await page.locator('#sheet').innerText(), mine = lapsOf('jon', D, 'hard'), hers = lapsOf('hal', D, 'hard');
  for (const t of [...mine, sum(mine), ...hers, sum(hers)]) assert.ok(s1.includes(tclock(t)), `the sheet has ${tclock(t)}`);
  assert.match(s1, /(You|Halina) won it on lap \d \([\d:.]+( s)? faster\)\./);
  assert.ok(await page.evaluate(() => { const b = document.getElementById('sheet'); return b.scrollWidth <= b.clientWidth + 1; }), 'the table fits');
  await page.waitForTimeout(300);
  await page.screenshot({ path: `${OUT}/3-race.png` });

  // Race it again: a spin-out on lap 2, leave, reload, carry on, finish.
  const before = race(await save(page)), wasBoard = await boardRuns();
  await page.click('#zrp-go');
  await page.waitForSelector('#play.on #board > *');
  assert.match(await page.locator('#play h2').innerText(), /↺ Hard replay · Thu/);
  assert.match(await page.locator('#msg').innerText(), new RegExp(`Lap 1 of 3\\. Race day: ${tclock(mine[0]).replace('.', '\\.')}\\. Go!`));
  await page.clock.fastForward(60000);
  await solve(page, PID); await page.clock.runFor(300); await page.waitForTimeout(450);
  assert.match(await page.locator('#zsplit').innerText(), /Lap 1 ✓[\s\S]*faster than race day/);
  await page.screenshot({ path: `${OUT}/4-lap-done.png` });
  await page.clock.runFor(1900);
  const b2 = await boardOf(page, PID), s2 = [...b2.s].map(Number);
  await page.locator('#board > *').nth(s2[0] === 0 ? 1 : 0).dblclick();
  await page.clock.runFor(5000);
  assert.equal((await save(page)).zrep.cur[PID].zsh, 1, 'a spin-out counts in the replay');
  await page.click('#play .back'); await page.waitForSelector('#zreplay.on');
  assert.match(await tile(page, PID).innerText(), /▶ lap 2/);
  assert.equal(race(await save(page)), before, 'the race, log and coins: untouched');
  await page.clock.setSystemTime(new Date('2026-12-22T19:00:00-05:00'));
  await page.reload(); await page.waitForSelector('#go-climb'); await pause(page); await settle(page);
  await list(page); await tile(page, PID).click();
  assert.match(await page.locator('#zrp-go').innerText(), /Carry on with your replay \(lap 2, \d:\d\d\)/);
  await page.click('#zrp-go'); await page.waitForSelector('#play.on #board > *');
  await solve(page, PID); await page.clock.runFor(1900);
  await page.clock.fastForward(30000);
  await solve(page, PID); await page.clock.runFor(5000); await page.waitForSelector('.zwin');
  const w1 = await page.locator('.zwin').innerText();
  assert.match(w1, /↺ 🔥 Hard replay · Thu Dec 17/); assert.match(w1, /faster than race day/); assert.match(w1, /↺ Replay/);
  assert.ok(w1.includes(tclock(sum(mine))) && w1.includes(tclock(sum(hers))), 'both race-day times on the card');
  assert.doesNotMatch(w1, /coin|winner/i);
  await page.waitForTimeout(1600); await page.clock.runFor(500);
  await page.screenshot({ path: `${OUT}/5-finish.png` });
  await page.click('#zrw-list'); await page.waitForSelector('#zreplay.on');
  let s = await save(page);
  assert.equal(race(s), before, 'finished: still untouched'); assert.equal(s.zrep.cur[PID], undefined); assert.equal(s.zrep.best[PID].sh, 1);
  assert.ok((await tile(page, PID).innerText()).includes(`↺ ${clock(s.zrep.best[PID].t)}`));
  assert.ok((await tile(page, PID).innerText()).includes(clock(sum(mine))), 'the race-day time stays the big one');

  // Just lap 3, slower than race day; start it over; then the sheet shows it.
  await tile(page, PID).click(); await page.locator('[data-lap="2"]').click();
  await page.waitForSelector('#play.on #board > *');
  assert.match(await page.locator('#play h2').innerText(), /↺ Hard lap 3 · Thu/);
  assert.equal(await page.locator('.zlap').count(), 1); assert.match(await page.locator('.zlap').innerText(), /3 · 10×10/);
  // The lap's own colors, as on race day.
  const cols = () => page.evaluate(() => [...document.querySelectorAll('#board > *')].map((x) => x.style.background).join());
  const alone = await cols();
  await page.clock.fastForward(20000); await page.click('#restart'); await page.click('#ok');
  await page.waitForSelector('#play.on #board > *'); await page.clock.runFor(300);
  assert.ok((await save(page)).zrep.cur[`${PID}/3`].ze < 20, 'the clock starts again');
  assert.equal(await cols(), alone);
  await page.clock.fastForward(900000);
  await solve(page, `${PID}/3`); await page.clock.runFor(5000); await page.waitForSelector('.zwin');
  const w2 = await page.locator('.zwin').innerText();
  assert.match(w2, /Dec 17 · lap 3/); assert.match(w2, /slower than race day/); assert.ok(w2.includes(tclock(mine[2])));
  await page.waitForTimeout(1600); await page.clock.runFor(500);
  await page.screenshot({ path: `${OUT}/6-one-lap.png` });
  await page.click('#zrw-again'); await page.waitForSelector('#play.on #board > *');
  await page.click('#play .back'); await page.waitForSelector('#zreplay.on');
  await tile(page, PID).click();
  assert.match(await page.locator('[data-lap="2"]').innerText(), /▶/); assert.match(await page.locator('#sheet .rep').innerText(), /↺ Best/);
  await page.waitForTimeout(300); await page.screenshot({ path: `${OUT}/7-race-after.png` });
  await page.click('#zrp-no');
  s = await save(page);
  assert.equal(race(s), before, 'and still untouched'); assert.equal(s.coins, 500);
  await page.click('#zreplay .back'); await settle(page);
  assert.equal(await boardRuns(), wasBoard, 'nothing new on the family board');
  // The race's own done sheet still has the race-day time.
  await page.click('#go-zoom'); await page.waitForSelector('#zoom.on'); await page.locator(`#zoom .wtb[data-pid="${PID}"]`).click();
  assert.ok((await page.locator('#sheet').innerText()).includes(tclock(sum(mine))));
  await ctx.close();
}

// ---------- 2. Halina, with Sunday's Extreme still to race: closed and hidden here ----------
console.log('2.');
{
  const L = ALL.filter((x) => !isLast(x));
  const { ctx, page } = await open({ 'corgidoku:v1': saveOf('hal', 'Halina', L), 'corgidoku:v1:holden': { seenHelp: true, seenPaws: true, shopV: 3, settings: { mode: 'kids' }, progress: {} } }, '2026-12-22T18:00:00-05:00', { fam: famOf(H, 'Halina', 'hal', L) });
  await settle(page); await list(page); await until(page, '.zhl');
  assert.equal(await page.locator('.zrpt').count(), 20);
  const shut = page.locator('#zreplay [data-race]');
  assert.match(await shut.innerText(), /Race it first/);
  assert.ok(!(await page.locator('#zreplay').innerText()).includes(clock(sum(lapsOf('jon', ...LAST)))), 'his time on it stays hidden');
  assert.match(await tile(page, PID).innerText(), new RegExp(`Jonathan\\s+${clock(sum(lapsOf('jon', D, 'hard')))}`));
  await page.screenshot({ path: `${OUT}/8-halina-one-to-go.png` });
  // The widest rows: a long name with a trophy and spin-outs. Nothing is cut off.
  await tile(page, 'xz:2026-12-16').click(); await page.waitForSelector('#zrp-go');
  assert.ok(await page.evaluate(() => [...document.querySelectorAll('#sheet td')].every((x) => x.scrollWidth <= x.clientWidth + 1)), 'no cell is cut off');
  await page.waitForTimeout(300); await page.screenshot({ path: `${OUT}/8b-halina-race.png` }); await page.click('#zrp-no');
  await shut.click(); await page.waitForSelector('#zs-go');
  assert.match(await page.locator('#sheet').innerText(), /catch-up/, 'it opens the real race');
  await page.click('#zs-no'); await page.click('#zreplay .back');
  // The kids don't get the row.
  await page.click('#go-set'); await page.click('.players [data-p=holden]'); await page.waitForSelector('#go-climb');
  await page.click('#go-set'); assert.equal(await page.locator('#s-zrep').count(), 0);
  await ctx.close();
}

// ---------- 3. after the week: Dec 28 and Dec 30 (small screen), offline, and gone on Dec 31 ----------
console.log('3.');
assert.equal((await post('/sync', { entries: [{ ...entry('hal', ...LAST), at: '2026-12-23T01:00:00.000Z', cu: 1 }] }, H.key)).added, 1);
{
  const over = { zoomFlier: '2026-12-23', zoomFinal: 2, zoomSeen: [`${LAST[0]}:${LAST[1]}:${H.pid}`], zrep: { best: { [PID]: { t: 7000, sp: [1500, 2500, 3000], sh: 0 } } }, owned: ['pirate', 'zgoggles', 'paw:zoomcozy', 'paw:zoomhard', 'paw:zoomext', 'zhelm-cozy', 'zhelm-hard', 'zhelm-extreme'] };
  const sv = saveOf('jon', 'Jonathan', ALL); sv.paid[`zr:${LAST[0]}:${LAST[1]}`] = zoomLadder(LAST[0], sum(lapsOf('jon', ...LAST)) <= sum(lapsOf('hal', ...LAST)) ? 1 : 2);
  const a = await open({ 'corgidoku:v1': { ...sv, ...over } }, '2026-12-28T12:00:00-05:00', { fam: famOf(J, 'Jonathan', 'jon', ALL), height: 664 });
  await settle(a.page); await list(a.page);
  assert.ok(await until(a.page, '.zhl'), 'the board is asked from here once home no longer does');
  assert.match(await tile(a.page, 'xz:2026-12-20').innerText(), /Halina/);
  assert.match(await tile(a.page, PID).innerText(), /↺ 11:40/);
  // It still plays after the race's own 3 am close.
  await tile(a.page, 'z:2026-12-14').click(); await a.page.click('#zrp-go'); await a.page.waitForSelector('#play.on #board > *');
  for (let k = 0; k < 3; k++) { await a.page.clock.runFor(3000); assert.equal(await a.page.locator('#okzc').count(), 0); await solve(a.page, 'z:2026-12-14'); await a.page.clock.runFor(1900); }
  await a.page.clock.runFor(3500); await a.page.waitForSelector('.zwin'); await a.page.waitForTimeout(1500);
  assert.ok(await a.page.evaluate(() => { const b = document.querySelector('.zwin').getBoundingClientRect(); return b.top >= 0 && b.bottom <= innerHeight; }), 'the card fits a small screen');
  await a.page.screenshot({ path: `${OUT}/9-small-screen.png` });
  await a.ctx.close();

  const b = await open({ 'corgidoku:v1': { ...sv, ...over } }, '2026-12-30T23:00:00-05:00', { fam: famOf(J, 'Jonathan', 'jon', ALL), offline: true });
  await settle(b.page); await list(b.page); await settle(b.page);
  assert.equal(await b.page.locator('.zrpt').count(), 21, 'offline: my own times are all here');
  assert.match(await b.page.locator('#zreplay').innerText(), /No connection to the family board: only your own times for now/);
  await b.page.screenshot({ path: `${OUT}/10-offline.png` });
  await b.page.click('#zreplay .back');
  await b.page.clock.setSystemTime(new Date('2026-12-31T08:00:00-05:00')); await b.page.reload(); await b.page.waitForSelector('#go-climb');
  await b.page.waitForTimeout(500); await b.page.click('#go-set');
  assert.equal(await b.page.locator('#s-zrep').count(), 0, 'gone on Dec 31');
  const s = await save(b.page); assert.equal(s.zrep, undefined, 'and out of the save'); assert.equal(Object.keys(s.progress).length, 21);
  await b.ctx.close();
}
await browser.close(); W.stop();
assert.deepEqual(errors, [], 'no console errors');
console.log(`replay.pw: all passed · screenshots in ${OUT}`);
process.exit(0);
