# Corgidoku: notes for Claude

A family's daily puzzle game, live at https://brothernod.github.io/PhoneApps/corgidoku/. `README.md` has the map of the folder; `docs/` has one file per topic. Read the one you need, not all of them.

## Rules that don't bend

1. **Nobody's save may be lost or changed by an update.** Read `docs/saves.md` before touching `ui/store.js`, `shop.js` defaults or anything in `db`. New fields are added with a default; nothing is renamed or removed. `tools/upgrade.pw.mjs` must pass.
2. **Pushing to `main` releases to the family.** Work on a branch, show it, and push to `main` only when Jonathan says so.
3. **No test reaches the family's real board.** Every browser context in a test goes through `testPage()` (`tools/page.mjs`).
4. **The repository is public.** The board's invite code and admin token never go in it.
5. **No build step and no dependencies** in the game. Everything works offline.

## Where things go

- A screen or a job on screen: `ui/`. An event: `ui/events/` (`docs/new-event.md`). Rules and math that don't need a screen: a file next to `index.html`, with a `tools/*.test.mjs`. Those files never import from `ui/`.
- `ui/dom.js` and `ui/store.js` import nothing from the other screens. Screens may import each other in circles; that works because nothing is called while the files are loading. Keep it so: at the top level of a file, only declare things.
- Another file's variable can be read (`G`, `db`, `famView`) but not assigned: call its owner's function (`setGame`, `openFamily`).
- Styles: the feature's own file in `css/`, with the feature's own class prefix. Class names are shared by the whole game.
- `db` is the save. Change it, then `save()`; for a paw mark or the clock, `persistSoon()`.

## Before you say it's done

- `node tools/test.mjs --quick` after every change; `node tools/test.mjs` before a release (about 10 minutes). In a sandbox, run the browser tests in parts by name.
- Added, renamed or removed a file: `node tools/release.mjs --fix`.
- The family plays on iPhones, so Safari's engine counts. Changes to `sw.js`, `ui/update.js` or how `index.html` loads things: try them in WebKit too (`docs/releasing.md` says why).
- Look at it at 390×844 (an iPhone), and once at 320×568. Try it as a kid (Settings) and with Reduce Motion.
- Text on screen: short, friendly, plain words, no em dashes. Kids get their own simpler line where there is one (`isKid()`).

## Releasing

`node tools/release.mjs 1.78`, all tests, merge to `main` with a merge commit named `Release Corgidoku v1.78: …`. Other automation commits to `main` too, so fetch first. Details: `docs/releasing.md`.
