import { decodeRegions, decodeSolution, transformBoard, sniff, rng, grade, onlyWhatIfs } from './engine.js';
import { logDefaults, backfillLog, fillLog, logSolve, newCounts, pawDiff, tapOffGrace, notePaws, undoPaws, fitOf } from './stats.js';
import { cheddarHead, cheddarLoaf, partyHat, paw, treat, artDefs, coinIcon, closetIcon, sniffIcon, still, kartSvg } from './art.js';
import { ITEMS, SLOTS, item, outfit, colorsOf, baseId, ownsLine, priceFor, shopDefaults, payout, backPay, topUp, payFor, holdPay, summitBonus, CLIMB_HOLDS, buy, SCENES, FRAMES, CLIMBS, scene, frame, earnable, unlockAt, milestones, syncUnlocks, resetClimb, weekPlan, raiseReplay, PAW_TIERS, PAW_STARTERS, PAW_NAMES, pawColors, ownsPaw, ownsEdge, ownsMotion, setPaw, setEdge, setMotion, resetPaws, EDGE_IDS, MOTION_IDS, BONUS, bonusOpen, sniffPrice, paySniff, WILD, WILD_TIERS, WILD_CLEAN, wildTier, wildDates, wildOn, wildOver, wildOpen, wildCount,
  ZOOM, ZOOM_MODES, zoomMode, zoomDates, zoomDeadline, zoomFinal, zoomClose, zoomOn, zoomLive, zoomState, zoomCatchList, zoomCount, zoomLadder, zoomSettle, zoomPaid, zoomHelmet, zoomGoal } from './shop.js';
import { recordsFor, ghostLap, paceOf, CLIMB_OF } from './records.js';
import { FAM_KEY, BATCH, famState, parseInvite, boardName, pending, sentKey, famError, NAME_MAX } from './family.js';
import { RACE, RACE_HOLDS, climbsOf, raceFor, rivalOf, catchUp, isoOf } from './race.js';
import { flierData, flierText, drawFlier } from './flier.js';
import { ZREPLAY, replayOn, replayKey, firstRun, othersOn, wonOn, highlights, replayCur, replayBest, replayKeep, replayDone, replayTidy } from './replay.js';
import { pawSwitch, pickHalf, initTwoPaws, openPaws, pawsOffer, pawsOfferText, pawsAsked, pawsDone } from './twopaws.js';
import { PAWS, EDGES, MOTIONS, pawSvg, shadowSvg, pawSwatch, pawArt, pawDefs, pawCss, motionDelay } from './pawart.js';
import { winStats, weekStats, winText, weekText, drawWinCard, drawWeekCard } from './share.js';
import { PICS } from './pictures.js';
import { POUNCE, POUNCE_SAY, pounceBoard, pounceCheck, pounceDare, pounceRight, pounceMiss } from './pounce.js';
import { initTricks, loadLessons, openLesson, renderTricks, trickOffer, snoozeTrick, trickDone, offerText, linkName, migrateLessons } from './tricks.js';

// ---------- constants ----------
const NAME = 'Halina'; // the Default player's name until they set their own in Settings
const VERSION = '1.76'; // bump with CACHE in sw.js on every release
// The family board's Worker URL (server/README.md). Empty = the Family switch stays hidden, unless an invite
// link carried &api=... (kept in corgidoku:fam). Either way the board never writes a player's save.
const FAMILY_API = 'https://corgidoku-board.brothernod.workers.dev';
const YARD_COLORS = ['#FFA8D2', '#C9AEFF', '#93D7FF', '#93F0C8', '#FFE77A', '#FFBE8F', '#FF9C9C', '#EFB2F7', '#86E6EA', '#CDF78A'];
const YARD_NAMES = ['pink', 'purple', 'blue', 'mint', 'yellow', 'orange', 'red', 'lavender', 'teal', 'lime']; // how Sniff names each yard color
// Yard colors are shuffled per puzzle (v1.31). Every shipped board grew yard k from row k's corgi, so
// the color alone gave the row away (the pink yard's corgi was always in row 1, purple's in row 2…).
// A permutation of the first n colors, seeded by the puzzle id, fixes that at render time: no puzzle
// file changes, and saved progress (which stores cells, not colors) is untouched.
function yardPerm(pid, n) {
  let h = 2166136261;
  for (const ch of String(pid)) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  const rand = rng(h >>> 0), p = [...Array(n).keys()];
  for (let i = n - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [p[i], p[j]] = [p[j], p[i]]; }
  return p;
}
const HOLD_COLORS = ['#FF5FA8', '#FF9F45', '#FFC93C', '#3FD98B', '#46B3FF', '#9B6BFF'];
const EMPTY = 0, PAW = 1, AUTO = 2, CORGI = 3, NOPE = 4; // NOPE = a wrong guess, shown as a red paw
// Two paws (v1.72; five slots before). Slot 0 = No corgi, stored as PAW: "I'm sure", the mark Sniff reads and
// Records counts. Slot 1 = Maybe, stored as 5: a what-if ("a corgi might go here") that both ignore. What each
// one LOOKS like comes from the player's loadout (db.paws, db.pawEdge; set in the Closet's Paws tab, rules in
// shop.js), looked up when drawing. Saves from before v1.72 can hold 6-8 (more brainstorm colors): they open as 5.
const MAYBE = 5;
const slotOf = (v) => (v >= 5 ? 1 : 0);
const pawMotionOn = () => db.settings.pawMotion !== false;
const isPaw = (v) => v === PAW || v >= 5;
const pawValue = () => (db.settings.pawColor ? MAYBE : PAW);

// ---------- players ----------
// Everyone sharing the phone gets their own progress, streak and settings.
// The default player keeps the original storage key so nothing already saved is lost.
const PLAYERS = {
  main: { name: NAME, label: '🌈 Default', key: 'corgidoku:v1' },
  // The kid players' ids and storage keys never change; only their shown names can (Settings → Kid 1 / Kid 2 name).
  holden: { name: 'Holden', icon: '⭐', key: 'corgidoku:v1:holden', kid: true, color: '#46B3FF' },
  quentin: { name: 'Quentin', icon: '🐙', key: 'corgidoku:v1:quentin', kid: true, color: '#2FC27F' },
};
// Kids' names live in one shared key (every player sees the same names), so another family can use the app.
const NAMES_KEY = 'corgidoku:names';
let kidNames = {};
try { kidNames = JSON.parse(localStorage.getItem(NAMES_KEY) || '{}') || {}; } catch {}
const kidName = (k) => (kidNames[k] || '').trim() || PLAYERS[k].name;
const playerLabel = (k) => (PLAYERS[k].kid ? `${PLAYERS[k].icon} ${esc(kidName(k))}` : PLAYERS[k].label);
const PLAYER_KEY = 'corgidoku:player';
let player = 'main';
try { const p = localStorage.getItem(PLAYER_KEY); if (PLAYERS[p]) player = p; } catch {}
const me = () => PLAYERS[player];
const isKid = () => !!me().kid;
// Shown name: kids have fixed names; the Default player can set theirs in Settings.
const nm = () => (isKid() ? kidName(player) : (db.settings.name || '').trim() || NAME);
const isHalina = () => !isKid() && nm().toLowerCase() === 'halina';
// Coin amounts with the corgi coin icon in front, e.g. coin(245).
const coin = (n) => `${coinIcon()}&#8239;${n}`;
// Cheddar in what the player has on (the Closet passes a preview look instead).
const dressed = (worn = db.worn) => outfit(worn);
// What board corgis wear (when dressed up) and put on at the win party: the hat and the face item.
// Neck items don't show on a head.
const headLook = () => { const o = dressed(); return { head: o.head, face: o.face }; };
const boardHead = () => cheddarHead(db.settings.dressBoard ? headLook() : {});
const esc = (t) => String(t).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

// ---------- storage ----------
const defaults = { progress: {}, settings: { autoPaws: true, relaxed: false, timer: true, mode: 'cozy', research: false, pawColor: 0, easyTap: false, dressBoard: false, sparkles: true, pawMotion: true }, seenHelp: false };
// Kids start in Chill, with no treat penalty, no clock, the forgiving double-tap and dressed-up board corgis.
const kidDefaults = { mode: 'kids', relaxed: true, timer: false, easyTap: true, dressBoard: true };
let db;
function loadDb() {
  const base = structuredClone(defaults);
  if (isKid()) Object.assign(base.settings, kidDefaults);
  let saved = {}, raw = null;
  try { raw = localStorage.getItem(me().key); saved = JSON.parse(raw || '{}') || {}; } catch {
    // v1.59: a save that can't be read is copied aside before anything can write over it (it's in Backup codes too).
    try { if (raw && !localStorage.getItem(`corgidoku:rescue:${player}`)) localStorage.setItem(`corgidoku:rescue:${player}`, raw); } catch {}
    saved = {};
  }
  if (!saved || typeof saved !== 'object' || Array.isArray(saved)) saved = {};
  db = { ...base, ...saved };
  db.settings = { ...base.settings, ...saved.settings };
  // Shop fields are additive. The first launch with the shop pays for puzzles already solved.
  shopDefaults(db);
  const bp = backPay(db, isKid());
  // v1.51: the one-time coin raise for Climbs already done (and summit bonuses), then its celebration.
  const tu = topUp(db, isKid());
  // Scenes and frames already earned in the Climb. Idempotent, so it also covers players whose
  // back pay ran before scenes existed (shopV already 1), and any scenes added in later releases.
  const got = syncUnlocks(db);
  // v1.36: the v1.35 What if lesson became three parts (6b ✓ for anyone who learned it).
  const mig = migrateLessons(db);
  // v1.53: the solve log (db.uid, db.log). Backfill one entry per puzzle solved before the update; idempotent.
  const hadLog = Array.isArray(db.log) && typeof db.uid === 'string';
  logDefaults(db);
  const bf = backfillLog(db, puzzleInfo);
  if (bp) welcome = bp;
  // v1.60: the raise waits in the save until its party is actually on screen. Before, it lived only in
  // memory, so a launch that never reached home (puzzles didn't load, app closed mid-load) paid it silently.
  if (tu && tu.coins > 0) db.raiseDue = tu;
  unlocked = got;
  if (bp || tu || got.length || mig || bf || !hadLog) { try { localStorage.setItem(me().key, JSON.stringify(db)); } catch {} }
}
let welcome = null; // back pay result waiting for its one-time "Welcome to the closet" sheet
let unlocked = []; // scenes/frames found by the launch sync, waiting for their one-time sheet
loadDb();
const save = () => { try { localStorage.setItem(me().key, JSON.stringify(db)); } catch {} };
// Double-tap timing: kids get a longer window and a little finger wiggle room.
const tapWindow = () => (db.settings.easyTap ? 560 : 380);
const tapSlop = () => (db.settings.easyTap ? 16 : 0); // px of movement still counted as a tap

// ---------- dates ----------
const pad = (x) => String(x).padStart(2, '0');
const todayISO = () => { const d = new Date(); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };
const addDays = (iso, k) => new Date(Date.parse(iso + 'T00:00:00Z') + k * 864e5).toISOString().slice(0, 10);
const pretty = (iso) => new Date(iso + 'T12:00:00Z').toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric', timeZone: 'UTC' });
const clock = (s) => `${Math.floor(s / 60)}:${pad(Math.floor(s % 60))}`;

// ---------- puzzles ----------
// Modes. Each has its own puzzle file, ids, streak and climb.
// kids: only the kids see it. grownup: the kids don't.
const MODES = {
  kids: { file: 'puzzles-kids.json', d: 'kd', c: 'kc', b: 'kb', label: '🐣 Chill', climb: 'The Chill Climb', kids: true },
  cozy: { file: 'puzzles.json', d: 'd', c: 'c', b: 'b', label: '🌈 Cozy', climb: 'The Climb' },
  hard: { file: 'puzzles-hard.json', d: 'hd', c: 'hc', b: 'hb', label: '🔥 Hard', climb: 'The Hard Climb' },
  extreme: { file: 'puzzles-extreme.json', d: 'xd', c: 'xc', b: 'xb', label: '⚡ Extreme', climb: 'The Extreme Climb', grownup: true },
};
const DATA = {};
const BDATA = {}; // Bonus Yards pools, fetched only once a mode's summit opens them
let PUZ;
let daily = new Map();
// Chill only shows up for the kids and Extreme only for grown-ups; everyone can pick Cozy or Hard.
const modesFor = () => Object.keys(MODES).filter((k) => (!MODES[k].kids || isKid()) && (!MODES[k].grownup || !isKid()));
const mode = () => (modesFor().includes(db.settings.mode) ? db.settings.mode : isKid() ? 'kids' : 'cozy');
const D = (k) => `${MODES[mode()].d}:${k}`;
const C = (k) => `${MODES[mode()].c}:${k}`;
const B = (k) => `${MODES[mode()].b}:${k}`;
const kindOf = (pre) => pre.slice(-1); // 'd' daily, 'c' climb, 'b' bonus yard, 'w' Wild Week
const modeOf = (pre) => Object.keys(MODES).find((k) => [MODES[k].d, MODES[k].c, MODES[k].b].includes(pre));

// ---------- Wild Week (v1.31) ----------
// Mon 2026-11-23 to Sun 2026-11-29, grown-ups only. wild.json holds 3 sets a day (Cozy 2 maps, Hard 3,
// Extreme 4): one answer, several yard maps that take turns every 15 s over shared marks.
let WDATA = null;
const SWAP = 15; // seconds each map stays on screen
const WCHIP = ['#FF5FA8', '#46B3FF', '#3FD98B', '#FF9F45']; // map A-D chip colors
const WMODE = { cozy: 'w', hard: 'hw', extreme: 'xw' }; // Wild solves count in that mode's Solved
const wildSet = (date, tier) => WDATA?.days?.find((d) => d.date === date)?.[tier] || null;
const WP = (tier, date) => `${wildTier(tier).pre}:${date}`;
const showWild = () => !isKid() && !!WDATA && wildOn(todayISO());
const dayShort = (iso) => new Date(iso + 'T12:00:00Z').toLocaleDateString(undefined, { weekday: 'short', timeZone: 'UTC' });
const dayMonth = (iso) => new Date(iso + 'T12:00:00Z').toLocaleDateString(undefined, { month: 'short', day: 'numeric', timeZone: 'UTC' });
// The deadline pill: "Limited time · ends Sun Nov 29, 11:59 pm", then "2 days left" on Saturday, "Last day!" on Sunday.
function wildPill(t = todayISO()) {
  if (t === WILD.end) return '<b>Last day!</b> · ends 11:59 pm';
  if (t === addDays(WILD.end, -1)) return 'Limited time · <b>2 days left</b>';
  return `Limited time · ends ${WILD.ends}`;
}
// Wild puzzles open right now and not solved yet.
const wildOpenList = (t = todayISO()) => wildDates().flatMap((d) => WILD_TIERS.filter((x) => wildOpen(db, d, x.id, t) && !prog(`${x.pre}:${d}`)?.solved).map((x) => ({ date: d, tier: x.id })));
// The shades on a Cheddar head, on a soft yard-colored tile.
const shadesHead = (id) => `<span class="shead">${cheddarHead({ face: item(id).art })}</span>`;
const pips = (k) => `<span class="pips">${[...Array(7)].map((_, i) => `<i class="${i < k ? 'on' : ''}"></i>`).join('')}</span>`;

// ---------- Zoomies Week (v1.65, claude/corgidoku-zoomies-week.md) ----------
// Mon 2026-12-14 to Sun 2026-12-20, grown-ups only. Each day: a Cozy, Hard and Extreme run, each 3 boards (laps)
// on one clock, the same boards for everyone, raced on the family board. A wrong corgi spins the board out:
// everything flies off, the board turns and its colors reshuffle, and the lap starts again (the clock keeps
// running). zoomies.json holds the boards; shop.js the dates, states, coins and prizes; server/board.js
// zoomBoard the race.
// The grace period (v1.70, Jonathan, 2026-12-20, with Halina out of town): any run not finished on its day can
// be raced until Fri Dec 25 (finished by 3 am Dec 26) and counts for its own date. Times on a day you haven't
// raced stay hidden; results and coins are redone as catch-ups land (coins can go back: "I'm okay with you
// taking coins from my bank"); a once-a-day pop-up tells you what's left to catch up on; and the final waits
// until everyone who raced has run all 21 ("The event ends when both Halina and I are done"), or Dec 26.
let ZDATA = null;
// The phone's local time, 'YYYY-MM-DDTHH:MM:SS' (one Date, so the date and time always agree).
const nowLocal = () => { const d = new Date(); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`; };
const zoomRun = (date, md) => ZDATA?.days?.find((d) => d.date === date)?.[md] || null;
// The family board's word on the week (v1.70): a board that knows the grace period (zoom.grace) says when the
// week is over, early (everyone who raced has run all 21) or at 3 am Dec 26. An older board can't, and its
// `over` (Dec 21) means nothing now, so without a board that knows, the week is over when the grace runs out.
const zoomKnows = () => !!zb()?.grace;
const zoomOverNow = (now = nowLocal()) => (zoomKnows() ? !!zb().over : String(now) >= zoomClose());
const zoomEnded = () => zoomKnows() && !!zb().over; // over by the board's word (incl. an early end)
// The home card and the Zoomies screen: while a run can still be played (Mon Dec 14 until the week is over:
// 3 am Dec 26 at the latest since v1.70).
const showZoom = () => !isKid() && !!ZDATA && zoomLive(nowLocal()) && !zoomEnded();
// The spin-out, in game-clock seconds: the red flash, the shake while everything flies off, the turn.
const SPIN = { flash: 0.6, fly: 3.0, turn: 0.6 }, SPIN_T = SPIN.flash + SPIN.fly + SPIN.turn;
const LAP_GAP = 1.5; // seconds the clock pauses between laps while the next board slides in
// Ballast (tenths) split over the 3 laps: lap k's share in seconds (the last lap takes what's left over).
const lapShare = (bal, k) => { const b = Math.max(0, bal | 0), each = Math.floor(b / 3); return (k < 2 ? each : b - 2 * each) / 10; };
const tclock = (tenths) => { const t = Math.max(0, Math.round(tenths)); return `${Math.floor(t / 600)}:${pad(Math.floor((t % 600) / 10))}.${t % 10}`; };
const zmName = (md) => zoomMode(md).name;
// The board's view of Zoomies, if it's loaded (famBoard.zoom from /boards), and names by pid.
const zb = () => (famIn() && famBoard?.zoom) || null;
// The Family view's Zoomies card: Dec 14 to Jan 1 (Dec 27 before v1.70).
const zoomShownNow = () => !!ZDATA && todayISO() >= ZOOM.start && todayISO() <= ZOOM.cardEnd;
const famName = (p) => esc(famBoard?.players?.find((x) => x.p === p)?.name || '?');
const famFit = (p) => famBoard?.players?.find((x) => x.p === p)?.fit || {};

// ---------- bonus yards ----------
// After a mode's summit: an endless run of extra boards (bonus-<mode>.json). Past the end of the
// pool the boards come back turned or mirrored with new yard colors, and the numbers keep going.
const bonusUnlocked = (m = mode()) => bonusOpen(db, MODES[m].c);
const bonusFile = (m) => `bonus-${m}.json`;
function ensureBonus(m = mode()) {
  if (BDATA[m] || !bonusUnlocked(m)) return Promise.resolve(BDATA[m]);
  return (BDATA[m + ':p'] ||= fetch(bonusFile(m)).then((r) => r.json()).then((d) => (BDATA[m] = d)).catch(() => { delete BDATA[m + ':p']; }));
}
function bonusBoard(m, k) {
  const list = BDATA[m]?.bonus;
  if (!list?.length) return null;
  const base = list[(k - 1) % list.length], lap = Math.floor((k - 1) / list.length);
  if (!lap) return base;
  return { ...base, ...transformBoard(base, ((lap - 1) % 7) + 1, lap % base.n) };
}
// The next yard to play: the first one not solved yet.
const bonusNext = () => { let k = 1; while (prog(B(k))?.solved) k++; return k; };
// short: the half-width card next to the Climb on home (no room for "in progress").
function bonusCard(id = 'go-bonus', short = false) {
  const k = bonusNext(), b = bonusBoard(mode(), k), p = prog(B(k));
  const sub = b ? `Yard ${k} · ${b.n}×${b.n}${p && !short ? ' · in progress' : ''}` : short ? 'Fetching…' : 'Fetching the yards…';
  return `<button class="big" id="${id}"><div class="ico" style="background:#FFF1C9">🦴</div>
    <div><b>Bonus Yards</b><span>${sub}</span></div></button>`;
}
function playBonus() {
  ensureBonus().then((d) => { if (d) play(B(bonusNext())); });
}
function useMode(m) {
  db.settings.mode = m; save();
  PUZ = DATA[m];
  daily = new Map(PUZ.daily.map((p) => [p.date, p]));
}
// Extreme: chain score = what-if chains + 3 x (longest chain - 1), same tiers as tools/generate.mjs.
const chainScore = (p) => (p.ch || 0) + 3 * ((p.cd || 1) - 1);
const extremeName = (p) => { if (p.lv < 6) return 'very hard'; const sc = chainScore(p); return sc <= 5 ? 'extreme' : sc <= 11 ? 'brutal' : 'legendary'; };
const levelName = (p) => (mode() === 'extreme' ? extremeName(p) : mode() === 'hard' ? (p.lv >= 5 ? 'very hard' : 'hard') : mode() === 'kids' ? (p.lv >= 3 ? 'a bit tricky' : 'chill') : p.g);
function dailyFor(iso) {
  if (daily.has(iso)) return daily.get(iso);
  // Past the end of the file: wrap around so there's always a puzzle.
  const first = PUZ.daily[0].date;
  const idx = Math.round((Date.parse(iso) - Date.parse(first)) / 864e5);
  const len = PUZ.daily.length;
  return { ...PUZ.daily[((idx % len) + len) % len], date: iso };
}
function load(pid) {
  const [pre, key] = pid.split(':');
  const kind = kindOf(pre);
  if (kind === 'z') {
    // A Zoomies run: play() picks the lap (and its turn and colors) from saved progress.
    const m = zoomMode(pre), laps = zoomRun(key, m.id), b = laps[0];
    return { pid, kind, key, md: m.id, laps, n: b.n, r: b.r, reg: decodeRegions(b.r), sol: decodeSolution(b.s), grade: 'zoom' };
  }
  if (kind === 'w') {
    const t = wildTier(pre), set = wildSet(key, t.id), maps = set.r.map(decodeRegions);
    return { pid, kind, key, tier: t.id, n: set.n, r: set.r.join(','), maps, reg: maps[0], sol: decodeSolution(set.s), grade: 'wild' };
  }
  const p = kind === 'd' ? dailyFor(key) : kind === 'b' ? bonusBoard(modeOf(pre), Number(key)) : PUZ.campaign[Number(key) - 1];
  return { pid, kind, key, n: p.n, r: p.r, reg: decodeRegions(p.r), sol: decodeSolution(p.s), grade: p.g, lv: p.lv };
}

// ---------- special days ----------
function specialBanner(iso) {
  if (isKid()) return ''; // these messages are for Halina
  // Only Cozy goes easy during recovery week, so Hard and Extreme just point there.
  const cozy = mode() === 'cozy';
  // The get-well message is personal, so it only shows when the Default player is named Halina.
  if (iso === '2026-11-11' && isHalina()) return `Thinking of you today, ${esc(nm())} 💗<small>Cheddar is keeping your spot warm. ${cozy ? 'Easy puzzles all week while you rest.' : 'Cozy has easy puzzles all week if you want a gentle one.'}</small>`;
  if (iso > '2026-11-11' && iso <= '2026-11-17') return `Cozy rainbow week 🌈<small>${cozy ? 'Easy, gentle puzzles while you rest up.' : 'Cozy is extra gentle this week if you want an easy one.'} Cheddar approves.</small>`;
  if (iso.slice(5) === '06-15' && isHalina()) return `Happy Birthday, ${esc(nm())}! 🎂🌈<small>Cheddar made you a special puzzle today.</small>`;
  return '';
}

// ---------- helpers ----------
const $ = (id) => document.getElementById(id);
const show = (id) => { if (id !== 'play') pounceEnd(); document.querySelectorAll('.screen').forEach((s) => s.classList.toggle('on', s.id === id)); document.body.dataset.screen = id; };
const reduceMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

// ---------- scenes & frames ----------
// The worn scene fills a fixed layer behind every screen (the play screen tints it in CSS).
// Dark scenes set body.dark so text on the picture turns light. id = a preview (the Closet).
const wornScene = () => (db.scenes.includes(db.worn.scene) ? scene(db.worn.scene) : null);
const wornFrame = () => (db.frames.includes(db.worn.frame) ? frame(db.worn.frame) : null);
function applyScene(s = wornScene()) {
  const el = $('scene'), id = s?.id || '';
  if (el.dataset.id !== id) { el.innerHTML = s ? s.art : ''; el.dataset.id = id; }
  document.body.classList.toggle('scened', !!s);
  document.body.classList.toggle('dark', !!s?.dark);
}
// The top of a scene in a 3:4 box (the landmarks live in the top band).
const sceneThumb = (s, big = false) => (s ? `<div class="sthumb${big ? ' big' : ''}">${s.art.replace('xMidYMid slice', 'xMidYMin slice')}</div>` : `<div class="sthumb pink${big ? ' big' : ''}"></div>`);
// A 4-point sparkle (same shape as the scene sparkles).
const SPARK = '<svg viewBox="-10 -10 20 20"><path d="M0 -9 Q1.6 -1.6 9 0 Q1.6 1.6 0 9 Q-1.6 1.6 -9 0 Q-1.6 -1.6 0 -9Z"/></svg>';
// Sparkles sit on the ring's corners and edges, never over the cells. [left %, top %, size px, delay ms]
const SPARKS = [[0, 0, 20, 0], [100, 0, 13, 220], [100, 100, 20, 110], [0, 100, 13, 330], [32, 0, 10, 160], [68, 100, 10, 270], [0, 55, 10, 400], [100, 42, 10, 60]];
function frameWrap(f, inner, { mini = false, id = '' } = {}) {
  if (!f) return `<div class="bframe${mini ? ' mini' : ''}"${id ? ` id="${id}"` : ''}>${inner}</div>`;
  // Settings → Frame sparkles off: a still ring, no sparkles, no motion.
  const on = db.settings.sparkles;
  const sp = on ? SPARKS.filter((_, k) => !mini || k < 4).map(([x, y, sz, dl], i) => `<i class="fsp" style="left:${x}%;top:${y}%;--s:${mini ? Math.round(sz * 0.7) : sz}px;--dl:${dl}ms;--i:${i};--dx:${x ? 2 : -2}px;--dy:${y ? 2 : -2}px">${SPARK}</i>`).join('') : '';
  return `<div class="bframe framed f-${f.id}${mini ? ' mini' : ''}${on ? ' moving' : ''}"${id ? ` id="${id}"` : ''}><span class="fring"><i></i></span>${inner}${sp}</div>`;
}
function twinkle(el = $('bframe')) {
  if (!el || !el.classList.contains('framed')) return;
  el.classList.remove('twinkle'); void el.offsetWidth; el.classList.add('twinkle');
  setTimeout(() => el.classList.remove('twinkle'), 2400);
}
// A little solved 4x4 board, for frame previews.
const MINI_REG = [0, 0, 1, 1, 0, 0, 1, 1, 2, 2, 3, 1, 2, 2, 3, 3], MINI_SOL = [1, 7, 8, 14];
function miniBoard(f, w = 120) {
  const cells = MINI_REG.map((k, i) => `<div class="cell" style="background:${YARD_COLORS[k]}">${MINI_SOL.includes(i) ? cheddarHead() : ''}</div>`).join('');
  return `<div style="--mw:${w}px">${frameWrap(f, `<div class="mboard">${cells}</div>`, { mini: true })}</div>`;
}
const prog = (pid) => db.progress[pid] || null;

function streak() {
  let s = 0, d = todayISO();
  if (!prog(D(d))?.solved) d = addDays(d, -1);
  while (prog(D(d))?.solved) { s++; d = addDays(d, -1); }
  return s;
}
const solvedCount = () => Object.entries(db.progress).filter(([k, p]) => p.solved && [MODES[mode()].d, MODES[mode()].c, MODES[mode()].b, WMODE[mode()]].includes(k.split(':')[0])).length;
const climbLevel = () => { let i = 1; while (i <= PUZ.campaign.length && prog(C(i))?.solved) i++; return i; };

// ---------- switching modes on home (v1.44) ----------
// Swipe left/right anywhere on home to go to the next/previous mode (same order as the tabs), or tap
// a tab. The mode-dependent cards (.menu, .stats) follow the finger, then slide out and the new
// mode's cards slide in from the side the finger came from. Tabs show ✓ once today's daily is done.
const SLIDE = '.menu,.stats';
const modeStep = (dir) => { const ms = modesFor(); return ms[ms.indexOf(mode()) + dir] || null; };
function pickMode(m, dir) {
  if (!m || m === mode()) return;
  const ms = modesFor();
  dir ||= Math.sign(ms.indexOf(m) - ms.indexOf(mode())) || 1;
  const go = () => {
    useMode(m); renderHome();
    if (!reduceMotion()) $('home').querySelectorAll(SLIDE).forEach((el) => { el.style.setProperty('--sx', `${dir * 70}px`); el.classList.add('slin'); el.addEventListener('animationend', () => el.classList.remove('slin'), { once: true }); });
    if (mode() === 'extreme' && !db.seenExtreme) extremeIntro();
  };
  const out = [...$('home').querySelectorAll(SLIDE)];
  if (reduceMotion() || !out.length) return go();
  out.forEach((el) => { el.style.transition = 'transform .13s ease-in, opacity .13s ease-in'; el.style.transform = `translateX(${-dir * 90}px)`; el.style.opacity = '0'; });
  setTimeout(go, 130);
}
function homeSwipe() {
  const h = $('home');
  let on = false, lock = null, sx = 0, sy = 0, dx = 0, t0 = 0, live = [];
  const reset = (anim) => live.forEach((el) => { el.style.transition = anim ? 'transform .2s ease-out, opacity .2s ease-out' : ''; el.style.transform = ''; el.style.opacity = ''; });
  h.addEventListener('touchstart', (e) => {
    on = false;
    if (e.touches.length !== 1 || !h.classList.contains('on') || document.body.classList.contains('sheeted') || h.classList.contains('wipage')) return;
    const p = e.touches[0];
    if (p.clientX < 24 || p.clientX > innerWidth - 24) return; // leave Safari's edge swipe (back/forward) alone
    on = true; lock = null; sx = p.clientX; sy = p.clientY; dx = 0; t0 = performance.now(); live = [...h.querySelectorAll(SLIDE)];
  }, { passive: true });
  h.addEventListener('touchmove', (e) => {
    if (!on) return;
    const p = e.touches[0]; dx = p.clientX - sx; const dy = p.clientY - sy;
    if (!lock && Math.hypot(dx, dy) > 10) lock = Math.abs(dx) > Math.abs(dy) * 1.2 ? 'x' : 'y';
    if (lock !== 'x') return;
    e.preventDefault();
    if (reduceMotion()) return;
    const x = modeStep(dx < 0 ? 1 : -1) ? dx : dx / 4; // rubber band past the first/last mode
    live.forEach((el) => { el.style.transition = 'none'; el.style.transform = `translateX(${x}px)`; el.style.opacity = String(1 - Math.min(Math.abs(x) / 500, 0.4)); });
  }, { passive: false });
  const end = () => {
    if (!on) return;
    on = false;
    if (lock !== 'x') return;
    const dir = dx < 0 ? 1 : -1, next = modeStep(dir), fast = Math.abs(dx) / (performance.now() - t0) > 0.4;
    if (next && (Math.abs(dx) > 70 || (fast && Math.abs(dx) > 30))) pickMode(next, dir);
    else reset(true);
  };
  h.addEventListener('touchend', end);
  h.addEventListener('touchcancel', () => { if (on && lock === 'x') reset(true); on = false; });
}

// ---------- home ----------
function renderHome() {
  const t = todayISO();
  const p = prog(D(t));
  const dp = dailyFor(t);
  const lvl = climbLevel();
  const banner = specialBanner(t);
  const birthday = isHalina() && t.slice(5) === '06-15';
  const look = dressed();
  if (!look.head && birthday) look.head = partyHat;
  $('home').innerHTML = `
    ${isKid() ? '' : `<button class="coins" id="go-coins" aria-label="${db.coins} coins">${coin(db.coins)}</button>`}
    <div class="title">Corgidoku</div>
    <div class="subtitle">Cheddar's puzzle yard for ${esc(nm())}</div>
    <div class="modes${modesFor().length > 2 ? ' three' : ''}">${modesFor().map((k) => { const dn = !!prog(`${MODES[k].d}:${t}`)?.solved;
      return `<button class="mode${k === mode() ? ' on' : ''}" data-m="${k}"${dn ? ` aria-label="${MODES[k].label.split(' ')[1]}, today's puzzle done"` : ''}>${MODES[k].label}${dn ? '<i class="dn">✓</i>' : ''}</button>`; }).join('')}</div>
    <div class="hero-row"><div class="kidname${nm().length > 8 ? ' long' : ''}" style="--kc:${me().color || 'var(--pink)'}">${esc(nm())}</div>
      <div class="hero kid">${cheddarLoaf(look)}</div></div>
    ${isKid() ? piggyBank() : ''}
    ${banner ? `<div class="banner">${banner}</div>` : ''}
    ${showWild() ? wildCard(t) : ''}
    ${showZoom() ? zoomCard() : ''}
    <div class="menu">
      <button class="big${p?.solved ? ' done' : ''}" id="go-daily"><div class="ico" style="background:#FFE0F0">☀️</div>
        <div><b>Today's puzzle</b><span>${pretty(t)} · ${p?.solved ? `solved in ${clock(p.best)}` : `${dp.n}×${dp.n} · ${p ? 'in progress' : levelName(dp)}`}</span></div></button>
      ${bonusUnlocked() ? '<div class="pair">' : ''}<button class="big" id="go-climb"><div class="ico" style="background:#E6DDFF">🧗‍♀️</div>
        <div><b>${MODES[mode()].climb}</b><span>${lvl > PUZ.campaign.length ? 'Summit reached! 🏔️' : `Hold ${lvl} of ${PUZ.campaign.length}`}</span></div></button>
      ${bonusUnlocked() ? `${bonusCard('go-bonus', true)}</div>` : ''}
    </div>
    <div class="stats">
      <div class="stat"><b>${streak()}</b><span>Day streak</span></div>
      <div class="stat"><b>${solvedCount()}</b><span>Solved</span></div>
      <button class="stat rec" id="go-rec" aria-label="Records"><b>🏆</b><span>Records</span></button>
    </div>
    <div class="row">
      <button class="pill" id="go-past"><span class="e">📅</span>Past days</button>
      <button class="pill" id="go-help"><span class="e">❓</span>How to play</button>
      <button class="pill" id="go-tricks"><span class="e">🎓</span>Tricks</button>
      <button class="pill" id="go-closet"><span class="e">${closetIcon()}</span>Closet</button>
      <button class="pill gear" id="go-set" aria-label="Settings">⚙️</button>
    </div>
    <button class="ver" id="ver">v${VERSION}</button>`;
  $('go-daily').onclick = () => play(D(t));
  $('go-climb').onclick = renderClimb;
  if ($('go-bonus')) $('go-bonus').onclick = playBonus;
  if (bonusUnlocked() && !BDATA[mode()]) { const m = mode(); ensureBonus(m).then((d) => { if (d && m === mode() && $('home').classList.contains('on')) renderHome(); }); }
  $('go-past').onclick = renderPast;
  $('go-rec').onclick = () => renderRecords();
  $('go-help').onclick = () => help();
  $('go-tricks').onclick = renderTricks;
  $('go-set').onclick = settings;
  $('go-closet').onclick = () => renderCloset();
  if ($('go-wild')) $('go-wild').onclick = renderWild;
  if ($('go-zoom')) $('go-zoom').onclick = () => renderZoom();
  if ($('go-coins')) $('go-coins').onclick = () => renderCloset();
  if ($('go-piggy')) $('go-piggy').onclick = () => { const g = item(db.goal); g && !db.owned.includes(g.id) ? renderCloset(PAW_KINDS.includes(g.slot) ? 'paws' : g.slot, g.id) : renderCloset(); };
  document.querySelectorAll('.mode').forEach((b) => (b.onclick = () => pickMode(b.dataset.m)));
  // Tap the version to drop any cached copy and reload fresh.
  $('ver').onclick = async () => {
    $('ver').textContent = 'refreshing…';
    try { for (const k of await caches.keys()) await caches.delete(k); } catch {}
    location.reload();
  };
  show('home');
  zoomFetch(); // Zoomies Week: keep the race board fresh for the card and the morning results
  if (partyStop) return; // a coin party is up (home redrew under it): the next sheet waits for its Later
  if (document.querySelector('.wintro')) return; // a takeover is up
  if (famInvite) famInviteSheet();
  else if (welcome) welcomeSheet();
  else if (db.raiseDue) raiseParty();
  else if (unlocked.length) { const u = unlocked; unlocked = []; unlockSheet(u); }
  else if (showWild() && !db.seenWild) wildIntro();
  else if (showZoom() && !db.seenZoom) zoomIntro();
  else if (zoomFlierDue()) zoomFlier(); // v1.73: the week is over: the flier, then the last coins and helmets
  else if (!isKid() && zoomResultsDue()) zoomResults();
  // v1.70: during the week, the board's first answer comes before the rest (its results and the catch-up
  // pop-up first, then the daily welcome); zoomFetch draws home again once it's in, or once it fails.
  else if (!isKid() && showZoom() && famIn() && famLoading && !zb()) {}
  else if (zoomCatchDue(t)) zoomCatchSheet(); // v1.70: races from earlier days still to run, once a day
  else if (!db.seenPaws && !pawNewsShown) pawNews();
  else if (!isKid() && (db.weekHi || '') < t) weekHi(t);
}

// The daily welcome (v1.58, Jonathan): on the first open of each day, grown-ups see how far along this
// week's 5-of-7 bonus is. Not once it's earned for the week; kids have no weekly bonus.
const DOW = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];
function weekHi(t = todayISO()) {
  db.weekHi = t; save();
  const w = weekPlan(db, t);
  if (w.earned) return;
  const h = new Date().getHours(), hello = h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening', icon = h < 12 ? '☀️' : h < 17 ? '🌤️' : '🌙';
  const pips = w.days.map((d, i) => `<span class="wkp ${d.state}"><i>${d.state === 'done' ? '✓' : ''}</i><small>${DOW[i]}</small></span>`).join('');
  const spare = w.left - w.need, s = (k) => (k === 1 ? '' : 's');
  const line = !w.possible ? `<b>${w.done} of ${w.goal}</b> days this week, so the bonus will have to wait. A fresh week starts Monday!`
    : w.done === 0 && w.left === 7 ? `New week! Solve a daily on <b>${w.goal} of 7 days</b> for <b>${coin(w.coins)}</b>. You can miss two.`
    : `<b>${w.done} of ${w.goal}</b> days this week. ${w.need} more for <b>${coin(w.coins)}</b>. ${spare ? `You can miss ${spare} more day${s(spare)}.` : 'Every day left counts!'}`;
  const todo = !prog(D(t))?.solved;
  sheet(`<h3>${hello}, ${esc(nm())}! ${icon}</h3><div class="wkpips">${pips}</div><p>${line}</p>
    <p class="wksmall">Any mode's daily counts, solved on its own day.</p>
    ${todo ? '<button class="cta" id="wk-go">Play today\'s puzzle ☀️</button>' : ''}<button class="cta${todo ? ' alt' : ''}" id="wk-later">${todo ? 'Later' : 'OK'}</button>`);
  if (todo) $('wk-go').onclick = () => { closeSheet(); play(D(t)); };
  $('wk-later').onclick = closeSheet;
}

// "New: paws in the closet!" (v1.47): a pop-up on home, once per launch, until the player has opened
// the Closet's Paws tab (db.seenPaws, set there). Later = ask again next time the app opens.
let pawNewsShown = false;
const PAW_NEWS = [['gold', 5], ['glow', 1], ['fireworks', 4], ['cow', 2], ['holo', 6]];
function pawNews() {
  pawNewsShown = true;
  const kid = isKid();
  sheet(`<div class="pnews">${PAW_NEWS.map(([look, y]) => `<span class="cell" style="background:${YARD_COLORS[y]}">${pawSvg(look)}</span>`).join('')}</div>
    <h3>New: paws! 🐾</h3>
    <p>${kid ? 'Cheddar\'s closet has new paw marks: shiny gold, cow spots, glowing paws and fireworks. Save up for one!'
      : 'Give your paw marks a new look in the Closet: bold colors, gold, cow spots, glowing paws, fireworks and more.'}</p>
    ${kid ? '' : '<p>Both your paws can have a look of their own: <b>No corgi</b> and <b>Maybe</b>.</p>'}
    <button class="cta" id="pn-go">See the paws ${closetIcon()}</button><button class="cta alt" id="pn-later">Later</button>`);
  $('pn-go').onclick = () => { closeSheet(); renderCloset('paws'); };
  $('pn-later').onclick = closeSheet;
}

// ---------- Wild Week: home card, screen, first-launch sheet ----------
// The rainbow home card (Default player, during the week): today's three tiers, the deadline pill
// and how many Wild puzzles are open. Tapping it opens the Wild Week screen.
function wildCard(t) {
  const tiers = WILD_TIERS.map((x) => {
    const pid = WP(x.id, t), done = prog(pid)?.solved, open = wildOpen(db, t, x.id, t);
    return `<span class="wct ${done ? 's-done' : open ? 's-open' : 's-lock'}">${x.label.split(' ')[0]} ${done ? '✓' : open ? '▶' : '🔒'}</span>`;
  }).join('');
  const open = wildOpenList(t).length;
  return `<button class="wildcard" id="go-wild" aria-label="Wild Week, ${open} puzzles open">
    <div class="wch"><b>🕶️ Wild Week</b><span class="wpill">${wildPill(t)}</span></div>
    <div class="wcrow"><span class="wctiers">${tiers}</span><small>${open ? `${open} open` : 'All caught up!'} ›</small></div></button>`;
}
function renderWild() {
  if (!showWild()) return renderHome();
  stopWild();
  const t = todayISO();
  const prizes = WILD_TIERS.map((x) => {
    const c = wildCount(db, x.id), own = db.owned.includes(x.prize);
    return `<div class="wpz${own ? ' own' : ''}">${shadesHead(x.prize)}<b>${item(x.prize).name.replace(' rave shades', '')}</b>${pips(c)}<small>${own ? 'Earned ✓' : `${Math.min(7, c)} of 7 ${x.name}`}</small></div>`;
  }).join('');
  const btn = (d, x) => {
    const pid = WP(x.id, d), p = prog(pid), set = wildSet(d, x.id);
    if (d > t) return `<button class="wtb s-future" data-pid="${pid}" disabled aria-label="Wild ${x.name}, opens ${dayShort(d)}"><b>${x.label.split(' ')[0]}</b><small>Opens ${dayShort(d)}</small></button>`;
    if (p?.solved) return `<button class="wtb s-done" data-pid="${pid}" style="--tc:${x.color}"><b>✓ ${clock(p.best)}</b><small>${x.name}</small></button>`;
    if (!wildOpen(db, d, x.id, t)) return `<button class="wtb s-lock" data-pid="${pid}" aria-label="Wild ${x.name}, locked"><b>🔒</b><small>Beat ${WILD_TIERS[WILD_TIERS.indexOf(x) - 1].name} first</small></button>`;
    return `<button class="wtb s-open" data-pid="${pid}" style="--tc:${x.color}"><b>${x.label.split(' ')[0]} ${x.name}</b><small>${p ? 'In progress' : `${set.r.length} maps · ${set.n}×${set.n}`}</small></button>`;
  };
  const rows = wildDates().map((d) => `<div class="wday${d === t ? ' today' : ''}${d > t ? ' later' : ''}"><div class="wdl"><b>${d === t ? 'Today' : dayShort(d)}</b><small>${dayMonth(d)}</small></div>${WILD_TIERS.map((x) => btn(d, x)).join('')}</div>`).join('');
  $('wild').innerHTML = `
    <div class="bar"><button class="back">‹</button><h2>Wild Week</h2><span class="ghost"></span></div>
    <div class="wprize"><span class="wpill">${wildPill(t)}</span>
      <p>Solve all 7 Wild puzzles of a tier to win its rave shades for Cheddar. They can't be bought, and they're gone after ${WILD.ends}.</p>
      <div class="wpzs">${prizes}</div>
      <button class="cta wshare" id="wshare">📤 Share my week</button></div>
    <p class="wrules">The yard maps take turns every ${SWAP} s over one set of corgis and paws · beat Cozy to open Hard, Hard to open Extreme · double coins · no Sniff</p>
    <div class="wdays">${rows}</div>`;
  $('wild').querySelector('.back').onclick = renderHome;
  $('wshare').onclick = shareWeek;
  $('wild').querySelectorAll('.wtb[data-pid]').forEach((b) => (b.onclick = () => play(b.dataset.pid)));
  show('wild');
  // Bring the first unfinished day (a tier not yet solved, up to today) into view, below the sticky bar.
  const days = wildDates().filter((d) => d <= t);
  const first = days.find((d) => WILD_TIERS.some((x) => !prog(WP(x.id, d))?.solved)) || t;
  const row = $('wild').querySelectorAll('.wday')[wildDates().indexOf(first)];
  if (row) {
    const sc = $('wild'), box = sc.getBoundingClientRect(), r = row.getBoundingClientRect();
    const barB = sc.querySelector('.bar').getBoundingClientRect().bottom, padB = parseFloat(getComputedStyle(sc).paddingBottom) || 0;
    if (r.bottom > box.bottom - padB) sc.scrollTop += r.bottom - (box.bottom - padB) + 8;
    else if (r.top < barB) sc.scrollTop -= barB - r.top + 8;
  }
}
// One time, the first launch during the week: a full-screen takeover, since it's a special event.
// A rave-shades Cheddar cannonballs in and knocks the home screen away (it shakes, then tumbles off),
// a rainbow burst wipes out from the impact, WILD WEEK drops in letter by letter, and the three
// prize shades fly in from three sides. "Let's go" opens the Wild Week screen; "Later" sends the
// takeover away and the home screen drops back in. Reduced motion: it just fades in and out.
function wildIntro() {
  db.seenWild = true; save();
  const rm = reduceMotion(), home = $('home'), pic = $('scene');
  const letters = (w, d0) => [...w].map((c, i) => `<i style="--ld:${d0 + i * 70}ms">${c}</i>`).join('');
  // The rainbow burst goes BEHIND the screens, so it shows as the home screen is knocked away.
  let bg = null;
  if (!rm) { home.classList.add('wipage'); bg = document.createElement('div'); bg.className = 'wibg'; bg.innerHTML = '<div class="wburst"></div>'; document.body.prepend(bg); }
  const el = document.createElement('div');
  el.id = 'wintro';
  el.className = `wintro${rm ? ' still' : ''}`;
  el.setAttribute('role', 'dialog');
  el.setAttribute('aria-label', 'Wild Week is here');
  el.innerHTML = `<div class="wiflash"></div>
    <div class="wiball"><span class="wtrail"></span>${cheddarHead({ ...headLook(), face: item('raveled').art })}</div>
    <div class="wibody">
      <p class="wikick">It's here!</p>
      <h1 class="wititle"><span>${letters('WILD', 1050)}</span><span>${letters('WEEK', 1330)}</span></h1>
      <div class="wiheads">${WILD_TIERS.map((x, k) => `<div class="wih h${k}">${shadesHead(x.prize)}<b>${item(x.prize).name.replace(' rave shades', '')}</b><small>all 7 ${x.name}</small></div>`).join('')}</div>
      <div class="wicard">
        <p>One board, several yard maps that <b>take turns every ${SWAP} seconds</b>. Your corgis and paws stay put, so learn from each map.</p>
        <p>A new Cozy, Hard and Extreme every day. <b>Beat Cozy to open Hard, Hard to open Extreme.</b> Double coins, and rave shades you can only win this week!</p>
        <span class="wpill">${wildPill()}</span>
        <button class="cta" id="wi-go">Let's go 🕶️</button><button class="cta alt" id="wi-later">Later</button>
      </div>
    </div>`;
  document.body.appendChild(el);
  // The hit lands at 0.45 s: the home screen (and the scene picture) shakes, then tumbles away.
  if (!rm) setTimeout(() => { home.classList.add('knocked'); pic.classList.add('knocked'); if (navigator.vibrate) navigator.vibrate([30, 40, 90]); }, 450);
  let gone = false;
  const close = (then) => {
    if (gone) return;
    gone = true;
    el.classList.add('out');
    setTimeout(() => {
      el.remove();
      if (then === 'wild') renderWild();
      home.classList.remove('knocked', 'wipage'); pic.classList.remove('knocked');
      if (rm) return;
      // The screen you're going to drops back in over the burst, then the burst goes.
      const back = [then === 'wild' ? $('wild') : home, pic];
      back.forEach((x) => x.classList.add('dropin'));
      setTimeout(() => { back.forEach((x) => x.classList.remove('dropin')); bg?.remove(); }, 750);
    }, rm ? 200 : 300);
  };
  $('wi-go').onclick = () => close('wild');
  $('wi-later').onclick = () => close('home');
}

// ---------- Zoomies Week: home card, screen, takeover, start sheet, results ----------
// The pill: "Ends Sun Dec 20, 11:59 pm", "2 days left" on Saturday, "Last day!" on Sunday. The catch-up days
// (v1.70): "Catch up by Fri Dec 25", "2 days left" on Thursday, "Last day to catch up!" on Friday. Between
// midnight and 3 am on Dec 26 only runs already started are left: "Finish by 3 am". (v1.65's "Start by
// midnight!" went with the grace: a run not started today can still be caught up on.)
function zoomPill(now = nowLocal()) {
  const t = now.slice(0, 10);
  if (t > ZOOM.grace) return '<b>Finish by 3 am</b>';
  if (!zoomOn(t)) return t === ZOOM.grace ? '<b>Last day to catch up!</b>' : t === addDays(ZOOM.grace, -1) ? 'Catch up · <b>2 days left</b>' : `Catch up by ${ZOOM.graceShort}`;
  if (t === ZOOM.end) return '<b>Last day!</b> · catch up till Fri';
  if (t === addDays(ZOOM.end, -1)) return 'Limited time · <b>2 days left</b>';
  return `Ends ${ZOOM.ends}`;
}
const zoomDay = (z, date, md) => z?.days?.find((d) => d.date === date)?.modes?.[md] || null;
// "you 2–1 Halina" for two racers; "you 2 · Halina 3 · Marc 1" for more (wins over final days).
// mine: only when I've raced that mode (a final day of it), else ''.
function seriesLine(z, md, mine0 = false) {
  const rows = z?.series?.[md]?.rows || [], me = famBoard?.me;
  if (!rows.length || (mine0 && !rows.some((x) => x.p === me))) return '';
  const mine = rows.find((x) => x.p === me) || { p: me, wins: 0 }, others = rows.filter((x) => x.p !== me);
  if (others.length === 1) return `you ${mine.wins}–${others[0].wins} ${famName(others[0].p)}`;
  if (!others.length) return `you ${mine.wins}–0`;
  return [mine, ...others].sort((a, b) => b.wins - a.wins).slice(0, 3).map((x) => `${x.p === me ? 'you' : famName(x.p)} ${x.wins}`).join(' · ');
}
// A locked Zoomies prize's goal for the Closet (v1.65), with my series score for a helmet ("you 2–1").
function zoomGoalOf(id) {
  if (zoomEnded()) return null; // v1.70: the week ended early (everyone who raced has run all 21)
  const md = ZOOM_MODES.find((m) => m.helm === id)?.id, rows = md ? zb()?.series?.[md]?.rows || [] : [], me = famBoard?.me;
  let score = '';
  if (rows.some((x) => x.p === me)) {
    const mine = rows.find((x) => x.p === me).wins, best = Math.max(0, ...rows.filter((x) => x.p !== me).map((x) => x.wins));
    score = `you ${mine}–${best}`;
  }
  return zoomGoal(db, id, nowLocal(), score);
}
// My time on a finished run, in tenths (ze), else the saved best.
const runTenths = (p) => (p?.ze != null && p.solved ? p.ze : Math.round((p?.best || 0) * 10));
// The first run I can play right now: today's (tab order), else the oldest one to catch up on (v1.70).
function zoomNext(now = nowLocal(), except = null) {
  if (zoomEnded()) return null;
  const t = now.slice(0, 10), ok = (pid) => pid !== except && !!zoomRun(pid.split(':')[1], zoomMode(pid.split(':')[0]).id);
  for (const m of ZOOM_MODES) { const pid = `${m.pre}:${t}`; if (ok(pid) && ['open', 'resume'].includes(zoomState(db, pid, now))) return pid; }
  return zoomCatchList(db, now).map((x) => x.pid).find(ok) || null;
}
// What's left to catch up on (v1.70): earlier days' runs that can still be raced, unless the week is over.
const zoomCatch = (now = nowLocal()) => (isKid() || !ZDATA || zoomEnded() ? [] : zoomCatchList(db, now).filter((x) => zoomRun(x.date, x.md)));
// When the final comes (v1.70), from the board's racers (who has raced, and how many of the 21 runs each has
// posted): "Final as soon as Halina (9 to go) has raced them all, or after Fri Dec 25."
function zoomFinalLine() {
  const z = zb(), me = famBoard?.me, runs = z?.runs || 21;
  if (!z?.racers) return `The final comes once everyone has raced all ${runs}, or after ${ZOOM.graceShort}.`;
  // My count from my own save too (a run may not have posted yet).
  const myN = Math.max(z.racers.find((x) => x.p === me)?.n || 0, ZOOM_MODES.reduce((a, m) => a + zoomCount(db, m.id), 0)), meLeft = myN < runs;
  const parts = [...(meLeft ? [`you (${runs - myN} to go)`] : []), ...z.racers.filter((x) => x.p !== me && x.n < runs).map((x) => `${famName(x.p)} (${runs - x.n} to go)`)];
  if (!parts.length) return `The final comes after ${ZOOM.graceShort}.`;
  return `Final as soon as ${parts.join(' and ')} ${parts.length > 1 || meLeft ? 'have' : 'has'} raced them all, or after ${ZOOM.graceShort}.`;
}
// Keep the race board fresh (home, the Zoomies screen): at most once a minute, while a run can be played and
// until the final has been shown. Nothing here writes the save; the results sheet pays.
function zoomFetch() {
  if (isKid() || !ZDATA || !famIn() || famLoading) return;
  const now = nowLocal();
  if (now.slice(0, 10) > ZOOM.cardEnd || (!zoomLive(now) && !zoomUnpaid(now).length && !zoomFinalDue(now) && (db.zoomFlier || !zoomRaced()))) return; // the board drops the race after Jan 1
  if (!famStale && famBoard?.zoom && Date.now() - famAt < 120000) return;
  if (Date.now() - famTried < 60000) return;
  famLoad().then(() => {
    if (document.body.classList.contains('sheeted') || partyStop || document.querySelector('.wintro')) return;
    if ($('home').classList.contains('on')) renderHome(); else if ($('zoom').classList.contains('on')) renderZoom(); else if ($('zreplay').classList.contains('on')) renderReplay();
  });
}

// The home card (grown-ups, Mon Dec 14 until the week is over): today's three runs, the series per mode, the
// pill, and (v1.70) how many earlier races are left to catch up on; once all are run during the catch-up days,
// when the final comes.
function zoomCard() {
  const now = nowLocal(), t = now.slice(0, 10), z = zb(), on = zoomOn(t);
  const tile = (m) => {
    const pid = `${m.pre}:${t}`, st = zoomState(db, pid, now), p = prog(pid), e = m.label.split(' ')[0];
    const txt = st === 'done' ? `✓ ${clock(runTenths(p) / 10)}` : st === 'open' ? '▶' : st === 'resume' ? `▶ lap ${(p?.zl ?? 0) + 1}` : st === 'closed' ? 'closed' : '–';
    return `<span class="wct zct s-${st}" style="--tc:${m.color}">${e} ${txt}</span>`;
  };
  const left = on ? ZOOM_MODES.filter((m) => ['open', 'resume'].includes(zoomState(db, `${m.pre}:${t}`, now))).length : 0;
  const cl = zoomCatch(now);
  const ser = z ? ZOOM_MODES.map((m) => [m, seriesLine(z, m.id, true)]).filter(([, l]) => l).map(([m, l]) => `<span>${m.name}: ${l}</span>`).join('') : '';
  const raced = ZOOM_MODES.some((m) => zoomCount(db, m.id) > 0);
  // Catch-ups show for a racer or someone on the family board (like the pop-up): during the week as a chip next
  // to today's runs (the card keeps its height, so home's buttons stay on screen), after it as a line.
  const nc = (famIn() || raced) ? cl.length : 0;
  const chip = on && nc ? `<span class="zcchip">⏪ ${nc} to catch up</span>` : '';
  const extra = !on && nc ? `<div class="zlate zcatch">⏪ ${nc} earlier race${nc === 1 ? '' : 's'} to catch up on ›</div>`
    : !on && raced ? `<div class="zlate zwait">✓ All raced! ${zoomFinalLine()}</div>` : '';
  return `<button class="wildcard zoomcard" id="go-zoom" aria-label="Zoomies Week">
    <div class="wch"><b>🏁 Zoomies Week</b>${on ? `<small class="zleft">${left ? `${left} to go` : 'All raced!'} ›</small>` : ''}<span class="wpill">${zoomPill(now)}</span></div>
    ${on ? `<div class="wcrow"><span class="wctiers">${ZOOM_MODES.map(tile).join('')}</span>${chip}</div>` : ''}
    ${extra}
    ${ser ? `<div class="zser">${ser}</div>` : famOn() && !famIn() ? '<div class="zser"><span>👪 Join the family board to race</span></div>' : ''}</button>`;
}

// The Zoomies screen: the prizes with progress, then Monday to Sunday with a button per run. During the grace
// (v1.70) an earlier day's run you haven't finished is a ⏪ Catch up button (or ▶ Resume, if started), and a
// line says when the final comes.
function renderZoom() {
  const now = nowLocal(), t = now.slice(0, 10), z = zb(), me = famBoard?.me;
  if (isKid() || !ZDATA || zoomFlierDue()) return renderHome(); // (v1.73: the week just ended: home has the flier)
  stopClock();
  const gog = db.owned.includes('zgoggles'), cl = zoomCatch(now);
  const prizes = ZOOM_MODES.map((m) => {
    const c = zoomCount(db, m.id), paw = db.owned.includes(`paw:${m.paw}`), helm = db.owned.includes(m.helm), ser = seriesLine(z, m.id);
    return `<div class="wpz zpz${paw || helm ? ' own' : ''}"><span class="shead" style="background:${m.color}33">${cheddarHead({ head: item(m.helm).art })}</span>
      <b>${m.name}</b><span class="zpw">${pawSvg(m.paw)}${pips(c)}</span><small>${paw ? 'Paw earned ✓' : `${Math.min(7, c)} of 7 runs`}</small>
      <small class="zhs">${helm ? 'Champion! 🏆' : ser ? `🏆 ${ser}` : 'Win the best of 7'}</small></div>`;
  }).join('');
  const btn = (d, m) => {
    const pid = `${m.pre}:${d}`, st = zoomEnded() && zoomState(db, pid, now) !== 'done' ? 'missed' : zoomState(db, pid, now), p = prog(pid), run = zoomRun(d, m.id), e = m.label.split(' ')[0];
    const r = zoomDay(z, d, m.id), won = r?.winners?.includes(me), prov = won && zoomKnows() && !r.fixed;
    if (st === 'future') return `<button class="wtb s-future" disabled aria-label="${m.name} run, opens ${dayShort(d)}"><b>${e}</b><small>Opens ${dayShort(d)}</small></button>`;
    if (st === 'done') return `<button class="wtb s-done" data-pid="${pid}" style="--tc:${m.color}"><b>✓ ${clock(runTenths(p) / 10)}${won ? ' 🏆' : ''}</b><small>${prov ? `${m.name} · so far` : m.name}</small></button>`;
    if (st === 'open') return `<button class="wtb s-open" data-pid="${pid}" style="--tc:${m.color}"><b>${e} ${m.name}</b><small>${run.map((b) => b.n).join(' · ')}</small></button>`;
    if (st === 'catch') return `<button class="wtb s-catch" data-pid="${pid}" style="--tc:${m.color}"><b>⏪ ${m.name}</b><small>Catch up</small></button>`;
    if (st === 'resume') return `<button class="wtb s-open" data-pid="${pid}" style="--tc:${m.color}"><b>▶ Resume</b><small>${d === t ? `Lap ${(p?.zl ?? 0) + 1} of 3` : `Catch-up · lap ${(p?.zl ?? 0) + 1}`}</small></button>`;
    return `<button class="wtb s-lock" data-pid="${pid}"><b>${st === 'closed' ? 'closed' : 'missed'}</b><small>${m.name}</small></button>`;
  };
  const rows = zoomDates().map((d) => `<div class="wday${d === t ? ' today' : ''}${d > t ? ' later' : ''}"><div class="wdl"><b>${d === t ? 'Today' : dayShort(d)}</b><small>${dayMonth(d)}</small></div>${ZOOM_MODES.map((m) => btn(d, m)).join('')}</div>`).join('');
  const grace = !zoomOn(t);
  $('zoom').innerHTML = `
    <div class="bar"><button class="back">‹</button><h2>🏁 Zoomies Week</h2><span class="ghost"></span></div>
    <div class="wprize zprize"><span class="wpill">${zoomPill(now)}</span>
      ${cl.length ? `<div class="zcatchbox"><b>⏪ ${cl.length} race${cl.length === 1 ? '' : 's'} to catch up on</b><small>Every run still counts for its own day until ${ZOOM.graceEnds}. Times stay hidden until you race it.</small></div>` : ''}
      <div class="zgog${gog ? ' own' : ''}"><span class="shead">${cheddarHead({ ...headLook(), face: item('zgoggles').art })}</span><div><b>Racing goggles</b><small>${gog ? 'Earned ✓ Yours forever.' : 'Finish any of Monday\'s runs'}</small></div></div>
      <div class="wpzs">${prizes}</div>
      <p>Paws for all 7 runs of a mode, helmets for winning its best of 7. Prizes can't be bought, and they're gone after ${ZOOM.graceShort}.</p>
      <p class="zfinal">🏆 ${zoomFinalLine()}</p>
      ${famOn() && !famIn() ? '<button class="cta" id="z-join">👪 Join the family board to race</button>' : famIn() ? '<button class="cta alt" id="z-race">👪 See the race</button>' : ''}</div>
    <p class="wrules">3 boards on one clock · a wrong corgi spins the board out · same boards for everyone · ${grace ? '' : 'one run per mode each day · '}missed one? catch up until ${ZOOM.graceShort} · results and coins each morning, redone when a catch-up comes in</p>
    <div class="wdays">${rows}</div>`;
  $('zoom').querySelector('.back').onclick = renderHome;
  $('zoom').querySelectorAll('.wtb[data-pid]').forEach((b) => (b.onclick = () => play(b.dataset.pid)));
  if ($('z-join')) $('z-join').onclick = () => { famView = 'fam'; renderRecords(); };
  if ($('z-race')) $('z-race').onclick = () => { famView = 'fam'; renderRecords(); };
  show('zoom');
  zoomFetch();
  const row = $('zoom').querySelectorAll('.wday')[Math.max(0, zoomDates().indexOf(t))];
  if (row && zoomOn(t)) row.scrollIntoView({ block: 'nearest' });
}

// One time, the first launch during the week: a takeover like Wild Week's. Cheddar zooms in wearing goggles
// and knocks the home screen away, a checkered flag drops, ZOOMIES WEEK lands, then the rules in four lines,
// the prizes, Let's go / Later. Reduced motion: it just fades in.
const FLAG = '<svg viewBox="0 0 120 96" aria-hidden="true"><rect x="6" y="4" width="6" height="90" rx="3" fill="#7A4A22"/><defs><pattern id="zchk" width="16" height="16" patternUnits="userSpaceOnUse"><rect width="16" height="16" fill="#fff"/><rect width="8" height="8" fill="#2B1830"/><rect x="8" y="8" width="8" height="8" fill="#2B1830"/></pattern></defs><path d="M12 8 C40 0 60 18 90 8 C100 5 108 6 116 9 L116 55 C108 52 100 51 90 54 C60 64 40 46 12 54 Z" fill="url(#zchk)" stroke="#2B1830" stroke-width="3" stroke-linejoin="round"/></svg>';
function zoomIntro() {
  db.seenZoom = true;
  // v1.70: a first launch with races to catch up on says so here, and the catch-up pop-up waits until tomorrow.
  const cl = zoomCatch(), t = todayISO();
  if (cl.length) db.zoomCatchHi = t;
  save();
  const rm = reduceMotion(), home = $('home'), pic = $('scene');
  const letters = (w, d0) => [...w].map((c, i) => `<i style="--ld:${d0 + i * 70}ms">${c}</i>`).join('');
  let bg = null;
  if (!rm) { home.classList.add('wipage'); bg = document.createElement('div'); bg.className = 'wibg zibg'; bg.innerHTML = '<div class="wburst"></div>'; document.body.prepend(bg); }
  const el = document.createElement('div');
  el.id = 'zintro';
  el.className = `wintro zintro${rm ? ' still' : ''}`;
  el.setAttribute('role', 'dialog');
  el.setAttribute('aria-label', 'Zoomies Week is here');
  const head = (look) => `<span class="shead">${cheddarHead(look)}</span>`;
  el.innerHTML = `<div class="wiflash"></div>
    <div class="wiball zball"><span class="ztrail"><i></i><i></i><i></i></span>${cheddarHead({ ...headLook(), face: item('zgoggles').art })}</div>
    <div class="zflagd">${FLAG}</div>
    <div class="wibody">
      <p class="wikick">Race week!</p>
      <h1 class="wititle zititle"><span>${letters('ZOOMIES', 1050)}</span><span>${letters('WEEK', 1600)}</span></h1>
      <div class="wiheads">
        <div class="wih h0">${head({ face: item('zgoggles').art })}<b>Goggles</b><small>a Monday run</small></div>
        <div class="wih h1"><span class="shead zpawt">${pawSvg('zoomhard')}</span><b>Zoomies paws</b><small>all 7 runs</small></div>
        <div class="wih h2">${head({ head: item('zhelm-hard').art })}<b>Helmets</b><small>win the week</small></div></div>
      <div class="wicard">
        <ol class="zrules">
          <li>Every day: a <b>Cozy, Hard and Extreme run</b>, each 3 boards on one clock.</li>
          <li>A wrong corgi <b>spins the board out</b>: it turns, and the lap starts over.</li>
          <li><b>Same boards for everyone.</b> Times stay hidden until you finish.</li>
          <li>Missed a day? <b>Catch up until ${ZOOM.graceShort}.</b> Results and coins at 3 am.</li></ol>
        ${cl.length ? `<p class="zicatch">⏪ You have <b>${cl.length} race${cl.length === 1 ? '' : 's'}</b> to catch up on!</p>` : ''}
        <span class="wpill">${zoomPill()}</span>
        <button class="cta" id="zi-go">${cl.length ? 'Catch up 🏁' : 'Let\'s go 🏁'}</button><button class="cta alt" id="zi-later">Later</button>
      </div>
    </div>`;
  document.body.appendChild(el);
  if (!rm) setTimeout(() => { home.classList.add('knocked'); pic.classList.add('knocked'); if (navigator.vibrate) navigator.vibrate([30, 40, 90]); }, 450);
  let gone = false;
  const close = (then) => {
    if (gone) return;
    gone = true;
    el.classList.add('out');
    setTimeout(() => {
      el.remove();
      if (then === 'zoom') renderZoom();
      home.classList.remove('knocked', 'wipage'); pic.classList.remove('knocked');
      if (rm) return;
      const back = [then === 'zoom' ? $('zoom') : home, pic];
      back.forEach((x) => x.classList.add('dropin'));
      setTimeout(() => { back.forEach((x) => x.classList.remove('dropin')); bg?.remove(); }, 750);
    }, rm ? 200 : 300);
  };
  $('zi-go').onclick = () => close('zoom');
  $('zi-later').onclick = () => close('home');
}

// ---------- the closing flier (v1.73) ----------
// Jonathan, 2026-12-22: "As soon as she finished the open races can you close out the event with an announcement
// flier?" The board already ends the week the moment everyone who raced has run all 21 (v1.70), or at 3 am Dec 26.
// Each racer's phone then shows this once, first thing on home, before the last results, coins and helmets: one
// picture (flier.js), the same on every phone. It's held until it's been closed (db.zoomFlier), it also shows if the
// final came up on an older version, and the Family tab can open it again while the board still has the race.
let flierBusy = false, flierFailed = false;
const flierNow = () => { const z = zb(); return !isKid() && ZDATA && z?.over && zoomOverNow() ? flierData(z, (p) => famBoard.players?.find((x) => x.p === p)?.name || '?', (p) => (p === famBoard.me ? fitOf(db.worn) : famFit(p))) : null; };
const zoomRaced = () => !isKid() && ZOOM_MODES.some((m) => zoomCount(db, m.id) > 0);
const zoomFlierDue = () => !db.zoomFlier && !flierFailed && zoomRaced() && !!flierNow();
async function zoomFlier() {
  if (flierBusy) return;
  flierBusy = true;
  const d = flierNow(), done = () => { flierBusy = false; };
  let url = null;
  try { url = URL.createObjectURL(await drawFlier(d)); } catch { flierFailed = true; done(); return renderHome(); } // no picture: the results sheet still says it all
  // They left home (or something opened) while it was drawn: next time.
  if (!$('home').classList.contains('on') || document.querySelector('.wintro') || document.body.classList.contains('sheeted')) { URL.revokeObjectURL(url); return done(); }
  const rm = reduceMotion(), el = document.createElement('div'), next = zoomResultsDue();
  el.id = 'zflier';
  el.className = `wintro zflier${rm ? ' still' : ''}`;
  el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', 'Zoomies Week results');
  el.innerHTML = `<div class="zfl"><img class="zflimg" id="zflimg" src="${url}" alt="${esc(flierText(d))}"><button class="cta" id="zf-ok">${next ? 'Collect my winnings 🏆' : 'Woohoo! 🎉'}</button></div>`;
  document.body.appendChild(el);
  if (!rm) el.insertAdjacentHTML('afterbegin', `<div class="zflc" aria-hidden="true">${[...Array(30)].map((_, i) => `<i style="left:${((i * 61.8) % 100).toFixed(1)}%;--d:${((i * 0.73) % 2.6).toFixed(2)}s;--x:${((i * 53) % 90) - 45}px;--r:${(i * 97) % 360}deg;background:${i % 3 ? ['#FF5FA8', '#FFD23C', '#46B3FF', '#3FD98B', '#FF9F45'][i % 5] : 'repeating-conic-gradient(#1B1036 0 25%,#fff 0 50%) 0 0/8px 8px'}"></i>`).join('')}</div>`);
  if (navigator.vibrate) navigator.vibrate([40, 40, 90]);
  $('zf-ok').onclick = () => {
    if (el.classList.contains('out')) return;
    db.zoomFlier = todayISO(); save();
    el.classList.add('out');
    setTimeout(() => { el.remove(); URL.revokeObjectURL(url); done(); renderHome(); }, rm ? 200 : 300);
  };
}
// The Family tab's "See the flier": the same picture on a sheet.
function flierSheet() {
  const d = flierNow();
  if (!d) return;
  sheet(`<div class="zflbox" id="zflbox"><small>Getting it ready…</small></div><button class="cta" id="zf-close">Close</button>`);
  $('zf-close').onclick = closeSheet;
  drawFlier(d).then((b) => { if (!$('zflbox')) return; const u = URL.createObjectURL(b); $('zflbox').innerHTML = `<img src="${u}" alt="${esc(flierText(d))}">`; $('zflbox').firstChild.onload = () => URL.revokeObjectURL(u); },
    () => { if ($('zflbox')) $('zflbox').innerHTML = `<p>${esc(flierText(d))}</p>`; });
}

// Before a run starts: what's ahead (it's a race, so the clock starts only on Go). If ballast is on and this
// player won yesterday, the sheet says so; the board's number arrives while the sheet is open.
function zoomStartSheet(pid) {
  const [pre, date] = pid.split(':'), m = zoomMode(pre), laps = zoomRun(date, m.id);
  const late = date < todayISO(); // a catch-up (v1.70)
  const balOf = () => { const z = zb(); return z && famBoard.today === date ? z.ballast?.[m.id] | 0 : 0; };
  const [win, fin] = ZOOM_LADDER_OF(date);
  const draw = () => {
    const b = balOf();
    sheet(`<div class="zflag">${FLAG}</div><h3>${late ? '⏪ ' : ''}${m.label} run · ${dayShort(date)}${late ? ' <span class="zcu">catch-up</span>' : ''}</h3>
      <div class="zsizes">${laps.map((x, k) => `<span>Lap ${k + 1}<b>${x.n}×${x.n}</b></span>`).join('')}</div>
      ${late ? `<p class="zcunote">This is <b>${pretty(date)}</b>'s race. It counts for that day, against the same boards everyone raced: ${coin(win)} to the winner${fin ? `, ${coin(fin)} to every other finisher` : ''}. Times stay hidden until you finish.</p>` : ''}
      <p>3 boards on one clock. <b>A wrong corgi spins the board out</b>: everything flies off, the board turns, and that lap starts again while the clock keeps going.</p>
      <p>No Sniff, no Start over. You can leave and come back; finish by ${ZOOM.graceShort}.</p>
      ${b ? `<p class="zbalnote">🎒 <b>Ballast ${clock(b / 10)}</b>: you won yesterday's ${m.name} race, so each board fades in over a third of it. You can look, but not tap.</p>` : ''}
      <button class="cta" id="zs-go">Go! 🏁</button><button class="cta alt" id="zs-no">Not yet</button>`);
    $('zs-go').onclick = () => { closeSheet(); play(pid, { go: true, bal: balOf() }); };
    $('zs-no').onclick = closeSheet;
  };
  draw();
  if (famIn() && !(zb() && famBoard.today === date && Date.now() - famAt < 120000)) famLoad().then(() => { if ($('zs-go') && balOf()) draw(); });
}
// A run that can't be played now: why not.
function zoomLockedSheet(pid, st) {
  const [pre, date] = pid.split(':'), m = zoomMode(pre);
  const body = zoomEnded() && st !== 'future' ? 'Zoomies Week is over: everyone who raced has run all 21. The results and the final are in!'
    : st === 'future' ? `This run opens on ${pretty(date)}.`
    : st === 'closed' ? `This run closed when the catch-up days ended (${ZOOM.graceEnds}, finished by 3 am).`
    : st === 'missed' ? `This was ${pretty(date)}'s run. The catch-up days ended ${ZOOM.graceEnds}.`
    : 'This run isn\'t here.';
  sheet(`<h3>${st === 'closed' ? 'Run closed' : st === 'future' ? 'Not yet!' : m ? `${m.label} run` : 'Zoomies Week'}</h3><p>${body}</p><button class="cta" id="okz">OK</button>`);
  $('okz').onclick = () => { closeSheet(); if (!showZoom()) renderHome(); };
}
// A finished run: your time and laps, and the race once it's on the board. Since v1.70 a result can still
// change until everyone has raced that day (a catch-up), so it says so.
function zoomDoneSheet(pid) {
  const [pre, date] = pid.split(':'), m = zoomMode(pre), p = prog(pid), z = zb(), r = zoomDay(z, date, m.id), me = famBoard?.me;
  const sp = (p.zsp || []).map((c, k, a) => c - (a[k - 1] || 0));
  const mine = r?.mine ? r.rows?.find((x) => x.p === me) : null;
  const prov = mine && zoomKnows() && !r.fixed && !zoomOverNow() ? `<p class="zprov">⏳ So far: ${zoomProvWho(r)} can still race it until ${ZOOM.graceShort}.</p>` : '';
  const res = !r ? (famIn() ? '' : 'Join the family board to see the race.') : !mine ? (famIn() ? 'Waiting to send to the family board: it goes by itself (if not now, the next time the app opens).' : '') : r.final ? (r.winners?.includes(me) ? '🏆 You won this one!' : `You were #${mine.r} of ${r.rows.length}.`) : 'Results at 3 am.';
  sheet(`<h3>${m.label} run · ${dayShort(date)}${p.zlt ? ' <span class="zcu">catch-up</span>' : ''}</h3>
    <div class="ztime">${tclock(runTenths(p))}</div>
    <div class="zsplits">${sp.map((t, k) => `<span><small>Lap ${k + 1}</small><b>${tclock(t)}</b></span>`).join('')}</div>
    <p>${p.zsh ? `💥 ${p.zsh} spin-out${p.zsh === 1 ? '' : 's'}` : '✨ Clean run'}${p.zb ? ` · 🎒 ${clock(p.zb / 10)} ballast` : ''}</p>
    ${res ? `<p><b>${res}</b></p>` : ''}${r?.final ? prov : ''}
    ${famIn() ? '<button class="cta" id="zd-race">👪 See the race</button>' : ''}<button class="cta${famIn() ? ' alt' : ''}" id="zd-ok">OK</button>`);
  if ($('zd-race')) $('zd-race').onclick = () => { closeSheet(); famView = 'fam'; renderRecords(m.id); };
  $('zd-ok').onclick = closeSheet;
}

// ---------- Zoomies replays (v1.74, replay.js) ----------
// Settings → Replay the Zoomies races, until Wed Dec 30: the week's highlights, then Monday to Sunday with my race-day
// time and the other racer's on every run. A run opens its lap times side by side, and can be raced again, whole or one
// lap at a time. A race I haven't finished stays closed (and hidden) here until I have, or the week is over.
const showReplay = () => !isKid() && !!ZDATA && replayOn(todayISO()) && zoomRaced();
const canReplay = (pid) => { const [pre, d] = pid.split(':'), m = zoomMode(pre); return showReplay() && !!m && !!zoomRun(d, m.id) && (!!firstRun(prog(pid)) || zoomOverNow()); };
// "11.1 s" under a minute, "1:12.4" from there; and a lap or a run against my own race-day time.
const tgap = (t) => (t < 600 ? `${Math.floor(t / 10)}.${t % 10} s` : tclock(t));
const vsRace = (t, was) => (t === was ? 'Tied with race day' : `${tgap(Math.abs(t - was))} ${t < was ? 'faster' : 'slower'} than race day`);
// The others on a race, from the family board, if I may see them (raced it, or the week is over).
const rivalsOn = (d, md) => { const r = zoomDay(zb(), d, md); return r && (r.mine || zoomOverNow()) ? othersOn(r, famBoard?.me) : []; };
let replayPick = null; // the race whose sheet is open
function replayFetch() {
  if (!famIn() || famLoading || (zb() && Date.now() - famAt < 120000) || Date.now() - famTried < 15000) return;
  famLoad().then(() => {
    if (!$('zreplay').classList.contains('on') || zoomFlierDue()) return;
    const open = document.body.classList.contains('sheeted') && $('zrp-box') ? replayPick : null;
    renderReplay();
    if (open) replaySheet(open);
  });
}
function renderReplay() {
  if (!showReplay() || zoomFlierDue()) return renderHome(); // (the week just ended: home has the flier first)
  stopClock();
  const z = zb(), me = famBoard?.me, el = $('zreplay'), top = el.classList.contains('on') ? el.scrollTop : 0;
  replayFetch();
  const who = (p) => (p === me ? 'You' : famName(p));
  const HL = { close: ['📸', 'Closest race'], big: ['🚀', 'Biggest win'], wild: ['💥', 'Wildest race'] };
  const hl = highlights(z).map((h) => `<button class="zhl" data-pid="${zoomMode(h.md).pre}:${h.d}"><i>${HL[h.k][0]}</i><b>${HL[h.k][1]}</b><span>${zmName(h.md)} · ${dayShort(h.d)}</span><small>${h.k === 'wild' ? `${h.sh} spin-out${h.sh === 1 ? '' : 's'}` : h.p == null ? 'a dead heat' : `${who(h.p)} by ${tgap(h.by)}`}</small></button>`).join('');
  const tile = (d, m) => {
    const pid = `${m.pre}:${d}`, mine = firstRun(prog(pid)), rv = rivalsOn(d, m.id)[0], cur = replayCur(db, pid), best = replayBest(db, pid);
    if (!canReplay(pid)) return `<button class="wtb s-lock" data-race="${pid}" aria-label="${m.name} run, ${dayShort(d)}: not raced yet"><b>🙈</b><small>Race it first</small></button>`;
    const won = zoomDay(z, d, m.id)?.winners?.includes(me);
    return `<button class="wtb s-done zrpt" data-pid="${pid}" style="--tc:${m.color}"><b>${mine ? clock(mine.t / 10) : '–'}${won ? ' 🏆' : ''}</b>${rv ? `<small class="zrpo"><span>${famName(rv.p)}</span> ${clock(rv.t / 10)}</small>` : ''}${cur ? `<small class="zrpr">▶ lap ${(cur.zl ?? 0) + 1}</small>` : best ? `<small class="zrpr">↺ ${clock(best.t / 10)}</small>` : ''}</button>`;
  };
  const note = z ? '' : !famOn() ? '' : !famIn() ? 'Join the family board to see the other racers\' times here too.' : famLoading ? 'Getting the other racers\' times…' : 'No connection to the family board: only your own times for now.';
  el.innerHTML = `
    <div class="bar"><button class="back">‹</button><h2>🏁 Race replays</h2><span class="ghost"></span></div>
    <div class="wprize zprize"><span class="wpill">Open until ${ZREPLAY.short}</span>
      <p>Tap a race to compare laps or run it again. The big time is yours from race day. Replays are just for fun: no coins, and the results never change.</p>
      ${hl ? `<div class="zhls">${hl}</div>` : ''}${note ? `<p class="zfinal">${note}</p>` : ''}</div>
    <div class="wdays zrpd"><div class="zrph"><span></span>${ZOOM_MODES.map((m) => `<b>${m.label}</b>`).join('')}</div>
      ${zoomDates().map((d) => `<div class="wday"><div class="wdl"><b>${dayShort(d)}</b><small>${dayMonth(d)}</small></div>${ZOOM_MODES.map((m) => tile(d, m)).join('')}</div>`).join('')}</div>`;
  el.querySelector('.back').onclick = renderHome;
  el.querySelectorAll('[data-pid]').forEach((b) => (b.onclick = () => replaySheet(b.dataset.pid)));
  el.querySelectorAll('[data-race]').forEach((b) => (b.onclick = () => play(b.dataset.race)));
  show('zreplay');
  el.scrollTop = top;
}
// Lap times side by side: race day for me and the others, and my best replay (now = the one just finished). The
// fastest race-day lap in each column is green. only: just that lap's column (a one-lap replay).
function lapTable(pid, { now = null, only = null } = {}) {
  const [pre, d] = pid.split(':'), m = zoomMode(pre), run = zoomRun(d, m.id), me = famBoard?.me, mine = firstRun(prog(pid)), win = zoomDay(zb(), d, m.id)?.winners || [];
  const ks = only == null ? [0, 1, 2] : [only], best = now ? null : replayBest(db, pid);
  const race = [...(mine ? [{ n: 'You', won: win.includes(me), ...mine }] : []), ...rivalsOn(d, m.id).map((x) => ({ n: famName(x.p), won: win.includes(x.p), t: x.t, sp: x.sp || [], sh: x.sh | 0 }))].sort((a, b) => (only == null ? a.t - b.t : (a.sp[only] || Infinity) - (b.sp[only] || Infinity)));
  const rows = [...race, ...(now ? [{ n: '↺ Replay', cls: 'rep', ...now }] : best ? [{ n: '↺ Best', cls: 'rep', ...best }] : [])];
  const low = (f) => { const v = race.map(f).filter((x) => x > 0); return v.length > 1 ? Math.min(...v) : null; }, lows = ks.map((k) => low((x) => x.sp[k])), lowT = low((x) => x.t);
  const cell = (t, lo, rep) => `<td class="${!rep && lo != null && t === lo ? 'ahead' : ''}">${t > 0 ? tclock(t) : '–'}</td>`;
  return `<table class="rlaps zrlaps"><tr><th></th>${ks.map((k) => `<th>Lap ${k + 1}<br>${run[k].n}×${run[k].n}</th>`).join('')}${only == null ? '<th>Total</th>' : ''}</tr>
    ${rows.map((x) => `<tr class="${x.cls || ''}"><td>${x.n}${x.won || (only == null && x.sh) ? `<small>${[x.won && '🏆', only == null && x.sh && `💥${x.sh}`].filter(Boolean).join(' ')}</small>` : ''}</td>${ks.map((k, i) => cell(only != null && x === rows.at(-1) && now ? x.t : x.sp[k], lows[i], x.cls)).join('')}${only == null ? cell(x.t, lowT, x.cls) : ''}</tr>`).join('')}</table>`;
}
// A race's sheet: its laps side by side, where it was won, and the ways to run it again.
function replaySheet(pid) {
  replayPick = pid;
  const [pre, d] = pid.split(':'), m = zoomMode(pre), run = zoomRun(d, m.id), mine = firstRun(prog(pid)), rv = rivalsOn(d, m.id)[0], w = wonOn(mine, rv), cur = replayCur(db, pid);
  const lapB = (b, k) => { const c = replayCur(db, replayKey(pid, k)), bt = replayBest(db, replayKey(pid, k)); return `<button data-lap="${k}"><b>Lap ${k + 1}</b><small>${c ? `▶ ${clock((c.ze || 0) / 10)}` : bt ? `↺ ${tclock(bt.t)}` : `${b.n}×${b.n}`}</small></button>`; };
  sheet(`<div id="zrp-box"><h3>${m.label} · ${dayShort(d)} ${dayMonth(d)}</h3>
    ${lapTable(pid)}
    ${w ? `<p class="zrwon">${w.a ? 'You' : famName(rv.p)} won it on <b>lap ${w.lap + 1}</b> (${tgap(w.by)} faster).</p>` : ''}
    <button class="cta" id="zrp-go">${cur ? `▶ Carry on with your replay <small>(lap ${(cur.zl ?? 0) + 1}, ${clock((cur.ze || 0) / 10)})</small>` : 'Race it again 🏁'}</button>
    <p class="zrone">Or just one lap:</p><div class="zrlb">${run.map(lapB).join('')}</div>
    <button class="cta alt" id="zrp-no">Close</button></div>`);
  $('zrp-go').onclick = () => { closeSheet(); play(pid, { replay: true }); };
  $('sheet').querySelectorAll('[data-lap]').forEach((b) => (b.onclick = () => { closeSheet(); play(pid, { replay: true, only: Number(b.dataset.lap) }); }));
  $('zrp-no').onclick = () => { closeSheet(); renderReplay(); }; // (redrawn: the others' times may have come in meanwhile)
}
// The end of a replay: the party and the kart lap as on race day, then how it compares. Only db.zrep is written.
function replayWin() {
  const g = G, Z = G.zoom, m = zoomMode(Z.md), pid = G.pid, date = G.key, only = Z.rep.only, t = Z.splits.at(-1);
  const now = { t, sp: Z.splits.map((c, k) => c - (Z.splits[k - 1] || 0)), sh: Z.sh };
  G.solved = true; G.best = G.elapsed;
  stopClock(); drawClock();
  const was = replayDone(db, Z.rep.key, now); save();
  G.cells = G.cells.map((v) => (v === CORGI ? v : EMPTY)); drawBoard();
  drawLaps();
  say(only == null ? '🏁 Finished! Every lap done.' : `🏁 Lap ${only + 1} done!`);
  const rm = reduceMotion();
  boardParty();
  kartLap(pid, rm, () => {
    if (G !== g || !$('play').classList.contains('on')) return; // they already left the board
    const mine = firstRun(prog(pid)), old = mine && (only == null ? mine.t : mine.sp[only]), rv = rivalsOn(date, m.id)[0], theirs = rv && (only == null ? rv.t : rv.sp?.[only]);
    const beat = theirs > 0 && t < theirs && !(old && old < theirs); // race day went to them; this one wouldn't have
    const el = document.createElement('div');
    el.id = 'wparty';
    el.className = `wparty zparty${rm ? ' still' : ''}`;
    el.innerHTML = `<div class="wburst"></div><div class="wfly" id="wfly"></div>
      <div class="wwin zwin" role="dialog" aria-label="Replay finished">
        <div class="zchk"></div>
        <div class="wdog">${cheddarLoaf({ ...dressed(), face: item('zgoggles').art })}</div>
        <h2>FINISH!</h2>
        <p class="zsub">↺ ${m.label} replay · ${dayShort(date)} ${dayMonth(date)}${only == null ? '' : ` · lap ${only + 1}`}</p>
        <div class="ztime">${tclock(t)}</div>
        ${old ? `<div class="zclean${t <= old ? '' : ' hit'}" id="zrw-vs">${vsRace(t, old)}</div>` : ''}
        ${lapTable(pid, { now: only == null ? now : { ...now, sp: [] }, only })}
        ${beat ? `<p class="zrwon">🏆 That would have beaten ${famName(rv.p)}!</p>` : was && t < was.t ? '<p class="zrwon">✨ Your best replay yet!</p>' : ''}
        <button class="cta" id="zrw-list">Pick another race 🏁</button><button class="cta alt" id="zrw-again">↺ Race it again</button>
      </div>`;
    document.body.appendChild(el);
    if (!rm) zoomPieces();
    if (navigator.vibrate) navigator.vibrate([60, 50, 60, 50, 160]);
    partyStop = () => { el.remove(); partyStop = null; };
    $('zrw-list').onclick = () => { partyStop?.(); renderReplay(); };
    $('zrw-again').onclick = () => { partyStop?.(); play(pid, { replay: true, only: only ?? undefined, fresh: true }); };
  });
}

// ---------- Zoomies results (each morning after 3 am), catch-up updates (v1.70) and the final ----------
// My finished runs whose day's results are out (3 am) but that were never paid. They pay once the board has the
// result with me in it (offline, or not posted yet: they wait).
const zoomUnpaid = (now = nowLocal()) => (isKid() || !ZDATA ? [] : zoomDates().flatMap((d) => ZOOM_MODES.filter((m) => zoomState(db, `${m.pre}:${d}`, now) === 'done' && zoomFinal(d, now) && !zoomPaid(db, d, m.id)).map((m) => ({ date: d, md: m.id }))));
// The final is due once the week is over: since v1.70 that's when everyone who raced has run all 21 (the board
// says so), or 3 am Dec 26. db.zoomFinal 2 = shown by v1.70+; a 1 (a v1.65-v1.69 phone showing it on Dec 21 by
// the old rules) doesn't count, so the real final still comes.
const zoomFinalDue = (now = nowLocal()) => !isKid() && !!ZDATA && db.zoomFinal !== 2 && (zoomFinal(ZOOM.end, now) || zoomEnded()) && ZOOM_MODES.some((m) => zoomCount(db, m.id) > 0);
const zoomFinalNow = (z = zb(), now = nowLocal()) => !!z && zoomFinalDue(now) && zoomOverNow(now) && !!z.over;
// What the results sheet has to settle (v1.70): each of my finished runs whose day's results are out and that
// the board has with me in it, when it was never paid, when it's now worth something else (a catch-up beat me:
// the coins go back; db.paid keeps what was paid), or when someone's catch-up on it hasn't been shown to me yet
// (db.zoomSeen: 'date:mode:pid').
function zoomDue(z, now = nowLocal()) {
  if (!z || isKid() || !ZDATA) return [];
  const me = famBoard?.me, seen = new Set(db.zoomSeen || []), out = [];
  for (const d of zoomDates()) for (const m of ZOOM_MODES) {
    if (zoomState(db, `${m.pre}:${d}`, now) !== 'done') continue;
    const r = zoomDay(z, d, m.id);
    if (!r?.final || !r.mine || !Array.isArray(r.winners) || !r.winners.length || !r.rows?.some((x) => x.p === me)) continue;
    const place = r.winners.includes(me) ? 1 : 2, owed = zoomLadder(d, place), was = db.paid?.[`zr:${d}:${m.id}`];
    const news = r.rows.filter((x) => x.cu && x.p !== me && !seen.has(`${d}:${m.id}:${x.p}`));
    if (was == null || was !== owed || news.length) out.push({ date: d, md: m.id, r, place, owed, was: was ?? null, news });
  }
  return out;
}
function zoomResultsDue() {
  const z = zb();
  if (!z) return false;
  const now = nowLocal();
  return zoomDue(z, now).length > 0 || zoomFinalNow(z, now);
}
// Who could still change a day's result (v1.70): the racers who haven't run it yet ("others" if nobody else
// has raced at all).
function zoomProvWho(r) {
  const done = new Set((r?.rows || []).map((x) => x.p)), me = famBoard?.me;
  const left = (zb()?.racers || []).filter((x) => x.p !== me && !done.has(x.p)).map((x) => famName(x.p));
  return left.length ? left.join(' and ') : 'others';
}
// A podium: 2nd, 1st, 3rd, with heads, names and times.
function podium(r) {
  const top = r.rows.slice(0, 3), me = famBoard?.me;
  const spot = (x, k) => (x ? `<div class="zpd p${k}${x.p === me ? ' me' : ''}">${fitHead(x.fit || famFit(x.p))}<b>${x.p === me ? 'You' : famName(x.p)}</b><small>${tclock(x.t)}</small><i>${x.r}</i></div>` : '<div class="zpd"></div>');
  return `<div class="zpod">${spot(top[1], 2)}${spot(top[0], 1)}${spot(top[2], 3)}</div>`;
}
// The results sheet: new results (each morning, or as soon as a catch-up of mine is on the board), fixes when a
// catch-up changed what a result is worth (v1.70: coins can go back), others' catch-ups on races I ran, and
// the final once the week is over. A coin party when it adds up to more coins; a plain sheet otherwise.
function zoomResults() {
  const z = zb(), now = nowLocal(), me = famBoard.me, t = now.slice(0, 10);
  const due = zoomDue(z, now);
  const fin = zoomFinalNow(z, now);
  const seen = new Set(db.zoomSeen || []);
  let total = 0;
  const rows = due.map(({ date, md, r, place, owed, was, news }) => {
    const m = zoomMode(md), win = place === 1, c = zoomSettle(db, date, md, place);
    total += c;
    news.forEach((x) => seen.add(`${date}:${md}:${x.p}`));
    const mine = r.rows.find((x) => x.p === me), others = r.rows.length - 1;
    const how = win ? (r.winners.length > 1 ? 'A shared win! 🏆' : others ? `You won by ${tclock(r.margin)}! 🏆` : 'You won (the only finisher) 🏆') : `${famName(r.winners[0])} won by ${tclock(r.margin)} · you #${mine.r}`;
    // v1.70: what changed. Someone's catch-up, a coin fix (what was paid → what it's worth now), still open.
    const who = news.map((x) => famName(x.p)).join(' and ');
    const fix = was != null && was !== owed ? `<small class="zfix">${c < 0 ? '🪙 Back to the bank' : '🪙 Topped up'}: you'd been paid ${was}, it's worth ${owed} now</small>` : '';
    const cu = news.length ? `<small class="zculine">⏪ ${who} caught up on this race${!fix && win ? ', and you held on!' : ''}</small>` : '';
    const prov = zoomKnows() && !r.fixed && !fin ? `<small class="zprov">⏳ So far: ${zoomProvWho(r)} can still race it until ${ZOOM.graceShort}</small>` : '';
    const amt = c > 0 ? `+${c}` : c < 0 ? `−${-c}` : was == null ? '+0' : `✓ ${owed}`;
    return { date, news: news.length > 0, fresh: was == null, html: `<div class="crow zres${c < 0 ? ' zneg' : ''}"><div class="ctop"><b>${m.label} · ${dayShort(date)}${mine?.cu ? ' ⏪' : ''}</b><span>${amt}</span></div>${podium(r)}
      <small>${how}${mine.sh ? ` · 💥 ${mine.sh}` : ' · ✨ clean'}</small>${cu}${fix}${prov}${seriesLine(z, md) ? `<small>Series: ${seriesLine(z, md)}</small>` : ''}</div>` };
  });
  db.zoomSeen = [...seen];
  let helmets = [];
  const champs = [];
  const html = rows.map((x) => x.html);
  if (fin) {
    db.zoomFinal = 2;
    // The champions podium (v1.65): a trophy card per mode raced, the champion's Cheddar in that mode's helmet
    // and racing goggles, the series score; then Sunday's results with the coins.
    for (const m of ZOOM_MODES) {
      const s = z.series[m.id];
      if (!s?.rows?.some((x) => x.p === me)) continue;
      const ch = s.champions || [], mine = ch.includes(me);
      const heads = ch.map((p) => { const f = p === me ? fitOf(db.worn) : famFit(p); return `<div class="zch${p === me ? ' me' : ''}"><span class="zcup">🏆</span>${fitHead({ ...f, head: m.helm, face: 'zgoggles' })}<b>${p === me ? 'You' : famName(p)}</b></div>`; }).join('');
      champs.push(`<div class="zchamp" style="--tc:${m.color}"><div class="zchl">${m.label} · best of 7</div><div class="zchs">${heads}</div>
        <div class="zchsc">${seriesLine(z, m.id)}</div><div class="zchw">${ch.length > 1 ? `Shared title: ${ch.map((p) => (p === me ? 'you' : famName(p))).join(' and ')}!` : mine ? 'You\'re the champion!' : `${famName(ch[0])} takes the helmet`}</div></div>`);
      if (mine) { const it = zoomHelmet(db, m.id); if (it) helmets.push(it); }
    }
    if (champs.length) html.unshift(`<div class="zchamps">${champs.join('')}</div>${rows.length ? `<div class="zchsun">${rows.every((x) => x.date === ZOOM.end) ? 'Sunday\'s race' : 'The last results'}</div>` : ''}`);
  }
  save();
  const y = addDays(t, -1);
  // Others' catch-ups (no new results of mine): "Halina caught up!" when it's one person.
  const catchers = [...new Set(due.flatMap((x) => x.news.map((n) => n.p)))];
  const onlyNews = rows.length && rows.every((x) => !x.fresh);
  // (No emoji in the party's title: its gradient text would turn one into a silhouette.)
  const title = fin ? 'Zoomies Week final' : onlyNews ? (catchers.length === 1 ? `${famName(catchers[0])} caught up!` : 'Zoomies update')
    : rows.every((x) => x.date === y) ? 'Yesterday\'s Zoomies' : rows.every((x) => x.date < y) ? 'Catch-up results' : 'Zoomies results';
  const after = () => (helmets.length ? helmetSheet(helmets, renderHome) : renderHome());
  if (total > 0) return coinParty({ title, total, sub: fin ? 'and the week is done!' : 'from the race ladder', cls: 'zcp', rows: `<div class="crows">${html.join('')}</div>`, buttons: [['zr-ok', 'Woohoo! 🎉', false, after]] });
  const back = total < 0 ? `<p class="zback"><b>−${fmtN(-total)} ${coinIcon(true)}</b><small>back to the bank: a catch-up counts for its own day${db.coins < 0 ? `, so you're at ${fmtN(db.coins)} until more coins come in` : ''}</small></p>` : '';
  sheet(`<div class="zflag">${FLAG}</div><h3>${title}${fin ? ' 🏆' : onlyNews ? ' ⏪' : ''}</h3>${back}<div class="crows zplain">${html.join('')}</div><button class="cta" id="zr-ok">OK</button>`);
  $('zr-ok').onclick = () => { closeSheet(); after(); };
}
// "Champion helmet!": Wear it / Later, one sheet per helmet.
function helmetSheet(list, done) {
  const [it, ...rest] = list;
  const next = () => { closeSheet(); if (rest.length) helmetSheet(rest, done); else done?.(); };
  sheet(`<div class="wnew">${cheddarLoaf({ ...dressed(), head: it.art })}</div><h3>Champion helmet! 🏆</h3>
    <p><b>${it.name}</b>: you won the ${zmName(it.zoom)} best of 7. A Zoomies Week 2026 prize: it can't be bought, and it stays in your closet forever.</p>
    <button class="cta" id="zh-wear">Wear it</button><button class="cta alt" id="zh-later">Later</button>`);
  $('zh-wear').onclick = () => { db.worn.head = it.id; save(); next(); };
  $('zh-later').onclick = next;
}
// Goggles and paws, earned by finishing runs: one sheet each.
function zprizeSheet(list, done) {
  const [{ it }, ...rest] = list;
  const next = () => { closeSheet(); if (rest.length) zprizeSheet(rest, done); else done?.(); };
  const isPaw = it.slot === 'paw';
  sheet(`<div class="wnew">${isPaw ? `<div class="zpawbig">${pawSvg(it.look)}</div>` : cheddarLoaf({ ...dressed(), face: it.art })}</div>
    <h3>${isPaw ? 'New paw! 🐾' : 'Racing goggles! 🥽'}</h3>
    <p><b>${it.name}</b> ${isPaw ? `is yours, for all 7 ${zmName({ zoomcozy: 'cozy', zoomhard: 'hard', zoomext: 'extreme' }[it.look])} runs` : 'are yours, for racing on Monday'}: a Zoomies Week 2026 prize. ${isPaw ? 'It' : 'They'} can't be bought, and ${isPaw ? 'it stays' : 'they stay'} in your closet forever.</p>
    <button class="cta" id="zp-use">${isPaw ? `Try it in the Closet ${closetIcon()}` : 'Wear them'}</button><button class="cta alt" id="zp-later">Later</button>`);
  $('zp-use').onclick = () => { if (isPaw) { closeSheet(); closetPick = it.id; renderCloset('paws', it.id); } else { db.worn.face = it.id; save(); next(); } };
  $('zp-later').onclick = next;
}

// ---------- the catch-up pop-up (v1.70) ----------
// Jonathan, 2026-12-20: "Might need a pop up on her screen notifying her that she has missed races to run from
// before the current day. Tell her to catch up." Once a day (db.zoomCatchHi), for a grown-up on the family board
// (or who has raced) with races from earlier days still to run: how many, which, what's up for grabs, and until
// when. Catch up opens the Zoomies screen; Later waits until tomorrow.
function zoomCatchDue(t = todayISO()) {
  if (isKid() || !showZoom() || (db.zoomCatchHi || '') >= t) return false;
  if (!famIn() && !ZOOM_MODES.some((m) => zoomCount(db, m.id) > 0)) return false;
  if (famIn() && famLoading && !zb()) return false; // the board's first answer comes first (results to settle, who's done)
  return zoomCatch().length > 0;
}
function zoomCatchSheet() {
  const t = todayISO(), cl = zoomCatch();
  db.zoomCatchHi = t; save();
  const grid = zoomDates().filter((d) => cl.some((x) => x.date === d)).map((d) => `<span class="zcd"><b>${dayShort(d)}</b><i>${ZOOM_MODES.filter((m) => cl.some((x) => x.date === d && x.md === m.id)).map((m) => `<em style="--tc:${m.color}" aria-label="${m.name}">${m.label.split(' ')[0]}</em>`).join('')}</i></span>`).join('');
  const pot = cl.reduce((a, x) => a + zoomLadder(x.date, 1), 0);
  const raced = ZOOM_MODES.some((m) => zoomCount(db, m.id) > 0);
  sheet(`<div class="zflag">${FLAG}</div><h3>Catch up, ${esc(nm())}! ⏪</h3>
    <p>${raced ? 'You' : 'Zoomies Week isn\'t over for you! You'} have <b>${cl.length} race${cl.length === 1 ? '' : 's'}</b> from earlier days still to run. Cheddar saved your spot on the track: each one counts for its own day.</p>
    <div class="zcgrid">${grid}</div>
    <p class="zcpot"><b>${coin(fmtN(pot))}</b> up for grabs, plus the champion helmets</p>
    <p>${t > ZOOM.grace ? '<b>Finish by 3 am</b>: the catch-up days are over' : t === ZOOM.grace ? '<b>Today is the last day</b> to catch up' : `Race them by <b>${ZOOM.graceEnds}</b>`}. Times stay hidden until you finish each one, and the results and coins update as you go.</p>
    <p class="zcfin">🏆 ${zoomFinalLine()}</p>
    <button class="cta" id="zc-go">Catch up now 🏁</button><button class="cta alt" id="zc-later">Later</button>`);
  $('zc-go').onclick = () => { closeSheet(); renderZoom(); };
  $('zc-later').onclick = closeSheet;
}

// ---------- past days ----------
function renderPast() {
  const t = todayISO();
  const first = PUZ.daily[0].date;
  const items = [];
  for (let d = t, k = 0; d >= first && k < 45; d = addDays(d, -1), k++) {
    const p = prog(D(d)), dp = dailyFor(d);
    items.push(`<button class="item" data-pid="${D(d)}">${d === t ? 'Today' : pretty(d)}<span>${dp.n}×${dp.n} ${p?.solved ? '✓ ' + clock(p.best) : p ? '…' : ''}</span></button>`);
  }
  $('past').innerHTML = `<div class="bar"><button class="back">‹</button><h2>Past days</h2><span class="ghost"></span></div><div class="list">${items.join('')}</div>`;
  $('past').querySelector('.back').onclick = renderHome;
  $('past').querySelectorAll('[data-pid]').forEach((b) => (b.onclick = () => play(b.dataset.pid)));
  show('past');
}

// ---------- records (v1.57, leaderboard plan push 2) ----------
// The current player's personal bests, built from db.log only (records.js does the math): clean
// streaks, fastest daily per board size, pace per logic step, Climb passes as lap times (the ghost),
// and the unranked play-style stats. Each row shows Cheddar's head in the outfit worn at that solve.
// Solves from before v1.53 count for times only, marked "before stats".
const fitHead = (fit = {}) => `<span class="rhead">${cheddarHead({ head: item(fit.head)?.art || '', face: item(fit.face)?.art || '' })}</span>`;
const oldTag = (e) => (e?.bf ? '<i class="rold">before stats</i>' : '');
const mistakeTag = (e) => (e.bf ? '' : e.m ? `<i class="rbad">${e.m} mistake${e.m === 1 ? '' : 's'}</i>` : '<i class="rok">clean</i>');
const shortDate = (iso) => new Date(iso + 'T12:00:00Z').toLocaleDateString(undefined, { month: 'short', day: 'numeric', timeZone: 'UTC' });
const whenOf = (e) => { if (!e.at) return ''; if (e.at.length <= 10) return shortDate(e.at); const d = new Date(e.at); return `${MON[d.getMonth()]} ${d.getDate()}`; };
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
function entryName(e) {
  const key = String(e.id).split(':')[1];
  if (e.k === 'daily') return `${shortDate(key)} daily`;
  if (e.k === 'past') return `${shortDate(key)} (past day)`;
  if (e.k === 'climb') return `Hold ${key}${e.rc ? ' (re-climb)' : ''}`;
  if (e.k === 'bonus') return `Bonus yard ${key}`;
  return 'Wild';
}
const pct = (x) => (x == null ? '–' : `${Math.round(x * 100)}%`);
const one = (x) => (x == null ? '–' : (Math.round(x * 10) / 10).toLocaleString('en-US'));
const signed = (d) => `${d < 0 ? '−' : '+'}${clock(Math.abs(d))}`;
let recMode = null;
// Kids have no Records for Chill (Jonathan, v1.58): theirs start at Cozy. Kids see times only on Hard;
// on Cozy they get the streak and the Climb passes, and the ghost says faster/slower with no numbers.
const recModes = () => modesFor().filter((k) => !(isKid() && k === 'kids'));
const timedFor = (m) => !isKid() || m === 'hard';
function renderRecords(md) {
  if (famView === 'race' && famOn()) { famTried = 0; return renderRace(); } // opening the Climb race fetches fresh
  if (famView === 'fam' && famOn()) { famTried = 0; return renderFamily(md); } // opening the Family view fetches fresh
  const ms = recModes();
  md ||= ms.includes(recMode) ? recMode : ms.includes(mode()) ? mode() : ms[0];
  recMode = md;
  const name = (k) => (k === 'kids' ? 'chill' : k); // records.js uses the log's mode names
  const r = recordsFor(db.log, name(md)), timed = timedFor(md);
  const tabs = ms.map((k) => `<button class="mode${k === md ? ' on' : ''}" data-rm="${k}">${MODES[k].label}</button>`).join('');
  // Clean streak
  const streakCard = `<div class="rcard"><h4>✨ Clean streak</h4>
    <div class="rpair"><div><b>${r.streak.cur}</b><span>Now</span></div><div><b>${r.streak.best}</b><span>Best</span></div></div>
    <small>Dailies in a row, each solved on its day with no mistakes and no Sniff${r.streak.n ? '' : ' · starts with your next daily'}</small></div>`;
  // Fastest dailies by size
  const fastRows = r.fastest.map(({ n, e }) => `<div class="rrow">${fitHead(e.fit)}<b class="rsz">${n}×${n}</b>
      <div class="rmid"><b>${clock(e.t)}</b><span>${entryName(e)}</span></div><div class="rtags">${mistakeTag(e)}${oldTag(e)}</div></div>`).join('');
  const fastCard = `<div class="rcard"><h4>⏱️ Fastest daily</h4>${fastRows || '<p class="rnone">Solve a daily (or a past day) without Sniff to set one.</p>'}
    ${fastRows ? '<small>Dailies and past days, no Sniff. Mistakes are allowed and shown.</small>' : ''}</div>`;
  // Pace per step
  const pb = r.pace.best;
  const paceCard = `<div class="rcard"><h4>🐾 Pace per step</h4>${pb ? `<div class="rrow">${fitHead(pb.fit)}<b class="rsz">${pb.n}×${pb.n}</b>
      <div class="rmid"><b>${one(paceOf(pb))} s / step</b><span>${clock(pb.t)} · ${pb.st} steps · ${entryName(pb)}</span></div><div class="rtags">${oldTag(pb)}</div></div>
      <p class="rline">Usually <b>${one(r.pace.typical)} s / step</b> <span>(last ${Math.min(10, r.pace.count)} solve${r.pace.count === 1 ? '' : 's'})</span></p>`
    : '<p class="rnone">Solve any board without Sniff to see your pace.</p>'}
    <small>Seconds per logic step, so big and small boards compare fairly. Every board but Wild, no Sniff.</small></div>`;
  // Climb passes and laps
  const pre = CLIMB_OF[name(md)], total = CLIMB_HOLDS[pre], ps = r.climb, last = ps.at(-1), prev = ps.at(-2);
  let climbCard = `<div class="rcard"><h4>🧗‍♀️ ${MODES[md].climb}</h4>`;
  if (!ps.length) climbCard += '<p class="rnone">Climb a hold to start your record.</p>';
  else {
    climbCard += ps.slice(-3).map((p) => `<div class="rpass${p === last && ps.length > 1 ? ' now' : ''}"><span>${ps.length > 1 ? `Pass ${p.pass}` : 'Your climb'}</span>
      <div class="rbarw"><div class="rbarf" style="width:${Math.min(100, (p.top / total) * 100)}%"></div></div>
      <b>${p.count >= total ? 'Summit! 🏔️' : `${p.top} of ${total}`}</b></div>`).join('');
    const showPasses = ps.slice(-2), laps = last.laps.length || prev?.laps.length ? Math.max(...showPasses.map((p) => p.laps.length)) : 0;
    if (laps && !timed) {
      // Kids on Cozy: no times, just faster or slower than the last pass at each lap.
      const rows = last.laps.filter((l) => l.diff != null).map((l) => `<tr><td>${l.hold}</td><td class="${l.diff <= 0 ? 'ahead' : 'behind'}">${l.diff < 0 ? 'Faster 👻' : l.diff > 0 ? 'Slower 👻' : 'Tied 👻'}</td></tr>`);
      if (rows.length) climbCard += `<table class="rlaps"><tr><th>Hold</th><th>Pass ${last.pass} vs ${prev.pass}</th></tr>${rows.join('')}</table>`;
    } else if (laps) {
      const head = `<tr><th>Hold</th>${showPasses.map((p) => `<th>${ps.length > 1 ? `Pass ${p.pass}` : 'Time'}</th>`).join('')}${prev ? '<th>👻</th>' : ''}</tr>`;
      const rows = [];
      for (let i = 0; i < laps; i++) {
        const hold = (i + 1) * 5;
        const cell = (p) => { const l = p.laps.find((x) => x.hold === hold); return `<td>${l?.t != null ? clock(l.t) + (l.bf ? '<sup>≈</sup>' : '') : l ? '–' : ''}</td>`; };
        const l = last.laps.find((x) => x.hold === hold), d = l?.diff;
        rows.push(`<tr><td>${hold}</td>${showPasses.map(cell).join('')}${prev ? `<td class="${d == null ? '' : d <= 0 ? 'ahead' : 'behind'}">${d == null ? '' : signed(d)}</td>` : ''}</tr>`);
      }
      climbCard += `<table class="rlaps">${head}${rows.join('')}</table>
        <small>${prev ? 'Total time to each hold. 👻 = this pass against the one before (− is ahead).' : `Total time to each hold, like lap times. Restart ${MODES[md].climb} in Settings to race these as a ghost 👻.`}${showPasses.some((p) => p.laps.some((x) => x.bf)) ? ' ≈ uses a time from before stats.' : ''}</small>`;
    }
  }
  climbCard += '</div>';
  // The Pounce (v1.76, Extreme only)
  const pc = r.pounce, secs = (x) => (x == null ? '–' : x < 60 ? `${one(x)} s` : clock(x));
  const pounceCard = md !== 'extreme' ? '' : `<div class="rcard" id="rpounce"><h4>🐾 Pounces</h4>${pc ? `
    <div class="rpair"><div><b>${pc.deepest || '–'}</b><span>Deepest right</span></div><div><b>${pc.run}</b><span>Right in a row</span></div><div><b>${pc.best}</b><span>Best run</span></div></div>
    ${pc.depth.length ? `<table class="rlaps pdepth"><tr><th>Maybes</th><th>Right</th><th>Wrong</th></tr>${pc.depth.map((d) => `<tr><td>${d.c}</td><td class="${d.right ? 'ahead' : ''}">${d.right || '–'}</td><td class="${d.wrong ? 'behind' : ''}">${d.wrong || '–'}</td></tr>`).join('')}</table>` : ''}
    <div class="rtiles"><div><b>${secs(pc.quick)}</b><span>Nerve: quickest right one</span></div><div><b>${secs(pc.usual)}</b><span>Nerve: usually</span></div>
      <div><b>${pc.close}</b><span>So close: 1 off</span></div><div><b>${pc.walked}</b><span>Walked away with it</span></div></div>
    <small>Nerve is the time from Cheddar's offer to your pounce. Walked away = you had every corgi marked and placed them one by one. A board counts once it's solved.</small>`
    : '<p class="rnone">When only what-ifs are left and you have 3 or more Maybes down, Cheddar dares you. Hold to pet him and he pounces on all of them.</p>'}</div>`;
  // Play style (unranked)
  const s = r.play, acc = (a) => (a.solves ? pct(a.pct) : '–');
  const tiles = [['Taps per corgi', one(s.tapsPerCorgi)], ['No corgi paws per corgi', one(s.pawsPerCorgi)],
    ['Accuracy · auto paws on', acc(s.auto)], ['Accuracy · auto paws off', acc(s.manual)],
    ['Wrong paws per solve', one(s.wrongPerSolve)], ['Paws back per solve', one(s.backPerSolve)],
    ['Undos per solve', one(s.undosPerSolve)], ['Clean solves', pct(s.cleanPct)]];
  const styleCard = `<div class="rcard"><h4>🎨 How you play</h4>${s.solves ? `<div class="rtiles">${tiles.map(([k, v]) => `<div><b>${v}</b><span>${k}</span></div>`).join('')}</div>
    <small>Just for you, not ranked. Paw numbers count your No corgi paws only; Maybe paws are free. Accuracy = No corgi paws that weren't on a corgi's spot. From ${s.solves} solve${s.solves === 1 ? '' : 's'} since v1.53.</small>`
    : '<p class="rnone">Your play style shows up after your next solve.</p>'}</div>`;
  $('records').innerHTML = `<div class="bar"><button class="back">‹</button><h2>🏆 Records</h2><span class="ghost"></span></div>${famSwitch('me')}
    <div class="rhero">${cheddarHead(headLook())}<div><b>${esc(nm())}</b><span>${r.total} ${MODES[md].label.split(' ')[1]} solve${r.total === 1 ? '' : 's'} logged</span></div></div>
    <div class="modes${ms.length > 2 ? ' three' : ''} rmodes">${tabs}</div>
    ${timed ? streakCard + pounceCard + fastCard + paceCard + climbCard + styleCard : streakCard + climbCard}`;
  $('records').querySelector('.back').onclick = renderHome;
  $('records').querySelectorAll('[data-rm]').forEach((b) => (b.onclick = () => { renderRecords(b.dataset.rm); $('records').scrollTop = 0; }));
  wireSwitch();
  show('records');
}
// ---------- the family board (v1.59, leaderboard plan push 3) ----------
// Records gets a Me / Family switch (grown-ups only, and only once the board exists: FAMILY_API, or an invite
// link with &api=). The Family view: everyone's current Cheddar (the gallery strip), then the player's mode
// tabs and the four boards, each with a "Just me" chip. Rules are records.js's, worked out by the Worker.
// Safety: everything here lives in corgidoku:fam (fam below). The player's save is only read (db.log, db.worn).
let fam = famState(lsGet(FAM_KEY));
function lsGet(k) { try { return localStorage.getItem(k); } catch { return null; } }
const famSave = () => { try { localStorage.setItem(FAM_KEY, JSON.stringify(fam)); } catch {} };
const famApi = () => fam.api || FAMILY_API;
const famOn = () => !isKid() && !!(famApi() || fam.key);
const famIn = () => !!(fam.key && !fam.gone && famApi());
// famRefused (v1.65): sent keys the board refused this launch, so one sync doesn't keep resending them.
const famRefused = new Set();
let famView = 'me', famBoard = null, famAt = 0, famTried = 0, famLoading = false, famErr = '', famBusy = null, famInvite = null, famJoinErr = '', famDraft = null, famStale = false; // famStale: a run of mine was posted since the board was read
const famJust = {};

async function famFetch(path, body, api = famApi()) {
  if (!api) return { ok: false, status: 0, j: { error: 'net' } };
  const ac = new AbortController(), to = setTimeout(() => ac.abort(), 10000);
  try {
    const headers = { 'Content-Type': 'application/json' };
    if (fam.key && path !== '/join') headers.Authorization = `Bearer ${fam.key}`;
    const r = await fetch(api + path, { method: body ? 'POST' : 'GET', headers, body: body ? JSON.stringify(body) : undefined, signal: ac.signal, cache: 'no-store' });
    const j = await r.json().catch(() => ({}));
    if (r.status === 401 && fam.key && path !== '/join') { fam.gone = 1; famSave(); }
    return { ok: r.ok, status: r.status, j };
  } catch { return { ok: false, status: 0, j: { error: 'net' } }; } finally { clearTimeout(to); }
}

// Send what's waiting (the offline queue is simply the log minus what the server has acknowledged), the
// current outfit for the gallery, the Climb race state when it changed (v1.64), and a new board name when
// "Your name" changed. Only for the grown-up player; a kid playing on the same phone just leaves it for
// later. Never writes the player's save.
function famSync() {
  if (!famIn() || isKid() || famBusy) return famBusy || Promise.resolve();
  famBusy = (async () => {
    const want = boardName(nm());
    if (want && want !== fam.mine && want !== fam.clash) {
      const r = await famFetch('/name', { name: want });
      if (r.ok) { fam.name = r.j.name; fam.mine = want; delete fam.clash; famSave(); }
      else if (r.j.error === 'name_taken') { fam.clash = want; famSave(); }
    }
    const fit = fitOf(db.worn), fitJ = JSON.stringify(fit), climbs = climbsOf(db.log, db.progress), climbsJ = JSON.stringify(climbs);
    let todo = pending(db.log, fam.sent).filter((x) => !famRefused.has(sentKey(x))), first = true;
    while (famIn() && (todo.length || (first && (fitJ !== fam.fit || climbsJ !== fam.climbs)))) {
      const batch = todo.slice(0, BATCH);
      const r = await famFetch('/sync', { entries: batch, fit, ...(climbsJ !== fam.climbs ? { climbs } : {}) });
      if (!r.ok) break;
      // v1.65: only what the board stored counts as sent. A refused entry stays queued (tried again next launch).
      // An older Worker doesn't list refusals: then the whole batch counts, as before.
      const no = new Set(Array.isArray(r.j.refused) ? r.j.refused : []);
      no.forEach((k) => famRefused.add(k));
      fam.sent.push(...batch.map(sentKey).filter((k) => !no.has(k)));
      fam.fit = fitJ;
      if (climbsJ !== fam.climbs) { fam.climbs = climbsJ; famTried = 0; }
      if (r.j.name) fam.name = r.j.name;
      famSave();
      if (batch.length) famTried = 0; // new solves on the board: the Family view fetches fresh next time
      if (batch.some((x) => x.k === 'zoom')) famStale = true; // it may have ended the week: home asks the board right away (v1.73)
      todo = todo.slice(BATCH); first = false;
    }
  })().finally(() => {
    famBusy = null;
    // A race of mine just landed and I'm already back on home or the Zoomies screen: ask the board now (v1.73).
    if (famStale && ($('home').classList.contains('on') || $('zoom').classList.contains('on'))) zoomFetch();
  });
  return famBusy;
}
const famWaiting = () => (famIn() ? pending(db.log, fam.sent).length : 0);

async function famLoad() {
  famLoading = true; famTried = Date.now();
  await famSync();
  const n = nowLocal();
  const r = await famFetch(`/boards?today=${n.slice(0, 10)}&now=${n.slice(0, 16)}`);
  if (r.ok) { famBoard = r.j; famAt = Date.now(); famErr = ''; famStale = false; } else famErr = r.status === 401 ? 'gone' : 'net';
  famLoading = false;
}

// Join with a code (or a pasted invite link). The name is the board name; "Your name" isn't changed.
async function famJoin(text, name) {
  const inv = parseInvite(text);
  if (!inv) return { error: 'bad_code' };
  const api = inv.api || famApi(), nmb = boardName(name);
  if (!api) return { error: 'net' };
  if (!nmb) return { error: 'bad_name' };
  const r = await famFetch('/join', { code: inv.code, uid: db.uid, name: nmb, fit: fitOf(db.worn) }, api);
  if (!r.ok) return { error: r.j.error || 'net', name: nmb };
  fam = { ...(inv.api ? { api: inv.api } : fam.api ? { api: fam.api } : {}), key: r.j.key, pid: r.j.pid, name: r.j.name, mine: boardName(nm()), sent: [], joined: new Date().toISOString() };
  famSave();
  famBoard = null; famTried = 0;
  await famSync();
  return { ok: true };
}

// Records' views: 🏆 Me, 👪 Family and (v1.64) 🧗 Climbs, the Climb race.
const famSwitch = (view) => (famOn() ? `<div class="modes three rview">${[['me', '🏆 Me'], ['fam', '👪 Family'], ['race', '🧗 Climbs']].map(([k, t]) => `<button class="mode${view === k ? ' on' : ''}" data-view="${k}">${t}</button>`).join('')}</div>` : '');
function wireSwitch() {
  $('records').querySelectorAll('[data-view]').forEach((b) => (b.onclick = () => { if (b.dataset.view === 'race' && famView !== 'race') raceAnim = true; famView = b.dataset.view; renderRecords(recMode); $('records').scrollTop = 0; }));
}

const famTime = (ms) => { const d = new Date(ms); return d.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' }); };
function famJoinCard(code = '') {
  const gone = fam.key && fam.gone;
  return `<div class="rcard fjoin"><h4>👪 ${gone ? 'Join again?' : 'Join the family board'}</h4>
    <p class="rline">${gone ? famError('no_key') : 'Race the family on today\'s daily, fastest times, clean streaks and pace. Kids stay off it.'}</p>
    <label class="flab">Family code or invite link<input class="name" id="f-code" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="cheddar-…" value="${esc(code)}"></label>
    <label class="flab">Your name on the board<input class="name" id="f-name" maxlength="${NAME_MAX}" autocomplete="off" value="${esc(boardName(fam.name || nm()))}"></label>
    ${famJoinErr ? `<p class="bad">${esc(famJoinErr)}</p>` : ''}
    <button class="cta" id="f-join">Join 🐾</button>
    <small>Your game stays on this phone. The board gets your solve times, mistakes and Sniffs, and the outfit you wear. Never your coins, closet or paw stats.</small></div>`;
}
function wireJoin(done) {
  const go = $('f-join');
  if (!go) return;
  go.onclick = async () => {
    go.disabled = true; go.textContent = 'Joining…';
    const code = $('f-code').value, r = await famJoin(code, $('f-name').value);
    famJoinErr = r.ok ? '' : famError(r.error, r.name);
    famDraft = r.ok ? null : code;
    if (r.ok) famInvite = null;
    done();
  };
}

// One board row: rank, Cheddar in their outfit, name and a line, the number on the right.
function famRow(b, x, val, sub = '', tags = '', fit = x.fit) {
  const p = b.players.find((y) => y.p === x.p), mine = x.p === b.me;
  return `<div class="rrow frow${mine ? ' me' : ''}"><b class="frank">${x.r ?? ''}</b>${fitHead(fit || p?.fit || {})}
    <div class="rmid"><b>${esc(p?.name || '?')}${mine ? ' <i class="fyou">you</i>' : ''}</b>${sub ? `<span>${sub}</span>` : ''}</div>
    <div class="fright"><b>${val}</b>${tags}</div></div>`;
}
const famCard = (id, title, rows, b, empty, note = '') => {
  const just = !!famJust[id], list = just ? rows.filter((r) => r.x.p === b.me) : rows;
  return `<div class="rcard fcard"><h4>${title}<button class="fme${just ? ' on' : ''}" data-just="${id}">Just me</button></h4>
    ${list.length ? list.map((r) => r.html).join('') : `<p class="rnone">${just && rows.length ? 'You\'re not on this one yet.' : empty}</p>`}${note ? `<small>${note}</small>` : ''}</div>`;
};
const timeTag = (x) => (x.sn ? '<i class="rold">used Sniff</i>' : x.m ? `<i class="rbad">${x.m} mistake${x.m === 1 ? '' : 's'}</i>` : '<i class="rok">clean</i>');
const mName = (m) => MODES[m].label.split(' ')[1];

function renderFamily(md) {
  const ms = recModes();
  md ||= ms.includes(recMode) ? recMode : ms.includes(mode()) ? mode() : ms[0];
  recMode = md;
  const top = `<div class="bar"><button class="back">‹</button><h2>👪 Family</h2><span class="ghost"></span></div>${famSwitch('fam')}`;
  let body = '';
  const b = famBoard;
  if (!famIn()) body = famJoinCard(famDraft ?? '');
  else if (!b) body = `<div class="rcard"><p class="rnone">${famLoading || !famTried ? 'Fetching the family board… 🐾' : famError('net')}</p>${!famLoading && famTried ? '<button class="cta" id="f-retry">Try again</button>' : ''}</div>`;
  else {
    const bd = b.boards[md];
    const gal = `<div class="fgal">${[...b.players].sort((x, y) => (y.p === b.me) - (x.p === b.me) || x.p - y.p).map((p) => `<div class="${p.p === b.me ? 'me' : ''}">${cheddarHead({ head: item(p.fit?.head)?.art || '', face: item(p.fit?.face)?.art || '' })}<span>${esc(p.name)}</span></div>`).join('')}</div>`;
    const tabs = `<div class="modes${ms.length > 2 ? ' three' : ''} rmodes">${ms.map((k) => `<button class="mode${k === md ? ' on' : ''}" data-rm="${k}">${MODES[k].label}</button>`).join('')}</div>`;
    // Today's daily race
    const t = bd.today, rowsT = t.solved ? t.rows.map((x) => ({ x, html: famRow(b, x, clock(x.t), `${x.n}×${x.n}`, timeTag(x)) }))
      : t.rows.map((x) => ({ x, html: famRow(b, x, '✓', 'solved it', '<i class="rold">time hidden</i>') }));
    const todayTitle = `☀️ Today's ${mName(md)} daily`;
    const todayNote = t.solved ? 'Sniff solves are listed without a rank. Resets tomorrow.' : '';
    let todayCard = famCard('today', todayTitle, rowsT, b, t.solved ? '' : 'Nobody has solved it yet. Be first!', todayNote);
    if (!t.solved) todayCard = todayCard.replace('</h4>', `</h4><p class="fhide">🙈 Times stay hidden until you solve it.</p><button class="cta fplay" id="f-play">Play today's puzzle ☀️</button>`);
    // Fastest ever, per size
    // Top 5 per size, plus your own row if you're further down.
    const fastRows = bd.fastest.flatMap(({ n, rows }) => rows.filter((x, i) => i < 5 || x.p === b.me).map((x, i) => ({ x, html: `${i === 0 || famJust.fastest ? `<div class="fsz">${n}×${n}</div>` : ''}${famRow(b, x, clock(x.t), x.d ? `${shortDate(x.d)} ${x.k === 'daily' ? 'daily' : '(past day)'}` : '', timeTag(x))}` })));
    const fastCard = famCard('fastest', '⏱️ Fastest ever', fastRows, b, 'Solve a daily (or a past day) without Sniff to get on it.', 'Dailies and past days, no Sniff. Mistakes are allowed and shown.');
    // Clean streaks
    const stRows = bd.streaks.map((x) => ({ x, html: famRow(b, x, `${x.cur}<span class="funit">now</span>`, `best ${x.best}`, '', null) }));
    const stCard = famCard('streaks', '✨ Clean streaks', stRows, b, 'Solve a daily on its day to start one.', 'Dailies in a row, each on its day with no mistakes and no Sniff.');
    // Pace
    const pcRows = bd.pace.map((x) => ({ x, html: famRow(b, x, `${one(x.typical)}<span class="funit">s/step</span>`, `best ${one(x.best)} · ${x.count} solve${x.count === 1 ? '' : 's'}`) }));
    const pcCard = famCard('pace', '🐾 Pace per step', pcRows, b, 'Solve any board without Sniff to get a pace.', 'Usually = the middle of your last 10 solves (seconds per logic step), so big and small boards compare fairly.');
    const wait = famWaiting();
    const foot = `<p class="ffoot">${famErr === 'net' ? '📴 Offline · ' : ''}Updated ${famTime(famAt)}${wait ? ` · ${wait} solve${wait === 1 ? '' : 's'} waiting to send` : ''}<br>On the board as <b>${esc(fam.name || '')}</b>${fam.clash ? ` · <span class="bad">“${esc(fam.clash)}” is taken; change Your name in Settings</span>` : ''}. Only solves since v1.53 count. Paw stats stay on your phone.</p>`;
    body = gal + tabs + (zoomShownNow() ? zoomFamCard(md) : '') + todayCard + fastCard + stCard + pcCard + foot;
  }
  $('records').innerHTML = top + body;
  $('records').querySelector('.back').onclick = renderHome;
  wireSwitch();
  $('records').querySelectorAll('[data-rm]').forEach((x) => (x.onclick = () => { renderFamily(x.dataset.rm); $('records').scrollTop = 0; }));
  $('records').querySelectorAll('[data-just]').forEach((x) => (x.onclick = () => { famJust[x.dataset.just] = !famJust[x.dataset.just]; renderFamily(md); }));
  if ($('f-play')) $('f-play').onclick = () => { useMode(md); play(D(todayISO())); };
  if ($('records').querySelector('[data-flier]')) $('records').querySelector('[data-flier]').onclick = flierSheet;
  $('records').querySelectorAll('[data-zgo]').forEach((x) => (x.onclick = () => play(x.dataset.zgo)));
  if ($('f-retry')) $('f-retry').onclick = () => { famTried = 0; renderFamily(md); };
  wireJoin(() => renderFamily(md));
  show('records');
  if (famIn() && !famLoading && Date.now() - famTried > 30000) famLoad().then(() => { if (famView === 'fam' && $('records').classList.contains('on')) renderFamily(recMode); });
}

// ---------- the Climb race (v1.64) ----------
// Records → 🧗 Climbs: each grown-up Climb as a race between the family (race.js does the math). Extreme is
// the hero: a night climb up to the Moon (its scenes are Night sky, Aurora, Canyon, Clouds, Outer space and
// The Moon), each player on their own rope, then a chart of the race day by day. Hard and Cozy below: who
// summited first and how it went. Positions come from each phone's own save (every hold, since hold 1).
const RACE_COLORS = ['#FF4FA3', '#38B6FF', '#FFC23C', '#2ED69A', '#B58CFF', '#FF8A4C']; // you are always pink
const RACE_PRE = { xc: 'extreme', hc: 'hard', c: 'cozy' };
let raceAnim = false; // the ropes draw and the Cheddars pop in once each time the view opens
const raceDay = (n) => shortDate(isoOf(n));
const raceWho = (b, r) => (r.p === b.me ? 'You' : esc(r.name));
const raceHead = (fit = {}) => cheddarHead({ head: item(fit.head)?.art || '', face: item(fit.face)?.art || '' });
const plural = (k, w) => `${k} ${w}${k === 1 ? '' : 's'}`;
function raceColors(b) {
  const order = [b.me, ...b.players.map((p) => p.p).filter((p) => p !== b.me)];
  return (p) => RACE_COLORS[Math.max(0, order.indexOf(p)) % RACE_COLORS.length];
}

// The Extreme mountain, in a 360×600 box. Hold h sits on a switchback trail from Base camp (y 548) up to the
// Moon (y 96); off = sideways offset, so each player gets their own rope beside the trail.
const XW = 360, XH = 600, XTOP = 96, XBASE = 548;
function xPt(h, total, off = 0) {
  const at = (u) => { const t = u / total; return [180 + 118 * (1 - 0.6 * t) * Math.sin(t * Math.PI * 5), XBASE - t * (XBASE - XTOP)]; };
  const [x, y] = at(h);
  if (!off) return [x, y];
  const [x1, y1] = at(Math.max(0, h - 0.25)), [x2, y2] = at(Math.min(total, h + 0.25)), len = Math.hypot(x2 - x1, y2 - y1) || 1;
  return [x - ((y2 - y1) / len) * off, y + ((x2 - x1) / len) * off];
}
function xPath(to, total, off) {
  const pts = [];
  for (let u = 0; u < to; u += 0.5) pts.push(xPt(u, total, off));
  pts.push(xPt(to, total, off));
  let len = 0;
  for (let i = 1; i < pts.length; i++) len += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
  return { d: 'M' + pts.map(([x, y]) => `${x.toFixed(1)} ${y.toFixed(1)}`).join('L'), len: Math.ceil(len) };
}
function xScenery(total) {
  let seed = 11;
  const r = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  let stars = '';
  for (let i = 0; i < 90; i++) {
    const y = 4 + Math.pow(r(), 1.6) * 360, x = r() * XW, rad = 0.5 + r() * 1.2, warm = r() < 0.2, op = 0.3 + r() * 0.6, dl = r() * 4;
    stars += `<circle${i % 4 ? '' : ` class="xtw" style="animation-delay:${dl.toFixed(1)}s"`} cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${rad.toFixed(2)}" fill="${warm ? '#FFE9A8' : '#fff'}" opacity="${op.toFixed(2)}"/>`;
  }
  const yOf = (h) => XBASE - (h / total) * (XBASE - XTOP);
  const cloud = (cx, cy, k, op, dur) => `<g class="xcloud" style="animation-duration:${dur}s" opacity="${op}"><g transform="translate(${cx} ${cy}) scale(${k})"><circle cx="-22" cy="4" r="14"/><circle cx="0" cy="-6" r="20"/><circle cx="24" cy="2" r="15"/><rect x="-36" y="2" width="74" height="16" rx="8"/></g></g>`;
  // Altitude lines at each scene the Extreme Climb gives: what you see at that height.
  const names = Object.fromEntries(milestones('xc').filter((m) => m.kind === 'scene').map((m) => [m.hold, m.it.name]));
  let alt = '';
  for (let h = 20; h < total; h += 20) {
    const y = yOf(h).toFixed(1);
    alt += `<line x1="6" x2="354" y1="${y}" y2="${y}" class="xalt"/><text x="8" y="${(+y - 4).toFixed(1)}" class="xaltn">${h}</text>${names[h] ? `<text x="352" y="${(+y - 4).toFixed(1)}" class="xaltt" text-anchor="end">${esc(names[h])}</text>` : ''}`;
  }
  const trail = xPath(total, total, 0).d;
  let dots = '';
  for (let h = 10; h < total; h += 10) { const [x, y] = xPt(h, total); dots += `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${h % 20 ? 2 : 3}" class="xdotp"/>`; }
  return `<defs>
      <linearGradient id="xsky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0B0826"/><stop offset=".2" stop-color="#1A1250"/><stop offset=".42" stop-color="#36277F"/><stop offset=".62" stop-color="#6E4BB8"/><stop offset=".8" stop-color="#C266AE"/><stop offset=".93" stop-color="#FF9486"/><stop offset="1" stop-color="#FFC08E"/></linearGradient>
      <radialGradient id="xglow"><stop offset="0" stop-color="#FFF4C8" stop-opacity=".55"/><stop offset="1" stop-color="#FFF4C8" stop-opacity="0"/></radialGradient>
      <linearGradient id="xaur" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#5CFFC8" stop-opacity="0"/><stop offset=".35" stop-color="#5CFFC8" stop-opacity=".55"/><stop offset=".7" stop-color="#7FB8FF" stop-opacity=".45"/><stop offset="1" stop-color="#C08CFF" stop-opacity="0"/></linearGradient>
    </defs>
    <rect width="${XW}" height="${XH}" fill="url(#xsky)"/>${stars}
    <path class="xaurora" d="M-20 ${yOf(96)} C60 ${yOf(104)} 120 ${yOf(88)} 200 ${yOf(98)} S320 ${yOf(106)} 390 ${yOf(94)}" stroke="url(#xaur)" stroke-width="16" fill="none" stroke-linecap="round"/>
    <path class="xaurora two" d="M-20 ${yOf(88)} C80 ${yOf(95)} 150 ${yOf(80)} 230 ${yOf(90)} S330 ${yOf(97)} 390 ${yOf(86)}" stroke="url(#xaur)" stroke-width="9" fill="none" stroke-linecap="round" opacity=".7"/>
    <g fill="#fff">${cloud(70, yOf(70), 0.9, 0.16, 38)}${cloud(285, yOf(64), 1.15, 0.2, 46)}${cloud(190, yOf(76), 0.7, 0.12, 30)}</g>
    <circle cx="180" cy="50" r="58" fill="url(#xglow)"/>
    <circle cx="180" cy="50" r="27" fill="#FFF3CF"/><circle cx="170" cy="42" r="6" fill="#EADDB0"/><circle cx="190" cy="57" r="4.5" fill="#EADDB0"/><circle cx="186" cy="38" r="3" fill="#EADDB0"/><circle cx="168" cy="60" r="3.5" fill="#EADDB0"/>
    <text x="216" y="40" class="xmoon">The Moon</text><text x="216" y="54" class="xmoons">hold ${total}</text>
    <path d="M-10 600 L-10 506 L40 470 L78 492 L122 452 L170 488 L214 458 L262 486 L306 448 L370 494 L370 600Z" fill="#4A2E7E" opacity=".85"/>
    <path d="M-10 600 L-10 540 L36 516 L84 534 L138 508 L180 530 L226 506 L280 532 L330 512 L370 530 L370 600Z" fill="#2E1A58"/>
    ${alt}
    <path d="${trail}" class="xtrail"/>${dots}
    <line x1="180" y1="${XTOP}" x2="180" y2="${XTOP - 20}" stroke="#fff" stroke-width="2.5" stroke-linecap="round"/><path d="M180 ${XTOP - 20} L198 ${XTOP - 15} L180 ${XTOP - 10}Z" fill="#FF4FA3"/>
    <text x="180" y="588" text-anchor="middle" class="xbase">⛺ Base camp</text>`;
}

// The head-to-head at the top: you and whoever you're racing (just ahead, or just behind if you lead).
function raceVersus(b, race, col) {
  const { me, rival } = rivalOf(race, b.me);
  const side = (r, right) => (r ? `<div class="xvs-p${right ? ' r' : ''}" style="--c:${col(r.p)}"><span class="xvs-h">${raceHead(r.fit)}</span><div><b>${r.n}</b><i>${raceWho(b, r)}</i></div></div>` : '<div class="xvs-p"></div>');
  let line = '';
  if (me && rival) {
    const gap = me.n - rival.n, R = esc(rival.name);
    line = gap > 0 ? `You lead ${R} by <b>${plural(gap, 'hold')}</b> 🔥` : gap < 0 ? `${R} leads you by <b>${plural(-gap, 'hold')}</b>` : me.n >= race.total ? 'You both reached the Moon! 🌕' : `Dead even at hold ${me.n}! 🤝`;
  } else if (!me) line = 'You haven\'t started this Climb yet.';
  else line = 'Nobody else is on this Climb yet.';
  return `<div class="xvs">${side(me || null, false)}<span class="xvs-v">VS</span>${side(rival, true)}</div><p class="xgap">${line}</p>`;
}

// What happens next, at the pace each of you kept for the last week.
function raceOutlook(b, race) {
  const { me, rival } = rivalOf(race, b.me);
  if (!me || !rival) return '';
  const R = esc(rival.name);
  if (me.top && rival.top) {
    if (me.summit == null || rival.summit == null) return 'You both reached the top! 🏔️';
    const first = me.summit <= rival.summit ? me : rival, d = Math.abs(me.summit - rival.summit);
    return d === 0 ? `You both reached the top on ${raceDay(me.summit)}.` : `${first === me ? 'You' : R} reached the top first, ${plural(d, 'day')} ahead.`;
  }
  const lead = me.n >= rival.n ? me : rival, chase = lead === me ? rival : me;
  if (lead.top) return `${lead === me ? 'You' : R} reached the top${lead.summit != null ? ` on ${raceDay(lead.summit)}` : ''}! ${chase === me ? 'You\'re' : `${R} is`} ${plural(race.total - chase.n, 'hold')} away.`;
  const day = catchUp(race, lead, chase);
  if (day != null) return chase === me ? `At this pace you catch ${R} around <b>${raceDay(day)}</b> 💪` : `At this pace ${R} catches you around <b>${raceDay(day)}</b> 👀`;
  if (lead.eta != null) return lead === me ? `At this pace you reach the top first, around <b>${raceDay(lead.eta)}</b>` : `At this pace ${R} reaches the top first, around <b>${raceDay(lead.eta)}</b>. Time to climb! 🧗‍♀️`;
  return chase.rate > 0 ? '' : `Nobody's climbed in the last week. Next hold, anyone? 🧗‍♀️`;
}

function raceHero(b, race, col, anim) {
  const total = race.total, rows = race.rows, k = rows.length;
  // Ropes: one per player, side by side along the trail, in the order the colors were handed out.
  const order = [...rows].sort((a, b2) => RACE_COLORS.indexOf(col(a.p)) - RACE_COLORS.indexOf(col(b2.p)));
  const gapW = k > 3 ? 6 : 8;
  let ropes = '', marks = '';
  const leader = rows[0] && rows[0].n > 0 && !(rows[1] && rows[1].n === rows[0].n && rows[1].reach === rows[0].reach) ? rows[0] : null;
  order.forEach((r, i) => {
    const off = (i - (k - 1) / 2) * gapW, n = Math.min(r.n, total), c = col(r.p);
    const dur = (0.5 + 1.5 * (n / total)).toFixed(2);
    if (n > 0) {
      const { d, len } = xPath(n, total, off);
      ropes += `<path d="${d}" class="xglowl" stroke="${c}" style="--len:${len};--d:${dur}s"/><path d="${d}" class="xlane" stroke="${c}" style="--len:${len};--d:${dur}s"/>`;
    }
    const [x, y] = xPt(n, total, off * 1.6), lx = (x / XW) * 100, ly = (y / XH) * 100;
    const side = lx < 32 ? 'r' : lx > 68 ? 'l' : i % 2 ? 'r' : 'l';
    marks += `<div class="rmk ${side}${r.p === b.me ? ' me' : ''}" style="left:${lx.toFixed(2)}%;top:${ly.toFixed(2)}%;--c:${c};--dl:${dur}s">
      ${r === leader ? '<span class="rmk-crown">👑</span>' : ''}<span class="rmk-h">${raceHead(r.fit)}</span><span class="rmk-t">${raceWho(b, r)} <b>${n}</b></span></div>`;
  });
  const rowsH = rows.map((r) => {
    const sub = r.top ? `on the Moon${r.summit != null ? ` since ${raceDay(r.summit)}` : ''} 🌕` : `hold ${r.n} of ${total}${r.week ? ` · <b>+${r.week}</b> this week` : ' · none this week'}`;
    const re = r.pass > 1 ? ` · pass ${r.pass}: hold ${r.h}` : '';
    const right = r.top ? '<b>🏔️</b>' : r.eta != null ? `<b>~${raceDay(r.eta)}</b><i>at this pace</i>` : '<b>–</b><i>at this pace</i>';
    return `<div class="xrow${r.p === b.me ? ' me' : ''}" style="--c:${col(r.p)}"><b class="xrank">${r.rank}</b><span class="xdot"></span><div class="rmid"><b>${raceWho(b, r)}</b><span>${sub}${re}</span></div><div class="fright">${right}</div></div>`;
  }).join('');
  const look = raceOutlook(b, race);
  return `<div class="rcard xhero">
    <div class="xhead"><h4>${MODES.extreme.label.split(' ')[0]} ${MODES.extreme.climb}</h4><span>${total} holds to the Moon</span></div>
    ${raceVersus(b, race, col)}
    <div class="xrace${anim ? ' anim' : ''}"><svg viewBox="0 0 ${XW} ${XH}" aria-hidden="true">${xScenery(total)}${ropes}</svg>${marks}</div>
    ${rows.length ? `<div class="xrows">${rowsH}</div>` : '<p class="xgap">Nobody\'s on the Extreme Climb yet.</p>'}
    ${look ? `<p class="xlook">${look}</p>` : ''}
  </div>`;
}

// The race day by day: holds climbed by the end of each day, one line each.
function raceChart(b, race, col, h = 200) {
  const rows = race.rows.filter((r) => r.series);
  if (!rows.length) return '';
  const W = 360, L = 30, R = 44, T = 12, B = 26, pw = W - L - R, ph = h - T - B, span = Math.max(1, race.end - race.start);
  const X = (i) => L + (i / span) * pw, Y = (v) => T + ph - (v / race.total) * ph;
  let g = '';
  for (let q = 0; q <= 4; q++) { const v = Math.round((race.total * q) / 4), y = Y(v).toFixed(1); g += `<line x1="${L}" x2="${L + pw}" y1="${y}" y2="${y}" class="cg${q ? '' : ' z'}"/><text x="${L - 6}" y="${(+y + 4).toFixed(1)}" text-anchor="end" class="cl">${v}</text>`; }
  const ticks = [[0, raceDay(race.start)], ...(span >= 6 ? [[Math.round(span / 2), raceDay(race.start + Math.round(span / 2))]] : []), [span, race.end === race.today ? 'Today' : raceDay(race.end)]];
  for (const [i, t] of ticks) g += `<text x="${X(i).toFixed(1)}" y="${h - 8}" text-anchor="${i === 0 ? 'start' : i === span ? 'end' : 'middle'}" class="cl">${t}</text>`;
  // Draw you last, on top. End labels nudged apart so they don't sit on each other.
  const draw = [...rows].sort((a, b2) => (a.p === b.me) - (b2.p === b.me));
  const ends = draw.map((r) => ({ r, y: Y(r.series.at(-1)) })).sort((a, b2) => a.y - b2.y);
  for (let i = 1; i < ends.length; i++) if (ends[i].y - ends[i - 1].y < 13) ends[i].y = ends[i - 1].y + 13;
  let lines = '';
  for (const r of draw) {
    const pts = r.series.map((v, i) => `${X(i).toFixed(1)} ${Y(v).toFixed(1)}`).join('L');
    lines += `<path d="M${pts}" fill="none" stroke="${col(r.p)}" stroke-width="${r.p === b.me ? 3.5 : 3}" stroke-linejoin="round" stroke-linecap="round"/><circle cx="${X(r.series.length - 1).toFixed(1)}" cy="${Y(r.series.at(-1)).toFixed(1)}" r="4.5" fill="${col(r.p)}" stroke="#fff" stroke-width="2"/>`;
  }
  for (const { r, y } of ends) lines += `<text x="${L + pw + 8}" y="${(y + 4).toFixed(1)}" class="ce" fill="${col(r.p)}">${r.series.at(-1)}</text>`;
  return `<svg class="rchart" viewBox="0 0 ${W} ${h}" aria-label="Holds climbed each day">${g}${lines}</svg>`;
}

// The numbers under a chart: holds this week (or days to the top, once done), best day, days in front.
function raceStats(b, race, col) {
  const rows = race.rows.filter((r) => r.series);
  if (!rows.length) return '';
  const done = rows.every((r) => r.summit != null);
  const head = `<tr><th></th><th>${done ? 'Days to top' : 'This week'}</th><th>Best day</th><th>Days in front</th></tr>`;
  const body = rows.map((r) => `<tr><td><i class="xdot" style="--c:${col(r.p)}"></i>${raceWho(b, r)}</td><td>${done ? r.summit - r.days[0] + 1 : `+${r.week}`}</td><td>${r.best}${r.bestDay != null && r.best ? `<span>${raceDay(r.bestDay)}</span>` : ''}</td><td>${r.lead}</td></tr>`).join('');
  return `<table class="rlaps xstats">${head}${body}</table>`;
}

// A finished (or quieter) Climb: everyone's bar, who summited first, and a small chart of how it went.
function raceCard(b, race, col) {
  const md = RACE_PRE[race.pre], total = race.total;
  const tops = race.rows.filter((r) => r.summit != null).sort((a, b2) => a.summit - b2.summit);
  const medal = (r) => { if (!r.top) return ''; const i = tops.findIndex((x) => x.summit === r.summit); return i < 0 ? '🏔️' : ['🥇', '🥈', '🥉'][i] || '🏔️'; };
  const rows = race.rows.map((r) => {
    const pct = Math.min(100, (r.n / total) * 100), re = r.pass > 1 ? ` · pass ${r.pass}: hold ${r.h}` : '';
    return `<div class="crace${r.p === b.me ? ' me' : ''}" style="--c:${col(r.p)}"><span class="rhead">${raceHead(r.fit)}</span>
      <div class="rmid"><b>${raceWho(b, r)}</b><span>${r.top ? `Summit${r.summit != null ? ` ${raceDay(r.summit)}` : ''} 🏔️` : `Hold ${r.n} of ${total}`}${re}</span><div class="cbarw"><i style="width:${pct.toFixed(1)}%"></i></div></div>
      <div class="fright"><b>${medal(r) || `${Math.round(pct)}%`}</b></div></div>`;
  }).join('');
  let line = '';
  if (tops.length >= 2) {
    const [a, c] = tops, d = c.summit - a.summit;
    line = d === 0 ? `${a.p === b.me || c.p === b.me ? 'You both' : 'Both'} reached the top on ${raceDay(a.summit)}! 🤝` : `${raceWho(b, a)} reached the top first, ${plural(d, 'day')} before ${c.p === b.me ? 'you' : esc(c.name)}.`;
  } else if (tops.length === 1) line = `${raceWho(b, tops[0])} reached the top on ${raceDay(tops[0].summit)}.`;
  const chart = raceChart(b, race, col, 150);
  return `<div class="rcard"><h4>${MODES[md].label.split(' ')[0]} ${MODES[md].climb}<span class="ctot">${total} holds</span></h4>
    ${rows || '<p class="rnone">Nobody\'s on this Climb yet.</p>'}
    ${line ? `<p class="rline">${line}</p>` : ''}
    ${chart ? `<div class="csub">How the race went</div>${chart}${raceStats(b, race, col)}` : ''}</div>`;
}

function renderRace() {
  const top = `<div class="bar"><button class="back">‹</button><h2>🧗 Climb race</h2><span class="ghost"></span></div>${famSwitch('race')}`;
  let body = '';
  const b = famBoard;
  if (!famIn()) body = famJoinCard(famDraft ?? '');
  else if (!b) body = `<div class="rcard"><p class="rnone">${famLoading || !famTried ? 'Fetching the family board… 🐾' : famError('net')}</p>${!famLoading && famTried ? '<button class="cta" id="f-retry">Try again</button>' : ''}</div>`;
  else {
    const col = raceColors(b), anim = raceAnim;
    raceAnim = false;
    const races = Object.fromEntries(RACE.map((pre) => [pre, raceFor(b.players, pre, todayISO())]));
    const xr = races.xc, xChart = raceChart(b, xr, col);
    body = raceHero(b, xr, col, anim)
      + (xChart ? `<div class="rcard"><h4>📈 The race so far</h4>${xChart}${raceStats(b, xr, col)}<small>Holds climbed by the end of each day. Days in front = days that ended with you strictly ahead. "At this pace" uses each climber's last 7 days.</small></div>` : '')
      + raceCard(b, races.hc, col) + raceCard(b, races.c, col);
    const waiting = b.players.filter((p) => !p.climbs).map((p) => esc(p.name));
    body += `<p class="ffoot">Updated ${famTime(famAt)}${famErr === 'net' ? ' · 📴 Offline' : ''}<br>Climb progress comes from each phone's own save, every hold since hold 1. The race is your first climb up; re-climbs show as a pass.${waiting.length ? `<br>Waiting for ${waiting.join(', ')}: their Climbs show up once their phone has v${VERSION}.` : ''}</p>`;
  }
  $('records').innerHTML = top + body;
  $('records').querySelector('.back').onclick = renderHome;
  wireSwitch();
  if ($('f-retry')) $('f-retry').onclick = () => { famTried = 0; renderRace(); };
  wireJoin(() => renderRace());
  show('records');
  if (famIn() && !famLoading && Date.now() - famTried > 30000) famLoad().then(() => { if (famView === 'race' && $('records').classList.contains('on')) renderRace(); });
}

// An invite link (…#join=CODE, maybe &api=URL) opened the app. On an iPhone or iPad in a Safari tab, the
// Home Screen app keeps separate saves, so offer to copy the invite instead of joining the Safari copy.
function famLinkCheck() {
  if (!/[#&]join=/.test(location.hash)) return;
  const inv = parseInvite(location.hash);
  try { history.replaceState(null, '', location.pathname + location.search); } catch {}
  if (inv) famInvite = inv;
}
const iosTab = () => (/iP(hone|od|ad)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)) && !(navigator.standalone === true || matchMedia('(display-mode: standalone)').matches);
function famInviteSheet() {
  const inv = famInvite;
  if (isKid()) switchPlayer('main'); // the board is for the grown-up player
  const link = `${location.origin}${location.pathname}#join=${encodeURIComponent(inv.code)}${inv.api ? `&api=${encodeURIComponent(inv.api)}` : ''}`;
  if (famIn()) {
    famInvite = null;
    sheet(`<h3>You're on the family board 👪</h3><p>This phone is already on it as <b>${esc(fam.name || nm())}</b>.</p><button class="cta" id="fi-open">Open the board</button><button class="cta alt" id="fi-no">OK</button>`);
    $('fi-open').onclick = () => { closeSheet(); famView = 'fam'; renderRecords(); };
    $('fi-no').onclick = closeSheet;
    return;
  }
  if (iosTab()) {
    sheet(`<h3>Play from your Home Screen? 📱</h3><p>On iPhone and iPad, Corgidoku on the Home Screen keeps its own saves, separate from Safari.</p>
      <p>If that's where you play: copy the invite, open Corgidoku from your Home Screen, then go to <b>🏆 Records → 👪 Family</b> and paste it.</p>
      <button class="cta" id="fi-copy">📋 Copy invite</button><button class="cta alt" id="fi-here">I play here in Safari</button>`);
    $('fi-copy').onclick = async () => { try { await navigator.clipboard.writeText(link); $('fi-copy').textContent = 'Copied ✓'; } catch { $('fi-copy').outerHTML = `<textarea class="code" readonly>${esc(link)}</textarea>`; } };
    $('fi-here').onclick = () => famJoinSheet(inv);
    return;
  }
  famJoinSheet(inv);
}
function famJoinSheet(inv, err = '') {
  sheet(`<h3>Join the family board 👪</h3><p>Race the family on today's daily, fastest times, clean streaks and pace.</p>
    <label class="flab">Your name on the board<input class="name" id="fj-name" maxlength="${NAME_MAX}" autocomplete="off" value="${esc(boardName(nm()))}"></label>
    ${err ? `<p class="bad">${esc(err)}</p>` : ''}<button class="cta" id="fj-go">Join 🐾</button><button class="cta alt" id="fj-no">Not now</button>
    <p class="wksmall">Your game stays on this phone. The board gets your solve times, mistakes and Sniffs, and your outfit.</p>`);
  $('fj-no').onclick = () => { famInvite = null; closeSheet(); };
  $('fj-go').onclick = async () => {
    $('fj-go').disabled = true; $('fj-go').textContent = 'Joining…';
    const r = await famJoin(`#join=${encodeURIComponent(inv.code)}${inv.api ? `&api=${encodeURIComponent(inv.api)}` : ''}`, $('fj-name').value);
    if (!r.ok) return famJoinSheet(inv, famError(r.error, r.name));
    famInvite = null; closeSheet(); famView = 'fam'; renderRecords();
  };
}

// ---------- the climb ----------
function renderClimb() {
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

// ---------- play ----------
let G = null; // current game
let tick = null;

// Every level opens on No corgi, whichever paw was picked last.
function plumPaws() {
  db.settings.pawColor = 0; save();
  pickHalf($('swatches'), 0);
}
function play(pid, opts = {}) {
  // Wild Week: grown-ups only, during the week, on or after its day, and in tier order.
  const [wpre, wkey] = pid.split(':');
  if (kindOf(wpre) === 'w') {
    const t = wildTier(wpre);
    if (!t || isKid() || !wildSet(wkey, t.id) || !wildOpen(db, wkey, t.id, todayISO())) return wildLockedSheet(wkey, t);
  }
  // Zoomies Week: grown-ups only; start today's or (v1.70) catch up on an earlier day's after the start sheet,
  // resume a started one, all until the grace runs out (3 am Dec 26) or the week is over.
  if (kindOf(wpre) === 'z' && opts.replay) { if (!canReplay(pid)) return renderReplay(); }
  else if (kindOf(wpre) === 'z') {
    const m = zoomMode(wpre), st = m && !isKid() && zoomRun(wkey, m.id) ? zoomState(db, pid, nowLocal()) : 'none';
    if (st === 'done') return zoomDoneSheet(pid);
    if (zoomEnded()) return zoomLockedSheet(pid, st);
    if ((st === 'open' || st === 'catch') && !opts.go) return zoomStartSheet(pid);
    if (!['open', 'catch', 'resume'].includes(st)) return zoomLockedSheet(pid, st);
  }
  db.settings.pawColor = 0; save();
  pounceEnd();
  const P = load(pid);
  // A replay of a Zoomies run, or of one of its laps (v1.74): its own saved progress (db.zrep), never the race's.
  const rp = opts.replay ? { key: replayKey(pid, opts.only ?? null), only: opts.only ?? null } : null;
  if (rp && rp.only != null) { P.laps = [P.laps[rp.only]]; P.n = P.laps[0].n; }
  let saved = rp ? (opts.fresh ? null : replayCur(db, rp.key)) : prog(pid);
  // A bonus yard's board can change when the pool grows (laps start later), so drop progress from another board.
  if (P.kind === 'b' && saved?.bk && saved.bk !== P.r) saved = null;
  G = {
    ...P,
    cells: saved?.cells ? [...saved.cells].map((v) => Math.min(Number(v), MAYBE)) : new Array(P.n * P.n).fill(EMPTY),
    treats: saved?.treats ?? 3,
    elapsed: saved?.ze != null ? saved.ze / 10 : saved?.elapsed ?? 0, // Zoomies runs keep tenths (ze)
    solved: !!saved?.solved,
    best: saved?.best,
    mistakes: saved?.mistakes ?? 0,
    hints: saved?.hints ?? 0,
    // Solve-log counters (v1.53, stats.js): never reset by Start over or Snack break. lg = this solve is
    // logged. ps = progress from before v1.53, so the counters missed the moves made before the update.
    ct: newCounts(saved?.ct),
    lg: saved?.lg ? 1 : 0,
    // The Pounce (v1.76): po = every pounce so far, pch = let go early, pwa = had them all marked, pof = [confirmed
    // marks, game clock] when the offer on screen first came up. pn = what's going on right now (never saved).
    po: Array.isArray(saved?.po) ? saved.po : [], pch: saved?.pch | 0, pwa: saved?.pwa ? 1 : 0, pof: Array.isArray(saved?.pof) ? saved.pof : null, pn: {},
    ps: saved?.ps || (saved && !saved.ct && !saved.lg && !saved.solved && (saved.elapsed > 0 || /[^0]/.test(String(saved.cells || '')))) ? 1 : 0,
    rating: saved?.rating,
    solvedAt: saved?.solvedAt,
    // The last Sniff: { k: step key, a: answer paid }. Before v1.28 it was { k, s, f }: f was a free
    // peek (answer not paid); otherwise the whole step was paid.
    sn: saved?.sn ? ('a' in saved.sn ? saved.sn : { k: saved.sn.k, a: !saved.sn.f }) : null,
    pal: yardPerm(pid, P.n), // yard letter -> color index
    picb: PICS[pid] || null, // a picture board (pictures.js): its own colors, yard names and lines
    history: [],
    // Wild Week: the maps, the one on screen, seconds until the next swap, paused, taps locked until.
    wild: P.kind === 'w' ? { tier: P.tier, maps: P.maps, cur: Math.min(saved?.wm ?? 0, P.maps.length - 1), left: saved?.wl > 0 ? saved.wl : SWAP, paused: false, lockUntil: 0,
      // Map flips (v1.33), counted until the first solve. A puzzle started before v1.33 carries an
      // estimate from its clock (fe), so the share card shows it with ≈.
      flips: saved?.fl ?? (saved && !saved.best && saved.elapsed > 0 ? Math.floor(saved.elapsed / SWAP) : 0),
      fe: saved?.fl != null ? !!saved.fe : !!(saved && !saved.best && saved.elapsed > 0) } : null,
    zoom: P.kind === 'z' ? zoomInit(P, saved, opts, rp) : null,
  };
  if (G.wild) G.reg = G.wild.maps[G.wild.cur];
  // A picture board can take the place of a smaller board someone had already started: begin it empty.
  if (G.picb && G.cells.length !== G.n * G.n) G.cells = new Array(G.n * G.n).fill(EMPTY);
  if (G.zoom) { zoomBoardNow(); if (G.cells.length !== G.n * G.n) G.cells = new Array(G.n * G.n).fill(EMPTY); if (!saved) persist(); }
  if (G.solved) { G.cells = G.cells.map((v, i) => (G.sol[Math.floor(i / G.n)] === i % G.n ? CORGI : v === CORGI ? EMPTY : v)); }
  const title = rp ? `↺ ${zmName(P.md)} ${rp.only == null ? 'replay' : `lap ${rp.only + 1}`} · ${dayShort(P.key)}` : P.kind === 'z' ? `🏁 ${zmName(P.md)} run · ${dayShort(P.key)}` : P.kind === 'w' ? `Wild ${wildTier(P.tier).name} · ${dayShort(P.key)}` : P.kind === 'd' ? (P.key === todayISO() ? "Today's puzzle" : pretty(P.key)) : P.kind === 'b' ? `Bonus yard ${P.key}` : `Hold ${P.key}`;
  const W = G.wild, Z = G.zoom;
  $('play').classList.toggle('pstill', !pawMotionOn());
  $('play').classList.toggle('zrun', !!Z);
  $('play').innerHTML = `
    <div class="bar"><button class="back">‹</button><h2>${title}</h2>${Z && !rp ? '<span class="ghost"></span>' : '<button class="back" id="restart" title="Start over">↺</button>'}</div>
    <div class="meta">${Z ? '<div class="zlaps" id="zlaps"></div>' : '<div class="treats" id="treats"></div>'}<div id="clock"></div></div>
    ${W ? `<div class="wtop"><div class="wchips${W.maps.length > 3 ? ' four' : ''}" id="wchips"></div><div class="wtimer" id="wtimer"><div class="wbar"><i id="wbar"></i></div><b id="wleft"></b></div></div>` : ''}
    ${frameWrap(wornFrame(), `<div class="board${W ? ' wild' : ''}${G.picb ? ' pic' : ''}" id="board" style="--n:${G.n}"></div>${W ? '<div class="wcover" id="wcover"><div>⏸️ Paused<small>The board hides while you rest, so no free peeks.</small></div></div>' : ''}${Z ? '<div class="zbal" id="zbal" hidden></div>' : ''}`, { id: 'bframe' })}
    ${pawSwitch({ looks: db.paws, edges: db.pawEdge, sel: db.settings.pawColor || 0, head: cheddarHead(headLook()) })}
    <div class="bubble talk"><p id="msg"></p></div>
    <div class="tools">
      <button class="tool" id="undo"><span class="e">↩️</span>Undo</button>
      ${W ? `<button class="tool" id="wpause">${G.solved ? SHARE_BTN : PAUSE_BTN}</button>` : Z ? '<button class="tool" id="zinfo"><span class="e">🏁</span><span class="lbl">Rules</span></button>' : `<button class="tool" id="hint"><span class="e">${sniffIcon()}</span><span class="lbl" id="hintlbl">Sniff</span></button>`}
      <button class="tool" id="clearpaws"><span class="e">🧽</span>Clear paws</button>
    </div>`;
  $('play').querySelector('.back').onclick = () => { stopWild(); stopClock(); P.kind === 'c' ? renderClimb() : P.kind === 'w' ? renderWild() : rp ? renderReplay() : P.kind === 'z' ? renderZoom() : renderHome(); };
  if (rp) $('restart').onclick = () => confirmSheet('Start this replay over?', 'The board and the clock start again. Your race-day time stays as it is.', () => { stopClock(); play(pid, { ...opts, fresh: true }); });
  else if ($('restart')) $('restart').onclick = () => confirmSheet('Start this puzzle over?', `Your corgis and paw marks will be cleared${W ? ', and it starts again on map A' : ''}.`, () => { snapshot(); G.cells.fill(EMPTY); G.treats = 3; G.solved = false; wildReset(); persist(); plumPaws(); drawBoard(); drawTreats(); say(''); startClock(); startWild(); });
  $('undo').onclick = undo;
  // Tapping Cheddar or his bubble also puts a Sniff clue away.
  $('play').querySelector('.bubble').onclick = $('play').querySelector('.pched').onclick = () => { if (sniffShown()) dismissSniff(); };
  if (pounceBoard(pid)) pounceInput();
  // Tap a paw to mark with it; double-tap it to clear its marks.
  let lastSw = { k: -1, t: 0 };
  document.querySelectorAll('#swatches .sw').forEach((b) => (b.onclick = () => {
    const k = Number(b.dataset.k), now = performance.now();
    db.settings.pawColor = k; save();
    pickHalf($('swatches'), k);
    if (lastSw.k === k && now - lastSw.t < tapWindow() && !G.solved) {
      lastSw = { k: -1, t: 0 };
      const val = k ? MAYBE : PAW;
      if (!G.cells.includes(val)) return say(`There aren't any ${PAW_NAMES[k]} paws to clear.`);
      snapshot();
      const was = G.cells;
      G.cells = G.cells.map((v) => (v === val ? EMPTY : v));
      pawDiff(G.ct, was, G.cells, G.sol, G.n, { adds: false }); G.recent = {};
      persist(); drawBoard();
      say(`Cleared the ${PAW_NAMES[k]} paws. Undo brings them back.`);
      return;
    }
    lastSw = { k, t: now };
  }));
  if ($('hint')) $('hint').onclick = hint;
  if ($('wpause')) $('wpause').onclick = () => (G.solved ? shareWin(G.wild.tier, G.key) : setWildPause(!G.wild.paused));
  if ($('zinfo')) $('zinfo').onclick = zoomRules;
  $('clearpaws').onclick = () => { if (zLock()) return; snapshot(); const was = G.cells; G.cells = G.cells.map((v) => (v === CORGI || v === NOPE ? v : EMPTY)); pawDiff(G.ct, was, G.cells, G.sol, G.n, { adds: false }); G.recent = {}; persist(); drawBoard(); };
  buildBoard();
  drawTreats();
  say(G.solved ? `You solved this one in ${clock(G.best)}! 🎉` : W ? `${W.maps.length} yard maps take turns every ${SWAP} seconds. Your paws and corgis stay put!`
    : Z ? (Z.wait > 0 ? '💥 Spin-out! The board turned. Hang on…' : Z.bw > 0 ? '🎒 Ballast first: look, but no taps yet.' : lapGo()) : greeting());
  show('play');
  if (Z) { drawLaps(); drawBallast(); }
  if (!G.solved) startClock(); else drawClock();
  if (W) { drawChips(); drawWildTimer(); if (!G.solved) startWild(); }
  twinkle();
  if (Z) return;
  if (!db.seenHelp) help(pid);
  // v1.72: the two-paws lesson is offered once, before any trick.
  else if (!G.solved && P.kind !== 'w') { const id = pawsOffer() ? 'paws' : trickOffer(P.lv); if (id != null) trickCard(id); }
}

// ---------- Cheddar's tricks: the pop-up card and the Sniff link (tricks.js has the lessons) ----------
// A puzzle that needs a trick the player hasn't done or seen: Cheddar offers it in his bubble. It never
// blocks play: starting on the board counts as "Not now", which waits about a week for that trick.
const fromPuzzle = (pid) => ({ back: () => play(pid), backLabel: 'Play my puzzle' });
function trickCard(id) {
  const bub = $('play').querySelector('.bubble'), pid = G.pid;
  bub.classList.add('offer');
  bub.insertAdjacentHTML('beforeend', `<div class="lcard" id="lcard"><p>${id === 'paws' ? pawsOfferText() : offerText(id)}</p>
    <div><button class="lc-go" id="lc-go">${id === 'paws' ? 'Show me' : 'Learn it'}</button><button class="lc-no" id="lc-no">Not now</button></div></div>`);
  $('lc-go').onclick = () => { hideTrickCard(false); stopClock(); id === 'paws' ? openPaws(fromPuzzle(pid)) : openLesson(id, { start: 'intro', ...fromPuzzle(pid) }); };
  $('lc-no').onclick = () => hideTrickCard(true, id);
  G.offer = id;
}
function hideTrickCard(snooze, id = G?.offer) {
  if (!$('lcard')) return;
  $('lcard').remove();
  $('play').querySelector('.bubble')?.classList.remove('offer');
  pounceShow();
  if (snooze && id != null) id === 'paws' ? pawsAsked() : snoozeTrick(id);
  if (G) G.offer = null;
}
// Sniff named a trick the player hasn't finished: a link to its lesson under Cheddar's bubble.
function sniffLink(st) {
  $('snlink')?.remove();
  if (!(st.level >= 1 && st.level <= 6) || trickDone(st.level)) return;
  const pid = G.pid;
  $('play').querySelector('.bubble').insertAdjacentHTML('afterend', `<button class="snlink" id="snlink">${isKid() ? `Learn the ${linkName(st.level)} trick →` : `Learn this trick: ${linkName(st.level)} →`}</button>`);
  $('snlink').onclick = () => { stopClock(); persist(); openLesson(st.level, { start: 'auto', ...fromPuzzle(pid) }); };
}

function greeting() {
  if (isKid()) {
    const kid = [`Hi ${nm()}! Tap two times fast to put a corgi down.`, 'One corgi in every row, every column and every color!', 'Corgis don\'t like to touch, not even corners!', 'Cheddar believes in you! 🧡'];
    return kid[Math.floor(Math.random() * kid.length)];
  }
  const lines = ['Find a cozy spot for every corgi!', 'One corgi per row, column and yard. No touching!', 'Tap to mark No corgi, double-tap for a corgi.', 'Cheddar believes in you! 🧡'];
  return lines[Math.floor(Math.random() * lines.length)];
}

function buildBoard() {
  const { n } = G;
  const b = $('board');
  b.innerHTML = '';
  for (let i = 0; i < n * n; i++) {
    const d = document.createElement('div');
    d.className = 'cell';
    d.dataset.i = i;
    b.appendChild(d);
  }
  paintYards();
  attachInput(b);
  drawBoard();
}
// Yard colors and yard borders for the map on screen (a Wild swap repaints only these, so the
// corgis and paws on the cells stay as they are).
function paintYards() {
  const { n, reg, picb } = G, cells = $('board').children;
  for (let i = 0; i < n * n; i++) {
    const r = Math.floor(i / n), c = i % n, k = reg[i], d = cells[i];
    if (picb) { // sides between yards: strong (pe-*) where the picture is, thin (b*) between two background yards
      for (const [s, on, j] of [['t', r > 0, i - n], ['b', r < n - 1, i + n], ['l', c > 0, i - 1], ['r', c < n - 1, i + 1]]) {
        const edge = on && reg[j] !== k, strong = edge && (k < picb.pic || reg[j] < picb.pic);
        d.classList.toggle(`pe-${s}`, strong); d.classList.toggle(`b${s}`, edge && !strong);
      }
      d.style.background = picb.col[k];
      continue;
    }
    d.classList.toggle('bt', r === 0 || reg[i - n] !== k);
    d.classList.toggle('bb', r === n - 1 || reg[i + n] !== k);
    d.classList.toggle('bl', c === 0 || reg[i - 1] !== k);
    d.classList.toggle('br', c === n - 1 || reg[i + 1] !== k);
    d.style.background = YARD_COLORS[G.pal[k]];
  }
}

// The outline a slot's paw gets on cell i: the player's own, else white on a picture board's dark yards.
const edgeAt = (k, i) => db.pawEdge[k] || (G.picb?.dark.includes(G.reg[i]) ? 'white' : null);
// A paw mark in the look of its slot, with the board's motion pattern as its delay.
function slotPaw(k, i, n) {
  const look = db.paws[k], anim = PAWS[look]?.anim;
  return pawSvg(look, { edge: edgeAt(k, i), pd: anim ? motionDelay(db.pawMotion, Math.floor(i / n), i % n, n) : 0 });
}
function drawBoard() {
  clearSniff();
  sniffButton();
  const cells = $('board').children;
  let fresh = false;
  for (let i = 0; i < cells.length; i++) {
    const v = G.cells[i], el = cells[i];
    const want = v === CORGI ? 'c' : isPaw(v) ? `p${v}${db.paws[slotOf(v)]}${edgeAt(slotOf(v), i) || ''}` : v === AUTO ? `a${db.paws[0]}${edgeAt(0, i) || ''}` : v === NOPE ? 'n' : '';
    if (el.dataset.v === want) continue;
    el.dataset.v = want;
    el.classList.toggle('nope', v === NOPE);
    el.innerHTML = v === CORGI ? boardHead() : v === NOPE ? paw(false) : isPaw(v) ? slotPaw(slotOf(v), i, G.n) : v === AUTO ? shadowSvg(db.paws[0], edgeAt(0, i)) : '';
    if (isPaw(v) && PAWS[db.paws[slotOf(v)]]?.anim) fresh = true;
  }
  if (fresh) syncPaws($('play'));
  pounceShow();
}
// Animated paws all beat on one shared clock: every paw animation starts at time 0 of the page's
// timeline, and the motion pattern's per-cell delay (--pd) does the rest. Run after new paws appear,
// and when a sheet closes or the app comes back (paused animations resume out of step).
function syncPaws(root) {
  if (!root?.getAnimations || document.hidden || document.body.classList.contains('sheeted')) return;
  try { for (const a of root.getAnimations({ subtree: true })) if (a.startTime !== 0 && a.effect?.target?.closest?.('.pw')) a.startTime = 0; } catch {}
}

function drawTreats(justLost = false, left = G.treats) {
  if (G.zoom) return drawLaps(); // a run has one treat: a wrong corgi is a spin-out
  $('treats').innerHTML = db.settings.relaxed ? '<span>🌈 Relaxed</span>' : [0, 1, 2].map((i) => treat(i < left)).join('');
  if (justLost) $('treats').children[left]?.classList.add('lost');
}

function drawClock() { $('clock').textContent = db.settings.timer || G.zoom ? '⏱ ' + clock(G.solved ? G.best : G.elapsed) : ''; } // a race always shows its clock
function startClock() {
  stopClock();
  let last = performance.now();
  if (G.zoom) {
    // Zoomies: ticks every 0.1 s (spin-outs, ballast and lap changes run on the game clock), saves every 5 s.
    let saved5 = Math.floor(G.elapsed / 5);
    tick = setInterval(() => {
      const now = performance.now(), dt = (now - last) / 1000;
      last = now;
      if (!G?.zoom || G.solved || G.zoom.closed) return;
      if (!document.hidden) zoomTick(dt);
      drawClock();
      if (Math.floor(G.elapsed / 5) !== saved5) { saved5 = Math.floor(G.elapsed / 5); persist(); }
    }, 100);
    return drawClock();
  }
  tick = setInterval(() => {
    const now = performance.now();
    if (!document.hidden && !G.wild?.paused) G.elapsed += (now - last) / 1000;
    last = now;
    drawClock();
    if (Math.round(G.elapsed) % 5 === 0) persist();
  }, 500);
  drawClock();
}
function stopClock() { if (tick) clearInterval(tick); tick = null; if (G && !G.solved && !G.zoom?.closed) persist(); }

// ---------- Wild Week play: maps take turns ----------
// Every SWAP seconds the yard map under the shared marks changes: a quick flip of the board (the new
// map is painted at the halfway point) and a short buzz. Taps and Undo are ignored from 0.3 s before
// to 0.3 s after a swap. The swap timer stops while paused, while a sheet is open and in the background.
let wloop = null;
const wLock = () => !!G?.wild && !G.solved && (G.wild.paused || performance.now() < G.wild.lockUntil || G.wild.left < 0.3);
function stopWild() { if (wloop) clearInterval(wloop); wloop = null; }
function startWild() {
  stopWild();
  if (!G?.wild || G.solved) return;
  let last = performance.now();
  wloop = setInterval(() => {
    const now = performance.now(), dt = Math.min(1, (now - last) / 1000);
    last = now;
    const W = G?.wild;
    if (!W || G.solved || !$('play').classList.contains('on')) return stopWild();
    if (wildOver(todayISO())) { stopWild(); stopClock(); return wildEndedSheet(); }
    if (!W.paused && !document.hidden && !document.body.classList.contains('sheeted')) {
      W.left -= dt;
      if (W.left <= 0) wildSwap();
    }
    drawWildTimer();
  }, 100);
}
function wildSwap() {
  const W = G.wild;
  W.cur = (W.cur + 1) % W.maps.length;
  W.left = SWAP;
  if (G.best == null) W.flips++; // Start over and Snack break don't reset it (the clock doesn't either)
  W.lockUntil = performance.now() + 300;
  persist();
  const paintNow = () => { if (!G?.wild) return; G.reg = W.maps[W.cur]; paintYards(); drawChips(); };
  const b = $('board');
  if (reduceMotion()) paintNow();
  else { b.classList.remove('flip'); void b.offsetWidth; b.classList.add('flip'); setTimeout(paintNow, 180); }
  if (navigator.vibrate) navigator.vibrate(25);
}
// Back to map A with a full timer (Start over, Snack break).
function wildReset() {
  const W = G?.wild;
  if (!W) return;
  W.cur = 0; W.left = SWAP; W.paused = false; W.lockUntil = 0;
  G.reg = W.maps[0];
  paintYards(); drawChips(); setWildPause(false);
}
// Map chips: "Map A", "Map B", "Map C" (Extreme: just A B C D), the one on screen ringed in its color.
function drawChips() {
  const W = G?.wild, el = $('wchips');
  if (!W || !el) return;
  const four = W.maps.length > 3;
  el.innerHTML = W.maps.map((_, k) => `<span class="wchip${k === W.cur ? ' on' : ''}" style="--c:${WCHIP[k]}"><i></i>${four ? '' : 'Map '}${'ABCD'[k]}</span>`).join('');
  el.setAttribute('aria-label', `Map ${'ABCD'[W.cur]} of ${W.maps.length}`);
}
// The rainbow bar drains over SWAP seconds; the last 3 seconds turn pink and pulse, and the board glows.
function drawWildTimer() {
  const W = G?.wild, bar = $('wbar');
  if (!W || !bar) return;
  const live = !G.solved;
  const soon = live && !W.paused && W.left <= 3;
  bar.style.transform = `scaleX(${live ? Math.max(0, W.left / SWAP) : 0})`;
  $('wleft').textContent = G.solved ? 'Solved' : W.paused ? 'Paused' : `${Math.max(0, Math.ceil(W.left))}s`;
  $('wtimer').classList.toggle('soon', soon);
  $('wtimer').classList.toggle('off', !live || W.paused);
  $('bframe')?.classList.toggle('wsoon', soon);
}
// Pause covers the board (no studying a map for free) and stops the clock and the swap timer.
function setWildPause(p) {
  const W = G?.wild;
  if (!W || (G.solved && p)) return;
  W.paused = p;
  $('wcover')?.classList.toggle('on', p);
  const b = $('wpause');
  if (b) b.innerHTML = p ? '<span class="e">▶️</span><span class="lbl">Resume</span>' : PAUSE_BTN;
  drawWildTimer();
  if (p) persist();
}
// A Wild puzzle that can't be played (yet): why not.
function wildLockedSheet(date, t) {
  const today = todayISO();
  let title = 'Not yet!', body;
  if (!t || isKid() || !WDATA || !wildSet(date, t?.id)) { title = 'Wild Week'; body = 'This puzzle isn\'t here.'; }
  else if (wildOver(today)) { title = 'Wild Week is over'; body = `It ended ${WILD.ends}. Thanks for playing!`; }
  else if (!wildOn(today) || date > today) body = `This one opens on ${pretty(date)}.`;
  else { const lower = WILD_TIERS[WILD_TIERS.indexOf(t) - 1]; body = `Beat ${dayShort(date)}'s Wild ${lower.name} first, then Wild ${t.name} opens.`; }
  sheet(`<h3>${title}</h3><p>${body}</p><button class="cta" id="okw">OK</button>`);
  $('okw').onclick = () => { closeSheet(); if (wildOver(today) || !showWild()) renderHome(); };
}
// The deadline passed while a Wild puzzle was open.
function wildEndedSheet() {
  persist();
  sheet(`<div style="width:110px;margin:0 auto">${cheddarLoaf(dressed())}</div><h3>Wild Week is over</h3>
    <p>It ended ${WILD.ends}. Shades you earned are yours forever. Thanks for playing!</p><button class="cta" id="okwe">Home</button>`);
  $('okwe').onclick = () => { closeSheet(); renderHome(); };
}

// ---------- Zoomies Week play: laps, spin-outs, ballast ----------
// G.zoom = { md, laps, lap, splits (cumulative tenths at each lap's end), sh (spin-outs), turn (quarter turns
// from the lap's own board), shift (yard letters shifted), bal (ballast tenths for the run), bw (seconds of
// this lap's ballast fade still to go), wait (seconds of spin-out still to go), stage, gap (seconds of the
// between-laps pause still to go), anim }. All of it but stage, gap and anim is saved in progress, so a
// reload keeps the turned board, the lap and the time.
function zoomInit(P, saved, opts, rp = null) {
  const Z = { md: P.md, laps: P.laps, lap: Math.min(saved?.zl ?? 0, 2), splits: Array.isArray(saved?.zsp) ? [...saved.zsp] : [], sh: saved?.zsh ?? 0,
    turn: saved?.zt ?? 0, shift: saved?.zf ?? 0, bal: saved ? saved.zb | 0 : Math.max(0, opts.bal | 0), wait: Math.max(0, saved?.zw || 0), gap: 0, anim: false,
    started: saved?.zst || new Date().toISOString(),
    // A catch-up (v1.70, saved as zlt): started after its own day (or finished after its 3 am, set by logWin).
    late: saved ? !!saved.zlt : P.key < todayISO(),
    rep: rp }; // a replay (v1.74): { key, only }, only = the one lap being raced again (0-2), or null for all three
  if (rp) { Z.bal = 0; Z.late = false; }
  Z.stage = Z.wait > 0 ? 2 : 3; // a spin-out caught by a reload: the board is already turned, just wait it out
  Z.bw = saved?.zbw != null ? Math.max(0, saved.zbw) : lapShare(Z.bal, Z.lap);
  return Z;
}
// The board for the lap as it stands: the lap's board turned (transformBoard t = 1-3 are the quarter turns),
// its yard letters shifted, and colors reshuffled by yardPerm seeded with the pid, the lap and the spin-outs.
function zoomBoardNow() {
  const Z = G.zoom, b = Z.laps[Z.lap], t = Z.turn || Z.shift ? transformBoard(b, Z.turn, Z.shift) : b;
  G.n = t.n; G.r = t.r; G.reg = decodeRegions(t.r); G.sol = decodeSolution(t.s);
  G.pal = yardPerm(`${G.pid}:${lapAt(Z.lap)}:${Z.sh}`, t.n); // (a one-lap replay keeps that lap's own colors)
}
// Which lap of the run this is (0-2): a one-lap replay has just the one. And what Cheddar says as it starts: a replay
// also gives the time to beat, my own from race day.
const lapAt = (k) => k + (G?.zoom?.rep?.only ?? 0);
function lapGo() {
  const Z = G.zoom, k = lapAt(Z.lap), was = Z.rep && firstRun(prog(G.pid))?.sp[k];
  return `${Z.rep?.only != null ? `Lap ${k + 1}, on its own` : `Lap ${k + 1} of 3`}.${was ? ` Race day: ${tclock(was)}.` : ''} Go! 🏁`;
}
// Taps, Undo and Clear paws are ignored during a spin-out, a ballast fade-in and the change of laps.
const zLock = () => !!G?.zoom && !G.solved && (G.zoom.wait > 0 || G.zoom.bw > 0 || G.zoom.gap > 0 || G.zoom.anim || G.zoom.closed);
// One clock tick of a run (the clock is stopped in the background, as in normal play).
function zoomTick(dt) {
  const Z = G.zoom;
  if (Z.gap > 0) { Z.gap -= dt; if (Z.gap <= 0) { Z.gap = 0; zoomSlideIn(); } return; } // the clock waits between laps
  G.elapsed += dt;
  if (Z.wait > 0) {
    Z.wait = Math.max(0, Z.wait - dt);
    const e = SPIN_T - Z.wait;
    if (Z.stage === 0 && e >= SPIN.flash) { Z.stage = 1; spinFly(); }
    if (Z.stage === 1 && e >= SPIN.flash + SPIN.fly) { Z.stage = 2; spinTurn(); }
    if (Z.wait <= 0 && Z.stage < 3) { Z.stage = 3; spinDone(); }
  } else if (Z.bw > 0) {
    Z.bw = Math.max(0, Z.bw - dt);
    drawBallast();
    if (Z.bw <= 0) { persist(); say(lapGo()); }
  }
  if (!Z.rep && nowLocal() >= zoomClose()) zoomClosed(); // v1.70: the end of the grace (it was 3 am after the run's day)
}
// The lap pills (✓ 2:41.2 for laps done, the current one ringed) and the spin-out count.
function drawLaps() {
  const Z = G?.zoom, el = $('zlaps');
  if (!Z || !el) return;
  el.innerHTML = Z.laps.map((b, k) => {
    const done = k < Z.splits.length, cur = k === Z.lap && !done;
    return `<span class="zlap${done ? ' done' : cur ? ' cur' : ''}">${done ? `✓ ${tclock(Z.splits[k] - (Z.splits[k - 1] || 0))}` : `${lapAt(k) + 1} · ${b.n}×${b.n}`}</span>`;
  }).join('') + `<span class="zsh${Z.sh ? ' hit' : ''}" aria-label="${Z.sh} spin-outs">${Z.sh ? `💥${Z.sh}` : '✨'}</span>`;
}
// Ballast: the lap's board fades in over its share while the clock runs; a countdown sits on the board.
function drawBallast() {
  const Z = G?.zoom, b = $('board'), chip = $('zbal');
  if (!Z || !b) return;
  const share = lapShare(Z.bal, Z.lap), on = Z.bw > 0 && share > 0 && !G.solved;
  b.style.opacity = on ? String(0.12 + 0.88 * (1 - Z.bw / share)) : '';
  if (chip) { chip.hidden = !on; if (on) chip.innerHTML = `🎒 Ballast <b>${clock(Math.ceil(Z.bw - 0.01))}</b><small>Look, but no taps yet</small>`; }
}
function zoomRules() {
  sheet(`<h3>🏁 Zoomies run</h3><ol>
      <li>3 boards (laps) on one clock. The clock waits a moment between laps.</li>
      <li>A wrong corgi <b>spins the board out</b>: everything flies off, the board turns and its colors change, and that lap starts again. The clock keeps going.</li>
      <li>No Sniff and no Start over. Undo and Auto paws work as usual.</li>
      <li>${G?.zoom?.rep ? 'This is a replay, just for fun: no coins, and the race results stay as they are.' : 'Times stay hidden until you finish. Results and coins come at 3 am; a catch-up\'s as soon as it\'s on the family board.'}</li></ol>
    <p>The clock keeps running while this is open.</p><button class="cta" id="zr-ok2">Back to the race</button>`);
  $('zr-ok2').onclick = closeSheet;
}
// A wrong corgi: one treat, so it's a spin-out. The run moves to the turned board at once (and saves it);
// the screen catches up over SPIN_T seconds of game clock: the red flash, the shake while everything flies
// off, then the turn. Earlier laps stay done.
function zoomSpinOut(i, why) {
  const Z = G.zoom, n = G.n, el = $('board').children[i];
  why = why.replace(' Cheddar marked it with a red paw.', '');
  Z.sh++;
  Z.dk = 1 + Math.floor(Math.random() * 3); // a quarter, half or three-quarter turn
  Z.turn = (Z.turn + Z.dk) % 4;
  Z.shift = 1 + Math.floor(Math.random() * (n - 1));
  Z.wait = SPIN_T; Z.stage = 0;
  G.cells = new Array(n * n).fill(EMPTY); G.history = []; G.recent = {};
  zoomBoardNow();
  persist();
  el.dataset.v = 'c'; el.innerHTML = boardHead();
  el.classList.remove('wrong'); void el.offsetWidth; el.classList.add('wrong');
  if (navigator.vibrate) navigator.vibrate([60, 40, 120]);
  say(`💥 Spin-out! ${why}`, true);
  drawLaps();
}
function spinFly() {
  const board = $('board'), fr = $('bframe');
  if (!board) return;
  board.querySelector('.wrong')?.classList.remove('wrong');
  if (!$('zbang')) fr?.insertAdjacentHTML('beforeend', '<div class="zsplit zbang" id="zbang"><b>💥 Spin-out!</b><small>Hold on…</small></div>');
  if (reduceMotion()) { [...board.children].forEach(emptyCell); board.classList.add('zdim'); return; }
  fr?.classList.add('zshake');
  flyOff(board);
}
// Everything on the board flies off the screen, each piece within `late` seconds (a spin-out, and a missed Pounce).
const emptyCell = (c) => { c.innerHTML = ''; c.dataset.v = ''; c.classList.remove('nope', 'glow', 'pred'); };
function flyOff(board, late = 1.5) {
  const R = board.getBoundingClientRect(), cx = R.left + R.width / 2, cy = R.top + R.height / 2;
  const layer = document.createElement('div');
  layer.className = 'zfly';
  for (const c of board.children) {
    if (!c.innerHTML) continue;
    const r = c.getBoundingClientRect(), a = Math.atan2(r.top + r.height / 2 - cy, r.left + r.width / 2 - cx) + (Math.random() - 0.5) * 1.4, d = 380 + Math.random() * 320;
    const f = document.createElement('div');
    f.className = `zf${c.classList.contains('nope') ? ' nope' : ''}`;
    f.innerHTML = c.innerHTML;
    f.style.cssText = `left:${r.left}px;top:${r.top}px;width:${r.width}px;height:${r.height}px;--dx:${(Math.cos(a) * d).toFixed(0)}px;--dy:${(Math.sin(a) * d - 140).toFixed(0)}px;--r:${(Math.random() > 0.5 ? 1 : -1) * (360 + Math.random() * 540)}deg;--t:${(0.9 + Math.random() * 0.5).toFixed(2)}s;animation-delay:${(Math.random() * late).toFixed(2)}s`;
    layer.appendChild(f);
    emptyCell(c);
  }
  document.body.appendChild(layer);
  setTimeout(() => layer.remove(), 3600);
}
function spinTurn() {
  const b = $('board'), Z = G.zoom;
  $('bframe')?.classList.remove('zshake');
  if (!b || reduceMotion()) return;
  b.style.transition = `transform ${SPIN.turn}s cubic-bezier(.5,0,.3,1)`;
  b.style.transform = `rotate(${(Z.dk || 1) * 90}deg) scale(.9)`;
}
function spinDone() {
  const b = $('board'), Z = G.zoom;
  $('bframe')?.classList.remove('zshake');
  $('zbang')?.remove();
  if (b) { b.style.transition = 'none'; b.style.transform = ''; b.classList.remove('zdim'); void b.offsetWidth; b.style.transition = ''; }
  paintYards(); drawBoard();
  if (b && !reduceMotion()) { b.classList.remove('zturned'); void b.offsetWidth; b.classList.add('zturned'); }
  persist(); drawLaps();
  say(`Lap ${lapAt(Z.lap) + 1} again, on the turned board. Go! 🏁`);
}
// The last corgi of a lap. The last lap finishes the run (win()). Otherwise: the split banner and a short
// party on this board while the clock waits LAP_GAP seconds, then the next board slides in.
function zoomLap() {
  const Z = G.zoom, cum = Math.round(G.elapsed * 10);
  Z.splits.push(cum);
  if (Z.lap >= Z.laps.length - 1) return Z.rep ? replayWin() : win();
  const t = cum - (Z.splits.at(-2) || 0), done = Z.lap + 1, board = $('board'), n = G.n, was = Z.rep && firstRun(prog(G.pid))?.sp[Z.lap];
  if (!reduceMotion()) {
    [...board.children].forEach((el, i) => el.style.setProperty('--d', `${(Math.floor(i / n) + (i % n)) * 35}ms`));
    board.classList.add('zlp');
  }
  $('bframe').insertAdjacentHTML('beforeend', `<div class="zsplit" id="zsplit"><small>Lap ${done} ✓</small><b>${tclock(t)}</b>${was ? `<small class="${t <= was ? '' : 'zslow'}">${vsRace(t, was)}</small>` : ''}</div>`);
  if (navigator.vibrate) navigator.vibrate([30, 30, 60]);
  say(`Lap ${done} done in ${tclock(t)}! Next: ${Z.laps[done].n}×${Z.laps[done].n}.`);
  Z.lap++; Z.turn = 0; Z.shift = 0; Z.bw = lapShare(Z.bal, Z.lap); Z.gap = LAP_GAP;
  const nb = Z.laps[Z.lap];
  G.cells = new Array(nb.n * nb.n).fill(EMPTY); G.history = []; G.recent = {};
  zoomBoardNow();
  persist(); drawLaps();
}
// The next lap's board slides in as the clock starts again.
function zoomSlideIn() {
  const Z = G.zoom, b = $('board');
  $('zsplit')?.remove();
  b.classList.remove('zlp');
  b.style.setProperty('--n', G.n);
  buildBoard();
  if (!reduceMotion()) { b.classList.remove('zslide'); void b.offsetWidth; b.classList.add('zslide'); Z.anim = true; setTimeout(() => { Z.anim = false; b.classList.remove('zslide'); }, 380); }
  drawLaps(); drawBallast();
  say(Z.bw > 0 ? `Lap ${Z.lap + 1}: 🎒 ballast first. Look, but no taps yet.` : lapGo());
}
// The grace ran out (3 am Dec 26, v1.70) with the run unfinished: it closes and posts nothing.
function zoomClosed() {
  stopClock();
  G.zoom.closed = true;
  sheet(`<div style="width:110px;margin:0 auto">${cheddarLoaf(dressed())}</div><h3>This run closed at 3 am</h3>
    <p>The catch-up days ended ${ZOOM.graceEnds}, and runs had until 3 am to finish. This one ran out of night. Thanks for racing!</p><button class="cta" id="okzc">OK</button>`);
  $('okzc').onclick = () => { closeSheet(); renderZoom(); };
}

// ---------- Wild Week share cards (v1.33) ----------
// A Share button on the Wild win card (and on a solved Wild board), and "Share my week" on the Wild
// Week screen. The sheet builds the PNG first and only then enables "Share card", so the tap that
// opens the iOS share sheet is the user's own (a slow build before share() can lose it in Safari).
// No share-with-file: the picture shows with "Press and hold to save".
const PAUSE_BTN = '<span class="e">⏸️</span><span class="lbl">Pause</span>';
const SHARE_BTN = '<span class="e">📤</span><span class="lbl">Share</span>';
let shareUrl = null;
function shareWin(tier, date) {
  const s = winStats(db, tier, date, wildSet, SWAP);
  if (!s) return;
  const t = wildTier(tier);
  shareSheet('Share your Wild win', () => drawWinCard(s, { ...dressed(), head: partyHat }, wildCount(db, tier)), winText(weekStats(db, wildSet, SWAP), s), `corgidoku-wild-${t.id}-${date}.png`);
}
function shareWeek() {
  const wk = weekStats(db, wildSet, SWAP);
  shareSheet('Share your Wild Week', () => drawWeekCard(wk, (id) => db.owned.includes(id), (id) => wildCount(db, id)), weekText(wk, todayISO()), 'corgidoku-wild-week.png');
}
function shareSheet(title, build, text, name) {
  sheet(`<h3>${title}</h3>
    <div class="shimg" id="shimg"><small>Getting it ready…</small></div>
    <p class="shnote" id="shnote">No spoilers: no board, map or corgi spot.</p>
    <button class="cta" id="sh-card" disabled>Getting it ready…</button>
    <button class="cta alt" id="sh-text">Share as text</button>
    <button class="cta alt" id="sh-done">Done</button>`);
  $('overlay').classList.add('top'); // above the Wild win party
  $('sh-done').onclick = closeSheet;
  let file = null;
  const note = (m) => { const x = $('shnote'); if (x) x.textContent = m; };
  const holdToSave = () => { const b = $('sh-card'); if (b) b.style.display = 'none'; note('Press and hold the picture to save or share it.'); };
  build().then((blob) => {
    if (!$('shimg')) return; // the sheet was closed
    if (shareUrl) URL.revokeObjectURL(shareUrl);
    shareUrl = URL.createObjectURL(blob);
    $('shimg').innerHTML = `<img src="${shareUrl}" alt="${title}">`;
    file = new File([blob], name, { type: 'image/png' });
    if (navigator.canShare?.({ files: [file] })) { const b = $('sh-card'); b.disabled = false; b.textContent = '📤 Share card'; }
    else holdToSave();
  }).catch(() => { if ($('shimg')) { $('shimg').innerHTML = '<small>The picture didn\'t work on this phone. The text version still does!</small>'; $('sh-card').style.display = 'none'; } });
  $('sh-card').onclick = () => {
    if (!file) return;
    navigator.share({ files: [file], title: 'Corgidoku Wild Week' }).catch((e) => { if (e?.name !== 'AbortError') holdToSave(); });
  };
  $('sh-text').onclick = () => {
    if (navigator.share) return navigator.share({ text }).catch((e) => { if (e?.name !== 'AbortError') copyText(); });
    copyText();
  };
  const copyText = () => {
    (navigator.clipboard?.writeText(text) || Promise.reject()).then(() => note('Copied! Paste it into a message.'), () => {
      $('shimg').innerHTML = `<textarea class="code" readonly>${text}</textarea>`; note('Select the text and copy it.');
    });
  };
}

function persist() {
  if (G.zoom?.closed) return; // a run that closed at 3 am stays as it was
  const Z = G.zoom;
  const p = { cells: G.cells.join(''), treats: G.treats, elapsed: Math.round(G.elapsed), solved: G.solved, best: G.best, mistakes: G.mistakes, hints: G.hints, rating: G.rating, solvedAt: G.solvedAt, ct: G.ct, ...(G.lg ? { lg: 1 } : {}), ...(G.ps ? { ps: 1 } : {}), ...(G.sn ? { sn: G.sn } : {}), ...(G.kind === 'b' ? { bk: G.r } : {}), ...(G.po.length ? { po: G.po } : {}), ...(G.pch ? { pch: G.pch } : {}), ...(G.pwa ? { pwa: 1 } : {}), ...(G.pof ? { pof: G.pof } : {}), ...(G.wild ? { wm: G.wild.cur, wl: Math.round(G.wild.left * 10) / 10, fl: G.wild.flips, ...(G.wild.fe ? { fe: 1 } : {}) } : {}),
    // Zoomies run: time in tenths, lap, splits, spin-outs, turn and shift, ballast, what's left of a fade-in or a spin-out, start time.
    ...(Z ? { ze: Math.round(G.elapsed * 10), zl: Z.lap, zsp: Z.splits, zsh: Z.sh, zt: Z.turn, zf: Z.shift, zb: Z.bal, zbw: Math.round(Z.bw * 10) / 10, zw: Math.round(Z.wait * 10) / 10, zst: Z.started, ...(Z.late ? { zlt: 1 } : {}) } : {}) };
  if (!Z?.rep) db.progress[G.pid] = p;
  else if (!G.solved) replayKeep(db, Z.rep.key, p); // v1.74: a replay never touches the race's own progress
  save();
}
function snapshot() { G.history.push({ cells: G.cells.slice(), treats: G.treats }); if (G.history.length > 200) G.history.shift(); }
// Undo only takes back paw marks. A corgi on its right spot (and a red "no corgi" paw)
// is a fact Cheddar checked, so it stays put. Treats stay eaten.
function undo() {
  if (G.solved || wLock() || zLock()) return; // Wild: Undo is ignored around a swap too; Zoomies during a spin-out
  // A Sniff clue on screen: the first Undo just puts it away (nothing is charged, nothing undone).
  if (sniffShown()) return dismissSniff();
  const now = G.cells;
  const keepFacts = (cells) => {
    const out = cells.slice();
    now.forEach((v, i) => { if (v === CORGI || v === NOPE) out[i] = v; });
    if (db.settings.autoPaws) now.forEach((v, i) => { if (v === CORGI) for (const j of peers(i)) if (out[j] === EMPTY) out[j] = AUTO; });
    return out;
  };
  let next = null;
  // Skip snapshots that would change nothing (e.g. the one taken just before a corgi landed).
  while (G.history.length) {
    next = keepFacts(G.history.pop().cells);
    if (next.some((v, i) => v !== now[i])) break;
    next = null;
  }
  if (!next) return say('Nothing to undo yet!');
  // An Undo within 2 s of putting paws down cancels them, like a quick tap-off (v1.56); older ones are take-backs.
  G.ct.un++; undoPaws(G.ct, G.recent ||= {}, now, next, G.sol, G.n, performance.now());
  G.cells = next;
  persist(); drawBoard();
}

// ---------- input: tap to cycle, drag to paint paws ----------
function attachInput(board) {
  let start = null, dragging = false, erasing = false, painted = new Set(), down = { x: 0, y: 0 };
  const moved = (e) => Math.hypot(e.clientX - down.x, e.clientY - down.y);
  // Dragging from a paw erases paws; dragging from anything else paints paws in the chosen color.
  const paint = (i) => {
    const v = G.cells[i];
    painted.add(i);
    if (erasing) { if (isPaw(v) || v === AUTO) G.cells[i] = EMPTY; }
    else if (v === EMPTY || v === AUTO || isPaw(v)) G.cells[i] = pawValue();
  };
  const cellAt = (e) => {
    const el = document.elementFromPoint(e.clientX, e.clientY)?.closest('.cell');
    return el && board.contains(el) ? Number(el.dataset.i) : null;
  };
  board.onpointerdown = (e) => {
    if ($('lcard')) hideTrickCard(true); // playing on counts as "Not now"
    if (G.solved || wLock() || zLock()) { start = null; return; }
    if (G.pn.over) { G.pn.over = false; drawTreats(); startClock(); } // the Snack break sheet after a missed Pounce was tapped away
    if ($('msg').classList.contains('alert') && pounceOffer()) say(''); // a red message makes room for the waiting offer
    start = cellAt(e); dragging = false; painted = new Set(); down = { x: e.clientX, y: e.clientY };
    board.setPointerCapture(e.pointerId);
  };
  board.onpointermove = (e) => {
    if (start === null || wLock() || zLock()) return;
    const i = cellAt(e);
    if (i === null) return;
    if (!dragging && i !== start && moved(e) > tapSlop()) {
      dragging = true; snapshot();
      erasing = isPaw(G.cells[start]);
      paint(start);
    }
    if (dragging && !painted.has(i)) { paint(i); drawBoard(); }
  };
  board.onpointerup = (e) => {
    if (start === null) return;
    if (dragging) { G.ct.tp++; const h = G.history.at(-1); if (h) { pawDiff(G.ct, h.cells, G.cells, G.sol, G.n); notePaws(G.recent ||= {}, h.cells, G.cells, performance.now()); } persist(); drawBoard(); }
    else if (wLock() || zLock()) {} // a tap that ends around a Wild swap (or a Zoomies spin-out) is ignored
    else if (cellAt(e) === start || moved(e) <= tapSlop()) { G.ct.tp++; tap(start, down.x, down.y); }
    start = null; dragging = false;
  };
  board.onpointercancel = () => { start = null; dragging = false; };
}

// Single tap toggles a paw. A quick second tap on the same cell undoes that first tap
// and guesses a corgi instead. A corgi that's placed is on its right spot, so taps leave it alone.
// With easy tap on, a second tap that lands just over the line in the next cell still counts.
let lastTap = { i: -1, t: 0, x: 0, y: 0 };
function tap(i, x = 0, y = 0) {
  const now = performance.now(), first = lastTap;
  if (G.cells[i] === CORGI) { lastTap = { i: -1, t: 0, x: 0, y: 0 }; return say(isKid() ? 'That corgi is happy right there! 🧡' : 'This corgi is already in its cozy spot.'); }
  const near = lastTap.i === i || (db.settings.easyTap && lastTap.i >= 0 && Math.hypot(x - lastTap.x, y - lastTap.y) < 22);
  const quick = near && now - lastTap.t < tapWindow();
  if (quick) i = lastTap.i;
  lastTap = quick ? { i: -1, t: 0, x: 0, y: 0 } : { i, t: now, x, y };
  if (G.cells[i] === NOPE && !quick) { lastTap = { i: -1, t: 0 }; return say('Cheddar already sniffed here: no corgi in this spot.', true); }
  if (quick) {
    const h = G.history.pop();
    // The first tap was half of a double-tap: put the counters (and the tap-off grace) back as they were.
    if (h) { if (first.prev) { G.ct = { ...first.prev.ct, tp: G.ct.tp }; G.recent = first.prev.recent; } else pawDiff(G.ct, h.cells, G.cells, G.sol, G.n, { sign: -1 }); G.cells = h.cells; }
    if (G.cells[i] === NOPE) return say('Cheddar already sniffed here: no corgi in this spot.', true);
    snapshot();
    placeCorgi(i);
    return;
  }
  snapshot();
  const was = G.cells.slice();
  G.cells[i] = G.cells[i] === EMPTY || G.cells[i] === AUTO ? pawValue() : EMPTY;
  G.recent ||= {};
  lastTap.prev = { ct: { ...G.ct }, recent: { ...G.recent } };
  // Tapping off a paw put down (by a tap or a swipe) in the last 2 s cancels it: a misclick (v1.55).
  if (!(isPaw(was[i]) && tapOffGrace(G.ct, G.recent, i, G.sol, G.n, now))) pawDiff(G.ct, was, G.cells, G.sol, G.n);
  notePaws(G.recent, was, G.cells, now);
  persist(); drawBoard();
}

// Everything a corgi on i rules out. On a Wild board: its yard in every map (the union), which is
// correct logic and how what you learn on one map carries to the next.
function peers(i) {
  const { n } = G, regs = G.wild ? G.wild.maps : [G.reg];
  const r = Math.floor(i / n), c = i % n, out = [];
  for (let j = 0; j < n * n; j++) {
    if (j === i) continue;
    const rr = Math.floor(j / n), cc = j % n;
    if (rr === r || cc === c || regs.some((g) => g[j] === g[i]) || (Math.abs(rr - r) <= 1 && Math.abs(cc - c) <= 1)) out.push(j);
  }
  return out;
}

function placeCorgi(i) {
  const { n, sol, reg } = G;
  const r = Math.floor(i / n), c = i % n;
  if (sol[r] !== c) {
    // Explain with a visible rule if one applies.
    const clash = peers(i).find((j) => G.cells[j] === CORGI);
    let why = 'No corgi belongs here. Cheddar marked it with a red paw.';
    if (clash !== undefined) {
      const rr = Math.floor(clash / n), cc = clash % n;
      const other = G.wild ? G.wild.maps.findIndex((m) => m[clash] === m[i]) : -1;
      why = rr === r ? 'Two corgis in one row? Too crowded!' : cc === c ? 'Two corgis in one column? Too crowded!'
        : reg[clash] === reg[i] ? 'That yard already has a corgi!' : other >= 0 ? `On map ${'ABCD'[other]}, that yard already has a corgi!` : 'Corgis need personal space, even diagonally!';
    }
    G.mistakes++;
    if (G.zoom) return zoomSpinOut(i, why); // one treat, Relaxed ignored: the board spins out
    G.cells[i] = NOPE;
    if (!db.settings.relaxed) { G.treats--; drawTreats(true); }
    persist();
    // Show the corgi shaking on the spot, then swap it for the red paw.
    const el = $('board').children[i];
    el.dataset.v = 'c';
    el.innerHTML = boardHead();
    el.classList.remove('wrong'); void el.offsetWidth; el.classList.add('wrong');
    setTimeout(() => { el.classList.remove('wrong'); drawBoard(); }, 650);
    if (navigator.vibrate) navigator.vibrate(60);
    say(why + (db.settings.relaxed ? '' : G.treats > 0 ? ` ${G.treats} treat${G.treats === 1 ? '' : 's'} left.` : ''), true);
    if (!db.settings.relaxed && G.treats <= 0) outOfTreats();
    return;
  }
  G.cells[i] = CORGI;
  G.ct.cp++;
  if (db.settings.autoPaws) for (const j of peers(i)) if (G.cells[j] === EMPTY) G.cells[j] = AUTO;
  persist(); drawBoard();
  const placed = G.cells.filter((v) => v === CORGI).length;
  if (placed === n) G.zoom ? zoomLap() : win();
  else if (placed === n - 1) say(G.zoom ? `One more corgi${G.zoom.lap < G.zoom.laps.length - 1 ? ' and on to the next lap' : ' to the finish'}!` : 'One more corgi to go!');
  else say('');
}

function outOfTreats(off = 0) { // off = how far off a missed Pounce was (the board is already empty and saved then)
  stopClock(); stopWild();
  sheet(`<div style="width:120px;margin:0 auto">${cheddarLoaf(dressed())}</div><h3>Snack break!</h3>
    <p>${off ? `${off === 1 ? 'So close: 1 off.' : `${off} off.`} Everything went flying${db.settings.relaxed ? '' : ', and Cheddar ate all the treats he found in the mess'}.` : 'Cheddar ate all the treats.'} Want to try this puzzle again from the start?</p>
    <button class="cta" id="again">Try again</button><button class="cta alt" id="home2">Home</button>`);
  $('again').onclick = () => { closeSheet(); G.pn.over = false; G.cells.fill(EMPTY); G.treats = 3; G.history = []; wildReset(); persist(); plumPaws(); drawBoard(); drawTreats(); say('Fresh start! You\'ve got this.'); startClock(); startWild(); };
  $('home2').onclick = () => { closeSheet(); G.treats = 3; G.cells.fill(EMPTY); wildReset(); persist(); G.wild ? renderWild() : renderHome(); };
}

// ---------- the Pounce (v1.76, pounce.js) ----------
// Extreme only: when only what-ifs are left and 3 or more Maybes are down, Cheddar glows and dares the player in
// his bubble. He and the dare are the button: hold for a second, and every Maybe is played at once, all or nothing.
// The offer depends on the corgis and red paws only (engine.js onlyWhatIfs), so it's worked out when those change.
let pnMemo = { key: '', only: false };
function pounceOffer() { // { maybes, corgis, k } while he's offering, else null
  if (!G || G.solved || G.wild || G.zoom || isKid() || !pounceBoard(G.pid)) return null;
  const maybes = [], corgis = [], out = [];
  G.cells.forEach((v, i) => { if (v >= MAYBE) maybes.push(i); else if (v === CORGI) corgis.push(i); else if (v === NOPE) out.push(i); });
  const k = corgis.length + out.length;
  if (G.pof && k < G.pof[0]) G.pof = null; // the board was started over
  if (maybes.length < POUNCE.min) return null;
  const key = `${G.pid}|${corgis}|${out}`;
  if (pnMemo.key !== key) pnMemo = { key, only: onlyWhatIfs(G.n, G.reg, { corgis, out }) };
  return pnMemo.only ? { maybes, corgis, k } : null;
}
// Draws the offer as things stand. Everything else Cheddar has to say goes first: the dare only fills an empty
// bubble, and it's gone altogether while a Sniff clue or a lesson card is up.
function pounceShow() {
  const m = $('msg'), sw = $('swatches');
  if (!m || !sw || !G || G.pn.held || G.pn.busy) return;
  const o = pounceOffer(), live = !!o && !$('lcard') && !sniffShown();
  G.pn.live = live;
  sw.classList.toggle('poffer', live);
  const dog = sw.querySelector('.pched');
  if (live) { dog.setAttribute('role', 'button'); dog.setAttribute('aria-label', 'Hold to pounce on every Maybe'); }
  else { dog.removeAttribute('role'); dog.removeAttribute('aria-label'); }
  if (live) {
    if (!G.pof || G.pof[0] !== o.k) G.pof = [o.k, Math.round(G.elapsed)];
    if (!pounceCheck(G.n, G.sol, o.maybes, o.corgis).off) G.pwa = 1; // had them all; it only counts if they never pounce
  }
  if (m.textContent && !m.dataset.po) return; // someone else is talking
  if (!live) { if (m.dataset.po) { m.textContent = ''; delete m.dataset.po; m.classList.remove('po', 'pfirst'); } return; }
  if (!db.seenPounce) { db.seenPounce = 1; G.pn.first = true; save(); }
  m.textContent = pounceDare(o.maybes.length, G.pn.first);
  m.dataset.po = '1'; m.classList.remove('alert', 'long'); m.classList.add('po'); m.classList.toggle('pfirst', !!G.pn.first);
}
const pounceSay = (text, alert = false, sticky = false) => { say(text, alert, sticky); $('msg')?.classList.add('po'); };

// Hold Cheddar (or his dare). Letting go, sliding off him, a second finger or leaving the app calls it off.
function pounceInput() {
  const sw = $('swatches'), dog = sw.querySelector('.pched'), bub = $('play').querySelector('.bubble');
  sw.insertAdjacentHTML('afterbegin', '<div class="pglow" aria-hidden="true"><svg viewBox="0 0 120 120"><circle cx="60" cy="60" r="55"/><circle class="pring" cx="60" cy="60" r="55" pathLength="100"/></svg></div>');
  for (const el of [dog, bub]) {
    el.addEventListener('pointerdown', (e) => { if (el === dog || e.target.closest('#msg[data-po]')) pounceHold(e, el); });
    el.addEventListener('pointermove', (e) => {
      const h = G?.pn.held;
      if (h?.id !== e.pointerId) return;
      const r = h.box, slack = 14;
      if (e.clientX < r.left - slack || e.clientX > r.right + slack || e.clientY < r.top - slack || e.clientY > r.bottom + slack) pounceLetGo('slide');
    });
    el.addEventListener('pointerup', (e) => { if (G?.pn.held?.id === e.pointerId) pounceLetGo('up'); });
    el.addEventListener('pointercancel', (e) => { if (G?.pn.held?.id === e.pointerId) pounceLetGo('quiet'); });
    el.addEventListener('contextmenu', (e) => { if (G?.pn.live || G?.pn.busy) e.preventDefault(); });
  }
}
const pounceSecond = () => pounceLetGo('quiet'); // another finger came down
function pounceHold(e, el) {
  const P = G?.pn;
  if (!P?.live || P.held || P.busy || !e.isPrimary || e.button > 0) return;
  P.held = { id: e.pointerId, t: performance.now(), box: (el.id || el.classList.contains('pched') ? el : $('msg')).getBoundingClientRect(), timer: setTimeout(pounceGo, POUNCE.hold) };
  try { el.setPointerCapture(e.pointerId); } catch {}
  document.addEventListener('pointerdown', pounceSecond, true);
  $('swatches').style.setProperty('--hold', `${POUNCE.hold}ms`);
  $('swatches').classList.add('phold');
  $('bframe').classList.add('ptremble');
  G.cells.forEach((v, i) => { if (v >= MAYBE) $('board').children[i].classList.add('plit'); });
  if (navigator.vibrate) navigator.vibrate([15, 180, 15, 160, 20, 130, 25, 100, 30]);
  pounceSay(POUNCE_SAY.hold, false, true);
}
// how: 'up' (let go), 'slide' (off his face) or 'quiet' (interrupted: nobody chickened out)
function pounceLetGo(how) {
  const h = G?.pn?.held;
  if (!h) return;
  const dt = performance.now() - h.t;
  clearTimeout(h.timer);
  if (how === 'up' && dt >= POUNCE.hold) return pounceGo(); // the timer was a hair late
  G.pn.held = null;
  document.removeEventListener('pointerdown', pounceSecond, true);
  $('swatches')?.classList.remove('phold');
  $('bframe')?.classList.remove('ptremble');
  document.querySelectorAll('.cell.plit').forEach((c) => c.classList.remove('plit'));
  if (navigator.vibrate) navigator.vibrate(0);
  if (how === 'quiet') return say('');
  if (dt < POUNCE.tap) return how === 'up' ? pounceSay(POUNCE_SAY.tap) : say('');
  G.pch++; G.pn.first = false; persist(); // (the first dare explains itself until it's been tried)
  pounceSay(POUNCE_SAY.letGo);
}
// The hold is done. The result is worked out and saved right here, before anything moves, so closing the app can't
// dodge a quake; then the screen catches up: one beat that looks the same either way, and the news.
const POUNCE_T = { beat: 600, red: 1150, quake: 1900, fade: 600 };
let pnTimers = [];
const pounceIn = (ms, fn) => { const g = G; pnTimers.push(setTimeout(() => { if (G === g && $('play').classList.contains('on')) fn(); }, ms)); };
function pounceGo() {
  const P = G.pn, o = pounceOffer();
  if (!P.held || !o) return pounceLetGo('quiet');
  clearTimeout(P.held.timer);
  P.held = null; P.live = false; P.busy = true;
  document.removeEventListener('pointerdown', pounceSecond, true);
  document.body.insertAdjacentHTML('beforeend', '<div class="pblock" id="pblock"></div>'); // no taps until it's over
  $('bframe').classList.add('pbeat');
  const { c, left, off } = pounceCheck(G.n, G.sol, o.maybes, o.corgis);
  if (tick) clearInterval(tick);
  tick = null;
  if (!G.lg) G.po.push([c, left, off, Math.max(0, Math.round(G.elapsed) - (G.pof?.[1] ?? G.elapsed)), Math.round(G.elapsed)]);
  G.history = []; G.recent = {}; G.pof = null; G.pwa = 0;
  lastTap = { i: -1, t: 0, x: 0, y: 0 };
  if (!off) {
    for (const i of o.maybes) G.cells[i] = CORGI;
    G.ct.cp += left; P.deep = left;
    const won = winSave(left);
    return pounceIn(POUNCE_T.beat, () => {
      pounceCalm();
      if (!reduceMotion()) {
        document.body.insertAdjacentHTML('beforeend', '<canvas class="pfw" id="pfw"></canvas>');
        P.stop = fireworks($('pfw'));
        pnTimers.push(setTimeout(pounceDark, 14000));
      }
      if (navigator.vibrate) navigator.vibrate([40, 40, 40, 40, 160]);
      winShow(won);
    });
  }
  // A miss costs what losing every treat would: 3 mistakes on a clean board (and always in Relaxed).
  const lost = db.settings.relaxed ? 3 : Math.max(1, G.treats);
  G.mistakes += lost; G.treats = 3; G.cells = new Array(G.n * G.n).fill(EMPTY);
  persist();
  pounceIn(POUNCE_T.beat, () => pounceQuake(o.maybes, off, lost));
}
// Every Maybe turns red at once, right ones too, so nothing says which were wrong; then everything goes flying.
function pounceQuake(maybes, off, lost) {
  const board = $('board'), fr = $('bframe'), still = reduceMotion();
  fr.classList.remove('ptremble', 'pbeat');
  $('swatches').classList.remove('phold', 'poffer');
  for (const i of maybes) { board.children[i].classList.remove('plit'); board.children[i].classList.add('pred'); }
  pounceSay(pounceMiss(off), true, true);
  if (navigator.vibrate) navigator.vibrate(120);
  if (!db.settings.relaxed) for (let k = 0; k < lost; k++) pounceIn(150 + k * 260, () => drawTreats(true, lost - 1 - k));
  pounceIn(POUNCE_T.red, () => {
    if (still) board.classList.add('pfade');
    else { fr.classList.add('zshake'); flyOff(board, 0.6); if (navigator.vibrate) navigator.vibrate([200, 60, 200, 60, 300]); }
  });
  pounceIn(POUNCE_T.red + (still ? POUNCE_T.fade : POUNCE_T.quake), () => {
    [...board.children].forEach(emptyCell);
    pounceCalm();
    G.pn = { over: true };
    drawBoard();
    outOfTreats(off);
  });
}
// The screen back to normal after a hold, a beat or a quake.
function pounceCalm() {
  $('pblock')?.remove();
  $('bframe')?.classList.remove('ptremble', 'pbeat', 'zshake');
  $('board')?.classList.remove('pfade');
  $('swatches')?.classList.remove('phold', 'poffer');
  document.querySelectorAll('.cell.plit,.cell.pred').forEach((c) => c.classList.remove('plit', 'pred'));
}
function pounceDark() { G?.pn?.stop?.(); if (G?.pn) G.pn.stop = null; $('pfw')?.remove(); }
// Leaving the board (or opening another): nothing of a pounce stays behind. Its result is already saved.
function pounceEnd() {
  if (!G) return;
  if (G.pn?.held) pounceLetGo('quiet');
  pnTimers.forEach(clearTimeout); pnTimers = [];
  pounceDark(); pounceCalm();
}

// ---------- Sniff (hints) ----------
// Sniff finds the next logical step from the board as it is (engine.js sniff(): the lowest rung of
// the SPEC ladder that makes progress) and shows it in two taps: first where to look and the
// technique's name, then the answer with the cells that justify it. On Hard and Extreme each tap
// costs coins (shop.js sniffPrice): the lesson is 1/5 of the price, the answer the other 4/5.
// No corgi paws on a corgi spot come first, at the lesson price.
const TECH = ['', 'Last spot', 'Confined', 'Would block', 'Pair lock', 'Group lock', 'What if'];
let snMemo = { cells: '', st: null };
// What Sniff knows: corgis, and the cells known to be empty (red paws, auto paws, No corgi paws).
// Maybe paws are what-ifs, so they're left out.
function sniffStep() {
  const key = G.cells.join('');
  if (snMemo.cells !== key || snMemo.pid !== G.pid) {
    const corgis = [], out = [];
    G.cells.forEach((v, i) => { if (v === CORGI) corgis.push(i); else if (v === NOPE || v === AUTO || v === PAW) out.push(i); });
    snMemo = { cells: key, pid: G.pid, st: sniff(G.n, G.reg, G.sol, { corgis, out }) };
  }
  return snMemo.st;
}
const stepKey = (st) => `${st.type}:${st.level}:${st.cells.join(',')}`;
const yardName = (k) => G?.picb?.names[k] || YARD_NAMES[G?.pal ? G.pal[k] : k] || 'colored';
const andList = (a) => (a.length < 3 ? a.join(' and ') : `${a.slice(0, -1).join(', ')} and ${a.at(-1)}`);
const theUnit = (u) => (u.kind === 'yard' ? `the ${yardName(u.i)} yard` : `this ${u.kind}`);
const spots = (k) => `${k} glowing spot${k === 1 ? '' : 's'}`;
function explain(st) {
  const k = st.cells.length, name = TECH[st.level];
  if (st.type === 'reveal') return { look: 'Sniff sniff… look here!', answer: 'Sniff sniff… try the glowing spot!' };
  if (st.level === 1) return { look: `Look at ${theUnit(st.unit)}. (${name})`,
    answer: `${name}: ${theUnit(st.unit)} has only one spot left that could hold a corgi. Double-tap the glowing spot!` };
  if (st.level === 2) {
    const u = st.unit;
    if (u.kind === 'yard') return { look: `Look at ${theUnit(u)}. Where can its corgi go? (${name})`,
      answer: `${name}: every spot left in ${theUnit(u)} is in this ${st.line.kind}, so its corgi takes the ${st.line.kind}. Mark the rest of the ${st.line.kind} No corgi: the ${spots(k)}.` };
    const y = `the ${yardName(st.yard)} yard`;
    return { look: `Look at this ${u.kind}. Which yards can its corgi be in? (${name})`,
      answer: `${name}: every spot left in this ${u.kind} is in ${y}, so ${y}'s corgi has to sit in this ${u.kind}. Mark the rest of ${y} No corgi: the ${spots(k)}.` };
  }
  if (st.level === 3) return { look: `Look at ${theUnit(st.unit)}. Is there a spot outside it that would take away all its room? (${name})`,
    answer: `${name}: a corgi on the glowing spot would rule out every spot left in ${theUnit(st.unit)}. So mark it No corgi.` };
  if (st.level === 4 || st.level === 5) {
    const g = st.group, c = st.cover, n = g.ids.length;
    if (g.kind === 'yard') {
      const ys = `the ${andList(g.ids.map(yardName))} yards`;
      return { look: `Look at ${ys} together. Which ${c.kind}s can their corgis be in? (${name})`,
        answer: `${name}: ${ys} only fit in these ${n} ${c.kind}s, so their ${n} corgis fill them. Mark everything else in those ${c.kind}s No corgi: the ${spots(k)}.` };
    }
    const ys = `the ${andList(c.ids.map(yardName))} yards`;
    return { look: `Look at these ${n} ${g.kind}s together. Which yards can their corgis be in? (${name})`,
      answer: `${name}: these ${n} ${g.kind}s only have room in ${ys}, so those yards' corgis must sit in these ${g.kind}s. Mark the rest of those yards No corgi: the ${spots(k)}.` };
  }
  const d = st.depth, dead = st.dead.kind === 'yard' ? theUnit(st.dead) : `the striped ${st.dead.kind}`;
  return { look: `What if a corgi sat on the ? spot? Follow the corgis it would force. (${name})`,
    answer: `${name}: a corgi on the ? spot would force ${d === 1 ? 'corgi 1 (the last spot in its row, column or yard)' : `corgis 1 to ${d} (each the last spot in its row, column or yard)`}, and then ${dead} would have no room. So mark the ? spot No corgi.` };
}
// A Sniff clue is showing: highlights on the board, or its explanation in Cheddar's bubble.
const sniffShown = () => !!($('board')?.querySelector('.sn-a,.glow,.sng,.snx') || $('msg')?.dataset.sn);
function dismissSniff() { clearSniff(); say(''); }
function clearSniff() {
  const b = $('board');
  if (!b) return;
  b.classList.remove('spot');
  b.querySelectorAll('.sn-a,.sn-d,.glow').forEach((el) => el.classList.remove('sn-a', 'sn-d', 'glow'));
  b.querySelectorAll('.sng,.snx').forEach((el) => el.remove());
  $('snlink')?.remove();
}
// Highlight cells: everything else on the board dims.
function spotlight(cells) {
  const b = $('board');
  b.classList.add('spot');
  for (const i of cells) b.children[i].classList.add('sn-a');
}
// A see-through corgi with a little badge ("?" for a what-if spot, 1, 2… for the corgis it forces).
function ghost(i, label) {
  const el = $('board').children[i];
  el.insertAdjacentHTML('beforeend', `<span class="sng">${cheddarHead()}<b>${label}</b></span>`);
}
function showLook(st, extra = '') {
  clearSniff();
  spotlight(st.look);
  if (st.level === 6) ghost(st.cells[0], '?');
  say(explain(st).look + extra, false, true, true);
  sniffLink(st);
}
function showAnswer(st) {
  clearSniff();
  spotlight(st.area);
  const b = $('board');
  if (st.level === 6) {
    ghost(st.cells[0], '?');
    st.chain.forEach((x, k) => ghost(x.cell, k + 1));
    for (let i = 0; i < G.n * G.n; i++) {
      const r = Math.floor(i / G.n), c = i % G.n, u = st.dead;
      if ((u.kind === 'row' && r === u.i) || (u.kind === 'column' && c === u.i) || (u.kind === 'yard' && G.reg[i] === u.i)) b.children[i].classList.add('sn-d');
    }
  } else if (st.type === 'place' || st.type === 'reveal') b.children[st.cells[0]].classList.add('glow');
  else for (const i of st.cells) b.children[i].insertAdjacentHTML('beforeend', `<span class="snx">${paw(false)}</span>`);
  say(explain(st).answer, false, true, true);
  sniffLink(st);
}
// The Sniff button: the nose and what the next tap costs. "Sniff" + the lesson price (Hard/Extreme),
// "Answer" + the answer price once the lesson for this step is bought, or "Show me" when the answer
// is already paid (or free). Greyed when the next tap costs more than the player has.
function sniffButton() {
  const btn = $('hint'), lbl = $('hintlbl');
  if (!btn || !G) return;
  const st = G.solved ? null : sniffStep();
  const look = sniffPrice(db, G.pid, 'look'), ans = sniffPrice(db, G.pid, 'answer');
  const mine = st && G.sn && G.sn.k === stepKey(st) && st.type !== 'wrong';
  const free = mine && (G.sn.a || !ans);
  const price = !st || free ? 0 : mine ? ans : look;
  btn.classList.toggle('poor', price > 0 && db.coins < price);
  lbl.innerHTML = free ? 'Show me' : mine ? `Answer <small>${coin(ans)}</small>` : price ? `Sniff <small>${coin(look)}</small>` : 'Sniff';
  btn.setAttribute('aria-label', free ? 'Show me the answer' : mine ? `Show the answer for ${ans} coins` : price ? `Sniff for ${look} coins` : 'Sniff for a hint');
}
// Ask before spending. Pays first, and only then closes the sheet and shows the clue, so a tap can
// never close the sheet without either paying and showing, or saying why not.
function spendSheet(part, price, ok) {
  const ans = sniffPrice(db, G.pid, 'answer');
  sheet(part === 'look'
    ? `<div class="bignose">${sniffIcon()}</div><h3>Sniff for ${coin(price)}?</h3>
      <p>You have ${coin(db.coins)}. Cheddar shows where to look and names the trick to use. Try it yourself; if you still need it, the answer is ${coin(ans)} more.</p>
      <button class="cta" id="snok">Sniff ${coin(price)}</button><button class="cta alt" id="snno">Not now</button>`
    : `<div class="bignose">${sniffIcon()}</div><h3>Answer for ${coin(price)}?</h3>
      <p>You have ${coin(db.coins)}. Cheddar shows the exact move and why it works.</p>
      <button class="cta" id="snok">Show me ${coin(price)}</button><button class="cta alt" id="snno">Not now</button>`);
  const box = $('sheet');
  box.querySelector('#snok').onclick = () => {
    const paid = paySniff(db, G.pid, part);
    closeSheet();
    if (!paid) { sniffButton(); return say(`That costs ${price} coins and you have ${db.coins}. Solve a puzzle or two to earn more!`, true); }
    save(); ok();
  };
  box.querySelector('#snno').onclick = closeSheet;
}
function hint() {
  if (G.solved) return;
  const st = sniffStep();
  if (!st) return;
  const key = stepKey(st), look = sniffPrice(db, G.pid, 'look'), ans = sniffPrice(db, G.pid, 'answer');
  // Second tap on the same step: the answer. Free if already bought (or in a free mode), else ask.
  if (G.sn?.k === key && st.type !== 'wrong') {
    const answer = () => { if (!G.sn?.a) G.ct.sa++; G.sn = { k: key, a: true }; persist(); sniffButton(); showAnswer(st); };
    if (G.sn.a || !ans) return answer();
    if (db.coins < ans) return showLook(st, ` The answer costs ${ans} coins and you have ${db.coins}. Solve a puzzle or two to earn more!`);
    return spendSheet('answer', ans, answer);
  }
  // First tap: the lesson (where to look + the technique). Wrong No corgi paws come first, at the same price.
  const go = () => {
    G.hints++;
    if (st.type === 'wrong') {
      // No corgi paws on corgi spots: take them all off, and show where they were.
      snapshot();
      for (const i of st.cells) G.cells[i] = EMPTY;
      G.sn = null; persist(); drawBoard();
      for (const i of st.cells) $('board').children[i].classList.add('glow');
      const k = st.cells.length;
      say(`Cheddar smelled a corgi under ${k === 1 ? 'one of your No corgi paws' : `${k} of your No corgi paws`}, so he took ${k === 1 ? 'it' : 'them'} off. Look at the glowing spot${k === 1 ? '' : 's'}!`, false, true, true);
      return;
    }
    G.sn = { k: key, a: false }; persist(); sniffButton(); showLook(st);
  };
  if (!look) return go();
  if (db.coins < look) {
    if (st.type === 'wrong') return say('Hmm, one of your No corgi paws is on a corgi spot. Check them!', false, true);
    return say(`A Sniff costs ${look} coins and you have ${db.coins}. Solve a puzzle or two to earn more!`, true);
  }
  spendSheet('look', look, go);
}

// pounced (v1.76) = the corgis a right Pounce found at once. It saves the solve first (winSave) and shows it a beat
// later, so closing the app in between changes nothing.
function win() { winShow(winSave()); }
function winSave(pounced = 0) {
  // Before the solve is saved: were this mode's Bonus Yards already open? (bonusOpen reads progress.)
  const wasOpen = bonusUnlocked();
  G.solved = true;
  if (!G.solvedAt) G.solvedAt = todayISO();
  G.best = G.best ? Math.min(G.best, G.elapsed) : G.elapsed;
  G.pof = null;
  logWin();
  stopWild(); stopClock(); persist();
  setTimeout(famSync, 1500); // the family board (v1.59): send it once the party has started; queued if offline
  // The best result pays once (v1.51): a replay pays only if it beats what was paid before.
  const earned = payout(db, G.pid, isKid(), pounced);
  const got = syncUnlocks(db); // a milestone hold unlocks a scene, a summit also a frame
  save();
  return { wasOpen, earned, got, pounced };
}
function winShow({ wasOpen, earned, got, pounced }) {
  drawClock();
  // Clear paws so the finished board shows just the corgis.
  G.cells = G.cells.map((v) => (v === CORGI ? v : EMPTY)); drawBoard();
  if (G.wild) return wildWin(earned, got);
  if (G.zoom) return zoomWin(got);
  boardParty();
  celebrate();
  twinkle();
  if (pounced) pounceSay(pounceRight(pounced)); else say(isKid() ? `You did it, ${nm()}! 🎉` : 'Every corgi is cozy! 🎉');
  const isClimb = G.kind === 'c', isBonus = G.kind === 'b', nextLvl = Number(G.key) + 1;
  const hasNext = isClimb && nextLvl <= PUZ.campaign.length;
  const opened = !wasOpen && bonusUnlocked(); // this was the summit: Bonus Yards just opened
  if (opened) ensureBonus();
  const more = isBonus || opened;
  // Today's daily: offer the next mode whose daily isn't done yet (in tab order, wrapping), e.g. Cozy → Hard.
  const t = todayISO(), ms = modesFor(), at = ms.indexOf(mode());
  const nextMode = G.kind === 'd' && G.key === t ? [...ms.slice(at + 1), ...ms.slice(0, at)].find((m) => !prog(`${MODES[m].d}:${t}`)?.solved) : null;
  const pid = G.pid;
  const winSheet = () => {
    if (G?.pid !== pid || !$('play').classList.contains('on')) return; // they already left the board
    sheet(`<div style="width:150px;margin:0 auto">${cheddarLoaf(dressed())}</div><h3>Pawsome! 🎉</h3>
      <p>Solved in <b>${clock(G.elapsed)}</b>${G.kind === 'd' ? ` · streak <b>${streak()}</b> 🔥` : ''}</p>
      <p>${winLine()}</p>
      ${ghostLine()}
      ${earnBlock(earned)}
      ${db.settings.research ? ratingRow() : ''}
      ${opened ? `<div class="earn">🦴 Bonus Yards are open!<span>Endless extra boards, ${payFor(`${MODES[mode()].b}:1`, {}, isKid()).full} coins each</span></div>` : ''}
      ${hasNext ? '<button class="cta" id="next">Next hold 🧗‍♀️</button>' : ''}
      ${more ? `<button class="cta" id="nextb">${isBonus ? 'Next bonus yard' : 'Try a bonus yard'} 🦴</button>` : ''}
      ${nextMode ? `<button class="cta" id="nextm">${MODES[nextMode].label} daily ▶</button>` : ''}
      <button class="cta ${hasNext || more || nextMode ? 'alt' : ''}" id="home3">Home</button>`);
    if (nextMode) $('nextm').onclick = () => {
      closeSheet(); useMode(nextMode);
      if (nextMode === 'extreme' && !db.seenExtreme) { renderHome(); extremeIntro(); } else play(`${MODES[nextMode].d}:${t}`);
    };
    if (hasNext) $('next').onclick = () => { closeSheet(); play(C(nextLvl)); };
    if (more) $('nextb').onclick = () => { closeSheet(); playBonus(); };
    $('home3').onclick = () => { closeSheet(); renderHome(); };
    document.querySelectorAll('.rate button').forEach((b) => (b.onclick = () => {
      G.rating = Number(b.dataset.r); persist();
      document.querySelectorAll('.rate button').forEach((x) => x.classList.toggle('on', x === b));
    }));
  };
  // Let the board party (rainbow wave + hops, longer on big boards) and the zoomies finish first.
  const wait = reduceMotion() ? 700 : Math.max(3500, 2200 + (2 * G.n - 2) * 70 + 500);
  // A summit bonus gets its own party first, then the scene and frame sheets, then the win sheet.
  const after = () => (got.length ? unlockSheet(got, winSheet) : winSheet());
  setTimeout(() => (earned.summit ? summitParty(earned.summit, after) : after()), wait);
}

// The solve log (v1.53, stats.js): the first solve of this puzzle (or of a re-climbed hold) gets an entry.
// Start over and Snack break keep progress (and its lg flag), so a replay never logs.
function logWin() {
  if (G.lg) return;
  const info = puzzleInfo(G.pid);
  let st = info?.st;
  if (st == null && !G.wild && !G.zoom) { try { st = grade(G.n, G.reg).steps; } catch {} }
  // A Zoomies run logs once for its 3 laps (stats.js): total tenths, each lap, spin-outs, sizes, ballast, and
  // (v1.70) cu for a catch-up: started after its day, or finished after its 3 am.
  const Z = G.zoom;
  if (Z && nowLocal() >= zoomDeadline(G.key)) Z.late = true;
  const zoom = Z ? { tt: Math.round(G.elapsed * 10), sp: Z.splits.map((c, k) => c - (Z.splits[k - 1] || 0)), sh: Z.sh, ns: Z.laps.map((b) => b.n), bal: Z.bal, cu: Z.late } : null;
  const p = { lg: 0 };
  G.logged = logSolve(db, p, { pid: G.pid, solvedAt: G.solvedAt, at: new Date().toISOString(), n: G.n, st, elapsed: G.elapsed, mistakes: G.mistakes, hints: G.hints, ct: G.ct,
    autoPaws: db.settings.autoPaws, relaxed: Z ? false : db.settings.relaxed, worn: db.worn, v: VERSION, flips: G.wild ? G.wild.flips : null, flipsEst: G.wild?.fe, partial: G.ps, zoom, pounce: { po: G.po, pch: G.pch, pwa: G.pwa } });
  G.lg = p.lg;
}

// The ghost on the win sheet (v1.57): every 5th hold of a re-climb, how this pass compares with the last.
function ghostLine() {
  const g = G.logged && ghostLap(db.log, G.logged);
  if (!g) return '';
  const m = modeOf(String(G.pid).split(':')[0]);
  if (!timedFor(m)) return `<div class="ghostl">👻 Hold ${g.hold}: <b>${g.diff < 0 ? 'faster than' : g.diff > 0 ? 'slower than' : 'tied with'}</b> your last climb${g.diff < 0 ? '!' : ''}</div>`;
  const d = Math.abs(g.diff), how = g.diff < 0 ? `${clock(d)} ahead of` : g.diff > 0 ? `${clock(d)} behind` : 'tied with';
  return `<div class="ghostl">👻 Hold ${g.hold}: <b>${how}</b> your last climb<span>${clock(g.now)} vs ${g.bf ? '≈' : ''}${clock(g.then)}</span></div>`;
}

// ---------- coin math on the win sheet (v1.51) ----------
const fmtN = (n) => Number(n).toLocaleString('en-US');
const CLIMB_LABEL = { kc: '🐣 Chill', c: '🌈 Cozy', hc: '🔥 Hard', xc: '⚡ Extreme' };
const modeName = (pre) => MODES[modeOf(pre)]?.label.split(' ').slice(1).join(' ') || '';
// "Extreme hold 87", "Cozy daily", "Past day", "Hard bonus yard 17".
function payLabel(pid) {
  const [pre, key] = pid.split(':'), k = kindOf(pre);
  if (k === 'd') return key === prog(pid)?.solvedAt ? `${modeName(pre)} daily` : 'Past day';
  if (k === 'c') return `${modeName(pre)} hold ${key}`;
  if (k === 'b') return `${modeName(pre)} bonus yard ${key}`;
  return '';
}
// The sum shown under the coins, one line per part (v1.62: the sum gets its own line so it never wraps
// mid-sum): "Extreme hold 87" / "31 × 75% (1 mistake) = 23", "Clean! Extreme hold 87" / "31",
// "+8 for improving" / "Extreme hold 87 now pays 31", "Already paid" / "your best paid 31".
const payLines = (...parts) => parts.map((t) => `<em class="pl">${t}</em>`).join('');
function payMath(e, pid = G.pid) {
  if (!e.full) return '';
  const lbl = payLabel(pid), m = e.mistakes;
  if (e.prev && !e.coins) return payLines('Already paid', `your best paid ${fmtN(e.prev)}`);
  if (e.prev) return payLines(`+${fmtN(e.coins)} for improving`, `${lbl} now pays ${fmtN(e.prev + e.coins)}`);
  if (e.pct === 100) return m ? payLines(lbl, `${fmtN(e.full)} (mistakes are free here!)`) : payLines(`Clean! ${lbl}`, fmtN(e.full));
  return payLines(lbl, `${fmtN(e.full)} × ${e.pct}% (${m >= 3 ? '3+ mistakes' : `${m} mistake${m === 1 ? '' : 's'}`}) = ${fmtN(e.prev + e.coins)}`);
}
function earnBlock(e) {
  const math = payMath(e);
  if (!e.coins && !e.weekly && !e.summit) return math ? `<div class="earn small" id="earn">${math}</div>` : '';
  return `<div class="earn" id="earn">${coinIcon()} +${fmtN(e.coins + e.weekly + e.summit + (e.pounce || 0))} coins<span>${math}</span>${e.pounce ? `<span id="pbonus">🐾 Pounce +${fmtN(e.pounce)} (${G.pn.deep} corgis × ${POUNCE.pct}%)</span>` : ''}${e.summit ? `<span>🏔️ Summit bonus +${fmtN(e.summit)}</span>` : ''}${e.weekly ? `<span>+${e.weekly} weekly bonus! 5 days this week 🌟</span>` : ''}</div>`;
}

// ---------- coin parties (v1.51) ----------
// A full-screen celebration on the Wild Week party's overlay: the spinning burst, falling coins and
// confetti, a bouncing Cheddar and a coin count-up. Used for the summit bonus and the one-time raise.
// rows: HTML for the card's middle; buttons: [[id, label, alt?, fn]]. Reduced motion: just the card.
function coinParty({ title, total, sub, rows = '', buttons, cls = '' }) {
  partyStop?.();
  const rm = reduceMotion(), el = document.createElement('div');
  el.className = `wparty cparty${cls ? ` ${cls}` : ''}${rm ? ' still' : ''}`;
  el.innerHTML = `${rm ? '' : '<div class="wburst"></div><div class="wfly" id="cfly"></div>'}
    <div class="wwin cwin" role="dialog" aria-label="${esc(title)}">
      <div class="wdog">${cheddarLoaf(dressed())}</div>
      <h2>${title}</h2>
      <div class="wcoins"><b>+<span id="ccount">${rm ? fmtN(total) : 0}</span> ${coinIcon(true)}</b>${sub ? `<small>${sub}</small>` : ''}</div>
      ${rows}
      ${buttons.map(([id, label, alt]) => `<button class="cta${alt ? ' alt' : ''}" id="${id}">${label}</button>`).join('')}
    </div>`;
  document.body.appendChild(el);
  document.body.classList.add('sheeted');
  if (!rm) {
    let h = '';
    for (let k = 0; k < 40; k++) h += `<i class="conf" style="--x:${Math.random() * 100}%;--w:${8 + Math.random() * 10}px;--c:${RAINBOW[k % 6]};--t:${2 + Math.random() * 2.5}s;--d:${-Math.random() * 4}s;--r:${(Math.random() > 0.5 ? 1 : -1) * (200 + Math.random() * 500)}deg"></i>`;
    for (let k = 0; k < 22; k++) h += `<div class="fly wf ccoin" style="--x:${Math.random() * 94}%;--w:${24 + Math.random() * 22}px;--t:${2.2 + Math.random() * 2.4}s;--d:${-Math.random() * 5}s;--r:${(Math.random() > 0.5 ? 1 : -1) * 540}deg">${coinIcon(true)}</div>`;
    $('cfly').innerHTML = h;
    // Count up over about 1.6 s once the card has popped in (ease-out, so big numbers finish together).
    const t0 = performance.now() + 1100, dur = 1600;
    const step = (t) => {
      const x = $('ccount'); if (!x) return;
      const f = Math.min(1, Math.max(0, (t - t0) / dur));
      x.textContent = fmtN(Math.round(total * (1 - (1 - f) ** 3)));
      if (f < 1) requestAnimationFrame(step); else { x.parentElement.classList.add('done'); if (navigator.vibrate) navigator.vibrate([40, 40, 90]); }
    };
    requestAnimationFrame(step);
    // The rows slide in one after another.
    el.querySelectorAll('.crow').forEach((r, i) => (r.style.animationDelay = `${1.3 + i * 0.18}s`));
  }
  partyStop = () => { el.remove(); document.body.classList.remove('sheeted'); partyStop = null; };
  for (const [id, , , fn] of buttons) $(id).onclick = () => { partyStop?.(); fn?.(); };
}
// The summit of a Climb: a one-time bonus, never reduced by mistakes.
function summitParty(bonus, done) {
  const climb = MODES[mode()].c;
  coinParty({ title: 'Summit! 🏔️', total: bonus,
    sub: `${CLIMB_LABEL[climb]} Climb: all ${CLIMB_HOLDS[climb]} holds climbed. A one-time summit bonus!`,
    buttons: [['cp-ok', 'Woohoo! 🎉', false, done]] });
}
// The one-time raise (v1.51): what the player has climbed so far and what each Climb earned.
// replay (v1.61): Settings' button shows it again, rebuilt; nothing is paid or saved.
function raiseParty(r = db.raiseDue, replay = false) {
  const kid = isKid();
  const solved = (pre) => Object.keys(db.progress).filter((k) => k.startsWith(pre + ':') && (db.progress[k]?.solved || db.paid[k])).length;
  const dailies = Object.keys(db.progress).filter((k) => kindOf(k.split(':')[0]) === 'd' && db.progress[k]?.solvedAt).length;
  const yards = Object.keys(db.progress).filter((k) => kindOf(k.split(':')[0]) === 'b' && db.progress[k]?.solvedAt).length;
  const rows = r.climbs.map((c) => {
    const total = CLIMB_HOLDS[c.climb], done = Math.min(total, solved(c.climb)), pct = Math.round((done / total) * 100);
    return `<div class="crow"><div class="ctop"><b>${CLIMB_LABEL[c.climb]} Climb</b><span>${c.coins ? `+${fmtN(c.coins)}` : ''}</span></div>
      <div class="cbar"><i style="--p:${pct}%"></i></div><small>${done === total ? 'Summit reached! 🏔️' : `${done} of ${total} holds climbed`}</small>
      ${c.summit ? `<div class="csum">🏔️ Summit bonus <b>+${fmtN(c.summit)}</b></div>` : ''}</div>`;
  }).join('');
  const trail = [dailies && `${fmtN(dailies)} dail${dailies === 1 ? 'y' : 'ies'}`, yards && `${fmtN(yards)} bonus yard${yards === 1 ? '' : 's'}`].filter(Boolean);
  coinParty({ title: 'Coins got a raise!', total: r.coins,
    sub: replay ? 'for the Climbs you\'d already done (a replay: already in your coins)' : 'for the Climbs you\'ve already done',
    rows: `<div class="crows">${rows}</div>
      ${trail.length ? `<p class="ctrail">Plus ${trail.join(' and ')} solved. What a trail, ${esc(nm())}! 🐾</p>` : ''}
      <p class="cnew">${kid ? 'Puzzles pay more now, and higher holds pay the most!' : 'From now on everything pays double, higher holds pay more, and each mistake costs a share (1 → 75%, 2 → 50%, 3+ → 25%). Beat your own result to earn the difference.'}</p>`,
    buttons: [['cp-closet', `Shop the closet ${closetIcon()}`, false, () => renderCloset()], ['cp-ok', 'Later', true, () => renderHome()]] });
  if (!replay) { delete db.raiseDue; save(); } // shown: now it's done
}

// ---------- the Wild win party ----------
// Longer than the normal win, and it builds with the tier ("it's much harder after all"):
// 1. on the board (about 2.5 s): the rainbow wave twice, every corgi hops, sparkles burst out;
// 2. the overlay: a spinning rainbow burst, falling confetti and flying party-hat corgis that rain
//    down spinning and zoom across (Cozy 14, Hard 24, Extreme 36); the card pops in 1 s later;
// 3. Extreme adds fireworks on one canvas behind the card;
// 4. everything keeps going until a button is tapped. Reduced motion: just the card and numbers.
const RAINBOW = ['#FF5FA8', '#FF9F45', '#FFD23C', '#3FD98B', '#46B3FF', '#9B6BFF'];
let partyStop = null;
function wildNext(date, tier) {
  const k = WILD_TIERS.findIndex((x) => x.id === tier), t = todayISO();
  // The tier this solve just opened, else the first open, unsolved Wild puzzle (earliest day first).
  const up = WILD_TIERS[k + 1];
  if (up && wildOpen(db, date, up.id, t) && !prog(WP(up.id, date))?.solved) return { date, tier: up.id };
  return wildOpenList(t)[0] || null;
}
function wildWin(earned, got) {
  const t = wildTier(G.wild.tier), maps = G.wild.maps.length, pid = G.pid, date = G.key;
  drawChips(); drawWildTimer();
  if ($('wpause')) $('wpause').innerHTML = SHARE_BTN; // the board's Pause becomes Share
  say('Every corgi is cozy on every map! 🎉');
  const rm = reduceMotion();
  boardParty();
  // Sparkles bursting out of the whole board, twice.
  const burst = () => { const r = $('board')?.getBoundingClientRect(); if (r) wildSparks(r, 30); };
  if (!rm) { burst(); setTimeout(burst, 1200); }
  const shades = got.filter((g) => g.kind === 'shades');
  const next = wildNext(date, t.id);
  const elapsed = G.elapsed, mistakes = G.mistakes;
  setTimeout(() => {
    if (G?.pid !== pid || !$('play').classList.contains('on')) { if (shades.length) shadesSheet(shades); return; } // they already left the board
    const clean = mistakes === 0, base = t.daily * 2, bonus = clean ? WILD_CLEAN : 0;
    const count = wildCount(db, t.id), owned = db.owned.includes(t.prize);
    const look = { ...dressed(), head: partyHat };
    const parts = earned.coins ? `${t.name} ${t.daily} × 2 = ${base}${clean ? `, clean bonus 3 × 2 = ${bonus}` : ''}` : 'Already paid: a replay earns nothing new';
    const nextBtn = next ? `<button class="cta" id="wp-next">Wild ${wildTier(next.tier).name} for ${dayShort(next.date)} ▶</button>` : '';
    const el = document.createElement('div');
    el.id = 'wparty';
    el.className = `wparty t-${t.id}${rm ? ' still' : ''}`;
    el.innerHTML = `<div class="wburst"></div>${t.id === 'extreme' && !rm ? '<canvas class="fw" id="fw"></canvas>' : ''}<div class="wfly" id="wfly"></div>
      <div class="wwin" role="dialog" aria-label="Wild win">
        <div class="wdog">${cheddarLoaf(look)}</div>
        <h2>WILD WIN!</h2>
        <p>One answer, ${maps} maps, all solved in <b>${clock(elapsed)}</b> with ${mistakes} mistake${mistakes === 1 ? '' : 's'}.</p>
        <div class="wcoins"><b>+<span id="wcount">${rm ? earned.coins : 0}</span> ${coinIcon(true)}</b><small>${parts}</small></div>
        <div class="wprog">${shadesHead(t.prize)}<div><b>${item(t.prize).name}: ${Math.min(7, count)} of 7</b>${pips(count)}<small>${owned ? 'Earned! They\'re yours forever. 🎉' : `Solve all 7 ${t.name} Wild puzzles by ${WILD.ends}`}</small></div></div>
        ${db.settings.research ? ratingRow() : ''}
        ${nextBtn}<button class="cta alt" id="wp-share">📤 Share</button><button class="cta ${next ? 'alt' : ''}" id="wp-home">Home</button>
      </div>`;
    document.body.appendChild(el);
    if (!rm) partyPieces(t.id);
    if (navigator.vibrate) navigator.vibrate([60, 50, 60, 50, 160]); // once
    // Coin count-up, after the card pops in.
    if (!rm && earned.coins) setTimeout(() => { let c = 0; const step = setInterval(() => { c = Math.min(earned.coins, c + 1); const x = $('wcount'); if (!x) return clearInterval(step); x.textContent = c; if (c >= earned.coins) clearInterval(step); }, 45); }, 1100);
    let fw = null;
    if ($('fw')) fw = fireworks($('fw'));
    partyStop = () => { if (fw) fw(); el.remove(); partyStop = null; };
    const leave = (go) => () => { partyStop?.(); shades.length ? shadesSheet(shades, go) : go(); };
    $('wp-home').onclick = leave(renderHome);
    $('wp-share').onclick = () => shareWin(t.id, date);
    if (next) $('wp-next').onclick = leave(() => play(WP(next.tier, next.date)));
    el.querySelectorAll('.rate button').forEach((b) => (b.onclick = () => {
      if (G?.pid === pid) { G.rating = Number(b.dataset.r); persist(); }
      el.querySelectorAll('.rate button').forEach((x) => x.classList.toggle('on', x === b));
    }));
  }, rm ? 700 : 2500);
}
function wildSparks(rect, count) {
  for (let k = 0; k < count; k++) {
    const sp = document.createElement('div'), a = Math.random() * Math.PI * 2, d = rect.width * (0.35 + Math.random() * 0.5);
    sp.className = 'spark';
    sp.style.cssText = `left:${rect.left + rect.width / 2}px;top:${rect.top + rect.height / 2}px;--dx:${Math.cos(a) * d}px;--dy:${Math.sin(a) * d}px;--sz:${10 + Math.random() * 12}px;background:${SPARK_COLORS[k % SPARK_COLORS.length]};animation-delay:${Math.random() * 300}ms`;
    document.body.appendChild(sp);
    setTimeout(() => sp.remove(), 1600);
  }
}
// Confetti and flying corgis: CSS transforms only. Half rain down spinning, half zoom across
// (left to right and right to left, at different heights and speeds, like the zoomies).
function partyPieces(tier) {
  const box = $('wfly'), n = { cozy: 14, hard: 24, extreme: 36 }[tier];
  const head = cheddarHead({ ...headLook(), head: partyHat });
  let html = '';
  for (let k = 0; k < 60; k++) html += `<i class="conf" style="--x:${Math.random() * 100}%;--w:${8 + Math.random() * 10}px;--c:${RAINBOW[k % 6]};--t:${2 + Math.random() * 2.5}s;--d:${-Math.random() * 4}s;--r:${(Math.random() > 0.5 ? 1 : -1) * (200 + Math.random() * 500)}deg"></i>`;
  for (let k = 0; k < n; k++) {
    const w = 34 + Math.random() * 30;
    if (k % 2 === 0) html += `<div class="fly wf" style="--x:${Math.random() * 92}%;--w:${w}px;--t:${2.6 + Math.random() * 2.4}s;--d:${-Math.random() * 5}s;--r:${(Math.random() > 0.5 ? 1 : -1) * 720}deg">${head}</div>`;
    else html += `<div class="fly wz${k % 4 === 1 ? ' rtl' : ''}" style="--y:${4 + Math.random() * 84}%;--w:${w}px;--t:${2.2 + Math.random() * 2.6}s;--d:${-Math.random() * 4}s">${head}</div>`;
  }
  box.innerHTML = html;
}
// Extreme fireworks on one canvas: a rising trail, then a ring of sparks that fall and fade. About one
// every 0.5 s for the first 6 s, a three-burst finale, then one every 1.5-2 s. Returns a stop function.
function fireworks(cv) {
  const ctx = cv.getContext('2d'), dpr = Math.min(2, devicePixelRatio || 1);
  let W = 0, H = 0;
  const size = () => { W = cv.clientWidth; H = cv.clientHeight; cv.width = W * dpr; cv.height = H * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0); };
  size();
  const cols = ['#FF5FA8', '#FF9F45', '#FFE14D', '#3FD98B', '#46B3FF', '#B36BFF', '#FFFFFF'];
  const rockets = [], sparks = [], t0 = performance.now();
  // Once the card is up it covers most of a phone, so bursts go where they can be seen: the band
  // above the card (mostly) or below it. Before it pops in, anywhere in the top half.
  const target = () => {
    const card = cv.parentElement.querySelector('.wwin')?.getBoundingClientRect(), box = cv.getBoundingClientRect();
    if (!card || (performance.now() - t0) < 1000) return H * (0.12 + Math.random() * 0.33);
    const top = card.top - box.top, bottom = box.bottom - card.bottom;
    if (top > 50 && (bottom < 70 || Math.random() < 0.65)) return 14 + Math.random() * (top - 24);
    if (bottom > 70) return card.bottom - box.top + 30 + Math.random() * (bottom - 50);
    return H * (0.06 + Math.random() * 0.1);
  };
  const launch = (big = false) => rockets.push({ x: W * (0.1 + Math.random() * 0.8), y: H + 10, ty: target(), v: H / (0.9 + Math.random() * 0.3), c: cols[Math.floor(Math.random() * 6)], big });
  const pop = (r) => {
    const k = r.big ? 90 : 56, sp = (r.big ? 230 : 160) * (0.85 + Math.random() * 0.3);
    for (let i = 0; i < k; i++) { const a = (i / k) * Math.PI * 2, v = sp * (0.7 + Math.random() * 0.3); sparks.push({ x: r.x, y: r.ty, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 1, c: Math.random() < 0.3 ? cols[Math.floor(Math.random() * 7)] : r.c }); }
  };
  let last = t0, nextAt = 0, finale = false, raf = 0, stopped = false;
  const frame = (now) => {
    if (stopped) return;
    raf = requestAnimationFrame(frame);
    if (document.hidden) { last = now; return; }
    const dt = Math.min(0.05, (now - last) / 1000), el = (now - t0) / 1000;
    last = now;
    if (cv.clientWidth !== W || cv.clientHeight !== H) size();
    if (el >= nextAt) {
      if (el < 6) { launch(); nextAt = el + 0.5; }
      else if (!finale) { finale = true; launch(true); setTimeout(() => launch(true), 180); setTimeout(() => launch(true), 360); nextAt = el + 2; }
      else { launch(); nextAt = el + 1.5 + Math.random() * 0.5; }
    }
    ctx.clearRect(0, 0, W, H);
    ctx.lineCap = 'round';
    for (let i = rockets.length - 1; i >= 0; i--) {
      const r = rockets[i], y0 = r.y;
      r.y -= r.v * dt;
      ctx.strokeStyle = r.c; ctx.lineWidth = 4; ctx.globalAlpha = 0.95;
      ctx.beginPath(); ctx.moveTo(r.x, Math.min(H, y0 + 26)); ctx.lineTo(r.x, r.y); ctx.stroke();
      if (r.y <= r.ty) { pop(r); rockets.splice(i, 1); }
    }
    for (let i = sparks.length - 1; i >= 0; i--) {
      const p = sparks[i];
      p.vx *= 1 - 1.6 * dt; p.vy = p.vy * (1 - 1.6 * dt) + 140 * dt; // drag and gravity
      p.x += p.vx * dt; p.y += p.vy * dt; p.life -= dt / 1.4;
      if (p.life <= 0) { sparks.splice(i, 1); continue; }
      ctx.globalAlpha = Math.max(0, p.life); ctx.fillStyle = p.c;
      ctx.beginPath(); ctx.arc(p.x, p.y, 3.6, 0, Math.PI * 2); ctx.fill();
      ctx.globalAlpha = Math.max(0, p.life) * 0.25; // soft glow
      ctx.beginPath(); ctx.arc(p.x, p.y, 8, 0, Math.PI * 2); ctx.fill();
    }
    ctx.globalAlpha = 1;
  };
  raf = requestAnimationFrame(frame);
  return () => { stopped = true; cancelAnimationFrame(raf); };
}
// "New shades!": after the party, one sheet per pair, with Wear them / Later.
function shadesSheet(list, done) {
  const [{ it }, ...rest] = list;
  const next = () => { closeSheet(); if (rest.length) shadesSheet(rest, done); else if (done) done(); };
  sheet(`<div class="wnew">${cheddarLoaf({ ...dressed(), face: it.art })}</div>
    <h3>New shades! 🕶️</h3>
    <p><b>${it.name}</b> are yours: a Wild Week 2026 prize, for all 7 ${wildTier(it.prize).name} Wild puzzles. They can't be bought, and they stay in your closet forever.</p>
    <button class="cta" id="sh-wear">Wear them</button><button class="cta alt" id="sh-later">Later</button>`);
  $('sh-wear').onclick = () => { db.worn.face = it.id; save(); next(); };
  $('sh-later').onclick = next;
}

// ---------- the Zoomies finish ----------
// The board party, then the finish overlay (a checkered burst, confetti and goggled corgis zooming across;
// push 2 brings the full finish party with its art), then the finish card: the total, the lap splits,
// 💥 spin-outs or ✨ clean, today's coin ladder ("paid with the results after 3 am"), prize progress and the
// series score. Buttons: the next open run, 👪 See today's race, Home.
function zoomWin(got) {
  const Z = G.zoom, m = zoomMode(Z.md), pid = G.pid, date = G.key, tt = Math.round(G.elapsed * 10);
  const sp = Z.splits.map((c, k) => c - (Z.splits[k - 1] || 0));
  drawLaps();
  say('🏁 Finished! Every lap done.');
  const rm = reduceMotion();
  boardParty();
  const prizes = got.filter((g) => g.kind === 'zprize');
  const next = zoomNext(nowLocal(), pid);
  // v1.65: Cheddar's victory lap in his kart (Reduce Motion skips it), then the finish card.
  kartLap(pid, rm, () => {
    if (G?.pid !== pid || !$('play').classList.contains('on')) { if (prizes.length) zprizeSheet(prizes); return; }
    const [win, fin] = ZOOM_LADDER_OF(date), c = zoomCount(db, m.id), z = zb(), ser = seriesLine(z, m.id);
    const lateRun = zoomFinal(date, nowLocal()); // a catch-up (v1.70): its day's results are already out, so it pays once it posts
    const look = { ...dressed(), face: item('zgoggles').art };
    const el = document.createElement('div');
    el.id = 'wparty';
    el.className = `wparty zparty${rm ? ' still' : ''}`;
    el.innerHTML = `<div class="wburst"></div><div class="wfly" id="wfly"></div>
      <div class="wwin zwin" role="dialog" aria-label="Run finished">
        <div class="zchk"></div>
        <div class="wdog">${cheddarLoaf(look)}</div>
        <h2>FINISH!</h2>
        <p class="zsub">${m.label} run · ${dayShort(date)} ${dayMonth(date)}</p>
        <div class="ztime">${tclock(tt)}</div>
        <div class="zsplits">${sp.map((t, k) => `<span><small>Lap ${k + 1} · ${Z.laps[k].n}×${Z.laps[k].n}</small><b>${tclock(t)}</b></span>`).join('')}</div>
        <div class="zclean${Z.sh ? ' hit' : ''}">${Z.sh ? `💥 ${Z.sh} spin-out${Z.sh === 1 ? '' : 's'}` : '✨ Clean run!'}${Z.bal ? ` · 🎒 ${clock(Z.bal / 10)} ballast` : ''}</div>
        <div class="wcoins zladder"><b>${coinIcon(true)} ${win}${fin ? ` <span>/ ${fin}</span>` : ''}</b><small>${lateRun ? `${dayShort(date)}'s race` : 'Today\'s race'}: ${win} to the winner${fin ? `, ${fin} to every other finisher` : ''}. ${lateRun ? 'Paid as soon as it\'s on the family board.' : 'Paid with the results after 3 am.'}</small></div>
        <div class="wprog zprog"><span class="shead zpawt">${pawSvg(m.paw)}</span><div><b>${item(`paw:${m.paw}`).name}: ${Math.min(7, c)} of 7</b>${pips(c)}<small>${db.owned.includes(`paw:${m.paw}`) ? 'Earned! It\'s yours forever. 🎉' : `Finish all 7 ${m.name} runs`}</small>
          ${date === ZOOM.start && db.owned.includes('zgoggles') ? '<small>🥽 Racing goggles: earned!</small>' : ''}<small>🏆 Best of 7${ser ? `: ${ser}` : ': results each morning'}</small></div></div>
        ${next ? `<button class="cta" id="zw-next">▶ ${zoomMode(next.split(':')[0]).label} run${next.split(':')[1] !== nowLocal().slice(0, 10) ? ` (${dayShort(next.split(':')[1])})` : ''}</button>` : ''}
        <button class="cta alt" id="zw-race">👪 ${lateRun ? 'See the race' : 'See today\'s race'}</button><button class="cta ${next ? 'alt' : ''}" id="zw-home">Home</button>
      </div>`;
    document.body.appendChild(el);
    if (!rm) zoomPieces();
    if (navigator.vibrate) navigator.vibrate([60, 50, 60, 50, 160]);
    partyStop = () => { el.remove(); partyStop = null; };
    const leave = (go) => () => { partyStop?.(); prizes.length ? zprizeSheet(prizes, go) : go(); };
    $('zw-home').onclick = leave(() => renderZoom());
    $('zw-race').onclick = leave(() => { famView = 'fam'; renderRecords(m.id); });
    if (next) $('zw-next').onclick = leave(() => play(next));
  });
}
// Cheddar's victory lap (v1.65, Jonathan: "maybe Cheddar should drive around the board at the end instead of our
// rainbow flyby?"): his red kart, goggles on over his hat, loops the board just inside its edge, counter-clockwise
// from the middle of the bottom edge (a loop-the-loop: wheels always on the edge, so he's upside down along the
// top), skidding a little at each corner. As he crosses the start line again the checkered flag waves, then the
// finish card. Transform and opacity only; about 2.6 s for the lap. Reduce Motion: no lap, the card after 0.7 s.
const KART_LAP = 2600, KART_FLAG = 600;
function kartLap(pid, rm, done) {
  const b = $('board'), r = b?.getBoundingClientRect();
  const go = () => { if (G?.pid === pid) done(); };
  if (rm || !r || !r.width) return setTimeout(go, rm ? 700 : 1800);
  const kw = Math.round(Math.max(60, Math.min(84, r.width * 0.21))), kh = Math.round(kw / KART_RATIO);
  const box = document.createElement('div');
  box.className = 'klap';
  box.style.cssText = `left:${r.left}px;top:${r.top}px;width:${r.width}px;height:${r.height}px`;
  box.innerHTML = `<div class="kline"></div><div class="kflag">${FLAG.replace(/zchk/g, 'kchk')}</div><div class="kcar" style="width:${kw}px;height:${kh}px">${kartSvg({ ...dressed(), face: item('zgoggles').art })}</div>`;
  document.body.appendChild(box);
  const car = box.querySelector('.kcar'), W = r.width, H = r.height, inset = kh / 2 + 2, c = kw / 2 + 4;
  // Points along the lap: [x, y, angle, share of the time]. Corners: a quick turn with a 14° skid past it.
  const P = (x, y, a) => `translate(${(x - kw / 2).toFixed(1)}px, ${(y - kh / 2).toFixed(1)}px) rotate(${a}deg)`;
  const L = inset, R = W - inset, T = inset, B = H - inset, mid = W / 2;
  const pts = [
    [mid, B, 0], [R - c, B, 0], [R - c * 0.45, B - 2, -40], [R + 2, B - c * 0.6, -104], [R, B - c, -90],
    [R, T + c, -90], [R - 2, T + c * 0.45, -130], [R - c * 0.6, T - 2, -194], [R - c, T, -180],
    [L + c, T, -180], [L + c * 0.45, T + 2, -220], [L - 2, T + c * 0.6, -284], [L, T + c, -270],
    [L, B - c, -270], [L + 2, B - c * 0.45, -310], [L + c * 0.6, B + 2, -374], [L + c, B, -360],
    [mid, B, -360], [mid + c * 0.5, B, -360],
  ];
  // Time by distance, corners a little slower than the straights.
  const d = pts.map((p, k) => (k ? Math.hypot(p[0] - pts[k - 1][0], p[1] - pts[k - 1][1]) * (Math.abs(p[2] - pts[k - 1][2]) > 20 ? 1.6 : 1) : 0));
  const tot = d.reduce((a, x) => a + x, 0);
  let acc = 0;
  const frames = pts.map((p, k) => { acc += d[k]; return { transform: P(p[0], p[1], p[2]), offset: acc / tot }; });
  frames[frames.length - 1].opacity = 1;
  const anim = car.animate(frames, { duration: KART_LAP + 300, easing: 'linear', fill: 'forwards' });
  // The flag waves as he crosses the line (where the lap's last straight meets the middle of the bottom).
  const cross = (frames[frames.length - 2].offset) * (KART_LAP + 300);
  setTimeout(() => box.classList.add('wave'), cross - 120);
  anim.onfinish = () => { car.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 260, fill: 'forwards' }); };
  setTimeout(() => { box.classList.add('out'); setTimeout(() => box.remove(), 400); go(); }, KART_LAP + 300 + KART_FLAG);
}
const KART_RATIO = 262 / 182; // kartSvg's viewBox
const ZOOM_LADDER_OF = (date) => [zoomLadder(date, 1), zoomLadder(date, 2)];
// Confetti in checkered black and white plus the race colors (v1.65: Cheddar's kart lap is the big moment, so
// no corgis zoom across the card any more).
function zoomPieces() {
  const box = $('wfly');
  const cols = ['#2B1830', '#FFFFFF', '#2B1830', '#FFFFFF', '#FF5FA8', '#FF9F45', '#9B6BFF', '#FFD23C'];
  let html = '';
  for (let k = 0; k < 60; k++) html += `<i class="conf${k % 3 ? '' : ' chk'}" style="--x:${Math.random() * 100}%;--w:${8 + Math.random() * 10}px;--c:${cols[k % 8]};--t:${2 + Math.random() * 2.5}s;--d:${-Math.random() * 4}s;--r:${(Math.random() > 0.5 ? 1 : -1) * (200 + Math.random() * 500)}deg"></i>`;
  box.innerHTML = html;
}

// ---------- the Family view's Zoomies card (Dec 14 to Jan 1, each mode tab) ----------
// Today's run (hidden until you finish it, with Start today's run), what's left to catch up on (v1.70: who has
// finished those, but no times), the results (the winner, time, margin; "so far" while a catch-up could still
// change one), and the series.
function zoomFamCard(md) {
  const z = famBoard?.zoom;
  if (!z) return '';
  const me = famBoard.me, now = nowLocal(), t = now.slice(0, 10), m = zoomMode(md), over = zoomOverNow(now);
  // A day's times show once I've raced it, or the week is over (v1.70). A board older than v1.70 sends them after
  // 3 am, so the app holds them back itself while I can still catch up on that day.
  const seeIt = (r) => !!r?.mine || over;
  const row = (x, sub = '') => famRow(famBoard, x, x.hid ? '✓' : tclock(x.t), x.hid ? 'finished, time hidden' : sub || (x.sh ? `💥 ${x.sh} spin-out${x.sh === 1 ? '' : 's'}` : '✨ clean'), x.hid ? '<i class="rold">time hidden</i>' : x.bal ? `<i class="rold">🎒 ${clock(x.bal / 10)}</i>` : '', x.fit || famFit(x.p));
  let h = `<div class="rcard fcard zfcard" style="--tc:${m.color}"><h4>🏁 Zoomies · ${m.name}</h4>`;
  // Today's run, during the week.
  const r0 = zoomOn(t) ? zoomDay(z, t, md) : null;
  if (r0 && !r0.final) {
    const st = zoomState(db, `${m.pre}:${t}`, now);
    h += `<div class="zfh">Today · ${dayMonth(t)}${r0.mine ? ' · <span>results at 3 am</span>' : ''}</div>`;
    if (!r0.mine) h += '<p class="fhide">🙈 Times stay hidden until you finish your run.</p>';
    if (['open', 'resume'].includes(st) && !zoomEnded()) h += `<button class="cta fplay" data-zgo="${m.pre}:${t}">${st === 'open' ? 'Start today\'s run 🏁' : 'Finish your run 🏁'}</button>`;
    h += r0.rows.length ? r0.rows.map((x) => row(seeIt(r0) ? x : { p: x.p, fit: x.fit, hid: 1 })).join('') : '<p class="rnone">Nobody has finished yet. Be first!</p>';
  }
  // v1.70: the races of earlier days still to catch up on in this mode, oldest first.
  const cl = zoomCatch(now).filter((x) => x.md === md);
  if (cl.length) {
    h += `<div class="zfh">Catch up · <span>until ${ZOOM.graceShort}</span></div>
      <p class="fhide">⏪ ${cl.length === 1 ? 'One race' : `${cl.length} races`} to catch up on: ${cl.map((x) => dayShort(x.date)).join(', ')}. It counts for its own day, and times stay hidden until you race it.</p>`;
    for (const x of cl) {
      const others = (zoomDay(z, x.date, md)?.rows || []).filter((y) => y.p !== me);
      if (others.length) h += `<div class="zfday zhid"><b>${dayShort(x.date)}</b><span>🙈 ${others.map((y) => famName(y.p)).join(' & ')} finished · time hidden</span></div>`;
    }
    h += `<button class="cta fplay" data-zgo="${cl[0].pid}">Catch up: ${dayShort(cl[0].date)}'s run 🏁</button>`;
  }
  // Results, newest first: days whose results are out and that I can see.
  const past = zoomDates().filter((d) => { const r = zoomDay(z, d, md); return r?.final && seeIt(r) && r.rows?.length && r.winners?.length; }).reverse();
  if (past.length) h += `<div class="zfh">Results</div>${past.map((d) => {
    const r = zoomDay(z, d, md), w = r.rows[0], second = r.rows[1], prov = zoomKnows() && !r.fixed && !over;
    return `<div class="zfday"><b>${dayShort(d)}</b>${fitHead(w.fit || famFit(w.p))}<span>🏆 ${r.winners.map((p) => (p === me ? 'You' : famName(p))).join(' & ')} <b>${tclock(w.t)}</b>${second && r.winners.length === 1 ? ` · by ${tclock(r.margin)}` : ''}${w.cu ? ' ⏪' : ''}${prov ? ' <i class="zfprov">so far</i>' : ''}</span></div>`;
  }).join('')}`;
  const s = z.series?.[md], champs = over ? s?.champions : null;
  if (s?.rows?.length) h += `<div class="zfser">🏆 Best of 7: <b>${seriesLine(z, md)}</b>${champs ? ` · Champion: <b>${champs.map((p) => (p === me ? 'you' : famName(p))).join(' & ')}</b>` : !over ? ' <i class="zfprov">so far</i>' : ''}</div>`;
  if (over && flierNow()) h += '<button class="cta alt fplay" data-flier>See the flier 🏁</button>';
  h += `<small>3 boards on one clock, the same for everyone. Lowest time wins each day; most wins takes the week. ${over ? 'The week is over: thanks for racing!' : `Missed one? Catch up until ${ZOOM.graceShort}: it counts for its own day.${t >= ZOOM.end ? ` ${zoomFinalLine()}` : ''}`}${z.ballastOn ? ' 🎒 Ballast is on: yesterday\'s winner sits out half the margin.' : ''}</small></div>`;
  return h;
}

// ---------- field research ----------
function ratingRow() {
  return `<div class="rate"><b>How hard was that?</b>
    <div>${[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((r) => `<button data-r="${r}" class="${G.rating === r ? 'on' : ''}">${r}</button>`).join('')}</div>
    <small>1 = way too easy · 10 = brutal</small></div>`;
}
// Board size and grader steps for a puzzle id, from whichever file holds it (null until it's loaded).
// Used by the solve log (stats.js). Dailies past the end of a file wrap like dailyFor.
function puzzleInfo(pid) {
  try {
    const [pre, key] = String(pid).split(':');
    if (kindOf(pre) === 'w') { const t = wildTier(pre), set = t && wildSet(key, t.id); return set ? { n: set.n, st: set.st } : null; }
    if (kindOf(pre) === 'z') { const m = zoomMode(pre), run = m && zoomRun(key, m.id); return run ? { n: run[2].n, st: run.reduce((a, b) => a + b.st, 0) } : null; }
    const m = modeOf(pre), d = m && DATA[m];
    if (!d) return null;
    let p = null;
    if (pre === MODES[m].d) {
      p = d.daily.find((x) => x.date === key);
      if (!p && d.daily.length) { const idx = Math.round((Date.parse(key) - Date.parse(d.daily[0].date)) / 864e5), len = d.daily.length; p = d.daily[((idx % len) + len) % len]; }
    } else if (pre === MODES[m].c) p = d.campaign[Number(key) - 1];
    else if (pre === MODES[m].b) p = bonusBoard(m, Number(key));
    return p ? { n: p.n, st: p.st } : null;
  } catch { return null; }
}
function rawPuzzle(pid) {
  const [pre, key] = pid.split(':');
  if (kindOf(pre) === 'w') { const t = wildTier(pre), set = t && wildSet(key, t.id); return set ? { m: `wild-${t.id}`, ...set, maps: set.r.length } : null; }
  // A Zoomies run (field report mode zoom-<mode>): size = the three laps' sizes, lv the highest, steps added up.
  if (kindOf(pre) === 'z') { const m = zoomMode(pre), run = m && zoomRun(key, m.id); return run ? { m: `zoom-${m.id}`, n: run.map((b) => b.n).join('/'), lv: Math.max(...run.map((b) => b.lv)), st: run.reduce((a, b) => a + b.st, 0) } : null; }
  const m = modeOf(pre);
  const d = DATA[m];
  if (!d) return null;
  const p = kindOf(pre) === 'b' ? bonusBoard(m, Number(key)) : pre === MODES[m].d ? d.daily.find((x) => x.date === key) : d.campaign[Number(key) - 1];
  return p ? { m, ...p } : null;
}
// v1.53: the solve log's first-solve stats for a puzzle, as extra report columns (blank if not logged
// or backfilled from before v1.53).
const LOG_COLS = ['taps', 'corgis', 'paws', 'wrongpaws', 'brainstormwrong', 'pawsback', 'undos', 'answers', 'autopaws', 'relaxed'];
function logCols(pid) {
  const e = (db.log || []).find((x) => x.id === pid && !x.bf);
  return e ? [e.tp, e.cp, e.pw, e.pwx, e.pxb, e.pwr, e.un, e.sa, e.ap, e.rx] : LOG_COLS.map(() => '');
}
function report() {
  const rows = Object.entries(db.progress)
    .filter(([, p]) => p.solved)
    .map(([pid, p]) => ({ pid, p, raw: rawPuzzle(pid) }))
    .filter((x) => x.raw)
    .sort((a, b) => (a.p.solvedAt || '').localeCompare(b.p.solvedAt || ''));
  const lines = rows.map(({ pid, p, raw }) => [raw.m, pid, raw.n, raw.lv, raw.st, p.best != null ? Math.round(p.best) : '', p.mistakes ?? '', p.hints ?? '', p.rating ?? '', p.solvedAt ?? '', raw.ch ?? '', raw.cd ?? '', raw.maps ?? '', p.fl ?? '', ...logCols(pid)].join(','));
  return { count: rows.length, rated: rows.filter((x) => x.p.rating).length,
    text: `Corgidoku field report v${VERSION} · ${nm()} · ${todayISO()} · ${rows.length} solved\nmode,id,size,lv,steps,secs,mistakes,hints,rating,date,chains,depth,maps,flips,${LOG_COLS.join(',')}\n${lines.join('\n')}` };
}
async function sendReport() {
  const r = report();
  try {
    if (navigator.share) { await navigator.share({ title: 'Corgidoku field report', text: r.text }); return; }
  } catch (e) { if (e && e.name === 'AbortError') return; }
  try { await navigator.clipboard.writeText(r.text); sheet(`<h3>Copied!</h3><p>The report is on your clipboard. Paste it into a text.</p><button class="cta" id="okc">OK</button>`); $('okc').onclick = closeSheet; }
  catch { sheet(`<h3>Report</h3><textarea style="width:100%;height:40vh;font:12px ui-monospace,monospace">${r.text}</textarea><button class="cta" id="okc">Done</button>`); $('okc').onclick = closeSheet; }
}

function winLine() {
  if (isKid()) {
    const nm = esc(kidName(player));
    const kid = [`Great job, ${nm}!`, `High paw, ${nm}! 🐾`, 'Cheddar is doing zoomies!', 'Every corgi found a cozy spot!', `${nm}, you're a corgi genius!`];
    return kid[Math.floor(Math.random() * kid.length)];
  }
  const t = todayISO();
  if (t.slice(5) === '06-15' && isHalina()) return `Happy birthday, ${esc(nm())}! Cheddar did birthday zoomies just for you.`;
  if (t >= '2026-11-11' && t <= '2026-11-17' && isHalina()) return 'Rest up! Cheddar says you\'re doing amazing.';
  const lines = ['Cheddar is doing zoomies!', 'Every corgi found a cozy spot.', 'Big brain, tiny legs. Well done!', 'That\'s worth a belly rub.', 'Cheddar is so proud of you!'];
  return lines[Math.floor(Math.random() * lines.length)];
}

// Win show on the board: a rainbow wave rolls across the tiles from the top-left,
// the corgis hop, and each corgi throws off a burst of sparkles.
const SPARK_COLORS = ['#FF5FA8', '#FF9F45', '#FFD23C', '#3FD98B', '#46B3FF', '#9B6BFF', '#FFFFFF'];
function boardParty() {
  const board = $('board'), n = G.n;
  board.classList.add('party');
  [...board.children].forEach((el, i) => {
    el.style.setProperty('--d', `${(Math.floor(i / n) + (i % n)) * 70}ms`);
    el.classList.add('done', 'party');
  });
  setTimeout(() => board.classList.remove('party'), 3200);
  // Party time: every corgi puts on the equipped hat and face item (even with board dress-up off).
  const look = headLook(), hat = look.head || look.face;
  G.cells.forEach((v, i) => {
    if (v !== CORGI) return;
    if (hat) board.children[i].innerHTML = cheddarHead(look);
    const r = board.children[i].getBoundingClientRect();
    const cx = r.left + r.width / 2, cy = r.top + r.height / 2;
    const wave = (Math.floor(i / n) + (i % n)) * 70;
    for (let k = 0; k < 10; k++) {
      const s = document.createElement('div');
      s.className = 'spark';
      const ang = (k / 10) * Math.PI * 2 + Math.random() * 0.5, dist = r.width * (0.7 + Math.random() * 0.6);
      s.style.left = cx + 'px';
      s.style.top = cy + 'px';
      s.style.setProperty('--dx', Math.cos(ang) * dist + 'px');
      s.style.setProperty('--dy', Math.sin(ang) * dist + 'px');
      s.style.setProperty('--sz', 8 + Math.random() * 10 + 'px');
      s.style.background = SPARK_COLORS[(k + i) % SPARK_COLORS.length];
      s.style.animationDelay = wave + 250 + Math.random() * 300 + 'ms';
      document.body.appendChild(s);
      setTimeout(() => s.remove(), 2400);
    }
  });
}

function celebrate() {
  const z = document.createElement('div');
  z.className = 'zoom';
  z.innerHTML = cheddarHead(headLook());
  document.body.appendChild(z);
  setTimeout(() => z.remove(), 2400);
  const emoji = ['💖', '🌈', '💜', '🧡', '✨', '🩷', '💛'];
  for (let k = 0; k < 28; k++) {
    const h = document.createElement('div');
    h.className = 'heart';
    h.textContent = emoji[k % emoji.length];
    h.style.left = Math.random() * 100 + 'vw';
    h.style.animationDuration = 1.8 + Math.random() * 1.8 + 's';
    h.style.animationDelay = Math.random() * 0.6 + 's';
    document.body.appendChild(h);
    setTimeout(() => h.remove(), 4500);
  }
}

// ---------- messages & sheets ----------
let msgTimer = null;
function say(text, alert = false, sticky = false, sniff = false) {
  const m = $('msg');
  if (!m) return;
  m.textContent = text;
  if (sniff && text) m.dataset.sn = '1'; else delete m.dataset.sn;
  delete m.dataset.po; m.classList.remove('po', 'pfirst');
  m.classList.toggle('alert', alert);
  m.classList.toggle('long', text.length > 120);
  clearTimeout(msgTimer);
  // Alerts stay until the next message; friendly chatter fades.
  if (text && !alert && !sticky) msgTimer = setTimeout(() => { if (m.textContent === text && !G?.solved) { m.textContent = ''; pounceShow(); } }, 6000);
  pounceShow(); // Cheddar's dare waits its turn, and comes back when the bubble is free (v1.76)
}
function sheet(html) { $('sheet').innerHTML = html; $('overlay').classList.add('on'); document.body.classList.add('sheeted'); }
function closeSheet() { $('overlay').classList.remove('on', 'top'); document.body.classList.remove('sheeted'); requestAnimationFrame(() => syncPaws(document.querySelector('.screen.on'))); }
$('overlay').onclick = (e) => { if (e.target.id === 'overlay') closeSheet(); };

function confirmSheet(title, body, ok) {
  sheet(`<h3>${title}</h3><p>${body}</p><button class="cta" id="ok">Yes</button><button class="cta alt" id="no">Cancel</button>`);
  $('ok').onclick = () => { closeSheet(); ok(); };
  $('no').onclick = closeSheet;
}

function help(pid) {
  const tour = !db.seenHelp && pid; // the first launch: offer the welcome tour (The rules, then Last spot)
  sheet(`<div style="width:110px;margin:0 auto">${cheddarLoaf(dressed())}</div><h3>How to play</h3>
    <p>Give every corgi a cozy spot:</p>
    <ol>
      <li>One corgi in every <b>row</b></li>
      <li>One corgi in every <b>column</b></li>
      <li>One corgi in every <b>colored yard</b></li>
      <li>Corgis never touch, <b>not even diagonally</b></li>
    </ol>
    <p>Tap a spot to mark it, tap again to take the mark off, and <b>double-tap</b> to place a corgi. Drag to mark lots of spots; start a drag on a paw to erase instead.</p>
    <p>You have two paws. <b>No corgi</b>: you're sure there isn't one here. <b>Maybe</b>: there might be, so try the idea out. Double-tap a paw under the board to clear all its marks.</p>
    <p>${isKid() ? 'Ready for more? Try <b>🌈 Cozy</b> on the home screen.' : mode() === 'extreme' ? '<b>⚡ Extreme</b> boards need a "what if": picture a corgi on a spot, follow the corgis it forces, and if a row, column or yard runs out of room, that spot is out. No guessing needed, just looking ahead.' : mode() === 'hard' ? 'Breezing through? Switch to <b>⚡ Extreme</b> on the home screen.' : 'Want more challenge? Switch to <b>🔥 Hard</b> or <b>⚡ Extreme</b> on the home screen.'}</p>
    ${!isKid() && mode() === 'extreme' ? `<p><b>The Pounce:</b> when only what-ifs are left and 3 or more Maybes are down, Cheddar glows. Hold to pet him and he pounces on every Maybe at once. Find every corgi that's left and the board is done, with ${POUNCE.pct}% extra coins for each one. Miss anything and it all goes flying, like losing all 3 treats.</p>` : ''}
    <p>A wrong corgi costs a treat. Stuck? Tap <b>Sniff</b>: Cheddar shows where to look, and tap again for the answer. Tap <b>Undo</b> to put a clue away. Solving earns coins: higher Climb holds pay more${isKid() && mode() !== 'hard' ? '' : ', and each mistake costs a share of them'}.${mode() === 'hard' || mode() === 'extreme' ? ` In ${MODES[mode()].label} the where-to-look tap costs ${coin(mode() === 'hard' ? 5 : 10)} and the answer ${coin(mode() === 'hard' ? 20 : 40)} more (free on a puzzle you already solved).` : ''}</p>
    ${tour ? `<p>New here? <b>Cheddar's tour</b> walks you through the rules, your two paws and your first trick, with practice boards. About 10 minutes, and it pays ${coin(isKid() ? 50 : 25)}.</p>
    <button class="cta" id="g-tour">Take the tour 🎓</button>` : ''}
    <button class="cta${tour ? ' alt' : ''}" id="gotit">${tour ? 'Just play' : 'Let\'s go!'}</button>
    ${tour ? '' : `<button class="cta alt" id="g-tricks">🎓 Cheddar's tricks</button>`}`);
  $('gotit').onclick = () => { db.seenHelp = true; save(); closeSheet(); };
  if ($('g-tour')) $('g-tour').onclick = () => { db.seenHelp = true; save(); closeSheet(); stopClock(); openLesson(0, { start: 'intro', tour: true, ...fromPuzzle(pid) }); };
  if ($('g-tricks')) $('g-tricks').onclick = () => { closeSheet(); renderTricks(); };
}

// First visit to Extreme: explain the one new idea.
function extremeIntro() {
  sheet(`<div style="width:110px;margin:0 auto">${cheddarLoaf(dressed())}</div><h3>Welcome to Extreme ⚡</h3>
    <p>You climbed all of Hard, so Cheddar dug deeper.</p>
    <p>These boards stall unless you look ahead. Pick a spot and ask <b>"what if a corgi went here?"</b> Follow the corgis it would force. If some row, column or yard ends up with no room, that spot is out.</p>
    <p>Your <b>Maybe</b> paw is made for this: mark the what-if with it, and double-tap Maybe under the board to wipe it when you're done.</p>
    <p>Every board still has one answer and never needs a guess. The Extreme Climb has 120 holds and starts right where Hard got tough.</p>
    <button class="cta" id="gotx">Bring it on</button>`);
  $('gotx').onclick = () => { db.seenExtreme = true; save(); closeSheet(); };
}

// ---------- closet ----------
// Big Cheddar preview on top, tabs below. Tapping an owned item wears it; tapping one you don't
// own previews it, with Buy at the bottom. Scenes and frames come only from the Climb: never a Buy button.
const CLOSET_TABS = [['head', 'Head'], ['neck', 'Neck'], ['face', 'Face'], ['paws', 'Paws'], ['scenes', 'Scenes'], ['frames', 'Frames']];
let closetTab = 'head', closetPick = undefined; // undefined = show what's worn
function wearIt(key, id) {
  if (id) db.worn[key] = id; else delete db.worn[key];
  save(); closetPick = undefined; applyScene(); renderCloset();
}
function renderCloset(tab = closetTab, pickId) {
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

// ---------- the Closet's Paws tab (v1.47) ----------
// The two paws on top (No corgi and Maybe), a little preview board with the chosen paws
// and the motion pattern, the outline for the chosen slot, the Motion patterns, then the catalog by tier.
// Tap a slot, then a paw: an owned paw goes in at once; one you don't own is tried on the preview with Buy.
const PAW_KINDS = ['paw', 'edge', 'motion'];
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
function renderPawCloset() {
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
  const again = (keepPick = false) => { if (!keepPick) closetPick = undefined; renderPawCloset(); };
  C.querySelector('.back').onclick = () => { closetPick = undefined; applyScene(); renderHome(); };
  C.querySelectorAll('.ctab').forEach((b) => (b.onclick = () => renderCloset(b.dataset.t)));
  C.querySelectorAll('.pslot').forEach((b) => (b.onclick = () => { pawSlot = Number(b.dataset.k); again(); }));
  // A paw you own goes into the chosen slot (swapping if it's in another one); others are tried on.
  const putOrTry = (look) => { if (ownsPaw(db, look)) { setPaw(db, pawSlot, look); save(); again(); } else { closetPick = `paw:${look}`; again(true); } };
  C.querySelectorAll('.ptile').forEach((b) => (b.onclick = () => {
    const base = b.dataset.look, cols = pawColors(base).map((c) => c.look);
    if (!ownsPaw(db, base)) return putOrTry(base);
    // A theme you own: keep the color that's in a slot, else the theme's own look.
    putOrTry(cols.find((l) => db.paws.includes(l)) || base);
  }));
  C.querySelectorAll('.csw .sw').forEach((b) => (b.onclick = () => putOrTry(b.dataset.look)));
  C.querySelectorAll('[data-e]').forEach((b) => (b.onclick = () => {
    const e = b.dataset.e || null;
    if (ownsEdge(db, e)) { setEdge(db, pawSlot, e); save(); again(); } else { closetPick = `edge:${e}`; again(true); }
  }));
  C.querySelectorAll('[data-m]').forEach((b) => (b.onclick = () => {
    const m = b.dataset.m;
    if (ownsMotion(db, m)) { setMotion(db, m); save(); again(); } else { closetPick = `motion:${m}`; again(true); }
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

// "New scene: Lava flow!" with a preview and Use it, one sheet per unlock, then done() (the win sheet).
// The launch sync (progress made before scenes existed) shows several at once on one sheet.
function unlockSheet(list, done) {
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
// Swap the frame around the board that's on screen (after "Use it" on the win board).
function applyFrame() {
  const old = $('bframe'), board = $('board');
  if (!old || !board) return;
  const t = document.createElement('div');
  t.innerHTML = frameWrap(wornFrame(), '', { id: 'bframe' });
  const el = t.firstElementChild;
  old.replaceWith(el); el.prepend(board); twinkle(el);
}

// Kids' piggy bank on the home screen: a bar that fills toward the item they picked to save for,
// instead of a coin number. No goal yet (or it's bought): a nudge to pick one in the Closet.
function piggyBank() {
  const g = item(db.goal);
  if (!g || db.owned.includes(g.id)) return `<button class="piggy" id="go-piggy"><span class="pthumb">${coinIcon(true)}</span>
    <div><b>Pick something to save up for!</b><small>Tap to visit the closet</small></div></button>`;
  const cost = priceFor(g, true), ready = db.coins >= cost, pct = Math.min(100, Math.round((db.coins / cost) * 100));
  return `<button class="piggy${ready ? ' ready' : ''}" id="go-piggy" aria-label="Saving for the ${g.name.toLowerCase()}, ${pct}% there">
    <span class="pthumb"><svg viewBox="${g.thumb}">${g.art}</svg></span>
    <div><b>${ready ? `You can get the ${g.name.toLowerCase()}! 🎉` : `Saving up for the ${g.name.toLowerCase()}`}</b><div class="pbar"><i style="width:${pct}%"></i></div></div>${coinIcon(true)}</button>`;
}

// One time per player, the first launch with the shop: show the back pay.
function welcomeSheet() {
  const w = welcome; welcome = null;
  const u = unlocked; unlocked = []; // scenes and frames their Climb progress already earned
  const kid = isKid();
  sheet(`<div style="width:120px;margin:0 auto">${cheddarLoaf(dressed())}</div><h3>Welcome to the closet!</h3>
    <p>Solve puzzles to earn coins, then spend them on outfits for Cheddar. Hints are free in Chill and Cozy; in Hard and Extreme, where to look costs ${coin(5)} / ${coin(10)} and the answer ${coin(20)} / ${coin(40)} more.</p>
    ${w.coins || w.start ? `<div class="earn">${coinIcon()} +${w.coins + w.start} coins${w.coins ? `<span>for ${w.puzzles} puzzle${w.puzzles === 1 ? '' : 's'} you already solved${w.start ? `, plus ${w.start} to start` : ''}</span>` : `<span>to start you off</span>`}</div>` : ''}
    <p>${kid ? 'Everything in the closet is half price for you!' : 'Your best result on each puzzle pays once. Today\'s daily and the high Climb holds pay the most, and mistakes cost a share.'}</p>
    ${u.length ? `<p>Your climbing also earned:</p><div class="ulist">${u.map(({ kind, it }) => `<div>${kind === 'scene' ? sceneThumb(it) : `<div class="fthumb" style="margin:0 auto 4px">${miniBoard(it, 54)}</div>`}${kind === 'scene' ? it.name : `${it.name} frame`}</div>`).join('')}</div>` : ''}
    <button class="cta" id="w-open">Open the closet ${closetIcon()}</button><button class="cta alt" id="w-later">Later</button>`);
  $('w-open').onclick = () => { closeSheet(); renderCloset('head'); };
  $('w-later').onclick = closeSheet;
}

// ---------- backup ----------
// The code is base64 JSON of every corgidoku:* key, so all players come back at once.
const toB64 = (t) => { const u = new TextEncoder().encode(t); let b = ''; for (let i = 0; i < u.length; i += 8192) b += String.fromCharCode(...u.subarray(i, i + 8192)); return btoa(b); };
const fromB64 = (b) => new TextDecoder().decode(Uint8Array.from(atob(b), (c) => c.charCodeAt(0)));
function backupCode() {
  const all = {};
  for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k.startsWith('corgidoku:')) all[k] = localStorage.getItem(k); }
  return toB64(JSON.stringify(all));
}
function readBackup(code) {
  try {
    const all = JSON.parse(fromB64(code.replace(/\s+/g, '')));
    const keys = Object.keys(all);
    if (all && typeof all === 'object' && keys.length && keys.every((k) => k.startsWith('corgidoku:') && typeof all[k] === 'string')) return all;
  } catch {}
  return null;
}
async function copyBackup() {
  const code = backupCode();
  try { await navigator.clipboard.writeText(code); sheet(`<h3>Backup copied</h3><p>Paste it somewhere safe, like a note or a text to yourself. It holds every player's coins, outfits and progress.</p><button class="cta" id="okb">OK</button>`); }
  catch { sheet(`<h3>Backup code</h3><p>Select all and copy it somewhere safe.</p><textarea class="code" readonly>${code}</textarea><button class="cta" id="okb">Done</button>`); }
  $('okb').onclick = closeSheet;
}
function restoreSheet(msg = '') {
  sheet(`<h3>Restore from code</h3><p>Paste a backup code. It replaces everything on this phone, for every player.</p>
    <textarea class="code" id="r-code" placeholder="Paste code here"></textarea>${msg ? `<p class="bad">${msg}</p>` : ''}
    <button class="cta" id="r-go">Restore</button><button class="cta alt" id="r-no">Cancel</button>`);
  $('r-no').onclick = closeSheet;
  $('r-go').onclick = () => {
    const all = readBackup($('r-code').value);
    if (!all) return restoreSheet('That code doesn\'t look right. Check that you pasted all of it.');
    confirmSheet('Replace everything?', 'All progress, coins and outfits on this phone will be swapped for the backup. This can\'t be undone.', () => {
      try {
        for (const k of Object.keys(localStorage)) if (k.startsWith('corgidoku:')) localStorage.removeItem(k);
        for (const [k, v] of Object.entries(all)) localStorage.setItem(k, v);
      } catch {}
      location.reload();
    });
  };
}

const replayRaise = () => raiseReplay(db, isKid());
function settings() {
  const s = db.settings;
  sheet(`<h3>Settings</h3>
    <div class="who"><b>Who's playing?</b>
      <div class="players">${Object.entries(PLAYERS).map(([k, p]) => `<button class="pl${k === player ? ' on' : ''}" data-p="${k}">${playerLabel(k)}</button>`).join('')}</div>
      <small>Everyone keeps their own progress.</small>
      <label class="toggle kidnm"><div>Kid 1 name<small>⭐ Blank = Holden</small></div><input type="text" class="name" id="s-kid1" maxlength="20" autocomplete="off" value="${esc(kidNames.holden || '')}" placeholder="Holden"></label>
      <label class="toggle kidnm"><div>Kid 2 name<small>🐙 Blank = Quentin</small></div><input type="text" class="name" id="s-kid2" maxlength="20" autocomplete="off" value="${esc(kidNames.quentin || '')}" placeholder="Quentin"></label></div>
    ${isKid() ? '' : `<label class="toggle"><div>Your name<small>Shown on the home screen${famIn() ? ' and the family board (first 12 letters)' : ''}</small></div><input type="text" class="name" id="s-name" maxlength="20" autocomplete="off" value="${esc(nm())}"></label>`}
    ${famOn() ? `<button class="toggle srow" id="s-fam"><div>👪 Family board<small>${famIn() ? `On the board as ${esc(fam.name || '')}` : 'Join with the family code'}</small></div><span class="chev">›</span></button>` : ''}
    ${showReplay() ? `<button class="toggle srow" id="s-zrep"><div>🏁 Replay the Zoomies races<small>With race-day times · until ${ZREPLAY.short.slice(4)}</small></div><span class="chev">›</span></button>` : ''}
    ${climbLevel() > 1 || Object.keys(db.progress).some((k) => k.startsWith(`${MODES[mode()].c}:`)) ? `<button class="cta alt" id="s-reclimb">🧗‍♀️ Restart ${MODES[mode()].climb}</button>` : ''}
    <label class="toggle"><div>Auto paw marks<small>Mark spots a new corgi rules out</small></div><input type="checkbox" id="s-auto" ${s.autoPaws ? 'checked' : ''}></label>
    <label class="toggle"><div>Relaxed mode<small>Mistakes never cost treats</small></div><input type="checkbox" id="s-relax" ${s.relaxed ? 'checked' : ''}></label>
    <label class="toggle"><div>Show timer</div><input type="checkbox" id="s-timer" ${s.timer ? 'checked' : ''}></label>
    <label class="toggle"><div>Easy double-tap<small>More time between taps, and a little finger wiggle is OK</small></div><input type="checkbox" id="s-easytap" ${s.easyTap ? 'checked' : ''}></label>
    <label class="toggle"><div>Dress up board corgis<small>Corgis on the board wear ${isKid() ? 'your' : 'Cheddar\'s'} hat and glasses</small></div><input type="checkbox" id="s-dress" ${s.dressBoard ? 'checked' : ''}></label>
    <button class="toggle srow" id="s-motion"><div>✨ Sparkles and motion<small>Frame sparkles, paw motion</small></div><span class="chev">›</span></button>
    <label class="toggle"><div>Field research mode 🔬<small>Rate how hard each puzzle felt, 1–10, to help tune the game</small></div><input type="checkbox" id="s-research" ${s.research ? 'checked' : ''}></label>
    ${replayRaise().coins > 0 ? '<button class="cta alt" id="s-raise">🪙 Replay my coin raise</button>' : ''}
    <button class="cta alt" id="s-report">📤 Send report <small>(${report().count} solved, ${report().rated} rated)</small></button>
    <div class="backup"><b>Backup</b><small>Keeps coins and progress safe if Safari clears the site. Adding Corgidoku to the Home Screen helps too.</small>
      <div class="two"><button class="cta alt" id="s-copy">📋 Copy backup code</button><button class="cta alt" id="s-restore">📥 Restore from code</button></div></div>
    <button class="cta" id="s-done">Done</button>`);
  $('s-copy').onclick = () => { apply(); copyBackup(); };
  if ($('s-raise')) $('s-raise').onclick = () => { apply(); closeSheet(); raiseParty(replayRaise(), true); };
  $('s-restore').onclick = () => restoreSheet();
  if ($('s-reclimb')) $('s-reclimb').onclick = () => {
    apply();
    const m = MODES[mode()];
    confirmSheet(`Restart ${m.climb} for ${playerLabel(player)}?`,
      `Cheddar goes back to Base camp and every hold is cleared. Coins, outfits, scenes and frames stay. A hold pays again only if you beat your last result (fewer mistakes).${bonusUnlocked() ? ' Bonus Yards close until the summit is reached again.' : ''} This can't be undone.`,
      () => { resetClimb(db, m.c); save(); renderHome(); });
  };
  $('s-report').onclick = () => { s.research = $('s-research').checked; save(); sendReport(); };
  const apply = () => {
    s.autoPaws = $('s-auto').checked; s.relaxed = $('s-relax').checked; s.timer = $('s-timer').checked; s.research = $('s-research').checked; s.easyTap = $('s-easytap').checked; s.dressBoard = $('s-dress').checked;
    if ($('s-name')) s.name = $('s-name').value.trim();
    kidNames = { holden: $('s-kid1').value.trim(), quentin: $('s-kid2').value.trim() };
    try { localStorage.setItem(NAMES_KEY, JSON.stringify(kidNames)); } catch {}
    save();
  };
  $('s-done').onclick = () => { apply(); closeSheet(); renderHome(); famSync(); };
  if ($('s-fam')) $('s-fam').onclick = () => { apply(); closeSheet(); famView = 'fam'; renderRecords(); famSync(); };
  if ($('s-zrep')) $('s-zrep').onclick = () => { apply(); closeSheet(); renderReplay(); };
  $('s-motion').onclick = () => { apply(); motionPage(); };
  document.querySelectorAll('.players .pl').forEach((b) => (b.onclick = () => {
    apply();
    if (b.dataset.p !== player) switchPlayer(b.dataset.p);
    closeSheet(); renderHome();
  }));
}

// Settings → Sparkles and motion (v1.47): its own page, replacing the single "Frame sparkles" switch.
// Frame sparkles and motion keeps the old settings.sparkles key, so nobody's choice changes.
function motionPage() {
  const s = db.settings;
  sheet(`<div class="sbar"><button class="sback" id="m-back" aria-label="Back to Settings">‹</button><h3>Sparkles and motion</h3></div>
    <label class="toggle"><div>Frame sparkles and motion<small>Sparkles and motion on a summit frame around the board</small></div><input type="checkbox" id="m-spark" ${s.sparkles ? 'checked' : ''}></label>
    <label class="toggle"><div>Paw motion<small>Animated and special paws move on the board. Off: they stay still (the Closet preview still moves).</small></div><input type="checkbox" id="m-paw" ${s.pawMotion !== false ? 'checked' : ''}></label>
    <p class="snote">When your phone's Reduce Motion setting is on, everything stays still, whatever these switches say.</p>
    <button class="cta" id="m-done">Done</button>`);
  const apply = () => { s.sparkles = $('m-spark').checked; s.pawMotion = $('m-paw').checked; save(); };
  $('m-spark').onchange = apply; $('m-paw').onchange = apply;
  $('m-back').onclick = () => { apply(); settings(); };
  $('m-done').onclick = () => { apply(); closeSheet(); renderHome(); };
}

// Board size and grader steps on log entries made before the puzzle files loaded (backfill). Idempotent. Also drops
// the Zoomies replays after Dec 30 (v1.74).
function fillSteps() { const a = db && fillLog(db, puzzleInfo), b = db && replayTidy(db, todayISO()); if (a || b) save(); }
function switchPlayer(p) {
  player = p;
  try { localStorage.setItem(PLAYER_KEY, p); } catch {}
  loadDb();
  fillSteps();
  useMode(mode());
  applyScene();
}

// ---------- boot ----------
initTricks({
  db: () => db, save, isKid, mode, modesFor, esc, show, sheet, closeSheet, renderHome, dressed, reduceMotion,
  todayISO, addDays, yardPerm, tapWindow, tapSlop, YARD_COLORS, YARD_NAMES,
});
initTwoPaws({ db: () => db, save, isKid, esc, show, sheet, closeSheet, renderTricks, dressed, headLook, reduceMotion, todayISO, tapWindow, YARD_COLORS });
famLinkCheck(); // an invite link (#join=…) opened the app: its sheet shows once home is up
document.body.insertAdjacentHTML('afterbegin', artDefs); // the shared die-cut filter for every Cheddar
// The paws' shared shape, clip, mask and gradients (one hidden svg), and their CSS (v1.47).
document.body.insertAdjacentHTML('afterbegin', pawDefs());
document.head.insertAdjacentHTML('beforeend', `<style id="pawcss">${pawCss()}</style>`);
// Reduced motion: the LED shades keep their static rainbow (no SMIL <animate>).
if (reduceMotion()) for (const it of ITEMS) if (it.art.includes('<animate')) it.art = still(it.art);
// Wild Week puzzles. Optional: if they can't load, the rest of the game still works.
const wildLoad = fetch('wild.json').then((r) => r.json()).then((d) => { WDATA = d; }).catch(() => {});
// Zoomies Week runs (v1.65). Optional too.
const zoomLoad = fetch('zoomies.json').then((r) => r.json()).then((d) => { ZDATA = d; }).catch(() => {});
// Picture boards (pictures.js) take the place of their day's board. Everything reads DATA[mode].daily, so nothing else needs to know.
function hangPictures() {
  for (const [pid, { n, r, s, g, lv, st }] of Object.entries(PICS)) {
    const [pre, date] = pid.split(':'), list = DATA[modeOf(pre)].daily, i = list.findIndex((p) => p.date === date);
    if (i >= 0) list[i] = { date, n, r, s, g, lv, st };
  }
}
Promise.all([...Object.entries(MODES).map(([k, m]) => fetch(m.file).then((r) => r.json()).then((d) => { DATA[k] = d; })), wildLoad, zoomLoad])
  .then(() => { hangPictures(); useMode(mode()); applyScene(); fillSteps(); renderHome(); homeSwipe(); famSync(); modesFor().forEach((m) => ensureBonus(m)?.then?.(fillSteps)); loadLessons(); })
  .catch(() => { $('home').innerHTML = '<p style="margin-top:40vh;font-weight:800">Cheddar couldn\'t find the puzzles. Check your connection and reopen.</p>'; });

document.addEventListener('visibilitychange', () => {
  document.documentElement.classList.toggle('hid', document.hidden); if (document.hidden) pounceLetGo('quiet'); if (document.hidden && G && !G.solved && $('play').classList.contains('on')) persist();
  if (!document.hidden) { unshift(); requestAnimationFrame(() => syncPaws(document.querySelector('.screen.on'))); famSync(); if ($('home').classList.contains('on')) zoomFetch(); } }); // v1.73: back on home, ask if the week just ended
window.addEventListener('blur', () => pounceLetGo('quiet'));
window.addEventListener('online', () => famSync());
// The window itself never scrolls (only .screen does). iOS can still nudge it, after the keyboard
// closes or when the app comes back, and every screen then sits too high. Put it back.
function unshift() { const se = document.scrollingElement; if (window.scrollY || (se && se.scrollTop)) window.scrollTo(0, 0); if (se) se.scrollTop = 0; document.body.scrollTop = 0; }
['pageshow', 'resize', 'focusout', 'orientationchange'].forEach((ev) => window.addEventListener(ev, () => requestAnimationFrame(unshift)));
window.visualViewport?.addEventListener('resize', () => requestAnimationFrame(unshift));

