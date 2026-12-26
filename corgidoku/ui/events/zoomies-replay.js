// Zoomies race replays, open until Dec 30, 2026 (replay.js has the rules).
import { cheddarLoaf } from '../../art.js';
import { item, ZOOM_MODES, zoomMode, zoomDates } from '../../shop.js';
import { ZREPLAY, replayOn, replayKey, firstRun, othersOn, wonOn, highlights, replayCur, replayBest, replayDone } from '../../replay.js';
import { EMPTY, CORGI } from '../../config.js';
import { todayISO, clock, dayShort, dayMonth, tclock } from '../../util.js';
import { $, show, reduceMotion, sheet, closeSheet } from '../dom.js';
import { isKid, db, save, prog } from '../store.js';
import { dressed } from '../looks.js';
import { ZDATA, zoomRun } from '../puzzles.js';
import { renderHome } from '../home.js';
import { famOn, famIn, famBoard, famAt, famTried, famLoading, famName, famLoad } from '../family-sync.js';
import { G, drawClock, stopClock, say } from '../game.js';
import { drawBoard } from '../board.js';
import { play } from '../play.js';
import { partyStop, setParty, boardParty } from '../party.js';
import { drawLaps, kartLap, zoomPieces } from './zoomies-play.js';
import { zoomFlierDue } from './zoomies-results.js';
import { zoomOverNow, zmName, zb, zoomDay, zoomRaced } from './zoomies.js';

// Settings → Replay the Zoomies races, until Wed Dec 30: the week's highlights, then Monday to Sunday with my race-day
// time and the other racer's on every run. A run opens its lap times side by side, and can be raced again, whole or one
// lap at a time. A race I haven't finished stays closed (and hidden) here until I have, or the week is over.
export const showReplay = () => !isKid() && !!ZDATA && replayOn(todayISO()) && zoomRaced();
export const canReplay = (pid) => { const [pre, d] = pid.split(':'), m = zoomMode(pre); return showReplay() && !!m && !!zoomRun(d, m.id) && (!!firstRun(prog(pid)) || zoomOverNow()); };
// "11.1 s" under a minute, "1:12.4" from there; and a lap or a run against my own race-day time.
const tgap = (t) => (t < 600 ? `${Math.floor(t / 10)}.${t % 10} s` : tclock(t));
export const vsRace = (t, was) => (t === was ? 'Tied with race day' : `${tgap(Math.abs(t - was))} ${t < was ? 'faster' : 'slower'} than race day`);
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
export function renderReplay() {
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
export function replayWin() {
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
    setParty(el);
    $('zrw-list').onclick = () => { partyStop?.(); renderReplay(); };
    $('zrw-again').onclick = () => { partyStop?.(); play(pid, { replay: true, only: only ?? undefined, fresh: true }); };
  });
}
