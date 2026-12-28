// Corgidoku shop: coins, prices and the item catalog.
// Pure functions only (no DOM, no storage) so tools can test the coin math in node.
// Everything here is cosmetic, and nothing is time-limited except the Wild Week prizes (v1.31). Hints (Sniff) are free on Chill and Cozy and cost coins on Hard and Extreme.
import { OUTFIT } from './art.js';
import { PAWS, EDGES, MOTIONS, pawArt, motionDelay } from './pawart.js';
import { SCENE_ART } from './scenes.js';
import { pounceBonus } from './pounce.js';

// ---------- catalog ----------
// slot: head | neck | face. art: an SVG fragment in Cheddar's 200x200 space (see OUTFIT in art.js).
// thumb: the viewBox that frames the item on its own for the Closet tile.
// Grown-up prices: basic 60 · nice 150 · fancy 350 · dream 900. Kids pay half.
// Color variants: one drawing makes several items. `paint` lists the item's recolorable hexes as
// [main, dark, light, deep] (null where unused); `color` names the drawn color; `colors` are the
// other colors on sale, from PALETTE. A variant's id is "<item>:<color>", e.g. "bandana:purple".
export const PALETTE = {
  pink: { name: 'Pink', hex: ['#FF6FB5', '#C93F86', '#FFC6DE', '#7A2A5E'] },
  purple: { name: 'Purple', hex: ['#9B6BFF', '#6B44C9', '#D9C9FF', '#3E2A7A'] },
  blue: { name: 'Blue', hex: ['#46B3FF', '#2E7BC4', '#BFE4FF', '#1F4E7A'] },
  mint: { name: 'Mint', hex: ['#3FD98B', '#22A866', '#C6F5DD', '#1F6A48'] },
  green: { name: 'Green', hex: ['#6CCB5F', '#3E9A3A', '#C8F0B8', '#1F5A2A'] },
  yellow: { name: 'Yellow', hex: ['#FFC93C', '#D99A12', '#FFEBA6', '#7A5A12'] },
  red: { name: 'Red', hex: ['#FF5A5A', '#C93636', '#FFC2C2', '#7A1F2A'] },
  orange: { name: 'Orange', hex: ['#FF9F45', '#D9741C', '#FFD9B0', '#7A3E12'] },
  gold: { name: 'Gold', hex: ['#F2B630', '#C98A12', '#FFE27A', '#7A5A12'] },
  silver: { name: 'Silver', hex: ['#C3C8D6', '#858CA3', '#F4F6FA', '#4E5366'] },
  rosegold: { name: 'Rose gold', hex: ['#F0A28C', '#C46F5A', '#FFDCD0', '#7A3E30'] },
  black: { name: 'Black', hex: ['#3A3346', '#24202C', '#7D7590', '#1A1720'] },
};
export const ITEMS = [
  { id: 'partyhat', slot: 'head', name: 'Party hat', price: 60, thumb: '66 -30 96 96', color: 'pink', paint: ['#FF6FB5'], colors: ['blue', 'mint', 'purple'] },
  { id: 'beanie', slot: 'head', name: 'Pom-pom beanie', price: 60, thumb: '50 -25 100 100', color: 'pink', paint: ['#FF6FB5', '#C93F86', '#FFC6DE'], colors: ['blue', 'mint', 'purple'] },
  { id: 'flowercrown', slot: 'head', name: 'Flower crown', price: 150, thumb: '22 -12 156 156' },
  { id: 'rainbowbow', slot: 'head', name: 'Rainbow bow', price: 150, thumb: '58 -16 112 112' },
  { id: 'pirate', slot: 'head', name: 'Pirate hat', price: 150, thumb: '44 -24 112 112' },
  { id: 'bandana', slot: 'neck', name: 'Bandana', price: 60, thumb: '50 115 100 100', color: 'pink', paint: ['#FF6FB5'], colors: ['purple', 'blue', 'mint'] },
  { id: 'bowtie', slot: 'neck', name: 'Bow tie', price: 60, thumb: '55 118 90 90', color: 'purple', paint: ['#9B6BFF', '#6B44C9'], colors: ['pink', 'blue', 'red'] },
  { id: 'heartglasses', slot: 'face', name: 'Heart sunglasses', price: 150, thumb: '14 20 172 172', color: 'pink', paint: ['#FF6FB5', null, null, '#7A2A5E'], colors: ['purple', 'red', 'blue'] },
];
ITEMS.push(
  { id: 'helmet', slot: 'head', name: 'Climbing helmet', price: 150, thumb: '42 -14 116 116', color: 'red', paint: ['#FF5A5A', '#C93636', '#FFC2C2'], colors: ['blue', 'mint', 'purple'] },
  { id: 'tiara', slot: 'head', name: 'Tiara', price: 350, thumb: '48 -18 104 104', color: 'pink', paint: ['#FF6FB5', '#C93F86', '#FFC6DE'], colors: ['blue', 'purple', 'mint'] },
  { id: 'wizard', slot: 'head', name: 'Wizard hat', price: 350, thumb: '28 -24 144 100', color: 'purple', paint: ['#7B5CE0', '#4E35A8', '#B9A6FF'], colors: ['blue', 'pink', 'mint'] },
  { id: 'dino', slot: 'head', name: 'Dino hood', price: 350, thumb: '6 -26 188 188', color: 'green', paint: ['#6CCB5F', '#3E9A3A', '#C8F0B8'], colors: ['purple', 'blue', 'pink'] },
  { id: 'bunny', slot: 'head', name: 'Bunny ears', price: 150, thumb: '44 -30 122 122', color: 'pink', paint: ['#FF6FB5', '#C93F86', '#FFC6DE'], colors: ['blue', 'purple', 'mint'] },
  { id: 'cap', slot: 'head', name: 'Baseball cap', price: 60, thumb: '46 -26 134 134', color: 'blue', paint: ['#46B3FF', '#2E7BC4', '#BFE4FF'], colors: ['mint', 'red', 'orange'] },
  { id: 'cowboy', slot: 'head', name: 'Cowboy hat', price: 150, thumb: '8 -64 184 184', color: 'red', paint: ['#FF5A5A', '#C93636', '#FFC2C2'], colors: ['blue', 'mint', 'purple'] },
  { id: 'crown', slot: 'head', name: 'King crown', price: 350, thumb: '34 -26 132 132', color: 'red', paint: ['#FF5A5A', '#C93636', '#FFC2C2'], colors: ['blue', 'purple', 'mint'] },
  { id: 'tophat', slot: 'head', name: 'Top hat', price: 350, thumb: '42 -24 116 116', color: 'red', paint: ['#FF5A5A', '#C93636'], colors: ['purple', 'blue', 'gold'] },
  { id: 'unicorn', slot: 'head', name: 'Unicorn horn', price: 900, thumb: '46 -30 110 110' },
  { id: 'bandana-rainbow', slot: 'neck', name: 'Rainbow bandana', price: 150, thumb: '48 113 104 104' },
  { id: 'scarf', slot: 'neck', name: 'Cozy scarf', price: 150, thumb: '38 112 124 124', color: 'red', paint: ['#FF5A5A', '#C93636', '#FFC2C2'], colors: ['blue', 'mint', 'purple'] },
  { id: 'necktie', slot: 'neck', name: 'Necktie', price: 60, thumb: '68 142 64 64', color: 'blue', paint: ['#46B3FF', '#2E7BC4', '#BFE4FF'], colors: ['red', 'purple', 'mint'] },
  { id: 'starcollar', slot: 'neck', name: 'Star collar', price: 150, thumb: '44 114 112 112', color: 'purple', paint: ['#9B6BFF', '#6B44C9', '#D9C9FF'], colors: ['pink', 'blue', 'mint'] },
  { id: 'roundglasses', slot: 'face', name: 'Round glasses', price: 60, thumb: '16 22 168 168', color: 'black', paint: ['#3A3346', null, '#7D7590'], colors: ['pink', 'purple', 'yellow'] },
  { id: 'shades', slot: 'face', name: 'Cool shades', price: 150, thumb: '22 68 156 156', color: 'black', paint: ['#3A3346', null, '#7D7590'], colors: ['blue', 'red', 'yellow'] },
  { id: 'mustache', slot: 'face', name: 'Fancy mustache', price: 60, thumb: '34 58 132 132' },
  { id: 'monocle', slot: 'face', name: 'Monocle', price: 350, thumb: '100 74 92 92', color: 'gold', paint: ['#F2B630', '#C98A12', '#FFE27A'], colors: ['silver', 'rosegold'] },
  // Wild Week prizes (v1.31): earned by solving all 7 Wild puzzles of a tier by the deadline. Never for
  // sale, no colors (the color is the point), grown-ups only. `prize` = the Wild tier that earns it.
  { id: 'ravecozy', slot: 'face', name: 'Pink rave shades', prize: 'cozy', price: 0, thumb: '20 46 160 116' },
  { id: 'ravehard', slot: 'face', name: 'Rainbow rave shades', prize: 'hard', price: 0, thumb: '20 46 160 116' },
  { id: 'raveled', slot: 'face', name: 'LED rave shades', prize: 'extreme', price: 0, thumb: '20 46 160 116' },
  // Zoomies Week prizes (v1.65): never for sale, no colors, grown-ups only. `event: 'zoom'` tells them apart
  // from the Wild Week shades. Goggles: finish any of Monday's runs. Helmets: win that mode's best of 7.
  { id: 'zgoggles', slot: 'face', name: 'Racing goggles', prize: 'zoom', event: 'zoom', price: 0, thumb: '2 66 196 80' },
  { id: 'zhelm-cozy', slot: 'head', name: 'Cozy champion helmet', prize: 'zoom', event: 'zoom', zoom: 'cozy', price: 0, thumb: '10 -8 180 120' },
  { id: 'zhelm-hard', slot: 'head', name: 'Hard champion helmet', prize: 'zoom', event: 'zoom', zoom: 'hard', price: 0, thumb: '10 -8 180 120' },
  { id: 'zhelm-extreme', slot: 'head', name: 'Extreme champion helmet', prize: 'zoom', event: 'zoom', zoom: 'extreme', price: 0, thumb: '10 -8 180 120' },
  // Halina's thank-you gift (v1.67, Special Delivery): given once by a takeover (removed in v1.73, once she'd seen it),
  // never for sale, no colors. The Closet lists them only once owned.
  { id: 'dcap', slot: 'head', name: 'Delivery cap', prize: 'thanks', event: 'thanks', price: 0, thumb: '30 -14 140 110' },
  { id: 'duniform', slot: 'neck', name: 'Delivery uniform', prize: 'thanks', event: 'thanks', price: 0, thumb: '38 122 124 86' },
);
export const VARIANT_PRICE = 40;
for (const it of ITEMS) it.art = OUTFIT[it.id] || '';
export const SLOTS = ['head', 'neck', 'face'];
// Swap an item's recolorable hexes for another palette color (case-insensitive, whole hex only).
function recolor(art, paint, to) {
  const map = {};
  paint.forEach((h, i) => { if (h) map[h.toUpperCase()] = PALETTE[to].hex[i]; });
  return art.replace(/#[0-9a-fA-F]{6}\b/g, (h) => map[h.toUpperCase()] || h);
}
const base = (id) => ITEMS.find((x) => x.id === id) || null;
const variants = new Map(); // built once on first use
// item('bandana') is the drawn item; item('bandana:blue') is a color variant with its own art and price.
// Paws, outlines and motion patterns (v1.47) are items too: 'paw:gold', 'paw:glow:pink', 'edge:white', 'motion:wave'.
export function item(id) {
  if (!id) return null;
  if (/^(paw|edge|motion):/.test(id)) return pawItem(id);
  if (!id.includes(':')) return base(id);
  if (variants.has(id)) return variants.get(id);
  const [b, c] = id.split(':'), it = base(b);
  if (!it || !it.colors?.includes(c)) return null;
  const v = { id, base: b, colorKey: c, slot: it.slot, name: `${PALETTE[c].name} ${it.name.toLowerCase()}`, price: VARIANT_PRICE, thumb: it.thumb, art: recolor(it.art, it.paint, c), variant: true };
  variants.set(id, v);
  return v;
}
// Every color of an item, drawn color first: [{ id, key, name, dot }].
export function colorsOf(id) {
  const it = base(String(id).split(':')[0]);
  if (!it?.colors) return [];
  return [{ id: it.id, key: it.color, name: PALETTE[it.color].name, dot: it.paint[0] },
    ...it.colors.map((c) => ({ id: `${it.id}:${c}`, key: c, name: PALETTE[c].name, dot: PALETTE[c].hex[0] }))];
}
export const baseId = (id) => (id ? String(id).split(':')[0] : id);
// Owns the item in any color (a variant can only be bought once you own some color of it).
export const ownsLine = (db, id) => (db.owned || []).some((o) => baseId(o) === baseId(id));
// The art for what a player has on: { head, neck, face } fragments ('' for an empty slot).
export const outfit = (worn = {}) => Object.fromEntries(SLOTS.map((s) => [s, item(worn[s])?.art || '']));
// Kids pay half price.
export const priceFor = (it, kid) => (kid ? Math.ceil(it.price / 2) : it.price);

// ---------- Wild Week (v1.31) ----------
// One week only, Mon 2026-11-23 to Sun 2026-11-29 (the phone's local date, like the dailies). Each day
// opens three Wild puzzles: one board, several yard maps that take turns. Within a day the tiers open
// in order (Cozy, then Hard, then Extreme); every open day stays playable until the week ends.
// Ids: w:<date> (Cozy), hw:<date> (Hard), xw:<date> (Extreme). Grown-ups only. They don't count for
// the streak or the weekly bonus (their prefixes don't end in "d").
export const WILD = { start: '2026-11-23', end: '2026-11-29', ends: 'Sun Nov 29, 11:59 pm', endsShort: 'Sun Nov 29' };
export const WILD_TIERS = [
  { id: 'cozy', pre: 'w', name: 'Cozy', label: '🌈 Cozy', maps: 2, coins: 20, daily: 10, prize: 'ravecozy', color: '#FF5FA8' },
  { id: 'hard', pre: 'hw', name: 'Hard', label: '🔥 Hard', maps: 3, coins: 30, daily: 15, prize: 'ravehard', color: '#FF9F45' },
  { id: 'extreme', pre: 'xw', name: 'Extreme', label: '⚡ Extreme', maps: 4, coins: 40, daily: 20, prize: 'raveled', color: '#9B6BFF' },
];
export const WILD_CLEAN = 6; // clean bonus, doubled
const WILD_PRE = new Set(WILD_TIERS.map((t) => t.pre));
export const wildTier = (id) => WILD_TIERS.find((t) => t.id === id || t.pre === id) || null;
export const wildDates = () => { const out = []; for (let d = WILD.start; d <= WILD.end; d = new Date(Date.parse(d + 'T00:00:00Z') + 864e5).toISOString().slice(0, 10)) out.push(d); return out; };
// The week is on (today is one of its days) / over (past Sunday 11:59 pm).
export const wildOn = (today) => today >= WILD.start && today <= WILD.end;
export const wildOver = (today) => today > WILD.end;
// Can this Wild puzzle be played today? The week isn't over, its day has come, and it's Cozy or the
// tier below it on that day was solved (ever: Start over can't lock it again).
export function wildOpen(db, date, tier, today) {
  const k = WILD_TIERS.findIndex((t) => t.id === tier);
  if (k < 0 || !wildOn(today) || date < WILD.start || date > WILD.end || date > today) return false;
  return k === 0 || everSolved(db, `${WILD_TIERS[k - 1].pre}:${date}`);
}
// Wild puzzles of a tier solved by the deadline (solvedAt survives Start over).
export function wildCount(db, tier) {
  const t = wildTier(tier);
  return wildDates().filter((d) => { const p = db.progress?.[`${t.pre}:${d}`]; return p?.solvedAt && p.solvedAt <= WILD.end && (p.solved || db.paid?.[`${t.pre}:${d}`]); }).length;
}

// ---------- Zoomies Week (v1.65, claude/corgidoku-zoomies-week.md) ----------
// Mon 2026-12-14 to Sun 2026-12-20, grown-ups only. Each day has three runs (Cozy, Hard, Extreme): 3 boards
// (laps) on one clock, the same boards for everyone, raced on the family board. Ids z:<date>, hz:<date>,
// xz:<date>. Each day's results come out at 3 am the next morning.
// The grace period (v1.70, Jonathan, 2026-12-20, with Halina out of town): "Let's add a 5 day grace period to
// the race week. Halina can go back and race any event she missed and it will refactor the results and
// payouts. I'm okay with you taking coins from my bank. The event ends when both Halina and I are done with
// all the races." So a run that wasn't finished on its day can still be started (or finished) until Fri Dec 25,
// 11:59 pm (finished by 3 am Dec 26), and counts for its own date; the payouts are redone as catch-ups come in,
// which can take coins back (zoomSettle). Before v1.70 a run had to start on its date. The week ends when
// everyone who raced has run all 21 (the family board says so), or at 3 am Dec 26.
// "now" below is the phone's local time as 'YYYY-MM-DDTHH:MM[:SS]'.
export const ZOOM = { start: '2026-12-14', end: '2026-12-20', grace: '2026-12-25', cardEnd: '2027-01-01', ends: 'Sun Dec 20, 11:59 pm', endsShort: 'Sun Dec 20', graceEnds: 'Fri Dec 25, 11:59 pm', graceShort: 'Fri Dec 25', graceH: 3 };
export const ZOOM_MODES = [
  { id: 'cozy', pre: 'z', name: 'Cozy', label: '🌈 Cozy', color: '#FF5FA8', paw: 'zoomcozy', helm: 'zhelm-cozy' },
  { id: 'hard', pre: 'hz', name: 'Hard', label: '🔥 Hard', color: '#FF9F45', paw: 'zoomhard', helm: 'zhelm-hard' },
  { id: 'extreme', pre: 'xz', name: 'Extreme', label: '⚡ Extreme', color: '#9B6BFF', paw: 'zoomext', helm: 'zhelm-extreme' },
];
// Coins per mode race, paid with the next morning's results: [winner, every other finisher].
export const ZOOM_LADDER = { '2026-12-14': [50, 50], '2026-12-15': [60, 40], '2026-12-16': [70, 30], '2026-12-17': [80, 20], '2026-12-18': [120, 30], '2026-12-19': [150, 0], '2026-12-20': [200, 0] };
const ZOOM_PRE = new Set(ZOOM_MODES.map((m) => m.pre));
const nextDay = (iso) => new Date(Date.parse(iso + 'T00:00:00Z') + 864e5).toISOString().slice(0, 10);
export const zoomMode = (id) => ZOOM_MODES.find((m) => m.id === id || m.pre === id) || null;
export const zoomDates = () => { const out = []; for (let d = ZOOM.start; d <= ZOOM.end; d = nextDay(d)) out.push(d); return out; };
// A day's results come out at this local time (3 am the next morning): the phones pay then. Before v1.70 it
// was also the last moment a run of that day could be finished.
export const zoomDeadline = (date) => `${nextDay(date)}T0${ZOOM.graceH}:00`;
export const zoomFinal = (date, now) => String(now) >= zoomDeadline(date);
// The end of the grace period (v1.70): every run must be finished by 3 am after the last catch-up day.
export const zoomClose = () => zoomDeadline(ZOOM.grace);
// The week is on (today's runs can be started) / live (some run can still be played: until 3 am Dec 26, v1.70;
// it was 3 am Dec 21) / the catch-up days (after the week, still live).
export const zoomOn = (today) => today >= ZOOM.start && today <= ZOOM.end;
export const zoomLive = (now) => String(now).slice(0, 10) >= ZOOM.start && String(now) < zoomClose();
export const zoomGrace = (now) => String(now).slice(0, 10) > ZOOM.end && String(now) < zoomClose();
// A run's state for this player right now: done (finished), open (today's, can start now), catch (an earlier
// day's, never started: a catch-up, v1.70), resume (started, can be finished), closed (started, not finished
// when the grace ran out), missed (never started, and too late to start), future.
const runDone = (p) => !!(p?.solved || p?.best != null);
export function zoomState(db, pid, now) {
  const date = String(pid).split(':')[1], p = db.progress?.[pid], today = String(now).slice(0, 10);
  if (date < ZOOM.start || date > ZOOM.end) return 'missed';
  if (runDone(p)) return 'done';
  if (date > today) return 'future';
  if (String(now) >= zoomClose()) return p ? 'closed' : 'missed';
  if (p) return 'resume';
  if (today > ZOOM.grace) return 'missed'; // after the last catch-up day, until 3 am: only runs already started
  return date === today ? 'open' : 'catch';
}
// Can this run be played right now (started, resumed or caught up on)? Grown-ups only (the caller checks).
export const zoomPlayable = (db, pid, now) => ['open', 'resume', 'catch'].includes(zoomState(db, pid, now));
// Runs of an earlier day that can still be raced (never started, or started and not finished), oldest first.
export const zoomCatchList = (db, now) => {
  const t = String(now).slice(0, 10);
  return zoomDates().filter((d) => d < t).flatMap((d) => ZOOM_MODES.filter((m) => ['catch', 'resume'].includes(zoomState(db, `${m.pre}:${d}`, now))).map((m) => ({ date: d, md: m.id, pid: `${m.pre}:${d}` })));
};
// Runs of a mode finished (a catch-up counts for its own date too).
export function zoomCount(db, md) { const m = zoomMode(md); return zoomDates().filter((d) => runDone(db.progress?.[`${m.pre}:${d}`])).length; }
// Racing goggles: any of Monday's runs finished (one finished after midnight counts, and a catch-up).
export const zoomGoggles = (db) => ZOOM_MODES.some((m) => runDone(db.progress?.[`${m.pre}:${ZOOM.start}`]));
// The coin ladder: place 1 = a win (a shared win too), anything else = another finisher.
export function zoomLadder(date, place) { const l = ZOOM_LADDER[date]; return l ? (place === 1 ? l[0] : l[1]) : 0; }
// Pay one day's race in one mode, once ever (db.paid['zr:<date>:<md>']). Returns the coins paid (0 if paid before).
// (v1.65's rule; the app pays with zoomSettle since v1.70.)
export function zoomPay(db, date, md, place) {
  shopDefaults(db);
  const key = `zr:${date}:${md}`;
  if (db.paid[key] != null) return 0;
  const c = zoomLadder(date, place);
  db.paid[key] = c;
  db.coins += c;
  return c;
}
// Pay one day's race in one mode, or redo what was paid when a catch-up changed the result (v1.70). db.paid
// keeps what's been paid for it ('zr:<date>:<md>'), so this only ever moves the difference. Returns that change
// in coins: negative when a catch-up beat me (Jonathan: "I'm okay with you taking coins from my bank"; the
// balance can dip below 0 until more coins come in).
export function zoomSettle(db, date, md, place) {
  shopDefaults(db);
  const key = `zr:${date}:${md}`, was = db.paid[key], c = zoomLadder(date, place);
  if (was === c) return 0;
  db.paid[key] = c;
  const delta = c - (Number(was) || 0);
  db.coins += delta;
  return delta;
}
export const zoomPaid = (db, date, md) => db.paid?.[`zr:${date}:${md}`] != null;
// The champion helmet of a mode, from the server's best-of-7 result at the final. Returns the item if new.
export function zoomHelmet(db, md) {
  shopDefaults(db);
  const id = zoomMode(md)?.helm;
  if (!id || db.owned.includes(id)) return null;
  db.owned.push(id);
  return item(id);
}

// The Closet's locked Zoomies tiles (v1.65): what's left to do for a prize not yet earned, or null when the
// tile shouldn't show (not the week yet, the week's over, owned, or it can't be earned any more). Shown from
// Mon Dec 14 until the week ends (3 am Dec 26 at the latest since v1.70; the app also hides them once the
// family board says the week is over). score = the player's series line for a helmet ("you 2–1"), from the
// family board, if known.
export function zoomGoal(db, id, now, score = '') {
  const it = item(id);
  if (!it || it.event !== 'zoom' || db.owned?.includes(id) || !zoomLive(now)) return null;
  if (id === 'zgoggles') return ZOOM_MODES.some((m) => zoomPlayable(db, `${m.pre}:${ZOOM.start}`, now)) ? { text: 'Finish any Monday run', short: 'Any Monday run' } : null;
  const m = ZOOM_MODES.find((x) => x.helm === id || `paw:${x.paw}` === id || x.paw === it.look);
  if (!m) return null;
  if (m.helm === id) return { text: `Win the ${m.name} best of 7${score ? ` · ${score}` : ''}`, short: `Win the ${m.name} series${score ? `<br>${score}` : ''}` };
  // A paw: every run of the mode, so one run that can't be finished any more ends it (since v1.70 that only
  // happens once the grace runs out).
  if (zoomDates().some((d) => ['missed', 'closed'].includes(zoomState(db, `${m.pre}:${d}`, now)))) return null;
  const c = zoomCount(db, m.id);
  return { text: `Finish all 7 ${m.name} runs · ${c} of 7`, short: `All 7 ${m.name} runs<br>${c} of 7` };
}

// ---------- earning rules ----------
// Puzzle ids are "<prefix>:<key>": daily prefixes end in "d" (key = date), climb prefixes in "c" (key = hold),
// Bonus Yards prefixes in "b" (key = yard number).
// v1.51 coin tuning (claude/corgidoku-coin-tuning-plan.md): everything doubled, Climb holds ramp up by hold
// number, a one-time summit bonus, and mistakes cost a share of the pay instead of a +3 clean bonus.
const DAILY_RATE = { d: 20, hd: 30, xd: 40 }; // today's daily: Cozy / Hard / Extreme (grown-ups)
const KID_DAILY = { kd: 40, d: 40, hd: 60 }; // kids: Chill / Cozy / Hard
export const RATES = { pastDay: 6, kidPastDay: 15, weekly: 50, weeklyDays: 5, kidStart: 100 };
// Climb holds ramp from the first hold's pay to the summit's: [lo, hi] per climb prefix.
export const CLIMB_RAMP = { c: [2, 10], hc: [4, 20], xc: [8, 40] };
// Kids (v1.52, Jonathan): never below v1.50's clean 15 a hold, so Chill and Cozy 15 → 30, Hard 15 → 40.
export const KID_CLIMB_RAMP = { kc: [15, 30], c: [15, 30], hc: [15, 40] };
// Holds in each Climb (the summit is the last one).
export const CLIMB_HOLDS = { kc: 40, c: 60, hc: 80, xc: 120 };
// Bonus Yards pay the summit rate.
const BONUS_RATE = { b: 10, hb: 20, xb: 40 };
const KID_BONUS_RATE = { kb: 30, b: 30, hb: 40 };
// The summit bonus: once per player, ever, on top of the summit hold's pay, never reduced by mistakes.
export const SUMMIT_BONUS = { c: 100, hc: 500, xc: 2000 };
export const KID_SUMMIT_BONUS = { kc: 100, c: 200, hc: 1000 };
// Mistakes cost a share: 0 → 100%, 1 → 75%, 2 → 50%, 3 or more → 25%. Hints don't count.
export const MISTAKE_PCT = [100, 75, 50, 25];
export const mistakePct = (m) => MISTAKE_PCT[Math.min(Math.max(0, m | 0), 3)];
// Kids' mistakes are free on Chill and Cozy; Hard uses the normal factor.
const KID_FREE = new Set(['kd', 'kc', 'kb', 'd', 'c', 'b']);

const parse = (pid) => { const [pre, key] = String(pid).split(':'); return { pre, key, daily: pre.endsWith('d'), bonus: pre.endsWith('b'), climb: pre in CLIMB_HOLDS, wild: WILD_PRE.has(pre), zoom: ZOOM_PRE.has(pre) }; };
// "Clean" = zero mistakes. Relaxed mode can't lose treats, so mistakes are what count.
const isClean = (p) => (p.mistakes ?? 0) === 0;
// A daily counts as "today's" when it was solved on the puzzle's own date.
const onDay = (pid, p) => { const x = parse(pid); return x.daily && p.solvedAt === x.key; };

// A Climb hold's full pay: round(lo + (hi - lo) × (hold - 1) / (holds - 1)). By hold number, not step
// count, so a hold never pays less than the one below it.
export function holdPay(climb, hold, kid) {
  const [lo, hi] = (kid ? KID_CLIMB_RAMP : CLIMB_RAMP)[climb] || [0, 0], n = CLIMB_HOLDS[climb];
  if (!n) return 0;
  const h = Math.min(Math.max(1, Number(hold) || 1), n);
  return Math.round(lo + ((hi - lo) * (h - 1)) / (n - 1));
}
// The pay for one solve, with the math for the win sheet: { full, pct, coins, mistakes }.
// full = the pay before mistakes; coins = round(full × pct), at least 1 (0 if full is 0).
export function payFor(pid, p = {}, kid) {
  const { pre, key, daily, bonus, climb, wild, zoom } = parse(pid), m = p.mistakes ?? 0;
  // Zoomies runs pay only through the daily race ladder (zoomPay), with the next morning's results.
  if (zoom) return { full: 0, pct: 100, coins: 0, mistakes: m };
  if (wild) { const c = WILD_TIERS.find((t) => t.pre === pre).coins + (isClean(p) ? WILD_CLEAN : 0); return { full: c, pct: 100, coins: c, mistakes: m }; }
  let full = 0;
  if (daily) full = onDay(pid, p) ? (kid ? KID_DAILY : DAILY_RATE)[pre] ?? 0 : kid ? RATES.kidPastDay : RATES.pastDay;
  else if (climb) full = holdPay(pre, key, kid);
  else if (bonus) full = (kid ? KID_BONUS_RATE : BONUS_RATE)[pre] ?? 0;
  const pct = kid && KID_FREE.has(pre) ? 100 : mistakePct(m);
  const coins = full ? Math.max(1, Math.round((full * pct) / 100)) : 0;
  return { full, pct, coins, mistakes: m };
}
// The summit bonus for a climb, or 0 (kids have no Extreme, grown-ups no Chill).
export const summitBonus = (climb, kid) => (kid ? KID_SUMMIT_BONUS : SUMMIT_BONUS)[climb] || 0;

// The v1.50 rules, kept only to work out the one-time top-up: daily 10/15/20, past day 3, Climb hold 2,
// bonus yard 3, +3 clean; kids 10 (bonus yard 5), +5 clean; Wild Week as above.
const OLD_DAILY = { d: 10, hd: 15, xd: 20, kd: 10 };
export function oldCoinsFor(pid, p = {}, kid, withClean = true) {
  const { pre, daily, bonus, wild } = parse(pid);
  if (wild) return WILD_TIERS.find((t) => t.pre === pre).coins + (withClean && isClean(p) ? WILD_CLEAN : 0);
  if (kid) return (bonus ? 5 : 10) + (withClean && isClean(p) ? 5 : 0);
  const base = daily ? (onDay(pid, p) ? OLD_DAILY[pre] ?? OLD_DAILY.d : 3) : bonus ? 3 : 2;
  return base + (withClean && isClean(p) ? 3 : 0);
}

// ISO week key (Mon-Sun), e.g. "2026-W46".
export function isoWeek(iso) {
  const d = new Date(iso + 'T00:00:00Z');
  const day = (d.getUTCDay() + 6) % 7; // Mon = 0
  d.setUTCDate(d.getUTCDate() - day + 3); // Thursday of this week decides the year
  const year = d.getUTCFullYear();
  const week = Math.ceil(((d - Date.UTC(year, 0, 1)) / 864e5 + 1) / 7);
  return `${year}-W${String(week).padStart(2, '0')}`;
}
// Distinct dates in a week on which that day's daily (any mode) was solved on the day.
export function weekDays(progress, week) {
  const days = new Set();
  for (const [pid, p] of Object.entries(progress)) if (p?.solved && onDay(pid, p) && isoWeek(p.solvedAt) === week) days.add(p.solvedAt);
  return days.size;
}

// This week's progress toward the weekly bonus (v1.58, for the weekly welcome sheet). today = local ISO date.
// days: Mon..Sun with state 'done' (a daily solved on its day), 'today', 'missed' or 'ahead'.
// need = days still needed; left = days left including today; earned = the bonus was paid this week;
// possible = need <= left; show = home has something to say (v1.78): Monday's new week, or a day missed this week.
export function weekPlan(db, today) {
  const wk = isoWeek(today), d0 = new Date(today + 'T00:00:00Z'), dow = (d0.getUTCDay() + 6) % 7;
  const done = new Set();
  for (const [pid, p] of Object.entries(db.progress || {})) if (p?.solved && onDay(pid, p) && isoWeek(p.solvedAt) === wk) done.add(p.solvedAt);
  const days = [];
  for (let i = 0; i < 7; i++) {
    const iso = new Date(d0.getTime() + (i - dow) * 864e5).toISOString().slice(0, 10);
    days.push({ date: iso, state: done.has(iso) ? 'done' : i === dow ? 'today' : i < dow ? 'missed' : 'ahead' });
  }
  const need = Math.max(0, RATES.weeklyDays - done.size), left = 7 - dow, earned = !!db.weeks?.[wk];
  const show = !earned && (dow === 0 || days.some((d) => d.state === 'missed'));
  return { week: wk, days, done: done.size, need, left, earned, show, possible: need <= left, coins: RATES.weekly, goal: RATES.weeklyDays };
}

// Fresh shop fields for a player db. Additive: old keys are never touched.
export function shopDefaults(db) {
  db.coins ??= 0; db.paid ??= {}; db.summits ??= {}; db.weeks ??= {}; db.owned ??= []; db.worn ??= {}; db.scenes ??= []; db.frames ??= [];
  // v1.21: the purple bandana became a color of the bandana. Same drawing, new id.
  const ren = { 'bandana-purple': 'bandana:purple' };
  db.owned = [...new Set(db.owned.map((o) => ren[o] || o))];
  for (const k of Object.keys(db.worn)) if (ren[db.worn[k]]) db.worn[k] = ren[db.worn[k]];
  if (ren[db.goal]) db.goal = ren[db.goal];
  pawDefaults(db);
}

// ---------- paws (v1.47) ----------
// Two paws (v1.72; five slots before). Slot 0 is No corgi: its marks are the cell value PAW, the real "no
// corgi here" mark that Sniff reads and Records counts. Slot 1 is Maybe (cell value 5): a what-if, "a corgi
// might go here", that Sniff and Records ignore. That meaning belongs to the slot; the loadout only says how
// each slot LOOKS.
// db.paws = the look in each slot ('plum', 'gold', 'glow:pink'), db.pawEdge = the outline per slot
// (null | 'white' | 'black'), db.pawMotion = the board-wide motion pattern for animated paws.
export const PAW_SLOTS = 2, PAW_NAMES = ['No corgi', 'Maybe'];
export const PAW_STARTERS = ['plum', 'blue', 'green', 'orange', 'magenta'];
export const PAW_TIERS = [
  { id: 'starter', name: 'Starters', price: 0, paws: PAW_STARTERS, note: 'Free. Put one back any time.' },
  { id: 'bold', name: 'Bold starters', price: 150, paws: PAW_STARTERS.map((c) => `bold-${c}`), note: 'The starter colors at full strength, not see-through.' },
  { id: 'solid', name: 'Solid colors', price: 350, paws: ['white', 'charcoal', 'navy', 'teal', 'chocolate', 'sky'] },
  { id: 'texture', name: 'Textures', price: 900, paws: ['gold', 'pride', 'checker', 'cow', 'polka', 'watermelon'] },
  { id: 'finish', name: '3D finishes', price: 900, paws: ['puffy', 'jelly', 'clay'] },
  { id: 'animated', name: 'Animated', price: 1500, paws: ['glow', 'shine', 'pridewave'] },
  { id: 'special', name: 'Specials', price: 2000, paws: ['fireworks', 'ripple', 'holo', 'neon', 'disco'], note: 'The grandest paws: their effects reach past the paw.' },
  // Zoomies Week (v1.65): earned by finishing all 7 runs of a mode; never for sale, grown-ups only.
  { id: 'zoom', name: 'Zoomies Week prizes', price: 0, prize: true, paws: ['zoomcozy', 'zoomhard', 'zoomext'] },
];
// Extra colors of a theme, 100 each once you own the theme (like outfit colors). The theme's own look is its first color.
export const PAW_THEME_COLORS = { glow: ['pink', 'mint'], puffy: ['pink', 'blue', 'green'], jelly: ['pink', 'blue', 'green'], clay: ['pink', 'blue', 'green'], cow: ['black'], polka: ['white'] };
export const PAW_THEME_BASE = { glow: 'Purple', puffy: 'Plum', jelly: 'Plum', clay: 'Plum', cow: 'White', polka: 'Pink' };
export const PAW_COLOR_PRICE = 100, EDGE_PRICE = 150, MOTION_PRICE = 2000;
export const EDGE_IDS = Object.keys(EDGES), MOTION_IDS = Object.keys(MOTIONS);
const tierOf = (look) => PAW_TIERS.find((t) => t.paws.includes(look.split(':')[0])) || null;
// Every look on sale: base looks and theme colors.
export const PAW_LOOKS = PAW_TIERS.flatMap((t) => t.paws.flatMap((p) => [p, ...(PAW_THEME_COLORS[p] || []).map((c) => `${p}:${c}`)]));
const isLook = (look) => PAW_LOOKS.includes(look);
// A paw look's colors, theme color first: [{ look, id, name, dot }].
export function pawColors(look) {
  const t = String(look).split(':')[0];
  if (!PAW_THEME_COLORS[t]) return [];
  return [t, ...PAW_THEME_COLORS[t].map((c) => `${t}:${c}`)].map((l) => ({ look: l, id: `paw:${l}`, name: l.includes(':') ? cap(l.split(':')[1]) : PAW_THEME_BASE[t], dot: PAWS[l]?.dot || '#ccc' }));
}
const cap = (s) => s[0].toUpperCase() + s.slice(1);
const pawItems = new Map();
function pawItem(id) {
  if (pawItems.has(id)) return pawItems.get(id);
  const [kind, ...rest] = id.split(':'), key = rest.join(':');
  let it = null;
  if (kind === 'paw' && isLook(key)) {
    const t = tierOf(key), theme = key.split(':')[0], variant = key.includes(':');
    it = { id, slot: 'paw', look: key, tier: t.id, name: `${PAWS[key]?.name || cap(key)} paw`, price: variant ? PAW_COLOR_PRICE : t.price, thumb: '0 0 40 40', art: pawArt(key), ...(variant ? { variant: true, needs: `paw:${theme}` } : {}), ...(t.prize ? { prize: 'zoom', event: 'zoom' } : {}) };
  } else if (kind === 'edge' && EDGES[key]) {
    it = { id, slot: 'edge', edge: key, name: EDGES[key].name, price: EDGE_PRICE, thumb: '-3 -3 46 46', art: `<use href="#pw-d" fill="none" stroke="${EDGES[key].color}" stroke-width="4.5" stroke-linejoin="round"/><use href="#pw-d" fill="#5B2A6E"/>` };
  } else if (kind === 'motion' && MOTIONS[key]) {
    // A little 3x3 of paws, darker where the beat is, for tiles and the piggy bank.
    const mini = [0, 1, 2].flatMap((r) => [0, 1, 2].map((c) => { const o = key === 'together' ? 1 : 0.35 + 0.65 * ((motionDelay(key, r, c, 3) % 2.4) / 2.4); return `<use href="#pw-d" fill="#9B6BFF" opacity="${o.toFixed(2)}" transform="translate(${c * 13 + 0.5} ${r * 13 + 0.5}) scale(.32)"/>`; })).join('');
    it = { id, slot: 'motion', motion: key, name: `${MOTIONS[key].name} motion`, price: key === 'together' ? 0 : MOTION_PRICE, thumb: '0 0 40 40', art: mini };
  }
  pawItems.set(id, it);
  return it;
}
// Owns this look: starters are free, anything else must be bought.
export const ownsPaw = (db, look) => PAW_STARTERS.includes(look) || (db.owned || []).includes(`paw:${look}`);
export const ownsEdge = (db, e) => e == null || (db.owned || []).includes(`edge:${e}`);
export const ownsMotion = (db, m) => m === 'together' || (db.owned || []).includes(`motion:${m}`);
// Before v1.72 there were five slots. Slot 0 stays No corgi; Maybe gets the brainstorm paw the player cared
// about: the first one that was bought, else the first with an outline, else slot 1 (blue unless changed).
// Its outline comes along. The other three go back to the closet: everything bought stays owned.
function fromFiveSlots(db) {
  if (!Array.isArray(db.paws) || db.paws.length <= PAW_SLOTS) return;
  const edge = Array.isArray(db.pawEdge) ? db.pawEdge : [], old = [1, 2, 3, 4].filter((k) => isLook(db.paws[k]) && ownsPaw(db, db.paws[k]));
  const k = old.find((x) => !PAW_STARTERS.includes(db.paws[x])) ?? old.find((x) => edge[x]) ?? 1;
  db.paws = [db.paws[0], db.paws[k]];
  db.pawEdge = [edge[0] ?? null, edge[k] ?? null];
}
// Fresh or repaired paw fields: 2 distinct owned looks, outlines the player owns, a motion they own.
export function pawDefaults(db) {
  fromFiveSlots(db);
  const ok = Array.isArray(db.paws) && db.paws.length === PAW_SLOTS && db.paws.every((l) => isLook(l) && ownsPaw(db, l)) && new Set(db.paws).size === PAW_SLOTS;
  if (!ok) {
    const keep = Array.isArray(db.paws) ? db.paws.slice(0, PAW_SLOTS) : [];
    const out = [];
    for (let k = 0; k < PAW_SLOTS; k++) {
      const l = keep[k];
      out.push(isLook(l) && ownsPaw(db, l) && !out.includes(l) ? l : null);
    }
    // Empty slots get the starter that belongs there, or the next free one.
    for (let k = 0; k < PAW_SLOTS; k++) if (!out[k]) out[k] = [PAW_STARTERS[k], ...PAW_STARTERS].find((s) => !out.includes(s));
    db.paws = out;
  }
  db.pawEdge = [0, 1].map((k) => { const e = Array.isArray(db.pawEdge) ? db.pawEdge[k] : null; return EDGES[e] && ownsEdge(db, e) ? e : null; });
  if (!MOTIONS[db.pawMotion] || !ownsMotion(db, db.pawMotion)) db.pawMotion = 'together';
}
// Put an owned look in a slot. Each look is in at most one slot: if it was in another slot, the two swap;
// otherwise the old look leaves the loadout (a starter can always be put back). Returns false if not owned.
export function setPaw(db, slot, look) {
  shopDefaults(db);
  if (!(Number.isInteger(slot) && slot >= 0 && slot < PAW_SLOTS) || !isLook(look) || !ownsPaw(db, look)) return false;
  const j = db.paws.indexOf(look);
  if (j >= 0) db.paws[j] = db.paws[slot];
  db.paws[slot] = look;
  return true;
}
export function setEdge(db, slot, edge) {
  shopDefaults(db);
  if (!(Number.isInteger(slot) && slot >= 0 && slot < PAW_SLOTS) || (edge != null && !EDGES[edge]) || !ownsEdge(db, edge)) return false;
  db.pawEdge[slot] = edge ?? null;
  return true;
}
export function setMotion(db, m) {
  shopDefaults(db);
  if (!MOTIONS[m] || !ownsMotion(db, m)) return false;
  db.pawMotion = m;
  return true;
}
// "Reset to starters": plum for No corgi, blue for Maybe, no outlines. Bought things stay owned; the motion pattern stays.
export function resetPaws(db) {
  shopDefaults(db);
  db.paws = PAW_STARTERS.slice(0, PAW_SLOTS);
  db.pawEdge = [null, null];
}

// ---------- scenes and frames ----------
// Earned in the Climb only, never bought. Each unlock rule is [climb prefix, hold]:
// kc = Chill, c = Cozy, hc = Hard, xc = Extreme. The kids reuse the grown-up scenes.
// dark: light text goes on top, and the play screen gets a navy tint instead of a white one.
// Scenes added in a later release are handed out by syncUnlocks from progress already made.
export const CLIMBS = { kc: 'Chill Climb', c: 'Cozy Climb', hc: 'Hard Climb', xc: 'Extreme Climb' };
export const SCENES = [
  { id: 'lawn', name: 'Lawn', at: [['kc', 10], ['c', 20]] },
  { id: 'beach', name: 'Beach', at: [['kc', 20], ['c', 40]] },
  { id: 'mountaintop', name: 'Mountaintop', at: [['c', 60]] },
  { id: 'ocean', name: 'Ocean', at: [['kc', 30], ['hc', 20]] },
  { id: 'autumn', name: 'Autumn forest', at: [['hc', 40]] },
  { id: 'lava', name: 'Lava flow', dark: true, at: [['hc', 60]] },
  { id: 'snowy', name: 'Snowy peak', at: [['hc', 80]] },
  { id: 'night', name: 'Night sky', dark: true, at: [['kc', 40], ['xc', 20]] },
  { id: 'aurora', name: 'Aurora', dark: true, at: [['xc', 40]] },
  { id: 'canyon', name: 'Canyon', at: [['xc', 60]] },
  { id: 'clouds', name: 'Clouds', at: [['xc', 80]] },
  { id: 'space', name: 'Outer space', dark: true, at: [['xc', 100]] },
  { id: 'moon', name: 'The Moon', dark: true, at: [['xc', 120]] },
];
for (const s of SCENES) s.art = SCENE_ART[s.id] || '';
// Every summit gives a frame around the board.
export const FRAMES = [
  { id: 'rainbow', name: 'Rainbow', at: [['kc', 40], ['c', 60]] },
  { id: 'gold', name: 'Gold', at: [['hc', 80]] },
  { id: 'starlight', name: 'Starlight', at: [['xc', 120]] },
];
export const scene = (id) => SCENES.find((x) => x.id === id) || null;
export const frame = (id) => FRAMES.find((x) => x.id === id) || null;
// Kids can't play Extreme and grown-ups don't see Chill, so only some rules apply to each player.
const usable = (kid) => ([c]) => (kid ? c !== 'xc' : c !== 'kc');
export const earnable = (s, kid) => s.at.some(usable(kid));
// "Hard Climb · hold 40": the earliest hold this player can earn it at (kids: their Chill Climb first).
export function unlockAt(s, kid) {
  const rank = ([c, h]) => (kid && c === 'kc' ? 0 : 1000) + h;
  const [c, h] = s.at.filter(usable(kid)).sort((a, b) => rank(a) - rank(b))[0] || s.at[0];
  return { climb: c, hold: h, label: `${CLIMBS[c]} · hold ${h}` };
}
// What a climb hands out, by hold: [{ hold, kind: 'scene'|'frame', it }].
export function milestones(climb) {
  const out = [];
  for (const [kind, list] of [['scene', SCENES], ['frame', FRAMES]])
    for (const it of list) for (const [c, h] of it.at) if (c === climb) out.push({ hold: h, kind, it });
  return out.sort((a, b) => a.hold - b.hold);
}
// A hold counts once it was ever solved: Start over clears `solved`, but `paid` remembers it.
const everSolved = (db, pid) => !!(db.progress?.[pid]?.solved || db.paid?.[pid]);
// Restart one Climb (v1.46, Settings): clear every hold's progress so Cheddar goes back to Base camp.
// v1.51: `paid` is kept, so a re-climb pays only improvements (a messy hold redone clean pays the gap),
// and the summit bonus (db.summits) never pays twice. Coins, outfits, scenes and frames stay. That mode's
// Bonus Yards close again until the summit is re-solved, because bonusOpen checks progress only.
// Returns how many holds were cleared.
export function resetClimb(db, climb) {
  shopDefaults(db);
  const ids = Object.keys(db.progress || {}).filter((k) => k.startsWith(`${climb}:`));
  for (const k of ids) delete db.progress[k];
  return ids.length;
}
// Unlock every scene and frame the player's Climb progress has earned. Idempotent: safe to run on
// every launch and after every solve, never takes anything away, and also covers players whose
// back pay (shopV) ran before scenes existed. Returns what's new, scenes first.
export function syncUnlocks(db) {
  shopDefaults(db);
  const got = [];
  for (const [kind, list, key] of [['scene', SCENES, 'scenes'], ['frame', FRAMES, 'frames']])
    for (const it of list)
      if (!db[key].includes(it.id) && it.at.some(([c, h]) => everSolved(db, `${c}:${h}`))) { db[key].push(it.id); got.push({ kind, it }); }
  // Wild Week shades: all 7 Wild puzzles of a tier solved on or before Sunday 2026-11-29. Granted from
  // progress, so a reload or Start over can't lose them; never removed.
  for (const t of WILD_TIERS) if (!db.owned.includes(t.prize) && wildCount(db, t.id) >= 7) { db.owned.push(t.prize); got.push({ kind: 'shades', it: item(t.prize) }); }
  // Zoomies Week (v1.65): the goggles for any Monday run finished, a mode's paw for all 7 of its runs.
  // Granted from progress (a finished run's progress stays), never removed. Helmets come from the final.
  if (!db.owned.includes('zgoggles') && zoomGoggles(db)) { db.owned.push('zgoggles'); got.push({ kind: 'zprize', it: item('zgoggles') }); }
  for (const m of ZOOM_MODES) if (!db.owned.includes(`paw:${m.paw}`) && zoomCount(db, m.id) >= 7) { db.owned.push(`paw:${m.paw}`); got.push({ kind: 'zprize', it: item(`paw:${m.paw}`) }); }
  return got;
}

// Bonus Yards: an endless pool of extra boards per mode, opened by that mode's summit hold.
// climb prefix -> { b: bonus prefix, summit: last hold }.
export const BONUS = { kc: { b: 'kb', summit: 40 }, c: { b: 'b', summit: 60 }, hc: { b: 'hb', summit: 80 }, xc: { b: 'xb', summit: 120 } };
// Open once the summit is solved in progress (Start over keeps solvedAt, so it can't close them; Restart
// Climb drops progress, so they close until the summit is re-solved). `paid` isn't checked: it outlives a restart.
export const bonusOpen = (db, climb) => { const p = BONUS[climb] && db.progress?.[`${climb}:${BONUS[climb].summit}`]; return !!(p && (p.solved || p.solvedAt)); };

// Pay a just-solved puzzle: the best result pays once. db.paid[pid] holds the coins already paid for it,
// so a solve pays max(0, new - paid): the same result pays 0, a better one the gap, a worse one 0.
// Returns { coins, weekly, summit, full, pct, mistakes, prev } (prev = coins paid before this solve).
// pounced (v1.76) = the corgis a right Pounce found: 5% of the pay for each, on top, only on a board that has never
// paid (pounce.js). It's out.pounce, and it isn't added to db.paid, so "+N for improving" works as before.
export function payout(db, pid, kid, pounced = 0) {
  shopDefaults(db);
  const p = db.progress[pid];
  const out = { coins: 0, weekly: 0, summit: 0, full: 0, pct: 100, mistakes: 0, prev: 0 };
  if (!p?.solved) return out;
  const pay = payFor(pid, p, kid), prev = Number(db.paid[pid]) || 0;
  Object.assign(out, pay, { coins: Math.max(0, pay.coins - prev), prev });
  if (pounced > 0 && db.paid[pid] == null) out.pounce = pounceBonus(pay.coins, pounced);
  if (pay.coins > prev) db.paid[pid] = pay.coins;
  // The summit bonus: once per player, ever, whatever the mistakes.
  const { pre, key, climb } = parse(pid);
  if (climb && Number(key) === CLIMB_HOLDS[pre] && !db.summits[pre]) { db.summits[pre] = 1; out.summit = summitBonus(pre, kid); }
  if (!kid && onDay(pid, p)) {
    const wk = isoWeek(p.solvedAt);
    if (!db.weeks[wk] && weekDays(db.progress, wk) >= RATES.weeklyDays) { db.weeks[wk] = 1; out.weekly = RATES.weekly; db.weekYay = p.solvedAt; } // weekYay: home shows the full card once (v1.79)
  }
  db.coins += out.coins + out.weekly + out.summit + (out.pounce || 0);
  return out;
}

// Cheddar's tricks (v1.35): a lesson pays once, when all 10 of its practice boards are done (with or
// without help). More practice and replays pay nothing. Returns the coins paid (0 if paid before).
export const LESSON_PAY = { grown: 10, kid: 20 };
export function lessonPay(db, id, kid) {
  const r = ((db.lessons ||= {})[id] ||= {});
  if (r.paid) return 0;
  r.paid = 1;
  const c = kid ? LESSON_PAY.kid : LESSON_PAY.grown;
  db.coins = (db.coins || 0) + c;
  return c;
}

// The two-paws lesson (v1.72, ui/twopaws.js) takes a minute, so it pays less. Once per player.
export const PAWS_PAY = { grown: 5, kid: 10 };
export function pawsPay(db, kid) {
  const r = (db.twoPaws ||= {});
  if (r.paid) return 0;
  r.paid = 1;
  const c = kid ? PAWS_PAY.kid : PAWS_PAY.grown;
  db.coins = (db.coins || 0) + c;
  return c;
}

// First launch with the shop: credit every puzzle already solved (v1.50 base rates, no clean bonus,
// no weekly back pay). Weeks that already qualify are marked paid so they can't pay later.
// Kids also get their starting 100. Runs once per player (db.shopV). Sets paid[pid] = 1 (the old
// flag); topUp, which runs right after, turns every flag into the coins it stands for.
export function backPay(db, kid) {
  shopDefaults(db);
  if (db.shopV) return null;
  let coins = 0, puzzles = 0;
  for (const [pid, p] of Object.entries(db.progress || {})) {
    if (!p?.solved || db.paid[pid]) continue;
    db.paid[pid] = 1; puzzles++;
    coins += oldCoinsFor(pid, p, kid, false);
  }
  if (!kid) for (const p of Object.values(db.progress || {})) if (p?.solvedAt) { const wk = isoWeek(p.solvedAt); if (weekDays(db.progress, wk) >= RATES.weeklyDays) db.weeks[wk] = 1; }
  const start = kid ? RATES.kidStart : 0;
  db.coins += coins + start;
  db.shopV = 1;
  return { coins, puzzles, start };
}

// One-time top-ups ("Coins got a raise!"), once per player per rate change: db.shopV 1 -> 2 (v1.51) -> 3 (v1.52).
// v1.51: until then paid[pid] was a flag (1). For every Climb hold paid: the old payout (v1.50 rules, clean
// bonus from the saved mistakes) vs the new one (saved mistakes): credit the difference, at least 0, and
// store what was actually paid. Summits already reached get their summit bonus. Dailies, past days, Bonus
// Yards and Wild Week aren't topped up: their paid becomes the old amount, so a later improvement can't
// pay twice. v1.52 raised the kids' hold ramp: every Climb hold whose pay now beats what was paid gets the
// gap (grown-ups: nothing changed, so 0). Safe to run twice.
// Returns null if already done, else { coins, holds, climbs: [{ climb, holds, coins, summit }], summits }.
export const SHOP_V = 3;
export function topUp(db, kid) {
  shopDefaults(db);
  if (!db.shopV || db.shopV >= SHOP_V) return null;
  const by = {}, row = (c) => (by[c] ||= { climb: c, holds: 0, coins: 0, summit: 0 });
  let coins = 0, holds = 0, summits = 0;
  if (db.shopV < 2) {
    for (const pid of Object.keys(db.paid)) {
      const p = db.progress?.[pid] || {}, { pre, climb } = parse(pid);
      // A flag (1) means "paid under the old rules". Every converted amount is at least 2 (the old minimum),
      // so a second run sees amounts, not flags, and pays nothing again.
      const old = db.paid[pid] === 1 ? oldCoinsFor(pid, p, kid) : Number(db.paid[pid]) || 0;
      if (!climb) { db.paid[pid] = old; continue; }
      const now = payFor(pid, p, kid).coins, gain = Math.max(0, now - old);
      db.paid[pid] = Math.max(now, old);
      const c = row(pre); c.holds++; c.coins += gain; coins += gain; holds++;
    }
    for (const climb of Object.keys(CLIMB_HOLDS)) {
      const b = summitBonus(climb, kid), pid = `${climb}:${CLIMB_HOLDS[climb]}`;
      if (!b || db.summits[climb] || !everSolved(db, pid)) continue;
      db.summits[climb] = 1; row(climb).summit = b; summits += b;
    }
  } else {
    // v1.52: pay the gap on any Climb hold that now pays more than was paid (paid holds amounts by now).
    for (const pid of Object.keys(db.paid)) {
      const { pre, climb } = parse(pid);
      if (!climb) continue;
      const now = payFor(pid, db.progress?.[pid] || {}, kid).coins, was = Number(db.paid[pid]) || 0, gain = Math.max(0, now - was);
      if (gain) db.paid[pid] = now;
      const c = row(pre); c.holds++; c.coins += gain; coins += gain; holds++;
    }
  }
  db.coins += coins + summits;
  db.shopV = SHOP_V;
  const order = ['kc', 'c', 'hc', 'xc'];
  return { coins: coins + summits, holds, summits, climbs: order.filter((c) => by[c]).map((c) => by[c]) };
}

// v1.61: the raise rebuilt for a replay (Settings → Replay my coin raise; Jonathan missed the party).
// Pure, changes nothing. Counts the Climb holds solved before the solve log started (its backfilled
// entries), or every paid hold if there's no log: today's pay minus the v1.50 pay, at least 0, plus the
// summit bonus where that summit is among them. Close to what was paid, not exact (mistakes saved since).
export function raiseReplay(db, kid) {
  const log = Array.isArray(db.log) ? db.log : [];
  const before = log.length ? new Set(log.filter((e) => e.bf).map((e) => e.id)) : null;
  const by = {}, row = (c) => (by[c] ||= { climb: c, holds: 0, coins: 0, summit: 0 });
  let coins = 0, holds = 0, summits = 0;
  for (const pid of Object.keys(db.paid || {})) {
    const { pre, climb } = parse(pid);
    if (!climb || (before && !before.has(pid))) continue;
    const p = db.progress?.[pid] || {}, gain = Math.max(0, payFor(pid, p, kid).coins - oldCoinsFor(pid, p, kid));
    const c = row(pre); c.holds++; c.coins += gain; coins += gain; holds++;
  }
  for (const climb of Object.keys(CLIMB_HOLDS)) {
    const b = summitBonus(climb, kid), pid = `${climb}:${CLIMB_HOLDS[climb]}`;
    if (!b || !db.summits?.[climb] || !db.paid?.[pid] || (before && !before.has(pid))) continue;
    row(climb).summit = b; summits += b;
  }
  const order = ['kc', 'c', 'hc', 'xc'];
  return { coins: coins + summits, holds, summits, climbs: order.filter((c) => by[c]).map((c) => by[c]) };
}

// Buy an item. Returns false if it's owned already or the player can't afford it.
export function buy(db, id, kid) {
  shopDefaults(db);
  const it = item(id);
  if (!it || it.prize || db.owned.includes(id)) return false; // Wild Week prizes are earned, never bought
  if (it.variant && !(it.needs ? db.owned.includes(it.needs) : ownsLine(db, id))) return false; // colors come after you own the item itself
  if (!it.price) return false; // starters and Together are free, nothing to buy
  const cost = priceFor(it, kid);
  if (db.coins < cost) return false;
  db.coins -= cost;
  db.owned.push(id);
  if (db.goal === id) delete db.goal; // a kid's piggy bank target is done once it's bought
  return true;
}

// ---------- hint prices (Sniff) ----------
// Free on Chill and Cozy. Hard 25 and Extreme 50 for every player (kids pay the same, Jonathan's
// call), in dailies, past days, Climb holds and Bonus Yards alike. A puzzle that already paid out
// (a replay after Start over) has nothing left to earn, so its hints are free.
// v1.28: the price is split across the two taps. The lesson (where to look + the technique's name)
// is 1/5 of it, the answer the other 4/5: Hard 5 + 20, Extreme 10 + 40.
export const SNIFF_PRICE = { hd: 25, hc: 25, hb: 25, xd: 50, xc: 50, xb: 50 };
// part: 'look' (tap 1), 'answer' (tap 2), or leave it out for the whole step.
export function sniffPrice(db, pid, part) {
  // Free only on a replay: paid and solved before in progress. A re-climbed hold (Restart Climb keeps
  // `paid` but drops progress) isn't a replay, so its hints cost again (v1.51).
  const replay = db.paid?.[pid] && db.progress?.[pid]?.solvedAt;
  const all = replay ? 0 : SNIFF_PRICE[String(pid).split(':')[0]] ?? 0;
  const look = all / 5;
  return part === 'look' ? look : part === 'answer' ? all - look : all;
}
// Spend coins on one part of a Sniff. Returns false (and spends nothing) if the player can't afford it.
export function paySniff(db, pid, part) {
  shopDefaults(db);
  const cost = sniffPrice(db, pid, part);
  if (!(Number(db.coins) >= cost)) return false;
  db.coins = Number(db.coins) - cost;
  return true;
}
