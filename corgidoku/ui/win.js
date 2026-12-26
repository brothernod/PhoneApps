// A solved board: saving it, paying it, logging it, and the win sheet.
import { cheddarLoaf, coinIcon } from '../art.js';
import { grade } from '../engine.js';
import { zoomDeadline, payFor, syncUnlocks, payout } from '../shop.js';
import { logSolve } from '../stats.js';
import { ghostLap } from '../records.js';
import { POUNCE, pounceRight } from '../pounce.js';
import { VERSION, EMPTY, CORGI, MODES } from '../config.js';
import { esc, todayISO, clock, nowLocal, fmtN } from '../util.js';
import { $, reduceMotion, sheet, closeSheet } from './dom.js';
import { kidName, player, isKid, nm, isHalina, db, save, prog } from './store.js';
import { dressed, twinkle } from './looks.js';
import { PUZ, modesFor, mode, C, kindOf, modeOf, bonusUnlocked, ensureBonus, useMode, streak, puzzleInfo } from './puzzles.js';
import { renderHome } from './home.js';
import { playBonus } from './climb.js';
import { extremeIntro } from './help.js';
import { unlockSheet } from './unlocks.js';
import { timedFor } from './records-me.js';
import { famSync } from './family-sync.js';
import { G, drawClock, stopClock, persist, say } from './game.js';
import { drawBoard } from './board.js';
import { play } from './play.js';
import { pounceSay } from './pounce-play.js';
import { summitParty, boardParty, celebrate } from './party.js';
import { stopWild, wildWin } from './events/wild-play.js';
import { zoomWin } from './events/zoomies-play.js';

// pounced (v1.76) = the corgis a right Pounce found at once. It saves the solve first (winSave) and shows it a beat
// later, so closing the app in between changes nothing.
export function win() { winShow(winSave()); }
export function winSave(pounced = 0) {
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
export function winShow({ wasOpen, earned, got, pounced }) {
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
export const CLIMB_LABEL = { kc: '🐣 Chill', c: '🌈 Cozy', hc: '🔥 Hard', xc: '⚡ Extreme' };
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

// Field research mode: how hard was it?
export function ratingRow() {
  return `<div class="rate"><b>How hard was that?</b>
    <div>${[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((r) => `<button data-r="${r}" class="${G.rating === r ? 'on' : ''}">${r}</button>`).join('')}</div>
    <small>1 = way too easy · 10 = brutal</small></div>`;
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
