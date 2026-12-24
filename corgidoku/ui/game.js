// The board being played (G), its clock, its saves, and what Cheddar says in his bubble.
import { replayKeep } from '../replay.js';
import { clock } from '../util.js';
import { $ } from './dom.js';
import { db, save, saveSoon } from './store.js';
import { pounceShow } from './pounce-play.js';
import { zoomTick } from './events/zoomies-play.js';

export let G = null; // the board being played: play() makes it, see there for what's in it
export function setGame(g) { G = g; }

// ---------- the clock ----------
let tick = null;

export function drawClock() { $('clock').textContent = db.settings.timer || G.zoom ? '⏱ ' + clock(G.solved ? G.best : G.elapsed) : ''; } // a race always shows its clock
export function startClock() {
  stopClock();
  const five = () => Math.floor((G.zoom ? G.elapsed : Math.round(G.elapsed)) / 5);
  let last = performance.now(), saved = five();
  const keep = () => { if (five() !== saved) { saved = five(); persistSoon(); } }; // the time is saved every 5 s
  if (G.zoom) {
    // Zoomies: ticks every 0.1 s (spin-outs, ballast and lap changes run on the game clock).
    tick = setInterval(() => {
      const now = performance.now(), dt = (now - last) / 1000;
      last = now;
      if (!G?.zoom || G.solved || G.zoom.closed) return;
      if (!document.hidden) zoomTick(dt);
      drawClock();
      keep();
    }, 100);
    return drawClock();
  }
  tick = setInterval(() => {
    const now = performance.now();
    if (!document.hidden && !G.wild?.paused) G.elapsed += (now - last) / 1000;
    last = now;
    drawClock();
    keep();
  }, 500);
  drawClock();
}
export function haltClock() { if (tick) clearInterval(tick); tick = null; }
export function stopClock() { haltClock(); if (G && !G.solved && !G.zoom?.closed) persist(); }

// ---------- saving it ----------
// persist: the board as it is now goes into the save, at once. persistSoon: with the next pause (paw marks, the clock).
export const persist = () => { if (intoSave()) save(); };
export const persistSoon = () => { if (intoSave()) saveSoon(); };
function intoSave() {
  if (G.zoom?.closed) return false; // a run that closed at 3 am stays as it was
  const Z = G.zoom;
  const p = { cells: G.cells.join(''), treats: G.treats, elapsed: Math.round(G.elapsed), solved: G.solved, best: G.best, mistakes: G.mistakes, hints: G.hints, rating: G.rating, solvedAt: G.solvedAt, ct: G.ct, ...(G.lg ? { lg: 1 } : {}), ...(G.ps ? { ps: 1 } : {}), ...(G.sn ? { sn: G.sn } : {}), ...(G.kind === 'b' ? { bk: G.r } : {}), ...(G.po.length ? { po: G.po } : {}), ...(G.pch ? { pch: G.pch } : {}), ...(G.pwa ? { pwa: 1 } : {}), ...(G.pof ? { pof: G.pof } : {}), ...(G.wild ? { wm: G.wild.cur, wl: Math.round(G.wild.left * 10) / 10, fl: G.wild.flips, ...(G.wild.fe ? { fe: 1 } : {}) } : {}),
    // Zoomies run: time in tenths, lap, splits, spin-outs, turn and shift, ballast, what's left of a fade-in or a spin-out, start time.
    ...(Z ? { ze: Math.round(G.elapsed * 10), zl: Z.lap, zsp: Z.splits, zsh: Z.sh, zt: Z.turn, zf: Z.shift, zb: Z.bal, zbw: Math.round(Z.bw * 10) / 10, zw: Math.round(Z.wait * 10) / 10, zst: Z.started, ...(Z.late ? { zlt: 1 } : {}) } : {}) };
  if (!Z?.rep) db.progress[G.pid] = p;
  else if (!G.solved) replayKeep(db, Z.rep.key, p); // v1.74: a replay never touches the race's own progress
  return true;
}
export function snapshot() { G.history.push({ cells: G.cells.slice(), treats: G.treats }); if (G.history.length > 200) G.history.shift(); }

// ---------- Cheddar's bubble ----------
let msgTimer = null;
export function say(text, alert = false, sticky = false, sniff = false) {
  const m = $('msg');
  if (!m) return;
  m.textContent = text;
  if (sniff && text) m.dataset.sn = '1'; else delete m.dataset.sn;
  delete m.dataset.po; m.classList.remove('po', 'pfirst');
  m.classList.toggle('alert', alert);
  m.classList.toggle('long', text.length > 120);
  clearTimeout(msgTimer);
  // Alerts stay until the next message; friendly chatter fades.
  if (text && !alert && !sticky) msgTimer = setTimeout(() => { if (m.textContent === text && !G?.solved) { m.textContent = ''; pounceShow(); } }, 6000);
  pounceShow(); // Cheddar's dare waits its turn, and comes back when the bubble is free (v1.76)
}
