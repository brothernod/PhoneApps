# Corgidoku

Cheddar's puzzle yard for Halina. A corgi take on Queens-style logic puzzles: one corgi per row, column and colored yard, and no two corgis touch, not even diagonally. See `SPEC.md` for the exact rules, technique ladder and file format.

**Play:** https://brothernod.github.io/PhoneApps/corgidoku/. On iPhone, open it in Safari and tap Share → Add to Home Screen so the streak is never wiped.

## What's here

| File | What it does |
| --- | --- |
| `index.html`, `app.js`, `art.js` | The game: daily puzzle, The Climb (60 levels), past days, hints, stats. `art.js` has Sticker Cheddar, his outfits (`OUTFIT`) and the coin and closet icons |
| `puzzles-extreme.json` | Extreme mode (grown-ups only): 730 daily 9×9/10×10 boards from 2026-11-05 that need "what if" chains + 120-level Extreme Climb |
| `share.js` | Wild Week share cards: the win card and week recap drawn on a 1080×1350 canvas, and the Wordle-style text (see Wild Week) |
| `pawart.js` | The paw looks (v1.47): the five starters, the bought paws, outlines and motion patterns, their shared defs and CSS (see Paws) |
| `stats.js` | The solve log (v1.53): `db.uid`, `db.log`, the per-puzzle counters, backfill (pure functions, no DOM; see Solve log) |
| `records.js` | Records (v1.57): streaks, fastest per size, pace, Climb passes and laps (the ghost), play style, all from `db.log` (pure functions; see Records) |
| `family.js` | The family board, app side (v1.59): its own storage key, the send queue, invite links (pure functions; see Family board) |
| `server/` | The family board's Cloudflare Worker + D1 (`worker.js`, `board.js`, `schema.sql`, `admin.mjs`); deploy steps in `server/README.md` |
| `shop.js` | Coins and the Closet: earning rules, back pay, prices, item catalog, scene and frame catalog with Climb unlock rules (pure functions, no DOM) |
| `scenes.js` | The scene pictures (390×844 SVG strings) behind the whole app |
| `engine.js` | Generator, exact solver, human-technique grader and the Sniff hint (`findStep` is shared by the grader and the hint) |
| `puzzles.json` | Cozy mode: 730 daily puzzles from 2026-11-05 + 60 Climb levels, all verified |
| `puzzles-hard.json` | Hard mode: 730 daily 8×8–10×10 boards needing pair/group locks + 80-level Hard Climb |
| `puzzles-kids.json` | Chill mode (kids only): 760 daily 5×5/6×6 boards from 2026-10-01 + 40-level Chill Climb (4×4 up to 7×7) |
| `bonus-cozy.json`, `bonus-hard.json`, `bonus-extreme.json`, `bonus-kids.json` | Bonus Yards: extra boards per mode, opened by that mode's summit (see Bonus Yards) |
| `wild.json` | Wild Week (Nov 23–29, 2026): 21 multi-map boards, a Cozy, Hard and Extreme set per day (see Wild Week) |
| `zoomies.json` | Zoomies Week (Dec 14–20, 2026, catch-ups until Dec 25): 21 race runs, a Cozy, Hard and Extreme run of 3 boards per day (see Zoomies Week) |
| `tools/generate.mjs` | Builds `puzzles.json`; also hunts big boards on a strong PC |
| `tools/verify.mjs` | Independent checker, written separately from the generator |
| `tools/sniff.test.mjs` | Tests that every Sniff hint is a valid step and the lowest level available, on every board of all 8 files |
| `flier.js` | The Zoomies Week closing flier (v1.73) |
| `replay.js` | Zoomies race replays, open until Dec 30, 2026 (v1.74) |
| `pictures.js` | Picture boards: dailies whose yards draw a picture (v1.75; see Picture boards) |
| `twopaws.js` | The No corgi / Maybe switch and its 1-minute lesson (v1.72; see Paws) |
| `pounce.js` | The Pounce (v1.76): how far off, the bonus, what Cheddar says, the Records math (pure functions; the screen part is in `app.js`; see The Pounce) |
| `tricks.js` | Cheddar's tricks: the lessons page, Show it / Watch it, practice play, Skip and resume, More practice, coins (see Cheddar's tricks) |
| `lessons.json` | Cheddar's tricks boards: 10 per lesson, boards 9–10 per track, spare pools, the Show it boards (fetched on launch, saved offline) |
| `tools/lessons.mjs` | Builds `lessons.json` from fresh boards; `--sheet out.html` draws the contact sheet |
| `tools/hunt-chains.mjs` | The targeted hunt for long What if chains (lesson 6c); writes `tools/deep-chains.json` |
| `tools/deep-chains.json` | Hunted boards whose What if runs 2–5 forced corgis deep, read by `lessons.mjs` |
| `tools/lessons.test.mjs` | Checks every lesson board: nothing easier works, the answer is the only step of its level, the evidence re-checked from SPEC, no shipped board reused |
| `tools/wild.test.mjs` | Wild Week tests: the multi-map solver against brute force, union auto paws, test-page sets grading the same, coin rates, unlock order and prizes |
| `tools/zoom.test.mjs` | Zoomies Week tests: the boards (grades, ramp, turned boards keeping one answer), run states and the catch-up days (v1.70), the race and the best of 7, ballast, prizes, coins paid and redone, the early end, what posts |
| `tools/zoom.pw.mjs` | Zoomies Week in the browser at 390×844 with the clock set to the event (same setup as `family.pw.mjs`, port 8792): the takeover and home card, a spin-out, the finish card, the Family card, results, prizes, ballast, midnight and the grace period (Halina's catch-ups, Jonathan's coins, the early final, an old board); writes the review mockups |
| `tools/replay.test.mjs`, `tools/replay.pw.mjs` | Zoomies race replays (v1.74): the rules, and the browser at 390×844 (same setup as `zoom.pw.mjs`, port 8794) |
| `tools/pictures.test.mjs`, `tools/pictures.pw.mjs` | Picture boards (v1.75): the boards, colors and names, solves left out of the stats; and the browser at 390×844 with the clock on Jan 1, 2027, compared word for word with v1.74 (starts its own server on port 8795) |
| `tools/pounce.test.mjs`, `tools/pounce.pw.mjs` | The Pounce (v1.76): when it's offered on every shipped board and against a check written from SPEC (`--quick` samples), off, bonus, log and Records; and the browser at 390×844 (same setup as `coins.pw.mjs`): offer, hold, right, miss, closing the app, letting go, seven screen sizes |
| `tools/coins.test.mjs` | Coin tuning (v1.51): every rate, the hold ramp, the mistake factor, kids' free mistakes, the summit bonus, pay-the-best-once, Restart Climb, the one-time top-up, the weekly 50 |
| `tools/coins.pw.mjs` | Coin tuning in the browser at 390×844 (needs Playwright, Chrome and `python3 -m http.server 8765` in this folder): win-sheet math, Start over / Snack break / Undo keeping mistakes, the summit and raise parties, Restart Climb, a kid on Cozy |
| `tools/stats.test.mjs` | Solve log tests: logged once, replays and Start over / Snack break don't log again, re-climbs log `rc`, the paw counts in a scripted play, backfill idempotent, the outfit snapshot |
| `tools/stats.pw.mjs` | The solve log in the browser at 390×844 (same setup as `coins.pw.mjs`): backfill, a real solve with a wrong paw, Undo, a mistake and a Sniff, a replay, Snack break, a kid's re-climb, the field report columns |
| `tools/records.test.mjs` | Records math on hand-made logs: streaks (backfilled skipped, Relaxed and re-climbs counted), fastest per size, pace, Climb passes, laps and the ghost, paw accuracy by both rules |
| `tools/records.pw.mjs` | Records in the browser at 390×844 (same setup as `coins.pw.mjs`): the home tile, every card from a seeded log, empty states, Holden's ghost line on a re-climb, the kid's Records |
| `tools/family.test.mjs` | Family board tests: the board math against records.js, the app's send queue and invites, and the real Worker under `wrangler dev` (join, lockout, no double counting, hidden times, renames, admin) |
| `tools/family.pw.mjs` | The family board in the browser at 390×844 against a fresh local Worker (same setup as `coins.pw.mjs`, plus `npm install` in `server/`); checks the player's save stays byte-for-byte the same |
| `tools/family-seed.mjs` | Starts a local board and seeds four relatives with two weeks of solves (for trying the Family view) |
| `tools/upgrade.pw.mjs` | Upgrade safety: plays the previous release, then opens this one on the same storage and checks every save is byte-for-byte the same; an unreadable save is kept aside |
| `tools/paws.test.mjs` | Paw loadout tests: owning, buying, the swap rule, outlines, motion, Reset to starters, repairing saved data, every look drawn |
| `tools/paw-sheet.mjs` | Render check for paws: PNGs of each paw big and at 10×10 board size on all 10 yards (needs Playwright and Chrome) |
| `tools/pool-9.json` | 9×9 boards used on every other Sunday |
| `tools/scenes.py` | Draws the scenes and writes `scenes.js` |

## Switching modes on home (v1.44–1.45)

- **Swipe** left or right anywhere on the home screen to go to the next or previous mode, in tab order (Cozy → Hard → Extreme; kids Chill → Cozy → Hard). Tapping a tab still works. The daily/Climb/Bonus cards and the stats follow the finger and slide over; past the last mode they rubber-band and stay.
- A switch needs 70px, or a quick 30px flick. Vertical drags, swipes that start within 24px of the screen edge (Safari's back/forward gesture) and anything with a sheet open are ignored. Reduced motion switches without the slide.
- **✓ on a tab** = that mode's daily for today is solved (same mint check as the done daily card).
- **Next daily on the win sheet (v1.45):** after solving *today's* daily, the win sheet offers the next mode whose daily isn't done yet, in tab order and wrapping ("🔥 Hard daily ▶"). It switches the home mode too, so Back lands on that mode. Past days and the Climb don't get it. First time into Extreme shows the Extreme intro on home instead.

## Regenerate or extend puzzles

Needs Node 18+ (Windows: `winget install OpenJS.NodeJS.LTS`). From this folder:

```
node tools/generate.mjs --start 2026-11-05 --pool tools/pool-9.json
node tools/generate.mjs --mode hard --start 2026-11-05
node tools/generate.mjs --mode extreme --start 2026-11-05 --seed 6
node tools/generate.mjs --mode kids --start 2026-10-01 --days 760
node tools/verify.mjs
node tools/verify.mjs puzzles-hard.json
node tools/verify.mjs puzzles-extreme.json
node tools/verify.mjs puzzles-kids.json
node tools/generate.mjs --wild --start 2026-11-23 --days 7
node tools/verify.mjs wild.json
node tools/generate.mjs --zoom --start 2026-12-14 --days 7      (about a minute on 2 cores)
node tools/verify.mjs zoomies.json
node tools/zoom.test.mjs
node tools/verify.test.mjs
node tools/wild.test.mjs
node tools/sniff.test.mjs
node tools/hunt-chains.mjs        (about 7 minutes on 2 cores; only to refresh deep-chains.json)
node tools/lessons.mjs            (about 3.5 minutes)
node tools/lessons.test.mjs
```

The output is deterministic for a given `--seed`. Always run `verify.mjs` before committing.

## Heavy pass on the desktop PC

Big boards are fast (thousands per minute), so the PC's real job is hunting the rare **hard** boards (about 1 in 100). Use every core and let it run; it saves every 10 boards and resumes where it left off:

```
node tools/generate.mjs --pool-sizes 9,10 --pool-grade hard --pool-count 100 --pool-out tools/pool-hard.json --workers 16
```

Then rebuild with that pool (`--pool tools/pool-hard.json`), verify, and commit.

## Bonus Yards

Reaching a mode's summit (Cozy hold 60, Hard 80, Extreme 120, Chill 40) opens that mode's **Bonus Yards** for that player: an endless run of extra boards, so finishing the Climb doesn't mean running out. The unlock checks the summit hold's `progress` (`solved` or `solvedAt`; `bonusOpen` in `shop.js`), so Start over can't take it away, and Restart Climb (which keeps `paid` since v1.51) closes them until the summit is solved again. Until then, the summit's Climb tag says "+ Bonus Yards"; the summit's win sheet says they're open and offers "Try a bonus yard".

- **Where:** on home, the Climb card and a Bonus Yards card share one row ("Yard 17 · 9×9"); on the Climb screen there's a full-width card above the summit. Both open the next unsolved yard. The win sheet on a bonus yard has "Next bonus yard".
- **Order:** yards are played in order, numbered from 1. Ids are `b:<k>` (Cozy), `hb:`, `xb:`, `kb:` (Chill).
- **Coins (v1.51):** the summit rate: grown-ups Cozy 10, Hard 20, Extreme 40; kids Chill and Cozy 30, Hard 40 (v1.52), less for mistakes (see Shop). Each yard pays its best result once. Bonus yards don't count for the streak, the weekly bonus or Climb scenes, but they do count in Solved and in field reports.
- **Pools:** one file per mode, fetched only once that mode is open for the current player. The service worker saves all four on install, so they work offline from the first launch. Each pool is the top half of its Climb, cycling sizes and tiers so boards in a row differ:

| Pool | Target size | Cycle |
| --- | --- | --- |
| Cozy | 500 | 8×8 L3 · 7×7 L4 · 8×8 L4 · 7×7 L3 · 8×8 L3 · 8×8 L4 |
| Hard | 500 | 9×9 L5 · 10×10 L4 · 10×10 L5 · 9×9 L5 · 10×10 L4 |
| Extreme | 300 | 9×9 X2 · 10×10 X2 · 9×9 X3 · 10×10 X3 · 10×10 X4 · 9×9 X4 · 10×10 X3 · 9×9 X2 · 10×10 X4 · 9×9 X3 |
| Chill | 400 | 6×6 L2 · 7×7 L2 · 6×6 L3 · 7×7 L3 (≤ 2×n steps) |

No board repeats one in any other puzzle or bonus file (`canonicalKey`, so turned and mirrored copies count too).
- **Endless laps:** after the last board of a pool, yard N+1 is board 1 again, turned or mirrored (`transformBoard` in `engine.js`) with its yard colors shifted, and the numbers keep going. Each lap uses a different turn.
- **Growing a pool:** the generator keeps an existing bonus file and only adds boards up to `--count`, so yards players already solved keep their numbers. A lap board's number can point at a new board once the pool grows, so an unfinished bonus yard remembers its board (`bk` in its progress) and starts fresh if the board changed.

Fill every pool in one go (Chill, Cozy, Hard, then Extreme, which takes most of the time), verify them all and print a timing summary:

```
node tools/generate.mjs --bonus all
```

It uses every logical core (override with `--workers N`) and prints progress every 30 seconds (`--every N`): the stage, boards kept and tried, overall %, the recent rate, elapsed time, and an ETA for the stage and the whole run. The stage ETA comes from the slowest board type still being hunted; it's marked rough for the first two minutes, and the overall ETA rescales itself to the machine after each stage. Boards are saved as they come in, so Ctrl+C is safe: run the same command again to continue. On the 2-core cloud box, Extreme's 260 boards took about 5 minutes and the other three under a minute together.

To compare two machines first, `node tools/generate.mjs --bench` does the same fixed work anywhere (60 Hard bonus boards into a temp file) and prints the time; lower is faster. It took 9 s on the 2-core cloud box.

Or one pool at a time, then verify:

```
node tools/generate.mjs --bonus cozy --workers 16
node tools/generate.mjs --bonus hard --workers 16
node tools/generate.mjs --bonus extreme --workers 16
node tools/generate.mjs --bonus kids --workers 16
node tools/verify.mjs bonus-cozy.json
node tools/verify.mjs bonus-hard.json
node tools/verify.mjs bonus-extreme.json
node tools/verify.mjs bonus-kids.json
```

`--count N` overrides the target size; the cycle and seed live in `BONUS` in `tools/generate.mjs`. The v1.23 release shipped a 40-board starter pool per mode.

## Extreme mode

Built from Halina's Hard field report (86 boards, all rated 2–5 out of 10, median about 4 minutes). Bigger step counts and long stretches with no new corgi nudged her ratings up a little, but nothing inside the L1–L5 ladder got past a 5. So Extreme adds a sixth technique, the "what if" chain (see `SPEC.md`), and sorts boards by chain score = chains + 3 × (longest chain − 1):

| Tier | What it needs | Where it shows up |
| --- | --- | --- |
| X0 | L5 with 25+ steps (the top of Hard) | Climb holds 1–20 |
| X1 | 1–2 short what-ifs (score ≤ 2) | Holds 21–45, Mon/Tue dailies |
| X2 | Score 3–5 | Holds 46–75, Wed/Thu |
| X3 | Score 6–11 | Holds 76–100, Fri/Sat, some Sundays |
| X4 | Score 12+ | Holds 101–120 (the summit), some Sundays |

Only 9×9 and 10×10. Boards already in `puzzles-hard.json` are never reused. The daily file starts 2026-11-05, the day Halina started playing, so Past days reaches back to her first day. The kids don't see Extreme. The first time someone opens Extreme, a short sheet explains what-ifs. Field reports now end with `chains,depth`, so Extreme ratings can be matched against the chain score.

## The Pounce (v1.76)

Extreme dailies, past days, the Climb and Bonus Yards only. When only what-ifs are left **and** 3 or more Maybes are down, Cheddar glows and dares the player in his bubble. Hold him (or the bubble) for a second and he pounces on every Maybe at once, all or nothing.

- **Only what-ifs left** (`onlyWhatIfs` in `engine.js`): from the confirmed corgis and red paws, levels 1–5 never place another corgi. The player's No corgi paws are left out on purpose: if they counted, the offer going away after a paw would say the paw was right. On the shipped boards this never happens on Cozy or Hard, and on Extreme always with 4 to 10 corgis left.
- **Right** = every corgi still missing is marked Maybe and nothing else is. The board is solved, with fireworks. **Bonus:** 5% of the board's pay for each corgi pounced, after the mistake cut, at least 1 coin, only the first time the board pays. It isn't added to `db.paid`.
- **A miss** costs what losing every treat would: the mistakes go up by the treats left (always 3 in Relaxed), the board empties, then the Snack break sheet. Every Maybe turns red, right ones too. Cheddar says how many it was off by, `max(left − right, Maybes − right)`, so one wrong, one short and one extra all read the same. He never says that there aren't enough Maybes.
- **Saved first:** the result is worked out and saved when the hold completes, before anything moves, and the next 0.6 s looks the same either way. Closing the app can't dodge a quake.
- **Letting go** early, or sliding off him, calls it off. So do a second finger and leaving the app. Reduce Motion: no shaking, flying or fireworks.
- **The bubble takes turns:** other messages first, then the dare. A Sniff clue or a lesson card hides the offer; a red message goes on the next board tap.
- **Stats** (progress, copied into the solve's log entry; not sent to the family board): `po` = one `[Maybes, corgis left, off by, seconds since the offer, game clock]` per pounce, `pch` = times let go early, `pwa: 1` = had every corgi marked during an offer but placed them one by one. `pof` (progress only) = when the offer came up. Records → Extreme → **Pounces** shows them once the board is solved.

## Players

Settings → Who's playing? switches between Default, Holden and Quentin. Settings → **Kid 1 name** / **Kid 2 name** rename the two kid players (blank = Holden / Quentin) so another family can use the app; the names live in one shared key, `corgidoku:names` (`{holden, quentin}`), and are included in backups. Only the shown name changes: the player ids and storage keys stay `holden` and `quentin`, so progress is untouched. Each player has their own progress, streak, Climb, Bonus Yards and settings in localStorage (`corgidoku:v1` for Default, so existing progress is untouched; `corgidoku:v1:holden` and `corgidoku:v1:quentin` for the kids). The active player is in `corgidoku:player`.

**Restart a Climb (v1.46):** Settings → **🧗‍♀️ Restart *The Chill Climb*** (named for the mode showing on home; hidden until that Climb has any progress) asks first, then clears every hold of that one Climb for the current player (`resetClimb(db, climb)` in `shop.js`: drops `progress` for `<climb>:*`). Cheddar goes back to Base camp. **Since v1.51 `paid` is kept**, so a re-climb pays only improvements (a messy hold redone clean pays the gap) and the summit bonus never pays twice; v1.46–1.50 paid every hold again, which let a guesser get paid twice. Hints on a re-climbed Hard or Extreme hold cost coins again (it isn't a replay). Coins, outfits, scenes and frames stay; nothing is re-awarded because `syncUnlocks` never removes and owned items don't unlock twice. That mode's Bonus Yards close until the summit is solved again (yard history is kept). Dailies, past days and other Climbs are untouched. Built for a kid who guessed his way up and wants to climb for real. Tests: `node tools/reset.test.mjs`.

Each player also has their own wallet, outfits, scenes and frames. The Default player's name shows on the home screen and in Halina's banners; it's `Halina` unless changed in Settings → Your name (`db.settings.name`). The Default player's name also shows in a pink name tag next to Cheddar on the home screen, like the kids' (since v1.26; long names shrink and wrap). The birthday and get-well messages only show when that name is Halina.

Kid players see their name next to Cheddar on the home screen, get the 🐣 Chill mode (alongside Cozy and Hard), and start with Relaxed on, the timer off, Easy double-tap on (560 ms window instead of 380 ms, plus a little finger wiggle allowed) and Dress up board corgis on. Instead of a coin number they see a piggy-bank bar (see Shop). Halina's special-date banners don't show for the kids.

The Chill Climb: holds 1–6 are 4×4 "last spot" only, 7–28 stay on 5×5/6×6 with only last-spot and confined steps, then 29–40 ramp to 6×6/7×7 boards that need "would block" (about mid-Cozy). Kids boards are capped at 2×n steps.

Placed corgis are always correct, so they're locked: tapping one does nothing, and Undo only takes back paw marks (corgis and red paws stay).

## Shop

Solving puzzles earns coins; coins buy outfits for Cheddar in the **Closet** (home screen → Closet, or tap the coin chip). The coin and the wardrobe are drawn icons (`coinIcon()`, `closetIcon()` in `art.js`) sized to `1em` so they sit in text like the old emoji. Everything is cosmetic and nothing is time-limited, except the Wild Week rave shades (see Wild Week) and the Zoomies Week goggles, paws and helmets (see Zoomies Week). Hints (Sniff) are free in Chill and Cozy and cost coins in Hard and Extreme (see Sniff).

**Earning (v1.51 coin tuning,** `claude/corgidoku-coin-tuning-plan.md` **in the Corgidoku project).** Everything pays about double v1.50, Climb holds ramp up, each summit pays a one-time bonus, and mistakes cost a share instead of the old +3 clean bonus. The rules are `payFor`, `holdPay`, `payout` and `summitBonus` in `shop.js`.

| Grown-ups (Default) | Coins (full pay) |
| --- | --- |
| Today's daily, solved on its date: Cozy / Hard / Extreme | 20 / 30 / 40 |
| Past day (any mode) | 6 |
| Climb hold: Cozy / Hard / Extreme (ramps from hold 1 to the summit) | 2 → 10 / 4 → 20 / 8 → 40 |
| Bonus yard: Cozy / Hard / Extreme (the summit rate) | 10 / 20 / 40 |
| **Summit bonus** (once per player, ever, on top of the summit hold; never reduced by mistakes) | 100 / 500 / 2,000 |
| Weekly: today's daily solved on 5 of 7 days, Mon–Sun, any mode | +50 |
| Wild Week puzzle (Nov 23–29, 2026, over): Cozy / Hard / Extreme | 20 / 30 / 40, clean +6 |

| Kids (Holden, Quentin; v1.52: no hold pays less than v1.50's clean 15) | Coins (full pay) |
| --- | --- |
| Today's daily: Chill / Cozy / Hard | 40 / 40 / 60 |
| Past day | 15 |
| Climb hold: Chill / Cozy / Hard | 15 → 30 / 15 → 30 / 15 → 40 |
| Bonus yard: Chill / Cozy / Hard (the summit rate) | 30 / 30 / 40 |
| Summit bonus: Chill / Cozy / Hard | 100 / 200 / 1,000 |

- **The ramp** goes by hold number, not step count: `round(lo + (hi − lo) × (hold − 1) / (holds − 1))`, so a hold never pays less than the one below it. The Climb screen shows grown-ups the next hold's pay ("Next: 32"), and the summit's tag says "+ 2,000 coins" until it's paid.
- **Mistakes** (hints don't count; Relaxed still counts them): 0 → 100%, 1 → 75%, 2 → 50%, 3 or more → 25% of the full pay, rounded, at least 1. **Kids' mistakes are free on Chill and Cozy**; Hard uses the factor. Kids have no weekly bonus, start with 100 coins and pay half price.
- **The best result pays once.** `db.paid[pid]` holds the coins already paid for that puzzle, and a solve pays `max(0, new − paid)`. Start over, Snack break and Undo keep the mistake count, so a replay pays 0 ("Already paid"); a re-climb after Restart Climb starts at 0 mistakes and pays the gap ("+8 for improving"). The summit bonus is tracked in `db.summits[climb]`.
- **Win sheet math:** "Extreme hold 87 · 31 × 75% (1 mistake) = 23", "Clean! Extreme hold 88 · 31", "+1 for improving · Cozy hold 1 now pays 2", "Already paid". A summit gets a **summit party** first (the coin overlay below, "Summit! +2,000"), then the scene and frame sheets, then the win sheet with a "🏔️ Summit bonus +2,000" line.
- **Lessons** still pay 10 (kids 20). Hint prices are unchanged.

**The raise (one-time top-ups, `topUp` in `shop.js`, `db.shopV` 1 → 2 in v1.51, 2 → 3 in v1.52).** v1.52 raised the kids' hold ramp, so its pass pays any Climb hold whose pay now beats what was paid (grown-ups get 0) and shows the same party. On the first launch of v1.51, per player: every Climb hold already paid gets the difference between its new pay (with its saved mistakes) and its old pay (v1.50 rules, clean bonus from the saved mistakes), at least 0, and summits already reached get their summit bonus. Dailies, past days, Bonus Yards and Wild Week aren't topped up; their `paid` becomes the old amount so a later improvement can't pay twice. A `paid` of 1 is the old flag; every converted amount is at least 2, so running it again pays nothing. The **"Coins got a raise!" party** (`raiseParty` in `app.js`, only when the raise is more than 0) is a full-screen celebration on the Wild Week party overlay with gold coins and confetti falling, a spinning burst, bouncing Cheddar and a count-up of the total, then a card per Climb with a progress bar ("34 of 120 holds climbed" or "Summit reached!"), what it earned and any summit bonus, the dailies and bonus yards solved, and a short line on the new rules. **Shop the closet** / **Later**. Reduced motion shows just the card with the total. Since v1.60 the raise waits in the save (`db.raiseDue`) until the party is actually on screen, so a launch that never reaches home (the puzzles didn't load, the app closed mid-load) can't pay it silently; other home pop-ups wait until the party's **Later**. **Settings → 🪙 Replay my coin raise** (v1.61, `raiseReplay` in `shop.js`) shows the party again, rebuilt from the Climb holds solved before the solve log started (today's pay minus the v1.50 pay, plus those summits); it pays and saves nothing, and only shows when there's something to replay.

Prices: basic 60 · nice 150 · fancy 350 · dream 900 · color variant 40.

**Cheddar and outfits.** Cheddar is drawn in the Sticker style (chibi, bold brown outline, white die-cut edge). One shared SVG filter (`artDefs`, added to the page once) makes the die-cut, so 10 board corgis don't each carry a copy. Outfits have three slots, worn at once: **head**, **neck** and **face**. Every outfit is drawn in Cheddar's 200×200 space, so the same drawing fits the home Cheddar, the Closet preview, the sheets and the board heads (whose viewBox leaves room above the ears for hats).

| Slot | Items (grown-up price; kids pay half) |
| --- | --- |
| Head | Party hat 60 · Pom-pom beanie 60 · Baseball cap 60 · Flower crown 150 · Rainbow bow 150 · Pirate hat 150 · Climbing helmet 150 · Bunny ears 150 · Cowboy hat 150 · Tiara 350 · King crown 350 · Wizard hat 350 · Dino hood 350 · Top hat 350 · Unicorn horn 900 |
| Neck | Bandana 60 · Bow tie 60 · Necktie 60 · Rainbow bandana 150 · Star collar 150 · Cozy scarf 150 |
| Face | Round glasses 60 · Fancy mustache 60 · Heart sunglasses 150 · Cool shades 150 · Monocle 350 · Pink / Rainbow / LED rave shades (Wild Week prizes, never for sale) |

Cheddar is a boy, so the catalog has both boy-coded things (baseball cap, cowboy hat, king crown, necktie, cool shades, mustache, pirate hat, dino hood) and girl-coded things (tiara, flower crown, rainbow bow, bunny ears, heart sunglasses). Anyone can wear anything.

Tapping an item you own wears it; buying one wears it right away. Neck items only show on the full Cheddar (home, Closet, sheets).

**Color variants.** Most items come in 3 more colors at 40 coins each (kids 20): one drawing, with its recolorable hexes (`paint`) swapped for another color from `PALETTE` in `shop.js`. A variant's id is `<item>:<color>` (`bandana:purple`, `wizard:mint`), and it's a separate thing you own. You need the item in some color before you can buy another color. In the Closet each item is one tile with little color dots; picking it shows a row of swatches above the Buy button (solid = yours, dashed = not yet, ✓ = wearing): tap one you own to wear it, or one you don't to preview it. Kids can save up for a color too. The top hat (v1.30) is black and only its band changes color (red, purple, blue, gold). The monocle comes in gold, silver and rose gold (only 2 extra colors; `gold`, `silver` and `rosegold` are in `PALETTE` for it). Its bead chain (`.mchain`) shows on the big Cheddar and in the Closet, and CSS hides it on board corgis, where it would be a few stray pixels. No colors for the flower crown, rainbow bow, pirate hat, rainbow bandana, unicorn horn or mustache (they're already multicolored or a one-off). The old purple bandana (`bandana-purple`, v1.14–1.20) is now the bandana's purple color: `shopDefaults` renames it in `owned`, `worn` and `goal` on load.

**Board corgis.** Settings → Dress up board corgis puts the equipped hat and face item (sunglasses) on every corgi on the board (on by default for the kids, off for Default). At the win party every corgi puts them on either way, and so does the zooming Cheddar. Nothing equipped means plain corgis: there's no default party hat.

**Kids' piggy bank.** Kids don't see a coin number on the home screen. In the Closet, an item they can't afford yet has a "Save up for this" button; the home screen then shows a bar filling toward it (no numbers), which glows when they have enough. Tapping the bar opens the Closet on that item. Buying it clears the goal.

**Back pay:** the first launch with the shop (per player, `db.shopV`) credits puzzles already solved at the v1.50 base rates: a daily at its daily rate if `solvedAt` is the puzzle's date, otherwise 3; Climb holds 2 (kids: 10 each, plus their 100). No clean bonus and no weekly back pay; weeks that already had 5 days are marked paid. A one-time "Welcome to the closet" sheet shows the total. The v1.51 top-up runs right after it, so a brand-new player's Climb holds come up to the new rates too.

### Paws (v1.47)

**Two paws (v1.72, Jonathan; five slots before).** The switch under the board (`pawSwitch()` in `twopaws.js`) has two halves with Cheddar, twice as big and in his current hat and glasses, popping out of the middle:

- **No corgi** (slot 0, cell value `PAW`): "I'm sure there's no corgi here". Sniff reads these marks, one on a corgi spot is a "wrong paw", Records counts them, and every level opens on it.
- **Maybe** (slot 1, cell value 5): a what-if, "a corgi might go here". Sniff and Records ignore it.

A tap puts the chosen paw on an empty spot; a tap on either kind takes it off; double-tapping a half clears that kind. **The meaning belongs to the slot, never to the look**: the loadout (`db.paws`, `db.pawEdge`, two entries each) only changes how each one is drawn, so a new look repaints marks already on boards. On the board a Maybe is just the player's Maybe paw, no badge (Jonathan's pick). Cheddar talks in a bubble right under his chin; the row keeps room for two lines, so short hints don't move the buttons. Tapping him (or the bubble) puts a Sniff clue away. Under 720 px of height everything in the row is smaller.

**Older saves:** `fromFiveSlots()` in `shop.js` keeps slot 0's paw for No corgi and gives Maybe the first *bought* brainstorm paw, else the first with an outline, else slot 2's (outlines come along; everything stays owned). Marks saved as 6–8 open as 5; a puzzle's save is only rewritten when it's played.

**The lesson (`twopaws.js`):** "Your two paws", four steps on one 5×5 (two spots ruled out for sure, two maybes, a what-if that knocks one out, the corgi), about a minute, with the free paws like every lesson. It's offered once per player in Cheddar's bubble (`db.twoPaws.asked`; Not now or playing on also counts), pays 5 coins once (kids 10), sits at the top of Cheddar's tricks, and is the welcome tour's second stop (rules → two paws → Last spot).

**Shadow paws (v1.66):** Auto paws are drawn as a shadow of the No corgi paw's look (`shadowSvg()` in `pawart.js`): a plain starter stays today's Auto paw in its own color (plum exactly as before), and any other look, with its outline, is drawn faded (`.pshadow`, opacity .35) and still. Lessons keep the plain plum Auto paw. **v1.72:** a shadow is just the paw. Effects (Fireworks' sparks, Ripple's ring, the Zoomies streaks and spark, the Holo and Shining gold glints; marked `.fx`) are left out, and eleven looks that nearly vanished on a yard of their own color fade to .45 instead (`SOFT` in `pawart.js`). Checked for all 49 looks on all 10 yards in Chrome and in WebKit (Safari's engine).

- **Closet → Paws:** the two paws on top, No corgi and Maybe (tap one, then pick its look), a 6×6 preview board with yard colors showing the chosen paws and the motion pattern, the outline for the chosen slot, the Motion patterns, then the catalog by tier with Buy and theme color swatches. Owned paws go in with a tap; others are tried on the preview with Buy (kids: Save up for this, and the piggy bank opens the Paws tab).
- **One paw per slot, each paw in at most one slot.** Putting a paw in a filled slot: if it was in the other slot, the two swap; otherwise the old one leaves the loadout. The five starters are free and can go in either slot, and **Reset to starters** puts plum in No corgi and blue in Maybe with no outlines (bought things stay owned; the motion pattern stays).
- **Starters keep today's look exactly** (plum at opacity .5, the rest .9). All bought paws are fully opaque.

| Tier | Price (kids half) | Paws |
| --- | --- | --- |
| Bold starters | 150 each | Bold plum, blue, green, orange, magenta (today's colors, not see-through) |
| Solid colors | 350 each | White (thin plum outline), Charcoal, Navy, Teal, Chocolate, Sky (thin blue outline) |
| Textures | 900 | Gold, Pride, Checkerboard, Cow, Polka dot, Watermelon |
| 3D finishes | 900 | Puffy, Jelly, Clay |
| Animated | 1,500 | Glow, Shining gold, Pride wave |
| Specials | 2,000 | Fireworks, Ripple, Holo, Neon marquee, Disco (their effects reach past the paw, inside its cell) |
| Theme colors | 100 each, after the theme | Glow: pink, mint · Puffy, Jelly, Clay: pink, blue, green · Cow: black with white spots · Polka: white with pink dots |
| Outlines | 150 each | White edge, Black edge: bought once, then picked per slot |
| Motion patterns | 2,000 each | Wave, Random, Spiral (Together is free) |

- **Announcement (v1.48):** a "New: paws! 🐾" pop-up on home (five sample paws, a line about No corgi and Maybe for grown-ups, kid wording for the kids) with **See the paws** (opens the Paws tab) and **Later**. It shows once per app launch, after any welcome, unlock or Wild Week sheet, until the player has opened the Paws tab (`db.seenPaws`). Every player gets their own.
- **Motion demo (v1.49):** under the Motion chips, a 6×6 demo board plays the pattern being looked at (owned or not) with a line saying what it does. It uses the animated paws on the preview, or Ripple paws when there are none (motion only changes animated paws, so the main preview board alone showed nothing). Tapping a Motion chip scrolls the demo into view, clear of the Buy bar.
- **Messages** name the slot's paw: "Cleared the gold paws".
- **Lessons (Cheddar's tricks) stay vanilla:** lesson boards always draw today's starter paws, whatever the loadout.
- **Motion:** animated paws all beat on one shared clock (every paw animation starts at time 0 of the page's timeline, `syncPaws()` in `app.js`). The motion pattern only adds a per-cell `animation-delay` (`--pd`, `motionDelay()` in `pawart.js`): **Wave** grows with row + column (0.2 s a step), **Random** is a fixed phase per cell, **Spiral** follows the angle around the board's center. Only `transform` and `opacity` animate (Neon's running dots animate `stroke-dashoffset`), motion stays inside the paw's cell, and it pauses while a sheet is open (`body.sheeted`) or the app is in the background (`html.hid`). Settings → Sparkles and motion → **Paw motion** off makes board and swatch paws still (the Closet preview still moves); `prefers-reduced-motion` makes everything still. The still look is each paw's resting drawing (Fireworks' sparks part way out, Ripple a faint ring).
- **Drawing:** every paw lives in the original paw's 40×40 space. The shape is one path (`PAW_D`), kept once in a hidden svg as `#pw-d` with a clip (`#pw-clip`) and an outside-only mask (`#pw-out`); paws reference them with `<use>` and `url(#…)`, and each paw's own gradients sit in the same hidden svg once (`pawDefs()`), with ids starting `pw-<paw>-`. CSS comes from `pawCss()`. Render-check new paws with `node tools/paw-sheet.mjs --out /tmp/paws [--ids gold,holo] [--t 0,0.8,1.6] [--still]`.
- **Data** (per player db, additive): `paws` (the look in each slot, default `['plum','blue','green','orange','magenta']`), `pawEdge` (`null`/`'white'`/`'black'` per slot), `pawMotion` (`together`/`wave`/`random`/`spiral`), `settings.pawMotion`, and owned ids such as `paw:gold`, `paw:glow:pink`, `edge:white`, `motion:spiral`. `pawDefaults` (run from `shopDefaults`) repairs anything unknown or not owned. The catalog (`PAW_TIERS`, `PAW_THEME_COLORS`, `setPaw`, `setEdge`, `setMotion`, `resetPaws`) is in `shop.js`. Tests: `node tools/paws.test.mjs`.
- **Not tested on a real iPhone yet:** a 10×10 board with 60+ animated paws (smoothness, heat after a few minutes). If it stutters, the fallback is to animate only the newest N paws.

**Data** (per player db, additive): `coins`, `paid {pid: coins paid}` (v1.51; was `1`), `summits {climb: 1}` (v1.51), `weeks {"2026-W46":1}`, `owned [itemId]` (colors too: `"bandana:purple"`), `worn {head, neck, face, scene, frame}`, `scenes [sceneId]`, `frames [frameId]`, `goal` (kids' piggy-bank item), `shopV`, `settings.dressBoard`, `settings.sparkles`, and the paw fields (see Paws).

**Backup:** Settings → Backup. "Copy backup code" copies base64 JSON of every `corgidoku:*` key (all players). "Restore from code" checks the code, asks, replaces everything and reloads. Safari can clear a site's storage after 7 days without a visit unless it's on the Home Screen, so a backup protects the coins.

## Sniff (hints)

Sniff shows the **next logical move from the board as it is**: the player's corgis, the spots they rule out, red paws and No corgi marks. Maybe marks are what-ifs, so Sniff ignores them, whatever they look like. `sniff()` in `engine.js` asks the grader's own step finder (`findStep`) for the lowest rung of the SPEC ladder that makes progress (last spot, confined, would block, pair lock, group lock, what if), so the grader and the hint can never disagree.

- **Two taps.** Tap 1 dims the board except where to look and names the technique ("Look at the blue yard. (Confined)"). The button then says **Answer** with its price (or **Show me** when it's free or already paid): tap 2 shows the answer (a corgi spot ringed, or the spots to paw-mark with a dashed outline) and explains it in plain words, naming yards by color. A what-if shows see-through corgis: **?** on the spot being tested, **1, 2…** on the corgis it forces, and the row, column or yard that runs out of room striped in red. Any board change clears the highlights. To put a clue away without changing anything (say, after the lesson, when you'd rather work it out yourself), tap **Undo** or Cheddar's speech bubble: the first Undo only clears the clue and undoes nothing (since v1.27). A paid step stays paid, so **Show me** still works afterwards. If the board changes, the step can change, and a new step is a new Sniff.
- **Wrong paws first.** A No corgi paw on a real corgi spot would make any logic built on it false, so a Sniff that finds one takes off **every** such paw at once and makes them glow. The next Sniff gives a logic step.
- **Prices** (`sniffPrice(db, pid, part)` in `shop.js`): free in 🐣 Chill and 🌈 Cozy; 🔥 Hard **25** and ⚡ Extreme **50** coins per step, for kids too, in dailies, past days, Climb holds and Bonus Yards. Since v1.28 the price is split to favor learning: tap 1 (where to look + the technique) is **1/5** (Hard 5, Extreme 10) and tap 2 (the answer) the other **4/5** (Hard 20, Extreme 40). Each paid tap asks first ("Sniff for 5?", "Answer for 20?"). Wrong plum paws cost the tap-1 price. There's no free peek any more: a player who can't afford a tap gets a message saying what it costs. A puzzle that already paid out and is solved in `progress` (a replay after Start over) has free hints; a hold re-climbed after Restart Climb isn't a replay, so its hints cost again (v1.51). The next tap's price sits under the nose on the button, greyed when the player can't afford it. Saved steps from before v1.28 (`{k, s, f}`) load as `{k, a}`: a whole paid step keeps its answer free; a free peek needs the answer bought.
- **The switch** goes back to No corgi every time a level opens and on Start over (v1.28).
- **Can't afford it:** the "where to look" tap is a free peek; the answer stays locked, and the button greys out with its price.
- **Mistakes, not hints:** hints never lower the pay (since v1.51 the mistake factor replaces the clean bonus).
- The Sniff button's icon is a drawn chibi dog nose (`sniffIcon()` in `art.js`). The last Sniff's step is saved with the puzzle's progress (`sn`), so leaving and coming back keeps a paid answer free.

## Cheddar's tricks (v1.35)

Short lessons, one per rung of the SPEC ladder: **The rules, Last spot, Confined, Would block, Pair lock, Group lock, What if** (What if in three parts since v1.36; see below). Each has **Show it** (a tiny board with the trick in a sentence or two and the cells that matter outlined), **Watch it** (one move in three frames with Back/Next: where to look, why, the move made) and **10 practice boards**. The plan is `corgidoku-tutorial-plan.md` in the Corgidoku project; `tricks.js` is the UI, `lessons.json` the boards.

- **Where:** a 🎓 Tricks pill on home and a button on How to play open the **Cheddar's tricks** page. It groups the lessons by track (Chill 0–3, Cozy 0–4, Hard 0–5, Extreme 0–6), only for the modes the player can pick: the current mode's track first with every lesson, then the others with a row of ✓ chips and any lessons they add. A track whose lessons are all done shows "Ready for Cozy ✓" (also on the finish sheet the first time). Each lesson row shows ✓ Learned (and how many More practice boards), "Skipped · pick up at board 4", "Board 3 of 10" or the time and coins. A new lesson opens at Show it; any other opens a sheet: pick up at the first unfinished board, replay Show it and Watch it, or More practice once it has its ✓.
- **Pop-up card:** when a puzzle (daily, past day, Climb hold, bonus yard; not Wild Week) has a stored `lv` above the highest lesson the player has done or seen, Cheddar's bubble offers it: "New trick in this one: Pair lock. Lesson and practice, about 5 minutes?" with **Learn it** / **Not now**. It never blocks play: tapping the board counts as Not now. Not now waits 7 days for that lesson (`db.lessonSnooze[id]` = the date). Learn it opens the lesson with **Play my puzzle ›** under it (and on the back arrow), which goes back to that board.
- **Sniff link:** when Sniff's hint (either tap) uses a technique the player hasn't finished, "Learn this trick: Pair lock →" shows under Cheddar's bubble. It goes away with the clue (Undo, the bubble, any board change).
- **Welcome tour:** the first How to play sheet (a new player's first puzzle) offers **Take the tour 🎓**: The rules, then "Next trick: Last spot" from its finish sheet, then back to the puzzle. Existing players never see it (they have `seenHelp`).
- **Practice:** boards come from `lessons.json` in order (`main[0..7]`, then boards 9–10 for the track: the lesson's own track uses `main[8..9]`, others `finale[track]`; the track is the one the lesson was opened from, else the current mode's). The board is drawn like a game board: corgis, the paws the grader had worked out, and faint auto paws. The task sits above it with a count ("0 / 2"). The rules: tap a corgi that breaks a rule (either of the pair is right). Last spot: double-tap (a single tap is a scratch paw; a paw on the answer gets a nudge). Every other lesson: each tap paws a spot and is judged at once; What if takes any spot in `ok` (every spot that dead-ends within 6). Found answers are locked (green ring); wrong paws stay as marks (red dashed ring) until Undo or a second tap. No timer, no treats.
  - **Right tap:** the answer drawing from Sniff. Would block: a ghost corgi on the spot, its reach shaded, the emptied unit striped red, then the paw lands. What if: ghost corgis ?, 1, 2… to the striped dead unit. Confined and the locks: the step's area spotlighted. Cheddar says why (and how many are left). **The last right move finishes the board on the tap (v1.37):** Next board shows at once (Undo greys out) and gives a short pulse, and the drawing plays on over it. Board taps on a finished board leave Cheddar's words up and pulse Next again. The lesson buttons ignore taps for 0.35 s after Next appears and after a new board opens, so a quick double tap on Next can't press the next board's button in the same place. **No pause between finds (v1.38):** on boards with several spots to paw, each right tap counts at once, however fast they come; a new tap clears the last drawing and starts its own. **A reminder on the way back (v1.40):** a lesson opened straight into practice (Pick up at board N, More practice, the Sniff link on a started lesson) puts the trick's Show it line in Cheddar's bubble ("Confined: If every spot left in a yard…"; What if parts say "What if:", 6a's own line already starts with it). So does coming back to the app after 5+ minutes away mid-board, and tapping Cheddar's face during practice, any time. A fresh lesson's board 1 keeps "Your turn."
  - **Wrong tap:** a ghost corgi on the spot with its reach shaded and the trick's spots that are still open glowing, and Cheddar says why it doesn't work (inside the unit itself; not in the line or yard the trick fills; a what if that runs out of forced corgis with room everywhere; a rules corgi that touches nothing). Nothing resets. The 2nd wrong tap on boards 7–10 brings the outline back; the 3rd offers **Show me**, which plays the answer and marks the board done with help.
  - **Outlines:** boards 1–6 and Show it outline the engine's `look` (the unit, the pair of corgis, or the lock's group); What if outlines the unit that runs out of room, since its `look` is the answer itself.
  - **Paw prints:** 10 along the top: filled = done alone, ringed = done with help, faint = not done.
- **Skip** is on every screen (Show it and Watch it too). It ends the lesson where it is; the boards not done stay open (`skipped`), and the lesson counts as seen. Picking it up goes straight to the first unfinished board. Leaving by the back arrow or Play my puzzle keeps the place too, without the Skipped label.
- **Coins:** 10 (kids 20) once per lesson, when all 10 boards are done with or without help (`lessonPay` in `shop.js`, guarded by `paid`). More practice and replays pay nothing. Each What if part is a lesson for this: all 9 lessons pay 90 (kids, who never see What if: 6 lessons, 120).
- **More practice:** a fresh set from the spare pool (`spares[more % spares.length]`: 8 boards plus boards 9–10 for the track), same ramp, no coins. Lessons 0–4 have 2 sets, Group lock and What if 4, then they come round again. Replaying a learned lesson's Show it and Watch it leads into More practice.
- **Kids** get the same lessons and all 10 boards, with their own shorter lines (colors instead of yards). Their tracks are Chill, Cozy and Hard; Chill comes first in Chill mode.
- **Data** (per player): `db.lessons[id] = { seen, done, at, board, help: [], skipped: [], paid, more, mb }`, ids `0`–`5` and `6a`/`6b`/`6c` (`board` = first unfinished board, `mb` = where the current More practice set picks up), `db.lessonSnooze`, `db.lessonBadges` (track badges already shown). All in the player's db, so backups include them.

### The boards (push 1)

- **`allSteps(B, cand, placed, level)`** in `engine.js` lists every step at one level, from the same code as `findStep` (now one `levelSteps` function), so they can't disagree. Level 3 steps are grouped by the unit that would be emptied (`cells` = every spot that would empty it); level 5 covers every group size; level 6 lists every starting spot that dead-ends within 6, with its depth. `grade()` takes `onStep(B, cand, placed, step)`, called before each step. Grader logs are byte-identical to before on all 4,950 shipped boards.
- **`tools/lessons.mjs`** makes about 50k fresh boards (5×5–10×10, `--seed 7`), skips any whose `canonicalKey` is in a shipped file (puzzles, bonus, Wild), and grades each. The state before each level-L step is a candidate for lesson L, kept only if one level-L step explains every level-L move (the answer is unique and its count honest). **What if** is the exception: almost every level-6 board has 5–30 spots that dead-end within 6, so a board is kept when one spot has the shortest chain (that's the answer and Show me); `ok` lists every spot that dead-ends, and any of them is a right tap. Lesson 0 takes a correct partial board and moves one corgi so exactly one pair breaks exactly one rule (`side`, `diagonal`, `row`, `column`, `yard`); `ans` is the pair, `moved` the corgi that moved.
- **The ramp** (tiers A = boards 1–3, B = 4–6, C = 7–8, D = 9–10): sizes per lesson are in `SIZES`, the form each board practices in `FORMS`, answer sizes in `ANS`. A and B have `help: "outline"` (`step.look`), C and D `"none"`. Board 9–10 sizes follow the track: Chill 6/7, Cozy 7/8, Hard and Extreme 9/10.
- **`lessons.json`** (version 2): `boards` (source `{n, r, s}`, each used once) and `lessons[]`: `{ id, name, tracks, show, main[10], finale: {track: [b9, b10]}, spares: [{ boards[8], finale: {track: [b9, b10]} }] }`. `main` boards 9–10 are for the lesson's first track (0–3 Chill, 4 Cozy, 5 Hard, 6 Extreme); `finale` has them for its other tracks. A board: `{ board, tier, help, n, src, c (corgis), p (deduced paws; auto paws come from the corgis), ans, count, form, fill (share of cells decided), step (findStep-style evidence) }`, plus `ok` (What if) or `moved/from/rule` (lesson 0). Spares: 2 sets for lessons 0–4, 4 for Group lock and each What if part. Yard colors on a lesson board are shuffled per board (`yardPerm('t:<src>')`), like puzzles.

### What if in three parts (boards push, 2026-11-27)

Plan: `corgidoku-whatif-plan.md`. The UI for the parts shipped in v1.36 (next section).

- **`lessons[6]`** is `{ id: 6, name: "What if", tracks: ["extreme"], parts: { a, b, c } }`. Each part has the usual shape: `{ part, name, show, main[10], finale: {}, spares: [4 × { boards[8], finale: { extreme: [b9, b10] } }] }` (40 spares per part).
- **6a When to use it ("Stuck or not?"):** states from boards that need a what-if (`lv` 6). Sizes 6, 6, 7, 7, 8, 8, 9, 9, 10, 10; spare sets draw their sizes at random leaning to 9×9 and 10×10 (weights 6:1, 7:1, 8:2, 9:3, 10:3, sorted), with the same mix shuffled. Each set has 4–6 **stuck** boards (`stuck: true`: no level 1–5 move; `step` is the shortest what-if, for after "Time for a what if"; `ans`, `ok`, `place` empty, `count` 0) and the rest **not stuck** (`form` = `n2`…`n5`, the easiest level; never a plain last spot; at least one Pair or Group lock per set). On a not-stuck board `ok` is every move a level 1–5 step makes (`place` = the ones that take a corgi, the rest are paws), `ans` and `step` are the grader's own step (Show me), and `count` is 1: one right move answers it. `help` is `"none"` on every 6a board, since an outline would give it away.
- **6b One forced corgi:** every chain 1 forced corgi; sizes 6, 6, 6, 7, 7, 7, 7, 8, 9, 10; outlines on 1–6 as before.
- **6c Longer chains:** boards 1–4 run 2 deep, 5–8 run 3, board 9 (9×9) 4 and board 10 (10×10) 5, in the main set and all 4 spare sets. `ok` is still every spot that dead-ends, so any right tap needs a chain at least that long.
- **The hunt** (`tools/hunt-chains.mjs`): fresh boards almost never stop where the shortest chain is 3+ (none at 4+ in 50k). It starts from a fresh board that needs a what-if, moves one yard cell at a time into a neighboring yard (keeping the answer, a unique answer, connected yards and a guess-free solve), and keeps the change when the board's best chain is no shorter; "best" = the deepest state whose shortest chain is held by one spot. Loops are bounded by counts, not time, so `--seed` fixes the file; `--scale` and `--workers` for a bigger run on the PC. Seed 7 gave 106 boards (6×6 d2, 7×7 and 8×8 d3–4, 9×9 d4, 10×10 d4–6).
- **Lessons 0–5 don't move:** the What if boards come from their own streams (`EXTRA` boards that need a what-if, own seeds and reservoirs, plus the hunt), so lessons 0–5 have the same 300 boards as push 1. Only their `src` numbers changed, which reshuffles their yard colors.
- **Tests:** 6a re-checks stuck (findStep at level 5 finds nothing, the stored what-if is Sniff's) and not stuck (`ok` = every level 1–5 move, corgi moves on the answer and paws off it, Show me re-checked from SPEC), and that the source board needs a what-if; 6b/6c check each board's depth; every set's mix; at least 10 chains 4–5 deep. Planted faults (a flipped stuck flag, a dropped right move, a not-stuck board marked stuck, a set with no stuck boards, a shallow board in 6c's slot 9, a depth-2 board in 6b, a wrong paw) were all caught.

### What if in three parts: the UI (v1.36)

- **Three lessons.** What if is now `6a` **When to use it**, `6b` **One forced corgi** and `6c` **Longer chains** (`PARTS` in `tricks.js`), each with its own Show it, Watch it, 10 practice boards, Skip, More practice, ✓, record and 10 coins. `tricks.js` reads `lessons[6].parts.{a,b,c}`; "lesson 6" (a puzzle's `lv`, a Sniff step's level) means What if as a whole, done when all three are (`trickDone(6)`), and `openLesson(6)` opens the first unfinished part.
- **Page:** the Extreme track lists the rows **6a What if: When to use it**, **6b What if: One forced corgi**, **6c What if: Longer chains** after Group lock (9 lessons; "Ready for Extreme ✓" needs all three). Other tracks' Extreme card shows chips `0`–`5`, `6a`–`6c`.
- **6a "Stuck or not?"** No outline anywhere (it would give the answer away). Show it is a stuck board; Watch it: try the easier tricks → none works, that's stuck → the what if on the ? spot. Practice: the task "Stuck or not? If an easier trick works, paw a spot it rules out. If none works, tap Time for a what if." and a **🤔 Time for a what if** button beside Undo.
  - **Not stuck:** a paw on any spot in `ok` answers the board (one move). Cheddar explains it with the easier step that rules that spot out (`stepAt`: `allSteps` levels 1–5 from the board as it stands) in that trick's own words and drawing, then "Not stuck: no what if needed." The button is a miss ("Not stuck yet: an easier trick works on this board."); from the 2nd miss on that board Cheddar names the trick ("Look for a Pair lock."). Any other spot is a miss ("No trick from Last spot to Group lock rules that spot out.").
  - **Stuck:** the button is right; Cheddar plays the stored shortest what if (ghost corgis to the striped dead unit), paws its spot and the board is done. A paw on a spot is a miss; if that spot does dead-end in a what if, Cheddar says so and points to the button.
  - The 3rd miss offers **Show me** (stuck: the what if; not stuck: the grader's step, dashed paws).
- **6b and 6c** play like the v1.35 What if (any spot in `ok`, the chain drawing, the outline of the dead unit on boards 1–6). 6c's Show it and Watch it run a 2-deep chain; its boards 9–10 run 4 and 5 deep.
- **Finishing 6a or 6b** offers **Next part: One forced corgi ▶** / **Next part: Longer chains ▶** (when that part isn't done yet) above More practice.
- **Pop-up card and Sniff link:** a What if puzzle offers What if while any part is still new (not seen or done), and always the **first unfinished part**, so the order holds: "New trick in this one: What if. It has three short parts. Start with part 1: When to use it?", later "This one needs What if. Ready for part 2: One forced corgi?". The snooze is per part. The Sniff link reads "Learn this trick: What if, part 2 →". Lessons 0–5 are offered as before (a seen What if part counts as level 6 for them).
- **Migration** (`migrateLessons`, on every load, idempotent): a player with the v1.35 What if ✓ (`db.lessons[6].done`) gets **6b ✓** with `paid` set (its coins kept, no second payment), `help` and `more` carried; 6a and 6c start fresh. Anything short of a ✓ carries nothing (Jonathan's call). `db.lessons[6]` is removed, a What if snooze moves to `6a`, and `lessonBadges.extreme` is cleared so "Ready for Extreme ✓" shows again once all three parts are done.

## Scenes

Scenes are pictures behind the whole app (home, play, the Climb, past days, the Closet). They come **only from the Climb** and can never be bought: one every 20 holds (Chill: every 10). The kids reuse the grown-up scenes. Every summit also gives a **summit frame** around the board. Pink (the original background) stays free and selectable.

| Climb | Scenes by hold | Summit frame |
| --- | --- | --- |
| Cozy (60) | 20 Lawn · 40 Beach · 60 Mountaintop | Rainbow |
| Hard (80) | 20 Ocean · 40 Autumn forest · 60 Lava flow · 80 Snowy peak | Gold |
| Extreme (120) | 20 Night sky · 40 Aurora · 60 Canyon · 80 Clouds · 100 Outer space · 120 The Moon | Starlight |
| Chill (40) | 10 Lawn · 20 Beach · 30 Ocean · 40 Night sky | Rainbow |

All 13 are in the catalog (`SCENES` in `shop.js`). Dark scenes: Lava flow, Night sky, Aurora, Outer space, The Moon. Kids see the 8 their climbs can give (not Aurora, Canyon, Clouds, Outer space or The Moon), and a locked scene tells a kid the Chill hold first when it has one ("Ocean: Chill Climb · hold 30").

**Unlocking.** `syncUnlocks(db)` runs on every launch and after every solve. It unlocks every scene and frame whose milestone hold was ever solved (`progress[pid].solved` or `paid[pid]`, so Start over can't take one away). It's idempotent and never removes anything, so it also covered players whose back pay (`shopV`) ran before scenes existed. Found at launch: one "Climb rewards!" sheet (or a list on the first-time "Welcome to the closet" sheet). Earned by a solve: a "New scene: Lava flow!" / "New frame: Gold!" sheet with a preview and **Use it**, then the win sheet.

**Drawing.** 390×844 SVG, `preserveAspectRatio="xMidYMid slice"`, flat fills with soft darker outlines (Sticker style). The board covers the middle of the play screen (about y 92–460), so each landmark sits in a **top corner** (clear of the home subtitle and the play-screen clock) or the **bottom band** (under the play buttons), and Cheddar sits on each scene's ground on the home screen:

| Scene | Top corner | Bottom band |
| --- | --- | --- |
| Lawn | sleepy sun (left) | big daisies |
| Beach | sun (right) | sandcastle, beach ball, starfish |
| Mountaintop | rocky peak with a pink pennant (left) | stone cairn, edelweiss |
| Ocean | striped lighthouse (left), whale tail (right) | underwater fish, coral, starfish; Cheddar sits on a pier |
| Autumn forest | big orange tree (right) | pumpkins, hedgehog in a leaf pile, toadstools |
| Lava flow | volcano crater (left) | lava river |
| Snowy peak | snow-capped peak (right) | snowman, sled, pines |
| Night sky | sleepy crescent moon (left) | campfire, lantern, tent |
| Aurora | aurora swirl (left) | arctic fox, cabin |
| Canyon | striped butte (left), little sun (right) | saguaro, tumbleweed, lizard |
| Clouds | hot-air balloon (left) | rainbow, cloud castle; Cheddar sits on the cloud sea |
| Outer space | ringed planet (right) | rocket, UFO; Cheddar sits on a mint planet |
| The Moon | Earth (left) | craters |

Gradients or clip paths in a scene need ids unique to that scene (`cldsky`, `aurora*`, `cy*`), because the Closet shows several scenes at once. Regenerate with `python3 tools/scenes.py` (add `--svg out` to also write the SVGs for checking with `rsvg-convert`); `scenes.js` is its output.

**Play screen.** The scene sits under a tint: white at 45% on light scenes, navy `rgba(28,26,58,.35)` on dark ones (`dark: true`: Lava flow, The Moon). The board, cells and yard colors never change.

**Text on scenes.** On dark scenes the subtitle, bar titles, the play-screen clock and treats line, and the Climb labels turn `#F3EAFF` (`body.dark`). On light scenes the subtitle and the clock/treats line use the full ink color (`--ink`), because the soft ink can't reach 4.5:1 on a colored sky. On-picture text also gets a soft halo; the play screen's treats/Relaxed line and clock sit on soft pills (white 72% / navy 62%), since the top corners are where landmarks live; and the Climb's labels (hold sizes, summit and base camp) sit on small backings because the Climb scrolls over sky and ground alike. Measured against the scene pixels behind each whole text box (5th percentile, halo removed, pills included), the home subtitle, the play and Closet bar titles, the clock and the Relaxed line pass 4.5:1 on all 13 scenes at 390×844 and 390×797 (the Home Screen app); the lowest is the play bar title over Outer space's ringed planet at 5.7:1. The faint version tag at the bottom of home is decorative (35% opacity) and not held to it. In Safari with its toolbars showing (390×664) the picture shifts about 90px; the halo and pills keep text readable.

**Climb labels.** A milestone hold shows what it gives until it's earned: "🔒 Lava flow at hold 60", "🔒 Gold frame at hold 80".

**Summit frames.** A 5px gradient ring around the board (rainbow, gold or starlight), a soft glow, and 4-point sparkles on the ring's corners and edges, never over the cells. **Since v1.29 they move all the time**, because they're the hardest things to earn: the Rainbow's colors chase around the ring (one lap every 7 s), a glint sweeps around the Gold ring every 5.5 s and then rests while its sparkles pop now and then, and on Starlight two soft lights drift around (12 s) while the sparkles twinkle and drift. How: `.fring` is a layer under the board (`z-index` 0, the board is 1) that clips a 150% square (`.fring i`) holding a conic gradient (`--fspin`), and only its `transform`/`opacity` animate, so the cells never repaint. The motion pauses while a sheet covers the play board (`body.sheeted`) and while the app is in the background (`html.hid`). The Closet's Frames tab and the unlock sheet move too. The burst when a puzzle opens and when it's solved still plays on top. Settings → Sparkles and motion → **Frame sparkles and motion** (was "Frame sparkles" and before that "Summit sparkles"; same `settings.sparkles` key; on by default) off = a still ring with no sparkles and no motion. `prefers-reduced-motion` keeps the sparkles but stops all of the motion.

**Closet.** Scenes and Frames tabs. **Tapping anything you own puts it on right away** (outfits too, and Pink / No frame / Nothing), with no button to press. Tapping something you don't own previews it and shows a bar pinned to the bottom of the screen: Buy (with a confirm), Save up for kids, or for scenes and frames where to earn them. Locked scenes and frames are grey with a lock and "Hard Climb · hold 60", and never have a Buy button. The Frames tab shows a little solved board in the frame. Kids only see what their climbs can give (The Moon and Starlight need Extreme, so they're hidden for them).

**Win timing.** The win sheet (and any unlock sheet) waits until the board party and Cheddar's zoomies finish: 3.5 s, up to about 4 s on a 10×10. With `prefers-reduced-motion` it's 0.7 s.

## Field research reports

Settings → Field research mode asks for a 1–10 difficulty rating after each solve. Send report shares one CSV line per solved puzzle: `mode,id,size,lv,steps,secs,mistakes,hints,rating,date,chains,depth,maps,flips,taps,corgis,paws,wrongpaws,brainstormwrong,pawsback,undos,answers,autopaws,relaxed` (`chains,depth` are only filled for Extreme what-if boards; `maps` only for Wild Week boards, whose mode is `wild-cozy`, `wild-hard` or `wild-extreme`; the columns from `taps` on come from the solve log's first-solve entry and are blank for solves from before v1.53). `lv` and `steps` come from the grader, so ratings vs `lv`/`steps` show how well the grader's difficulty matches how hard it felt.

## Solve log (v1.53)

Push 1 of the leaderboard plan (`claude/corgidoku-leaderboard-plan.md` in the Corgidoku project): the stats are collected now, so the Records screen (push 2) and the shared board (push 3) have data when they're built. Nothing on screen changed. `stats.js` holds the pure parts.

- **`db.uid`**: 16 random hex characters, made once per player (Default and each kid). It will be the player's identity on the shared board. It's in the player's db, so it travels in the Backup code.
- **`db.log`**: one entry per **first solve** of a puzzle (about 250 bytes): `id`, `k` (`daily` = solved on its date, `past`, `climb`, `bonus`, `wild`), `md` (`chill`/`cozy`/`hard`/`extreme`), `d` (the puzzle's date, dailies and Wild), `at` (ISO time), `n`, `st` (grader steps from the puzzle file, else `grade()`), `t` (seconds on the game clock), `m` (mistakes), `sl`/`sa` (Sniff looks and answers), `tp` (board taps and paw drags; a double-tap is 2), `cp` (corgis placed right), `pw` (hand paws placed, both kinds; since v1.72, dragging one kind over the other takes one back and places one), `pwx` (hand paws placed on a corgi's answer spot, either kind, counted when placed), `pxb` (how many of those were Maybe; brainstorm colors before v1.72), `pwr` (hand paws taken back: tapped off, drag-erased, Clear paws, double-tapping a half of the switch, Undo), `prb` (how many of those were Maybe, v1.72), `un` (Undos), `ap`/`rx` (Auto paws, Relaxed at the solve), `fit` (`db.worn` then: head, neck, face, scene, frame), `v` (app version), and `fl` (map flips, Wild). Sniff taking off wrong paws, Start over and Snack break don't count as taking paws back. **Tap-off grace (v1.55, replaces v1.54's Undo grace):** tapping off a paw within 2 seconds of putting it down, by a tap or a swipe, cancels it as if it was never placed (no `pw`, `pwx`, `pxb` or `pwr`). It covers misclicks and crooked finger drags (`tapOffGrace` and `notePaws` in `stats.js`). An Undo within 2 seconds of putting paws down gets the same grace (v1.56); older paws an Undo takes off count as taken back. Clear paws and the swatch clear count normally.
- **Once only.** The counters (`ct`) and a logged flag (`lg`) live in the puzzle's `progress`, which Start over and Snack break keep, so a replay never logs and a restart can't clean the counts. **Restart Climb** drops progress, so a re-climbed hold logs again, marked `rc: 1` (Jonathan's call, 2026-12-08). A puzzle started before v1.53 and solved after is marked `ps: 1` (its counters missed the earlier moves).
- **Backfill** (`backfillLog`, every launch, idempotent): each puzzle solved before v1.53 gets an entry marked `bf: 1` with what the save holds (id, kind, mode, date, `at` = the solve date, size, best time, Wild flips) and no mistakes, Sniffs or paw stats, since old mistake counts include replays. So backfilled entries count for fastest times, not streaks. Climb holds paid but cleared by Restart Climb get an entry with no time. Steps (`st`) are filled in once the puzzle files load (`fillLog`).
- **Tests:** `node tools/stats.test.mjs`; `node tools/stats.pw.mjs` with `python3 -m http.server 8765` running here.

## Records (v1.57)

Since v1.59 the top of the screen has a **🏆 Me / 👪 Family** switch once the family board is set up (see Family board).

Push 2 of the leaderboard plan: the current player's personal bests, built from `db.log` only (`records.js` does the math, `renderRecords()` in `app.js` draws it). Open it from the **🏆 Records** tile next to Day streak and Solved on home. Mode tabs at the top (the player's own modes). Every row shows Cheddar's head in the outfit worn at that solve (`fit`).

- **Clean streak** (now / best): **dailies only** (v1.58), each solved on its own date, in a row with no mistakes and no Sniff look or answer. Past days, Climb holds and Bonus Yards neither extend nor break it. Relaxed solves count (mistakes are still logged). Backfilled solves are skipped, so streaks start at v1.53.
- **Fastest daily**, one row per board size: dailies and past days only, no Sniff; mistakes allowed and shown as a pink tag (a clean one gets a mint tag). Ties keep the earlier solve.
- **Pace per step**: seconds ÷ grader steps (`st`), best ever and the median of the last 10. Every kind but Wild, no Sniff.
- **The Climb as passes:** a hold's first entry is pass 1; each re-climb after Restart Climb (`rc: 1`) is the next pass. Each pass shows how high it got, and a lap table gives the total game-clock time to holds 5, 10, 15… The 👻 column is this pass minus the one before (mint = ahead). A lap with a missing time (a hold paid before v1.53 with no saved time) shows –.
- **Kids (v1.58):** no Records for Chill; the tabs are Cozy and Hard. On Cozy they see only the clean streak and the Climb passes, with "Faster 👻 / Slower 👻" per lap instead of times. On Hard they see everything with times. Their ghost line on the win sheet is "faster / slower than your last climb" on Chill and Cozy, with times on Hard.
- **Ghost line on the win sheet:** every 5th hold of a re-climb, "👻 Hold 10: 1:12 ahead of your last climb" with both times (`ghostLap`).
- **How you play** (not ranked): taps and paws per corgi, paw accuracy with Auto paws on and off, wrong paws, paws back and Undos per solve, clean %. Every paw number is No corgi only (v1.72, Jonathan: Maybe is a free guess): placed `pw − pwb`, wrong `pwx − pxb`, taken back `pwr − prb` (solves before v1.72 can't split take-backs, so theirs count both kinds). Only solves with full counters count (not backfilled, not `ps`).
- **Solves from before v1.53** (`bf`) count for times only (fastest, pace, Climb laps) with a "before stats" tag or ≈, since their time could include a Sniff or replays.
- **`pwb`** (new log field in v1.57): how many hand paws placed were Maybe (brainstorm colors before v1.72), so No corgi accuracy has its own denominator. Entries before v1.57 use `pw`.
- **Tests:** `node tools/records.test.mjs`; `node tools/records.pw.mjs` with `python3 -m http.server 8765` running here.

## Family board (v1.59)

Push 3 of the leaderboard plan: a shared board on Cloudflare (`server/`, deploy steps in `server/README.md`) for the grown-ups of the family (about 5 people, built for 10). Kids are never on it.

- **Where:** Records gets a **🏆 Me / 👪 Family** switch at the top, and Settings gets a **👪 Family board** row (grown-ups only). Both stay hidden until the board exists (`FAMILY_API` in `app.js`, or an invite link that carried `&api=`), so nothing changes for anyone until it's turned on.
- **Joining:** one family code. A link (`…/corgidoku/#join=CODE`) opens a Join sheet, or the code (or the whole link) can be pasted in Records → Family. On iPhone and iPad, a link opened in a Safari tab shows "Play from your Home Screen?" with **Copy invite**, because the Home Screen app's saves are separate from Safari's. The server gives each person a secret key; a forwarded code can only add a new player (whom the admin can remove), never post as someone else. Wrong codes lock that address out after 20 an hour.
- **Names** follow Settings → Your name (first 12 characters, unique, case doesn't matter). The Join form picks the board name and doesn't change Your name. A taken name keeps the old one and says so at the bottom of the Family view. An admin rename sticks until the person changes Your name.
- **The view:** everyone's current Cheddar (gallery strip, you first and ringed), the player's mode tabs (Cozy, Hard, Extreme), then four cards, each with a **Just me** chip:
  - ☀️ **Today's daily:** times stay hidden until you've solved that mode's daily (you see who has, with "time hidden"), with **Play today's puzzle**. After that it's ranked by time with clean / mistakes tags; a Sniff solve is listed last without a rank. Resets each day.
  - ⏱️ **Fastest ever** per board size (top 5, plus your row), ✨ **Clean streaks** (now, best), 🐾 **Pace per step** (ranked by "usually", the median of the last 10, best shown too). Same rules as local Records (`records.js`).
- **What posts:** every solve in `db.log` since v1.53 in Cozy, Hard and Extreme (dailies, past days, Climb holds with their pass, Bonus Yards). Not backfilled solves, Chill, Wild, or kid players. Only the fields the boards need; taps and paw stats never leave the phone (paw accuracy stays in Records).
- **Offline:** the queue is the log minus what the server acknowledged (`sent` in `corgidoku:fam`). It's sent on launch, after a win, when the app comes back, when the phone is back online, and when the Family view opens. The footer shows "N solves waiting to send". The server ignores anything it already has (`uid`, `id`, `pass`), so a resend or a second device never counts twice.
- **Backup and restore:** `corgidoku:fam` (with the key) is in the Backup code, so restoring onto a new phone or an iPad keeps the same player.
- **Safety (Jonathan: "make 10000% sure my sister's game doesn't wipe"):** the board never writes a player's save. Everything it keeps is in its own key, `corgidoku:fam`; it only reads `db.log` and `db.worn`. A dead or unreachable server, a bad reply or a removed player only affects that key, and the game, Records and play all work without it. `tools/upgrade.pw.mjs` plays v1.58, then opens v1.59 on the same storage and checks every save is byte-for-byte the same, and `tools/family.pw.mjs` checks the save doesn't change through join, failed joins, sync and board views. **Rescue copy:** if a player's save ever can't be read, `loadDb` copies it to `corgidoku:rescue:<player>` before anything can write over it (it's in Backup codes too).

## Zoomies Week (v1.65)

One week, **Monday 2026-12-14 to Sunday 2026-12-20**, grown-ups only, raced on the family board. Plan: `claude/corgidoku-zoomies-week.md` in the Corgidoku project. Each day has three **runs** (🌈 Cozy, 🔥 Hard, ⚡ Extreme), each its own race: 3 boards (**laps**) on one clock, the same boards for everyone.

| Mode | Lap 1 | Lap 2 | Lap 3 |
| --- | --- | --- | --- |
| 🌈 Cozy | 6×6 easy | 7×7 easy/medium | 8×8 medium |
| 🔥 Hard | 8×8 L4 | 9×9 L4–5 | 9×9 L5 Mon–Wed, 10×10 L5 Thu–Sun |
| ⚡ Extreme | 8×8 X1 | 9×9 X2 | 10×10 X2 Mon–Wed, X3 Thu–Sun |

- **When:** each day's runs open at midnight on their own date (the phone's). Each day's results come out at 3 am the next morning. **The grace period (v1.70, see below):** a run not finished on its day can still be raced, or finished, until Fri Dec 25 (finished by 3 am Dec 26), and counts for its own date (`zoomState` in `shop.js`: open, catch, resume, done, closed, missed, future). Before v1.70 a run had to start on its date and closed at 3 am.
- **Starting:** tapping a run shows a start sheet (the three sizes, the rules, any ballast); the clock starts on **Go!**.
- **Spin-out (one treat):** a wrong corgi flashes red, then the board shakes for 3 s while every corgi and paw flies off, then it turns (a quarter, half or three-quarter turn, `transformBoard` t 1–3, with its yard letters shifted) and its colors reshuffle (`yardPerm` seeded by the pid, the lap and the spin-out count). The lap starts again on the turned board; earlier laps stay done. Taps are locked and the clock keeps running for all 4.2 s (0.6 flash + 3.0 fly + 0.6 turn, on the game clock). The run moves to the turned board in the save at once, so a reload mid-spin lands on it and waits out the rest. Shown as 💥 spin-outs; none = ✨ Clean.
- **In a run:** no Sniff (its spot is 🏁 Rules), no Start over, Relaxed ignored. Undo and Auto paws work. The clock always shows, pauses 1.5 s between laps (a "Lap 1 ✓ 2:41.2" banner and a short party; then the next board slides in) and stops in the background as usual. Lap pills above the board: ✓ split, the current lap ringed, the next sizes, then 💥/✨.
- **Saved progress** (in `progress[pid]`, additive): `ze` time in tenths, `zl` lap, `zsp` cumulative splits (tenths), `zsh` spin-outs, `zt`/`zf` turn and shift, `zb` ballast tenths, `zbw` fade-in left on this lap, `zw` spin-out left, `zst` start time.
- **Blind:** nobody sees anyone's time on a day's run until they finish their own (rows say "finished, time hidden"), or until the week is over (v1.70: a day you haven't raced stays hidden after its 3 am too, since you can still catch up on it).
- **Winning and coins:** the lowest total time wins (tenths; an exact tie is a shared win; a lone finisher wins). Coins per mode race, paid with the next morning's results (winner / every other finisher): Mon 50/50, Tue 60/40, Wed 70/30, Thu 80/20, Fri 120/30, Sat 150/0, Sun 200/0 (`ZOOM_LADDER`; `paid['zr:<date>:<mode>']` keeps what was paid, and since v1.70 `zoomSettle` redoes it when a catch-up changes the result). Runs pay nothing else and don't count for streaks, the weekly bonus or Solved.
- **Prizes** (never for sale, no colors, grown-ups only; `event: 'zoom'`): **Racing goggles** (face) for finishing any Monday run (one finished after midnight counts); a **Zoomies paw** per mode (an event paw tier) for all 7 runs of that mode; a **champion helmet** per mode (head) for winning its best of 7: most daily wins, then the lower total time over the days all the tied racers finished, else shared. Goggles and paws come from `syncUnlocks`; helmets from the final. Art (v1.65, `art.js` / `pawart.js`): brass-rimmed goggles with a leather strap; an open-face helmet with the visor up and a "1" roundel (Cozy pink with a rainbow stripe, Hard orange with flames, Extreme midnight purple with a lightning bolt); the paw in the mode's color with three speed streaks looping every 1.6 s (transform and opacity only, `--pd` delays, still with Reduce Motion or Paw motion off; Cozy's streaks are rainbow, Extreme adds a spark).
- **Closet (v1.65):** from Mon Dec 14 until the week is over (since v1.70: 3 am Dec 26, or the early end), prizes still possible show as locked tiles with what's left (`zoomGoal` in `shop.js`): the goggles ("Any Monday run", only while a Monday run can still be finished), each helmet ("Win the Hard series · you 2–1", the score from the family board), each paw ("All 7 Hard runs · 3 of 7", gone once a run can't be finished any more: since v1.70 only when the grace runs out). The Buy bar says the same in full. After the week only earned ones show, tagged "Zoomies Week 2026". Kids never see them.
- **Ballast (built, off):** `node server/admin.mjs zoom-ballast on` turns it on from the next day; `off` stops it. Yesterday's lone winner in a mode carries half their winning margin (raw times, before ballast) as a delay, split over the 3 laps: each board fades in over its share with a "🎒 Ballast 0:40" countdown, taps locked, clock running. A phone that started without knowing it (offline) still pays it: the board adds what it owed (`zoomBoard` ranks on raw time plus the ballast owed).
- **Screens:** a one-time takeover (`zoomIntro`, `db.seenZoom`); a checkered home card while a run can be played (today's three runs, the series per mode you raced, the pill: "Ends Sun Dec 20, 11:59 pm", "2 days left", "Last day!", then during the catch-up days "Catch up by Fri Dec 25"; v1.70: a "⏪ 14 to catch up" chip next to today's runs, a line after the week, and "✓ All raced!" with when the final comes); the **Zoomies screen** (prizes with progress, then 7 days × 3 runs); the **finish party** (v1.65: Cheddar's victory lap in his red kart, goggles on over his hat, a loop just inside the board's edge, counter-clockwise from the middle of the bottom, so he's upside down along the top; a little skid at each corner, the checkered flag waves as he crosses the line, about 3.2 s, Reduce Motion skips it; `kartLap`, `kartSvg`), then the **finish card** over checkered confetti (total, splits, 💥/✨, today's ladder, paw progress, the series; ▶ next open run, 👪 See today's race, Home); the **results** each morning after 3 am ("Yesterday's Zoomies": podium, margin, coins, series), and once the week is over the **final** (v1.65: a champions podium, one trophy card per mode raced with each champion's Cheddar in that mode's helmet and goggles and the series score, then the last results and their coins, then the helmet sheet); a 🏁 Zoomies card at the top of each Family view tab from Dec 14 to Jan 1. Results wait for the board (offline, not posted yet, or not joined: they wait).
- **Solve log:** one `k: 'zoom'` entry per finished run: `t`, `tt` (tenths), `sp` (each lap, tenths), `sh`, `m` = `sh`, `ns` (sizes), `n` = the last lap's size, `st` (the laps' steps added up), `bal`. It posts to the board (`family.js` sends the race fields). Records leave it out of pace and play style; fastest and streaks never counted it. Field reports list it as `zoom-<mode>` with size `8/9/10`.
- **Server:** `cleanEntry` accepts `z|hz|xz:<date>` runs (laps adding up, sizes, a finish between the run's date and 3 am Dec 26 in any time zone; it was 3 am the next morning before v1.70); `/boards?today=…&now=…` adds `zoom` while today is Dec 14 to Jan 1 (`zoomBoard` in `server/board.js`); a `settings` table and `POST /admin/zoom { from }`. **v1.65:** `/sync` returns `refused` (the `id#pass` of each entry it didn't store), and `famSync` marks only the stored ones sent; a refused one stays queued and is tried again on the next launch (an older Worker without `refused` counts the whole batch, as before).
- **Tests:** `node tools/zoom.test.mjs`; `node tools/zoom.pw.mjs` (also writes review mockups); the Zoomies cases in `node tools/family.test.mjs`.

### The grace period (v1.70)

Jonathan, 2026-12-20, with Halina out of town: "Let's add a 5 day grace period to the race week. Halina can go back and race any event she missed and it will refactor the results and payouts. I'm okay with you taking coins from my bank. The event ends when both Halina and I are done with all the races." Notes: `claude/corgidoku-notes-v1.60-plus.md` (v1.70).

- **Catch-ups:** any run not finished on its day (never started, or started and left) can be raced until **Fri Dec 25, 11:59 pm**, finished by 3 am Dec 26, and counts for its own date, ladder and all. State `catch` (never started) or `resume`; `zoomCatchList` lists them oldest first. A catch-up's start sheet says whose day it is and what it pays; its log entry and post carry `cu: 1` (started after its day, or finished after its 3 am; saved as `zlt` in progress). It counts for the goggles (a Monday run) and the all-7 paws.
- **Blind:** a day you haven't raced stays hidden from you (who finished, no times) until you race it or the week is over. The series' total times and their tie order wait for the end too, so nothing gives a time away. A board older than v1.70 shows every day after 3 am; the app holds back those times itself.
- **Results and coins:** a day's results still come out at 3 am (closed) and pay then, provisionally. A catch-up landing later redoes the payouts on every phone that raced that day (`zoomSettle`: only the difference moves, so coins can go back; Jonathan: "I'm okay with you taking coins from my bank"; the balance may dip below 0). A day is **fixed** once everyone who has raced this week has run it (two racers at least). The results sheet shows new results, fixes ("you'd been paid 150, it's worth 0 now") and others' catch-ups on races you ran ("Halina caught up!", `db.zoomSeen`), with a coin party when it adds up to more coins and a plain sheet otherwise.
- **The end:** the week is **over** once everyone who has raced has run all 21 (two racers at least: the early end), or at 3 am Dec 26. Runs the board gets after an early end are left out, so a late arrival can't reopen it (the board orders runs by when it got them: `solves.posted`). Then the final, the champions and the helmets (`db.zoomFinal` 2; a 1 left by a v1.65–v1.69 phone on Dec 21 doesn't count). `/boards`' `zoom` adds `grace`, `early`, `runs`, `racers` (who has raced, with how many of the 21 runs each has posted, no times) and per day and mode `closed` and `fixed`; `final` keeps its old meaning for older phones (the results are out on a day you can see; 0 on a hidden one).
- **Catch-up pop-up:** once a day (`db.zoomCatchHi`), for a grown-up on the family board (or who has raced) with races from earlier days left: how many, which days and modes, what's up for grabs (the winners' coins), the deadline and when the final comes. **Catch up now** opens the Zoomies screen; **Later** waits until tomorrow. It waits for the board's first answer, so results come first. A first-launch takeover during the grace says it instead.
- **Screens:** the home card's "⏪ 14 to catch up" chip (during the week) or line (after it), then "✓ All raced! Final as soon as Halina (7 to go) has raced them all, or after Fri Dec 25."; ⏪ Catch up buttons on the Zoomies screen (▶ Resume for a started one) with a box saying how many are left; the Family card's catch-up section (who finished, no times, a Catch up button) and "so far" on results that can still change; the pills (Catch up by Fri Dec 25, 2 days left, Last day to catch up!).
- **Order of deploys:** the app works with an older board too (catch-ups are refused and stay queued until the board takes them; times stay hidden; the final waits for the grace end). The board needs `npx wrangler deploy` from `server/` (no schema change).
- **Tests:** `zoom.test.mjs` (run states, the catch-up list, `zoomSettle`, the board's grace rules: a catch-up taking a win, fixed days, the early end, nothing leaking a hidden time, `cu`), `family.test.mjs` (the real Worker: a catch-up days later, hidden until raced, a run after the grace refused, the early end, a post after it left out, shown until Jan 1), `zoom.pw.mjs` sections 7 and 8 (Halina's pop-up, the blind Family card, a catch-up run and its results, Jonathan's coins going back, the early final on both phones; then an old board).


### The closing flier (v1.73)

The board ends the week the moment everyone who raced has run all 21 (or at 3 am Dec 26). Each racer's phone then opens home on one full-screen picture: **ZOOMIES WEEK · That's a wrap!**, everyone's daily wins, the three champions in their helmets, and three awards (photo finish, or "closest race" from 10 s; cleanest driver = fewest spin-outs per run; fastest lap). **Collect my winnings** goes on to the last results, the coins and the helmets. It's the same picture and words on every phone.

- `flier.js`: `flierData()` (pure, from the board's `zoom` block), `flierText()` (the picture's alt text) and `drawFlier()` (a 1080×1620 canvas, with `share.js`'s helpers).
- Held until it's closed (`db.zoomFlier`), and it also shows if the final was already seen on an older version. If the picture can't be drawn, the results sheet comes as before. The Family tab's Zoomies card has **See the flier** while the board still sends the race (until Jan 1).
- **No waiting:** a posted race makes the phone ask the board again at once (`famStale`), and so does coming back to the app on home. The other racer sees the flier the next time they open the app.

### Race replays (v1.74)

Jonathan, 2026-12-22: "Can we make the race replayable in settings until 12/30? Make sure we can see the original time so we can look at levels to replay. We want to revisit our highlights and talk strategy."

- **Settings → 🏁 Replay the Zoomies races**, through **Wed Dec 30** (`ZREPLAY.until`), for a grown-up who has raced. On Dec 31 the row goes by itself and the replays leave the save (`replayTidy`).
- **The list** (`renderReplay`, `#zreplay`): three highlights (closest race, biggest win, wildest = most spin-outs), then 7 days × 3 modes with my race-day time big, 🏆 if I won it, and the fastest other racer's time under it. Mine come from my own save (they work offline); the others' come from the family board, under its own blind rule: a race I haven't run is closed here ("Race it first", which opens the real race) until I have, or the week is over.
- **A race's sheet** (`replaySheet`): both racers' laps side by side, the faster lap in green, my best replay, and the lap it was won on (`wonOn`: the biggest gap in the winner's favor). **Race it again** runs all 3 laps; **Lap 1 / 2 / 3** runs just that one.
- **Playing:** the same boards, colors, clock and spin-outs as on race day, no start sheet (the clock starts on the tap), plus ↺ to start over. Cheddar gives the race-day time of each lap as it starts, the lap banner says how much faster or slower it was, and the finish card compares the lot ("That would have beaten Halina!").
- **It never touches the race:** a replay writes only `db.zrep` = `{ cur: { key: progress }, best: { key: { t, sp, sh } } }` (key = the run's id, or `hz:2026-12-17/3` for one lap). `persist()` sends it there, and `replayWin()` takes the place of `win()`, so no coins, log entry, Records, prizes or posts. Replays stay on the phone: the other racer doesn't see them.
- No Worker change.

## Climb race (v1.64)

Records has a third view for grown-ups on the family board: 🏆 Me · 👪 Family · 🧗 **Climbs** (`renderRace()` in `app.js`, `race.js`). Every grown-up Climb as a race: Extreme is a night climb to the Moon with each player on their own rope, a head-to-head, pace-based catch-up dates and a day-by-day chart; Hard and Cozy get summit medals and a small chart. Each phone posts its own Climb progress with `/sync` (`climbsOf`: the first ascent with each hold's date, plus the current pass); the Worker keeps it in `players.climbs` (`cleanClimbs`) and `/boards` returns it per player. Tests: `node tools/race.test.mjs`.

## Special delivery (v1.67, removed in v1.73)

Halina's thank-you gift (she drove a power cord out to Jonathan when he was stuck at the mechanic) came with a full-screen delivery-van takeover. She's seen it, so the takeover, its replay and their art are gone. What stays: the **Delivery cap** (`dcap`) and **Delivery uniform** (`duniform`) she owns, which the Closet shows only to a player who has them, tagged "Thank-you gift · Dec 2026".

## Weekly bonus welcome (v1.58)

The weekly bonus (+50 coins for solving a daily, any mode, on its own day on 5 days of a Mon–Sun week; grown-ups only) now gets a welcome. On the **first open of each day**, home shows a sheet: "Good morning, Halina! ☀️", seven Mon–Sun pips (✓ done, ringed today, grey missed), "2 of 5 days this week. 3 more for 50. You can miss 2 more days." (or "Every day left counts!", or "the bonus will have to wait" when 5 can't be reached), and **Play today's puzzle** / **Later**. It doesn't show once the week's bonus is earned, and kids never see it. `weekPlan(db, today)` in `shop.js`; the day it last showed is `db.weekHi`. It comes after the other home sheets (welcome, raise, unlocks, Wild Week, paw news), so it never stacks on them.

## Wild Week (v1.31)

One week only, **Monday 2026-11-23 to Sunday 2026-11-29**, grown-ups only (kid players never see it). Each day opens a set of three **Wild** puzzles on top of the normal dailies. A Wild puzzle is **one board with several yard maps that take turns**: one set of corgis and paws, and every 15 seconds the yard map under them swaps. No smaller set of maps has only one answer, so you learn from each map and carry what you found (as paws) to the next.

| Tier | Maps | Size | No smaller set is enough | Coins (clean +6) | Prize for all 7 |
| --- | --- | --- | --- | --- | --- |
| 🌈 Cozy | 2 | 8×8 | each map alone has 2+ answers | 20 | Pink rave shades |
| 🔥 Hard | 3 | 9×9 Mon–Wed, 10×10 Thu–Sun | every pair of maps has 2+ answers | 30 | Rainbow rave shades |
| ⚡ Extreme | 4 | 10×10 | every trio of maps has 2+ answers | 40 | LED rave shades |

- **Unlocking** (`wildOpen` in `shop.js`, also guarding `play()`): each day's set opens on its date (the phone's local date). Within a day the tiers open in order: Cozy, then Hard once that day's Cozy is solved, then Extreme. Every open day stays playable until the week ends (catch-up), and on Sunday all 21 can be played. The week ends Sunday 11:59 pm; after that nothing is playable and the prizes can't be earned. A puzzle that's open when the deadline passes ends with a "Wild Week is over" sheet.
- **Where:** a rainbow Wild Week card on home (Default player, during the week) with today's three tiers (✓ / ▶ / 🔒), the deadline pill ("Limited time · ends Sun Nov 29, 11:59 pm", "2 days left" on Saturday, "Last day!" on Sunday) and how many are open. It opens the Wild Week screen: the three prizes on Cheddar with 7 pips each, then Monday to Sunday with a button per tier (solved: ✓ and the time; open: maps and size; locked: "Beat Cozy first"; future: greyed, "Opens Thu"). The first launch during the week shows a one-time "Wild Week is here!" sheet (`db.seenWild`).
- **Playing:** map chips above the board ("Map A", "Map B", "Map C"; Extreme just "A B C D"), the one on screen ringed in its color, and a rainbow bar draining over 15 s. In the last 3 s the bar and number turn pink and pulse and the board glows pink. The swap is a 0.36 s flip (the new map is painted halfway) and a short buzz. **Taps and Undo are ignored from 0.3 s before to 0.3 s after a swap.** Marks are shared; a corgi's auto paws cover its row, column, 8 neighbors and **its yard in every map**. Wrong corgis cost a treat as usual; Snack break and Start over go back to map A. **No Sniff:** its spot is **Pause**, which covers the board and stops the clock and the swap timer. The swap timer also stops while a sheet is open or the app is in the background. Progress saves the map on screen (`wm`) and the seconds left (`wl`).
- **The Wild win party** is longer than the normal win and builds with the tier: the rainbow wave runs twice with sparkles bursting out of the board; then an overlay with a spinning rainbow burst, confetti and flying party-hat corgis (Cozy 14, Hard 24, Extreme 36) that rain down spinning and zoom across both ways. The card pops in 1 s later: Cheddar in his outfit with a party hat, "WILD WIN!", the coin count-up with the sum, the prize progress row, and buttons for the next thing that opened (or the next open Wild puzzle) and Home. Extreme adds rainbow fireworks on one canvas (one every 0.5 s for 6 s, a three-burst finale, then one every 1.5–2 s), aimed above and below the card. Everything runs until a button is tapped and pauses in the background. Reduced motion: just the card and the numbers.
- **Coins:** each Wild puzzle pays once, double a today's daily (Cozy 20, Hard 30, Extreme 40, clean 3 × 2 = 6), on any day of the week. Ids `w:<date>`, `hw:<date>`, `xw:<date>`. They count in that mode's Solved but **not** for the streak or the 5-of-7 weekly bonus.
- **Prizes (time-limited, Wild Week only):** solve all 7 Wild puzzles of a tier by Sunday 11:59 pm to win its **rave shades** (face slot, drawn in Sticker style as shutter shades: Pink = solid hot pink; Rainbow = purple frame, red/yellow/green/blue slats; LED = black frame with bead strips chasing through the rainbow by SMIL `<animate>`, 1.8 s, each row 0.3 s behind, dropped for reduced motion). `syncUnlocks` grants them from `progress` (7 solved Wild pids of the tier with `solvedAt` on or before 2026-11-29, which survives Start over), then a "New shades!" sheet offers **Wear them** / **Later**. They can't be bought and have no colors. During the week the Closet's Face tab shows the three as locked tiles with "Wild Week prize · ends Sun Nov 29" and the progress; after it, earned shades stay with a "Wild Week 2026" tag and unearned ones disappear.
- **Puzzles** (`wild.json`, built by `node tools/generate.mjs --wild --start 2026-11-23 --days 7` in under a minute): each map is grown around the same random answer, and a set is kept only if every smaller set of its maps still has 2+ answers, all the maps together have exactly one, and `gradeWild` (which solves **seeing one map at a time**, switching when stuck) lands in the tier's window: Cozy level 3–4 (graded up to level 4), 14–24 steps, 2+ switches; Hard level 4–5, 9×9 20–34 / 10×10 22–36 steps, 3+ switches, 2+ steps from every map; Extreme level 4–5, 26–40 steps, 4+ switches, 3+ steps from every map. Each day aims at its share of the step window, so the week ramps up Monday to Sunday. Yard letters are shuffled per map, and no Wild map repeats a board from any other file. `verify.mjs wild.json` checks it independently.
- **Share cards (v1.33, `share.js`):** a **📤 Share** button on the Wild win card (and in Pause's spot on a solved Wild board) and **📤 Share my week** on the Wild Week screen open a sheet with a 1080×1350 PNG and a text version. The win card: tier pill, Cheddar in his outfit with the party hat, "WILD WIN!", tiles for time, map flips, mistakes and **flips / corgi** (flips ÷ n, rounded to a whole number, so bigger is worse), the prize row and "One answer, four maps. No hints." The week card: "20 of 21", the three shades on Cheddar (earned in color, the rest greyed with progress), the 7×3 grid of times, and tiles for fastest Cozy, fastest Extreme, total map flips and total mistakes. No spoilers: no board, map or corgi spot. Drawn with the 2D canvas only (system rounded font, Cheddar as a standalone SVG Image with the die-cut filter inlined and the LED `<animate>` dropped). The PNG is built when the sheet opens and **Share card** only turns on once it's ready, so the tap that opens the share sheet is the user's; without file sharing the picture shows with "Press and hold to save". **Share as text** uses the share sheet, else the clipboard.
- **Opens at the first unfinished day (v1.39):** the Wild Week screen scrolls so the first day up to today with a tier not yet solved sits fully in view below the sticky bar (today if every past day is done). If it's already in view, nothing moves.
- **Map flips (v1.33):** each swap counts in `fl` until the first solve (Start over and Snack break don't reset it, like the clock). Solves from before v1.33 have no `fl` and are estimated as `floor(best / 15)`, shown with ≈; a puzzle in progress at the update starts from `floor(elapsed / 15)` and is marked `fe`. The field report has a `flips` column.

**Yard colors (v1.31).** Every shipped board grew yard k from row k's corgi, so the color gave the row away (the pink yard's corgi was always in row 1). The app now shuffles the yard colors per puzzle with a permutation of the first n colors seeded by the puzzle id (`yardPerm` in `app.js`), used for the board and for Sniff's color names. No puzzle file changed, so saved progress is untouched.

## Settings: Sparkles and motion (v1.47)

The single "Frame sparkles" switch became its own page, opened from **✨ Sparkles and motion** in Settings: **Frame sparkles and motion** (the same `settings.sparkles` key, so nobody's setting changed) and **Paw motion** (`settings.pawMotion`, on by default: off makes animated and special paws still on the board; the Closet preview still moves). A note says the phone's Reduce Motion setting makes everything still, whatever the switches say.

## Releasing

Bump `VERSION` in `app.js` and `CACHE` in `sw.js` together. The version shows faintly at the bottom of the home screen; tap it to clear the cache and reload.

**Offline and weak signal (`sw.js`):** every file is saved on install. Requests go to the network first, but if there's no reply within 3 s the saved copy is used and the late reply still refreshes the cache, so a new push shows up on the next open. When the page itself came from the cache, the files it loads in the next 10 s do too, so a release never mixes old and new files. Add new files to `FILES` in `sw.js`.

**The page doesn't scroll, only the screens (v1.39).** `html` and `body` are `overflow:hidden` and the body is `position:fixed; inset:0`, so each `.screen` is the only thing that scrolls. iOS can still nudge the window itself (after the keyboard closes on the name field or the save code box, or when the app comes back from the background), which made every screen sit too high. `unshift()` in `app.js` puts the window back to 0 on `visibilitychange` (shown), `pageshow`, `resize`, `focusout`, `orientationchange` and visual viewport resizes.

## Picture boards (v1.75)

On Jan 1, 2027 every mode's daily is a picture made of its yards (Chill a rubber duck, Cozy a rainbow, Hard a snowman, Extreme a rocket). It's an Easter egg: nothing in the app announces it. The boards live in `pictures.js`; `hangPictures()` in `app.js` puts them in place of that day's entry once the puzzle files load, so the files themselves don't change and Past days keeps the pictures.

A picture board has its own yard colors (no shuffle), the names Sniff uses for them, stronger lines around the picture (`.board.pic`), and a white edge on paws in its dark yards unless the player chose an outline. If someone had already started that day's old, smaller board, it opens empty. Coins, the day streak, Solved, the weekly bonus and the family board's race for that day work as usual, but the solves are left out of Records and the family board's Fastest, Pace and Clean streaks (`ofMode()` in `records.js`, which the Worker shares, so it needs a redeploy when `pictures.js` changes). Tests: `node tools/pictures.test.mjs` and `node tools/pictures.pw.mjs`.

## Special dates

The 2026-11-11 week gets easy puzzles and a get-well banner. The Nov 11 "Thinking of you" banner, the "Rest up!" win line (Nov 11–17), and the June 15 birthday banner, win line and party hat only show when the Default player's name is Halina (case doesn't matter). The easy puzzles on those days are in the shared daily file, so every player gets them. The "Cozy rainbow week" banner (Nov 12–17) still shows for any Default player. Every June 15 gets a birthday banner, an easy puzzle and a party hat for Cheddar. Messages live in `specialBanner()` and `winLine()` in `app.js`; the schedule lives in `want()` in `tools/generate.mjs`.
