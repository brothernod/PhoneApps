// Zoomies Week on the board: laps, spin-outs, ballast, the finish.
import { cheddarLoaf, kartSvg, coinIcon } from '../../art.js';
import { pawSvg } from '../../pawart.js';
import { decodeRegions, decodeSolution, transformBoard } from '../../engine.js';
import { item, ZOOM, zoomMode, zoomFinal, zoomClose, zoomCount } from '../../shop.js';
import { firstRun } from '../../replay.js';
import { EMPTY } from '../../config.js';
import { todayISO, clock, dayShort, dayMonth, nowLocal, tclock } from '../../util.js';
import { $, reduceMotion, sheet, closeSheet } from '../dom.js';
import { db, prog } from '../store.js';
import { dressed, boardHead, pips } from '../looks.js';
import { yardPerm } from '../puzzles.js';
import { zprizeSheet } from '../unlocks.js';
import { openFamily } from '../records-family.js';
import { G, stopClock, persist, say } from '../game.js';
import { buildBoard, paintYards, drawBoard, emptyCell, flyOff } from '../board.js';
import { play } from '../play.js';
import { win } from '../win.js';
import { partyStop, setParty, boardParty } from '../party.js';
import { vsRace, replayWin } from './zoomies-replay.js';
import { zb, seriesLine, zoomNext, renderZoom, FLAG, ZOOM_LADDER_OF } from './zoomies.js';

// The spin-out, in game-clock seconds: the red flash, the shake while everything flies off, the turn.
const SPIN = { flash: 0.6, fly: 3.0, turn: 0.6 }, SPIN_T = SPIN.flash + SPIN.fly + SPIN.turn;
const LAP_GAP = 1.5; // seconds the clock pauses between laps while the next board slides in
// Ballast (tenths) split over the 3 laps: lap k's share in seconds (the last lap takes what's left over).
const lapShare = (bal, k) => { const b = Math.max(0, bal | 0), each = Math.floor(b / 3); return (k < 2 ? each : b - 2 * each) / 10; };

// G.zoom = { md, laps, lap, splits (cumulative tenths at each lap's end), sh (spin-outs), turn (quarter turns
// from the lap's own board), shift (yard letters shifted), bal (ballast tenths for the run), bw (seconds of
// this lap's ballast fade still to go), wait (seconds of spin-out still to go), stage, gap (seconds of the
// between-laps pause still to go), anim }. All of it but stage, gap and anim is saved in progress, so a
// reload keeps the turned board, the lap and the time.
export function zoomInit(P, saved, opts, rp = null) {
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
export function zoomBoardNow() {
  const Z = G.zoom, b = Z.laps[Z.lap], t = Z.turn || Z.shift ? transformBoard(b, Z.turn, Z.shift) : b;
  G.n = t.n; G.r = t.r; G.reg = decodeRegions(t.r); G.sol = decodeSolution(t.s);
  G.pal = yardPerm(`${G.pid}:${lapAt(Z.lap)}:${Z.sh}`, t.n); // (a one-lap replay keeps that lap's own colors)
}
// Which lap of the run this is (0-2): a one-lap replay has just the one. And what Cheddar says as it starts: a replay
// also gives the time to beat, my own from race day.
const lapAt = (k) => k + (G?.zoom?.rep?.only ?? 0);
export function lapGo() {
  const Z = G.zoom, k = lapAt(Z.lap), was = Z.rep && firstRun(prog(G.pid))?.sp[k];
  return `${Z.rep?.only != null ? `Lap ${k + 1}, on its own` : `Lap ${k + 1} of 3`}.${was ? ` Race day: ${tclock(was)}.` : ''} Go! 🏁`;
}
// Taps, Undo and Clear paws are ignored during a spin-out, a ballast fade-in and the change of laps.
export const zLock = () => !!G?.zoom && !G.solved && (G.zoom.wait > 0 || G.zoom.bw > 0 || G.zoom.gap > 0 || G.zoom.anim || G.zoom.closed);
// One clock tick of a run (the clock is stopped in the background, as in normal play).
export function zoomTick(dt) {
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
export function drawLaps() {
  const Z = G?.zoom, el = $('zlaps');
  if (!Z || !el) return;
  el.innerHTML = Z.laps.map((b, k) => {
    const done = k < Z.splits.length, cur = k === Z.lap && !done;
    return `<span class="zlap${done ? ' done' : cur ? ' cur' : ''}">${done ? `✓ ${tclock(Z.splits[k] - (Z.splits[k - 1] || 0))}` : `${lapAt(k) + 1} · ${b.n}×${b.n}`}</span>`;
  }).join('') + `<span class="zsh${Z.sh ? ' hit' : ''}" aria-label="${Z.sh} spin-outs">${Z.sh ? `💥${Z.sh}` : '✨'}</span>`;
}
// Ballast: the lap's board fades in over its share while the clock runs; a countdown sits on the board.
export function drawBallast() {
  const Z = G?.zoom, b = $('board'), chip = $('zbal');
  if (!Z || !b) return;
  const share = lapShare(Z.bal, Z.lap), on = Z.bw > 0 && share > 0 && !G.solved;
  b.style.opacity = on ? String(0.12 + 0.88 * (1 - Z.bw / share)) : '';
  if (chip) { chip.hidden = !on; if (on) chip.innerHTML = `🎒 Ballast <b>${clock(Math.ceil(Z.bw - 0.01))}</b><small>Look, but no taps yet</small>`; }
}
export function zoomRules() {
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
export function zoomSpinOut(i, why) {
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
export function zoomLap() {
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

// ---------- the Zoomies finish ----------
// The board party, Cheddar's kart lap, then the finish card over a checkered burst and confetti: the total, the lap splits,
// 💥 spin-outs or ✨ clean, today's coin ladder ("paid with the results after 3 am"), prize progress and the
// series score. Buttons: the next open run, 👪 See today's race, Home.
export function zoomWin(got) {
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
    setParty(el);
    const leave = (go) => () => { partyStop?.(); prizes.length ? zprizeSheet(prizes, go) : go(); };
    $('zw-home').onclick = leave(() => renderZoom());
    $('zw-race').onclick = leave(() => openFamily(m.id));
    if (next) $('zw-next').onclick = leave(() => play(next));
  });
}
// Cheddar's victory lap (v1.65, Jonathan: "maybe Cheddar should drive around the board at the end instead of our
// rainbow flyby?"): his red kart, goggles on over his hat, loops the board just inside its edge, counter-clockwise
// from the middle of the bottom edge (a loop-the-loop: wheels always on the edge, so he's upside down along the
// top), skidding a little at each corner. As he crosses the start line again the checkered flag waves, then the
// finish card. Transform and opacity only; about 2.6 s for the lap. Reduce Motion: no lap, the card after 0.7 s.
const KART_LAP = 2600, KART_FLAG = 600;
export function kartLap(pid, rm, done) {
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
// Confetti in checkered black and white plus the race colors (v1.65: Cheddar's kart lap is the big moment, so
// no corgis zoom across the card any more).
export function zoomPieces() {
  const box = $('wfly');
  const cols = ['#2B1830', '#FFFFFF', '#2B1830', '#FFFFFF', '#FF5FA8', '#FF9F45', '#9B6BFF', '#FFD23C'];
  let html = '';
  for (let k = 0; k < 60; k++) html += `<i class="conf${k % 3 ? '' : ' chk'}" style="--x:${Math.random() * 100}%;--w:${8 + Math.random() * 10}px;--c:${cols[k % 8]};--t:${2 + Math.random() * 2.5}s;--d:${-Math.random() * 4}s;--r:${(Math.random() > 0.5 ? 1 : -1) * (200 + Math.random() * 500)}deg"></i>`;
  box.innerHTML = html;
}
