// The two paws (v1.72): the switch under the board, and the 1-minute lesson that teaches it.
//
// No corgi (slot 0, cell value PAW): "I'm sure there's no corgi here". Sniff reads it, Records counts it.
// Maybe    (slot 1, cell value 5):   "a corgi might go here", a what-if. Sniff and Records ignore it.
//
// The lesson plays on one 5x5 board, so each paw gets used for its real reason: two spots ruled out for sure,
// then two maybes, a what-if that knocks one out, and the corgi on the other. It's its own little screen (it
// shares #lesson and its styles with Cheddar's tricks) because it teaches the switch, not a trick.
//
// Per player: db.twoPaws = { asked, done, at, paid }. asked = the pop-up card was shown and answered (or played
// past), so it never comes back; the lesson stays at the top of Cheddar's tricks.
import { cheddarHead, cheddarLoaf, coinIcon } from '../art.js';
import { pawSvg, shadowSvg, pawSwatch } from '../pawart.js';
import { decodeRegions, makeBoard } from '../engine.js';
import { PAW_NAMES, PAW_STARTERS, PAWS_PAY, pawsPay } from '../shop.js';
import { EMPTY, PAW, AUTO, CORGI, MAYBE, YARD_COLORS } from '../config.js';
import { esc, todayISO } from '../util.js';
import { $, show, reduceMotion, sheet, closeSheet } from './dom.js';
import { isKid, db, save, tapWindow } from './store.js';
import { dressed, headLook } from './looks.js';
import { renderTricks } from './tricks.js';

// The switch: No corgi | big Cheddar | Maybe. looks/edges = the paw in each half, sel = the chosen half.
export function pawSwitch({ looks, edges = [], sel = 0, head = '', id = 'swatches' }) {
  const half = (k) => `<button class="sw ${k ? 'maybe' : 'prime'}${sel === k ? ' on' : ''}" data-k="${k}" aria-pressed="${sel === k}" aria-label="${PAW_NAMES[k]} paw"><span class="pi">${pawSwatch(looks[k], edges[k])}</span><b>${PAW_NAMES[k]}</b></button>`;
  return `<div class="pswitch" id="${id}" role="group" aria-label="Paw to mark with">${half(0)}${half(1)}<div class="pched">${head}</div></div>`;
}
export function pickHalf(root, k) {
  root?.querySelectorAll('.sw').forEach((b) => { const on = Number(b.dataset.k) === k; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); });
}

const rec = () => (db.twoPaws ||= {});
export const pawsDone = () => !!db.twoPaws?.done;
export const pawsOffer = () => { const r = db.twoPaws; return !(r?.asked || r?.done); };
export function pawsAsked() { rec().asked = 1; save(); }
export const pawsPayNow = () => (db.twoPaws?.paid ? 0 : isKid() ? PAWS_PAY.kid : PAWS_PAY.grown);
export const pawsOfferText = () => (isKid() ? 'Look, two paws now: <b>No corgi</b> and <b>Maybe</b>! Want to try them?' : 'New: two paws, <b>No corgi</b> and <b>Maybe</b>. Try them on a tiny board? About a minute.');

// ---------- the board ----------
// Cheddar's corgi is down at B3. Orange only fits in the bottom row, so two spots there are out. Purple then
// has two spots left; a corgi on the right one takes the last column, which is all of blue.
const N = 5, REG = 'aaaabaaaabacddbeedddeeedd', START = 11, SURE = [23, 24], TWO = [18, 19], OUT = 19, HOME = 18;
const PAL = [0, 2, 3, 1, 5]; // pink, blue, mint, purple, orange
const LOOKS = PAW_STARTERS.slice(0, 2); // lessons always use the free paws (Jonathan, v1.47)
const B = makeBoard(N, decodeRegions(REG));
const BLUE = B.regs[1], ORANGE = B.regs[4];

const STEPS = [
  { goal: (c) => SURE.every((i) => c[i] === PAW), glow: () => SURE,
    say: ['The orange yard only has room in the bottom row, so its corgi takes that row. The two glowing spots can\'t have one. You\'re sure, so mark both No corgi.',
      'Orange only fits in the bottom row! So the two glowing spots can\'t have a corgi. You\'re sure! Tap them both.'] },
  { goal: (c) => TWO.every((i) => c[i] === MAYBE), glow: () => TWO,
    say: ['Now purple has two spots left, and you can\'t tell which one yet. Pick Maybe on the switch, then mark both.',
      'Purple has two spots left. Which one? We don\'t know yet! Tap Maybe, then tap both spots.'] },
  { goal: (c) => c[OUT] === PAW, glow: () => [],
    say: ['What if the corgi sat on the ? spot? It would take the last column, and the blue yard would have no room. So it can\'t be there. Tap that Maybe off, then mark it No corgi.',
      'What if the corgi sat on the ? spot? Then blue has no room! So no corgi there. Tap that Maybe off, then mark it No corgi.'] },
  { goal: (c) => c[HOME] === CORGI, glow: () => [HOME],
    say: ['One Maybe left, so that\'s the spot. Double-tap it to put the corgi down.', 'Only one Maybe left. That\'s where the corgi goes! Tap it two times fast.'] },
];

let L = null; // { cells, step, sel, opts, last }
const kid = () => (isKid() ? 1 : 0);

// back: where the back arrow and the finish button go (default Cheddar's tricks). next: the welcome tour goes
// on to its next lesson from the finish sheet.
export function openPaws({ back, backLabel = '', next = null } = {}) {
  const c = new Array(N * N).fill(EMPTY);
  c[START] = CORGI;
  for (const j of B.peers[START]) c[j] = AUTO;
  L = { cells: c, step: 0, sel: 0, opts: { back, backLabel, next }, last: { i: -1, t: 0 }, busy: false };
  rec().asked = 1; save();
  const el = $('lesson');
  el.innerHTML = `<div class="bar"><button class="back" id="l-back" aria-label="Back">‹</button><h2>Your two paws</h2><button class="lskip" id="l-skip">Skip</button></div>
    <div class="lsub" id="l-sub"></div>
    <div class="board lboard pawboard" id="lboard" style="--n:${N}"></div>
    ${pawSwitch({ looks: LOOKS, head: cheddarHead(headLook()), id: 'l-switch' })}
    <div class="bubble talk"><p id="l-msg"></p></div>`;
  $('l-back').onclick = $('l-skip').onclick = leave;
  const b = $('lboard');
  for (let i = 0; i < N * N; i++) {
    const d = document.createElement('div'), r = Math.floor(i / N), k = B.reg[i];
    d.className = 'cell';
    if (r === 0 || B.reg[i - N] !== k) d.classList.add('bt');
    if (r === N - 1 || B.reg[i + N] !== k) d.classList.add('bb');
    if (i % N === 0 || B.reg[i - 1] !== k) d.classList.add('bl');
    if (i % N === N - 1 || B.reg[i + 1] !== k) d.classList.add('br');
    d.style.background = YARD_COLORS[PAL[k]];
    d.onclick = () => tap(i);
    b.appendChild(d);
  }
  $('l-switch').querySelectorAll('.sw').forEach((s) => (s.onclick = () => { L.sel = Number(s.dataset.k); L.last.i = -1; pickHalf($('l-switch'), L.sel); nudge(); }));
  show('lesson');
  begin(0);
}
function leave() {
  const { back } = L?.opts || {};
  L = null;
  (back || renderTricks)();
}
function msg(t, kind = '') { const m = $('l-msg'); if (!m) return; m.textContent = t; m.className = `${kind}${t.length > 120 ? ' long' : ''}`; }
function begin(k) {
  L.step = k; L.busy = false;
  $('l-sub').textContent = `Step ${k + 1} of ${STEPS.length}`;
  draw(); nudge();
  msg(STEPS[k].say[kid()]);
}
// The half of the switch the step needs next pulses until it's picked.
function wanted() {
  if (L.step === 1) return 1;
  if (L.step === 2) return L.cells[OUT] === MAYBE ? L.sel : 0;
  return L.step === 0 ? 0 : L.sel;
}
function nudge() { const w = wanted(); $('l-switch').querySelectorAll('.sw').forEach((s) => s.classList.toggle('want', Number(s.dataset.k) === w && L.sel !== w)); }

function draw() {
  const b = $('lboard'), S = STEPS[L.step], glow = L.busy ? [] : S.glow().filter((i) => !(L.step === 0 && L.cells[i] === PAW) && !(L.step === 1 && L.cells[i] === MAYBE));
  L.cells.forEach((v, i) => {
    const el = b.children[i];
    el.innerHTML = v === CORGI ? cheddarHead() : v === PAW ? pawSvg(LOOKS[0]) : v === MAYBE ? pawSvg(LOOKS[1]) : v === AUTO ? shadowSvg(LOOKS[0]) : '';
    el.classList.toggle('glow', glow.includes(i));
    el.classList.remove('sn-a', 'sn-d');
  });
  b.classList.remove('spot');
  if (L.busy) return;
  // Step 1: orange stands out. Step 3: the what-if drawn the way Sniff draws one (see-through corgi, blue striped).
  if (L.step === 0) { b.classList.add('spot'); for (const i of [...ORANGE, ...B.rows[N - 1]]) b.children[i].classList.add('sn-a'); }
  if (L.step === 2 && L.cells[OUT] === MAYBE) {
    b.children[OUT].insertAdjacentHTML('beforeend', `<span class="sng">${cheddarHead()}<b>?</b></span>`);
    for (const i of BLUE) b.children[i].classList.add('sn-d');
  }
}

// The same rules as a real board: a tap puts the chosen paw on an empty spot, a tap on a paw takes it off, a
// double-tap puts a corgi down. Only the step's own spots do something, so nobody can wander off.
function tap(i) {
  if (!L || L.busy) return;
  const k = L.step, K = kid(), c = L.cells, now = performance.now();
  const quick = L.last.i === i && now - L.last.t < tapWindow();
  L.last = { i, t: now };
  if (c[i] === CORGI) return msg(K ? 'That corgi is happy right there!' : 'That corgi is already in its cozy spot.');
  if (k === 3) {
    if (i !== HOME) return msg(K ? 'Try the glowing spot!' : 'The corgi goes on the glowing spot.');
    if (!quick) return; // the first tap of the double-tap
    c[i] = CORGI;
    for (const j of B.peers[i]) if (c[j] === EMPTY) c[j] = AUTO;
    return doneStep();
  }
  const mine = k === 0 ? SURE : k === 1 ? TWO : [OUT];
  if (!mine.includes(i)) return msg(k === 2 ? (K ? 'Not that one. Tap the ? spot!' : 'Leave that one. The ? spot is the one that\'s out.') : K ? 'Try the glowing spots!' : 'Try the glowing spots first.');
  if (quick && k < 2) return; // a fast second tap would only undo the first
  const paw = L.sel ? MAYBE : PAW;
  if (k === 0 && paw === MAYBE && c[i] === EMPTY) return msg(K ? 'You\'re sure about this one! Tap No corgi first.' : 'You\'re sure about this one, so switch to No corgi first.');
  if (k === 1 && paw === PAW && c[i] === EMPTY) return msg(K ? 'We\'re not sure yet! Tap Maybe first.' : 'You\'re not sure yet, so pick Maybe first.');
  if (k === 2 && c[i] === EMPTY && paw === MAYBE) { nudge(); return msg(K ? 'Now you\'re sure! Tap No corgi, then the spot.' : 'Now you\'re sure about it: pick No corgi, then mark the spot.'); }
  c[i] = c[i] === EMPTY ? paw : EMPTY;
  if (navigator.vibrate) navigator.vibrate(12);
  if (STEPS[k].goal(c)) return doneStep();
  draw(); nudge();
  if (k === 2) msg(L.sel ? (K ? 'It\'s off! Now tap No corgi, then the spot.' : 'It\'s off. Now pick No corgi and mark the spot.') : K ? 'It\'s off! Tap it again to mark it No corgi.' : 'It\'s off. Tap it again to mark it No corgi.');
}
function doneStep() {
  L.busy = true;
  draw(); nudge();
  const run = L, k = L.step;
  msg([['That\'s No corgi: spots you\'re sure about.', 'Yes! No corgi means you\'re sure.'], ['That\'s Maybe: spots a corgi might go.', 'Yes! Maybe means a corgi might go there.'],
    ['Right. One what-if, one spot settled.', 'You got it! No corgi there.'], ['There it is! 🎉', 'You found it! 🎉']][k][kid()], 'good');
  if (navigator.vibrate) navigator.vibrate(30);
  setTimeout(() => { if (L !== run) return; k < STEPS.length - 1 ? begin(k + 1) : finish(); }, reduceMotion() ? 900 : 1500);
}
function finish() {
  const r = rec(), K = kid(), { backLabel, next } = L.opts;
  r.done = 1; r.at ||= todayISO();
  const coins = pawsPay(db, isKid());
  save();
  const row = (k, a, b) => `<div class="pwrow"><span class="pi">${pawSwatch(LOOKS[k])}</span><div><b>${PAW_NAMES[k]}</b>${[a, b][K]}</div></div>`;
  sheet(`<div style="width:120px;margin:0 auto">${cheddarLoaf(dressed())}</div><h3>Your two paws ✓</h3>
    ${row(0, 'You\'re sure. Sniff reads these, and Records keeps score of them.', 'You\'re sure. Cheddar checks these when he sniffs.')}
    ${row(1, 'Just an idea, so nothing keeps score. Double-tap Maybe on the switch to clear them all.', 'Just an idea! Tap Maybe two times fast to wipe them all away.')}
    ${coins ? `<div class="earn">${coinIcon()} +${coins} coins<span>for trying them out</span></div>` : ''}
    <button class="cta" id="pw-go">${next ? 'Next trick: Last spot ▶' : esc(backLabel || 'Cheddar\'s tricks')}</button>
    <button class="cta alt" id="pw-again">Do it again</button>`);
  const opts = L.opts;
  $('pw-go').onclick = () => { closeSheet(); if (next) { L = null; next(); } else leave(); };
  $('pw-again').onclick = () => { closeSheet(); openPaws(opts); };
}
