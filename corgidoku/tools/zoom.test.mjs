// Zoomies Week tests (v1.65, claude/corgidoku-zoomies-week.md): node tools/zoom.test.mjs
// The pure parts: run states and the 3 am grace, turned boards keeping one answer, the race (ladder, ties,
// forfeits), the best of 7, ballast, prizes and coins paid once, what the server accepts, and the solve log.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { transformBoard, grade, decodeRegions } from '../engine.js';
import { checkEntry, verifyZoom, otherKeys } from './verify.mjs';
import * as shop from '../shop.js';
import { zoomBoard, cleanEntry, summarize, zoomIds } from '../server/board.js';
import { solveEntry, kindOfPid, modeOfPid } from '../stats.js';
import { pace, playStats, fastest, streaks } from '../records.js';
import { pending } from '../family.js';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const Z = JSON.parse(readFileSync(join(ROOT, 'zoomies.json'), 'utf8'));
const { zoomState, zoomFinal, zoomDeadline, zoomPay, zoomPaid, zoomLadder, zoomCount, zoomGoggles, syncUnlocks, shopDefaults, payout, buy, zoomHelmet, ZOOM, ZOOM_MODES, item } = shop;
let passed = 0;
const ok = (name, fn) => { fn(); passed++; console.log('  ✓', name); };
const fresh = () => { const db = { progress: {} }; shopDefaults(db); return db; };
const done = (o = {}) => ({ solved: true, best: 300, ze: 3000, solvedAt: '2026-12-14', ...o });

console.log('the boards');
ok('zoomies.json verifies (sizes, grades, 7 dates, no repeats here or in any other file)', () => {
  const r = verifyZoom(Z, otherKeys(ROOT));
  assert.deepEqual(r.zoom.failures, []);
  assert.equal(r.zoom.checked, 63);
});
ok('each stored grade is the grader\'s (level, steps, what-ifs)', () => {
  for (const d of Z.days) for (const md of ['cozy', 'hard', 'extreme']) for (const b of d[md]) {
    const g = grade(b.n, decodeRegions(b.r), { maxLevel: md === 'extreme' ? 6 : 5 });
    assert.ok(g.solved);
    assert.deepEqual([g.level, g.steps], [b.lv, b.st], `${d.date} ${md} ${b.n}`);
    if (b.lv === 6) assert.deepEqual([g.chains, g.maxChain], [b.ch, b.cd]);
  }
});
ok('the runs ramp: Monday shortest, Sunday longest (total steps per mode)', () => {
  for (const md of ['cozy', 'hard', 'extreme']) {
    const tot = Z.days.map((d) => d[md].reduce((a, b) => a + b.st, 0));
    assert.ok(tot[0] < tot[6], `${md} ${tot}`);
    for (let i = 1; i < 7; i++) assert.ok(tot[i] >= tot[i - 1] - 2, `${md} ramps ${tot}`);
  }
});
ok('after any run of spin-outs, the turned board (and shifted yards) still has one answer, the turned one', () => {
  for (const d of Z.days) for (const md of ['cozy', 'hard', 'extreme']) for (const b of d[md]) {
    let turn = 0;
    for (let sh = 1; sh <= 6; sh++) {
      turn = (turn + 1 + (sh % 3)) % 4;
      const t = transformBoard(b, turn, 1 + (sh % (b.n - 1)));
      assert.deepEqual(checkEntry(t), [], `${d.date} ${md} turn ${turn}`);
      assert.notEqual(t.r, b.r);
    }
  }
});

console.log('run states');
const H = (date) => `hz:${date}`;
ok('a run starts only on its own date, and resumes until 3 am the next morning', () => {
  const db = fresh();
  assert.equal(zoomState(db, H('2026-12-14'), '2026-12-13T23:59:59'), 'future');
  assert.equal(zoomState(db, H('2026-12-14'), '2026-12-14T00:00:00'), 'open');
  assert.equal(zoomState(db, H('2026-12-14'), '2026-12-14T23:59:59'), 'open');
  assert.equal(zoomState(db, H('2026-12-14'), '2026-12-15T00:00:01'), 'missed', 'no catch-up: not started by midnight');
  db.progress[H('2026-12-14')] = { cells: '', ze: 1200 };
  assert.equal(zoomState(db, H('2026-12-14'), '2026-12-15T02:59:59'), 'resume', 'started before midnight: finish until 3 am');
  assert.equal(zoomState(db, H('2026-12-14'), '2026-12-15T03:00:00'), 'closed');
  db.progress[H('2026-12-14')] = done({ solvedAt: '2026-12-15' });
  assert.equal(zoomState(db, H('2026-12-14'), '2026-12-15T03:00:00'), 'done');
  assert.equal(zoomState(db, 'hz:2026-12-21', '2026-12-21T10:00'), 'missed', 'no runs after the week');
  assert.equal(zoomDeadline('2026-12-20'), '2026-12-21T03:00');
  assert.ok(zoomFinal('2026-12-14', '2026-12-15T03:00') && !zoomFinal('2026-12-14', '2026-12-15T02:59'));
});
ok('runs pay nothing on their own, and never count for streaks or the weekly bonus', () => {
  const db = fresh();
  for (const d of ['2026-12-14', '2026-12-15', '2026-12-16', '2026-12-17', '2026-12-18']) { db.progress[`z:${d}`] = done({ solvedAt: d }); assert.equal(payout(db, `z:${d}`, false).coins, 0); }
  assert.equal(db.coins, 0);
  assert.deepEqual(db.weeks, {});
  assert.equal(payout(db, 'z:2026-12-18', false).weekly, 0);
});

console.log('prizes and coins');
ok('goggles: any of Monday\'s runs, one finished after midnight too; not another day', () => {
  const db = fresh();
  db.progress['z:2026-12-15'] = done({ solvedAt: '2026-12-15' });
  assert.ok(!zoomGoggles(db));
  assert.ok(!syncUnlocks(db).some((g) => g.it.id === 'zgoggles'));
  db.progress['xz:2026-12-14'] = done({ solvedAt: '2026-12-15' }); // finished at 1 am Tuesday
  const got = syncUnlocks(db);
  assert.deepEqual(got.map((g) => [g.kind, g.it.id]), [['zprize', 'zgoggles']]);
  assert.ok(db.owned.includes('zgoggles'));
  assert.deepEqual(syncUnlocks(db), [], 'once');
  assert.equal(buy(db, 'zgoggles', false), false, 'never for sale');
  // A started, unfinished Monday run earns nothing.
  const db2 = fresh(); db2.progress['z:2026-12-14'] = { cells: '', ze: 50 };
  assert.ok(!zoomGoggles(db2));
});
ok('a mode\'s paw for all 7 of its runs (and only that mode\'s)', () => {
  const db = fresh();
  for (const d of shop.zoomDates().slice(0, 6)) db.progress[`hz:${d}`] = done({ solvedAt: d });
  assert.equal(zoomCount(db, 'hard'), 6);
  assert.ok(!syncUnlocks(db).some((g) => g.it.id === 'paw:zoomhard'));
  db.progress['hz:2026-12-20'] = done({ solvedAt: '2026-12-21' });
  assert.deepEqual(syncUnlocks(db).map((g) => g.it.id).filter((x) => x.startsWith('paw:')), ['paw:zoomhard']);
  assert.ok(shop.ownsPaw(db, 'zoomhard') && !shop.ownsPaw(db, 'zoomcozy'));
  assert.equal(buy(db, 'paw:zoomcozy', false), false, 'event paws are never for sale');
  assert.ok(shop.setPaw(db, 1, 'zoomhard'), 'an earned paw goes in a slot');
});
ok('helmets come from the final, once', () => {
  const db = fresh();
  assert.equal(zoomHelmet(db, 'extreme').id, 'zhelm-extreme');
  assert.equal(zoomHelmet(db, 'extreme'), null);
  assert.ok(item('zhelm-cozy').prize && item('zhelm-cozy').slot === 'head');
  assert.equal(buy(db, 'zhelm-hard', false), false);
});
ok('the Closet\'s locked tiles (v1.65): from Dec 14 to the final, only while still possible, with progress', () => {
  const { zoomGoal } = shop;
  const db = fresh();
  assert.equal(zoomGoal(db, 'zhelm-hard', '2026-12-13T20:00'), null, 'not before the week');
  assert.equal(zoomGoal(db, 'zgoggles', '2026-12-14T08:00').text, 'Finish any Monday run');
  assert.equal(zoomGoal(db, 'zgoggles', '2026-12-15T02:00'), null, 'nothing started by midnight: gone');
  db.progress['hz:2026-12-14'] = { cells: [] };
  assert.ok(zoomGoal(db, 'zgoggles', '2026-12-15T02:00'), 'a Monday run still open until 3 am');
  assert.equal(zoomGoal(db, 'zgoggles', '2026-12-15T03:00'), null);
  assert.equal(zoomGoal(db, 'zhelm-hard', '2026-12-16T10:00', 'you 2–1').text, 'Win the Hard best of 7 · you 2–1');
  assert.equal(zoomGoal(db, 'zhelm-hard', '2026-12-16T10:00').text, 'Win the Hard best of 7');
  // Paws: n of 7, and gone after a missed or closed day.
  const p = fresh();
  p.progress['z:2026-12-14'] = done(); p.progress['z:2026-12-15'] = done({ solvedAt: '2026-12-15' });
  assert.equal(zoomGoal(p, 'paw:zoomcozy', '2026-12-16T09:00').text, 'Finish all 7 Cozy runs · 2 of 7');
  assert.equal(zoomGoal(p, 'paw:zoomhard', '2026-12-16T09:00'), null, 'Hard missed Monday');
  assert.equal(zoomGoal(p, 'paw:zoomcozy', '2026-12-17T09:00'), null, 'Cozy missed Wednesday');
  p.progress['z:2026-12-16'] = { cells: [] };
  assert.equal(zoomGoal(p, 'paw:zoomcozy', '2026-12-17T02:59').text, 'Finish all 7 Cozy runs · 2 of 7', 'Wednesday\'s run still open');
  assert.equal(zoomGoal(p, 'paw:zoomcozy', '2026-12-17T03:00'), null, 'closed at 3 am');
  // Owned: no locked tile. After the final: nothing locked.
  p.owned.push('zhelm-cozy');
  assert.equal(zoomGoal(p, 'zhelm-cozy', '2026-12-16T09:00'), null);
  assert.equal(zoomGoal(fresh(), 'zhelm-extreme', '2026-12-21T02:59').text, 'Win the Extreme best of 7');
  assert.equal(zoomGoal(fresh(), 'zhelm-extreme', '2026-12-21T03:00'), null);
  assert.equal(zoomGoal(fresh(), 'pirate', '2026-12-16T09:00'), null, 'not a Zoomies prize');
});
ok('the ladder per day, and each day\'s coins paid once', () => {
  const want = { '2026-12-14': [50, 50], '2026-12-15': [60, 40], '2026-12-16': [70, 30], '2026-12-17': [80, 20], '2026-12-18': [120, 30], '2026-12-19': [150, 0], '2026-12-20': [200, 0] };
  for (const [d, [w, f]] of Object.entries(want)) assert.deepEqual([zoomLadder(d, 1), zoomLadder(d, 2)], [w, f], d);
  const db = fresh();
  assert.equal(zoomPay(db, '2026-12-17', 'hard', 1), 80);
  assert.equal(zoomPay(db, '2026-12-17', 'hard', 1), 0, 'paid once');
  assert.equal(zoomPay(db, '2026-12-17', 'cozy', 2), 20, 'each mode is its own race');
  assert.equal(zoomPay(db, '2026-12-19', 'extreme', 2), 0);
  assert.ok(zoomPaid(db, '2026-12-19', 'extreme'), 'a 0 payout still counts as paid');
  assert.equal(db.coins, 100);
});

console.log('the race (server/board.js zoomBoard)');
// A posted run: tt tenths (sp adds up to it), sh spin-outs, bal ballast the phone sat out.
const R = (md, d, tt, o = {}) => ({ id: `${{ cozy: 'z', hard: 'hz', extreme: 'xz' }[md]}:${d}`, k: 'zoom', md, d, at: `${d}T20:00:00.000Z`, n: 9, t: Math.round(tt / 10), tt, sp: [tt - 200, 100, 100], sh: 0, m: 0, ns: [8, 9, 9], bal: 0, pass: 1, fit: {}, ...o });
const JON = 1, HAL = 2, MARC = 3;
ok('the lowest time wins; tenths break ties; an exact tie is a shared win; a lone finisher wins', () => {
  const runs = [{ p: JON, e: R('hard', '2026-12-14', 6012) }, { p: HAL, e: R('hard', '2026-12-14', 6011) }, { p: JON, e: R('hard', '2026-12-15', 5000) }, { p: HAL, e: R('hard', '2026-12-15', 5000) },
    { p: HAL, e: R('hard', '2026-12-16', 7000) }];
  const z = zoomBoard(runs, JON, '2026-12-17T08:00');
  const day = (d) => z.days.find((x) => x.date === d).modes.hard;
  assert.deepEqual(day('2026-12-14').winners, [HAL]);
  assert.equal(day('2026-12-14').margin, 1, 'by a tenth');
  assert.deepEqual(day('2026-12-15').winners.sort(), [JON, HAL]);
  assert.deepEqual(day('2026-12-15').rows.map((x) => x.r), [1, 1]);
  assert.deepEqual(day('2026-12-16').winners, [HAL], 'Jonathan forfeits: Halina wins alone');
  assert.equal(day('2026-12-16').margin, null);
  assert.deepEqual(z.series.hard.rows.map((x) => [x.p, x.wins]), [[HAL, 3], [JON, 1]]);
});
ok('blind: no times until you finish your own run, or the day\'s results are final at 3 am', () => {
  const runs = [{ p: HAL, e: R('cozy', '2026-12-14', 2000) }, { p: MARC, e: R('cozy', '2026-12-14', 2500) }];
  let z = zoomBoard(runs, JON, '2026-12-14T21:00');
  const c = z.days[0].modes.cozy;
  assert.equal(c.mine, 0);
  assert.ok(c.rows.every((x) => x.hid && x.t === undefined && x.r === undefined && x.sh === undefined));
  assert.deepEqual(c.rows.map((x) => x.p), [HAL, MARC], 'sorted by player, not time');
  assert.equal(c.winners, undefined);
  z = zoomBoard([...runs, { p: JON, e: R('cozy', '2026-12-14', 2600) }], JON, '2026-12-14T21:00');
  assert.deepEqual(z.days[0].modes.cozy.rows.map((x) => [x.p, x.t]), [[HAL, 2000], [MARC, 2500], [JON, 2600]], 'finished: times show');
  assert.equal(z.days[0].modes.cozy.winners, null, 'not final until 3 am (someone could still finish)');
  z = zoomBoard(runs, JON, '2026-12-15T03:00');
  assert.deepEqual(z.days[0].modes.cozy.winners, [HAL], 'final: everyone sees it');
  assert.equal(z.days[0].modes.cozy.rows[0].t, 2000);
  assert.deepEqual(z.days[0].modes.hard.rows, [], 'nobody raced Hard');
});
ok('the series counts only final days; champions once Sunday\'s results are final', () => {
  const days = shop.zoomDates();
  const runs = days.flatMap((d, i) => [{ p: JON, e: R('extreme', d, 10000 + (i % 2 ? 500 : -500)) }, { p: HAL, e: R('extreme', d, 10000) }]);
  let z = zoomBoard(runs, HAL, '2026-12-20T12:00');
  assert.equal(z.series.extreme.champions, null);
  assert.equal(z.series.extreme.rows.reduce((a, x) => a + x.wins, 0), 6, 'Sunday not final yet');
  z = zoomBoard(runs, HAL, '2026-12-21T03:00');
  assert.ok(z.over);
  // Jonathan won days 0, 2, 4, 6 (4 wins), Halina 1, 3, 5 (3).
  assert.deepEqual(z.series.extreme.champions, [JON]);
});
ok('best of 7: a tie on wins goes to the lower total over days both finished; still tied, both get it', () => {
  const days = shop.zoomDates();
  // 3 wins each (Marc takes Sunday, which Jonathan missed).
  const runs = [];
  days.forEach((d, i) => {
    if (i < 3) runs.push({ p: JON, e: R('cozy', d, 1000) }, { p: HAL, e: R('cozy', d, 1100) }); // Jon wins by 10 s
    else if (i < 6) runs.push({ p: JON, e: R('cozy', d, 1050) }, { p: HAL, e: R('cozy', d, 1000) }); // Hal wins by 5 s
    else runs.push({ p: HAL, e: R('cozy', d, 9999) }, { p: MARC, e: R('cozy', d, 9000) }); // Sunday: Marc wins; Jon missed
  });
  let z = zoomBoard(runs, JON, '2026-12-21T09:00');
  assert.deepEqual(z.series.cozy.rows.slice(0, 2).map((x) => [x.p, x.wins]).sort(), [[JON, 3], [HAL, 3]].sort());
  // Days both finished: Mon-Sat. Jon 3000 + 3150 = 6150; Hal 3300 + 3000 = 6300 (Sunday doesn't count: Jon missed it).
  assert.deepEqual(z.series.cozy.champions, [JON]);
  // Make it exactly even over the shared days: both share the helmet.
  const even = runs.map((x) => (x.e.d === days[0] && x.p === HAL ? { p: HAL, e: R('cozy', days[0], 950) } : x));
  z = zoomBoard(even, JON, '2026-12-21T09:00');
  assert.deepEqual(z.series.cozy.rows.find((x) => x.p === HAL).wins, 4, 'that flipped Monday');
  const tie = runs.map((x) => (x.e.d === days[3] && x.p === HAL ? { p: HAL, e: R('cozy', days[3], 850) } : x));
  z = zoomBoard(tie, JON, '2026-12-21T09:00');
  // Jon 3000 + 3150 = 6150; Hal 3300 + 850 + 2000 = 6150: shared.
  assert.deepEqual(z.series.cozy.champions.sort(), [JON, HAL].sort());
});
ok('ballast: half the raw winning margin, only from its start date', () => {
  const runs = [{ p: JON, e: R('hard', '2026-12-15', 6000) }, { p: HAL, e: R('hard', '2026-12-15', 4800) }];
  // Off: nothing.
  assert.equal(zoomBoard(runs, HAL, '2026-12-16T08:00', null).ballast.hard, 0);
  // On from Wednesday: Halina won Tuesday by 120.0 s, so she carries 60.0 s (600 tenths) on Wednesday.
  assert.equal(zoomBoard(runs, HAL, '2026-12-16T08:00', '2026-12-16').ballast.hard, 600);
  assert.equal(zoomBoard(runs, JON, '2026-12-16T08:00', '2026-12-16').ballast.hard, 0, 'only the winner');
  // On from Thursday: Wednesday has none.
  assert.equal(zoomBoard(runs, HAL, '2026-12-16T08:00', '2026-12-17').ballast.hard, 0);
  // A shared win or a lone finisher carries nothing.
  assert.equal(zoomBoard([{ p: JON, e: R('hard', '2026-12-15', 5000) }, { p: HAL, e: R('hard', '2026-12-15', 5000) }], HAL, '2026-12-16T08:00', '2026-12-16').ballast.hard, 0);
  assert.equal(zoomBoard([{ p: HAL, e: R('hard', '2026-12-15', 5000) }], HAL, '2026-12-16T08:00', '2026-12-16').ballast.hard, 0);
});
ok('ballast: the server adds what an offline phone didn\'t sit out, and margins use raw times', () => {
  const tue = [{ p: JON, e: R('hard', '2026-12-15', 6000) }, { p: HAL, e: R('hard', '2026-12-15', 4800) }];
  // Wednesday: Halina owes 60.0 s. Her phone knew (bal 600, in her tt) vs offline (bal 0).
  const wed = (bal) => [...tue, { p: HAL, e: R('hard', '2026-12-16', 5000 + bal, { bal }) }, { p: JON, e: R('hard', '2026-12-16', 5400) }];
  for (const bal of [600, 0]) {
    const d = zoomBoard(wed(bal), JON, '2026-12-17T08:00', '2026-12-16').days[2].modes.hard;
    const h = d.rows.find((x) => x.p === HAL);
    assert.deepEqual([h.t, h.raw, h.bal], [5600, 5000, 600], `bal ${bal}: the same race result`);
    assert.deepEqual(d.winners, [JON], 'with ballast Halina (500 s + 60 s) loses to Jonathan (540 s)');
    assert.equal(d.margin, 200);
  }
  // Thursday: Jonathan won, but on raw time Halina was faster (500 s vs 540 s), so he carries nothing.
  assert.equal(zoomBoard(wed(600), JON, '2026-12-17T08:00', '2026-12-16').ballast.hard, 0);
  // If Jonathan had won on raw time too (450 s vs 500 s), he'd carry half of 50 s: 25.0 s.
  const w2 = [...tue, { p: HAL, e: R('hard', '2026-12-16', 5600, { bal: 600 }) }, { p: JON, e: R('hard', '2026-12-16', 4500) }];
  assert.equal(zoomBoard(w2, JON, '2026-12-17T08:00', '2026-12-16').ballast.hard, 250);
});
ok('the board ignores runs from outside the week and other kinds', () => {
  const z = zoomBoard([{ p: JON, e: { ...R('cozy', '2026-12-14', 100), k: 'daily' } }, { p: JON, e: R('cozy', '2026-12-21', 100) }], JON, '2026-12-22T09:00');
  assert.ok(z.days.every((d) => Object.values(d.modes).every((m) => !m.rows.length)));
  assert.equal(zoomIds().length, 21);
});

console.log('what posts, and the solve log');
ok('cleanEntry keeps a run\'s race fields and refuses bad ones', () => {
  const x = { ...R('hard', '2026-12-16', 6012, { sp: [1500, 2012, 2500], sh: 2, m: 2, bal: 0, st: 70, tp: 99, pw: 40 }), fit: { head: 'tiara' }, v: '1.63' };
  const e = cleanEntry(x);
  assert.deepEqual(Object.keys(e).sort(), ['at', 'bal', 'd', 'fit', 'id', 'k', 'm', 'md', 'n', 'ns', 'pass', 'sh', 'sp', 'st', 't', 'tt', 'v'].sort());
  assert.equal(e.m, 2, 'm = spin-outs');
  const bad = (o, why) => assert.equal(cleanEntry({ ...x, ...o }), null, why);
  bad({ k: 'daily' }, 'kind');
  bad({ id: 'hz:2026-12-21', d: '2026-12-21' }, 'outside the week');
  bad({ md: 'cozy' }, 'mode must match the id');
  bad({ sp: [1500, 2012] }, 'three laps');
  bad({ sp: [1500, 2012, 2600] }, 'laps add up to the total');
  bad({ t: 900 }, 't and tt agree');
  bad({ ns: [8, 9, 11] }, 'sizes');
  bad({ n: 8 }, 'n is the last lap');
  bad({ bal: 7000 }, 'ballast inside the time');
  bad({ pass: 2 }, 'a run posts once');
  // Finish time: the run's date to 3 am next morning, local, so UTC D-1 10:00 .. D+1 15:00.
  bad({ at: '2026-12-15T09:59:00Z' }, 'too early');
  bad({ at: '2026-12-17T15:01:00Z' }, 'too late');
  assert.ok(cleanEntry({ ...x, at: '2026-12-17T07:30:00Z' }), '2:30 am in New York');
  assert.ok(cleanEntry({ ...x, at: '2026-12-15T10:30:00Z' }), 'midnight-ish in New Zealand');
});
ok('the solve log: one zoom entry per run; Records leave it out of pace and play style', () => {
  const e = solveEntry({ pid: 'xz:2026-12-17', solvedAt: '2026-12-18', at: '2026-12-18T05:10:00.000Z', n: 10, st: 82, elapsed: 1234.56, mistakes: 1, hints: 0, ct: { tp: 300, cp: 40, pw: 60 }, autoPaws: true, relaxed: false, worn: {}, v: '1.63',
    zoom: { tt: 12346, sp: [3000, 4000, 5346], sh: 1, ns: [8, 9, 10], bal: 0 } });
  assert.deepEqual([e.k, e.md, e.d, e.t, e.tt, e.m, e.sh, e.n], ['zoom', 'extreme', '2026-12-17', 1235, 12346, 1, 1, 10]);
  assert.deepEqual([kindOfPid('z:2026-12-14'), modeOfPid('hz:2026-12-14'), modeOfPid('xz:2026-12-14')], ['zoom', 'hard', 'extreme']);
  const log = [e, { id: 'xd:2026-12-17', k: 'daily', md: 'extreme', d: '2026-12-17', at: '2026-12-17T20:00Z', n: 10, st: 30, t: 600, m: 0, sl: 0, sa: 0, tp: 50, cp: 10, pw: 20, pwx: 0, pxb: 0, pwr: 0, un: 0 }];
  assert.equal(pace(log, 'extreme').count, 1, 'pace skips runs');
  assert.equal(playStats(log, 'extreme').solves, 1, 'play style skips runs');
  assert.equal(fastest(log, 'extreme').length, 1);
  assert.equal(streaks(log, 'extreme').n, 1);
  // It posts with its race fields (and no paw stats); summaries ignore it.
  const p = pending(log);
  assert.deepEqual(p.map((x) => x.id), ['xz:2026-12-17', 'xd:2026-12-17']);
  assert.deepEqual([p[0].tt, p[0].sp, p[0].sh, p[0].ns, p[0].bal, p[0].pw], [12346, [3000, 4000, 5346], 1, [8, 9, 10], 0, undefined]);
  const posted = cleanEntry(p[0]);
  assert.ok(posted, 'the app\'s entry passes the server');
  assert.deepEqual(summarize([posted]), summarize([]), 'summaries ignore runs');
});

console.log(`\n${passed} passed`);
