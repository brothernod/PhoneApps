# Releasing

[← all docs](../README.md#docs)

1. `node tools/release.mjs 1.78` sets the version (`VERSION` in `config.js` and `sw.js`) and rewrites the file lists: `FILES` in `sw.js`, and in `index.html` the import map (it puts the release in every module's address) and the `modulepreload` lines.
2. `node tools/test.mjs`. In `tools/upgrade.pw.mjs`, `--from` is the release people have now.
3. Merge to `main` and push. GitHub Pages has it live in a minute or two.

A new file needs only `node tools/release.mjs --fix`; `tools/release.test.mjs` fails if it was forgotten. The version shows faintly at the bottom of the home screen; tapping it throws the offline copy away and fetches everything again.

## How a release reaches a phone (v1.77)

`sw.js` keeps **one complete release** in a cache of its own (`corgidoku-1.78`). The page and every file it loads come from that one set, so two releases never mix, and the game opens at once with any signal or none.

- When the app opens, or comes back after a minute or more, the browser checks `sw.js`. If it changed, the new release is downloaded in the background, whole (about 0.5 MB). A download that's cut short goes on where it stopped next time. If the server still has the old `config.js`, nothing is taken.
- It goes live when **home is showing, nothing is open, and nobody has touched the screen for a second and a half** (`ui/update.js`): the page reloads into it. Someone who opens the app and looks at home gets a new release within seconds; someone in a puzzle gets it when they're back on home.
- If the game can't start at all (a broken release), the script in `index.html` lets the next release in by itself, so pushing a fix is enough.
- Every module's address has the release in it (`home.js?v=1.78`), from the import map in `index.html`. Without that, Safari gave a page that had just reloaded into a new release 46 of its 49 modules from the old one, out of its memory. Chrome didn't, so try changes here in WebKit too.
- Every app on brothernod.github.io shares one storage. CPTD, Morning Read and MUDD used to clear everyone's copies when they updated (fixed together with v1.77). If the copy is ever gone, Corgidoku loads over the network once and saves a new one. It only ever deletes its own.
- On `localhost` there is no offline copy.

**Until v1.76** each file was asked for on the network first, with the saved copy as a fallback after 3 s. A slow signal right after a release could pair a new file with an old one, and the screen stayed empty until the next launch. `tools/update.pw.mjs` covers all of this, including the step from v1.76.

## The page doesn't scroll, only the screens (v1.39)

`html` and `body` are `overflow:hidden` and the body is `position:fixed; inset:0`, so each `.screen` is the only thing that scrolls. iOS can still nudge the window itself (after the keyboard closes on the name field or the save code box, or when the app comes back from the background), which made every screen sit too high. `unshift()` in `main.js` puts the window back to 0 on `visibilitychange` (shown), `pageshow`, `resize`, `focusout`, `orientationchange` and visual viewport resizes.
