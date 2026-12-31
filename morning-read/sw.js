// Offline support for the app shell. Network first, so a fresh push shows up right away;
// the cache is used when there's no connection, or one that goes nowhere (plane Wi-Fi you haven't paid for).
// GitHub calls are never cached. Saved articles live in IndexedDB (reader.js), not here.
const CACHE = 'morning-read-2';
const FILES = ['./', 'index.html', 'app.js', 'extract.js', 'reader.js', 'vendor/purify.min.js', 'vendor/readability.js', 'manifest.webmanifest', 'apple-touch-icon.png'];
const PATIENCE = 3000;
let dead = 0; // until when to assume the connection goes nowhere, so only the first file waits
self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  // Only this app's own older caches: every app on this site shares one storage.
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k.startsWith('morning-read-') && k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  const kept = () => caches.match(e.request, { ignoreSearch: true });
  const wait = Date.now() < dead ? 0 : PATIENCE;
  const fresh = fetch(e.request).then((res) => {
    dead = 0;
    if (!res.ok) return res;
    const copy = res.clone();
    return caches.open(CACHE).then((c) => c.put(e.request, copy)).then(() => res, () => res);
  });
  let answered = false;
  e.waitUntil(fresh.catch(() => {}).then(() => { answered = true; }));
  const slow = new Promise((r) => setTimeout(r, wait)).then(kept).then((hit) => {
    if (hit && wait && !answered) dead = Date.now() + 60000;
    return hit || fresh;
  });
  e.respondWith(Promise.race([fresh, slow]).catch(() => kept().then((hit) => hit || Response.error())));
});
