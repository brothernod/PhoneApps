// Corgidoku family board, the app side (v1.59, leaderboard plan push 3). Pure functions, no DOM, no storage:
// node tools/family.test.mjs. The server is server/worker.js.
//
// Safety (Jonathan, 2026-12-08: "make 10000% sure my sister's game doesn't wipe"): the family board never
// writes a player's save. Its whole state lives in its own key, corgidoku:fam (see FAM_KEY); it only reads
// db.log. A failed request, a bad reply or a removed player can only change corgidoku:fam.
//
// Jonathan's calls: one family code, by link or pasted in the app; each person gets their own secret key.
// A Backup restored elsewhere is the same player (corgidoku:fam travels in the Backup code). Board names
// follow "Your name", 12 characters. Only solves since v1.53 post (no backfilled ones); kids and Chill
// never post; Wild doesn't (no board uses it). Zoomies Week runs do (v1.65): the race lives on the board.

export const FAM_KEY = 'corgidoku:fam';
export const NAME_MAX = 12;
export const BATCH = 200;
const BOARD_MODES = ['cozy', 'hard', 'extreme'];
const BOARD_KINDS = ['daily', 'past', 'climb', 'bonus', 'zoom']; // zoom: a Zoomies Week run (v1.65)

// The family state, from its stored JSON (anything unreadable is a fresh state; nothing else is touched).
export function famState(raw) {
  let s = {};
  try { s = JSON.parse(raw || '{}') || {}; } catch {}
  if (typeof s !== 'object' || Array.isArray(s)) s = {};
  if (!Array.isArray(s.sent)) s.sent = [];
  return s;
}

// A Worker URL the app will talk to: https, or http on localhost for testing.
export function okApi(u) {
  try { const x = new URL(u); return x.protocol === 'https:' || (x.protocol === 'http:' && ['localhost', '127.0.0.1'].includes(x.hostname)); } catch { return false; }
}

// What someone pasted or opened: the code alone, or the whole invite link (…#join=CODE&api=URL).
export function parseInvite(text) {
  const t = String(text ?? '').trim();
  if (!t) return null;
  const m = t.match(/[#?&]join=([^&\s#]+)/);
  if (m) {
    const api = t.match(/[#?&]api=([^&\s#]+)/);
    const dec = (x) => { try { return decodeURIComponent(x); } catch { return x; } };
    const out = { code: dec(m[1]).trim() };
    if (api && okApi(dec(api[1]))) out.api = dec(api[1]).replace(/\/$/, '');
    return out.code ? out : null;
  }
  if (/\s/.test(t) || t.length > 80) return null;
  return { code: t };
}

// The board name for a player name: inner spaces collapsed, 12 characters.
export const boardName = (s) => [...String(s ?? '').replace(/[\u0000-\u001f\u007f<>]/g, '').replace(/\s+/g, ' ').trim()].slice(0, NAME_MAX).join('').trim();

// The log entries still to send: board modes and kinds only, not backfilled, each with its pass number
// (1 = the puzzle's first solve, 2+ = a re-climb after Restart Climb), minus the ones already sent.
export const sentKey = (e) => `${e.id}#${e.pass}`;
export function pending(log, sent = []) {
  const seen = {}, done = new Set(sent), out = [];
  for (const e of log || []) {
    if (!e || !e.id) continue;
    const pass = (seen[e.id] = (seen[e.id] || 0) + 1);
    if (e.bf || !BOARD_MODES.includes(e.md) || !BOARD_KINDS.includes(e.k) || !(e.t >= 0) || !e.n || !e.at) continue;
    const x = { id: e.id, k: e.k, md: e.md, at: e.at, n: e.n, t: e.t, m: e.m | 0, sl: e.sl | 0, sa: e.sa | 0, rx: e.rx ? 1 : 0, fit: e.fit || {}, v: e.v, pass };
    if (e.st != null) x.st = e.st;
    if (e.k === 'zoom') { Object.assign(x, { tt: e.tt, sp: e.sp, sh: e.sh | 0, ns: e.ns, bal: e.bal | 0 }); if (e.cu) x.cu = 1; } // cu: a catch-up (v1.70)
    if (!done.has(sentKey(x))) out.push(x);
  }
  return out;
}

// What a server error means to a person.
export function famError(code, name = '') {
  return ({
    bad_code: "That family code doesn't match. Check the code you were sent (capitals don't matter).",
    name_taken: `Someone on the family board is already called ${name || 'that'}. Pick another name.`,
    bad_name: 'Pick a name to show on the board.',
    uid_taken: 'This player is already on the family board. If you moved phones, use Settings → Restore from code with your Backup code instead. Or ask whoever runs the board to remove the old one.',
    too_many: 'Too many tries. Wait an hour and try again.',
    full: 'The family board is full.',
    no_key: "You're not on the family board anymore. You can join again.",
  })[code] || "Couldn't reach the family board. Check your connection and try again.";
}
