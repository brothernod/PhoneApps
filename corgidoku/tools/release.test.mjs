// Is this folder fit to release? node tools/release.test.mjs
//   - one version number, and complete file lists (tools/release.mjs)
//   - styles: no two files use one class name or one animation name (both have caused bugs: names are shared by the app)
//   - the rules, art and data next to index.html never need a screen (ui/), so the tests and the server can use them alone
import { readFileSync, readdirSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';
import { modules, problems, styles } from './release.mjs';
import { pawCss } from '../pawart.js';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..'), read = (f) => readFileSync(join(ROOT, f), 'utf8');
assert.deepEqual(problems(), [], 'version and file lists');

const sheets = [...styles().map((f) => [f, read(f)]), ['pawart.js pawCss()', pawCss()]].map(([f, t]) => [f, t.replace(/\/\*[\s\S]*?\*\//g, '')]);
const frames = {}, classes = {}, note = (all, name, f) => (all[name] ||= []).push(f);
for (const [f, t] of sheets) {
  for (const m of t.matchAll(/@keyframes\s+([\w-]+)/g)) note(frames, m[1], f);
  const flat = t.replace(/@keyframes[^{]+\{(?:[^{}]*\{[^{}]*\})*[^{}]*\}/g, '').replace(/@media[^{]+\{/g, ''), own = new Set();
  for (const [, sel] of flat.matchAll(/([^{}]+)\{/g)) for (const s of sel.split(',')) { const name = s.trim().match(/^\.([\w-]+)$/)?.[1]; if (name) own.add(name); }
  for (const name of own) note(classes, name, f);
}
const twice = (all) => Object.entries(all).filter(([, fs]) => fs.length > 1).map(([name, fs]) => `${name}: ${fs.join(' and ')}`);
assert.deepEqual(twice(frames), [], 'an animation defined twice (the last one wins everywhere)');
assert.deepEqual(twice(classes), [], 'a class styled on its own by two files');

for (const f of modules().filter((x) => !x.includes('/') && x !== 'main.js')) assert.ok(!/from '\.\/ui\//.test(read(f)), `${f} imports a screen`);
for (const f of ['config.js', 'util.js']) assert.ok(!/^import /m.test(read(f)), `${f} imports something: every file uses it, so it stays on its own`);
const tests = readdirSync(join(ROOT, 'tools')).filter((f) => f.endsWith('.pw.mjs') && f !== 'update.pw.mjs');
for (const f of tests) assert.equal((read(`tools/${f}`).match(/\.newContext\(/g) || []).length <= (read(`tools/${f}`).match(/await testPage\(/g) || []).length, true, `${f}: every browser context needs testPage() (it blocks the family's real board)`);
console.log(`release.test: v${read('config.js').match(/const VERSION = '([\d.]+)'/)[1]}, ${modules().length} modules, ${styles().length} style files, ${Object.keys(classes).length} classes, ${Object.keys(frames).length} animations: fine`);
