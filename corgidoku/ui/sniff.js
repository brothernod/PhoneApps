// Sniff, the hint: where to look, then the answer (engine.js sniff() finds the step).
import { cheddarHead, paw, sniffIcon } from '../art.js';
import { sniff } from '../engine.js';
import { sniffPrice, paySniff } from '../shop.js';
import { EMPTY, PAW, AUTO, CORGI, NOPE, YARD_NAMES } from '../config.js';
import { andList } from '../util.js';
import { $, sheet, closeSheet } from './dom.js';
import { isKid, db, save } from './store.js';
import { coin } from './looks.js';
import { G, stopClock, persist, snapshot, say } from './game.js';
import { drawBoard } from './board.js';
import { fromPuzzle } from './play.js';
import { trickDone, linkName, openLesson } from './tricks.js';

// Sniff finds the next logical step from the board as it is (engine.js sniff(): the lowest rung of
// the SPEC ladder that makes progress) and shows it in two taps: first where to look and the
// technique's name, then the answer with the cells that justify it. On Hard and Extreme each tap
// costs coins (shop.js sniffPrice): the lesson is 1/5 of the price, the answer the other 4/5.
// No corgi paws on a corgi spot come first, at the lesson price.
const TECH = ['', 'Last spot', 'Confined', 'Would block', 'Pair lock', 'Group lock', 'What if'];
let snMemo = { cells: '', st: null };
// What Sniff knows: corgis, and the cells known to be empty (red paws, auto paws, No corgi paws).
// Maybe paws are what-ifs, so they're left out.
function sniffStep() {
  const key = G.cells.join('');
  if (snMemo.cells !== key || snMemo.pid !== G.pid) {
    const corgis = [], out = [];
    G.cells.forEach((v, i) => { if (v === CORGI) corgis.push(i); else if (v === NOPE || v === AUTO || v === PAW) out.push(i); });
    snMemo = { cells: key, pid: G.pid, st: sniff(G.n, G.reg, G.sol, { corgis, out }) };
  }
  return snMemo.st;
}
const stepKey = (st) => `${st.type}:${st.level}:${st.cells.join(',')}`;
const yardName = (k) => G?.picb?.names[k] || YARD_NAMES[G?.pal ? G.pal[k] : k] || 'colored';
const theUnit = (u) => (u.kind === 'yard' ? `the ${yardName(u.i)} yard` : `this ${u.kind}`);
const spots = (k) => `${k} glowing spot${k === 1 ? '' : 's'}`;
function explain(st) {
  const k = st.cells.length, name = TECH[st.level];
  if (st.type === 'reveal') return { look: 'Sniff sniff… look here!', answer: 'Sniff sniff… try the glowing spot!' };
  if (st.level === 1) return { look: `Look at ${theUnit(st.unit)}. (${name})`,
    answer: `${name}: ${theUnit(st.unit)} has only one spot left that could hold a corgi. Double-tap the glowing spot!` };
  if (st.level === 2) {
    const u = st.unit;
    if (u.kind === 'yard') return { look: `Look at ${theUnit(u)}. Where can its corgi go? (${name})`,
      answer: `${name}: every spot left in ${theUnit(u)} is in this ${st.line.kind}, so its corgi takes the ${st.line.kind}. Mark the rest of the ${st.line.kind} No corgi: the ${spots(k)}.` };
    const y = `the ${yardName(st.yard)} yard`;
    return { look: `Look at this ${u.kind}. Which yards can its corgi be in? (${name})`,
      answer: `${name}: every spot left in this ${u.kind} is in ${y}, so ${y}'s corgi has to sit in this ${u.kind}. Mark the rest of ${y} No corgi: the ${spots(k)}.` };
  }
  if (st.level === 3) return { look: `Look at ${theUnit(st.unit)}. Is there a spot outside it that would take away all its room? (${name})`,
    answer: `${name}: a corgi on the glowing spot would rule out every spot left in ${theUnit(st.unit)}. So mark it No corgi.` };
  if (st.level === 4 || st.level === 5) {
    const g = st.group, c = st.cover, n = g.ids.length;
    if (g.kind === 'yard') {
      const ys = `the ${andList(g.ids.map(yardName))} yards`;
      return { look: `Look at ${ys} together. Which ${c.kind}s can their corgis be in? (${name})`,
        answer: `${name}: ${ys} only fit in these ${n} ${c.kind}s, so their ${n} corgis fill them. Mark everything else in those ${c.kind}s No corgi: the ${spots(k)}.` };
    }
    const ys = `the ${andList(c.ids.map(yardName))} yards`;
    return { look: `Look at these ${n} ${g.kind}s together. Which yards can their corgis be in? (${name})`,
      answer: `${name}: these ${n} ${g.kind}s only have room in ${ys}, so those yards' corgis must sit in these ${g.kind}s. Mark the rest of those yards No corgi: the ${spots(k)}.` };
  }
  const d = st.depth, dead = st.dead.kind === 'yard' ? theUnit(st.dead) : `the striped ${st.dead.kind}`;
  return { look: `What if a corgi sat on the ? spot? Follow the corgis it would force. (${name})`,
    answer: `${name}: a corgi on the ? spot would force ${d === 1 ? 'corgi 1 (the last spot in its row, column or yard)' : `corgis 1 to ${d} (each the last spot in its row, column or yard)`}, and then ${dead} would have no room. So mark the ? spot No corgi.` };
}
// A Sniff clue is showing: highlights on the board, or its explanation in Cheddar's bubble.
export const sniffShown = () => !!($('board')?.querySelector('.sn-a,.glow,.sng,.snx') || $('msg')?.dataset.sn);
export function dismissSniff() { clearSniff(); say(''); }
export function clearSniff() {
  const b = $('board');
  if (!b) return;
  b.classList.remove('spot');
  b.querySelectorAll('.sn-a,.sn-d,.glow').forEach((el) => el.classList.remove('sn-a', 'sn-d', 'glow'));
  b.querySelectorAll('.sng,.snx').forEach((el) => el.remove());
  $('snlink')?.remove();
}
// Highlight cells: everything else on the board dims.
function spotlight(cells) {
  const b = $('board');
  b.classList.add('spot');
  for (const i of cells) b.children[i].classList.add('sn-a');
}
// A see-through corgi with a little badge ("?" for a what-if spot, 1, 2… for the corgis it forces).
function ghost(i, label) {
  const el = $('board').children[i];
  el.insertAdjacentHTML('beforeend', `<span class="sng">${cheddarHead()}<b>${label}</b></span>`);
}
function showLook(st, extra = '') {
  clearSniff();
  spotlight(st.look);
  if (st.level === 6) ghost(st.cells[0], '?');
  say(explain(st).look + extra, false, true, true);
  sniffLink(st);
}
function showAnswer(st) {
  clearSniff();
  spotlight(st.area);
  const b = $('board');
  if (st.level === 6) {
    ghost(st.cells[0], '?');
    st.chain.forEach((x, k) => ghost(x.cell, k + 1));
    for (let i = 0; i < G.n * G.n; i++) {
      const r = Math.floor(i / G.n), c = i % G.n, u = st.dead;
      if ((u.kind === 'row' && r === u.i) || (u.kind === 'column' && c === u.i) || (u.kind === 'yard' && G.reg[i] === u.i)) b.children[i].classList.add('sn-d');
    }
  } else if (st.type === 'place' || st.type === 'reveal') b.children[st.cells[0]].classList.add('glow');
  else for (const i of st.cells) b.children[i].insertAdjacentHTML('beforeend', `<span class="snx">${paw(false)}</span>`);
  say(explain(st).answer, false, true, true);
  sniffLink(st);
}
// The Sniff button: the nose and what the next tap costs. "Sniff" + the lesson price (Hard/Extreme),
// "Answer" + the answer price once the lesson for this step is bought, or "Show me" when the answer
// is already paid (or free). Greyed when the next tap costs more than the player has.
export function sniffButton() {
  const btn = $('hint'), lbl = $('hintlbl');
  if (!btn || !G) return;
  const st = G.solved || !G.sn ? null : sniffStep(); // only a clue already paid for needs the engine: is it still the next step?
  const look = sniffPrice(db, G.pid, 'look'), ans = sniffPrice(db, G.pid, 'answer');
  const mine = st && G.sn.k === stepKey(st) && st.type !== 'wrong';
  const free = mine && (G.sn.a || !ans);
  const price = G.solved || free ? 0 : mine ? ans : look;
  btn.classList.toggle('poor', price > 0 && db.coins < price);
  lbl.innerHTML = free ? 'Show me' : mine ? `Answer <small>${coin(ans)}</small>` : price ? `Sniff <small>${coin(look)}</small>` : 'Sniff';
  btn.setAttribute('aria-label', free ? 'Show me the answer' : mine ? `Show the answer for ${ans} coins` : price ? `Sniff for ${look} coins` : 'Sniff for a hint');
}
// Ask before spending. Pays first, and only then closes the sheet and shows the clue, so a tap can
// never close the sheet without either paying and showing, or saying why not.
function spendSheet(part, price, ok) {
  const ans = sniffPrice(db, G.pid, 'answer');
  sheet(part === 'look'
    ? `<div class="bignose">${sniffIcon()}</div><h3>Sniff for ${coin(price)}?</h3>
      <p>You have ${coin(db.coins)}. Cheddar shows where to look and names the trick to use. Try it yourself; if you still need it, the answer is ${coin(ans)} more.</p>
      <button class="cta" id="snok">Sniff ${coin(price)}</button><button class="cta alt" id="snno">Not now</button>`
    : `<div class="bignose">${sniffIcon()}</div><h3>Answer for ${coin(price)}?</h3>
      <p>You have ${coin(db.coins)}. Cheddar shows the exact move and why it works.</p>
      <button class="cta" id="snok">Show me ${coin(price)}</button><button class="cta alt" id="snno">Not now</button>`);
  const box = $('sheet');
  box.querySelector('#snok').onclick = () => {
    const paid = paySniff(db, G.pid, part);
    closeSheet();
    if (!paid) { sniffButton(); return say(`That costs ${price} coins and you have ${db.coins}. Solve a puzzle or two to earn more!`, true); }
    save(); ok();
  };
  box.querySelector('#snno').onclick = closeSheet;
}
export function hint() {
  if (G.solved) return;
  const st = sniffStep();
  if (!st) return;
  const key = stepKey(st), look = sniffPrice(db, G.pid, 'look'), ans = sniffPrice(db, G.pid, 'answer');
  // Second tap on the same step: the answer. Free if already bought (or in a free mode), else ask.
  if (G.sn?.k === key && st.type !== 'wrong') {
    const answer = () => { if (!G.sn?.a) G.ct.sa++; G.sn = { k: key, a: true }; persist(); sniffButton(); showAnswer(st); };
    if (G.sn.a || !ans) return answer();
    if (db.coins < ans) return showLook(st, ` The answer costs ${ans} coins and you have ${db.coins}. Solve a puzzle or two to earn more!`);
    return spendSheet('answer', ans, answer);
  }
  // First tap: the lesson (where to look + the technique). Wrong No corgi paws come first, at the same price.
  const go = () => {
    G.hints++;
    if (st.type === 'wrong') {
      // No corgi paws on corgi spots: take them all off, and show where they were.
      snapshot();
      for (const i of st.cells) G.cells[i] = EMPTY;
      G.sn = null; persist(); drawBoard();
      for (const i of st.cells) $('board').children[i].classList.add('glow');
      const k = st.cells.length;
      say(`Cheddar smelled a corgi under ${k === 1 ? 'one of your No corgi paws' : `${k} of your No corgi paws`}, so he took ${k === 1 ? 'it' : 'them'} off. Look at the glowing spot${k === 1 ? '' : 's'}!`, false, true, true);
      return;
    }
    G.sn = { k: key, a: false }; persist(); sniffButton(); showLook(st);
  };
  if (!look) return go();
  if (db.coins < look) {
    if (st.type === 'wrong') return say('Hmm, one of your No corgi paws is on a corgi spot. Check them!', false, true);
    return say(`A Sniff costs ${look} coins and you have ${db.coins}. Solve a puzzle or two to earn more!`, true);
  }
  spendSheet('look', look, go);
}
// Sniff named a trick the player hasn't finished: a link to its lesson under Cheddar's bubble.
function sniffLink(st) {
  $('snlink')?.remove();
  if (!(st.level >= 1 && st.level <= 6) || trickDone(st.level)) return;
  const pid = G.pid;
  $('play').querySelector('.bubble').insertAdjacentHTML('afterend', `<button class="snlink" id="snlink">${isKid() ? `Learn the ${linkName(st.level)} trick →` : `Learn this trick: ${linkName(st.level)} →`}</button>`);
  $('snlink').onclick = () => { stopClock(); persist(); openLesson(st.level, { start: 'auto', ...fromPuzzle(pid) }); };
}
