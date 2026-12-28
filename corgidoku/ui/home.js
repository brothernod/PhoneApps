// The home screen, switching modes on it, and the sheets that can open over it at launch.
import { cheddarLoaf, partyHat, coinIcon, closetIcon } from '../art.js';
import { pawSvg } from '../pawart.js';
import { item, priceFor, weekPlan } from '../shop.js';
import { VERSION, MODES, YARD_COLORS } from '../config.js';
import { esc, todayISO, pretty, clock } from '../util.js';
import { $, show, reduceMotion, sheet, closeSheet } from './dom.js';
import { me, isKid, nm, isHalina, db, welcome, unlocked, takeWelcome, takeUnlocked, save, prog } from './store.js';
import { coin, dressed, sceneThumb, miniBoard } from './looks.js';
import { BDATA, PUZ, modesFor, mode, D, bonusUnlocked, ensureBonus, useMode, levelName, dailyFor, streak, solvedCount, climbLevel } from './puzzles.js';
import { bonusCard, playBonus, renderPast, renderClimb } from './climb.js';
import { help, extremeIntro } from './help.js';
import { settings } from './settings.js';
import { renderCloset } from './closet.js';
import { PAW_KINDS } from './closet-paws.js';
import { unlockSheet } from './unlocks.js';
import { renderRecords } from './records-me.js';
import { famInvite, famInviteSheet } from './records-family.js';
import { famIn, famLoading } from './family-sync.js';
import { play } from './play.js';
import { partyStop, raiseParty } from './party.js';
import { renderTricks } from './tricks.js';
import { showWild, wildCard, renderWild, wildIntro } from './events/wild.js';
import { zoomFlierDue, zoomFlier, zoomResultsDue, zoomResults, zoomCatchDue, zoomCatchSheet } from './events/zoomies-results.js';
import { showZoom, zb, zoomFetch, zoomCard, renderZoom, zoomIntro } from './events/zoomies.js';
import { freshCopy } from './update.js';

// ---------- special days ----------
function specialBanner(iso) {
  if (isKid()) return ''; // these messages are for Halina
  // Only Cozy goes easy during recovery week, so Hard and Extreme just point there.
  const cozy = mode() === 'cozy';
  // The get-well message is personal, so it only shows when the Default player is named Halina.
  if (iso === '2026-11-11' && isHalina()) return `Thinking of you today, ${esc(nm())} 💗<small>Cheddar is keeping your spot warm. ${cozy ? 'Easy puzzles all week while you rest.' : 'Cozy has easy puzzles all week if you want a gentle one.'}</small>`;
  if (iso > '2026-11-11' && iso <= '2026-11-17') return `Cozy rainbow week 🌈<small>${cozy ? 'Easy, gentle puzzles while you rest up.' : 'Cozy is extra gentle this week if you want an easy one.'} Cheddar approves.</small>`;
  if (iso.slice(5) === '06-15' && isHalina()) return `Happy Birthday, ${esc(nm())}! 🎂🌈<small>Cheddar made you a special puzzle today.</small>`;
  return '';
}

// ---------- switching modes on home (v1.44) ----------
// Swipe left/right anywhere on home to go to the next/previous mode (same order as the tabs), or tap
// a tab. The mode-dependent cards (.menu, .stats) follow the finger, then slide out and the new
// mode's cards slide in from the side the finger came from. Tabs show ✓ once today's daily is done.
const SLIDE = '.menu,.stats';
const modeStep = (dir) => { const ms = modesFor(); return ms[ms.indexOf(mode()) + dir] || null; };
function pickMode(m, dir) {
  if (!m || m === mode()) return;
  const ms = modesFor();
  dir ||= Math.sign(ms.indexOf(m) - ms.indexOf(mode())) || 1;
  const go = () => {
    useMode(m); renderHome();
    if (!reduceMotion()) $('home').querySelectorAll(SLIDE).forEach((el) => { el.style.setProperty('--sx', `${dir * 70}px`); el.classList.add('slin'); el.addEventListener('animationend', () => el.classList.remove('slin'), { once: true }); });
    if (mode() === 'extreme' && !db.seenExtreme) extremeIntro();
  };
  const out = [...$('home').querySelectorAll(SLIDE)];
  if (reduceMotion() || !out.length) return go();
  out.forEach((el) => { el.style.transition = 'transform .13s ease-in, opacity .13s ease-in'; el.style.transform = `translateX(${-dir * 90}px)`; el.style.opacity = '0'; });
  setTimeout(go, 130);
}
export function homeSwipe() {
  const h = $('home');
  let on = false, lock = null, sx = 0, sy = 0, dx = 0, t0 = 0, live = [];
  const reset = (anim) => live.forEach((el) => { el.style.transition = anim ? 'transform .2s ease-out, opacity .2s ease-out' : ''; el.style.transform = ''; el.style.opacity = ''; });
  h.addEventListener('touchstart', (e) => {
    on = false;
    if (e.touches.length !== 1 || !h.classList.contains('on') || document.body.classList.contains('sheeted') || h.classList.contains('wipage')) return;
    const p = e.touches[0];
    if (p.clientX < 24 || p.clientX > innerWidth - 24) return; // leave Safari's edge swipe (back/forward) alone
    on = true; lock = null; sx = p.clientX; sy = p.clientY; dx = 0; t0 = performance.now(); live = [...h.querySelectorAll(SLIDE)];
  }, { passive: true });
  h.addEventListener('touchmove', (e) => {
    if (!on) return;
    const p = e.touches[0]; dx = p.clientX - sx; const dy = p.clientY - sy;
    if (!lock && Math.hypot(dx, dy) > 10) lock = Math.abs(dx) > Math.abs(dy) * 1.2 ? 'x' : 'y';
    if (lock !== 'x') return;
    e.preventDefault();
    if (reduceMotion()) return;
    const x = modeStep(dx < 0 ? 1 : -1) ? dx : dx / 4; // rubber band past the first/last mode
    live.forEach((el) => { el.style.transition = 'none'; el.style.transform = `translateX(${x}px)`; el.style.opacity = String(1 - Math.min(Math.abs(x) / 500, 0.4)); });
  }, { passive: false });
  const end = () => {
    if (!on) return;
    on = false;
    if (lock !== 'x') return;
    const dir = dx < 0 ? 1 : -1, next = modeStep(dir), fast = Math.abs(dx) / (performance.now() - t0) > 0.4;
    if (next && (Math.abs(dx) > 70 || (fast && Math.abs(dx) > 30))) pickMode(next, dir);
    else reset(true);
  };
  h.addEventListener('touchend', end);
  h.addEventListener('touchcancel', () => { if (on && lock === 'x') reset(true); on = false; });
}

// ---------- home ----------
export function renderHome() {
  const t = todayISO();
  const p = prog(D(t));
  const dp = dailyFor(t);
  const lvl = climbLevel();
  const banner = specialBanner(t);
  const birthday = isHalina() && t.slice(5) === '06-15';
  const look = dressed();
  if (!look.head && birthday) look.head = partyHat;
  $('home').innerHTML = `
    ${isKid() ? '' : `<button class="coins" id="go-coins" aria-label="${db.coins} coins">${coin(db.coins)}</button>`}
    <div class="title">Corgidoku</div>
    <div class="subtitle">Cheddar's puzzle yard for ${esc(nm())}</div>
    <div class="modes${modesFor().length > 2 ? ' three' : ''}">${modesFor().map((k) => { const dn = !!prog(`${MODES[k].d}:${t}`)?.solved;
      return `<button class="mode${k === mode() ? ' on' : ''}" data-m="${k}"${dn ? ` aria-label="${MODES[k].label.split(' ')[1]}, today's puzzle done"` : ''}>${MODES[k].label}${dn ? '<i class="dn">✓</i>' : ''}</button>`; }).join('')}</div>
    <div class="hero-row"><div class="kidname${nm().length > 8 ? ' long' : ''}" style="--kc:${me().color || 'var(--pink)'}">${esc(nm())}</div>
      <div class="hero kid">${cheddarLoaf(look)}</div></div>
    ${isKid() ? piggyBank() : ''}
    ${banner ? `<div class="banner">${banner}</div>` : ''}
    ${showWild() ? wildCard(t) : ''}
    ${showZoom() ? zoomCard() : ''}
    <div class="menu">
      <button class="big${p?.solved ? ' done' : ''}" id="go-daily"><div class="ico" style="background:#FFE0F0">☀️</div>
        <div><b>Today's puzzle</b><span>${pretty(t)} · ${p?.solved ? `solved in ${clock(p.best)}` : `${dp.n}×${dp.n} · ${p ? 'in progress' : levelName(dp)}`}</span></div></button>
      ${bonusUnlocked() ? '<div class="pair">' : ''}<button class="big" id="go-climb"><div class="ico" style="background:#E6DDFF">🧗‍♀️</div>
        <div><b>${MODES[mode()].climb}</b><span>${lvl > PUZ.campaign.length ? 'Summit reached! 🏔️' : `Hold ${lvl} of ${PUZ.campaign.length}`}</span></div></button>
      ${bonusUnlocked() ? `${bonusCard('go-bonus', true)}</div>` : ''}
    </div>
    <div class="stats">
      <div class="stat"><b>${streak()}</b><span>Day streak</span></div>
      <div class="stat"><b>${solvedCount()}</b><span>Solved</span></div>
      <button class="stat rec" id="go-rec" aria-label="Records"><b>🏆</b><span>Records</span></button>
    </div>
    <div class="row">
      <button class="pill" id="go-past"><span class="e">📅</span>Past days</button>
      <button class="pill" id="go-help"><span class="e">❓</span>How to play</button>
      <button class="pill" id="go-tricks"><span class="e">🎓</span>Tricks</button>
      <button class="pill" id="go-closet"><span class="e">${closetIcon()}</span>Closet</button>
      <button class="pill gear" id="go-set" aria-label="Settings">⚙️</button>
    </div>
    <button class="ver" id="ver">v${VERSION}</button>`;
  $('go-daily').onclick = () => play(D(t));
  $('go-climb').onclick = renderClimb;
  if ($('go-bonus')) $('go-bonus').onclick = playBonus;
  if (bonusUnlocked() && !BDATA[mode()]) { const m = mode(); ensureBonus(m).then((d) => { if (d && m === mode() && $('home').classList.contains('on')) renderHome(); }); }
  $('go-past').onclick = renderPast;
  $('go-rec').onclick = () => renderRecords();
  $('go-help').onclick = () => help();
  $('go-tricks').onclick = renderTricks;
  $('go-set').onclick = settings;
  $('go-closet').onclick = () => renderCloset();
  if ($('go-wild')) $('go-wild').onclick = renderWild;
  if ($('go-zoom')) $('go-zoom').onclick = () => renderZoom();
  if ($('go-coins')) $('go-coins').onclick = () => renderCloset();
  if ($('go-piggy')) $('go-piggy').onclick = () => { const g = item(db.goal); g && !db.owned.includes(g.id) ? renderCloset(PAW_KINDS.includes(g.slot) ? 'paws' : g.slot, g.id) : renderCloset(); };
  document.querySelectorAll('.mode').forEach((b) => (b.onclick = () => pickMode(b.dataset.m)));
  // Tap the version to drop any cached copy and reload fresh.
  $('ver').onclick = () => { $('ver').textContent = 'refreshing…'; freshCopy(); };
  show('home');
  zoomFetch(); // Zoomies Week: keep the race board fresh for the card and the morning results
  if (partyStop) return; // a coin party is up (home redrew under it): the next sheet waits for its Later
  if (document.querySelector('.wintro')) return; // a takeover is up
  if (famInvite) famInviteSheet();
  else if (welcome) welcomeSheet();
  else if (db.raiseDue) raiseParty();
  else if (unlocked.length) unlockSheet(takeUnlocked());
  else if (showWild() && !db.seenWild) wildIntro();
  else if (showZoom() && !db.seenZoom) zoomIntro();
  else if (zoomFlierDue()) zoomFlier(); // v1.73: the week is over: the flier, then the last coins and helmets
  else if (!isKid() && zoomResultsDue()) zoomResults();
  // v1.70: during the week, the board's first answer comes before the rest (its results and the catch-up
  // pop-up first, then the weekly welcome); zoomFetch draws home again once it's in, or once it fails.
  else if (!isKid() && showZoom() && famIn() && famLoading && !zb()) {}
  else if (zoomCatchDue(t)) zoomCatchSheet(); // v1.70: races from earlier days still to run, once a day
  else if (!db.seenPaws && !pawNewsShown) pawNews();
  else if (!isKid() && db.weekYay) weekYay(); // v1.79: the 5th day just earned the bonus
  else if (!isKid() && (db.weekHi || '') < t) weekHi(t);
}

// The weekly welcome (v1.58, Jonathan): how far along this week's 5-of-7 bonus is, for grown-ups (kids have
// no weekly bonus). Since v1.78 only on Monday and, once a day, after a missed day this week, until the bonus
// is earned: every day was too much for someone who plays daily. It doesn't suggest a puzzle either.
const DOW = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];
const weekPips = (w) => w.days.map((d, i) => `<span class="wkp ${d.state}"><i>${d.state === 'done' ? '✓' : ''}</i><small>${DOW[i]}</small></span>`).join('');
function weekHi(t = todayISO()) {
  db.weekHi = t; save();
  const w = weekPlan(db, t);
  if (!w.show) return;
  const h = new Date().getHours(), hello = h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening', icon = h < 12 ? '☀️' : h < 17 ? '🌤️' : '🌙';
  const spare = w.left - w.need, s = (k) => (k === 1 ? '' : 's');
  const line = !w.possible ? `<b>${w.done} of ${w.goal}</b> days this week, so the bonus will have to wait. A fresh week starts Monday!`
    : w.done === 0 && w.left === 7 ? `New week! Solve a daily on <b>${w.goal} of 7 days</b> for <b>${coin(w.coins)}</b>. You can miss two.`
    : `<b>${w.done} of ${w.goal}</b> days this week. ${w.need} more for <b>${coin(w.coins)}</b>. ${spare ? `You can miss ${spare} more day${s(spare)}.` : 'Every day left counts!'}`;
  sheet(`<h3>${hello}, ${esc(nm())}! ${icon}</h3><div class="wkpips">${weekPips(w)}</div><p>${line}</p>
    <p class="wksmall">Any mode's daily counts, solved on its own day.</p>
    <button class="cta" id="wk-later">Got it</button>`);
  $('wk-later').onclick = closeSheet;
}
// The week's bonus, earned (v1.79, Jonathan): the same card with its 5 checks popping in, the first time home shows
// after the 5th day. db.weekYay is the day that earned it (payout, shop.js), kept until this is on screen.
function weekYay() {
  const w = weekPlan(db, db.weekYay);
  sheet(`<h3>You did it, ${esc(nm())}! 🎉</h3><div class="wkpips yay">${weekPips(w)}</div>
    <div class="earn">${coinIcon()} +${w.coins} coins<span>for playing ${w.goal} days this week</span></div>
    <button class="cta" id="wk-later">Yay!</button>`);
  $('wk-later').onclick = closeSheet;
  delete db.weekYay; save();
}

// "New: paws in the closet!" (v1.47): a pop-up on home, once per launch, until the player has opened
// the Closet's Paws tab (db.seenPaws, set there). Later = ask again next time the app opens.
let pawNewsShown = false;
const PAW_NEWS = [['gold', 5], ['glow', 1], ['fireworks', 4], ['cow', 2], ['holo', 6]];
function pawNews() {
  pawNewsShown = true;
  const kid = isKid();
  sheet(`<div class="pnews">${PAW_NEWS.map(([look, y]) => `<span class="cell" style="background:${YARD_COLORS[y]}">${pawSvg(look)}</span>`).join('')}</div>
    <h3>New: paws! 🐾</h3>
    <p>${kid ? 'Cheddar\'s closet has new paw marks: shiny gold, cow spots, glowing paws and fireworks. Save up for one!'
      : 'Give your paw marks a new look in the Closet: bold colors, gold, cow spots, glowing paws, fireworks and more.'}</p>
    ${kid ? '' : '<p>Both your paws can have a look of their own: <b>No corgi</b> and <b>Maybe</b>.</p>'}
    <button class="cta" id="pn-go">See the paws ${closetIcon()}</button><button class="cta alt" id="pn-later">Later</button>`);
  $('pn-go').onclick = () => { closeSheet(); renderCloset('paws'); };
  $('pn-later').onclick = closeSheet;
}

// Kids' piggy bank on the home screen: a bar that fills toward the item they picked to save for,
// instead of a coin number. No goal yet (or it's bought): a nudge to pick one in the Closet.
function piggyBank() {
  const g = item(db.goal);
  if (!g || db.owned.includes(g.id)) return `<button class="piggy" id="go-piggy"><span class="pthumb">${coinIcon(true)}</span>
    <div><b>Pick something to save up for!</b><small>Tap to visit the closet</small></div></button>`;
  const cost = priceFor(g, true), ready = db.coins >= cost, pct = Math.min(100, Math.round((db.coins / cost) * 100));
  return `<button class="piggy${ready ? ' ready' : ''}" id="go-piggy" aria-label="Saving for the ${g.name.toLowerCase()}, ${pct}% there">
    <span class="pthumb"><svg viewBox="${g.thumb}">${g.art}</svg></span>
    <div><b>${ready ? `You can get the ${g.name.toLowerCase()}! 🎉` : `Saving up for the ${g.name.toLowerCase()}`}</b><div class="pbar"><i style="width:${pct}%"></i></div></div>${coinIcon(true)}</button>`;
}

// One time per player, the first launch with the shop: show the back pay.
function welcomeSheet() {
  const w = takeWelcome();
  const u = takeUnlocked(); // scenes and frames their Climb progress already earned
  const kid = isKid();
  sheet(`<div style="width:120px;margin:0 auto">${cheddarLoaf(dressed())}</div><h3>Welcome to the closet!</h3>
    <p>Solve puzzles to earn coins, then spend them on outfits for Cheddar. Hints are free in Chill and Cozy; in Hard and Extreme, where to look costs ${coin(5)} / ${coin(10)} and the answer ${coin(20)} / ${coin(40)} more.</p>
    ${w.coins || w.start ? `<div class="earn">${coinIcon()} +${w.coins + w.start} coins${w.coins ? `<span>for ${w.puzzles} puzzle${w.puzzles === 1 ? '' : 's'} you already solved${w.start ? `, plus ${w.start} to start` : ''}</span>` : `<span>to start you off</span>`}</div>` : ''}
    <p>${kid ? 'Everything in the closet is half price for you!' : 'Your best result on each puzzle pays once. Today\'s daily and the high Climb holds pay the most, and mistakes cost a share.'}</p>
    ${u.length ? `<p>Your climbing also earned:</p><div class="ulist">${u.map(({ kind, it }) => `<div>${kind === 'scene' ? sceneThumb(it) : `<div class="fthumb" style="margin:0 auto 4px">${miniBoard(it, 54)}</div>`}${kind === 'scene' ? it.name : `${it.name} frame`}</div>`).join('')}</div>` : ''}
    <button class="cta" id="w-open">Open the closet ${closetIcon()}</button><button class="cta alt" id="w-later">Later</button>`);
  $('w-open').onclick = () => { closeSheet(); renderCloset('head'); };
  $('w-later').onclick = closeSheet;
}
