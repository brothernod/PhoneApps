// Starts the game. The screens are in ui/; the rules, the art and the boards are the files next to this one.
import { artDefs, still } from './art.js';
import { pawDefs, pawCss } from './pawart.js';
import { ITEMS } from './shop.js';
import { $, reduceMotion, syncPaws } from './ui/dom.js';
import { loadDb, flushSave, onSaveTrouble } from './ui/store.js';
import { applyScene } from './ui/looks.js';
import { modesFor, mode, ensureBonus, useMode, fillSteps, loadPuzzles } from './ui/puzzles.js';
import { homeSwipe, renderHome } from './ui/home.js';
import { famLinkCheck } from './ui/records-family.js';
import { famSync } from './ui/family-sync.js';
import { G, persist } from './ui/game.js';
import { pounceLetGo } from './ui/pounce-play.js';
import { loadLessons } from './ui/tricks.js';
import { zoomFetch } from './ui/events/zoomies.js';
import { saveBar, askToKeep, oneTab } from './ui/saves.js';
import { watchUpdates } from './ui/update.js';

oneTab();
loadDb();
onSaveTrouble(saveBar);
askToKeep();
famLinkCheck(); // an invite link (#join=…) opened the app: its sheet shows once home is up
document.body.insertAdjacentHTML('afterbegin', artDefs); // the shared die-cut filter for every Cheddar
// The paws' shared shape, clip, mask and gradients (one hidden svg), and their CSS (v1.47).
document.body.insertAdjacentHTML('afterbegin', pawDefs());
document.head.insertAdjacentHTML('beforeend', `<style id="pawcss">${pawCss()}</style>`);
// Reduced motion: the LED shades keep their static rainbow (no SMIL <animate>).
if (reduceMotion()) for (const it of ITEMS) if (it.art.includes('<animate')) it.art = still(it.art);

loadPuzzles()
  .then(() => { useMode(mode()); applyScene(); fillSteps(); renderHome(); homeSwipe(); famSync(); modesFor().forEach((m) => ensureBonus(m)?.then?.(fillSteps)); loadLessons(); watchUpdates(); })
  .catch((e) => { console.error(e); $('home').innerHTML = '<p style="margin-top:40vh;font-weight:800">Cheddar couldn\'t find the puzzles. Check your connection and reopen.</p>'; });

document.addEventListener('visibilitychange', () => {
  document.documentElement.classList.toggle('hid', document.hidden);
  if (document.hidden) {
    pounceLetGo('quiet');
    if (G && !G.solved && $('play').classList.contains('on')) persist();
    flushSave();
    return;
  }
  unshift();
  requestAnimationFrame(() => syncPaws(document.querySelector('.screen.on')));
  famSync();
  if ($('home').classList.contains('on')) zoomFetch(); // v1.73: back on home, ask if the week just ended
});
window.addEventListener('pagehide', flushSave);
window.addEventListener('blur', () => pounceLetGo('quiet'));
window.addEventListener('online', () => famSync());
// The window itself never scrolls (only .screen does). iOS can still nudge it, after the keyboard
// closes or when the app comes back, and every screen then sits too high. Put it back.
function unshift() { const se = document.scrollingElement; if (window.scrollY || (se && se.scrollTop)) window.scrollTo(0, 0); if (se) se.scrollTop = 0; document.body.scrollTop = 0; }
['pageshow', 'resize', 'focusout', 'orientationchange'].forEach((ev) => window.addEventListener(ev, () => requestAnimationFrame(unshift)));
window.visualViewport?.addEventListener('resize', () => requestAnimationFrame(unshift));
