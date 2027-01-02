// Picking a puzzle: the Climb, Past days and the Bonus Yards card.
import { cheddarHead, coinIcon } from '../art.js';
import { CLIMB_HOLDS, holdPay, summitBonus, milestones, BONUS } from '../shop.js';
import { MODES } from '../config.js';
import { todayISO, addDays, pretty, clock, fmtN } from '../util.js';
import { $, show, sheet, closeSheet } from './dom.js';
import { isKid, db, prog } from './store.js';
import { BDATA, PUZ, mode, D, C, B, bonusUnlocked, ensureBonus, bonusBoard, bonusNext, dailyFor, climbLevel, everSolved } from './puzzles.js';
import { renderHome } from './home.js';
import { play } from './play.js';

// short: the half-width card next to the Climb on home (no room for "in progress").
export function bonusCard(id = 'go-bonus', short = false) {
  const k = bonusNext(), b = bonusBoard(mode(), k), p = prog(B(k));
  const sub = b ? `Yard ${k} · ${b.n}×${b.n}${p && !short ? ' · in progress' : ''}` : short ? 'Fetching…' : 'Fetching the yards…';
  return `<button class="big" id="${id}"><div class="ico" style="background:#FFF1C9">🦴</div>
    <div><b>Bonus Yards</b><span>${sub}</span></div></button>`;
}
export function playBonus() {
  ensureBonus().then((d) => { if (d) play(B(bonusNext())); });
}

// ---------- past days ----------
export function renderPast() {
  const t = todayISO();
  const first = PUZ.daily[0].date;
  const items = [];
  for (let d = t; d >= first; d = addDays(d, -1)) { // every day since the first one (only the last 45 until v1.80)
    const p = prog(D(d)), dp = dailyFor(d);
    items.push(`<button class="item" data-pid="${D(d)}">${d === t ? 'Today' : pretty(d)}<span>${dp.n}×${dp.n} ${everSolved(D(d)) ? '✓ ' + clock(p.best) : p ? '…' : ''}</span></button>`);
  }
  $('past').innerHTML = `<div class="bar"><button class="back">‹</button><h2>Past days</h2><span class="ghost"></span></div><div class="list">${items.join('')}</div>`;
  $('past').querySelector('.back').onclick = renderHome;
  $('past').querySelectorAll('[data-pid]').forEach((b) => (b.onclick = () => play(b.dataset.pid)));
  show('past');
}

// ---------- the climb ----------
const HOLD_COLORS = ['#FF5FA8', '#FF9F45', '#FFC93C', '#3FD98B', '#46B3FF', '#9B6BFF'];
export function renderClimb() {
  const total = PUZ.campaign.length, lvl = climbLevel();
  const step = 78, h = total * step + 40;
  const pos = (i) => ({ top: h - (i * step), left: i % 2 ? 62 : 22 + (i % 4 === 0 ? 8 : 0) }); // % of width for left
  let holds = '';
  for (let i = 1; i <= total; i++) {
    const p = pos(i);
    const cls = prog(C(i))?.solved ? 'solved' : i > lvl ? 'locked' : '';
    const n = PUZ.campaign[i - 1].n;
    holds += `<button class="hold ${cls}" data-i="${i}" style="top:${p.top}px;left:${p.left}%;background:${HOLD_COLORS[(i - 1) % HOLD_COLORS.length]}">${i}<small class="hsz">${n}×${n}</small></button>`;
  }
  // Scenes and frames still to earn on this climb, shown next to their hold: "Lava flow at hold 60".
  const byHold = {};
  for (const m of milestones(MODES[mode()].c)) {
    if ((m.kind === 'scene' ? db.scenes : db.frames).includes(m.it.id) || m.hold > total) continue;
    (byHold[m.hold] ||= []).push(m.kind === 'scene' ? m.it.name : `${m.it.name} frame`);
  }
  // The summit also opens Bonus Yards, and pays a one-time summit bonus (v1.51).
  const cpre = MODES[mode()].c, sb = !db.summits?.[cpre] && summitBonus(cpre, isKid());
  if (sb && CLIMB_HOLDS[cpre] === total) (byHold[total] ||= []).push(`${fmtN(sb)}\u00a0coins`);
  if (!bonusUnlocked() && BONUS[cpre]?.summit === total) (byHold[total] ||= []).push('Bonus\u00a0Yards');
  for (const [i, names] of Object.entries(byHold)) {
    const p = pos(Number(i));
    const side = p.left > 50 ? `right:calc(${100 - p.left}% + 10px)` : `left:calc(${p.left}% + 72px)`;
    holds += `<div class="mtag" style="top:${p.top + 4}px;${side}">🔒 ${names.join(' + ')}<small>at hold ${i}</small></div>`;
  }
  // Grown-ups see what the next hold pays (kids save up with the piggy bank instead of numbers).
  if (!isKid() && lvl <= total) { const p = pos(lvl); holds += `<div class="hpay" style="top:${p.top + 16}px;${p.left > 50 ? `left:calc(${p.left}% + 66px)` : `right:calc(${100 - p.left}% + 6px)`}">Next: ${coinIcon()}&#8239;${holdPay(cpre, lvl, false)}</div>`; }
  const cp = pos(Math.min(lvl, total));
  $('climb').innerHTML = `
    <div class="bar"><button class="back">‹</button><h2>${MODES[mode()].climb}</h2><span class="ghost"></span></div>
    ${bonusUnlocked() ? `<div class="climb-bonus">${bonusCard('go-bonus2')}</div>` : ''}
    <div class="summit">🏔️ Rainbow Summit</div>
    <div class="wall" style="height:${h + 40}px"><div class="rope"></div>${holds}
      <div class="climber" style="top:${cp.top - 46}px;left:calc(${cp.left}% + 2px)">${cheddarHead()}</div></div>
    <div class="summit">Base camp</div>`;
  $('climb').querySelector('.back').onclick = renderHome;
  if ($('go-bonus2')) $('go-bonus2').onclick = playBonus;
  if (bonusUnlocked() && !BDATA[mode()]) ensureBonus().then((d) => { if (d && $('climb').classList.contains('on') && $('go-bonus2')) $('go-bonus2').outerHTML = bonusCard('go-bonus2'), ($('go-bonus2').onclick = playBonus); });
  $('climb').querySelectorAll('.hold').forEach((b) => {
    b.onclick = () => { const i = Number(b.dataset.i); if (i <= lvl) play(C(i)); else sheet(`<h3>Not yet!</h3><p>Finish hold ${lvl} first, then Cheddar will climb higher.</p><button class="cta" id="okl">OK</button>`), ($('okl').onclick = closeSheet); };
  });
  show('climb');
  requestAnimationFrame(() => { $('climb').scrollTop = Math.max(0, cp.top - window.innerHeight / 2 + 120); });
}
