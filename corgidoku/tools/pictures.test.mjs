// Picture boards (pictures.js): node tools/pictures.test.mjs
// Each board: one answer, connected yards, the stored level and steps match the grader, its own color and name per
// yard, the picture's yards first, and no copy (turned or mirrored too) in any other puzzle file. And their solves
// are left out of Records and the family board's summary.
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { PICS, isPic } from '../pictures.js';
import { checkEntry, boardKey, otherKeys } from './verify.mjs';
import { grade, decodeRegions, decodeSolution } from '../engine.js';
import { recordsFor } from '../records.js';
import { summarize, buildBoards } from '../server/board.js';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const all = Object.entries(PICS), MD = { kd: 'chill', d: 'cozy', hd: 'hard', xd: 'extreme' };

test('one board per mode, on New Year\'s Day 2027', () => {
  assert.deepEqual(Object.keys(PICS).sort(), ['d:2027-01-01', 'hd:2027-01-01', 'kd:2027-01-01', 'xd:2027-01-01']);
  assert.ok(isPic('d:2027-01-01') && !isPic('d:2027-01-02') && !isPic('c:1') && !isPic(undefined) && !isPic('toString'));
});

test('each board is sound and its level and steps are the grader\'s', () => {
  for (const [id, p] of all) {
    assert.deepEqual(checkEntry(p), [], id);
    const g = grade(p.n, decodeRegions(p.r), decodeSolution(p.s));
    assert.deepEqual([p.lv, p.st], [g.level ?? g.lv, g.steps ?? g.st], `${id}: ${JSON.stringify(g).slice(0, 200)}`);
  }
});

test('every yard has its own color and its own name; the picture\'s yards come first', () => {
  for (const [id, p] of all) {
    assert.equal(p.col.length, p.n, id); assert.equal(new Set(p.col.map((c) => c.toUpperCase())).size, p.n, id);
    for (const c of p.col) assert.match(c, /^#[0-9A-F]{6}$/i);
    assert.equal(p.names.length, p.n, id); assert.equal(new Set(p.names).size, p.n, id);
    assert.ok(p.pic > 0 && p.pic < p.n, id);
    assert.ok(p.dark.every((k) => k < p.pic), `${id}: dark yards are part of the picture`);
  }
});

test('no board repeats one from another file', () => {
  const keys = otherKeys(ROOT);
  for (const d of JSON.parse(readFileSync(resolve(ROOT, 'zoomies.json'))).days) for (const t of ['cozy', 'hard', 'extreme']) for (const b of d[t]) keys.add(boardKey(b.n, b.r));
  assert.ok(keys.size > 4000, `${keys.size} boards to compare with`);
  for (const [id, p] of all) assert.ok(!keys.has(boardKey(p.n, p.r)), id);
  assert.equal(new Set(all.map(([, p]) => boardKey(p.n, p.r))).size, all.length);
});

// A solve as stats.js logs it. The picture solves are the fastest, and not clean, so any leak would show.
const entry = (id, md, over = {}) => ({ id, k: 'daily', md, d: id.split(':')[1], at: `${id.split(':')[1]}T12:00:00.000Z`, n: 10, st: 20, t: 200, m: 0, sl: 0, sa: 0, tp: 40, cp: 10, pw: 20, pwx: 1, pxb: 0, pwr: 1, pwb: 0, prb: 0, un: 0, ap: 1, rx: 0, fit: {}, v: '1.75', ...over });
test('solving the pictures changes nothing in Records or the family summary', () => {
  for (const k of ['daily', 'past']) {
    const without = [], withPics = [];
    for (const date of ['2026-12-30', '2026-12-31', '2027-01-01', '2027-01-02']) for (const [pre, md] of Object.entries(MD)) {
      const id = `${pre}:${date}`, pic = isPic(id), e = entry(id, md, pic ? { k, n: PICS[id].n, st: PICS[id].st, t: 5, m: 2, pwx: 9 } : {});
      withPics.push(e); if (!pic) without.push(e);
    }
    assert.equal(withPics.length - without.length, 4);
    for (const md of Object.values(MD)) {
      assert.deepEqual(recordsFor(withPics, md), recordsFor(without, md), md);
      assert.equal(recordsFor(withPics, md).streak.cur, 3, 'the clean streak runs on past the picture');
    }
    assert.deepEqual(summarize(withPics), summarize(without));
    // The day's own race still runs on Jan 1.
    if (k === 'daily') assert.equal(buildBoards(new Map([[1, withPics]]), 1, '2027-01-01').cozy.today.rows.length, 1);
  }
});
