// Zoomies Week tests (v1.65, claude/corgidoku-zoomies-week.md): node tools/zoom.test.mjs
// The pure parts: run states and the 3 am grace, turned boards keeping one answer, the race (ladder, ties,
// forfeits), the best of 7, ballast, prizes and coins paid once, what the server accepts, and the solve log.
import { flierData, flierText } from '../flier.js';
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
ok('a run starts on its date, or later as a catch-up until Fri Dec 25 (v1.70); a started one can be finished until 3 am Dec 26', () => {
  const db = fresh();
  assert.equal(zoomState(db, H('2026-12-14'), '2026-12-13T23:59:59'), 'future');
  assert.equal(zoomState(db, H('2026-12-14'), '2026-12-14T00:00:00'), 'open');
  assert.equal(zoomState(db, H('2026-12-14'), '2026-12-14T23:59:59'), 'open');
  assert.equal(zoomState(db, H('2026-12-14'), '2026-12-15T00:00:01'), 'catch', 'not started by midnight: now a catch-up');
  assert.equal(zoomState(db, H('2026-12-14'), '2026-12-25T23:59:59'), 'catch', 'until the last catch-up day');
  assert.equal(zoomState(db, H('2026-12-14'), '2026-12-26T00:00:00'), 'missed', 'too late to start one');
  db.progress[H('2026-12-14')] = { cells: '', ze: 1200 };
  assert.equal(zoomState(db, H('2026-12-14'), '2026-12-15T02:59:59'), 'resume');
  assert.equal(zoomState(db, H('2026-12-14'), '2026-12-15T03:00:00'), 'resume', 'no longer closed at 3 am');
  assert.equal(zoomState(db, H('2026-12-14'), '2026-12-26T02:59:59'), 'resume', 'finish it until 3 am Dec 26');
  assert.equal(zoomState(db, H('2026-12-14'), '2026-12-26T03:00:00'), 'closed');
  db.progress[H('2026-12-14')] = done({ solvedAt: '2026-12-15' });
  assert.equal(zoomState(db, H('2026-12-14'), '2026-12-26T03:00:00'), 'done');
  assert.equal(zoomState(db, 'hz:2026-12-21', '2026-12-21T10:00'), 'missed', 'no runs after the week');
  assert.equal(zoomDeadline('2026-12-20'), '2026-12-21T03:00');
  assert.equal(shop.zoomClose(), '2026-12-26T03:00');
  assert.ok(zoomFinal('2026-12-14', '2026-12-15T03:00') && !zoomFinal('2026-12-14', '2026-12-15T02:59'));
  assert.ok(shop.zoomLive('2026-12-14T00:00') && shop.zoomLive('2026-12-26T02:59') && !shop.zoomLive('2026-12-26T03:00'));
  assert.ok(shop.zoomGrace('2026-12-21T00:00') && !shop.zoomGrace('2026-12-20T23:59') && !shop.zoomGrace('2026-12-26T03:00'));
  assert.ok(shop.zoomPlayable(db, 'z:2026-12-15', '2026-12-22T10:00'), 'a catch-up is playable');
});
ok('the catch-up list: earlier days\' runs not finished yet, oldest first (v1.70)', () => {
  const db = fresh();
  db.progress['z:2026-12-14'] = done(); db.progress['hz:2026-12-15'] = { cells: '', ze: 300 };
  const l = shop.zoomCatchList(db, '2026-12-16T09:00');
  assert.deepEqual(l.map((x) => x.pid), ['hz:2026-12-14', 'xz:2026-12-14', 'z:2026-12-15', 'hz:2026-12-15', 'xz:2026-12-15'], 'today\'s runs aren\'t catch-ups; a started one is');
  assert.equal(shop.zoomCatchList(db, '2026-12-22T09:00').length, 20, 'all of the week\'s but the finished one');
  assert.deepEqual(shop.zoomCatchList(db, '2026-12-26T01:00').map((x) => x.pid), ['hz:2026-12-15'], 'after Dec 25: only a started run is left');
  assert.equal(shop.zoomCatchList(db, '2026-12-26T03:00').length, 0);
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
ok('the Closet\'s locked tiles: from Dec 14 until the grace runs out, only while still possible, with progress', () => {
  const { zoomGoal } = shop;
  const db = fresh();
  assert.equal(zoomGoal(db, 'zhelm-hard', '2026-12-13T20:00'), null, 'not before the week');
  assert.equal(zoomGoal(db, 'zgoggles', '2026-12-14T08:00').text, 'Finish any Monday run');
  assert.ok(zoomGoal(db, 'zgoggles', '2026-12-22T09:00'), 'v1.70: Monday\'s runs can be caught up on');
  assert.equal(zoomGoal(db, 'zgoggles', '2026-12-26T01:00'), null, 'after the last catch-up day, with none started: gone');
  db.progress['hz:2026-12-14'] = { cells: [] };
  assert.ok(zoomGoal(db, 'zgoggles', '2026-12-26T02:00'), 'a started Monday run can still be finished until 3 am');
  assert.equal(zoomGoal(db, 'zgoggles', '2026-12-26T03:00'), null);
  assert.equal(zoomGoal(db, 'zhelm-hard', '2026-12-16T10:00', 'you 2–1').text, 'Win the Hard best of 7 · you 2–1');
  assert.equal(zoomGoal(db, 'zhelm-hard', '2026-12-16T10:00').text, 'Win the Hard best of 7');
  // Paws: n of 7; a missed day doesn't end it while it can be caught up on.
  const p = fresh();
  p.progress['z:2026-12-14'] = done(); p.progress['z:2026-12-15'] = done({ solvedAt: '2026-12-15' });
  assert.equal(zoomGoal(p, 'paw:zoomcozy', '2026-12-16T09:00').text, 'Finish all 7 Cozy runs · 2 of 7');
  assert.equal(zoomGoal(p, 'paw:zoomhard', '2026-12-16T09:00').text, 'Finish all 7 Hard runs · 0 of 7', 'missing Monday no longer ends it');
  assert.ok(zoomGoal(p, 'paw:zoomcozy', '2026-12-25T23:30'), 'Wednesday on can still be caught up on');
  assert.equal(zoomGoal(p, 'paw:zoomcozy', '2026-12-26T00:30'), null, 'too late to start the missing ones');
  for (const d of ['2026-12-16', '2026-12-17', '2026-12-18', '2026-12-19']) p.progress[`z:${d}`] = done({ solvedAt: '2026-12-23' });
  p.progress['z:2026-12-20'] = { cells: [] };
  assert.equal(zoomGoal(p, 'paw:zoomcozy', '2026-12-26T02:59').text, 'Finish all 7 Cozy runs · 6 of 7', 'Sunday\'s run started: still possible until 3 am');
  assert.equal(zoomGoal(p, 'paw:zoomcozy', '2026-12-26T03:00'), null, 'closed when the grace ran out');
  // Owned: no locked tile. After the grace: nothing locked.
  p.owned.push('zhelm-cozy');
  assert.equal(zoomGoal(p, 'zhelm-cozy', '2026-12-16T09:00'), null);
  assert.equal(zoomGoal(fresh(), 'zhelm-extreme', '2026-12-26T02:59').text, 'Win the Extreme best of 7');
  assert.equal(zoomGoal(fresh(), 'zhelm-extreme', '2026-12-26T03:00'), null);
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
ok('payouts are redone when a catch-up changes a result, and can take coins back (v1.70)', () => {
  const { zoomSettle } = shop;
  const db = fresh();
  assert.equal(zoomSettle(db, '2026-12-19', 'hard', 1), 150, 'Saturday, the only finisher: the winner\'s 150');
  assert.equal(zoomSettle(db, '2026-12-19', 'hard', 1), 0, 'the same result again: nothing moves');
  assert.equal(zoomSettle(db, '2026-12-19', 'hard', 2), -150, 'a catch-up beat me: second pays 0 on Saturday, so the 150 goes back');
  assert.deepEqual([db.coins, db.paid['zr:2026-12-19:hard']], [0, 0]);
  assert.equal(zoomSettle(db, '2026-12-15', 'cozy', 1), 60);
  assert.equal(zoomSettle(db, '2026-12-15', 'cozy', 2), -20, 'Tuesday: 60 → 40');
  assert.equal(zoomSettle(db, '2026-12-15', 'cozy', 1), 20, 'and back up, if the result flips back (a player removed from the board)');
  assert.equal(db.coins, 60);
  // A save paid by v1.65-v1.69 (zoomPay) settles from what it was paid.
  const old = fresh(); zoomPay(old, '2026-12-20', 'extreme', 1);
  assert.equal(zoomSettle(old, '2026-12-20', 'extreme', 2), -200);
  assert.equal(old.coins, 0);
  assert.equal(zoomSettle(old, '2026-12-14', 'hard', 2), 50, 'Monday pays everyone 50: never paid, now paid');
  // The balance can dip below 0 (Jonathan: "I'm okay with you taking coins from my bank").
  const poor = fresh(); poor.coins = 50; poor.paid['zr:2026-12-20:cozy'] = 200;
  assert.equal(zoomSettle(poor, '2026-12-20', 'cozy', 2), -200);
  assert.equal(poor.coins, -150);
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
  assert.ok(day('2026-12-16').rows.every((x) => x.hid), 'Jonathan didn\'t race Wednesday: hidden from him while he can catch up (v1.70)');
  const hw = zoomBoard(runs, HAL, '2026-12-17T08:00').days[2].modes.hard;
  assert.deepEqual(hw.winners, [HAL], 'Jonathan hasn\'t raced it: Halina wins alone, for now');
  assert.equal(hw.margin, null);
  assert.deepEqual(z.series.hard.rows.map((x) => [x.p, x.wins]), [[HAL, 3], [JON, 1]]);
});
ok('blind: no times until you finish your own run, or the week is over (v1.70: a day you can still catch up on stays hidden after 3 am)', () => {
  const runs = [{ p: HAL, e: R('cozy', '2026-12-14', 2000) }, { p: MARC, e: R('cozy', '2026-12-14', 2500) }];
  let z = zoomBoard(runs, JON, '2026-12-14T21:00');
  const c = z.days[0].modes.cozy;
  assert.equal(c.mine, 0);
  assert.ok(c.rows.every((x) => x.hid && x.t === undefined && x.r === undefined && x.sh === undefined));
  assert.deepEqual(c.rows.map((x) => x.p), [HAL, MARC], 'sorted by player, not time');
  assert.equal(c.winners, undefined);
  z = zoomBoard([...runs, { p: JON, e: R('cozy', '2026-12-14', 2600) }], JON, '2026-12-14T21:00');
  assert.deepEqual(z.days[0].modes.cozy.rows.map((x) => [x.p, x.t]), [[HAL, 2000], [MARC, 2500], [JON, 2600]], 'finished: times show');
  assert.equal(z.days[0].modes.cozy.winners, null, 'no results until 3 am (someone could still finish)');
  z = zoomBoard(runs, JON, '2026-12-15T03:00');
  const h = z.days[0].modes.cozy;
  assert.ok(h.rows.every((x) => x.hid && x.t === undefined), 'Jonathan can still catch up on Monday: hidden after 3 am too');
  assert.deepEqual([h.final, h.closed, h.mine, h.winners], [0, 1, 0, undefined], 'closed, but hidden (and final 0, so a v1.69 phone doesn\'t draw it)');
  assert.deepEqual(zoomBoard(runs, HAL, '2026-12-15T03:00').days[0].modes.cozy.winners, [HAL], 'a finisher sees the results once they\'re out');
  z = zoomBoard(runs, JON, '2026-12-26T03:00');
  assert.ok(z.over);
  assert.deepEqual(z.days[0].modes.cozy.winners, [HAL], 'the week is over: everyone sees it');
  assert.equal(z.days[0].modes.cozy.rows[0].t, 2000);
  assert.deepEqual(z.days[0].modes.hard.rows, [], 'nobody raced Hard');
});
ok('the series counts only closed days; champions once the week is over (3 am Dec 26 since v1.70)', () => {
  const days = shop.zoomDates();
  const runs = days.flatMap((d, i) => [{ p: JON, e: R('extreme', d, 10000 + (i % 2 ? 500 : -500)) }, { p: HAL, e: R('extreme', d, 10000) }]);
  let z = zoomBoard(runs, HAL, '2026-12-20T12:00');
  assert.equal(z.series.extreme.champions, null);
  assert.equal(z.series.extreme.rows.reduce((a, x) => a + x.wins, 0), 6, 'Sunday\'s results aren\'t out yet');
  z = zoomBoard(runs, HAL, '2026-12-21T03:00');
  assert.ok(!z.over, 'the catch-up days: not over (they haven\'t run Cozy or Hard)');
  assert.equal(z.series.extreme.rows.reduce((a, x) => a + x.wins, 0), 7, 'Sunday counts once its results are out');
  assert.equal(z.series.extreme.champions, null);
  assert.equal(z.series.extreme.rows[0].total, undefined, 'no total times until it\'s over');
  z = zoomBoard(runs, HAL, '2026-12-26T03:00');
  assert.ok(z.over && !z.early);
  // Jonathan won days 0, 2, 4, 6 (4 wins), Halina 1, 3, 5 (3).
  assert.deepEqual(z.series.extreme.champions, [JON]);
  assert.equal(z.series.extreme.rows[0].total, 69500, "4 × 950.0 s + 3 × 1050.0 s");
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
  let z = zoomBoard(runs, JON, '2026-12-26T09:00');
  assert.deepEqual(z.series.cozy.rows.slice(0, 2).map((x) => [x.p, x.wins]).sort(), [[JON, 3], [HAL, 3]].sort());
  // Days both finished: Mon-Sat. Jon 3000 + 3150 = 6150; Hal 3300 + 3000 = 6300 (Sunday doesn't count: Jon missed it).
  assert.deepEqual(z.series.cozy.champions, [JON]);
  // Make it exactly even over the shared days: both share the helmet.
  const even = runs.map((x) => (x.e.d === days[0] && x.p === HAL ? { p: HAL, e: R('cozy', days[0], 950) } : x));
  z = zoomBoard(even, JON, '2026-12-26T09:00');
  assert.deepEqual(z.series.cozy.rows.find((x) => x.p === HAL).wins, 4, 'that flipped Monday');
  const tie = runs.map((x) => (x.e.d === days[3] && x.p === HAL ? { p: HAL, e: R('cozy', days[3], 850) } : x));
  z = zoomBoard(tie, JON, '2026-12-26T09:00');
  // Jon 3000 + 3150 = 6150; Hal 3300 + 850 + 2000 = 6150: shared.
  assert.deepEqual(z.series.cozy.champions.sort(), [JON, HAL].sort());
});
ok('the closing flier (v1.73): wins, champions and awards from the board, only what everyone may see', () => {
  const N = { 1: 'Jonathan', 2: 'Halina', 3: 'Marc' }, name = (p) => N[p], fit = () => ({}), all = [], days = shop.zoomDates();
  for (const [i, d] of days.entries()) for (const md of ['cozy', 'hard', 'extreme']) {
    const base = { cozy: 3000, hard: 6000, extreme: 9000 }[md], jon = md === 'hard' ? i < 3 : i < 5; // Jonathan: Cozy 5-2, Hard 3-4, Extreme 5-2
    all.push({ p: JON, e: R(md, d, base + (jon ? 0 : 50), { sh: i === 0 ? 1 : 0, sp: [base - 900, 400, 500] }) }, { p: HAL, e: R(md, d, base + (jon ? 70 : 0), { sh: 1, sp: [base - 900, 450, 500] }) });
  }
  all.find((x) => x.p === HAL && x.e.d === days[6] && x.e.md === 'hard').e.tt = 6042; // Sunday's Hard by 0.8 s
  const z = zoomBoard(all, JON, '2026-12-22T19:00'), d = flierData(z, name, fit);
  assert.ok(z.over && z.early, 'both have run all 21');
  assert.deepEqual(d.racers.map((r) => [r.name, r.wins]), [['Jonathan', 13], ['Halina', 8]]);
  assert.deepEqual(d.champs.map((c) => [c.md, c.names, c.score]), [['cozy', ['Jonathan'], 'won it 5–2'], ['hard', ['Halina'], 'won it 4–3'], ['extreme', ['Jonathan'], 'won it 5–2']]);
  assert.deepEqual(d.awards, [['📸', 'Photo finish', 'Hard, Sun: Halina by 0.8 s'], ['✨', 'Cleanest driver', 'Jonathan, 3 spin-outs'], ['⚡', 'Fastest lap', 'Jonathan, 0:40.0 (Cozy, Mon)']]);
  assert.deepEqual(flierData(zoomBoard(all, HAL, '2026-12-22T19:00'), name, fit), d, 'the same on both phones');
  assert.match(flierText(d), /^Zoomies Week, that’s a wrap! Daily wins: Jonathan 13, Halina 8\. Cozy champion: Jonathan, won it 5–2\./);
  // A dead heat, a tie broken on time, a shared title, three racers, a mode nobody raced, one racer, nobody.
  const few = (rows, now = '2026-12-26T09:00') => flierData(zoomBoard(rows, JON, now), name, fit);
  let f = few([{ p: JON, e: R('cozy', days[0], 1000) }, { p: HAL, e: R('cozy', days[0], 1000) }]);
  assert.deepEqual([f.champs.length, f.champs[0].names, f.champs[0].score, f.awards[0][2]], [1, ['Jonathan', 'Halina'], 'shared it 1–1', 'Cozy, Mon: a dead heat!']);
  f = few([{ p: JON, e: R('cozy', days[0], 1000) }, { p: HAL, e: R('cozy', days[0], 1300) }, { p: JON, e: R('cozy', days[1], 1100) }, { p: HAL, e: R('cozy', days[1], 1000) }]);
  assert.deepEqual([f.champs[0].names, f.champs[0].score], [['Jonathan'], '1–1, faster overall']);
  f = few([{ p: JON, e: R('hard', days[0], 1000) }, { p: HAL, e: R('hard', days[0], 1300) }, { p: MARC, e: R('hard', days[0], 1400) }]);
  assert.deepEqual([f.racers.length, f.champs.map((c) => c.md), f.champs[0].score], [3, ['hard'], 'won it 1–0–0']);
  f = few([{ p: JON, e: R('hard', days[0], 1000) }]);
  assert.deepEqual([f.champs[0].score, f.awards.map((a) => a[1])], ['the only racer', ['Fastest lap']]);
  assert.equal(few([]), null); assert.equal(flierData(null, name, fit), null);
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
console.log('the grace period (v1.70)');
// Every run of the week for one player (posted in day order), times from f(date, mode).
const ALL = (p, f, o = {}) => shop.zoomDates().flatMap((d) => ['cozy', 'hard', 'extreme'].map((md) => ({ p, e: R(md, d, f(d, md), o), posted: `${d}T23:00:00Z` })));
ok('a catch-up counts for its own date: it can take a win away, and the series follows', () => {
  // Saturday Hard: Jonathan alone (Halina's out of town), then her catch-up on Tuesday Dec 22 beats him.
  const sat = '2026-12-19', jon = { p: JON, e: R('hard', sat, 9000), posted: `${sat}T23:00:00Z` };
  let z = zoomBoard([jon], JON, '2026-12-20T09:00');
  let r = z.days[5].modes.hard;
  assert.deepEqual([r.final, r.closed, r.fixed, r.winners], [1, 1, 0, [JON]], 'the only finisher wins, for now: not fixed (others could still race it)');
  const hal = { p: HAL, e: R('hard', sat, 8100, { at: '2026-12-22T15:00:00.000Z', cu: 1 }), posted: '2026-12-22T15:00:05Z' };
  z = zoomBoard([jon, hal], JON, '2026-12-22T12:00');
  r = z.days[5].modes.hard;
  assert.deepEqual(r.winners, [HAL], 'Halina\'s catch-up wins Saturday');
  assert.equal(r.margin, 900);
  assert.equal(r.fixed, 1, 'both racers have run it: it can\'t change any more');
  assert.equal(r.rows.find((x) => x.p === HAL).cu, 1, 'marked as a catch-up');
  assert.equal(r.rows.find((x) => x.p === JON).cu, undefined);
  assert.deepEqual(z.series.hard.rows.map((x) => [x.p, x.wins]), [[HAL, 1], [JON, 0]]);
  assert.deepEqual(zoomBoard([jon, hal], HAL, '2026-12-22T12:00').days[5].modes.hard.rows.map((x) => x.p), [HAL, JON], 'she sees the times once she\'s finished');
});
ok('fixed only once everyone who raced has run that day (two racers at least)', () => {
  const runs = [{ p: JON, e: R('cozy', '2026-12-14', 2000) }, { p: HAL, e: R('hard', '2026-12-15', 5000) }];
  const z = zoomBoard(runs, JON, '2026-12-16T09:00');
  assert.equal(z.days[0].modes.cozy.fixed, 0, 'Halina has raced this week but not Monday Cozy');
  assert.equal(zoomBoard([runs[0]], JON, '2026-12-16T09:00').days[0].modes.cozy.fixed, 0, 'a lone racer: never fixed before the end');
  assert.equal(zoomBoard([...runs, { p: HAL, e: R('cozy', '2026-12-14', 2100, { cu: 1 }) }], JON, '2026-12-16T09:00').days[0].modes.cozy.fixed, 1);
  assert.deepEqual(z.racers, [{ p: JON, n: 1 }, { p: HAL, n: 1 }], 'who has raced, and how many runs (no times)');
  assert.deepEqual([z.runs, z.grace], [21, { until: '2026-12-25', close: '2026-12-26T03:00' }]);
});
ok('the week ends early once every racer has run all 21 ("when both Halina and I are done")', () => {
  const jon = ALL(JON, () => 5000), hal = ALL(HAL, (d) => (d < '2026-12-17' ? 4000 : 6000)).map((x) => (x.e.d > '2026-12-16' ? { ...x, e: { ...x.e, cu: 1, at: '2026-12-23T18:00:00.000Z' }, posted: '2026-12-23T18:00:10Z' } : x));
  let z = zoomBoard([...jon, ...hal.slice(0, 20)], JON, '2026-12-23T12:00');
  assert.ok(!z.over, 'Halina has one to go');
  assert.equal(z.racers.find((x) => x.p === HAL).n, 20);
  z = zoomBoard([...jon, ...hal], JON, '2026-12-23T19:00');
  assert.ok(z.over && z.early, 'both done: over on Dec 23, not Dec 26');
  assert.deepEqual(z.series.cozy.champions, [JON], 'Jonathan won Thu-Sun (4), Halina Mon-Wed (3)');
  assert.ok(z.days.every((d) => Object.values(d.modes).every((m) => m.fixed && m.final && m.closed)), 'every day final once it\'s over');
  // Someone else's run that reaches the board after the early end doesn't reopen it.
  const late = { p: MARC, e: R('cozy', '2026-12-20', 1000, { cu: 1, at: '2026-12-24T10:00:00.000Z' }), posted: '2026-12-24T10:00:05Z' };
  z = zoomBoard([...jon, ...hal, late], JON, '2026-12-24T12:00');
  assert.ok(z.over && z.early);
  assert.ok(!z.days[6].modes.cozy.rows.some((x) => x.p === MARC), 'left out');
  assert.deepEqual(z.racers.map((x) => x.p), [JON, HAL]);
  // One player done alone never ends it early: the other racer hasn't raced at all yet.
  assert.ok(!zoomBoard(jon, JON, '2026-12-23T12:00').over, 'Jonathan done, Halina with no runs: not over before Dec 26');
  assert.ok(zoomBoard(jon, JON, '2026-12-26T03:00').over);
});
ok('nothing leaks a hidden time: series totals and their order wait for the end; hidden rows carry no times', () => {
  // Hard: Jonathan raced Mon and Tue, Halina only Mon (each won one), so Halina's view of Tuesday is hidden.
  const runs = [{ p: JON, e: R('hard', '2026-12-14', 6000) }, { p: HAL, e: R('hard', '2026-12-14', 5000) }, { p: JON, e: R('hard', '2026-12-15', 7777) }, { p: HAL, e: R('hard', '2026-12-16', 4000) }, { p: JON, e: R('hard', '2026-12-16', 9000) }];
  const z = zoomBoard(runs, HAL, '2026-12-21T09:00');
  const tue = z.days[1].modes.hard;
  assert.deepEqual(tue.rows, [{ p: JON, fit: {}, hid: 1 }]);
  assert.equal(JSON.stringify(z).includes('7777'), false, 'Jonathan\'s Tuesday time is nowhere in Halina\'s view');
  assert.deepEqual(z.series.hard.rows.map((x) => Object.keys(x).sort().join()), ['days,p,wins', 'days,p,wins']);
  assert.deepEqual(z.series.hard.rows.map((x) => x.p), [HAL, JON], 'Halina 2 wins, Jonathan 1');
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
  // Finish time: from the run's date (local, so UTC D-1 10:00) to 3 am after the last catch-up day (v1.70:
  // Dec 26 03:00 local, so UTC Dec 26 15:00; it was 3 am the next morning).
  bad({ at: '2026-12-15T09:59:00Z' }, 'too early');
  bad({ at: '2026-12-26T15:01:00Z' }, 'too late: the grace is over');
  assert.ok(cleanEntry({ ...x, at: '2026-12-17T07:30:00Z' }), '2:30 am in New York');
  assert.ok(cleanEntry({ ...x, at: '2026-12-15T10:30:00Z' }), 'midnight-ish in New Zealand');
  assert.ok(cleanEntry({ ...x, at: '2026-12-17T15:01:00Z' }), 'v1.70: the next afternoon is a catch-up now');
  assert.ok(cleanEntry({ ...x, at: '2026-12-26T07:59:00Z' }), '2:59 am Dec 26 in New York');
  assert.equal(cleanEntry({ ...x, at: '2026-12-23T01:00:00Z', cu: 1 }).cu, 1, 'cu is kept');
  assert.equal(cleanEntry({ ...x, cu: 0 }).cu, undefined, 'and only when set');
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
  // v1.70: a catch-up's entry carries cu all the way to the board.
  const g = { pid: 'hz:2026-12-15', solvedAt: '2026-12-22', at: '2026-12-22T20:10:00.000Z', n: 9, st: 52, elapsed: 600, mistakes: 0, hints: 0, ct: {}, autoPaws: true, relaxed: false, worn: {}, v: '1.70',
    zoom: { tt: 6000, sp: [1500, 2000, 2500], sh: 0, ns: [8, 9, 9], bal: 0, cu: true } };
  const c = solveEntry(g);
  assert.equal(c.cu, 1);
  assert.equal(solveEntry({ ...g, zoom: { ...g.zoom, cu: false } }).cu, undefined);
  assert.equal(cleanEntry(pending([c])[0]).cu, 1);
});

console.log(`\n${passed} passed`);
