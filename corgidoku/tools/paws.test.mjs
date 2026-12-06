// Paw loadout tests (v1.47): node tools/paws.test.mjs
// The loadout only changes how each slot LOOKS. Slot 0 stays the Prime Paw (cell value PAW) whatever is
// in it, so nothing here touches cells or Sniff; these check the shop rules: owning, buying, the swap
// rule, outlines, motion, Reset to starters, repairing bad saved data, and the catalog's art.
import assert from 'node:assert/strict';
import { PAWS, pawSvg, pawSwatch, pawArt, pawDefs, pawCss, motionDelay } from '../pawart.js';
import { paw } from '../art.js';
import { shopDefaults, item, buy, priceFor, setPaw, setEdge, setMotion, resetPaws, ownsPaw, PAW_STARTERS, PAW_LOOKS, PAW_TIERS, pawColors } from '../shop.js';

const fresh = (coins = 0) => { const db = { coins, owned: [] }; shopDefaults(db); return db; };

// Defaults: today's five paws, no outlines, Together.
let db = fresh();
assert.deepEqual(db.paws, PAW_STARTERS);
assert.deepEqual(db.pawEdge, [null, null, null, null, null]);
assert.equal(db.pawMotion, 'together');

// Starters with no outline draw exactly today's markup (plum at .5 via CSS, the rest tinted at .9).
assert.equal(pawSvg('plum'), paw(false));
for (const [k, c] of [[1, '#1F5FE0'], [2, '#13924A'], [3, '#F07C00'], [4, '#B0179A']]) {
  assert.equal(pawSvg(PAW_STARTERS[k]), paw(false, c));
  assert.equal(pawSwatch(PAW_STARTERS[k]), paw(false, c));
}
assert.equal(pawSwatch('plum'), paw(false, '#5B2A6E')); // today's swatch

// Starters move anywhere; swap rule: a look already in another slot trades places.
assert.ok(setPaw(db, 0, 'orange'));
assert.deepEqual(db.paws, ['orange', 'blue', 'green', 'plum', 'magenta']);
assert.ok(setPaw(db, 0, 'orange')); // no-op
assert.deepEqual(db.paws, ['orange', 'blue', 'green', 'plum', 'magenta']);

// Can't use what you don't own.
assert.equal(setPaw(db, 1, 'gold'), false);
assert.equal(buy(db, 'paw:gold', false), false); // no coins
db.coins = 5000;
assert.ok(buy(db, 'paw:gold', false));
assert.equal(db.coins, 4100);
assert.ok(setPaw(db, 1, 'gold')); // blue leaves the loadout
assert.deepEqual(db.paws, ['orange', 'gold', 'green', 'plum', 'magenta']);
assert.ok(!db.paws.includes('blue'));
assert.ok(setPaw(db, 4, 'blue')); // a starter can always come back
assert.deepEqual(db.paws, ['orange', 'gold', 'green', 'plum', 'blue']);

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
assert.ok(setEdge(db, 0, 'white') && setEdge(db, 3, 'white'));
assert.deepEqual(db.pawEdge, ['white', null, null, 'white', null]);
assert.equal(setMotion(db, 'spiral'), false);
assert.ok(buy(db, 'motion:spiral', false) && setMotion(db, 'spiral'));
assert.equal(db.pawMotion, 'spiral');
assert.equal(buy(db, 'motion:together', false), false); // free, nothing to buy
assert.equal(buy(db, 'paw:plum', false), false);

// A starter with an outline: opaque svg, the fill keeps its see-through look, the edge is masked outside.
assert.match(pawSvg('plum', { edge: 'white' }), /mask="url\(#pw-out\)".*opacity="0.5"/s);

// Reset to starters: looks and outlines back; owned things and motion stay.
resetPaws(db);
assert.deepEqual(db.paws, PAW_STARTERS);
assert.deepEqual(db.pawEdge, [null, null, null, null, null]);
assert.ok(db.owned.includes('paw:gold') && db.owned.includes('edge:white'));
assert.equal(db.pawMotion, 'spiral');

// Kids pay half.
assert.equal(priceFor(item('paw:fireworks'), true), 1000);
assert.equal(priceFor(item('paw:glow:mint'), true), 50);

// Bad saved data is repaired: unknown/unowned/duplicate looks, unowned outlines and motion.
db = { coins: 0, owned: [], paws: ['gold', 'plum', 'plum', 'nope', 'blue'], pawEdge: ['black', 'white'], pawMotion: 'wave' };
shopDefaults(db);
assert.equal(new Set(db.paws).size, 5);
assert.ok(db.paws.every((l) => PAW_STARTERS.includes(l)));
assert.equal(db.paws[1], 'plum');
assert.deepEqual(db.pawEdge, [null, null, null, null, null]);
assert.equal(db.pawMotion, 'together');
db = { coins: 0, owned: ['paw:gold'], paws: ['gold', 'blue', 'green', 'orange', 'magenta'] };
shopDefaults(db);
assert.deepEqual(db.paws, ['gold', 'blue', 'green', 'orange', 'magenta']); // valid, kept (plum out is fine)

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
