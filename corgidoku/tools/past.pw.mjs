// The day streak and Past days (v1.80) in the browser at 390×844: node tools/past.pw.mjs [--chrome /path] [--out /tmp/past]
// Needs Playwright and a static server for this folder (default http://localhost:8765/):
//   python3 -m http.server 8765        (from corgidoku/)
// Checks, on Jan 2, 2027 (Jonathan's report: Cozy and Hard 58, Extreme 45, and Past days ending on Nov 19): a day missed
// more than 45 days ago can be found in Past days and solved, and joins the streak up again; Past days goes back to the
// first daily in every mode; Start over on a solved day keeps its ✓, its time and the streak, and a day cleared that way
// before v1.80 counts again; a day never finished still breaks it; no console errors.
import { mkdirSync, readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { testPage } from './page.mjs';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const arg = (k, d) => { const i = process.argv.indexOf(`--${k}`); return i > 0 ? process.argv[i + 1] : d; };
const URL = arg('url', 'http://localhost:8765/'), OUT = arg('out', '/tmp/past');
mkdirSync(OUT, { recursive: true });
const XT = JSON.parse(readFileSync(join(ROOT, 'puzzles-extreme.json')));
const NOW = '2027-01-02T09:00:00', TODAY = '2027-01-02', FIRST = '2026-11-05';
const addDays = (iso, k) => new Date(Date.parse(iso) + k * 864e5).toISOString().slice(0, 10);
const daysTo = (a, b) => { const out = []; for (let d = a; d <= b; d = addDays(d, 1)) out.push(d); return out; };

const browser = await chromium.launch({ executablePath: arg('chrome', '/usr/bin/google-chrome') });
const errors = [];
const done = (d, o = {}) => ({ cells: '', treats: 3, elapsed: 125, solved: true, best: 125, mistakes: 0, hints: 0, solvedAt: d, lg: 1, ...o });
// Every daily from Nov 5 through yesterday in all three modes; `edit` then changes the Extreme ones.
function save(edit = () => {}, mode = 'extreme') {
  const progress = {};
  for (const pre of ['d', 'hd', 'xd']) for (const d of daysTo(FIRST, addDays(TODAY, -1))) progress[`${pre}:${d}`] = done(d);
  edit(progress);
  const paid = Object.fromEntries(Object.keys(progress).map((k) => [k, 20]));
  return { weekHi: '9999-12-31', zoomCatchHi: '9999-12-31', seenHelp: true, seenExtreme: true, seenPaws: true, seenWild: true, seenZoom: true, twoPaws: { asked: 1 }, thanks: { 'cord-2026': '2026-12-14' }, shopV: 3, coins: 500, settings: { mode, name: 'Sam' }, progress, paid, weeks: {} };
}
async function open(store, player = null) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, serviceWorkers: 'block', timezoneId: 'America/New_York' });
  await testPage(ctx, errors);
  await ctx.addInitScript(([s, p]) => {
    if (sessionStorage.getItem('seeded')) return;
    sessionStorage.setItem('seeded', '1');
    localStorage.clear();
    for (const [k, v] of Object.entries(s)) localStorage.setItem(k, JSON.stringify(v));
    if (p) localStorage.setItem('corgidoku:player', p);
  }, [store, player]);
  const page = await ctx.newPage();
  await page.clock.install({ time: new Date(`${NOW}-05:00`) });
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto(URL);
  await page.waitForSelector('#go-climb');
  await page.waitForTimeout(300);
  return { ctx, page };
}
const streakOn = async (page) => Number(await page.locator('.stat', { hasText: 'Day streak' }).locator('b').innerText());
const tab = async (page, m) => { await page.click(`.mode[data-m="${m}"]`); await page.waitForTimeout(600); };
const row = (page, pid) => page.locator(`#past [data-pid="${pid}"]`);
const GAP = '2026-11-17'; // today isn't solved yet, so 45 days back from yesterday is Nov 18

// ---------- 1. the report: a day missed too long ago to see ----------
{
  const { ctx, page } = await open({ 'corgidoku:v1': save((p) => { delete p[`xd:${GAP}`]; }) });
  assert.equal(await streakOn(page), 45, 'Extreme, as reported');
  await tab(page, 'cozy'); assert.equal(await streakOn(page), 58, 'Cozy, as reported');
  await tab(page, 'hard'); assert.equal(await streakOn(page), 58, 'Hard, as reported');
  await tab(page, 'extreme');
  await page.click('#go-past');
  const pids = await page.locator('#past .item').evaluateAll((els) => els.map((e) => e.dataset.pid));
  assert.deepEqual(pids, daysTo(FIRST, TODAY).reverse().map((d) => `xd:${d}`), 'every day back to the first one');
  assert.doesNotMatch(await row(page, `xd:${GAP}`).innerText(), /✓/, 'the missed day shows');
  assert.match(await row(page, 'xd:2026-11-16').innerText(), /✓ 2:05/);
  await row(page, `xd:${GAP}`).scrollIntoViewIfNeeded();
  await page.screenshot({ path: `${OUT}/past-gap.png` });
  // Solve it for real.
  await row(page, `xd:${GAP}`).click();
  await page.waitForSelector('#board > *');
  const b = XT.daily.find((p) => p.date === GAP), s = [...b.s].map(Number);
  for (let r = 0; r < b.n; r++) await page.locator('#board > *').nth(r * b.n + s[r]).dblclick();
  await page.waitForFunction((pid) => JSON.parse(localStorage.getItem('corgidoku:v1')).progress[pid]?.solved, `xd:${GAP}`);
  await page.reload(); await page.waitForSelector('#go-climb'); await page.waitForTimeout(300);
  assert.equal(await streakOn(page), 58, 'a late solve joins the two halves up');
  await page.screenshot({ path: `${OUT}/home-after.png` });
  await ctx.close();
  console.log('✓ the report: 58 / 58 / 45; the missed day is in Past days, and solving it makes Extreme 58');
}

// ---------- 2. Start over on a solved day ----------
{
  const { ctx, page } = await open({ 'corgidoku:v1': save() });
  assert.equal(await streakOn(page), 58);
  const pid = 'xd:2026-12-20';
  await page.click('#go-past'); await row(page, pid).click();
  await page.waitForSelector('#restart');
  await page.click('#restart'); await page.click('#ok');
  await page.waitForFunction((k) => JSON.parse(localStorage.getItem('corgidoku:v1')).progress[k].solved === false, pid);
  await page.click('#play .back'); await page.waitForSelector('#go-climb'); await page.waitForTimeout(300);
  assert.equal(await streakOn(page), 58, 'Start over keeps the streak');
  await page.click('#go-past');
  assert.match(await row(page, pid).innerText(), /✓ 2:05/, 'and the day keeps its ✓ and time');
  await ctx.close();
  console.log('✓ Start over on a solved day keeps the streak, the ✓ and the time');
}

// ---------- 3. a day cleared before v1.80 comes back; one never finished doesn't ----------
{
  const a = await open({ 'corgidoku:v1': save((p) => { p[`xd:${GAP}`] = done(GAP, { solved: false, elapsed: 130 }); }) });
  assert.equal(await streakOn(a.page), 58, 'cleared by Start over: counts again by itself');
  await a.ctx.close();
  const b = await open({ 'corgidoku:v1': save((p) => { p[`xd:${GAP}`] = { cells: '', treats: 2, elapsed: 40, solved: false, mistakes: 1, hints: 0 }; }) });
  assert.equal(await streakOn(b.page), 45, 'started and never finished: still a gap');
  await b.page.click('#go-past');
  assert.match(await row(b.page, `xd:${GAP}`).innerText(), /…/);
  await b.ctx.close();
  console.log('✓ a day cleared by Start over counts again; one never finished is still a gap');
}

// ---------- 4. a kid's Chill list goes back to its first day too ----------
{
  const { ctx, page } = await open({ 'corgidoku:v1:holden': { ...save(), progress: {}, paid: {}, settings: { mode: 'kids' } } }, 'holden');
  await page.click('#go-past');
  assert.equal(await page.locator('#past .item').last().getAttribute('data-pid'), 'kd:2026-10-01');
  await ctx.close();
  console.log('✓ a kid on Chill');
}

await browser.close();
assert.deepEqual(errors, [], 'no console errors');
console.log('All good. Screenshots in', OUT);
