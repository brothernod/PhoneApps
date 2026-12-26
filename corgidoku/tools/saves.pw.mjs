// Saves (ui/store.js, ui/saves.js) in the browser: node tools/saves.pw.mjs [--chrome /path]
// Needs Playwright, Chrome and `python3 -m http.server 8765` in this folder.
//   1. paw marks, the clock and Undo are written with a short pause, many at once; a corgi, a mistake and leaving the
//      board at once; and whatever is waiting when the app goes away.
//   2. a phone with no room: the game goes on, a bar says so, the backup code has what the phone couldn't keep, and the
//      bar goes when saving works again.
//   3. putting a backup back: everything is swapped and nothing old is written over it; if it doesn't fit, nothing changes.
//   4. two tabs: the older one stops saving and says so; "Play here instead" swaps them.
import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { testPage } from './page.mjs';

const arg = (k, d) => { const i = process.argv.indexOf(`--${k}`); return i > 0 ? process.argv[i + 1] : d; };
const URL = arg('url', 'http://localhost:8765/'), KEY = 'corgidoku:v1', KID = 'corgidoku:v1:holden';
const browser = await chromium.launch({ executablePath: arg('chrome', '/usr/bin/google-chrome') });
const errors = [];
const base = (x = {}) => ({ weekHi: '9999-12-31', zoomCatchHi: '9999-12-31', seenHelp: true, seenExtreme: true, seenPaws: true, seenWild: true, seenZoom: true, twoPaws: { asked: 1 }, shopV: 3, coins: 500, progress: {}, paid: {}, summits: {}, owned: [], worn: {}, log: [], logV: 1, uid: '00112233445566aa',
  lessonSnooze: Object.fromEntries([1, 2, 3, 4, 5, '6a', '6b', '6c'].map((k) => [k, '2099-01-01'])), settings: { mode: 'cozy', timer: true, name: 'Marc', autoPaws: true }, ...x });
async function open(store = { [KEY]: base() }) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block', timezoneId: 'America/New_York', permissions: ['clipboard-read', 'clipboard-write'] });
  await testPage(ctx, errors, { hooks: true });
  await ctx.addInitScript((s) => {
    if (!sessionStorage.getItem('seeded')) { sessionStorage.setItem('seeded', '1'); if (!localStorage.getItem('corgidoku:v1')) for (const [k, v] of Object.entries(s)) localStorage.setItem(k, JSON.stringify(v)); }
    // every write of a save is counted; __full makes the phone run out of room
    const set = Storage.prototype.setItem; window.__writes = 0;
    Storage.prototype.setItem = function (k, v) { if (String(k).startsWith('corgidoku:v1')) { if (window.__full && String(v).length > window.__full) throw new DOMException('full', 'QuotaExceededError'); window.__writes++; } return set.call(this, k, v); };
  }, store);
  return ctx;
}
async function tab(ctx) {
  const page = await ctx.newPage(); page.setDefaultTimeout(10000);
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.clock.install({ time: new Date('2027-02-10T10:00:00-05:00') });
  await page.goto(URL); await page.waitForSelector('#go-climb'); await page.clock.pauseAt(new Date('2027-02-10T10:01:00-05:00'));
  return page;
}
const stored = (page, k = KEY) => page.evaluate((k) => JSON.parse(localStorage.getItem(k)), k); // exactly what's written, nothing hurried
const prog = async (page) => (await stored(page)).progress['d:2027-02-10'];
const writes = async (page) => { const n = await page.evaluate(() => { const n = window.__writes; window.__writes = 0; return n; }); return n; };
const board = async (page) => { await page.click('#go-daily'); await page.waitForSelector('#board .cell'); return page.evaluate(() => { const g = window.__t.G(); return { n: g.n, sol: g.sol.map((c, r) => r * g.n + c) }; }); };
const cell = (page, i) => page.locator('#board > .cell').nth(i);

// ---------- 1. when things are written ----------
{
  const ctx = await open(), page = await tab(ctx), { n, sol } = await board(page), free = [...Array(n * n).keys()].filter((i) => !sol.includes(i));
  await page.clock.runFor(700); await writes(page);
  await cell(page, free[0]).click(); await page.clock.runFor(200); assert.equal(await writes(page), 0, 'a mark waits for a pause'); assert.equal((await prog(page))?.cells?.includes('1') ?? false, false);
  await page.clock.runFor(300); assert.equal(await writes(page), 1); assert.equal((await prog(page)).cells[free[0]], '1', 'then it is in');
  // twelve marks in two seconds or so: a write or two, not twelve
  for (let k = 1; k <= 12; k++) { await cell(page, free[k]).click(); await page.clock.runFor(180); }
  const few = await writes(page); assert.ok(few >= 1 && few <= 2, `${few} writes for 12 quick marks`);
  await page.clock.runFor(500); await writes(page); for (let k = 1; k <= 12; k++) assert.equal((await prog(page)).cells[free[k]], '1');
  // the clock: once every 5 s (it was twice)
  await page.clock.runFor(20000); const tick = await writes(page); assert.ok(tick <= 5, `${tick} writes in 20 quiet seconds`);
  // a corgi: at once. A wrong one too.
  await cell(page, sol[0]).dblclick(); assert.ok((await writes(page)) >= 1); assert.equal((await prog(page)).cells[sol[0]], '3', 'a corgi is saved the moment it lands');
  await page.clock.runFor(700); await writes(page);
  const bad = await page.evaluate((sol) => window.__t.G().cells.findIndex((v, i) => v === 0 && !sol.includes(i)), sol); // an open spot with no corgi
  await cell(page, bad).dblclick(); assert.equal((await prog(page)).mistakes, 1, 'a mistake too');
  // a mark, then straight home: saved on the way out
  await page.clock.runFor(700); await cell(page, free[20]).click(); await page.click('#play .back'); assert.equal((await prog(page)).cells[free[20]], '1', 'leaving the board saves it');
  // a mark, and the app is gone (home button, swiped away)
  await page.click('#go-daily'); await cell(page, free[21]).click();
  await page.evaluate(() => { Object.defineProperty(document, 'hidden', { value: true, configurable: true }); document.dispatchEvent(new Event('visibilitychange')); });
  assert.equal((await prog(page)).cells[free[21]], '1', 'so does going to the background');
  await page.evaluate(() => { Object.defineProperty(document, 'hidden', { value: false, configurable: true }); document.dispatchEvent(new Event('visibilitychange')); });
  await cell(page, free[22]).click(); await page.reload(); await page.waitForSelector('#go-climb'); assert.equal((await prog(page)).cells[free[22]], '1', 'and closing the page');
  // someone else picks up the phone right after a mark: it stays with the player who made it
  await page.click('#go-daily'); await cell(page, free[23]).click(); await page.click('#play .back'); await page.click('#go-set'); await page.click('.players [data-p=holden]'); await page.waitForSelector('#go-climb'); await page.clock.runFor(3000);
  assert.equal((await prog(page)).cells[free[23]], '1'); assert.equal((await stored(page, KID)).progress['d:2027-02-10'], undefined);
  await ctx.close(); console.log('1. marks are written together, everything that counts at once');
}
// ---------- 2. no room ----------
{
  const ctx = await open(), page = await tab(ctx), { sol } = await board(page);
  assert.equal(await page.locator('#nosave').count(), 0);
  await page.evaluate(() => { window.__full = 1; }); await cell(page, sol[0]).dblclick();
  assert.match(await page.locator('#nosave').innerText(), /isn't being saved/); await cell(page, sol[1]).dblclick(); assert.equal(await page.locator('#nosave').count(), 1, 'one bar, and the game goes on');
  await page.click('#nosave'); await page.click('#ns-copy'); await page.waitForSelector('#okb'); await page.click('#okb');
  const code = await page.evaluate(() => navigator.clipboard.readText()), all = JSON.parse(Buffer.from(code, 'base64').toString('utf8'));
  assert.equal(JSON.parse(all[KEY]).progress['d:2027-02-10'].cells[sol[1]], '3', 'the code has the corgi the phone couldn\'t save');
  await page.evaluate(() => { window.__full = 0; }); await cell(page, sol[2]).dblclick(); assert.equal(await page.locator('#nosave').count(), 0, 'saving works again: the bar is gone'); assert.equal((await prog(page)).cells[sol[1]], '3');
  await ctx.close(); console.log('2. no room: a bar, a backup code with everything in it');
}
// ---------- 3. a backup ----------
{
  const ctx = await open({ [KEY]: base({ coins: 77 }), 'corgidoku:names': { holden: 'Hal' } }), page = await tab(ctx), { sol } = await board(page);
  await cell(page, sol[0]).dblclick(); await page.click('#play .back');
  const code = Buffer.from(JSON.stringify({ [KEY]: JSON.stringify(base({ coins: 4321 })), [KID]: JSON.stringify(base({ coins: 9, settings: { mode: 'kids' } })) })).toString('base64');
  const restore = async () => { await page.click('#go-set'); await page.click('#s-restore'); await page.fill('#r-code', code); await page.click('#r-go'); await page.click('#ok'); };
  const all = () => page.evaluate(() => JSON.stringify(Object.keys(localStorage).sort().map((k) => [k, localStorage.getItem(k)]))), before = await all();
  // It fits only halfway: back to how it was, and it says so.
  await page.evaluate(() => { const set = Storage.prototype.setItem; let k = 0; Storage.prototype.setItem = function (a, b) { if (String(b).includes('4321') || k) { if (k++ === 1) { k = 0; Storage.prototype.setItem = set; throw new DOMException('full', 'QuotaExceededError'); } } return set.call(this, a, b); }; });
  await restore(); assert.match(await page.locator('#sheet').innerText(), /no room for that backup, so nothing was changed/); assert.equal(await all(), before, 'every save as it was'); await page.click('#r-no');
  await Promise.all([page.waitForEvent('load'), restore()]); await page.waitForSelector('#go-climb');
  assert.equal((await stored(page)).coins, 4321); assert.equal((await stored(page, KID)).coins, 9); assert.equal(await page.evaluate(() => localStorage.getItem('corgidoku:names')), null, 'the backup replaces everything');
  await ctx.close(); console.log('3. a backup goes in whole or not at all');
}
// ---------- 4. two tabs ----------
{
  const ctx = await open(), one = await tab(ctx), { sol } = await board(one); await cell(one, sol[0]).dblclick();
  const two = await tab(ctx); await one.waitForSelector('#elsewhere'); assert.match(await one.locator('#elsewhere').innerText(), /open in another tab/);
  assert.equal(await two.locator('#elsewhere').count(), 0, 'the newer tab plays');
  await board(two); await cell(two, sol[1]).dblclick(); await writes(one);
  await one.evaluate(() => { window.__t.G().cells.fill(0); dispatchEvent(new Event('pagehide')); }); await one.clock.runFor(60000); await one.evaluate(() => { Object.defineProperty(document, 'hidden', { value: true, configurable: true }); document.dispatchEvent(new Event('visibilitychange')); });
  assert.equal(await writes(one), 0, 'the older tab writes nothing any more'); assert.equal((await prog(two)).cells[sol[1]], '3');
  await Promise.all([one.waitForEvent('load'), one.click('#bring-back')]); await one.waitForSelector('#go-climb'); await two.waitForSelector('#elsewhere'); assert.equal(await one.locator('#elsewhere').count(), 0);
  assert.equal((await prog(one)).cells[sol[1]], '3', 'with everything the other tab did');
  await ctx.close(); console.log('4. two tabs: only the last one opened plays and saves');
}
await browser.close();
assert.deepEqual(errors, [], 'no errors');
console.log('saves.pw: all good');
