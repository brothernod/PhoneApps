// Corgidoku solve log (v1.53, leaderboard plan push 1: claude/corgidoku-leaderboard-plan.md).
// Pure functions only (no DOM, no storage) so node can test them: node tools/stats.test.mjs
//
// Every player db gets:
//   db.uid  16 hex chars, made once. The player's identity on the shared board later (push 3).
//   db.log  one entry per first solve of a puzzle (short keys, see solveEntry). Replays aren't logged.
// A puzzle's progress carries lg: 1 once its solve is logged, so Start over and Snack break (which keep
// progress) can never log it twice. Restart Climb deletes progress, so a re-climbed hold logs again,
// marked rc: 1 because its id is already in the log (Jonathan, 2026-12-08).
// The counters (ct) live in the puzzle's progress and are never reset by Start over or Snack break.

export const LOG_V = 1;
const PAW = 1;
const isPaw = (v) => v === PAW || v >= 5; // No corgi (1) or Maybe (5; 6-8 were brainstorm colors before v1.72)
const kindOf = (v) => (v === PAW ? 1 : v >= 5 ? 2 : 0); // 0 = no hand paw

export function makeUid() {
  const b = new Uint8Array(8);
  if (globalThis.crypto?.getRandomValues) globalThis.crypto.getRandomValues(b);
  else for (let i = 0; i < 8; i++) b[i] = Math.floor(Math.random() * 256);
  return [...b].map((x) => x.toString(16).padStart(2, '0')).join('');
}

// db.uid and db.log, additive. Never replaces an existing uid.
export function logDefaults(db) {
  if (typeof db.uid !== 'string' || !/^[0-9a-f]{16}$/.test(db.uid)) db.uid = makeUid();
  if (!Array.isArray(db.log)) db.log = [];
}

// Per-puzzle counters, kept in progress[pid].ct.
//   tp  board gestures (each tap, each paw drag; a double-tap is 2)
//   cp  corgis placed on their right spot (wrong ones are mistakes)
//   pw  hand paws placed, No corgi and Maybe (v1.72: dragging one kind over the other takes one back and places one)
//   pwx hand paws placed on a corgi's answer spot, any color, counted when placed even if removed later
//   pxb how many of pwx were Maybe paws (brainstorm colors before v1.72)
//   pwb how many of pw were Maybe paws (v1.57, so No corgi accuracy has its own denominator)
//   pwr hand paws taken back (tapped off, drag-erased, Clear paws, swatch double-tap, Undo)
//   prb how many of pwr were Maybe paws (v1.72, so Records can leave Maybe out)
//   un  Undos that changed the board
//   sa  Sniff answers shown (once per step; sl, the looks, is progress.hints)
export const COUNTERS = ['tp', 'cp', 'pw', 'pwx', 'pxb', 'pwb', 'pwr', 'prb', 'un', 'sa'];
export const newCounts = (saved) => Object.fromEntries(COUNTERS.map((k) => [k, Number(saved?.[k]) || 0]));

// Count the hand-paw changes between two boards. sign -1 takes a change back (a double-tap's first tap).
// adds false counts only removals (Undo, Clear paws: a paw an Undo brings back wasn't placed by hand).
// Sniff taking off wrong paws, Start over and Snack break don't call this: the player didn't take them back.
export function pawDiff(ct, before, after, sol, n, { sign = 1, adds = true } = {}) {
  for (let i = 0; i < after.length; i++) {
    const a = Number(before[i]), b = Number(after[i]);
    if (kindOf(a) === kindOf(b)) continue;
    if (isPaw(b) && adds) {
      ct.pw += sign;
      if (b >= 5) ct.pwb += sign;
      if (sol[Math.floor(i / n)] === i % n) { ct.pwx += sign; if (b >= 5) ct.pxb += sign; }
    }
    if (isPaw(a)) { ct.pwr += sign; if (a >= 5) ct.prb += sign; }
  }
  return ct;
}

// The tap-off grace (v1.55, Jonathan): tapping off a hand paw within TAPOFF_GRACE_MS of putting it down
// (by a tap or a swipe) cancels it as if it was never placed: no pw, pwx, pxb, and no pwr. It covers misclicks
// and crooked finger drags. An Undo gets the same grace (v1.56): each paw it takes off that was put down in
// the last 2 s is cancelled, the rest count as taken back. Clear paws and the swatch clear get no grace.
// recent = { cell: { at, v } }, the hand paws placed lately (notePaws keeps it).
export const TAPOFF_GRACE_MS = 2000;
export function notePaws(recent, before, after, now) {
  for (let i = 0; i < after.length; i++) if (kindOf(Number(before[i])) !== kindOf(Number(after[i])) && isPaw(Number(after[i]))) recent[i] = { at: now, v: Number(after[i]) };
  return recent;
}
// Returns true if the grace applied (the caller then skips counting the tap).
export function tapOffGrace(ct, recent, i, sol, n, now) {
  const r = recent?.[i];
  if (!r) return false;
  delete recent[i];
  if (now - r.at > TAPOFF_GRACE_MS) return false;
  ct.pw--;
  if (r.v >= 5) ct.pwb--;
  if (sol[Math.floor(i / n)] === i % n) { ct.pwx--; if (r.v >= 5) ct.pxb--; }
  return true;
}

// Count an Undo's paw removals with the grace (v1.56). before/after = the board around the Undo.
export function undoPaws(ct, recent, before, after, sol, n, now) {
  for (let i = 0; i < after.length; i++) {
    const a = Number(before[i]);
    if (isPaw(a) && kindOf(a) !== kindOf(Number(after[i])) && !tapOffGrace(ct, recent, i, sol, n, now)) { ct.pwr++; if (a >= 5) ct.prb++; }
  }
  return ct;
}

// ---------- what an entry says ----------
const MODE_OF = { kd: 'chill', kc: 'chill', kb: 'chill', d: 'cozy', c: 'cozy', b: 'cozy', hd: 'hard', hc: 'hard', hb: 'hard', xd: 'extreme', xc: 'extreme', xb: 'extreme', w: 'cozy', hw: 'hard', xw: 'extreme', z: 'cozy', hz: 'hard', xz: 'extreme' };
export const modeOfPid = (pid) => MODE_OF[String(pid).split(':')[0]] || null;
// 'daily' (solved on its own date) | 'past' | 'climb' | 'bonus' | 'wild' | 'zoom' (a Zoomies Week run, v1.65)
export function kindOfPid(pid, solvedAt) {
  const [pre, key] = String(pid).split(':'), k = pre.slice(-1);
  return k === 'z' ? 'zoom' : k === 'w' ? 'wild' : k === 'c' ? 'climb' : k === 'b' ? 'bonus' : k === 'd' ? (solvedAt === key ? 'daily' : 'past') : null;
}
const dateOf = (pid) => { const [pre, key] = String(pid).split(':'); return /[dwz]$/.test(pre) ? key : undefined; };
const FIT = ['head', 'neck', 'face', 'scene', 'frame'];
export const fitOf = (worn = {}) => Object.fromEntries(FIT.filter((s) => worn[s] != null).map((s) => [s, worn[s]]));

// One log entry. g: { pid, solvedAt (local date), at (ISO), n, st, elapsed, mistakes, hints, ct,
// autoPaws, relaxed, worn, v, flips, flipsEst, partial, zoom }. Unknown fields are left out.
// A Zoomies run (v1.65, k 'zoom') is one entry for its 3 laps: t = total seconds, n = the last lap's size,
// st = the 3 laps' steps added up, and g.zoom = { tt (total, tenths), sp (each lap, tenths), sh (spin-outs;
// m = sh), ns (the 3 sizes), bal (ballast tenths sat out, 0 when off), cu (v1.70: a catch-up, raced after its
// own day; only set when true) }.
// g.pounce (v1.76, Extreme) = { po, pch, pwa }: every Pounce on the way to this solve as [Maybes, corgis left, off by
// (0 = right), seconds since the offer, game clock], how often the player let go early, and 1 if they had every
// corgi marked and placed them one by one. Each is only written when there's something to say.
export function solveEntry(g) {
  const ct = newCounts(g.ct), e = { id: g.pid, k: kindOfPid(g.pid, g.solvedAt), md: modeOfPid(g.pid) };
  const d = dateOf(g.pid); if (d) e.d = d;
  e.at = g.at; e.n = g.n;
  if (g.st != null) e.st = g.st;
  e.t = Math.round(g.elapsed);
  e.m = g.mistakes | 0;
  e.sl = g.hints | 0; e.sa = ct.sa;
  for (const k of ['tp', 'cp', 'pw', 'pwb', 'un', 'pwx', 'pxb', 'pwr', 'prb']) e[k] = Math.max(0, ct[k]);
  e.ap = g.autoPaws ? 1 : 0; e.rx = g.relaxed ? 1 : 0;
  e.fit = fitOf(g.worn);
  e.v = g.v;
  if (g.flips != null) { e.fl = g.flips; if (g.flipsEst) e.fe = 1; }
  if (g.pounce) { const { po, pch, pwa } = g.pounce; if (po?.length) e.po = po.map((x) => x.slice()); if (pch > 0) e.pch = pch; if (pwa) e.pwa = 1; }
  if (g.partial) e.ps = 1; // started before v1.53: the counters missed the moves made before the update
  if (g.zoom) { const z = g.zoom; e.tt = z.tt; e.sp = z.sp; e.sh = z.sh; e.m = z.sh; e.ns = z.ns; e.bal = z.bal || 0; if (z.cu) e.cu = 1; }
  return e;
}

// Log a solve if this puzzle's progress hasn't logged one. Returns the entry, or null (already logged).
// prog = the puzzle's progress as it will be saved (lg is set on it here).
export function logSolve(db, prog, g) {
  logDefaults(db);
  if (prog.lg) return null;
  const e = solveEntry(g);
  if (db.log.some((x) => x.id === e.id)) e.rc = 1; // a re-climb (or a bonus yard whose board changed)
  db.log.push(e);
  prog.lg = 1;
  return e;
}

// ---------- backfill (first launch of v1.53, and safe on every launch) ----------
// One entry per puzzle solved before the update, from what the save holds: id, kind, mode, date, the
// solve date as at, the board size and the best time, marked bf: 1. No mistakes, Sniffs or paw stats
// (old mistake counts include replays), so backfilled entries count for fastest times, not streaks.
// Climb holds paid but cleared by Restart Climb get an entry with no time, so a re-climb logs rc: 1.
// Idempotent: progress gets lg: 1, and a pid already in the log is never added again.
// info(pid) -> { n, st } or null (puzzle files may not be loaded yet; fillLog adds them later).
const CLIMB_PRE = new Set(['kc', 'c', 'hc', 'xc']);
export function backfillLog(db, info = () => null) {
  logDefaults(db);
  const have = new Set(db.log.map((x) => x.id)), added = [];
  for (const [pid, p] of Object.entries(db.progress || {})) {
    if (!p || p.lg || !(p.solvedAt || p.best != null || p.solved)) continue;
    p.lg = 1;
    if (have.has(pid) || !modeOfPid(pid)) continue;
    const e = { id: pid, k: kindOfPid(pid, p.solvedAt), md: modeOfPid(pid) };
    const d = dateOf(pid); if (d) e.d = d;
    if (p.solvedAt) e.at = p.solvedAt;
    const nn = info(pid)?.n ?? (typeof p.cells === 'string' && Math.sqrt(p.cells.length) % 1 === 0 ? Math.sqrt(p.cells.length) : undefined);
    if (nn) e.n = nn;
    const st = info(pid)?.st; if (st != null) e.st = st;
    if (p.best != null) e.t = Math.round(p.best);
    if (p.fl != null && !p.fe) e.fl = p.fl;
    e.bf = 1;
    added.push(e); have.add(pid);
  }
  for (const pid of Object.keys(db.paid || {})) {
    if (have.has(pid) || db.progress?.[pid] || !CLIMB_PRE.has(pid.split(':')[0])) continue;
    const e = { id: pid, k: 'climb', md: modeOfPid(pid) }, i = info(pid);
    if (i?.n) e.n = i.n; if (i?.st != null) e.st = i.st;
    e.bf = 1;
    added.push(e); have.add(pid);
  }
  if (added.length) {
    added.sort((a, b) => (a.at || '').localeCompare(b.at || '') || a.id.localeCompare(b.id));
    db.log = [...added, ...db.log]; // backfilled solves came before any logged one
  }
  db.logV = LOG_V;
  return added.length;
}

// Fill in board size and grader steps on entries that lack them, once the puzzle files are loaded.
// Returns how many entries changed.
export function fillLog(db, info) {
  let k = 0;
  for (const e of db.log || []) {
    if (e.n && e.st != null) continue;
    const i = info(e.id);
    if (!i) continue;
    let ch = false;
    if (!e.n && i.n) { e.n = i.n; ch = true; }
    if (e.st == null && i.st != null) { e.st = i.st; ch = true; }
    if (ch) k++;
  }
  return k;
}
