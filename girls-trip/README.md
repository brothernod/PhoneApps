# Trip Finder

A quiz for Rachel and Brittney to pick a girls' trip for Wed Feb 10 – Sat Feb 13, 2027. Each of them answers 10 questions and gets a top 3. Once both are done, the app shows a combined top 3, and each can tap a final pick. When the picks match, it says so.

Five places, all with nonstop flights from the DC area and from Tampa: Puerto Rico, Yucatán, Jamaica, Costa Rica and New Orleans. Every place has a per-person cost (her own flight plus half the shared lodging and car), flight and door-to-door times for each of them, a day-by-day plan for those dates, birds to look for, and what to confirm before booking. Prices are estimates researched Dec 2, 2026.

Link: https://brothernod.github.io/PhoneApps/girls-trip/

## How it's put together

- The page in this folder is static and served by GitHub Pages. It works without sync: answers are saved on the phone, and a share code can be texted between them.
- `worker/` is a Cloudflare Worker, the same setup as `black-friday/worker`, only smaller. One Durable Object holds each person's answers and final pick.
- Every request needs the shared key (`TRIP_KEY`). The key travels in the part of the link after `#`, which browsers never send to GitHub.
- Each phone polls about every 8 seconds, so answers from the other phone show up on their own.
- Photos load from Wikimedia Commons. If one doesn't load, the card keeps its painted header.

## Setup (once, from a phone)

The Cloudflare account and the `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID` secrets from Black Friday are reused.

1. In this repo, go to **Settings > Secrets and variables > Actions** and add one secret: `TRIP_KEY`, any long random string. Use a different one from `BF_LIST_KEY`, so this link can't open the Black Friday list.
2. Under **Actions > Deploy girls' trip worker**, tap **Run workflow**. The run summary shows the Worker address, for example `https://girls-trip.yourname.workers.dev`.
3. Open the link above and tap **Setup and links (Jonathan)** at the bottom of the page (or open `…/girls-trip/#admin`). Enter the Worker address and `TRIP_KEY`, then tap **Check and make links**.
4. Tap **Send to Rachel** and **Send to Brittney**. Each opens the share sheet with a ready-to-send text, and **Copy** is there too. Each link opens the app already synced, and it already knows who's who. No accounts needed.
5. The setup page shows whether each of them has opened the link, finished the quiz, and made a pick. Your phone stays synced without being either of them, so **Our top 3** shows their results as they come in.

## Running it locally

```sh
cd girls-trip/worker
echo 'TRIP_KEY="dev"' > .dev.vars
npx wrangler dev --port 8787
# in another terminal, from the repo root
python3 -m http.server 8000
# then open http://localhost:8000/girls-trip/#api=http://localhost:8787&k=dev&me=rachel
```

## Files

- `index.html`, `styles.css`, `app.js`: the app. Destinations, prices and itineraries are the `DEST` list at the top of `app.js`; the quiz is `QUIZ`.
- `worker/`: the Cloudflare Worker
- `icons/`: home-screen icons
