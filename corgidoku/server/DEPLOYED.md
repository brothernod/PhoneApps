# Family board: deploy record

A record of the board's deploys, for the next build chat: the first (2026-12-10, evening EST, written 2026-12-11 ~05:10 UTC), the v1.65 update (2026-12-11, morning EST) and the v1.70 server update (2026-12-22, deployed with v1.73 on main). No secrets here: the repo is public.

## What's live

| | |
| --- | --- |
| Worker URL | https://corgidoku-board.brothernod.workers.dev |
| D1 database | `corgidoku-board`, id `020689d0-f858-4d24-941b-ba0895cb098e` (region ENAM), binding `DB` |
| Worker code | Corgidoku v1.70 server code (Zoomies grace period, `889b637`), deployed from `0741f36` (v1.73; `server/` unchanged since `889b637`), Worker version `d09d2cdf-4d4b-4448-97d0-2ca19dda5b82`, deployed 2026-12-22 ~21:17 UTC |
| App | v1.73 on GitHub Pages (`sw.js` cache `corgidoku-1.73`); `FAMILY_API` in `app.js` points at the Worker URL (since v1.63, `dc681c2`) |
| Secrets | `INVITE` and `ADMIN` (names only) |
| Admin token | kept in `~/.corgi-admin` (mode 600, 48 hex characters, no newline) and in the password manager, never in the repo. Matches `ADMIN` since 2026-12-11 14:28 UTC |
| Players joined | 2 (`node admin.mjs list`, 2026-12-22 21:18 UTC: pid 1 with 115 solves, pid 2 with 85) |
| Zoomies ballast | OFF (`settings` has no `zoom_ballast_from`) |

Worker versions on 2026-12-11 (UTC), oldest first: `22e9a292` (04:07 UTC, first deploy, v1.63 server code plus the real database id, committed right after as `dc681c2`), `6d848cfe` and `498b7440` (04:11 and 04:12, made by the two `wrangler secret put`), `05e9fe98` (04:54, v1.64 server code from `b9b055e`), then `a5b3a9e1` (14:26, v1.65). Next: `d09d2cdf` (2026-12-22 ~21:17 UTC, v1.70 server code, above).

## Schema

- `schema.sql` was applied with **`--remote`** (README step 4): `npx wrangler d1 execute corgidoku-board --remote --file schema.sql`. It made 3 tables.
- For v1.64, the `climbs` column was added with `--remote --command "ALTER TABLE players ADD COLUMN climbs TEXT"`, before the v1.64 deploy. `schema.sql` wasn't run again. `pragma_table_info('players')` confirms the column is there.

## Differences from server/README.md (macOS, zsh)

- README is written for PowerShell. On a Mac, set the env vars inline or with `export` (`CORGI_API=… CORGI_ADMIN=… node admin.mjs list`), not with `$env:`.
- `npx wrangler login` ran before `npm install` (step 2 before step 1), so npx fetched wrangler 4.173.1 on the fly. `npm install` came later, before step 4. It rewrote the package name in `package-lock.json` from `server` to `corgidoku-board` (committed in `dc681c2`).
- `wrangler d1 create` suggested `binding = "corgidoku_board"`. Kept `binding = "DB"`, because `worker.js` reads `env.DB`. Only the `database_id` went into `wrangler.toml`.
- Ran non-interactively: `d1 execute … -y`, and `CI=true npx wrangler deploy`. The `workers.dev` subdomain (`brothernod`) already existed, so deploy didn't prompt.
- Step 9 read the admin token with `CORGI_ADMIN="$(pbpaste)"`, so it never showed in the terminal or chat.
- Wrangler prints a banner recommending the new `cf` CLI. Ignored it; `WRANGLER_HIDE_BANNER=true` hides it. `cf` wasn't installed.

## Errors and fixes

- **`wrangler login` timed out** ("Timed out waiting for authorization code"): the browser OAuth page wasn't approved in time. Fixed by running it again and clicking Allow right away.
- **Checking the join count when the token wasn't to hand:** once the clipboard held the family code instead of the token, joins were checked with a read-only D1 query (`npx wrangler d1 execute corgidoku-board --remote --command "SELECT …"`), which only needs the Cloudflare login.

## v1.65 deploy (2026-12-11, ~14:20–14:30 UTC)

`git pull` brought main to `8e924f2` (v1.66), one commit past the v1.65 merge `7b5857a`. v1.66 changes only app files (`app.js`, `index.html`, `pawart.js`, `sw.js`, README), and `git diff 7b5857a 8e924f2 -- corgidoku/server` is empty, so the Worker runs the v1.65 server code. From `corgidoku/server`:

1. `WRANGLER_HIDE_BANNER=true npx wrangler d1 execute corgidoku-board --remote --file schema.sql -y`: 6 queries, 3 rows written, `num_tables` 4. The only new thing is the `settings` table (v1.65). The other statements are `IF NOT EXISTS` and changed nothing.
2. `SELECT name FROM sqlite_master WHERE type='table'`: `players`, `solves`, `fails`, `settings`, plus `_cf_KV` and `sqlite_sequence` (made by D1 and SQLite themselves).
3. `CI=true npx wrangler deploy`: 23.59 KiB (7.39 KiB gzip), bindings `DB` and `ORIGINS`, Worker version `a5b3a9e1-6371-471f-a7de-258acf570998`. `wrangler secret list` afterwards: `ADMIN`, `INVITE` (deploys keep secrets).
4. Admin token fixed: the token that matches `ADMIN` (from the password manager) went into the file with `pbpaste | tr -d '\n' > ~/.corgi-admin && chmod 600 ~/.corgi-admin`. It was never printed. Checked: 48 bytes, 48 lowercase hex characters, mode 600.
5. With `export CORGI_API=https://corgidoku-board.brothernod.workers.dev` and `CORGI_ADMIN="$(cat ~/.corgi-admin)"`: `node admin.mjs list` lists 2 players (no more 401), and `node admin.mjs zoom-ballast` prints "Zoomies ballast is OFF."
6. `curl -s https://corgidoku-board.brothernod.workers.dev/` answers "Corgidoku family board 🐾".

To turn Zoomies ballast on (from tomorrow, by this Mac's date): `CORGI_ADMIN="$(cat ~/.corgi-admin)" node admin.mjs zoom-ballast on`.

## v1.70 server deploy (2026-12-22, ~21:17 UTC)

`git pull` brought main from `1f61614` to `0741f36` (v1.73). The only server change in that range is `889b637` (v1.70, Zoomies grace period: catch-ups until Fri Dec 25), touching `board.js`, `worker.js` and `README.md`. `schema.sql` is unchanged, so no D1 step. From `corgidoku/server`:

1. `CI=true npx wrangler deploy`: 24.86 KiB (7.80 KiB gzip), bindings `DB` and `ORIGINS`, Worker version `d09d2cdf-4d4b-4448-97d0-2ca19dda5b82`. `wrangler secret list` afterwards: `ADMIN`, `INVITE`.
2. `node admin.mjs list`: 2 players (pid 1 with 115 solves, pid 2 with 85). `node admin.mjs zoom-ballast`: "Zoomies ballast is OFF."
3. `curl -s https://corgidoku-board.brothernod.workers.dev/` answers "Corgidoku family board 🐾".

## Open issues

- None. (Fixed 2026-12-11: `~/.corgi-admin` held an earlier token, written at 02:39 UTC before `ADMIN` was set at 04:11–04:12, so `admin.mjs` got `401 not_admin`. The file now holds the token that `ADMIN` was set from. See step 4 above.)
