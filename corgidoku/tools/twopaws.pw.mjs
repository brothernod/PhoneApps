// Two paws (v1.72) in the browser at 390×844: node tools/twopaws.pw.mjs [--chrome /path] [--out /tmp/twopaws]
// Needs Playwright, Chrome and `python3 -m http.server 8765` in this folder. app.js is served with FAMILY_API
// blank and the live Worker is blocked, so nothing reaches the real board.
// Checks: a pre-v1.72 save (five slots, marks 1 and 5-8) opens with both paws and every mark, and other puzzles'
// saves aren't touched; the switch (No corgi first on every level, tap puts down / takes off, a tap on the other
// kind erases, double-tap clears one kind, Undo brings it back); Sniff reads No corgi and ignores Maybe; Cheddar
// is centered, clear of both names, wears the outfit, and one- and two-line hints don't move the buttons (also at
// 390×664, 375×667, 320×568); the lesson: offered once per player, wrong-paw nudges, all 4 steps, coins once, back
// to the puzzle, always on the tricks page; the welcome tour goes rules → two paws → Last spot; the Closet has
// two slots; Records leaves Maybe out. No console errors.
import { mkdirSync, readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';
import { chromium } from 'playwright';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const arg = (k, d) => { const i = process.argv.indexOf(`--${k}`); return i > 0 ? process.argv[i + 1] : d; };
const URL = arg('url', 'http://localhost:8765/'), OUT = arg('out', '/tmp/twopaws');
mkdirSync(OUT, { recursive: true });
const P1 = JSON.parse(readFileSync(join(ROOT, 'puzzles.json'), 'utf8')).campaign[0], N = P1.n;
const sol = [...P1.s].map(Number), spot = (r) => r * N + sol[r];
const off = [...Array(N * N).keys()].filter((i) => sol[Math.floor(i / N)] !== i % N); // never a corgi's spot
const base = (x = {}) => ({ weekHi: '9999-12-31', zoomCatchHi: '9999-12-31', seenHelp: true, seenExtreme: true, seenPaws: true, seenWild: true, seenZoom: true, thanks: { 'cord-2026': 'x' }, shopV: 3, coins: 500,
  settings: { mode: 'cozy', timer: true, name: 'Sam', sparkles: true }, progress: {}, paid: {}, summits: {}, log: [], owned: ['paw:white', 'paw:holo', 'edge:black', 'wizard', 'shades'], worn: { head: 'wizard', face: 'shades' },
  lessonSnooze: Object.fromEntries([1, 2, 3, 4, 5, '6a', '6b', '6c'].map((k) => [k, '2099-01-01'])), ...x });
const browser = await chromium.launch({ executablePath: arg('chrome', '/usr/bin/google-chrome') });
const errors = [];
async function open(store, { w = 390, h = 844, player = null, others = {} } = {}) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 2, serviceWorkers: 'block', timezoneId: 'America/New_York', reducedMotion: 'reduce' });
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
  await page.clock.install({ time: new Date('2026-12-22T08:00:00-05:00') });
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errors.push(m.text()); });
  await page.goto(URL);
  await page.waitForSelector('#go-climb', { state: 'attached' });
  return { ctx, page };
}
const play = (page, pid) => page.evaluate((x) => window.__t.play(x), pid);
const cells = (page) => page.evaluate(() => window.__t.G().cells.slice());
const saved = (page, key = 'corgidoku:v1') => page.evaluate((k) => JSON.parse(localStorage.getItem(k)), key);
const tick = (page, ms = 700) => page.clock.runFor(ms);
const tap = async (page, i, root = '#board') => { await page.click(`${root} .cell:nth-child(${i + 1})`); await tick(page); };
const msg = (page) => page.textContent('#msg');
const on = (page) => page.evaluate(() => [...document.querySelectorAll('#swatches .sw')].map((b) => b.classList.contains('on') && b.getAttribute('aria-pressed') === 'true'));

// ---------- 1. a save from before v1.72 ----------
{
  const c = new Array(N * N).fill(0); [1, 5, 6, 7, 8].forEach((v, k) => { c[off[k]] = v; });
  const other = { cells: c.join(''), treats: 3, elapsed: 9, solved: false };
  const { ctx, page } = await open(base({ paws: ['white', 'blue', 'green', 'holo', 'magenta'], pawEdge: ['black', null, null, null, null], twoPaws: { asked: 1 }, progress: { 'c:1': other, 'c:2': other } }));
  await play(page, 'c:1');
  assert.deepEqual((await cells(page)).filter(Boolean), [1, 5, 5, 5, 5], 'every mark is kept, brainstorm colors as Maybe');
  let d = await saved(page);
  assert.deepEqual([d.paws, d.pawEdge], [['white', 'holo'], ['black', null]]);
  assert.ok(['paw:white', 'paw:holo', 'edge:black'].every((x) => d.owned.includes(x)));
  assert.equal(d.progress['c:2'].cells, other.cells, 'a puzzle that is not opened keeps its save as it was');
  assert.equal(await page.locator('#swatches .sw').count(), 2);
  assert.deepEqual(await page.locator('#swatches b').allTextContents(), ['No corgi', 'Maybe']);

  // ---------- 2. the switch ----------
  assert.deepEqual(await on(page), [true, false], 'opens on No corgi');
  const free = off.slice(6);
  await tap(page, free[0]); assert.equal((await cells(page))[free[0]], 1);
  await page.click('#swatches .maybe'); await tick(page);
  assert.deepEqual(await on(page), [false, true]);
  await tap(page, free[1]); assert.equal((await cells(page))[free[1]], 5);
  await tap(page, free[0]); assert.equal((await cells(page))[free[0]], 0, 'a tap on the other kind erases it');
  await tap(page, free[1]); assert.equal((await cells(page))[free[1]], 0);
  await page.click('#swatches .maybe'); await page.click('#swatches .maybe'); await tick(page);
  assert.deepEqual((await cells(page)).filter(Boolean), [1], 'double-tap Maybe clears only the Maybes');
  assert.equal(await msg(page), 'Cleared the Maybe paws. Undo brings them back.');
  await page.click('#undo'); assert.deepEqual((await cells(page)).filter(Boolean), [1, 5, 5, 5, 5]);
  await page.click('#swatches .maybe'); await page.click('#swatches .maybe'); await tick(page);
  await page.click('#swatches .maybe'); await page.click('#swatches .maybe'); await tick(page);
  assert.equal(await msg(page), 'There aren\'t any Maybe paws to clear.');

  // ---------- 3. Sniff: Maybe on a corgi's spot is fine, No corgi there isn't ----------
  await tap(page, spot(0)); assert.equal((await cells(page))[spot(0)], 5);
  await page.click('#hint'); if (await page.locator('#snok').count()) await page.click('#snok');
  assert.doesNotMatch(await msg(page), /smelled/); assert.equal((await cells(page))[spot(0)], 5);
  await page.click('.pched'); assert.equal(await msg(page), '', 'tapping Cheddar puts the clue away');
  await tap(page, spot(0)); await page.click('#swatches .prime'); await tick(page); await tap(page, spot(0));
  await page.click('#hint'); if (await page.locator('#snok').count()) await page.click('#snok');
  assert.match(await msg(page), /one of your No corgi paws/); assert.equal((await cells(page))[spot(0)], 0);
  await page.screenshot({ path: join(OUT, 'play.png') });
  await play(page, 'c:1'); assert.deepEqual(await on(page), [true, false], 'every level opens on No corgi');
  await ctx.close();
}

// ---------- 4. layout ----------
for (const [w, h] of [[390, 844], [402, 874], [390, 664], [375, 667], [320, 568], [820, 1180]]) {
  const { ctx, page } = await open(base({ twoPaws: { asked: 1 } }), { w, h });
  await play(page, 'c:1');
  const at = async (text) => { await page.evaluate((t) => window.__t.say(t, false, true), text); return page.evaluate(() => {
    const q = (s) => document.querySelector(s).getBoundingClientRect(), b = q('#board'), c = q('.pched svg'), mid = (r) => r.left + r.width / 2;
    return { off: Math.abs(mid(c) - mid(b)), left: c.left + c.width * 0.09 - q('.prime b').right, right: q('.maybe b').left - (c.right - c.width * 0.09), tools: q('.tools').top, up: c.top + c.height * 0.12 - b.bottom, wide: document.getElementById('play').scrollWidth - window.innerWidth };
  }); };
  const quiet = await at(''), one = await at('One more corgi to go!'), two = await at('Look at the green yard. Every spot it has left is in one row. (Confined)');
  assert.ok(quiet.off < 1, `Cheddar is centered at ${w}: ${quiet.off}`);
  assert.ok(quiet.left > 4 && quiet.right > 4, `both names clear of Cheddar at ${w}: ${JSON.stringify(quiet)}`);
  assert.equal(quiet.tools, one.tools, 'a one-line hint moves nothing');
  if (h > 720) assert.ok(two.tools - quiet.tools < 1, `a two-line hint moves nothing at ${w}`);
  assert.equal(await page.locator('.pched .corgi').count(), 1);
  assert.match(await page.innerHTML('.pched'), /#7B5CE0/i, 'he wears the wizard hat');
  await ctx.close();
}

// ---------- 5. the lesson ----------
const lessonThrough = async (page) => {
  const L = (i) => tap(page, i, '#lboard'), say = () => page.textContent('#l-msg'), step = () => page.textContent('#l-sub'), half = async (k) => { await page.click(`#l-switch .sw[data-k="${k}"]`); await tick(page); };
  assert.equal(await step(), 'Step 1 of 4');
  await half(1); await L(23); assert.match(await say(), /No corgi first/);
  await half(0); await L(0); assert.match(await say(), /glowing spots/);
  await L(23); await L(24); await tick(page, 1600); assert.equal(await step(), 'Step 2 of 4');
  await L(18); assert.match(await say(), /Maybe first/);
  assert.ok(await page.locator('#l-switch .maybe.want').count(), 'the half it needs is pointed out');
  await half(1); await L(18); await L(19); await tick(page, 1600); assert.equal(await step(), 'Step 3 of 4');
  assert.equal(await page.locator('#lboard .sng').count(), 1); assert.equal(await page.locator('#lboard .sn-d').count(), 3);
  await L(19); await L(19); assert.match(await say(), /No corgi/);
  await half(0); await L(19); await tick(page, 1600); assert.equal(await step(), 'Step 4 of 4');
  await L(18); assert.equal(await step(), 'Step 4 of 4', 'one tap is not enough');
  await page.dblclick('#lboard .cell:nth-child(19)'); await tick(page, 1600);
  await page.waitForSelector('#pw-go');
};
{
  const { ctx, page } = await open(base());
  await play(page, 'c:1');
  assert.match(await page.textContent('#lcard'), /two paws/);
  await page.screenshot({ path: join(OUT, 'offer.png') });
  await page.click('#lc-go'); await lessonThrough(page);
  await page.screenshot({ path: join(OUT, 'lesson-done.png') });
  assert.match(await page.textContent('#sheet'), /\+5 coins/);
  assert.equal(await page.textContent('#pw-go'), 'Play my puzzle');
  await page.click('#pw-go'); assert.equal(await page.evaluate(() => document.body.dataset.screen), 'play');
  assert.equal(await page.locator('#lcard').count(), 0, 'not offered again');
  let d = await saved(page); assert.deepEqual([d.coins, d.twoPaws.done, d.twoPaws.paid], [505, 1, 1]); assert.equal(d.lessons?.paws, undefined);
  await page.click('#play .back'); await page.evaluate(() => document.getElementById('go-tricks').click());
  assert.match(await page.textContent('#t-paws'), /Learned/);
  await page.click('#t-paws'); await lessonThrough(page);
  assert.doesNotMatch(await page.textContent('#sheet'), /coins/); await page.click('#pw-go');
  assert.equal(await page.evaluate(() => document.body.dataset.screen), 'tricks');
  assert.equal((await saved(page)).coins, 505, 'paid once');
  await ctx.close();
}
{ // Not now, and playing on: asked once either way. A kid gets their own offer, words and coins.
  const { ctx, page } = await open(base(), { player: 'holden', others: { 'corgidoku:v1:holden': base({ settings: { mode: 'kids', timer: true } }) } });
  await play(page, 'kc:1'); assert.match(await page.textContent('#lcard'), /Want to try them/);
  await page.click('#lc-no'); await play(page, 'kc:1'); assert.equal(await page.locator('#lcard').count(), 0);
  assert.equal((await saved(page)).twoPaws, undefined, 'the grown-up still gets the offer');
  await page.click('#play .back'); await page.evaluate(() => document.getElementById('go-tricks').click());
  await page.click('#t-paws'); assert.match(await page.textContent('#l-msg'), /Orange only fits/); await lessonThrough(page);
  assert.match(await page.textContent('#sheet'), /\+10 coins/);
  await ctx.close();
}
{ // The welcome tour: rules (all but the last board done), then the two paws, then Last spot.
  const { ctx, page } = await open(base({ seenHelp: false, lessons: { 0: { seen: 1, board: 9 } } }));
  await play(page, 'c:1'); assert.match(await page.textContent('#sheet'), /your two paws/);
  await page.click('#g-tour');
  for (const b of ['#l-watch', '#l-next', '#l-next', '#l-go']) { await page.waitForSelector(b); await tick(page); await page.click(b); }
  for (const i of await page.evaluate(() => [...document.querySelectorAll('#lboard .cell')].map((c, k) => (c.querySelector('.corgi') ? k : -1)).filter((k) => k >= 0))) { if (await page.locator('#l-next').count()) break; await tap(page, i, '#lboard'); }
  await tick(page); await page.click('#l-next');
  assert.match(await page.textContent('#lf-next'), /Your two paws/);
  await page.click('#lf-next'); await lessonThrough(page);
  assert.match(await page.textContent('#pw-go'), /Last spot/);
  await page.click('#pw-go'); assert.match(await page.textContent('#lesson h2'), /Last spot/);
  await ctx.close();
}

// ---------- 6. the Closet and Records ----------
{
  const E = (o) => ({ id: 'd:2026-12-20', k: 'daily', md: 'cozy', d: '2026-12-20', at: '2026-12-20T12:00:00.000Z', n: 5, st: 12, t: 90, m: 0, sl: 0, sa: 0, tp: 30, cp: 5, pw: 15, pwb: 5, un: 0, pwx: 4, pxb: 3, pwr: 6, prb: 4, ap: 1, rx: 0, fit: {}, v: '1.72', ...o });
  const { ctx, page } = await open(base({ twoPaws: { asked: 1 }, log: [E()] }));
  await page.evaluate(() => document.getElementById('go-closet').click()); await page.click('.ctab[data-t="paws"]');
  assert.deepEqual(await page.locator('.pslot small').allTextContents(), ['No corgi', 'Maybe']);
  await page.click('.pslot[data-k="1"]'); await page.click('.ptile[data-look="holo"]');
  await page.click('[data-e="black"]');
  let d = await saved(page); assert.deepEqual([d.paws, d.pawEdge], [['plum', 'holo'], [null, 'black']]);
  await page.screenshot({ path: join(OUT, 'closet.png') });
  await page.click('#p-reset'); await page.locator('#sheet .cta').first().click();
  d = await saved(page); assert.deepEqual([d.paws, d.pawEdge], [['plum', 'blue'], [null, null]]);
  await page.click('#closet .back'); await page.evaluate(() => document.querySelector('#go-records,#go-rec,[id*="record"]').click());
  const tiles = Object.fromEntries(await page.evaluate(() => [...document.querySelectorAll('#records .rtiles>div')].map((x) => [x.querySelector(':scope>span').textContent, x.querySelector('b').textContent])));
  assert.equal(tiles['No corgi paws per corgi'], '2'); assert.equal(tiles['Accuracy · auto paws on'], '90%');
  assert.equal(tiles['Wrong paws per solve'], '1'); assert.equal(tiles['Paws back per solve'], '2');
  assert.doesNotMatch(await page.textContent('#records'), /all colors|Prime/);
  await page.screenshot({ path: join(OUT, 'records.png'), fullPage: true });
  await ctx.close();
}
await browser.close();
assert.deepEqual(errors, [], 'no console errors');
console.log(`twopaws browser tests passed (screenshots in ${OUT})`);
