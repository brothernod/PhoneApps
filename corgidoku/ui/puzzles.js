// The puzzle files and everything asked of them: which modes a player has, today's board, the next hold, a bonus yard,
// the board behind an id, how far along each Climb is.
import { rng, decodeRegions, decodeSolution, transformBoard } from '../engine.js';
import { wildTier, zoomMode, bonusOpen } from '../shop.js';
import { fillLog } from '../stats.js';
import { replayTidy } from '../replay.js';
import { PICS } from '../pictures.js';
import { MODES } from '../config.js';
import { todayISO, addDays } from '../util.js';
import { isKid, db, save, prog } from './store.js';

// Yard colors are shuffled per puzzle (v1.31). Every shipped board grew yard k from row k's corgi, so
// the color alone gave the row away (the pink yard's corgi was always in row 1, purple's in row 2…).
// A permutation of the first n colors, seeded by the puzzle id, fixes that at render time: no puzzle
// file changes, and saved progress (which stores cells, not colors) is untouched.
export function yardPerm(pid, n) {
  let h = 2166136261;
  for (const ch of String(pid)) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  const rand = rng(h >>> 0), p = [...Array(n).keys()];
  for (let i = n - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [p[i], p[j]] = [p[j], p[i]]; }
  return p;
}
const DATA = {};
export const BDATA = {}; // Bonus Yards pools, fetched only once a mode's summit opens them
export let PUZ;
let daily = new Map();
// Chill only shows up for the kids and Extreme only for grown-ups; everyone can pick Cozy or Hard.
export const modesFor = () => Object.keys(MODES).filter((k) => (!MODES[k].kids || isKid()) && (!MODES[k].grownup || !isKid()));
export const mode = () => (modesFor().includes(db.settings.mode) ? db.settings.mode : isKid() ? 'kids' : 'cozy');
export const D = (k) => `${MODES[mode()].d}:${k}`;
export const C = (k) => `${MODES[mode()].c}:${k}`;
export const B = (k) => `${MODES[mode()].b}:${k}`;
export const kindOf = (pre) => pre.slice(-1); // 'd' daily, 'c' climb, 'b' bonus yard, 'w' Wild Week
export const modeOf = (pre) => Object.keys(MODES).find((k) => [MODES[k].d, MODES[k].c, MODES[k].b].includes(pre));

// ---------- events ----------
// Wild Week's sets (wild.json) and Zoomies Week's runs (zoomies.json); null until they load, or if they can't.
export let WDATA = null, ZDATA = null;
const WMODE = { cozy: 'w', hard: 'hw', extreme: 'xw' }; // Wild solves count in that mode's Solved
export const wildSet = (date, tier) => WDATA?.days?.find((d) => d.date === date)?.[tier] || null;
export const zoomRun = (date, md) => ZDATA?.days?.find((d) => d.date === date)?.[md] || null;

// ---------- bonus yards ----------
// After a mode's summit: an endless run of extra boards (bonus-<mode>.json). Past the end of the
// pool the boards come back turned or mirrored with new yard colors, and the numbers keep going.
export const bonusUnlocked = (m = mode()) => bonusOpen(db, MODES[m].c);
const bonusFile = (m) => `bonus-${m}.json`;
export function ensureBonus(m = mode()) {
  if (BDATA[m] || !bonusUnlocked(m)) return Promise.resolve(BDATA[m]);
  return (BDATA[m + ':p'] ||= fetch(bonusFile(m)).then((r) => r.json()).then((d) => (BDATA[m] = d)).catch(() => { delete BDATA[m + ':p']; }));
}
export function bonusBoard(m, k) {
  const list = BDATA[m]?.bonus;
  if (!list?.length) return null;
  const base = list[(k - 1) % list.length], lap = Math.floor((k - 1) / list.length);
  if (!lap) return base;
  return { ...base, ...transformBoard(base, ((lap - 1) % 7) + 1, lap % base.n) };
}
// The next yard to play: the first one not solved yet.
export const bonusNext = () => { let k = 1; while (prog(B(k))?.solved) k++; return k; };
export function useMode(m) {
  db.settings.mode = m; save();
  PUZ = DATA[m];
  daily = new Map(PUZ.daily.map((p) => [p.date, p]));
}
// Extreme: chain score = what-if chains + 3 x (longest chain - 1), same tiers as tools/generate.mjs.
const chainScore = (p) => (p.ch || 0) + 3 * ((p.cd || 1) - 1);
const extremeName = (p) => { if (p.lv < 6) return 'very hard'; const sc = chainScore(p); return sc <= 5 ? 'extreme' : sc <= 11 ? 'brutal' : 'legendary'; };
export const levelName = (p) => (mode() === 'extreme' ? extremeName(p) : mode() === 'hard' ? (p.lv >= 5 ? 'very hard' : 'hard') : mode() === 'kids' ? (p.lv >= 3 ? 'a bit tricky' : 'chill') : p.g);
export function dailyFor(iso) {
  if (daily.has(iso)) return daily.get(iso);
  // Past the end of the file: wrap around so there's always a puzzle.
  const first = PUZ.daily[0].date;
  const idx = Math.round((Date.parse(iso) - Date.parse(first)) / 864e5);
  const len = PUZ.daily.length;
  return { ...PUZ.daily[((idx % len) + len) % len], date: iso };
}
export function load(pid) {
  const [pre, key] = pid.split(':');
  const kind = kindOf(pre);
  if (kind === 'z') {
    // A Zoomies run: play() picks the lap (and its turn and colors) from saved progress.
    const m = zoomMode(pre), laps = zoomRun(key, m.id), b = laps[0];
    return { pid, kind, key, md: m.id, laps, n: b.n, r: b.r, reg: decodeRegions(b.r), sol: decodeSolution(b.s), grade: 'zoom' };
  }
  if (kind === 'w') {
    const t = wildTier(pre), set = wildSet(key, t.id), maps = set.r.map(decodeRegions);
    return { pid, kind, key, tier: t.id, n: set.n, r: set.r.join(','), maps, reg: maps[0], sol: decodeSolution(set.s), grade: 'wild' };
  }
  const p = kind === 'd' ? dailyFor(key) : kind === 'b' ? bonusBoard(modeOf(pre), Number(key)) : PUZ.campaign[Number(key) - 1];
  return { pid, kind, key, n: p.n, r: p.r, reg: decodeRegions(p.r), sol: decodeSolution(p.s), grade: p.g, lv: p.lv };
}

// Solved at least once. Start over clears `solved` but keeps solvedAt, so it can't take the day away (v1.80).
export const everSolved = (pid) => { const p = prog(pid); return !!(p?.solved || p?.solvedAt); };
export function streak() {
  let s = 0, d = todayISO();
  if (!everSolved(D(d))) d = addDays(d, -1);
  while (everSolved(D(d))) { s++; d = addDays(d, -1); }
  return s;
}
export const solvedCount = () => Object.entries(db.progress).filter(([k, p]) => p.solved && [MODES[mode()].d, MODES[mode()].c, MODES[mode()].b, WMODE[mode()]].includes(k.split(':')[0])).length;
export const climbLevel = () => { let i = 1; while (i <= PUZ.campaign.length && prog(C(i))?.solved) i++; return i; };
// Board size and grader steps for a puzzle id, from whichever file holds it (null until it's loaded).
// Used by the solve log (stats.js). Dailies past the end of a file wrap like dailyFor.
export function puzzleInfo(pid) {
  try {
    const [pre, key] = String(pid).split(':');
    if (kindOf(pre) === 'w') { const t = wildTier(pre), set = t && wildSet(key, t.id); return set ? { n: set.n, st: set.st } : null; }
    if (kindOf(pre) === 'z') { const m = zoomMode(pre), run = m && zoomRun(key, m.id); return run ? { n: run[2].n, st: run.reduce((a, b) => a + b.st, 0) } : null; }
    const m = modeOf(pre), d = m && DATA[m];
    if (!d) return null;
    let p = null;
    if (pre === MODES[m].d) {
      p = d.daily.find((x) => x.date === key);
      if (!p && d.daily.length) { const idx = Math.round((Date.parse(key) - Date.parse(d.daily[0].date)) / 864e5), len = d.daily.length; p = d.daily[((idx % len) + len) % len]; }
    } else if (pre === MODES[m].c) p = d.campaign[Number(key) - 1];
    else if (pre === MODES[m].b) p = bonusBoard(m, Number(key));
    return p ? { n: p.n, st: p.st } : null;
  } catch { return null; }
}
export function rawPuzzle(pid) {
  const [pre, key] = pid.split(':');
  if (kindOf(pre) === 'w') { const t = wildTier(pre), set = t && wildSet(key, t.id); return set ? { m: `wild-${t.id}`, ...set, maps: set.r.length } : null; }
  // A Zoomies run (field report mode zoom-<mode>): size = the three laps' sizes, lv the highest, steps added up.
  if (kindOf(pre) === 'z') { const m = zoomMode(pre), run = m && zoomRun(key, m.id); return run ? { m: `zoom-${m.id}`, n: run.map((b) => b.n).join('/'), lv: Math.max(...run.map((b) => b.lv)), st: run.reduce((a, b) => a + b.st, 0) } : null; }
  const m = modeOf(pre);
  const d = DATA[m];
  if (!d) return null;
  const p = kindOf(pre) === 'b' ? bonusBoard(m, Number(key)) : pre === MODES[m].d ? d.daily.find((x) => x.date === key) : d.campaign[Number(key) - 1];
  return p ? { m, ...p } : null;
}

// Board size and grader steps on log entries made before the puzzle files loaded (backfill). Idempotent. Also drops
// the Zoomies replays after Dec 30 (v1.74).
export function fillSteps() { const a = db && fillLog(db, puzzleInfo), b = db && replayTidy(db, todayISO()); if (a || b) save(); }

// ---------- loading ----------
const get = (f) => fetch(f).then((r) => r.json());
// Every mode's file, and the two events' (optional: if one can't load, the rest of the game still works).
export function loadPuzzles() {
  const wild = get('wild.json').then((d) => { WDATA = d; }).catch(() => {}), zoom = get('zoomies.json').then((d) => { ZDATA = d; }).catch(() => {});
  return Promise.all([...Object.entries(MODES).map(([k, m]) => get(m.file).then((d) => { DATA[k] = d; })), wild, zoom]).then(hangPictures);
}
// Picture boards (pictures.js) take the place of their day's board. Everything reads DATA[mode].daily, so nothing else needs to know.
function hangPictures() {
  for (const [pid, { n, r, s, g, lv, st }] of Object.entries(PICS)) {
    const [pre, date] = pid.split(':'), list = DATA[modeOf(pre)].daily, i = list.findIndex((p) => p.date === date);
    if (i >= 0) list[i] = { date, n, r, s, g, lv, st };
  }
}
