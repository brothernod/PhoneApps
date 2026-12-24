// The offline copy, and how a new release arrives.
//   One release = one complete set of files in its own cache (corgidoku-<version>). A page always gets all of its files
//   from one set, so two releases can't mix, and it opens at once, signal or not.
//   A new release is downloaded whole in the background. ui/update.js says when it goes live: on the home screen with
//   nothing open, never in the middle of a puzzle.
// VERSION and FILES: node tools/release.mjs writes both (tools/release.test.mjs checks them).
const VERSION = '1.77';
const FILES = [ // release:files
  'index.html', 'css/base.css', 'css/home.css', 'css/records.css', 'css/play.css', 'css/climb.css', 'css/sheets.css', 'css/closet.css',
  'css/scenes.css', 'css/party.css', 'css/wild.css', 'css/tricks.css', 'css/zoomies.css', 'main.js', 'art.js', 'pawart.js', 'shop.js', 'ui/dom.js',
  'ui/store.js', 'ui/looks.js', 'ui/puzzles.js', 'ui/home.js', 'ui/records-family.js', 'ui/family-sync.js', 'ui/game.js', 'ui/pounce-play.js',
  'ui/tricks.js', 'ui/events/zoomies.js', 'ui/saves.js', 'ui/update.js', 'scenes.js', 'pounce.js', 'stats.js', 'config.js', 'util.js', 'engine.js',
  'replay.js', 'pictures.js', 'ui/climb.js', 'ui/help.js', 'ui/settings.js', 'ui/closet.js', 'ui/closet-paws.js', 'ui/unlocks.js', 'ui/records-me.js',
  'ui/play.js', 'ui/party.js', 'ui/events/wild.js', 'ui/events/zoomies-results.js', 'family.js', 'ui/records-race.js', 'race.js',
  'ui/events/zoomies-play.js', 'ui/board.js', 'ui/sniff.js', 'ui/win.js', 'ui/twopaws.js', 'ui/events/zoomies-replay.js', 'ui/events/wild-play.js',
  'records.js', 'share.js', 'flier.js', 'bonus-cozy.json', 'bonus-extreme.json', 'bonus-hard.json', 'bonus-kids.json', 'lessons.json',
  'puzzles-extreme.json', 'puzzles-hard.json', 'puzzles-kids.json', 'puzzles.json', 'wild.json', 'zoomies.json', 'manifest.webmanifest',
  'apple-touch-icon.png',
]; // release:end
const NAME = 'corgidoku-', CACHE = NAME + VERSION, FIRST = 'config.js', PAGE = 'index.html', BASE = self.registration.scope;

// Downloads whatever the set still lacks (a try that was cut short goes on where it stopped), each file fresh from the
// server: ?v= skips copies held on the way. config.js first: a server can still be handing out the release before this
// one, and then nothing is taken. The page last: the page in the cache means the set is complete.
async function fill() {
  const set = await caches.open(CACHE);
  const get = async (f, tries = 3) => {
    if (await set.match(BASE + f)) return;
    try {
      const r = await fetch(`${BASE}${f}?v=${VERSION}`, { cache: 'reload' });
      if (!r.ok) throw new Error(`${r.status} ${f}`);
      const body = await r.blob();
      if (f === FIRST && !(await body.text()).includes(`VERSION = '${VERSION}'`)) throw new Error('not this release yet');
      await set.put(BASE + f, new Response(body, { headers: { 'Content-Type': r.headers.get('Content-Type') || '' } }));
    } catch (e) { if (tries > 1) return get(f, tries - 1); throw e; }
  };
  await get(FIRST);
  await Promise.all(FILES.filter((f) => f !== PAGE).map((f) => get(f)));
  await get(PAGE);
}

// Is a page of this app open that can say when to switch? (index.html answers. Pages from before v1.77 don't: with one of
// those, or with none, the new release goes live as soon as it's here.)
let heard = null;
async function anyoneThere() {
  const pages = (await self.clients.matchAll({ type: 'window', includeUncontrolled: true })).filter((c) => c.url.startsWith(BASE));
  if (!pages.length) return false;
  return new Promise((yes) => { heard = () => yes(true); setTimeout(() => yes(false), 1500); pages.forEach((c) => c.postMessage('anyone?')); });
}
self.addEventListener('message', (e) => {
  if (e.data === 'me') heard?.();
  if (e.data === 'go') self.skipWaiting();
  if (e.data === 'version?') e.source.postMessage({ version: VERSION });
});
self.addEventListener('install', (e) => e.waitUntil(fill().then(anyoneThere).then((there) => { if (!there) self.skipWaiting(); })));
// This release is live. Older sets go (only this app's: other apps on this site keep theirs), and open pages hear the version.
self.addEventListener('activate', (e) => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (k.startsWith(NAME) && k !== CACHE) await caches.delete(k);
  await self.clients.claim();
  for (const c of await self.clients.matchAll({ type: 'window' })) c.postMessage({ version: VERSION });
})()));

let filling = null;
self.addEventListener('fetch', (e) => {
  const req = e.request, url = req.url.split(/[?#]/)[0];
  if (req.method !== 'GET' || !url.startsWith(BASE)) return; // the family board and other apps: straight to the network
  const f = url.slice(BASE.length) || PAGE;
  if (!FILES.includes(f)) return;
  e.respondWith((async () => {
    const set = await caches.open(CACHE), hit = (await set.match(BASE + PAGE)) && (await set.match(BASE + f));
    if (hit) return hit;
    // The set is gone: another app on this site cleared it (they share one storage). Everything comes from the network
    // this time, and the set is downloaded again behind it.
    if (f === PAGE) filling ||= fill().catch(() => {}).finally(() => (filling = null));
    if (filling) e.waitUntil(filling);
    return fetch(req.url, { cache: 'no-cache' });
  })());
});
