// Zoomies Week: the home card, its screen, the takeover, and the sheets round a run.
// (zoomies-play.js runs a race, zoomies-results.js pays it, zoomies-replay.js runs it again.)
import { cheddarHead } from '../../art.js';
import { pawSvg } from '../../pawart.js';
import { item, ZOOM, ZOOM_MODES, zoomMode, zoomDates, zoomClose, zoomOn, zoomLive, zoomState, zoomCatchList, zoomCount, zoomLadder, zoomGoal } from '../../shop.js';
import { todayISO, addDays, pretty, clock, dayShort, dayMonth, nowLocal, tclock } from '../../util.js';
import { $, show, reduceMotion, sheet, closeSheet } from '../dom.js';
import { isKid, db, save, prog } from '../store.js';
import { coin, headLook, pips } from '../looks.js';
import { ZDATA, zoomRun } from '../puzzles.js';
import { renderHome } from '../home.js';
import { openFamily } from '../records-family.js';
import { famOn, famIn, famBoard, famAt, famTried, famLoading, famStale, famName, famLoad } from '../family-sync.js';
import { stopClock } from '../game.js';
import { play } from '../play.js';
import { partyStop } from '../party.js';
import { renderReplay } from './zoomies-replay.js';
import { zoomFlierDue, zoomUnpaid, zoomFinalDue, zoomProvWho } from './zoomies-results.js';

// Mon 2026-12-14 to Sun 2026-12-20, grown-ups only. Each day: a Cozy, Hard and Extreme run, each 3 boards (laps)
// on one clock, the same boards for everyone, raced on the family board. A wrong corgi spins the board out:
// everything flies off, the board turns and its colors reshuffle, and the lap starts again (the clock keeps
// running). zoomies.json holds the boards; shop.js the dates, states, coins and prizes; server/board.js
// zoomBoard the race.
// The grace period (v1.70, Jonathan, 2026-12-20, with Halina out of town): any run not finished on its day can
// be raced until Fri Dec 25 (finished by 3 am Dec 26) and counts for its own date. Times on a day you haven't
// raced stay hidden; results and coins are redone as catch-ups land (coins can go back: "I'm okay with you
// taking coins from my bank"); a once-a-day pop-up tells you what's left to catch up on; and the final waits
// until everyone who raced has run all 21 ("The event ends when both Halina and I are done"), or Dec 26.

// The family board's word on the week (v1.70): a board that knows the grace period (zoom.grace) says when the
// week is over, early (everyone who raced has run all 21) or at 3 am Dec 26. An older board can't, and its
// `over` (Dec 21) means nothing now, so without a board that knows, the week is over when the grace runs out.
export const zoomKnows = () => !!zb()?.grace;
export const zoomOverNow = (now = nowLocal()) => (zoomKnows() ? !!zb().over : String(now) >= zoomClose());
export const zoomEnded = () => zoomKnows() && !!zb().over; // over by the board's word (incl. an early end)
// The home card and the Zoomies screen: while a run can still be played (Mon Dec 14 until the week is over:
// 3 am Dec 26 at the latest since v1.70).
export const showZoom = () => !isKid() && !!ZDATA && zoomLive(nowLocal()) && !zoomEnded();
export const zmName = (md) => zoomMode(md).name;
// The board's view of Zoomies, if it's loaded (famBoard.zoom from /boards), and names by pid.
export const zb = () => (famIn() && famBoard?.zoom) || null;
// The Family view's Zoomies card: Dec 14 to Jan 1 (Dec 27 before v1.70).
export const zoomShownNow = () => !!ZDATA && todayISO() >= ZOOM.start && todayISO() <= ZOOM.cardEnd;

// The pill: "Ends Sun Dec 20, 11:59 pm", "2 days left" on Saturday, "Last day!" on Sunday. The catch-up days
// (v1.70): "Catch up by Fri Dec 25", "2 days left" on Thursday, "Last day to catch up!" on Friday. Between
// midnight and 3 am on Dec 26 only runs already started are left: "Finish by 3 am". (v1.65's "Start by
// midnight!" went with the grace: a run not started today can still be caught up on.)
function zoomPill(now = nowLocal()) {
  const t = now.slice(0, 10);
  if (t > ZOOM.grace) return '<b>Finish by 3 am</b>';
  if (!zoomOn(t)) return t === ZOOM.grace ? '<b>Last day to catch up!</b>' : t === addDays(ZOOM.grace, -1) ? 'Catch up · <b>2 days left</b>' : `Catch up by ${ZOOM.graceShort}`;
  if (t === ZOOM.end) return '<b>Last day!</b> · catch up till Fri';
  if (t === addDays(ZOOM.end, -1)) return 'Limited time · <b>2 days left</b>';
  return `Ends ${ZOOM.ends}`;
}
export const zoomDay = (z, date, md) => z?.days?.find((d) => d.date === date)?.modes?.[md] || null;
// "you 2–1 Halina" for two racers; "you 2 · Halina 3 · Marc 1" for more (wins over final days).
// mine: only when I've raced that mode (a final day of it), else ''.
export function seriesLine(z, md, mine0 = false) {
  const rows = z?.series?.[md]?.rows || [], me = famBoard?.me;
  if (!rows.length || (mine0 && !rows.some((x) => x.p === me))) return '';
  const mine = rows.find((x) => x.p === me) || { p: me, wins: 0 }, others = rows.filter((x) => x.p !== me);
  if (others.length === 1) return `you ${mine.wins}–${others[0].wins} ${famName(others[0].p)}`;
  if (!others.length) return `you ${mine.wins}–0`;
  return [mine, ...others].sort((a, b) => b.wins - a.wins).slice(0, 3).map((x) => `${x.p === me ? 'you' : famName(x.p)} ${x.wins}`).join(' · ');
}
// A locked Zoomies prize's goal for the Closet (v1.65), with my series score for a helmet ("you 2–1").
export function zoomGoalOf(id) {
  if (zoomEnded()) return null; // v1.70: the week ended early (everyone who raced has run all 21)
  const md = ZOOM_MODES.find((m) => m.helm === id)?.id, rows = md ? zb()?.series?.[md]?.rows || [] : [], me = famBoard?.me;
  let score = '';
  if (rows.some((x) => x.p === me)) {
    const mine = rows.find((x) => x.p === me).wins, best = Math.max(0, ...rows.filter((x) => x.p !== me).map((x) => x.wins));
    score = `you ${mine}–${best}`;
  }
  return zoomGoal(db, id, nowLocal(), score);
}
// My time on a finished run, in tenths (ze), else the saved best.
const runTenths = (p) => (p?.ze != null && p.solved ? p.ze : Math.round((p?.best || 0) * 10));
// The first run I can play right now: today's (tab order), else the oldest one to catch up on (v1.70).
export function zoomNext(now = nowLocal(), except = null) {
  if (zoomEnded()) return null;
  const t = now.slice(0, 10), ok = (pid) => pid !== except && !!zoomRun(pid.split(':')[1], zoomMode(pid.split(':')[0]).id);
  for (const m of ZOOM_MODES) { const pid = `${m.pre}:${t}`; if (ok(pid) && ['open', 'resume'].includes(zoomState(db, pid, now))) return pid; }
  return zoomCatchList(db, now).map((x) => x.pid).find(ok) || null;
}
// What's left to catch up on (v1.70): earlier days' runs that can still be raced, unless the week is over.
export const zoomCatch = (now = nowLocal()) => (isKid() || !ZDATA || zoomEnded() ? [] : zoomCatchList(db, now).filter((x) => zoomRun(x.date, x.md)));
// When the final comes (v1.70), from the board's racers (who has raced, and how many of the 21 runs each has
// posted): "Final as soon as Halina (9 to go) has raced them all, or after Fri Dec 25."
export function zoomFinalLine() {
  const z = zb(), me = famBoard?.me, runs = z?.runs || 21;
  if (!z?.racers) return `The final comes once everyone has raced all ${runs}, or after ${ZOOM.graceShort}.`;
  // My count from my own save too (a run may not have posted yet).
  const myN = Math.max(z.racers.find((x) => x.p === me)?.n || 0, ZOOM_MODES.reduce((a, m) => a + zoomCount(db, m.id), 0)), meLeft = myN < runs;
  const parts = [...(meLeft ? [`you (${runs - myN} to go)`] : []), ...z.racers.filter((x) => x.p !== me && x.n < runs).map((x) => `${famName(x.p)} (${runs - x.n} to go)`)];
  if (!parts.length) return `The final comes after ${ZOOM.graceShort}.`;
  return `Final as soon as ${parts.join(' and ')} ${parts.length > 1 || meLeft ? 'have' : 'has'} raced them all, or after ${ZOOM.graceShort}.`;
}
// Keep the race board fresh (home, the Zoomies screen): at most once a minute, while a run can be played and
// until the final has been shown. Nothing here writes the save; the results sheet pays.
export function zoomFetch() {
  if (isKid() || !ZDATA || !famIn() || famLoading) return;
  const now = nowLocal();
  if (now.slice(0, 10) > ZOOM.cardEnd || (!zoomLive(now) && !zoomUnpaid(now).length && !zoomFinalDue(now) && (db.zoomFlier || !zoomRaced()))) return; // the board drops the race after Jan 1
  if (!famStale && famBoard?.zoom && Date.now() - famAt < 120000) return;
  if (Date.now() - famTried < 60000) return;
  famLoad().then(() => {
    if (document.body.classList.contains('sheeted') || partyStop || document.querySelector('.wintro')) return;
    if ($('home').classList.contains('on')) renderHome(); else if ($('zoom').classList.contains('on')) renderZoom(); else if ($('zreplay').classList.contains('on')) renderReplay();
  });
}

// The home card (grown-ups, Mon Dec 14 until the week is over): today's three runs, the series per mode, the
// pill, and (v1.70) how many earlier races are left to catch up on; once all are run during the catch-up days,
// when the final comes.
export function zoomCard() {
  const now = nowLocal(), t = now.slice(0, 10), z = zb(), on = zoomOn(t);
  const tile = (m) => {
    const pid = `${m.pre}:${t}`, st = zoomState(db, pid, now), p = prog(pid), e = m.label.split(' ')[0];
    const txt = st === 'done' ? `✓ ${clock(runTenths(p) / 10)}` : st === 'open' ? '▶' : st === 'resume' ? `▶ lap ${(p?.zl ?? 0) + 1}` : st === 'closed' ? 'closed' : '–';
    return `<span class="wct zct s-${st}" style="--tc:${m.color}">${e} ${txt}</span>`;
  };
  const left = on ? ZOOM_MODES.filter((m) => ['open', 'resume'].includes(zoomState(db, `${m.pre}:${t}`, now))).length : 0;
  const cl = zoomCatch(now);
  const ser = z ? ZOOM_MODES.map((m) => [m, seriesLine(z, m.id, true)]).filter(([, l]) => l).map(([m, l]) => `<span>${m.name}: ${l}</span>`).join('') : '';
  const raced = ZOOM_MODES.some((m) => zoomCount(db, m.id) > 0);
  // Catch-ups show for a racer or someone on the family board (like the pop-up): during the week as a chip next
  // to today's runs (the card keeps its height, so home's buttons stay on screen), after it as a line.
  const nc = (famIn() || raced) ? cl.length : 0;
  const chip = on && nc ? `<span class="zcchip">⏪ ${nc} to catch up</span>` : '';
  const extra = !on && nc ? `<div class="zlate zcatch">⏪ ${nc} earlier race${nc === 1 ? '' : 's'} to catch up on ›</div>`
    : !on && raced ? `<div class="zlate zwait">✓ All raced! ${zoomFinalLine()}</div>` : '';
  return `<button class="wildcard zoomcard" id="go-zoom" aria-label="Zoomies Week">
    <div class="wch"><b>🏁 Zoomies Week</b>${on ? `<small class="zleft">${left ? `${left} to go` : 'All raced!'} ›</small>` : ''}<span class="wpill">${zoomPill(now)}</span></div>
    ${on ? `<div class="wcrow"><span class="wctiers">${ZOOM_MODES.map(tile).join('')}</span>${chip}</div>` : ''}
    ${extra}
    ${ser ? `<div class="zser">${ser}</div>` : famOn() && !famIn() ? '<div class="zser"><span>👪 Join the family board to race</span></div>' : ''}</button>`;
}

// The Zoomies screen: the prizes with progress, then Monday to Sunday with a button per run. During the grace
// (v1.70) an earlier day's run you haven't finished is a ⏪ Catch up button (or ▶ Resume, if started), and a
// line says when the final comes.
export function renderZoom() {
  const now = nowLocal(), t = now.slice(0, 10), z = zb(), me = famBoard?.me;
  if (isKid() || !ZDATA || zoomFlierDue()) return renderHome(); // (v1.73: the week just ended: home has the flier)
  stopClock();
  const gog = db.owned.includes('zgoggles'), cl = zoomCatch(now);
  const prizes = ZOOM_MODES.map((m) => {
    const c = zoomCount(db, m.id), paw = db.owned.includes(`paw:${m.paw}`), helm = db.owned.includes(m.helm), ser = seriesLine(z, m.id);
    return `<div class="wpz zpz${paw || helm ? ' own' : ''}"><span class="shead" style="background:${m.color}33">${cheddarHead({ head: item(m.helm).art })}</span>
      <b>${m.name}</b><span class="zpw">${pawSvg(m.paw)}${pips(c)}</span><small>${paw ? 'Paw earned ✓' : `${Math.min(7, c)} of 7 runs`}</small>
      <small class="zhs">${helm ? 'Champion! 🏆' : ser ? `🏆 ${ser}` : 'Win the best of 7'}</small></div>`;
  }).join('');
  const btn = (d, m) => {
    const pid = `${m.pre}:${d}`, st = zoomEnded() && zoomState(db, pid, now) !== 'done' ? 'missed' : zoomState(db, pid, now), p = prog(pid), run = zoomRun(d, m.id), e = m.label.split(' ')[0];
    const r = zoomDay(z, d, m.id), won = r?.winners?.includes(me), prov = won && zoomKnows() && !r.fixed;
    if (st === 'future') return `<button class="wtb s-future" disabled aria-label="${m.name} run, opens ${dayShort(d)}"><b>${e}</b><small>Opens ${dayShort(d)}</small></button>`;
    if (st === 'done') return `<button class="wtb s-done" data-pid="${pid}" style="--tc:${m.color}"><b>✓ ${clock(runTenths(p) / 10)}${won ? ' 🏆' : ''}</b><small>${prov ? `${m.name} · so far` : m.name}</small></button>`;
    if (st === 'open') return `<button class="wtb s-open" data-pid="${pid}" style="--tc:${m.color}"><b>${e} ${m.name}</b><small>${run.map((b) => b.n).join(' · ')}</small></button>`;
    if (st === 'catch') return `<button class="wtb s-catch" data-pid="${pid}" style="--tc:${m.color}"><b>⏪ ${m.name}</b><small>Catch up</small></button>`;
    if (st === 'resume') return `<button class="wtb s-open" data-pid="${pid}" style="--tc:${m.color}"><b>▶ Resume</b><small>${d === t ? `Lap ${(p?.zl ?? 0) + 1} of 3` : `Catch-up · lap ${(p?.zl ?? 0) + 1}`}</small></button>`;
    return `<button class="wtb s-lock" data-pid="${pid}"><b>${st === 'closed' ? 'closed' : 'missed'}</b><small>${m.name}</small></button>`;
  };
  const rows = zoomDates().map((d) => `<div class="wday${d === t ? ' today' : ''}${d > t ? ' later' : ''}"><div class="wdl"><b>${d === t ? 'Today' : dayShort(d)}</b><small>${dayMonth(d)}</small></div>${ZOOM_MODES.map((m) => btn(d, m)).join('')}</div>`).join('');
  const grace = !zoomOn(t);
  $('zoom').innerHTML = `
    <div class="bar"><button class="back">‹</button><h2>🏁 Zoomies Week</h2><span class="ghost"></span></div>
    <div class="wprize zprize"><span class="wpill">${zoomPill(now)}</span>
      ${cl.length ? `<div class="zcatchbox"><b>⏪ ${cl.length} race${cl.length === 1 ? '' : 's'} to catch up on</b><small>Every run still counts for its own day until ${ZOOM.graceEnds}. Times stay hidden until you race it.</small></div>` : ''}
      <div class="zgog${gog ? ' own' : ''}"><span class="shead">${cheddarHead({ ...headLook(), face: item('zgoggles').art })}</span><div><b>Racing goggles</b><small>${gog ? 'Earned ✓ Yours forever.' : 'Finish any of Monday\'s runs'}</small></div></div>
      <div class="wpzs">${prizes}</div>
      <p>Paws for all 7 runs of a mode, helmets for winning its best of 7. Prizes can't be bought, and they're gone after ${ZOOM.graceShort}.</p>
      <p class="zfinal">🏆 ${zoomFinalLine()}</p>
      ${famOn() && !famIn() ? '<button class="cta" id="z-join">👪 Join the family board to race</button>' : famIn() ? '<button class="cta alt" id="z-race">👪 See the race</button>' : ''}</div>
    <p class="wrules">3 boards on one clock · a wrong corgi spins the board out · same boards for everyone · ${grace ? '' : 'one run per mode each day · '}missed one? catch up until ${ZOOM.graceShort} · results and coins each morning, redone when a catch-up comes in</p>
    <div class="wdays">${rows}</div>`;
  $('zoom').querySelector('.back').onclick = renderHome;
  $('zoom').querySelectorAll('.wtb[data-pid]').forEach((b) => (b.onclick = () => play(b.dataset.pid)));
  if ($('z-join')) $('z-join').onclick = () => openFamily();
  if ($('z-race')) $('z-race').onclick = () => openFamily();
  show('zoom');
  zoomFetch();
  const row = $('zoom').querySelectorAll('.wday')[Math.max(0, zoomDates().indexOf(t))];
  if (row && zoomOn(t)) row.scrollIntoView({ block: 'nearest' });
}

// One time, the first launch during the week: a takeover like Wild Week's. Cheddar zooms in wearing goggles
// and knocks the home screen away, a checkered flag drops, ZOOMIES WEEK lands, then the rules in four lines,
// the prizes, Let's go / Later. Reduced motion: it just fades in.
export const FLAG = '<svg viewBox="0 0 120 96" aria-hidden="true"><rect x="6" y="4" width="6" height="90" rx="3" fill="#7A4A22"/><defs><pattern id="zchk" width="16" height="16" patternUnits="userSpaceOnUse"><rect width="16" height="16" fill="#fff"/><rect width="8" height="8" fill="#2B1830"/><rect x="8" y="8" width="8" height="8" fill="#2B1830"/></pattern></defs><path d="M12 8 C40 0 60 18 90 8 C100 5 108 6 116 9 L116 55 C108 52 100 51 90 54 C60 64 40 46 12 54 Z" fill="url(#zchk)" stroke="#2B1830" stroke-width="3" stroke-linejoin="round"/></svg>';
export function zoomIntro() {
  db.seenZoom = true;
  // v1.70: a first launch with races to catch up on says so here, and the catch-up pop-up waits until tomorrow.
  const cl = zoomCatch(), t = todayISO();
  if (cl.length) db.zoomCatchHi = t;
  save();
  const rm = reduceMotion(), home = $('home'), pic = $('scene');
  const letters = (w, d0) => [...w].map((c, i) => `<i style="--ld:${d0 + i * 70}ms">${c}</i>`).join('');
  let bg = null;
  if (!rm) { home.classList.add('wipage'); bg = document.createElement('div'); bg.className = 'wibg zibg'; bg.innerHTML = '<div class="wburst"></div>'; document.body.prepend(bg); }
  const el = document.createElement('div');
  el.id = 'zintro';
  el.className = `wintro zintro${rm ? ' still' : ''}`;
  el.setAttribute('role', 'dialog');
  el.setAttribute('aria-label', 'Zoomies Week is here');
  const head = (look) => `<span class="shead">${cheddarHead(look)}</span>`;
  el.innerHTML = `<div class="wiflash"></div>
    <div class="wiball zball"><span class="ztrail"><i></i><i></i><i></i></span>${cheddarHead({ ...headLook(), face: item('zgoggles').art })}</div>
    <div class="zflagd">${FLAG}</div>
    <div class="wibody">
      <p class="wikick">Race week!</p>
      <h1 class="wititle zititle"><span>${letters('ZOOMIES', 1050)}</span><span>${letters('WEEK', 1600)}</span></h1>
      <div class="wiheads">
        <div class="wih h0">${head({ face: item('zgoggles').art })}<b>Goggles</b><small>a Monday run</small></div>
        <div class="wih h1"><span class="shead zpawt">${pawSvg('zoomhard')}</span><b>Zoomies paws</b><small>all 7 runs</small></div>
        <div class="wih h2">${head({ head: item('zhelm-hard').art })}<b>Helmets</b><small>win the week</small></div></div>
      <div class="wicard">
        <ol class="zrules">
          <li>Every day: a <b>Cozy, Hard and Extreme run</b>, each 3 boards on one clock.</li>
          <li>A wrong corgi <b>spins the board out</b>: it turns, and the lap starts over.</li>
          <li><b>Same boards for everyone.</b> Times stay hidden until you finish.</li>
          <li>Missed a day? <b>Catch up until ${ZOOM.graceShort}.</b> Results and coins at 3 am.</li></ol>
        ${cl.length ? `<p class="zicatch">⏪ You have <b>${cl.length} race${cl.length === 1 ? '' : 's'}</b> to catch up on!</p>` : ''}
        <span class="wpill">${zoomPill()}</span>
        <button class="cta" id="zi-go">${cl.length ? 'Catch up 🏁' : 'Let\'s go 🏁'}</button><button class="cta alt" id="zi-later">Later</button>
      </div>
    </div>`;
  document.body.appendChild(el);
  if (!rm) setTimeout(() => { home.classList.add('knocked'); pic.classList.add('knocked'); if (navigator.vibrate) navigator.vibrate([30, 40, 90]); }, 450);
  let gone = false;
  const close = (then) => {
    if (gone) return;
    gone = true;
    el.classList.add('out');
    setTimeout(() => {
      el.remove();
      if (then === 'zoom') renderZoom();
      home.classList.remove('knocked', 'wipage'); pic.classList.remove('knocked');
      if (rm) return;
      const back = [then === 'zoom' ? $('zoom') : home, pic];
      back.forEach((x) => x.classList.add('dropin'));
      setTimeout(() => { back.forEach((x) => x.classList.remove('dropin')); bg?.remove(); }, 750);
    }, rm ? 200 : 300);
  };
  $('zi-go').onclick = () => close('zoom');
  $('zi-later').onclick = () => close('home');
}
// Has this player raced at all?
export const zoomRaced = () => !isKid() && ZOOM_MODES.some((m) => zoomCount(db, m.id) > 0);

// Before a run starts: what's ahead (it's a race, so the clock starts only on Go). If ballast is on and this
// player won yesterday, the sheet says so; the board's number arrives while the sheet is open.
export function zoomStartSheet(pid) {
  const [pre, date] = pid.split(':'), m = zoomMode(pre), laps = zoomRun(date, m.id);
  const late = date < todayISO(); // a catch-up (v1.70)
  const balOf = () => { const z = zb(); return z && famBoard.today === date ? z.ballast?.[m.id] | 0 : 0; };
  const [win, fin] = ZOOM_LADDER_OF(date);
  const draw = () => {
    const b = balOf();
    sheet(`<div class="zflag">${FLAG}</div><h3>${late ? '⏪ ' : ''}${m.label} run · ${dayShort(date)}${late ? ' <span class="zcu">catch-up</span>' : ''}</h3>
      <div class="zsizes">${laps.map((x, k) => `<span>Lap ${k + 1}<b>${x.n}×${x.n}</b></span>`).join('')}</div>
      ${late ? `<p class="zcunote">This is <b>${pretty(date)}</b>'s race. It counts for that day, against the same boards everyone raced: ${coin(win)} to the winner${fin ? `, ${coin(fin)} to every other finisher` : ''}. Times stay hidden until you finish.</p>` : ''}
      <p>3 boards on one clock. <b>A wrong corgi spins the board out</b>: everything flies off, the board turns, and that lap starts again while the clock keeps going.</p>
      <p>No Sniff, no Start over. You can leave and come back; finish by ${ZOOM.graceShort}.</p>
      ${b ? `<p class="zbalnote">🎒 <b>Ballast ${clock(b / 10)}</b>: you won yesterday's ${m.name} race, so each board fades in over a third of it. You can look, but not tap.</p>` : ''}
      <button class="cta" id="zs-go">Go! 🏁</button><button class="cta alt" id="zs-no">Not yet</button>`);
    $('zs-go').onclick = () => { closeSheet(); play(pid, { go: true, bal: balOf() }); };
    $('zs-no').onclick = closeSheet;
  };
  draw();
  if (famIn() && !(zb() && famBoard.today === date && Date.now() - famAt < 120000)) famLoad().then(() => { if ($('zs-go') && balOf()) draw(); });
}
// A run that can't be played now: why not.
export function zoomLockedSheet(pid, st) {
  const [pre, date] = pid.split(':'), m = zoomMode(pre);
  const body = zoomEnded() && st !== 'future' ? 'Zoomies Week is over: everyone who raced has run all 21. The results and the final are in!'
    : st === 'future' ? `This run opens on ${pretty(date)}.`
    : st === 'closed' ? `This run closed when the catch-up days ended (${ZOOM.graceEnds}, finished by 3 am).`
    : st === 'missed' ? `This was ${pretty(date)}'s run. The catch-up days ended ${ZOOM.graceEnds}.`
    : 'This run isn\'t here.';
  sheet(`<h3>${st === 'closed' ? 'Run closed' : st === 'future' ? 'Not yet!' : m ? `${m.label} run` : 'Zoomies Week'}</h3><p>${body}</p><button class="cta" id="okz">OK</button>`);
  $('okz').onclick = () => { closeSheet(); if (!showZoom()) renderHome(); };
}
// A finished run: your time and laps, and the race once it's on the board. Since v1.70 a result can still
// change until everyone has raced that day (a catch-up), so it says so.
export function zoomDoneSheet(pid) {
  const [pre, date] = pid.split(':'), m = zoomMode(pre), p = prog(pid), z = zb(), r = zoomDay(z, date, m.id), me = famBoard?.me;
  const sp = (p.zsp || []).map((c, k, a) => c - (a[k - 1] || 0));
  const mine = r?.mine ? r.rows?.find((x) => x.p === me) : null;
  const prov = mine && zoomKnows() && !r.fixed && !zoomOverNow() ? `<p class="zprov">⏳ So far: ${zoomProvWho(r)} can still race it until ${ZOOM.graceShort}.</p>` : '';
  const res = !r ? (famIn() ? '' : 'Join the family board to see the race.') : !mine ? (famIn() ? 'Waiting to send to the family board: it goes by itself (if not now, the next time the app opens).' : '') : r.final ? (r.winners?.includes(me) ? '🏆 You won this one!' : `You were #${mine.r} of ${r.rows.length}.`) : 'Results at 3 am.';
  sheet(`<h3>${m.label} run · ${dayShort(date)}${p.zlt ? ' <span class="zcu">catch-up</span>' : ''}</h3>
    <div class="ztime">${tclock(runTenths(p))}</div>
    <div class="zsplits">${sp.map((t, k) => `<span><small>Lap ${k + 1}</small><b>${tclock(t)}</b></span>`).join('')}</div>
    <p>${p.zsh ? `💥 ${p.zsh} spin-out${p.zsh === 1 ? '' : 's'}` : '✨ Clean run'}${p.zb ? ` · 🎒 ${clock(p.zb / 10)} ballast` : ''}</p>
    ${res ? `<p><b>${res}</b></p>` : ''}${r?.final ? prov : ''}
    ${famIn() ? '<button class="cta" id="zd-race">👪 See the race</button>' : ''}<button class="cta${famIn() ? ' alt' : ''}" id="zd-ok">OK</button>`);
  if ($('zd-race')) $('zd-race').onclick = () => { closeSheet(); openFamily(m.id); };
  $('zd-ok').onclick = closeSheet;
}
// A day's coins: [the winner's, every other finisher's].
export const ZOOM_LADDER_OF = (date) => [zoomLadder(date, 1), zoomLadder(date, 2)];
