// Morning Read page fetcher.
// A web app isn't allowed to read other sites' pages, so this Worker does it: the phone asks for a page
// or a picture, gets the raw bytes back, and does everything else itself. Nothing is kept here.
//
//   GET /page?u=<address>   an article's HTML
//   GET /pic?u=<address>    one of its pictures
//
// Only the repo's owner can use it. The app sends the GitHub token it already has, and GitHub is asked
// whose it is. The token goes to GitHub and nowhere else, and isn't stored.

const OWNER = "brothernod";
const GITHUB = "https://api.github.com";
const APP = "https://brothernod.github.io";
const AGENT = "Mozilla/5.0 (compatible; MorningRead/1.0; personal offline reader)";
const KINDS = {
  "/page": { max: 6e6, accept: "text/html,application/xhtml+xml", ok: /^(text\/html|application\/xhtml\+xml)/i },
  "/pic": { max: 15e6, accept: "image/avif,image/webp,image/svg+xml,image/*;q=0.8", ok: /^image\//i },
};

const CORS = {
  "access-control-allow-origin": APP,
  "access-control-allow-headers": "authorization",
  "access-control-expose-headers": "x-page-url, x-page-type",
  "access-control-max-age": "86400",
  "x-content-type-options": "nosniff",
  "content-security-policy": "default-src 'none'; sandbox",
  "cache-control": "no-store",
};
const say = (status, why, extra) => Response.json({ why, ...extra }, { status, headers: CORS });

const trusted = new Map(); // hash of a token that GitHub vouched for -> when to ask again
async function isOwner(auth) {
  if (!/^Bearer \S{20,}$/.test(auth || "")) return false;
  const hash = new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(auth))).join();
  if (trusted.get(hash) > Date.now()) return true;
  const ask = async path => {
    const r = await fetch(GITHUB + path, { headers: { authorization: auth, accept: "application/vnd.github+json", "user-agent": "morning-read" }, signal: AbortSignal.timeout(10_000) });
    if (r.status >= 500 || r.status === 429) throw new Error("GitHub is having trouble");
    return r.ok ? r.json() : {};
  };
  // the owner's own token, or one that can push to the repo
  if ((await ask("/user")).login !== OWNER && (await ask(`/repos/${OWNER}/PhoneApps`)).permissions?.push !== true) return false;
  trusted.set(hash, Date.now() + 10 * 60_000);
  return true;
}

export default {
  async fetch(request) {
    if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: CORS });
    const here = new URL(request.url);
    const kind = KINDS[here.pathname];
    if (request.method !== "GET" || !kind) return say(404, "Morning Read page fetcher");
    try { if (!(await isOwner(request.headers.get("authorization")))) return say(401, "token"); } catch { return say(502, "github"); }

    let target;
    try { target = new URL(here.searchParams.get("u")); } catch { return say(400, "address"); }
    if (!/^https?:$/.test(target.protocol)) return say(400, "address");

    let r;
    try {
      r = await fetch(target, { headers: { "user-agent": AGENT, accept: kind.accept, "accept-language": "en" }, redirect: "follow", signal: AbortSignal.timeout(20_000) });
    } catch { return say(502, "unreachable"); }
    if (!r.ok) return say(502, "refused", { status: r.status });
    const type = r.headers.get("content-type") || "";
    if (!kind.ok.test(type)) return say(502, "type", { type });
    if (Number(r.headers.get("content-length")) > kind.max) return say(502, "size");
    const body = await r.arrayBuffer();
    if (body.byteLength > kind.max) return say(502, "size");

    return new Response(body, {
      headers: { ...CORS, "content-type": here.pathname === "/pic" ? type : "application/octet-stream", "x-page-type": type, "x-page-url": r.url || target.href },
    });
  },
};
