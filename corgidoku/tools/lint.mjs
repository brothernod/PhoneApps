// Names that don't exist, imports that aren't exported, things declared and never used: node tools/lint.mjs
// The game has no build step, so nothing else would say so before a phone does. TypeScript does the reading (it finds it
// in node_modules or in npm's global folder, else `npx -p typescript tsc` fetches it); types aren't used or needed.
import { execFileSync, spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const find = () => {
  const from = [ROOT, join(ROOT, 'server')]; try { from.push(execFileSync('npm', ['root', '-g'], { encoding: 'utf8' }).trim()); } catch {}
  for (const d of from) try { return createRequire(join(d, 'x.js')).resolve('typescript/bin/tsc'); } catch {}
  return null;
};
const tsc = find(), [cmd, pre] = tsc ? [process.execPath, [tsc]] : ['npx', ['--yes', '-p', 'typescript@5', 'tsc']];
const flags = ['--noEmit', '--allowJs', '--checkJs', '--strict', 'false', '--target', 'esnext', '--module', 'esnext', '--moduleResolution', 'bundler', '--lib', 'esnext,dom,dom.iterable', '--noUnusedLocals', '--skipLibCheck'];
const run = spawnSync(cmd, [...pre, ...flags, 'main.js'], { cwd: ROOT, encoding: 'utf8' });
if (run.error || (run.status !== 0 && !/error TS\d+/.test(run.stdout))) { console.log(`lint: skipped, no TypeScript here (${String(run.error || run.stderr || run.stdout).trim().split('\n')[0]})`); process.exit(0); }
// Only what's wrong without types: unknown names (2304, 2552), bad imports (2305, 2307, 2459, 2614, 2724), declared twice (2451),
// assigning a constant or an import (2588, 2632), used too early (2448, 2449), never used (6133, 6192, 6196, 6198), syntax (1xxx).
const real = run.stdout.split('\n').filter((l) => /error TS(2304|2552|2305|2307|2459|2614|2724|2451|2588|2632|2448|2449|6133|6192|6196|6198|1\d{3}):/.test(l));
console.log(real.length ? real.join('\n') : 'lint: clean');
process.exit(real.length ? 1 : 0);
