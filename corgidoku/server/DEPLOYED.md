# Family board: deploy record (2026-12-10, evening EST)

A record of the first deploy, for the next build chat. Written 2026-12-11 ~05:10 UTC. No secrets here: the repo is public.

## What's live

| | |
| --- | --- |
| Worker URL | https://corgidoku-board.brothernod.workers.dev |
| D1 database | `corgidoku-board`, id `020689d0-f858-4d24-941b-ba0895cb098e` (region ENAM), binding `DB` |
| Worker code | commit `b9b055e` (Corgidoku v1.64, the Climb race), Worker version `05e9fe98-df58-4a47-b9ba-e454352f3b39`, deployed 04:54 UTC |
| App | v1.64 on GitHub Pages; `FAMILY_API` in `app.js` points at the Worker URL (since v1.63, `dc681c2`) |
| Secrets | `INVITE` and `ADMIN` (names only) |
| Admin token | kept in `~/.corgi-admin` (mode 600), never in the repo. **But see Open issues:** it doesn't match `ADMIN` right now |
| Players joined | 2 (counted in D1, since `node admin.mjs list` was refused; see Open issues). Neither phone has sent Climb progress yet |

Worker versions tonight, oldest first: `22e9a292` (04:07 UTC, first deploy, v1.63 server code plus the real database id, committed right after as `dc681c2`), `6d848cfe` and `498b7440` (04:11 and 04:12, made by the two `wrangler secret put`), then `05e9fe98` (v1.64, above).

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

## Open issues

- **`~/.corgi-admin` doesn't match the deployed `ADMIN` secret.** `node admin.mjs list` with the token from that file returns `401 not_admin`. The file is well-formed (48 lowercase hex characters plus a newline) but was written at 02:39 UTC, before `ADMIN` was set (04:11–04:12 UTC). So it probably holds an earlier token. The token that does work is the one used in step 9 (in the password manager). Fix: either write that token into `~/.corgi-admin`, or set `ADMIN` from the file with `tr -d '\n' < ~/.corgi-admin | npx wrangler secret put ADMIN`. Then check with `node admin.mjs list`.
