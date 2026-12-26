// Zoomies replays (v1.74). Jonathan, 2026-12-22: "Can we make the race replayable in settings until 12/30? Make sure
// we can see the original time so we can look at levels to replay. We want to revisit our highlights and talk
// strategy." Settings → Replay the Zoomies races: every run with its race-day time next to the other racer's, lap by
// lap, and any run (or just one of its laps) can be raced again.
// The pure parts; ui/events/zoomies-replay.js draws and plays. A replay only ever writes db.zrep (what's in progress, and the best replay
// of each), never the run itself (db.progress), the solve log, coins, prizes or the family board.
import { ZOOM, ZOOM_MODES } from './shop.js';

export const ZREPLAY = { until: '2026-12-30', short: 'Wed Dec 30' };
export const replayOn = (today) => today >= ZOOM.start && today <= ZREPLAY.until;
// What a replay is saved under: the whole run 'hz:2026-12-17', or one lap of it 'hz:2026-12-17/3' (only = 0-2).
export const replayKey = (pid, only = null) => (only == null ? pid : `${pid}/${only + 1}`);

const laps = (cum) => (Array.isArray(cum) ? cum.map((c, k) => c - (cum[k - 1] || 0)) : []);
// My run as raced, from saved progress: { t (tenths), sp (each lap, tenths), sh (spin-outs) }, or null if I never finished it.
export function firstRun(p) {
  if (!p || !(p.solved || p.best != null)) return null;
  return { t: p.ze != null ? p.ze : Math.round((p.best || 0) * 10), sp: laps(p.zsp), sh: p.zsh | 0 };
}
// Everyone else's times on a race the family board lets me see (r = its day and mode), fastest first.
export const othersOn = (r, me) => (r?.rows || []).filter((x) => x.p !== me && !x.hid && x.t > 0).sort((a, b) => a.t - b.t);

// Where a race was won: the lap with the biggest gap in the winner's favor. a and b are { t, sp }.
// Returns { a: true if a won, lap (0-2), by (tenths) }, or null (a tie, or no laps to compare).
export function wonOn(a, b) {
  if (!a || !b || a.t === b.t || a.sp?.length !== 3 || b.sp?.length !== 3) return null;
  const aWon = a.t < b.t, gap = a.sp.map((x, k) => (aWon ? b.sp[k] - x : x - b.sp[k]));
  const lap = gap.indexOf(Math.max(...gap));
  return { a: aWon, lap, by: gap[lap] };
}

// The week's highlights, from the races I can see: the closest one, the biggest win and the wildest (most spin-outs).
// Each: { k, d (date), md, p (the winner's pid; null = a dead heat), by (tenths) } or { k: 'wild', d, md, sh }.
export function highlights(z) {
  const all = (z?.days || []).flatMap((d) => ZOOM_MODES.map((m) => ({ d: d.date, md: m.id, ...(d.modes?.[m.id] || {}) })))
    .filter((r) => r.rows?.length > 1 && r.winners?.length && !r.rows.some((x) => x.hid));
  const out = [], same = (r) => out.some((x) => x.d === r.d && x.md === r.md);
  const tie = all.find((r) => r.winners.length > 1), won = all.filter((r) => r.winners.length === 1 && r.margin > 0).sort((a, b) => a.margin - b.margin);
  if (tie) out.push({ k: 'close', d: tie.d, md: tie.md, p: null, by: 0 });
  else if (won.length) out.push({ k: 'close', d: won[0].d, md: won[0].md, p: won[0].winners[0], by: won[0].margin });
  const big = won[won.length - 1];
  if (big && !same(big)) out.push({ k: 'big', d: big.d, md: big.md, p: big.winners[0], by: big.margin });
  const spins = (r) => r.rows.reduce((a, x) => a + (x.sh | 0), 0), wild = [...all].sort((a, b) => spins(b) - spins(a))[0];
  if (wild && spins(wild) > 0 && !same(wild)) out.push({ k: 'wild', d: wild.d, md: wild.md, sh: spins(wild) });
  return out;
}

// ---------- the save (db.zrep = { cur: { key: progress }, best: { key: { t, sp, sh } } }) ----------
export const replayCur = (db, key) => db.zrep?.cur?.[key] || null;
export const replayBest = (db, key) => db.zrep?.best?.[key] || null;
export function replayKeep(db, key, p) { const z = (db.zrep ||= {}); (z.cur ||= {})[key] = p; }
// A finished replay: nothing in progress any more, and it's the best one if it beat the last. Returns the old best.
export function replayDone(db, key, r) {
  const z = (db.zrep ||= {}), was = z.best?.[key] || null;
  if (z.cur) delete z.cur[key];
  if (!was || r.t < was.t) (z.best ||= {})[key] = { t: r.t, sp: r.sp, sh: r.sh | 0 };
  return was;
}
// After Dec 30 the replays leave the save. True if there was something to drop.
export function replayTidy(db, today) { if (!db?.zrep || today <= ZREPLAY.until) return false; delete db.zrep; return true; }
