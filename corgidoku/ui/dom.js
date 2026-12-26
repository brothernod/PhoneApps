// The page's basics: finding elements, switching screens, the one pop-up sheet, Reduce Motion.

export const $ = (id) => document.getElementById(id);
// Run when the screen changes, before it does (fn gets the new screen's id).
const showing = [];
export const onShow = (fn) => showing.push(fn);
export const show = (id) => { showing.forEach((f) => f(id)); document.querySelectorAll('.screen').forEach((s) => s.classList.toggle('on', s.id === id)); document.body.dataset.screen = id; };
export const reduceMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

// Animated paws all beat on one shared clock: every paw animation starts at time 0 of the page's
// timeline, and the motion pattern's per-cell delay (--pd) does the rest. Run after new paws appear,
// and when a sheet closes or the app comes back (paused animations resume out of step).
export function syncPaws(root) {
  if (!root?.getAnimations || document.hidden || document.body.classList.contains('sheeted')) return;
  try { for (const a of root.getAnimations({ subtree: true })) if (a.startTime !== 0 && a.effect?.target?.closest?.('.pw')) a.startTime = 0; } catch {}
}

// The one sheet: its HTML, then wire its buttons by id. A tap outside it closes it.
export function sheet(html) { $('sheet').innerHTML = html; $('overlay').classList.add('on'); document.body.classList.add('sheeted'); }
export function closeSheet() { $('overlay').classList.remove('on', 'top'); document.body.classList.remove('sheeted'); requestAnimationFrame(() => syncPaws(document.querySelector('.screen.on'))); }
$('overlay').onclick = (e) => { if (e.target.id === 'overlay') closeSheet(); };
// "Are you sure?": ok() runs on Yes.
export function confirmSheet(title, body, ok) {
  sheet(`<h3>${title}</h3><p>${body}</p><button class="cta" id="ok">Yes</button><button class="cta alt" id="no">Cancel</button>`);
  $('ok').onclick = () => { closeSheet(); ok(); };
  $('no').onclick = closeSheet;
}
