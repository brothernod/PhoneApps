// The Pounce on screen: Cheddar's dare, holding him, the fireworks or the quake (pounce.js has the rules).
import { onlyWhatIfs } from '../engine.js';
import { POUNCE, pounceBoard, pounceCheck, pounceDare, POUNCE_SAY, pounceMiss } from '../pounce.js';
import { EMPTY, CORGI, NOPE, MAYBE } from '../config.js';
import { $, onShow, reduceMotion } from './dom.js';
import { isKid, db, save } from './store.js';
import { G, haltClock, persist, say } from './game.js';
import { drawBoard, drawTreats, emptyCell, flyOff, forgetTap, outOfTreats } from './board.js';
import { sniffShown } from './sniff.js';
import { winSave, winShow } from './win.js';
import { fireworks } from './party.js';

// Extreme only: when only what-ifs are left and 3 or more Maybes are down, Cheddar glows and dares the player in
// his bubble. He and the dare are the button: hold for a second, and every Maybe is played at once, all or nothing.
// The offer depends on the corgis and red paws only (engine.js onlyWhatIfs), so it's worked out when those change.
let pnMemo = { key: '', only: false };
export function pounceOffer() { // { maybes, corgis, k } while he's offering, else null
  if (!G || G.solved || G.wild || G.zoom || isKid() || !pounceBoard(G.pid)) return null;
  const maybes = [], corgis = [], out = [];
  G.cells.forEach((v, i) => { if (v >= MAYBE) maybes.push(i); else if (v === CORGI) corgis.push(i); else if (v === NOPE) out.push(i); });
  const k = corgis.length + out.length;
  if (G.pof && k < G.pof[0]) G.pof = null; // the board was started over
  if (maybes.length < POUNCE.min) return null;
  const key = `${G.pid}|${corgis}|${out}`;
  if (pnMemo.key !== key) pnMemo = { key, only: onlyWhatIfs(G.n, G.reg, { corgis, out }) };
  return pnMemo.only ? { maybes, corgis, k } : null;
}
// Draws the offer as things stand. Everything else Cheddar has to say goes first: the dare only fills an empty
// bubble, and it's gone altogether while a Sniff clue or a lesson card is up.
export function pounceShow() {
  const m = $('msg'), sw = $('swatches');
  if (!m || !sw || !G || G.pn.held || G.pn.busy) return;
  const o = pounceOffer(), live = !!o && !$('lcard') && !sniffShown();
  G.pn.live = live;
  sw.classList.toggle('poffer', live);
  const dog = sw.querySelector('.pched');
  if (live) { dog.setAttribute('role', 'button'); dog.setAttribute('aria-label', 'Hold to pounce on every Maybe'); }
  else { dog.removeAttribute('role'); dog.removeAttribute('aria-label'); }
  if (live) {
    if (!G.pof || G.pof[0] !== o.k) G.pof = [o.k, Math.round(G.elapsed)];
    if (!pounceCheck(G.n, G.sol, o.maybes, o.corgis).off) G.pwa = 1; // had them all; it only counts if they never pounce
  }
  if (m.textContent && !m.dataset.po) return; // someone else is talking
  if (!live) { if (m.dataset.po) { m.textContent = ''; delete m.dataset.po; m.classList.remove('po', 'pfirst'); } return; }
  if (!db.seenPounce) { db.seenPounce = 1; G.pn.first = true; save(); }
  m.textContent = pounceDare(o.maybes.length, G.pn.first);
  m.dataset.po = '1'; m.classList.remove('alert', 'long'); m.classList.add('po'); m.classList.toggle('pfirst', !!G.pn.first);
}
export const pounceSay = (text, alert = false, sticky = false) => { say(text, alert, sticky); $('msg')?.classList.add('po'); };

// Hold Cheddar (or his dare). Letting go, sliding off him, a second finger or leaving the app calls it off.
export function pounceInput() {
  const sw = $('swatches'), dog = sw.querySelector('.pched'), bub = $('play').querySelector('.bubble');
  sw.insertAdjacentHTML('afterbegin', '<div class="pglow" aria-hidden="true"><svg viewBox="0 0 120 120"><circle cx="60" cy="60" r="55"/><circle class="pring" cx="60" cy="60" r="55" pathLength="100"/></svg></div>');
  for (const el of [dog, bub]) {
    el.addEventListener('pointerdown', (e) => { if (el === dog || e.target.closest('#msg[data-po]')) pounceHold(e, el); });
    el.addEventListener('pointermove', (e) => {
      const h = G?.pn.held;
      if (h?.id !== e.pointerId) return;
      const r = h.box, slack = 14;
      if (e.clientX < r.left - slack || e.clientX > r.right + slack || e.clientY < r.top - slack || e.clientY > r.bottom + slack) pounceLetGo('slide');
    });
    el.addEventListener('pointerup', (e) => { if (G?.pn.held?.id === e.pointerId) pounceLetGo('up'); });
    el.addEventListener('pointercancel', (e) => { if (G?.pn.held?.id === e.pointerId) pounceLetGo('quiet'); });
    el.addEventListener('contextmenu', (e) => { if (G?.pn.live || G?.pn.busy) e.preventDefault(); });
  }
}
const pounceSecond = () => pounceLetGo('quiet'); // another finger came down
function pounceHold(e, el) {
  const P = G?.pn;
  if (!P?.live || P.held || P.busy || !e.isPrimary || e.button > 0) return;
  P.held = { id: e.pointerId, t: performance.now(), box: (el.id || el.classList.contains('pched') ? el : $('msg')).getBoundingClientRect(), timer: setTimeout(pounceGo, POUNCE.hold) };
  try { el.setPointerCapture(e.pointerId); } catch {}
  document.addEventListener('pointerdown', pounceSecond, true);
  $('swatches').style.setProperty('--hold', `${POUNCE.hold}ms`);
  $('swatches').classList.add('phold');
  $('bframe').classList.add('ptremble');
  G.cells.forEach((v, i) => { if (v >= MAYBE) $('board').children[i].classList.add('plit'); });
  if (navigator.vibrate) navigator.vibrate([15, 180, 15, 160, 20, 130, 25, 100, 30]);
  pounceSay(POUNCE_SAY.hold, false, true);
}
// how: 'up' (let go), 'slide' (off his face) or 'quiet' (interrupted: nobody chickened out)
export function pounceLetGo(how) {
  const h = G?.pn?.held;
  if (!h) return;
  const dt = performance.now() - h.t;
  clearTimeout(h.timer);
  if (how === 'up' && dt >= POUNCE.hold) return pounceGo(); // the timer was a hair late
  G.pn.held = null;
  document.removeEventListener('pointerdown', pounceSecond, true);
  $('swatches')?.classList.remove('phold');
  $('bframe')?.classList.remove('ptremble');
  document.querySelectorAll('.cell.plit').forEach((c) => c.classList.remove('plit'));
  if (navigator.vibrate) navigator.vibrate(0);
  if (how === 'quiet') return say('');
  if (dt < POUNCE.tap) return how === 'up' ? pounceSay(POUNCE_SAY.tap) : say('');
  G.pch++; G.pn.first = false; persist(); // (the first dare explains itself until it's been tried)
  pounceSay(POUNCE_SAY.letGo);
}
// The hold is done. The result is worked out and saved right here, before anything moves, so closing the app can't
// dodge a quake; then the screen catches up: one beat that looks the same either way, and the news.
const POUNCE_T = { beat: 600, red: 1150, quake: 1900, fade: 600 };
let pnTimers = [];
const pounceIn = (ms, fn) => { const g = G; pnTimers.push(setTimeout(() => { if (G === g && $('play').classList.contains('on')) fn(); }, ms)); };
function pounceGo() {
  const P = G.pn, o = pounceOffer();
  if (!P.held || !o) return pounceLetGo('quiet');
  clearTimeout(P.held.timer);
  P.held = null; P.live = false; P.busy = true;
  document.removeEventListener('pointerdown', pounceSecond, true);
  document.body.insertAdjacentHTML('beforeend', '<div class="pblock" id="pblock"></div>'); // no taps until it's over
  $('bframe').classList.add('pbeat');
  const { c, left, off } = pounceCheck(G.n, G.sol, o.maybes, o.corgis);
  haltClock();
  if (!G.lg) G.po.push([c, left, off, Math.max(0, Math.round(G.elapsed) - (G.pof?.[1] ?? G.elapsed)), Math.round(G.elapsed)]);
  G.history = []; G.recent = {}; G.pof = null; G.pwa = 0;
  forgetTap();
  if (!off) {
    for (const i of o.maybes) G.cells[i] = CORGI;
    G.ct.cp += left; P.deep = left;
    const won = winSave(left);
    return pounceIn(POUNCE_T.beat, () => {
      pounceCalm();
      if (!reduceMotion()) {
        document.body.insertAdjacentHTML('beforeend', '<canvas class="pfw" id="pfw"></canvas>');
        P.stop = fireworks($('pfw'));
        pnTimers.push(setTimeout(pounceDark, 14000));
      }
      if (navigator.vibrate) navigator.vibrate([40, 40, 40, 40, 160]);
      winShow(won);
    });
  }
  // A miss costs what losing every treat would: 3 mistakes on a clean board (and always in Relaxed).
  const lost = db.settings.relaxed ? 3 : Math.max(1, G.treats);
  G.mistakes += lost; G.treats = 3; G.cells = new Array(G.n * G.n).fill(EMPTY);
  persist();
  pounceIn(POUNCE_T.beat, () => pounceQuake(o.maybes, off, lost));
}
// Every Maybe turns red at once, right ones too, so nothing says which were wrong; then everything goes flying.
function pounceQuake(maybes, off, lost) {
  const board = $('board'), fr = $('bframe'), still = reduceMotion();
  fr.classList.remove('ptremble', 'pbeat');
  $('swatches').classList.remove('phold', 'poffer');
  for (const i of maybes) { board.children[i].classList.remove('plit'); board.children[i].classList.add('pred'); }
  pounceSay(pounceMiss(off), true, true);
  if (navigator.vibrate) navigator.vibrate(120);
  if (!db.settings.relaxed) for (let k = 0; k < lost; k++) pounceIn(150 + k * 260, () => drawTreats(true, lost - 1 - k));
  pounceIn(POUNCE_T.red, () => {
    if (still) board.classList.add('pfade');
    else { fr.classList.add('zshake'); flyOff(board, 0.6); if (navigator.vibrate) navigator.vibrate([200, 60, 200, 60, 300]); }
  });
  pounceIn(POUNCE_T.red + (still ? POUNCE_T.fade : POUNCE_T.quake), () => {
    [...board.children].forEach(emptyCell);
    pounceCalm();
    G.pn = { over: true };
    drawBoard();
    outOfTreats(off);
  });
}
// The screen back to normal after a hold, a beat or a quake.
function pounceCalm() {
  $('pblock')?.remove();
  $('bframe')?.classList.remove('ptremble', 'pbeat', 'zshake');
  $('board')?.classList.remove('pfade');
  $('swatches')?.classList.remove('phold', 'poffer');
  document.querySelectorAll('.cell.plit,.cell.pred').forEach((c) => c.classList.remove('plit', 'pred'));
}
function pounceDark() { G?.pn?.stop?.(); if (G?.pn) G.pn.stop = null; $('pfw')?.remove(); }
// Leaving the board (or opening another): nothing of a pounce stays behind. Its result is already saved.
export function pounceEnd() {
  if (!G) return;
  if (G.pn?.held) pounceLetGo('quiet');
  pnTimers.forEach(clearTimeout); pnTimers = [];
  pounceDark(); pounceCalm();
}
onShow((id) => { if (id !== 'play') pounceEnd(); });
