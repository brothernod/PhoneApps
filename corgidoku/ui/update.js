// New releases. sw.js downloads one in the background and waits; here's when it goes live: on the home screen, with
// nothing open and no finger on it for a moment. The page reloads into it. (index.html covers the time before this runs.)
import { VERSION } from '../config.js';

const newer = (v) => { const [a, b] = [v, VERSION].map((x) => x.split('.').map(Number)), i = a.findIndex((n, k) => n !== (b[k] ?? 0)); return i >= 0 && a[i] > (b[i] ?? 0); };
const QUIET = 1500, LOOK = 1000, AGAIN = 60e3; // ms: no touch for this long, how often to look, how often to ask for a new release
let ready = false, touched = 0, asked = 0, timer = null;

// Home is showing and nothing would be lost or cut short by a reload.
const idle = () => document.body.dataset.screen === 'home' && !document.body.classList.contains('sheeted')
  && !document.querySelector('.wparty,.wintro') && performance.now() - touched > QUIET;

export async function watchUpdates() {
  window.corgiUp = true; // index.html's script leaves it to us from here
  const sw = navigator.serviceWorker;
  if (!sw) return;
  const reg = await sw.ready;
  const look = () => {
    if (!ready && !reg.waiting) { clearInterval(timer); timer = null; return; }
    if (!idle()) return;
    if (ready) location.reload(); else reg.waiting.postMessage('go');
  };
  const wait = () => { timer ||= setInterval(look, LOOK); look(); };
  // A newer release than this page's is in charge: we said go, another tab did, or this page came up from old files.
  // One reload per release, so nothing can go round in circles.
  sw.addEventListener('message', (e) => {
    const v = e.data?.version;
    if (!v || !newer(v) || sessionStorage.getItem('corgidoku:update') === v) return;
    sessionStorage.setItem('corgidoku:update', v); ready = true; wait();
  });
  reg.active?.postMessage('version?');
  const watch = (w) => w?.addEventListener('statechange', () => { if (reg.waiting) wait(); });
  reg.addEventListener('updatefound', () => watch(reg.installing));
  watch(reg.installing); // (already on its way when we got here)
  if (reg.waiting) wait();
  document.addEventListener('pointerdown', () => { touched = performance.now(); }, { capture: true, passive: true });
  // The browser looks for a new release when the app opens. Coming back to it counts as opening it (a phone keeps it for days).
  asked = Date.now();
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) return;
    if (reg.waiting) wait();
    if (Date.now() - asked > AGAIN) { asked = Date.now(); reg.update().catch(() => {}); }
  });
}

// Tapping the version on the home screen: throw the offline copy away and load everything again (not without a signal:
// then the copy is all there is). Saves aren't touched.
export async function freshCopy() {
  try {
    await (await navigator.serviceWorker?.getRegistration())?.update();
    for (const k of await caches.keys()) if (k.startsWith('corgidoku-')) await caches.delete(k);
  } catch {}
  location.reload();
}
