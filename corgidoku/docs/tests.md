# Tests and tools

[← all docs](../README.md#docs)

**`test.mjs`** (`node tools/test.mjs`) runs everything below in one go (about 10 minutes); `--quick` leaves out the browser (2 minutes); a name runs just the matching ones (`node tools/test.mjs zoom pounce`).

The browser tests need Playwright and Chrome (`--chrome /path` if it isn't in `/usr/bin`), installed outside this repository. `family`, `zoom` and `replay` start their own family board, so run `npm install` in `server/` once. To run one by hand, start `python3 -m http.server 8765` in this folder first.

**No test may reach the family's real board.** `page.mjs` has `testPage()`, which blocks it and makes any attempt an error; `release.test.mjs` checks that every browser test uses it.

## Fit to release

| | |
| --- | --- |
| `lint.mjs` | Names that don't exist, imports that aren't exported, things never used (with no build step, nothing else would say so before a phone does) |
| `release.mjs` | Sets the version and writes the file lists (see [releasing.md](releasing.md)) |
| `release.test.mjs` | Version and lists in step, no class or animation name used by two style files, the rules never import a screen, every browser test blocks the real board |
| `upgrade.pw.mjs` | Upgrade safety: plays the previous release, then opens this one on the same storage and checks every save is byte-for-byte the same; an unreadable save is kept aside |
| `update.pw.mjs` | The offline copy and new releases, on whole releases one after another: a first visit, no signal, the step from v1.76, waiting for a quiet home screen, slow and broken downloads, a cleared cache, a release that can't start. Every release in it has one function under another name, so any mix of two can't start |
| `saves.pw.mjs` | When a save is written, a phone with no room, putting a backup back, two tabs |

## The rules

| | |
| --- | --- |
| `sniff.test.mjs` | Tests that every Sniff hint is a valid step and the lowest level available, on every board of all 8 files |
| `lessons.test.mjs` | Checks every lesson board: nothing easier works, the answer is the only step of its level, the evidence re-checked from SPEC, no shipped board reused |
| `wild.test.mjs` | Wild Week tests: the multi-map solver against brute force, union auto paws, test-page sets grading the same, coin rates, unlock order and prizes |
| `zoom.test.mjs` | Zoomies Week tests: the boards (grades, ramp, turned boards keeping one answer), run states and the catch-up days (v1.70), the race and the best of 7, ballast, prizes, coins paid and redone, the early end, what posts |
| `coins.test.mjs` | Coin tuning (v1.51): every rate, the hold ramp, the mistake factor, kids' free mistakes, the summit bonus, pay-the-best-once, Restart Climb, the one-time top-up, the weekly 50 |
| `stats.test.mjs` | Solve log tests: logged once, replays and Start over / Snack break don't log again, re-climbs log `rc`, the paw counts in a scripted play, backfill idempotent, the outfit snapshot |
| `records.test.mjs` | Records math on hand-made logs: streaks (backfilled skipped, Relaxed and re-climbs counted), fastest per size, pace, Climb passes, laps and the ghost, paw accuracy by both rules |
| `race.test.mjs` | The Climb race: what a phone posts, what the Worker keeps, first ascents, ranks and ties, the "at this pace" dates |
| `reset.test.mjs` | Restart a Climb: the holds go, coins, outfits and what was paid stay |
| `verify.test.mjs` | The checker itself, on hand-built boards with a known flaw |
| `family.test.mjs` | Family board tests: the board math against records.js, the app's send queue and invites, and the real Worker under `wrangler dev` (join, lockout, no double counting, hidden times, renames, admin) |
| `paws.test.mjs` | Paw loadout tests: owning, buying, the swap rule, outlines, motion, Reset to starters, repairing saved data, every look drawn |

## In the browser, at 390×844

| | |
| --- | --- |
| `zoom.pw.mjs` | Zoomies Week with the clock set to the event (its own Worker on port 8792): the takeover and home card, a spin-out, the finish card, the Family card, results, prizes, ballast, midnight and the grace period (Halina's catch-ups, Jonathan's coins, the early final, an old board); writes the review mockups |
| `coins.pw.mjs` | Coin tuning: win-sheet math, Start over / Snack break / Undo keeping mistakes, the summit and raise parties, Restart Climb, a kid on Cozy |
| `stats.pw.mjs` | The solve log: backfill, a real solve with a wrong paw, Undo, a mistake and a Sniff, a replay, Snack break, a kid's re-climb, the field report columns |
| `records.pw.mjs` | Records: the home tile, every card from a seeded log, empty states, Holden's ghost line on a re-climb, the kid's Records |
| `past.pw.mjs` | The day streak and Past days (v1.80): a day missed months ago can be found, solved and joins the streak up again; Start over keeps the streak and the ✓; a kid's list |
| `twopaws.pw.mjs` | The No corgi / Maybe switch: old saves with five colors, taps, Undo and Clear, Sniff ignoring Maybe, Cheddar clear of the names on small phones, the lesson |
| `thanks.pw.mjs` | Halina's delivery cap and uniform: only in the Closet of a player who has them |
| `family.pw.mjs` | The family board against a fresh local Worker (needs `npm install` in `server/`); checks the player's save stays byte-for-byte the same |

## Both

| | |
| --- | --- |
| `replay.test.mjs`, `replay.pw.mjs` | Zoomies race replays (v1.74): the rules, and in the browser (its own Worker on port 8794) |
| `pictures.test.mjs`, `pictures.pw.mjs` | Picture boards (v1.75): the boards, colors and names, solves left out of the stats; and in the browser with the clock on Jan 1, 2027, compared word for word with v1.74 (starts its own server on port 8795) |
| `pounce.test.mjs`, `pounce.pw.mjs` | The Pounce (v1.76): when it's offered on every shipped board and against a check written from SPEC (`--quick` samples), off, bonus, log and Records; and in the browser: offer, hold, right, miss, closing the app, letting go, seven screen sizes |

## Making things

| | |
| --- | --- |
| `generate.mjs` | Builds `puzzles.json`; also hunts big boards on a strong PC |
| `verify.mjs` | Independent checker, written separately from the generator |
| `lessons.mjs` | Builds `lessons.json` from fresh boards; `--sheet out.html` draws the contact sheet |
| `hunt-chains.mjs` | The targeted hunt for long What if chains (lesson 6c); writes `tools/deep-chains.json` |
| `deep-chains.json` | Hunted boards whose What if runs 2–5 forced corgis deep, read by `lessons.mjs` |
| `family-seed.mjs` | Starts a local board and seeds four relatives with two weeks of solves (for trying the Family view) |
| `paw-sheet.mjs` | Render check for paws: PNGs of each paw big and at 10×10 board size on all 10 yards (needs Playwright and Chrome) |
| `pool-9.json` | 9×9 boards used on every other Sunday |
| `scenes.py` | Draws the scenes and writes `scenes.js` |
