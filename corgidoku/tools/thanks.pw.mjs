// Halina's delivery cap and uniform (v1.67) after the takeover's removal (v1.73, once she'd seen it), at 390×844:
//   node tools/thanks.pw.mjs [--chrome /path] [--out /tmp/thanks]
// Needs Playwright, Chrome and `python3 -m http.server 8765` in this folder. app.js is served with FAMILY_API blank
// and the live Worker is blocked. Checks: no takeover and no replay row for anyone; a player who owns the gifts
// keeps them in the Closet, tagged, with no Buy button, and can wear them; a player who doesn't never sees them.
import { mkdirSync } from 'node:fs';
import assert from 'node:assert/strict';
import { chromium } from 'playwright';

const arg = (k, d) => { const i = process.argv.indexOf(`--${k}`); return i > 0 ? process.argv[i + 1] : d; };
const URL = arg('url', 'http://localhost:8765/'), OUT = arg('out', '/tmp/thanks');
mkdirSync(OUT, { recursive: true });
const browser = await chromium.launch({ executablePath: arg('chrome', '/usr/bin/google-chrome') });
const errors = [];
const base = (x = {}) => ({ weekHi: '9999-12-31', zoomCatchHi: '9999-12-31', seenHelp: true, seenExtreme: true, seenPaws: true, seenWild: true, seenZoom: true, twoPaws: { asked: 1 }, shopV: 3, coins: 500, progress: {}, paid: {}, summits: {}, log: [], owned: [], worn: {}, ...x });
async function open(store) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, serviceWorkers: 'block', timezoneId: 'America/New_York' });
  await ctx.addInitScript((s) => { if (sessionStorage.getItem('seeded')) return; sessionStorage.setItem('seeded', '1'); localStorage.clear(); localStorage.setItem('corgidoku:v1', JSON.stringify(s)); }, store);
  await ctx.route('**/app.js', async (r) => { const res = await r.fetch(); r.fulfill({ response: res, body: (await res.text()).replace(/const FAMILY_API = '[^']*';/, "const FAMILY_API = '';") }); });
  await ctx.route('https://corgidoku-board.brothernod.workers.dev/**', (r) => r.abort());
  const page = await ctx.newPage();
  page.setDefaultTimeout(10000);
  await page.clock.install({ time: new Date('2026-12-22T15:00:00-05:00') });
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto(URL); await page.waitForSelector('#go-climb', { state: 'attached' });
  await page.clock.runFor(3000);
  assert.equal(await page.locator('.wintro').count(), 0, 'no takeover');
  await page.click('#go-set'); assert.equal(await page.locator('#s-thanks').count(), 0, 'no replay row'); await page.click('#s-done');
  await page.click('#go-closet');
  return { ctx, page };
}
const save = (page) => page.evaluate(() => JSON.parse(localStorage.getItem('corgidoku:v1')));

{ // Halina: a blank name, the gifts hers, seen or (just in case) never marked as seen.
  for (const thanks of [{ 'cord-2026': '2026-12-20' }, undefined]) {
    const { ctx, page } = await open(base({ settings: { mode: 'cozy', timer: true, name: '' }, owned: ['dcap', 'duniform'], thanks }));
    for (const [tab, id, name] of [['head', 'dcap', 'Delivery cap'], ['neck', 'duniform', 'Delivery uniform']]) {
      await page.click(`#closet .ctab[data-t="${tab}"]`);
      const tile = page.locator(`#closet .ctile[data-id="${id}"]`);
      assert.match(await tile.innerText(), new RegExp(`${name}\\s*Yours\\s*Thank-you gift · Dec 2026`));
      await tile.click();
      assert.equal((await save(page)).worn[tab], id); assert.equal(await page.locator('#c-buy').count(), 0, 'no Buy button');
      await page.screenshot({ path: `${OUT}/closet-${tab}.png` });
    }
    await ctx.close();
  }
}
{ // Anyone else.
  const { ctx, page } = await open(base({ settings: { mode: 'cozy', timer: true, name: 'Sam' } }));
  for (const tab of ['head', 'neck']) { await page.click(`#closet .ctab[data-t="${tab}"]`); assert.doesNotMatch(await page.locator('#closet').innerText(), /Delivery/); }
  await ctx.close();
}
await browser.close();
assert.deepEqual(errors, []);
console.log(`thanks.pw passed (pictures in ${OUT})`);
