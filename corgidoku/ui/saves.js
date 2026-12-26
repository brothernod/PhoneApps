// Keeping the saves safe: backup codes (every player's save as one code, and putting one back), the bar that says when
// saving doesn't work, and one tab at a time.
import { cheddarLoaf } from '../art.js';
import { $, sheet, closeSheet, confirmSheet } from './dom.js';
import { me, isKid, db, stopSaving } from './store.js';
import { dressed } from './looks.js';
import { haltClock } from './game.js';
import { stopWild } from './events/wild-play.js';

// The code is base64 JSON of every corgidoku:* key, so all players come back at once.
const toB64 = (t) => { const u = new TextEncoder().encode(t); let b = ''; for (let i = 0; i < u.length; i += 8192) b += String.fromCharCode(...u.subarray(i, i + 8192)); return btoa(b); };
const fromB64 = (b) => new TextDecoder().decode(Uint8Array.from(atob(b), (c) => c.charCodeAt(0)));
function backupCode() {
  const all = {};
  for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k.startsWith('corgidoku:')) all[k] = localStorage.getItem(k); }
  all[me().key] = JSON.stringify(db); // as it is now, even if the last save didn't go through
  return toB64(JSON.stringify(all));
}
function readBackup(code) {
  try {
    const all = JSON.parse(fromB64(code.replace(/\s+/g, '')));
    const keys = Object.keys(all);
    if (all && typeof all === 'object' && keys.length && keys.every((k) => k.startsWith('corgidoku:') && typeof all[k] === 'string')) return all;
  } catch {}
  return null;
}
export async function copyBackup() {
  const code = backupCode();
  try { await navigator.clipboard.writeText(code); sheet(`<h3>Backup copied</h3><p>Paste it somewhere safe, like a note or a text to yourself. It holds every player's coins, outfits and progress.</p><button class="cta" id="okb">OK</button>`); }
  catch { sheet(`<h3>Backup code</h3><p>Select all and copy it somewhere safe.</p><textarea class="code" readonly>${code}</textarea><button class="cta" id="okb">Done</button>`); }
  $('okb').onclick = closeSheet;
}
// Swap every save for the backup's. If the phone won't take it, everything goes back as it was.
function putBack(all) {
  const mine = () => Object.keys(localStorage).filter((k) => k.startsWith('corgidoku:')), was = mine().map((k) => [k, localStorage.getItem(k)]);
  const swap = (list) => { mine().forEach((k) => localStorage.removeItem(k)); list.forEach(([k, v]) => localStorage.setItem(k, v)); };
  try { swap(Object.entries(all)); return true; } catch { swap(was); return false; }
}
export function restoreSheet(msg = '') {
  sheet(`<h3>Restore from code</h3><p>Paste a backup code. It replaces everything on this phone, for every player.</p>
    <textarea class="code" id="r-code" placeholder="Paste code here"></textarea>${msg ? `<p class="bad">${msg}</p>` : ''}
    <button class="cta" id="r-go">Restore</button><button class="cta alt" id="r-no">Cancel</button>`);
  $('r-no').onclick = closeSheet;
  $('r-go').onclick = () => {
    const all = readBackup($('r-code').value);
    if (!all) return restoreSheet('That code doesn\'t look right. Check that you pasted all of it.');
    confirmSheet('Replace everything?', 'All progress, coins and outfits on this phone will be swapped for the backup. This can\'t be undone.', () => {
      if (!putBack(all)) return restoreSheet('This phone has no room for that backup, so nothing was changed.');
      stopSaving(); // this page still holds the old progress: it mustn't write it back over the backup
      location.reload();
    });
  };
}

// ---------- when saving doesn't work ----------
// The phone is out of room for the game, or doesn't let it keep anything (a private window). A bar says so until a save
// goes through again.
export function saveBar(ok) {
  $('nosave')?.remove();
  if (ok) return;
  document.body.insertAdjacentHTML('beforeend', '<button id="nosave">⚠️ Your progress isn\'t being saved. Tap here.</button>');
  $('nosave').onclick = () => {
    sheet(`<h3>Not saving</h3><p>This phone has no room left for the game's save, or doesn't let it keep one. What you do now is gone once you close the game.</p>
      <p>${isKid() ? 'Show this to a grown-up.' : 'Copy a backup code first, then free up some space on the phone and reopen the game.'}</p>
      <button class="cta" id="ns-copy">📋 Copy backup code</button><button class="cta alt" id="ns-ok">OK</button>`);
    $('ns-copy').onclick = copyBackup;
    $('ns-ok').onclick = closeSheet;
  };
}

// Ask the browser not to clear the saves when the phone runs low on space. Safari and Chrome decide by themselves;
// Firefox would put a question on the screen, so it isn't asked.
export function askToKeep() { if (!/Firefox/.test(navigator.userAgent)) navigator.storage?.persist?.().catch(() => {}); }

// ---------- one tab at a time ----------
// Each tab holds the whole save in memory, so one left open would write its old copy over everything played since in
// another. The tab opened last is the one that plays; the others stop saving and say so.
export function oneTab() {
  if (!window.BroadcastChannel) return;
  const tabs = new BroadcastChannel('corgidoku'), born = performance.timeOrigin + performance.now();
  tabs.onmessage = (e) => {
    if (e.data < born || $('elsewhere')) return; // (from a tab opened before this one: this one plays)
    stopSaving(); haltClock(); stopWild();
    document.body.insertAdjacentHTML('beforeend', `<div id="elsewhere"><div class="sheet"><div style="width:120px;margin:0 auto">${cheddarLoaf(dressed())}</div><h3>Cheddar moved</h3>
      <p>Corgidoku is open in another tab, so he's playing there.</p><button class="cta" id="bring-back">Play here instead</button></div></div>`);
    $('bring-back').onclick = () => location.reload();
  };
  tabs.postMessage(born);
}
