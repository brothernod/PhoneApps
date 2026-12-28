// Coin tuning (v1.51; kids' rates raised in v1.52): node tools/coins.test.mjs
// The plan is claude/corgidoku-coin-tuning-plan.md in the Corgidoku project.
import assert from 'node:assert/strict';
import { payFor, payout, holdPay, mistakePct, summitBonus, topUp, backPay, resetClimb, bonusOpen, sniffPrice, shopDefaults, oldCoinsFor, CLIMB_HOLDS, RATES, SHOP_V, weekPlan, raiseReplay, buy, outfit, item } from '../shop.js';
import { backfillLog } from '../stats.js';

const fresh = () => { const db = { progress: {} }; shopDefaults(db); return db; };
const solve = (db, pid, kid, mistakes = 0, at = '2026-12-08') => { db.progress[pid] = { solved: true, solvedAt: at, mistakes }; return payout(db, pid, kid); };
const full = (pid, kid, at) => payFor(pid, { solvedAt: at ?? pid.split(':')[1], mistakes: 0 }, kid).full;

// ---------- rates ----------
const T = '2026-12-08';
assert.deepEqual(['d', 'hd', 'xd'].map((p) => full(`${p}:${T}`, false)), [20, 30, 40], 'grown-up dailies');
assert.deepEqual(['kd', 'd', 'hd'].map((p) => full(`${p}:${T}`, true)), [40, 40, 60], 'kids dailies: Chill, Cozy, Hard');
assert.equal(full(`xd:${T}`, false, '2026-12-09'), 6, 'past day');
assert.equal(full(`kd:${T}`, true, '2026-12-09'), 15, 'kids past day (v1.52: 15, never below v1.50)');
assert.deepEqual(['b', 'hb', 'xb'].map((p) => full(`${p}:17`, false)), [10, 20, 40], 'grown-up Bonus Yards');
assert.deepEqual(['kb', 'b', 'hb'].map((p) => full(`${p}:3`, true)), [30, 30, 40], 'kids Bonus Yards: the summit rate');
assert.equal(RATES.weekly, 50);
assert.deepEqual(CLIMB_HOLDS, { kc: 40, c: 60, hc: 80, xc: 120 });

// ---------- the ramp ----------
const ends = (c, kid) => [holdPay(c, 1, kid), holdPay(c, CLIMB_HOLDS[c], kid)];
assert.deepEqual(ends('c', false), [2, 10]); assert.deepEqual(ends('hc', false), [4, 20]); assert.deepEqual(ends('xc', false), [8, 40]);
assert.deepEqual(ends('kc', true), [15, 30]); assert.deepEqual(ends('c', true), [15, 30]); assert.deepEqual(ends('hc', true), [15, 40]);
// v1.52 (Jonathan): no kid hold pays less than v1.50's clean 10 + 5.
for (const c of ['kc', 'c', 'hc']) for (let h = 1; h <= CLIMB_HOLDS[c]; h++) assert.ok(holdPay(c, h, true) >= 15, `kids ${c}:${h} >= 15`);
// round(lo + (hi - lo) × (hold - 1) / (holds - 1)), by hold number.
assert.equal(holdPay('xc', 87, false), Math.round(8 + (32 * 86) / 119)); // 31.13 -> 31
assert.equal(holdPay('c', 30, false), Math.round(2 + (8 * 29) / 59)); // 5.93 -> 6
assert.equal(holdPay('hc', 40, false), 12); // 4 + 16 × 39/79 = 11.9
for (const kid of [false, true]) for (const c of kid ? ['kc', 'c', 'hc'] : ['c', 'hc', 'xc'])
  for (let h = 2; h <= CLIMB_HOLDS[c]; h++) assert.ok(holdPay(c, h, kid) >= holdPay(c, h - 1, kid), `${c} never pays less than the hold below (${h})`);
assert.equal(full('xc:87', false), 31);

// ---------- the mistake factor ----------
assert.deepEqual([0, 1, 2, 3, 7].map(mistakePct), [100, 75, 50, 25, 25]);
const x87 = (m) => payFor('xc:87', { mistakes: m }, false);
assert.deepEqual([0, 1, 2, 3, 9].map((m) => x87(m).coins), [31, 23, 16, 8, 8]); // 23.25, 15.5, 7.75
assert.deepEqual(x87(1), { full: 31, pct: 75, coins: 23, mistakes: 1 });
assert.equal(payFor('c:1', { mistakes: 3 }, false).coins, 1, '2 × 25% = 0.5 rounds to 1, never 0');
assert.equal(payFor(`d:${T}`, { solvedAt: T, mistakes: 2 }, false).coins, 10);
// Kids: free on Chill and Cozy, the normal factor on Hard.
for (const pid of ['kc:12', 'c:12', `kd:${T}`, `d:${T}`, 'kb:4', 'b:4']) {
  const p = payFor(pid, { solvedAt: T, mistakes: 5 }, true);
  assert.equal(p.pct, 100, `${pid} mistakes are free for kids`); assert.equal(p.coins, p.full);
}
assert.equal(payFor('hc:80', { mistakes: 1 }, true).coins, 30, 'kids Hard hold 80: 40 × 75%');
assert.equal(payFor(`hd:${T}`, { solvedAt: T, mistakes: 2 }, true).coins, 30, 'kids Hard daily 60 × 50%');

// ---------- the summit bonus ----------
assert.deepEqual(['c', 'hc', 'xc', 'kc'].map((c) => summitBonus(c, false)), [100, 500, 2000, 0]);
assert.deepEqual(['kc', 'c', 'hc', 'xc'].map((c) => summitBonus(c, true)), [100, 200, 1000, 0], 'kids: Chill 100, Cozy 200, Hard 1,000 (Jonathan, 2026-12-08)');
{
  const db = fresh();
  const e = solve(db, 'xc:120', false, 4);
  assert.equal(e.coins, 10, 'the summit hold itself: 40 × 25%');
  assert.equal(e.summit, 2000, 'not reduced by mistakes');
  assert.equal(db.coins, 2010);
  assert.equal(solve(db, 'xc:120', false, 4).summit, 0, 'a replay pays no second bonus');
  resetClimb(db, 'xc');
  const again = solve(db, 'xc:120', false, 0);
  assert.equal(again.summit, 0, 'Restart Climb and a second summit: no second bonus');
  assert.equal(again.coins, 30, 'but the cleaner summit hold pays its gap: 40 - 10');
  assert.equal(solve(fresh(), 'kc:40', true, 3).summit, 100, 'kids Chill summit');
  assert.equal(solve(fresh(), 'hc:79', false).summit, 0, 'only the summit hold');
}

// ---------- pay the best result once ----------
{
  const db = fresh();
  assert.equal(solve(db, 'xc:87', false, 2).coins, 16);
  assert.equal(db.paid['xc:87'], 16, 'paid holds the coins paid');
  const same = solve(db, 'xc:87', false, 2);
  assert.equal(same.coins, 0, 'same result pays 0'); assert.equal(same.prev, 16);
  assert.equal(solve(db, 'xc:87', false, 3).coins, 0, 'worse pays 0');
  assert.equal(db.paid['xc:87'], 16, 'a worse result never lowers paid');
  assert.equal(solve(db, 'xc:87', false, 0).coins, 15, 'better pays the gap: 31 - 16');
  assert.equal(db.paid['xc:87'], 31);
  assert.equal(db.coins, 31, 'in total, the best result, once');
  db.progress['xc:5'] = { solved: false, mistakes: 0 };
  assert.equal(payout(db, 'xc:5', false).coins, 0, 'unsolved pays nothing');
}

// ---------- Restart Climb pays only improvements ----------
{
  const db = fresh();
  for (let h = 1; h <= 60; h++) solve(db, `c:${h}`, false, h % 2); // odd holds messy (1 mistake)
  db.progress['b:1'] = { solved: true, solvedAt: T, mistakes: 0 }; payout(db, 'b:1', false);
  const wallet = db.coins;
  assert.ok(bonusOpen(db, 'c'));
  assert.equal(resetClimb(db, 'c'), 60);
  assert.equal(Object.keys(db.paid).filter((k) => k.startsWith('c:')).length, 60, 'paid kept');
  assert.equal(bonusOpen(db, 'c'), false, 'Bonus Yards close: bonusOpen checks progress, not paid');
  assert.equal(db.coins, wallet);
  let gained = 0;
  for (let h = 1; h <= 60; h++) gained += solve(db, `c:${h}`, false, 0).coins; // all clean now
  const expect = Array.from({ length: 60 }, (_, i) => i + 1).filter((h) => h % 2).reduce((a, h) => a + holdPay('c', h) - Math.max(1, Math.round(holdPay('c', h) * 0.75)), 0);
  assert.equal(gained, expect, 'only the messy holds pay, and only the gap');
  assert.ok(bonusOpen(db, 'c'), 'the summit re-opens Bonus Yards');
  // A guesser can't farm it: restart and guess again pays 0.
  resetClimb(db, 'c');
  let farm = 0; for (let h = 1; h <= 60; h++) farm += solve(db, `c:${h}`, false, 5).coins;
  assert.equal(farm, 0, 'the v1.46 exploit is closed');
}

// ---------- Start over keeps Bonus Yards open; hints on a re-climb cost again ----------
{
  const db = fresh();
  solve(db, 'hc:80', false);
  db.progress['hc:80'].solved = false; // Start over: solvedAt, best and mistakes stay
  assert.ok(bonusOpen(db, 'hc'), 'Start over can\'t close Bonus Yards');
  assert.equal(sniffPrice(db, 'hc:80', 'answer'), 0, 'a replay of a solved puzzle has free hints');
  resetClimb(db, 'hc');
  assert.equal(sniffPrice(db, 'hc:80', 'look'), 5, 're-climbed Hard hold: hints cost again (5 + 20)');
  assert.equal(sniffPrice(db, 'hc:80', 'answer'), 20);
  db.progress['hc:80'] = { solved: false, mistakes: 1 }; // part-way through the re-climb
  assert.equal(sniffPrice(db, 'hc:80'), 25);
}

// ---------- weekly 50 ----------
{
  const db = fresh();
  let weekly = 0;
  for (const d of ['07', '08', '09', '10', '11']) weekly += solve(db, `d:2026-12-${d}`, false, 0, `2026-12-${d}`).weekly; // Mon-Fri
  assert.equal(weekly, 50);
  assert.equal(solve(db, 'hd:2026-12-12', false, 0, '2026-12-12').weekly, 0, 'once a week');
  const k = fresh(); let kw = 0;
  for (const d of ['07', '08', '09', '10', '11']) kw += solve(k, `d:2026-12-${d}`, true, 0, `2026-12-${d}`).weekly;
  assert.equal(kw, 0, 'no weekly bonus for kids');
}

// ---------- the one-time top-up ----------
const oldPlayer = (kid) => {
  // A v1.50 player: shopV 1, paid flags, saved mistakes.
  const db = fresh(); db.shopV = 1; db.coins = 300;
  const add = (pid, m, at = '2026-12-01') => { db.progress[pid] = { solved: true, solvedAt: at, mistakes: m }; db.paid[pid] = 1; };
  return { db, add };
};
{
  const { db, add } = oldPlayer(false);
  for (let h = 1; h <= 60; h++) add(`c:${h}`, 0); // Cozy summit, clean
  add('xc:1', 0); add('xc:87', 1); add('xc:88', 4); // a few Extreme holds
  add('d:2026-12-01', 0); add('xd:2026-11-20', 2); add('b:1', 0); add('w:2026-11-23', 0, '2026-11-23');
  const cozyNew = Array.from({ length: 60 }, (_, i) => holdPay('c', i + 1)).reduce((a, b) => a + b, 0);
  const cozyGain = Array.from({ length: 60 }, (_, i) => Math.max(0, holdPay('c', i + 1) - 5)).reduce((a, b) => a + b, 0); // old: 2 + 3 clean
  const xGain = Math.max(0, 8 - 5) + Math.max(0, 23 - 2) + Math.max(0, payFor('xc:88', { mistakes: 4 }).coins - 2);
  const r = topUp(db, false);
  assert.equal(r.holds, 63);
  assert.equal(r.summits, 100, 'the Cozy summit already reached gets its bonus');
  assert.equal(r.coins, cozyGain + xGain + 100);
  assert.equal(db.coins, 300 + r.coins);
  assert.deepEqual(r.climbs.map((c) => [c.climb, c.holds, c.coins, c.summit]), [['c', 60, cozyGain, 100], ['xc', 3, xGain, 0]]);
  assert.ok(cozyNew > 0);
  assert.equal(db.paid['xc:87'], 23, 'paid holds the new amount');
  assert.equal(db.paid['c:1'], 5, 'never below what the old rules already paid (2 + 3 clean)');
  assert.equal(db.paid['d:2026-12-01'], 13, 'dailies not topped up: paid = old amount (10 + 3)');
  assert.equal(db.paid['xd:2026-11-20'], 3, 'past day, not clean: 3');
  assert.equal(db.paid['b:1'], 6, 'Bonus Yard: 3 + 3, not topped up');
  assert.equal(db.paid['w:2026-11-23'], 26, 'Wild Week: 20 + 6');
  assert.equal(db.summits.c, 1);
  assert.equal(db.shopV, SHOP_V);
  const after = db.coins;
  assert.equal(topUp(db, false), null, 'once only');
  db.shopV = 1; const twice = topUp(db, false);
  assert.equal(twice.coins, 0, 'safe to run twice: nothing pays again');
  assert.equal(db.coins, after);
  // After the top-up a re-solve of a topped-up hold pays nothing; a daily replay pays nothing.
  assert.equal(solve(db, 'xc:87', false, 1).coins, 0);
  assert.equal(solve(db, 'd:2026-12-01', false, 0, '2026-12-01').coins, 7, 'a daily improves only to the new rate: 20 - 13');
}
{
  // Kids: Chill summit (mistakes free), a Hard hold with mistakes, no Extreme. v1.50 straight to v1.52.
  const { db, add } = oldPlayer(true);
  for (let h = 1; h <= 40; h++) add(`kc:${h}`, 3);
  add('hc:10', 2); add('kd:2026-12-01', 0);
  const r = topUp(db, true);
  const chill = Array.from({ length: 40 }, (_, i) => Math.max(0, holdPay('kc', i + 1, true) - 10)).reduce((a, b) => a + b, 0); // old: 10, not clean
  const hard = Math.max(0, payFor('hc:10', { mistakes: 2 }, true).coins - 10);
  assert.equal(r.summits, 100, 'kids Chill summit bonus 100');
  assert.equal(r.coins, chill + hard + 100);
  assert.equal(db.paid['kd:2026-12-01'], 15, 'kids daily: 10 + 5 clean, not topped up');
  assert.equal(db.shopV, SHOP_V);
  assert.equal(topUp(db, true), null, 'once');
}
{
  // A kid who already got the v1.51 raise (shopV 2, paid = the v1.51 ramp 4 -> 20): v1.52 pays the gap.
  const db = fresh(); db.shopV = 2; db.coins = 50;
  const v151 = (h) => Math.round(4 + (16 * (h - 1)) / 39);
  for (let h = 1; h <= 40; h++) { db.progress[`kc:${h}`] = { solved: true, solvedAt: '2026-12-01', mistakes: 2 }; db.paid[`kc:${h}`] = Math.max(15, v151(h)); }
  db.summits.kc = 1; db.paid['kd:2026-12-01'] = 15;
  const r = topUp(db, true);
  const gap = Array.from({ length: 40 }, (_, i) => Math.max(0, holdPay('kc', i + 1, true) - Math.max(15, v151(i + 1)))).reduce((a, b) => a + b, 0);
  assert.ok(gap > 0);
  assert.equal(r.coins, gap); assert.equal(r.summits, 0, 'no second summit bonus');
  assert.equal(db.paid['kc:40'], 30); assert.equal(db.coins, 50 + gap);
  assert.equal(topUp(db, true), null);
  db.shopV = 2; assert.equal(topUp(db, true).coins, 0, 'safe to run twice');
  // A grown-up at shopV 2 gets nothing: their rates didn't change.
  const g = fresh(); g.shopV = 2;
  for (let h = 1; h <= 10; h++) { g.progress[`xc:${h}`] = { solved: true, solvedAt: '2026-12-01', mistakes: 1 }; g.paid[`xc:${h}`] = payFor(`xc:${h}`, { mistakes: 1 }).coins; }
  assert.equal(topUp(g, false).coins, 0);
}
{
  // A brand-new player: back pay, then the top-up with nothing to raise.
  const db = fresh();
  const bp = backPay(db, true);
  assert.equal(bp.start, 100);
  const r = topUp(db, true);
  assert.deepEqual([r.coins, r.holds, db.shopV, db.coins], [0, 0, SHOP_V, 100]);
  // A player whose back pay ran in the same launch.
  const p = fresh(); p.progress['hc:3'] = { solved: true, solvedAt: '2026-11-10', mistakes: 0 };
  backPay(p, false); // pays 2 (no clean bonus in back pay)
  const t = topUp(p, false);
  // The top-up compares with the old rate incl. the clean bonus (2 + 3 = 5) vs Hard hold 3's new 4: no raise.
  assert.equal(t.coins, Math.max(0, holdPay('hc', 3) - oldCoinsFor('hc:3', p.progress['hc:3'], false)));
  assert.equal(p.paid['hc:3'], 5);
}
// ---------- the weekly welcome's plan (v1.58): week of Mon 2026-12-07 ----------
{
  const solved = (d) => ({ solved: true, solvedAt: d });
  // Mon Cozy, Mon Hard (same day), Tue Extreme on its day, Wed a past day solved late (doesn't count).
  const db = { progress: { 'd:2026-12-07': solved('2026-12-07'), 'hd:2026-12-07': solved('2026-12-07'), 'xd:2026-12-08': solved('2026-12-08'), 'd:2026-12-01': solved('2026-12-09'), 'c:4': solved('2026-12-09') }, weeks: {} };
  const w = weekPlan(db, '2026-12-09'); // Wednesday
  assert.equal(w.week, '2026-W50');
  assert.deepEqual(w.days.map((d) => d.state), ['done', 'done', 'today', 'ahead', 'ahead', 'ahead', 'ahead']);
  assert.deepEqual(w.days.map((d) => d.date), ['2026-12-07', '2026-12-08', '2026-12-09', '2026-12-10', '2026-12-11', '2026-12-12', '2026-12-13']);
  assert.deepEqual([w.done, w.need, w.left, w.possible, w.earned, w.coins, w.goal], [2, 3, 5, true, false, 50, 5]);
  const sat = weekPlan(db, '2026-12-12');
  assert.deepEqual(sat.days.map((d) => d.state), ['done', 'done', 'missed', 'missed', 'missed', 'today', 'ahead']);
  assert.deepEqual([sat.need, sat.left, sat.possible], [3, 2, false], 'Saturday with 2 days: not this week');
  db.progress['d:2026-12-12'] = solved('2026-12-12');
  assert.equal(weekPlan(db, '2026-12-12').days[5].state, 'done', "today's daily done");
  const mon = weekPlan({ progress: {} }, '2026-12-14');
  assert.deepEqual([mon.week, mon.done, mon.need, mon.left, mon.days[0].state], ['2026-W51', 0, 5, 7, 'today']);
  assert.equal(weekPlan({ progress: {}, weeks: { '2026-W51': 1 } }, '2026-12-16').earned, true);
  // v1.78: home only speaks up on Monday or after a missed day, and never once it's earned.
  assert.deepEqual([w.show, sat.show, mon.show], [false, true, true], 'all played: quiet; a missed day; a new week');
  assert.equal(weekPlan({ progress: {}, weeks: { '2026-W51': 1 } }, '2026-12-16').show, false, 'earned: quiet');
  assert.equal(weekPlan({ progress: {} }, '2027-01-03').days[0].date, '2026-12-28', 'a week across the new year');
}
// v1.61: the replay matches the real raise for a player who jumped from v1.50, and ignores holds climbed since.
{
  const S = (m) => ({ solved: true, solvedAt: '2026-12-01', mistakes: m, best: 90 });
  for (const kid of [false, true]) {
    const db = { shopV: 1, coins: 0, progress: {}, paid: {}, summits: {} };
    for (let h = 1; h <= 60; h++) db.progress[`c:${h}`] = S(h % 3 ? 0 : 1), db.paid[`c:${h}`] = 1;
    for (let h = 1; h <= 30; h++) db.progress[`xc:${h}`] = S(h % 4 ? 0 : 2), db.paid[`xc:${h}`] = 1;
    db.progress['d:2026-12-01'] = S(0); db.paid['d:2026-12-01'] = 1;
    const tu = topUp(db, kid);
    backfillLog(db);
    const r = raiseReplay(db, kid);
    assert.equal(r.coins, tu.coins, `replay = raise (kid ${kid})`);
    assert.deepEqual(r.climbs, tu.climbs);
    // A hold climbed after the raise isn't in the replay.
    db.progress['xc:31'] = S(0); db.paid['xc:31'] = 40; db.log.push({ id: 'xc:31', k: 'climb', md: 'extreme' });
    assert.equal(raiseReplay(db, kid).coins, tu.coins);
    assert.deepEqual(db.paid['xc:31'], 40, 'the replay changes nothing');
  }
  assert.equal(raiseReplay({ progress: {}, paid: {}, summits: {}, log: [] }, false).coins, 0, 'nothing to replay');
}
// ---------- Halina's thank-you gift (v1.67): never for sale, and it dresses Cheddar like any item ----------
{
  const db = fresh(); db.coins = 99999;
  assert.equal(buy(db, 'dcap'), false, 'the delivery cap is not for sale');
  assert.equal(buy(db, 'duniform', true), false, 'nor the uniform (kids either)');
  assert.deepEqual(db.owned, [], 'nothing bought'); assert.equal(db.coins, 99999);
  const o = outfit({ head: 'dcap', neck: 'duniform' });
  assert.equal(o.head, item('dcap').art); assert.equal(o.neck, item('duniform').art);
  assert.ok(o.head.length > 200 && o.neck.includes('HALINA'), 'both drawn; her name on the shirt');
  assert.deepEqual([item('dcap').slot, item('duniform').slot], ['head', 'neck']);
  assert.equal(outfit({ head: 'nope' }).head, '', 'unknown ids draw nothing');
}
console.log('coin tests passed');
