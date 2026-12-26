// Zoomies Week results: the morning's coins, catch-ups, the final, the flier, and the Family view's race card.
import { cheddarLoaf, coinIcon } from '../../art.js';
import { ZOOM, ZOOM_MODES, zoomMode, zoomDates, zoomFinal, zoomOn, zoomState, zoomCount, zoomLadder, zoomSettle, zoomPaid, zoomHelmet } from '../../shop.js';
import { fitOf } from '../../stats.js';
import { flierData, flierText, drawFlier } from '../../flier.js';
import { esc, todayISO, addDays, clock, dayShort, dayMonth, nowLocal, tclock, fmtN } from '../../util.js';
import { $, reduceMotion, sheet, closeSheet } from '../dom.js';
import { isKid, nm, db, save } from '../store.js';
import { coin, dressed, fitHead } from '../looks.js';
import { ZDATA } from '../puzzles.js';
import { renderHome } from '../home.js';
import { famRow } from '../records-family.js';
import { famIn, famBoard, famLoading, famName, famFit } from '../family-sync.js';
import { coinParty } from '../party.js';
import { zoomKnows, zoomOverNow, zoomEnded, showZoom, zmName, zb, zoomDay, seriesLine, zoomCatch, zoomFinalLine, renderZoom, FLAG, zoomRaced } from './zoomies.js';

// ---------- the closing flier (v1.73) ----------
// Jonathan, 2026-12-22: "As soon as she finished the open races can you close out the event with an announcement
// flier?" The board already ends the week the moment everyone who raced has run all 21 (v1.70), or at 3 am Dec 26.
// Each racer's phone then shows this once, first thing on home, before the last results, coins and helmets: one
// picture (flier.js), the same on every phone. It's held until it's been closed (db.zoomFlier), it also shows if the
// final came up on an older version, and the Family tab can open it again while the board still has the race.
let flierBusy = false, flierFailed = false;
const flierNow = () => { const z = zb(); return !isKid() && ZDATA && z?.over && zoomOverNow() ? flierData(z, (p) => famBoard.players?.find((x) => x.p === p)?.name || '?', (p) => (p === famBoard.me ? fitOf(db.worn) : famFit(p))) : null; };
export const zoomFlierDue = () => !db.zoomFlier && !flierFailed && zoomRaced() && !!flierNow();
export async function zoomFlier() {
  if (flierBusy) return;
  flierBusy = true;
  const d = flierNow(), done = () => { flierBusy = false; };
  let url = null;
  try { url = URL.createObjectURL(await drawFlier(d)); } catch { flierFailed = true; done(); return renderHome(); } // no picture: the results sheet still says it all
  // They left home (or something opened) while it was drawn: next time.
  if (!$('home').classList.contains('on') || document.querySelector('.wintro') || document.body.classList.contains('sheeted')) { URL.revokeObjectURL(url); return done(); }
  const rm = reduceMotion(), el = document.createElement('div'), next = zoomResultsDue();
  el.id = 'zflier';
  el.className = `wintro zflier${rm ? ' still' : ''}`;
  el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', 'Zoomies Week results');
  el.innerHTML = `<div class="zfl"><img class="zflimg" id="zflimg" src="${url}" alt="${esc(flierText(d))}"><button class="cta" id="zf-ok">${next ? 'Collect my winnings 🏆' : 'Woohoo! 🎉'}</button></div>`;
  document.body.appendChild(el);
  if (!rm) el.insertAdjacentHTML('afterbegin', `<div class="zflc" aria-hidden="true">${[...Array(30)].map((_, i) => `<i style="left:${((i * 61.8) % 100).toFixed(1)}%;--d:${((i * 0.73) % 2.6).toFixed(2)}s;--x:${((i * 53) % 90) - 45}px;--r:${(i * 97) % 360}deg;background:${i % 3 ? ['#FF5FA8', '#FFD23C', '#46B3FF', '#3FD98B', '#FF9F45'][i % 5] : 'repeating-conic-gradient(#1B1036 0 25%,#fff 0 50%) 0 0/8px 8px'}"></i>`).join('')}</div>`);
  if (navigator.vibrate) navigator.vibrate([40, 40, 90]);
  $('zf-ok').onclick = () => {
    if (el.classList.contains('out')) return;
    db.zoomFlier = todayISO(); save();
    el.classList.add('out');
    setTimeout(() => { el.remove(); URL.revokeObjectURL(url); done(); renderHome(); }, rm ? 200 : 300);
  };
}
// The Family tab's "See the flier": the same picture on a sheet.
export function flierSheet() {
  const d = flierNow();
  if (!d) return;
  sheet(`<div class="zflbox" id="zflbox"><small>Getting it ready…</small></div><button class="cta" id="zf-close">Close</button>`);
  $('zf-close').onclick = closeSheet;
  drawFlier(d).then((b) => { if (!$('zflbox')) return; const u = URL.createObjectURL(b); $('zflbox').innerHTML = `<img src="${u}" alt="${esc(flierText(d))}">`; $('zflbox').firstChild.onload = () => URL.revokeObjectURL(u); },
    () => { if ($('zflbox')) $('zflbox').innerHTML = `<p>${esc(flierText(d))}</p>`; });
}

// ---------- Zoomies results (each morning after 3 am), catch-up updates (v1.70) and the final ----------
// My finished runs whose day's results are out (3 am) but that were never paid. They pay once the board has the
// result with me in it (offline, or not posted yet: they wait).
export const zoomUnpaid = (now = nowLocal()) => (isKid() || !ZDATA ? [] : zoomDates().flatMap((d) => ZOOM_MODES.filter((m) => zoomState(db, `${m.pre}:${d}`, now) === 'done' && zoomFinal(d, now) && !zoomPaid(db, d, m.id)).map((m) => ({ date: d, md: m.id }))));
// The final is due once the week is over: since v1.70 that's when everyone who raced has run all 21 (the board
// says so), or 3 am Dec 26. db.zoomFinal 2 = shown by v1.70+; a 1 (a v1.65-v1.69 phone showing it on Dec 21 by
// the old rules) doesn't count, so the real final still comes.
export const zoomFinalDue = (now = nowLocal()) => !isKid() && !!ZDATA && db.zoomFinal !== 2 && (zoomFinal(ZOOM.end, now) || zoomEnded()) && ZOOM_MODES.some((m) => zoomCount(db, m.id) > 0);
const zoomFinalNow = (z = zb(), now = nowLocal()) => !!z && zoomFinalDue(now) && zoomOverNow(now) && !!z.over;
// What the results sheet has to settle (v1.70): each of my finished runs whose day's results are out and that
// the board has with me in it, when it was never paid, when it's now worth something else (a catch-up beat me:
// the coins go back; db.paid keeps what was paid), or when someone's catch-up on it hasn't been shown to me yet
// (db.zoomSeen: 'date:mode:pid').
function zoomDue(z, now = nowLocal()) {
  if (!z || isKid() || !ZDATA) return [];
  const me = famBoard?.me, seen = new Set(db.zoomSeen || []), out = [];
  for (const d of zoomDates()) for (const m of ZOOM_MODES) {
    if (zoomState(db, `${m.pre}:${d}`, now) !== 'done') continue;
    const r = zoomDay(z, d, m.id);
    if (!r?.final || !r.mine || !Array.isArray(r.winners) || !r.winners.length || !r.rows?.some((x) => x.p === me)) continue;
    const place = r.winners.includes(me) ? 1 : 2, owed = zoomLadder(d, place), was = db.paid?.[`zr:${d}:${m.id}`];
    const news = r.rows.filter((x) => x.cu && x.p !== me && !seen.has(`${d}:${m.id}:${x.p}`));
    if (was == null || was !== owed || news.length) out.push({ date: d, md: m.id, r, place, owed, was: was ?? null, news });
  }
  return out;
}
export function zoomResultsDue() {
  const z = zb();
  if (!z) return false;
  const now = nowLocal();
  return zoomDue(z, now).length > 0 || zoomFinalNow(z, now);
}
// Who could still change a day's result (v1.70): the racers who haven't run it yet ("others" if nobody else
// has raced at all).
export function zoomProvWho(r) {
  const done = new Set((r?.rows || []).map((x) => x.p)), me = famBoard?.me;
  const left = (zb()?.racers || []).filter((x) => x.p !== me && !done.has(x.p)).map((x) => famName(x.p));
  return left.length ? left.join(' and ') : 'others';
}
// A podium: 2nd, 1st, 3rd, with heads, names and times.
function podium(r) {
  const top = r.rows.slice(0, 3), me = famBoard?.me;
  const spot = (x, k) => (x ? `<div class="zpd p${k}${x.p === me ? ' me' : ''}">${fitHead(x.fit || famFit(x.p))}<b>${x.p === me ? 'You' : famName(x.p)}</b><small>${tclock(x.t)}</small><i>${x.r}</i></div>` : '<div class="zpd"></div>');
  return `<div class="zpod">${spot(top[1], 2)}${spot(top[0], 1)}${spot(top[2], 3)}</div>`;
}
// The results sheet: new results (each morning, or as soon as a catch-up of mine is on the board), fixes when a
// catch-up changed what a result is worth (v1.70: coins can go back), others' catch-ups on races I ran, and
// the final once the week is over. A coin party when it adds up to more coins; a plain sheet otherwise.
export function zoomResults() {
  const z = zb(), now = nowLocal(), me = famBoard.me, t = now.slice(0, 10);
  const due = zoomDue(z, now);
  const fin = zoomFinalNow(z, now);
  const seen = new Set(db.zoomSeen || []);
  let total = 0;
  const rows = due.map(({ date, md, r, place, owed, was, news }) => {
    const m = zoomMode(md), win = place === 1, c = zoomSettle(db, date, md, place);
    total += c;
    news.forEach((x) => seen.add(`${date}:${md}:${x.p}`));
    const mine = r.rows.find((x) => x.p === me), others = r.rows.length - 1;
    const how = win ? (r.winners.length > 1 ? 'A shared win! 🏆' : others ? `You won by ${tclock(r.margin)}! 🏆` : 'You won (the only finisher) 🏆') : `${famName(r.winners[0])} won by ${tclock(r.margin)} · you #${mine.r}`;
    // v1.70: what changed. Someone's catch-up, a coin fix (what was paid → what it's worth now), still open.
    const who = news.map((x) => famName(x.p)).join(' and ');
    const fix = was != null && was !== owed ? `<small class="zfix">${c < 0 ? '🪙 Back to the bank' : '🪙 Topped up'}: you'd been paid ${was}, it's worth ${owed} now</small>` : '';
    const cu = news.length ? `<small class="zculine">⏪ ${who} caught up on this race${!fix && win ? ', and you held on!' : ''}</small>` : '';
    const prov = zoomKnows() && !r.fixed && !fin ? `<small class="zprov">⏳ So far: ${zoomProvWho(r)} can still race it until ${ZOOM.graceShort}</small>` : '';
    const amt = c > 0 ? `+${c}` : c < 0 ? `−${-c}` : was == null ? '+0' : `✓ ${owed}`;
    return { date, news: news.length > 0, fresh: was == null, html: `<div class="crow zres${c < 0 ? ' zneg' : ''}"><div class="ctop"><b>${m.label} · ${dayShort(date)}${mine?.cu ? ' ⏪' : ''}</b><span>${amt}</span></div>${podium(r)}
      <small>${how}${mine.sh ? ` · 💥 ${mine.sh}` : ' · ✨ clean'}</small>${cu}${fix}${prov}${seriesLine(z, md) ? `<small>Series: ${seriesLine(z, md)}</small>` : ''}</div>` };
  });
  db.zoomSeen = [...seen];
  let helmets = [];
  const champs = [];
  const html = rows.map((x) => x.html);
  if (fin) {
    db.zoomFinal = 2;
    // The champions podium (v1.65): a trophy card per mode raced, the champion's Cheddar in that mode's helmet
    // and racing goggles, the series score; then Sunday's results with the coins.
    for (const m of ZOOM_MODES) {
      const s = z.series[m.id];
      if (!s?.rows?.some((x) => x.p === me)) continue;
      const ch = s.champions || [], mine = ch.includes(me);
      const heads = ch.map((p) => { const f = p === me ? fitOf(db.worn) : famFit(p); return `<div class="zch${p === me ? ' me' : ''}"><span class="zcup">🏆</span>${fitHead({ ...f, head: m.helm, face: 'zgoggles' })}<b>${p === me ? 'You' : famName(p)}</b></div>`; }).join('');
      champs.push(`<div class="zchamp" style="--tc:${m.color}"><div class="zchl">${m.label} · best of 7</div><div class="zchs">${heads}</div>
        <div class="zchsc">${seriesLine(z, m.id)}</div><div class="zchw">${ch.length > 1 ? `Shared title: ${ch.map((p) => (p === me ? 'you' : famName(p))).join(' and ')}!` : mine ? 'You\'re the champion!' : `${famName(ch[0])} takes the helmet`}</div></div>`);
      if (mine) { const it = zoomHelmet(db, m.id); if (it) helmets.push(it); }
    }
    if (champs.length) html.unshift(`<div class="zchamps">${champs.join('')}</div>${rows.length ? `<div class="zchsun">${rows.every((x) => x.date === ZOOM.end) ? 'Sunday\'s race' : 'The last results'}</div>` : ''}`);
  }
  save();
  const y = addDays(t, -1);
  // Others' catch-ups (no new results of mine): "Halina caught up!" when it's one person.
  const catchers = [...new Set(due.flatMap((x) => x.news.map((n) => n.p)))];
  const onlyNews = rows.length && rows.every((x) => !x.fresh);
  // (No emoji in the party's title: its gradient text would turn one into a silhouette.)
  const title = fin ? 'Zoomies Week final' : onlyNews ? (catchers.length === 1 ? `${famName(catchers[0])} caught up!` : 'Zoomies update')
    : rows.every((x) => x.date === y) ? 'Yesterday\'s Zoomies' : rows.every((x) => x.date < y) ? 'Catch-up results' : 'Zoomies results';
  const after = () => (helmets.length ? helmetSheet(helmets, renderHome) : renderHome());
  if (total > 0) return coinParty({ title, total, sub: fin ? 'and the week is done!' : 'from the race ladder', cls: 'zcp', rows: `<div class="crows">${html.join('')}</div>`, buttons: [['zr-ok', 'Woohoo! 🎉', false, after]] });
  const back = total < 0 ? `<p class="zback"><b>−${fmtN(-total)} ${coinIcon(true)}</b><small>back to the bank: a catch-up counts for its own day${db.coins < 0 ? `, so you're at ${fmtN(db.coins)} until more coins come in` : ''}</small></p>` : '';
  sheet(`<div class="zflag">${FLAG}</div><h3>${title}${fin ? ' 🏆' : onlyNews ? ' ⏪' : ''}</h3>${back}<div class="crows zplain">${html.join('')}</div><button class="cta" id="zr-ok">OK</button>`);
  $('zr-ok').onclick = () => { closeSheet(); after(); };
}
// "Champion helmet!": Wear it / Later, one sheet per helmet.
function helmetSheet(list, done) {
  const [it, ...rest] = list;
  const next = () => { closeSheet(); if (rest.length) helmetSheet(rest, done); else done?.(); };
  sheet(`<div class="wnew">${cheddarLoaf({ ...dressed(), head: it.art })}</div><h3>Champion helmet! 🏆</h3>
    <p><b>${it.name}</b>: you won the ${zmName(it.zoom)} best of 7. A Zoomies Week 2026 prize: it can't be bought, and it stays in your closet forever.</p>
    <button class="cta" id="zh-wear">Wear it</button><button class="cta alt" id="zh-later">Later</button>`);
  $('zh-wear').onclick = () => { db.worn.head = it.id; save(); next(); };
  $('zh-later').onclick = next;
}

// ---------- the catch-up pop-up (v1.70) ----------
// Jonathan, 2026-12-20: "Might need a pop up on her screen notifying her that she has missed races to run from
// before the current day. Tell her to catch up." Once a day (db.zoomCatchHi), for a grown-up on the family board
// (or who has raced) with races from earlier days still to run: how many, which, what's up for grabs, and until
// when. Catch up opens the Zoomies screen; Later waits until tomorrow.
export function zoomCatchDue(t = todayISO()) {
  if (isKid() || !showZoom() || (db.zoomCatchHi || '') >= t) return false;
  if (!famIn() && !ZOOM_MODES.some((m) => zoomCount(db, m.id) > 0)) return false;
  if (famIn() && famLoading && !zb()) return false; // the board's first answer comes first (results to settle, who's done)
  return zoomCatch().length > 0;
}
export function zoomCatchSheet() {
  const t = todayISO(), cl = zoomCatch();
  db.zoomCatchHi = t; save();
  const grid = zoomDates().filter((d) => cl.some((x) => x.date === d)).map((d) => `<span class="zcd"><b>${dayShort(d)}</b><i>${ZOOM_MODES.filter((m) => cl.some((x) => x.date === d && x.md === m.id)).map((m) => `<em style="--tc:${m.color}" aria-label="${m.name}">${m.label.split(' ')[0]}</em>`).join('')}</i></span>`).join('');
  const pot = cl.reduce((a, x) => a + zoomLadder(x.date, 1), 0);
  const raced = ZOOM_MODES.some((m) => zoomCount(db, m.id) > 0);
  sheet(`<div class="zflag">${FLAG}</div><h3>Catch up, ${esc(nm())}! ⏪</h3>
    <p>${raced ? 'You' : 'Zoomies Week isn\'t over for you! You'} have <b>${cl.length} race${cl.length === 1 ? '' : 's'}</b> from earlier days still to run. Cheddar saved your spot on the track: each one counts for its own day.</p>
    <div class="zcgrid">${grid}</div>
    <p class="zcpot"><b>${coin(fmtN(pot))}</b> up for grabs, plus the champion helmets</p>
    <p>${t > ZOOM.grace ? '<b>Finish by 3 am</b>: the catch-up days are over' : t === ZOOM.grace ? '<b>Today is the last day</b> to catch up' : `Race them by <b>${ZOOM.graceEnds}</b>`}. Times stay hidden until you finish each one, and the results and coins update as you go.</p>
    <p class="zcfin">🏆 ${zoomFinalLine()}</p>
    <button class="cta" id="zc-go">Catch up now 🏁</button><button class="cta alt" id="zc-later">Later</button>`);
  $('zc-go').onclick = () => { closeSheet(); renderZoom(); };
  $('zc-later').onclick = closeSheet;
}

// ---------- the Family view's Zoomies card (Dec 14 to Jan 1, each mode tab) ----------
// Today's run (hidden until you finish it, with Start today's run), what's left to catch up on (v1.70: who has
// finished those, but no times), the results (the winner, time, margin; "so far" while a catch-up could still
// change one), and the series.
export function zoomFamCard(md) {
  const z = famBoard?.zoom;
  if (!z) return '';
  const me = famBoard.me, now = nowLocal(), t = now.slice(0, 10), m = zoomMode(md), over = zoomOverNow(now);
  // A day's times show once I've raced it, or the week is over (v1.70). A board older than v1.70 sends them after
  // 3 am, so the app holds them back itself while I can still catch up on that day.
  const seeIt = (r) => !!r?.mine || over;
  const row = (x, sub = '') => famRow(famBoard, x, x.hid ? '✓' : tclock(x.t), x.hid ? 'finished, time hidden' : sub || (x.sh ? `💥 ${x.sh} spin-out${x.sh === 1 ? '' : 's'}` : '✨ clean'), x.hid ? '<i class="rold">time hidden</i>' : x.bal ? `<i class="rold">🎒 ${clock(x.bal / 10)}</i>` : '', x.fit || famFit(x.p));
  let h = `<div class="rcard fcard zfcard" style="--tc:${m.color}"><h4>🏁 Zoomies · ${m.name}</h4>`;
  // Today's run, during the week.
  const r0 = zoomOn(t) ? zoomDay(z, t, md) : null;
  if (r0 && !r0.final) {
    const st = zoomState(db, `${m.pre}:${t}`, now);
    h += `<div class="zfh">Today · ${dayMonth(t)}${r0.mine ? ' · <span>results at 3 am</span>' : ''}</div>`;
    if (!r0.mine) h += '<p class="fhide">🙈 Times stay hidden until you finish your run.</p>';
    if (['open', 'resume'].includes(st) && !zoomEnded()) h += `<button class="cta fplay" data-zgo="${m.pre}:${t}">${st === 'open' ? 'Start today\'s run 🏁' : 'Finish your run 🏁'}</button>`;
    h += r0.rows.length ? r0.rows.map((x) => row(seeIt(r0) ? x : { p: x.p, fit: x.fit, hid: 1 })).join('') : '<p class="rnone">Nobody has finished yet. Be first!</p>';
  }
  // v1.70: the races of earlier days still to catch up on in this mode, oldest first.
  const cl = zoomCatch(now).filter((x) => x.md === md);
  if (cl.length) {
    h += `<div class="zfh">Catch up · <span>until ${ZOOM.graceShort}</span></div>
      <p class="fhide">⏪ ${cl.length === 1 ? 'One race' : `${cl.length} races`} to catch up on: ${cl.map((x) => dayShort(x.date)).join(', ')}. It counts for its own day, and times stay hidden until you race it.</p>`;
    for (const x of cl) {
      const others = (zoomDay(z, x.date, md)?.rows || []).filter((y) => y.p !== me);
      if (others.length) h += `<div class="zfday zhid"><b>${dayShort(x.date)}</b><span>🙈 ${others.map((y) => famName(y.p)).join(' & ')} finished · time hidden</span></div>`;
    }
    h += `<button class="cta fplay" data-zgo="${cl[0].pid}">Catch up: ${dayShort(cl[0].date)}'s run 🏁</button>`;
  }
  // Results, newest first: days whose results are out and that I can see.
  const past = zoomDates().filter((d) => { const r = zoomDay(z, d, md); return r?.final && seeIt(r) && r.rows?.length && r.winners?.length; }).reverse();
  if (past.length) h += `<div class="zfh">Results</div>${past.map((d) => {
    const r = zoomDay(z, d, md), w = r.rows[0], second = r.rows[1], prov = zoomKnows() && !r.fixed && !over;
    return `<div class="zfday"><b>${dayShort(d)}</b>${fitHead(w.fit || famFit(w.p))}<span>🏆 ${r.winners.map((p) => (p === me ? 'You' : famName(p))).join(' & ')} <b>${tclock(w.t)}</b>${second && r.winners.length === 1 ? ` · by ${tclock(r.margin)}` : ''}${w.cu ? ' ⏪' : ''}${prov ? ' <i class="zfprov">so far</i>' : ''}</span></div>`;
  }).join('')}`;
  const s = z.series?.[md], champs = over ? s?.champions : null;
  if (s?.rows?.length) h += `<div class="zfser">🏆 Best of 7: <b>${seriesLine(z, md)}</b>${champs ? ` · Champion: <b>${champs.map((p) => (p === me ? 'you' : famName(p))).join(' & ')}</b>` : !over ? ' <i class="zfprov">so far</i>' : ''}</div>`;
  if (over && flierNow()) h += '<button class="cta alt fplay" data-flier>See the flier 🏁</button>';
  h += `<small>3 boards on one clock, the same for everyone. Lowest time wins each day; most wins takes the week. ${over ? 'The week is over: thanks for racing!' : `Missed one? Catch up until ${ZOOM.graceShort}: it counts for its own day.${t >= ZOOM.end ? ` ${zoomFinalLine()}` : ''}`}${z.ballastOn ? ' 🎒 Ballast is on: yesterday\'s winner sits out half the margin.' : ''}</small></div>`;
  return h;
}
