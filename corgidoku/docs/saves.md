# Saves

[← all docs](../README.md#docs)

Everything a player has is on their own phone, in the browser's `localStorage`. There is no copy anywhere else (the family board has solves and times, not coins or outfits), so this is the one part that must never go wrong.

## The keys

| Key | What | Who writes it |
| --- | --- | --- |
| `corgidoku:v1` | The grown-up player's save. The name never changes, or years of progress would be gone | `ui/store.js` `save()` |
| `corgidoku:v1:holden`, `corgidoku:v1:quentin` | The kids' saves (the ids never change; the names shown can) | same |
| `corgidoku:player` | Who's playing | `setPlayer()` |
| `corgidoku:names` | The kids' names | `setKidNames()` |
| `corgidoku:fam` | This phone's place on the family board: its key, what's been sent | `ui/family-sync.js`, which never writes a save |
| `corgidoku:rescue:<player>` | A save that couldn't be read, put aside before anything could write over it (v1.59) | `loadDb()` |

## Changing what's in a save

- **Only add.** A new field gets a default when it's missing (`shopDefaults`, `logDefaults`, the `defaults` in `ui/store.js`). Never rename, remove or reuse one: an older release may still open the same save for a day.
- One-time changes (back pay, a raise) carry a number in the save (`shopV`, `logV`) and do nothing the second time.
- `node tools/upgrade.pw.mjs` plays the previous release, opens this one on the same storage and compares every save byte for byte. If a release changes saves on purpose, say so in that test.

## When it's written (v1.77)

The save is one piece of text, written whole. It grows by about 600 characters per solved puzzle: 300 KB after 500 solves, 1.8 MB after 3,000. Until v1.77 every tap wrote all of it; on an older phone that's about 6 ms at 500 solves and 70 ms at 3,000.

- `save()` / `persist()`: at once. For everything that counts: a corgi, a mistake, coins, a solve, a setting, leaving the board.
- `saveSoon()` / `persistSoon()`: 0.4 s after the last change, 2 s at most. For paw marks, Undo and the clock (every 5 s).
- Whatever is waiting is written when the app goes to the background or closes.

Browsers give the whole site (every app at brothernod.github.io) about 5 MB. At four puzzles a day that's a few years away. When it gets near, the place to save room is `cells` on boards solved long ago: a solved board can be drawn from its solution.

## When it can't be written

A phone that's full, or a private window: a red bar says "Your progress isn't being saved" until a save goes through again. Tapping it offers a backup code, made from what's in memory, not from the last save that worked (`ui/saves.js`).

The game also asks the browser to keep its storage when the phone runs low on space (`askToKeep()`); Safari and Chrome decide that by themselves.

## Backup codes

Settings → Backup. The code is every `corgidoku:` key as base64 JSON. Putting one back replaces everything; if it doesn't fit, every save goes back to how it was. After that the page writes nothing more and reloads, so the old progress in memory can't land on top.

## One tab at a time

Each tab has the save in memory, so a tab left open for a week would write that old copy over the week. The tab opened last plays; the others stop saving and show "Cheddar moved", with a button to play there instead (`oneTab()`).
