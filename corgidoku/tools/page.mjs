// Shared by the browser tests (tools/*.pw.mjs).
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

export const LIVE = 'https://corgidoku-board.brothernod.workers.dev'; // the family's real board: no test may reach it

// Call this on every browser context, before its first page. errors = the list the test checks is empty at the end.
//   - A request that goes to the live board is refused, and is an error.
//   - blank (on by default): the live board's address is taken out of the app too (FAMILY_API in config.js), so "no
//     board yet" means no Family switch. A test with its own Worker gives its address with an invite's &api= or fam.api.
//   - hooks: window.__t = { play, say, G(), db() }, a way into the game that's running.
// Releases before v1.77 (all of the game in app.js) work too: two tests open an old release next to this one.
export async function testPage(ctx, errors, { blank = true, hooks = false } = {}) {
  const edit = (glob, f) => ctx.route(glob, async (r) => { const res = await r.fetch(); r.fulfill({ response: res, body: f(await res.text()) }); });
  const noApi = (t) => (blank ? t.replace(/const FAMILY_API = '[^']*';/, "const FAMILY_API = '';") : t);
  if (blank) await edit('**/config.js*', noApi);
  if (hooks) await edit('**/main.js*', (t) => t + NEW_HOOKS);
  if (blank || hooks) await edit('**/app.js*', (t) => noApi(t) + (hooks ? OLD_HOOKS : '')); // before v1.77
  await ctx.route(`${LIVE}/**`, (r) => { errors.push(`reached the live board: ${r.request().url()}`); r.abort(); });
}
const OLD_HOOKS = '\nwindow.__t = { play, say, G: () => G, db: () => db };';
const NEW_HOOKS = `
import { play as tPlay } from './ui/play.js';
import * as tGame from './ui/game.js';
import * as tStore from './ui/store.js';
window.__t = { play: tPlay, say: tGame.say, G: () => tGame.G, db: () => tStore.db };`;

// A player's save, as it would be if the app were closed right now (paw marks are written with a short delay, and at
// once when the app goes away: ui/store.js saveSoon).
export const readSave = (page, key = 'corgidoku:v1') => page.evaluate((k) => { dispatchEvent(new Event('pagehide')); return JSON.parse(localStorage.getItem(k)); }, key);

// The version of the app in a folder (config.js; app.js before v1.77).
export function versionOf(dir) {
  const f = ['config.js', 'app.js'].map((x) => join(dir, x)).find((x) => existsSync(x) && /const VERSION = '/.test(readFileSync(x, 'utf8')));
  return readFileSync(f, 'utf8').match(/const VERSION = '([\d.]+)'/)[1];
}
