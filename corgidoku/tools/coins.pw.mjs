// Coin tuning (v1.51) in the browser at 390×844: node tools/coins.pw.mjs [--chrome /path] [--out /tmp/coins]
// Needs Playwright and a static server for this folder (default http://localhost:8765/):
//   python3 -m http.server 8765        (from corgidoku/)
// Checks: the win sheet's coin math (clean and messy Extreme hold), Start over / Snack break / Undo keeping
// the mistake count, the Cozy summit (summit party, then the unlock sheets, then the win sheet), Restart
// Climb then a re-solve paying only the improvement, the one-time raise party, a kid on Cozy with mistakes
// getting full pay, and no console errors. Screenshots go to --out.
import { mkdirSync, readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { testPage } from './page.mjs';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const arg = (k, d) => { const i = process.argv.indexOf(`--${k}`); return i > 0 ? process.argv[i + 1] : d; };
const URL = arg('url', 'http://localhost:8765/'), OUT = arg('out', '/tmp/coins');
mkdirSync(OUT, { recursive: true });
const X = JSON.parse(readFileSync(join(ROOT, 'puzzles-extreme.json'))), CZ = JSON.parse(readFileSync(join(ROOT, 'puzzles.json')));
const sol = (p) => [...p.s].map(Number);

const browser = await chromium.launch({ executablePath: arg('chrome', '/usr/bin/google-chrome') });
const errors = [];
const solved = (m = 0) => ({ solved: true, solvedAt: '2026-12-01', mistakes: m, cells: '', best: 60 });
// seenZoom and thanks: Zoomies Week (Dec 14-20) and Halina's special delivery (v1.67; a blank name is Halina) would
// open their takeovers over the test's taps. tools/zoom.pw.mjs and tools/thanks.pw.mjs cover those.
// zoomCatchHi (v1.70): the once-a-day Zoomies catch-up pop-up, which would open over the first tap until Dec 25.
const base = (extra = {}) => ({ weekHi: '9999-12-31', zoomCatchHi: '9999-12-31', seenHelp: true, seenExtreme: true, seenPaws: true, seenWild: true, seenZoom: true, thanks: { 'cord-2026': '2026-12-14' }, shopV: 3, coins: 500, scenes: ['lawn', 'beach', 'ocean', 'autumn', 'lava', 'snowy', 'night', 'aurora', 'canyon', 'clouds', 'space'], frames: [], settings: { mode: 'extreme', timer: false }, progress: {}, paid: {}, summits: {}, ...extra });

async function open(store, player = null) {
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
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', (e) => errors.push(String(e)));
  // A plain static server has no favicon; any other failed load counts.
  page.on('response', (r) => { if (r.status() >= 400 && !r.url().endsWith('/favicon.ico')) errors.push(`${r.status()} ${r.url()}`); });
  await page.goto(URL);
  await page.waitForSelector('#go-climb');
  return { ctx, page };
}
const db = (page, key = 'corgidoku:v1') => page.evaluate((k) => JSON.parse(localStorage.getItem(k)), key);
const tapTwice = (page, i) => page.locator('#board > *').nth(i).dblclick();
async function playHold(page, i) {
  await page.click('#go-climb');
  await page.locator(`.hold[data-i="${i}"]`).click();
  await page.waitForSelector('#board > *');
}
async function solveBoard(page, s, n) { for (let r = 0; r < n; r++) await tapTwice(page, r * n + s[r]); }
const wrongIn = (s, n) => (s[0] === 0 ? 1 : 0); // a wrong spot in row 0
const earnText = (page) => page.locator('#earn').innerText();

// ---------- 1. Extreme hold 87: one mistake, Undo/Start over keep it; then hold 88 clean ----------
{
  const p = {}, paid = {};
  for (let h = 1; h <= 86; h++) p[`xc:${h}`] = solved(), paid[`xc:${h}`] = 30;
  const { ctx, page } = await open({ 'corgidoku:v1': base({ progress: p, paid }) });
  await playHold(page, 87);
  const P = X.campaign[86], s = sol(P), n = P.n;
  await tapTwice(page, wrongIn(s, n));
  await page.waitForTimeout(800);
  await page.click('#undo');
  assert.equal((await db(page)).progress['xc:87'].mistakes, 1, 'Undo keeps the mistake');
  await page.click('#restart'); await page.click('#ok');
  assert.equal((await db(page)).progress['xc:87'].mistakes, 1, 'Start over keeps the mistake');
  await solveBoard(page, s, n);
  await page.waitForSelector('#earn', { timeout: 8000 });
  const t = await earnText(page);
  assert.match(t, /\+23 coins/); assert.match(t, /Extreme hold 87\n31 × 75% \(1 mistake\) = 23/); // v1.62: the sum on its own line
  await page.screenshot({ path: `${OUT}/1-messy-87.png` });
  // Start over and solve again: the mistake stays, so it's already paid.
  await page.click('#home3'); await playHold(page, 87);
  await page.click('#restart'); await page.click('#ok');
  await solveBoard(page, s, n);
  await page.waitForSelector('#earn', { timeout: 8000 });
  assert.match(await earnText(page), /Already paid/);
  await page.click('#next'); // hold 88, clean
  const Q = X.campaign[87];
  await page.waitForSelector('#board > *');
  await solveBoard(page, sol(Q), Q.n);
  await page.waitForSelector('#earn', { timeout: 8000 });
  const c = await earnText(page);
  assert.match(c, /Clean! Extreme hold 88\n31/);
  await page.screenshot({ path: `${OUT}/2-clean-88.png` });
  // The Climb shows the next hold's pay.
  await page.click('#home3'); await page.click('#go-climb');
  assert.match(await page.locator('.hpay').innerText(), /Next: .*32/);
  assert.match(await page.locator('#climb').innerText(), /2,000\s*coins/);
  await page.screenshot({ path: `${OUT}/3-climb.png` });
  await ctx.close();
}

// ---------- 2. Snack break keeps the mistakes ----------
{
  const { ctx, page } = await open({ 'corgidoku:v1': base({ settings: { mode: 'cozy', timer: false } }) });
  await playHold(page, 1);
  const P = CZ.campaign[0], s = sol(P), n = P.n;
  for (let k = 0, done = 0; done < 3; k++) { if (k !== s[0]) { await tapTwice(page, k); done++; await page.waitForTimeout(700); } }
  await page.waitForSelector('#again');
  await page.click('#again');
  assert.equal((await db(page)).progress['c:1'].mistakes, 3, 'Snack break keeps the mistakes');
  await solveBoard(page, s, n);
  await page.waitForSelector('#earn', { timeout: 8000 });
  assert.match(await earnText(page), /\+1 coins/, 'Cozy hold 1: 2 × 25% = 1');
  await ctx.close();
}

// ---------- 3. Cozy summit: summit party, then the unlock sheets, then the win sheet ----------
{
  const p = {}, paid = {};
  for (let h = 1; h <= 59; h++) p[`c:${h}`] = solved(), paid[`c:${h}`] = 10;
  const { ctx, page } = await open({ 'corgidoku:v1': base({ progress: p, paid, coins: 0, settings: { mode: 'cozy', timer: false } }) });
  await playHold(page, 60);
  const P = CZ.campaign[59];
  await solveBoard(page, sol(P), P.n);
  await page.waitForSelector('.cparty', { timeout: 8000 });
  await page.waitForTimeout(3200);
  assert.match(await page.locator('.cwin').innerText(), /Summit!/);
  assert.equal(await page.locator('#ccount').innerText(), '100');
  await page.screenshot({ path: `${OUT}/4-summit-party.png` });
  await page.click('#cp-ok');
  await page.waitForSelector('#u-use');
  assert.match(await page.locator('#sheet').innerText(), /New scene: Mountaintop/);
  await page.click('#u-later');
  assert.match(await page.locator('#sheet').innerText(), /New frame: Rainbow/);
  await page.click('#u-later');
  await page.waitForSelector('#earn');
  const t = await earnText(page);
  assert.match(t, /\+110 coins/); assert.match(t, /Summit bonus \+100/);
  assert.match(await page.locator('#sheet').innerText(), /Bonus Yards are open!\s*Endless extra boards, 10 coins each/);
  await page.screenshot({ path: `${OUT}/5-summit-win.png` });
  assert.equal((await db(page)).coins, 110);
  // ---------- 4. Restart Climb, then a re-solve pays only the improvement ----------
  await page.click('#home3');
  await page.click('#go-set'); await page.click('#s-reclimb'); await page.click('#ok');
  const d = await db(page);
  assert.equal(d.paid['c:60'], 10); assert.ok(!d.progress['c:60']);
  assert.ok(!(await page.locator('#go-bonus').count()), 'Bonus Yards closed');
  // Hold 1 was paid 1 before (seeded below 2): re-solve it clean.
  await page.evaluate(() => { const k = 'corgidoku:v1', x = JSON.parse(localStorage.getItem(k)); x.paid['c:1'] = 1; localStorage.setItem(k, JSON.stringify(x)); });
  await page.reload(); await page.waitForSelector('#go-climb');
  await playHold(page, 1);
  await solveBoard(page, sol(CZ.campaign[0]), CZ.campaign[0].n);
  await page.waitForSelector('#earn', { timeout: 8000 });
  assert.match(await earnText(page), /\+1 coins\s*\+1 for improving/);
  await page.screenshot({ path: `${OUT}/6-improving.png` });
  await ctx.close();
}

// ---------- 5. The one-time raise party ----------
{
  const p = {}, paid = {};
  for (let h = 1; h <= 60; h++) p[`c:${h}`] = solved(h % 3 ? 0 : 1), paid[`c:${h}`] = 1;
  for (let h = 1; h <= 34; h++) p[`xc:${h}`] = solved(h % 4 ? 0 : 2), paid[`xc:${h}`] = 1;
  for (const d of ['01', '02', '03']) p[`d:2026-12-${d}`] = { ...solved(), solvedAt: `2026-12-${d}` }, paid[`d:2026-12-${d}`] = 1;
  const { ctx, page } = await open({ 'corgidoku:v1': base({ shopV: 1, coins: 820, progress: p, paid, settings: { mode: 'cozy', timer: false, name: 'Halina' } }) });
  await page.waitForSelector('.cparty');
  await page.waitForTimeout(3400);
  const t = await page.locator('.cwin').innerText();
  assert.match(t, /Coins got a raise!/); assert.match(t, /Cozy Climb/); assert.match(t, /Summit reached!/); assert.match(t, /Summit bonus \+100/);
  assert.match(t, /Extreme Climb/); assert.match(t, /34 of 120 holds climbed/); assert.match(t, /3 dailies solved/);
  const d = await db(page);
  assert.equal(d.shopV, 3);
  assert.equal(Number((await page.locator('#ccount').innerText()).replace(/,/g, '')), d.coins - 820);
  await page.screenshot({ path: `${OUT}/7-raise.png` });
  await page.click('#cp-ok');
  await page.reload(); await page.waitForSelector('#go-climb'); await page.waitForTimeout(600);
  assert.equal(await page.locator('.cparty').count(), 0, 'the raise shows once');
  await ctx.close();
}
{
  // Reduced motion: the same card, no burst or falling coins, the total shown at once.
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, serviceWorkers: 'block', reducedMotion: 'reduce' });
  await testPage(ctx, errors, { blank: false });
  const p = {}, paid = {};
  for (let h = 1; h <= 40; h++) p[`kc:${h}`] = solved(), paid[`kc:${h}`] = 1; // the Chill summit: a kid's raise
  await ctx.addInitScript((s) => { if (!sessionStorage.getItem('x')) { sessionStorage.setItem('x', 1); localStorage.clear(); localStorage.setItem('corgidoku:player', 'holden'); localStorage.setItem('corgidoku:v1:holden', JSON.stringify(s)); } },
    base({ shopV: 1, progress: p, paid, settings: { mode: 'kids' } }));
  const page = await ctx.newPage(); page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto(URL); await page.waitForSelector('.cparty.still');
  assert.equal(await page.locator('.wburst').count(), 0);
  const t = await page.locator('.cwin').innerText();
  assert.match(t, /Chill Climb/); assert.match(t, /Summit bonus \+100/);
  assert.notEqual(await page.locator('#ccount').innerText(), '0', 'the total shows at once');
  await page.screenshot({ path: `${OUT}/9-kid-raise-still.png` });
  await ctx.close();
}

// ---------- 5b. v1.52: a kid who already had the v1.51 raise gets the kids' raise ----------
{
  const p = {}, paid = {};
  for (let h = 1; h <= 26; h++) p[`kc:${h}`] = solved(), paid[`kc:${h}`] = Math.max(15, Math.round(4 + (16 * (h - 1)) / 39));
  const { ctx, page } = await open({ 'corgidoku:v1:holden': base({ shopV: 2, coins: 300, progress: p, paid, settings: { mode: 'kids', timer: false } }) }, 'holden');
  await page.waitForSelector('.cparty'); await page.waitForTimeout(3400);
  const t = await page.locator('.cwin').innerText(), d = await db(page, 'corgidoku:v1:holden');
  assert.match(t, /Coins got a raise!/); assert.match(t, /Chill Climb/); assert.match(t, /26 of 40 holds climbed/);
  assert.equal(d.shopV, 3); assert.ok(d.coins > 300);
  assert.equal(Number((await page.locator('#ccount').innerText()).replace(/,/g, '')), d.coins - 300);
  await page.screenshot({ path: `${OUT}/10-kid-raise-v152.png` });
  await ctx.close();
}

// ---------- 5c. v1.60: a launch that never reaches home keeps the raise; then it shows before the weekly welcome ----------
{
  const p = {}, paid = {};
  for (let h = 1; h <= 60; h++) p[`c:${h}`] = solved(1), paid[`c:${h}`] = 1;
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, serviceWorkers: 'block' });
  await testPage(ctx, errors, { blank: false });
  await ctx.addInitScript((s) => { if (!sessionStorage.getItem('x')) { sessionStorage.setItem('x', 1); localStorage.clear(); localStorage.setItem('corgidoku:v1', JSON.stringify(s)); } },
    base({ weekHi: '', shopV: 1, coins: 400, progress: p, paid, settings: { mode: 'cozy', timer: false, name: 'Halina' } }));
  const page = await ctx.newPage(); page.on('pageerror', (e) => errors.push(String(e)));
  // 1st launch: the puzzles can't load (weak signal), so home never shows. The raise is paid and waits.
  await page.route('**/puzzles.json', (r) => r.abort());
  await page.goto(URL); await page.waitForFunction(() => /couldn't find the puzzles/.test(document.body.innerText));
  let d = await db(page);
  assert.equal(d.shopV, 3); assert.ok(d.coins > 400); assert.ok(d.raiseDue?.coins > 0, 'the raise waits in the save');
  assert.equal(d.coins - 400, d.raiseDue.coins);
  const owed = d.raiseDue.coins;
  // 2nd launch: the party, not the weekly welcome; the welcome after Later.
  await page.unroute('**/puzzles.json');
  await page.reload(); await page.waitForSelector('.cparty'); await page.waitForTimeout(3400);
  assert.match(await page.locator('.cwin').innerText(), /Coins got a raise!/);
  assert.equal(Number((await page.locator('#ccount').innerText()).replace(/,/g, '')), d.raiseDue.coins);
  assert.equal(await page.locator('#overlay.on').count(), 0, 'nothing waits under the party');
  d = await db(page); assert.equal(d.raiseDue, undefined, 'cleared once shown');
  await page.click('#cp-ok');
  await page.waitForSelector('#overlay.on .wkpips');
  assert.match(await page.locator('#sheet').innerText(), /Good (morning|afternoon|evening), Halina!/);
  await page.click('#wk-later');
  await page.reload(); await page.waitForSelector('#go-climb'); await page.waitForTimeout(800);
  assert.equal(await page.locator('.cparty').count(), 0, 'the raise shows once');
  // v1.61: Settings → Replay my coin raise shows it again with the same total, paying and saving nothing.
  const before = JSON.stringify(await db(page));
  await page.click('#go-set'); await page.click('#s-raise');
  await page.waitForSelector('.cparty'); await page.waitForTimeout(3400);
  assert.match(await page.locator('.cwin').innerText(), /a replay: already in your coins/);
  assert.equal(Number((await page.locator('#ccount').innerText()).replace(/,/g, '')), owed);
  await page.screenshot({ path: `${OUT}/11-raise-replay.png` });
  await page.click('#cp-ok'); await page.waitForSelector('#go-climb');
  const after = JSON.parse(JSON.stringify(await db(page)));
  assert.equal(JSON.stringify(after), before, 'the replay changes nothing in the save');
  await ctx.close();
}
{
  // Nothing to replay: no button.
  const { ctx, page } = await open({ 'corgidoku:v1': base({ settings: { mode: 'cozy', timer: false } }) });
  await page.click('#go-set'); await page.waitForSelector('#s-done');
  assert.equal(await page.locator('#s-raise').count(), 0);
  await ctx.close();
}

// ---------- 6. A kid on Cozy with mistakes gets full pay ----------
{
  const { ctx, page } = await open({ 'corgidoku:v1:holden': base({ settings: { mode: 'cozy', relaxed: true, timer: false } }) }, 'holden');
  await playHold(page, 1);
  const P = CZ.campaign[0], s = sol(P);
  for (let k = 0, done = 0; done < 2; k++) { if (k !== s[0]) { await tapTwice(page, k); done++; await page.waitForTimeout(700); } }
  await solveBoard(page, s, P.n);
  await page.waitForSelector('#earn', { timeout: 8000 });
  const t = await earnText(page);
  assert.match(t, /\+15 coins/); assert.match(t, /Cozy hold 1\n15 \(mistakes are free here!\)/);
  await page.screenshot({ path: `${OUT}/8-kid-cozy.png` });
  await ctx.close();
}

await browser.close();
const real = errors.filter((e) => !/^Failed to load resource: .* 404/.test(e)); // 404s are checked by URL above
assert.deepEqual(real, [], 'no console errors');
console.log(`coin browser tests passed (screenshots in ${OUT})`);
