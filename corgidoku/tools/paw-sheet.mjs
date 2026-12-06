// Render check for the paw looks (v1.47): draws paws the way the board does and saves PNGs.
//
//   node tools/paw-sheet.mjs --out /tmp/paws                 every paw, one sheet (all.png) + one PNG per paw
//   node tools/paw-sheet.mjs --out /tmp/paws --ids gold,cow --t 0,0.6,1.2   frames of the animation at those seconds
//   node tools/paw-sheet.mjs --out /tmp/paws --extra /path/draft.mjs        add draft looks (default export: { id: {...} })
//   --still   the Reduce Motion / Paw motion off look      --chrome /path/to/chrome   (default /usr/bin/google-chrome)
//
// Each paw's PNG: the paw big (160px) on white and on peach, with the White and Black edges, then a row of
// board cells at 10x10 size (36px cells, 48% paw = about 17px) on all 10 yard colors, then plum and orange
// starters on the same yards for comparison. Rendered at 3x, like an iPhone.
// Needs Playwright (npm i -g playwright) and Chrome. No server: files are served from disk by page.route.
import { readFileSync, mkdirSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const arg = (k, d) => { const i = process.argv.indexOf(`--${k}`); return i < 0 ? d : process.argv[i + 1]; };
const out = resolve(arg('out', 'paw-sheet'));
const ids = arg('ids', '');
const times = arg('t', '').split(',').filter(Boolean).map(Number);
const still = process.argv.includes('--still');
const extra = arg('extra', '');
mkdirSync(out, { recursive: true });

const YARDS = ['#FFA8D2', '#C9AEFF', '#93D7FF', '#93F0C8', '#FFE77A', '#FFBE8F', '#FF9C9C', '#EFB2F7', '#86E6EA', '#CDF78A'];
const page_ = `<!DOCTYPE html><html><head><style>
body{margin:0;padding:12px;font:700 13px system-ui;color:#4B2350;background:#fff}
.row{display:flex;gap:10px;align-items:center;margin:6px 0}
.big{width:160px;height:160px;border-radius:14px;display:grid;place-items:center;position:relative;overflow:hidden}
.big svg{width:100%;height:100%;overflow:visible}
.mid{width:80px;height:80px;border-radius:10px;display:grid;place-items:center;background:#FFE77A;overflow:hidden}
.mid svg{width:100%;height:100%;overflow:visible}
.cells{display:flex}
.cell{position:relative;width:36px;height:36px;overflow:hidden;border:.5px solid rgba(255,255,255,.75)}
.cell svg{position:absolute;pointer-events:none}
.cell svg.paw{left:26%;top:26%;width:48%;height:48%;fill:#5B2A6E;opacity:.5}
.cell svg.paw.tinted{opacity:.9}
.cell svg.paw.pk{opacity:1;overflow:visible}
.big svg.paw,.mid svg.paw{fill:#5B2A6E;opacity:.5}.big svg.paw.tinted,.mid svg.paw.tinted{opacity:.9}.big svg.paw.pk,.mid svg.paw.pk{opacity:1}
.lab{width:120px}
.sheet .row{margin:2px 0}.sheet .big{width:56px;height:56px;border-radius:8px}
</style><style id="pawcss"></style></head><body class="${still ? 'pstill' : ''}"><div id="root"></div>
<script type="module">
import * as A from './pawart.js';
${extra ? "import X from './x/draft.mjs'; A.addPaws(X);" : ''}
window.A = A;
document.getElementById('pawcss').textContent = A.pawCss();
document.body.insertAdjacentHTML('afterbegin', A.pawDefs());
const Y = ${JSON.stringify(YARDS)};
const cells = (id, edge) => '<div class="cells">' + Y.map((y) => '<div class="cell" style="background:' + y + '">' + A.pawSvg(id, { edge }) + '</div>').join('') + '</div>';
window.one = (id) => {
  document.getElementById('root').innerHTML = '<div class="row"><b class="lab">' + A.PAWS[id].name + '<br><small>' + id + '</small></b>'
    + '<div class="big" style="background:#fff;box-shadow:inset 0 0 0 1px #eee">' + A.pawSvg(id) + '</div>'
    + '<div class="big" style="background:#FFBE8F">' + A.pawSvg(id) + '</div>'
    + '<div class="mid">' + A.pawSvg(id, { edge: 'white' }) + '</div><div class="mid" style="background:#93D7FF">' + A.pawSvg(id, { edge: 'black' }) + '</div></div>'
    + '<div class="row"><span class="lab">10x10 size</span>' + cells(id) + '</div>'
    + '<div class="row"><span class="lab">white edge</span>' + cells(id, 'white') + '</div>'
    + '<div class="row"><span class="lab">plum (ref)</span>' + cells('plum') + '</div>'
    + '<div class="row"><span class="lab">orange (ref)</span>' + cells('orange') + '</div>';
};
window.all = (list) => {
  document.getElementById('root').innerHTML = '<div class="sheet">' + list.map((id) => '<div class="row"><b class="lab">' + A.PAWS[id].name + '</b><div class="big" style="background:#fff;box-shadow:inset 0 0 0 1px #eee">' + A.pawSvg(id) + '</div>' + cells(id) + '</div>').join('') + '</div>';
};
window.ready = true;
</script></body></html>`;

const browser = await chromium.launch({ executablePath: arg('chrome', '/usr/bin/google-chrome') });
const page = await browser.newPage({ viewport: { width: 760, height: 400 }, deviceScaleFactor: 3 });
page.on('console', (m) => { if (m.type() === 'error') console.error('page:', m.text()); });
page.on('pageerror', (e) => console.error('page error:', e.message));
await page.route('http://paws.local/**', (route) => {
  const p = new URL(route.request().url()).pathname;
  if (p === '/') return route.fulfill({ contentType: 'text/html', body: page_ });
  const file = p.startsWith('/x/') ? resolve(extra) : join(ROOT, p);
  try { route.fulfill({ contentType: 'text/javascript', body: readFileSync(file, 'utf8') }); } catch { route.fulfill({ status: 404, body: '' }); }
});
await page.goto('http://paws.local/');
await page.waitForFunction(() => window.ready);
const list = ids ? ids.split(',') : await page.evaluate(() => Object.keys(window.A.PAWS));
// Freeze every animation at t seconds (from the shared clock's start), so frames are repeatable.
const freeze = (t) => page.evaluate((t) => document.getAnimations().forEach((a) => { a.pause(); a.currentTime = t * 1000; }), t);
for (const id of list) {
  await page.evaluate((id) => window.one(id), id);
  for (const t of times.length ? times : [null]) {
    if (t != null) await freeze(t);
    const file = join(out, `${id.replace(/:/g, '-')}${t != null ? `-t${t}` : ''}${still ? '-still' : ''}.png`);
    await page.locator('#root').screenshot({ path: file });
    console.log(file);
  }
}
if (!ids) {
  await page.setViewportSize({ width: 760, height: 1200 });
  await page.evaluate((l) => window.all(l), list);
  await freeze(0.8);
  await page.locator('#root').screenshot({ path: join(out, 'all.png') });
  console.log(join(out, 'all.png'));
}
await browser.close();
