# Adding an event

[← all docs](../README.md#docs)

Wild Week and Zoomies Week took the same path. This is that path, so the third one is mostly new boards and new art.

**First, the rules without a screen**

1. **Boards:** a generator run in `tools/generate.mjs`, an `event.json` next to `index.html`, and a check in `tools/verify.mjs`.
2. **Dates, states, coins, prizes:** `shop.js` (like `ZOOM`, `zoomState`, `zoomLadder`). Give the puzzle ids their own ending letter: `w` is Wild, `z` Zoomies (`w:2026-11-23`, `hw:…`, `xw:…`), and add it to `modeOfPid` / `kindOfPid` in `stats.js`.
3. **A test** for both, `tools/event.test.mjs`. Dates are the easiest thing to get wrong: midnight, the last day, the grace period, a phone in another time zone.
4. If it's on the family board: `server/board.js` first, and the Worker is deployed **before** the app (`server/README.md`).

**Then the screens:** `ui/events/event.js` and `css/event.css` (its own class prefix, linked in `index.html`), a `<section id="event" class="screen">` in `index.html`, then `node tools/release.mjs --fix`. It plugs in here:

| Where | What to add |
| --- | --- |
| `ui/puzzles.js` | Load the file in `loadPuzzles()` (optional: the game must open without it). `load()`, `puzzleInfo()` and `rawPuzzle()` for its ids |
| `ui/home.js` | The home card in `renderHome()`, and its place in the list of things that may open over home (one at a time; that order is deliberate) |
| `ui/play.js` | What's different on the play screen: the title, what's above the board, the Back button, a sheet when it can't be played (yet) |
| `ui/game.js` | What `persist()` keeps, and whether the clock ticks differently |
| `ui/board.js` | When taps are ignored, and what a wrong corgi does |
| `ui/win.js` | Its own party in `winShow()`, and what goes in the solve log |
| `ui/closet.js`, `ui/unlocks.js` | Prizes that are earned, not bought |
| `ui/records-family.js` | Its card in the Family view |

**Afterwards** the event's boards stay solvable from the log and its prizes stay in closets, so its data file and prize code stay; the home card and the takeover go by themselves when the dates pass. Keep the event's story in `docs/event.md`.

**What to try:** the day before, the first minute, the last minute, the day after; a kid (events so far are for grown-ups); no signal; a phone that skips the whole week.
