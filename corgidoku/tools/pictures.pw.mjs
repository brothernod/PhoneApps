// Picture boards (v1.75) in the browser at 390×844, page clock set: node tools/pictures.pw.mjs [--chrome /path] [--out /tmp/pictures] [--from d82e7c6] [--port 8795]
// Starts its own static server with the release before them (git archive of --from) in /old/ and this folder in /new/,
// so "a normal day" can be checked word for word. app.js is served with FAMILY_API blank and the live Worker is
// blocked, so nothing reaches the real board. Needs Playwright and Chrome.
// Checks: on Jan 1, 2027 each mode's daily is its picture (colors, lines, white edge on the dark yards, a player's own
// outline wins), solved by taps with the usual win sheet, coins and home, no new words, Records unchanged; Sniff
// names a yard by its listed name; Dec 31 and Jan 2 are the normal boards; Jan 1 stays a picture in Past days; a
// smaller Jan 1 board started before the update opens empty, and a saved solve stays solved.
import { execFileSync, spawn } from 'node:child_process';
import { mkdtempSync, mkdirSync, symlinkSync, rmSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { connect } from 'node:net';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { PICS } from '../pictures.js';
import { recordsFor } from '../records.js';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const arg = (k, d) => { const i = process.argv.indexOf(`--${k}`); return i > 0 ? process.argv[i + 1] : d; };
const OUT = arg('out', '/tmp/pictures'), PORT = Number(arg('port', 8795)), BASE = `http://localhost:${PORT}`;
mkdirSync(OUT, { recursive: true });
const dir = mkdtempSync(join(tmpdir(), 'corgi-pics-'));
mkdirSync(join(dir, 'old'));
execFileSync('tar', ['-x', '-C', join(dir, 'old')], { input: execFileSync('git', ['-C', ROOT, 'archive', arg('from', 'd82e7c6'), '.'], { maxBuffer: 1 << 30 }) });
symlinkSync(ROOT, join(dir, 'new'));
const http = spawn('python3', ['-m', 'http.server', String(PORT)], { cwd: dir, stdio: 'ignore', detached: true });
process.on('exit', () => { try { process.kill(-http.pid); } catch {} rmSync(dir, { recursive: true, force: true }); });
const up = () => new Promise((r) => { const s = connect(PORT, '127.0.0.1', () => { s.end(); r(true); }); s.on('error', () => r(false)); });
for (let i = 0; i < 40 && !(await up()); i++) await new Promise((r) => setTimeout(r, 150));

const FILES = { kids: 'puzzles-kids.json', cozy: 'puzzles.json', hard: 'puzzles-hard.json', extreme: 'puzzles-extreme.json' };
const PRE = { kids: 'kd', cozy: 'd', hard: 'hd', extreme: 'xd' }, SHOT = { kids: 'chill-duck', cozy: 'cozy-rainbow', hard: 'hard-snowman', extreme: 'extreme-rocket' };
const DATA = Object.fromEntries(Object.entries(FILES).map(([m, f]) => [m, JSON.parse(readFileSync(join(ROOT, f))).daily]));
const DAY = '2027-01-01', on = (m, date) => DATA[m].find((p) => p.date === date);
const rgb = (h) => `rgb(${[1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)).join(', ')})`;
const base = (mode, x = {}) => ({ weekHi: '9999-12-31', zoomCatchHi: '9999-12-31', seenHelp: true, seenExtreme: true, seenPaws: true, seenWild: true, seenZoom: true, thanks: { 'cord-2026': 'x' }, twoPaws: { asked: 1 }, shopV: 3, coins: 500, uid: '0123456789abcdef',
  settings: { mode, timer: true, name: 'Sam' }, progress: {}, paid: {}, summits: {}, log: [], owned: ['edge:black', 'edge:white'], worn: {},
  lessonSnooze: Object.fromEntries([1, 2, 3, 4, 5, '6a', '6b', '6c'].map((k) => [k, '2099-01-01'])), ...x });
// Two solves from the days before, so Records has something to keep.
const LOG = (m) => ['2026-12-30', '2026-12-31'].map((d, i) => ({ id: `${PRE[m]}:${d}`, k: 'daily', md: m === 'kids' ? 'chill' : m, d, at: `${d}T15:00:00.000Z`, n: on(m, d).n, st: on(m, d).st, t: 300 + i, m: 0, sl: 0, sa: 0, tp: 30, cp: on(m, d).n, pw: 9, pwx: 0, pxb: 0, pwr: 0, pwb: 0, prb: 0, un: 0, ap: 1, rx: 0, fit: {}, v: '1.74' }));

const browser = await chromium.launch({ executablePath: arg('chrome', '/usr/bin/google-chrome') });
const errors = [], live = [];
async function open(ver, now, store, kid = false) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, serviceWorkers: 'block', timezoneId: 'America/New_York', reducedMotion: 'reduce' });
  await ctx.addInitScript(([s, k]) => {
    Math.random = () => 0.3; // the same greeting and win line in both releases
    if (sessionStorage.getItem('seeded')) return;
    sessionStorage.setItem('seeded', '1'); localStorage.clear();
    localStorage.setItem(k ? 'corgidoku:v1:holden' : 'corgidoku:v1', JSON.stringify(s));
    if (k) localStorage.setItem('corgidoku:player', 'holden');
  }, [store, kid]);
  await ctx.route('**/app.js', async (r) => { const res = await r.fetch(); r.fulfill({ response: res, body: (await res.text()).replace(/const FAMILY_API = '[^']*';/, "const FAMILY_API = '';") + '\nwindow.__t = { play, G: () => G };' }); });
  await ctx.route('https://corgidoku-board.brothernod.workers.dev/**', (r) => { live.push(r.request().url()); r.abort(); });
  const page = await ctx.newPage();
  page.setDefaultTimeout(10000);
  await page.clock.install({ time: new Date(now) });
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errors.push(m.text()); });
  await page.goto(`${BASE}/${ver}/`);
  await page.waitForSelector('#go-climb');
  page.kid = kid;
  return { ctx, page };
}
const save = (page) => page.evaluate((k) => JSON.parse(localStorage.getItem(k ? 'corgidoku:v1:holden' : 'corgidoku:v1')), page.kid);
const tick = (page, ms = 700) => page.clock.runFor(ms);
const cell = (page, i) => page.locator('#board > .cell').nth(i);
const bgs = (page) => page.evaluate(() => [...document.querySelectorAll('#board > .cell')].map((c) => getComputedStyle(c).backgroundColor));
const lay = (p) => [...p.r].map((c) => c.charCodeAt(0) - 97);
async function solve(page, p) {
  for (let r = 0; r < p.n; r++) { await cell(page, r * p.n + Number(p.s[r])).dblclick(); await tick(page); }
  await tick(page, 6000);
  await page.waitForSelector('#home3');
}
// Words on screen, with what differs on any day taken out (size and level, times, the version).
const words = async (page, sel) => (await page.locator(sel).innerText()).replace(/\d+×\d+ · [a-z ]+/g, 'SIZE').replace(/\d+:\d\d/g, 'TIME').replace(/v1\.\d+/g, 'VER').replace(/\s+/g, ' ');
const PARTY = /new year|happy|picture|special|surprise|2027!/i;

// ---------- 1. Jan 1: each mode's picture, next to the same day in the release before ----------
for (const [m, kid] of [['kids', true], ['cozy', false], ['hard', false], ['extreme', false], ['cozy', true]]) {
  const P = PICS[`${PRE[m]}:${DAY}`], id = `${PRE[m]}:${DAY}`, y = lay(P), n = P.n, seen = {};
  for (const ver of ['old', 'new']) {
    const { ctx, page } = await open(ver, `${DAY}T10:00:00-05:00`, base(m, { log: LOG(m) }), kid);
    const s = (seen[ver] = { home: await words(page, '#home') }), p = ver === 'new' ? P : on(m, DAY);
    if (ver === 'new') {
      assert.ok((await page.locator('#go-daily').innerText()).includes(`${n}×${n} · ${{ kids: 'chill', cozy: 'easy', hard: 'very hard', extreme: 'very hard' }[m]}`));
      if (!kid) { await page.click('#go-rec'); s.rec = await words(page, '#records'); await page.click('#records .bar .back'); }
    }
    await page.click('#go-daily'); await tick(page);
    s.play = await words(page, '#play');
    if (ver === 'new') {
      assert.deepEqual(await bgs(page), y.map((k) => rgb(P.col[k])), `${id}: the listed colors, not shuffled`);
      // Lines, side by side with the rule.
      const got = await page.evaluate(() => [...document.querySelectorAll('#board > .cell')].map((c) => ['t', 'b', 'l', 'r'].map((x) => (c.classList.contains(`pe-${x}`) ? 2 : c.classList.contains(`b${x}`) ? 1 : 0)).join('')));
      const rule = (a, b) => (b === undefined || a === b ? 0 : a < P.pic || b < P.pic ? 2 : 1);
      assert.deepEqual(got, y.map((k, i) => [y[i - n], y[i + n], i % n ? y[i - 1] : undefined, i % n < n - 1 ? y[i + 1] : undefined].map((o) => rule(k, o)).join('')), `${id}: lines`);
      // What the browser really draws: square cells (a class name once clashed and rounded some) and the three line colors.
      const css = await page.evaluate(() => [...document.querySelectorAll('#board > .cell')].map((c) => { const s = getComputedStyle(c); return [s.borderRadius, s.borderTopColor, s.borderBottomColor, s.borderLeftColor, s.borderRightColor, s.padding, s.margin].join('|'); }));
      const INK = ['rgba(255, 255, 255, 0.6)', 'rgba(75, 35, 80, 0.62)', 'rgb(75, 35, 80)'];
      assert.deepEqual(css, got.map((g) => ['0px', ...[...g].map((x) => INK[x]), '0px', '0px'].join('|')), `${id}: drawn lines`);
      assert.equal(await page.evaluate(() => getComputedStyle(document.getElementById('board')).borderTopColor), 'rgba(75, 35, 80, 0.85)');
      if (!(kid && m === 'cozy')) await page.screenshot({ path: `${OUT}/${SHOT[m]}.png` });
      // A paw on a dark yard gets the white edge, one elsewhere doesn't.
      const out = (i) => Number(P.s[Math.floor(i / n)]) !== i % n, d0 = y.findIndex((k, i) => P.dark.includes(k) && out(i)), dark = d0 >= 0 ? d0 : y.findIndex((k) => P.dark.includes(k)), lite = y.findIndex((k, i) => !P.dark.includes(k) && out(i));
      const white = (i) => cell(page, i).locator('svg.paw [stroke="#FFFFFF"]').count();
      await cell(page, lite).click(); await tick(page);
      assert.equal(await white(lite), 0);
      if (dark >= 0) {
        await cell(page, dark).click(); await tick(page); assert.equal(await white(dark), 1, `${id}: No corgi shows on the dark yard`);
        await cell(page, dark).click(); await tick(page);
        await page.click('#swatches .maybe'); await tick(page); await cell(page, dark).click(); await tick(page);
        assert.equal(await white(dark), 1, `${id}: Maybe too`);
        await page.screenshot({ path: `${OUT}/${SHOT[m]}-dark-paw.png` });
        await cell(page, dark).click(); await tick(page);
      } else assert.equal(P.dark.length, 0);
      await cell(page, lite).click(); if (dark >= 0) await page.click('#swatches .prime'); await tick(page);
      await page.click('#clearpaws'); await tick(page);
    }
    const before = await save(page);
    if (ver === 'new' && P.dark.length) { // auto paws on a dark yard: the first corgi whose reach covers one
      const r0 = [...Array(n).keys()].find((r) => y.some((k, i) => P.dark.includes(k) && Math.abs(Math.floor(i / n) - r) < 2 && Math.abs((i % n) - Number(P.s[r])) < 2 && i !== r * n + Number(P.s[r])));
      if (r0 !== undefined) {
        await cell(page, r0 * n + Number(P.s[r0])).dblclick(); await tick(page);
        const autos = await page.evaluate(() => window.__t.G().cells.map((v, i) => (v === 2 ? i : -1)).filter((i) => i >= 0));
        const onDark = autos.filter((i) => P.dark.includes(y[i]));
        for (const i of onDark) assert.equal(await cell(page, i).locator('svg.pshadow [stroke="#FFFFFF"]').count(), 1, `${id}: auto paw on the dark yard`);
        if (!onDark.length) console.log(`  (${id}: no auto paw landed on the dark yard)`);
        await page.click('#undo'); await tick(page);
      }
    }
    await solve(page, p);
    if (ver === 'new' && !(kid && m === 'cozy')) await page.screenshot({ path: `${OUT}/${SHOT[m]}-won.png` });
    s.win = await words(page, '#sheet');
    assert.doesNotMatch(s.home + s.play + s.win, PARTY);
    const d = await save(page), md = m === 'kids' ? 'chill' : m;
    s.coins = d.coins - before.coins; s.solved = d.progress[id].solved; s.logged = d.log.filter((e) => e.id === id).length; s.keys = Object.keys(d).sort();
    await page.click('#home3'); await tick(page);
    s.after = await words(page, '#home');
    if (ver === 'new') {
      assert.ok(s.coins > 0 && s.solved && s.logged === 1);
      assert.deepEqual(recordsFor(d.log, md), recordsFor(LOG(m), md), `${id}: Records unchanged`);
      if (!kid) { await page.click('#go-rec'); assert.equal(await words(page, '#records'), s.rec, 'the Records screen reads the same'); }
      delete s.rec;
    }
    await ctx.close();
  }
  assert.deepEqual(seen.new, seen.old, `${id}: words, coins and save as on any day`);
  console.log(`✓ ${id}${kid ? ' (kid)' : ''}: the picture, the usual +${seen.new.coins}, the same words as v1.74, Records unchanged`);
}

// ---------- 2. a player's own outline wins on a dark yard ----------
{
  const P = PICS[`hd:${DAY}`], y = lay(P), i = y.findIndex((k, j) => P.dark.includes(k) && Number(P.s[Math.floor(j / 10)]) !== j % 10);
  const { ctx, page } = await open('new', `${DAY}T10:00:00-05:00`, base('hard', { paws: ['plum', 'orange'], pawEdge: ['black', null] }));
  await page.click('#go-daily'); await tick(page); await cell(page, i).click(); await tick(page);
  assert.equal(await cell(page, i).locator('[stroke="#1A1720"]').count(), 1); assert.equal(await cell(page, i).locator('[stroke="#FFFFFF"]').count(), 0);
  await ctx.close();
  console.log('✓ a player\'s own outline wins');
}

// ---------- 3. Sniff says the listed names ----------
for (const [m, kid] of [['kids', true], ['cozy', false], ['hard', false], ['extreme', false]]) {
  const P = PICS[`${PRE[m]}:${DAY}`], y = lay(P), n = P.n;
  const { ctx, page } = await open('new', `${DAY}T10:00:00-05:00`, base(m), kid);
  await page.click('#go-daily'); await tick(page);
  let named = 0;
  for (let r = -1; r < n - 1; r++) {
    if (r >= 0) { await cell(page, r * n + Number(P.s[r])).dblclick(); await tick(page); }
    await page.click('#hint'); await tick(page);
    if (await page.locator('#snok').count()) { await page.click('#snok'); await tick(page); }
    const msg = await page.textContent('#msg'), hits = [...msg.matchAll(/\bthe ((?:(?!the |yard)[a-z]+,? )+)yards?\b/g)].map((x) => x[1].trim()), hit = hits.length && [0, hits[0]];
    for (const h of hits) for (const name of h.split(/, | and /)) { assert.ok(P.names.includes(name), `${m}: "${name}" in "${msg}"`); named++; }
    // One yard in the clue: the lit cells are that yard.
    const lit = await page.evaluate(() => [...document.querySelectorAll('#board > .cell')].map((c, i) => (c.classList.contains('sn-a') ? i : -1)).filter((i) => i >= 0));
    if (/^Look at the [a-z ]+ yard\./.test(msg)) assert.ok(lit.every((i) => P.names[y[i]] === hit[1]), `${m}: the lit yard is the ${hit[1]} one`);
    await page.click('.pched'); await tick(page);
  }
  assert.ok(named > 0, `${m}: Sniff named a yard`);
  await ctx.close();
  console.log(`✓ Sniff on ${PRE[m]}:${DAY}: ${named} yards named, all from the list`);
}

// ---------- 4. the days around it, and Past days ----------
for (const date of ['2026-12-31', '2027-01-02']) for (const [m, kid] of [['kids', true], ['cozy', false], ['hard', false], ['extreme', false]]) {
  const got = {};
  for (const ver of ['old', 'new']) {
    const { ctx, page } = await open(ver, `${date}T10:00:00-05:00`, base(m), kid);
    got[`${ver}Home`] = await words(page, '#home');
    await page.click('#go-daily'); await tick(page);
    got[ver] = await bgs(page);
    assert.equal(await page.locator('.board.pic').count(), 0);
    if (ver === 'new' && date === '2027-01-02') {
      await page.click('#play .back'); await tick(page); await page.click('#go-past'); await tick(page);
      const P = PICS[`${PRE[m]}:${DAY}`];
      assert.doesNotMatch(await page.locator('.screen.on').innerText(), PARTY);
      await page.click(`#past [data-pid="${PRE[m]}:${DAY}"]`);
      await tick(page);
      assert.deepEqual(await bgs(page), lay(P).map((k) => rgb(P.col[k])), 'Past days: Jan 1 is the picture');
    }
    await ctx.close();
  }
  assert.equal(got.new.length, on(m, date).n ** 2); assert.deepEqual(got.new, got.old, `${m} ${date}: the normal board, shuffled colors as before`);
  assert.equal(got.newHome, got.oldHome);
}
console.log('✓ Dec 31 and Jan 2 are the normal boards; Jan 1 stays a picture in Past days');

// ---------- 5. the old Jan 1 board, started before the update ----------
{
  const id = `d:${DAY}`, old = { cells: `1${'0'.repeat(20)}3${'0'.repeat(27)}`, treats: 3, elapsed: 12, solved: false };
  assert.equal(old.cells.length, 49);
  const { ctx, page } = await open('new', `${DAY}T10:00:00-05:00`, base('cozy', { progress: { [id]: old } }));
  await page.click('#go-daily'); await tick(page);
  assert.equal(await page.locator('#board > .cell').count(), 100); assert.equal(await page.locator('#board svg').count(), 0, 'empty');
  await solve(page, PICS[id]); assert.ok((await save(page)).progress[id].solved);
  await ctx.close();
  const o2 = await open('new', `${DAY}T10:00:00-05:00`, base('cozy', { progress: { [id]: { ...old, solved: true, solvedAt: DAY, best: 61, lg: 1 } } }));
  assert.match(await o2.page.locator('#go-daily').innerText(), /solved in 1:01/);
  await o2.page.click('#go-daily'); await tick(o2.page);
  assert.equal(await o2.page.locator('#board svg.corgi').count(), 10, 'a saved solve stays solved');
  await o2.ctx.close();
  console.log('✓ a 7×7 started before the update opens an empty 10×10; a saved solve stays solved');
}

assert.deepEqual(errors, [], 'no console errors'); assert.deepEqual(live, [], 'nothing sent to the live board');
await browser.close();
process.exit(0);
