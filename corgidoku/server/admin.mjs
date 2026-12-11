// Corgidoku family board admin (v1.59): list, rename and remove players.
//   node admin.mjs list
//   node admin.mjs rename <pid> "New name"
//   node admin.mjs remove <pid>
//   node admin.mjs code            makes a strong family code to paste into `wrangler secret put INVITE`
//   node admin.mjs link <code>     prints the invite link for the code (with &api=... when CORGI_API is set)
//   node admin.mjs zoom-ballast on|off   Zoomies Week ballast: on from tomorrow (this PC's date), or off; no word = show it
// Needs CORGI_API (the Worker URL) and CORGI_ADMIN (the ADMIN secret) in the environment, e.g. in PowerShell:
//   $env:CORGI_API="https://corgidoku-board.<you>.workers.dev"; $env:CORGI_ADMIN="..."; node admin.mjs list
import { randomBytes } from 'node:crypto';

const APP = 'https://brothernod.github.io/PhoneApps/corgidoku/';
const [cmd, a, b] = process.argv.slice(2);
const API = (process.env.CORGI_API || '').replace(/\/$/, ''), TOKEN = process.env.CORGI_ADMIN || '';

if (cmd === 'code') {
  // Easy to read out loud, ~60 bits: cheddar-xxxx-xxxx-xxxx (no 0/o/1/l).
  const abc = 'abcdefghijkmnpqrstuvwxyz23456789', r = randomBytes(12);
  const part = (o) => [...r.subarray(o, o + 4)].map((x) => abc[x % abc.length]).join('');
  console.log(`cheddar-${part(0)}-${part(4)}-${part(8)}`);
  process.exit(0);
}
if (cmd === 'link') {
  if (!a) { console.error('usage: node admin.mjs link <code>'); process.exit(1); }
  // With CORGI_API set, the link also carries the Worker URL, so it works before the URL is built into the app.
  console.log(`${APP}#join=${encodeURIComponent(a)}${API ? `&api=${encodeURIComponent(API)}` : ''}`);
  process.exit(0);
}
if (!API || !TOKEN) { console.error('Set CORGI_API and CORGI_ADMIN first (see the top of admin.mjs).'); process.exit(1); }

async function call(path, body) {
  const r = await fetch(API + path, { method: body ? 'POST' : 'GET', headers: { Authorization: `Bearer ${TOKEN}`, 'Content-Type': 'application/json' }, body: body ? JSON.stringify(body) : undefined });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) { console.error(`${r.status} ${j.error || ''}`); process.exit(1); }
  return j;
}
const ago = (iso) => { if (!iso) return '–'; const h = (Date.now() - Date.parse(iso)) / 36e5; return h < 1 ? 'just now' : h < 48 ? `${Math.round(h)} h ago` : `${Math.round(h / 24)} days ago`; };

if (cmd === 'list') {
  const { players } = await call('/admin/players');
  if (!players.length) console.log('Nobody has joined yet.');
  else console.table(players.map((p) => ({ pid: p.pid, name: p.name, solves: p.solves, joined: p.joined.slice(0, 10), 'last seen': ago(p.seen) })));
} else if (cmd === 'rename' && a && b) {
  const j = await call('/admin/rename', { pid: Number(a), name: b });
  console.log(`Renamed to ${j.name}. (Their phone keeps its own "Your name"; it'll show this one on the board.)`);
} else if (cmd === 'remove' && a) {
  const j = await call('/admin/remove', { pid: Number(a) });
  console.log(`Removed ${j.removed} and their posted solves. Their phone's game is untouched; it can join again with the family code.`);
} else if (cmd === 'zoom-ballast') {
  // Takes effect the next day: from tomorrow, each mode's winner of the day before carries half their margin.
  const pad = (x) => String(x).padStart(2, '0'), t = new Date(Date.now() + 864e5), tomorrow = `${t.getFullYear()}-${pad(t.getMonth() + 1)}-${pad(t.getDate())}`;
  const j = a === 'on' ? await call('/admin/zoom', { from: tomorrow }) : a === 'off' ? await call('/admin/zoom', { from: null }) : await call('/admin/zoom');
  console.log(j.from ? `Zoomies ballast is ON from ${j.from}: each mode's winner the day before carries half their winning margin.` : 'Zoomies ballast is OFF.');
} else {
  console.log('usage: node admin.mjs list | rename <pid> "Name" | remove <pid> | code | link <code> | zoom-ballast [on|off]');
}
