# Morning Read

One article each weekday morning instead of doomscrolling. A scheduled Claude task picks it by 5:30 AM ET. Your ratings, skips and reading habits tune the next pick.

**App:** https://brothernod.github.io/PhoneApps/morning-read/ (add it to your Home Screen from Safari)

## How it works

- **Data** lives on the `morning-read-data` branch, under `morning-read/`. It's kept off `main` so data updates don't rebuild Pages or clutter history.
  - `articles.json` and `tuning.json` are written by the morning Claude task.
  - `events.json` holds your status, ratings and reading sessions, and is written by the app.
  - `next.json` holds a one-off request for the next pick, written by the app.
- The app reads and writes those files through the GitHub contents API. Reading works without a token because the repo is public. Saving needs a fine-grained token limited to this repo with **Contents: Read and write**, pasted in Tuning → Connection. The token is kept in the app's local storage on your phone.
- Everything the app records waits on the phone first and is sent when there's a connection, so ratings and reading time from a flight aren't lost.
- To keep the data private, create a private repo, point both the app (Tuning → Connection → "Where the data lives") and the scheduled task at it, and give the token access to that repo.

## Reading offline

**Queue → Save for offline** puts the whole backlog on the phone. New picks save themselves when the app is opened. Articles open inside the app, without ads or menus.

- `worker/` is a small Cloudflare Worker that fetches a page or picture for the phone, because a web app can't read other sites itself. It stores nothing. It only answers to this repo's owner: the app sends the GitHub token it already has, and the Worker asks GitHub whose it is. It deploys from the Actions tab or when `worker/` changes on `main`, with the Cloudflare secrets the Black Friday worker uses.
- `extract.js` turns the page into an article on the phone: text, code, tables and every picture. It uses Mozilla's [Readability](https://github.com/mozilla/readability) (what Firefox's Reader View runs on), then puts back what Readability drops by mistake: pictures above all, but also code blocks and headings. Diagrams drawn as SVG and bar charts made of plain boxes are kept as pictures. A video, an embedded document, or a chart that a script draws can't be saved, so it leaves a note with a link.
- `reader.js` keeps the copies in this phone's own storage (IndexedDB `mr_reader`) and shows them. Article text never goes into this repo.
- Every picture is opened once while saving. Anything that didn't make it is listed in the Queue, so you find out before the flight.
- `index.html` has a content security policy, and [DOMPurify](https://github.com/cure53/DOMPurify) cleans every article, because this page holds a GitHub token. Both libraries are in `vendor/`, unchanged.

## What it learns from

- **On its own:** which picks get opened and which never do, minutes really spent reading (only while the article is on screen and being scrolled), how far down you got, sittings, and hour of day. For articles opened in Safari it only sees time away, which is rougher.
- **One tap at the end:** 🔥 / 👍 / 😐 / 👎.
- **One question if you stop early:** finish it later, too long, or not for me.
- At most 3 articles stay unread. Older ones move to Someday.

In `events.json`, each article has `opens` (one entry per sitting: `at`, `hour`, `awayMin`, and `pct` plus `in: "reader"` when it was read here), `totalAwayMin`, `readPct` (furthest point, 90 or more counts as finished), `status` and `feedback`.
