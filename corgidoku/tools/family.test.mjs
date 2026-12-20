// Family board (v1.59) tests: node tools/family.test.mjs [--no-worker]
// 1. The board math (server/board.js) on hand-made logs, against records.js.
// 2. The real Worker under `wrangler dev --local` with a fresh D1 (needs `npm install` in server/ once):
//    join (wrong code, lockout, name and uid taken), sync (what's refused, no double counting), boards
//    (today's times hidden until solved, fastest per size, streaks, pace), climbs (v1.64), renames, CORS,
//    admin list/remove.
import assert from 'node:assert/strict';
import { spawn, execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildBoards, cleanEntry, cleanName, summarize, zoomBoard, zoomDays } from '../server/board.js';
import { fastest, streaks, pace } from '../records.js';
import { pending, sentKey, parseInvite, okApi, boardName, famState } from '../family.js';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..'), SERVER = join(ROOT, 'server');
let passed = 0;
const ok = (name, fn) => Promise.resolve(fn()).then(() => { passed++; console.log('  ✓', name); });

// ---------- shared fixtures ----------
const TODAY = '2026-12-08';
const E = (id, k, o = {}) => ({ id, k, md: id.startsWith('h') ? 'hard' : id.startsWith('x') ? 'extreme' : 'cozy', n: 6, st: 12, t: 120, m: 0, sl: 0, sa: 0, rx: 0, ap: 1, fit: { head: 'tiara' }, v: '1.59', at: '2026-12-01T15:00:00.000Z', pass: 1, ...o });
const daily = (date, o) => E(`d:${date}`, 'daily', { d: date, at: `${date}T14:00:00.000Z`, ...o });

console.log('board math');
await ok('cleanEntry keeps board fields and refuses what never posts', () => {
  const e = cleanEntry({ ...daily('2026-12-01'), tp: 40, pw: 12, pwx: 2, secret: 'x' });
  assert.deepEqual(Object.keys(e).sort(), ['at', 'd', 'fit', 'id', 'k', 'm', 'md', 'n', 'pass', 'rx', 'sa', 'sl', 'st', 't', 'v'].sort());
  assert.equal(cleanEntry({ ...daily('2026-12-01'), bf: 1 }), null, 'backfilled');
  assert.equal(cleanEntry(E('kd:2026-12-01', 'daily', { md: 'chill' })), null, 'kids Chill');
  assert.equal(cleanEntry(E('w:2026-11-23', 'wild')), null, 'Wild');
  assert.equal(cleanEntry({ ...daily('2026-12-01'), md: 'hard' }), null, 'mode must match the id');
  assert.equal(cleanEntry({ ...daily('2026-12-01'), k: 'climb' }), null, 'kind must match the id');
  assert.equal(cleanEntry({ ...daily('2026-12-01'), pass: 0 }), null, 'pass from 1');
  assert.equal(cleanEntry({ ...daily('2026-12-01'), t: -1 }), null, 'time');
  assert.equal(cleanEntry({ ...daily('2026-12-01'), fit: { head: '<img>' } }).fit.head, undefined, 'outfit ids only');
  assert.equal(cleanEntry(E('c:7', 'climb', { pass: 2 })).rc, 1, 'a second pass is a re-climb');
  assert.ok(cleanEntry(E('d:2026-12-01', 'past')));
});
await ok('names: trimmed, 12 characters, no markup', () => {
  assert.equal(cleanName('  Halina  '), 'Halina');
  assert.equal(cleanName('Cousin   Marc'), 'Cousin Marc');
  assert.equal(cleanName('Bartholomew the Great'), 'Bartholomew');
  assert.equal(cleanName('<b>'), 'b');
  assert.equal(cleanName('   '), null);
});

const HAL = [daily('2026-12-05', { t: 100, n: 6 }), daily('2026-12-06', { t: 300, n: 8, m: 1 }), daily('2026-12-07', { t: 90, n: 6 }), daily(TODAY, { t: 150, n: 7 }),
  E('c:1', 'climb', { t: 40, st: 8 }), E('hd:2026-12-07', 'daily', { d: '2026-12-07', n: 9, st: 30, t: 600 })];
const JON = [daily('2026-12-05', { t: 80, n: 6, sl: 1 }), daily('2026-12-06', { t: 250, n: 8 }), daily('2026-12-07', { t: 95, n: 6 }), daily(TODAY, { t: 140, n: 7, m: 2 })];
const MARC = [daily('2026-12-07', { t: 70, n: 6, sa: 1 }), daily(TODAY, { t: 110, n: 7, sl: 1 })];
const logs = new Map([[1, HAL], [2, JON], [3, MARC]]);
await ok('the four boards follow records.js per player', () => {
  const b = buildBoards(logs, 1, TODAY).cozy;
  // Today: Jonathan 2:20 (2 mistakes) beats Halina 2:30; Marc used Sniff, listed last without a rank.
  assert.deepEqual(b.today.rows.map((r) => [r.p, r.t, r.r, r.sn]), [[2, 140, 1, 0], [1, 150, 2, 0], [3, 110, undefined, 1]]);
  assert.equal(b.today.rows[0].m, 2);
  // Fastest per size, from records.fastest (no Sniff: Jonathan's 1:20 6×6 and Marc's 6×6 don't count).
  const six = b.fastest.find((x) => x.n === 6).rows;
  assert.deepEqual(six.map((r) => [r.p, r.t, r.r]), [[1, 90, 1], [2, 95, 2]]);
  for (const [p, log] of logs) for (const { n, e } of fastest(log, 'cozy')) assert.equal(b.fastest.find((x) => x.n === n).rows.find((r) => r.p === p).t, e.t);
  // Streaks: records.streaks per player.
  for (const r of b.streaks) { const s = streaks(logs.get(r.p), 'cozy'); assert.deepEqual([r.cur, r.best], [s.cur, s.best]); }
  assert.deepEqual(b.streaks.map((r) => [r.p, r.cur, r.best]), [[1, 2, 2], [2, 0, 2], [3, 0, 0]]);
  // Pace ranked by "usually".
  for (const r of b.pace) assert.equal(r.typical, Math.round(pace(logs.get(r.p), 'cozy').typical * 10) / 10);
  assert.deepEqual(b.pace.map((r) => r.typical), [...b.pace.map((r) => r.typical)].sort((a, c) => a - c));
  // Hard: only Halina, no streak for Jonathan (no Hard dailies).
  assert.deepEqual(buildBoards(logs, 1, TODAY).hard.streaks.map((r) => r.p), [1]);
});
await ok("today's times stay hidden until the asker has solved that mode's daily", () => {
  const solo = new Map([[1, HAL], [2, JON], [4, [daily('2026-12-07')]]]);
  const b = buildBoards(solo, 4, TODAY).cozy.today;
  assert.equal(b.solved, 0);
  assert.ok(b.rows.every((r) => r.hid && r.t === undefined && r.m === undefined && r.r === undefined));
  assert.deepEqual(b.rows.map((r) => r.p).sort(), [1, 2]);
  assert.equal(buildBoards(solo, 1, TODAY).cozy.today.solved, 1);
  assert.equal(buildBoards(solo, 1, TODAY).hard.today.solved, 0, 'per mode');
});
await ok('ties share a rank', () => {
  const t = new Map([[1, [daily(TODAY, { t: 100 })]], [2, [daily(TODAY, { t: 100, at: `${TODAY}T15:00:00Z` })]], [3, [daily(TODAY, { t: 120 })]]]);
  assert.deepEqual(buildBoards(t, 1, TODAY).cozy.today.rows.map((r) => r.r), [1, 1, 3]);
});

console.log('app side (family.js)');
await ok('the queue: board entries only, with pass numbers, minus what was sent', () => {
  const log = [{ id: 'd:2026-11-20', k: 'daily', md: 'cozy', at: '2026-11-20', n: 7, t: 141, bf: 1 }, daily('2026-12-01', { tp: 30, pw: 9 }), E('c:1', 'climb'), E('w:2026-11-23', 'wild'),
    E('kd:2026-12-01', 'daily', { md: 'chill' }), E('c:1', 'climb', { rc: 1, t: 30 }), E('c:2', 'climb', { t: 0 })];
  const p = pending(log);
  assert.deepEqual(p.map((x) => [x.id, x.pass]), [['d:2026-12-01', 1], ['c:1', 1], ['c:1', 2], ['c:2', 1]]);
  assert.equal(p[0].pw, undefined, 'no paw stats leave the phone');
  assert.equal(p[0].tp, undefined);
  assert.deepEqual(pending(log, p.slice(0, 2).map(sentKey)).map(sentKey), ['c:1#2', 'c:2#1']);
});
await ok('invites: a code, a link, a link with the board URL; only https or localhost boards', () => {
  assert.deepEqual(parseInvite('  cheddar-ab12-cd34 '), { code: 'cheddar-ab12-cd34' });
  assert.deepEqual(parseInvite('https://brothernod.github.io/PhoneApps/corgidoku/#join=cheddar-x'), { code: 'cheddar-x' });
  assert.deepEqual(parseInvite('Join us! https://x.io/c/#join=abc&api=https%3A%2F%2Fb.workers.dev%2F'), { code: 'abc', api: 'https://b.workers.dev' });
  assert.deepEqual(parseInvite('#join=abc&api=http%3A%2F%2Fevil.com'), { code: 'abc' }, 'plain http elsewhere is ignored');
  assert.equal(parseInvite('two words'), null);
  assert.ok(okApi('http://localhost:8787') && okApi('https://a.b') && !okApi('http://a.b') && !okApi('javascript:alert(1)'));
  assert.equal(boardName('  Bartholomew  the Great '), 'Bartholomew');
  assert.deepEqual(famState('{broken').sent, [], 'an unreadable family state starts fresh');
});

await ok('a big log (3,000 solves) summarizes in a few ms (the free plan allows 10 ms of CPU a request)', () => {
  const big = Array.from({ length: 3000 }, (_, i) => cleanEntry(daily(new Date(Date.UTC(2026, 0, 1) + i * 864e5 / 3).toISOString().slice(0, 10), { t: 60 + (i % 90), m: i % 7 === 0 ? 1 : 0, pass: 1 })));
  const json = big.map((e) => JSON.stringify(e));
  const t0 = performance.now();
  for (let k = 0; k < 5; k++) summarize(json.map((s) => JSON.parse(s)));
  const ms = (performance.now() - t0) / 5;
  console.log(`    (${ms.toFixed(1)} ms each)`);
  assert.ok(ms < 25, `${ms} ms`);
});

// Zoomies Week (v1.65): a posted run, tt tenths (laps add up), sh spin-outs, bal ballast sat out.
const RUN = (md, d, tt, o = {}) => ({ id: `${{ cozy: 'z', hard: 'hz', extreme: 'xz' }[md]}:${d}`, k: 'zoom', md, at: `${d}T21:00:00.000Z`, n: 9, t: Math.round(tt / 10), tt, sp: [tt - 2000, 1000, 1000], sh: 0, ns: [8, 9, 9], bal: 0, st: 60, fit: { head: 'crown' }, v: '1.63', pass: 1, ...o });
await ok('Zoomies: the race board for 10 players and 21 runs each builds in a few ms at most', () => {
  const runs = [];
  for (let p = 1; p <= 10; p++) for (const d of zoomDays()) for (const md of ['cozy', 'hard', 'extreme']) runs.push({ p, e: cleanEntry(RUN(md, d, 3000 + p * 37 + d.charCodeAt(9) * 11)) });
  assert.ok(runs.every((x) => x.e));
  const t0 = performance.now();
  for (let k = 0; k < 20; k++) zoomBoard(runs, 3, '2026-12-21T09:00', '2026-12-16');
  const ms = (performance.now() - t0) / 20;
  console.log(`    (${ms.toFixed(2)} ms each)`);
  assert.ok(ms < 5, `${ms} ms`);
});

if (process.argv.includes('--no-worker')) { console.log(`\n${passed} passed (worker skipped)`); process.exit(0); }

// ---------- the Worker ----------
console.log('worker (wrangler dev --local)');
const PORT = 8790, API = `http://localhost:${PORT}`, ORIGIN = 'http://localhost:8765';
const persist = mkdtempSync(join(tmpdir(), 'corgi-d1-'));
const wr = (args) => execFileSync('npx', ['wrangler', ...args], { cwd: SERVER, stdio: 'pipe', env: { ...process.env, WRANGLER_SEND_METRICS: 'false' } });
wr(['d1', 'execute', 'corgidoku-board', '--local', '--persist-to', persist, '--file', 'schema.sql']);
const dev = spawn('npx', ['wrangler', 'dev', '--local', '--port', String(PORT), '--persist-to', persist, '--var', 'INVITE:Cheddar-Test-Code', '--var', 'ADMIN:admin-test-token'],
  { cwd: SERVER, stdio: ['ignore', 'pipe', 'pipe'], env: { ...process.env, WRANGLER_SEND_METRICS: 'false' }, detached: true });
let log = ''; dev.stdout.on('data', (d) => (log += d)); dev.stderr.on('data', (d) => (log += d));
const stop = () => { try { process.kill(-dev.pid); } catch {} rmSync(persist, { recursive: true, force: true }); };
process.on('exit', stop);
for (let i = 0; i < 120 && !/Ready on/.test(log); i++) await new Promise((r) => setTimeout(r, 250));
assert.match(log, /Ready on/, 'wrangler dev started');

const call = async (path, { body, key, origin = ORIGIN, ip, method } = {}) => {
  const headers = { 'Content-Type': 'application/json', Origin: origin };
  if (key) headers.Authorization = `Bearer ${key}`;
  if (ip) headers['CF-Connecting-IP'] = ip;
  const r = await fetch(API + path, { method: method || (body ? 'POST' : 'GET'), headers, body: body ? JSON.stringify(body) : undefined });
  return { status: r.status, headers: r.headers, j: await r.json().catch(() => null) };
};
const uid = (k) => k.toString(16).padStart(16, '0');
let hal, jon;

await ok('CORS: the app origin is allowed, others are not', async () => {
  const pre = await fetch(`${API}/boards`, { method: 'OPTIONS', headers: { Origin: ORIGIN, 'Access-Control-Request-Method': 'GET' } });
  assert.equal(pre.status, 204);
  assert.equal(pre.headers.get('access-control-allow-origin'), ORIGIN);
  const bad = await call('/boards', { origin: 'https://evil.example' });
  assert.equal(bad.headers.get('access-control-allow-origin'), null);
});
await ok('nothing is readable without a key', async () => {
  assert.equal((await call('/boards')).status, 401);
  assert.equal((await call('/boards', { key: 'f'.repeat(48) })).status, 401);
  assert.equal((await call('/sync', { body: { entries: [] } })).status, 401);
});
await ok('join: wrong code refused; the code ignores case and spaces', async () => {
  assert.equal((await call('/join', { body: { code: 'nope', uid: uid(1), name: 'Halina' } })).j.error, 'bad_code');
  const r = await call('/join', { body: { code: '  cheddar-test-code ', uid: uid(1), name: 'Halina', fit: { head: 'tiara', face: 'shades' } } });
  assert.equal(r.status, 200);
  assert.match(r.j.key, /^[0-9a-f]{48}$/);
  hal = r.j;
});
await ok('join: the same phone (uid) or the same name (any case) can\'t join twice', async () => {
  assert.equal((await call('/join', { body: { code: 'cheddar-test-code', uid: uid(1), name: 'Someone' } })).j.error, 'uid_taken');
  assert.equal((await call('/join', { body: { code: 'cheddar-test-code', uid: uid(2), name: 'HALINA' } })).j.error, 'name_taken');
  assert.equal((await call('/join', { body: { code: 'cheddar-test-code', uid: uid(2), name: '   ' } })).j.error, 'bad_name');
  jon = (await call('/join', { body: { code: 'cheddar-test-code', uid: uid(2), name: 'Jonathan' } })).j;
  assert.ok(jon.key && jon.pid !== hal.pid);
});
await ok('sync: posts only board entries, and never counts one twice', async () => {
  const entries = [...HAL, { ...daily('2026-11-30'), bf: 1 }, E('kd:2026-12-01', 'daily', { md: 'chill' })];
  const r = await call('/sync', { key: hal.key, body: { entries, fit: { head: 'crown' } } });
  assert.deepEqual([r.j.added, r.j.skipped], [HAL.length, 2]);
  assert.equal((await call('/sync', { key: hal.key, body: { entries: HAL } })).j.added, 0, 'a resend adds nothing');
  // A restored backup on a second phone has the same key and log: still nothing doubles.
  assert.equal((await call('/sync', { key: hal.key, body: { entries: HAL.slice(0, 2) } })).j.added, 0);
  // A re-climb of hold 1 is a second pass.
  assert.equal((await call('/sync', { key: hal.key, body: { entries: [E('c:1', 'climb', { t: 35, pass: 2 })] } })).j.added, 1);
  assert.equal((await call('/sync', { key: jon.key, body: { entries: JON } })).j.added, JON.length);
  assert.equal((await call('/sync', { key: jon.key, body: { entries: Array(501).fill(JON[0]) } })).status, 400);
});
await ok('boards: today hidden until solved, then ranked; gallery has current outfits; no uids', async () => {
  const r = await call(`/boards?today=${TODAY}`, { key: hal.key });
  assert.equal(r.status, 200);
  assert.equal(r.j.me, hal.pid);
  assert.deepEqual(r.j.players.map((p) => [p.name, p.fit.head]), [['Halina', 'crown'], ['Jonathan', undefined]]);
  assert.ok(!JSON.stringify(r.j).includes(uid(1)), 'uids never leave the server');
  assert.deepEqual(r.j.boards.cozy.today.rows.map((x) => [x.p, x.t]), [[jon.pid, 140], [hal.pid, 150]]);
  // Hard: Halina hasn't done today's Hard daily, so nothing to hide yet but nothing shown either.
  assert.equal(r.j.boards.hard.today.solved, 0);
  // A day Jonathan hasn't solved: hidden for him.
  const tomorrow = await call('/boards?today=2026-12-09', { key: jon.key });
  assert.equal(tomorrow.j.boards.cozy.today.rows.length, 0);
  const d7 = await call('/boards?today=2026-12-07', { key: jon.key });
  assert.equal(d7.j.boards.cozy.today.solved, 1);
  assert.deepEqual(r.j.boards.cozy.fastest.find((x) => x.n === 6).rows.map((x) => [x.p, x.t]), [[hal.pid, 90], [jon.pid, 95]]);
});
await ok('the stored summaries give the same boards as working them out from every solve', async () => {
  const posted = (log) => log.map((e, i) => cleanEntry({ ...e, pass: e.pass || 1 })).filter(Boolean).sort((a, b) => a.at.localeCompare(b.at));
  const want = buildBoards(new Map([[hal.pid, posted([...HAL, E('c:1', 'climb', { t: 35, pass: 2 })])], [jon.pid, posted(JON)]]), hal.pid, TODAY);
  const got = (await call(`/boards?today=${TODAY}`, { key: hal.key })).j.boards;
  assert.deepEqual(got, JSON.parse(JSON.stringify(want)));
});
await ok('Zoomies: runs post (bad ones refused), and /boards adds the race while today is Dec 14 to Jan 1', async () => {
  const good = [RUN('hard', '2026-12-14', 6012), RUN('cozy', '2026-12-14', 2500, { sh: 1 }), RUN('hard', '2026-12-15', 5000)];
  const bad = [RUN('hard', '2026-12-16', 6012, { sp: [1, 2, 3] }), RUN('hard', '2026-12-16', 6012, { at: '2026-12-27T09:00:00Z' }), RUN('hard', '2026-12-21', 6012)];
  const r = await call('/sync', { key: hal.key, body: { entries: [...good, ...bad] } });
  assert.deepEqual([r.j.added, r.j.skipped], [3, 3]);
  // v1.65: the refused ones come back as the app's sent keys (id#pass), so the phone keeps them queued.
  assert.deepEqual(r.j.refused, ['hz:2026-12-16#1', 'hz:2026-12-16#1', 'hz:2026-12-21#1']);
  assert.deepEqual((await call('/sync', { key: hal.key, body: { entries: [{ junk: 1 }, null] } })).j.refused, ['#1', '#1'], 'junk never breaks it');
  assert.equal((await call('/sync', { key: jon.key, body: { entries: [RUN('hard', '2026-12-14', 6011), RUN('hard', '2026-12-15', 6000)] } })).j.added, 2);
  // Before the week: no zoom section.
  assert.equal((await call(`/boards?today=${TODAY}`, { key: hal.key })).j.zoom, undefined);
  // Monday evening, Jonathan's view: he finished Hard, so he sees times; Cozy he didn't, so it's hidden.
  const mon = (await call('/boards?today=2026-12-14&now=2026-12-14T22:00', { key: jon.key })).j.zoom;
  const day0 = mon.days[0].modes;
  assert.deepEqual(day0.hard.rows.map((x) => [x.p, x.t]), [[jon.pid, 6011], [hal.pid, 6012]]);
  assert.equal(day0.hard.winners, null, 'not final before 3 am');
  assert.ok(day0.cozy.rows.every((x) => x.hid && x.t === undefined), 'hidden until he finishes');
  assert.ok(!JSON.stringify(mon).includes(uid(1)), 'no uids');
  // Wednesday morning: Monday and Tuesday are final; the series counts them.
  const wed = (await call('/boards?today=2026-12-16&now=2026-12-16T08:00', { key: hal.key })).j.zoom;
  assert.deepEqual(wed.days[0].modes.hard.winners, [jon.pid]);
  assert.deepEqual(wed.days[0].modes.cozy.winners, [hal.pid], 'a lone finisher wins');
  assert.deepEqual(wed.days[1].modes.hard.winners, [hal.pid]);
  assert.deepEqual(wed.series.hard.rows.map((x) => [x.p, x.wins]).sort(), [[hal.pid, 1], [jon.pid, 1]].sort());
  assert.equal(wed.ballast.hard, 0, 'ballast is off');
  // A clock string from another day is ignored (midday on the asker's today instead).
  assert.equal((await call('/boards?today=2026-12-16&now=2026-12-30T08:00', { key: hal.key })).j.zoom.days[1].final, 1);
  // Jan 2 (Dec 28 before v1.70): the Family card's over.
  assert.ok((await call('/boards?today=2026-12-28', { key: hal.key })).j.zoom, 'v1.70: still shown after Dec 27');
  assert.equal((await call('/boards?today=2027-01-02', { key: hal.key })).j.zoom, undefined);
});
await ok('Zoomies: the admin ballast switch (needs the token), and the asker\'s ballast', async () => {
  assert.equal((await call('/admin/zoom', { key: hal.key, body: { from: '2026-12-16' } })).status, 401);
  assert.equal((await call('/admin/zoom', { key: 'admin-test-token', body: { from: 'soon' } })).status, 400);
  assert.equal((await call('/admin/zoom', { key: 'admin-test-token', body: { from: '2026-12-16' } })).j.from, '2026-12-16');
  assert.equal((await call('/admin/zoom', { key: 'admin-test-token' })).j.from, '2026-12-16');
  // Halina won Tuesday's Hard by 100.0 s raw: she carries 50.0 s (500 tenths) on Wednesday.
  const b = (await call('/boards?today=2026-12-16&now=2026-12-16T08:00', { key: hal.key })).j.zoom;
  assert.deepEqual([b.ballast.hard, b.ballast.cozy, b.ballastOn], [500, 0, '2026-12-16']);
  assert.equal((await call('/boards?today=2026-12-16&now=2026-12-16T08:00', { key: jon.key })).j.zoom.ballast.hard, 0);
  assert.equal((await call('/admin/zoom', { key: 'admin-test-token', body: { from: null } })).j.from, null);
  assert.equal((await call('/boards?today=2026-12-16&now=2026-12-16T08:00', { key: hal.key })).j.zoom.ballast.hard, 0, 'off again');
});
await ok('Zoomies grace (v1.70): a catch-up days later counts for its date, hidden until you race it; the early end', async () => {
  // Dec 22: Jonathan never ran Monday's Cozy (Halina won it alone). It's hidden from him; then he catches up.
  let b = (await call('/boards?today=2026-12-22&now=2026-12-22T09:00', { key: jon.key })).j.zoom;
  assert.ok(!b.over && !b.early);
  assert.deepEqual(b.grace, { until: '2026-12-25', close: '2026-12-26T03:00' });
  const c0 = b.days[0].modes.cozy;
  assert.ok(c0.rows.length === 1 && c0.rows.every((x) => x.hid && x.t === undefined), 'hidden from Jonathan: he can still catch up');
  assert.deepEqual([c0.final, c0.closed, c0.fixed], [0, 1, 0]);
  assert.equal((await call('/sync', { key: jon.key, body: { entries: [RUN('cozy', '2026-12-14', 2600, { at: '2026-12-22T15:00:00.000Z', cu: 1 })] } })).j.added, 1);
  b = (await call('/boards?today=2026-12-22&now=2026-12-22T10:00', { key: jon.key })).j.zoom;
  const c = b.days[0].modes.cozy;
  assert.deepEqual(c.rows.map((x) => [x.p, x.t, x.cu | 0]), [[hal.pid, 2500, 0], [jon.pid, 2600, 1]], 'his catch-up, marked, behind hers');
  assert.deepEqual([c.final, c.fixed, c.winners], [1, 1, [hal.pid]]);
  assert.deepEqual(b.racers.map((x) => [x.p, x.n]).sort(), [[hal.pid, 3], [jon.pid, 3]].sort());
  // A run finished after the grace is refused.
  assert.deepEqual((await call('/sync', { key: jon.key, body: { entries: [RUN('cozy', '2026-12-15', 2600, { at: '2026-12-26T16:00:00.000Z' })] } })).j.refused, ['z:2026-12-15#1']);
  // Both run the rest (18 each): the week ends early, on Dec 23.
  const ran = ['hard:2026-12-14', 'cozy:2026-12-14', 'hard:2026-12-15'];
  const rest = (tt) => zoomDays().flatMap((d) => ['cozy', 'hard', 'extreme'].map((md) => [d, md])).filter(([d, md]) => !ran.includes(`${md}:${d}`)).map(([d, md]) => RUN(md, d, tt, { at: '2026-12-23T14:00:00.000Z', cu: 1 }));
  assert.equal((await call('/sync', { key: hal.key, body: { entries: rest(9000) } })).j.added, 18);
  b = (await call('/boards?today=2026-12-23&now=2026-12-23T09:30', { key: hal.key })).j.zoom;
  assert.ok(!b.over, 'Jonathan still has 18 to go');
  assert.equal((await call('/sync', { key: jon.key, body: { entries: rest(8000) } })).j.added, 18);
  b = (await call('/boards?today=2026-12-23&now=2026-12-23T10:00', { key: hal.key })).j.zoom;
  assert.ok(b.over && b.early, 'both done: over');
  assert.deepEqual(b.series.extreme.champions, [jon.pid]);
  assert.ok(b.series.extreme.rows[0].total > 0, 'totals once it\'s over');
  // Someone new posting after that doesn't reopen it.
  const marc = (await call('/join', { body: { code: 'cheddar-test-code', uid: uid(5), name: 'Marc' } })).j;
  assert.equal((await call('/sync', { key: marc.key, body: { entries: [RUN('cozy', '2026-12-20', 3000, { at: '2026-12-23T15:00:00.000Z', cu: 1 })] } })).j.added, 1);
  b = (await call('/boards?today=2026-12-23&now=2026-12-23T11:00', { key: marc.key })).j.zoom;
  assert.ok(b.over && b.early);
  assert.ok(!b.days[6].modes.cozy.rows.some((x) => x.p === marc.pid), 'his run is left out');
  assert.equal((await call('/admin/remove', { key: 'admin-test-token', body: { pid: marc.pid } })).j.removed, 'Marc');
});
await ok('climbs (v1.64): stored per player, replaced whole, bad Climbs dropped, shown on /boards', async () => {
  const xc = { n: 3, d0: '2026-12-01', d: [0, null, 2], p: 1, h: 3 };
  const r = await call('/sync', { key: hal.key, body: { entries: [], climbs: { xc, hc: { n: 2, d: [0], p: 1, h: 2 }, c: { n: 0, d: [], p: 1, h: 0 } } } });
  assert.equal(r.status, 200);
  assert.equal(r.j.added, 0, 'climbs alone add no solves');
  let got = (await call(`/boards?today=${TODAY}`, { key: jon.key })).j.players;
  assert.deepEqual(got.find((p) => p.p === hal.pid).climbs, { xc, c: { n: 0, d: [], p: 1, h: 0 } }, 'the Hard Climb with the wrong number of days is dropped');
  assert.equal(got.find((p) => p.p === jon.pid).climbs, undefined, 'no climbs until the phone sends them');
  // Sent with solves: the solves still count, and the climbs replace the old ones.
  const s2 = await call('/sync', { key: hal.key, body: { entries: [E('xc:1', 'climb', { at: '2026-12-01T10:00:00.000Z' })], climbs: { xc: { ...xc, n: 4, d: [0, null, 2, 3], h: 4 } } } });
  assert.equal(s2.j.added, 1);
  got = (await call(`/boards?today=${TODAY}`, { key: jon.key })).j.players;
  assert.deepEqual(got.find((p) => p.p === hal.pid).climbs, { xc: { ...xc, n: 4, d: [0, null, 2, 3], h: 4 } });
  // Junk never lands.
  for (const climbs of ['x', [1], { xc: { n: 999, d: [] } }, { xc: { n: 1, d: [5] } }, { xc: { n: 1, d0: 'soon', d: [0] } }]) {
    assert.equal((await call('/sync', { key: jon.key, body: { entries: [], climbs } })).status, 200);
  }
  assert.deepEqual((await call(`/boards?today=${TODAY}`, { key: jon.key })).j.players.find((p) => p.p === jon.pid).climbs ?? {}, {});
});
await ok('rename: follows Your name, unique', async () => {
  assert.equal((await call('/name', { key: jon.key, body: { name: 'halina' } })).j.error, 'name_taken');
  assert.equal((await call('/name', { key: jon.key, body: { name: 'Jon' } })).j.name, 'Jon');
  assert.equal((await call('/name', { key: jon.key, body: { name: 'JON' } })).j.name, 'JON', 'own name, new case');
});
await ok('admin: needs the token; lists, renames and removes', async () => {
  assert.equal((await call('/admin/players', { key: hal.key })).status, 401);
  const l = await call('/admin/players', { key: 'admin-test-token' });
  assert.deepEqual(l.j.players.map((p) => [p.name, p.solves]), [['Halina', HAL.length + 1 + 21 + 1], ['JON', JON.length + 21]]); // + the re-climb, 21 runs (v1.70's grace test runs the rest) and the climbs test's hold
  assert.equal((await call('/admin/rename', { key: 'admin-test-token', body: { pid: jon.pid, name: 'Jonathan' } })).j.name, 'Jonathan');
  assert.equal((await call('/admin/remove', { key: 'admin-test-token', body: { pid: jon.pid } })).j.removed, 'Jonathan');
  assert.equal((await call('/boards', { key: jon.key })).status, 401, 'a removed key stops working');
  const r = await call(`/boards?today=${TODAY}`, { key: hal.key });
  assert.deepEqual(r.j.players.map((p) => p.name), ['Halina']);
  // The removed phone can join again, and its log posts again.
  const again = (await call('/join', { body: { code: 'cheddar-test-code', uid: uid(2), name: 'Jonathan' } })).j;
  assert.equal((await call('/sync', { key: again.key, body: { entries: JON } })).j.added, JON.length);
});
await ok('20 wrong codes an hour from one address locks joining there', async () => {
  for (let i = 0; i < 20; i++) assert.equal((await call('/join', { ip: '9.9.9.9', body: { code: `guess${i}`, uid: uid(9), name: 'X' } })).status, 403);
  assert.equal((await call('/join', { ip: '9.9.9.9', body: { code: 'cheddar-test-code', uid: uid(9), name: 'X' } })).j.error, 'too_many');
  assert.equal((await call('/join', { ip: '8.8.8.8', body: { code: 'cheddar-test-code', uid: uid(9), name: 'X' } })).status, 200, 'other addresses are fine');
});

console.log(`\n${passed} passed`);
stop();
process.exit(0);
