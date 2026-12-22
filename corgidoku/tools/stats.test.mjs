// Solve log (v1.53, leaderboard plan push 1): node tools/stats.test.mjs
// The pure parts (stats.js) plus a small model of the game's flows that uses them the way app.js does:
// a puzzle's progress keeps its counters (ct) and its logged flag (lg) through Start over and Snack break.
// tools/stats.pw.mjs checks the same flows in the real app.
import assert from 'node:assert/strict';
import { logDefaults, backfillLog, fillLog, logSolve, solveEntry, newCounts, pawDiff, tapOffGrace, notePaws, undoPaws, TAPOFF_GRACE_MS, makeUid, kindOfPid, modeOfPid, fitOf } from '../stats.js';
import { resetClimb, shopDefaults } from '../shop.js';

// ---------- uid ----------
const u = makeUid();
assert.match(u, /^[0-9a-f]{16}$/);
assert.notEqual(makeUid(), u, 'random');
{ const db = { uid: 'abcdef0123456789' }; logDefaults(db); assert.equal(db.uid, 'abcdef0123456789', 'kept'); assert.deepEqual(db.log, []); }
{ const db = { uid: 'nope' }; logDefaults(db); assert.match(db.uid, /^[0-9a-f]{16}$/, 'a bad uid is replaced'); }

// ---------- kinds and modes ----------
assert.equal(kindOfPid('d:2026-12-08', '2026-12-08'), 'daily');
assert.equal(kindOfPid('xd:2026-12-01', '2026-12-08'), 'past');
assert.equal(kindOfPid('hc:12'), 'climb');
assert.equal(kindOfPid('kb:3'), 'bonus');
assert.equal(kindOfPid('hw:2026-11-24', '2026-11-24'), 'wild');
assert.deepEqual(['kd:1', 'c:1', 'hb:1', 'xc:1', 'w:1', 'xw:1'].map(modeOfPid), ['chill', 'cozy', 'hard', 'extreme', 'cozy', 'extreme']);

// ---------- a model of the game (the same calls app.js makes) ----------
const EMPTY = 0, PAW = 1, AUTO = 2, CORGI = 3, NOPE = 4;
const n = 5, sol = [1, 3, 0, 2, 4]; // row r's corgi is in column sol[r]
const spot = (r) => r * n + sol[r];
function game(db, pid, worn = {}, settings = { autoPaws: true, relaxed: false }) {
  const saved = db.progress[pid];
  const G = { pid, cells: saved?.cells ? [...saved.cells].map(Number) : new Array(n * n).fill(EMPTY), mistakes: saved?.mistakes ?? 0, hints: saved?.hints ?? 0,
    solvedAt: saved?.solvedAt, best: saved?.best, solved: !!saved?.solved, elapsed: saved?.elapsed ?? 0, ct: newCounts(saved?.ct), lg: saved?.lg ? 1 : 0, history: [], sn: saved?.sn || null };
  const persist = () => { db.progress[pid] = { cells: G.cells.join(''), mistakes: G.mistakes, hints: G.hints, solved: G.solved, solvedAt: G.solvedAt, best: G.best, elapsed: G.elapsed, ct: G.ct, ...(G.lg ? { lg: 1 } : {}) }; };
  const snap = () => G.history.push({ cells: G.cells.slice() });
  let last = -1;
  const api = {
    G,
    tap(i, val = PAW) { G.ct.tp++; snap(); const was = G.cells.slice(); G.cells[i] = G.cells[i] === EMPTY || G.cells[i] === AUTO ? val : EMPTY; pawDiff(G.ct, was, G.cells, sol, n); last = i; persist(); return api; },
    dbl(i, val = PAW) { api.tap(i, val); G.ct.tp++; const h = G.history.pop(); pawDiff(G.ct, h.cells, G.cells, sol, n, { sign: -1 }); G.cells = h.cells; snap(); api.corgi(i); return api; },
    corgi(i) {
      const r = Math.floor(i / n);
      if (sol[r] !== i % n) { G.cells[i] = NOPE; G.mistakes++; persist(); return api; }
      G.cells[i] = CORGI; G.ct.cp++; persist();
      if (G.cells.filter((v) => v === CORGI).length === n) api.win();
      return api;
    },
    drag(list, val = PAW) { G.ct.tp++; snap(); const was = G.cells.slice(); for (const i of list) if ([EMPTY, AUTO, PAW, 5, 6, 7, 8].includes(G.cells[i])) G.cells[i] = val; pawDiff(G.ct, was, G.cells, sol, n); persist(); return api; },
    undo() { const now = G.cells; const h = G.history.pop(); if (!h) return api; G.ct.un++; pawDiff(G.ct, now, h.cells, sol, n, { adds: false }); G.cells = h.cells; persist(); return api; },
    clear() { snap(); const was = G.cells; G.cells = G.cells.map((v) => (v === CORGI || v === NOPE ? v : EMPTY)); pawDiff(G.ct, was, G.cells, sol, n, { adds: false }); persist(); return api; },
    sniffWrong(i) { G.hints++; snap(); G.cells[i] = EMPTY; persist(); return api; }, // Sniff takes a wrong paw off: not the player's take-back
    look() { G.hints++; G.sn = { a: false }; persist(); return api; },
    answer() { if (!G.sn?.a) G.ct.sa++; G.sn = { a: true }; persist(); return api; },
    startOver() { snap(); G.cells.fill(EMPTY); G.solved = false; persist(); return api; },
    snackBreak() { G.cells.fill(EMPTY); G.history = []; persist(); return api; },
    tick(s) { G.elapsed += s; return api; },
    win() {
      G.solved = true; G.solvedAt ??= '2026-12-08'; G.best = G.best ? Math.min(G.best, G.elapsed) : G.elapsed;
      const p = { lg: G.lg };
      logSolve(db, p, { pid, solvedAt: G.solvedAt, at: '2026-12-08T20:00:00.000Z', n, st: 9, elapsed: G.elapsed, mistakes: G.mistakes, hints: G.hints, ct: G.ct, autoPaws: settings.autoPaws, relaxed: settings.relaxed, worn, v: '1.53' });
      G.lg = p.lg; persist(); return api;
    },
    solveAll() { for (let r = 0; r < n; r++) if (G.cells[spot(r)] !== CORGI) api.corgi(spot(r)); return api; },
  };
  return api;
}
const freshDb = () => { const db = { progress: {} }; shopDefaults(db); logDefaults(db); return db; };

// ---------- a solve logs once; a replay doesn't; Start over then re-solve doesn't double-log ----------
{
  const db = freshDb(), worn = { head: 'tiara', face: 'monocle:silver', scene: 'lava', frame: 'gold' };
  game(db, 'd:2026-12-08', worn).tick(95).solveAll();
  assert.equal(db.log.length, 1, 'one solve, one entry');
  const e = db.log[0];
  assert.deepEqual([e.id, e.k, e.md, e.d, e.n, e.st, e.t, e.m, e.v], ['d:2026-12-08', 'daily', 'cozy', '2026-12-08', 5, 9, 95, 0, '1.53']);
  assert.deepEqual(e.fit, worn, 'the outfit snapshot matches worn');
  worn.head = 'cowboy'; assert.equal(e.fit.head, 'tiara', 'a snapshot, not a reference');
  assert.equal(db.progress['d:2026-12-08'].lg, 1);
  game(db, 'd:2026-12-08').startOver().tick(30).solveAll();
  assert.equal(db.log.length, 1, 'Start over then re-solve does not log again');
  game(db, 'd:2026-12-08').snackBreak().solveAll();
  assert.equal(db.log.length, 1, 'Snack break then re-solve does not log again');
}

// ---------- a scripted play: counts ----------
{
  const db = freshDb(), pid = 'hc:12';
  const g = game(db, pid);
  g.tap(spot(0)); // a Prime Paw on a corgi spot: wrong paw
  assert.deepEqual([g.G.ct.pw, g.G.ct.pwx, g.G.ct.pxb, g.G.ct.pwr], [1, 1, 0, 0], 'pwx 1 when placed');
  g.tap(spot(0)); // tapped off
  assert.deepEqual([g.G.ct.pw, g.G.ct.pwx, g.G.ct.pwr], [1, 1, 1], 'pwr 1 when taken back; pwx stays');
  g.startOver();
  const kept = game(db, pid); // reopen after Start over
  assert.deepEqual([kept.G.ct.pwx, kept.G.ct.pwr], [1, 1], 'Start over keeps pwx and pwr');
  kept.tap(spot(1), 6); // a brainstorm paw (slot 3) on a corgi spot
  assert.deepEqual([kept.G.ct.pwx, kept.G.ct.pxb], [2, 1], 'brainstorm wrong paws count, and pxb says so');
  kept.tap(0); // a paw on a cell that isn't an answer (row 0, col 0)
  kept.undo(); // takes back that paw: pwr +1, un +1
  kept.drag([10, 11, 12, 13]); // row 2: col 0 is the answer
  assert.equal(kept.G.ct.pwx, 3, 'a dragged paw onto a corgi spot counts');
  kept.drag([10, 11], 5); // v1.72: Maybe over two No corgi paws takes those back and places two Maybes
  kept.clear(); // Clear paws takes back every hand paw
  kept.corgi(2 * n + 4); // a wrong corgi: a mistake
  kept.look().answer().answer(); // one Sniff step, answer shown twice: sa 1
  kept.tap(3 * n + 0).sniffWrong(3 * n + 0); // not on a corgi spot, but Sniff removing a paw is never pwr
  kept.snackBreak();
  kept.dbl(spot(0)).dbl(spot(1)); // double-taps: corgis, and the first tap's paw is taken back
  kept.solveAll();
  const e = db.log.at(-1);
  // taps: 2 + 1 + 1 + 2 drags + 1 + 4 (two double-taps) = 11 (tapping via corgi() for the rest isn't a board tap in this model)
  assert.deepEqual({ tp: e.tp, cp: e.cp, pw: e.pw, pwx: e.pwx, pxb: e.pxb, pwr: e.pwr, un: e.un, m: e.m, sl: e.sl, sa: e.sa },
    { tp: 11, cp: 5, pw: 2 + 1 + 4 + 2 + 1, pwx: 4, pxb: 2, pwr: 1 + 1 + 2 + 4 + 1, un: 1, m: 1, sl: 2, sa: 1 });
  // pw: 1 (first) + 1 (Maybe) + 1 (cell 1, undone) + 4 (drag) + 2 (Maybes over it) + 1 (cell 15) = 10. pwr: tap-off 1 + undo 1 + painted over 2 + clear 5 = 9.
  assert.equal(e.pw, 10); assert.equal(e.pwr, 9);
  // Maybe's share (what Records leaves out): 3 placed, 2 of them on corgi spots, 3 taken back by Clear paws.
  assert.deepEqual([e.pwb, e.pxb, e.prb], [3, 2, 3]);
  assert.equal(e.k, 'climb'); assert.equal(e.md, 'hard'); assert.equal(e.d, undefined);
  assert.equal(db.log.length, 1);
}

// ---------- Restart Climb: a re-climbed hold logs again, marked rc ----------
{
  const db = freshDb();
  game(db, 'kc:3').tick(40).corgi(spot(4)).corgi(3).solveAll(); // a guess-y climb: 1 mistake
  assert.equal(db.log.length, 1);
  db.paid['kc:3'] = 15;
  resetClimb(db, 'kc');
  game(db, 'kc:3').tick(25).solveAll();
  assert.equal(db.log.length, 2, 're-climb logs');
  assert.equal(db.log[1].rc, 1); assert.equal(db.log[0].rc, undefined);
  assert.equal(db.log[1].m, 0, 'the re-climb starts at 0 mistakes');
  game(db, 'kc:3').startOver().solveAll();
  assert.equal(db.log.length, 2, 'and a replay of the re-climb does not');
}

// ---------- backfill ----------
{
  const db = { progress: {
    'd:2026-12-01': { cells: '3'.repeat(36), solved: true, solvedAt: '2026-12-01', best: 200.4, mistakes: 2, hints: 1 },
    'xd:2026-11-20': { cells: '0'.repeat(100), solved: false, solvedAt: '2026-11-25', best: 900 }, // solved, then Start over
    'hc:5': { cells: '0'.repeat(81), solved: false, elapsed: 30 }, // in progress, never solved: not logged
    'w:2026-11-24': { cells: '0'.repeat(64), solved: true, solvedAt: '2026-11-24', best: 300, fl: 20 },
    'hw:2026-11-24': { cells: '0'.repeat(81), solved: true, solvedAt: '2026-11-24', best: 500, fl: 33, fe: 1 },
  }, paid: { 'd:2026-12-01': 20, 'c:7': 3, 'c:8': 3, 'w:2026-11-24': 26 }, worn: {} };
  db.progress['c:8'] = { cells: '0'.repeat(49), solved: true, solvedAt: '2026-12-02', best: 60 };
  const info = (pid) => (pid === 'c:7' ? { n: 6, st: 11 } : pid === 'd:2026-12-01' ? { n: 6, st: 14 } : null);
  const k = backfillLog(db, info);
  assert.equal(k, 6, 'five solved in progress + one paid hold cleared by Restart Climb');
  const by = Object.fromEntries(db.log.map((e) => [e.id, e]));
  assert.ok(!by['hc:5'], 'unsolved progress is not backfilled');
  assert.deepEqual(by['d:2026-12-01'], { id: 'd:2026-12-01', k: 'daily', md: 'cozy', d: '2026-12-01', at: '2026-12-01', n: 6, st: 14, t: 200, bf: 1 }, 'no mistakes, Sniffs or paw stats');
  assert.equal(by['xd:2026-11-20'].k, 'past'); assert.equal(by['xd:2026-11-20'].n, 10, 'n from the saved cells');
  assert.equal(by['w:2026-11-24'].fl, 20); assert.equal(by['hw:2026-11-24'].fl, undefined, 'estimated flips left out');
  assert.deepEqual(by['c:7'], { id: 'c:7', k: 'climb', md: 'cozy', n: 6, st: 11, bf: 1 });
  assert.deepEqual(db.log.map((e) => e.at || ''), [...db.log.map((e) => e.at || '')].sort(), 'oldest first');
  assert.ok(db.progress['d:2026-12-01'].lg && db.progress['xd:2026-11-20'].lg && !db.progress['hc:5'].lg);
  const before = JSON.stringify(db.log);
  assert.equal(backfillLog(db, info), 0, 'idempotent');
  delete db.progress['d:2026-12-01'].lg;
  assert.equal(backfillLog(db, info), 0, 'idempotent even if a flag is lost');
  assert.equal(JSON.stringify(db.log), before);
  // A later solve of an old puzzle after Start over: its progress has lg, so nothing is logged.
  const g = game(db, 'xd:2026-11-20'); assert.equal(g.G.lg, 1);
  // fillLog adds steps once the files load.
  assert.equal(fillLog(db, (pid) => (pid === 'xd:2026-11-20' ? { n: 10, st: 40 } : null)), 1);
  assert.equal(by['xd:2026-11-20'].st, 40);
  assert.equal(fillLog(db, (pid) => (pid === 'xd:2026-11-20' ? { n: 10, st: 40 } : null)), 0, 'fill is idempotent');
  // The re-climbed backfilled hold c:7 logs with rc.
  game(db, 'c:7').solveAll();
  assert.equal(db.log.at(-1).id, 'c:7'); assert.equal(db.log.at(-1).rc, 1);
}
{ const db = { progress: {} }; assert.equal(backfillLog(db), 0); assert.deepEqual(db.log, []); assert.match(db.uid, /^[0-9a-f]{16}$/); }

// ---------- the tap-off grace (v1.55) ----------
{
  assert.equal(TAPOFF_GRACE_MS, 2000);
  const before = new Array(n * n).fill(EMPTY), after = before.slice();
  for (const i of [10, 11, 12]) after[i] = PAW; // a swipe over row 2, whose answer is col 0 (cell 10)
  const ct = pawDiff(newCounts(), before, after, sol, n), recent = notePaws({}, before, after, 1000);
  assert.deepEqual([ct.pw, ct.pwx], [3, 1]);
  // Tapping off the corgi-spot paw 1.5 s later: it never happened.
  assert.equal(tapOffGrace(ct, recent, 10, sol, n, 2500), true);
  assert.deepEqual([ct.pw, ct.pwx, ct.pwr], [2, 0, 0]);
  assert.equal(tapOffGrace(ct, recent, 10, sol, n, 2500), false, 'once per paw');
  // Tapping off another one 2.5 s after the swipe: no grace (the caller counts pwr).
  assert.equal(tapOffGrace(ct, recent, 11, sol, n, 3500), false);
  assert.deepEqual([ct.pw, ct.pwx], [2, 0]);
  // A misclick by tap: a brainstorm paw on a corgi spot, tapped off 0.7 s later.
  const b2 = after.slice(), a2 = after.slice(); a2[spot(3)] = 6;
  pawDiff(ct, b2, a2, sol, n); notePaws(recent, b2, a2, 5000);
  assert.deepEqual([ct.pw, ct.pwx, ct.pxb], [3, 1, 1]);
  assert.equal(tapOffGrace(ct, recent, spot(3), sol, n, 5700), true);
  assert.deepEqual([ct.pw, ct.pwx, ct.pxb], [2, 0, 0]);
  assert.equal(tapOffGrace(ct, null, 12, sol, n, 0), false);
}
// ---------- Undo gets the grace too (v1.56) ----------
{
  const b = new Array(n * n).fill(EMPTY), a = b.slice();
  a[0] = PAW; // an old paw, placed at 0 s
  const ct = pawDiff(newCounts(), b, a, sol, n), recent = notePaws({}, b, a, 0);
  const a2 = a.slice(); for (const i of [10, 11]) a2[i] = PAW; // a swipe at 5 s (cell 10 is a corgi spot)
  pawDiff(ct, a, a2, sol, n); notePaws(recent, a, a2, 5000);
  assert.deepEqual([ct.pw, ct.pwx], [3, 1]);
  undoPaws(ct, recent, a2, a, sol, n, 6000); // Undo at 6 s: the swipe is cancelled
  assert.deepEqual([ct.pw, ct.pwx, ct.pwr], [1, 0, 0]);
  undoPaws(ct, recent, a, b, sol, n, 9000); // Undo of the old paw: a take-back
  assert.deepEqual([ct.pw, ct.pwr], [1, 1]);
}

// ---------- entry shape ----------
{
  const e = solveEntry({ pid: 'xw:2026-11-26', solvedAt: '2026-11-26', at: 'x', n: 10, st: 30, elapsed: 600.6, mistakes: 0, hints: 0, ct: {}, autoPaws: false, relaxed: true, worn: {}, v: '1.53', flips: 41, partial: 1 });
  assert.deepEqual([e.k, e.md, e.t, e.ap, e.rx, e.fl, e.ps], ['wild', 'extreme', 601, 0, 1, 41, 1]);
  assert.ok(JSON.stringify(e).length < 260, `small: ${JSON.stringify(e).length} bytes`);
  assert.deepEqual(fitOf({ head: 'tiara', neck: undefined, extra: 1 }), { head: 'tiara' });
}
console.log('stats.test: all passed');
