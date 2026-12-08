// Restart a Climb (v1.46; v1.51 keeps `paid`): node tools/reset.test.mjs
import assert from 'node:assert/strict';
import { resetClimb, payout, bonusOpen, syncUnlocks, shopDefaults } from '../shop.js';

const solved = { solved: true, solvedAt: '2026-11-20', cells: '', mistakes: 3 };
const db = { progress: {}, settings: {} };
shopDefaults(db);
for (let i = 1; i <= 40; i++) db.progress[`kc:${i}`] = { ...solved }, db.paid[`kc:${i}`] = 1;
db.progress['kc:41'] = { solved: false, cells: 'x' }; // an unsolved board in progress
db.progress['c:5'] = { ...solved }; db.paid['c:5'] = 1; // Cozy Climb: must stay
db.progress['kd:2026-11-20'] = { ...solved }; db.paid['kd:2026-11-20'] = 1; // a daily: must stay
db.progress['kb:3'] = { ...solved }; db.paid['kb:3'] = 1; // a bonus yard: must stay
db.coins = 512; db.owned = ['partyHat']; db.worn = { scene: 'ocean' };
syncUnlocks(db);
const before = { coins: db.coins, owned: [...db.owned], scenes: [...db.scenes], frames: [...db.frames] };
assert.ok(before.scenes.length > 0, 'the Chill summit earned scenes');
assert.equal(bonusOpen(db, 'kc'), true);

assert.equal(resetClimb(db, 'kc'), 41);
assert.ok(!Object.keys(db.progress).some((k) => k.startsWith('kc:')));
assert.equal(Object.keys(db.paid).filter((k) => k.startsWith('kc:')).length, 40, 'v1.51: paid is kept, so a re-climb pays only improvements');
assert.ok(db.progress['c:5'] && db.paid['c:5'], 'other climbs untouched');
assert.ok(db.progress['kd:2026-11-20'] && db.paid['kd:2026-11-20'], 'dailies untouched');
assert.ok(db.progress['kb:3'] && db.paid['kb:3'], 'bonus yard history untouched');
assert.deepEqual({ coins: db.coins, owned: db.owned, scenes: db.scenes, frames: db.frames }, before, 'wallet and closet kept');
assert.equal(db.worn.scene, 'ocean');
assert.equal(bonusOpen(db, 'kc'), false, 'Bonus Yards close until the summit is re-solved');
assert.deepEqual(syncUnlocks(db), [], 'nothing taken away or re-awarded');

// v1.51: kids' Chill mistakes are free, so a re-solved Chill hold already paid its full pay: 0.
db.paid['kc:1'] = 15; // what v1.52 stores for a clean Chill hold 1 (after the top-up)
db.progress['kc:1'] = { solved: true, solvedAt: '2026-12-05', mistakes: 0 };
assert.equal(payout(db, 'kc:1', true).coins, 0, 'already paid in full');
db.progress['kc:40'] = { ...solved };
assert.equal(bonusOpen(db, 'kc'), true, 'the summit re-opens Bonus Yards');
assert.equal(resetClimb({ progress: {}, settings: {} }, 'c'), 0, 'a brand-new player is fine');
console.log('reset tests passed');
