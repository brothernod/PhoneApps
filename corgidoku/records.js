// Corgidoku Records (v1.57, leaderboard plan push 2: claude/corgidoku-leaderboard-plan.md).
// Pure functions over db.log (see stats.js), no DOM, no storage: node tools/records.test.mjs
//
// Jonathan's calls (2026-12-08):
//   - Clean streaks are dailies only, solved on their date (v1.58).
//   - Kids have no Chill Records; Cozy shows no times (streak and Climb passes, ghost faster/slower);
//     Hard shows times (v1.58, in ui/records-me.js).
//   - Relaxed solves count everywhere (mistakes are still logged, so clean streaks stay honest).
//   - Backfilled solves (bf: 1, from before v1.53) count for times only (fastest, pace, Climb laps),
//     marked "before stats"; never for streaks or paw stats.
//   - Re-climbs (rc: 1) are a new pass of the Climb. Passes are compared like lap times every 5 holds
//     (a ghost race), in Records and on the win sheet.
//   - Paw numbers look at No corgi paws only (v1.72, Jonathan): Maybe paws (pwb, pxb, prb) are left out.
//   - Fastest times are per board size within a mode.

import { isPic } from './pictures.js';
import { pounceStats } from './pounce.js';

export const LAP = 5; // Climb laps: holds 5, 10, 15...
export const CLIMB_OF = { chill: 'kc', cozy: 'c', hard: 'hc', extreme: 'xc' };
const ver = (v) => { const [a, b] = String(v || '0').split('.').map(Number); return (a || 0) * 1000 + (b || 0); };

// No Sniff at all. A backfilled solve can't tell, so it passes (and is marked where shown).
export const sniffFree = (e) => !!e.bf || (!(e.sl | 0) && !(e.sa | 0));
// Clean = no mistakes, no Sniff looks or answers, and the stats were recorded (not backfilled).
export const isClean = (e) => !e.bf && !(e.m | 0) && !(e.sl | 0) && !(e.sa | 0);
// Picture boards (pictures.js) are left out of every number here and on the family board (Jonathan, 2026-12-22).
const ofMode = (log, md) => (log || []).filter((e) => e && e.md === md && !isPic(e.id));

// Clean streaks: the current and best run of clean dailies, in the order they were logged. Only a daily
// solved on its own date counts (k 'daily', Jonathan v1.58); past days, Climb holds, Bonus Yards and Wild
// neither extend nor break it. Backfilled entries are skipped, so streaks start at v1.53.
export function streaks(log, md) {
  let cur = 0, best = 0, n = 0;
  for (const e of ofMode(log, md)) {
    if (e.bf || e.k !== 'daily') continue;
    n++;
    if (isClean(e)) { cur++; if (cur > best) best = cur; } else cur = 0;
  }
  return { cur, best, n };
}

// Fastest ever per board size: dailies and past days only (not the Climb, Bonus Yards or Wild), and no
// Sniff. Mistakes are allowed (shown as a badge). Ties go to the earlier solve. Sorted by size.
export function fastest(log, md) {
  const by = {};
  for (const e of ofMode(log, md)) {
    if ((e.k !== 'daily' && e.k !== 'past') || !(e.t > 0) || !e.n || !sniffFree(e)) continue;
    if (!by[e.n] || e.t < by[e.n].t) by[e.n] = e;
  }
  return Object.keys(by).map(Number).sort((a, b) => a - b).map((n) => ({ n, e: by[n] }));
}

// Pace per logic step: seconds ÷ the grader's steps, so easy and hard boards compare fairly. Every kind
// but Wild (its steps count differently) and Zoomies runs (spin-outs, 3 boards on one clock), no Sniff. best = the fastest pace; typical = the median of
// the last 10 qualifying solves.
export const paceOf = (e) => e.t / e.st;
export function pace(log, md) {
  const ok = ofMode(log, md).filter((e) => e.k !== 'wild' && e.k !== 'zoom' && e.t > 0 && e.st > 0 && sniffFree(e));
  if (!ok.length) return { best: null, typical: null, count: 0 };
  let best = ok[0];
  for (const e of ok) if (paceOf(e) < paceOf(best)) best = e;
  const last = ok.slice(-10).map(paceOf).sort((a, b) => a - b), h = last.length >> 1;
  const typical = last.length % 2 ? last[h] : (last[h - 1] + last[h]) / 2;
  return { best, typical, count: ok.length };
}

// Climb passes. A hold's first entry is pass 1; each re-climb entry of it (after Restart Climb) is the
// next pass. Per pass: the holds solved, the highest, and the lap times (the total game-clock time of
// holds 1..5k), null when any hold in that stretch has no time. A lap that uses a backfilled time is
// marked bf (that time is the best of any replays). diff = this pass minus the pass before (negative =
// ahead of the ghost).
export function climbPasses(log, pre) {
  const seen = {}, passes = [];
  for (const e of log || []) {
    const [p, key] = String(e?.id).split(':');
    if (p !== pre || e.k !== 'climb') continue;
    const hold = Number(key);
    if (!(hold > 0)) continue;
    const k = (seen[hold] = (seen[hold] || 0) + 1);
    (passes[k - 1] ||= { pass: k, holds: {} }).holds[hold] = e;
  }
  for (const ps of passes) {
    const hs = Object.keys(ps.holds).map(Number);
    ps.count = hs.length;
    ps.top = Math.max(...hs);
    ps.laps = [];
    let cum = 0, bf = false, ok = true;
    for (let h = 1; h <= ps.top; h++) {
      const e = ps.holds[h];
      if (ok && e && e.t > 0) { cum += e.t; bf ||= !!e.bf; } else ok = false;
      if (h % LAP === 0) ps.laps.push({ hold: h, t: ok ? cum : null, bf: ok && bf });
    }
  }
  for (let i = 1; i < passes.length; i++) {
    for (const lap of passes[i].laps) {
      const g = passes[i - 1].laps.find((x) => x.hold === lap.hold);
      if (lap.t != null && g?.t != null) lap.diff = lap.t - g.t;
    }
  }
  return passes;
}

// The ghost line for the win sheet: the entry just logged is a re-climb (pass 2+) of a hold that ends a
// lap, and both this pass and the one before have a time for the whole lap. Returns null otherwise.
export function ghostLap(log, e) {
  if (!e || e.k !== 'climb') return null;
  const [pre, key] = String(e.id).split(':'), hold = Number(key);
  if (hold % LAP) return null;
  const passes = climbPasses(log, pre);
  const ps = passes.find((p) => p.holds[hold] === e);
  if (!ps || ps.pass < 2) return null;
  const lap = ps.laps.find((x) => x.hold === hold), prev = passes[ps.pass - 2].laps.find((x) => x.hold === hold);
  if (lap?.t == null || prev?.t == null) return null;
  return { hold, pass: ps.pass, now: lap.t, then: prev.t, diff: lap.t - prev.t, bf: lap.bf || prev.bf };
}

// The unranked personal stats (play style): from solves with full counters only (not backfilled, not
// started before v1.53), and not Zoomies runs (a spin-out clears the board, so their counters don't compare). Paw numbers
// leave Maybe paws out (v1.72): placed = pw - pwb (pwb is logged from v1.57, so older entries use pw), wrong =
// pwx - pxb, taken back = pwr - prb (prb is logged from v1.72, so older entries use pwr). Accuracy = 1 -
// wrong / placed, split by the Auto paws setting.
export function playStats(log, md) {
  const es = ofMode(log, md).filter((e) => !e.bf && !e.ps && e.k !== 'zoom');
  const sum = (arr, f) => arr.reduce((a, e) => a + (Number(f(e)) || 0), 0);
  const corgis = sum(es, (e) => e.n);
  const placed = (e) => e.pw - (ver(e.v) >= 1057 ? e.pwb | 0 : 0), wrong = (e) => e.pwx - e.pxb;
  const acc = (arr) => {
    const pw = sum(arr, placed), wx = sum(arr, wrong);
    return { solves: arr.length, paws: pw, wrong: wx, pct: pw > 0 ? Math.max(0, 1 - wx / pw) : null };
  };
  const per = (k) => (es.length ? sum(es, (e) => e[k]) / es.length : null);
  return {
    solves: es.length,
    corgis,
    tapsPerCorgi: corgis ? sum(es, (e) => e.tp) / corgis : null,
    pawsPerCorgi: corgis ? sum(es, placed) / corgis : null,
    wrongPerSolve: es.length ? sum(es, wrong) / es.length : null,
    backPerSolve: es.length ? sum(es, (e) => e.pwr - (e.prb | 0)) / es.length : null,
    undosPerSolve: per('un'),
    cleanPct: es.length ? es.filter(isClean).length / es.length : null,
    sniffFreePct: es.length ? es.filter(sniffFree).length / es.length : null,
    auto: acc(es.filter((e) => e.ap)),
    manual: acc(es.filter((e) => !e.ap)),
  };
}

// Everything the Records screen shows for one mode.
export function recordsFor(log, md) {
  return { md, streak: streaks(log, md), fastest: fastest(log, md), pace: pace(log, md), climb: climbPasses(log, CLIMB_OF[md]), play: playStats(log, md),
    pounce: md === 'extreme' ? pounceStats(ofMode(log, md)) : null, // v1.76
    total: ofMode(log, md).length };
}
