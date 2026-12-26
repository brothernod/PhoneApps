// The family board's phone side: this phone's key, what's been sent, and the calls to the server.
// It only ever writes its own storage key (corgidoku:fam). A player's save is read, never written.
import { fitOf } from '../stats.js';
import { FAM_KEY, BATCH, famState, parseInvite, boardName, sentKey, pending } from '../family.js';
import { climbsOf } from '../race.js';
import { FAMILY_API } from '../config.js';
import { esc, nowLocal } from '../util.js';
import { $ } from './dom.js';
import { isKid, nm, db, savingStopped } from './store.js';
import { zoomFetch } from './events/zoomies.js';

// Safety: everything here lives in corgidoku:fam (fam below). The player's save is only read (db.log, db.worn).
export let fam = famState(lsGet(FAM_KEY));
function lsGet(k) { try { return localStorage.getItem(k); } catch { return null; } }
const famSave = () => { try { localStorage.setItem(FAM_KEY, JSON.stringify(fam)); } catch {} };
const famApi = () => fam.api || FAMILY_API;
export const famOn = () => !isKid() && !!(famApi() || fam.key);
export const famIn = () => !!(fam.key && !fam.gone && famApi());
// famRefused (v1.65): sent keys the board refused this launch, so one sync doesn't keep resending them.
const famRefused = new Set();
export let famBoard = null, famAt = 0, famTried = 0, famLoading = false, famErr = '', famBusy = null, famStale = false; // famStale: a run of mine was posted since the board was read
export function famRefetch() { famTried = 0; } // the next look at the board fetches it fresh
// Another player on the board, by their number there: their name (ready for HTML) and outfit.
export const famName = (p) => esc(famBoard?.players?.find((x) => x.p === p)?.name || '?');
export const famFit = (p) => famBoard?.players?.find((x) => x.p === p)?.fit || {};

async function famFetch(path, body, api = famApi()) {
  if (!api) return { ok: false, status: 0, j: { error: 'net' } };
  const ac = new AbortController(), to = setTimeout(() => ac.abort(), 10000);
  try {
    const headers = { 'Content-Type': 'application/json' };
    if (fam.key && path !== '/join') headers.Authorization = `Bearer ${fam.key}`;
    const r = await fetch(api + path, { method: body ? 'POST' : 'GET', headers, body: body ? JSON.stringify(body) : undefined, signal: ac.signal, cache: 'no-store' });
    const j = await r.json().catch(() => ({}));
    if (r.status === 401 && fam.key && path !== '/join') { fam.gone = 1; famSave(); }
    return { ok: r.ok, status: r.status, j };
  } catch { return { ok: false, status: 0, j: { error: 'net' } }; } finally { clearTimeout(to); }
}

// Send what's waiting (the offline queue is simply the log minus what the server has acknowledged), the
// current outfit for the gallery, the Climb race state when it changed (v1.64), and a new board name when
// "Your name" changed. Only for the grown-up player; a kid playing on the same phone just leaves it for
// later. Never writes the player's save.
export function famSync() {
  if (savingStopped()) return; // open in another tab: that one does the talking
  if (!famIn() || isKid() || famBusy) return famBusy || Promise.resolve();
  famBusy = (async () => {
    const want = boardName(nm());
    if (want && want !== fam.mine && want !== fam.clash) {
      const r = await famFetch('/name', { name: want });
      if (r.ok) { fam.name = r.j.name; fam.mine = want; delete fam.clash; famSave(); }
      else if (r.j.error === 'name_taken') { fam.clash = want; famSave(); }
    }
    const fit = fitOf(db.worn), fitJ = JSON.stringify(fit), climbs = climbsOf(db.log, db.progress), climbsJ = JSON.stringify(climbs);
    let todo = pending(db.log, fam.sent).filter((x) => !famRefused.has(sentKey(x))), first = true;
    while (famIn() && (todo.length || (first && (fitJ !== fam.fit || climbsJ !== fam.climbs)))) {
      const batch = todo.slice(0, BATCH);
      const r = await famFetch('/sync', { entries: batch, fit, ...(climbsJ !== fam.climbs ? { climbs } : {}) });
      if (!r.ok) break;
      // v1.65: only what the board stored counts as sent. A refused entry stays queued (tried again next launch).
      // An older Worker doesn't list refusals: then the whole batch counts, as before.
      const no = new Set(Array.isArray(r.j.refused) ? r.j.refused : []);
      no.forEach((k) => famRefused.add(k));
      fam.sent.push(...batch.map(sentKey).filter((k) => !no.has(k)));
      fam.fit = fitJ;
      if (climbsJ !== fam.climbs) { fam.climbs = climbsJ; famTried = 0; }
      if (r.j.name) fam.name = r.j.name;
      famSave();
      if (batch.length) famTried = 0; // new solves on the board: the Family view fetches fresh next time
      if (batch.some((x) => x.k === 'zoom')) famStale = true; // it may have ended the week: home asks the board right away (v1.73)
      todo = todo.slice(BATCH); first = false;
    }
  })().finally(() => {
    famBusy = null;
    // A race of mine just landed and I'm already back on home or the Zoomies screen: ask the board now (v1.73).
    if (famStale && ($('home').classList.contains('on') || $('zoom').classList.contains('on'))) zoomFetch();
  });
  return famBusy;
}
export const famWaiting = () => (famIn() ? pending(db.log, fam.sent).length : 0);

export async function famLoad() {
  famLoading = true; famTried = Date.now();
  await famSync();
  const n = nowLocal();
  const r = await famFetch(`/boards?today=${n.slice(0, 10)}&now=${n.slice(0, 16)}`);
  if (r.ok) { famBoard = r.j; famAt = Date.now(); famErr = ''; famStale = false; } else famErr = r.status === 401 ? 'gone' : 'net';
  famLoading = false;
}

// Join with a code (or a pasted invite link). The name is the board name; "Your name" isn't changed.
export async function famJoin(text, name) {
  const inv = parseInvite(text);
  if (!inv) return { error: 'bad_code' };
  const api = inv.api || famApi(), nmb = boardName(name);
  if (!api) return { error: 'net' };
  if (!nmb) return { error: 'bad_name' };
  const r = await famFetch('/join', { code: inv.code, uid: db.uid, name: nmb, fit: fitOf(db.worn) }, api);
  if (!r.ok) return { error: r.j.error || 'net', name: nmb };
  fam = { ...(inv.api ? { api: inv.api } : fam.api ? { api: fam.api } : {}), key: r.j.key, pid: r.j.pid, name: r.j.name, mine: boardName(nm()), sent: [], joined: new Date().toISOString() };
  famSave();
  famBoard = null; famTried = 0;
  await famSync();
  return { ok: true };
}
