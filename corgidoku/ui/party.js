// Celebrations: the board's rainbow wave, coin parties, fireworks.
import { cheddarHead, cheddarLoaf, coinIcon, closetIcon } from '../art.js';
import { CLIMB_HOLDS } from '../shop.js';
import { CORGI, MODES, RAINBOW, SPARK_COLORS } from '../config.js';
import { esc, fmtN } from '../util.js';
import { $, reduceMotion } from './dom.js';
import { isKid, nm, db, save } from './store.js';
import { dressed, headLook } from './looks.js';
import { mode, kindOf } from './puzzles.js';
import { renderHome } from './home.js';
import { renderCloset } from './closet.js';
import { G } from './game.js';
import { CLIMB_LABEL } from './win.js';

// The full-screen party that's up, if there is one: partyStop() ends it. el goes when it does, and stop() runs first
// (the fireworks).
export let partyStop = null;
export function setParty(el, stop) { partyStop = () => { stop?.(); el.remove(); partyStop = null; }; }

// ---------- coin parties (v1.51) ----------
// A full-screen celebration on the Wild Week party's overlay: the spinning burst, falling coins and
// confetti, a bouncing Cheddar and a coin count-up. Used for the summit bonus and the one-time raise.
// rows: HTML for the card's middle; buttons: [[id, label, alt?, fn]]. Reduced motion: just the card.
export function coinParty({ title, total, sub, rows = '', buttons, cls = '' }) {
  partyStop?.();
  const rm = reduceMotion(), el = document.createElement('div');
  el.className = `wparty cparty${cls ? ` ${cls}` : ''}${rm ? ' still' : ''}`;
  el.innerHTML = `${rm ? '' : '<div class="wburst"></div><div class="wfly" id="cfly"></div>'}
    <div class="wwin cwin" role="dialog" aria-label="${esc(title)}">
      <div class="wdog">${cheddarLoaf(dressed())}</div>
      <h2>${title}</h2>
      <div class="wcoins"><b>+<span id="ccount">${rm ? fmtN(total) : 0}</span> ${coinIcon(true)}</b>${sub ? `<small>${sub}</small>` : ''}</div>
      ${rows}
      ${buttons.map(([id, label, alt]) => `<button class="cta${alt ? ' alt' : ''}" id="${id}">${label}</button>`).join('')}
    </div>`;
  document.body.appendChild(el);
  document.body.classList.add('sheeted');
  if (!rm) {
    let h = '';
    for (let k = 0; k < 40; k++) h += `<i class="conf" style="--x:${Math.random() * 100}%;--w:${8 + Math.random() * 10}px;--c:${RAINBOW[k % 6]};--t:${2 + Math.random() * 2.5}s;--d:${-Math.random() * 4}s;--r:${(Math.random() > 0.5 ? 1 : -1) * (200 + Math.random() * 500)}deg"></i>`;
    for (let k = 0; k < 22; k++) h += `<div class="fly wf ccoin" style="--x:${Math.random() * 94}%;--w:${24 + Math.random() * 22}px;--t:${2.2 + Math.random() * 2.4}s;--d:${-Math.random() * 5}s;--r:${(Math.random() > 0.5 ? 1 : -1) * 540}deg">${coinIcon(true)}</div>`;
    $('cfly').innerHTML = h;
    // Count up over about 1.6 s once the card has popped in (ease-out, so big numbers finish together).
    const t0 = performance.now() + 1100, dur = 1600;
    const step = (t) => {
      const x = $('ccount'); if (!x) return;
      const f = Math.min(1, Math.max(0, (t - t0) / dur));
      x.textContent = fmtN(Math.round(total * (1 - (1 - f) ** 3)));
      if (f < 1) requestAnimationFrame(step); else { x.parentElement.classList.add('done'); if (navigator.vibrate) navigator.vibrate([40, 40, 90]); }
    };
    requestAnimationFrame(step);
    // The rows slide in one after another.
    el.querySelectorAll('.crow').forEach((r, i) => (r.style.animationDelay = `${1.3 + i * 0.18}s`));
  }
  partyStop = () => { el.remove(); document.body.classList.remove('sheeted'); partyStop = null; };
  for (const [id, , , fn] of buttons) $(id).onclick = () => { partyStop?.(); fn?.(); };
}
// The summit of a Climb: a one-time bonus, never reduced by mistakes.
export function summitParty(bonus, done) {
  const climb = MODES[mode()].c;
  coinParty({ title: 'Summit! 🏔️', total: bonus,
    sub: `${CLIMB_LABEL[climb]} Climb: all ${CLIMB_HOLDS[climb]} holds climbed. A one-time summit bonus!`,
    buttons: [['cp-ok', 'Woohoo! 🎉', false, done]] });
}
// The one-time raise (v1.51): what the player has climbed so far and what each Climb earned.
// replay (v1.61): Settings' button shows it again, rebuilt; nothing is paid or saved.
export function raiseParty(r = db.raiseDue, replay = false) {
  const kid = isKid();
  const solved = (pre) => Object.keys(db.progress).filter((k) => k.startsWith(pre + ':') && (db.progress[k]?.solved || db.paid[k])).length;
  const dailies = Object.keys(db.progress).filter((k) => kindOf(k.split(':')[0]) === 'd' && db.progress[k]?.solvedAt).length;
  const yards = Object.keys(db.progress).filter((k) => kindOf(k.split(':')[0]) === 'b' && db.progress[k]?.solvedAt).length;
  const rows = r.climbs.map((c) => {
    const total = CLIMB_HOLDS[c.climb], done = Math.min(total, solved(c.climb)), pct = Math.round((done / total) * 100);
    return `<div class="crow"><div class="ctop"><b>${CLIMB_LABEL[c.climb]} Climb</b><span>${c.coins ? `+${fmtN(c.coins)}` : ''}</span></div>
      <div class="cbar"><i style="--p:${pct}%"></i></div><small>${done === total ? 'Summit reached! 🏔️' : `${done} of ${total} holds climbed`}</small>
      ${c.summit ? `<div class="csum">🏔️ Summit bonus <b>+${fmtN(c.summit)}</b></div>` : ''}</div>`;
  }).join('');
  const trail = [dailies && `${fmtN(dailies)} dail${dailies === 1 ? 'y' : 'ies'}`, yards && `${fmtN(yards)} bonus yard${yards === 1 ? '' : 's'}`].filter(Boolean);
  coinParty({ title: 'Coins got a raise!', total: r.coins,
    sub: replay ? 'for the Climbs you\'d already done (a replay: already in your coins)' : 'for the Climbs you\'ve already done',
    rows: `<div class="crows">${rows}</div>
      ${trail.length ? `<p class="ctrail">Plus ${trail.join(' and ')} solved. What a trail, ${esc(nm())}! 🐾</p>` : ''}
      <p class="cnew">${kid ? 'Puzzles pay more now, and higher holds pay the most!' : 'From now on everything pays double, higher holds pay more, and each mistake costs a share (1 → 75%, 2 → 50%, 3+ → 25%). Beat your own result to earn the difference.'}</p>`,
    buttons: [['cp-closet', `Shop the closet ${closetIcon()}`, false, () => renderCloset()], ['cp-ok', 'Later', true, () => renderHome()]] });
  if (!replay) { delete db.raiseDue; save(); } // shown: now it's done
}
export function wildSparks(rect, count) {
  for (let k = 0; k < count; k++) {
    const sp = document.createElement('div'), a = Math.random() * Math.PI * 2, d = rect.width * (0.35 + Math.random() * 0.5);
    sp.className = 'spark';
    sp.style.cssText = `left:${rect.left + rect.width / 2}px;top:${rect.top + rect.height / 2}px;--dx:${Math.cos(a) * d}px;--dy:${Math.sin(a) * d}px;--sz:${10 + Math.random() * 12}px;background:${SPARK_COLORS[k % SPARK_COLORS.length]};animation-delay:${Math.random() * 300}ms`;
    document.body.appendChild(sp);
    setTimeout(() => sp.remove(), 1600);
  }
}
// Extreme fireworks on one canvas: a rising trail, then a ring of sparks that fall and fade. About one
// every 0.5 s for the first 6 s, a three-burst finale, then one every 1.5-2 s. Returns a stop function.
export function fireworks(cv) {
  const ctx = cv.getContext('2d'), dpr = Math.min(2, devicePixelRatio || 1);
  let W = 0, H = 0;
  const size = () => { W = cv.clientWidth; H = cv.clientHeight; cv.width = W * dpr; cv.height = H * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0); };
  size();
  const cols = ['#FF5FA8', '#FF9F45', '#FFE14D', '#3FD98B', '#46B3FF', '#B36BFF', '#FFFFFF'];
  const rockets = [], sparks = [], t0 = performance.now();
  // Once the card is up it covers most of a phone, so bursts go where they can be seen: the band
  // above the card (mostly) or below it. Before it pops in, anywhere in the top half.
  const target = () => {
    const card = cv.parentElement.querySelector('.wwin')?.getBoundingClientRect(), box = cv.getBoundingClientRect();
    if (!card || (performance.now() - t0) < 1000) return H * (0.12 + Math.random() * 0.33);
    const top = card.top - box.top, bottom = box.bottom - card.bottom;
    if (top > 50 && (bottom < 70 || Math.random() < 0.65)) return 14 + Math.random() * (top - 24);
    if (bottom > 70) return card.bottom - box.top + 30 + Math.random() * (bottom - 50);
    return H * (0.06 + Math.random() * 0.1);
  };
  const launch = (big = false) => rockets.push({ x: W * (0.1 + Math.random() * 0.8), y: H + 10, ty: target(), v: H / (0.9 + Math.random() * 0.3), c: cols[Math.floor(Math.random() * 6)], big });
  const pop = (r) => {
    const k = r.big ? 90 : 56, sp = (r.big ? 230 : 160) * (0.85 + Math.random() * 0.3);
    for (let i = 0; i < k; i++) { const a = (i / k) * Math.PI * 2, v = sp * (0.7 + Math.random() * 0.3); sparks.push({ x: r.x, y: r.ty, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 1, c: Math.random() < 0.3 ? cols[Math.floor(Math.random() * 7)] : r.c }); }
  };
  let last = t0, nextAt = 0, finale = false, raf = 0, stopped = false;
  const frame = (now) => {
    if (stopped) return;
    raf = requestAnimationFrame(frame);
    if (document.hidden) { last = now; return; }
    const dt = Math.min(0.05, (now - last) / 1000), el = (now - t0) / 1000;
    last = now;
    if (cv.clientWidth !== W || cv.clientHeight !== H) size();
    if (el >= nextAt) {
      if (el < 6) { launch(); nextAt = el + 0.5; }
      else if (!finale) { finale = true; launch(true); setTimeout(() => launch(true), 180); setTimeout(() => launch(true), 360); nextAt = el + 2; }
      else { launch(); nextAt = el + 1.5 + Math.random() * 0.5; }
    }
    ctx.clearRect(0, 0, W, H);
    ctx.lineCap = 'round';
    for (let i = rockets.length - 1; i >= 0; i--) {
      const r = rockets[i], y0 = r.y;
      r.y -= r.v * dt;
      ctx.strokeStyle = r.c; ctx.lineWidth = 4; ctx.globalAlpha = 0.95;
      ctx.beginPath(); ctx.moveTo(r.x, Math.min(H, y0 + 26)); ctx.lineTo(r.x, r.y); ctx.stroke();
      if (r.y <= r.ty) { pop(r); rockets.splice(i, 1); }
    }
    for (let i = sparks.length - 1; i >= 0; i--) {
      const p = sparks[i];
      p.vx *= 1 - 1.6 * dt; p.vy = p.vy * (1 - 1.6 * dt) + 140 * dt; // drag and gravity
      p.x += p.vx * dt; p.y += p.vy * dt; p.life -= dt / 1.4;
      if (p.life <= 0) { sparks.splice(i, 1); continue; }
      ctx.globalAlpha = Math.max(0, p.life); ctx.fillStyle = p.c;
      ctx.beginPath(); ctx.arc(p.x, p.y, 3.6, 0, Math.PI * 2); ctx.fill();
      ctx.globalAlpha = Math.max(0, p.life) * 0.25; // soft glow
      ctx.beginPath(); ctx.arc(p.x, p.y, 8, 0, Math.PI * 2); ctx.fill();
    }
    ctx.globalAlpha = 1;
  };
  raf = requestAnimationFrame(frame);
  return () => { stopped = true; cancelAnimationFrame(raf); };
}
// Win show on the board: a rainbow wave rolls across the tiles from the top-left,
// the corgis hop, and each corgi throws off a burst of sparkles.
export function boardParty() {
  const board = $('board'), n = G.n;
  board.classList.add('party');
  [...board.children].forEach((el, i) => {
    el.style.setProperty('--d', `${(Math.floor(i / n) + (i % n)) * 70}ms`);
    el.classList.add('done', 'party');
  });
  setTimeout(() => board.classList.remove('party'), 3200);
  // Party time: every corgi puts on the equipped hat and face item (even with board dress-up off).
  const look = headLook(), hat = look.head || look.face;
  G.cells.forEach((v, i) => {
    if (v !== CORGI) return;
    if (hat) board.children[i].innerHTML = cheddarHead(look);
    const r = board.children[i].getBoundingClientRect();
    const cx = r.left + r.width / 2, cy = r.top + r.height / 2;
    const wave = (Math.floor(i / n) + (i % n)) * 70;
    for (let k = 0; k < 10; k++) {
      const s = document.createElement('div');
      s.className = 'spark';
      const ang = (k / 10) * Math.PI * 2 + Math.random() * 0.5, dist = r.width * (0.7 + Math.random() * 0.6);
      s.style.left = cx + 'px';
      s.style.top = cy + 'px';
      s.style.setProperty('--dx', Math.cos(ang) * dist + 'px');
      s.style.setProperty('--dy', Math.sin(ang) * dist + 'px');
      s.style.setProperty('--sz', 8 + Math.random() * 10 + 'px');
      s.style.background = SPARK_COLORS[(k + i) % SPARK_COLORS.length];
      s.style.animationDelay = wave + 250 + Math.random() * 300 + 'ms';
      document.body.appendChild(s);
      setTimeout(() => s.remove(), 2400);
    }
  });
}

export function celebrate() {
  const z = document.createElement('div');
  z.className = 'zoom';
  z.innerHTML = cheddarHead(headLook());
  document.body.appendChild(z);
  setTimeout(() => z.remove(), 2400);
  const emoji = ['💖', '🌈', '💜', '🧡', '✨', '🩷', '💛'];
  for (let k = 0; k < 28; k++) {
    const h = document.createElement('div');
    h.className = 'heart';
    h.textContent = emoji[k % emoji.length];
    h.style.left = Math.random() * 100 + 'vw';
    h.style.animationDuration = 1.8 + Math.random() * 1.8 + 's';
    h.style.animationDelay = Math.random() * 0.6 + 's';
    document.body.appendChild(h);
    setTimeout(() => h.remove(), 4500);
  }
}
