// Every check in one go: node tools/test.mjs [--quick] [name …]
//   --quick   no browser (about 2 minutes instead of 10)
//   name      only the ones whose name has it: node tools/test.mjs zoom pounce
// Order: lint, the logic tests (*.test.mjs), every puzzle file (verify.mjs), then the game in Chrome (*.pw.mjs). Serves this
// folder on port 8765 for those. They need Playwright and Chrome (--chrome /path), and family, zoom and replay need
// `npm install` in server/ once (their own family board; no test ever reaches the real one).
import { spawn } from 'node:child_process';
import { existsSync, readdirSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..'), args = process.argv.slice(2), PORT = 8765;
const chrome = args.includes('--chrome') ? args.splice(args.indexOf('--chrome'), 2)[1] : null, quick = args.includes('--quick'), names = args.filter((a) => !a.startsWith('--'));
const tools = readdirSync(join(ROOT, 'tools')), want = (n) => !names.length || names.some((x) => n.includes(x));
const jobs = [
  ['lint', ['tools/lint.mjs']],
  ...tools.filter((f) => f.endsWith('.test.mjs')).map((f) => [f.replace('.mjs', ''), [`tools/${f}`, ...(f === 'sniff.test.mjs' ? ['--quick'] : [])]]),
  ...readdirSync(ROOT).filter((f) => /^(puzzles|bonus|wild|zoomies).*\.json$/.test(f)).map((f) => [`verify ${f}`, ['tools/verify.mjs', f]]),
  ...(quick ? [] : tools.filter((f) => f.endsWith('.pw.mjs')).map((f) => [f.replace('.mjs', ''), [`tools/${f}`, ...(chrome ? ['--chrome', chrome] : [])]])),
].filter(([n]) => want(n));

let test = null, server = null;
process.on('exit', () => { test?.kill(); server?.kill(); });
for (const s of ['SIGINT', 'SIGTERM']) process.on(s, () => process.exit(1)); // stopped halfway: nothing stays running
const run = (argv) => new Promise((done) => {
  let out = ''; const t = Date.now(), p = test = spawn(process.execPath, argv, { cwd: ROOT, stdio: ['ignore', 'pipe', 'pipe'] });
  p.stdout.on('data', (d) => (out += d)); p.stderr.on('data', (d) => (out += d)); p.on('close', (code) => done({ code, out, s: (Date.now() - t) / 1000 }));
});
const browser = jobs.some(([n]) => n.endsWith('.pw'));
let skip = '';
if (browser) {
  if (!(await import('playwright').catch(() => null))) skip = 'no Playwright here (npm install playwright, outside this repository)';
  else if (!existsSync(join(ROOT, 'server/node_modules'))) skip = 'run npm install in server/ first';
  else {
    const answers = () => fetch(`http://localhost:${PORT}/config.js`).then(() => true, () => false);
    if (await answers()) { console.log(`port ${PORT} is taken: stop what's running there first`); process.exit(1); }
    server = spawn('python3', ['-m', 'http.server', String(PORT)], { cwd: ROOT, stdio: 'ignore' });
    for (let i = 0; i < 40 && !(await answers()); i++) await new Promise((r) => setTimeout(r, 100));
  }
}
let bad = 0; const t0 = Date.now();
for (const [n, argv] of jobs) {
  if (skip && n.endsWith('.pw')) continue;
  const r = await run(argv); if (r.code) bad++;
  console.log(`${r.code ? '✗' : '✓'} ${n.padEnd(30)} ${r.s.toFixed(1)} s`);
  if (r.code) console.log(r.out.trim().split('\n').slice(-30).map((l) => `    ${l.slice(0, 220)}`).join('\n'));
}
if (skip) console.log(`browser tests skipped: ${skip}`);
console.log(`${jobs.length} checks in ${Math.round((Date.now() - t0) / 1000)} s, ${bad ? `${bad} failed` : 'all good'}`);
process.exit(bad ? 1 : 0);
