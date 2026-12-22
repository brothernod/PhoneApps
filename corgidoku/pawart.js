// Corgidoku paw looks (v1.47): the five free starter paws, and the paws sold in the Closet's Paws tab.
// Pure strings (no DOM), so shop.js and the node tests can import it.
//
// How a paw is drawn
// - Every paw lives in the 40x40 space of the original paw mark (art.js paw()): a pad ellipse and four
//   toe circles. PAW_D is that shape as one path; the hidden <svg> in pawDefs holds it once as #pw-d,
//   with a clip path (#pw-clip) and an "outside the paw" mask (#pw-out). Paws reference these with
//   <use href="#pw-d"> and url(#...) instead of carrying their own copies: up to 100 cells share them.
// - A paw's own gradients, patterns and clip paths go in its `defs` (ids start with pw-<id>-). They're
//   added to the same hidden svg once.
// - `fill` is the paw's drawing. pawSvg() wraps it in <g class="pw pw-<id>"> and adds the outline
//   (White / Black edge) behind it when the slot has one.
// - Animated parts carry class "pa" and a rule in the paw's `css` with `animation-delay: var(--pd, 0s)`:
//   --pd is the per-cell delay of the board's motion pattern (Wave, Random, Spiral; Together = 0).
//   Their resting attributes are the still look, shown with Reduce Motion or Paw motion off.
// - `over: true` marks a paw that may draw past its 40x40 box (the specials); bought paws' svgs are
//   overflow:visible and the cell clips them.
// - Starters with no outline are the exact markup of today's paw (plum at opacity .5, the rest .9).
import { paw } from './art.js';

export const PAW_D = 'M11.5 26a8.5 7 0 1 0 17 0a8.5 7 0 1 0-17 0Z'
  + 'M6.4 17a3.6 3.6 0 1 0 7.2 0a3.6 3.6 0 1 0-7.2 0Z'
  + 'M12.9 11a3.6 3.6 0 1 0 7.2 0a3.6 3.6 0 1 0-7.2 0Z'
  + 'M19.9 11a3.6 3.6 0 1 0 7.2 0a3.6 3.6 0 1 0-7.2 0Z'
  + 'M26.4 17a3.6 3.6 0 1 0 7.2 0a3.6 3.6 0 1 0-7.2 0Z';
// Pad and toe centers, for paws that decorate each pad (Jelly's shine, Polka's dots...).
export const PADS = { pad: { cx: 20, cy: 26, rx: 8.5, ry: 7 }, toes: [[10, 17], [16.5, 11], [23.5, 11], [30, 17]], r: 3.6 };

const use = (attrs = '') => `<use href="#pw-d" ${attrs}/>`;
const PLUM = '#5B2A6E';

// ---------- the catalog's looks ----------
// starter: free, today's look. name: shown in the Closet; word: used in messages ("Cleared the gold paws").
// dot: the color dot on tiles and swatches.
export const PAWS = {};
const add = (id, p) => { PAWS[id] = { id, css: '', defs: '', anim: false, over: false, ...p }; };

const STARTERS = [['plum', 'Plum', PLUM], ['blue', 'Blue', '#1F5FE0'], ['green', 'Green', '#13924A'], ['orange', 'Orange', '#F07C00'], ['magenta', 'Magenta', '#B0179A']];
for (const [id, name, c] of STARTERS) {
  add(id, { name, word: id, dot: c, color: c, starter: true, opacity: id === 'plum' ? 0.5 : 0.9, fill: use(`fill="${c}" opacity="${id === 'plum' ? 0.5 : 0.9}"`) });
  // Bold: today's color at full strength, not see-through.
  add(`bold-${id}`, { name: `Bold ${id}`, word: `bold ${id}`, dot: c, fill: use(`fill="${c}"`) });
}
// Solid colors. White and Sky carry a thin outline of their own so they show on pale yards.
// paint-order: the stroke goes under the fill, so only its outer half shows and toe overlaps stay clean.
for (const [id, name, c, line] of [['white', 'White', '#FFFFFF', PLUM], ['charcoal', 'Charcoal', '#2E2A36'], ['navy', 'Navy', '#1B2A6B'],
  ['teal', 'Teal', '#0E8C8C'], ['chocolate', 'Chocolate', '#6B3A1E'], ['sky', 'Sky', '#4FB8FF', '#1F5FE0']]) {
  add(id, { name, word: id, dot: c, fill: use(`fill="${c}"${line ? ` stroke="${line}" stroke-width="2.6" stroke-linejoin="round" paint-order="stroke"` : ''}`) });
}

// ---------- outlines (bought once, picked per slot) ----------
export const EDGES = { white: { name: 'White edge', color: '#FFFFFF' }, black: { name: 'Black edge', color: '#1A1720' } };
const edgeEl = (edge, masked) => use(`fill="none" stroke="${EDGES[edge].color}" stroke-width="4.5" stroke-linejoin="round"${masked ? ' mask="url(#pw-out)"' : ''}`);

// ---------- motion patterns (board-wide) ----------
// Paid patterns only change the timing: a per-cell animation-delay (--pd).
export const MOTIONS = { together: { name: 'Together' }, wave: { name: 'Wave' }, random: { name: 'Random' }, spiral: { name: 'Spiral' } };
const PERIOD = 2.4; // seconds: one beat of the patterns
// Seconds of delay for cell (r, c) on an n x n board.
export function motionDelay(pattern, r, c, n) {
  if (pattern === 'wave') return (r + c) * 0.2;
  if (pattern === 'random') { const x = Math.sin((r * n + c + 1) * 12.9898) * 43758.5453; return (x - Math.floor(x)) * PERIOD; }
  if (pattern === 'spiral') {
    const m = (n - 1) / 2, a = Math.atan2(r - m, c - m); // -pi..pi around the board's center
    return ((a + Math.PI) / (2 * Math.PI)) * PERIOD + Math.hypot(r - m, c - m) * 0.08;
  }
  return 0;
}

// ---------- the shared defs and CSS ----------
const BASE_DEFS = `<path id="pw-d" d="${PAW_D}"/>
<clipPath id="pw-clip" clipPathUnits="userSpaceOnUse"><use href="#pw-d"/></clipPath>
<mask id="pw-out" maskUnits="userSpaceOnUse" x="-10" y="-10" width="60" height="60"><rect x="-10" y="-10" width="60" height="60" fill="#fff"/><use href="#pw-d" fill="#000"/></mask>`;
const BASE_CSS = `
.pw .pa{transform-box:fill-box;transform-origin:center}
.pstill .pw .pa,.pshadow .pa{animation:none!important}
.pshadow .fx{display:none}
body.sheeted .screen .pw .pa,html.hid .pw .pa{animation-play-state:paused!important}
@media (prefers-reduced-motion: reduce){.pw .pa{animation:none!important}}`;
// One hidden svg with every def, added to the page once (not display:none: some browsers won't paint
// gradients or clips defined inside a hidden svg).
export const pawDefs = () => `<svg width="0" height="0" style="position:absolute" aria-hidden="true" focusable="false"><defs>${BASE_DEFS}${Object.values(PAWS).map((p) => p.defs).join('')}</defs></svg>`;
export const pawCss = () => BASE_CSS + Object.values(PAWS).map((p) => p.css).join('\n');

// Add looks drawn elsewhere (the texture, 3D, animated and special paws below are merged into this file;
// the render sheet in tools/ uses this to try drafts).
export function addPaws(list) { for (const [id, p] of Object.entries(list)) add(id, p); }

// ---------- Textures: gold, pride, checkerboard ----------
{
  // Texture paws, group A (v1.47 draft): gold, pride, checker. Still, fully opaque, 900 coins each.
  // Each is clipped to the paw (url(#pw-clip)) and carries its own thin edge so it reads on every yard.
  const EDGE = (c, w = 2.4) => `<use href="#pw-d" fill="${c}" stroke="${c}" stroke-width="${w}" stroke-linejoin="round"/>`;

  addPaws({
    // Metallic gold: a diagonal light-to-deep gradient, a soft glint band, and a dark bronze edge.
    gold: {
      name: 'Gold', word: 'gold', dot: '#F2C230',
      defs: `<linearGradient id="pw-gold-g" gradientUnits="userSpaceOnUse" x1="7" y1="7" x2="33" y2="33">`
        + `<stop offset="0" stop-color="#FFF1A8"/><stop offset=".38" stop-color="#F2C230"/><stop offset=".52" stop-color="#FFE27A"/><stop offset=".66" stop-color="#E0AA22"/><stop offset="1" stop-color="#B8820E"/></linearGradient>`,
      fill: `<use href="#pw-d" fill="url(#pw-gold-g)" stroke="#8A5A08" stroke-width="2.4" stroke-linejoin="round" paint-order="stroke"/>`,
    },
    // Pride: six horizontal stripes across the paw (top to bottom), with a thin plum edge.
    pride: {
      name: 'Pride', word: 'pride', dot: '#FF8C00',
      defs: '',
      fill: EDGE('#5B2A6E') + `<g clip-path="url(#pw-clip)">`
        + ['#E40303', '#FF8C00', '#FFED00', '#008026', '#004DFF', '#750787']
          .map((c, i) => `<rect x="0" y="${(7.4 + i * 4.27).toFixed(2)}" width="40" height="${i === 5 ? 6 : 4.4}" fill="${c}"/>`).join('')
        + `</g>`,
    },
    // Checkerboard: black and white 7-unit squares, with a near-black edge so the white squares stay inside the paw.
    checker: {
      name: 'Checkerboard', word: 'checkerboard', dot: '#1A1720',
      defs: `<pattern id="pw-checker-p" patternUnits="userSpaceOnUse" x="9.75" y="11.5" width="14" height="14">`
        + `<rect width="14" height="14" fill="#fff"/><rect width="7" height="7" fill="#1A1720"/><rect x="7" y="7" width="7" height="7" fill="#1A1720"/></pattern>`,
      fill: `<use href="#pw-d" fill="url(#pw-checker-p)" stroke="#1A1720" stroke-width="2.4" stroke-linejoin="round" paint-order="stroke"/>`,
    },
  });
}

// ---------- Textures: cow, polka dot, watermelon ----------
{
  // Corgidoku v1.47 texture paws, group B: Cow (+ Black cow), Polka dot (+ White polka dot), Watermelon.
  // Still paws (no motion), fully opaque. Patterns are clipped to the paw with url(#pw-clip).
  // Each carries its own edge (paint-order="stroke", so only the outer half of the stroke shows).

  const PLUM = '#5B2A6E';
  const INK = '#1A1720';
  const base = (fill, edge, w = 2.4) => `<use href="#pw-d" fill="${fill}" stroke="${edge}" stroke-width="${w}" stroke-linejoin="round" paint-order="stroke"/>`;

  // Cow spots: one big blob over the left of the pad, one over the lower right of the pad,
  // and the top-right toe fully dark.
  const COW_SPOTS = '<path d="M9.5 21.5c2.4-2.6 6.6-2.2 8.2.6c1.5 2.7-.4 5.8-3.4 6.3c-2.1.4-3.4 2.2-5.2 1.4c-1.9-.9-1.8-6.1.4-8.3Z"/>'
    + '<path d="M22.4 27.6c1.2-2 4.1-2.6 6.2-1.6c2.4 1.1 2.4 4.4.6 6.4c-1.4 1.6-4.9 2.2-6.6.8c-1.3-1.1-1.1-4.1-.2-5.6Z"/>'
    + '<circle cx="23.5" cy="11" r="4.2"/>';
  const cow = (body, spot, edge) => `${base(body, edge)}<g clip-path="url(#pw-clip)" fill="${spot}">${COW_SPOTS}</g>`;

  // Polka: one dot per toe, three on the pad.
  const POLKA_DOTS = '<circle cx="10" cy="17" r="1.9"/><circle cx="16.5" cy="11" r="1.9"/><circle cx="23.5" cy="11" r="1.9"/><circle cx="30" cy="17" r="1.9"/>'
    + '<circle cx="15.6" cy="24.6" r="2.4"/><circle cx="24.4" cy="24.6" r="2.4"/><circle cx="20" cy="29.8" r="2.4"/>';
  const polka = (body, dot, edge) => `${base(body, edge)}<g fill="${dot}">${POLKA_DOTS}</g>`;

  // Watermelon: coral-red flesh, a dark green rind as the edge with a pale green band just inside it, black seeds.
  const MELON_SEEDS = '<ellipse cx="15.4" cy="24.6" rx="1" ry="1.6" transform="rotate(-25 15.4 24.6)"/>'
    + '<ellipse cx="21.4" cy="23.4" rx="1" ry="1.6" transform="rotate(10 21.4 23.4)"/>'
    + '<ellipse cx="25.6" cy="27.6" rx="1" ry="1.6" transform="rotate(30 25.6 27.6)"/>'
    + '<ellipse cx="18.2" cy="29.4" rx="1" ry="1.6" transform="rotate(-15 18.2 29.4)"/>';

  addPaws({
    cow: {
      name: 'Cow', word: 'cow', dot: '#FFFFFF',
      fill: cow('#FFFFFF', INK, INK),
    },
    'cow:black': {
      name: 'Black cow', word: 'black cow', dot: INK,
      fill: cow(INK, '#FFFFFF', INK),
    },
    polka: {
      name: 'Polka dot', word: 'polka dot', dot: '#FF7CC8',
      fill: polka('#FF7CC8', '#FFFFFF', PLUM),
    },
    'polka:white': {
      name: 'White polka dot', word: 'white polka dot', dot: '#FFFFFF',
      fill: polka('#FFFFFF', '#FF4FA8', PLUM),
    },
    watermelon: {
      name: 'Watermelon', word: 'watermelon', dot: '#FF5A5F',
      fill: base('#FF5A5F', '#1E7A2E', 2.8)
        + '<use href="#pw-d" fill="none" stroke="#B8EE8A" stroke-width="1.6" stroke-linejoin="round" clip-path="url(#pw-clip)"/>'
        + `<g fill="${INK}">${MELON_SEEDS}</g>`,
    },
  });
}

// ---------- 3D finishes: puffy, jelly, clay, in plum, pink, blue and green ----------
{
  // Corgidoku v1.47: the three "3D finish" paws (900 coins each), each in plum, pink, blue and green.
  // Puffy: every pad inflated (radial gradient, light top-left, dark rim) with a soft drop shadow.
  // Jelly: glossy gummy candy (solid color, a darker blob low in each pad, a big white shine top-left, shadow).
  // Clay: pressed modeling clay (matte color, inner bevel: light band top-left, dark band bottom-right).
  // All still and fully opaque. One helper (finish) builds a finish from a color set so the colors stay consistent.

  const PAD = { cx: 20, cy: 26, rx: 8.5, ry: 7 };
  const TOES = [[10, 17], [16.5, 11], [23.5, 11], [30, 17]];
  const R = 3.6;
  const SHADOW = '#2A0B36'; // dark plum, at 28%

  // Color sets: light (highlight), base, deep (jelly's inner blob), dark (rim and outline),
  // and clay's own chalkier set: clay (body), lit (top-left band), shade (bottom-right band).
  const COLORS = {
    plum: { name: 'Plum', light: '#C792DB', base: '#7A3A93', deep: '#55206A', dark: '#3A1049', clay: '#A673BA', lit: '#DDBCEA', shade: '#6A3381' },
    pink: { name: 'Pink', light: '#FFCDEA', base: '#FF7CC8', deep: '#E0509F', dark: '#8C1A62', clay: '#EE6FB0', lit: '#FFCCE6', shade: '#B82A73' },
    blue: { name: 'Blue', light: '#B5DCFF', base: '#2F86F0', deep: '#1A5CC4', dark: '#0E3480', clay: '#5E98EE', lit: '#C6DFFF', shade: '#2B62C2' },
    green: { name: 'Green', light: '#B8F2A6', base: '#36B24A', deep: '#1E8634', dark: '#0C5420', clay: '#78C87C', lit: '#C2EDBA', shade: '#2F8A3C' },
  };

  const f = (n) => +n.toFixed(2);
  // A rotated ellipse as path data (so many shines can share one <path>).
  function ell(cx, cy, rx, ry, deg = 0) {
    const a = (deg * Math.PI) / 180, dx = rx * Math.cos(a), dy = rx * Math.sin(a);
    return `M${f(cx - dx)} ${f(cy - dy)}A${rx} ${ry} ${deg} 1 0 ${f(cx + dx)} ${f(cy + dy)}A${rx} ${ry} ${deg} 1 0 ${f(cx - dx)} ${f(cy - dy)}Z`;
  }
  // The five pads as separate shapes (so a bounding-box gradient lands on each pad).
  const pads = (attrs) => `<ellipse cx="${PAD.cx}" cy="${PAD.cy}" rx="${PAD.rx}" ry="${PAD.ry}" ${attrs}/>`
    + TOES.map(([x, y]) => `<circle cx="${x}" cy="${y}" r="${R}" ${attrs}/>`).join('');
  const use = (attrs) => `<use href="#pw-d" ${attrs}/>`;
  const shadow = use(`fill="${SHADOW}" opacity=".28" transform="translate(1.2 2)"`);

  function finish(kind, key) {
    const c = COLORS[key];
    const id = key === 'plum' ? kind : `${kind}:${key}`;
    const css = id.replace(/:/g, '-');
    const P = `pw-${css}-`;
    const Kind = kind[0].toUpperCase() + kind.slice(1);
    const name = key === 'plum' ? Kind : `${c.name} ${kind}`;
    let fill = '', defs = '';
    if (kind === 'puffy') {
      defs = `<radialGradient id="${P}g" cx=".5" cy=".5" r=".55" fx=".3" fy=".26">`
        + `<stop offset="0" stop-color="${c.light}"/><stop offset=".38" stop-color="${c.base}"/>`
        + `<stop offset=".8" stop-color="${c.deep}"/><stop offset="1" stop-color="${c.dark}"/></radialGradient>`;
      fill = shadow + pads(`fill="url(#${P}g)" stroke="${c.dark}" stroke-width="1.2" paint-order="stroke"`);
    } else if (kind === 'jelly') {
      const blob = ell(PAD.cx + 0.8, PAD.cy + 2.4, 5.2, 3.4) + TOES.map(([x, y]) => ell(x + 0.6, y + 1.2, 2.2, 1.7)).join('');
      const shine = ell(15.6, 22.6, 3.4, 1.9, -28) + TOES.map(([x, y]) => ell(x - 1.1, y - 1.2, 1.5, 1, -35)).join('');
      fill = shadow + use(`fill="${c.base}" stroke="${c.dark}" stroke-width="1.6" stroke-linejoin="round" paint-order="stroke"`)
        + `<path d="${blob}" fill="${c.deep}"/><path d="${shine}" fill="#fff"/>`;
    } else {
      fill = use(`fill="${c.clay}" stroke="${c.dark}" stroke-width="2.2" stroke-linejoin="round" paint-order="stroke"`)
        + `<g clip-path="url(#pw-clip)" fill="none" stroke-width="1.7" stroke-linejoin="round">`
        + use(`stroke="${c.shade}" transform="translate(-.95 -.95)"`)
        + use(`stroke="${c.lit}" transform="translate(.95 .95)"`) + `</g>`
        // a thumbprint pressed into the pad (only shows big, in the Closet)
        + `<path d="M15.2 27.6a4.8 3.6 0 0 1 9.6 0M16.9 28a3.1 2.2 0 0 1 6.2 0M18.6 28.3a1.4 .9 0 0 1 2.8 0" fill="none" stroke="${c.shade}" stroke-width=".8" stroke-linecap="round" opacity=".55"/>`;
    }
    return [id, { name, word: name.toLowerCase(), dot: kind === 'clay' ? c.clay : c.base, fill, defs, css: '', anim: false, over: false }];
  }

  const out = {};
  for (const kind of ['puffy', 'jelly', 'clay']) for (const key of Object.keys(COLORS)) { const [id, p] = finish(kind, key); out[id] = p; }
  addPaws(out);
}

// ---------- Animated: glow (purple, pink, mint), shining gold, pride wave ----------
{
  // Corgidoku v1.47 draft: the three animated paws (1,500 coins). Merged into pawart.js later.
  // Shared shape: #pw-d (the whole paw), url(#pw-clip) (clip to the paw).
  const PLUM = '#5B2A6E';

  // ---------- Glow: a light halo that breathes behind a paw that gently swells ----------
  // Halo: the paw shape stroked wide in a light tint (stays inside 40x40: about 3..37).
  // Still look: halo at .6, paw at scale 1.
  const glow = (cssid, name, word, paw, halo, edge) => ({
    name, word, dot: paw, anim: true,
    fill: `<use href="#pw-d" class="pa pw-${cssid}-h" fill="none" stroke="${halo}" stroke-width="6.5" stroke-linejoin="round" opacity=".6"/>`
      + `<use href="#pw-d" class="pa pw-${cssid}-p" fill="${paw}" stroke="${edge}" stroke-width="1.6" stroke-linejoin="round" paint-order="stroke"/>`,
    defs: '',
    css: `
  @keyframes pw${cap(cssid)}Halo{0%,100%{opacity:.3}50%{opacity:.9}}
  @keyframes pw${cap(cssid)}Swell{0%,100%{transform:scale(.88)}50%{transform:scale(1.06)}}
  .pw-${cssid} .pw-${cssid}-h{animation:pw${cap(cssid)}Halo 2.4s ease-in-out infinite;animation-delay:var(--pd,0s)}
  .pw-${cssid} .pw-${cssid}-p{transform-box:view-box;transform-origin:20px 21px;animation:pw${cap(cssid)}Swell 2.4s ease-in-out infinite;animation-delay:var(--pd,0s)}`,
  });
  function cap(s) { return s.split('-').map((w) => w[0].toUpperCase() + w.slice(1)).join(''); }

  addPaws({
    glow: glow('glow', 'Glow', 'glow', '#7A2FF0', '#C69BFF', '#3E1680'),
    'glow:pink': glow('glow-pink', 'Pink glow', 'pink glow', '#FF7FCF', '#FFC4E4', '#8E1458'),
    'glow:mint': glow('glow-mint', 'Mint glow', 'mint glow', '#12C48E', '#B4FFE2', '#07684B'),

    // ---------- Shining gold: the Gold paw with a white bar that sweeps across now and then ----------
    // 2.4 s loop: the sweep takes 0.9 s (0..37.5%), then the bar rests off the paw, invisible.
    // Still look: a soft resting glint across the pad (so it never looks just like Gold).
    shine: {
      name: 'Shining gold', word: 'shining gold', dot: '#F2C230', anim: true,
      defs: '<linearGradient id="pw-shine-g" x1="0" y1="0" x2="1" y2="1">'
        + '<stop offset="0" stop-color="#FFF1A8"/><stop offset=".5" stop-color="#F2C230"/><stop offset="1" stop-color="#B8820E"/></linearGradient>',
      fill: '<use href="#pw-d" fill="url(#pw-shine-g)" stroke="#8A5A08" stroke-width="2.4" stroke-linejoin="round" paint-order="stroke"/>'
        + '<g clip-path="url(#pw-clip)"><polygon class="pa fx pw-shine-bar" points="9,36 15,36 26,6 20,6" fill="#fff" opacity=".4"/></g>',
      css: `
  @keyframes pwShineSweep{0%{transform:translateX(-22px);opacity:0}5%{opacity:.6}32%{opacity:.6}37.5%{transform:translateX(28px);opacity:0}100%{transform:translateX(28px);opacity:0}}
  .pw-shine .pw-shine-bar{animation:pwShineSweep 2.4s ease-in-out infinite;animation-delay:var(--pd,0s)}`,
    },

    // ---------- Pride wave: pride stripes that scroll upward through the paw ----------
    // One rect, filled by a repeating hard-stop gradient: one set of 6 stripes spans y 7..34 (27 units);
    // the rect is two sets tall and moves up by one set in 3 s, linear, so the loop is seamless.
    // Still look: the first set in place, like a still pride paw.
    pridewave: {
      name: 'Pride wave', word: 'pride wave', dot: '#FF8C00', anim: true,
      defs: '<linearGradient id="pw-pridewave-g" gradientUnits="userSpaceOnUse" x1="0" y1="7" x2="0" y2="34" spreadMethod="repeat">'
        + ['#E40303', '#FF8C00', '#FFED00', '#008026', '#004DFF', '#750787'].map((c, i) =>
          `<stop offset="${(i / 6).toFixed(4)}" stop-color="${c}"/><stop offset="${((i + 1) / 6).toFixed(4)}" stop-color="${c}"/>`).join('')
        + '</linearGradient>',
      fill: `<use href="#pw-d" fill="${PLUM}" stroke="${PLUM}" stroke-width="2.4" stroke-linejoin="round"/>`
        + '<g clip-path="url(#pw-clip)"><rect class="pa pw-pridewave-s" x="4" y="7" width="32" height="54" fill="url(#pw-pridewave-g)"/></g>',
      css: `
  @keyframes pwPridewaveScroll{from{transform:translateY(0)}to{transform:translateY(-27px)}}
  .pw-pridewave .pw-pridewave-s{animation:pwPridewaveScroll 3s linear infinite;animation-delay:var(--pd,0s)}`,
    },
  });
}

// ---------- Specials: fireworks, ripple, holo ----------
{
  // Corgidoku special paws, group A (v1.47 draft): fireworks, ripple, holo. 2,000 coins each.
  // Merged into pawart.js later. Shapes come from #pw-d / #pw-clip in the shared defs.
  const PLUM = '#5B2A6E';
  const edged = (fill, line, w = 2.4) => `<use href="#pw-d" fill="${fill}" stroke="${line}" stroke-width="${w}" stroke-linejoin="round" paint-order="stroke"/>`;

  // Fireworks: 8 spark lines around the paw's middle (20,22), radius 16..22, drawn behind the paw so
  // the burst starts hidden under it. Resting (still) look: the group at scale 1, sparks just outside the paw.
  const SPARK_COLORS = ['#F5A800', '#FF3D9A', '#1F9BFF', '#0FBF85'];
  const sparks = Array.from({ length: 8 }, (_, i) => {
    const a = (i * 45 - 90) * Math.PI / 180, c = Math.cos(a), s = Math.sin(a);
    const r1 = 16, r2 = 22, f = (n) => +n.toFixed(2);
    return `<line x1="${f(20 + c * r1)}" y1="${f(22 + s * r1)}" x2="${f(20 + c * r2)}" y2="${f(22 + s * r2)}" stroke="${SPARK_COLORS[i % 4]}"/>`;
  }).join('');

  // Holo: a diagonal rainbow foil band. Gradient vector (0,0)->(15,15) repeats every 30 units along x,
  // so translating the band 30 units loops seamlessly.
  const HOLO_STOPS = [['#FF3FA4', 0], ['#FF3FA4', 0.06], ['#FFC400', 0.2], ['#FFC400', 0.26], ['#19D99A', 0.4], ['#19D99A', 0.46], ['#2EA8FF', 0.6], ['#2EA8FF', 0.66], ['#8A4BFF', 0.8], ['#8A4BFF', 0.86], ['#FF3FA4', 1]];

  addPaws({
    fireworks: {
      name: 'Fireworks', word: 'fireworks', dot: '#7B2CBF', anim: true, over: true,
      fill: `<g class="pa fx pw-fireworks-burst" fill="none" opacity=".75" stroke-width="3" stroke-linecap="round">${sparks}</g>${edged('#7B2CBF', '#FFFFFF')}`,
      css: `.pw-fireworks .pw-fireworks-burst{transform-box:view-box;transform-origin:20px 22px;animation:pwFireworksBurst 2.4s cubic-bezier(.2,.7,.3,1) infinite;animation-delay:var(--pd,0s)}
  @keyframes pwFireworksBurst{0%{transform:scale(.3);opacity:0}15%{opacity:.85}35%{opacity:.85}75%{transform:scale(1.5);opacity:0}100%{transform:scale(1.5);opacity:0}}`,
    },
    ripple: {
      name: 'Ripple', word: 'ripple', dot: '#9B6BFF', anim: true, over: true,
      fill: `<circle class="pa fx pw-ripple-ring" cx="20" cy="22" r="17" fill="none" stroke="#9B6BFF" stroke-width="2.5" opacity=".4"/>${edged(PLUM, '#FFFFFF')}`,
      css: `.pw-ripple .pw-ripple-ring{transform-box:view-box;transform-origin:20px 22px;animation:pwRippleRing 2.4s ease-out infinite;animation-delay:var(--pd,0s)}
  @keyframes pwRippleRing{0%{transform:scale(.9);opacity:0}8%{opacity:.9}85%{transform:scale(1.9);opacity:0}100%{transform:scale(1.9);opacity:0}}`,
    },
    holo: {
      name: 'Holo', word: 'holo', dot: '#2EA8FF', anim: true,
      defs: `<linearGradient id="pw-holo-foil" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="15" y2="15" spreadMethod="repeat">${HOLO_STOPS.map(([c, o]) => `<stop offset="${o}" stop-color="${c}"/>`).join('')}</linearGradient>
  <linearGradient id="pw-holo-glint" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset=".5" stop-color="#fff" stop-opacity=".85"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>`,
      fill: `${edged('#8A4BFF', PLUM, 2)}<g clip-path="url(#pw-clip)"><rect class="pa pw-holo-band" x="-30" y="4" width="70" height="32" fill="url(#pw-holo-foil)"/>`
        + `<polygon class="pa fx pw-holo-glint" points="14,4 22,4 16,36 8,36" fill="url(#pw-holo-glint)" opacity=".55"/></g>`,
      css: `.pw-holo .pw-holo-band{animation:pwHoloBand 3.6s linear infinite;animation-delay:var(--pd,0s)}
  .pw-holo .pw-holo-glint{animation:pwHoloGlint 4.8s ease-in-out infinite;animation-delay:var(--pd,0s)}
  @keyframes pwHoloBand{from{transform:translateX(0)}to{transform:translateX(30px)}}
  @keyframes pwHoloGlint{0%{transform:translateX(-22px);opacity:0}55%{transform:translateX(-22px);opacity:0}60%{opacity:.9}80%{opacity:.9}85%{transform:translateX(24px);opacity:0}100%{transform:translateX(24px);opacity:0}}`,
    },
  });
}

// ---------- Specials: neon marquee, disco ----------
{
  // Corgidoku special paws, group B (v1.47 draft): neon, disco. 2,000 coins each.
  // Merged into pawart.js later. Shapes come from #pw-d / #pw-clip in the shared defs.

  // ---------- Neon marquee ----------
  // A dark navy paw with a soft pink tube glow round its edge (the paw stroked under its own fill, so the
  // outer half of the stroke shows), and a ring of light-pink marquee dots running round each part.
  // The dots are drawn on an ellipse + 4 circles (the 5 subpaths of the paw), each with its own pathLength
  // so the dot pitch divides every loop exactly: toes pathLength 16 (4 dots), pad 36 (9 dots), pattern
  // 4 units. Animating stroke-dashoffset 0 -> -4 (one pattern) loops seamlessly. 1.2 s, linear.
  // Still look: the dots in place (dashoffset 0).
  const NEON_LIGHT = '#FFE3F7';
  const ring = (el, len) => `<${el} class="pa pw-neon-r" pathLength="${len}"/>`;
  const neonDots = ring('ellipse cx="20" cy="26" rx="9.9" ry="8.4"', 36)
    + [[10, 17], [16.5, 11], [23.5, 11], [30, 17]].map(([x, y]) => ring(`circle cx="${x}" cy="${y}" r="5"`, 16)).join('');

  // ---------- Disco ----------
  // A silver mirror-tile paw (a 10x10 pattern of four 5-unit tiles in slightly different silvers on a
  // #8C90A0 grid) with a dark slate edge so it shows on pale yards. Three soft light spots (pink, sky,
  // gold radial gradients) sit 120 degrees apart round (20,23) and the group turns once every 4.8 s,
  // clipped to the paw, like light off a mirror ball. Still look: the spots resting on the top toes,
  // lower left and lower right of the pad.
  const spot = (id, c) => `<radialGradient id="pw-disco-${id}"><stop offset="0" stop-color="${c}" stop-opacity=".8"/>`
    + `<stop offset=".5" stop-color="${c}" stop-opacity=".45"/><stop offset="1" stop-color="${c}" stop-opacity="0"/></radialGradient>`;
  const SPOTS = [['pink', '#FF3FAE', -90], ['sky', '#2FB2FF', 30], ['gold', '#FFC21A', 150]];
  const spotEls = SPOTS.map(([id, , deg]) => {
    const a = deg * Math.PI / 180, f = (n) => +n.toFixed(2);
    return `<circle cx="${f(20 + Math.cos(a) * 8.5)}" cy="${f(23 + Math.sin(a) * 8.5)}" r="6.5" fill="url(#pw-disco-${id})"/>`;
  }).join('');

  addPaws({
    neon: {
      name: 'Neon marquee', word: 'neon', dot: '#FF5FD2', anim: true, over: true,
      fill: '<use href="#pw-d" fill="none" stroke="#FF5FD2" stroke-width="8" stroke-linejoin="round" stroke-opacity=".16"/>'
        + '<use href="#pw-d" fill="#1C1A3A" stroke="#FF5FD2" stroke-width="5" stroke-linejoin="round" stroke-opacity=".6" paint-order="stroke"/>'
        + `<g fill="none" stroke="${NEON_LIGHT}" stroke-width="1.6" stroke-linecap="round" stroke-dasharray="0.01 3.99">${neonDots}</g>`,
      css: `.pw-neon .pw-neon-r{animation:pwNeonRun 1.2s linear infinite;animation-delay:var(--pd,0s)}
  @keyframes pwNeonRun{from{stroke-dashoffset:0}to{stroke-dashoffset:-4}}`,
    },
    disco: {
      name: 'Disco', word: 'disco', dot: '#C9CCD6', anim: true, over: true,
      defs: '<pattern id="pw-disco-tiles" patternUnits="userSpaceOnUse" x="0.5" y="0.5" width="10" height="10">'
        + '<rect width="10" height="10" fill="#C9CCD6"/><rect x="5" width="5" height="5" fill="#ECEEF3"/><rect y="5" width="5" height="5" fill="#B2B6C3"/>'
        + '<rect x="5" y="5" width="5" height="5" fill="#D6D9E1"/>'
        + '<path d="M0 0H10M0 5H10M0 0V10M5 0V10" stroke="#8C90A0" stroke-width=".9" fill="none"/></pattern>'
        + SPOTS.map(([id, c]) => spot(id, c)).join(''),
      fill: '<use href="#pw-d" fill="url(#pw-disco-tiles)" stroke="#3E4152" stroke-width="2.6" stroke-linejoin="round" paint-order="stroke"/>'
        + `<g clip-path="url(#pw-clip)"><g class="pa pw-disco-s">${spotEls}</g></g>`,
      css: `.pw-disco .pw-disco-s{transform-box:view-box;transform-origin:20px 23px;animation:pwDiscoSpin 4.8s linear infinite;animation-delay:var(--pd,0s)}
  @keyframes pwDiscoSpin{from{transform:rotate(0deg)}to{transform:rotate(360deg)}}`,
    },
  });
}

// ---------- Zoomies Week prize paws (v1.65) ----------
// The paw in the mode's color (plum outline, so it reads on its own-color yard) dashing right, three speed
// streaks trailing on its left. The paw stays where every paw sits, so White/Black edges line up.
// Streaks: plum-outlined tapered dashes (round head, pointed tail) about 2 units clear of the paw. Every
// 1.6 s each one shoots out of the paw (grows from its head), holds, then drifts left and fades. They fire
// .26 s apart; the stagger is baked into each streak's own keyframes, so every delay is plain var(--pd,0s).
// The paw nudges forward half a unit as they fire. Accents: Cozy's streaks are rainbow, Extreme has a
// twinkling spark. Still look: all three streaks full length, the paw in place, Extreme's spark full size.
{
  const T = 1.6; // seconds per loop
  const H = 3.4; // streak height at its round head
  // [center y, tail x, head x]: the round head reaches head x + H/2.
  const STREAKS = [[23.6, 2.2, 7.6], [28.2, 0.6, 7.4], [32.8, 1.8, 8.2]];
  const f = (n) => +n.toFixed(2);
  const pct = (n) => `${f(n)}%`;
  // Streak i (transform origin at its head), over its own 62% of the loop starting at OFF[i]: short and
  // clear -> full, holds, drifts left and fades; hidden the rest of the loop. Middle fires first, then top,
  // then bottom, .26 s apart, so one to three streaks show at almost every moment (none for the last 6%).
  const OFF = [16, 0, 32], A = 62;
  const keys = STREAKS.map((_, i) => {
    const o = OFF[i], at = (k) => pct(o + A * k);
    return `@keyframes pwZoomiesStreak${i + 1}{${o ? `0%,${pct(o)}` : '0%'}{transform:translateX(1px) scaleX(.35);opacity:0}${at(0.15)}{opacity:1}`
      + `${at(0.4)}{transform:translateX(0) scaleX(1);opacity:1}${at(0.58)}{transform:translateX(-.5px) scaleX(1);opacity:1}`
      + `${at(1)},100%{transform:translateX(-2.6px) scaleX(.7);opacity:0}}`;
  }).join('\n  ');
  const SHARED_CSS = `
  ${keys}
  @keyframes pwZoomiesNudge{0%,100%{transform:translateX(0)}18%{transform:translateX(.5px)}50%{transform:translateX(0)}}
  @keyframes pwZoomiesSpark{0%,100%{transform:scale(.55) rotate(0deg);opacity:.5}30%{transform:scale(1.15) rotate(45deg);opacity:1}60%{transform:scale(.8) rotate(90deg);opacity:.85}}`;
  const streak = (id, i, fill) => {
    const [y, x1, x2] = STREAKS[i], r = H / 2;
    return `<path class="pa fx pw-${id}-s${i + 1}" d="M${x2} ${f(y - r)}A${r} ${r} 0 0 1 ${x2} ${f(y + r)}L${x1} ${y}Z" fill="${fill}"/>`;
  };
  const SPARK = 'M34 2.6L35.1 5.9L38.4 7L35.1 8.1L34 11.4L32.9 8.1L29.6 7L32.9 5.9Z';
  const MODES = [
    ['zoomcozy', 'Cozy zoomies', '#FF5FA8', ['#FFD23F', '#5FE0B0', '#6FC8FF']],
    ['zoomhard', 'Hard zoomies', '#FF9F45'],
    ['zoomext', 'Extreme zoomies', '#9B6BFF', null, true],
  ];
  MODES.forEach(([id, name, c, tints, spark], m) => {
    const s = (i) => streak(id, i, tints ? tints[i] : c);
    add(id, { name, word: name.toLowerCase(), dot: c, prize: true, anim: true,
      fill: `<g stroke="${PLUM}" stroke-width="1.1" stroke-linejoin="round" paint-order="stroke">${s(0)}${s(1)}${s(2)}</g>`
        + use(`class="pa pw-${id}-p" fill="${c}" stroke="${PLUM}" stroke-width="2.4" stroke-linejoin="round" paint-order="stroke"`)
        + (spark ? `<path class="pa fx pw-${id}-k" d="${SPARK}" fill="#FFE14D" stroke="${PLUM}" stroke-width="1.1" stroke-linejoin="round" paint-order="stroke"/>` : ''),
      // The keyframes are shared, so only the first paw carries them.
      css: (m === 0 ? SHARED_CSS : '') + `
  .pw-${id} .pw-${id}-s1,.pw-${id} .pw-${id}-s2,.pw-${id} .pw-${id}-s3{transform-origin:right center}
  ${[1, 2, 3].map((i) => `.pw-${id} .pw-${id}-s${i}{animation:pwZoomiesStreak${i} ${T}s cubic-bezier(.3,.6,.4,1) infinite;animation-delay:var(--pd,0s)}`).join('\n  ')}
  .pw-${id} .pw-${id}-p{animation:pwZoomiesNudge ${T}s ease-in-out infinite;animation-delay:var(--pd,0s)}`
        + (spark ? `\n  .pw-${id} .pw-${id}-k{animation:pwZoomiesSpark ${T}s ease-in-out infinite;animation-delay:var(--pd,0s)}` : ''),
    });
  });
}

// ---------- drawing a paw ----------
const cssId = (id) => id.replace(/:/g, '-');
// The paw's drawing as a fragment (for Closet tiles and the kids' piggy bank).
export const pawArt = (id) => { const p = PAWS[id] || PAWS.plum; return `<g class="pw pw-${cssId(p.id)}">${p.fill}</g>`; };
// A paw mark for a board cell: id = the look, edge = 'white' | 'black' | null, pd = motion delay in seconds.
export function pawSvg(id, { edge = null, pd = 0 } = {}) {
  const p = PAWS[id] || PAWS.plum;
  if (!EDGES[edge]) edge = null;
  // A starter with no outline: today's paw, exactly.
  if (p.starter && !edge) return paw(false, p.id === 'plum' ? null : p.color);
  const style = pd ? ` style="--pd:${pd.toFixed(2)}s"` : '';
  return `<svg viewBox="0 0 40 40" class="paw pk" aria-label="${p.name} paw mark"${style}>${edge ? edgeEl(edge, p.starter) : ''}${pawArt(p.id)}</svg>`;
}
// A shadow paw (an Auto paw, v1.66): the No corgi paw's look, faded and still. A plain starter stays
// today's Auto paw in its own color (plum exactly as before); any other look is drawn whole, and the .pshadow
// class fades it to .35 and stops its motion, so a board of shadows stays calm. v1.72: just the paw itself. The
// parts marked .fx (sparks, ring, speed streaks, glints) are left out: frozen, they made an auto paw busier than a
// placed one. And the looks in SOFT, which all but vanished on a yard of their own color, fade to .45 instead.
const SOFT = new Set(['gold', 'shine', 'polka', 'puffy:pink', 'jelly:pink', 'clay', 'clay:pink', 'clay:blue', 'clay:green', 'glow:pink', 'glow:mint']);
export function shadowSvg(id, edge = null) {
  const p = PAWS[id] || PAWS.plum;
  if (!EDGES[edge]) edge = null;
  if (p.starter && !edge) return paw(true, p.id === 'plum' ? null : p.color);
  return `<svg viewBox="0 0 40 40" class="paw pk pshadow${SOFT.has(p.id) ? ' soft' : ''}" aria-label="${p.name} shadow paw">${edge ? edgeEl(edge, p.starter) : ''}${pawArt(p.id)}</svg>`;
}
// The swatch under the board: starters keep today's swatch (full color), others as on the board.
export function pawSwatch(id, edge = null) {
  const p = PAWS[id] || PAWS.plum;
  if (p.starter && !EDGES[edge]) return paw(false, p.color);
  return pawSvg(p.id, { edge });
}
