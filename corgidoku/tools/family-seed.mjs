// Seed a local family board for trying the app (v1.59): node tools/family-seed.mjs [--api http://localhost:8787] [--code CODE] [--today YYYY-MM-DD]
// Joins Halina, Marc, Eric and David to a `wrangler dev` board and posts a couple of weeks of solves each,
// so the Family view has something to show. Prints each player's key. Used by tools/family.pw.mjs too, which
// also uses startWorker (a fresh local board under `wrangler dev`; needs `npm install` in server/ once).
import { spawn, execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const SERVER = resolve(dirname(fileURLToPath(import.meta.url)), '..', 'server');
export async function startWorker(port, { code = 'cheddar-test-code', admin = 'admin-test-token' } = {}) {
  const persist = mkdtempSync(join(tmpdir(), 'corgi-d1-')), env = { ...process.env, WRANGLER_SEND_METRICS: 'false' };
  execFileSync('npx', ['wrangler', 'd1', 'execute', 'corgidoku-board', '--local', '--persist-to', persist, '--file', 'schema.sql'], { cwd: SERVER, stdio: 'pipe', env });
  const dev = spawn('npx', ['wrangler', 'dev', '--local', '--port', String(port), '--persist-to', persist, '--var', `INVITE:${code}`, '--var', `ADMIN:${admin}`], { cwd: SERVER, stdio: ['ignore', 'pipe', 'pipe'], env, detached: true });
  let log = ''; dev.stdout.on('data', (d) => (log += d)); dev.stderr.on('data', (d) => (log += d));
  const stop = () => { try { process.kill(-dev.pid); } catch {} rmSync(persist, { recursive: true, force: true }); };
  process.on('exit', stop);
  for (let i = 0; i < 160 && !/Ready on/.test(log); i++) await new Promise((r) => setTimeout(r, 250));
  if (!/Ready on/.test(log)) { stop(); throw new Error(`wrangler dev didn't start:\n${log.slice(-2000)}`); }
  return { api: `http://localhost:${port}`, stop };
}
const arg = (k, d) => { const i = process.argv.indexOf(`--${k}`); return i > 0 ? process.argv[i + 1] : d; };

const pad = (x) => String(x).padStart(2, '0');
const addDays = (iso, k) => new Date(Date.parse(iso + 'T00:00:00Z') + k * 864e5).toISOString().slice(0, 10);
const rnd = (seed) => () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);

export const FAMILY = [
  { name: 'Halina', uid: 'aa00000000000001', fit: { head: 'tiara', face: 'heartglasses' }, speed: 0.8, clean: 0.85, hard: true, extreme: true },
  { name: 'Marc', uid: 'aa00000000000002', fit: { head: 'cap', neck: 'bandana' }, speed: 1.0, clean: 0.6, hard: true },
  { name: 'Eric', uid: 'aa00000000000003', fit: { head: 'beanie', face: 'shades' }, speed: 1.15, clean: 0.7 },
  { name: 'David', uid: 'aa00000000000004', fit: { head: 'wizard', face: 'roundglasses' }, speed: 1.3, clean: 0.9, hard: true },
];

// A player's log for the last `days` days before today (and today, if `today`).
export function makeLog(p, todayIso, { days = 14, today = true, seed = 7 } = {}) {
  const r = rnd(seed + p.uid.charCodeAt(15)), log = [];
  const modes = [['d', 'cozy', 7, 18, 140], ...(p.hard ? [['hd', 'hard', 9, 30, 420]] : []), ...(p.extreme ? [['xd', 'extreme', 10, 40, 900]] : [])];
  for (let k = days; k >= (today ? 0 : 1); k--) {
    const d = addDays(todayIso, -k);
    for (const [pre, md, n0, st0, t0] of modes) {
      if (r() < 0.15) continue; // missed a day
      const n = n0 - (r() < 0.4 ? 1 : 0), st = st0 + Math.round(r() * 8), t = Math.round(t0 * p.speed * (0.7 + r() * 0.6));
      const clean = r() < p.clean, m = clean ? 0 : 1 + Math.floor(r() * 2), sl = !clean && r() < 0.3 ? 1 : 0;
      log.push({ id: `${pre}:${d}`, k: 'daily', md, d, at: `${d}T${pad(12 + Math.floor(r() * 9))}:${pad(Math.floor(r() * 60))}:00.000Z`, n, st, t, m, sl, sa: 0, rx: 0, ap: 1, fit: p.fit, v: '1.59' });
    }
  }
  for (let h = 1; h <= 8; h++) log.push({ id: `c:${h}`, k: 'climb', md: 'cozy', at: `${addDays(todayIso, -days - 1)}T10:${pad(h)}:00.000Z`, n: 5 + (h > 4), st: 6 + h, t: Math.round((30 + h * 6) * p.speed), m: 0, sl: 0, sa: 0, rx: 0, ap: 1, fit: p.fit, v: '1.59' });
  log.sort((a, b) => a.at.localeCompare(b.at));
  return log;
}

export async function seed(api, code, todayIso, origin = 'http://localhost:8765') {
  const keys = {};
  for (const p of FAMILY) {
    const r = await fetch(`${api}/join`, { method: 'POST', headers: { 'Content-Type': 'application/json', Origin: origin }, body: JSON.stringify({ code, uid: p.uid, name: p.name, fit: p.fit }) });
    const j = await r.json();
    if (!r.ok) throw new Error(`join ${p.name}: ${j.error}`);
    keys[p.name] = j.key;
    // Eric hasn't done today's daily yet.
    const entries = makeLog(p, todayIso, { today: p.name !== 'Eric' }).map((e, i, a) => ({ ...e, pass: 1 + a.slice(0, i).filter((x) => x.id === e.id).length }));
    const s = await fetch(`${api}/sync`, { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${j.key}`, Origin: origin }, body: JSON.stringify({ entries, fit: p.fit }) });
    if (!s.ok) throw new Error(`sync ${p.name}: ${s.status}`);
  }
  return keys;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const keys = await seed(arg('api', 'http://localhost:8787'), arg('code', 'cheddar-test-code'), arg('today', new Date().toISOString().slice(0, 10)));
  console.log(keys);
}
