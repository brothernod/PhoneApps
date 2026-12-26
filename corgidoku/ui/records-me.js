// Records → Me: the player's own bests, from the solve log (records.js does the math). Opens the other two views.
import { cheddarHead } from '../art.js';
import { CLIMB_HOLDS } from '../shop.js';
import { CLIMB_OF, paceOf, recordsFor } from '../records.js';
import { MODES } from '../config.js';
import { esc, clock, dayMonth, pct, one, signed } from '../util.js';
import { $, show } from './dom.js';
import { isKid, nm, db } from './store.js';
import { headLook, fitHead } from './looks.js';
import { modesFor, mode } from './puzzles.js';
import { renderHome } from './home.js';
import { famView, famSwitch, wireSwitch, renderFamily } from './records-family.js';
import { renderRace } from './records-race.js';
import { famOn, famRefetch } from './family-sync.js';

const oldTag = (e) => (e?.bf ? '<i class="rold">before stats</i>' : '');
const mistakeTag = (e) => (e.bf ? '' : e.m ? `<i class="rbad">${e.m} mistake${e.m === 1 ? '' : 's'}</i>` : '<i class="rok">clean</i>');
function entryName(e) {
  const key = String(e.id).split(':')[1];
  if (e.k === 'daily') return `${dayMonth(key)} daily`;
  if (e.k === 'past') return `${dayMonth(key)} (past day)`;
  if (e.k === 'climb') return `Hold ${key}${e.rc ? ' (re-climb)' : ''}`;
  if (e.k === 'bonus') return `Bonus yard ${key}`;
  return 'Wild';
}
// The mode tab that's open, in Me and in Family.
export let recMode = null;
export function setRecMode(md) { recMode = md; }
// Kids have no Records for Chill (Jonathan, v1.58): theirs start at Cozy. Kids see times only on Hard;
// on Cozy they get the streak and the Climb passes, and the ghost says faster/slower with no numbers.
export const recModes = () => modesFor().filter((k) => !(isKid() && k === 'kids'));
export const timedFor = (m) => !isKid() || m === 'hard';

// The current player's personal bests, built from db.log only (records.js does the math): clean
// streaks, fastest daily per board size, pace per logic step, Climb passes as lap times (the ghost),
// and the unranked play-style stats. Each row shows Cheddar's head in the outfit worn at that solve.
// Solves from before v1.53 count for times only, marked "before stats".
export function renderRecords(md) {
  if (famView === 'race' && famOn()) { famRefetch(); return renderRace(); } // opening the Climb race fetches fresh
  if (famView === 'fam' && famOn()) { famRefetch(); return renderFamily(md); } // opening the Family view fetches fresh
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
