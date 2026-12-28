# Players, coins, the Closet, scenes

[← all docs](../README.md#docs)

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

**The raise (one-time top-ups, `topUp` in `shop.js`, `db.shopV` 1 → 2 in v1.51, 2 → 3 in v1.52).** v1.52 raised the kids' hold ramp, so its pass pays any Climb hold whose pay now beats what was paid (grown-ups get 0) and shows the same party. On the first launch of v1.51, per player: every Climb hold already paid gets the difference between its new pay (with its saved mistakes) and its old pay (v1.50 rules, clean bonus from the saved mistakes), at least 0, and summits already reached get their summit bonus. Dailies, past days, Bonus Yards and Wild Week aren't topped up; their `paid` becomes the old amount so a later improvement can't pay twice. A `paid` of 1 is the old flag; every converted amount is at least 2, so running it again pays nothing. The **"Coins got a raise!" party** (`raiseParty` in `ui/party.js`, only when the raise is more than 0) is a full-screen celebration on the Wild Week party overlay with gold coins and confetti falling, a spinning burst, bouncing Cheddar and a count-up of the total, then a card per Climb with a progress bar ("34 of 120 holds climbed" or "Summit reached!"), what it earned and any summit bonus, the dailies and bonus yards solved, and a short line on the new rules. **Shop the closet** / **Later**. Reduced motion shows just the card with the total. Since v1.60 the raise waits in the save (`db.raiseDue`) until the party is actually on screen, so a launch that never reaches home (the puzzles didn't load, the app closed mid-load) can't pay it silently; other home pop-ups wait until the party's **Later**. **Settings → 🪙 Replay my coin raise** (v1.61, `raiseReplay` in `shop.js`) shows the party again, rebuilt from the Climb holds solved before the solve log started (today's pay minus the v1.50 pay, plus those summits); it pays and saves nothing, and only shows when there's something to replay.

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

**Two paws (v1.72, Jonathan; five slots before).** The switch under the board (`pawSwitch()` in `ui/twopaws.js`) has two halves with Cheddar, twice as big and in his current hat and glasses, popping out of the middle:

- **No corgi** (slot 0, cell value `PAW`): "I'm sure there's no corgi here". Sniff reads these marks, one on a corgi spot is a "wrong paw", Records counts them, and every level opens on it.
- **Maybe** (slot 1, cell value 5): a what-if, "a corgi might go here". Sniff and Records ignore it.

A tap puts the chosen paw on an empty spot; a tap on either kind takes it off; double-tapping a half clears that kind. **The meaning belongs to the slot, never to the look**: the loadout (`db.paws`, `db.pawEdge`, two entries each) only changes how each one is drawn, so a new look repaints marks already on boards. On the board a Maybe is just the player's Maybe paw, no badge (Jonathan's pick). Cheddar talks in a bubble right under his chin; the row keeps room for two lines, so short hints don't move the buttons. Tapping him (or the bubble) puts a Sniff clue away. Under 720 px of height everything in the row is smaller.

**Older saves:** `fromFiveSlots()` in `shop.js` keeps slot 0's paw for No corgi and gives Maybe the first *bought* brainstorm paw, else the first with an outline, else slot 2's (outlines come along; everything stays owned). Marks saved as 6–8 open as 5; a puzzle's save is only rewritten when it's played.

**The lesson (`ui/twopaws.js`):** "Your two paws", four steps on one 5×5 (two spots ruled out for sure, two maybes, a what-if that knocks one out, the corgi), about a minute, with the free paws like every lesson. It's offered once per player in Cheddar's bubble (`db.twoPaws.asked`; Not now or playing on also counts), pays 5 coins once (kids 10), sits at the top of Cheddar's tricks, and is the welcome tour's second stop (rules → two paws → Last spot).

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
- **Motion:** animated paws all beat on one shared clock (every paw animation starts at time 0 of the page's timeline, `syncPaws()` in `ui/dom.js`). The motion pattern only adds a per-cell `animation-delay` (`--pd`, `motionDelay()` in `pawart.js`): **Wave** grows with row + column (0.2 s a step), **Random** is a fixed phase per cell, **Spiral** follows the angle around the board's center. Only `transform` and `opacity` animate (Neon's running dots animate `stroke-dashoffset`), motion stays inside the paw's cell, and it pauses while a sheet is open (`body.sheeted`) or the app is in the background (`html.hid`). Settings → Sparkles and motion → **Paw motion** off makes board and swatch paws still (the Closet preview still moves); `prefers-reduced-motion` makes everything still. The still look is each paw's resting drawing (Fireworks' sparks part way out, Ripple a faint ring).
- **Drawing:** every paw lives in the original paw's 40×40 space. The shape is one path (`PAW_D`), kept once in a hidden svg as `#pw-d` with a clip (`#pw-clip`) and an outside-only mask (`#pw-out`); paws reference them with `<use>` and `url(#…)`, and each paw's own gradients sit in the same hidden svg once (`pawDefs()`), with ids starting `pw-<paw>-`. CSS comes from `pawCss()`. Render-check new paws with `node tools/paw-sheet.mjs --out /tmp/paws [--ids gold,holo] [--t 0,0.8,1.6] [--still]`.
- **Data** (per player db, additive): `paws` (the look in each slot, default `['plum','blue','green','orange','magenta']`), `pawEdge` (`null`/`'white'`/`'black'` per slot), `pawMotion` (`together`/`wave`/`random`/`spiral`), `settings.pawMotion`, and owned ids such as `paw:gold`, `paw:glow:pink`, `edge:white`, `motion:spiral`. `pawDefaults` (run from `shopDefaults`) repairs anything unknown or not owned. The catalog (`PAW_TIERS`, `PAW_THEME_COLORS`, `setPaw`, `setEdge`, `setMotion`, `resetPaws`) is in `shop.js`. Tests: `node tools/paws.test.mjs`.
- **Not tested on a real iPhone yet:** a 10×10 board with 60+ animated paws (smoothness, heat after a few minutes). If it stutters, the fallback is to animate only the newest N paws.

**Data** (per player db, additive): `coins`, `paid {pid: coins paid}` (v1.51; was `1`), `summits {climb: 1}` (v1.51), `weeks {"2026-W46":1}`, `owned [itemId]` (colors too: `"bandana:purple"`), `worn {head, neck, face, scene, frame}`, `scenes [sceneId]`, `frames [frameId]`, `goal` (kids' piggy-bank item), `shopV`, `settings.dressBoard`, `settings.sparkles`, and the paw fields (see Paws).

**Backup:** Settings → Backup. "Copy backup code" copies base64 JSON of every `corgidoku:*` key (all players). "Restore from code" checks the code, asks, replaces everything and reloads. Safari can clear a site's storage after 7 days without a visit unless it's on the Home Screen, so a backup protects the coins.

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

## Weekly bonus welcome (v1.58, quieter since v1.78)

The weekly bonus (+50 coins for solving a daily, any mode, on its own day on 5 days of a Mon–Sun week; grown-ups only) has a welcome. It shows on the first open of **Monday** (the new week) and, after a **missed day** this week, on the first open of each day. Someone who plays every day sees it once a week. Home shows a sheet: "Good morning, Halina! ☀️", seven Mon–Sun pips (✓ done, ringed today, grey missed), "2 of 5 days this week. 3 more for 50. You can miss 2 more days." (or "Every day left counts!", or "the bonus will have to wait" when 5 can't be reached), and one button, **Got it** (until v1.77 it came every day and offered the home mode's daily). It doesn't show once the week's bonus is earned, and kids never see it. **Earning it (v1.79):** the first time home shows after the 5th day, the same card comes up with its 5 checks popping in: "You did it, Halina! 🎉", +50 coins (already paid with the win). `payout` leaves the day in `db.weekYay`, which goes once the card is on screen, so closing the app on the win sheet doesn't lose it. `weekPlan(db, today)` in `shop.js` (its `show`); the day it last showed is `db.weekHi`. It comes after the other home sheets (welcome, raise, unlocks, Wild Week, paw news), so it never stacks on them.

## Special delivery (v1.67, removed in v1.73)

Halina's thank-you gift (she drove a power cord out to Jonathan when he was stuck at the mechanic) came with a full-screen delivery-van takeover. She's seen it, so the takeover, its replay and their art are gone. What stays: the **Delivery cap** (`dcap`) and **Delivery uniform** (`duniform`) she owns, which the Closet shows only to a player who has them, tagged "Thank-you gift · Dec 2026".
