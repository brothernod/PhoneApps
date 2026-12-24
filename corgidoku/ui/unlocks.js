// "New scene!", "New shades!", "New paw!": one sheet per thing just earned.
import { cheddarLoaf, closetIcon } from '../art.js';
import { pawSvg } from '../pawart.js';
import { wildTier } from '../shop.js';
import { $, sheet, closeSheet } from './dom.js';
import { db, save } from './store.js';
import { dressed, applyScene, sceneThumb, twinkle, miniBoard, applyFrame } from './looks.js';
import { renderCloset } from './closet.js';
import { zmName } from './events/zoomies.js';

// Goggles and paws, earned by finishing runs: one sheet each.
export function zprizeSheet(list, done) {
  const [{ it }, ...rest] = list;
  const next = () => { closeSheet(); if (rest.length) zprizeSheet(rest, done); else done?.(); };
  const isPaw = it.slot === 'paw';
  sheet(`<div class="wnew">${isPaw ? `<div class="zpawbig">${pawSvg(it.look)}</div>` : cheddarLoaf({ ...dressed(), face: it.art })}</div>
    <h3>${isPaw ? 'New paw! 🐾' : 'Racing goggles! 🥽'}</h3>
    <p><b>${it.name}</b> ${isPaw ? `is yours, for all 7 ${zmName({ zoomcozy: 'cozy', zoomhard: 'hard', zoomext: 'extreme' }[it.look])} runs` : 'are yours, for racing on Monday'}: a Zoomies Week 2026 prize. ${isPaw ? 'It' : 'They'} can't be bought, and ${isPaw ? 'it stays' : 'they stay'} in your closet forever.</p>
    <button class="cta" id="zp-use">${isPaw ? `Try it in the Closet ${closetIcon()}` : 'Wear them'}</button><button class="cta alt" id="zp-later">Later</button>`);
  $('zp-use').onclick = () => { if (isPaw) { closeSheet(); renderCloset('paws', it.id); } else { db.worn.face = it.id; save(); next(); } };
  $('zp-later').onclick = next;
}
// "New shades!": after the party, one sheet per pair, with Wear them / Later.
export function shadesSheet(list, done) {
  const [{ it }, ...rest] = list;
  const next = () => { closeSheet(); if (rest.length) shadesSheet(rest, done); else if (done) done(); };
  sheet(`<div class="wnew">${cheddarLoaf({ ...dressed(), face: it.art })}</div>
    <h3>New shades! 🕶️</h3>
    <p><b>${it.name}</b> are yours: a Wild Week 2026 prize, for all 7 ${wildTier(it.prize).name} Wild puzzles. They can't be bought, and they stay in your closet forever.</p>
    <button class="cta" id="sh-wear">Wear them</button><button class="cta alt" id="sh-later">Later</button>`);
  $('sh-wear').onclick = () => { db.worn.face = it.id; save(); next(); };
  $('sh-later').onclick = next;
}

// "New scene: Lava flow!" with a preview and Use it, one sheet per unlock, then done() (the win sheet).
// The launch sync (progress made before scenes existed) shows several at once on one sheet.
export function unlockSheet(list, done) {
  // Wild Week shades get their own "New shades!" sheet first.
  const sh = list.filter((x) => x.kind === 'shades'), rest0 = list.filter((x) => x.kind !== 'shades');
  if (sh.length) return shadesSheet(sh, () => (rest0.length ? unlockSheet(rest0, done) : done?.()));
  // Zoomies Week goggles and paws get their own sheets too.
  const zp = list.filter((x) => x.kind === 'zprize'), rest1 = list.filter((x) => x.kind !== 'zprize');
  if (zp.length) return zprizeSheet(zp, () => (rest1.length ? unlockSheet(rest1, done) : done?.()));
  const finish = () => { closeSheet(); if (done) done(); };
  if (!done && list.length > 1) {
    sheet(`<h3>Climb rewards! 🏔️</h3>
      <p>Your climbing already earned these. Scenes go behind the whole app; frames go around the board.</p>
      <div class="ulist">${list.map(({ kind, it }) => `<div>${kind === 'scene' ? sceneThumb(it) : `<div class="fthumb" style="margin:0 auto 4px">${miniBoard(it, 54)}</div>`}${kind === 'scene' ? it.name : `${it.name} frame`}</div>`).join('')}</div>
      <button class="cta" id="u-open">Pick in the closet ${closetIcon()}</button><button class="cta alt" id="u-later">Later</button>`);
    $('u-open').onclick = () => { closeSheet(); renderCloset(list[0].kind === 'scene' ? 'scenes' : 'frames'); };
    $('u-later').onclick = closeSheet;
    return;
  }
  const [{ kind, it }, ...rest] = list;
  const next = () => (rest.length ? unlockSheet(rest, done) : finish());
  sheet(`${kind === 'scene' ? sceneThumb(it, true) : `<div style="display:flex;justify-content:center;padding:10px 0 8px">${miniBoard(it, 130)}</div>`}
    <h3>New ${kind}: ${it.name}!</h3>
    <p>${kind === 'scene' ? 'A picture for behind the whole app. Cheddar loves it already.' : 'You reached the summit! A sparkly frame for the board.'}</p>
    <button class="cta" id="u-use">Use it</button><button class="cta alt" id="u-later">Not now</button>`);
  if (kind === 'frame') twinkle($('sheet').querySelector('.bframe'));
  $('u-use').onclick = () => { db.worn[kind] = it.id; save(); if (kind === 'scene') applyScene(); else applyFrame(); next(); };
  $('u-later').onclick = next;
}
