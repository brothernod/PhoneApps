// Settings, changing player, and the field report.
import { resetClimb, raiseReplay } from '../shop.js';
import { ZREPLAY } from '../replay.js';
import { VERSION, PLAYERS, MODES } from '../config.js';
import { esc, todayISO } from '../util.js';
import { $, sheet, closeSheet, confirmSheet } from './dom.js';
import { kidNames, setKidNames, playerLabel, player, isKid, nm, db, setPlayer, save } from './store.js';
import { applyScene } from './looks.js';
import { mode, bonusUnlocked, useMode, climbLevel, puzzleInfo, rawPuzzle, fillSteps } from './puzzles.js';
import { renderHome } from './home.js';
import { openFamily } from './records-family.js';
import { fam, famOn, famIn, famSync } from './family-sync.js';
import { raiseParty } from './party.js';
import { showReplay, renderReplay } from './events/zoomies-replay.js';
import { copyBackup, restoreSheet } from './saves.js';

// ---------- the field report ----------
// v1.53: the solve log's first-solve stats for a puzzle, as extra report columns (blank if not logged
// or backfilled from before v1.53).
const LOG_COLS = ['taps', 'corgis', 'paws', 'wrongpaws', 'brainstormwrong', 'pawsback', 'undos', 'answers', 'autopaws', 'relaxed'];
const logCols = (e) => (e ? [e.tp, e.cp, e.pw, e.pwx, e.pxb, e.pwr, e.un, e.sa, e.ap, e.rx] : LOG_COLS.map(() => ''));
function report() {
  const first = new Map(); // each puzzle's first logged solve
  for (const e of db.log || []) if (!e.bf && !first.has(e.id)) first.set(e.id, e);
  const rows = Object.entries(db.progress)
    .filter(([, p]) => p.solved)
    .map(([pid, p]) => ({ pid, p, raw: rawPuzzle(pid) }))
    .filter((x) => x.raw)
    .sort((a, b) => (a.p.solvedAt || '').localeCompare(b.p.solvedAt || ''));
  const lines = rows.map(({ pid, p, raw }) => [raw.m, pid, raw.n, raw.lv, raw.st, p.best != null ? Math.round(p.best) : '', p.mistakes ?? '', p.hints ?? '', p.rating ?? '', p.solvedAt ?? '', raw.ch ?? '', raw.cd ?? '', raw.maps ?? '', p.fl ?? '', ...logCols(first.get(pid))].join(','));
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

// ---------- settings ----------
const replayRaise = () => raiseReplay(db, isKid());
export function settings() {
  const s = db.settings, r = report();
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
    <button class="cta alt" id="s-report">📤 Send report <small>(${r.count} solved, ${r.rated} rated)</small></button>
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
    setKidNames({ holden: $('s-kid1').value.trim(), quentin: $('s-kid2').value.trim() });
    save();
  };
  $('s-done').onclick = () => { apply(); closeSheet(); renderHome(); famSync(); };
  if ($('s-fam')) $('s-fam').onclick = () => { apply(); closeSheet(); openFamily(); famSync(); };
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
export function switchPlayer(p) {
  setPlayer(p, puzzleInfo); // (loads their save)
  fillSteps();
  useMode(mode());
  applyScene();
}
