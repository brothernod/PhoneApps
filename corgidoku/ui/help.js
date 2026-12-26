// How to play, and the first visit to Extreme.
import { cheddarLoaf } from '../art.js';
import { POUNCE } from '../pounce.js';
import { MODES } from '../config.js';
import { $, sheet, closeSheet } from './dom.js';
import { isKid, db, save } from './store.js';
import { coin, dressed } from './looks.js';
import { mode } from './puzzles.js';
import { stopClock } from './game.js';
import { fromPuzzle } from './play.js';
import { openLesson, renderTricks } from './tricks.js';

export function help(pid) {
  const tour = !db.seenHelp && pid; // the first launch: offer the welcome tour (The rules, then Last spot)
  sheet(`<div style="width:110px;margin:0 auto">${cheddarLoaf(dressed())}</div><h3>How to play</h3>
    <p>Give every corgi a cozy spot:</p>
    <ol>
      <li>One corgi in every <b>row</b></li>
      <li>One corgi in every <b>column</b></li>
      <li>One corgi in every <b>colored yard</b></li>
      <li>Corgis never touch, <b>not even diagonally</b></li>
    </ol>
    <p>Tap a spot to mark it, tap again to take the mark off, and <b>double-tap</b> to place a corgi. Drag to mark lots of spots; start a drag on a paw to erase instead.</p>
    <p>You have two paws. <b>No corgi</b>: you're sure there isn't one here. <b>Maybe</b>: there might be, so try the idea out. Double-tap a paw under the board to clear all its marks.</p>
    <p>${isKid() ? 'Ready for more? Try <b>🌈 Cozy</b> on the home screen.' : mode() === 'extreme' ? '<b>⚡ Extreme</b> boards need a "what if": picture a corgi on a spot, follow the corgis it forces, and if a row, column or yard runs out of room, that spot is out. No guessing needed, just looking ahead.' : mode() === 'hard' ? 'Breezing through? Switch to <b>⚡ Extreme</b> on the home screen.' : 'Want more challenge? Switch to <b>🔥 Hard</b> or <b>⚡ Extreme</b> on the home screen.'}</p>
    ${!isKid() && mode() === 'extreme' ? `<p><b>The Pounce:</b> when only what-ifs are left and 3 or more Maybes are down, Cheddar glows. Hold to pet him and he pounces on every Maybe at once. Find every corgi that's left and the board is done, with ${POUNCE.pct}% extra coins for each one. Miss anything and it all goes flying, like losing all 3 treats.</p>` : ''}
    <p>A wrong corgi costs a treat. Stuck? Tap <b>Sniff</b>: Cheddar shows where to look, and tap again for the answer. Tap <b>Undo</b> to put a clue away. Solving earns coins: higher Climb holds pay more${isKid() && mode() !== 'hard' ? '' : ', and each mistake costs a share of them'}.${mode() === 'hard' || mode() === 'extreme' ? ` In ${MODES[mode()].label} the where-to-look tap costs ${coin(mode() === 'hard' ? 5 : 10)} and the answer ${coin(mode() === 'hard' ? 20 : 40)} more (free on a puzzle you already solved).` : ''}</p>
    ${tour ? `<p>New here? <b>Cheddar's tour</b> walks you through the rules, your two paws and your first trick, with practice boards. About 10 minutes, and it pays ${coin(isKid() ? 50 : 25)}.</p>
    <button class="cta" id="g-tour">Take the tour 🎓</button>` : ''}
    <button class="cta${tour ? ' alt' : ''}" id="gotit">${tour ? 'Just play' : 'Let\'s go!'}</button>
    ${tour ? '' : `<button class="cta alt" id="g-tricks">🎓 Cheddar's tricks</button>`}`);
  $('gotit').onclick = () => { db.seenHelp = true; save(); closeSheet(); };
  if ($('g-tour')) $('g-tour').onclick = () => { db.seenHelp = true; save(); closeSheet(); stopClock(); openLesson(0, { start: 'intro', tour: true, ...fromPuzzle(pid) }); };
  if ($('g-tricks')) $('g-tricks').onclick = () => { closeSheet(); renderTricks(); };
}

// First visit to Extreme: explain the one new idea.
export function extremeIntro() {
  sheet(`<div style="width:110px;margin:0 auto">${cheddarLoaf(dressed())}</div><h3>Welcome to Extreme ⚡</h3>
    <p>You climbed all of Hard, so Cheddar dug deeper.</p>
    <p>These boards stall unless you look ahead. Pick a spot and ask <b>"what if a corgi went here?"</b> Follow the corgis it would force. If some row, column or yard ends up with no room, that spot is out.</p>
    <p>Your <b>Maybe</b> paw is made for this: mark the what-if with it, and double-tap Maybe under the board to wipe it when you're done.</p>
    <p>Every board still has one answer and never needs a guess. The Extreme Climb has 120 holds and starts right where Hard got tough.</p>
    <button class="cta" id="gotx">Bring it on</button>`);
  $('gotx').onclick = () => { db.seenExtreme = true; save(); closeSheet(); };
}
