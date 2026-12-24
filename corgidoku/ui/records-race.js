// Records → Climbs: each Climb as a race between the family (race.js does the math).
import { milestones } from '../shop.js';
import { famError } from '../family.js';
import { RACE, isoOf, raceFor, rivalOf, catchUp } from '../race.js';
import { VERSION, MODES } from '../config.js';
import { esc, todayISO, dayMonth, plural } from '../util.js';
import { $, show } from './dom.js';
import { headIn } from './looks.js';
import { renderHome } from './home.js';
import { famView, famDraft, famSwitch, wireSwitch, famTime, famJoinCard, wireJoin } from './records-family.js';
import { famIn, famBoard, famAt, famTried, famLoading, famErr, famRefetch, famLoad } from './family-sync.js';

// Extreme is the hero: a night climb up to the Moon (its scenes are Night sky, Aurora, Canyon, Clouds, Outer space and
// The Moon), each player on their own rope, then a chart of the race day by day. Hard and Cozy below: who
// summited first and how it went. Positions come from each phone's own save (every hold, since hold 1).
const RACE_COLORS = ['#FF4FA3', '#38B6FF', '#FFC23C', '#2ED69A', '#B58CFF', '#FF8A4C']; // you are always pink
const RACE_PRE = { xc: 'extreme', hc: 'hard', c: 'cozy' };
let raceAnim = false; // the ropes draw and the Cheddars pop in once each time the view opens
export function playRopes() { raceAnim = true; }
const raceDay = (n) => dayMonth(isoOf(n));
const raceWho = (b, r) => (r.p === b.me ? 'You' : esc(r.name));
function raceColors(b) {
  const order = [b.me, ...b.players.map((p) => p.p).filter((p) => p !== b.me)];
  return (p) => RACE_COLORS[Math.max(0, order.indexOf(p)) % RACE_COLORS.length];
}

// The Extreme mountain, in a 360×600 box. Hold h sits on a switchback trail from Base camp (y 548) up to the
// Moon (y 96); off = sideways offset, so each player gets their own rope beside the trail.
const XW = 360, XH = 600, XTOP = 96, XBASE = 548;
function xPt(h, total, off = 0) {
  const at = (u) => { const t = u / total; return [180 + 118 * (1 - 0.6 * t) * Math.sin(t * Math.PI * 5), XBASE - t * (XBASE - XTOP)]; };
  const [x, y] = at(h);
  if (!off) return [x, y];
  const [x1, y1] = at(Math.max(0, h - 0.25)), [x2, y2] = at(Math.min(total, h + 0.25)), len = Math.hypot(x2 - x1, y2 - y1) || 1;
  return [x - ((y2 - y1) / len) * off, y + ((x2 - x1) / len) * off];
}
function xPath(to, total, off) {
  const pts = [];
  for (let u = 0; u < to; u += 0.5) pts.push(xPt(u, total, off));
  pts.push(xPt(to, total, off));
  let len = 0;
  for (let i = 1; i < pts.length; i++) len += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
  return { d: 'M' + pts.map(([x, y]) => `${x.toFixed(1)} ${y.toFixed(1)}`).join('L'), len: Math.ceil(len) };
}
function xScenery(total) {
  let seed = 11;
  const r = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  let stars = '';
  for (let i = 0; i < 90; i++) {
    const y = 4 + Math.pow(r(), 1.6) * 360, x = r() * XW, rad = 0.5 + r() * 1.2, warm = r() < 0.2, op = 0.3 + r() * 0.6, dl = r() * 4;
    stars += `<circle${i % 4 ? '' : ` class="xtw" style="animation-delay:${dl.toFixed(1)}s"`} cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${rad.toFixed(2)}" fill="${warm ? '#FFE9A8' : '#fff'}" opacity="${op.toFixed(2)}"/>`;
  }
  const yOf = (h) => XBASE - (h / total) * (XBASE - XTOP);
  const cloud = (cx, cy, k, op, dur) => `<g class="xcloud" style="animation-duration:${dur}s" opacity="${op}"><g transform="translate(${cx} ${cy}) scale(${k})"><circle cx="-22" cy="4" r="14"/><circle cx="0" cy="-6" r="20"/><circle cx="24" cy="2" r="15"/><rect x="-36" y="2" width="74" height="16" rx="8"/></g></g>`;
  // Altitude lines at each scene the Extreme Climb gives: what you see at that height.
  const names = Object.fromEntries(milestones('xc').filter((m) => m.kind === 'scene').map((m) => [m.hold, m.it.name]));
  let alt = '';
  for (let h = 20; h < total; h += 20) {
    const y = yOf(h).toFixed(1);
    alt += `<line x1="6" x2="354" y1="${y}" y2="${y}" class="xalt"/><text x="8" y="${(+y - 4).toFixed(1)}" class="xaltn">${h}</text>${names[h] ? `<text x="352" y="${(+y - 4).toFixed(1)}" class="xaltt" text-anchor="end">${esc(names[h])}</text>` : ''}`;
  }
  const trail = xPath(total, total, 0).d;
  let dots = '';
  for (let h = 10; h < total; h += 10) { const [x, y] = xPt(h, total); dots += `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${h % 20 ? 2 : 3}" class="xdotp"/>`; }
  return `<defs>
      <linearGradient id="xsky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0B0826"/><stop offset=".2" stop-color="#1A1250"/><stop offset=".42" stop-color="#36277F"/><stop offset=".62" stop-color="#6E4BB8"/><stop offset=".8" stop-color="#C266AE"/><stop offset=".93" stop-color="#FF9486"/><stop offset="1" stop-color="#FFC08E"/></linearGradient>
      <radialGradient id="xglow"><stop offset="0" stop-color="#FFF4C8" stop-opacity=".55"/><stop offset="1" stop-color="#FFF4C8" stop-opacity="0"/></radialGradient>
      <linearGradient id="xaur" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#5CFFC8" stop-opacity="0"/><stop offset=".35" stop-color="#5CFFC8" stop-opacity=".55"/><stop offset=".7" stop-color="#7FB8FF" stop-opacity=".45"/><stop offset="1" stop-color="#C08CFF" stop-opacity="0"/></linearGradient>
    </defs>
    <rect width="${XW}" height="${XH}" fill="url(#xsky)"/>${stars}
    <path class="xaurora" d="M-20 ${yOf(96)} C60 ${yOf(104)} 120 ${yOf(88)} 200 ${yOf(98)} S320 ${yOf(106)} 390 ${yOf(94)}" stroke="url(#xaur)" stroke-width="16" fill="none" stroke-linecap="round"/>
    <path class="xaurora two" d="M-20 ${yOf(88)} C80 ${yOf(95)} 150 ${yOf(80)} 230 ${yOf(90)} S330 ${yOf(97)} 390 ${yOf(86)}" stroke="url(#xaur)" stroke-width="9" fill="none" stroke-linecap="round" opacity=".7"/>
    <g fill="#fff">${cloud(70, yOf(70), 0.9, 0.16, 38)}${cloud(285, yOf(64), 1.15, 0.2, 46)}${cloud(190, yOf(76), 0.7, 0.12, 30)}</g>
    <circle cx="180" cy="50" r="58" fill="url(#xglow)"/>
    <circle cx="180" cy="50" r="27" fill="#FFF3CF"/><circle cx="170" cy="42" r="6" fill="#EADDB0"/><circle cx="190" cy="57" r="4.5" fill="#EADDB0"/><circle cx="186" cy="38" r="3" fill="#EADDB0"/><circle cx="168" cy="60" r="3.5" fill="#EADDB0"/>
    <text x="216" y="40" class="xmoon">The Moon</text><text x="216" y="54" class="xmoons">hold ${total}</text>
    <path d="M-10 600 L-10 506 L40 470 L78 492 L122 452 L170 488 L214 458 L262 486 L306 448 L370 494 L370 600Z" fill="#4A2E7E" opacity=".85"/>
    <path d="M-10 600 L-10 540 L36 516 L84 534 L138 508 L180 530 L226 506 L280 532 L330 512 L370 530 L370 600Z" fill="#2E1A58"/>
    ${alt}
    <path d="${trail}" class="xtrail"/>${dots}
    <line x1="180" y1="${XTOP}" x2="180" y2="${XTOP - 20}" stroke="#fff" stroke-width="2.5" stroke-linecap="round"/><path d="M180 ${XTOP - 20} L198 ${XTOP - 15} L180 ${XTOP - 10}Z" fill="#FF4FA3"/>
    <text x="180" y="588" text-anchor="middle" class="xbase">⛺ Base camp</text>`;
}

// The head-to-head at the top: you and whoever you're racing (just ahead, or just behind if you lead).
function raceVersus(b, race, col) {
  const { me, rival } = rivalOf(race, b.me);
  const side = (r, right) => (r ? `<div class="xvs-p${right ? ' r' : ''}" style="--c:${col(r.p)}"><span class="xvs-h">${headIn(r.fit)}</span><div><b>${r.n}</b><i>${raceWho(b, r)}</i></div></div>` : '<div class="xvs-p"></div>');
  let line = '';
  if (me && rival) {
    const gap = me.n - rival.n, R = esc(rival.name);
    line = gap > 0 ? `You lead ${R} by <b>${plural(gap, 'hold')}</b> 🔥` : gap < 0 ? `${R} leads you by <b>${plural(-gap, 'hold')}</b>` : me.n >= race.total ? 'You both reached the Moon! 🌕' : `Dead even at hold ${me.n}! 🤝`;
  } else if (!me) line = 'You haven\'t started this Climb yet.';
  else line = 'Nobody else is on this Climb yet.';
  return `<div class="xvs">${side(me || null, false)}<span class="xvs-v">VS</span>${side(rival, true)}</div><p class="xgap">${line}</p>`;
}

// What happens next, at the pace each of you kept for the last week.
function raceOutlook(b, race) {
  const { me, rival } = rivalOf(race, b.me);
  if (!me || !rival) return '';
  const R = esc(rival.name);
  if (me.top && rival.top) {
    if (me.summit == null || rival.summit == null) return 'You both reached the top! 🏔️';
    const first = me.summit <= rival.summit ? me : rival, d = Math.abs(me.summit - rival.summit);
    return d === 0 ? `You both reached the top on ${raceDay(me.summit)}.` : `${first === me ? 'You' : R} reached the top first, ${plural(d, 'day')} ahead.`;
  }
  const lead = me.n >= rival.n ? me : rival, chase = lead === me ? rival : me;
  if (lead.top) return `${lead === me ? 'You' : R} reached the top${lead.summit != null ? ` on ${raceDay(lead.summit)}` : ''}! ${chase === me ? 'You\'re' : `${R} is`} ${plural(race.total - chase.n, 'hold')} away.`;
  const day = catchUp(race, lead, chase);
  if (day != null) return chase === me ? `At this pace you catch ${R} around <b>${raceDay(day)}</b> 💪` : `At this pace ${R} catches you around <b>${raceDay(day)}</b> 👀`;
  if (lead.eta != null) return lead === me ? `At this pace you reach the top first, around <b>${raceDay(lead.eta)}</b>` : `At this pace ${R} reaches the top first, around <b>${raceDay(lead.eta)}</b>. Time to climb! 🧗‍♀️`;
  return chase.rate > 0 ? '' : `Nobody's climbed in the last week. Next hold, anyone? 🧗‍♀️`;
}

function raceHero(b, race, col, anim) {
  const total = race.total, rows = race.rows, k = rows.length;
  // Ropes: one per player, side by side along the trail, in the order the colors were handed out.
  const order = [...rows].sort((a, b2) => RACE_COLORS.indexOf(col(a.p)) - RACE_COLORS.indexOf(col(b2.p)));
  const gapW = k > 3 ? 6 : 8;
  let ropes = '', marks = '';
  const leader = rows[0] && rows[0].n > 0 && !(rows[1] && rows[1].n === rows[0].n && rows[1].reach === rows[0].reach) ? rows[0] : null;
  order.forEach((r, i) => {
    const off = (i - (k - 1) / 2) * gapW, n = Math.min(r.n, total), c = col(r.p);
    const dur = (0.5 + 1.5 * (n / total)).toFixed(2);
    if (n > 0) {
      const { d, len } = xPath(n, total, off);
      ropes += `<path d="${d}" class="xglowl" stroke="${c}" style="--len:${len};--d:${dur}s"/><path d="${d}" class="xlane" stroke="${c}" style="--len:${len};--d:${dur}s"/>`;
    }
    const [x, y] = xPt(n, total, off * 1.6), lx = (x / XW) * 100, ly = (y / XH) * 100;
    const side = lx < 32 ? 'r' : lx > 68 ? 'l' : i % 2 ? 'r' : 'l';
    marks += `<div class="rmk ${side}${r.p === b.me ? ' me' : ''}" style="left:${lx.toFixed(2)}%;top:${ly.toFixed(2)}%;--c:${c};--dl:${dur}s">
      ${r === leader ? '<span class="rmk-crown">👑</span>' : ''}<span class="rmk-h">${headIn(r.fit)}</span><span class="rmk-t">${raceWho(b, r)} <b>${n}</b></span></div>`;
  });
  const rowsH = rows.map((r) => {
    const sub = r.top ? `on the Moon${r.summit != null ? ` since ${raceDay(r.summit)}` : ''} 🌕` : `hold ${r.n} of ${total}${r.week ? ` · <b>+${r.week}</b> this week` : ' · none this week'}`;
    const re = r.pass > 1 ? ` · pass ${r.pass}: hold ${r.h}` : '';
    const right = r.top ? '<b>🏔️</b>' : r.eta != null ? `<b>~${raceDay(r.eta)}</b><i>at this pace</i>` : '<b>–</b><i>at this pace</i>';
    return `<div class="xrow${r.p === b.me ? ' me' : ''}" style="--c:${col(r.p)}"><b class="xrank">${r.rank}</b><span class="xdot"></span><div class="rmid"><b>${raceWho(b, r)}</b><span>${sub}${re}</span></div><div class="fright">${right}</div></div>`;
  }).join('');
  const look = raceOutlook(b, race);
  return `<div class="rcard xhero">
    <div class="xhead"><h4>${MODES.extreme.label.split(' ')[0]} ${MODES.extreme.climb}</h4><span>${total} holds to the Moon</span></div>
    ${raceVersus(b, race, col)}
    <div class="xrace${anim ? ' anim' : ''}"><svg viewBox="0 0 ${XW} ${XH}" aria-hidden="true">${xScenery(total)}${ropes}</svg>${marks}</div>
    ${rows.length ? `<div class="xrows">${rowsH}</div>` : '<p class="xgap">Nobody\'s on the Extreme Climb yet.</p>'}
    ${look ? `<p class="xlook">${look}</p>` : ''}
  </div>`;
}

// The race day by day: holds climbed by the end of each day, one line each.
function raceChart(b, race, col, h = 200) {
  const rows = race.rows.filter((r) => r.series);
  if (!rows.length) return '';
  const W = 360, L = 30, R = 44, T = 12, B = 26, pw = W - L - R, ph = h - T - B, span = Math.max(1, race.end - race.start);
  const X = (i) => L + (i / span) * pw, Y = (v) => T + ph - (v / race.total) * ph;
  let g = '';
  for (let q = 0; q <= 4; q++) { const v = Math.round((race.total * q) / 4), y = Y(v).toFixed(1); g += `<line x1="${L}" x2="${L + pw}" y1="${y}" y2="${y}" class="cg${q ? '' : ' z'}"/><text x="${L - 6}" y="${(+y + 4).toFixed(1)}" text-anchor="end" class="cl">${v}</text>`; }
  const ticks = [[0, raceDay(race.start)], ...(span >= 6 ? [[Math.round(span / 2), raceDay(race.start + Math.round(span / 2))]] : []), [span, race.end === race.today ? 'Today' : raceDay(race.end)]];
  for (const [i, t] of ticks) g += `<text x="${X(i).toFixed(1)}" y="${h - 8}" text-anchor="${i === 0 ? 'start' : i === span ? 'end' : 'middle'}" class="cl">${t}</text>`;
  // Draw you last, on top. End labels nudged apart so they don't sit on each other.
  const draw = [...rows].sort((a, b2) => (a.p === b.me) - (b2.p === b.me));
  const ends = draw.map((r) => ({ r, y: Y(r.series.at(-1)) })).sort((a, b2) => a.y - b2.y);
  for (let i = 1; i < ends.length; i++) if (ends[i].y - ends[i - 1].y < 13) ends[i].y = ends[i - 1].y + 13;
  let lines = '';
  for (const r of draw) {
    const pts = r.series.map((v, i) => `${X(i).toFixed(1)} ${Y(v).toFixed(1)}`).join('L');
    lines += `<path d="M${pts}" fill="none" stroke="${col(r.p)}" stroke-width="${r.p === b.me ? 3.5 : 3}" stroke-linejoin="round" stroke-linecap="round"/><circle cx="${X(r.series.length - 1).toFixed(1)}" cy="${Y(r.series.at(-1)).toFixed(1)}" r="4.5" fill="${col(r.p)}" stroke="#fff" stroke-width="2"/>`;
  }
  for (const { r, y } of ends) lines += `<text x="${L + pw + 8}" y="${(y + 4).toFixed(1)}" class="ce" fill="${col(r.p)}">${r.series.at(-1)}</text>`;
  return `<svg class="rchart" viewBox="0 0 ${W} ${h}" aria-label="Holds climbed each day">${g}${lines}</svg>`;
}

// The numbers under a chart: holds this week (or days to the top, once done), best day, days in front.
function raceStats(b, race, col) {
  const rows = race.rows.filter((r) => r.series);
  if (!rows.length) return '';
  const done = rows.every((r) => r.summit != null);
  const head = `<tr><th></th><th>${done ? 'Days to top' : 'This week'}</th><th>Best day</th><th>Days in front</th></tr>`;
  const body = rows.map((r) => `<tr><td><i class="xdot" style="--c:${col(r.p)}"></i>${raceWho(b, r)}</td><td>${done ? r.summit - r.days[0] + 1 : `+${r.week}`}</td><td>${r.best}${r.bestDay != null && r.best ? `<span>${raceDay(r.bestDay)}</span>` : ''}</td><td>${r.lead}</td></tr>`).join('');
  return `<table class="rlaps xstats">${head}${body}</table>`;
}

// A finished (or quieter) Climb: everyone's bar, who summited first, and a small chart of how it went.
function raceCard(b, race, col) {
  const md = RACE_PRE[race.pre], total = race.total;
  const tops = race.rows.filter((r) => r.summit != null).sort((a, b2) => a.summit - b2.summit);
  const medal = (r) => { if (!r.top) return ''; const i = tops.findIndex((x) => x.summit === r.summit); return i < 0 ? '🏔️' : ['🥇', '🥈', '🥉'][i] || '🏔️'; };
  const rows = race.rows.map((r) => {
    const pct = Math.min(100, (r.n / total) * 100), re = r.pass > 1 ? ` · pass ${r.pass}: hold ${r.h}` : '';
    return `<div class="crace${r.p === b.me ? ' me' : ''}" style="--c:${col(r.p)}"><span class="rhead">${headIn(r.fit)}</span>
      <div class="rmid"><b>${raceWho(b, r)}</b><span>${r.top ? `Summit${r.summit != null ? ` ${raceDay(r.summit)}` : ''} 🏔️` : `Hold ${r.n} of ${total}`}${re}</span><div class="cbarw"><i style="width:${pct.toFixed(1)}%"></i></div></div>
      <div class="fright"><b>${medal(r) || `${Math.round(pct)}%`}</b></div></div>`;
  }).join('');
  let line = '';
  if (tops.length >= 2) {
    const [a, c] = tops, d = c.summit - a.summit;
    line = d === 0 ? `${a.p === b.me || c.p === b.me ? 'You both' : 'Both'} reached the top on ${raceDay(a.summit)}! 🤝` : `${raceWho(b, a)} reached the top first, ${plural(d, 'day')} before ${c.p === b.me ? 'you' : esc(c.name)}.`;
  } else if (tops.length === 1) line = `${raceWho(b, tops[0])} reached the top on ${raceDay(tops[0].summit)}.`;
  const chart = raceChart(b, race, col, 150);
  return `<div class="rcard"><h4>${MODES[md].label.split(' ')[0]} ${MODES[md].climb}<span class="ctot">${total} holds</span></h4>
    ${rows || '<p class="rnone">Nobody\'s on this Climb yet.</p>'}
    ${line ? `<p class="rline">${line}</p>` : ''}
    ${chart ? `<div class="csub">How the race went</div>${chart}${raceStats(b, race, col)}` : ''}</div>`;
}

export function renderRace() {
  const top = `<div class="bar"><button class="back">‹</button><h2>🧗 Climb race</h2><span class="ghost"></span></div>${famSwitch('race')}`;
  let body = '';
  const b = famBoard;
  if (!famIn()) body = famJoinCard(famDraft ?? '');
  else if (!b) body = `<div class="rcard"><p class="rnone">${famLoading || !famTried ? 'Fetching the family board… 🐾' : famError('net')}</p>${!famLoading && famTried ? '<button class="cta" id="f-retry">Try again</button>' : ''}</div>`;
  else {
    const col = raceColors(b), anim = raceAnim;
    raceAnim = false;
    const races = Object.fromEntries(RACE.map((pre) => [pre, raceFor(b.players, pre, todayISO())]));
    const xr = races.xc, xChart = raceChart(b, xr, col);
    body = raceHero(b, xr, col, anim)
      + (xChart ? `<div class="rcard"><h4>📈 The race so far</h4>${xChart}${raceStats(b, xr, col)}<small>Holds climbed by the end of each day. Days in front = days that ended with you strictly ahead. "At this pace" uses each climber's last 7 days.</small></div>` : '')
      + raceCard(b, races.hc, col) + raceCard(b, races.c, col);
    const waiting = b.players.filter((p) => !p.climbs).map((p) => esc(p.name));
    body += `<p class="ffoot">Updated ${famTime(famAt)}${famErr === 'net' ? ' · 📴 Offline' : ''}<br>Climb progress comes from each phone's own save, every hold since hold 1. The race is your first climb up; re-climbs show as a pass.${waiting.length ? `<br>Waiting for ${waiting.join(', ')}: their Climbs show up once their phone has v${VERSION}.` : ''}</p>`;
  }
  $('records').innerHTML = top + body;
  $('records').querySelector('.back').onclick = renderHome;
  wireSwitch();
  if ($('f-retry')) $('f-retry').onclick = () => { famRefetch(); renderRace(); };
  wireJoin(() => renderRace());
  show('records');
  if (famIn() && !famLoading && Date.now() - famTried > 30000) famLoad().then(() => { if (famView === 'race' && $('records').classList.contains('on')) renderRace(); });
}
