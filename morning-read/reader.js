"use strict";
/* Morning Read: the copies kept on this phone, and the reader that shows them. */
const FETCHER = "https://morning-read.brothernod.workers.dev"; // worker/ in this folder

// ---------- copies on this phone (IndexedDB) ----------
const Saved = (() => {
  const info = {}; // article id -> what's saved, without the heavy parts
  let db = null;
  const open = () => db ||= new Promise((ok, no) => {
    const r = indexedDB.open("mr_reader", 1);
    r.onupgradeneeded = () => { r.result.createObjectStore("articles", { keyPath: "id" }); r.result.createObjectStore("pics"); };
    r.onsuccess = () => ok(r.result);
    r.onerror = () => { db = null; no(r.error); };
  });
  async function tx(mode, fn) {
    const d = await open();
    return new Promise((ok, no) => {
      const t = d.transaction(["articles", "pics"], mode), req = fn(t.objectStore("articles"), t.objectStore("pics"));
      t.oncomplete = () => ok(req?.result);
      t.onabort = t.onerror = () => no(t.error);
    });
  }
  const brief = ({ html, ...rest }) => rest;
  const ownPics = id => IDBKeyRange.bound(`${id}/`, `${id}/\uffff`);

  async function init() { (await tx("readonly", a => a.getAll())).forEach(r => { info[r.id] = brief(r); }); }
  async function read(id) {
    const rec = await tx("readonly", a => a.get(id));
    const pics = await Promise.all(rec.pics.map((p, n) => p && tx("readonly", (a, s) => s.get(`${id}/${n}`))));
    return { rec, pics };
  }
  async function remove(id) { await tx("readwrite", (a, s) => { a.delete(id); s.delete(ownPics(id)); }); delete info[id]; }

  async function get(kind, address, token) {
    let r;
    try { r = await fetch(`${FETCHER}/${kind}?u=${encodeURIComponent(address)}`, { headers: { authorization: `Bearer ${token}` }, signal: AbortSignal.timeout(30000) }); }
    catch (e) { throw { code: navigator.onLine ? "fetcher" : "offline" }; }
    if (r.ok) return r;
    const j = await r.json().catch(() => ({}));
    throw { code: r.status === 401 ? "token" : j.why || "fetcher", status: j.status };
  }
  function fromData(u) {
    const m = /^data:(image\/[\w.+-]+)[^,]*?(;base64)?,(.*)$/is.exec(u);
    return new Blob([m[2] ? Uint8Array.from(atob(m[3].replace(/\s/g, "")), c => c.charCodeAt(0)) : decodeURIComponent(m[3])], { type: m[1] });
  }
  // Light lines on a see-through background, drawn for a dark site: they'd vanish on a white plate.
  // Only what touches the clear part matters (loose labels, outlines), not what's inside a filled box.
  function lightOnClear(img) {
    const wide = img.naturalWidth || 400, w = Math.min(400, wide), h = Math.min(900, Math.max(1, Math.round(w * (img.naturalHeight || 300) / wide)));
    const c = document.createElement("canvas"); c.width = w; c.height = h;
    const g = c.getContext("2d", { willReadFrequently: true }); g.drawImage(img, 0, 0, w, h);
    const d = g.getImageData(0, 0, w, h).data, clear = (x, y) => d[(y * w + x) * 4 + 3] < 40; let light = 0, dark = 0;
    for (let y = 2; y < h - 2; y++) for (let x = 2; x < w - 2; x++) {
      const i = (y * w + x) * 4; if (d[i + 3] < 110 || !(clear(x - 2, y) || clear(x + 2, y) || clear(x, y - 2) || clear(x, y + 2))) continue;
      const shade = .3 * d[i] + .59 * d[i + 1] + .11 * d[i + 2]; if (shade > 175) light++; else if (shade < 120) dark++;
    }
    return light > 15 && light > dark * 3;
  }
  // Opens each picture the way the reader will, so one that won't show counts as missing now, not on the plane.
  const look = (blob, plain) => new Promise((ok, no) => {
    const src = URL.createObjectURL(blob), img = new Image();
    img.onload = () => { let dark = false; if (!plain) try { dark = lightOnClear(img); } catch (e) {} URL.revokeObjectURL(src); ok({ w: img.naturalWidth, h: img.naturalHeight, dark }); };
    img.onerror = () => { URL.revokeObjectURL(src); no({ code: "picture" }); };
    img.src = src;
  });
  // A chart made of plain boxes: laid out at phone width in its own little world, then kept as a picture.
  function drawn(html) {
    const css = "*{box-sizing:border-box}p,ul,ol,figure{margin:0 0 8px}h1,h2,h3,h4,h5,h6{margin:0 0 10px;font-size:18px;line-height:1.3}table{width:100%;border-collapse:collapse}td,th{padding:4px;text-align:left}";
    const sheet = "width:420px;padding:16px;font:15px/1.4 -apple-system,system-ui,sans-serif;color:#111;background:#fff", host = document.createElement("div");
    host.style.cssText = "position:absolute;left:-9999px;top:0;width:420px;visibility:hidden"; document.body.append(host);
    const room = host.attachShadow({ mode: "open" }); room.innerHTML = `<style>${css}</style><div style="${sheet}">${html}</div>`;
    const box = room.lastChild, h = Math.max(40, Math.ceil(box.getBoundingClientRect().height)), xml = new XMLSerializer().serializeToString(box); host.remove();
    return `<svg xmlns="http://www.w3.org/2000/svg" width="840" height="${h * 2}" viewBox="0 0 420 ${h}"><foreignObject width="420" height="${h}"><style xmlns="http://www.w3.org/1999/xhtml">${css}</style>${xml}</foreignObject></svg>`;
  }
  async function picture(p, token) {
    if (p.html) p = { svg: drawn(p.html) };
    if (p.svg) { const b = new Blob([p.svg], { type: "image/svg+xml" }); return { blob: b, ...(await look(b, p.svg.includes("<foreignObject"))) }; } // Safari won't let a page inspect those
    let why;
    for (const u of p.urls) for (let attempt = 0; attempt < 2; attempt++) {
      try { const b = u.startsWith("data:") ? fromData(u) : await (await get("pic", u, token)).blob(); return { blob: b, ...(await look(b)) }; }
      catch (e) { why = e; if (["refused", "type", "picture", "size"].includes(e.code)) break; }
    }
    throw why;
  }
  async function pool(list, n, fn) { let i = 0; await Promise.all(Array.from({ length: n }, async () => { while (i < list.length) { const k = i++; await fn(list[k], k); } })); }

  async function save(a, token) {
    const r = await get("page", a.url, token), url = r.headers.get("x-page-url") || a.url;
    const art = Extract.run({ bytes: await r.arrayBuffer(), type: r.headers.get("x-page-type"), url });
    const pics = [], files = []; let bytes = art.html.length;
    await pool(art.pics, 4, async (p, n) => {
      try {
        const { blob, w, h, dark } = await picture(p, token);
        if (w === 1 && h === 1) { pics[n] = { w, h, blank: true }; return; } // a tracking dot, not a picture
        files.push([`${a.id}/${n}`, { type: blob.type, data: await blob.arrayBuffer() }]);
        pics[n] = { w, h, dark }; bytes += blob.size;
      } catch (e) { if (["token", "offline"].includes(e.code)) throw e; pics[n] = null; }
    });
    const rec = {
      id: a.id, url, html: art.html, words: art.words, gaps: art.gaps, putBack: art.putBack, pics, links: art.pics.map(p => !p.urls ? "" : p.urls[0].slice(0, 2000)),
      missing: pics.filter(p => !p).length, short: art.share < .75 || art.words < (a.minutes || 0) * 230 * .5, bytes, at: new Date().toISOString(),
    };
    await tx("readwrite", (as, ps) => { ps.delete(ownPics(a.id)); files.forEach(([k, v]) => ps.put(v, k)); as.put(rec); });
    navigator.storage?.persist?.().catch(() => {});
    return info[a.id] = brief(rec);
  }
  return { info, init, read, save, remove };
})();

// ---------- a picture, full screen: pinch or double-tap to zoom, drag to move ----------
const Zoom = (() => {
  const $ = s => document.querySelector(s);
  let scale = 1, fit = 0, pinch = null, tapped = 0;
  function to(s, x, y) { // keeps the spot under the fingers where it is
    const pan = $("#zpan"), img = $("#zimg"), r = pan.getBoundingClientRect(), was = img.getBoundingClientRect();
    const fx = (x - was.left) / was.width, fy = (y - was.top) / was.height;
    scale = Math.min(8, Math.max(1, s)); img.style.width = `${fit * scale}px`;
    pan.scrollLeft = fx * img.offsetWidth + img.offsetLeft - (x - r.left); pan.scrollTop = fy * img.offsetHeight + img.offsetTop - (y - r.top);
  }
  function open(from) {
    const img = $("#zimg"), wide = innerWidth, tall = innerHeight * .86, ratio = (from.naturalWidth || 4) / (from.naturalHeight || 3);
    fit = Math.min(wide, tall * ratio); scale = 1; img.src = from.src; img.alt = from.alt; img.style.width = `${fit}px`;
    img.classList.toggle("dark", from.classList.contains("dark")); $("#zoom").hidden = false;
  }
  function close() { $("#zoom").hidden = true; $("#zimg").removeAttribute("src"); }
  const gap = t => Math.hypot(t[0].clientX - t[1].clientX, t[0].clientY - t[1].clientY);
  function wire() {
    const pan = $("#zpan");
    pan.addEventListener("touchstart", e => { if (e.touches.length === 2) pinch = { gap: gap(e.touches), scale }; }, { passive: true });
    pan.addEventListener("touchmove", e => {
      if (e.touches.length !== 2 || !pinch) return; e.preventDefault(); const t = e.touches;
      to(pinch.scale * gap(t) / pinch.gap, (t[0].clientX + t[1].clientX) / 2, (t[0].clientY + t[1].clientY) / 2);
    }, { passive: false });
    pan.addEventListener("touchend", e => { if (e.touches.length < 2) pinch = null; }, { passive: true });
    pan.addEventListener("gesturestart", e => e.preventDefault());
    pan.addEventListener("click", e => {
      if (e.target !== $("#zimg")) return close();
      const now = Date.now(); if (now - tapped < 350) { to(scale > 1.2 ? 1 : 3, e.clientX, e.clientY); tapped = 0; } else tapped = now;
    });
    $("#zclose").addEventListener("click", close);
  }
  return { open, close, wire, isOpen: () => !$("#zoom").hidden };
})();

// ---------- the reader ----------
// Times only what's really reading: the article on screen, and a scroll or touch in the last two minutes.
const Reader = (() => {
  const $ = s => document.querySelector(s), IDLE = 120000, NAP = 30 * 60000, SESSION = "mr_sess", PLACE = "mr_place";
  const get = k => { try { return JSON.parse(localStorage.getItem(k) || "null"); } catch (e) { return null; } };
  const set = (k, v) => { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} };
  let cur = null, blobs = [], s = null, timer = 0, done = () => {};

  const seen = () => { // how far down the article the bottom of the screen has got, 0 to 1
    const box = $("#rscroll"), body = $("#rbody"); if (!body.offsetHeight) return 0;
    return Math.min(1, Math.max(0, (box.scrollTop + box.clientHeight - body.offsetTop) / body.offsetHeight));
  };
  const fresh = id => ({ id, at: new Date().toISOString(), hour: new Date().getHours(), ms: 0, pct: 0, last: Date.now(), touch: Date.now() });
  function tick() {
    if (!s) return; const now = Date.now();
    if (document.visibilityState === "visible" && now - s.touch < IDLE) s.ms += Math.min(now - s.last, 15000);
    s.last = now; set(SESSION, s);
  }
  const wrap = x => ({ id: x.id, o: { at: x.at, hour: x.hour, backAt: new Date(x.last).toISOString(), awayMin: Math.round(x.ms / 600) / 100, pct: Math.round(x.pct * 100), in: "reader" } });
  function finish() {
    tick(); const x = s; s = null; set(SESSION, null);
    return x && x.ms >= 8000 ? wrap(x) : null; // under 8 seconds is a mis-tap
  }
  function moved() {
    if (!cur || !s) return; const p = seen(), box = $("#rscroll");
    s.touch = Date.now(); s.pct = Math.max(s.pct, p);
    const left = Math.ceil((1 - p) * (cur.words || 0) / 230);
    $("#rbar").style.width = `${p * 100}%`; $("#rleft").textContent = left > 0 ? `${left} min left` : "";
    const places = get(PLACE) || {}; places[cur.id] = box.scrollTop / Math.max(1, box.scrollHeight); set(PLACE, places);
  }

  async function open(a, { end, onDone }) {
    const { rec, pics } = await Saved.read(a.id), body = $("#rbody");
    cur = { id: a.id, words: rec.words }; done = onDone;
    body.innerHTML = Extract.clean(rec.html);
    body.querySelectorAll("img[data-pic]").forEach(img => {
      const n = +img.dataset.pic, p = rec.pics[n], file = pics[n];
      if (p?.blank) return img.remove();
      if (!p || !file) { // say so where the picture belongs
        const box = document.createElement("p"), link = document.createElement("a");
        box.setAttribute("data-gap", "picture"); link.textContent = `Picture not saved${img.alt ? `: ${img.alt}` : ""}. Open it when you're online.`;
        link.href = /^https?:/.test(rec.links[n]) ? rec.links[n] : rec.url; box.append(link); return img.replaceWith(box);
      }
      const src = URL.createObjectURL(new Blob([file.data], { type: file.type })); blobs.push(src);
      if (p.w && p.h) { img.width = p.w; img.height = p.h; }
      img.classList.toggle("dark", !!p.dark); img.classList.toggle("small", p.w > 0 && p.w <= 64 && p.h <= 64);
      img.decoding = "async"; img.src = src;
    });
    body.querySelectorAll("table").forEach(t => { const d = document.createElement("div"); d.className = "wide"; t.replaceWith(d); d.append(t); });
    body.querySelectorAll("a[href]").forEach(l => { l.target = "_blank"; l.rel = "noopener noreferrer"; });
    $("#rtitle").textContent = a.title; $("#rsrc").textContent = `${a.source || ""}${a.minutes ? ` · ${a.minutes} min` : ""}`;
    $("#rorig").href = rec.url; $("#rend").innerHTML = end;
    $("#reader").hidden = false; document.body.classList.add("reading");
    const box = $("#rscroll"); box.scrollTop = ((get(PLACE) || {})[a.id] || 0) * box.scrollHeight;
    s = fresh(a.id); moved(); clearInterval(timer); timer = setInterval(tick, 5000);
  }
  function close() {
    if (!cur) return; const id = cur.id, x = finish();
    clearInterval(timer); cur = null; blobs.forEach(URL.revokeObjectURL); blobs = [];
    if (x?.o.pct >= 95) { const places = get(PLACE) || {}; delete places[id]; set(PLACE, places); } // finished: next time starts at the top
    $("#reader").hidden = true; $("#rbody").innerHTML = ""; $("#rend").innerHTML = ""; document.body.classList.remove("reading");
    done(x, id);
  }
  function wire(onDone) {
    done = onDone; const box = $("#rscroll");
    box.addEventListener("scroll", moved, { passive: true });
    box.addEventListener("touchstart", () => { if (s) s.touch = Date.now(); }, { passive: true });
    $("#rbody").addEventListener("click", e => {
      const img = e.target.closest("img"), jump = e.target.closest("[data-jump]");
      if (img && !img.classList.contains("small")) { e.preventDefault(); return Zoom.open(img); }
      if (jump) { e.preventDefault(); [...$("#rbody").querySelectorAll("[data-id]")].find(x => x.dataset.id === jump.dataset.jump)?.scrollIntoView(); }
    });
    document.addEventListener("visibilitychange", () => {
      if (!s) return;
      if (document.visibilityState === "hidden") { // count up to now, then stop the clock
        const now = Date.now(); if (now - s.touch < IDLE) s.ms += Math.min(now - s.last, 15000); s.last = now; return set(SESSION, s);
      }
      if (Date.now() - s.last > NAP) { const x = finish(); s = fresh(cur.id); if (x) done(x, null); } // a long break is a new sitting
      s.last = s.touch = Date.now();
    });
    const left = get(SESSION); set(SESSION, null); // the phone closed the app mid-article last time
    if (left && left.ms >= 8000) done(wrap(left), null);
  }
  return { open, close, wire, isOpen: () => !!cur, progress: id => cur?.id === id && s ? Math.round(s.pct * 100) : 0 };
})();
