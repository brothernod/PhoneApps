#!/usr/bin/env node
// Corgidoku puzzle generator.
//
// Quick pass (easy sizes, a minute or two):
//   node tools/generate.mjs
// Heavy pass on a big PC (9x9 / 10x10 pool, runs as long as you let it):
//   node tools/generate.mjs --pool-sizes 9,10 --pool-count 400 --pool-out tools/pool-9-10.json --workers 16
// Hunt only for rare hard boards (about 1 in 100), the job worth a big PC:
//   node tools/generate.mjs --pool-sizes 9,10 --pool-grade hard --pool-count 100 --pool-out tools/pool-hard.json
// Rebuild puzzles.json using a heavy pool for some weekends:
//   node tools/generate.mjs --pool tools/pool-9-10.json
//
// Hard mode file (puzzles-hard.json):
//   node tools/generate.mjs --mode hard --start 2026-11-05
//
// Extreme mode file (puzzles-extreme.json), daily from the day Halina started:
//   node tools/generate.mjs --mode extreme --start 2026-11-05 --seed 6
//
// Kids "Chill" file (puzzles-kids.json), for Holden and Quentin:
//   node tools/generate.mjs --mode kids --start 2026-10-01 --days 760
//
// Bonus Yards (endless boards after a mode's summit), one file per mode, e.g.:
//   node tools/generate.mjs --bonus extreme --count 300 --workers 16
// An existing bonus file is kept and only topped up to --count, so ids players already
// solved never change. Then: node tools/verify.mjs bonus-extreme.json
// All four pools in one go, with progress + ETA, then verify and a timing summary
// (saves as it goes; Ctrl+C is safe, rerun to continue):
//   node tools/generate.mjs --bonus all            (--workers N, default all cores; --every 30 seconds)
// Wild Week (one board, several yard maps that take turns), 7 days of Cozy/Hard/Extreme sets:
//   node tools/generate.mjs --wild --start 2026-11-23 --days 7      (then: node tools/verify.mjs wild.json)
// Zoomies Week (3-board race runs, 7 days of Cozy/Hard/Extreme runs; about a minute on 2 cores):
//   node tools/generate.mjs --zoom --start 2026-12-14 --days 7      (then: node tools/verify.mjs zoomies.json)
// Benchmark (same fixed work on any machine, to compare PCs):
//   node tools/generate.mjs --bench
//
// Options: --mode cozy|hard|extreme|kids  --start YYYY-MM-DD  --days 730  --campaign 60  --seed 1  --out puzzles.json  --workers N
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { readFileSync, writeFileSync, existsSync, unlinkSync } from 'node:fs';
import { cpus, tmpdir } from 'node:os';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';
import { generate, rng, canonicalKey, gradeWild, solveMulti, randomSolution, growRegions } from '../engine.js';

const here = dirname(fileURLToPath(import.meta.url));

if (!isMainThread) {
  // ---- worker: generate boards of the requested sizes forever ----
  const { seed, sizes, maxLevel } = workerData;
  const rand = rng(seed);
  let wanted = sizes;
  parentPort.on('message', (m) => { if (m.sizes) wanted = m.sizes; if (m.stop) process.exit(0); });
  const loop = () => {
    for (let i = 0; i < 20; i++) {
      if (!wanted.length) break;
      const n = wanted[Math.floor(rand() * wanted.length)];
      const p = generate(n, rand, { maxLevel });
      if (p) parentPort.postMessage(p);
    }
    setImmediate(loop);
  };
  loop();
}

function arg(name, def) {
  const i = process.argv.indexOf(`--${name}`);
  return i > 0 ? process.argv[i + 1] : def;
}

// ---- schedule ----
const addDays = (iso, d) => new Date(Date.parse(iso + 'T00:00:00Z') + d * 864e5).toISOString().slice(0, 10);
function want(date) {
  const dow = new Date(date + 'T00:00:00Z').getUTCDay(); // 0 Sun
  if (date >= '2026-11-11' && date <= '2026-11-17') return [[5, 'easy'], [6, 'easy']]; // recovery week
  if (date.slice(5) === '06-15') return [[6, 'easy']]; // birthday
  return {
    1: [[5, 'easy'], [6, 'easy']],
    2: [[6, 'easy']],
    3: [[6, 'easy'], [6, 'medium']],
    4: [[6, 'medium'], [7, 'easy']],
    5: [[7, 'medium']],
    6: [[7, 'medium'], [8, 'easy']],
    0: [[8, 'medium'], [8, 'easy']],
  }[dow];
}
const CAMPAIGN = [
  [10, 5, ['easy']], [12, 6, ['easy', 'medium']], [14, 7, ['easy', 'medium']],
  [14, 8, ['medium']], [10, 8, ['medium', 'hard']],
];

// Hard mode: big boards that need pair locks (L4) or group locks (L5).
function wantHard(date) {
  const dow = new Date(date + 'T00:00:00Z').getUTCDay();
  if (date.slice(5) === '06-15') return [[9, 'L4']];
  return {
    1: [[8, 'L4']],
    2: [[8, 'L4'], [8, 'L5']],
    3: [[9, 'L4']],
    4: [[9, 'L4'], [9, 'L5']],
    5: [[9, 'L5']],
    6: [[10, 'L4']],
    0: [[10, 'L5'], [10, 'L4']],
  }[dow];
}
const CAMPAIGN_HARD = [
  [10, 8, ['L4']], [10, 8, ['L5']], [20, 9, ['L4']], [15, 9, ['L5']], [15, 10, ['L4']], [10, 10, ['L5']],
];
// Extreme mode: built from Halina's Hard field report (86 boards, rated 2-5 of 10).
// Nothing inside the L1-L5 ladder got past a 5, so Extreme adds level 6 "what if" chains:
// try a corgi, follow the forced moves, hit a dead end. Tiers by chain score
// (chains + 3 x (longest chain - 1)):
//   X0  L5 boards with 25+ steps, the top of Hard (her 5s and slowest solves)
//   X1  L6, score <= 2   one or two short what-ifs
//   X2  L6, score 3-5    a few what-ifs, or one that runs two corgis deep
//   X3  L6, score 6-11   lots of them
//   X4  L6, score 12+    the summit
const chainScore = (p) => (p.ch || 0) + 3 * ((p.cd || 1) - 1);
function extremeTier(p) {
  if (p.n < 9) return null;
  if (p.lv === 5) return p.st >= 25 ? 'X0' : null;
  if (p.lv !== 6) return null;
  const sc = chainScore(p);
  return sc <= 2 ? 'X1' : sc <= 5 ? 'X2' : sc <= 11 ? 'X3' : 'X4';
}
function wantExtreme(date) {
  const dow = new Date(date + 'T00:00:00Z').getUTCDay();
  if (date.slice(5) === '06-15') return [[9, 'X1']];
  return {
    1: [[9, 'X1']],
    2: [[9, 'X1'], [10, 'X1']],
    3: [[9, 'X2']],
    4: [[10, 'X2'], [9, 'X2']],
    5: [[9, 'X3']],
    6: [[10, 'X3']],
    0: [[10, 'X3'], [9, 'X4']],
  }[dow];
}
// 120 holds: start at the ceiling of Hard, then add what-ifs until the summit.
const CAMPAIGN_EXTREME = [
  [10, 9, ['X0']], [10, 10, ['X0']],
  [15, 9, ['X1']], [10, 10, ['X1']],
  [15, 9, ['X2']], [15, 10, ['X2']],
  [12, 9, ['X3']], [13, 10, ['X3']],
  [8, 9, ['X4']], [12, 10, ['X4']],
];
const extremeKey = (p) => { const t = extremeTier(p); return t ? `${p.n}:${t}` : 'skip'; };

// Chill mode for the kids: tiny boards that only need "last spot" (L1) and "confined" (L2).
// Daily stays 5x5 most days, 6x6 on Fri-Sun.
function wantKids(date) {
  const dow = new Date(date + 'T00:00:00Z').getUTCDay();
  return {
    1: [[5, 'L1']],
    2: [[5, 'L1']],
    3: [[5, 'L1'], [5, 'L2']],
    4: [[5, 'L2']],
    5: [[6, 'L1']],
    6: [[5, 'L2'], [6, 'L1']],
    0: [[6, 'L1'], [6, 'L2']],
  }[dow];
}
// 40 holds: 28 easy ones (4x4 -> 6x6, L1/L2 only), then a gentle ramp to mid-Cozy (7x7 with L3).
const CAMPAIGN_KIDS = [
  [6, 4, ['L1']], [10, 5, ['L1']], [6, 5, ['L2']], [3, 6, ['L1']], [3, 6, ['L2']],
  [4, 6, ['L3']], [3, 7, ['L2']], [5, 7, ['L3']],
];
// Kids boards: few steps, so no long slogs even at L3.
const kidsKey = (p) => (p.st <= 2 * p.n ? `${p.n}:L${p.lv}` : 'skip');
const MODES = {
  kids: { want: wantKids, plan: CAMPAIGN_KIDS, key: kidsKey, out: 'puzzles-kids.json', campaign: 40 },
  cozy: { want, plan: CAMPAIGN, key: (p) => `${p.n}:${p.g}`, out: 'puzzles.json', campaign: 60 },
  hard: { want: wantHard, plan: CAMPAIGN_HARD, key: (p) => `${p.n}:L${p.lv}`, out: 'puzzles-hard.json', campaign: 80 },
  extreme: {
    want: wantExtreme, plan: CAMPAIGN_EXTREME, key: extremeKey, out: 'puzzles-extreme.json', campaign: 120, maxLevel: 6,
    // Never repeat a Hard board she has already played; ramp each block by chain score, then steps.
    avoid: ['puzzles-hard.json'],
    order: (a, b) => a.lv - b.lv || chainScore(a) - chainScore(b) || a.st - b.st,
  },
};

// Bonus Yards: the top half of each Climb, cycling sizes and tiers so boards in a row differ.
const BONUS = {
  // Cozy by technique level: the top of the Cozy Climb is L3/L4 (L5 boards play like Hard mode).
  cozy: { count: 500, seed: 501, key: (p) => `${p.n}:L${p.lv}`, cycle: [[8, 'L3'], [7, 'L4'], [8, 'L4'], [7, 'L3'], [8, 'L3'], [8, 'L4']] },
  hard: { count: 500, seed: 502, cycle: [[9, 'L5'], [10, 'L4'], [10, 'L5'], [9, 'L5'], [10, 'L4']] },
  extreme: { count: 300, seed: 503, cycle: [[9, 'X2'], [10, 'X2'], [9, 'X3'], [10, 'X3'], [10, 'X4'], [9, 'X4'], [10, 'X3'], [9, 'X2'], [10, 'X4'], [9, 'X3']] },
  kids: { count: 400, seed: 504, cycle: [[6, 'L2'], [7, 'L2'], [6, 'L3'], [7, 'L3']] },
};
const ALL_FILES = ['puzzles.json', 'puzzles-hard.json', 'puzzles-extreme.json', 'puzzles-kids.json', ...Object.keys(BONUS).map((m) => `bonus-${m}.json`)];

// Rough core-seconds per kept board, measured on the cloud box (2 cores, Node 22). Only used for
// the overall ETA before a stage has run; each finished stage rescales them to this machine.
const BONUS_COST = { kids: 0.007, cozy: 0.013, hard: 0.32, extreme: 2.7 };
const BONUS_ORDER = ['kids', 'cozy', 'hard', 'extreme']; // fast ones first, so the ETA calibrates early

const fmtTime = (s) => {
  if (!isFinite(s)) return '?';
  s = Math.max(0, Math.round(s));
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), sec = s % 60;
  return h ? `${h}h ${String(m).padStart(2, '0')}m` : m ? `${m}m ${String(sec).padStart(2, '0')}s` : `${sec}s`;
};

// Fill one mode's bonus file up to `count`. Saves the finished prefix as it goes (and on Ctrl+C),
// so a rerun continues where it stopped. Resolves with timing stats.
function runBonus(name, workers, opts = {}) {
  const cfg = BONUS[name], mode = MODES[name];
  if (!cfg) throw new Error('unknown --bonus mode ' + name);
  const out = opts.out || resolve(here, '..', arg('out', `bonus-${name}.json`));
  const count = opts.count ?? Number(arg('count', cfg.count));
  const seed = Number(arg('seed', cfg.seed));
  const label = opts.label || name;
  const old = existsSync(out) ? JSON.parse(readFileSync(out, 'utf8')) : null;
  const bonus = old?.bonus?.slice() || [];
  const startLen = bonus.length;
  // Never repeat a board from any puzzle file, including the other bonus files.
  const seen = new Set();
  for (const f of [...ALL_FILES.map((x) => resolve(here, '..', x)), out]) {
    if (!existsSync(f)) continue;
    const d = JSON.parse(readFileSync(f, 'utf8'));
    for (const p of [...(d.daily || []), ...(d.campaign || []), ...(d.bonus || [])]) seen.add(canonicalKey(p.n, p.r));
  }
  // Slots still to fill continue the cycle where the existing file left off.
  const slots = [];
  for (let i = bonus.length; i < count; i++) slots.push(cfg.cycle[i % cfg.cycle.length]);
  const stats = { name, label, have: startLen, added: 0, target: count, tried: 0, secs: 0, workers };
  if (!slots.length) { console.log(`${label}: ${out} already has ${bonus.length} boards`); return Promise.resolve(stats); }
  const need = new Map();
  for (const [n, g] of slots) need.set(`${n}:${g}`, (need.get(`${n}:${g}`) || 0) + 1);
  const buckets = new Map();
  const found = new Map(); // boards kept per bucket (the buckets themselves drain as the file is saved)
  const sizesNeeded = () => [...new Set([...need].filter(([k, v]) => (found.get(k) || 0) < v).map(([k]) => Number(k.split(':')[0])))];
  console.log(`${label}: have ${bonus.length}, adding ${slots.length} (${workers} workers)`, Object.fromEntries(need));
  const t0 = Date.now();
  let got = 0, next = 0, lastSave = 0;
  const samples = [[t0, 0]]; // [time, kept] for the recent rate
  const save = () => {
    // Write only the unbroken prefix of filled slots, so ids stay in cycle order.
    while (next < slots.length) {
      const b = buckets.get(`${slots[next][0]}:${slots[next][1]}`);
      if (!b?.length) break;
      bonus.push({ id: bonus.length + 1, ...b.shift() });
      next++;
    }
    if (bonus.length > (old?.bonus?.length || 0) || next === slots.length) {
      writeFileSync(out, JSON.stringify({ version: 1, mode: name, generatedAt: new Date().toISOString(), seed: old?.seed ?? seed, bonus }));
    }
    lastSave = Date.now();
  };
  const remainingSecs = () => {
    // The stage ends when its slowest bucket fills: max over buckets of remaining / that bucket's rate.
    const el = (Date.now() - t0) / 1000;
    let eta = 0;
    for (const [k, v] of need) {
      const f = found.get(k) || 0, rem = v - f;
      if (rem <= 0) continue;
      eta = Math.max(eta, f ? rem / (f / el) : Infinity);
    }
    return eta;
  };
  const progress = () => {
    const now = Date.now(), el = (now - t0) / 1000;
    while (samples.length > 1 && now - samples[0][0] > 5 * 60000) samples.shift();
    const [ts, gs] = samples[0];
    const recent = now > ts ? (got - gs) / ((now - ts) / 60000) : 0;
    const eta = remainingSecs();
    const slow = [...need].filter(([k, v]) => (found.get(k) || 0) < v).map(([k, v]) => `${k} ${found.get(k) || 0}/${v}`).join('  ');
    return { el, recent, eta, rough: el < 120, slow };
  };
  stats.progress = () => ({ ...progress(), got, total: slots.length });
  return new Promise((done) => {
    const finish = () => {
      clearInterval(stats.timer);
      process.removeListener('SIGINT', stats.onInt);
      save();
      stats.added = bonus.length - startLen;
      stats.secs = (Date.now() - t0) / 1000;
      console.log(`${label}: wrote ${bonus.length} boards to ${out} in ${fmtTime(stats.secs)}`);
      done(stats);
    };
    stats.onInt = () => {
      save();
      console.log(`\nStopped. Saved ${bonus.length} boards to ${out}. Run the same command again to continue.`);
      process.exit(130);
    };
    process.on('SIGINT', stats.onInt);
    if (opts.tick) stats.timer = setInterval(() => opts.tick(stats), opts.every || 30000);
    const keyOf = cfg.key || mode.key;
    runWorkers(workers, seed * 31 + bonus.length, sizesNeeded(), mode.maxLevel ?? 5, (p, setSizes) => {
      stats.tried++;
      const key = keyOf(p);
      if (!need.has(key) || (found.get(key) || 0) >= need.get(key)) return false;
      const ck = canonicalKey(p.n, p.r);
      if (seen.has(ck)) return false;
      seen.add(ck);
      if (!buckets.has(key)) buckets.set(key, []);
      buckets.get(key).push(p);
      found.set(key, (found.get(key) || 0) + 1);
      got++;
      samples.push([Date.now(), got]);
      if (samples.length > 5000) samples.splice(1, samples.length - 2500);
      if (Date.now() - lastSave > 10000) save();
      const sizes = sizesNeeded();
      setSizes(sizes);
      return sizes.length === 0;
    }, finish);
  });
}

// --bonus all: every mode's pool, then verify.mjs on each file, then a timing summary.
async function runAllBonus(workers) {
  const every = Number(arg('every', 30)) * 1000;
  const T0 = Date.now();
  const plan = BONUS_ORDER.map((name) => {
    const out = resolve(here, '..', `bonus-${name}.json`);
    const have = existsSync(out) ? JSON.parse(readFileSync(out, 'utf8')).bonus.length : 0;
    return { name, out, have, todo: Math.max(0, BONUS[name].count - have) };
  });
  const totalTodo = plan.reduce((s, p) => s + p.todo, 0);
  let scale = 1, calibrated = false; // this machine's speed vs the reference costs
  const est = (p, n = p.todo) => (BONUS_COST[p.name] * n * scale) / workers;
  console.log(`Bonus Yards, all modes: ${workers} workers (${cpus().length} logical cores), progress every ${every / 1000}s`);
  for (const p of plan) console.log(`  ${p.name.padEnd(8)} have ${p.have}, adding ${p.todo}`);
  console.log(`  rough total before calibration: ${fmtTime(plan.reduce((s, p) => s + est(p), 0))}`);
  console.log('Ctrl+C is safe: rerun the same command to continue.\n');
  const results = [];
  let doneBoards = 0;
  for (let i = 0; i < plan.length; i++) {
    const p = plan[i];
    const label = `[${i + 1}/${plan.length} ${p.name}]`;
    const tick = (st) => {
      const pr = st.progress();
      const later = plan.slice(i + 1).reduce((s, q) => s + est(q), 0);
      const pct = totalTodo ? ((doneBoards + pr.got) / totalTodo) * 100 : 100;
      const r = pr.rough || !calibrated ? ' (rough)' : '';
      console.log(`${label} ${pr.got}/${pr.total} kept, ${st.tried} tried  ·  overall ${pct.toFixed(1)}%  ·  ${pr.recent.toFixed(1)}/min recent  ·  elapsed ${fmtTime(pr.el)} (total ${fmtTime((Date.now() - T0) / 1000)})  ·  stage ETA ${fmtTime(pr.eta)}${pr.rough ? ' (rough)' : ''}  ·  all done in ~${fmtTime(pr.eta + later)}${r}`);
      if (pr.slow) console.log(`${' '.repeat(label.length)} still hunting: ${pr.slow}`);
    };
    const st = await runBonus(p.name, workers, { out: p.out, count: BONUS[p.name].count, label, tick, every });
    results.push(st);
    doneBoards += p.todo;
    // Rescale the remaining stages' estimates from what this machine actually did (skip tiny stages).
    if (st.added >= 20 && st.secs > 2) {
      const done = results.filter((x) => x.added >= 20 && x.secs > 2);
      scale = done.reduce((s, x) => s + x.secs * workers, 0) / done.reduce((s, x) => s + BONUS_COST[x.name] * x.added, 0);
      calibrated = true;
      const later = plan.slice(i + 1).reduce((s, q) => s + est(q), 0);
      if (i + 1 < plan.length) console.log(`  → remaining stages estimated at ~${fmtTime(later)} on this machine\n`);
    }
  }
  const total = (Date.now() - T0) / 1000;
  console.log('\nVerifying...');
  let bad = false;
  const verified = {};
  for (const p of plan) {
    const r = spawnSync(process.execPath, [resolve(here, 'verify.mjs'), p.out], { encoding: 'utf8' });
    verified[p.name] = r.status === 0;
    if (r.status !== 0) { bad = true; process.stdout.write(r.stdout + r.stderr); }
  }
  console.log('\nTiming summary');
  console.log('  stage      boards   added    tried     time   boards/min  verify');
  for (const st of results) {
    const rate = st.secs ? (st.added / (st.secs / 60)).toFixed(1) : '-';
    console.log(`  ${st.name.padEnd(9)} ${String(st.have + st.added).padStart(6)} ${String(st.added).padStart(7)} ${String(st.tried).padStart(8)} ${fmtTime(st.secs).padStart(8)} ${String(rate).padStart(12)}  ${verified[st.name] ? 'ok' : 'FAIL'}`);
  }
  console.log(`  total: ${fmtTime(total)} with ${workers} workers on ${cpus()[0]?.model?.trim() || 'this CPU'} (${cpus().length} logical cores), Node ${process.version}`);
  console.log(bad ? '\nVerify FAILED; do not commit.' : '\nAll verified. Commit the bonus-*.json files.');
  process.exit(bad ? 1 : 0);
}

// --bench: fixed work (the first 60 Hard bonus boards, written to a temp file), same on any machine.
async function runBench(workers) {
  const out = resolve(tmpdir(), `corgidoku-bench-${process.pid}.json`);
  console.log(`Benchmark: 60 Hard bonus boards from scratch, ${workers} workers, ${cpus()[0]?.model?.trim()} (${cpus().length} logical cores), Node ${process.version}`);
  const st = await runBonus('hard', workers, { out, count: 60, label: 'bench' });
  try { unlinkSync(out); } catch {}
  console.log(`\nBenchmark: ${fmtTime(st.secs)} (${st.secs.toFixed(1)}s), ${st.tried} boards tried. Lower is faster.`);
  process.exit(0);
}

// ---- Wild Week (v1.31) ----
// One answer, several yard maps grown around it. A set is kept only if no smaller set of its maps
// pins the answer down (so you have to learn from every map), all the maps together have exactly one
// answer, and gradeWild (which solves seeing one map at a time) lands in the tier's window.
// Each bucket collects a pool, sorts it by steps and picks evenly, so the week ramps up Mon -> Sun.
const WILD_TIERS = {
  cozy: { maps: 2, max: 4, size: () => 8, lv: [3, 4], st: { 8: [14, 24] }, sw: 2, per: 0 },
  hard: { maps: 3, max: 5, size: (d) => (d < 3 ? 9 : 10), lv: [4, 5], st: { 9: [20, 34], 10: [22, 36] }, sw: 3, per: 2 },
  extreme: { maps: 4, max: 5, size: () => 10, lv: [4, 5], st: { 10: [26, 40] }, sw: 4, per: 3 },
};
const subsets = (m) => { const out = []; for (let mask = 1; mask < (1 << m) - 1; mask++) out.push([...Array(m).keys()].filter((i) => (mask >> i) & 1)); return out; };
function wildCandidate(n, t, rand) {
  const cols = randomSolution(n, rand);
  const maps = Array.from({ length: t.maps }, () => growRegions(n, cols, rand));
  // Every smaller set of maps must still have 2+ answers (cheap checks first: single maps).
  if (subsets(t.maps).sort((a, b) => a.length - b.length).some((sub) => solveMulti(n, sub.map((i) => maps[i]), 2) < 2)) return null;
  if (solveMulti(n, maps, 2) !== 1) return null;
  const g = gradeWild(n, maps, t.max), [lo, hi] = t.st[n];
  if (!g.solved || g.level < t.lv[0] || g.level > t.lv[1] || g.steps < lo || g.steps > hi || g.switches < t.sw || g.per.some((x) => x < t.per)) return null;
  return { n, cols, maps, g };
}
function runWild() {
  const start = arg('start', '2026-11-23'), days = Number(arg('days', 7)), seed = Number(arg('seed', 1123));
  const out = resolve(here, '..', arg('out', 'wild.json'));
  const rand = rng(seed);
  // No Wild map repeats a board from any other file (turned and mirrored copies count too).
  const seen = new Set();
  for (const f of ['puzzles.json', 'puzzles-hard.json', 'puzzles-extreme.json', 'puzzles-kids.json', 'bonus-cozy.json', 'bonus-hard.json', 'bonus-extreme.json', 'bonus-kids.json']) {
    const p = resolve(here, '..', f);
    if (!existsSync(p)) continue;
    const d = JSON.parse(readFileSync(p, 'utf8'));
    for (const b of [...(d.daily || []), ...(d.campaign || []), ...(d.bonus || [])]) seen.add(canonicalKey(b.n, b.r));
  }
  const dates = [...Array(days).keys()].map((d) => addDays(start, d));
  const result = dates.map((date) => ({ date }));
  const t0 = Date.now();
  for (const [tier, t] of Object.entries(WILD_TIERS)) {
    // Buckets by size: the days that use each size, in order.
    const bySize = {};
    dates.forEach((_, d) => (bySize[t.size(d)] ||= []).push(d));
    for (const [n, ds] of Object.entries(bySize).map(([k, v]) => [Number(k), v])) {
      const want = ds.length * 6, pool = [];
      let tried = 0;
      while (pool.length < want) {
        tried++;
        const c = wildCandidate(n, t, rand);
        if (!c) continue;
        // Letters shuffled per map, so no color goes with a row and the same color in two maps means nothing.
        const r = c.maps.map((reg) => {
          const p = [...Array(n).keys()];
          for (let i = n - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [p[i], p[j]] = [p[j], p[i]]; }
          return reg.map((k) => String.fromCharCode(97 + p[k])).join('');
        });
        const keys = r.map((x) => canonicalKey(n, x));
        if (keys.some((k) => seen.has(k)) || new Set(keys).size < keys.length) continue;
        keys.forEach((k) => seen.add(k));
        pool.push({ n, s: c.cols.join(''), r, lv: c.g.level, st: c.g.steps, sw: c.g.switches, per: c.g.per });
      }
      // Ramp by steps across the whole week: day d of 7 aims at its share of this size's step window
      // (Hard's 9x9 days take the low part of 20-34, its 10x10 days the high part of 22-36).
      const [lo, hi] = t.st[n];
      for (const d of ds) {
        const aim = lo + ((hi - lo) * d) / Math.max(1, days - 1);
        const k = pool.reduce((b, p, i) => (Math.abs(p.st - aim) < Math.abs(pool[b].st - aim) ? i : b), 0);
        result[d][tier] = pool.splice(k, 1)[0];
      }
      console.log(`${tier} ${n}x${n}: ${pool.length} kept of ${tried} tried; steps ${ds.map((d) => result[d][tier].st).join(' ')}`);
    }
  }
  const file = { version: 1, generatedAt: new Date().toISOString(), seed, start, end: dates.at(-1), days: result };
  writeFileSync(out, JSON.stringify(file, null, 0).replace(/\{"date"/g, '\n{"date"') + '\n');
  console.log(`wrote ${out} (${days} days) in ${((Date.now() - t0) / 1000).toFixed(1)}s`);
  process.exit(0);
}

// ---- Zoomies Week (v1.63, claude/corgidoku-zoomies-week.md) ----
// Each day and mode: a run of 3 laps (boards) raced on one clock. Lap sizes and grades by mode, day d = 0
// (Mon) .. 6 (Sun). Each lap's bucket collects a pool (4 boards per day it serves), sorts it by steps and
// picks each day's board at its share of the week (Mon shortest, Sun longest), like Wild Week.
// Extreme tiers use the X-tier chain score, here allowing 8x8 (about 3% of fresh 8x8 boards need a what-if).
const zoomTier = (p) => (p.lv !== 6 ? null : chainScore(p) <= 2 ? 'X1' : chainScore(p) <= 5 ? 'X2' : chainScore(p) <= 11 ? 'X3' : 'X4');
const ZOOM_LAPS = {
  cozy: [() => ({ n: 6, k: 'E', ok: (p) => p.lv <= 2 }), () => ({ n: 7, k: 'EM', ok: (p) => p.lv <= 4 }), () => ({ n: 8, k: 'M', ok: (p) => p.lv >= 3 && p.lv <= 4 })],
  hard: [() => ({ n: 8, k: 'L4', ok: (p) => p.lv === 4 }), () => ({ n: 9, k: 'L45', ok: (p) => p.lv === 4 || p.lv === 5 }), (d) => ({ n: d < 3 ? 9 : 10, k: 'L5', ok: (p) => p.lv === 5 })],
  extreme: [() => ({ n: 8, k: 'X1', ok: (p) => zoomTier(p) === 'X1' }), () => ({ n: 9, k: 'X2', ok: (p) => zoomTier(p) === 'X2' }), (d) => ({ n: 10, k: d < 3 ? 'X2' : 'X3', ok: (p) => zoomTier(p) === (d < 3 ? 'X2' : 'X3') })],
};
const POOL_PER_DAY = 4;
function collect(workers, seed, maxLevel, buckets, seen) {
  // buckets: [{ key, n, ok, want, pool }]. Fills every pool; a board goes to the first bucket that takes it.
  return new Promise((done) => {
    const sizes = () => [...new Set(buckets.filter((b) => b.pool.length < b.want).map((b) => b.n))];
    let tried = 0;
    const t0 = Date.now();
    runWorkers(workers, seed, sizes(), maxLevel, (p, setSizes) => {
      tried++;
      const b = buckets.find((x) => x.n === p.n && x.pool.length < x.want && x.ok(p));
      if (!b) return false;
      const ck = canonicalKey(p.n, p.r);
      if (seen.has(ck)) return false;
      seen.add(ck);
      b.pool.push(p);
      if (tried % 200 === 0 || b.pool.length === b.want) console.log(`  ${((Date.now() - t0) / 1000).toFixed(0)}s  ` + buckets.map((x) => `${x.key} ${x.pool.length}/${x.want}`).join('  '));
      const s = sizes();
      setSizes(s);
      return s.length === 0;
    }, () => done(tried));
  });
}
async function runZoom() {
  const start = arg('start', '2026-12-14'), days = Number(arg('days', 7)), seed = Number(arg('seed', 1214));
  const workers = Number(arg('workers', cpus().length));
  const out = resolve(here, '..', arg('out', 'zoomies.json'));
  // No board repeats one in any other file (puzzles, bonus pools, Wild maps, lesson boards), turned or mirrored.
  const seen = new Set();
  for (const f of [...ALL_FILES, 'wild.json', 'lessons.json']) {
    const p = resolve(here, '..', f);
    if (!existsSync(p)) continue;
    const d = JSON.parse(readFileSync(p, 'utf8'));
    for (const b of [...(d.daily || []), ...(d.campaign || []), ...(d.bonus || []), ...(d.boards || [])]) if (b?.n && typeof b.r === 'string') seen.add(canonicalKey(b.n, b.r));
    for (const day of d.days || []) for (const t of ['cozy', 'hard', 'extreme']) for (const m of day[t]?.r || []) seen.add(canonicalKey(day[t].n, m));
  }
  const dates = [...Array(days).keys()].map((d) => addDays(start, d));
  const result = dates.map((date) => ({ date, cozy: [], hard: [], extreme: [] }));
  // One bucket per (mode, lap, size, grade), with the days it serves.
  const buckets = new Map();
  for (const [md, laps] of Object.entries(ZOOM_LAPS)) laps.forEach((spec, lap) => dates.forEach((_, d) => {
    const s = spec(d), key = `${md}:${lap + 1}:${s.n}:${s.k}`;
    if (!buckets.has(key)) buckets.set(key, { key, md, lap, n: s.n, ok: s.ok, days: [], pool: [], want: 0 });
    const b = buckets.get(key);
    b.days.push(d); b.want += POOL_PER_DAY;
  }));
  const t0 = Date.now();
  const all = [...buckets.values()];
  console.log(`Zoomies Week ${start}..${dates.at(-1)}: ${all.length} buckets, ${workers} workers`);
  // Levels 1-5 first (Cozy and Hard), then what-ifs (Extreme): the grader only reaches level 6 when it must.
  const triedA = await collect(workers, seed, 5, all.filter((b) => b.md !== 'extreme'), seen);
  const triedB = await collect(workers, seed + 1, 6, all.filter((b) => b.md === 'extreme'), seen);
  for (const b of all) {
    const pool = b.pool.sort((x, y) => x.st - y.st || chainScore(x) - chainScore(y) || x.r.localeCompare(y.r));
    const used = new Set();
    for (const d of b.days) {
      const want = Math.round((0.1 + (0.8 * d) / Math.max(1, days - 1)) * (pool.length - 1));
      let k = -1;
      for (let off = 0; k < 0 && off < pool.length; off++) for (const i of [want + off, want - off]) if (k < 0 && i >= 0 && i < pool.length && !used.has(i)) k = i;
      used.add(k);
      const { g, ...p } = pool[k];
      result[d][b.md][b.lap] = p;
    }
    console.log(`${b.key}: steps ${b.days.map((d) => result[d][b.md][b.lap].st).join(' ')}`);
  }
  const file = { version: 1, generatedAt: new Date().toISOString(), seed, start, end: dates.at(-1), days: result };
  writeFileSync(out, JSON.stringify(file).replace(/\{"date"/g, '\n{"date"') + '\n');
  console.log(`wrote ${out} (${days} days, ${triedA + triedB} boards tried) in ${((Date.now() - t0) / 1000).toFixed(1)}s`);
  process.exit(0);
}

function main() {
  if (process.argv.includes('--zoom')) return runZoom();
  if (process.argv.includes('--wild')) return runWild();
  const bonusWorkers = Number(arg('workers', cpus().length));
  if (process.argv.includes('--bench')) return runBench(bonusWorkers);
  if (arg('bonus') === 'all') return runAllBonus(bonusWorkers);
  if (arg('bonus')) return runBonus(arg('bonus'), bonusWorkers, { tick: (st) => { const pr = st.progress(); console.log(`${pr.got}/${pr.total} kept, ${st.tried} tried  ·  ${pr.recent.toFixed(1)}/min  ·  elapsed ${fmtTime(pr.el)}  ·  ETA ${fmtTime(pr.eta)}${pr.rough ? ' (rough)' : ''}`); }, every: Number(arg('every', 30)) * 1000 }).then(() => process.exit(0));
  const mode = MODES[arg('mode', 'cozy')];
  const out = resolve(here, '..', arg('out', mode.out));
  const seed = Number(arg('seed', 1));
  const workers = Number(arg('workers', Math.max(1, cpus().length - 1)));
  const poolSizes = arg('pool-sizes');

  const maxLevel = mode.maxLevel ?? 5;
  if (poolSizes) return runPool(poolSizes.split(',').map(Number), Number(arg('pool-count', 200)), resolve(here, '..', arg('pool-out', 'tools/pool.json')), workers, seed, arg('pool-grade', 'medium'), maxLevel);

  const start = arg('start', '2026-11-06');
  const days = Number(arg('days', 730));
  const campaignLen = Number(arg('campaign', mode.campaign));
  const pool = arg('pool') ? JSON.parse(readFileSync(resolve(arg('pool')), 'utf8')).puzzles : [];

  // Count what each bucket needs.
  const dates = [...Array(days).keys()].map((d) => addDays(start, d));
  const slots = dates.map((date) => ({ date, opts: mode.want(date) }));
  // With a heavy pool, every other Sunday (outside recovery week) becomes a big board.
  let poolIdx = 0;
  if (pool.length) {
    let sunday = 0;
    for (const s of slots) {
      if (new Date(s.date + 'T00:00:00Z').getUTCDay() === 0 && s.date > '2026-11-17' && sunday++ % 2 === 1 && poolIdx < pool.length) s.fixed = pool[poolIdx++];
    }
  }
  const camp = [];
  for (const [count, n, grades] of mode.plan) for (let i = 0; i < count && camp.length < campaignLen; i++) camp.push({ n, grades });

  const buckets = new Map(); // "n:grade" -> array
  const need = new Map();
  const bump = (n, g, k = 1) => need.set(`${n}:${g}`, (need.get(`${n}:${g}`) || 0) + k);
  // Ask for every option a slot accepts so either can fill it; leftovers are discarded.
  for (const s of slots) if (!s.fixed) for (const [n, g] of s.opts) bump(n, g, 1 / s.opts.length);
  for (const c of camp) for (const g of c.grades) bump(c.n, g, 1 / c.grades.length);
  for (const [k, v] of need) need.set(k, Math.ceil(v * 1.5) + 5);

  const seen = new Set(pool.map((p) => canonicalKey(p.n, p.r)));
  for (const f of mode.avoid || []) {
    const d = JSON.parse(readFileSync(resolve(here, '..', f), 'utf8'));
    for (const p of [...d.daily, ...d.campaign]) seen.add(canonicalKey(p.n, p.r));
  }
  const sizesNeeded = () => [...new Set([...need].filter(([k, v]) => (buckets.get(k)?.length || 0) < v).map(([k]) => Number(k.split(':')[0])))];
  console.log('Need:', Object.fromEntries(need));
  const t0 = Date.now();

  let got = 0;
  const total = [...need.values()].reduce((a, b) => a + b, 0);
  runWorkers(workers, seed, sizesNeeded(), maxLevel, (p, setSizes) => {
    const key = mode.key(p);
    if (!need.has(key) || (buckets.get(key)?.length || 0) >= need.get(key)) return false;
    const ck = canonicalKey(p.n, p.r);
    if (seen.has(ck)) return false;
    seen.add(ck);
    if (!buckets.has(key)) buckets.set(key, []);
    buckets.get(key).push(p);
    if (++got % 50 === 0) console.log(`${got}/${total}  ${((Date.now() - t0) / 1000).toFixed(0)}s  ` + [...need].map(([k, v]) => `${k} ${buckets.get(k)?.length || 0}/${v}`).join('  '));
    const sizes = sizesNeeded();
    setSizes(sizes);
    return sizes.length === 0;
  }, () => {
    // Fill slots.
    // Pick from whichever accepted bucket has the most left, filling single-option slots first.
    const take = (opts) => {
      const b = opts.map(([n, g]) => buckets.get(`${n}:${g}`) || []).sort((x, y) => y.length - x.length)[0];
      if (!b.length) throw new Error('ran out for ' + JSON.stringify(opts));
      return b.shift();
    };
    const campOpts = camp.map((c) => c.grades.map((g) => [c.n, g]));
    const order = [...slots.keys()].sort((a, b) => (slots[a].opts.length - slots[b].opts.length));
    const filled = [];
    const campaign = [];
    campOpts.forEach((o, i) => { if (o.length === 1) campaign[i] = { ...take(o), _i: i }; });
    for (const i of order) filled[i] = slots[i].fixed || take(slots[i].opts);
    campOpts.forEach((o, i) => { if (o.length > 1) campaign[i] = { ...take(o), _i: i }; });
    const daily = slots.map((s, i) => ({ date: s.date, ...filled[i] }));
    // Within each size block, order campaign by steps so it ramps.
    let i = 0;
    for (const [count] of mode.plan) {
      const block = campaign.slice(i, i + count).sort(mode.order || ((a, b) => a.lv - b.lv || a.st - b.st));
      campaign.splice(i, block.length, ...block);
      i += count;
    }
    const result = {
      version: 1,
      generatedAt: new Date().toISOString(),
      seed,
      daily,
      campaign: campaign.map(({ _i, ...p }, k) => ({ id: k + 1, ...p })),
    };
    writeFileSync(out, JSON.stringify(result));
    console.log(`Wrote ${daily.length} daily + ${campaign.length} campaign puzzles to ${out} in ${((Date.now() - t0) / 1000).toFixed(1)}s`);
  });
}

function runPool(sizes, count, out, workers, seed, minGrade, maxLevel) {
  const rank = { easy: 0, medium: 1, hard: 2, extreme: 3 };
  const existing = existsSync(out) ? JSON.parse(readFileSync(out, 'utf8')).puzzles : [];
  const seen = new Set(existing.map((p) => canonicalKey(p.n, p.r)));
  const puzzles = existing.slice();
  const t0 = Date.now();
  console.log(`Pool: ${sizes.join(',')}x, target ${count}, ${workers} workers, starting with ${existing.length}`);
  const save = () => writeFileSync(out, JSON.stringify({ version: 1, sizes, puzzles }));
  runWorkers(workers, seed + existing.length * 7919, sizes, maxLevel, (p) => {
    const ck = canonicalKey(p.n, p.r);
    if (seen.has(ck) || rank[p.g] < rank[minGrade]) return false; // big easy boards are dull
    seen.add(ck);
    puzzles.push(p);
    if (puzzles.length % 10 === 0) {
      save();
      const rate = (puzzles.length - existing.length) / ((Date.now() - t0) / 60000);
      console.log(`${puzzles.length}/${count}  (${rate.toFixed(1)} per minute)`);
    }
    return puzzles.length >= count;
  }, () => { save(); console.log(`Saved ${puzzles.length} to ${out}`); });
}

function runWorkers(count, seed, sizes, maxLevel, onPuzzle, onDone) {
  const pool = [];
  let finished = false;
  const setSizes = (s) => pool.forEach((w) => w.postMessage({ sizes: s }));
  for (let i = 0; i < count; i++) {
    const w = new Worker(fileURLToPath(import.meta.url), { workerData: { seed: seed * 1000 + i, sizes, maxLevel } });
    w.on('message', (p) => {
      if (finished) return;
      if (onPuzzle(p, setSizes)) {
        finished = true;
        pool.forEach((x) => x.terminate());
        onDone();
      }
    });
    w.on('error', (e) => { console.error(e); process.exit(1); });
    pool.push(w);
  }
}

if (isMainThread) main();
