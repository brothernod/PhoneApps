// Corgidoku family board: a Cloudflare Worker + D1 (v1.59, leaderboard plan push 3).
// Deploy steps: server/README.md. Local: npx wrangler dev (secrets from .dev.vars).
//
// Jonathan's calls (2026-12-08):
//   - One family code (secret INVITE) lets someone join, by link or pasted in the app. Each person gets
//     their own secret key from the server; a forwarded code can only add a new player, never post as
//     someone else. Every read and write needs a player key, so nothing is public or crawlable.
//   - A Backup restored onto another phone or iPad carries the key: it's the same player. (uid, id, pass)
//     is unique, so nothing counts twice.
//   - Board names follow the app's "Your name" (12 characters, unique, case doesn't matter).
//   - Only solves logged since v1.53 post (no backfilled times). Kids and Chill never post.
//   - Today's race hides times until the asker has solved that mode's daily.
//   - Paw accuracy stays in local Records (no paw stats are stored here).
//
// Endpoints (JSON):
//   POST /join        { code, uid, name, fit }          -> { key, pid, name }
//   POST /sync        Bearer key { entries, fit, climbs } -> { added, skipped, refused, pid, name }   (climbs: v1.64, race.js;
//                     refused: v1.65, the id#pass of each entry it didn't store)
//   POST /name        Bearer key { name }               -> { name }
//   GET  /boards?today=YYYY-MM-DD&now=YYYY-MM-DDTHH:MM   Bearer key   -> { me, players, boards, zoom? }
//   GET  /admin/players            Bearer ADMIN          -> { players }
//   POST /admin/rename { pid, name } / /admin/remove { pid }   Bearer ADMIN
//   GET  /admin/zoom / POST /admin/zoom { from }   Bearer ADMIN   Zoomies ballast: on from a date, or off (null)
//
// Zoomies Week (v1.65): runs (z:, hz:, xz: ids) post like any solve. While the asker's today is Dec 14 to
// Jan 1 (Dec 27 before v1.70), /boards adds `zoom` (board.js zoomBoard): each day's race per mode, the
// best-of-7 series, and the asker's ballast for today. One extra query for the week's 21 run ids.
// The grace period (v1.70): a missed run can be raced until Fri Dec 25 (finished by 3 am Dec 26) and counts for
// its own date. A day you haven't raced stays blind until you do or the week is over; the week is over once
// everyone who raced has run all 21, or at 3 am Dec 26.
import { assemble, summarize, cleanEntry, cleanFit, cleanName, cleanClimbs, zoomBoard, zoomIds, zoomShown, BOARD_MODES, DAILY_PRE } from './board.js';

const MAX_PLAYERS = 30;
const MAX_ENTRIES = 500;
const FAILS_PER_HOUR = 20;

const hex = (buf) => [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
const sha = async (t) => hex(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(t)));
const newKey = () => hex(crypto.getRandomValues(new Uint8Array(24)).buffer);
const now = () => new Date().toISOString();

function cors(req, env) {
  const origin = req.headers.get('Origin') || '';
  const ok = String(env.ORIGINS || 'https://brothernod.github.io').split(',').map((s) => s.trim()).includes(origin);
  return ok ? { 'Access-Control-Allow-Origin': origin, 'Access-Control-Allow-Methods': 'GET, POST, OPTIONS', 'Access-Control-Allow-Headers': 'Authorization, Content-Type', 'Access-Control-Max-Age': '86400', Vary: 'Origin' } : { Vary: 'Origin' };
}
const json = (h, status, body) => new Response(JSON.stringify(body), { status, headers: { ...h, 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } });
const fail = (h, status, error, extra = {}) => json(h, status, { error, ...extra });

async function body(req) {
  const len = Number(req.headers.get('Content-Length') || 0);
  if (len > 1_000_000) return null;
  try { const t = await req.text(); return t.length > 1_000_000 ? null : JSON.parse(t); } catch { return null; }
}
const bearer = (req) => (req.headers.get('Authorization') || '').replace(/^Bearer\s+/i, '').trim();
async function player(req, env) {
  const key = bearer(req);
  if (!/^[0-9a-f]{48}$/.test(key)) return null;
  return env.DB.prepare('SELECT pid, uid, name FROM players WHERE key_hash = ?').bind(await sha(key)).first();
}
// Compare two strings without stopping at the first difference.
function same(a, b) {
  const x = new TextEncoder().encode(a), y = new TextEncoder().encode(b);
  let d = x.length ^ y.length;
  for (let i = 0; i < Math.max(x.length, y.length); i++) d |= (x[i] | 0) ^ (y[i] | 0);
  return d === 0;
}
const normCode = (c) => String(c ?? '').trim().toLowerCase();

async function join(req, env, h) {
  const b = await body(req);
  if (!b) return fail(h, 400, 'bad_request');
  const ip = req.headers.get('CF-Connecting-IP') || 'local', hour = Date.now() - 3600_000;
  const tries = await env.DB.prepare('SELECT COUNT(*) AS n FROM fails WHERE ip = ? AND at > ?').bind(ip, hour).first();
  if ((tries?.n || 0) >= FAILS_PER_HOUR) return fail(h, 429, 'too_many');
  if (!env.INVITE || !same(normCode(b.code), normCode(env.INVITE))) {
    await env.DB.batch([env.DB.prepare('INSERT INTO fails (ip, at) VALUES (?, ?)').bind(ip, Date.now()), env.DB.prepare('DELETE FROM fails WHERE at < ?').bind(hour)]);
    return fail(h, 403, 'bad_code');
  }
  const uid = String(b.uid || '');
  if (!/^[0-9a-f]{16}$/.test(uid)) return fail(h, 400, 'bad_uid');
  const name = cleanName(b.name);
  if (!name) return fail(h, 400, 'bad_name');
  if (await env.DB.prepare('SELECT 1 FROM players WHERE uid = ?').bind(uid).first()) return fail(h, 409, 'uid_taken');
  if (await env.DB.prepare('SELECT 1 FROM players WHERE name_lc = ?').bind(name.toLowerCase()).first()) return fail(h, 409, 'name_taken');
  if (((await env.DB.prepare('SELECT COUNT(*) AS n FROM players').first())?.n || 0) >= MAX_PLAYERS) return fail(h, 403, 'full');
  const key = newKey(), t = now();
  try {
    await env.DB.prepare('INSERT INTO players (uid, key_hash, name, name_lc, fit, joined, seen) VALUES (?, ?, ?, ?, ?, ?, ?)')
      .bind(uid, await sha(key), name, name.toLowerCase(), JSON.stringify(cleanFit(b.fit)), t, t).run();
  } catch { return fail(h, 409, 'name_taken'); } // a join racing another for the same name
  const row = await env.DB.prepare('SELECT pid FROM players WHERE uid = ?').bind(uid).first();
  return json(h, 200, { key, pid: row.pid, name });
}

async function sync(req, env, h, me) {
  const b = await body(req);
  if (!b || !Array.isArray(b.entries) || b.entries.length > MAX_ENTRIES) return fail(h, 400, 'bad_request');
  const t = now(), stmts = [];
  const refused = [];
  for (const x of b.entries) {
    const e = cleanEntry(x);
    // v1.65: say which ones weren't stored (as the app's sent keys, id#pass), so the phone keeps them queued
    // instead of marking the whole batch sent (a run posted to a Worker without the Zoomies code, say).
    if (!e) { refused.push(`${String(x?.id ?? '').slice(0, 40)}#${Number.isInteger(x?.pass) ? x.pass : 1}`); continue; }
    stmts.push(env.DB.prepare('INSERT OR IGNORE INTO solves (uid, id, pass, md, k, at, e, posted) VALUES (?, ?, ?, ?, ?, ?, ?, ?)')
      .bind(me.uid, e.id, e.pass, e.md, e.k, e.at, JSON.stringify(e), t));
  }
  const fit = b.fit ? JSON.stringify(cleanFit(b.fit)) : null;
  stmts.push(fit ? env.DB.prepare('UPDATE players SET seen = ?, fit = ? WHERE pid = ?').bind(t, fit, me.pid) : env.DB.prepare('UPDATE players SET seen = ? WHERE pid = ?').bind(t, me.pid));
  // The Climb race (v1.64): each phone's own Climb progress, replaced whole whenever it changes.
  const climbs = b.climbs ? cleanClimbs(b.climbs) : null;
  if (climbs) stmts.push(env.DB.prepare('UPDATE players SET climbs = ? WHERE pid = ?').bind(JSON.stringify(climbs), me.pid));
  const res = await env.DB.batch(stmts);
  const added = res.slice(0, stmts.length - 1 - (climbs ? 1 : 0)).reduce((a, r) => a + (r.meta?.changes || 0), 0);
  if (added) await resummarize(env, me);
  return json(h, 200, { added, skipped: refused.length, refused, pid: me.pid, name: me.name });
}

// The player's standing per mode, worked out from their own solves whenever something new arrives.
async function resummarize(env, me) {
  const rows = (await env.DB.prepare('SELECT e FROM solves WHERE uid = ? ORDER BY at, rowid').bind(me.uid).all()).results;
  await env.DB.prepare('UPDATE players SET summary = ? WHERE pid = ?').bind(JSON.stringify(summarize(rows.map((r) => JSON.parse(r.e)))), me.pid).run();
}

async function rename(env, h, pid, raw) {
  const name = cleanName(raw);
  if (!name) return fail(h, 400, 'bad_name');
  const other = await env.DB.prepare('SELECT pid FROM players WHERE name_lc = ?').bind(name.toLowerCase()).first();
  if (other && other.pid !== pid) return fail(h, 409, 'name_taken');
  await env.DB.prepare('UPDATE players SET name = ?, name_lc = ? WHERE pid = ?').bind(name, name.toLowerCase(), pid).run();
  return json(h, 200, { name });
}

async function boards(url, env, h, me) {
  const q = url.searchParams.get('today') || '';
  const today = /^\d{4}-\d{2}-\d{2}$/.test(q) ? q : now().slice(0, 10);
  // About 30 rows: the players with their summaries, and today's three dailies.
  const ps = (await env.DB.prepare('SELECT pid, uid, name, fit, summary, climbs FROM players ORDER BY pid').all()).results;
  const byUid = new Map(ps.map((p) => [p.uid, p.pid]));
  const ids = BOARD_MODES.map((md) => `${DAILY_PRE[md]}:${today}`);
  const rows = (await env.DB.prepare(`SELECT uid, e FROM solves WHERE id IN (?, ?, ?) AND pass = 1`).bind(...ids).all()).results;
  const parse = (s) => { try { return JSON.parse(s) || {}; } catch { return {}; } };
  const todays = rows.filter((r) => byUid.has(r.uid)).map((r) => ({ p: byUid.get(r.uid), e: parse(r.e) }));
  const out = {
    me: me.pid, today,
    players: ps.map((p) => ({ p: p.pid, name: p.name, fit: parse(p.fit), ...(p.climbs ? { climbs: parse(p.climbs) } : {}) })),
    boards: assemble(ps.map((p) => ({ p: p.pid, summary: parse(p.summary) })), todays, me.pid, today),
  };
  if (zoomShown(today)) {
    // The asker's local time decides what's final (3 am); without it, midday on their today.
    const nq = url.searchParams.get('now') || '', now = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(nq) && nq.slice(0, 10) === today ? nq.slice(0, 16) : `${today}T12:00`;
    const ids = zoomIds();
    // v1.70: in the order the board got them (posted), for the grace period's early end.
    const runs = (await env.DB.prepare(`SELECT uid, e, posted FROM solves WHERE id IN (${ids.map(() => '?').join(', ')}) AND pass = 1 ORDER BY posted, rowid`).bind(...ids).all()).results;
    out.zoom = zoomBoard(runs.filter((r) => byUid.has(r.uid)).map((r) => ({ p: byUid.get(r.uid), e: parse(r.e), posted: r.posted })), me.pid, now, await setting(env, 'zoom_ballast_from'));
  }
  return json(h, 200, out);
}

// The settings table (v1.65). Missing until schema.sql runs again after the update: then everything is off.
async function setting(env, k) {
  try { return (await env.DB.prepare('SELECT v FROM settings WHERE k = ?').bind(k).first())?.v ?? null; } catch { return null; }
}

async function admin(req, url, env, h) {
  if (!env.ADMIN || !same(bearer(req), env.ADMIN)) return fail(h, 401, 'not_admin');
  if (url.pathname === '/admin/players' && req.method === 'GET') {
    const ps = (await env.DB.prepare('SELECT p.pid, p.name, p.joined, p.seen, (SELECT COUNT(*) FROM solves s WHERE s.uid = p.uid) AS solves FROM players p ORDER BY p.pid').all()).results;
    return json(h, 200, { players: ps });
  }
  if (url.pathname === '/admin/zoom' && req.method === 'GET') return json(h, 200, { from: await setting(env, 'zoom_ballast_from') });
  const b = await body(req);
  if (!b || req.method !== 'POST') return fail(h, 400, 'bad_request');
  if (url.pathname === '/admin/zoom') {
    // Zoomies ballast: { from: 'YYYY-MM-DD' } turns it on from that date (admin.mjs sends tomorrow); { from: null } turns it off.
    if (b.from != null && !/^\d{4}-\d{2}-\d{2}$/.test(String(b.from))) return fail(h, 400, 'bad_date');
    try {
      if (b.from == null) await env.DB.prepare('DELETE FROM settings WHERE k = ?').bind('zoom_ballast_from').run();
      else await env.DB.prepare('INSERT INTO settings (k, v) VALUES (?, ?) ON CONFLICT(k) DO UPDATE SET v = excluded.v').bind('zoom_ballast_from', String(b.from)).run();
    } catch { return fail(h, 500, 'no_settings_table'); }
    return json(h, 200, { from: await setting(env, 'zoom_ballast_from') });
  }
  const pid = Number(b.pid);
  const p = await env.DB.prepare('SELECT pid, uid, name FROM players WHERE pid = ?').bind(pid).first();
  if (!p) return fail(h, 404, 'no_player');
  if (url.pathname === '/admin/rename') return rename(env, h, pid, b.name);
  if (url.pathname === '/admin/remove') {
    // Their phone's key stops working; the app then offers to join again. Their own log on the phone is untouched.
    await env.DB.batch([env.DB.prepare('DELETE FROM solves WHERE uid = ?').bind(p.uid), env.DB.prepare('DELETE FROM players WHERE pid = ?').bind(pid)]);
    return json(h, 200, { removed: p.name });
  }
  return fail(h, 404, 'not_found');
}

export default {
  async fetch(req, env) {
    const h = cors(req, env), url = new URL(req.url);
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: h });
    try {
      if (url.pathname === '/' && req.method === 'GET') return new Response('Corgidoku family board 🐾', { headers: { ...h, 'Content-Type': 'text/plain; charset=utf-8' } });
      if (url.pathname.startsWith('/admin/')) return admin(req, url, env, h);
      if (url.pathname === '/join' && req.method === 'POST') return join(req, env, h);
      const me = await player(req, env);
      if (!me) return fail(h, 401, 'no_key');
      if (url.pathname === '/sync' && req.method === 'POST') return sync(req, env, h, me);
      if (url.pathname === '/name' && req.method === 'POST') { const b = await body(req); return b ? rename(env, h, me.pid, b.name) : fail(h, 400, 'bad_request'); }
      if (url.pathname === '/boards' && req.method === 'GET') return boards(url, env, h, me);
      return fail(h, 404, 'not_found');
    } catch (err) {
      return fail(h, 500, 'server', { detail: String(err?.message || err).slice(0, 200) });
    }
  },
};
