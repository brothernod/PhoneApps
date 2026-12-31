// The 26 real articles, through the real app and the fetcher's own code. Prints counts only, never the articles.
const rig = require('./rig.js');
(async () => {
  const r = await rig({ real: true }), p = r.page, list = JSON.parse(r.repo['articles.json'].text).articles, t0 = Date.now(); await p.goto(r.base); await p.waitForTimeout(3000);
  await p.evaluate(() => { saveAll(); }); await p.waitForTimeout(1000); for (let i = 0; i < 200 && await p.evaluate(() => !!job); i++) await p.waitForTimeout(2000);
  const got = await p.evaluate(() => ({ info: Saved.info, failed, wait: [...unread(), ...someday()].map(a => a.id) })); console.log(`REAL took ${Math.round((Date.now() - t0) / 1000)} s, saved ${Object.keys(got.info).length} of ${got.wait.length}`);
  const worker = r.worker, ask = u => worker.fetch(new Request('https://morning-read.brothernod.workers.dev/page?u=' + encodeURIComponent(u), { headers: { authorization: 'Bearer ' + r.net.token } }));
  for (const id of got.wait.sort()) { const a = list.find(x => x.id === id), i = got.info[id];
    if (!i) { const w = await ask(a.url).then(async x => x.status + ' ' + (x.ok ? 'ok now' : await x.text())).catch(String); console.log(`REAL ${id} NOT SAVED ${got.failed[id]} | ${w} | ${a.url}`); continue; }
    console.log(`REAL ${id} words ${i.words} of ~${a.minutes * 230} pics ${i.pics.filter(x => !x?.blank).length} missing ${i.missing} putback ${i.putBack} notes ${i.gaps} short ${i.short} ${Math.round(i.bytes / 1000)}KB | ${a.source.slice(0, 30)}`);
    const res = await ask(a.url); if (!res.ok) continue; const html = Buffer.from(await res.arrayBuffer()).toString('utf8');
    const left = await p.evaluate(({ html, url, links }) => { // pictures on the page that the saved copy doesn't have
      const d = new DOMParser().parseFromString(html, 'text/html'), have = links.join('\n'), out = [];
      d.querySelectorAll('img').forEach(im => { const w = +im.getAttribute('width') || 0, raw = im.getAttribute('data-src') || im.getAttribute('src') || Extract.fromSet(im.getAttribute('srcset')) || ''; let u = ''; try { u = new URL(raw, url).href; } catch (e) {} const file = decodeURIComponent(u).split('?')[0].split('/').pop(); if (!file || have.includes(file) || decodeURIComponent(have).includes(file) || (w && w < 80)) return;
        const where = []; for (let n = im.parentElement; n && where.length < 5; n = n.parentElement) where.push(n.tagName.toLowerCase() + (n.className && typeof n.className === 'string' ? '.' + n.className.trim().split(/\s+/)[0] : '')); out.push(`${raw.slice(0, 90)} w=${w} alt="${(im.alt || '').slice(0, 50)}" in ${where.join('<')}`); });
      const svg = [...d.querySelectorAll('svg')].filter(s => !s.parentElement.closest('svg')).map(s => (s.getAttribute('viewBox') || '') + ' w=' + s.getAttribute('width') + ' shapes=' + s.querySelectorAll('path,rect,circle,line').length + ' text=' + s.querySelectorAll('text').length).filter(x => +x.match(/shapes=(\d+)/)[1] > 5 || /text=[1-9]/.test(x)); const other = [...new Set([...d.querySelectorAll('iframe,video,canvas,object,embed,lite-youtube,.mermaid')].map(e => e.tagName.toLowerCase() + ' ' + (e.getAttribute('src') || e.getAttribute('data-src') || e.className || '').slice(0, 80)))];
      return { out: out.slice(0, 14), n: out.length, svg: svg.slice(0, 6), other: other.slice(0, 8) }; }, { html, url: i.url, links: i.links });
    left.out.forEach(x => console.log(`REAL      not kept (${left.n}): ${x}`)); left.svg.forEach(x => console.log(`REAL      svg on page: ${x}`)); left.other.forEach(x => console.log(`REAL      also on page: ${x}`)); i.links.forEach((l, n) => { if (!i.pics[n]) console.log(`REAL      MISSING PICTURE ${l.slice(0, 200)}`); }); }
  if (r.errors.length) console.log('REAL page errors: ' + [...new Set(r.errors)].slice(0, 6).join(' | ')); await r.close(); process.exit(0);
})().catch(e => { console.log('REAL crashed ' + e.stack); process.exit(0); });
