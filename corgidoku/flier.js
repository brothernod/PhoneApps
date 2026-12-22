// The Zoomies Week closing flier (v1.73): one 1080 x 1620 picture, drawn in the page, so what's on screen is what
// gets shared. Names and numbers come from flierData() (pure: the family board's zoom block in, text out).
import { cheddarHead, kartSvg } from './art.js';
import { item, ZOOM_MODES } from './shop.js';
import { f, svgImage, rr, spaced, toBlob } from './share.js';

export const FW = 1080, FH = 1620;
const DAY = (iso) => new Date(iso + 'T12:00:00Z').toLocaleDateString('en-US', { weekday: 'short', timeZone: 'UTC' });
const tenths = (t) => `${Math.floor(t / 600)}:${String(Math.floor((t % 600) / 10)).padStart(2, '0')}.${t % 10}`;
const secs = (t) => (t < 600 ? `${Math.floor(t / 10)}.${t % 10} s` : tenths(t));

// Jonathan's pick (2026-12-22): the night race look.
const T = { bg: ['#2B1B52', '#4B2A7F'], ray: 'rgba(255,255,255,.05)', ink: '#FFFFFF', soft: '#D9C9FF', card: '#FFFFFF', cardInk: '#3A2350', cardSoft: '#7D6795', chkA: '#FFFFFF', chkB: '#1B1036', title: ['#FFE27A', '#FFB02E'], edge: '#1B1036', ribbon: '#FF4F9A', strip: 'rgba(255,255,255,.12)' };

// ---------- what it says ----------
// z: the family board's zoom block once the week is over; name(p) and fit(p): a racer's name and outfit.
// Returns null if nobody has raced. Same words on every phone (no "you"), so it's one announcement.
export function flierData(z, name, fit) {
  if (!z?.days?.length) return null;
  const races = z.days.flatMap((d) => ZOOM_MODES.map((m) => ({ d: d.date, m, ...(d.modes?.[m.id] || {}) }))).filter((r) => r.rows?.length && r.winners?.length && !r.rows.some((x) => x.hid));
  if (!races.length) return null;
  const by = {};
  for (const r of races) {
    for (const x of r.rows) { const q = (by[x.p] ||= { p: x.p, wins: 0, runs: 0, sh: 0 }); q.runs++; q.sh += x.sh | 0; }
    for (const p of r.winners) by[p].wins++;
  }
  const racers = Object.values(by).sort((a, b) => b.wins - a.wins || a.p - b.p);
  const and = (ps) => ps.map(name).join(' & ');
  const champs = ZOOM_MODES.map((m) => {
    const s = z.series?.[m.id], ch = s?.champions || [];
    if (!ch.length || !s.rows?.length) return null;
    const top = s.rows.filter((x) => ch.includes(x.p)), rest = s.rows.filter((x) => !ch.includes(x.p)).sort((a, b) => b.wins - a.wins);
    const w = top[0].wins, line = [...top, ...rest].slice(0, 3).map((x) => x.wins).join('–');
    return { md: m.id, names: ch.map(name), score: s.rows.length < 2 ? 'the only racer' : ch.length > 1 ? `shared it ${line}` : rest[0]?.wins === w ? `${line}, faster overall` : `won it ${line}` };
  }).filter(Boolean);
  // Awards. A driver needs at least half the runs of whoever raced most to be the cleanest.
  const awards = [], where = (r) => `${r.m.name}, ${DAY(r.d)}`;
  const close = races.filter((r) => r.winners.length === 1 && r.margin > 0).sort((a, b) => a.margin - b.margin)[0], dead = races.find((r) => r.winners.length > 1);
  if (dead) awards.push(['📸', 'Photo finish', `${where(dead)}: a dead heat!`]);
  else if (close) awards.push(['📸', close.margin < 100 ? 'Photo finish' : 'Closest race', `${where(close)}: ${name(close.winners[0])} by ${secs(close.margin)}`]);
  const most = Math.max(...racers.map((r) => r.runs)), clean = racers.filter((r) => r.runs * 2 >= most).map((r) => ({ ...r, rate: r.sh / r.runs })).sort((a, b) => a.rate - b.rate);
  const best = clean.filter((r) => r.rate === clean[0].rate), sh = best[0].sh;
  if (racers.length > 1) awards.push(['✨', 'Cleanest driver', `${and(best.map((r) => r.p))}, ${sh ? `${sh} spin-out${sh === 1 ? '' : 's'}` : 'no spin-outs'}`]);
  let lap = null;
  for (const r of races) for (const x of r.rows) for (const t of x.sp || []) if (t > 0 && (!lap || t < lap.t)) lap = { t, p: x.p, r };
  if (lap) awards.push(['⚡', 'Fastest lap', `${name(lap.p)}, ${tenths(lap.t)} (${where(lap.r)})`]);
  return { kicker: 'OFFICIAL RESULTS · DEC 14–20, 2026', title: 'ZOOMIES WEEK', sub: 'That’s a wrap!', foot: 'The track is closed. Thanks for racing!',
    racers: racers.map((r) => ({ name: name(r.p), fit: fit(r.p) || {}, wins: r.wins })), champs, awards };
}
// The flier in words, for a screen reader (and if the picture can't be drawn).
export const flierText = (d) => [`Zoomies Week, that’s a wrap!`, `Daily wins: ${d.racers.map((r) => `${r.name} ${r.wins}`).join(', ')}.`,
  ...d.champs.map((c) => `${ZOOM_MODES.find((m) => m.id === c.md).name} champion: ${c.names.join(' and ')}, ${c.score}.`), ...d.awards.map(([, t, x]) => `${t}: ${x}.`), d.foot].join(' ');

// ---------- the picture ----------
function checks(ctx, y, h) {
  const s = h / 2;
  for (let r = 0; r < 2; r++) for (let x = 0; x * s < FW; x++) { ctx.fillStyle = (x + r) % 2 ? T.chkA : T.chkB; ctx.fillRect(x * s, y + r * s, s, s); }
}
function fit(ctx, text, px, w, weight = 900) { ctx.font = f(px, weight); while (ctx.measureText(text).width > w && px > 20) ctx.font = f(--px, weight); return px; }
function bigText(ctx, text, y, px) {
  px = fit(ctx, text, px, FW - 120);
  const g = ctx.createLinearGradient(0, y - px * 0.8, 0, y); T.title.forEach((c, i) => g.addColorStop(i, c));
  ctx.textAlign = 'center'; ctx.lineJoin = 'round';
  ctx.strokeStyle = T.edge; ctx.lineWidth = px * 0.16; ctx.strokeText(text, FW / 2, y + 5);
  ctx.fillStyle = g; ctx.fillText(text, FW / 2, y);
}

// d = flierData(...). Resolves to a PNG blob.
export async function drawFlier(d) {
  const art = (id) => item(id)?.art || '';
  const head = (ft, size) => svgImage(cheddarHead({ head: art(ft?.head), face: art(ft?.face) }), size, size);
  const [kart, racers, champs] = await Promise.all([
    svgImage(kartSvg({ face: art('zgoggles') }), 420, 300),
    Promise.all(d.racers.map((r) => head(r.fit, 190))),
    Promise.all(d.champs.map((c) => Promise.all(c.names.slice(0, 2).map(() => head({ head: ZOOM_MODES.find((m) => m.id === c.md).helm, face: 'zgoggles' }, 190))))),
  ]);
  const c = document.createElement('canvas'); c.width = FW; c.height = FH;
  const ctx = c.getContext('2d'); ctx.textBaseline = 'alphabetic';
  // paper, rays, checkered bands
  const bg = ctx.createLinearGradient(0, 0, 0, FH); T.bg.forEach((x, i) => bg.addColorStop(i, x)); ctx.fillStyle = bg; ctx.fillRect(0, 0, FW, FH);
  for (let i = 0; i < 24; i += 2) { ctx.beginPath(); ctx.moveTo(FW / 2, 520); ctx.arc(FW / 2, 520, 1300, (i * 15 * Math.PI) / 180, ((i + 1) * 15 * Math.PI) / 180); ctx.closePath(); ctx.fillStyle = T.ray; ctx.fill(); }
  checks(ctx, 0, 60); checks(ctx, FH - 60, 60);
  // masthead
  ctx.fillStyle = T.soft; ctx.font = f(34, 800); spaced(ctx, d.kicker, FW / 2, 126, 7);
  bigText(ctx, d.title, 246, 136);
  // ribbon
  ctx.font = f(46, 900); const rw = ctx.measureText(d.sub).width + 110;
  ctx.save(); ctx.translate(FW / 2, 312); ctx.rotate(-0.025);
  ctx.beginPath(); ctx.moveTo(-rw / 2 - 40, -38); ctx.lineTo(rw / 2 + 40, -38); ctx.lineTo(rw / 2 + 10, 0); ctx.lineTo(rw / 2 + 40, 38); ctx.lineTo(-rw / 2 - 40, 38); ctx.lineTo(-rw / 2 - 10, 0); ctx.closePath(); ctx.fillStyle = T.ribbon; ctx.fill();
  ctx.fillStyle = '#fff'; ctx.textAlign = 'center'; ctx.fillText(d.sub, 0, 16); ctx.restore();
  // scoreboard: two racers face off, the kart between them; three or more in a row
  const n = d.racers.length, y0 = 372;
  if (n === 2) {
    ctx.drawImage(kart, FW / 2 - 195, y0 + 8, 390, 279);
    d.racers.forEach((r, i) => {
      const x = i ? FW - 190 : 190;
      ctx.drawImage(racers[i], x - 95, y0 - 6, 190, 190);
      ctx.textAlign = 'center'; ctx.fillStyle = T.ink; fit(ctx, r.name, 44, 300); ctx.fillText(r.name, x, y0 + 226);
    });
    ctx.font = f(120, 900); ctx.fillStyle = T.ink; ctx.textAlign = 'center';
    ctx.fillText(d.racers[0].wins, 190, y0 + 340); ctx.fillText(d.racers[1].wins, FW - 190, y0 + 340);
    ctx.font = f(36, 800); ctx.fillStyle = T.soft; ctx.fillText('daily wins', FW / 2, y0 + 334);
  } else d.racers.slice(0, 4).forEach((r, i) => {
    const k = Math.min(n, 4), x = (FW / k) * (i + 0.5);
    ctx.drawImage(racers[i], x - 95, y0 - 6, 190, 190); ctx.textAlign = 'center'; ctx.fillStyle = T.ink; fit(ctx, r.name, 40, FW / k - 30); ctx.fillText(r.name, x, y0 + 222);
    ctx.font = f(90, 900); ctx.fillText(r.wins, x, y0 + 318); ctx.font = f(30, 800); ctx.fillStyle = T.soft; ctx.fillText(r.wins === 1 ? 'win' : 'wins', x, y0 + 354);
  });
  // champions
  const y1 = 748, gap = 24, k = d.champs.length, cw = (FW - 96 - gap * (k - 1)) / k, ch = 432;
  d.champs.forEach((s, i) => {
    const m = ZOOM_MODES.find((q) => q.id === s.md), x = 48 + i * (cw + gap), mx = x + cw / 2;
    rr(ctx, x, y1 + 8, cw, ch, 36); ctx.fillStyle = 'rgba(0,0,0,.22)'; ctx.fill();
    rr(ctx, x, y1, cw, ch, 36); ctx.fillStyle = T.card; ctx.fill();
    ctx.save(); rr(ctx, x, y1, cw, ch, 36); ctx.clip(); ctx.fillStyle = m.color; ctx.fillRect(x, y1, cw, 74); ctx.restore();
    ctx.fillStyle = '#fff'; ctx.textAlign = 'center'; fit(ctx, `${m.name.toUpperCase()} CHAMP`, 34, cw - 30); ctx.fillText(`${m.name.toUpperCase()} CHAMP`, mx, y1 + 49);
    const im = champs[i]; if (im.length === 1) ctx.drawImage(im[0], mx - 95, y1 + 90, 190, 190); else im.forEach((q, j) => ctx.drawImage(q, mx - 140 + j * 125, y1 + 108, 155, 155));
    ctx.fillStyle = T.cardInk; const nm = s.names.join(' & '); fit(ctx, nm, 46, cw - 30); ctx.fillText(nm, mx, y1 + 334);
    ctx.fillStyle = T.cardSoft; fit(ctx, s.score, 34, cw - 30, 800); ctx.fillText(s.score, mx, y1 + 388);
  });
  // awards
  const y2 = 1216, ah = 84;
  d.awards.slice(0, 3).forEach(([e, t, x], i) => {
    const y = y2 + i * (ah + 10);
    rr(ctx, 48, y, FW - 96, ah, 28); ctx.fillStyle = T.strip; ctx.fill();
    ctx.textAlign = 'left'; ctx.font = f(44, 800); ctx.fillStyle = T.ink; ctx.fillText(e, 74, y + 58);
    ctx.font = f(36, 900); ctx.fillText(t, 146, y + 55);
    const tw = ctx.measureText(t).width; ctx.textAlign = 'right'; ctx.fillStyle = T.soft; fit(ctx, x, 34, FW - 96 - 146 - tw - 10, 800); ctx.fillText(x, FW - 78, y + 55);
  });
  ctx.textAlign = 'center'; ctx.fillStyle = T.ink; ctx.font = f(36, 900); ctx.fillText(d.foot, FW / 2, 1532);
  return toBlob(c);
}
