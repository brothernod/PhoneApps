// The board on screen: drawing it, taps and drags, Undo, placing a corgi, running out of treats.
import { cheddarLoaf, paw, treat } from '../art.js';
import { PAWS, motionDelay, pawSvg, shadowSvg } from '../pawart.js';
import { pawDiff, notePaws, tapOffGrace, undoPaws } from '../stats.js';
import { EMPTY, PAW, AUTO, CORGI, NOPE, MAYBE, YARD_COLORS } from '../config.js';
import { $, syncPaws, sheet, closeSheet } from './dom.js';
import { isKid, nm, db, save, tapWindow, tapSlop } from './store.js';
import { dressed, boardHead } from './looks.js';
import { renderHome } from './home.js';
import { G, startClock, stopClock, persist, persistSoon, snapshot, say } from './game.js';
import { hideTrickCard } from './play.js';
import { sniffShown, dismissSniff, clearSniff, sniffButton } from './sniff.js';
import { pounceOffer, pounceShow } from './pounce-play.js';
import { win } from './win.js';
import { pickHalf } from './twopaws.js';
import { wLock, stopWild, startWild, wildReset } from './events/wild-play.js';
import { renderWild } from './events/wild.js';
import { zLock, drawLaps, zoomSpinOut, zoomLap } from './events/zoomies-play.js';

// Every level opens on No corgi, whichever paw was picked last.
export function plumPaws() {
  db.settings.pawColor = 0; save();
  pickHalf($('swatches'), 0);
}

export function greeting() {
  if (isKid()) {
    const kid = [`Hi ${nm()}! Tap two times fast to put a corgi down.`, 'One corgi in every row, every column and every color!', 'Corgis don\'t like to touch, not even corners!', 'Cheddar believes in you! 🧡'];
    return kid[Math.floor(Math.random() * kid.length)];
  }
  const lines = ['Find a cozy spot for every corgi!', 'One corgi per row, column and yard. No touching!', 'Tap to mark No corgi, double-tap for a corgi.', 'Cheddar believes in you! 🧡'];
  return lines[Math.floor(Math.random() * lines.length)];
}

export function buildBoard() {
  const { n } = G;
  const b = $('board');
  b.innerHTML = '';
  for (let i = 0; i < n * n; i++) {
    const d = document.createElement('div');
    d.className = 'cell';
    d.dataset.i = i;
    b.appendChild(d);
  }
  paintYards();
  attachInput(b);
  drawBoard();
}
// Yard colors and yard borders for the map on screen (a Wild swap repaints only these, so the
// corgis and paws on the cells stay as they are).
export function paintYards() {
  const { n, reg, picb } = G, cells = $('board').children;
  for (let i = 0; i < n * n; i++) {
    const r = Math.floor(i / n), c = i % n, k = reg[i], d = cells[i];
    if (picb) { // sides between yards: strong (pe-*) where the picture is, thin (b*) between two background yards
      for (const [s, on, j] of [['t', r > 0, i - n], ['b', r < n - 1, i + n], ['l', c > 0, i - 1], ['r', c < n - 1, i + 1]]) {
        const edge = on && reg[j] !== k, strong = edge && (k < picb.pic || reg[j] < picb.pic);
        d.classList.toggle(`pe-${s}`, strong); d.classList.toggle(`b${s}`, edge && !strong);
      }
      d.style.background = picb.col[k];
      continue;
    }
    d.classList.toggle('bt', r === 0 || reg[i - n] !== k);
    d.classList.toggle('bb', r === n - 1 || reg[i + n] !== k);
    d.classList.toggle('bl', c === 0 || reg[i - 1] !== k);
    d.classList.toggle('br', c === n - 1 || reg[i + 1] !== k);
    d.style.background = YARD_COLORS[G.pal[k]];
  }
}

// A cell's paw: which of the two it is (0 = No corgi, 1 = Maybe), and what a tap puts down now.
const isPaw = (v) => v === PAW || v >= 5;
const slotOf = (v) => (v >= 5 ? 1 : 0);
const pawValue = () => (db.settings.pawColor ? MAYBE : PAW);
// The outline a slot's paw gets on cell i: the player's own, else white on a picture board's dark yards.
const edgeAt = (k, i) => db.pawEdge[k] || (G.picb?.dark.includes(G.reg[i]) ? 'white' : null);
// A paw mark in the look of its slot, with the board's motion pattern as its delay.
function slotPaw(k, i, n) {
  const look = db.paws[k], anim = PAWS[look]?.anim;
  return pawSvg(look, { edge: edgeAt(k, i), pd: anim ? motionDelay(db.pawMotion, Math.floor(i / n), i % n, n) : 0 });
}
export function drawBoard() {
  clearSniff();
  sniffButton();
  const cells = $('board').children;
  let fresh = false;
  for (let i = 0; i < cells.length; i++) {
    const v = G.cells[i], el = cells[i];
    const want = v === CORGI ? 'c' : isPaw(v) ? `p${v}${db.paws[slotOf(v)]}${edgeAt(slotOf(v), i) || ''}` : v === AUTO ? `a${db.paws[0]}${edgeAt(0, i) || ''}` : v === NOPE ? 'n' : '';
    if (el.dataset.v === want) continue;
    el.dataset.v = want;
    el.classList.toggle('nope', v === NOPE);
    el.innerHTML = v === CORGI ? boardHead() : v === NOPE ? paw(false) : isPaw(v) ? slotPaw(slotOf(v), i, G.n) : v === AUTO ? shadowSvg(db.paws[0], edgeAt(0, i)) : '';
    if (isPaw(v) && PAWS[db.paws[slotOf(v)]]?.anim) fresh = true;
  }
  if (fresh) syncPaws($('play'));
  pounceShow();
}

export function drawTreats(justLost = false, left = G.treats) {
  if (G.zoom) return drawLaps(); // a run has one treat: a wrong corgi is a spin-out
  $('treats').innerHTML = db.settings.relaxed ? '<span>🌈 Relaxed</span>' : [0, 1, 2].map((i) => treat(i < left)).join('');
  if (justLost) $('treats').children[left]?.classList.add('lost');
}
// Everything on the board flies off the screen, each piece within `late` seconds (a spin-out, and a missed Pounce).
export const emptyCell = (c) => { c.innerHTML = ''; c.dataset.v = ''; c.classList.remove('nope', 'glow', 'pred'); };
export function flyOff(board, late = 1.5) {
  const R = board.getBoundingClientRect(), cx = R.left + R.width / 2, cy = R.top + R.height / 2;
  const layer = document.createElement('div');
  layer.className = 'zfly';
  for (const c of board.children) {
    if (!c.innerHTML) continue;
    const r = c.getBoundingClientRect(), a = Math.atan2(r.top + r.height / 2 - cy, r.left + r.width / 2 - cx) + (Math.random() - 0.5) * 1.4, d = 380 + Math.random() * 320;
    const f = document.createElement('div');
    f.className = `zf${c.classList.contains('nope') ? ' nope' : ''}`;
    f.innerHTML = c.innerHTML;
    f.style.cssText = `left:${r.left}px;top:${r.top}px;width:${r.width}px;height:${r.height}px;--dx:${(Math.cos(a) * d).toFixed(0)}px;--dy:${(Math.sin(a) * d - 140).toFixed(0)}px;--r:${(Math.random() > 0.5 ? 1 : -1) * (360 + Math.random() * 540)}deg;--t:${(0.9 + Math.random() * 0.5).toFixed(2)}s;animation-delay:${(Math.random() * late).toFixed(2)}s`;
    layer.appendChild(f);
    emptyCell(c);
  }
  document.body.appendChild(layer);
  setTimeout(() => layer.remove(), 3600);
}
// Undo only takes back paw marks. A corgi on its right spot (and a red "no corgi" paw)
// is a fact Cheddar checked, so it stays put. Treats stay eaten.
export function undo() {
  if (G.solved || wLock() || zLock()) return; // Wild: Undo is ignored around a swap too; Zoomies during a spin-out
  // A Sniff clue on screen: the first Undo just puts it away (nothing is charged, nothing undone).
  if (sniffShown()) return dismissSniff();
  const now = G.cells;
  const keepFacts = (cells) => {
    const out = cells.slice();
    now.forEach((v, i) => { if (v === CORGI || v === NOPE) out[i] = v; });
    if (db.settings.autoPaws) now.forEach((v, i) => { if (v === CORGI) for (const j of peers(i)) if (out[j] === EMPTY) out[j] = AUTO; });
    return out;
  };
  let next = null;
  // Skip snapshots that would change nothing (e.g. the one taken just before a corgi landed).
  while (G.history.length) {
    next = keepFacts(G.history.pop().cells);
    if (next.some((v, i) => v !== now[i])) break;
    next = null;
  }
  if (!next) return say('Nothing to undo yet!');
  // An Undo within 2 s of putting paws down cancels them, like a quick tap-off (v1.56); older ones are take-backs.
  G.ct.un++; undoPaws(G.ct, G.recent ||= {}, now, next, G.sol, G.n, performance.now());
  G.cells = next;
  persistSoon(); drawBoard();
}

// ---------- input: tap to cycle, drag to paint paws ----------
function attachInput(board) {
  let start = null, dragging = false, erasing = false, painted = new Set(), down = { x: 0, y: 0 };
  const moved = (e) => Math.hypot(e.clientX - down.x, e.clientY - down.y);
  // Dragging from a paw erases paws; dragging from anything else paints paws in the chosen color.
  const paint = (i) => {
    const v = G.cells[i];
    painted.add(i);
    if (erasing) { if (isPaw(v) || v === AUTO) G.cells[i] = EMPTY; }
    else if (v === EMPTY || v === AUTO || isPaw(v)) G.cells[i] = pawValue();
  };
  const cellAt = (e) => {
    const el = document.elementFromPoint(e.clientX, e.clientY)?.closest('.cell');
    return el && board.contains(el) ? Number(el.dataset.i) : null;
  };
  board.onpointerdown = (e) => {
    if ($('lcard')) hideTrickCard(true); // playing on counts as "Not now"
    if (G.solved || wLock() || zLock()) { start = null; return; }
    if (G.pn.over) { G.pn.over = false; drawTreats(); startClock(); } // the Snack break sheet after a missed Pounce was tapped away
    if ($('msg').classList.contains('alert') && pounceOffer()) say(''); // a red message makes room for the waiting offer
    start = cellAt(e); dragging = false; painted = new Set(); down = { x: e.clientX, y: e.clientY };
    board.setPointerCapture(e.pointerId);
  };
  board.onpointermove = (e) => {
    if (start === null || wLock() || zLock()) return;
    const i = cellAt(e);
    if (i === null) return;
    if (!dragging && i !== start && moved(e) > tapSlop()) {
      dragging = true; snapshot();
      erasing = isPaw(G.cells[start]);
      paint(start);
    }
    if (dragging && !painted.has(i)) { paint(i); drawBoard(); }
  };
  board.onpointerup = (e) => {
    if (start === null) return;
    if (dragging) { G.ct.tp++; const h = G.history.at(-1); if (h) { pawDiff(G.ct, h.cells, G.cells, G.sol, G.n); notePaws(G.recent ||= {}, h.cells, G.cells, performance.now()); } persistSoon(); drawBoard(); }
    else if (wLock() || zLock()) {} // a tap that ends around a Wild swap (or a Zoomies spin-out) is ignored
    else if (cellAt(e) === start || moved(e) <= tapSlop()) { G.ct.tp++; tap(start, down.x, down.y); }
    start = null; dragging = false;
  };
  board.onpointercancel = () => { start = null; dragging = false; };
}

// Single tap toggles a paw. A quick second tap on the same cell undoes that first tap
// and guesses a corgi instead. A corgi that's placed is on its right spot, so taps leave it alone.
// With easy tap on, a second tap that lands just over the line in the next cell still counts.
let lastTap = { i: -1, t: 0, x: 0, y: 0 };
export function forgetTap() { lastTap = { i: -1, t: 0, x: 0, y: 0 }; }
function tap(i, x = 0, y = 0) {
  const now = performance.now(), first = lastTap;
  if (G.cells[i] === CORGI) { lastTap = { i: -1, t: 0, x: 0, y: 0 }; return say(isKid() ? 'That corgi is happy right there! 🧡' : 'This corgi is already in its cozy spot.'); }
  const near = lastTap.i === i || (db.settings.easyTap && lastTap.i >= 0 && Math.hypot(x - lastTap.x, y - lastTap.y) < 22);
  const quick = near && now - lastTap.t < tapWindow();
  if (quick) i = lastTap.i;
  lastTap = quick ? { i: -1, t: 0, x: 0, y: 0 } : { i, t: now, x, y };
  if (G.cells[i] === NOPE && !quick) { lastTap = { i: -1, t: 0 }; return say('Cheddar already sniffed here: no corgi in this spot.', true); }
  if (quick) {
    const h = G.history.pop();
    // The first tap was half of a double-tap: put the counters (and the tap-off grace) back as they were.
    if (h) { if (first.prev) { G.ct = { ...first.prev.ct, tp: G.ct.tp }; G.recent = first.prev.recent; } else pawDiff(G.ct, h.cells, G.cells, G.sol, G.n, { sign: -1 }); G.cells = h.cells; }
    if (G.cells[i] === NOPE) return say('Cheddar already sniffed here: no corgi in this spot.', true);
    snapshot();
    placeCorgi(i);
    return;
  }
  snapshot();
  const was = G.cells.slice();
  G.cells[i] = G.cells[i] === EMPTY || G.cells[i] === AUTO ? pawValue() : EMPTY;
  G.recent ||= {};
  lastTap.prev = { ct: { ...G.ct }, recent: { ...G.recent } };
  // Tapping off a paw put down (by a tap or a swipe) in the last 2 s cancels it: a misclick (v1.55).
  if (!(isPaw(was[i]) && tapOffGrace(G.ct, G.recent, i, G.sol, G.n, now))) pawDiff(G.ct, was, G.cells, G.sol, G.n);
  notePaws(G.recent, was, G.cells, now);
  persistSoon(); drawBoard();
}

// Everything a corgi on i rules out. On a Wild board: its yard in every map (the union), which is
// correct logic and how what you learn on one map carries to the next.
function peers(i) {
  const { n } = G, regs = G.wild ? G.wild.maps : [G.reg];
  const r = Math.floor(i / n), c = i % n, out = [];
  for (let j = 0; j < n * n; j++) {
    if (j === i) continue;
    const rr = Math.floor(j / n), cc = j % n;
    if (rr === r || cc === c || regs.some((g) => g[j] === g[i]) || (Math.abs(rr - r) <= 1 && Math.abs(cc - c) <= 1)) out.push(j);
  }
  return out;
}
function placeCorgi(i) {
  const { n, sol, reg } = G;
  const r = Math.floor(i / n), c = i % n;
  if (sol[r] !== c) {
    // Explain with a visible rule if one applies.
    const clash = peers(i).find((j) => G.cells[j] === CORGI);
    let why = 'No corgi belongs here. Cheddar marked it with a red paw.';
    if (clash !== undefined) {
      const rr = Math.floor(clash / n), cc = clash % n;
      const other = G.wild ? G.wild.maps.findIndex((m) => m[clash] === m[i]) : -1;
      why = rr === r ? 'Two corgis in one row? Too crowded!' : cc === c ? 'Two corgis in one column? Too crowded!'
        : reg[clash] === reg[i] ? 'That yard already has a corgi!' : other >= 0 ? `On map ${'ABCD'[other]}, that yard already has a corgi!` : 'Corgis need personal space, even diagonally!';
    }
    G.mistakes++;
    if (G.zoom) return zoomSpinOut(i, why); // one treat, Relaxed ignored: the board spins out
    G.cells[i] = NOPE;
    if (!db.settings.relaxed) { G.treats--; drawTreats(true); }
    persist();
    // Show the corgi shaking on the spot, then swap it for the red paw.
    const el = $('board').children[i];
    el.dataset.v = 'c';
    el.innerHTML = boardHead();
    el.classList.remove('wrong'); void el.offsetWidth; el.classList.add('wrong');
    setTimeout(() => { el.classList.remove('wrong'); drawBoard(); }, 650);
    if (navigator.vibrate) navigator.vibrate(60);
    say(why + (db.settings.relaxed ? '' : G.treats > 0 ? ` ${G.treats} treat${G.treats === 1 ? '' : 's'} left.` : ''), true);
    if (!db.settings.relaxed && G.treats <= 0) outOfTreats();
    return;
  }
  G.cells[i] = CORGI;
  G.ct.cp++;
  if (db.settings.autoPaws) for (const j of peers(i)) if (G.cells[j] === EMPTY) G.cells[j] = AUTO;
  persist(); drawBoard();
  const placed = G.cells.filter((v) => v === CORGI).length;
  if (placed === n) G.zoom ? zoomLap() : win();
  else if (placed === n - 1) say(G.zoom ? `One more corgi${G.zoom.lap < G.zoom.laps.length - 1 ? ' and on to the next lap' : ' to the finish'}!` : 'One more corgi to go!');
  else say('');
}

export function outOfTreats(off = 0) { // off = how far off a missed Pounce was (the board is already empty and saved then)
  stopClock(); stopWild();
  sheet(`<div style="width:120px;margin:0 auto">${cheddarLoaf(dressed())}</div><h3>Snack break!</h3>
    <p>${off ? `${off === 1 ? 'So close: 1 off.' : `${off} off.`} Everything went flying${db.settings.relaxed ? '' : ', and Cheddar ate all the treats he found in the mess'}.` : 'Cheddar ate all the treats.'} Want to try this puzzle again from the start?</p>
    <button class="cta" id="again">Try again</button><button class="cta alt" id="home2">Home</button>`);
  $('again').onclick = () => { closeSheet(); G.pn.over = false; G.cells.fill(EMPTY); G.treats = 3; G.history = []; wildReset(); persist(); plumPaws(); drawBoard(); drawTreats(); say('Fresh start! You\'ve got this.'); startClock(); startWild(); };
  $('home2').onclick = () => { closeSheet(); G.treats = 3; G.cells.fill(EMPTY); wildReset(); persist(); G.wild ? renderWild() : renderHome(); };
}
