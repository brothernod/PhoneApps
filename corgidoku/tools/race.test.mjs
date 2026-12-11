// Climb race (v1.64) tests: node tools/race.test.mjs
// What a phone posts (climbsOf), what the Worker keeps (cleanClimbs), and the race math (raceFor, rivalOf,
// catchUp): first ascents, dates filled in, ranks and ties, holds this week, best day, days in front, the
// "at this pace" dates, and re-climbs.
import assert from 'node:assert/strict';
import { climbsOf, climbLine, raceFor, rivalOf, catchUp, dayNum, isoOf, localDay, RACE_HOLDS } from '../race.js';
import { cleanClimbs } from '../server/board.js';

let passed = 0;
const ok = (name, fn) => { fn(); passed++; console.log('  ✓', name); };
const H = (pre, h, at, o = {}) => ({ id: `${pre}:${h}`, k: 'climb', md: { c: 'cozy', hc: 'hard', xc: 'extreme' }[pre], at, n: 9, t: 300, ...o });
const solved = (pre, k) => Object.fromEntries(Array.from({ length: k }, (_, i) => [`${pre}:${i + 1}`, { solved: true }]));

ok('local days: backfilled dates as they are, ISO times in the phone\'s own time zone', () => {
  assert.equal(localDay('2026-11-20'), '2026-11-20');
  const t = new Date(2026, 10, 20, 23, 30); // 11:30 pm local
  assert.equal(localDay(t.toISOString()), '2026-11-20');
  assert.equal(localDay(''), null);
  assert.equal(localDay('nope'), null);
  assert.equal(isoOf(dayNum('2026-12-10')), '2026-12-10');
});

ok('climbsOf: the first ascent with its dates, the pass and holds now; nothing else from the save', () => {
  const log = [
    H('xc', 1, '2026-11-20'), H('xc', 2, '2026-11-20', { bf: 1 }), { id: 'xc:3', k: 'climb', md: 'extreme', bf: 1 }, // a paid hold with no date
    H('xc', 4, new Date(2026, 10, 22, 9).toISOString()), H('xc', 6, new Date(2026, 10, 23, 9).toISOString()), // 5 missing: the ascent stops at 4
    H('hc', 1, '2026-11-01'), H('hc', 2, '2026-11-03'),
    { id: 'xd:2026-11-20', k: 'daily', md: 'extreme', at: '2026-11-20T10:00:00Z' },
  ];
  const c = climbsOf(log, { ...solved('xc', 4), ...solved('hc', 2), 'xc:9': { solved: true } });
  assert.deepEqual(c.xc, { n: 4, d0: '2026-11-20', d: [0, 0, null, 2], p: 1, h: 4 });
  assert.deepEqual(c.hc, { n: 2, d0: '2026-11-01', d: [0, 2], p: 1, h: 2 });
  assert.deepEqual(c.c, { n: 0, d: [], p: 1, h: 0 });
});

ok('climbsOf: a re-climb keeps the first ascent and counts the new pass', () => {
  const first = Array.from({ length: 60 }, (_, i) => H('c', i + 1, `2026-11-${String(1 + Math.floor(i / 4)).padStart(2, '0')}`));
  const again = [H('c', 1, '2026-12-05', { rc: 1 }), H('c', 2, '2026-12-06', { rc: 1 })];
  assert.deepEqual([climbsOf(first, solved('c', 60)).c.p, climbsOf(first, solved('c', 60)).c.h], [1, 60]);
  assert.deepEqual([climbsOf(first, {}).c.p, climbsOf(first, {}).c.h], [2, 0], 'just restarted: pass 2 at base camp');
  const c = climbsOf([...first, ...again], solved('c', 2)).c;
  assert.deepEqual([c.n, c.p, c.h, c.d.at(-1)], [60, 2, 2, 14]);
});

ok('cleanClimbs keeps good Climbs and drops bad ones', () => {
  const good = { n: 2, d0: '2026-11-01', d: [0, null], p: 1, h: 2 };
  assert.deepEqual(cleanClimbs({ xc: good, hc: { n: 0, d: [] }, extra: 1 }), { xc: good, hc: { n: 0, d: [], p: 1, h: 0 } });
  assert.equal(cleanClimbs('x'), null);
  assert.equal(cleanClimbs([]), null);
  assert.deepEqual(cleanClimbs({ xc: { ...good, n: 121, d: Array(121).fill(0) } }), {});
  assert.deepEqual(cleanClimbs({ xc: { ...good, d: [0] } }), {}, 'days must match holds');
  assert.deepEqual(cleanClimbs({ xc: { ...good, d0: 'Nov 1' } }), {});
  assert.deepEqual(cleanClimbs({ xc: { ...good, d: [0, -1] } }), {});
  assert.deepEqual(cleanClimbs({ xc: { n: 1, d: [null], p: 1, h: 1 } }), { xc: { n: 1, d: [null], p: 1, h: 1 } }, 'no dates at all is fine');
});

ok('climbLine fills a missing date from the hold before (holds go in order), leading gaps from the first date', () => {
  const l = climbLine({ n: 5, d0: '2026-11-10', d: [null, 0, null, 3, 2] });
  const b = dayNum('2026-11-10');
  assert.deepEqual(l.days, [b, b, b, b + 3, b + 3], 'never goes back in time');
  assert.equal(l.dated, true);
  assert.equal(climbLine({ n: 2, d: [null, null] }).dated, false);
});

// Two climbers on Extreme, today 2026-12-10. Jonathan: 3 holds a day from Nov 14 (to hold 81 on Dec 10).
// Halina: started later, 4 a day from Nov 24 (to hold 60 on Dec 8), then none for two days.
const TODAY = '2026-12-10', T = dayNum(TODAY);
const line = (startIso, perDay, n) => { const s = dayNum(startIso); const d = Array.from({ length: n }, (_, i) => Math.floor(i / perDay)); return { n, d0: startIso, d, p: 1, h: n, _end: s + d.at(-1) }; };
const J = line('2026-11-14', 3, 81), HAL = line('2026-11-24', 4, 60);
const PLAYERS = [{ p: 1, name: 'Jonathan', fit: {}, climbs: { xc: J } }, { p: 2, name: 'Halina', fit: { head: 'tiara' }, climbs: { xc: HAL } }, { p: 3, name: 'Marc', fit: {}, climbs: { xc: { n: 0, d: [], p: 1, h: 0 } } }, { p: 4, name: 'Eric', fit: {} }];

ok('raceFor: only who started, ranked; the chart runs from the first hold to today', () => {
  const r = raceFor(PLAYERS, 'xc', TODAY);
  assert.deepEqual(r.rows.map((x) => [x.name, x.n, x.rank]), [['Jonathan', 81, 1], ['Halina', 60, 2]]);
  assert.equal(r.start, dayNum('2026-11-14'));
  assert.equal(r.end, T);
  assert.equal(r.rows[0].series.length, T - r.start + 1);
  assert.equal(r.rows[0].series.at(-1), 81);
  assert.equal(r.rows[1].series[0], 0, 'Halina had nothing on Nov 14');
});

ok('raceFor: this week, pace, best day, days in front', () => {
  const r = raceFor(PLAYERS, 'xc', TODAY), [j, h] = r.rows;
  assert.equal(j.week, 21, 'Dec 4..10: 3 a day');
  assert.equal(h.week, 20, 'Dec 4..8: 4 a day, then none');
  assert.equal(j.rate, 3);
  assert.ok(Math.abs(h.rate - 20 / 7) < 1e-9);
  assert.equal(j.eta, T + Math.ceil(39 / 3));
  assert.deepEqual([j.best, h.best], [3, 4]);
  assert.equal(h.bestDay, dayNum('2026-11-24'), 'ties go to the first such day');
  assert.equal(j.lead, r.end - r.start + 1, 'Jonathan ended every day in front');
  assert.equal(h.lead, 0);
});

ok('rivalOf: just ahead of you, or just behind when you lead; catchUp only before the leader\'s summit', () => {
  const r = raceFor(PLAYERS, 'xc', TODAY);
  assert.deepEqual([rivalOf(r, 2).me.name, rivalOf(r, 2).rival.name], ['Halina', 'Jonathan']);
  assert.deepEqual([rivalOf(r, 1).me.name, rivalOf(r, 1).rival.name], ['Jonathan', 'Halina']);
  assert.equal(rivalOf(r, 3).me, null, 'Marc hasn\'t started');
  // Halina is slower lately: no catch-up.
  assert.equal(catchUp(r, r.rows[0], r.rows[1]), null);
  // A faster chaser: 21 behind, gaining 2 a day => level in 11 days, before Jonathan's top (13 days).
  const fast = line('2026-11-29', 5, 60);
  const r2 = raceFor([{ p: 1, name: 'Jonathan', climbs: { xc: J } }, { p: 2, name: 'Halina', climbs: { xc: fast } }], 'xc', TODAY);
  const [a, b] = r2.rows;
  assert.equal(b.rate, 5);
  assert.equal(catchUp(r2, a, b), T + Math.ceil(21 / 2));
  // Too slow to catch before the top: null.
  const r3 = raceFor([{ p: 1, name: 'Jonathan', climbs: { xc: J } }, { p: 2, name: 'Halina', climbs: { xc: line('2026-12-04', 4, 28) } }], 'xc', TODAY);
  assert.equal(catchUp(r3, r3.rows[0], r3.rows[1]), null, '53 behind gaining 1 a day: Jonathan tops out first');
});

ok('a finished race ends at the last summit; ties at the top go to whoever got there first', () => {
  const a = line('2026-11-01', 4, 80), b = line('2026-11-03', 5, 80);
  const r = raceFor([{ p: 1, name: 'Jonathan', climbs: { hc: a } }, { p: 2, name: 'Halina', climbs: { hc: b } }], 'hc', TODAY);
  assert.deepEqual(r.rows.map((x) => [x.name, x.rank, x.summit]), [['Halina', 1, dayNum('2026-11-18')], ['Jonathan', 2, dayNum('2026-11-20')]]);
  assert.equal(r.end, dayNum('2026-11-20'));
  assert.equal(r.rows[0].eta, null);
  assert.equal(r.rows[0].rate, 0);
  // Same day, same hold: same rank.
  const r2 = raceFor([{ p: 1, name: 'A', climbs: { hc: a } }, { p: 2, name: 'B', climbs: { hc: a } }], 'hc', TODAY);
  assert.deepEqual(r2.rows.map((x) => x.rank), [1, 1]);
  assert.deepEqual(r2.rows.map((x) => x.lead), [0, 0], 'a tie is nobody\'s day in front');
});

ok('no dates: still ranked, no chart line; nobody started: an empty race', () => {
  const r = raceFor([{ p: 1, name: 'A', climbs: { c: { n: 60, d: Array(60).fill(null), p: 1, h: 60 } } }], 'c', TODAY);
  assert.deepEqual([r.rows[0].n, r.rows[0].series, r.rows[0].summit, r.rows[0].top, r.rows[0].eta], [60, null, null, true, null]);
  const e = raceFor([{ p: 1, name: 'A' }], 'xc', TODAY);
  assert.deepEqual(e.rows, []);
  assert.equal(RACE_HOLDS.xc, 120);
});

console.log(`\n${passed} race tests passed`);
