// Opening a puzzle: the play screen, and the card that offers a lesson.
import { cheddarHead, sniffIcon } from '../art.js';
import { wildTier, wildOpen, zoomMode, zoomState, PAW_NAMES } from '../shop.js';
import { newCounts, pawDiff } from '../stats.js';
import { replayKey, replayCur } from '../replay.js';
import { PICS } from '../pictures.js';
import { pounceBoard } from '../pounce.js';
import { EMPTY, PAW, CORGI, NOPE, MAYBE } from '../config.js';
import { todayISO, pretty, clock, dayShort, nowLocal } from '../util.js';
import { $, show, confirmSheet } from './dom.js';
import { isKid, db, save, saveSoon, tapWindow, prog } from './store.js';
import { headLook, wornFrame, frameWrap, twinkle } from './looks.js';
import { yardPerm, kindOf, wildSet, zoomRun, load } from './puzzles.js';
import { renderHome } from './home.js';
import { renderClimb } from './climb.js';
import { help } from './help.js';
import { G, setGame, drawClock, startClock, stopClock, persist, persistSoon, snapshot, say } from './game.js';
import { plumPaws, greeting, buildBoard, drawBoard, drawTreats, undo } from './board.js';
import { sniffShown, dismissSniff, hint } from './sniff.js';
import { pounceShow, pounceInput, pounceEnd } from './pounce-play.js';
import { trickOffer, snoozeTrick, offerText, openLesson } from './tricks.js';
import { pawSwitch, pickHalf, pawsOffer, pawsAsked, pawsOfferText, openPaws } from './twopaws.js';
import { stopWild, startWild, wildReset, drawChips, drawWildTimer, setWildPause } from './events/wild-play.js';
import { SWAP, renderWild, wildLockedSheet, PAUSE_BTN, SHARE_BTN, shareWin } from './events/wild.js';
import { zoomInit, zoomBoardNow, lapGo, zLock, drawLaps, drawBallast, zoomRules } from './events/zoomies-play.js';
import { canReplay, renderReplay } from './events/zoomies-replay.js';
import { zoomEnded, zmName, renderZoom, zoomStartSheet, zoomLockedSheet, zoomDoneSheet } from './events/zoomies.js';

export function play(pid, opts = {}) {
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
  setGame({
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
  });
  if (G.wild) G.reg = G.wild.maps[G.wild.cur];
  // A picture board can take the place of a smaller board someone had already started: begin it empty.
  if (G.picb && G.cells.length !== G.n * G.n) G.cells = new Array(G.n * G.n).fill(EMPTY);
  if (G.zoom) { zoomBoardNow(); if (G.cells.length !== G.n * G.n) G.cells = new Array(G.n * G.n).fill(EMPTY); if (!saved) persist(); }
  if (G.solved) { G.cells = G.cells.map((v, i) => (G.sol[Math.floor(i / G.n)] === i % G.n ? CORGI : v === CORGI ? EMPTY : v)); }
  const title = rp ? `↺ ${zmName(P.md)} ${rp.only == null ? 'replay' : `lap ${rp.only + 1}`} · ${dayShort(P.key)}` : P.kind === 'z' ? `🏁 ${zmName(P.md)} run · ${dayShort(P.key)}` : P.kind === 'w' ? `Wild ${wildTier(P.tier).name} · ${dayShort(P.key)}` : P.kind === 'd' ? (P.key === todayISO() ? "Today's puzzle" : pretty(P.key)) : P.kind === 'b' ? `Bonus yard ${P.key}` : `Hold ${P.key}`;
  const W = G.wild, Z = G.zoom;
  $('play').classList.toggle('pstill', db.settings.pawMotion === false);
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
    db.settings.pawColor = k; saveSoon();
    pickHalf($('swatches'), k);
    if (lastSw.k === k && now - lastSw.t < tapWindow() && !G.solved) {
      lastSw = { k: -1, t: 0 };
      const val = k ? MAYBE : PAW;
      if (!G.cells.includes(val)) return say(`There aren't any ${PAW_NAMES[k]} paws to clear.`);
      snapshot();
      const was = G.cells;
      G.cells = G.cells.map((v) => (v === val ? EMPTY : v));
      pawDiff(G.ct, was, G.cells, G.sol, G.n, { adds: false }); G.recent = {};
      persistSoon(); drawBoard();
      say(`Cleared the ${PAW_NAMES[k]} paws. Undo brings them back.`);
      return;
    }
    lastSw = { k, t: now };
  }));
  if ($('hint')) $('hint').onclick = hint;
  if ($('wpause')) $('wpause').onclick = () => (G.solved ? shareWin(G.wild.tier, G.key) : setWildPause(!G.wild.paused));
  if ($('zinfo')) $('zinfo').onclick = zoomRules;
  $('clearpaws').onclick = () => { if (zLock()) return; snapshot(); const was = G.cells; G.cells = G.cells.map((v) => (v === CORGI || v === NOPE ? v : EMPTY)); pawDiff(G.ct, was, G.cells, G.sol, G.n, { adds: false }); G.recent = {}; persistSoon(); drawBoard(); };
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

// ---------- the lesson card (tricks.js has the lessons) ----------
// A puzzle that needs a trick the player hasn't done or seen: Cheddar offers it in his bubble. It never
// blocks play: starting on the board counts as "Not now", which waits about a week for that trick.
export const fromPuzzle = (pid) => ({ back: () => play(pid), backLabel: 'Play my puzzle' });
function trickCard(id) {
  const bub = $('play').querySelector('.bubble'), pid = G.pid;
  bub.classList.add('offer');
  bub.insertAdjacentHTML('beforeend', `<div class="lcard" id="lcard"><p>${id === 'paws' ? pawsOfferText() : offerText(id)}</p>
    <div><button class="lc-go" id="lc-go">${id === 'paws' ? 'Show me' : 'Learn it'}</button><button class="lc-no" id="lc-no">Not now</button></div></div>`);
  $('lc-go').onclick = () => { hideTrickCard(false); stopClock(); id === 'paws' ? openPaws(fromPuzzle(pid)) : openLesson(id, { start: 'intro', ...fromPuzzle(pid) }); };
  $('lc-no').onclick = () => hideTrickCard(true, id);
  G.offer = id;
}
export function hideTrickCard(snooze, id = G?.offer) {
  if (!$('lcard')) return;
  $('lcard').remove();
  $('play').querySelector('.bubble')?.classList.remove('offer');
  pounceShow();
  if (snooze && id != null) id === 'paws' ? pawsAsked() : snoozeTrick(id);
  if (G) G.offer = null;
}
