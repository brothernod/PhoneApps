// Offline support. Network first, so a fresh push shows up right away,
// but with a time limit: on a weak signal the saved copy is used after
// WAIT ms while the network reply (if it ever comes) refreshes the cache.
const CACHE = 'corgidoku-1.76'; // keep in step with VERSION in app.js
const WAIT = 3000;
const FILES = ['./', 'index.html', 'css/base.css', 'css/home.css', 'css/records.css', 'css/play.css', 'css/climb.css', 'css/sheets.css', 'css/closet.css', 'css/scenes.css', 'css/wild.css', 'css/party.css', 'css/tricks.css', 'css/zoomies.css', 'app.js', 'art.js', 'config.js', 'engine.js', 'family.js', 'flier.js', 'pawart.js', 'pictures.js', 'pounce.js', 'race.js', 'records.js', 'replay.js', 'scenes.js', 'share.js', 'shop.js', 'stats.js', 'util.js', 'ui/backup.js', 'ui/board.js', 'ui/climb.js', 'ui/closet-paws.js', 'ui/closet.js', 'ui/dom.js', 'ui/events/wild-play.js', 'ui/events/wild.js', 'ui/events/zoomies-play.js', 'ui/events/zoomies-replay.js', 'ui/events/zoomies-results.js', 'ui/events/zoomies.js', 'ui/family-sync.js', 'ui/game.js', 'ui/help.js', 'ui/home.js', 'ui/looks.js', 'ui/party.js', 'ui/play.js', 'ui/pounce-play.js', 'ui/puzzles.js', 'ui/records-family.js', 'ui/records-me.js', 'ui/records-race.js', 'ui/settings.js', 'ui/sniff.js', 'ui/store.js', 'ui/tricks.js', 'ui/twopaws.js', 'ui/unlocks.js', 'ui/win.js', 'lessons.json', 'puzzles.json', 'puzzles-hard.json', 'puzzles-extreme.json', 'puzzles-kids.json', 'wild.json', 'zoomies.json', 'bonus-cozy.json', 'bonus-hard.json', 'bonus-extreme.json', 'bonus-kids.json', 'manifest.webmanifest', 'apple-touch-icon.png'];

// When the page itself had to come from the cache, the files it loads in
// the next few seconds come from the cache too, so a slow release push
// can't mix a new index.html with an old app.js (or the other way round).
let slowUntil = 0;

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});

function refresh(req) {
  // v1.42: revalidate with the server instead of taking the browser's HTTP cache (GitHub Pages
  // lets files sit there ~10 min), which could pair a fresh index.html with a stale app.js.
  const same = new URL(req.url).origin === location.origin;
  return (same ? fetch(req.url, { cache: 'no-cache' }) : fetch(req)).then((res) => {
    if (res.ok && new URL(req.url).origin === location.origin) {
      const copy = res.clone();
      caches.open(CACHE).then((c) => c.put(req, copy));
    }
    return res;
  });
}
const saved = (req) => caches.match(req, { ignoreSearch: true });

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  if (new URL(req.url).origin !== location.origin) return; // v1.59: the family board (another site) goes straight to the network
  const page = req.mode === 'navigate';
  const net = refresh(req);
  e.waitUntil(net.catch(() => {})); // let a late reply still land in the cache

  if (!page && Date.now() < slowUntil) {
    e.respondWith(saved(req).then((hit) => hit || net));
    return;
  }
  e.respondWith(new Promise((resolve, reject) => {
    let done = false;
    const useCache = (fromError) => saved(req).then((hit) => {
      if (done) return;
      if (hit) {
        done = true;
        if (page) slowUntil = Date.now() + 10000;
        resolve(hit);
      } else if (fromError) {
        done = true;
        reject(new Error('offline and not saved'));
      } // timed out with nothing saved: keep waiting for the network
    });
    const timer = setTimeout(() => useCache(false), WAIT);
    net.then((res) => { if (!done) { done = true; clearTimeout(timer); resolve(res); } },
      () => { clearTimeout(timer); if (!done) useCache(true); });
  }));
});
