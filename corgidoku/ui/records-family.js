// Records → Family: the shared board, joining it, and invite links. (family-sync.js talks to the server.)
import { NAME_MAX, parseInvite, boardName, famError } from '../family.js';
import { MODES } from '../config.js';
import { esc, todayISO, clock, dayMonth, one } from '../util.js';
import { $, show, sheet, closeSheet } from './dom.js';
import { isKid, nm } from './store.js';
import { headIn, fitHead } from './looks.js';
import { mode, D, useMode } from './puzzles.js';
import { renderHome } from './home.js';
import { switchPlayer } from './settings.js';
import { recMode, setRecMode, recModes, renderRecords } from './records-me.js';
import { playRopes } from './records-race.js';
import { fam, famOn, famIn, famBoard, famAt, famTried, famLoading, famErr, famRefetch, famWaiting, famLoad, famJoin } from './family-sync.js';
import { play } from './play.js';
import { flierSheet, zoomFamCard } from './events/zoomies-results.js';
import { zoomShownNow } from './events/zoomies.js';

// Records gets a Me / Family switch (grown-ups only, and only once the board exists: FAMILY_API, or an invite
// link with &api=). The Family view: everyone's current Cheddar (the gallery strip), then the player's mode
// tabs and the four boards, each with a "Just me" chip. Rules are records.js's, worked out by the Worker.
export let famView = 'me', famInvite = null, famJoinErr = '', famDraft = null;
const famJust = {};
// Records → Family, from anywhere (md: which mode's tab).
export function openFamily(md) { famView = 'fam'; renderRecords(md); }

// Records' views: 🏆 Me, 👪 Family and (v1.64) 🧗 Climbs, the Climb race.
export const famSwitch = (view) => (famOn() ? `<div class="modes three rview">${[['me', '🏆 Me'], ['fam', '👪 Family'], ['race', '🧗 Climbs']].map(([k, t]) => `<button class="mode${view === k ? ' on' : ''}" data-view="${k}">${t}</button>`).join('')}</div>` : '');
export function wireSwitch() {
  $('records').querySelectorAll('[data-view]').forEach((b) => (b.onclick = () => { if (b.dataset.view === 'race' && famView !== 'race') playRopes(); famView = b.dataset.view; renderRecords(recMode); $('records').scrollTop = 0; }));
}

export const famTime = (ms) => { const d = new Date(ms); return d.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' }); };
export function famJoinCard(code = '') {
  const gone = fam.key && fam.gone;
  return `<div class="rcard fjoin"><h4>👪 ${gone ? 'Join again?' : 'Join the family board'}</h4>
    <p class="rline">${gone ? famError('no_key') : 'Race the family on today\'s daily, fastest times, clean streaks and pace. Kids stay off it.'}</p>
    <label class="flab">Family code or invite link<input class="name" id="f-code" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="cheddar-…" value="${esc(code)}"></label>
    <label class="flab">Your name on the board<input class="name" id="f-name" maxlength="${NAME_MAX}" autocomplete="off" value="${esc(boardName(fam.name || nm()))}"></label>
    ${famJoinErr ? `<p class="bad">${esc(famJoinErr)}</p>` : ''}
    <button class="cta" id="f-join">Join 🐾</button>
    <small>Your game stays on this phone. The board gets your solve times, mistakes and Sniffs, and the outfit you wear. Never your coins, closet or paw stats.</small></div>`;
}
export function wireJoin(done) {
  const go = $('f-join');
  if (!go) return;
  go.onclick = async () => {
    go.disabled = true; go.textContent = 'Joining…';
    const code = $('f-code').value, r = await famJoin(code, $('f-name').value);
    famJoinErr = r.ok ? '' : famError(r.error, r.name);
    famDraft = r.ok ? null : code;
    if (r.ok) famInvite = null;
    done();
  };
}

// One board row: rank, Cheddar in their outfit, name and a line, the number on the right.
export function famRow(b, x, val, sub = '', tags = '', fit = x.fit) {
  const p = b.players.find((y) => y.p === x.p), mine = x.p === b.me;
  return `<div class="rrow frow${mine ? ' me' : ''}"><b class="frank">${x.r ?? ''}</b>${fitHead(fit || p?.fit || {})}
    <div class="rmid"><b>${esc(p?.name || '?')}${mine ? ' <i class="fyou">you</i>' : ''}</b>${sub ? `<span>${sub}</span>` : ''}</div>
    <div class="fright"><b>${val}</b>${tags}</div></div>`;
}
const famCard = (id, title, rows, b, empty, note = '') => {
  const just = !!famJust[id], list = just ? rows.filter((r) => r.x.p === b.me) : rows;
  return `<div class="rcard fcard"><h4>${title}<button class="fme${just ? ' on' : ''}" data-just="${id}">Just me</button></h4>
    ${list.length ? list.map((r) => r.html).join('') : `<p class="rnone">${just && rows.length ? 'You\'re not on this one yet.' : empty}</p>`}${note ? `<small>${note}</small>` : ''}</div>`;
};
const timeTag = (x) => (x.sn ? '<i class="rold">used Sniff</i>' : x.m ? `<i class="rbad">${x.m} mistake${x.m === 1 ? '' : 's'}</i>` : '<i class="rok">clean</i>');
const mName = (m) => MODES[m].label.split(' ')[1];

export function renderFamily(md) {
  const ms = recModes();
  md ||= ms.includes(recMode) ? recMode : ms.includes(mode()) ? mode() : ms[0];
  setRecMode(md);
  const top = `<div class="bar"><button class="back">‹</button><h2>👪 Family</h2><span class="ghost"></span></div>${famSwitch('fam')}`;
  let body = '';
  const b = famBoard;
  if (!famIn()) body = famJoinCard(famDraft ?? '');
  else if (!b) body = `<div class="rcard"><p class="rnone">${famLoading || !famTried ? 'Fetching the family board… 🐾' : famError('net')}</p>${!famLoading && famTried ? '<button class="cta" id="f-retry">Try again</button>' : ''}</div>`;
  else {
    const bd = b.boards[md];
    const gal = `<div class="fgal">${[...b.players].sort((x, y) => (y.p === b.me) - (x.p === b.me) || x.p - y.p).map((p) => `<div class="${p.p === b.me ? 'me' : ''}">${headIn(p.fit)}<span>${esc(p.name)}</span></div>`).join('')}</div>`;
    const tabs = `<div class="modes${ms.length > 2 ? ' three' : ''} rmodes">${ms.map((k) => `<button class="mode${k === md ? ' on' : ''}" data-rm="${k}">${MODES[k].label}</button>`).join('')}</div>`;
    // Today's daily race
    const t = bd.today, rowsT = t.solved ? t.rows.map((x) => ({ x, html: famRow(b, x, clock(x.t), `${x.n}×${x.n}`, timeTag(x)) }))
      : t.rows.map((x) => ({ x, html: famRow(b, x, '✓', 'solved it', '<i class="rold">time hidden</i>') }));
    const todayTitle = `☀️ Today's ${mName(md)} daily`;
    const todayNote = t.solved ? 'Sniff solves are listed without a rank. Resets tomorrow.' : '';
    let todayCard = famCard('today', todayTitle, rowsT, b, t.solved ? '' : 'Nobody has solved it yet. Be first!', todayNote);
    if (!t.solved) todayCard = todayCard.replace('</h4>', `</h4><p class="fhide">🙈 Times stay hidden until you solve it.</p><button class="cta fplay" id="f-play">Play today's puzzle ☀️</button>`);
    // Fastest ever, per size
    // Top 5 per size, plus your own row if you're further down.
    const fastRows = bd.fastest.flatMap(({ n, rows }) => rows.filter((x, i) => i < 5 || x.p === b.me).map((x, i) => ({ x, html: `${i === 0 || famJust.fastest ? `<div class="fsz">${n}×${n}</div>` : ''}${famRow(b, x, clock(x.t), x.d ? `${dayMonth(x.d)} ${x.k === 'daily' ? 'daily' : '(past day)'}` : '', timeTag(x))}` })));
    const fastCard = famCard('fastest', '⏱️ Fastest ever', fastRows, b, 'Solve a daily (or a past day) without Sniff to get on it.', 'Dailies and past days, no Sniff. Mistakes are allowed and shown.');
    // Clean streaks
    const stRows = bd.streaks.map((x) => ({ x, html: famRow(b, x, `${x.cur}<span class="funit">now</span>`, `best ${x.best}`, '', null) }));
    const stCard = famCard('streaks', '✨ Clean streaks', stRows, b, 'Solve a daily on its day to start one.', 'Dailies in a row, each on its day with no mistakes and no Sniff.');
    // Pace
    const pcRows = bd.pace.map((x) => ({ x, html: famRow(b, x, `${one(x.typical)}<span class="funit">s/step</span>`, `best ${one(x.best)} · ${x.count} solve${x.count === 1 ? '' : 's'}`) }));
    const pcCard = famCard('pace', '🐾 Pace per step', pcRows, b, 'Solve any board without Sniff to get a pace.', 'Usually = the middle of your last 10 solves (seconds per logic step), so big and small boards compare fairly.');
    const wait = famWaiting();
    const foot = `<p class="ffoot">${famErr === 'net' ? '📴 Offline · ' : ''}Updated ${famTime(famAt)}${wait ? ` · ${wait} solve${wait === 1 ? '' : 's'} waiting to send` : ''}<br>On the board as <b>${esc(fam.name || '')}</b>${fam.clash ? ` · <span class="bad">“${esc(fam.clash)}” is taken; change Your name in Settings</span>` : ''}. Only solves since v1.53 count. Paw stats stay on your phone.</p>`;
    body = gal + tabs + (zoomShownNow() ? zoomFamCard(md) : '') + todayCard + fastCard + stCard + pcCard + foot;
  }
  $('records').innerHTML = top + body;
  $('records').querySelector('.back').onclick = renderHome;
  wireSwitch();
  $('records').querySelectorAll('[data-rm]').forEach((x) => (x.onclick = () => { renderFamily(x.dataset.rm); $('records').scrollTop = 0; }));
  $('records').querySelectorAll('[data-just]').forEach((x) => (x.onclick = () => { famJust[x.dataset.just] = !famJust[x.dataset.just]; renderFamily(md); }));
  if ($('f-play')) $('f-play').onclick = () => { useMode(md); play(D(todayISO())); };
  if ($('records').querySelector('[data-flier]')) $('records').querySelector('[data-flier]').onclick = flierSheet;
  $('records').querySelectorAll('[data-zgo]').forEach((x) => (x.onclick = () => play(x.dataset.zgo)));
  if ($('f-retry')) $('f-retry').onclick = () => { famRefetch(); renderFamily(md); };
  wireJoin(() => renderFamily(md));
  show('records');
  if (famIn() && !famLoading && Date.now() - famTried > 30000) famLoad().then(() => { if (famView === 'fam' && $('records').classList.contains('on')) renderFamily(recMode); });
}

// An invite link (…#join=CODE, maybe &api=URL) opened the app. On an iPhone or iPad in a Safari tab, the
// Home Screen app keeps separate saves, so offer to copy the invite instead of joining the Safari copy.
export function famLinkCheck() {
  if (!/[#&]join=/.test(location.hash)) return;
  const inv = parseInvite(location.hash);
  try { history.replaceState(null, '', location.pathname + location.search); } catch {}
  if (inv) famInvite = inv;
}
const iosTab = () => (/iP(hone|od|ad)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)) && !(navigator.standalone === true || matchMedia('(display-mode: standalone)').matches);
export function famInviteSheet() {
  const inv = famInvite;
  if (isKid()) switchPlayer('main'); // the board is for the grown-up player
  const link = `${location.origin}${location.pathname}#join=${encodeURIComponent(inv.code)}${inv.api ? `&api=${encodeURIComponent(inv.api)}` : ''}`;
  if (famIn()) {
    famInvite = null;
    sheet(`<h3>You're on the family board 👪</h3><p>This phone is already on it as <b>${esc(fam.name || nm())}</b>.</p><button class="cta" id="fi-open">Open the board</button><button class="cta alt" id="fi-no">OK</button>`);
    $('fi-open').onclick = () => { closeSheet(); openFamily(); };
    $('fi-no').onclick = closeSheet;
    return;
  }
  if (iosTab()) {
    sheet(`<h3>Play from your Home Screen? 📱</h3><p>On iPhone and iPad, Corgidoku on the Home Screen keeps its own saves, separate from Safari.</p>
      <p>If that's where you play: copy the invite, open Corgidoku from your Home Screen, then go to <b>🏆 Records → 👪 Family</b> and paste it.</p>
      <button class="cta" id="fi-copy">📋 Copy invite</button><button class="cta alt" id="fi-here">I play here in Safari</button>`);
    $('fi-copy').onclick = async () => { try { await navigator.clipboard.writeText(link); $('fi-copy').textContent = 'Copied ✓'; } catch { $('fi-copy').outerHTML = `<textarea class="code" readonly>${esc(link)}</textarea>`; } };
    $('fi-here').onclick = () => famJoinSheet(inv);
    return;
  }
  famJoinSheet(inv);
}
function famJoinSheet(inv, err = '') {
  sheet(`<h3>Join the family board 👪</h3><p>Race the family on today's daily, fastest times, clean streaks and pace.</p>
    <label class="flab">Your name on the board<input class="name" id="fj-name" maxlength="${NAME_MAX}" autocomplete="off" value="${esc(boardName(nm()))}"></label>
    ${err ? `<p class="bad">${esc(err)}</p>` : ''}<button class="cta" id="fj-go">Join 🐾</button><button class="cta alt" id="fj-no">Not now</button>
    <p class="wksmall">Your game stays on this phone. The board gets your solve times, mistakes and Sniffs, and your outfit.</p>`);
  $('fj-no').onclick = () => { famInvite = null; closeSheet(); };
  $('fj-go').onclick = async () => {
    $('fj-go').disabled = true; $('fj-go').textContent = 'Joining…';
    const r = await famJoin(`#join=${encodeURIComponent(inv.code)}${inv.api ? `&api=${encodeURIComponent(inv.api)}` : ''}`, $('fj-name').value);
    if (!r.ok) return famJoinSheet(inv, famError(r.error, r.name));
    famInvite = null; closeSheet(); openFamily();
  };
}
