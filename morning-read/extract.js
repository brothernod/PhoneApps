"use strict";
/* Morning Read: turns a fetched web page into an article that reads well on a phone.
   Keeps the text, code, tables and every picture. Drops menus, ads and scripts.
   Whatever the text extractor throws away by mistake (pictures, mostly, but also code and headings) is put
   back where it was, and anything that can't be kept (a video, a chart drawn by a script) leaves a note in
   its place, so nothing goes missing quietly. */
const Extract = (() => {
  const LAZY_SETS = ["data-srcset", "data-lazy-srcset"];
  const LAZY_SRCS = ["data-src", "data-lazy-src", "data-original", "data-orig-src", "data-full-src", "data-image-src", "data-hi-res-src"];
  const PICTURE_FILE = /\.(png|jpe?g|webp|gif|svg|avif)(\?|#|$)/i;
  const BLANK = /(^|[/_-])(blank|placeholder|spacer|transparent|pixel|1x1|loading|lazy)[\w-]*\.(gif|png|svg|webp)/i;
  const FURNITURE = "nav,footer,aside,form,button,[role=navigation],[role=contentinfo],[role=complementary],[role=search]";
  const NOT_CONTENT = /(^|[\s_\-/.])(avatar|gravatar|headshot|byline|logo|icons?|emoji|badge|sprite|spinner|tracking|pixel)([\s_\-/.\d]|$)/i;
  const VIDEO_HOST = /(^|\.)(youtube(-nocookie)?\.com|youtu\.be|vimeo\.com|loom\.com|wistia\.(com|net)|ted\.com)$/i;
  const AD_BOX = /(^|[\s_-])(ad(?!-hoc)|ads|adslot|adunit|adsense|adsbygoogle|advert\w*|sponsored)([\s_-]|$)/i;
  const AD_HOST = /(googletagmanager|doubleclick|googlesyndication|google\.com\/recaptcha|hsforms|hubspot|mailchimp|list-manage|disqus|facebook\.com\/plugins|\/subscribe|substack\.com\/embed)/i;
  const TEXT = "p,h1,h2,h3,h4,h5,h6,li,pre,blockquote,table,td,dd,dt";
  // Class names of boxes that sit inside an article without being part of it.
  const BOX = "widgets?|related|recommend\\w*|share|sharing|social|newsletter|subscribe|sign-?up|cta|promo\\w*|banner|toc|breadcrumbs?|tags?|comments?|cookie\\w*|popup|modal|sidebar|pagination|menu|teaser|cards?|sponsor\\w*";
  const ASIDE = new RegExp(`(^|[\\s_-])(${BOX})([\\s_-]|$)`, "i");
  const ABOUT_AUTHOR = /(^|[\s_-])(authors?|byline|bio|avatar|profile)([\s_-]|$)/i;
  const CODE_BOX = /code|mono|terminal|console|snippet|whitespace-pre/i;
  const WIDGET = /(^|[\s_-])widgets?([\s_-]|$)/i;
  const SHAPES = "path,rect,circle,ellipse,line,polyline,polygon";

  // What's left in the article after cleaning. No scripts, styles, forms or frames, and pictures carry
  // only a number: the reader fills them in from this phone's own copies.
  const CLEAN = {
    ALLOWED_TAGS: ["p", "br", "hr", "h1", "h2", "h3", "h4", "h5", "h6", "ul", "ol", "li", "dl", "dt", "dd", "blockquote", "pre", "code", "kbd", "samp", "var",
      "em", "strong", "b", "i", "u", "s", "del", "ins", "mark", "small", "sub", "sup", "abbr", "cite", "q", "time", "a", "figure", "figcaption", "img",
      "table", "caption", "thead", "tbody", "tfoot", "tr", "th", "td", "colgroup", "col", "div", "span", "section", "details", "summary"],
    ALLOWED_ATTR: ["href", "title", "alt", "colspan", "rowspan", "start", "reversed", "lang", "dir", "datetime", "scope", "open",
      "data-pic", "data-gap", "data-id", "data-jump"],
    ALLOW_DATA_ATTR: false, ALLOW_ARIA_ATTR: false,
    ALLOWED_URI_REGEXP: /^(?:https?:|mailto:)/i,
    ADD_URI_SAFE_ATTR: ["colspan", "rowspan", "start", "reversed", "lang", "dir", "datetime", "scope", "open", "data-pic", "data-gap", "data-id", "data-jump"],
  };
  const clean = html => DOMPurify.sanitize(html, CLEAN);

  const px = v => { const n = /^\s*([\d.]+)(px)?\s*$/.exec(v || ""); return n ? +n[1] : 0; };
  const count = text => (text.match(/\S+/g) || []).length;

  function decode(bytes, type) {
    const head = new TextDecoder("latin1").decode(bytes.slice(0, 3000));
    const name = (/charset=["']?([\w-]+)/i.exec(type || "") || /<meta[^>]+charset=["']?([\w-]+)/i.exec(head) || [])[1] || "utf-8";
    try { return new TextDecoder(name).decode(bytes); } catch (e) { return new TextDecoder().decode(bytes); }
  }

  // "small.png 640w, big.png 1920w": the sharpest one that isn't a giant original, so a diagram can be zoomed into
  function fromSet(set) {
    const list = [], s = set || ""; let i = 0;
    while (i < s.length) {
      while (i < s.length && /[\s,]/.test(s[i])) i++;
      let j = i; while (j < s.length && !/\s/.test(s[j])) j++;
      if (j === i) break;
      let url = s.slice(i, j), size = 1000;
      if (url.endsWith(",")) { url = url.replace(/,+$/, ""); i = j; }
      else {
        let k = j; while (k < s.length && s[k] !== ",") k++;
        const d = /([\d.]+)([wx])/.exec(s.slice(j, k)); if (d) size = d[2] === "x" ? d[1] * 1000 : +d[1];
        i = k + 1;
      }
      list.push({ url, size });
    }
    const fit = list.filter(c => c.size <= 2200).sort((a, b) => b.size - a.size)[0];
    return (fit || list.sort((a, b) => a.size - b.size)[0] || {}).url;
  }

  // Every address worth trying for one picture, best first. Lazy-loaded pictures keep the real one in data-*.
  function addresses(img, abs) {
    const real = u => u && !BLANK.test(u) && !(u.startsWith("data:") && u.length < 1000) ? abs(u) : "";
    const link = img.closest("a[href]")?.getAttribute("href");
    const own = img.closest("picture");
    return [...new Set([
      link && PICTURE_FILE.test(link) ? real(link) : "",
      ...LAZY_SETS.map(a => real(fromSet(img.getAttribute(a)))),
      ...LAZY_SRCS.map(a => real(img.getAttribute(a))),
      real(fromSet(img.getAttribute("srcset"))),
      real(img.getAttribute("src")),
      ...(own ? [...own.querySelectorAll("source")].map(s => real(fromSet(s.getAttribute("srcset") || s.getAttribute("data-srcset")))) : []),
    ].filter(Boolean))];
  }

  function looksLikeContent(el) {
    if (el.closest(FURNITURE)) return false;
    const w = px(el.getAttribute("width")), h = px(el.getAttribute("height"));
    if ((w && w < 80) || (h && h < 40)) return false;
    const file = (el.getAttribute("src") || "").split(/[?#]/)[0].split("/").pop();
    return !NOT_CONTENT.test(`${el.getAttribute("class") || ""} ${el.id} ${file}`);
  }

  // ---------- drawings made of SVG inside the page ----------
  function svgSize(svg) {
    const box = (svg.getAttribute("viewBox") || "").trim().split(/[\s,]+/).map(Number);
    return [px(svg.getAttribute("width")) || box[2] || 0, px(svg.getAttribute("height")) || box[3] || 0];
  }
  function isDrawing(svg) {
    const [w, h] = svgSize(svg), shapes = svg.querySelectorAll(SHAPES).length, words = svg.querySelectorAll("text,foreignObject").length;
    return Math.max(w, h) > 64 && !px(svg.getAttribute("width")) ? words > 0 || shapes > 3 : Math.max(w, h) > 64;
  }
  // Once it stands alone, a drawing loses any colours that came from the site's stylesheet, and everything
  // turns black on black. Those parts get plain dark-on-light instead.
  function standalone(svg, vars) {
    const c = svg.cloneNode(true), [w, h] = svgSize(svg), styled = !!c.querySelector("style");
    const plain = { text: "#111", tspan: "#111" };
    const fill = v => v && v.replace(/var\(\s*(--[\w-]+)\s*(?:,\s*((?:[^()]|\([^()]*\))*))?\)/g, (m, name, other) => vars.get(name) || other || "\0");
    c.setAttribute("xmlns", "http://www.w3.org/2000/svg");
    if (w && h) { if (!c.getAttribute("viewBox")) c.setAttribute("viewBox", `0 0 ${w} ${h}`); c.setAttribute("width", w); c.setAttribute("height", h); }
    if (!c.getAttribute("font-family")) c.setAttribute("font-family", "-apple-system, system-ui, sans-serif");
    c.setAttribute("color", "#111");
    c.querySelectorAll("script").forEach(s => s.remove());
    c.querySelectorAll("style").forEach(s => { s.textContent = fill(s.textContent).replace(/[\w-]+\s*:[^;{}]*\0[^;{}]*;?/g, ""); });
    [c, ...c.querySelectorAll("*")].forEach(e => {
      const tag = e.localName, dark = tag in plain;
      ["fill", "stroke"].forEach(a => {
        const v = fill(e.getAttribute(a)); if (v == null) return;
        e.setAttribute(a, v.includes("\0") ? (a === "stroke" ? "#555" : dark ? "#111" : "#f1f1f1") : v);
      });
      if (e.hasAttribute("style")) e.setAttribute("style", fill(e.getAttribute("style")).split(";").map(d =>
        !d.includes("\0") ? d : /^\s*stroke\s*:/.test(d) ? "stroke:#555" : /^\s*fill\s*:/.test(d) ? `fill:${dark ? "#111" : "#f1f1f1"}` : "").join(";"));
      if (styled || !e.matches(SHAPES) || !e.closest("[class]")) return;
      const says = p => { for (let n = e; n && n !== c.parentNode; n = n.parentElement) if (n.hasAttribute(p) || new RegExp(`(^|;)\\s*${p}\\s*:`).test(n.getAttribute("style") || "")) return true; return false; };
      if (says("fill") || says("stroke")) return;
      e.setAttribute("fill", /^(path|line|polyline)$/.test(tag) ? "none" : "#f1f1f1"); e.setAttribute("stroke", "#555");
    });
    return new XMLSerializer().serializeToString(c);
  }

  // ---------- charts made of plain boxes ----------
  // Some sites draw a bar chart with empty boxes and inline widths. Their text alone would say little, so the
  // whole thing is kept as a picture (reader.js lays it out). Only harmless layout and colour rules survive.
  const LAYOUT = /^(display|flex(-\w+)?|grid(-[\w-]+)?|gap|(row|column)-gap|align-(items|self|content)|justify-(content|items|self)|(min-|max-)?(width|height)|margin(-\w+)?|padding(-\w+)?|background(-color)?|color|border(-[\w-]+)?|border-radius|font-(size|weight|style)|text-(align|transform)|line-height|letter-spacing|white-space|opacity|overflow(-[xy])?)$/i;
  const isBar = e => !e.childElementCount && !e.textContent.trim() && /(^|;)\s*(width\s*:\s*[\d.]+%|height\s*:\s*[\d.]+%)/.test(e.getAttribute("style") || "");
  function charts(all, zone) {
    const found = new Set();
    all("div[style],span[style],i[style]").filter(isBar).forEach(bar => {
      let best = null;
      for (let n = bar.parentElement; n && n !== zone(bar) && n.localName !== "body" && count(n.textContent) <= 220; n = n.parentElement)
        if (![...n.querySelectorAll("p,li")].some(p => count(p.textContent) > 45) && !n.querySelector("img,pre,iframe,video") && [...n.querySelectorAll("*")].filter(isBar).length > 1 && count(n.textContent) > 2) best = n;
      if (best) found.add(best);
    });
    return [...found].filter(c => ![...found].some(o => o !== c && o.contains(c)));
  }
  function boxes(el, vars) {
    const c = el.cloneNode(true); c.querySelectorAll("script,style,svg,button").forEach(e => e.remove());
    [c, ...c.querySelectorAll("*")].forEach(e => {
      const bar = isBar(e), rules = [];
      (e.getAttribute("style") || "").split(";").forEach(r => {
        const [, name, raw] = /^\s*([\w-]+)\s*:\s*(.+?)\s*(?:!important)?\s*$/.exec(r) || []; if (!name || !LAYOUT.test(name) || /url|expression|[<>\\]/i.test(raw)) return;
        const lost = name === "color" ? "#111" : /^background/.test(name) ? (bar ? "#334155" : "transparent") : /^border/.test(name) ? "#bbb" : "";
        const value = raw.replace(/var\(\s*(--[\w-]+)\s*(?:,\s*((?:[^()]|\([^()]*\))*))?\)/g, (m, v, other) => vars.get(v) || other || lost);
        if (value.trim() && !/var\(/.test(value)) rules.push(`${name}:${value}`);
      });
      if (bar && !rules.some(r => /^background/.test(r))) rules.push("background:#334155");
      if (bar && !rules.some(r => /^(min-)?height/.test(r))) rules.push("height:14px");
      [...e.attributes].forEach(a => { if (!/^(col|row)span$/.test(a.name)) e.removeAttribute(a.name); });
      if (rules.length) e.setAttribute("style", rules.join(";"));
    });
    return DOMPurify.sanitize(c.outerHTML, { ALLOWED_TAGS: CLEAN.ALLOWED_TAGS.filter(t => !/^(img|a)$/.test(t)), ALLOWED_ATTR: ["style", "colspan", "rowspan"], ALLOW_DATA_ATTR: false, ALLOW_ARIA_ATTR: false });
  }

  // ---------- the whole page ----------
  function run({ bytes, type, url }) {
    const doc = new DOMParser().parseFromString(decode(bytes, type), "text/html");
    const base = doc.querySelector("base[href]");
    let root = url; try { root = new URL(base?.getAttribute("href") || url, url).href; } catch (e) {}
    base?.remove();
    const abs = u => {
      if (!u?.trim()) return "";
      if (/^data:image\//i.test(u)) return u;
      try { const x = new URL(u.trim(), root); return /^https?:$/.test(x.protocol) ? x.href : ""; } catch (e) { return ""; }
    };
    const all = sel => [...doc.body.querySelectorAll(sel)];
    const vars = new Map();
    doc.querySelectorAll("style").forEach(s => { for (const m of s.textContent.matchAll(/(--[\w-]+)\s*:\s*([^;}]+)/g)) if (!vars.has(m[1])) vars.set(m[1], m[2].trim()); });

    all("div,section,aside,ins,figure").forEach(e => { if (AD_BOX.test(`${e.getAttribute("class") || ""} ${e.id}`) && count(e.textContent) < 60) e.remove(); });
    all("div,section,aside").forEach(e => { if (WIDGET.test(`${e.getAttribute("class") || ""} ${e.id}`) && count(e.textContent) < 150 && !e.querySelector("pre")) e.remove(); });
    all("h1 a,h2 a,h3 a,h4 a,h5 a,h6 a").forEach(a => { if (/^[\s#¶§🔗]*$/u.test(a.textContent) && !a.querySelector("img")) a.remove(); });

    all("a[href]").forEach(a => { const h = a.getAttribute("href"), to = /^mailto:/i.test(h) ? h : h.startsWith("#") ? url.split("#")[0] + h : abs(h); to ? a.setAttribute("href", to) : a.removeAttribute("href"); });

    // pictures that only show up for browsers without scripts
    all("noscript").forEach(n => {
      const img = n.querySelector("img"), before = n.previousElementSibling;
      if (img) {
        const holder = before && (before.matches("img") ? before : before.querySelectorAll("img").length === 1 ? before.querySelector("img") : null);
        if (holder && !addresses(holder, abs).length) holder.replaceWith(img); else if (!holder) n.before(img);
      }
      n.remove();
    });

    const items = new Map(), borrowing = []; // element -> { pic } or { gap }
    const zone = el => el.closest("article,main,[role=main]");
    charts(all, zone).forEach(el => {
      const img = doc.createElement("img"), alt = `Chart: ${el.textContent.trim().replace(/\s+/g, " ").slice(0, 300)}`;
      img.setAttribute("src", "https://drawing.invalid/"); img.setAttribute("alt", alt);
      const keep = !el.closest(FURNITURE), html = boxes(el, vars);
      el.replaceWith(img); items.set(img, { pic: { html, alt }, keep });
    });
    all("svg").forEach(svg => {
      if (svg.parentElement.closest("svg")) return;
      if (!isDrawing(svg)) return svg.remove();
      const img = doc.createElement("img"), name = svg.getAttribute("aria-label") || svg.querySelector("title")?.textContent || "";
      img.setAttribute("src", "https://drawing.invalid/"); img.setAttribute("alt", name.trim());
      const keep = !svg.closest(FURNITURE), markup = standalone(svg, vars);
      const borrows = [...svg.querySelectorAll("image")].some(i => !/^data:/.test(i.getAttribute("href") || i.getAttribute("xlink:href") || ""));
      svg.replaceWith(img); items.set(img, { pic: { svg: markup, alt: name.trim() }, keep });
      if (borrows) borrowing.push(img); // it pulls in other files, which a saved drawing can't do
    });
    all("img").forEach(img => {
      if (items.has(img)) return;
      const urls = addresses(img, abs), keep = looksLikeContent(img), alt = (img.getAttribute("alt") || "").trim();
      if (!urls.length) return img.remove();
      [...img.attributes].forEach(a => { if (!["width", "height", "alt"].includes(a.name)) img.removeAttribute(a.name); });
      img.setAttribute("src", urls[0]);
      img.closest("picture")?.replaceWith(img);
      const link = img.closest("a"); if (link && !link.textContent.trim() && link.querySelectorAll("img").length === 1) link.replaceWith(img);
      items.set(img, { pic: { urls, alt }, keep });
    });

    // things only a live page can show
    const note = (el, gap, link, stay) => {
      const p = doc.createElement("p"), a = doc.createElement("a");
      p.setAttribute("data-gap", gap); a.setAttribute("href", link || url);
      a.textContent = { video: "Video", interactive: "Interactive piece", drawing: "Diagram the site draws as you visit" }[gap] + ", not saved. Open it when you're online.";
      p.append(a);
      const keep = !el.closest(FURNITURE);
      stay ? el.before(p) : el.replaceWith(p); items.set(p, { gap, keep });
    };
    borrowing.forEach(img => note(img, "drawing", "", true));
    all("video,lite-youtube,canvas,iframe,object,embed").forEach(el => {
      if (el.parentElement.closest("video,object")) return;
      const src = abs(el.getAttribute("src") || el.getAttribute("data-src") || el.getAttribute("data") || el.querySelector("source")?.getAttribute("src") || "");
      const host = src.startsWith("http") ? new URL(src).hostname : "";
      if (el.matches("lite-youtube")) return note(el, "video", `https://youtu.be/${el.getAttribute("videoid") || ""}`);
      if (el.matches("video")) {
        const poster = abs(el.getAttribute("poster") || "");
        if (poster) { const img = doc.createElement("img"); img.setAttribute("src", poster); el.before(img); items.set(img, { pic: { urls: [poster], alt: "" }, keep: !el.closest(FURNITURE) }); }
        return note(el, "video", src);
      }
      if (el.matches("canvas")) return note(el, "drawing");
      const inner = el.getAttribute("srcdoc") || ""; // a frame that carries its page inside, like an embedded document
      if (!src && inner.length > 40) return note(el, "interactive", abs((/src=["']?(https?:[^"'\s>]+)/i.exec(inner) || [])[1] || ""));
      if (!src || AD_HOST.test(src) || px(el.getAttribute("width")) === 1 || el.getAttribute("height") === "0") return el.remove();
      note(el, VIDEO_HOST.test(host) ? "video" : "interactive", src);
    });
    all("pre.mermaid,div.mermaid,code.language-mermaid").forEach(el => { if (!el.querySelector("img")) note(el.closest("pre") || el, "drawing", "", true); });

    // a lost picture comes back with its caption
    const captionOf = el => {
      const fig = el.closest("figure") || el.parentElement, cap = fig?.querySelector("figcaption,[class*=caption i]");
      return cap && !cap.contains(el) && [...fig.querySelectorAll("img")].pop() === el && count(cap.textContent) < 120 ? cap.textContent.trim() : "";
    };

    // code laid out in plain boxes becomes a real code block, or its lines would run together
    const hasWords = e => [...e.childNodes].some(n => n.nodeType === 3 && count(n.data) > 2);
    all("div,section").filter(hasWords).forEach(e => {
      if (!/\n\s*\S/.test(e.textContent.trim()) || !CODE_BOX.test(e.getAttribute("class") || "") || e.closest("pre") || e.querySelector("pre,p,img,table")) return;
      const pre = doc.createElement("pre"); pre.append(...e.childNodes); e.replaceWith(pre);
    });

    // number everything in page order, so what gets lost can be put back in the right spot
    const loose = new Set(all("div,section").filter(hasWords)); // text sitting straight in a box
    const marked = all(`${TEXT},img,[data-gap],div,section`).filter(e => !e.matches("div,section") || loose.has(e));
    marked.forEach((el, i) => el.setAttribute("data-mr", i));
    const isText = el => !el.matches("img,[data-gap]");
    const what = marked.map(el => items.get(el) || null);
    const page0 = doc.cloneNode(true), copies = [...page0.querySelectorAll("[data-mr]")], captions = marked.map((el, i) => what[i]?.pic ? captionOf(el) : "");
    const zones = copies.map(zone), squash = t => t.replace(/\s+/g, "");
    // is it in a side box? A box holding most of the article is just its wrapper, whatever it's called
    const sizes = new Map(), size = n => { if (!sizes.has(n)) sizes.set(n, count(n.textContent)); return sizes.get(n); };
    const boxed = (el, names) => {
      const top = zone(el) || page0.body;
      for (let n = el, k = 0; n && n !== top && k < 8; n = n.parentElement, k++) if (names.test(`${n.getAttribute("class") || ""} ${/^h\d$/.test(n.localName) ? "" : n.id}`) && size(n) < size(top) * .6) return true;
      return false;
    };

    const got = new Readability(doc, { charThreshold: 300 }).parse();
    if (!got || count(got.textContent || "") < 60) throw { code: "empty" };
    const out = new DOMParser().parseFromString(got.content, "text/html").body;
    const at = i => out.querySelector(`[data-mr="${i}"]`);
    const here = [...out.querySelectorAll("[data-mr]")].filter(isText).map(e => +e.dataset.mr).sort((x, y) => x - y);
    const first = here[0], last = here[here.length - 1];
    const quiet = out.ownerDocument; // pictures in this copy don't start loading
    let text = squash(out.textContent); const kept = i => !!at(i) || text.includes(squash(copies[i].textContent).slice(0, 200));

    // text worth putting back: in the article, not in a side box, not just a pile of links
    const belongs = i => {
      const el = copies[i], n = count(el.textContent); if (!isText(el) || i < first || i > last || zones[i] !== zones[first] || kept(i)) return false;
      if (el.closest(FURNITURE) || el.matches("h1,td") || boxed(el, ASIDE) || boxed(el, ABOUT_AUTHOR) || n < (el.matches("pre,h2,h3,h4,h5,h6") ? 1 : 4)) return false;
      const linked = [...el.querySelectorAll("a")].reduce((sum, a) => sum + count(a.textContent), 0); if (linked > n * .6 && !el.matches("h2,h3,h4,h5,h6")) return false;
      if (el.querySelector("[data-mr]") && [...el.querySelectorAll("[data-mr]")].some(c => isText(c) && kept(+c.dataset.mr))) return false; // part of it is here already
      if (!el.matches("h2,h3,h4,h5,h6")) return true;
      let j = i + 1; while (j < copies.length && !isText(copies[j])) j++; // a heading only if what it introduces is here
      return j <= last && (kept(j) || belongs(j));
    };
    const present = here.map(i => ({ i, el: at(i) })); let putBack = 0;
    const nearest = i => { let k = present.length - 1; while (k >= 0 && present[k].i > i) k--; return k; };
    const container = el => { while (el.parentElement !== out && el.parentElement.matches("p,li,ul,ol,dl,table,thead,tbody,tr,td,th,pre,blockquote,figure,a,span,h1,h2,h3,h4,h5,h6")) el = el.parentElement; return el; };
    const insert = (i, el, sameList) => {
      const k = nearest(i), near = present[k];
      if (!near) container(at(first)).before(el); else (near.back || sameList && near.el.matches("li") ? near.el : container(near.el)).after(el);
      present.splice(k + 1, 0, { i, el, back: true }); text = squash(out.textContent); putBack++;
    };
    copies.forEach((src, i) => {
      const x = what[i]; if (at(i) || !here.length) return;
      if (!x) {
        if (!belongs(i)) return;
        let el = quiet.importNode(src, true);
        if (loose.has(marked[i])) { const p = quiet.createElement("p"); p.append(...el.childNodes); p.setAttribute("data-mr", i); el = p; }
        return insert(i, el, src.matches("li") && src.parentElement === copies[present[nearest(i)]?.i]?.parentElement);
      }
      if (!x.keep || boxed(src, ABOUT_AUTHOR)) return;
      if (i > last) { // a picture that closes the article: only if it comes right after the last text, in the same place
        let b = i - 1; while (b >= 0 && !isText(copies[b])) b--;
        if (b !== last || !(copies[b].parentElement.contains(src) || (zones[b] && zones[b] === zones[i]))) return;
      } else if (i < first && !(zones[i] && zones[i] === zones[first])) return;
      let el = quiet.importNode(src, true);
      if (x.pic) {
        const fig = quiet.createElement("figure"); fig.append(el); el = fig;
        if (captions[i] && !text.includes(squash(captions[i]))) { const c = quiet.createElement("figcaption"); c.textContent = captions[i]; fig.append(c); }
      }
      insert(i, el);
    });

    // did the text come through too? Compare with the paragraphs around it on the real page
    let there = 0, came = 0; const now = text, around = copies[last]?.parentElement?.parentElement;
    if (zones[first]) copies.forEach((el, i) => {
      if (zones[i] !== zones[first] || i < first || (i > last && !around.contains(el)) || !el.matches("p") || el.closest(FURNITURE) || boxed(el, ASIDE)) return;
      const n = count(el.textContent); if (n < 12) return;
      there += n; if (now.includes(squash(el.textContent).slice(0, 200))) came += n;
    });

    const pics = [], known = new Map();
    out.querySelectorAll("img").forEach(img => {
      const pic = what[img.dataset.mr]?.pic; if (!pic || boxed(copies[img.dataset.mr], ABOUT_AUTHOR)) return img.remove();
      const key = pic.svg || pic.html || pic.urls[0]; if (!known.has(key)) known.set(key, pics.push(pic) - 1);
      const n = quiet.createElement("img"); n.setAttribute("data-pic", known.get(key)); n.setAttribute("alt", pic.alt); img.replaceWith(n);
    });
    const page = root.split("#")[0];
    out.querySelectorAll("[id]").forEach(e => e.setAttribute("data-id", e.id));
    out.querySelectorAll("a[href]").forEach(a => {
      const [to, hash] = a.getAttribute("href").split("#");
      if (!hash || (to !== page && to !== url.split("#")[0])) return;
      let name = hash; try { name = decodeURIComponent(hash); } catch (e) {}
      a.setAttribute("data-jump", name); a.removeAttribute("href");
    });
    return { html: clean(out.innerHTML), pics, gaps: out.querySelectorAll("[data-gap]").length, putBack, words: count(out.textContent), share: there > 150 ? came / there : 1 };
  }
  return { run, clean, fromSet };
})();
