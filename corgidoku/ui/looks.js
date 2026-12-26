// How things look in the player's own style: Cheddar dressed up, corgi heads, scenes behind the app, frames round
// the board, the coin.
import { cheddarHead, coinIcon } from '../art.js';
import { item, outfit, scene, frame } from '../shop.js';
import { YARD_COLORS } from '../config.js';
import { $ } from './dom.js';
import { db } from './store.js';

// Coin amounts with the corgi coin icon in front, e.g. coin(245).
export const coin = (n) => `${coinIcon()}&#8239;${n}`;
// Cheddar in what the player has on (the Closet passes a preview look instead).
export const dressed = (worn = db.worn) => outfit(worn);
// What board corgis wear (when dressed up) and put on at the win party: the hat and the face item.
// Neck items don't show on a head.
export const headLook = () => { const o = dressed(); return { head: o.head, face: o.face }; };
export const boardHead = () => cheddarHead(db.settings.dressBoard ? headLook() : {});
// The shades on a Cheddar head, on a soft yard-colored tile.
export const shadesHead = (id) => `<span class="shead">${cheddarHead({ face: item(id).art })}</span>`;
export const pips = (k) => `<span class="pips">${[...Array(7)].map((_, i) => `<i class="${i < k ? 'on' : ''}"></i>`).join('')}</span>`;

// ---------- scenes & frames ----------
// The worn scene fills a fixed layer behind every screen (the play screen tints it in CSS).
// Dark scenes set body.dark so text on the picture turns light. id = a preview (the Closet).
export const wornScene = () => (db.scenes.includes(db.worn.scene) ? scene(db.worn.scene) : null);
export const wornFrame = () => (db.frames.includes(db.worn.frame) ? frame(db.worn.frame) : null);
export function applyScene(s = wornScene()) {
  const el = $('scene'), id = s?.id || '';
  if (el.dataset.id !== id) { el.innerHTML = s ? s.art : ''; el.dataset.id = id; }
  document.body.classList.toggle('scened', !!s);
  document.body.classList.toggle('dark', !!s?.dark);
}
// The top of a scene in a 3:4 box (the landmarks live in the top band).
export const sceneThumb = (s, big = false) => (s ? `<div class="sthumb${big ? ' big' : ''}">${s.art.replace('xMidYMid slice', 'xMidYMin slice')}</div>` : `<div class="sthumb pink${big ? ' big' : ''}"></div>`);
// A 4-point sparkle (same shape as the scene sparkles).
const SPARK = '<svg viewBox="-10 -10 20 20"><path d="M0 -9 Q1.6 -1.6 9 0 Q1.6 1.6 0 9 Q-1.6 1.6 -9 0 Q-1.6 -1.6 0 -9Z"/></svg>';
// Sparkles sit on the ring's corners and edges, never over the cells. [left %, top %, size px, delay ms]
const SPARKS = [[0, 0, 20, 0], [100, 0, 13, 220], [100, 100, 20, 110], [0, 100, 13, 330], [32, 0, 10, 160], [68, 100, 10, 270], [0, 55, 10, 400], [100, 42, 10, 60]];
export function frameWrap(f, inner, { mini = false, id = '' } = {}) {
  if (!f) return `<div class="bframe${mini ? ' mini' : ''}"${id ? ` id="${id}"` : ''}>${inner}</div>`;
  // Settings → Frame sparkles off: a still ring, no sparkles, no motion.
  const on = db.settings.sparkles;
  const sp = on ? SPARKS.filter((_, k) => !mini || k < 4).map(([x, y, sz, dl], i) => `<i class="fsp" style="left:${x}%;top:${y}%;--s:${mini ? Math.round(sz * 0.7) : sz}px;--dl:${dl}ms;--i:${i};--dx:${x ? 2 : -2}px;--dy:${y ? 2 : -2}px">${SPARK}</i>`).join('') : '';
  return `<div class="bframe framed f-${f.id}${mini ? ' mini' : ''}${on ? ' moving' : ''}"${id ? ` id="${id}"` : ''}><span class="fring"><i></i></span>${inner}${sp}</div>`;
}
export function twinkle(el = $('bframe')) {
  if (!el || !el.classList.contains('framed')) return;
  el.classList.remove('twinkle'); void el.offsetWidth; el.classList.add('twinkle');
  setTimeout(() => el.classList.remove('twinkle'), 2400);
}
// A little solved 4x4 board, for frame previews.
const MINI_REG = [0, 0, 1, 1, 0, 0, 1, 1, 2, 2, 3, 1, 2, 2, 3, 3], MINI_SOL = [1, 7, 8, 14];
export function miniBoard(f, w = 120) {
  const cells = MINI_REG.map((k, i) => `<div class="cell" style="background:${YARD_COLORS[k]}">${MINI_SOL.includes(i) ? cheddarHead() : ''}</div>`).join('');
  return `<div style="--mw:${w}px">${frameWrap(f, `<div class="mboard">${cells}</div>`, { mini: true })}</div>`;
}

// A corgi head in a saved outfit (the one worn at a solve, or another player's); fitHead = at the size Records' rows use.
export const headIn = (fit) => cheddarHead({ head: item(fit?.head)?.art || '', face: item(fit?.face)?.art || '' });
export const fitHead = (fit) => `<span class="rhead">${headIn(fit)}</span>`;
// Swap the frame around the board that's on screen (after "Use it" on the win board).
export function applyFrame() {
  const old = $('bframe'), board = $('board');
  if (!old || !board) return;
  const t = document.createElement('div');
  t.innerHTML = frameWrap(wornFrame(), '', { id: 'bframe' });
  const el = t.firstElementChild;
  old.replaceWith(el); el.prepend(board); twinkle(el);
}
