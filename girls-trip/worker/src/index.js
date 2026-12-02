// Girls' trip finder — sync backend.
// One Durable Object holds each person's quiz answers and final pick, plus a revision
// counter the phones poll. Same shape as the Black Friday worker, much smaller.

import { DurableObject } from "cloudflare:workers";

const PEOPLE = ["rachel", "brittany"];
const MAX_BODY = 20_000;

export class Trip extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.sql = ctx.storage.sql;
    this.sql.exec("CREATE TABLE IF NOT EXISTS kv (k TEXT PRIMARY KEY, v TEXT NOT NULL)");
  }
  #get(k, fallback) {
    const row = this.sql.exec("SELECT v FROM kv WHERE k = ?", k).toArray()[0];
    return row ? JSON.parse(row.v) : fallback;
  }
  #set(k, v) {
    this.sql.exec("INSERT INTO kv (k, v) VALUES (?, ?) ON CONFLICT(k) DO UPDATE SET v = excluded.v", k, JSON.stringify(v));
  }
  rev() {
    return this.#get("rev", 0);
  }
  state() {
    const people = {};
    for (const p of PEOPLE) people[p] = this.#get(`person:${p}`, null);
    return { rev: this.rev(), people };
  }
  putPerson(person, answers, vote) {
    this.#set(`person:${person}`, { answers, vote, updated: Date.now() });
    const rev = this.rev() + 1;
    this.#set("rev", rev);
    return { rev };
  }
}

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, PUT, OPTIONS",
  "Access-Control-Allow-Headers": "Authorization, Content-Type",
  "Access-Control-Max-Age": "86400",
};
const json = (data, status = 200) =>
  new Response(JSON.stringify(data), { status, headers: { "Content-Type": "application/json", "Cache-Control": "no-store", ...CORS } });
const fail = (status, message) => json({ error: message }, status);

function keyMatches(given, expected) {
  if (!given || !expected) return false;
  const a = new TextEncoder().encode(given);
  const b = new TextEncoder().encode(expected);
  if (a.byteLength !== b.byteLength) return false;
  return crypto.subtle.timingSafeEqual(a, b);
}

// Answers are small: question id -> option index (or a list of indexes).
function cleanAnswers(a) {
  const out = {};
  if (!a || typeof a !== "object" || Array.isArray(a)) return out;
  for (const [k, v] of Object.entries(a).slice(0, 40)) {
    if (!/^[a-z]{1,20}$/.test(k)) continue;
    if (Number.isInteger(v) && v >= 0 && v < 20) out[k] = v;
    else if (Array.isArray(v)) out[k] = v.filter((n) => Number.isInteger(n) && n >= 0 && n < 20).slice(0, 20);
  }
  return out;
}

export default {
  async fetch(request, env) {
    if (request.method === "OPTIONS") return new Response(null, { headers: CORS });
    const url = new URL(request.url);
    const path = url.pathname.replace(/\/+$/, "");
    if (path === "" || path === "/") return json({ ok: true, app: "girls-trip" });

    const token = (request.headers.get("Authorization") || "").replace(/^Bearer\s+/i, "");
    if (!keyMatches(token, env.TRIP_KEY)) return fail(401, "This link's key doesn't match. Open the link from your text again.");

    const trip = env.TRIP.get(env.TRIP.idFromName("trip"));
    try {
      if (path === "/api/rev" && request.method === "GET") return json({ rev: await trip.rev() });
      if (path === "/api/state" && request.method === "GET") return json(await trip.state());
      const m = path.match(/^\/api\/answers\/(rachel|brittany)$/);
      if (m && request.method === "PUT") {
        const text = await request.text();
        if (text.length > MAX_BODY) return fail(413, "Too much data");
        const body = JSON.parse(text || "{}");
        const vote = typeof body.vote === "string" && /^[a-z]{1,12}$/.test(body.vote) ? body.vote : null;
        return json(await trip.putPerson(m[1], cleanAnswers(body.answers), vote));
      }
      return fail(404, "Unknown route");
    } catch (err) {
      return fail(500, err?.message || "Server error");
    }
  },
};
