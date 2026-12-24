// The Closet: outfits, scenes and frames. (The Paws tab is closet-paws.js.)
import { cheddarLoaf } from '../art.js';
import {
  ITEMS, SLOTS, item, colorsOf, baseId, ownsLine, priceFor, WILD, wildTier, wildOn, wildCount, CLIMBS, SCENES, FRAMES, scene, frame, earnable, unlockAt, buy,
} from '../shop.js';
import { esc, todayISO } from '../util.js';
import { $, show, confirmSheet } from './dom.js';
import { isKid, db, save } from './store.js';
import { coin, dressed, wornScene, wornFrame, applyScene, sceneThumb, miniBoard } from './looks.js';
import { renderHome } from './home.js';
import { renderPawCloset } from './closet-paws.js';
import { zoomGoalOf } from './events/zoomies.js';

// Big Cheddar preview on top, tabs below. Tapping an owned item wears it; tapping one you don't
// own previews it, with Buy at the bottom. Scenes and frames come only from the Climb: never a Buy button.
export const CLOSET_TABS = [['head', 'Head'], ['neck', 'Neck'], ['face', 'Face'], ['paws', 'Paws'], ['scenes', 'Scenes'], ['frames', 'Frames']];
export let closetTab = 'head', closetPick = undefined; // undefined = show what's worn
export function setPick(id) { closetPick = id; }
function wearIt(key, id) {
  if (id) db.worn[key] = id; else delete db.worn[key];
  save(); closetPick = undefined; applyScene(); renderCloset();
}
export function renderCloset(tab = closetTab, pickId) {
  if (tab !== closetTab) closetPick = undefined;
  if (pickId !== undefined) closetPick = pickId;
  closetTab = tab;
  if (tab === 'paws') return renderPawCloset();
  const slot = SLOTS.includes(tab) ? tab : null;
  const kind = tab === 'scenes' ? 'scene' : tab === 'frames' ? 'frame' : null;
  const kid = isKid();
  const look = { ...db.worn };
  let body = '', action = '', preview = '', pick = null;
  if (slot) {
    pick = closetPick !== undefined ? closetPick : db.worn[slot] || null;
    look[slot] = pick;
    // One tile per item; its colors are swatches in the bottom bar. The tile shows the color you're
    // looking at, else the one you wear, else one you own.
    const shown = (it) => {
      const mine = colorsOf(it.id).map((c) => c.id).filter((id) => db.owned.includes(id));
      for (const id of [pick, db.worn[slot], ...(db.owned.includes(it.id) ? [it.id] : []), ...mine]) if (id && baseId(id) === it.id) return item(id);
      return it;
    };
    const tile = (it) => {
      const owned = !it || ownsLine(db, it.id), worn = it ? baseId(db.worn[it.slot]) === it.id : !db.worn[slot];
      // Wild Week prizes: a locked tile with the deadline and progress instead of a price.
      const prize = it?.prize && !owned;
      const goal = prize && it.event === 'zoom' ? zoomGoalOf(it.id) : null;
      const sub = worn ? 'Wearing' : owned ? (it ? 'Yours' : '') : prize ? (it.event === 'zoom' ? goal?.short || 'Zoomies prize' : it.event === 'thanks' ? 'Thank-you gift' : `Wild Week prize · ends ${WILD.endsShort}<br>${Math.min(7, wildCount(db, it.prize))} of 7 ${wildTier(it.prize).name}`) : coin(priceFor(it, kid)) + (kid && baseId(db.goal) === it.id ? ' ⭐' : '');
      const v = it && shown(it);
      return `<button class="ctile${(it ? it.id : null) === baseId(pick) ? ' on' : ''}${prize ? ' locked wprize-t' : ''}" data-id="${it ? it.id : ''}">
        <div class="cthumb" style="position:relative">${it ? `<svg viewBox="${v.thumb}">${v.art}</svg>` : '<span>🚫</span>'}${prize ? '<span class="lock">🔒</span>' : ''}</div>
        <b>${it ? it.name : 'Nothing'}</b><small class="${prize ? 'at' : ''}">${sub}</small>${it?.prize && owned ? `<em class="wtag${it.event === 'thanks' ? ' dtag' : ''}">${it.event === 'zoom' ? 'Zoomies Week 2026' : it.event === 'thanks' ? 'Thank-you gift · Dec 2026' : 'Wild Week 2026'}</em>` : ''}${it?.colors ? `<i class="cdots">${colorsOf(it.id).map((c) => `<span style="background:${c.dot}"></span>`).join('')}</i>` : ''}</button>`;
    };
    // Wild Week shades: earned ones stay forever; unearned ones only show during the week (never for kids).
    // Zoomies Week prizes (v1.65): earned ones stay forever; during the week (Dec 14 to the final) the ones still
    // possible show locked, with what's left to do (zoomGoal). Never for kids.
    // The thank-you gift (v1.67): only once owned, never as a locked tile.
    const list = ITEMS.filter((x) => x.slot === slot && (!x.prize || db.owned.includes(x.id) || (!kid && x.event !== 'thanks' && (x.event === 'zoom' ? !!zoomGoalOf(x.id) : wildOn(todayISO())))));
    body = list.length ? `<div class="cgrid">${tile(null)}${list.map(tile).join('')}</div>`
      : `<p class="csoon">Cheddar's tailor is still sewing. New ${tab} things are coming soon!</p>`;
    const it = item(pick);
    // Colors of the picked item: owned ones go on with a tap, others preview (and can be bought).
    const cols = it ? colorsOf(it.id) : [];
    if (cols.length) action += `<div class="csw" role="group" aria-label="Colors">${cols.map((c) => {
      const own = db.owned.includes(c.id), on = c.id === pick, wear = c.id === db.worn[slot];
      return `<button class="sw${on ? ' on' : ''}${own ? '' : ' new'}" data-id="${c.id}" aria-label="${c.name}${wear ? ', wearing' : own ? ', yours' : ''}" style="--c:${c.dot}">${wear ? '✓' : ''}</button>`;
    }).join('')}<small>${esc(it.name)}${db.owned.includes(it.id) ? '' : ` · ${it.variant ? 'new color' : 'not yours yet'}`}</small></div>`;
    // Owned things go on with a tap (see the tile handler), so only things to buy need a button.
    if (it?.prize && !db.owned.includes(it.id)) action += it.event === 'zoom' ? `<button class="cta alt" disabled>🔒 ${zoomGoalOf(it.id)?.text || 'A Zoomies Week prize'}</button>` : it.event === 'thanks' ? '<button class="cta alt" disabled>📦 A thank-you gift</button>' : `<button class="cta alt" disabled>🔒 Solve all 7 ${wildTier(it.prize).name} Wild puzzles by ${WILD.ends} · ${Math.min(7, wildCount(db, it.prize))} of 7</button>`;
    else if (it && !db.owned.includes(it.id)) {
      const cost = priceFor(it, kid);
      // A new color needs the item first.
      if (it.variant && !ownsLine(db, it.id)) action += `<button class="cta alt" disabled>Get the ${item(it.base).name.toLowerCase()} first, then colors are ${coin(priceFor(it, kid))}</button>`;
      else if (db.coins >= cost) action += `<button class="cta" id="c-buy">Buy for ${coin(cost)}</button>`;
      // Kids can't afford it yet: they can make it their piggy bank goal.
      else if (kid) action += db.goal === it.id ? `<button class="cta alt" disabled>⭐ Saving up for this · ${cost - db.coins} more to go</button>`
        : `<button class="cta" id="c-goal">⭐ Save up for this</button>`;
      else action += `<button class="cta alt" disabled>${coin(cost)} · ${cost - db.coins} more coins to go</button>`;
    }
  } else {
    // Scenes and frames: earned ones can be used, locked ones show where to earn them.
    // A kid only sees what their climbs can give (no Extreme).
    const all = (kind === 'scene' ? SCENES : FRAMES).filter((x) => earnable(x, kid));
    const mine = kind === 'scene' ? db.scenes : db.frames;
    const worn = kind === 'scene' ? wornScene() : wornFrame();
    pick = closetPick !== undefined ? closetPick : worn?.id || null;
    const it = kind === 'scene' ? scene(pick) : frame(pick);
    const has = !it || mine.includes(it.id);
    const tile = (x) => {
      const own = !x || mine.includes(x.id), on = (x ? x.id : null) === pick, using = (x ? x.id : null) === (worn?.id || null);
      const thumb = kind === 'scene' ? sceneThumb(x) : `<div class="fthumb">${miniBoard(x, 54)}</div>`;
      const at = x && unlockAt(x, kid), sub = using ? 'Using' : own ? (x ? 'Yours' : '') : `${CLIMBS[at.climb]}<br>hold ${at.hold}`;
      return `<button class="ctile tall${on ? ' on' : ''}${own ? '' : ' locked'}" data-id="${x ? x.id : ''}">
        <div class="cthumb" style="position:relative">${thumb}${own ? '' : '<span class="lock">🔒</span>'}</div>
        <b>${x ? x.name : kind === 'scene' ? 'Pink' : 'No frame'}</b><small class="${own ? '' : 'at'}">${sub}</small></button>`;
    };
    body = `<div class="cgrid">${tile(null)}${all.map(tile).join('')}</div>
      <p class="csoon" style="margin-top:12px">${kind === 'scene' ? 'Scenes are pictures behind the whole app. Earn them on the Climb: they can never be bought.' : 'Reach the top of a Climb to earn a sparkly frame for the board.'}</p>`;
    if (!has) action = `<button class="cta alt" disabled>🔒 Earn it at ${unlockAt(it, kid).label}</button>`;
    // Scenes preview behind the whole Closet; frames preview around a little board.
    if (kind === 'scene') applyScene(has ? it : worn);
    else preview = `<div class="cpreview fr">${miniBoard(has ? it : worn, 130)}</div>`;
  }
  if (kind !== 'scene') applyScene();
  $('closet').innerHTML = `
    <div class="bar"><button class="back">‹</button><h2>Closet</h2><span class="coins still">${coin(db.coins)}</span></div>
    ${preview || `<div class="cpreview">${cheddarLoaf(dressed(look))}</div>`}
    <div class="ctabs">${CLOSET_TABS.map(([k, l]) => `<button class="ctab${k === tab ? ' on' : ''}" data-t="${k}">${l}</button>`).join('')}</div>
    <div class="cbody">${body}</div>
    <div class="cact">${action}</div>`;
  $('closet').querySelector('.back').onclick = () => { closetPick = undefined; applyScene(); renderHome(); };
  $('closet').querySelectorAll('.ctab').forEach((b) => (b.onclick = () => renderCloset(b.dataset.t)));
  // Tap something you own (or Nothing / Pink / No frame) and it goes on right away, no button.
  // Tap something you don't own yet to preview it and see Buy, Save up, or where to earn it.
  $('closet').querySelectorAll('.ctile').forEach((b) => (b.onclick = () => {
    let id = b.dataset.id || null;
    let mine = !id || (slot ? ownsLine(db, id) : (kind === 'scene' ? db.scenes : db.frames).includes(id));
    // An item you own in some color: keep the color you wear, else put on one you own.
    if (slot && id && mine) id = baseId(db.worn[slot]) === id ? db.worn[slot] : db.owned.includes(id) ? id : colorsOf(id).find((c) => db.owned.includes(c.id)).id;
    if (mine) wearIt(slot || kind, id);
    else { closetPick = id; renderCloset(); }
  }));
  $('closet').querySelectorAll('.sw').forEach((b) => (b.onclick = () => {
    const id = b.dataset.id;
    if (db.owned.includes(id)) wearIt(slot, id); else { closetPick = id; renderCloset(); }
  }));
  const buyB = $('c-buy'), goal = $('c-goal');
  if (goal) goal.onclick = () => { db.goal = pick; save(); renderCloset(); };
  if (buyB) buyB.onclick = () => {
    const it = item(pick), cost = priceFor(it, kid);
    confirmSheet(`Buy the ${it.name.toLowerCase()}?`, `It costs ${coin(cost)}. You have ${coin(db.coins)}.`, () => {
      if (buy(db, it.id, kid)) { db.worn[slot] = it.id; save(); }
      renderCloset();
    });
  };
  show('closet');
}
