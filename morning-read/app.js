/* ============================================================
   Morning Read: data lives in a GitHub branch, read/written
   through the GitHub contents API.
   Files (under cfg.dir on cfg.branch):
     articles.json  written by the morning Claude task
     tuning.json    written by the morning Claude task
     events.json    written by this app (status, ratings, reading sessions)
     next.json      written by this app (request for the next pick)
   Everything this app records goes to a waiting list on the phone first
   and is sent when there's a connection, so a flight loses nothing.
   ============================================================ */
const DEFAULT_CFG = { owner:"brothernod", repo:"PhoneApps", branch:"morning-read-data", dir:"morning-read", token:"" };
const CFG_KEY = "mr_cfg", PENDING_KEY = "mr_pending", CACHE_KEY = "mr_cache", OUTBOX_KEY = "mr_outbox";
const lsGet = k => { try { return JSON.parse(localStorage.getItem(k)||"null"); } catch(e){ return null; } };
const lsSet = (k,v) => { try { v==null ? localStorage.removeItem(k) : localStorage.setItem(k, JSON.stringify(v)); } catch(e){} };
let cfg = { ...DEFAULT_CFG, ...(lsGet(CFG_KEY)||{}) };

const TOPICS = { "ai-eng":"AI engineering", "ai-teach":"Teaching AI", "java":"Java / JVM", "focus":"Focus & habits" };
const VERDICTS = [
  {k:"loved", e:"🔥", l:"Loved it", s:2}, {k:"good", e:"👍", l:"Good", s:1},
  {k:"meh", e:"😐", l:"Meh", s:0}, {k:"miss", e:"👎", l:"Miss", s:-1},
];
const READ_THROUGH = 90;   // percent of the way down that counts as finished

// ---------- GitHub storage ----------
const b64dec = s => new TextDecoder().decode(Uint8Array.from(atob(s.replace(/\s/g,"")), c => c.charCodeAt(0)));
const b64enc = str => { const b = new TextEncoder().encode(str); let s=""; for (let i=0;i<b.length;i+=0x8000) s += String.fromCharCode.apply(null, b.subarray(i,i+0x8000)); return btoa(s); };
const fileUrl = name => `https://api.github.com/repos/${encodeURIComponent(cfg.owner)}/${encodeURIComponent(cfg.repo)}/contents/${cfg.dir}/${name}`;
const headers = token => ({ "Accept":"application/vnd.github+json", ...(token ? { "Authorization":"Bearer "+token } : {}) });
let tokenBad = false;
const OFFLINE = { code:"offline", msg:"No connection. Showing what's on this phone." };
async function gh(url, opts) {
  try { return await fetch(url, { cache:"no-store", signal: AbortSignal.timeout(20000), ...opts }); }
  catch (e) { throw OFFLINE; }
}

async function readJson(name) {
  const url = `${fileUrl(name)}?ref=${encodeURIComponent(cfg.branch)}&_=${Date.now()}`;
  let r = await gh(url, { headers: headers(tokenBad ? "" : cfg.token) });
  if (r.status === 401 && cfg.token) { tokenBad = true; r = await gh(url, { headers: headers("") }); }  // an expired token can't save, but the list is public
  if (r.status === 404) return { data:null, sha:null };
  if (r.status === 401) throw { code:"auth", msg:"GitHub rejected the token." };
  if (r.status === 403 || r.status === 429) throw { code:"rate", msg: cfg.token && !tokenBad ? "GitHub refused the request (rate limit or token permissions)." : "GitHub's no-token limit hit. Add a token in Tuning → Connection." };
  if (!r.ok) throw { code:"http", msg:`GitHub error ${r.status}` };
  const j = await r.json();
  return { data: JSON.parse(b64dec(j.content || "") || "null"), sha: j.sha };
}
async function writeJson(name, data, sha, message) {
  if (!cfg.token) throw { code:"notoken", msg:"Add a GitHub token (Tuning → Connection) to save." };
  const body = { message, content: b64enc(JSON.stringify(data, null, 1) + "\n"), branch: cfg.branch };
  if (sha) body.sha = sha;
  const r = await gh(fileUrl(name), { method:"PUT", headers:{ ...headers(cfg.token), "Content-Type":"application/json" }, body: JSON.stringify(body) });
  if (r.status === 409 || r.status === 422) throw { code:"conflict" };
  if (r.status === 401) { tokenBad = true; throw { code:"auth", msg:"GitHub rejected the token." }; }
  if (r.status === 403 || r.status === 404) throw { code:"perm", msg:"Token can't write to this repo/branch (needs Contents: read & write)." };
  if (!r.ok) throw { code:"http", msg:`GitHub error ${r.status}` };
  return (await r.json()).content.sha;
}

// ---------- state ----------
let raw = { articles:[], tuning:null, events:{}, next:null };
let sha = { next:null };
let loadState = "loading", loadErr = null, lastLoad = 0;
let tab = "today", focusId = null, query = "", stopped = null;
let chain = Promise.resolve();
const serial = fn => (chain = chain.then(fn, fn));

const cached = lsGet(CACHE_KEY);
if (cached) { raw = cached; loadState = "cached"; }

// ---------- the waiting list: applied on screen at once, sent when there's a connection ----------
const APPLY = {
  open(ev, op) {
    const opens = [...(ev.opens||[]).filter(o => o.at !== op.o.at), op.o].slice(-20);
    ev.opens = opens;
    ev.firstOpenedAt = ev.firstOpenedAt || op.o.at;
    ev.totalAwayMin = Math.round(opens.filter(o=>!o.tooLong).reduce((s,o)=>s+(o.awayMin||0),0)*10)/10;
    const pct = Math.max(ev.readPct||0, op.o.pct||0); if (pct) ev.readPct = pct;
  },
  status(ev, op)   { ev.status = op.status; ev.statusAt = op.at; },
  feedback(ev, op) { ev.feedback = op.fb; ev.status = "read"; ev.statusAt = op.fb.at; },
};
const outbox = () => lsGet(OUTBOX_KEY) || [];
function withWaiting(events, ops) {
  const e = JSON.parse(JSON.stringify(events||{}));
  ops.forEach(op => APPLY[op.k](e[op.id] = e[op.id]||{}, op));
  return e;
}
function record(op) {
  lsSet(OUTBOX_KEY, [...outbox(), op]);
  articles = articlesView(); render(); flush();
}
function flush() {
  return serial(async () => {
    const batch = outbox();
    if (!batch.length || !cfg.token || tokenBad) return;
    const message = batch.length > 1 ? `morning-read: ${batch.length} updates from the phone`
      : `morning-read: ${{ open:"reading session", feedback:"feedback" }[batch[0].k] || batch[0].status} ${batch[0].id}`;
    for (let attempt = 0; attempt < 3; attempt++) {
      try {
        const now = await readJson("events.json"), events = withWaiting(now.data?.events, batch);
        await writeJson("events.json", { events, updatedAt: new Date().toISOString() }, now.sha, message);
        lsSet(OUTBOX_KEY, outbox().slice(batch.length)); raw.events = events; lsSet(CACHE_KEY, raw);
        articles = articlesView(); render(); return;
      } catch (e) { if (e.code !== "conflict") { if (e.code !== "offline") loadErr = e.msg; render(); return; } }
    }
  });
}

function effStatus(a, ev) {
  const somedayAt = a.somedayAt ? Date.parse(a.somedayAt) : 0;
  if (ev && ev.status && (!somedayAt || Date.parse(ev.statusAt||0) >= somedayAt)) return ev.status;
  return somedayAt ? "someday" : "unread";
}
function articlesView() {
  const events = withWaiting(raw.events, outbox());
  return (raw.articles||[]).map(a => {
    const ev = events[a.id] || {};
    return { ...a, feedback: ev.feedback, opens: ev.opens, firstOpenedAt: ev.firstOpenedAt, totalAwayMin: ev.totalAwayMin, readPct: ev.readPct, statusAt: ev.statusAt, status: effStatus(a, ev) };
  }).sort((x,y) => String(y.date||y.id).localeCompare(String(x.date||x.id)) || String(y.id).localeCompare(String(x.id)));
}
let articles = articlesView();

function load(force) {
  if (!force && Date.now() - lastLoad < 20000) return chain;
  lastLoad = Date.now();
  return serial(async () => {
    try {
      const [ar, tu, ev, nx] = await Promise.all(["articles.json","tuning.json","events.json","next.json"].map(readJson));
      raw = { articles: ar.data?.articles || [], tuning: tu.data, events: ev.data?.events || {}, next: nx.data };
      sha = { next: nx.sha };
      loadState = "ready"; loadErr = null; lsSet(CACHE_KEY, raw);
    } catch (e) { loadErr = e.msg || "Couldn't reach GitHub."; if (loadState === "loading") loadState = "error"; }
    articles = articlesView(); render();
  }).then(flush).then(tidy);
}

// ---------- helpers ----------
const $ = s => document.querySelector(s);
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const safeUrl = u => /^https?:\/\//i.test(u||"") ? u : "#";
const fmtDate = d => { try { return new Date(String(d).slice(0,10)+"T12:00:00").toLocaleDateString(undefined,{weekday:"short",month:"short",day:"numeric"}); } catch(e){ return d; } };
const plural = (n, w) => `${n} ${w}${n===1?"":"s"}`;
const mb = b => b < 1e6 ? `${Math.max(1,Math.round(b/1e3))} KB` : `${(b/1e6).toFixed(b<1e7?1:0)} MB`;
const byId = id => articles.find(a => a.id === id);
const unread  = () => articles.filter(a => a.status === "unread");
const someday = () => articles.filter(a => a.status === "someday");
const done    = () => articles.filter(a => a.status === "read" || a.status === "skipped");
let bannerTimer, errShown = false;
function flash(msg, ok, calm) { clearTimeout(bannerTimer); $("#banner").innerHTML = `<div class="banner ${ok?"ok":calm?"calm":""}">${esc(msg)}</div>`; if (ok) bannerTimer = setTimeout(()=>{ $("#banner").innerHTML=""; }, 3500); }

$("#today").textContent = new Date().toLocaleDateString(undefined,{weekday:"long",month:"short",day:"numeric"});
$("#refresh").onclick = () => { flash("Refreshing…", true); tokenBad = false; load(true); };
document.querySelectorAll("nav button").forEach(b => b.onclick = () => {
  tab = b.dataset.tab; focusId = null; stopped = null;
  document.querySelectorAll("nav button").forEach(x => x.classList.toggle("on", x === b));
  render(); window.scrollTo(0,0);
});

// ---------- saving copies for offline ----------
let job = null, failed = lsGet("mr_failed") || {};   // failed: article id -> why it couldn't be saved, remembered so the list survives a restart
const setFailed = (id, code) => { if (code) failed[id] = code; else delete failed[id]; lsSet("mr_failed", failed); };
const WHY = {
  refused: "The site wouldn't share it.", type: "It isn't a normal web page.", empty: "No article text came through.", size: "The page is too big.",
  unreachable: "The site didn't answer.", github: "GitHub didn't confirm the token. Try again in a minute.", fetcher: "The page fetcher didn't answer.", offline: "No connection.",
  token: "The GitHub token didn't work.", notoken: "Add a GitHub token first (Tuning → Connection).",
};
const why = e => WHY[e?.code] || "Something went wrong.";
async function saveCopy(a) {
  if (!cfg.token) throw { code:"notoken" };
  try { await Saved.save(a, cfg.token); setFailed(a.id); } catch (e) { setFailed(a.id, e?.code || "error"); throw e; }
}
async function saveAll() {
  if (job) return; const list = [...unread(), ...someday()].filter(a => !Saved.info[a.id] || Saved.info[a.id].missing);
  job = { n:0, total:list.length, title:"" }; render(); let i = 0, stop = null;
  await Promise.all([0,1].map(async () => {
    while (i < list.length && !stop) {
      const a = list[i++]; job.title = a.title; render();
      try { await saveCopy(a); } catch (e) { if (["offline","fetcher","token","notoken"].includes(e?.code)) stop = e; }
      job.n++; render();
    }
  }));
  job = null; render(); if (stop) flash(why(stop));
}
let tidied = false;
async function tidy() {
  if (tidied || loadState !== "ready") return; tidied = true;
  const old = Date.now() - 30*864e5;   // a month after you're done with it, the copy goes
  for (const id of Object.keys(Saved.info)) { const a = byId(id); if (a && done().includes(a) && Date.parse(a.statusAt||0) < old) await Saved.remove(id).catch(()=>{}); }
  for (const a of unread()) { if (!Saved.info[a.id] && cfg.token && !tokenBad) { try { await saveCopy(a); } catch (e) { setFailed(a.id); break; } render(); } }  // new picks save themselves
}
function copyNote(id) {
  const c = Saved.info[id]; if (!c) return failed[id] ? "not saved" : "";
  const real = c.pics.filter(p => !p?.blank).length, bits = ["on this phone"];
  if (real) bits.push(c.missing ? `${c.missing} of ${plural(real,"picture")} missing` : plural(real,"picture"));
  if (c.gaps) bits.push(`${c.gaps} online only`);
  if (c.short) bits.push("may be cut short");
  return bits.join(", ");
}

// ---------- reading ----------
async function readHere(id, btn) {
  const a = byId(id); if (!a) return;
  if (!Saved.info[id]) {
    const was = btn?.textContent; if (btn) { btn.disabled = true; btn.textContent = "Getting it…"; }
    try { await saveCopy(a); } catch (e) { render(); if (btn) { btn.disabled = false; btn.textContent = was; } return flash(`${why(e)} Use Original instead.`); }
  }
  stopped = null;
  history.pushState({ reader:1 }, "");
  await Reader.open(a, { end: endHtml(a), onDone: leftReader });
}
function leftReader(x, id) {   // x: what to record, id: the article just closed (null while still reading)
  if (x) {
    record({ k:"open", ...x });
    const a = byId(x.id);
    if (a && !a.feedback && a.status !== "read" && (a.readPct||0) >= READ_THROUGH) record({ k:"status", id:x.id, status:"read", at:new Date().toISOString() });
    else if (id && a && !a.feedback && a.status !== "read" && x.o.awayMin >= .3) stopped = id;
  }
  render();
}
const nextSaved = id => [...unread(), ...someday()].find(a => a.id !== id && Saved.info[a.id]);
function endHtml(a) {
  const n = nextSaved(a.id);
  return `${a.tryThis?`<div class="try"><b>Try this</b>${esc(a.tryThis)}</div>`:""}
    <h3>How was it?</h3>${rateHtml(a)}
    ${n?`<button class="btn ghost next" data-act="next" data-id="${esc(n.id)}">Next: ${esc(n.title)}${n.minutes?` (${esc(n.minutes)} min)`:""}</button>`:""}`;
}
const rateHtml = a => `<div class="chips rate">${VERDICTS.map(v => `<button class="chip ${a.feedback?.verdict===v.k?"on":""}" data-verdict="${v.k}" data-id="${esc(a.id)}">${v.e} ${v.l}</button>`).join("")}</div>`;
function rate(id, more) {
  const a = byId(id); if (!a) return;
  const got = Math.max(a.readPct||0, Reader.progress(id));   // rated from inside the article, before the session is written down
  const { note, tags, topicVote, depth, nerd, length } = a.feedback || {};   // keep what an older rating said
  const fb = { ...Object.fromEntries(Object.entries({ note, tags, topicVote, depth, nerd, length }).filter(([,v]) => v)), ...(got >= READ_THROUGH ? { finish:"finished" } : {}), ...more, at:new Date().toISOString() };
  record({ k:"feedback", id, fb });
}
const setStatus = (id, status) => {
  record({ k:"status", id, status, at:new Date().toISOString() }); focusId = null; render();
  flash(status==="skipped"?"Skipped, noted.":status==="someday"?"Saved for someday.":"Back in the queue.", true);
};

// ---------- rendering ----------
function cardHtml(a) {
  const copy = copyNote(a.id), opened = (a.opens||[]).length > 0 || a.feedback;
  return `<div class="card">
    <div class="meta">
      <span class="badge">${esc(TOPICS[a.topic] || a.topic || "Article")}</span>
      <span>${esc(a.source||"")}</span>${a.minutes?`<span>· ${esc(a.minutes)} min</span>`:""}
      <span>· ${esc(fmtDate(a.date||a.id))}</span>
    </div>
    <h2 class="title"><button data-act="read" data-id="${esc(a.id)}">${esc(a.title)}</button></h2>
    ${a.why?`<p>${esc(a.why)}</p>`:""}
    ${a.tryThis?`<div class="try"><b>Try this</b>${esc(a.tryThis)}</div>`:""}
    ${a.pickReason?`<p class="why-pick">Why this pick: ${esc(a.pickReason)}</p>`:""}
    <div class="row" style="margin-top:12px">
      <button class="btn" data-act="read" data-id="${esc(a.id)}">${a.readPct && a.readPct < READ_THROUGH ? `Keep reading (${a.readPct}%)` : "Read"}</button>
      <a class="btn ghost" href="${esc(safeUrl(a.url))}" target="_blank" rel="noopener" data-open="${esc(a.id)}">Original</a>
    </div>
    ${copy?`<p class="note copy">${esc(copy[0].toUpperCase()+copy.slice(1))}${failed[a.id]?`. ${esc(WHY[failed[a.id]]||"")}`:""}</p>`:""}
    ${opened?`<div class="fb"><h3>How was it?</h3>${rateHtml(a)}</div>`:""}
    <div class="row" style="margin-top:12px">
      ${a.status==="unread"
        ? `<button class="btn ghost small" data-act="someday" data-id="${esc(a.id)}">Save for someday</button>`
        : `<button class="btn ghost small" data-act="requeue" data-id="${esc(a.id)}">Back to queue</button>`}
      ${a.status==="skipped"?"":`<button class="btn ghost small" data-act="skip" data-id="${esc(a.id)}">Not for me, skip</button>`}
    </div>
  </div>`;
}

function listItem(a) {
  const v = VERDICTS.find(x => x.k === a.feedback?.verdict), copy = copyNote(a.id);
  const icon = a.status === "skipped" ? "⏭" : (v ? v.e : "•");
  return `<div class="item">
    <div class="v">${icon}</div>
    <div class="t">
      <button class="ttl" data-act="open" data-id="${esc(a.id)}">${esc(a.title)}</button>
      <div class="s">${esc(a.source||"")} · ${esc(TOPICS[a.topic]||a.topic||"")} · ${esc(fmtDate(a.date||a.id))}${a.minutes?` · ${esc(a.minutes)} min`:""}${a.readPct && a.readPct < READ_THROUGH ? ` · read ${a.readPct}%`:""}</div>
      ${copy?`<div class="s ${Saved.info[a.id]&&!Saved.info[a.id].missing&&!Saved.info[a.id].short?"good":"warn"}">${esc(copy[0].toUpperCase()+copy.slice(1))}</div>`:""}
      ${a.feedback?.note?`<div class="s" style="font-style:italic">“${esc(a.feedback.note)}”</div>`:""}
    </div>
    <button class="btn ghost small" data-act="${Saved.info[a.id]?"read":"open"}" data-id="${esc(a.id)}">${a.status==="read"||a.status==="skipped"?"View":"Read"}</button>
  </div>`;
}

function offlineHtml() {
  const all = [...unread(), ...someday()]; if (!all.length) return "";
  const have = all.filter(a => Saved.info[a.id]), left = all.length - have.length, bytes = have.reduce((s,a) => s + Saved.info[a.id].bytes, 0);
  const look = all.filter(a => failed[a.id] || Saved.info[a.id]?.missing || Saved.info[a.id]?.short);
  return `<div class="sect">Read offline</div><div class="card">${job
    ? `<p>Saving ${Math.min(job.n+1, job.total)} of ${job.total}<br><span class="note">${esc(job.title)}</span></p><div class="track"><div class="fill" style="width:${Math.round(job.n/job.total*100)}%"></div></div>`
    : `<p>${left ? `${have.length} of ${all.length} are on this phone${have.length?` (${mb(bytes)})`:""}.` : `All ${all.length} are on this phone (${mb(bytes)}), pictures included. Good to go without a connection.`}</p>
       ${left || look.length ? `<button class="btn small" data-act="saveall">${left && look.length < left ? `Save ${left} for offline` : left ? `Try ${left===1?"it":`those ${left}`} again` : "Try the missing pieces again"}</button>`:""}`}
    ${!job && look.length ? `<p class="note" style="margin:14px 0 6px">Check before you go. For these, tap Original and use Share, then Add to Reading List:</p>
      <ul class="note" style="margin:0;padding-left:18px">${look.map(a => `<li><b>${esc(a.title)}</b>: ${esc(failed[a.id] ? (WHY[failed[a.id]]||"Not saved.") : `${copyNote(a.id).split(", ").slice(1).join(", ")}.`)}</li>`).join("")}</ul>`:""}
  </div>`;
}
function stoppedHtml() {
  const a = stopped && byId(stopped); if (!a) return "";
  return `<div class="card fb"><h3>You stopped at ${a.readPct||0}%</h3><p>${esc(a.title)}</p>
    <div class="chips"><button class="chip" data-stop="later">I'll finish it later</button><button class="chip" data-stop="long">Too long</button><button class="chip" data-stop="miss">Not for me</button></div></div>`;
}

function render() {
  const n = unread().length;
  document.querySelector('nav button[data-tab="queue"]').innerHTML = `Queue${n>1?`<span class="n">${n-1}</span>`:""}`;
  const v = $("#view"), waiting = outbox().length;
  const msg = tokenBad && cfg.token ? `GitHub no longer accepts this phone's token. Reading still works.${waiting?` ${plural(waiting,"update")} will send once you add a new one`:" Add a new one"} in Tuning → Connection.`
    : loadErr && loadState !== "loading" ? `${loadErr}${waiting?` ${plural(waiting,"update")} will send later.`:""}` : "";
  if (msg) { flash(msg, false, !tokenBad && loadErr === OFFLINE.msg); errShown = true; } else if (errShown) { $("#banner").innerHTML = ""; errShown = false; }

  if (tab === "tuning") { if (!v.contains(document.activeElement) || !/^(INPUT|TEXTAREA)$/.test(document.activeElement.tagName)) v.innerHTML = tuningHtml(); return; }
  if (loadState === "loading") { v.innerHTML = `<div class="empty">Loading…</div>`; return; }
  if (loadState === "error" && !articles.length) { v.innerHTML = `<div class="empty">Couldn't load articles.<br><span class="note">${esc(loadErr||"")}</span><br><br>Check Tuning → Connection.</div>`; return; }

  if (tab === "today") {
    const u = unread();
    if (!u.length) {
      const last = done()[0];
      v.innerHTML = stoppedHtml() + `<div class="empty">All caught up. ✨<br>Next pick lands weekdays by 5:30 AM.${last?`<br><br><span class="note">Last read: ${esc(last.title)}</span>`:""}</div>`;
      return;
    }
    v.innerHTML = stoppedHtml() + cardHtml(u[0]) + (u.length>1?`<div class="waiting">${u.length-1} more in your queue, no pressure. Older ones roll to Someday automatically.</div>`:"");
    return;
  }

  const fa = focusId && byId(focusId);
  if (fa) { v.innerHTML = stoppedHtml() + cardHtml(fa) + `<div class="row"><button class="btn ghost" data-act="back">← Back</button></div>`; return; }

  if (tab === "queue") {
    const u = unread().slice(1), s = someday();
    v.innerHTML = stoppedHtml() + offlineHtml() + `<div class="sect">Up next (${u.length})</div>
      <div class="card">${u.length?u.map(listItem).join(""):`<div class="note">Nothing waiting behind today's pick.</div>`}</div>
      <div class="sect">Someday (${s.length})</div>
      <div class="card">${s.length?s.map(listItem).join(""):`<div class="note">When more than 3 pile up, the oldest unread moves here instead of nagging you.</div>`}</div>`;
    return;
  }
  if (tab === "archive") {
    const q = query.toLowerCase();
    const list = done().filter(a => !q || [a.title,a.source,a.why,a.feedback?.note,TOPICS[a.topic]].join(" ").toLowerCase().includes(q));
    v.innerHTML = `<input type="search" id="q" placeholder="Search your reads" value="${esc(query)}">
      <div class="card">${list.length?list.map(listItem).join(""):`<div class="note">${done().length?"No matches.":"Finished, rated and skipped articles show up here."}</div>`}</div>`;
    const qi = $("#q"); qi.oninput = () => { query = qi.value; const pos = qi.selectionStart; render(); const nq=$("#q"); nq.focus(); try{nq.setSelectionRange(pos,pos);}catch(e){} };
  }
}

const avg = a => a.reduce((x,y)=>x+y,0)/a.length;
const median = a => { if (!a.length) return null; const s=[...a].sort((x,y)=>x-y), m=Math.floor(s.length/2); return s.length%2?s[m]:(s[m-1]+s[m])/2; };
const barRow = (l,c,tot) => `<div class="bar"><span>${esc(l)}</span><div class="track"><div class="fill" style="width:${tot?Math.max(Math.round(c/tot*100),c?3:0):0}%"></div></div><span class="num">${c}</span></div>`;
const stat = (l, val, note) => `<div class="bar"><span>${esc(l)}</span><span style="grid-column:span 2">${val} ${note?`<span class="note">${note}</span>`:""}</span></div>`;

function tuningHtml() {
  const t = raw.tuning, learned = t?.lines || [];
  const nextPending = raw.next?.text && (!t?.nextHandledAt || Date.parse(raw.next.at) > Date.parse(t.nextHandledAt));
  let h = `<div class="sect">What Claude has learned</div><div class="card">${
    learned.length ? `<ul class="learned" style="margin:0;padding-left:18px">${learned.map(l=>`<li>${esc(l)}</li>`).join("")}</ul>
      ${t?.mix?`<p class="note" style="margin-top:10px">Current mix: ${Object.entries(t.mix).map(([k,v])=>`${esc(TOPICS[k]||k)} ${esc(v)}%`).join(" · ")}</p>`:""}
      ${t?.updatedAt?`<p class="note">Updated ${esc(fmtDate(t.updatedAt))}</p>`:""}`
    : `<div class="note">Nothing yet. After a few reads, Claude writes its take on your taste here, so you can see (and correct) what it's tuning toward.</div>`}</div>`;

  h += `<div class="sect">Steer the next pick</div><div class="card">
    <textarea id="nextnote" placeholder="e.g. 'something on MCP security', 'shorter this week', 'Java 21 virtual threads'">${esc(nextPending ? raw.next.text : "")}</textarea>
    <div class="row" style="margin-top:10px;align-items:center"><button class="btn small" data-act="savenext">Send to tomorrow's pick</button><span id="nextmsg"></span></div>
    ${nextPending?`<p class="note" style="margin-top:8px">Pending. Claude picks this up on the next run.</p>`:""}
  </div>`;

  h += behaviorHtml();

  const rated = articles.filter(a => a.feedback?.verdict);
  if (!rated.length) return h + connectionHtml();
  const byTopic = {};
  rated.forEach(a => { (byTopic[a.topic||"other"] ||= []).push(VERDICTS.find(v=>v.k===a.feedback.verdict)?.s ?? 0); });
  h += `<div class="sect">Topics, average rating (${rated.length} rated)</div><div class="card">`;
  Object.entries(byTopic).sort((a,b)=>avg(b[1])-avg(a[1])).forEach(([tp,arr]) => {
    const m = avg(arr);
    h += `<div class="bar"><span>${esc(TOPICS[tp]||tp)}</span><div class="track"><div class="fill ${m<0?"neg":""}" style="width:${Math.max(Math.round(Math.abs(m)/2*100),3)}%"></div></div><span class="num">${m.toFixed(1)} · ${arr.length}</span></div>`;
  });
  return h + `<p class="note" style="margin-top:6px">Scale: 🔥 2 · 👍 1 · 😐 0 · 👎 −1</p></div>` + connectionHtml();
}

// What the app notices on its own, no questions asked.
function behaviorHtml() {
  const opened = articles.filter(a => a.firstOpenedAt);
  if (!opened.length) return `<div class="sect">Reading habits</div><div class="card note">Fills in on its own as you read: how long each article really takes you, how far you get, and which ones you open at all.</div>`;
  const through = a => (a.readPct||0) >= READ_THROUGH || a.feedback?.finish === "finished";
  const ratios = opened.filter(a => a.totalAwayMin && a.minutes && through(a)).map(a => a.totalAwayMin / a.minutes), r = median(ratios);
  const waits = opened.map(a => (Date.parse(a.firstOpenedAt) - Date.parse(a.createdAt || (a.date+"T10:14:00Z")))/36e5).filter(n => n >= 0);
  const hours = {}; opened.forEach(a => (a.opens||[]).forEach(o => { if (o.hour!=null) hours[o.hour]=(hours[o.hour]||0)+1; }));
  const topHour = Object.entries(hours).sort((a,b)=>b[1]-a[1])[0];
  const fmtH = x => x==null ? "—" : x < 1 ? `${Math.round(x*60)} min` : x < 48 ? `${x.toFixed(1)} h` : `${(x/24).toFixed(1)} days`;
  const hourLabel = x => { const n=+x; return `${(n%12)||12} ${n<12?"AM":"PM"}`; };
  const halted = a => !through(a) && (a.readPct || /bailed|skimmed/.test(a.feedback?.finish||""));
  const perTopic = Object.keys(TOPICS).map(k => { const all = articles.filter(a=>a.topic===k); return [TOPICS[k], all.filter(a=>a.firstOpenedAt).length, all.length]; }).filter(x => x[2]);
  return `<div class="sect">Reading habits (${opened.length} of ${articles.length} opened)</div><div class="card">
    ${[["Finished", opened.filter(through)], ["Stopped partway", opened.filter(halted)], ["Skipped", articles.filter(a=>a.status==="skipped")], ["Never opened", articles.filter(a=>!a.firstOpenedAt && a.status!=="skipped")]].map(([l,x]) => barRow(l, x.length, articles.length)).join("")}
    ${stat("Time to finish", r==null?"—":`${Math.round(r*100)}%`, "of the estimate, typically")}
    ${stat("Wait before opening", fmtH(median(waits)), "typically")}
    ${stat("Usual reading time", topHour?hourLabel(topHour[0]):"—")}
    <p class="note" style="margin:10px 0 4px">Opened, by topic</p>
    ${perTopic.map(([l,o,t]) => `<div class="bar"><span>${esc(l)}</span><div class="track"><div class="fill" style="width:${Math.round(o/t*100)}%"></div></div><span class="num">${o}/${t}</span></div>`).join("")}
    <p class="note" style="margin-top:6px">Articles read here are timed only while they're on screen and you're scrolling. For ones opened in Safari it's time away, which is rougher.</p>
  </div>`;
}

function connectionHtml() {
  return `<div class="sect">Connection</div><div class="card">
    <p class="note">${cfg.token ? "Token saved on this device." : "No token yet. You can see the list, but reading here and saving ratings need a GitHub token."} Data: <code>${esc(cfg.owner)}/${esc(cfg.repo)}</code> · branch <code>${esc(cfg.branch)}</code></p>
    ${cfg.token && !tokenBad ? "" : `<ol class="steps note">
      <li>Open <a href="https://github.com/settings/personal-access-tokens/new" target="_blank" rel="noopener">GitHub → new fine-grained token</a>.</li>
      <li>Repository access: <b>Only select repositories</b> → ${esc(cfg.repo)}.</li>
      <li>Permissions → Repository → <b>Contents: Read and write</b>. Nothing else.</li>
      <li>Pick an expiration you're fine renewing, generate, paste below.</li>
    </ol>`}
    <label class="f">GitHub token</label><input type="password" id="c_token" value="${esc(cfg.token)}" autocomplete="off" placeholder="github_pat_…">
    <details style="margin-top:10px"><summary class="note">Where the data lives</summary>
      <label class="f">Owner</label><input type="text" id="c_owner" value="${esc(cfg.owner)}">
      <label class="f">Repo</label><input type="text" id="c_repo" value="${esc(cfg.repo)}">
      <label class="f">Branch</label><input type="text" id="c_branch" value="${esc(cfg.branch)}">
      <label class="f">Folder</label><input type="text" id="c_dir" value="${esc(cfg.dir)}">
    </details>
    <div class="row" style="margin-top:12px;align-items:center"><button class="btn small" data-act="savecfg">Save & test</button><span id="cfgmsg"></span></div>
    <p class="note" style="margin-top:10px">The token stays on this phone. It's sent only to GitHub and to your own page fetcher, which uses it to check it's you. Install from Safari with Share → Add to Home Screen, then add the token inside the installed app (it keeps its own storage).</p>
  </div>`;
}

// ---------- articles opened in Safari: all the app can see is time away ----------
let pending = lsGet(PENDING_KEY);   // {id, at, hiddenAt?}
function startSession(id) {
  if (pending && pending.id !== id) endSession(Date.now());
  pending = { id, at: new Date().toISOString(), hour: new Date().getHours() };
  lsSet(PENDING_KEY, pending);
}
function endSession(nowMs) {
  const p = pending; if (!p) return;
  pending = null; lsSet(PENDING_KEY, null);
  const awayMs = Math.max(0, nowMs - (p.hiddenAt || Date.parse(p.at)));
  record({ k:"open", id:p.id, o:{ at: p.at, hour: p.hour, backAt: new Date(nowMs).toISOString(), awayMin: Math.round(awayMs/600)/100, ...(awayMs > 3*60*60*1000?{tooLong:true}:{}) } });
}
document.addEventListener("visibilitychange", () => {
  if (document.visibilityState === "hidden") {
    if (pending && !pending.hiddenAt) { pending.hiddenAt = Date.now(); lsSet(PENDING_KEY, pending); }
  } else {
    if (pending && pending.hiddenAt) endSession(Date.now());
    load(false);
  }
});
window.addEventListener("online", () => load(true));

// ---------- actions ----------
document.addEventListener("click", e => { const l = e.target.closest("a[data-open]"); if (l) startSession(l.dataset.open); }, true);
document.addEventListener("click", e => {
  const t = e.target.closest("button"); if (!t) return;
  const { act, id, verdict, stop } = t.dataset;
  if (verdict) {
    rate(id, { verdict });
    if (!Reader.isOpen()) return flash("Saved.", true);
    return t.parentElement.querySelectorAll(".chip").forEach(c => c.classList.toggle("on", c === t));
  }
  if (stop) { const s = stopped; stopped = null; if (stop === "long") rate(s, { finish:"bailed", length:"long" }); else if (stop === "miss") rate(s, { finish:"bailed", verdict:"miss" }); return render(); }
  if (act === "read") return readHere(id, t);
  if (act === "next") { Reader.close(); history.replaceState(null, ""); stopped = null; return readHere(id); }
  if (act === "closereader") return history.state?.reader ? history.back() : Reader.close();
  if (act === "open") { focusId = id; render(); window.scrollTo(0,0); return; }
  if (act === "back") { focusId = null; stopped = null; return render(); }
  if (act === "someday") return setStatus(id, "someday");
  if (act === "requeue") return setStatus(id, "unread");
  if (act === "skip") return setStatus(id, "skipped");
  if (act === "saveall") return saveAll();
  if (act === "savenext") return saveNext(t);
  if (act === "savecfg") return saveCfg(t);
});
window.addEventListener("popstate", () => { if (Zoom.isOpen()) Zoom.close(); if (Reader.isOpen()) Reader.close(); });

async function saveNext(btn) {
  const text = $("#nextnote").value.trim(); btn.disabled = true;
  try {
    await serial(async () => {
      try { sha.next = await writeJson("next.json", { text, at: new Date().toISOString() }, sha.next, "morning-read: request for next pick"); }
      catch (e) { if (e.code !== "conflict") throw e; const cur = await readJson("next.json"); sha.next = cur.sha;
        sha.next = await writeJson("next.json", { text, at: new Date().toISOString() }, sha.next, "morning-read: request for next pick"); }
      raw.next = { text, at: new Date().toISOString() };
    });
    $("#nextmsg").innerHTML = `<span class="saved">Sent ✓</span>`;
  } catch (err) { $("#nextmsg").innerHTML = `<span class="err">${esc(err.code === "offline" ? "No connection. Try again later." : err.msg || "Couldn't save")}</span>`; }
  btn.disabled = false;
}
async function saveCfg(btn) {
  const val = id => ($(id)?.value || "").trim();
  cfg = { owner: val("#c_owner")||DEFAULT_CFG.owner, repo: val("#c_repo")||DEFAULT_CFG.repo, branch: val("#c_branch")||DEFAULT_CFG.branch, dir: val("#c_dir")||DEFAULT_CFG.dir, token: val("#c_token") };
  lsSet(CFG_KEY, cfg); tokenBad = false; btn.disabled = true; $("#cfgmsg").innerHTML = `<span class="note">Testing…</span>`;
  try {
    const r = await gh(`https://api.github.com/repos/${encodeURIComponent(cfg.owner)}/${encodeURIComponent(cfg.repo)}`, { headers: headers(cfg.token) });
    const j = r.ok ? await r.json() : null;
    if (!r.ok) throw { msg: r.status===401 ? "Token rejected." : `Can't see that repo (${r.status}).` };
    const canWrite = !!j.permissions?.push;
    $("#cfgmsg").innerHTML = cfg.token ? (canWrite ? `<span class="saved">Connected ✓ can save</span>` : `<span class="err">Connected, but token can't write</span>`) : `<span class="note">Read-only (no token)</span>`;
    lastLoad = 0; tidied = false; load(true);
  } catch (err) { $("#cfgmsg").innerHTML = `<span class="err">${esc(err.msg || "Couldn't reach GitHub")}</span>`; }
  btn.disabled = false;
}

// ---------- start ----------
render();
Zoom.wire();
Saved.init().catch(() => {}).then(() => {
  Reader.wire(leftReader); render();
  return load(true);
}).then(() => { if (pending && (pending.hiddenAt || document.visibilityState === "visible")) endSession(Date.now()); });
if ("serviceWorker" in navigator) { try { navigator.serviceWorker.register("sw.js").catch(()=>{}); } catch(e){} }
