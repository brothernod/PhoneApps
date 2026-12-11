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
// Zoomies Week (v1.63): the week, the run ids and when the Family view shows it.
export const ZOOM_START = '2026-12-14', ZOOM_END = '2026-12-20', ZOOM_SHOW_END = '2026-12-27';
export const ZOOM_PRE = { cozy: 'z', hard: 'hz', extreme: 'xz' };
const nextDay = (iso) => new Date(Date.parse(iso + 'T00:00:00Z') + 864e5).toISOString().slice(0, 10);
export const zoomDays = () => { const out = []; for (let d = ZOOM_START; d <= ZOOM_END; d = nextDay(d)) out.push(d); return out; };
export const zoomIds = () => zoomDays().flatMap((d) => BOARD_MODES.map((md) => `${ZOOM_PRE[md]}:${d}`));
export const zoomShown = (today) => today >= ZOOM_START && today <= ZOOM_SHOW_END;
export const DAILY_PRE = { cozy: 'd', hard: 'hd', extreme: 'xd' };
export const NAME_MAX = 12;

// ---------- what the server accepts ----------
const PID_RE = /^(d|c|b|hd|hc|hb|xd|xc|xb|z|hz|xz):[0-9-]{1,10}$/;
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
  if (/z$/.test(pre)) return cleanRun(x, id, md, key);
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

// A Zoomies Week run (v1.63): k 'zoom', one entry for its 3 laps. t = total seconds, tt = total tenths,
// sp = each lap in tenths (they add up to tt), sh = spin-outs (m = sh), ns = the laps' sizes, bal = ballast
// tenths the phone sat out (in tt). It must have finished between the run's date and 3 am the next morning,
// local time: in UTC that's from D-1 10:00 (UTC+14) to D+1 15:00 (UTC-12).
const tenths = (x) => int(x, 0, 8640000);
export function cleanRun(x, id, md, key) {
  if (!DATE_RE.test(key) || key < ZOOM_START || key > ZOOM_END || x.k !== 'zoom' || x.pass !== 1) return null;
  if (typeof x.at !== 'string' || x.at.length < 10 || x.at.length > 30 || Number.isNaN(Date.parse(x.at))) return null;
  const at = Date.parse(x.at), day = Date.parse(key + 'T00:00:00Z');
  if (at < day - 14 * 36e5 || at > day + (24 + 3 + 12) * 36e5) return null;
  if (!tenths(x.tt) || !int(x.t, 0, 864000) || Math.abs(x.t * 10 - x.tt) > 10) return null;
  if (!Array.isArray(x.sp) || x.sp.length !== 3 || !x.sp.every(tenths) || Math.abs(x.sp.reduce((a, b) => a + b, 0) - x.tt) > 3) return null;
  if (!Array.isArray(x.ns) || x.ns.length !== 3 || !x.ns.every((n) => int(n, 4, 10)) || x.n !== x.ns[2]) return null;
  if (!int(x.sh, 0, 9999) || (x.bal != null && !int(x.bal, 0, x.tt))) return null;
  const e = { id, k: 'zoom', md, d: key, at: x.at, n: x.n, t: x.t, tt: x.tt, sp: x.sp, sh: x.sh, m: x.sh, ns: x.ns, bal: x.bal | 0, pass: 1 };
  if (int(x.st, 0, 9999)) e.st = x.st;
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

// ---------- Zoomies Week (v1.63, claude/corgidoku-zoomies-week.md) ----------
// The race board for one asker. runs: [{ p, e }], every posted run of the week (first passes); me = the asker's
// pid; now = the asker's local time 'YYYY-MM-DDTHH:MM' (a day's results are final at 3 am the next morning);
// ballastFrom = the first date ballast applies ('YYYY-MM-DD'), or null when it's off.
//   - A day's race per mode: the lowest time wins (tenths; an exact tie is a shared win; a lone finisher wins).
//     Times are raw time (tt minus the ballast the phone sat out) plus the ballast that day's racer owed, so a
//     phone that started offline without its ballast still pays it.
//   - Blind: rows show who finished, but no times, until the asker has finished that run or it's final.
//   - Ballast (when on): yesterday's lone winner in a mode carries half their winning margin, on raw times,
//     as a delay split over the 3 laps (the app fades each board in over its share).
//   - The series per mode: daily wins over final days; the champion has the most wins, then the lower total
//     time over the days all of them finished, else they share it. Champions once Sunday's results are final.
export const zoomDeadline = (date) => `${nextDay(date)}T03:00`;
export function zoomBoard(runs, me, now, ballastFrom = null) {
  now = String(now || '');
  const today = now.slice(0, 10), days = zoomDays(), byDay = {};
  for (const { p, e } of runs || []) if (e && e.k === 'zoom' && days.includes(e.d) && BOARD_MODES.includes(e.md)) ((byDay[`${e.d}:${e.md}`] ||= []).push({ p, e }));
  const memo = {};
  // One day's race in one mode, with ballast owed from the day before (recursive, memoized).
  const race = (d, md) => {
    const k = `${d}:${md}`;
    if (memo[k]) return memo[k];
    const prev = d > ZOOM_START ? days[days.indexOf(d) - 1] : null;
    const owe = ballastFrom && prev && d >= ballastFrom ? race(prev, md).carry : {};
    const rows = (byDay[k] || []).map(({ p, e }) => {
      const raw = Math.max(0, (e.tt | 0) - (e.bal | 0)), need = owe[p] || 0;
      return { p, t: raw + need, raw, bal: need, sh: e.sh | 0, sp: e.sp, at: e.at, fit: e.fit || {} };
    }).sort((a, b) => a.t - b.t || String(a.at).localeCompare(String(b.at)) || a.p - b.p);
    ranked(rows, (x) => x.t);
    const winners = rows.filter((x) => x.r === 1).map((x) => x.p), second = rows.find((x) => x.r > 1);
    const margin = second ? second.t - rows[0].t : null;
    // The lone winner carries half their raw winning margin into tomorrow.
    const carry = {};
    if (winners.length === 1 && second) carry[winners[0]] = Math.round(Math.max(0, second.raw - rows[0].raw) / 2);
    return (memo[k] = { rows, winners, margin, carry });
  };
  const out = { days: [], series: {}, ballast: {}, ballastOn: ballastFrom || null, over: now >= zoomDeadline(ZOOM_END) };
  for (const d of days) {
    const final = now >= zoomDeadline(d), modes = {};
    for (const md of BOARD_MODES) {
      const r = race(d, md), mine = r.rows.some((x) => x.p === me);
      if (final || mine) modes[md] = { final: final ? 1 : 0, mine: mine ? 1 : 0, rows: r.rows.map(({ at, ...x }) => x), winners: final ? r.winners : null, margin: final ? r.margin : null };
      else modes[md] = { final: 0, mine: 0, rows: [...r.rows].sort((a, b) => a.p - b.p).map(({ p, fit }) => ({ p, fit, hid: 1 })) }; // no order that hints at times
    }
    out.days.push({ date: d, final: final ? 1 : 0, modes });
  }
  for (const md of BOARD_MODES) {
    const st = {};
    for (const d of days) {
      if (now < zoomDeadline(d)) continue;
      const r = race(d, md);
      for (const x of r.rows) { const s = (st[x.p] ||= { p: x.p, wins: 0, days: 0, total: 0, on: {} }); s.days++; s.total += x.t; s.on[d] = x.t; }
      for (const p of r.winners) st[p].wins++;
    }
    const rows = Object.values(st).sort((a, b) => b.wins - a.wins || a.total - b.total || a.p - b.p);
    let champions = null;
    if (out.over && rows.length) {
      const top = rows.filter((x) => x.wins === rows[0].wins);
      // Tiebreak: total time over the days every tied racer finished.
      const both = days.filter((d) => top.every((x) => x.on[d] != null));
      const tot = (x) => both.reduce((a, d) => a + x.on[d], 0);
      const best = both.length ? Math.min(...top.map(tot)) : null;
      champions = (both.length ? top.filter((x) => tot(x) === best) : top).map((x) => x.p);
    }
    out.series[md] = { rows: rows.map(({ on, ...x }) => x), champions };
    out.ballast[md] = ballastFrom && today >= ballastFrom && days.includes(today) && today > ZOOM_START ? race(days[days.indexOf(today) - 1], md).carry[me] || 0 : 0;
  }
  return out;
}
