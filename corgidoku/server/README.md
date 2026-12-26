# Corgidoku family board (server)

A Cloudflare Worker + D1 database for the family board (v1.59, leaderboard push 3). The app talks to it from Records → 👪 Family. Every read and write needs a player key, and only the family code can make one, so nothing here is public. It fits Cloudflare's free plan.

| File | What it does |
| --- | --- |
| `worker.js` | The endpoints: `/join`, `/sync` (solves, outfit, and from v1.64 Climb progress), `/name`, `/boards`, and `/admin/*` |
| `board.js` | The board rules (uses `../records.js`, the same math as local Records) and what the server accepts |
| `schema.sql` | The D1 tables: `players` (no uids or keys ever leave), `solves` (one row per solve and pass), `fails` (wrong-code lockout), `settings` (v1.65: switches like Zoomies ballast) |
| `admin.mjs` | List, rename and remove players; make a family code and its invite link; Zoomies ballast on/off |
| `wrangler.toml` | The Worker's name, the allowed pages (`ORIGINS`) and the D1 binding |

## Deploy (Windows PowerShell, about 10 minutes)

Run these from `PhoneApps\corgidoku\server`.

1. **Install the tools:** `npm install`
2. **Sign in to Cloudflare:** `npx wrangler login` (a browser tab opens; allow it).
3. **Make the database:** `npx wrangler d1 create corgidoku-board`. It prints a `database_id`; paste it into `wrangler.toml` in place of the zeros.
4. **Make the tables:** `npx wrangler d1 execute corgidoku-board --remote --file schema.sql`
5. **Deploy the Worker:** `npx wrangler deploy`. If it's your first Worker, it asks you to pick a `workers.dev` subdomain. It prints the URL, e.g. `https://corgidoku-board.<you>.workers.dev`.
6. **Set the family code:** `node admin.mjs code` makes one (like `cheddar-k4ve-9pqx-m2tr`). Then run `npx wrangler secret put INVITE` and paste it.
7. **Set your admin token:** `node -e "console.log(require('crypto').randomBytes(24).toString('hex'))"`, then `npx wrangler secret put ADMIN` and paste that. Keep it somewhere safe (a password manager).
8. **Check it:** open the Worker URL in a browser. It says "Corgidoku family board 🐾".
9. **Try the admin script:**
   ```powershell
   $env:CORGI_API = "https://corgidoku-board.<you>.workers.dev"
   $env:CORGI_ADMIN = "<the admin token>"
   node admin.mjs list
   ```
10. **Turn it on in the app:** the Worker URL goes into `FAMILY_API` in `corgidoku/config.js` (one line), then a release. Until then the Family switch stays hidden for everyone (Halina sees no change). To try it before that, `node admin.mjs link <code>` (with `CORGI_API` set) prints an invite link that carries the URL. Open it on a PC, an Android phone, or in a Safari tab.

## Updating a board made before v1.64 (the Climb race)

v1.64 adds a `climbs` column (each phone's Climb progress, for Records → 🧗 Climbs). Once, before deploying v1.64's Worker:

```bash
npx wrangler d1 execute corgidoku-board --remote --command "ALTER TABLE players ADD COLUMN climbs TEXT"
npx wrangler deploy
```

Then release the app. Phones still on v1.63 keep working; their Climbs show up once they update.

## Inviting people

- **Android and PC** (Marc, Eric, David): send the link from `node admin.mjs link <code>`. Tapping it opens the game and asks to join.
- **iPhone and iPad from the Home Screen** (you, Halina): the Home Screen app keeps its own saves, separate from Safari. So open Corgidoku from the Home Screen, go to **🏆 Records → 👪 Family**, and paste the code (or the whole link). If someone opens the link in Safari, the page explains this and offers a **Copy invite** button.
- Each person gets their own secret key, kept on their device (in `corgidoku:fam`, which is also in Backup codes, so restoring a backup on a new phone or an iPad keeps you the same player). A forwarded code can only add a new player, never post as someone else.
- Kids never join; only the grown-up player on each device does.

## Admin

```powershell
node admin.mjs list                       # pid, name, solves, joined, last seen
node admin.mjs rename 3 "Cousin Marc"     # sticks until they change Your name in the app
node admin.mjs remove 3                   # deletes them and their posted solves; their game is untouched
```

A removed player sees "Join again?" in the Family view, and rejoining posts their solves again from their own log. To change the family code, run `npx wrangler secret put INVITE` again (people already on the board aren't affected).

**Lost key** (someone's phone was wiped and restored from a backup made before they joined): they get "This player is already on the family board". Run `node admin.mjs remove <pid>`, and they join again with the code. Their solves come back from their log.

## Zoomies Week (v1.65)

Runs post like any solve; while the asker's date is Dec 14 to Jan 1 (Dec 27 before v1.70), `/boards` adds the race (`zoomBoard` in `board.js`). Since v1.65 `/sync` also returns `refused`: the `id#pass` of each entry it didn't store, so the app keeps those queued. **After updating to v1.65, add the new table, then redeploy** (from `PhoneApps\corgidoku\server`; the same commands work in a Mac's Terminal from `PhoneApps/corgidoku/server`):

```powershell
npx wrangler d1 execute corgidoku-board --remote --file schema.sql
npx wrangler deploy
```

`schema.sql` is safe to run again: every table is `CREATE TABLE IF NOT EXISTS`, so it only adds `settings` (the `climbs` column from v1.64 isn't touched; a board older than v1.64 needs the `ALTER TABLE` in its comment). The Worker URL stays the same. Until the table exists, ballast simply stays off.

**Ballast** (built, switched off): if one racer runs away with it, turn it on. It starts the next day (this PC's date + 1); `off` stops it; no word shows it.

```powershell
node admin.mjs zoom-ballast on
node admin.mjs zoom-ballast off
node admin.mjs zoom-ballast
```

With it on, yesterday's lone winner in each mode carries half their winning margin (raw times) as a delay over the 3 laps, and the board adds it to the time of anyone who started without knowing it.

### The grace period (v1.70)

A missed run can be raced until Fri Dec 25 (finished by 3 am Dec 26) and counts for its own date. `cleanEntry` takes a run finished up to Dec 26 15:00 UTC (3 am at UTC-12); `/boards` keeps a day hidden from anyone who hasn't raced it until the week is over, which is when everyone who has raced has run all 21 (two racers at least), or 3 am Dec 26. It shows the race until Jan 1 (was Dec 27). **No schema change: just redeploy** (from `PhoneApps/corgidoku/server`):

```sh
npx wrangler deploy
```

Until it's redeployed, a v1.70 phone's catch-up runs are refused and stay queued (each launch tries again), and the old board's Dec 21 "over" is ignored, so nothing is lost. Ballast stays off; it isn't meant for catch-ups.

## Local testing

```bash
npm install
npx wrangler d1 execute corgidoku-board --local --file schema.sql
printf 'INVITE=cheddar-test-code\nADMIN=admin-test-token\n' > .dev.vars
npx wrangler dev --local --port 8787
node ../tools/family-seed.mjs --code cheddar-test-code     # Halina, Marc, Eric and David with two weeks of solves
```

Then serve the app (`python3 -m http.server 8765` in `corgidoku/`) and open `http://localhost:8765/#join=cheddar-test-code&api=http%3A%2F%2Flocalhost%3A8787`.

Tests: `node tools/family.test.mjs` (board math, the app-side queue, and the real Worker under `wrangler dev`), `node tools/family.pw.mjs` (the app at 390×844 against a fresh local board), `node tools/upgrade.pw.mjs` (v1.58 → v1.59 on the same storage, saves byte-for-byte the same).

## Limits (free plan)

- A board view reads about 30 rows: each player's summary (worked out by `board.js` when they post) and today's three dailies.
- A post re-reads that player's own solves to update their summary. That's about 6 ms of CPU for 3,000 solves (a heavy player's two years); the free plan allows 10 ms per request. If logs ever outgrow that, the $5 Workers Paid plan lifts it.
