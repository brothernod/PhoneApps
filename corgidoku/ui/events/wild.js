// Wild Week: the home card, its screen, the takeover, and the share cards. (wild-play.js plays the boards.)
import { cheddarHead, cheddarLoaf, partyHat } from '../../art.js';
import { item, WILD, WILD_TIERS, wildTier, wildDates, wildOn, wildOver, wildOpen, wildCount } from '../../shop.js';
import { winStats, weekStats, winText, weekText, drawWinCard, drawWeekCard } from '../../share.js';
import { todayISO, addDays, pretty, clock, dayShort, dayMonth } from '../../util.js';
import { $, show, reduceMotion, sheet, closeSheet } from '../dom.js';
import { isKid, db, save, prog } from '../store.js';
import { dressed, headLook, shadesHead, pips } from '../looks.js';
import { WDATA, wildSet } from '../puzzles.js';
import { renderHome } from '../home.js';
import { persist } from '../game.js';
import { play } from '../play.js';
import { stopWild } from './wild-play.js';

// Mon 2026-11-23 to Sun 2026-11-29, grown-ups only. wild.json holds 3 sets a day (Cozy 2 maps, Hard 3,
// Extreme 4): one answer, several yard maps that take turns every 15 s over shared marks.
export const SWAP = 15; // seconds each map stays on screen
export const WP = (tier, date) => `${wildTier(tier).pre}:${date}`;
export const showWild = () => !isKid() && !!WDATA && wildOn(todayISO());
// The deadline pill: "Limited time · ends Sun Nov 29, 11:59 pm", then "2 days left" on Saturday, "Last day!" on Sunday.
function wildPill(t = todayISO()) {
  if (t === WILD.end) return '<b>Last day!</b> · ends 11:59 pm';
  if (t === addDays(WILD.end, -1)) return 'Limited time · <b>2 days left</b>';
  return `Limited time · ends ${WILD.ends}`;
}
// Wild puzzles open right now and not solved yet.
export const wildOpenList = (t = todayISO()) => wildDates().flatMap((d) => WILD_TIERS.filter((x) => wildOpen(db, d, x.id, t) && !prog(`${x.pre}:${d}`)?.solved).map((x) => ({ date: d, tier: x.id })));

// The rainbow home card (Default player, during the week): today's three tiers, the deadline pill
// and how many Wild puzzles are open. Tapping it opens the Wild Week screen.
export function wildCard(t) {
  const tiers = WILD_TIERS.map((x) => {
    const pid = WP(x.id, t), done = prog(pid)?.solved, open = wildOpen(db, t, x.id, t);
    return `<span class="wct ${done ? 's-done' : open ? 's-open' : 's-lock'}">${x.label.split(' ')[0]} ${done ? '✓' : open ? '▶' : '🔒'}</span>`;
  }).join('');
  const open = wildOpenList(t).length;
  return `<button class="wildcard" id="go-wild" aria-label="Wild Week, ${open} puzzles open">
    <div class="wch"><b>🕶️ Wild Week</b><span class="wpill">${wildPill(t)}</span></div>
    <div class="wcrow"><span class="wctiers">${tiers}</span><small>${open ? `${open} open` : 'All caught up!'} ›</small></div></button>`;
}
export function renderWild() {
  if (!showWild()) return renderHome();
  stopWild();
  const t = todayISO();
  const prizes = WILD_TIERS.map((x) => {
    const c = wildCount(db, x.id), own = db.owned.includes(x.prize);
    return `<div class="wpz${own ? ' own' : ''}">${shadesHead(x.prize)}<b>${item(x.prize).name.replace(' rave shades', '')}</b>${pips(c)}<small>${own ? 'Earned ✓' : `${Math.min(7, c)} of 7 ${x.name}`}</small></div>`;
  }).join('');
  const btn = (d, x) => {
    const pid = WP(x.id, d), p = prog(pid), set = wildSet(d, x.id);
    if (d > t) return `<button class="wtb s-future" data-pid="${pid}" disabled aria-label="Wild ${x.name}, opens ${dayShort(d)}"><b>${x.label.split(' ')[0]}</b><small>Opens ${dayShort(d)}</small></button>`;
    if (p?.solved) return `<button class="wtb s-done" data-pid="${pid}" style="--tc:${x.color}"><b>✓ ${clock(p.best)}</b><small>${x.name}</small></button>`;
    if (!wildOpen(db, d, x.id, t)) return `<button class="wtb s-lock" data-pid="${pid}" aria-label="Wild ${x.name}, locked"><b>🔒</b><small>Beat ${WILD_TIERS[WILD_TIERS.indexOf(x) - 1].name} first</small></button>`;
    return `<button class="wtb s-open" data-pid="${pid}" style="--tc:${x.color}"><b>${x.label.split(' ')[0]} ${x.name}</b><small>${p ? 'In progress' : `${set.r.length} maps · ${set.n}×${set.n}`}</small></button>`;
  };
  const rows = wildDates().map((d) => `<div class="wday${d === t ? ' today' : ''}${d > t ? ' later' : ''}"><div class="wdl"><b>${d === t ? 'Today' : dayShort(d)}</b><small>${dayMonth(d)}</small></div>${WILD_TIERS.map((x) => btn(d, x)).join('')}</div>`).join('');
  $('wild').innerHTML = `
    <div class="bar"><button class="back">‹</button><h2>Wild Week</h2><span class="ghost"></span></div>
    <div class="wprize"><span class="wpill">${wildPill(t)}</span>
      <p>Solve all 7 Wild puzzles of a tier to win its rave shades for Cheddar. They can't be bought, and they're gone after ${WILD.ends}.</p>
      <div class="wpzs">${prizes}</div>
      <button class="cta wshare" id="wshare">📤 Share my week</button></div>
    <p class="wrules">The yard maps take turns every ${SWAP} s over one set of corgis and paws · beat Cozy to open Hard, Hard to open Extreme · double coins · no Sniff</p>
    <div class="wdays">${rows}</div>`;
  $('wild').querySelector('.back').onclick = renderHome;
  $('wshare').onclick = shareWeek;
  $('wild').querySelectorAll('.wtb[data-pid]').forEach((b) => (b.onclick = () => play(b.dataset.pid)));
  show('wild');
  // Bring the first unfinished day (a tier not yet solved, up to today) into view, below the sticky bar.
  const days = wildDates().filter((d) => d <= t);
  const first = days.find((d) => WILD_TIERS.some((x) => !prog(WP(x.id, d))?.solved)) || t;
  const row = $('wild').querySelectorAll('.wday')[wildDates().indexOf(first)];
  if (row) {
    const sc = $('wild'), box = sc.getBoundingClientRect(), r = row.getBoundingClientRect();
    const barB = sc.querySelector('.bar').getBoundingClientRect().bottom, padB = parseFloat(getComputedStyle(sc).paddingBottom) || 0;
    if (r.bottom > box.bottom - padB) sc.scrollTop += r.bottom - (box.bottom - padB) + 8;
    else if (r.top < barB) sc.scrollTop -= barB - r.top + 8;
  }
}
// One time, the first launch during the week: a full-screen takeover, since it's a special event.
// A rave-shades Cheddar cannonballs in and knocks the home screen away (it shakes, then tumbles off),
// a rainbow burst wipes out from the impact, WILD WEEK drops in letter by letter, and the three
// prize shades fly in from three sides. "Let's go" opens the Wild Week screen; "Later" sends the
// takeover away and the home screen drops back in. Reduced motion: it just fades in and out.
export function wildIntro() {
  db.seenWild = true; save();
  const rm = reduceMotion(), home = $('home'), pic = $('scene');
  const letters = (w, d0) => [...w].map((c, i) => `<i style="--ld:${d0 + i * 70}ms">${c}</i>`).join('');
  // The rainbow burst goes BEHIND the screens, so it shows as the home screen is knocked away.
  let bg = null;
  if (!rm) { home.classList.add('wipage'); bg = document.createElement('div'); bg.className = 'wibg'; bg.innerHTML = '<div class="wburst"></div>'; document.body.prepend(bg); }
  const el = document.createElement('div');
  el.id = 'wintro';
  el.className = `wintro${rm ? ' still' : ''}`;
  el.setAttribute('role', 'dialog');
  el.setAttribute('aria-label', 'Wild Week is here');
  el.innerHTML = `<div class="wiflash"></div>
    <div class="wiball"><span class="wtrail"></span>${cheddarHead({ ...headLook(), face: item('raveled').art })}</div>
    <div class="wibody">
      <p class="wikick">It's here!</p>
      <h1 class="wititle"><span>${letters('WILD', 1050)}</span><span>${letters('WEEK', 1330)}</span></h1>
      <div class="wiheads">${WILD_TIERS.map((x, k) => `<div class="wih h${k}">${shadesHead(x.prize)}<b>${item(x.prize).name.replace(' rave shades', '')}</b><small>all 7 ${x.name}</small></div>`).join('')}</div>
      <div class="wicard">
        <p>One board, several yard maps that <b>take turns every ${SWAP} seconds</b>. Your corgis and paws stay put, so learn from each map.</p>
        <p>A new Cozy, Hard and Extreme every day. <b>Beat Cozy to open Hard, Hard to open Extreme.</b> Double coins, and rave shades you can only win this week!</p>
        <span class="wpill">${wildPill()}</span>
        <button class="cta" id="wi-go">Let's go 🕶️</button><button class="cta alt" id="wi-later">Later</button>
      </div>
    </div>`;
  document.body.appendChild(el);
  // The hit lands at 0.45 s: the home screen (and the scene picture) shakes, then tumbles away.
  if (!rm) setTimeout(() => { home.classList.add('knocked'); pic.classList.add('knocked'); if (navigator.vibrate) navigator.vibrate([30, 40, 90]); }, 450);
  let gone = false;
  const close = (then) => {
    if (gone) return;
    gone = true;
    el.classList.add('out');
    setTimeout(() => {
      el.remove();
      if (then === 'wild') renderWild();
      home.classList.remove('knocked', 'wipage'); pic.classList.remove('knocked');
      if (rm) return;
      // The screen you're going to drops back in over the burst, then the burst goes.
      const back = [then === 'wild' ? $('wild') : home, pic];
      back.forEach((x) => x.classList.add('dropin'));
      setTimeout(() => { back.forEach((x) => x.classList.remove('dropin')); bg?.remove(); }, 750);
    }, rm ? 200 : 300);
  };
  $('wi-go').onclick = () => close('wild');
  $('wi-later').onclick = () => close('home');
}
// A Wild puzzle that can't be played (yet): why not.
export function wildLockedSheet(date, t) {
  const today = todayISO();
  let title = 'Not yet!', body;
  if (!t || isKid() || !WDATA || !wildSet(date, t?.id)) { title = 'Wild Week'; body = 'This puzzle isn\'t here.'; }
  else if (wildOver(today)) { title = 'Wild Week is over'; body = `It ended ${WILD.ends}. Thanks for playing!`; }
  else if (!wildOn(today) || date > today) body = `This one opens on ${pretty(date)}.`;
  else { const lower = WILD_TIERS[WILD_TIERS.indexOf(t) - 1]; body = `Beat ${dayShort(date)}'s Wild ${lower.name} first, then Wild ${t.name} opens.`; }
  sheet(`<h3>${title}</h3><p>${body}</p><button class="cta" id="okw">OK</button>`);
  $('okw').onclick = () => { closeSheet(); if (wildOver(today) || !showWild()) renderHome(); };
}
// The deadline passed while a Wild puzzle was open.
export function wildEndedSheet() {
  persist();
  sheet(`<div style="width:110px;margin:0 auto">${cheddarLoaf(dressed())}</div><h3>Wild Week is over</h3>
    <p>It ended ${WILD.ends}. Shades you earned are yours forever. Thanks for playing!</p><button class="cta" id="okwe">Home</button>`);
  $('okwe').onclick = () => { closeSheet(); renderHome(); };
}

// ---------- share cards (v1.33) ----------
// A Share button on the Wild win card (and on a solved Wild board), and "Share my week" on the Wild
// Week screen. The sheet builds the PNG first and only then enables "Share card", so the tap that
// opens the iOS share sheet is the user's own (a slow build before share() can lose it in Safari).
// No share-with-file: the picture shows with "Press and hold to save".
export const PAUSE_BTN = '<span class="e">⏸️</span><span class="lbl">Pause</span>';
export const SHARE_BTN = '<span class="e">📤</span><span class="lbl">Share</span>';
let shareUrl = null;
export function shareWin(tier, date) {
  const s = winStats(db, tier, date, wildSet, SWAP);
  if (!s) return;
  const t = wildTier(tier);
  shareSheet('Share your Wild win', () => drawWinCard(s, { ...dressed(), head: partyHat }, wildCount(db, tier)), winText(weekStats(db, wildSet, SWAP), s), `corgidoku-wild-${t.id}-${date}.png`);
}
function shareWeek() {
  const wk = weekStats(db, wildSet, SWAP);
  shareSheet('Share your Wild Week', () => drawWeekCard(wk, (id) => db.owned.includes(id), (id) => wildCount(db, id)), weekText(wk, todayISO()), 'corgidoku-wild-week.png');
}
function shareSheet(title, build, text, name) {
  sheet(`<h3>${title}</h3>
    <div class="shimg" id="shimg"><small>Getting it ready…</small></div>
    <p class="shnote" id="shnote">No spoilers: no board, map or corgi spot.</p>
    <button class="cta" id="sh-card" disabled>Getting it ready…</button>
    <button class="cta alt" id="sh-text">Share as text</button>
    <button class="cta alt" id="sh-done">Done</button>`);
  $('overlay').classList.add('top'); // above the Wild win party
  $('sh-done').onclick = closeSheet;
  let file = null;
  const note = (m) => { const x = $('shnote'); if (x) x.textContent = m; };
  const holdToSave = () => { const b = $('sh-card'); if (b) b.style.display = 'none'; note('Press and hold the picture to save or share it.'); };
  build().then((blob) => {
    if (!$('shimg')) return; // the sheet was closed
    if (shareUrl) URL.revokeObjectURL(shareUrl);
    shareUrl = URL.createObjectURL(blob);
    $('shimg').innerHTML = `<img src="${shareUrl}" alt="${title}">`;
    file = new File([blob], name, { type: 'image/png' });
    if (navigator.canShare?.({ files: [file] })) { const b = $('sh-card'); b.disabled = false; b.textContent = '📤 Share card'; }
    else holdToSave();
  }).catch(() => { if ($('shimg')) { $('shimg').innerHTML = '<small>The picture didn\'t work on this phone. The text version still does!</small>'; $('sh-card').style.display = 'none'; } });
  $('sh-card').onclick = () => {
    if (!file) return;
    navigator.share({ files: [file], title: 'Corgidoku Wild Week' }).catch((e) => { if (e?.name !== 'AbortError') holdToSave(); });
  };
  $('sh-text').onclick = () => {
    if (navigator.share) return navigator.share({ text }).catch((e) => { if (e?.name !== 'AbortError') copyText(); });
    copyText();
  };
  const copyText = () => {
    (navigator.clipboard?.writeText(text) || Promise.reject()).then(() => note('Copied! Paste it into a message.'), () => {
      $('shimg').innerHTML = `<textarea class="code" readonly>${text}</textarea>`; note('Select the text and copy it.');
    });
  };
}
