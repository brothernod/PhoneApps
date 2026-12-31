// Stand-ins for the real sites: my own filler text, but each page is built the way that site builds its pages
// (how it lazy-loads pictures, where the ads sit), with the number of pictures I counted on the real one.
const fs = require('fs'), path = require('path');
const pic = n => fs.readFileSync(path.join(__dirname, 'pics', n));
const W = 'the team moved each request through a small new service and measured what changed, because guessing had cost them weeks, and every step had to be easy to undo'.split(' ');
let seed = 7; const rnd = n => (seed = (seed * 48271) % 2147483647) % n;
const para = (n = 60) => { let s = []; for (let i = 0; i < n; i++) s.push(W[rnd(W.length)]); return `<p>${s.join(' ').replace(/^./, c => c.toUpperCase())}, and that was enough.</p>`; };
const text = (words) => Array.from({ length: Math.max(3, Math.round(words / 64)) }, () => para());
const AD = '<div class="ad-slot"><ins class="adsbygoogle" data-ad-slot="1"></ins><a href="https://ads.example/x"><img src="https://ads.example/banner.png" width="728" height="90" alt="ADVERT buy now"></a></div>';
const page = (title, body, { head = '', mid = '', after = '' } = {}) => `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>${title}</title><meta property="og:title" content="${title}">${head}<script>document.write("SCRIPT RAN")</script></head>
<body><header class="site-header"><a href="/"><img src="/logo.svg" class="logo" width="120" height="30" alt="Site logo"></a><nav><ul><li><a href="/a">MENU Products</a></li><li><a href="/b">Pricing</a></li></ul></nav></header>
${AD}<main><article class="post"><h1>${title}</h1><div class="author-box"><img class="avatar" src="/me.jpg" width="48" height="48" alt="author">By Someone</div>${mid}${body}</article></main>
<aside class="sidebar"><h3>SIDEBAR Popular</h3><img src="/side.png" width="300" height="250"><p>Subscribe to our newsletter</p></aside>${after}
<section class="related-posts"><h2>RELATED reading</h2><a href="/r"><img src="/related.png" width="400" height="300" alt="related"></a></section>
<footer><p>FOOTER copyright</p></footer><script src="/track.js"></script></body></html>`;
const weave = (ps, inserts) => { const out = [], step = ps.length / (inserts.length + 1); let k = 0; ps.forEach((p, i) => { if (i % 5 === 0 && i) out.push(`<h2 id="part-${i}">Part ${i} <a class="anchor" href="#part-${i}">#</a></h2>`); out.push(p); while (k < inserts.length && i + 1 >= step * (k + 1)) out.push(inserts[k++]); }); return out.join('\n') + inserts.slice(k).join('\n'); };

const files = new Map(), pages = new Map(), blocked = new Set();
const img = (u, f, type = 'image/png') => files.set(new URL(u).href, { body: typeof f === 'string' ? pic(f) : f, type });
const add = (a, body, opt) => pages.set(a.url, page(a.title, body, opt));

function build(articles) {
  for (const a of articles) {
    const words = a.minutes * 230, has = s => a.url.includes(s);
    if (has('migrating-api-to-rust') || has('redesigning-source-control')) {
      const n = has('rust') ? 16 : 6;
      const figs = Array.from({ length: n }, (_, i) => {
        const u = `https://assets.claude.com/${a.id}-${i + 1}.png`, nx = w => `/_next/image?url=${encodeURIComponent(u)}&w=${w}&q=75`;
        [640, 1200, 1920, 3840].forEach(w => img(`https://www.anthropic.com${nx(w)}`.replace('www.anthropic.com', new URL(a.url).host), `d${i + 1}.png`));
        // class names like these are what the text extractor mistakes for page furniture
        return `<div class="${i % 3 === 0 ? 'media extra-wide' : i % 3 === 1 ? 'related-media' : 'media'}"><figure><img alt="Figure ${i + 1}" loading="lazy" width="1920" height="960" src="data:image/gif;base64,R0lGODlhAQABAAAAACH5BAEKAAEALAAAAAABAAEAAAICTAEAOw==" data-src="${nx(1920)}" srcset="${nx(640)} 640w, ${nx(1200)} 1200w, ${nx(1920)} 1920w, ${nx(3840)} 3840w"><figcaption>Figure ${i + 1}. What the picture shows.</figcaption></figure></div>`;
      });
      add(a, weave(text(words), figs) + '<pre><code>{\n  "diff": "none",\n  "status": 200\n}</code></pre>');
    } else if (has('databricks')) {
      const figs = [1, 2, 3, 4].map(i => { const s = `/sites/default/files/inline-images/Blog-Inline-1200x537-${i}-2x_0.png`; img('https://www.databricks.com' + s, `d${i}.png`); return `<p><img src="${s}" alt="Chart ${i}" width="1200" height="537"></p>`; });
      add(a, weave(text(words), figs));
    } else if (has('large-json-payloads')) {
      const u = 'https://imgopt.infoq.com/fit-in/3000x4000/filters:quality(85)/filters:no_upscale()/articles/large-json/en/resources/271figure-1-1797332954246.jpg'; img(u, 'd1.png');
      add(a, weave(text(words), [`<p class="image-center"><img alt="Figure 1" src="${u}" style="width:100%"></p>`, '<pre><code class="language-java">CompletableFuture.supplyAsync(\n    () -&gt; parse(payload),   // one per item\n    executor);</code></pre>', '<table><thead><tr><th>Metric</th><th>Before</th><th>After</th></tr></thead><tbody><tr><td>p99</td><td>4.1 s</td><td>380 ms</td></tr><tr><td>GC pause</td><td>900 ms</td><td>40 ms</td></tr></tbody></table>', AD]));
    } else if (has('code-mode') || has('engineering-standards')) {
      const figs = Array.from({ length: has('code-mode') ? 1 : 2 }, (_, i) => { const s = `/_image?href=https%3A%2F%2Fblog.cloudflare.com%2Fmedia%2F${a.id}-${i}.png&w=1600&f=webp`; img('https://blog.cloudflare.com' + s, `d${i + 1}.png`); return `<figure class="kg-card"><img src="${s.replace(/&/g, '&amp;')}" alt="" width="1999" height="1000"></figure>`; });
      add(a, weave(text(words), [...figs, '<pre class="shiki"><code><span class="line"><span>const tools = await mcp.list();</span></span>\n<span class="line"><span>run(tools);</span></span></code></pre>']));
    } else if (has('owning-the-story')) {
      img('https://martinfowler.com/articles/never-send-slides/index/Ineffective%20slide.jpg', 'photo.jpg', 'image/jpeg');
      add(a, weave(text(words), ['<div class="figure"><img src="index/Ineffective slide.jpg"><p class="photoCaption">Figure 1: a slide with too many words</p></div>', '<div class="video"><iframe width="560" height="315" src="https://www.youtube.com/embed/Ynzgiu5OuO0"></iframe></div>']));
    } else if (has('claude-auto-evals')) {
      const names = ['choose-eval-annotated.png', 'markdown-review-annotated-v3.png', 'score-review-question-annotated-v3.png', 'bundled-grader.png', 'always-be-looking-at-data.jpeg'];
      names.forEach((n, i) => img('https://hamel.dev/blog/posts/claude-auto-evals/' + n, i < 4 ? `d${i + 1}.png` : 'photo.jpg', i < 4 ? 'image/png' : 'image/jpeg'));
      add(a, weave(text(words), names.map(n => `<figure class="figure"><p><a href="${n}" class="lightbox"><img src="${n}" class="img-fluid figure-img"></a></p><figcaption>${n.split('.')[0]}</figcaption></figure>`)));
    } else if (has('cognitive-debt')) {
      img('https://margaretstorey.com/assets/images/cognitive-debt.png', 'light.png');
      add(a, weave(text(words), ['<p><img src="/assets/images/cognitive-debt.png" alt="Debt in code versus debt in minds"></p>']));
    } else if (has('engineerscodex')) { // a drawing made of SVG that leans on the site's own stylesheet
      add(a, weave(text(words), [`<div class="chart"><svg viewBox="0 0 640 300" role="img" aria-label="Same success, different effort"><rect x="10" y="10" width="620" height="280" rx="16" fill="var(--card)" stroke="var(--edge, #999)"/><text x="40" y="60" font-size="26" fill="var(--ink)">Same success, different effort</text><rect class="bar-a" x="40" y="100" width="180" height="50"/><rect x="40" y="180" width="420" height="50" fill="var(--brand)"/><text x="50" y="135" font-size="20">pass rate -0.9pp</text><text x="50" y="215" font-size="20" fill="#fff">file revisits -33.8%</text><path class="edge" d="M500 100 L560 160 L500 220"/></svg></div>`]), { head: '<style>:root{--brand:#0b6e4f}@media(prefers-color-scheme:dark){:root{--brand:#fff}}</style>' });
    } else if (has('baeldung')) {
      const lazy = (i) => `<img class="lazyload" src="data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7" data-src="/wp-content/uploads/aot-${i}.png" data-srcset="/wp-content/uploads/aot-${i}-300x150.png 300w, /wp-content/uploads/aot-${i}.png 1600w" width="1600" height="800" alt="AOT ${i}"><noscript><img src="/wp-content/uploads/aot-${i}.png"></noscript>`;
      img('https://www.baeldung.com/wp-content/uploads/aot-1.png', 'd1.png');
      add(a, weave(text(words), [AD, `<p>${lazy(1)}</p>`, '<pre class="brush: bash">java -XX:AOTCacheOutput=app.aot -jar app.jar</pre>', AD]));
    } else if (has('github.blog')) { // drawn in the browser, plus a video
      add(a, weave(text(words), ['<pre class="mermaid">graph LR; Skill --> Agent; Agent --> Repo</pre>', '<figure class="wp-block-video"><video controls poster="/poster.png" src="/demo.mp4"></video></figure>', '<div class="chart"><canvas width="800" height="400"></canvas></div>'])); img('https://github.blog/poster.png', 'photo.jpg', 'image/jpeg');
    } else if (has('hex.tech')) { // one picture the site won't hand over
      add(a, weave(text(words), ['<figure><img src="/_next/image/?url=https%3A%2F%2Fcdn.sanity.io%2Fgone.png&w=1920&q=75" width="1600" height="800" alt="Before and after the rewrite"></figure>'])); blocked.add('https://hex.tech/_next/image/?url=https%3A%2F%2Fcdn.sanity.io%2Fgone.png&w=1920&q=75');
    } else if (has('ascd.org')) { blocked.add(a.url); // a site that refuses
    } else add(a, weave(text(words), []));
  }
}
module.exports = { build, pages, files, blocked, page, text, weave, img, pic };
