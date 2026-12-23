// The Pounce (v1.76, pounce.js; plan: claude/corgidoku-pounce-plan.md), the pure parts: node tools/pounce.test.mjs [--quick]
// onlyWhatIfs on every shipped board (never on Cozy or Hard; 4 or more corgis left on Extreme) and against a check
// written from SPEC, how far off a pounce is, the bonus, what a miss costs, what gets logged, and the Records card.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { decodeRegions, decodeSolution, grade, onlyWhatIfs, rng } from '../engine.js';
import { POUNCE, pounceBoard, pounceCheck, pounceBonus, pounceDare, pounceRight, pounceMiss, pounceStats } from '../pounce.js';
import { payFor, payout, shopDefaults } from '../shop.js';
import { solveEntry } from '../stats.js';
import { recordsFor } from '../records.js';
import { pending } from '../family.js';

const quick = process.argv.includes('--quick');
let n = 0;
const t = (name, fn) => { fn(); n++; console.log(`✓ ${name}`); };
const file = (f) => { const d = JSON.parse(readFileSync(new URL(`../${f}`, import.meta.url), 'utf8')); return [...(d.daily || []), ...(d.campaign || []), ...(d.bonus || d.pool || d.boards || [])]; };
const load = (b) => { const sol = decodeSolution(b.s); return { n: b.n, reg: decodeRegions(b.r), sol, cells: sol.map((c, r) => r * b.n + c) }; };

// The same question worked out from SPEC, without engine.js: only last spot, confined, would block and locks (any size).
function stuckSpec(size, reg, corgis, out) {
  const N = size * size, units = [];
  for (let k = 0; k < size; k++) { units.push(['r', k], ['c', k], ['y', k]); }
  const inU = ([a, k], i) => (a === 'r' ? Math.floor(i / size) === k : a === 'c' ? i % size === k : reg[i] === k);
  const sees = (i, j) => i !== j && (Math.floor(i / size) === Math.floor(j / size) || i % size === j % size || reg[i] === reg[j]
    || (Math.abs(Math.floor(i / size) - Math.floor(j / size)) <= 1 && Math.abs((i % size) - (j % size)) <= 1));
  const open = new Set([...Array(N).keys()].filter((i) => !out.includes(i) && !corgis.includes(i) && !corgis.some((c) => sees(c, i))));
  const left = units.filter((u) => !corgis.some((c) => inU(u, c)));
  const room = (u) => [...open].filter((i) => inU(u, i));
  for (;;) {
    if (left.some((u) => room(u).length === 1)) return false; // a last spot: a corgi goes down
    let hit = false;
    const drop = (list) => { for (const i of list) if (open.delete(i)) hit = true; };
    // would block (and touching, which is part of it): a spot that sees every spot a unit has left
    for (const u of left) { const cs = room(u); drop([...open].filter((i) => !inU(u, i) && cs.every((j) => sees(i, j)))); }
    // confined and locks: k units of one kind whose spots sit in k units of another kind
    for (const [a, b] of [['y', 'r'], ['y', 'c'], ['r', 'y'], ['c', 'y']]) {
      const A = left.filter((u) => u[0] === a), at = (i) => (b === 'r' ? Math.floor(i / size) : b === 'c' ? i % size : reg[i]);
      const sets = A.map((u) => room(u).reduce((m, i) => m | (1 << at(i)), 0));
      for (let m = 1; m < 1 << A.length; m++) {
        let un = 0, k = 0;
        for (let q = 0; q < A.length; q++) if (m >> q & 1) { un |= sets[q]; k++; }
        let bits = 0; for (let x = un; x; x &= x - 1) bits++;
        if (bits !== k || k === A.length) continue;
        drop([...open].filter((i) => un >> at(i) & 1 && !A.some((u, q) => m >> q & 1 && inU(u, i))));
      }
    }
    if (!hit) return true;
  }
}
const some = (cells, k, rand) => { const a = cells.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a.slice(0, k); };

t('never on Cozy or Hard', () => {
  const rand = rng(76); let boards = 0;
  for (const f of ['puzzles.json', 'puzzles-hard.json', 'bonus-cozy.json', 'bonus-hard.json']) {
    const list = file(f); assert.ok(list.length > 100, `${f}: ${list.length} boards`);
    for (const b of quick ? list.filter((_, i) => i % 10 === 0) : list) {
      const p = load(b); boards++;
      for (let k = 0; k < p.n; k += quick ? 3 : 2) assert.equal(onlyWhatIfs(p.n, p.reg, { corgis: some(p.cells, k, rand) }), false, `${f} ${b.date || ''}`);
    }
  }
  console.log(`  ${boards} boards`);
});
t('Extreme: nearly every board gets there on the way, always with 4 or more corgis left; the engine agrees with SPEC', () => {
  const rand = rng(1976), lefts = {}; let boards = 0, reach = 0, same = 0, yes = 0, slow = 0;
  for (const f of ['puzzles-extreme.json', 'bonus-extreme.json']) {
    const list = file(f); assert.ok(list.length >= 300, `${f}: ${list.length} boards`);
    let here = 0, count = 0;
    for (const [bi, b] of (quick ? list.filter((_, i) => i % 10 === 0) : list).entries()) {
      const p = load(b), notes = [...Array(p.n * p.n).keys()].filter((i) => !p.cells.includes(i)); count++;
      const ask = (corgis, out = [], spec = false) => {
        const t0 = performance.now(), got = onlyWhatIfs(p.n, p.reg, { corgis, out }); slow = Math.max(slow, performance.now() - t0);
        if (got) { const l = p.n - corgis.length; lefts[l] = (lefts[l] || 0) + 1; assert.ok(l >= 4, `${f} #${bi}: only ${l} left`); }
        if (spec) { assert.equal(got, stuckSpec(p.n, p.reg, corgis, out), `${f} #${bi}, ${corgis.length} corgis, ${out.length} red paws`); same++; if (got) yes++; }
        return got;
      };
      // the way it's solved: before the first what-if, the corgis down so far
      const corgis = []; let stuck = null;
      for (const s of grade(p.n, p.reg).log) { if (s.level === 6) { stuck = corgis.slice(); break; } if (s.type === 'place') corgis.push(...s.cells); }
      if (stuck) { assert.ok(ask(stuck, [], bi % 5 === 0), `${f} #${bi}: a what-if is next, so it has to be stuck`); here++; }
      // any order, with and without red paws
      for (let k = 0; k < p.n; k++) ask(some(p.cells, k, rand), k % 2 ? some(notes, 3, rand) : [], bi % 10 === 0);
      // every way to have exactly 3 left: never (so 1 and 2 aren't either: more corgis only ever tell more)
      for (let x = 0; x < p.n; x++) for (let y = x + 1; y < p.n; y++) for (let z = y + 1; z < p.n; z++) assert.ok(!ask(p.cells.filter((_, r) => r !== x && r !== y && r !== z)));
    }
    console.log(`  ${f}: ${here} of ${count} boards get there`);
    boards += count; reach += here;
  }
  assert.ok(reach > boards * 0.95); assert.ok(yes > 20 && same - yes > 20, 'the SPEC check saw both answers');
  console.log(`  corgis left when offered: ${JSON.stringify(lefts)}; ${same} positions match SPEC (${yes} stuck); slowest ${slow.toFixed(1)} ms`);
});
t('the board solved, or nothing placed on a tiny grid', () => {
  const p = load(file('puzzles-extreme.json')[0]);
  assert.equal(onlyWhatIfs(p.n, p.reg, { corgis: p.cells }), false);
});
t('off: 0 is right; one wrong, one short and one extra are all 1', () => {
  const p = load(file('puzzles-extreme.json')[0]), N = p.n, done = p.cells.slice(0, N - 6), rest = p.cells.slice(N - 6), bad = [...Array(N * N).keys()].filter((i) => !p.cells.includes(i));
  const off = (m) => pounceCheck(N, p.sol, m, done).off;
  assert.deepEqual(pounceCheck(N, p.sol, rest, done), { c: 6, left: 6, right: 6, off: 0 });
  assert.equal(off([...rest.slice(1), bad[0]]), 1, 'one wrong'); assert.equal(off(rest.slice(1)), 1, 'one short'); assert.equal(off([...rest, bad[0]]), 1, 'one extra');
  assert.equal(off([...rest.slice(2), bad[0]]), 2, 'one wrong and one short'); assert.equal(off([...rest.slice(1), bad[0], bad[1]]), 2, 'one wrong and one extra');
  assert.equal(off([bad[0], bad[1], bad[2]]), 6); assert.equal(off([...rest, ...bad.slice(0, 9)]), 9);
  assert.equal(off([...rest, done[0]]), 1, 'a Maybe where a corgi already sits is an extra');
});
t('what he says never tells how many are missing', () => {
  assert.match(pounceDare(3), /^Only what-ifs left\. 3 Maybes/); assert.match(pounceDare(6), /^6 Maybes\?/); assert.match(pounceDare(7), /^SEVEN Maybes/); assert.match(pounceDare(14), /^14 Maybes/);
  assert.match(pounceDare(5, true), /Hold to pet me/); assert.match(pounceRight(7), /^SEVEN FOR SEVEN!/);
  assert.match(pounceMiss(1), /1 off/); assert.match(pounceMiss(2), /^2 off/); assert.equal(pounceMiss(3), pounceMiss(9));
  for (let c = 3; c < 15; c++) assert.doesNotMatch(pounceDare(c), /enough|missing|short|more|need/i);
});
t('where: Extreme dailies, the Climb and Bonus Yards only', () => {
  for (const x of ['xd:2026-12-23', 'xc:88', 'xb:4']) assert.ok(pounceBoard(x), x);
  for (const x of ['d:2026-12-23', 'hd:2026-12-23', 'hc:1', 'kc:1', 'xw:2026-11-23', 'xz:2026-12-14', 'w:2026-11-23']) assert.ok(!pounceBoard(x), x);
});
t('bonus: 5% a corgi after the mistake cut, first solve only, never in db.paid', () => {
  assert.deepEqual([4, 5, 6, 7, 10].map((k) => pounceBonus(40, k)), [8, 10, 12, 14, 20]);
  assert.equal(pounceBonus(6, 1), 1, 'at least 1 coin'); assert.equal(pounceBonus(0, 7), 0); assert.equal(pounceBonus(40, 0), 0);
  const D = '2026-12-23', pid = `xd:${D}`, mk = (mistakes, solvedAt = D) => { const db = { progress: { [pid]: { solved: true, solvedAt, mistakes } }, coins: 100 }; shopDefaults(db); db.coins = 100; return db; };
  let db = mk(0), e = payout(db, pid, false, 7);
  assert.equal(payFor(pid, db.progress[pid]).coins, 40); assert.deepEqual([e.coins, e.pounce, db.coins, db.paid[pid]], [40, 14, 154, 40]);
  e = payout(db, pid, false, 7); assert.deepEqual([e.coins, e.pounce, db.coins], [0, undefined, 154], 'a replay pays no bonus');
  db = mk(3); e = payout(db, pid, false, 7); assert.deepEqual([e.coins, e.pounce, db.coins, db.paid[pid]], [10, 4, 114, 10], 'after a miss: 25% first');
  db.progress[pid].mistakes = 0; e = payout(db, pid, false, 5); assert.deepEqual([e.coins, e.pounce, db.paid[pid]], [30, undefined, 40], '"+N for improving" as before');
  db = mk(0); e = payout(db, pid, false); assert.deepEqual([e.coins, e.pounce, db.coins], [40, undefined, 140], 'no pounce, no bonus');
});
t('the log: po, pch and pwa only when there is something to say, and never on the family board', () => {
  const g = { pid: 'xd:2026-12-23', solvedAt: '2026-12-23', at: '2026-12-23T12:00:00.000Z', n: 9, st: 30, elapsed: 400, mistakes: 0, hints: 0, ct: {}, worn: {}, v: '1.76' };
  const plain = solveEntry(g);
  assert.deepEqual(solveEntry({ ...g, pounce: { po: [], pch: 0, pwa: 0 } }), plain);
  const e = solveEntry({ ...g, pounce: { po: [[6, 6, 0, 12, 380]], pch: 2, pwa: 1 } });
  assert.deepEqual([e.po, e.pch, e.pwa], [[[6, 6, 0, 12, 380]], 2, 1]);
  const { po, pch, pwa, ...rest } = e; assert.deepEqual(rest, plain);
  const sent = pending([e])[0]; assert.ok(sent); assert.ok(!('po' in sent) && !('pch' in sent) && !('pwa' in sent));
});
t('Records: depth, runs, nerve, so close, walked away', () => {
  assert.equal(pounceStats([]), null); assert.equal(pounceStats([{ md: 'extreme' }, { pch: 3 }]), null);
  const E = (po, x = {}) => ({ id: 'xd:2026-12-20', k: 'daily', md: 'extreme', d: '2026-12-20', n: 9, t: 300, st: 30, ...(po ? { po } : {}), ...x });
  const log = [E([[6, 6, 0, 9, 1]]), E([[5, 6, 1, 4, 1], [6, 6, 0, 21, 1]]), E(null, { pwa: 1 }), E([[7, 7, 0, 30, 1]]), E([[4, 7, 3, 2, 1]], { pwa: 1 })];
  const s = pounceStats(log);
  assert.deepEqual(s.depth, [{ c: 4, right: 0, wrong: 1 }, { c: 5, right: 0, wrong: 1 }, { c: 6, right: 2, wrong: 0 }, { c: 7, right: 1, wrong: 0 }]);
  assert.deepEqual([s.n, s.right, s.deepest, s.run, s.best, s.quick, s.usual, s.close, s.walked], [5, 3, 7, 0, 2, 9, 21, 1, 2]);
  assert.deepEqual(recordsFor(log, 'extreme').pounce, s); assert.equal(recordsFor(log, 'cozy').pounce, null);
  const wrongOnly = pounceStats([E([[3, 5, 2, 8, 1]])]); assert.deepEqual([wrongOnly.deepest, wrongOnly.quick, wrongOnly.usual], [0, null, null]);
  assert.equal(pounceStats([E(null, { pwa: 1 })]).walked, 1, 'walking away alone still shows');
  assert.equal(POUNCE.min, 3);
});
console.log(`${n} pounce tests passed`);
