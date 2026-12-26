// The Closet's Paws tab: the two paws, their outlines and the motion patterns.
import { cheddarHead } from '../art.js';
import { PAWS, EDGES, MOTIONS, motionDelay, pawArt, pawSvg, pawSwatch } from '../pawart.js';
import {
  item, priceFor, PAW_NAMES, PAW_STARTERS, PAW_TIERS, EDGE_IDS, MOTION_IDS, pawColors, ownsPaw, ownsEdge, ownsMotion, setPaw, setEdge, setMotion, resetPaws,
  buy,
} from '../shop.js';
import { YARD_COLORS } from '../config.js';
import { esc } from '../util.js';
import { $, show, syncPaws, confirmSheet } from './dom.js';
import { isKid, db, save } from './store.js';
import { coin, applyScene } from './looks.js';
import { renderHome } from './home.js';
import { CLOSET_TABS, closetPick, setPick, renderCloset } from './closet.js';
import { zoomGoalOf } from './events/zoomies.js';

// The two paws on top (No corgi and Maybe), a little preview board with the chosen paws
// and the motion pattern, the outline for the chosen slot, the Motion patterns, then the catalog by tier.
// Tap a slot, then a paw: an owned paw goes in at once; one you don't own is tried on the preview with Buy.
export const PAW_KINDS = ['paw', 'edge', 'motion'];
let pawSlot = 0; // the loadout slot being changed
const slotLabel = (k) => PAW_NAMES[k];
// The preview board: 6x6 with six yards (warm ones included), two corgis, and both paws.
const PB_REG = 'aaabbbacabbbcccbdbccddddeeefdfeeefff', PB_COL = [5, 4, 6, 0, 2, 3], PB_CORGI = [8, 27];
function pawBoard(paws, edges, motion) {
  const n = 6;
  const cells = [...PB_REG].map((ch, i) => {
    const r = Math.floor(i / n), c = i % n, k = (r + 2 * c) % 5 > 2 ? 1 : 0, look = paws[k];
    const inner = PB_CORGI.includes(i) ? cheddarHead() : pawSvg(look, { edge: edges[k], pd: PAWS[look]?.anim ? motionDelay(motion, r, c, n) : 0 });
    return `<div class="cell" style="background:${YARD_COLORS[PB_COL[ch.charCodeAt(0) - 97]]}">${inner}</div>`;
  }).join('');
  return `<div class="pboard">${cells}</div>`;
}
// The Motion demo (v1.49): its own little board right under the Motion chips, so a pattern can be seen
// even when no animated paw is in the loadout. It uses the animated paws on the preview, else Ripple
// (its spreading ring shows the timing far better than a gentle Glow at this size).
const MOTION_TIPS = { together: 'Every animated paw beats at the same time.', wave: 'The beat sweeps across the board, corner to corner.', random: 'Each paw beats in its own time.', spiral: 'The beat swirls round the board.' };
function motionDemo(paws, motion) {
  const n = 6, looks = paws.filter((l) => PAWS[l]?.anim);
  const use = looks.length ? looks : ['ripple'];
  const cells = Array.from({ length: n * n }, (_, i) => {
    const r = Math.floor(i / n), c = i % n, look = use[(r + 2 * c) % use.length];
    return `<div class="cell" style="background:${YARD_COLORS[[2, 3, 4, 5, 8, 9][(r + c) % 6]]}">${pawSvg(look, { pd: motionDelay(motion, r, c, n) })}</div>`;
  }).join('');
  return `<div class="pmdemo">${cells}</div><p class="pnote"><b>${MOTIONS[motion].name}:</b> ${MOTION_TIPS[motion]}${looks.length ? '' : ' (Shown with Ripple paws: motion only changes animated paws.)'}</p>`;
}
export function renderPawCloset() {
  const kid = isKid();
  if (!db.seenPaws) { db.seenPaws = true; save(); } // the home pop-up stops once the tab's been seen
  const pick = closetPick || null, it = item(pick);
  // What the preview shows: the loadout, with the thing being looked at tried in the chosen slot.
  const paws = [...db.paws], edges = [...db.pawEdge];
  let motion = db.pawMotion;
  if (it?.slot === 'paw') { const j = paws.indexOf(it.look); if (j >= 0) paws[j] = paws[pawSlot]; paws[pawSlot] = it.look; }
  if (it?.slot === 'edge') edges[pawSlot] = it.edge;
  if (it?.slot === 'motion') motion = it.motion;
  const changed = db.paws.some((l, k) => l !== PAW_STARTERS[k]) || db.pawEdge.some(Boolean);
  const top = `<div class="ppanel">
    <div class="pload" role="group" aria-label="Your two paws">${paws.map((l, k) => `<button class="pslot${k === pawSlot ? ' on' : ''}" data-k="${k}" aria-label="${slotLabel(k)}: ${esc(PAWS[l]?.name || l)}"><span class="psw">${pawSwatch(l, edges[k])}</span><small>${slotLabel(k)}</small></button>`).join('')}</div>
    <p class="pnote">${pawSlot ? '<b>Maybe</b> marks an idea: a corgi might go here. Sniff ignores it.' : '<b>No corgi</b> marks a spot you\'re sure about. Sniff reads it.'} Tap one, then pick its look.</p>
    ${pawBoard(paws, edges, motion)}
    ${changed ? '<button class="preset" id="p-reset">Reset to starters</button>' : ''}</div>`;
  // Chips for outlines and motion patterns: on = what the preview shows; dashed = not yours yet.
  const chip = (attr, val, label, on, own, price) => `<button class="pchip${on ? ' on' : ''}${own ? '' : ' new'}" ${attr}="${val}">${label}${own ? '' : `<small>${coin(price)}</small>`}</button>`;
  let body = `<h4 class="ptier">Outline · ${slotLabel(pawSlot)}</h4><div class="pchips">${chip('data-e', '', 'None', !edges[pawSlot], true)}${EDGE_IDS.map((e) => chip('data-e', e, EDGES[e].name, edges[pawSlot] === e, ownsEdge(db, e), priceFor(item(`edge:${e}`), kid))).join('')}</div>
    <h4 class="ptier">Motion <small>for every animated paw on the board</small></h4><div class="pchips">${MOTION_IDS.map((m) => chip('data-m', m, MOTIONS[m].name, motion === m, ownsMotion(db, m), priceFor(item(`motion:${m}`), kid))).join('')}</div>
    ${motionDemo(paws, motion)}`;
  // One tile per paw; a theme's colors are swatches in the bottom bar, like outfit colors.
  let y = 0;
  const tile = (base) => {
    const cols = pawColors(base).map((c) => c.look);
    const inLoad = (l) => db.paws.indexOf(l);
    const shown = [it?.look, ...cols.filter((l) => inLoad(l) >= 0), ...cols.filter((l) => ownsPaw(db, l))].find((l) => l && l.split(':')[0] === base) || base;
    const at = inLoad(shown), own = ownsPaw(db, base);
    const goal = !own && PAWS[base]?.prize ? zoomGoalOf(`paw:${base}`) : null;
    const sub = at >= 0 ? slotLabel(at) : own ? 'Yours' : goal ? goal.short : coin(priceFor(item(`paw:${base}`), kid)) + (kid && db.goal && item(db.goal)?.look?.split(':')[0] === base ? ' ⭐' : '');
    const on = it?.slot === 'paw' ? it.look.split(':')[0] === base : paws[pawSlot].split(':')[0] === base;
    return `<button class="ctile ptile${on ? ' on' : ''}${goal ? ' locked wprize-t' : ''}" data-look="${base}"><div class="cthumb pwthumb" style="position:relative;background:${YARD_COLORS[[5, 4, 6, 0, 1, 2, 3, 7, 8, 9][y++ % 10]]}"><svg viewBox="0 0 40 40">${pawArt(shown)}</svg>${goal ? '<span class="lock">🔒</span>' : ''}</div>
      <b>${esc(PAWS[base]?.name || base)}</b><small class="${goal ? 'at' : ''}">${sub}</small>${PAWS[base]?.prize && own ? '<em class="wtag">Zoomies Week 2026</em>' : ''}${cols.length ? `<i class="cdots">${pawColors(base).map((c) => `<span style="background:${c.dot}"></span>`).join('')}</i>` : ''}</button>`;
  };
  for (const t of PAW_TIERS) {
    // Event prizes (v1.65): earned ones, plus during Zoomies Week the ones still possible (locked, with progress). Never for kids.
    const paws = t.prize ? t.paws.filter((l) => ownsPaw(db, l) || (!kid && zoomGoalOf(`paw:${l}`))) : t.paws;
    if (paws.length) body += `<h4 class="ptier">${t.name}${t.price ? ` · ${coin(priceFor(t, kid))}` : ''}</h4>${t.note ? `<p class="pnote">${t.note}</p>` : ''}<div class="cgrid">${paws.map(tile).join('')}</div>`;
  }
  body += `<p class="csoon" style="margin-top:12px">Extra colors of a theme are ${coin(priceFor({ price: 100 }, kid))} each once you have it. Looks only change how your marks are drawn: Sniff always reads No corgi and ignores Maybe.</p>`;
  // The bottom bar: a theme's colors, then Buy / Save up for what's being looked at.
  let action = '';
  // (the paw being looked at, else the one in the chosen slot)
  const barLook = it?.slot === 'paw' ? it.look : it ? null : db.paws[pawSlot], barIt = barLook && item(`paw:${barLook}`);
  const cols = barLook ? pawColors(barLook) : [];
  if (cols.length) action += `<div class="csw" role="group" aria-label="Colors">${cols.map((c) => {
    const own = ownsPaw(db, c.look), on = c.look === barLook, at = db.paws.indexOf(c.look);
    return `<button class="sw${on ? ' on' : ''}${own ? '' : ' new'}" data-look="${c.look}" aria-label="${c.name}${at >= 0 ? `, in ${slotLabel(at)}` : own ? ', yours' : ''}" style="--c:${c.dot}">${at >= 0 ? '✓' : ''}</button>`;
  }).join('')}<small>${esc(barIt.name)}${ownsPaw(db, barLook) ? '' : ` · ${barIt.variant ? 'new color' : 'not yours yet'}`}</small></div>`;
  if (it?.prize && !db.owned.includes(it.id)) action += `<button class="cta alt" disabled>🔒 ${zoomGoalOf(it.id)?.text || 'A Zoomies Week prize'}</button>`;
  else if (it && !db.owned.includes(it.id) && it.price) {
    const cost = priceFor(it, kid);
    if (it.variant && !db.owned.includes(it.needs)) action += `<button class="cta alt" disabled>Get ${esc(item(it.needs).name.toLowerCase())} first, then colors are ${coin(cost)}</button>`;
    else if (db.coins >= cost) action += `<button class="cta" id="c-buy">Buy ${esc(it.name.toLowerCase())} for ${coin(cost)}</button>`;
    else if (kid) action += db.goal === it.id ? `<button class="cta alt" disabled>⭐ Saving up for this · ${cost - db.coins} more to go</button>` : `<button class="cta" id="c-goal">⭐ Save up for this</button>`;
    else action += `<button class="cta alt" disabled>${coin(cost)} · ${cost - db.coins} more coins to go</button>`;
  }
  applyScene();
  $('closet').innerHTML = `
    <div class="bar"><button class="back">‹</button><h2>Closet</h2><span class="coins still">${coin(db.coins)}</span></div>
    ${top}
    <div class="ctabs">${CLOSET_TABS.map(([k, l]) => `<button class="ctab${k === 'paws' ? ' on' : ''}" data-t="${k}">${l}</button>`).join('')}</div>
    <div class="cbody">${body}</div>
    <div class="cact">${action}</div>`;
  const C = $('closet');
  const again = (keepPick = false) => { if (!keepPick) setPick(undefined); renderPawCloset(); };
  C.querySelector('.back').onclick = () => { setPick(undefined); applyScene(); renderHome(); };
  C.querySelectorAll('.ctab').forEach((b) => (b.onclick = () => renderCloset(b.dataset.t)));
  C.querySelectorAll('.pslot').forEach((b) => (b.onclick = () => { pawSlot = Number(b.dataset.k); again(); }));
  // A paw you own goes into the chosen slot (swapping if it's in another one); others are tried on.
  const putOrTry = (look) => { if (ownsPaw(db, look)) { setPaw(db, pawSlot, look); save(); again(); } else { setPick(`paw:${look}`); again(true); } };
  C.querySelectorAll('.ptile').forEach((b) => (b.onclick = () => {
    const base = b.dataset.look, cols = pawColors(base).map((c) => c.look);
    if (!ownsPaw(db, base)) return putOrTry(base);
    // A theme you own: keep the color that's in a slot, else the theme's own look.
    putOrTry(cols.find((l) => db.paws.includes(l)) || base);
  }));
  C.querySelectorAll('.csw .sw').forEach((b) => (b.onclick = () => putOrTry(b.dataset.look)));
  C.querySelectorAll('[data-e]').forEach((b) => (b.onclick = () => {
    const e = b.dataset.e || null;
    if (ownsEdge(db, e)) { setEdge(db, pawSlot, e); save(); again(); } else { setPick(`edge:${e}`); again(true); }
  }));
  C.querySelectorAll('[data-m]').forEach((b) => (b.onclick = () => {
    const m = b.dataset.m;
    if (ownsMotion(db, m)) { setMotion(db, m); save(); again(); } else { setPick(`motion:${m}`); again(true); }
    // Bring the demo into view, clear of the Buy bar.
    C.querySelector('.pmdemo')?.scrollIntoView({ block: 'center', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  }));
  if ($('p-reset')) $('p-reset').onclick = () => confirmSheet('Reset to starters?', 'No corgi goes back to plum and Maybe to blue, with no outlines. Everything you bought stays yours.', () => { resetPaws(db); save(); again(); });
  if ($('c-goal')) $('c-goal').onclick = () => { db.goal = pick; save(); again(true); };
  if ($('c-buy')) $('c-buy').onclick = () => {
    const cost = priceFor(it, kid);
    confirmSheet(`Buy ${it.name.toLowerCase()}?`, `It costs ${coin(cost)}. You have ${coin(db.coins)}.`, () => {
      // Bought things go on at once: a paw into the chosen slot, an outline on it, a motion for the board.
      if (buy(db, it.id, kid)) { it.slot === 'paw' ? setPaw(db, pawSlot, it.look) : it.slot === 'edge' ? setEdge(db, pawSlot, it.edge) : setMotion(db, it.motion); save(); }
      again();
    });
  };
  show('closet');
  syncPaws(C);
}
