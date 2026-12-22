// Paw loadout tests (v1.47; two paws since v1.72): node tools/paws.test.mjs
// The loadout only changes how each slot LOOKS. Slot 0 stays No corgi (cell value PAW) whatever is in it, so nothing here touches cells or Sniff; these check the shop rules: owning, buying, the swap
// rule, outlines, motion, Reset to starters, repairing bad saved data, and the catalog's art.
import assert from 'node:assert/strict';
import { PAWS, pawSvg, shadowSvg, pawSwatch, pawArt, pawDefs, pawCss, motionDelay } from '../pawart.js';
import { paw } from '../art.js';
import { shopDefaults, item, buy, priceFor, setPaw, setEdge, setMotion, resetPaws, pawsPay, ownsPaw, PAW_STARTERS, PAW_NAMES, PAW_LOOKS, PAW_TIERS, pawColors } from '../shop.js';

const fresh = (coins = 0) => { const db = { coins, owned: [] }; shopDefaults(db); return db; };

// Defaults: plum for No corgi, blue for Maybe, no outlines, Together.
let db = fresh();
assert.deepEqual(db.paws, ['plum', 'blue']);
assert.deepEqual(PAW_NAMES, ['No corgi', 'Maybe']);
assert.deepEqual(db.pawEdge, [null, null]);
assert.equal(db.pawMotion, 'together');

// Starters with no outline draw exactly today's markup (plum at .5 via CSS, the rest tinted at .9).
assert.equal(pawSvg('plum'), paw(false));
for (const [k, c] of [[1, '#1F5FE0'], [2, '#13924A'], [3, '#F07C00'], [4, '#B0179A']]) {
  assert.equal(pawSvg(PAW_STARTERS[k]), paw(false, c));
  assert.equal(pawSwatch(PAW_STARTERS[k]), paw(false, c));
}
assert.equal(pawSwatch('plum'), paw(false, '#5B2A6E')); // today's swatch

// Starters go in either slot; swap rule: a look already in the other slot trades places.
assert.ok(setPaw(db, 0, 'orange'));
assert.deepEqual(db.paws, ['orange', 'blue']);
assert.ok(setPaw(db, 0, 'orange')); // no-op
assert.ok(setPaw(db, 0, 'blue'));
assert.deepEqual(db.paws, ['blue', 'orange'], 'swapped');
assert.ok(setPaw(db, 1, 'blue'));
assert.deepEqual(db.paws, ['orange', 'blue']);
assert.equal(setPaw(db, 2, 'green'), false, 'there is no third slot');

// Can't use what you don't own.
assert.equal(setPaw(db, 1, 'gold'), false);
assert.equal(buy(db, 'paw:gold', false), false); // no coins
db.coins = 5000;
assert.ok(buy(db, 'paw:gold', false));
assert.equal(db.coins, 4100);
assert.ok(setPaw(db, 1, 'gold')); // blue leaves the loadout
assert.deepEqual(db.paws, ['orange', 'gold']);
assert.ok(setPaw(db, 0, 'blue')); // a starter can always come back
assert.deepEqual(db.paws, ['blue', 'gold']);

// Theme colors: 100 each, only after the theme.
assert.equal(buy(db, 'paw:glow:pink', false), false);
assert.ok(buy(db, 'paw:glow', false));
assert.equal(item('paw:glow:pink').price, 100);
assert.ok(buy(db, 'paw:glow:pink', false));
assert.ok(ownsPaw(db, 'glow:pink'));
assert.equal(pawColors('glow:mint').length, 3);

// Outlines are bought once, then set per slot; motion is board-wide.
assert.equal(setEdge(db, 0, 'white'), false);
assert.ok(buy(db, 'edge:white', false));
assert.ok(setEdge(db, 1, 'white'));
assert.deepEqual(db.pawEdge, [null, 'white']);
assert.equal(setEdge(db, 3, 'white'), false);
assert.equal(setMotion(db, 'spiral'), false);
assert.ok(buy(db, 'motion:spiral', false) && setMotion(db, 'spiral'));
assert.equal(db.pawMotion, 'spiral');
assert.equal(buy(db, 'motion:together', false), false); // free, nothing to buy
assert.equal(buy(db, 'paw:plum', false), false);

// A starter with an outline: opaque svg, the fill keeps its see-through look, the edge is masked outside.
assert.match(pawSvg('plum', { edge: 'white' }), /mask="url\(#pw-out\)".*opacity="0.5"/s);

// Reset to starters: looks and outlines back; owned things and motion stay.
resetPaws(db);
assert.deepEqual(db.paws, ['plum', 'blue']);
assert.deepEqual(db.pawEdge, [null, null]);
assert.ok(db.owned.includes('paw:gold') && db.owned.includes('edge:white'));
assert.equal(db.pawMotion, 'spiral');

// Auto paws (v1.72): every look has a faded copy of itself, with nothing extra moving or sticking out: the effects
// are marked .fx and hidden, any part that moves is stopped, and the paw's own art is all there.
for (const l of PAW_LOOKS) {
  const s = shadowSvg(l), p = PAWS[l];
  if (p.starter) { assert.match(s, /class="paw(?: tinted)? auto|class="paw auto/, l); continue; }
  assert.match(s, /class="paw pk pshadow(?: soft)?"/, l);
  assert.ok(s.includes(pawArt(l)), `the same art: ${l}`);
}
for (const [l, k] of [['fireworks', 1], ['ripple', 1], ['holo', 1], ['shine', 1], ['zoomcozy', 3], ['zoomhard', 3], ['zoomext', 4]]) assert.equal((shadowSvg(l).match(/class="pa fx /g) || []).length, k, `effects marked: ${l}`);
assert.match(pawCss(), /\.pshadow \.fx\{display:none\}/);
assert.match(pawCss(), /\.pshadow \.pa\{animation:none!important\}/);

// Kids pay half.
assert.equal(priceFor(item('paw:fireworks'), true), 1000);
assert.equal(priceFor(item('paw:glow:mint'), true), 50);

// Bad saved data is repaired: unknown/unowned/duplicate looks, unowned outlines and motion.
db = { coins: 0, owned: [], paws: ['gold', 'plum', 'plum', 'nope', 'blue'], pawEdge: ['black', 'white'], pawMotion: 'wave' };
shopDefaults(db);
assert.deepEqual(db.paws, ['blue', 'plum']); // the unowned gold is out, the kept plum isn't doubled
assert.deepEqual(db.pawEdge, [null, null]);
assert.equal(db.pawMotion, 'together');
db = { coins: 0, owned: ['paw:gold'], paws: ['gold', 'blue', 'green', 'orange', 'magenta'] };
shopDefaults(db);
assert.deepEqual(db.paws, ['gold', 'blue']); // plum out is fine

// v1.72: five slots become two. No corgi keeps its paw; Maybe gets the first bought brainstorm paw, else the
// first with an outline, else slot 2's. Outlines come along, everything stays owned, and it settles in one go.
const five = (paws, pawEdge = [], owned = ['paw:white', 'paw:holo', 'paw:gold', 'edge:black']) => { const d = { coins: 0, owned: [...owned], paws, pawEdge }; shopDefaults(d); const once = JSON.stringify(d); shopDefaults(d); assert.equal(JSON.stringify(d), once, 'runs once'); assert.deepEqual(d.owned, owned); return [d.paws, d.pawEdge]; };
assert.deepEqual(five([...PAW_STARTERS]), [['plum', 'blue'], [null, null]]);
assert.deepEqual(five(['white', 'blue', 'green', 'holo', 'magenta'], ['black', null, null, null, null]), [['white', 'holo'], ['black', null]], 'the bought brainstorm paw');
assert.deepEqual(five(['white', 'blue', 'gold', 'holo', 'magenta'], [null, null, 'black', null, null]), [['white', 'gold'], [null, 'black']], 'the first bought one, with its outline');
assert.deepEqual(five(['plum', 'blue', 'green', 'orange', 'magenta'], [null, null, null, 'black', null]), [['plum', 'orange'], [null, 'black']], 'the outlined one');
assert.deepEqual(five(['blue', 'plum', 'green', 'orange', 'magenta']), [['blue', 'plum'], [null, null]]);

// The two-paws lesson pays once, kids double.
{ const d = fresh(10); assert.equal(pawsPay(d, false), 5); assert.equal(pawsPay(d, false), 0); assert.equal(d.coins, 15); const k = fresh(0); assert.equal(pawsPay(k, true), 10); }

// Catalog: every look is drawn, priced by tier, ids unique; defs ids unique; CSS animations use --pd.
assert.equal(PAW_LOOKS.length, new Set(PAW_LOOKS).size);
for (const l of PAW_LOOKS) {
  assert.ok(PAWS[l], `drawn: ${l}`);
  const it = item(`paw:${l}`);
  assert.ok(it && it.name && it.art.includes(`pw-${l.replace(/:/g, '-')}`));
  if (!l.includes(':')) assert.equal(it.price, PAW_TIERS.find((t) => t.paws.includes(l)).price);
  assert.ok(PAWS[l].word && PAWS[l].dot, `word/dot: ${l}`);
}
const ids = [...pawDefs().matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]);
assert.equal(ids.length, new Set(ids).size, 'unique def ids');
for (const rule of (pawCss().match(/\{[^{}]*animation:[^{}]*\}/g) || []).filter((r) => !/animation:\s*none/.test(r))) assert.match(rule, /animation-delay:\s*var\(--pd/, rule);
for (const l of PAW_LOOKS) if (PAWS[l].anim) assert.ok(/class="[^"]*\bpa\b/.test(PAWS[l].fill), `pa class: ${l}`);
assert.ok(!/<filter|filter:/.test(pawDefs() + pawCss()), 'no filters');

// Motion patterns: Together is 0; Random is fixed per cell; Wave grows along the diagonal.
assert.equal(motionDelay('together', 3, 4, 10), 0);
assert.equal(motionDelay('random', 3, 4, 10), motionDelay('random', 3, 4, 10));
assert.ok(motionDelay('wave', 2, 2, 10) > motionDelay('wave', 1, 1, 10));
assert.ok(Number.isFinite(motionDelay('spiral', 4.5, 4.5, 10)));
console.log(`paws tests passed (${PAW_LOOKS.length} looks)`);
