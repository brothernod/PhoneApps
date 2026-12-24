// Backup codes: copy every player's save as one code, and put one back.
import { $, sheet, closeSheet, confirmSheet } from './dom.js';

// The code is base64 JSON of every corgidoku:* key, so all players come back at once.
const toB64 = (t) => { const u = new TextEncoder().encode(t); let b = ''; for (let i = 0; i < u.length; i += 8192) b += String.fromCharCode(...u.subarray(i, i + 8192)); return btoa(b); };
const fromB64 = (b) => new TextDecoder().decode(Uint8Array.from(atob(b), (c) => c.charCodeAt(0)));
function backupCode() {
  const all = {};
  for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k.startsWith('corgidoku:')) all[k] = localStorage.getItem(k); }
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
export function restoreSheet(msg = '') {
  sheet(`<h3>Restore from code</h3><p>Paste a backup code. It replaces everything on this phone, for every player.</p>
    <textarea class="code" id="r-code" placeholder="Paste code here"></textarea>${msg ? `<p class="bad">${msg}</p>` : ''}
    <button class="cta" id="r-go">Restore</button><button class="cta alt" id="r-no">Cancel</button>`);
  $('r-no').onclick = closeSheet;
  $('r-go').onclick = () => {
    const all = readBackup($('r-code').value);
    if (!all) return restoreSheet('That code doesn\'t look right. Check that you pasted all of it.');
    confirmSheet('Replace everything?', 'All progress, coins and outfits on this phone will be swapped for the backup. This can\'t be undone.', () => {
      try {
        for (const k of Object.keys(localStorage)) if (k.startsWith('corgidoku:')) localStorage.removeItem(k);
        for (const [k, v] of Object.entries(all)) localStorage.setItem(k, v);
      } catch {}
      location.reload();
    });
  };
}
