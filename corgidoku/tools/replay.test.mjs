// Zoomies replays (v1.74, replay.js), the pure parts: node tools/replay.test.mjs
// When they're open, race-day times from the save, whose times show, where a race was won, the highlights, and that
// a replay only ever writes db.zrep.
import assert from 'node:assert/strict';
import { ZREPLAY, replayOn, replayKey, firstRun, othersOn, wonOn, highlights, replayCur, replayBest, replayKeep, replayDone, replayTidy } from '../replay.js';
import { zoomBoard } from '../server/board.js';

let passed = 0;
const ok = (name, fn) => { fn(); passed++; console.log('  ✓', name); };
const JON = 1, HAL = 2, PRE = { cozy: 'z', hard: 'hz', extreme: 'xz' };
const R = (md, d, sp, sh = 0) => { const tt = sp.reduce((a, b) => a + b, 0); return { id: `${PRE[md]}:${d}`, k: 'zoom', md, d, at: `${d}T20:00:00.000Z`, t: Math.round(tt / 10), tt, sp, sh, bal: 0, pass: 1 }; };
const board = (list, me = JON, now = '2026-12-26T09:00') => zoomBoard(list.map(([p, e]) => ({ p, e, posted: e.at })), me, now);

ok('open through Dec 30, gone on Dec 31', () => {
  assert.equal(ZREPLAY.until, '2026-12-30');
  assert.deepEqual(['2026-12-22', '2026-12-30', '2026-12-31', '2027-01-01'].map(replayOn), [true, true, false, false]);
});
ok('race-day times: the total in tenths, each lap, spin-outs; null until it was finished', () => {
  assert.deepEqual(firstRun({ solved: true, best: 600.04, ze: 6000, zsp: [1500, 3400, 6000], zsh: 2 }), { t: 6000, sp: [1500, 1900, 2600], sh: 2 });
  assert.equal(firstRun(null), null);
  assert.equal(firstRun({ ze: 1200, zl: 1, zsp: [900] }), null, 'started, not finished');
});
ok('the others: fastest first, never me, never a hidden row', () => {
  assert.deepEqual(othersOn({ rows: [{ p: 3, t: 900 }, { p: JON, t: 800 }, { p: HAL, t: 850 }] }, JON).map((x) => x.p), [HAL, 3]);
  assert.deepEqual(othersOn({ rows: [{ p: HAL, hid: 1 }] }, JON), []);
  assert.deepEqual(othersOn(null, JON), []);
});
ok('a race Jonathan hasn\'t run gives no times away before the week is over', () => {
  const z = board([[JON, R('cozy', '2026-12-14', [800, 900, 1000])], [HAL, R('hard', '2026-12-15', [100, 200, 300])]], JON, '2026-12-22T18:00');
  assert.deepEqual(othersOn(z.days[1].modes.hard, JON), []);
});
ok('where it was won: the lap with the biggest gap for the winner', () => {
  const a = { t: 6000, sp: [1500, 1900, 2600] }, b = { t: 6500, sp: [1400, 1800, 3300] };
  assert.deepEqual(wonOn(a, b), { a: true, lap: 2, by: 700 });
  assert.deepEqual(wonOn(b, a), { a: false, lap: 2, by: 700 });
  assert.equal(wonOn(a, { ...a }), null, 'a tie');
  assert.equal(wonOn(a, null), null);
  assert.equal(wonOn(a, { t: 1, sp: [] }), null, 'no laps to compare');
});
ok('highlights: the closest race, the biggest win, the wildest; each race once', () => {
  const z = board([
    [JON, R('cozy', '2026-12-14', [800, 900, 1000])], [HAL, R('cozy', '2026-12-14', [800, 900, 1007])],
    [JON, R('hard', '2026-12-15', [2000, 3000, 9000], 3)], [HAL, R('hard', '2026-12-15', [2000, 3000, 4000], 1)],
    [JON, R('extreme', '2026-12-16', [2000, 3000, 4000], 2)], [HAL, R('extreme', '2026-12-16', [2100, 3300, 4000], 1)],
    [JON, R('hard', '2026-12-17', [1, 1, 1])],
  ]);
  assert.deepEqual(highlights(z), [
    { k: 'close', d: '2026-12-14', md: 'cozy', p: JON, by: 7 },
    { k: 'big', d: '2026-12-15', md: 'hard', p: HAL, by: 5000 },
  ], 'the wildest is also the biggest win, so it shows once; a race only one of them ran never does');
  const y = board([[JON, R('cozy', '2026-12-14', [800, 900, 1000])], [HAL, R('cozy', '2026-12-14', [900, 800, 1000])], [JON, R('hard', '2026-12-15', [1, 2, 9], 2)], [HAL, R('hard', '2026-12-15', [1, 2, 4], 2)], [JON, R('hard', '2026-12-16', [1, 2, 3], 9)], [HAL, R('hard', '2026-12-16', [1, 2, 4], 0)]]);
  assert.deepEqual(highlights(y).map((h) => [h.k, h.d, h.p ?? h.sh ?? null]), [['close', '2026-12-14', null], ['big', '2026-12-15', HAL], ['wild', '2026-12-16', 9]]);
  assert.deepEqual(highlights(null), []);
  assert.deepEqual(highlights(board([[JON, R('cozy', '2026-12-14', [8, 9, 10])]])), [], 'alone: nothing to compare');
});
ok('a replay writes db.zrep only: in progress, then the best of them; one lap has its own', () => {
  const db = { progress: { 'hz:2026-12-17': { solved: true, ze: 6000 } }, log: [1], paid: { a: 1 }, coins: 5 }, was = JSON.stringify(db);
  const pid = 'hz:2026-12-17', lap3 = replayKey(pid, 2);
  assert.deepEqual([replayKey(pid), lap3], [pid, 'hz:2026-12-17/3']);
  replayKeep(db, pid, { ze: 100 }); replayKeep(db, lap3, { ze: 50 });
  assert.deepEqual([replayCur(db, pid), replayCur(db, lap3)], [{ ze: 100 }, { ze: 50 }]);
  assert.equal(replayDone(db, pid, { t: 5000, sp: [1, 2, 3], sh: 1 }), null);
  assert.equal(replayCur(db, pid), null); assert.deepEqual(replayCur(db, lap3), { ze: 50 });
  assert.equal(replayDone(db, pid, { t: 5500, sp: [4, 5, 6], sh: 0 }).t, 5000);
  assert.deepEqual(replayBest(db, pid), { t: 5000, sp: [1, 2, 3], sh: 1 }, 'a slower one doesn\'t replace the best');
  replayDone(db, pid, { t: 4000, sp: [1, 1, 1], sh: 0 });
  assert.equal(replayBest(db, pid).t, 4000);
  const { zrep, ...rest } = db;
  assert.equal(JSON.stringify(rest), was, 'nothing else moved');
});
ok('after Dec 30 the replays leave the save', () => {
  const db = { zrep: { best: {} }, coins: 1 };
  assert.equal(replayTidy(db, '2026-12-30'), false); assert.ok(db.zrep);
  assert.equal(replayTidy(db, '2026-12-31'), true); assert.deepEqual(db, { coins: 1 });
  assert.equal(replayTidy(db, '2026-12-31'), false);
});
console.log(`\n${passed} passed`);
