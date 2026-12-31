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
    const left = await p.evaluate(({ html, url, id }) => Saved.read(id).then(({ rec }) => { // what's on the page near the article, but not in the copy
      const d = new DOMParser().parseFromString(html, 'text/html'), kept = new DOMParser().parseFromString(rec.html, 'text/html').body.textContent.replace(/\s+/g, ''), squash = t => t.replace(/\s+/g, '');
      const cls = n => n.tagName.toLowerCase() + (typeof n.className === 'string' && n.className ? '.' + n.className.trim().split(/\s+/)[0].slice(0, 40) : ''), path = n => { const w = []; for (let x = n; x && w.length < 6; x = x.parentElement) w.push(cls(x)); return w.join('<'); };
      d.querySelectorAll('script,style,noscript,template,svg').forEach(e => e.remove()); const leaves = [...d.body.querySelectorAll('*')].filter(e => [...e.childNodes].some(c => c.nodeType === 3 && c.data.trim())); const hit = leaves.map(e => { const t = squash(e.textContent); return t.length < 3 || kept.includes(t.slice(0, 60)); });
      const long = leaves.map((e, i) => hit[i] && e.textContent.trim().split(/\s+/).length > 12 ? i : -1).filter(i => i >= 0), lo = long[0], hi = long[long.length - 1], groups = []; let g = null;
      leaves.forEach((e, i) => { if (i < lo || i > hi || hit[i]) { g = null; return; } if (!g) groups.push(g = { p: path(e), n: 0, t: '' }); g.n += e.textContent.trim().split(/\s+/).length; g.t += ' / ' + e.textContent.trim().replace(/\s+/g, ' ').slice(0, 24); });
      return { groups: groups.filter(x => x.n > 3).slice(0, 12).map(x => `${x.n}w ${x.p} ::${x.t.slice(0, 130)}`), pics: rec.links.map((l, n) => `${rec.pics[n] ? rec.pics[n].w + 'x' + rec.pics[n].h + (rec.pics[n].dark ? ' dark' : '') : 'MISSING'} ${l.slice(0, 110)}`), notes: [...new DOMParser().parseFromString(rec.html, 'text/html').querySelectorAll('[data-gap]')].map(e => e.dataset.gap + ' ' + (e.querySelector('a')?.getAttribute('href') || '').slice(0, 90)) };
    }), { html, url: i.url, id });
    left.groups.forEach(x => console.log(`REAL      text not kept: ${x}`)); if (left.pics.length < 9) left.pics.forEach(x => console.log(`REAL      picture: ${x}`)); left.notes.forEach(x => console.log(`REAL      note: ${x}`)); }
  if (r.errors.length) console.log('REAL page errors: ' + [...new Set(r.errors)].slice(0, 6).join(' | ')); await r.close(); process.exit(0);
})().catch(e => { console.log('REAL crashed ' + e.stack); process.exit(0); });
