// Corgidoku Climb race (v1.64): the family board's Climbs view. Pure functions, no DOM, no storage:
// node tools/race.test.mjs
//
// Jonathan, 2026-12-10: "a screen in Records showing a nice visual of how Halina and I are doing on each
// climb ... we're somewhat competitive ... it's particularly important the extreme climb looks cool".
//
// What a phone posts (climbsOf, from its own save; the board's other numbers only count solves since v1.53,
// but a Climb race needs every hold, so this comes from db.log and db.progress, read only):
//   { c: { n, d0, d, p, h }, hc: {...}, xc: {...} }
//   n   holds in the first ascent (pass 1, from hold 1 with no gaps). The race is the first ascent.
//   d0  the local date of the earliest known hold; d[i] = days after d0 that hold i+1 was first climbed
//       (null when the save never kept a date for it).
//   p   the pass being climbed now (2+ after Restart Climb), h = holds climbed in it.
import { climbPasses } from './records.js';

export const RACE = ['xc', 'hc', 'c']; // shown in this order: Extreme on top
export const RACE_HOLDS = { c: 60, hc: 80, xc: 120 };

const DAY = 864e5;
export const dayNum = (iso) => Math.round(Date.parse(`${iso}T00:00:00Z`) / DAY);
export const isoOf = (n) => new Date(n * DAY).toISOString().slice(0, 10);
const pad = (x) => String(x).padStart(2, '0');
// A log entry's at as a local date: backfilled entries already are one; logged ones are ISO times.
export function localDay(at) {
  if (typeof at !== 'string' || at.length < 10) return null;
  if (at.length === 10) return /^\d{4}-\d{2}-\d{2}$/.test(at) ? at : null;
  const t = new Date(at);
  return Number.isNaN(t.getTime()) ? null : `${t.getFullYear()}-${pad(t.getMonth() + 1)}-${pad(t.getDate())}`;
}

// ---------- the phone's side ----------
// This player's three grown-up Climbs, for /sync. log = db.log, progress = db.progress (both only read).
export function climbsOf(log, progress = {}) {
  const out = {};
  for (const pre of RACE) {
    const total = RACE_HOLDS[pre], passes = climbPasses(log || [], pre);
    const first = passes[0]?.holds || {};
    let n = 0;
    while (n < total && first[n + 1]) n++;
    const days = [];
    for (let i = 1; i <= n; i++) { const d = localDay(first[i].at); days.push(d ? dayNum(d) : null); }
    const known = days.filter((x) => x != null), d0 = known.length ? Math.min(...known) : null;
    let h = 0;
    while (h < total && progress?.[`${pre}:${h + 1}`]?.solved) h++;
    // After Restart Climb the progress is empty until the next hold: that's already the next pass.
    const p = Math.max(1, h === 0 && passes.length ? passes.length + 1 : passes.length);
    const c = { n, d: days.map((x) => (x == null ? null : x - d0)), p, h };
    if (d0 != null) c.d0 = isoOf(d0);
    out[pre] = c;
  }
  return out;
}

// ---------- the board's side ----------
// One player's posted Climb as a line: the day each first-ascent hold was climbed, with gaps filled from
// the hold before (holds go in order, so a hold with no date came on or after the one before it).
export function climbLine(c) {
  const n = c?.n | 0, base = c?.d0 ? dayNum(c.d0) : null, raw = Array.isArray(c?.d) ? c.d : [];
  const days = [];
  let last = null;
  for (let i = 0; i < n; i++) {
    const x = base != null && Number.isInteger(raw[i]) ? base + raw[i] : null;
    if (x != null) last = last == null ? x : Math.max(last, x);
    days.push(last);
  }
  // Holds before the first known date: count them from that date.
  const firstKnown = days.find((x) => x != null);
  for (let i = 0; i < n && days[i] == null; i++) days[i] = firstKnown ?? null;
  return { n, days, dated: firstKnown != null, pass: Math.max(1, c?.p | 0), h: c?.h | 0 };
}

// The whole race for one Climb. players: [{ p, name, fit, climbs }] from /boards; today = 'YYYY-MM-DD'.
// Returns the players who've started it, ranked, each with their numbers, plus the chart's day range.
export function raceFor(players, pre, today) {
  const total = RACE_HOLDS[pre], end0 = dayNum(today);
  const rows = (players || []).map((pl) => ({ p: pl.p, name: pl.name, fit: pl.fit || {}, ...climbLine(pl.climbs?.[pre]) }))
    .filter((r) => r.n > 0 || r.h > 0);
  const dated = rows.filter((r) => r.dated);
  const start = dated.length ? Math.min(...dated.map((r) => r.days[0])) : end0;
  const summitOf = (r) => (r.n >= total ? r.days[total - 1] : null);
  const allTop = rows.length && rows.every((r) => r.n >= total);
  const maxDay = Math.max(start, ...dated.map((r) => r.days[r.n - 1] ?? start));
  // Finished races end at the last summit; a race still on ends today.
  const end = allTop ? maxDay : Math.max(end0, maxDay);
  const cnt = (r, D) => { let k = 0; for (const x of r.days) if (x != null && x <= D) k++; return k; };
  for (const r of rows) {
    r.top = r.n >= total; // reached the top (summit = the day, when the save kept one)
    r.summit = summitOf(r);
    r.reach = r.n ? r.days[r.n - 1] : null; // the day they reached where they are now
    const from = Math.max(start - 1, end0 - 7), span = Math.max(1, end0 - from);
    r.week = r.dated ? cnt(r, end0) - cnt(r, end0 - 7) : 0; // holds in the last 7 days (today included)
    r.rate = r.dated && !r.top ? (cnt(r, end0) - cnt(r, from)) / span : 0; // holds a day lately
    r.eta = !r.top && r.rate > 0 ? end0 + Math.ceil((total - r.n) / r.rate) : null;
    let best = 0, bestDay = null;
    if (r.dated) for (let D = start; D <= end; D++) { const k = cnt(r, D) - cnt(r, D - 1); if (k > best) { best = k; bestDay = D; } }
    r.best = best; r.bestDay = bestDay;
    r.lead = 0;
    r.series = r.dated ? Array.from({ length: end - start + 1 }, (_, i) => cnt(r, start + i)) : null;
  }
  // Days in the lead: each day, the one player strictly ahead at its end.
  for (let i = 0; i <= end - start; i++) {
    let top = -1, who = null, tie = false;
    for (const r of dated) { const v = r.series[i]; if (v > top) { top = v; who = r; tie = false; } else if (v === top) tie = true; }
    if (who && !tie && top > 0) who.lead++;
  }
  // Ranked by holds climbed; a tie goes to whoever got there first (a finished race: the first summit).
  rows.sort((a, b) => b.n - a.n || (a.reach ?? 1e9) - (b.reach ?? 1e9) || a.p - b.p);
  let r = 0;
  rows.forEach((x, i) => { if (i === 0 || x.n !== rows[i - 1].n || x.reach !== rows[i - 1].reach) r = i + 1; x.rank = r; });
  return { pre, total, start, end, today: end0, rows };
}

// Who "me" is racing in the head-to-head: the player just ahead, or the one just behind when me leads.
export function rivalOf(race, me) {
  const i = race.rows.findIndex((r) => r.p === me);
  if (i < 0) return { me: null, rival: race.rows[0] || null };
  return { me: race.rows[i], rival: race.rows[i === 0 ? 1 : i - 1] || null };
}

// The catch-up line for a leader and a chaser: when the chaser draws level at the pace both have kept
// for the last week, if that's before the leader reaches the top. null when it doesn't happen.
export function catchUp(race, lead, chase) {
  if (!lead || !chase || lead.n <= chase.n || lead.top || chase.rate <= lead.rate) return null;
  const day = race.today + Math.ceil((lead.n - chase.n) / (chase.rate - lead.rate));
  if (lead.eta != null && day >= lead.eta) return null;
  return day;
}
