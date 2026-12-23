// The Pounce (v1.76) in the browser at 390×844: node tools/pounce.pw.mjs [--chrome /path] [--out /tmp/pounce]
// Needs Playwright, Chrome and `python3 -m http.server 8765` in this folder. app.js is served with FAMILY_API
// blank and the live Worker is blocked, so nothing reaches the real board. The page clock is stepped by hand.
// Checks: the offer comes and goes only with corgis, red paws and the number of Maybes (never with a No corgi
// paw); a right pounce solves the board, pays 5% a corgi and logs it; a miss looks the same for one wrong, one short
// and one extra, and costs what losing 3 treats does; both are saved before anything moves (closing mid-beat,
// mid-quake); letting go, a tap, sliding off, a second finger, the background; Sniff and red messages take turns;
// nothing in Wild, Zoomies, Hard, kids or on a solved board; the buttons never move on seven screens; Reduce
// Motion; Relaxed; "walked away"; the Records card and How to play. No console errors.
import { mkdirSync, readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { decodeRegions, decodeSolution, grade, makeBoard, onlyWhatIfs } from '../engine.js';
import { pounceDare, pounceMiss, pounceRight, POUNCE_SAY } from '../pounce.js';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const arg = (k, d) => { const i = process.argv.indexOf(`--${k}`); return i > 0 ? process.argv[i + 1] : d; };
const URL = arg('url', 'http://localhost:8765/'), OUT = arg('out', '/tmp/pounce'), DAY = '2026-12-23', PID = `xd:${DAY}`;
mkdirSync(OUT, { recursive: true });
const read = (f) => JSON.parse(readFileSync(join(ROOT, f), 'utf8'));
// today's Extreme daily at the point where only what-ifs are left
const P = read('puzzles-extreme.json').daily.find((x) => x.date === DAY), N = P.n, REG = decodeRegions(P.r), SOL = decodeSolution(P.s), B = makeBoard(N, REG);
const ALL = SOL.map((c, r) => r * N + c), COR = [];
for (const s of grade(N, REG).log) { if (s.level === 6) break; if (s.type === 'place') COR.push(...s.cells); }
const REST = ALL.filter((i) => !COR.includes(i)), L = REST.length;
const FREE = [...Array(N * N).keys()].filter((i) => !ALL.includes(i) && !COR.some((c) => B.peers[c].has(i))); // never a corgi's spot
assert.ok(L >= 5 && FREE.length > 8 && onlyWhatIfs(N, REG, { corgis: COR }), `${L} corgis left on ${PID}`);
const cellsOf = (maybes = [], { paws = [], red = [], cor = COR } = {}) => {
  const c = Array(N * N).fill(0);
  for (const i of cor) { c[i] = 3; for (const j of B.peers[i]) if (!c[j]) c[j] = 2; }
  for (const i of paws) c[i] = 1; for (const i of red) c[i] = 4; for (const i of maybes) c[i] = 5;
  return c.join('');
};
const at = (maybes, x = {}, o = {}) => ({ cells: cellsOf(maybes, o), treats: 3, elapsed: 200, solved: false, mistakes: 0, hints: 0, ct: {}, ...x });
const base = (prog, x = {}) => ({ weekHi: '9999-12-31', zoomCatchHi: '9999-12-31', zoomFlier: 1, seenHelp: true, seenExtreme: true, seenPaws: true, seenWild: true, seenZoom: true, thanks: { 'cord-2026': 'x' }, shopV: 3, coins: 500, twoPaws: { asked: 1 }, seenPounce: 1,
  progress: prog ? { [PID]: prog } : {}, paid: {}, summits: {}, log: [], weeks: {}, owned: [], worn: {},
  lessonSnooze: Object.fromEntries([1, 2, 3, 4, 5, '6a', '6b', '6c'].map((k) => [k, '2099-01-01'])), ...x, settings: { mode: 'extreme', timer: true, name: 'Sam', sparkles: true, ...x.settings } });
const browser = await chromium.launch({ executablePath: arg('chrome', '/usr/bin/google-chrome') });
const errors = [];
async function open(store, { w = 390, h = 844, player = null, others = {}, motion = false, now = `${DAY}T08:00:00-05:00`, touch = false } = {}) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 2, serviceWorkers: 'block', timezoneId: 'America/New_York', reducedMotion: motion ? 'no-preference' : 'reduce', hasTouch: touch });
  await ctx.addInitScript(([s, p, o]) => {
    if (sessionStorage.getItem('seeded')) return;
    sessionStorage.setItem('seeded', '1'); localStorage.clear();
    localStorage.setItem('corgidoku:v1', JSON.stringify(s));
    for (const [k, v] of Object.entries(o)) localStorage.setItem(k, JSON.stringify(v));
    if (p) localStorage.setItem('corgidoku:player', p);
  }, [store, player, others]);
  await ctx.route('**/app.js', async (r) => { const res = await r.fetch(); r.fulfill({ response: res, body: (await res.text()).replace(/const FAMILY_API = '[^']*';/, "const FAMILY_API = '';") + '\nwindow.__t = { play, say, G: () => G, db: () => db };' }); });
  await ctx.route('https://corgidoku-board.brothernod.workers.dev/**', (r) => r.abort());
  const page = await ctx.newPage();
  page.setDefaultTimeout(10000);
  await page.clock.install({ time: new Date(now) });
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errors.push(m.text()); });
  await page.goto(URL);
  await page.waitForSelector('#go-climb', { state: 'attached' });
  await page.clock.pauseAt(new Date(Date.parse(now) + 60000));
  return { ctx, page };
}
const play = async (page, pid = PID) => { await page.evaluate((x) => { window.__t.play(x); window.__t.say(''); }, pid); };
const tick = (page, ms = 700) => page.clock.runFor(ms);
const cell = (i) => `#board .cell:nth-child(${i + 1})`;
const tap = async (page, i) => { await page.click(cell(i)); await tick(page); };
const twice = async (page, i) => { await page.click(cell(i)); await page.click(cell(i)); await tick(page); };
const half = async (page, k) => { await page.click(`#swatches .sw[data-k="${k}"]`); await tick(page); };
const msg = (page) => page.textContent('#msg');
const live = (page) => page.evaluate(() => document.getElementById('swatches').classList.contains('poffer'));
const saved = (page, key = 'corgidoku:v1') => page.evaluate((k) => JSON.parse(localStorage.getItem(k)), key);
const prog = async (page) => (await saved(page)).progress[PID];
const press = async (page, sel = '.pched') => { const b = await page.locator(sel).boundingBox(); await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2); await page.mouse.down(); };
const hold = async (page, sel) => { await press(page, sel); await tick(page, 1000); };
const EMPTY = '0'.repeat(N * N);

// ---------- 1. when he offers ----------
{
  const { ctx, page } = await open(base(at(REST.slice(0, 2)), { seenPounce: undefined }));
  await play(page);
  assert.equal(await live(page), false, '2 Maybes: nothing'); assert.equal(await msg(page), '');
  assert.equal((await saved(page)).seenPounce, undefined);
  await half(page, 1); await tap(page, FREE[0]);
  assert.equal(await live(page), true); assert.equal(await msg(page), pounceDare(3, true), 'the first dare ever explains itself');
  assert.equal(await page.getAttribute('.pched', 'aria-label'), 'Hold to pounce on every Maybe');
  await tap(page, FREE[1]); assert.equal(await msg(page), pounceDare(4, true), 'and stays while he waits');
  await page.screenshot({ path: join(OUT, 'first.png') });
  await play(page); assert.equal(await msg(page), pounceDare(4), 'the short line next time'); await half(page, 1);
  await tap(page, FREE[1]); assert.equal(await msg(page), pounceDare(3));
  await tap(page, FREE[0]); assert.equal(await live(page), false, 'back to 2: gone'); assert.equal(await msg(page), '');
  await tap(page, FREE[0]); assert.equal(await live(page), true, 'and back');
  // No corgi paws never change it: right ones, wrong ones, all of them
  await half(page, 0);
  for (const i of [FREE[2], FREE[3], FREE[4], REST[L - 1]]) { await tap(page, i); assert.equal(await live(page), true, 'a No corgi paw says nothing'); assert.equal(await msg(page), pounceDare(3)); }
  await tap(page, REST[L - 1]);
  // a red paw is a fact: worked out again, and its message goes first until the next tap on the board
  await twice(page, FREE[5]);
  assert.equal(await live(page), onlyWhatIfs(N, REG, { corgis: COR, out: [FREE[5]] }));
  const red = await msg(page); assert.match(red, /2 treats left/);
  await tick(page, 9000); assert.equal(await msg(page), red, 'a red message stays');
  await half(page, 0); assert.equal(await msg(page), red);
  await tap(page, FREE[6]); assert.equal(await msg(page), (await live(page)) ? pounceDare(3) : red, 'and makes room on the next tap');
  await ctx.close();
}
{ // corgis landing: the offer follows the engine all the way down, and is gone with 3 left
  const { ctx, page } = await open(base(at(REST)));
  await play(page); const down = [...COR]; let offers = 0;
  for (const i of REST) {
    const want = L - (down.length - COR.length) >= 3 && onlyWhatIfs(N, REG, { corgis: down });
    assert.equal(await live(page), want, `${N - down.length} left`); if (want) offers++;
    await twice(page, i); down.push(i);
  }
  assert.ok(offers >= 1); await tick(page, 5000);
  const e = (await saved(page)).log.at(-1);
  assert.equal(e.pwa, 1, 'walked away: every corgi was marked, placed one by one'); assert.equal(e.po, undefined);
  assert.equal(await page.locator('#pbonus').count(), 0); assert.equal((await saved(page)).coins, 540);
  assert.equal((await prog(page)).pof, undefined);
  await ctx.close();
}

// ---------- 2. a right pounce ----------
let beatRight;
const beat = (page) => page.evaluate(() => ({ msg: document.getElementById('msg').textContent, clock: document.getElementById('clock').textContent, treats: document.getElementById('treats').innerHTML, sniff: document.getElementById('hintlbl').innerHTML,
  bframe: document.getElementById('bframe').className, sw: document.getElementById('swatches').className, lit: document.querySelectorAll('.cell.plit').length, red: document.querySelectorAll('.cell.pred').length, heads: document.querySelectorAll('#board .corgi').length, sheet: document.getElementById('overlay').className }));
{
  const { ctx, page } = await open(base(at(REST)), { motion: true });
  await play(page);
  assert.equal(await msg(page), pounceDare(L));
  await page.screenshot({ path: join(OUT, 'offer.png') });
  await tick(page, 9000);
  await press(page); await tick(page, 500);
  assert.equal(await msg(page), POUNCE_SAY.hold); assert.equal(await page.locator('.cell.plit').count(), L); assert.equal(await page.locator('#swatches.phold').count(), 1);
  await page.screenshot({ path: join(OUT, 'hold.png') });
  assert.equal((await prog(page)).solved, false, 'not yet');
  await tick(page, 500);
  // saved the moment the hold is done, while the screen still shows one beat
  let d = await saved(page), p = d.progress[PID];
  assert.equal(p.solved, true); assert.equal(p.ct.cp, L); assert.equal(p.mistakes, 0); assert.equal(d.coins, 500 + 40 + 2 * L); assert.equal(d.paid[PID], 40, 'the bonus stays out of db.paid');
  assert.deepEqual(p.po.map((x) => x.slice(0, 3)), [[L, L, 0]]); assert.ok(p.po[0][3] >= 8 && p.po[0][3] <= 12, `nerve ${p.po[0][3]}`); assert.equal(p.pwa, undefined, 'they did pounce');
  const e = d.log.at(-1); assert.deepEqual(e.po, p.po); assert.equal(e.pwa, undefined); assert.equal(e.cp, L);
  beatRight = await beat(page);
  await page.mouse.up(); await tick(page, 700);
  assert.equal(await page.locator('#board .corgi').count(), N, 'every Maybe is a corgi at once'); assert.equal(await page.locator('#pfw').count(), 1, 'fireworks');
  assert.equal(await msg(page), pounceRight(L)); assert.equal(await page.locator('#pblock').count(), 0);
  await tick(page, 4500);
  assert.match(await page.textContent('#earn'), new RegExp(`\\+${40 + 2 * L} coins`)); assert.equal(await page.textContent('#pbonus'), `🐾 Pounce +${2 * L} (${L} corgis × 5%)`);
  await page.screenshot({ path: join(OUT, 'win.png') });
  await page.click('#home3'); assert.equal(await page.locator('#pfw').count(), 0, 'nothing stays behind');
  // a replay: he offers again, pays nothing, logs nothing
  await page.evaluate((x) => window.__t.play(x), PID);
  assert.equal(await live(page), false, 'not on a solved board');
  await ctx.close();
}

// ---------- 3. a miss: the same for one wrong, one short and one extra ----------
{
  const seen = [];
  for (const [name, maybes] of [['wrong', [...REST.slice(1), FREE[0]]], ['short', REST.slice(1)], ['extra', [...REST, FREE[0]]]]) {
    const { ctx, page } = await open(base(at(maybes)), { motion: true });
    await play(page); await tap(page, FREE[7]); // something for Undo to try
    await hold(page);
    let d = await saved(page), p = d.progress[PID];
    assert.deepEqual([p.cells, p.treats, p.mistakes, p.solved], [EMPTY, 3, 3, false], `${name}: saved right away`);
    assert.deepEqual(p.po.map((x) => x.slice(0, 3)), [[maybes.length, L, 1]]); assert.equal(d.log.length, 0); assert.equal(d.coins, 500);
    const b = await beat(page); assert.deepEqual({ ...b, lit: 0, clock: 0 }, { ...beatRight, lit: 0, clock: 0 }, 'the beat looks the same either way');
    await page.mouse.up(); await tick(page, 650);
    assert.equal(await page.locator('.cell.pred').count(), maybes.length, 'every Maybe is red, right ones too');
    seen.push(await page.evaluate(() => document.getElementById('msg').outerHTML));
    await page.screenshot({ path: join(OUT, `miss-${name}.png`) });
    await tick(page, 1000); assert.equal(await page.locator('.treat.gone').count(), 3, 'the treats are gone');
    await tick(page, 400); assert.ok(await page.locator('.zfly .zf').count() > 10, 'everything flies'); await page.screenshot({ path: join(OUT, `quake-${name}.png`) });
    await tick(page, 2200);
    const sheet = await page.textContent('#sheet'); assert.match(sheet, /Snack break!.*1 off/s); seen.push(sheet);
    assert.equal(await page.locator('#board .cell svg').count(), 0); assert.equal(await page.locator('#pblock').count(), 0);
    await page.click('#again'); await tick(page, 300);
    assert.equal(await page.locator('.treat:not(.gone)').count(), 3); await page.click('#undo'); assert.match(await msg(page), /Nothing to undo/);
    assert.equal((await prog(page)).cells, EMPTY);
    await ctx.close();
  }
  assert.equal(new Set(seen).size, 2, 'one wrong, one short and one extra read exactly the same');
}
{ // 2 off, then far off; fewer treats left; the next right one pays after the mistake cut, and both are logged
  const { ctx, page } = await open(base(at([...REST.slice(2), FREE[0]], { treats: 1, mistakes: 2 })));
  await play(page); await hold(page); await page.mouse.up();
  assert.equal((await prog(page)).mistakes, 3, '1 treat left: 1 more mistake');
  await tick(page, 650); assert.equal(await msg(page), pounceMiss(2)); await tick(page, 2500);
  await page.mouse.click(5, 5); assert.equal(await page.locator('#overlay.on').count(), 0); // the sheet tapped away: the board plays on
  await tap(page, FREE[0]); assert.equal(await page.locator('.treat:not(.gone)').count(), 3); assert.equal((await prog(page)).treats, 3);
  const t0 = (await prog(page)).elapsed; await tick(page, 10000); assert.ok((await prog(page)).elapsed > t0, 'and the clock runs');
  await page.evaluate(([c]) => { const g = window.__t.G(); g.cells = [...c].map(Number); window.__t.play; }, [cellsOf(REST)]);
  await page.click('#swatches .maybe'); await tap(page, FREE[2]); await tap(page, FREE[2]); // redraws the board
  assert.equal(await live(page), true); await hold(page); await page.mouse.up(); await tick(page, 2500);
  const d = await saved(page), e = d.log.at(-1); assert.equal(e.m, 3); assert.deepEqual(e.po.map((x) => x.slice(0, 3)), [[L - 1, L, 2], [L, L, 0]]);
  assert.equal(d.coins, 500 + 10 + Math.max(1, Math.round(0.5 * L)), '25% of 40, then 5% a corgi');
  await ctx.close();
}
{ // Relaxed: 3 mistakes, no bones
  const { ctx, page } = await open(base(at([FREE[0], FREE[1], FREE[2]]), { settings: { relaxed: true } }));
  await play(page); await hold(page); await page.mouse.up(); assert.equal((await prog(page)).mistakes, 3);
  await tick(page, 650); assert.equal(await msg(page), pounceMiss(L)); await tick(page, 2500);
  assert.match(await page.textContent('#sheet'), new RegExp(`${L} off\\. Everything went flying\\. Want`)); assert.match(await page.textContent('#treats'), /Relaxed/);
  await ctx.close();
}

// ---------- 4. closing the app can't dodge it ----------
for (const [name, wait] of [['in the beat', 100], ['mid-quake', 2300]]) {
  const { ctx, page } = await open(base(at(REST.slice(1))), { motion: true });
  await play(page); await hold(page); await tick(page, wait); await page.reload(); await page.waitForSelector('#go-climb', { state: 'attached' }); await play(page);
  const p = await prog(page); assert.deepEqual([p.cells, p.treats, p.mistakes, p.po.length], [EMPTY, 3, 3, 1], name);
  assert.equal(await page.locator('#board .cell svg').count(), 0);
  await ctx.close();
}
{
  const { ctx, page } = await open(base(at(REST)), { motion: true });
  await play(page); await hold(page); await tick(page, 100); await page.reload(); await page.waitForSelector('#go-climb', { state: 'attached' }); await play(page);
  assert.equal((await prog(page)).solved, true); assert.equal((await saved(page)).coins, 540 + 2 * L); assert.equal(await page.locator('#board .corgi').count(), N);
  await ctx.close();
}

// ---------- 5. letting go ----------
{
  const { ctx, page } = await open(base(at(REST.slice(1))));
  await play(page); const cells = (await prog(page)).cells, dare = pounceDare(L - 1);
  await press(page); await tick(page, 100); await page.mouse.up(); assert.equal(await msg(page), POUNCE_SAY.tap); await tick(page, 2000); assert.equal((await prog(page)).pch, undefined, 'a tap is not chickening out');
  await tick(page, 6500); assert.equal(await msg(page), dare, 'the dare comes back');
  await press(page); await tick(page, 900); await page.mouse.up(); assert.equal(await msg(page), POUNCE_SAY.letGo); assert.equal((await prog(page)).pch, 1); assert.equal(await page.locator('.phold,.ptremble,.plit').count(), 0);
  await tick(page, 3000); assert.equal((await prog(page)).cells, cells, 'nothing happened'); assert.equal(await live(page), true);
  // straight again, sliding off his face
  await press(page); await tick(page, 500); await page.mouse.move(20, 300); assert.equal(await msg(page), POUNCE_SAY.letGo); await tick(page, 2000); await page.mouse.up(); assert.equal((await prog(page)).pch, 2);
  // a second finger, and the app going to the background: called off, nobody chickened out
  await press(page); await tick(page, 500); await page.evaluate(() => document.getElementById('clock').dispatchEvent(new PointerEvent('pointerdown', { pointerId: 77, bubbles: true }))); await tick(page, 2000); await page.mouse.up();
  assert.equal((await prog(page)).cells, cells); assert.equal(await msg(page), dare);
  await press(page); await tick(page, 500); await page.evaluate(() => { Object.defineProperty(document, 'hidden', { value: true, configurable: true }); document.dispatchEvent(new Event('visibilitychange')); delete document.hidden; }); await tick(page, 2000); await page.mouse.up();
  assert.equal((await prog(page)).cells, cells); assert.equal((await prog(page)).pch, 2);
  // his bubble is the button too
  await hold(page, '#msg'); assert.equal((await prog(page)).cells, EMPTY); await page.mouse.up();
  await ctx.close();
}
{ // nerve runs from when the offer first came up on this board state, also over a reload; dropping a Maybe doesn't restart it
  const { ctx, page } = await open(base(at(REST)));
  await play(page); await tick(page, 20000); await tap(page, REST[0]); await half(page, 1); await tap(page, REST[0]); await tick(page, 10000);
  await page.reload(); await page.waitForSelector('#go-climb', { state: 'attached' }); await play(page); await tick(page, 2000); await hold(page); await page.mouse.up();
  const w = (await prog(page)).po[0][3]; assert.ok(w >= 30 && w <= 40, `${w} s`);
  await ctx.close();
}

// ---------- 6. Sniff takes its turn ----------
{
  const { ctx, page } = await open(base(at(REST)));
  await play(page); assert.equal(await live(page), true);
  await page.click('#hint'); assert.equal(await page.locator('#snok').count(), 1); await page.click('#snok');
  assert.equal(await live(page), false, 'hidden while a clue is up'); const clue = await msg(page); assert.ok(clue && clue !== pounceDare(L));
  await press(page); await tick(page, 1500); await page.mouse.up(); // holding him does nothing now but put the clue away
  assert.equal((await prog(page)).solved, false); assert.equal(await live(page), true); assert.equal(await msg(page), pounceDare(L));
  await page.evaluate(() => window.__t.say('One more corgi to go!')); assert.equal(await live(page), true); assert.equal(await msg(page), 'One more corgi to go!');
  await tick(page, 6500); assert.equal(await msg(page), pounceDare(L), 'chatter goes first, then the dare');
  await ctx.close();
}

// ---------- 7. nowhere else ----------
{
  const store = base(at(REST, { solved: true, solvedAt: DAY, best: 100 }));
  const hard = read('puzzles-hard.json').daily.find((x) => x.date === DAY), hc = Array(hard.n * hard.n).fill(0); [0, 1, 2, 3].forEach((i) => { hc[i] = 5; });
  store.progress[`hd:${DAY}`] = { cells: hc.join(''), treats: 3, elapsed: 5, solved: false };
  const zr = read('zoomies.json').days.find((d) => d.date === '2026-12-20').extreme[0];
  store.progress['xz:2026-12-20'] = { cells: '5555' + '0'.repeat(zr.n * zr.n - 4), treats: 3, elapsed: 5, ze: 50, zl: 0, solved: false, zst: '2026-12-20T12:00:00.000Z' };
  const { ctx, page } = await open(store);
  await play(page); assert.equal(await live(page), false, 'solved'); await play(page, `hd:${DAY}`); assert.equal(await live(page), false, 'Hard'); assert.equal(await page.locator('.pglow').count(), 0);
  await play(page, 'xz:2026-12-20'); assert.equal(await page.evaluate(() => window.__t.G().pid), 'xz:2026-12-20'); assert.equal(await live(page), false, 'Zoomies');
  await ctx.close();
  const wd = '2026-11-26', ws = read('wild.json').days.find((d) => d.date === wd).extreme, wstore = base(null);
  for (const pre of ['w', 'hw']) wstore.progress[`${pre}:${wd}`] = { solved: true, solvedAt: wd, best: 9 };
  wstore.progress[`xw:${wd}`] = { cells: '5555' + '0'.repeat(ws.n * ws.n - 4), treats: 3, elapsed: 5, solved: false };
  const W = await open(wstore, { now: `${wd}T08:00:00-05:00` });
  await play(W.page, `xw:${wd}`); assert.equal(await W.page.evaluate(() => window.__t.G().pid), `xw:${wd}`); assert.equal(await live(W.page), false, 'Wild'); assert.equal(await W.page.locator('.pglow').count(), 0);
  await W.ctx.close();
  const kid = base(null, { settings: { mode: 'hard' } }); kid.progress[`hd:${DAY}`] = store.progress[`hd:${DAY}`];
  const K = await open(base(null), { player: 'holden', others: { 'corgidoku:v1:holden': kid } });
  await play(K.page, `hd:${DAY}`); assert.equal(await live(K.page), false, 'kids'); assert.equal(await K.page.locator('.pglow').count(), 0);
  await K.ctx.close();
}

// ---------- 8. the buttons never move ----------
for (const [w, h] of [[402, 874], [390, 844], [430, 932], [390, 664], [375, 667], [320, 568], [820, 1180]]) {
  const { ctx, page } = await open(base(at(REST)), { w, h });
  await play(page);
  const top = () => page.evaluate(() => document.querySelector('#play .tools').getBoundingClientRect().top);
  const box = (text, first) => page.evaluate(([t, f]) => { const m = document.getElementById('msg'); m.textContent = t; m.className = `po${f ? ' pfirst' : ''}`; const s = getComputedStyle(m), r = m.getBoundingClientRect(), u = document.querySelector('#play .tools').getBoundingClientRect(), c = document.querySelector('.pched').getBoundingClientRect();
    return { lines: Math.round((r.height - parseFloat(s.paddingTop) - parseFloat(s.paddingBottom)) / parseFloat(s.lineHeight)), tools: u.top, gap: u.top - r.bottom, wide: document.getElementById('play').scrollWidth }; }, [text, first]);
  await page.evaluate(() => window.__t.G().pn.busy = true); await page.evaluate(() => { document.getElementById('msg').textContent = ''; }); const quiet = await top(), wide = await page.evaluate(() => document.getElementById('play').scrollWidth);
  for (const [t, f] of [...[3, 4, 5, 6, 7, 8, 9, 10, 14].map((c) => [pounceDare(c)]), ...Object.values(POUNCE_SAY).map((x) => [x]), ...[1, 2, 3].map((k) => [pounceMiss(k)]), [pounceRight(7)], [pounceDare(3, true), 1]]) {
    const b = await box(t, f); assert.ok(Math.abs(b.tools - quiet) < 0.6, `${w}×${h}: "${t}" moved the buttons by ${b.tools - quiet}`); assert.ok(b.lines <= (f ? 3 : 2), `${w}×${h}: ${b.lines} lines: "${t}"`); assert.ok(b.gap >= 0, `${w}×${h}: "${t}" runs into the buttons (${b.gap})`); assert.equal(b.wide, wide, `${w}×${h}: wider than before: "${t}"`);
  }
  await page.screenshot({ path: join(OUT, `size-${w}x${h}.png`) });
  await ctx.close();
}

// ---------- 9. Reduce Motion: red, a fade, the sheet; no shaking or flying ----------
{
  const { ctx, page } = await open(base(at(REST.slice(1))));
  await play(page); await press(page); await tick(page, 500);
  assert.deepEqual(await page.evaluate(() => ['#bframe', '.pched svg', '.cell.plit'].map((s) => getComputedStyle(document.querySelector(s)).animationName)), ['none', 'none', 'none']);
  await tick(page, 500); await page.mouse.up(); await tick(page, 700); assert.equal(await page.locator('.cell.pred').count(), L - 1);
  await tick(page, 1200); assert.equal(await page.locator('.zfly,.zshake').count(), 0); assert.equal(await page.locator('.board.pfade').count(), 1);
  await tick(page, 700); assert.match(await page.textContent('#sheet'), /Snack break/);
  await ctx.close();
}

// ---------- 10. Records and How to play ----------
{
  const E = (k, x) => ({ id: `xd:2026-12-${10 + k}`, k: 'daily', md: 'extreme', d: `2026-12-${10 + k}`, at: `2026-12-${10 + k}T12:00:00.000Z`, n: 9, st: 30, t: 400, m: 0, sl: 0, sa: 0, tp: 30, cp: 9, pw: 15, pwb: 5, un: 0, pwx: 0, pxb: 0, pwr: 0, prb: 0, ap: 1, rx: 0, fit: {}, v: '1.76', ...x });
  const { ctx, page } = await open(base(null, { log: [E(1, { po: [[6, 6, 0, 9, 1]] }), E(2, { po: [[5, 6, 1, 4, 1], [6, 6, 0, 21, 1]] }), E(3, { pwa: 1 }), E(4, { po: [[7, 7, 0, 75, 1]] })] }));
  await page.click('#go-rec'); await page.click('[data-rm="extreme"]');
  const card = await page.innerText('#rpounce');
  assert.match(card.replace(/\s+/g, ' '), /7 deepest right 2 right in a row 2 best run/i); assert.match(card.replace(/\s+/g, ' '), /5 – 1 6 2 – 7 1 –/); assert.match(card, /9 s/); assert.match(card, /21 s/); assert.match(card, /walked away with it/i);
  await page.locator('#rpounce').screenshot({ path: join(OUT, 'records.png') });
  await page.click('[data-rm="cozy"]'); assert.equal(await page.locator('#rpounce').count(), 0);
  await ctx.close();
  const F = await open(base(null, { seenHelp: false })); await F.page.evaluate((x) => window.__t.play(x), PID);
  assert.match(await F.page.textContent('#sheet'), /The Pounce:.*5% extra coins/s); await F.ctx.close();
  const H = await open(base(null, { log: [] })); await H.page.click('#go-rec'); await H.page.click('[data-rm="extreme"]'); assert.match(await H.page.textContent('#rpounce'), /Cheddar dares you/); await H.ctx.close();
}
await browser.close();
assert.deepEqual(errors, [], 'no console errors');
console.log(`pounce browser tests passed (screenshots in ${OUT})`);
