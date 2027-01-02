# On the board and on home

[← all docs](../README.md#docs)

## The Pounce (v1.76)

Extreme dailies, past days, the Climb and Bonus Yards only. When only what-ifs are left **and** 3 or more Maybes are down, Cheddar glows and dares the player in his bubble. Hold him (or the bubble) for a second and he pounces on every Maybe at once, all or nothing.

- **Only what-ifs left** (`onlyWhatIfs` in `engine.js`): from the confirmed corgis and red paws, levels 1–5 never place another corgi. The player's No corgi paws are left out on purpose: if they counted, the offer going away after a paw would say the paw was right. On the shipped boards this never happens on Cozy or Hard, and on Extreme always with 4 to 10 corgis left.
- **Right** = every corgi still missing is marked Maybe and nothing else is. The board is solved, with fireworks. **Bonus:** 5% of the board's pay for each corgi pounced, after the mistake cut, at least 1 coin, only the first time the board pays. It isn't added to `db.paid`.
- **A miss** costs what losing every treat would: the mistakes go up by the treats left (always 3 in Relaxed), the board empties, then the Snack break sheet. Every Maybe turns red, right ones too. Cheddar says how many it was off by, `max(left − right, Maybes − right)`, so one wrong, one short and one extra all read the same. He never says that there aren't enough Maybes.
- **Saved first:** the result is worked out and saved when the hold completes, before anything moves, and the next 0.6 s looks the same either way. Closing the app can't dodge a quake.
- **Letting go** early, or sliding off him, calls it off. So do a second finger and leaving the app. Reduce Motion: no shaking, flying or fireworks.
- **The bubble takes turns:** other messages first, then the dare. A Sniff clue or a lesson card hides the offer; a red message goes on the next board tap.
- **Stats** (progress, copied into the solve's log entry; not sent to the family board): `po` = one `[Maybes, corgis left, off by, seconds since the offer, game clock]` per pounce, `pch` = times let go early, `pwa: 1` = had every corgi marked during an offer but placed them one by one. `pof` (progress only) = when the offer came up. Records → Extreme → **Pounces** shows them once the board is solved.

## Sniff (hints)

Sniff shows the **next logical move from the board as it is**: the player's corgis, the spots they rule out, red paws and No corgi marks. Maybe marks are what-ifs, so Sniff ignores them, whatever they look like. `sniff()` in `engine.js` asks the grader's own step finder (`findStep`) for the lowest rung of the SPEC ladder that makes progress (last spot, confined, would block, pair lock, group lock, what if), so the grader and the hint can never disagree.

- **Two taps.** Tap 1 dims the board except where to look and names the technique ("Look at the blue yard. (Confined)"). The button then says **Answer** with its price (or **Show me** when it's free or already paid): tap 2 shows the answer (a corgi spot ringed, or the spots to paw-mark with a dashed outline) and explains it in plain words, naming yards by color. A what-if shows see-through corgis: **?** on the spot being tested, **1, 2…** on the corgis it forces, and the row, column or yard that runs out of room striped in red. Any board change clears the highlights. To put a clue away without changing anything (say, after the lesson, when you'd rather work it out yourself), tap **Undo** or Cheddar's speech bubble: the first Undo only clears the clue and undoes nothing (since v1.27). A paid step stays paid, so **Show me** still works afterwards. If the board changes, the step can change, and a new step is a new Sniff.
- **Wrong paws first.** A No corgi paw on a real corgi spot would make any logic built on it false, so a Sniff that finds one takes off **every** such paw at once and makes them glow. The next Sniff gives a logic step.
- **Prices** (`sniffPrice(db, pid, part)` in `shop.js`): free in 🐣 Chill and 🌈 Cozy; 🔥 Hard **25** and ⚡ Extreme **50** coins per step, for kids too, in dailies, past days, Climb holds and Bonus Yards. Since v1.28 the price is split to favor learning: tap 1 (where to look + the technique) is **1/5** (Hard 5, Extreme 10) and tap 2 (the answer) the other **4/5** (Hard 20, Extreme 40). Each paid tap asks first ("Sniff for 5?", "Answer for 20?"). Wrong plum paws cost the tap-1 price. There's no free peek any more: a player who can't afford a tap gets a message saying what it costs. A puzzle that already paid out and is solved in `progress` (a replay after Start over) has free hints; a hold re-climbed after Restart Climb isn't a replay, so its hints cost again (v1.51). The next tap's price sits under the nose on the button, greyed when the player can't afford it. Saved steps from before v1.28 (`{k, s, f}`) load as `{k, a}`: a whole paid step keeps its answer free; a free peek needs the answer bought.
- **The switch** goes back to No corgi every time a level opens and on Start over (v1.28).
- **Can't afford it:** the "where to look" tap is a free peek; the answer stays locked, and the button greys out with its price.
- **Mistakes, not hints:** hints never lower the pay (since v1.51 the mistake factor replaces the clean bonus).
- The Sniff button's icon is a drawn chibi dog nose (`sniffIcon()` in `art.js`). The last Sniff's step is saved with the puzzle's progress (`sn`), so leaving and coming back keeps a paid answer free.

## Switching modes on home (v1.44–1.45)

- **Swipe** left or right anywhere on the home screen to go to the next or previous mode, in tab order (Cozy → Hard → Extreme; kids Chill → Cozy → Hard). Tapping a tab still works. The daily/Climb/Bonus cards and the stats follow the finger and slide over; past the last mode they rubber-band and stay.
- A switch needs 70px, or a quick 30px flick. Vertical drags, swipes that start within 24px of the screen edge (Safari's back/forward gesture) and anything with a sheet open are ignored. Reduced motion switches without the slide.
- **✓ on a tab** = that mode's daily for today is solved (same mint check as the done daily card).
- **Next daily on the win sheet (v1.45):** after solving *today's* daily, the win sheet offers the next mode whose daily isn't done yet, in tab order and wrapping ("🔥 Hard daily ▶"). It switches the home mode too, so Back lands on that mode. Past days and the Climb don't get it. First time into Extreme shows the Extreme intro on home instead.

## Day streak and Past days (v1.80)

- **Past days** lists every daily back to the mode's first one (Nov 5, 2026; Chill Oct 1). Until v1.80 it stopped after 45 days, so a day missed longer ago broke the streak with no way to see it or play it.
- **Day streak** (the home tile and the win sheet) = days in a row whose daily is solved in this mode, on its day or later. So solving an old missed day joins the streak up again. Today only counts once it's solved. This is not the **clean streak** in Records.
- **Start over** on a solved daily clears `solved` but keeps `solvedAt`, and a day counts if it has either (`everSolved()` in `ui/puzzles.js`). So it keeps its place in the streak, and its ✓ and time in Past days.

## Settings: Sparkles and motion (v1.47)

The single "Frame sparkles" switch became its own page, opened from **✨ Sparkles and motion** in Settings: **Frame sparkles and motion** (the same `settings.sparkles` key, so nobody's setting changed) and **Paw motion** (`settings.pawMotion`, on by default: off makes animated and special paws still on the board; the Closet preview still moves). A note says the phone's Reduce Motion setting makes everything still, whatever the switches say.
