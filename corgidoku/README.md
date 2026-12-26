# Corgidoku

Cheddar's puzzle yard for Halina. A corgi take on Queens-style logic puzzles: one corgi per row, column and colored yard, and no two corgis touch, not even diagonally. See `SPEC.md` for the exact rules, technique ladder and file format.

**Play:** https://brothernod.github.io/PhoneApps/corgidoku/. On iPhone, open it in Safari and tap Share → Add to Home Screen so the streak is never wiped.

## How it's put together

Plain JavaScript modules, no build step, no dependencies: what's in this folder is what the phone runs.

| Where | What |
| --- | --- |
| `main.js` | Starts the game. The page (`index.html`) is just the empty screens |
| `config.js`, `util.js` | The knobs (version, family board address, players, modes, colors); dates, numbers and words |
| `ui/` | One file per screen or job: `home`, `climb`, `play`, `board`, `game` (the board being played), `win`, `party`, `sniff`, `pounce-play`, `closet`, `closet-paws`, `unlocks`, `records-me`, `records-family`, `records-race`, `family-sync`, `settings`, `help`, `tricks`, `twopaws`. Under them all: `dom` (screens, the pop-up sheet), `store` (who's playing, the save), `looks` (Cheddar dressed up, scenes, frames), `puzzles` (which board is which), `saves` (backup codes, saving trouble, one tab), `update` (new releases) |
| `ui/events/` | Wild Week (`wild`, `wild-play`) and Zoomies Week (`zoomies`, `zoomies-play`, `zoomies-results`, `zoomies-replay`) |
| `css/` | One file per feature, in the order `index.html` loads them |
| `engine.js`, `shop.js`, `stats.js`, `records.js`, `race.js`, `family.js`, `replay.js`, `pounce.js`, `pictures.js` | The rules, without a screen: puzzles and hints, coins and prizes, the solve log, Records, the Climb race, the family board's phone side, race replays, the Pounce, picture boards. The tests use them directly, and the board's server uses three |
| `art.js`, `pawart.js`, `scenes.js`, `share.js`, `flier.js` | Cheddar and his outfits, the paws, the scenes, the share cards, the Zoomies flier |
| `puzzles*.json`, `bonus-*.json`, `wild.json`, `zoomies.json`, `lessons.json` | The boards, all verified |
| `sw.js` | The offline copy: one complete release at a time |
| `server/` | The family board (a Cloudflare Worker and its database), with its own `README.md` |
| `tools/` | Puzzle generators, art tools, tests, the release helper |

## Working on it

- **Try it:** `python3 -m http.server 8765` in this folder, then http://localhost:8765. On localhost there's no offline copy, so a reload always shows the file you just saved.
- **Test it:** `node tools/test.mjs` runs everything, `--quick` skips the browser, a name runs just that part (`node tools/test.mjs zoom`). See [docs/tests.md](docs/tests.md).
- **Release it:** `node tools/release.mjs 1.78`, then push to `main`. See [docs/releasing.md](docs/releasing.md).

## Docs

| | |
| --- | --- |
| [docs/saves.md](docs/saves.md) | **Read before touching anything that's saved.** The keys, when they're written, how a save may change |
| [docs/releasing.md](docs/releasing.md) | Versions, the offline copy, how a release reaches a phone |
| [docs/new-event.md](docs/new-event.md) | Adding the next event: where it plugs in |
| [docs/tests.md](docs/tests.md) | Every test and tool |
| [docs/puzzles.md](docs/puzzles.md) | Making boards, Bonus Yards, Extreme, picture boards, special dates |
| [docs/playing.md](docs/playing.md) | The Pounce, Sniff, switching modes, motion settings |
| [docs/players-and-shop.md](docs/players-and-shop.md) | Players, coins, prices, the Closet, paws, scenes and frames |
| [docs/tricks.md](docs/tricks.md) | Cheddar's tricks: the lessons |
| [docs/records.md](docs/records.md) | The solve log, Records, the family board, the Climb race |
| [docs/wild-week.md](docs/wild-week.md), [docs/zoomies-week.md](docs/zoomies-week.md) | The two events so far |
