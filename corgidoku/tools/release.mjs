// The version number and the lists of files, kept in step:
//   node tools/release.mjs            is everything in step? (the same check as tools/release.test.mjs)
//   node tools/release.mjs 1.78       a new release: VERSION in config.js and sw.js, and the lists
//   node tools/release.mjs --fix      only the lists (after adding, renaming or removing a file)
// The lists:
//   - FILES in sw.js: every file the game can ask for (the offline copy).
//   - index.html, the import map: every module gets the release in its address (home.js?v=1.78), and so do the styles.
//     Without it Safari can hand a page that just reloaded into a new release modules it still had from the old one.
//   - index.html, the modulepreload lines: the browser fetches all the modules at once, not one import after another.
import { existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { dirname, join, posix, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const read = (f) => readFileSync(join(ROOT, f), 'utf8');

// Every module the page loads, following the imports from its script tag, nearest first.
export function modules(html = read('index.html')) {
  const start = html.match(/<script type="module" src="([^"?]+)/)[1], out = [start];
  for (const f of out) for (const [, to] of read(f).matchAll(/^(?:import|export)\s(?:[^'"]*?\sfrom\s)?['"](\.[^'"]+)['"]/gm)) { const m = posix.join(posix.dirname(f), to); if (!out.includes(m)) out.push(m); }
  return out;
}
export const styles = (html = read('index.html')) => [...html.matchAll(/<link rel="stylesheet" href="([^"?]+)/g)].map((m) => m[1]);
// Data files: every .json next to index.html, plus the pictures and the manifest it links to.
export const data = () => [...readdirSync(ROOT).filter((f) => f.endsWith('.json')).sort(), 'manifest.webmanifest', ...readdirSync(ROOT).filter((f) => f.endsWith('.png')).sort()];
export const files = () => ['index.html', ...styles(), ...modules(), ...data()];

// Items one after another, on lines of about 150 characters.
const wrap = (items, gap = ' ', indent = '  ') => items.reduce((lines, x) => { const l = lines.at(-1); l && (l + gap + x).length < 150 ? (lines[lines.length - 1] = l + gap + x) : lines.push(indent + x); return lines; }, []).join(`${gap.trimEnd()}\n`);
const between = (text, from, to, inner) => { const a = text.indexOf(from), b = text.indexOf(to, a); if (a < 0 || b < 0) throw new Error(`no ${from} … ${to}`); return text.slice(0, a + from.length) + inner + text.slice(b); };
const VER = /const VERSION = '([\d.]+)'/;
export const versions = () => ({ 'config.js': read('config.js').match(VER)[1], 'sw.js': read('sw.js').match(VER)[1] });
export const lists = {
  'sw.js': (t) => between(t, '// release:files\n', ']; // release:end', `${wrap(files().map((f) => `'${f}'`), ', ')},\n`),
  'index.html': (t) => {
    const v = `?v=${versions()['config.js']}`, all = modules(t);
    const map = `<script type="importmap">{ "imports": {\n${wrap(all.map((f) => `"./${f}": "./${f}${v}"`), ', ')}\n} }</script>\n`;
    t = between(t, '<!-- release:modules -->\n', '<!-- release:end -->', `${map}${wrap(all.map((f) => `<link rel="modulepreload" href="${f}${v}">`), ' ', '')}\n`);
    return t.replace(/(<link rel="stylesheet" href="[^"?]+|<script type="module" src="[^"?]+)(\?v=[\d.]*)?"/g, `$1${v}"`);
  },
};
// What's out of step, in words (nothing: an empty list).
export function problems() {
  const out = [], v = versions();
  if (v['config.js'] !== v['sw.js']) out.push(`VERSION is ${v['config.js']} in config.js and ${v['sw.js']} in sw.js`);
  for (const [f, make] of Object.entries(lists)) if (make(read(f)) !== read(f)) out.push(`the file list in ${f} is out of date (node tools/release.mjs --fix)`);
  for (const f of files()) if (!existsSync(join(ROOT, f))) out.push(`${f} is listed but missing`);
  const used = new Set(files()), dirs = ['', 'ui/', 'ui/events/', 'css/'];
  for (const d of dirs) for (const f of existsSync(join(ROOT, d)) ? readdirSync(join(ROOT, d)) : []) if (/\.(js|css)$/.test(f) && f !== 'sw.js' && !used.has(d + f)) out.push(`${d}${f} is never loaded`);
  return out;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const arg = process.argv[2];
  if (arg && arg !== '--fix') {
    if (!/^\d+\.\d+(\.\d+)?$/.test(arg)) throw new Error(`not a version: ${arg}`);
    for (const f of ['config.js', 'sw.js']) writeFileSync(join(ROOT, f), read(f).replace(VER, `const VERSION = '${arg}'`));
  }
  if (arg) for (const [f, make] of Object.entries(lists)) writeFileSync(join(ROOT, f), make(read(f)));
  const bad = problems();
  console.log(bad.length ? bad.join('\n') : `v${versions()['config.js']}: ${files().length} files, all in step`);
  process.exit(bad.length ? 1 : 0);
}
