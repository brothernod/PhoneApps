// Wild Week on the board: maps that take turns, and the Wild win party.
import { cheddarHead, cheddarLoaf, partyHat, coinIcon } from '../../art.js';
import { item, WILD, WILD_TIERS, WILD_CLEAN, wildTier, wildOver, wildOpen, wildCount } from '../../shop.js';
import { RAINBOW } from '../../config.js';
import { todayISO, clock, dayShort } from '../../util.js';
import { $, reduceMotion } from '../dom.js';
import { db, prog } from '../store.js';
import { dressed, headLook, shadesHead, pips } from '../looks.js';
import { renderHome } from '../home.js';
import { shadesSheet } from '../unlocks.js';
import { G, stopClock, persist, persistSoon, say } from '../game.js';
import { paintYards } from '../board.js';
import { play } from '../play.js';
import { ratingRow } from '../win.js';
import { partyStop, setParty, wildSparks, fireworks, boardParty } from '../party.js';
import { SWAP, WP, wildOpenList, wildEndedSheet, PAUSE_BTN, SHARE_BTN, shareWin } from './wild.js';

const WCHIP = ['#FF5FA8', '#46B3FF', '#3FD98B', '#FF9F45']; // map A-D chip colors

// Every SWAP seconds the yard map under the shared marks changes: a quick flip of the board (the new
// map is painted at the halfway point) and a short buzz. Taps and Undo are ignored from 0.3 s before
// to 0.3 s after a swap. The swap timer stops while paused, while a sheet is open and in the background.
let wloop = null;
export const wLock = () => !!G?.wild && !G.solved && (G.wild.paused || performance.now() < G.wild.lockUntil || G.wild.left < 0.3);
export function stopWild() { if (wloop) clearInterval(wloop); wloop = null; }
export function startWild() {
  stopWild();
  if (!G?.wild || G.solved) return;
  let last = performance.now();
  wloop = setInterval(() => {
    const now = performance.now(), dt = Math.min(1, (now - last) / 1000);
    last = now;
    const W = G?.wild;
    if (!W || G.solved || !$('play').classList.contains('on')) return stopWild();
    if (wildOver(todayISO())) { stopWild(); stopClock(); return wildEndedSheet(); }
    if (!W.paused && !document.hidden && !document.body.classList.contains('sheeted')) {
      W.left -= dt;
      if (W.left <= 0) wildSwap();
    }
    drawWildTimer();
  }, 100);
}
function wildSwap() {
  const W = G.wild;
  W.cur = (W.cur + 1) % W.maps.length;
  W.left = SWAP;
  if (G.best == null) W.flips++; // Start over and Snack break don't reset it (the clock doesn't either)
  W.lockUntil = performance.now() + 300;
  persistSoon();
  const paintNow = () => { if (!G?.wild) return; G.reg = W.maps[W.cur]; paintYards(); drawChips(); };
  const b = $('board');
  if (reduceMotion()) paintNow();
  else { b.classList.remove('flip'); void b.offsetWidth; b.classList.add('flip'); setTimeout(paintNow, 180); }
  if (navigator.vibrate) navigator.vibrate(25);
}
// Back to map A with a full timer (Start over, Snack break).
export function wildReset() {
  const W = G?.wild;
  if (!W) return;
  W.cur = 0; W.left = SWAP; W.paused = false; W.lockUntil = 0;
  G.reg = W.maps[0];
  paintYards(); drawChips(); setWildPause(false);
}
// Map chips: "Map A", "Map B", "Map C" (Extreme: just A B C D), the one on screen ringed in its color.
export function drawChips() {
  const W = G?.wild, el = $('wchips');
  if (!W || !el) return;
  const four = W.maps.length > 3;
  el.innerHTML = W.maps.map((_, k) => `<span class="wchip${k === W.cur ? ' on' : ''}" style="--c:${WCHIP[k]}"><i></i>${four ? '' : 'Map '}${'ABCD'[k]}</span>`).join('');
  el.setAttribute('aria-label', `Map ${'ABCD'[W.cur]} of ${W.maps.length}`);
}
// The rainbow bar drains over SWAP seconds; the last 3 seconds turn pink and pulse, and the board glows.
export function drawWildTimer() {
  const W = G?.wild, bar = $('wbar');
  if (!W || !bar) return;
  const live = !G.solved;
  const soon = live && !W.paused && W.left <= 3;
  bar.style.transform = `scaleX(${live ? Math.max(0, W.left / SWAP) : 0})`;
  $('wleft').textContent = G.solved ? 'Solved' : W.paused ? 'Paused' : `${Math.max(0, Math.ceil(W.left))}s`;
  $('wtimer').classList.toggle('soon', soon);
  $('wtimer').classList.toggle('off', !live || W.paused);
  $('bframe')?.classList.toggle('wsoon', soon);
}
// Pause covers the board (no studying a map for free) and stops the clock and the swap timer.
export function setWildPause(p) {
  const W = G?.wild;
  if (!W || (G.solved && p)) return;
  W.paused = p;
  $('wcover')?.classList.toggle('on', p);
  const b = $('wpause');
  if (b) b.innerHTML = p ? '<span class="e">▶️</span><span class="lbl">Resume</span>' : PAUSE_BTN;
  drawWildTimer();
  if (p) persist();
}

// ---------- the Wild win party ----------
function wildNext(date, tier) {
  const k = WILD_TIERS.findIndex((x) => x.id === tier), t = todayISO();
  // The tier this solve just opened, else the first open, unsolved Wild puzzle (earliest day first).
  const up = WILD_TIERS[k + 1];
  if (up && wildOpen(db, date, up.id, t) && !prog(WP(up.id, date))?.solved) return { date, tier: up.id };
  return wildOpenList(t)[0] || null;
}
// Longer than the normal win, and it builds with the tier ("it's much harder after all"):
// 1. on the board (about 2.5 s): the rainbow wave twice, every corgi hops, sparkles burst out;
// 2. the overlay: a spinning rainbow burst, falling confetti and flying party-hat corgis that rain
//    down spinning and zoom across (Cozy 14, Hard 24, Extreme 36); the card pops in 1 s later;
// 3. Extreme adds fireworks on one canvas behind the card;
// 4. everything keeps going until a button is tapped. Reduced motion: just the card and numbers.
export function wildWin(earned, got) {
  const t = wildTier(G.wild.tier), maps = G.wild.maps.length, pid = G.pid, date = G.key;
  drawChips(); drawWildTimer();
  if ($('wpause')) $('wpause').innerHTML = SHARE_BTN; // the board's Pause becomes Share
  say('Every corgi is cozy on every map! 🎉');
  const rm = reduceMotion();
  boardParty();
  // Sparkles bursting out of the whole board, twice.
  const burst = () => { const r = $('board')?.getBoundingClientRect(); if (r) wildSparks(r, 30); };
  if (!rm) { burst(); setTimeout(burst, 1200); }
  const shades = got.filter((g) => g.kind === 'shades');
  const next = wildNext(date, t.id);
  const elapsed = G.elapsed, mistakes = G.mistakes;
  setTimeout(() => {
    if (G?.pid !== pid || !$('play').classList.contains('on')) { if (shades.length) shadesSheet(shades); return; } // they already left the board
    const clean = mistakes === 0, base = t.daily * 2, bonus = clean ? WILD_CLEAN : 0;
    const count = wildCount(db, t.id), owned = db.owned.includes(t.prize);
    const look = { ...dressed(), head: partyHat };
    const parts = earned.coins ? `${t.name} ${t.daily} × 2 = ${base}${clean ? `, clean bonus 3 × 2 = ${bonus}` : ''}` : 'Already paid: a replay earns nothing new';
    const nextBtn = next ? `<button class="cta" id="wp-next">Wild ${wildTier(next.tier).name} for ${dayShort(next.date)} ▶</button>` : '';
    const el = document.createElement('div');
    el.id = 'wparty';
    el.className = `wparty t-${t.id}${rm ? ' still' : ''}`;
    el.innerHTML = `<div class="wburst"></div>${t.id === 'extreme' && !rm ? '<canvas class="fw" id="fw"></canvas>' : ''}<div class="wfly" id="wfly"></div>
      <div class="wwin" role="dialog" aria-label="Wild win">
        <div class="wdog">${cheddarLoaf(look)}</div>
        <h2>WILD WIN!</h2>
        <p>One answer, ${maps} maps, all solved in <b>${clock(elapsed)}</b> with ${mistakes} mistake${mistakes === 1 ? '' : 's'}.</p>
        <div class="wcoins"><b>+<span id="wcount">${rm ? earned.coins : 0}</span> ${coinIcon(true)}</b><small>${parts}</small></div>
        <div class="wprog">${shadesHead(t.prize)}<div><b>${item(t.prize).name}: ${Math.min(7, count)} of 7</b>${pips(count)}<small>${owned ? 'Earned! They\'re yours forever. 🎉' : `Solve all 7 ${t.name} Wild puzzles by ${WILD.ends}`}</small></div></div>
        ${db.settings.research ? ratingRow() : ''}
        ${nextBtn}<button class="cta alt" id="wp-share">📤 Share</button><button class="cta ${next ? 'alt' : ''}" id="wp-home">Home</button>
      </div>`;
    document.body.appendChild(el);
    if (!rm) partyPieces(t.id);
    if (navigator.vibrate) navigator.vibrate([60, 50, 60, 50, 160]); // once
    // Coin count-up, after the card pops in.
    if (!rm && earned.coins) setTimeout(() => { let c = 0; const step = setInterval(() => { c = Math.min(earned.coins, c + 1); const x = $('wcount'); if (!x) return clearInterval(step); x.textContent = c; if (c >= earned.coins) clearInterval(step); }, 45); }, 1100);
    let fw = null;
    if ($('fw')) fw = fireworks($('fw'));
    setParty(el, fw);
    const leave = (go) => () => { partyStop?.(); shades.length ? shadesSheet(shades, go) : go(); };
    $('wp-home').onclick = leave(renderHome);
    $('wp-share').onclick = () => shareWin(t.id, date);
    if (next) $('wp-next').onclick = leave(() => play(WP(next.tier, next.date)));
    el.querySelectorAll('.rate button').forEach((b) => (b.onclick = () => {
      if (G?.pid === pid) { G.rating = Number(b.dataset.r); persist(); }
      el.querySelectorAll('.rate button').forEach((x) => x.classList.toggle('on', x === b));
    }));
  }, rm ? 700 : 2500);
}
// Confetti and flying corgis: CSS transforms only. Half rain down spinning, half zoom across
// (left to right and right to left, at different heights and speeds, like the zoomies).
function partyPieces(tier) {
  const box = $('wfly'), n = { cozy: 14, hard: 24, extreme: 36 }[tier];
  const head = cheddarHead({ ...headLook(), head: partyHat });
  let html = '';
  for (let k = 0; k < 60; k++) html += `<i class="conf" style="--x:${Math.random() * 100}%;--w:${8 + Math.random() * 10}px;--c:${RAINBOW[k % 6]};--t:${2 + Math.random() * 2.5}s;--d:${-Math.random() * 4}s;--r:${(Math.random() > 0.5 ? 1 : -1) * (200 + Math.random() * 500)}deg"></i>`;
  for (let k = 0; k < n; k++) {
    const w = 34 + Math.random() * 30;
    if (k % 2 === 0) html += `<div class="fly wf" style="--x:${Math.random() * 92}%;--w:${w}px;--t:${2.6 + Math.random() * 2.4}s;--d:${-Math.random() * 5}s;--r:${(Math.random() > 0.5 ? 1 : -1) * 720}deg">${head}</div>`;
    else html += `<div class="fly wz${k % 4 === 1 ? ' rtl' : ''}" style="--y:${4 + Math.random() * 84}%;--w:${w}px;--t:${2.2 + Math.random() * 2.6}s;--d:${-Math.random() * 4}s">${head}</div>`;
  }
  box.innerHTML = html;
}
