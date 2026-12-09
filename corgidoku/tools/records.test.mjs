// Records (v1.57, leaderboard plan push 2): node tools/records.test.mjs
// The pure parts (records.js) over hand-made logs: streaks, fastest by size, pace, Climb passes and
// laps (the ghost), the play-style stats and paw accuracy by both rules.
import assert from 'node:assert/strict';
import { streaks, fastest, pace, paceOf, climbPasses, ghostLap, playStats, recordsFor, isClean, sniffFree, LAP } from '../records.js';
import { solveEntry, logSolve, pawDiff, tapOffGrace, newCounts } from '../stats.js';

const E = (id, o = {}) => {
  const [pre, key] = id.split(':');
  const md = { kd: 'chill', kc: 'chill', d: 'cozy', c: 'cozy', b: 'cozy', hd: 'hard', hc: 'hard', xd: 'extreme', xc: 'extreme', w: 'cozy' }[pre];
  const k = pre.endsWith('c') ? 'climb' : pre.endsWith('b') ? 'bonus' : pre.endsWith('w') ? 'wild' : 'daily';
  return { id, k, md, n: 6, st: 12, t: 120, m: 0, sl: 0, sa: 0, tp: 20, cp: 6, pw: 10, pwb: 0, un: 0, pwx: 0, pxb: 0, pwr: 0, ap: 1, rx: 0, fit: {}, v: '1.57', ...o };
};
const near = (a, b, msg) => assert.ok(Math.abs(a - b) < 1e-9, `${msg}: ${a} vs ${b}`);

// ---------- clean and sniff-free ----------
assert.ok(isClean(E('d:1')));
assert.ok(!isClean(E('d:1', { m: 1 })) && !isClean(E('d:1', { sl: 1 })) && !isClean(E('d:1', { sa: 1 })));
assert.ok(!isClean({ id: 'd:1', md: 'cozy', t: 90, bf: 1 }), 'a backfilled solve is never clean');
assert.ok(sniffFree({ id: 'd:1', bf: 1 }), 'a backfilled time counts for times');
assert.ok(isClean(E('d:1', { rx: 1 })), 'Relaxed counts (Jonathan)');

// ---------- streaks: dailies solved on their day only (v1.58) ----------
{
  const log = [
    { id: 'd:a', md: 'cozy', k: 'daily', t: 50, bf: 1 }, { id: 'd:b', md: 'cozy', k: 'daily', t: 60, bf: 1 }, // skipped
    E('d:1'), E('d:2'), E('c:1', { m: 2 }), E('d:3', { m: 1 }), // run of 2 (a messy hold doesn't break it), then broken
    E('hd:1'), // other mode: doesn't break Cozy's run
    E('d:4'), E('c:2', { rc: 1 }), E('b:1', { sl: 1 }), E('d:5', { rx: 1 }), E('d:9', { k: 'past', m: 3 }), // 2 again: Relaxed counts; past days, holds and yards don't
  ];
  assert.deepEqual(streaks(log, 'cozy'), { cur: 2, best: 2, n: 5 });
  log.push(E('d:6'), E('d:7'));
  assert.deepEqual(streaks(log, 'cozy'), { cur: 4, best: 4, n: 7 });
  log.push(E('d:8', { sa: 1 }));
  assert.deepEqual(streaks(log, 'cozy'), { cur: 0, best: 4, n: 8 }, 'a Sniff answer breaks it');
  log.push(E('d:10'));
  assert.deepEqual(streaks(log, 'cozy'), { cur: 1, best: 4, n: 9 });
  assert.deepEqual(streaks(log, 'hard'), { cur: 1, best: 1, n: 1 });
  assert.deepEqual(streaks([E('c:1'), E('c:2')], 'cozy'), { cur: 0, best: 0, n: 0 }, 'Climb holds alone make no streak');
  assert.deepEqual(streaks([], 'cozy'), { cur: 0, best: 0, n: 0 });
  assert.deepEqual(streaks(undefined, 'cozy'), { cur: 0, best: 0, n: 0 });
}

// ---------- fastest by size ----------
{
  const log = [
    { id: 'd:2026-11-20', md: 'cozy', k: 'daily', n: 6, t: 80, bf: 1 }, // old, fastest 6×6 so far
    E('d:2026-12-01', { n: 6, t: 95 }),
    E('d:2026-12-02', { n: 7, t: 200, m: 2 }), // mistakes allowed
    E('d:2026-12-03', { n: 7, t: 150, sl: 1 }), // a Sniff look: out
    E('d:2026-12-04', { n: 7, t: 210, k: 'past' }),
    E('c:9', { n: 5, t: 10 }), E('b:3', { n: 5, t: 9 }), E('w:2026-11-23', { n: 8, t: 30 }), // not dailies: out
    E('d:2026-12-05', { n: 8, t: 0 }), // no time
    E('d:2026-12-06', { n: 6, t: 80 }), // a tie: the earlier one stays
  ];
  const f = fastest(log, 'cozy');
  assert.deepEqual(f.map((x) => [x.n, x.e.t, x.e.id]), [[6, 80, 'd:2026-11-20'], [7, 200, 'd:2026-12-02']]);
  assert.equal(f[0].e.bf, 1, 'the mark comes with it');
  log.push(E('d:2026-12-07', { n: 6, t: 79 }));
  assert.equal(fastest(log, 'cozy')[0].e.id, 'd:2026-12-07');
  assert.deepEqual(fastest(log, 'hard'), []);
}

// ---------- pace ----------
{
  const log = [E('d:1', { t: 120, st: 12 }), E('c:1', { t: 30, st: 6 }), E('d:2', { t: 60, st: 20, sa: 1 }), E('w:x', { t: 10, st: 20 }), E('d:3', { t: 90, st: 0 }), { id: 'd:0', md: 'cozy', k: 'daily', t: 40, st: 10, bf: 1 }];
  const p = pace(log, 'cozy');
  assert.equal(p.count, 3, 'Sniff, Wild and no-steps are out; backfilled counts');
  assert.equal(p.best.id, 'd:0'); near(paceOf(p.best), 4, 'best pace');
  near(p.typical, 5, 'median of 10, 5, 4');
  const many = Array.from({ length: 14 }, (_, i) => E(`d:${i}`, { t: (i + 1) * 10, st: 10 }));
  near(pace(many, 'cozy').typical, 9.5, 'median of the last 10 (5..14)');
  assert.deepEqual(pace([], 'cozy'), { best: null, typical: null, count: 0 });
}

// ---------- Climb passes and laps ----------
{
  // Pass 1: holds 1-12, hold 3 backfilled, hold 8 paid-only (no time). Then Restart Climb; pass 2: holds 1-10.
  const log = [{ id: 'kc:8', k: 'climb', md: 'chill', bf: 1 }];
  for (let h = 1; h <= 12; h++) if (h !== 8) log.push(h === 3 ? { id: 'kc:3', k: 'climb', md: 'chill', t: 30, bf: 1 } : E(`kc:${h}`, { t: 20 }));
  const p1 = climbPasses(log, 'kc');
  assert.equal(p1.length, 1);
  assert.deepEqual([p1[0].count, p1[0].top], [12, 12]);
  assert.deepEqual(p1[0].laps, [{ hold: 5, t: 110, bf: true }, { hold: 10, t: null, bf: false }], 'hold 8 has no time, so lap 10 is unknown');
  for (let h = 1; h <= 10; h++) log.push(E(`kc:${h}`, { t: h <= 5 ? 18 : 25, rc: 1 }));
  const ps = climbPasses(log, 'kc');
  assert.equal(ps.length, 2);
  assert.deepEqual([ps[1].pass, ps[1].count, ps[1].top], [2, 10, 10]);
  assert.deepEqual(ps[1].laps, [{ hold: 5, t: 90, bf: false, diff: -20 }, { hold: 10, t: 215, bf: false }], '20 s ahead at hold 5; no ghost at 10');
  assert.deepEqual(climbPasses(log, 'c'), [], 'other climbs untouched');
  // The ghost line on the win sheet.
  const at5 = log.find((e) => e.id === 'kc:5' && e.rc);
  assert.deepEqual(ghostLap(log, at5), { hold: 5, pass: 2, now: 90, then: 110, diff: -20, bf: true });
  assert.equal(ghostLap(log, log.find((e) => e.id === 'kc:10' && e.rc)), null, 'the first pass has no time for lap 10');
  assert.equal(ghostLap(log, log.find((e) => e.id === 'kc:4' && e.rc)), null, 'not a lap hold');
  assert.equal(ghostLap(log, log.find((e) => e.id === 'kc:5' && !e.rc && !e.bf)), null, 'pass 1 has no ghost');
  assert.equal(ghostLap(log, E('d:1')), null);
  // A third pass races the second, not the first.
  for (let h = 1; h <= 5; h++) log.push(E(`kc:${h}`, { t: 20, rc: 1 }));
  const g3 = ghostLap(log, log.at(-1));
  assert.deepEqual([g3.pass, g3.now, g3.then, g3.diff, g3.bf], [3, 100, 90, 10, false]);
  assert.equal(LAP, 5);
}

// ---------- play style and paw accuracy ----------
{
  const log = [
    E('d:1', { n: 6, tp: 30, pw: 20, pwb: 4, pwx: 3, pxb: 2, pwr: 5, un: 1, ap: 1 }),
    E('d:2', { n: 8, tp: 34, pw: 10, pwb: 0, pwx: 1, pxb: 0, pwr: 1, un: 3, ap: 1, m: 1 }),
    E('d:3', { n: 6, tp: 40, pw: 30, pwb: 0, pwx: 6, pxb: 0, pwr: 2, un: 0, ap: 0, sl: 1 }),
    E('d:4', { pw: 99, pwx: 99, ps: 1 }), // started before v1.53: out
    { id: 'd:5', md: 'cozy', k: 'daily', t: 50, bf: 1 }, // backfilled: out
  ];
  const s = playStats(log, 'cozy');
  assert.equal(s.solves, 3);
  assert.equal(s.corgis, 20);
  near(s.tapsPerCorgi, 104 / 20, 'taps per corgi');
  near(s.pawsPerCorgi, 60 / 20, 'paws per corgi');
  near(s.wrongPerSolve, 10 / 3, 'wrong paws (all colors) per solve');
  near(s.wrongPrimePerSolve, 8 / 3, 'wrong Prime paws per solve');
  near(s.backPerSolve, 8 / 3, 'paws back');
  near(s.undosPerSolve, 4 / 3, 'undos');
  near(s.cleanPct, 1 / 3, 'clean');
  near(s.sniffFreePct, 2 / 3, 'sniff-free');
  // Auto paws on: Prime = 1 - (4 - 2) / (30 - 4); all colors = 1 - 4 / 30.
  assert.equal(s.auto.solves, 2);
  near(s.auto.prime, 1 - 2 / 26, 'Prime accuracy, auto');
  near(s.auto.all, 1 - 4 / 30, 'all-colors accuracy, auto');
  near(s.manual.prime, 1 - 6 / 30, 'Prime accuracy, manual');
  near(s.manual.all, 0.8, 'all-colors accuracy, manual');
  // Before v1.57 there was no pwb: the Prime denominator falls back to every paw.
  const old = playStats([E('d:1', { pw: 20, pwb: undefined, pwx: 3, pxb: 1, v: '1.56' })], 'cozy');
  near(old.auto.prime, 1 - 2 / 20, 'v1.56 entry uses pw');
  const none = playStats([], 'cozy');
  assert.deepEqual([none.solves, none.tapsPerCorgi, none.cleanPct, none.auto.prime, none.auto.all], [0, null, null, null, null]);
  assert.equal(playStats([E('d:1', { pw: 0 })], 'cozy').auto.all, null, 'no paws, no accuracy');
}

// ---------- all of it, and pwb from the real counters ----------
{
  const r = recordsFor([E('d:1'), E('c:1'), E('hd:1')], 'cozy');
  assert.deepEqual([r.md, r.total, r.streak.cur, r.fastest.length, r.pace.count, r.climb.length, r.play.solves], ['cozy', 2, 1, 1, 2, 1, 2]);
  // pwb counts brainstorm paws placed, and the tap-off grace takes one back.
  const ct = newCounts(), n = 4, sol = [1, 3, 0, 2], before = Array(16).fill(0);
  const after = before.slice(); after[0] = 5; after[1] = 6; after[2] = 1; // two brainstorm, one Prime (cell 1 = row 0's corgi)
  pawDiff(ct, before, after, sol, n);
  assert.deepEqual([ct.pw, ct.pwb, ct.pwx, ct.pxb], [3, 2, 1, 1]);
  assert.ok(tapOffGrace(ct, { 0: { at: 0, v: 5 } }, 0, sol, n, 500));
  assert.deepEqual([ct.pw, ct.pwb], [2, 1]);
  const db = { log: [] }, prog = {};
  const e = logSolve(db, prog, { pid: 'd:2026-12-09', solvedAt: '2026-12-09', at: 'x', n, st: 5, elapsed: 30, mistakes: 0, hints: 0, ct, worn: {}, v: '1.57' });
  assert.equal(e.pwb, 1, 'pwb is logged');
  assert.ok(JSON.stringify(solveEntry({ pid: 'xd:2026-12-09', solvedAt: '2026-12-09', at: new Date().toISOString(), n: 10, st: 40, elapsed: 900, ct, worn: { head: 'tiara:pink', neck: 'bandana', face: 'shades', scene: 'beach', frame: 'gold' }, v: '1.57' })).length < 330, 'about 320 bytes with all five outfit slots');
}
console.log('records.test: all passed');
