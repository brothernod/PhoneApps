# PhoneApps

Small personal web apps for phones, served with GitHub Pages. Not listed anywhere; each app is reached by its direct link.

`.nojekyll` turns off Jekyll so the site root has no index page, and every app's `index.html` carries `noindex, nofollow`.

The apps share one address, so they share one storage too. An app's `sw.js` only deletes caches with its own name in front (`cptd-…`, `mudd-…`), its `localStorage` keys start with a name of its own (`corgidoku:`, `mr_`, `nalaGolf.`), and nothing calls `localStorage.clear()`.
