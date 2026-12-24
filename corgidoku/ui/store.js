// Who's playing and their save. Everyone sharing the phone has their own (localStorage), and `db` is the current
// player's, in memory. Change it, then call save(), or saveSoon() for a paw mark.
import { shopDefaults, syncUnlocks, backPay, topUp } from '../shop.js';
import { logDefaults, backfillLog } from '../stats.js';
import { NAME, PLAYERS } from '../config.js';
import { esc } from '../util.js';

// Kids' names live in one shared key (every player sees the same names), so another family can use the app.
const NAMES_KEY = 'corgidoku:names';
export let kidNames = {};
try { kidNames = JSON.parse(localStorage.getItem(NAMES_KEY) || '{}') || {}; } catch {}
export const kidName = (k) => (kidNames[k] || '').trim() || PLAYERS[k].name;
export function setKidNames(names) { kidNames = names; try { localStorage.setItem(NAMES_KEY, JSON.stringify(kidNames)); } catch {} }
export const playerLabel = (k) => (PLAYERS[k].kid ? `${PLAYERS[k].icon} ${esc(kidName(k))}` : PLAYERS[k].label);
const PLAYER_KEY = 'corgidoku:player';
export let player = 'main';
try { const p = localStorage.getItem(PLAYER_KEY); if (PLAYERS[p]) player = p; } catch {}
export const me = () => PLAYERS[player];
export const isKid = () => !!me().kid;
// Shown name: kids have fixed names; the Default player can set theirs in Settings.
export const nm = () => (isKid() ? kidName(player) : (db.settings.name || '').trim() || NAME);
export const isHalina = () => !isKid() && nm().toLowerCase() === 'halina';

// ---------- storage ----------
const defaults = { progress: {}, settings: { autoPaws: true, relaxed: false, timer: true, mode: 'cozy', research: false, pawColor: 0, easyTap: false, dressBoard: false, sparkles: true, pawMotion: true }, seenHelp: false };
// Kids start in Chill, with no treat penalty, no clock, the forgiving double-tap and dressed-up board corgis.
const kidDefaults = { mode: 'kids', relaxed: true, timer: false, easyTap: true, dressBoard: true };
export let db;
// info(pid) = { n, st } of a puzzle, once the puzzle files are loaded (puzzles.js puzzleInfo).
export function loadDb(info) {
  const base = structuredClone(defaults);
  if (isKid()) Object.assign(base.settings, kidDefaults);
  let saved = {}, raw = null;
  try { raw = localStorage.getItem(me().key); saved = JSON.parse(raw || '{}') || {}; } catch {
    // v1.59: a save that can't be read is copied aside before anything can write over it (it's in Backup codes too).
    try { if (raw && !localStorage.getItem(`corgidoku:rescue:${player}`)) localStorage.setItem(`corgidoku:rescue:${player}`, raw); } catch {}
    saved = {};
  }
  if (!saved || typeof saved !== 'object' || Array.isArray(saved)) saved = {};
  db = { ...base, ...saved };
  db.settings = { ...base.settings, ...saved.settings };
  // Shop fields are additive. The first launch with the shop pays for puzzles already solved.
  shopDefaults(db);
  const bp = backPay(db, isKid());
  // v1.51: the one-time coin raise for Climbs already done (and summit bonuses), then its celebration.
  const tu = topUp(db, isKid());
  // Scenes and frames already earned in the Climb. Idempotent, so it also covers players whose
  // back pay ran before scenes existed (shopV already 1), and any scenes added in later releases.
  const got = syncUnlocks(db);
  // v1.36: the v1.35 What if lesson became three parts (6b ✓ for anyone who learned it).
  const mig = migrateLessons(db);
  // v1.53: the solve log (db.uid, db.log). Backfill one entry per puzzle solved before the update; idempotent.
  const hadLog = Array.isArray(db.log) && typeof db.uid === 'string';
  logDefaults(db);
  const bf = backfillLog(db, info);
  if (bp) welcome = bp;
  // v1.60: the raise waits in the save until its party is actually on screen. Before, it lived only in
  // memory, so a launch that never reached home (puzzles didn't load, app closed mid-load) paid it silently.
  if (tu && tu.coins > 0) db.raiseDue = tu;
  unlocked = got;
  if (bp || tu || got.length || mig || bf || !hadLog) save();
}
// v1.36: What if became three parts. A player who learned the v1.35 What if (db.lessons[6].done)
// gets 6b ✓ with its coins kept (paid, so 6b never pays twice); 6a and 6c start fresh. Anything short
// of a ✓ doesn't carry over (Jonathan, 2026-11-27). The old record goes either way; a snooze moves
// to 6a (the part the card would offer next); the Extreme badge can show again once all 3 are done.
// Returns true if the db changed. Idempotent: runs on every load.
function migrateLessons(d) {
  const L = d.lessons, old = L && L[6];
  if (!old) return false;
  if (old.done) L['6b'] = { seen: 1, done: 1, at: old.at, board: 10, help: old.help || [], skipped: [], paid: 1, more: old.more || 0, mb: 0 };
  delete L[6];
  const sn = d.lessonSnooze;
  if (sn && sn[6]) { sn['6a'] ||= sn[6]; delete sn[6]; }
  if (d.lessonBadges) delete d.lessonBadges.extreme;
  return true;
}
export let welcome = null; // back pay result waiting for its one-time "Welcome to the closet" sheet
export let unlocked = []; // scenes/frames found by the launch sync, waiting for their one-time sheet
// Each is shown once: taking it empties it.
export function takeWelcome() { const w = welcome; welcome = null; return w; }
export function takeUnlocked() { const u = unlocked; unlocked = []; return u; }
// Someone else is playing: remember who, and load their save.
export function setPlayer(p, info) { flushSave(); player = p; try { localStorage.setItem(PLAYER_KEY, p); } catch {} loadDb(info); }

// ---------- saving ----------
// The save is written whole, and it grows by about 600 characters with every puzzle solved. So a paw mark doesn't write
// it each time: saveSoon() waits for a pause in the taps (SOON), at most LATEST. Everything that counts (a corgi, a
// treat, coins, a solve, leaving the board) calls save(), which writes at once; so does the app going to the background.
const SOON = 400, LATEST = 2000; // ms
let soon = null, since = 0, stopped = false, ok = true, tell = null;
export function save() {
  clearTimeout(soon); soon = null;
  if (stopped) return;
  let done = true;
  try { localStorage.setItem(me().key, JSON.stringify(db)); } catch { done = false; } // no room, or storage is off
  if (done !== ok) { ok = done; tell?.(ok); }
}
export function saveSoon() {
  const now = performance.now();
  if (soon) clearTimeout(soon); else since = now;
  soon = setTimeout(save, Math.min(SOON, Math.max(0, since + LATEST - now)));
}
export const flushSave = () => { if (soon) save(); };
// fn(true/false) when saving starts to fail, and when it works again (ui/saves.js shows it).
export function onSaveTrouble(fn) { tell = fn; if (!ok) fn(ok); }
// From here on this page writes no save: a backup was just put back, or the game is open in another tab. Until a reload.
export function stopSaving() { clearTimeout(soon); soon = null; stopped = true; }
export const savingStopped = () => stopped;

// Double-tap timing: kids get a longer window and a little finger wiggle room.
export const tapWindow = () => (db.settings.easyTap ? 560 : 380);
export const tapSlop = () => (db.settings.easyTap ? 16 : 0); // px of movement still counted as a tap
// A puzzle's saved progress, or null.
export const prog = (pid) => db.progress[pid] || null;
