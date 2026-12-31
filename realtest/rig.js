// The real app files, the real Worker code and a pretend internet, in a phone-sized browser.
const http = require('http'), fs = require('fs'), path = require('path'), pw = require('playwright'); const { pathToFileURL } = require('url');
const APP = process.env.APP || (process.env.ROOT || '/home/claude/phoneapps') + '/morning-read', DATA = process.env.DATA || '/home/claude/mr-data/morning-read', FETCHER = 'https://morning-read.brothernod.workers.dev';
const sites = require('./sites.js');
module.exports = async function rig(opt = {}) {
  const repo = Object.fromEntries(['articles.json', 'tuning.json', 'events.json'].map(f => [f, { text: fs.readFileSync(path.join(DATA, f), 'utf8'), sha: f + 0 }]));
  if (opt.articles) repo['articles.json'].text = JSON.stringify({ articles: opt.articles });
  sites.build(JSON.parse(repo['articles.json'].text).articles);
  const net = { up: true, slow: false, token: 'github_pat_good_token_1234567890', commits: [], asked: [], conflictOnce: false, loseReplyOnce: false };
  const j = (o, status = 200, h = {}) => new Response(JSON.stringify(o), { status, headers: { 'content-type': 'application/json', ...h } });
  const github = (url, init) => { // just enough of GitHub's API
    const u = new URL(url), auth = new Headers(init.headers).get('authorization');
    if (auth && auth !== 'Bearer ' + net.token) return j({ message: 'Bad credentials' }, 401);
    if (u.pathname === '/user') return auth ? j({ login: 'brothernod' }) : j({}, 401);
    if (/\/repos\/brothernod\/PhoneApps$/i.test(u.pathname)) return j({ permissions: { push: !!auth } });
    const name = u.pathname.split('/').pop(), f = repo[name];
    if (init.method === 'PUT') { const b = JSON.parse(init.body); if (!auth) return j({}, 404); if (net.conflictOnce) { net.conflictOnce = false; return j({}, 409); } if (f && b.sha !== f.sha) return j({}, 409);
      repo[name] = { text: Buffer.from(b.content, 'base64').toString(), sha: name + (net.commits.push(b.message)) }; if (net.loseReplyOnce) { net.loseReplyOnce = false; return null; } return j({ content: { sha: repo[name].sha } }); }
    return f ? j({ content: Buffer.from(f.text).toString('base64'), sha: f.sha }) : j({}, 404);
  };
  const realFetch = globalThis.fetch;
  globalThis.fetch = async (input, init = {}) => { // the internet as the Worker sees it
    const url = String(input.href || input.url || input); if (!/^https?:/.test(url)) return realFetch(input, init);
    if (url.startsWith('http://localhost')) return realFetch(input, init);
    if (url.startsWith('https://api.github.com')) return github(url, init);
    net.asked.push(url); if (opt.real) return realFetch(input, init);
    const out = (r) => (Object.defineProperty(r, 'url', { value: url }), r);
    if (sites.blocked.has(url)) return out(new Response('no', { status: 403 }));
    if (sites.pages.has(url)) return out(new Response(sites.pages.get(url), { headers: { 'content-type': 'text/html; charset=utf-8' } }));
    const f = sites.files.get(url); return out(f ? new Response(f.body, { headers: { 'content-type': f.type } }) : new Response('missing', { status: 404 }));
  };
  const worker = (await import(pathToFileURL(path.join(APP, 'worker/src/index.js')).href)).default;
  const types = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };
  const cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': 'authorization, content-type, accept', 'access-control-allow-methods': 'GET, PUT', 'access-control-expose-headers': 'x-page-url, x-page-type', 'access-control-max-age': '600' };
  const api = http.createServer(async (q, r) => { if (!net.up) return q.socket.destroy(); if (net.slow) return; if (q.method === 'OPTIONS') { r.writeHead(204, cors); return r.end(); }
    let body = ''; for await (const c of q) body += c; const u = q.url, h = q.headers;
    try { const res = u.startsWith('/gh/') ? github('https://api.github.com' + u.slice(3), { method: q.method, headers: h.authorization ? { authorization: h.authorization } : {}, body }) : await worker.fetch(new Request('https://morning-read.brothernod.workers.dev' + u.slice(3), { headers: h.authorization ? { authorization: h.authorization } : {} }));
      if (!res) return q.socket.destroy(); const out = Object.fromEntries(res.headers); delete out['content-security-policy']; r.writeHead(res.status, { ...out, ...cors }); r.end(Buffer.from(await res.arrayBuffer())); } catch (e) { r.writeHead(500, cors); r.end(String(e)); } });
  await new Promise(ok => api.listen(0, ok)); const API = `http://localhost:${api.address().port}`; const point = b => b.toString('utf8').replace("    const pics = [], known = new Map();", "    globalThis.__trace = { first, last, there, came, rows: copies.map((c, i) => ({ i, tag: c.localName, t: c.textContent.trim().replace(/\\s+/g, ' ').slice(0, 60), n: count(c.textContent), at: !!at(i), same: zones[i] === zones[first], now: now.includes(squash(c.textContent).slice(0, 200)), aside: boxed(c, ASIDE), by: boxed(c, ABOUT_AUTHOR), box: !!c.closest(FURNITURE), near: !!around?.contains(c), cls: (c.parentElement.className || '').slice(0, 40), z: zones[i]?.localName || '' })) };\n    const pics = [], known = new Map();").replace('https://api.github.com https://morning-read.brothernod.workers.dev;', API + ';').replaceAll('https://api.github.com', API + '/gh').replaceAll('https://morning-read.brothernod.workers.dev', API + '/mr');
  const srv = http.createServer((q, r) => { if (!net.up) return q.socket.destroy(); if (net.slow) return; // slow: takes the call and never answers
    let f = path.join(APP, decodeURIComponent(q.url.split('?')[0]).replace('/PhoneApps/morning-read', '')); if (fs.existsSync(f) && fs.statSync(f).isDirectory()) f = path.join(f, 'index.html');
    if (!fs.existsSync(f)) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': types[path.extname(f)] || 'text/plain' }); const b = fs.readFileSync(f); r.end(/\.(html|js)$/.test(f) && !/vendor/.test(f) ? point(b) : b); });
  await new Promise(ok => srv.listen(0, ok));
  const browser = await pw[process.env.BROWSER || 'chromium'].launch(), ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: opt.scale || 1, hasTouch: true, isMobile: true });
  await ctx.addInitScript(t => { if (!localStorage.mr_cfg) localStorage.mr_cfg = JSON.stringify({ token: t }); }, net.token);
  const page = await ctx.newPage(), errors = []; page.on('pageerror', e => errors.push(String(e))); page.on('console', m => { if (m.type() === 'error' && !/ERR_|Failed to load resource/.test(m.text())) errors.push(m.text()); });
  const base = `http://localhost:${srv.address().port}/PhoneApps/morning-read/`;
  const offline = async on => { net.up = !on; await ctx.setOffline(on); };
  return { page, ctx, net, repo, sites, worker, errors, base, offline, events: () => JSON.parse(repo['events.json'].text).events, close: async () => { await browser.close(); for (const x of [srv, api]) { x.closeAllConnections(); x.close(); } globalThis.fetch = realFetch; } };
};
