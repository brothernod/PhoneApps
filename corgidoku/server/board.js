// Corgidoku family board math (v1.59, leaderboard plan push 3). Pure, shared by the Worker and node tests.
// The board rules are records.js's own (the same as local Records), run once per player:
//   Today's daily race   today's daily per mode; times hidden until the asker has solved it (Jonathan).
//   Fastest ever         records.fastest per board size: dailies and past days, no Sniff, mistakes shown.
//   Clean streaks        records.streaks: dailies solved on their date, no mistakes, no Sniff.
//   Pace per step        records.pace: ranked by "usually" (median of the last 10), best shown too.
// Paw accuracy stays in local Records only (Jonathan, v1.59). Kids and Chill never reach the server.
import { streaks, fastest, pace, paceOf, sniffFree } from '../records.js';
import { modeOfPid, kindOfPid } from '../stats.js';

export const BOARD_MODES = ['cozy', 'hard', 'extreme'];
export const DAILY_PRE = { cozy: 'd', hard: 'hd', extreme: 'xd' };
export const NAME_MAX = 12;

// ---------- what the server accepts ----------
const PID_RE = /^(d|c|b|hd|hc|hb|xd|xc|xb):[0-9-]{1,10}$/;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const int = (x, lo, hi) => Number.isInteger(x) && x >= lo && x <= hi;
const FIT_SLOTS = ['head', 'neck', 'face', 'scene', 'frame'];
export function cleanFit(f) {
  const o = {};
  if (f && typeof f === 'object') for (const s of FIT_SLOTS) if (typeof f[s] === 'string' && f[s].length <= 40 && /^[\w-]*$/.test(f[s])) o[s] = f[s];
  return o;
}
// A board name: trimmed, inner spaces collapsed, 1-12 characters, no control characters or angle brackets.
export function cleanName(s) {
  const t = String(s ?? '').replace(/[\u0000-\u001f\u007f<>]/g, '').replace(/\s+/g, ' ').trim();
  const cut = [...t].slice(0, NAME_MAX).join('').trim();
  return cut || null;
}
// One posted entry -> the stored entry, or null if it doesn't belong on the board. pass = 1 for a puzzle's
// first solve, 2+ for a re-climb. Keeps only what the boards need (no taps or paw stats).
export function cleanEntry(x) {
  if (!x || typeof x !== 'object' || x.bf) return null;
  const id = String(x.id || '');
  if (!PID_RE.test(id)) return null;
  const md = modeOfPid(id);
  if (!BOARD_MODES.includes(md) || x.md !== md) return null;
  const pre = id.split(':')[0], key = id.split(':')[1];
  if (/d$/.test(pre) && !DATE_RE.test(key)) return null;
  if (!['daily', 'past', 'climb', 'bonus'].includes(x.k)) return null;
  if (kindOfPid(id, x.k === 'daily' ? key : '') !== x.k) return null; // daily/past need a date id; climb and bonus their own
  if (typeof x.at !== 'string' || x.at.length < 10 || x.at.length > 30 || Number.isNaN(Date.parse(x.at))) return null;
  if (!int(x.pass, 1, 99) || !int(x.n, 3, 12) || !int(x.t, 0, 864000)) return null;
  const e = { id, k: x.k, md, at: x.at, n: x.n, t: x.t, pass: x.pass };
  if (/d$/.test(pre)) e.d = key;
  if (int(x.st, 0, 9999)) e.st = x.st;
  for (const f of ['m', 'sl', 'sa']) e[f] = int(x[f], 0, 9999) ? x[f] : 0;
  e.rx = x.rx ? 1 : 0;
  if (x.pass > 1) e.rc = 1;
  e.fit = cleanFit(x.fit);
  if (typeof x.v === 'string' && x.v.length <= 10) e.v = x.v;
  return e;
}

// A player's Climb race state (v1.64, race.js climbsOf): per grown-up Climb the first-ascent holds n, the
// date of the earliest one (d0) and each hold's day offset from it (d, null = no date), the pass p and its
// holds h. Anything off is dropped; a Climb that doesn't check out is left out.
const RACE_HOLDS = { c: 60, hc: 80, xc: 120 };
export function cleanClimbs(x) {
  if (!x || typeof x !== 'object' || Array.isArray(x)) return null;
  const out = {};
  for (const [pre, total] of Object.entries(RACE_HOLDS)) {
    const c = x[pre];
    if (!c || typeof c !== 'object' || !int(c.n, 0, total) || !int(c.p ?? 1, 1, 99) || !int(c.h ?? 0, 0, total)) continue;
    const d = Array.isArray(c.d) ? c.d : [];
    if (d.length !== c.n || !d.every((v) => v === null || int(v, 0, 3650))) continue;
    if (d.some((v) => v !== null) && !(typeof c.d0 === 'string' && DATE_RE.test(c.d0))) continue;
    const o = { n: c.n, d, p: c.p ?? 1, h: c.h ?? 0 };
    if (d.some((v) => v !== null)) o.d0 = c.d0;
    out[pre] = o;
  }
  return out;
}

// ---------- the boards ----------
// Rank a sorted list: equal keys share a rank (1, 2, 2, 4).
function ranked(rows, key) {
  let r = 0, last;
  rows.forEach((row, i) => { const k = key(row); if (i === 0 || k !== last) r = i + 1; row.r = r; last = k; });
  return rows;
}

// One player's standing per mode, from their own log (worked out when they post, so reading a board stays
// cheap: the Workers free plan allows 10 ms of CPU per request).
export function summarize(log) {
  const out = {};
  for (const md of BOARD_MODES) {
    const s = streaks(log, md), p = pace(log, md);
    out[md] = {
      fastest: fastest(log, md).map(({ n, e }) => ({ n, t: e.t, m: e.m | 0, k: e.k, d: e.d, fit: e.fit || {}, at: e.at })),
      streak: s.n ? { cur: s.cur, best: s.best } : null,
      pace: p.best ? { typical: Math.round(p.typical * 10) / 10, best: Math.round(paceOf(p.best) * 10) / 10, bt: p.best.t, bst: p.best.st, bn: p.best.n, count: p.count, fit: p.best.fit || {} } : null,
    };
  }
  return out;
}

// The boards for one asker. players: [{ p, summary }]; todays: [{ p, e }], each player's entries for today's
// three dailies; me = the asker's pid; today = the asker's date.
export function assemble(players, todays, me, today) {
  const out = {};
  for (const md of BOARD_MODES) {
    const tid = `${DAILY_PRE[md]}:${today}`;
    const mine = todays.filter((x) => x.e.id === tid);
    const solved = mine.some((x) => x.p === me);
    // Today's daily race
    let race = [];
    for (const { p, e } of mine) if (e.k === 'daily' && e.pass === 1) race.push({ p, t: e.t, m: e.m | 0, sn: sniffFree(e) ? 0 : 1, n: e.n, fit: e.fit || {}, at: e.at });
    if (solved) {
      race.sort((a, b) => a.sn - b.sn || a.t - b.t || a.at.localeCompare(b.at));
      race = [...ranked(race.filter((x) => !x.sn), (x) => x.t), ...race.filter((x) => x.sn)];
      race.forEach((x) => delete x.at);
    } else race = race.sort((a, b) => a.p - b.p).map(({ p, n, fit }) => ({ p, n, fit, hid: 1 })); // no order that hints at times
    // Fastest ever, per board size
    const sizes = {};
    for (const { p, summary } of players) for (const f of summary?.[md]?.fastest || []) (sizes[f.n] ||= []).push({ p, ...f });
    const fast = Object.keys(sizes).map(Number).sort((a, b) => a - b).map((n) => ({ n, rows: ranked(sizes[n].sort((a, b) => a.t - b.t || String(a.at).localeCompare(String(b.at))), (x) => x.t).map(({ at, n: _n, ...x }) => x) }));
    // Clean streaks
    const st = players.filter((x) => x.summary?.[md]?.streak).map(({ p, summary }) => ({ p, ...summary[md].streak }));
    ranked(st.sort((a, b) => b.cur - a.cur || b.best - a.best), (x) => x.cur);
    // Pace per step (ranked by "usually")
    const pc = players.filter((x) => x.summary?.[md]?.pace).map(({ p, summary }) => ({ p, ...summary[md].pace }));
    ranked(pc.sort((a, b) => a.typical - b.typical || a.best - b.best), (x) => x.typical);
    out[md] = { today: { id: tid, solved: solved ? 1 : 0, rows: race }, fastest: fast, streaks: st, pace: pc };
  }
  return out;
}

// Everything at once from full logs (tests, and a check that the summaries add up to the same boards).
// logs: Map pid -> that player's entries in posting order.
export function buildBoards(logs, me, today) {
  const players = [...logs].map(([p, log]) => ({ p, summary: summarize(log) }));
  const ids = new Set(BOARD_MODES.map((md) => `${DAILY_PRE[md]}:${today}`));
  const todays = [...logs].flatMap(([p, log]) => log.filter((e) => ids.has(e.id)).map((e) => ({ p, e: { pass: 1, ...e } })));
  return assemble(players, todays, me, today);
}
