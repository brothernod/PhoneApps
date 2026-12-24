# Puzzles

[← all docs](../README.md#docs)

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

## Picture boards (v1.75)

On Jan 1, 2027 every mode's daily is a picture made of its yards (Chill a rubber duck, Cozy a rainbow, Hard a snowman, Extreme a rocket). It's an Easter egg: nothing in the app announces it. The boards live in `pictures.js`; `hangPictures()` in `ui/puzzles.js` puts them in place of that day's entry once the puzzle files load, so the files themselves don't change and Past days keeps the pictures.

A picture board has its own yard colors (no shuffle), the names Sniff uses for them, stronger lines around the picture (`.board.pic`), and a white edge on paws in its dark yards unless the player chose an outline. If someone had already started that day's old, smaller board, it opens empty. Coins, the day streak, Solved, the weekly bonus and the family board's race for that day work as usual, but the solves are left out of Records and the family board's Fastest, Pace and Clean streaks (`ofMode()` in `records.js`, which the Worker shares, so it needs a redeploy when `pictures.js` changes). Tests: `node tools/pictures.test.mjs` and `node tools/pictures.pw.mjs`.

## Special dates

The 2026-11-11 week gets easy puzzles and a get-well banner. The Nov 11 "Thinking of you" banner, the "Rest up!" win line (Nov 11–17), and the June 15 birthday banner, win line and party hat only show when the Default player's name is Halina (case doesn't matter). The easy puzzles on those days are in the shared daily file, so every player gets them. The "Cozy rainbow week" banner (Nov 12–17) still shows for any Default player. Every June 15 gets a birthday banner, an easy puzzle and a party hat for Cheddar. Messages live in `specialBanner()` and `winLine()` in `ui/win.js`; the schedule lives in `want()` in `tools/generate.mjs`.
