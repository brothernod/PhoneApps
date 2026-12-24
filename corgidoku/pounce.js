// The Pounce (v1.76; plan: claude/corgidoku-pounce-plan.md). Extreme only: once only what-ifs are left (engine.js
// onlyWhatIfs) and 3 or more Maybes are down, holding Cheddar bets the board on them. Right = every corgi still
// missing is marked Maybe and nothing else is: the board is solved. Anything else is a miss: the board goes
// flying, like losing all 3 treats.
// Pure functions only (no DOM, no storage): node tools/pounce.test.mjs. The screen part is ui/pounce-play.js.

export const POUNCE = {
  min: 3, // Maybes on the board before he offers
  hold: 1000, // ms to pet him
  tap: 250, // a press shorter than this was a tap, not a change of heart
  pct: 5, // bonus: percent of the board's pay for each corgi pounced
};
// Extreme dailies, past days, the Climb and Bonus Yards. Wild (xw) and Zoomies (xz) never.
export const pounceBoard = (pid) => /^x[dcb]:/.test(String(pid));

// How far off a pounce is, 0 = right. sol[row] = column. maybes, corgis: cells.
// max(left - right, c - right), so one wrong, one short and one extra all come out as 1: the number never
// says which it was. Returns { c: Maybes, left: corgis still missing, right: Maybes on a corgi's spot, off }.
export function pounceCheck(n, sol, maybes, corgis) {
  const c = maybes.length, left = n - corgis.length, right = maybes.filter((i) => sol[Math.floor(i / n)] === i % n && !corgis.includes(i)).length;
  return { c, left, right, off: Math.max(left - right, c - right) };
}
// The bonus on top of the board's pay (after the mistake cut), at least 1 coin.
export const pounceBonus = (coins, k) => (coins > 0 && k > 0 ? Math.max(1, Math.round((coins * POUNCE.pct * k) / 100)) : 0);

// ---------- what Cheddar says ----------
// The lines may count the Maybes (the player can see those), but never hint whether that's enough.
const WORDS = ['ZERO', 'ONE', 'TWO', 'THREE', 'FOUR', 'FIVE', 'SIX', 'SEVEN', 'EIGHT', 'NINE', 'TEN', 'ELEVEN', 'TWELVE'];
const word = (k) => WORDS[k] || String(k);
export const pounceDare = (c, first = false) => (first ? 'Only what-ifs left! Hold to pet me and I\'ll pounce on every Maybe. Find every corgi or it ALL goes flying.'
  : c <= 4 ? `Only what-ifs left. ${c} Maybes, all or nothing. Pet me if you mean it.`
    : c <= 6 ? `${c} Maybes? My paws are sweating. Pet me, I dare you.`
      : `${word(c)} Maybes. You absolute maniac. Pet me.`);
export const POUNCE_SAY = {
  hold: 'Ohhh we\'re doing this. Let go to chicken out…',
  letGo: 'Bawk bawk. No shame.',
  tap: 'Longer! Pet me like you mean it.',
};
export const pounceRight = (k) => `${word(k)} FOR ${word(k)}! Who's a good guesser? You are!`;
export const pounceMiss = (off) => (off <= 1 ? 'Oooh. 1 off. So close I could smell it.' : off === 2 ? '2 off. We will never speak of this.' : 'Not even close. Loved the confidence, though.');

// ---------- Records ----------
// From the solve log: e.po = one [c, left, off, w, t] per pounce on that board (w = seconds from the offer to
// the pounce, t = the game clock), e.pwa = 1 if every missing corgi was marked but they went down one by one.
// log = one mode's entries, oldest first. Returns null if there's nothing to show.
export function pounceStats(log) {
  const all = [], depth = {};
  let walked = 0;
  for (const e of log || []) {
    if (e.pwa) walked++;
    for (const p of Array.isArray(e.po) ? e.po : []) if (Array.isArray(p) && p.length >= 4) all.push({ c: p[0], left: p[1], off: p[2], w: p[3], win: p[2] === 0 });
  }
  if (!all.length && !walked) return null;
  let run = 0, best = 0;
  for (const p of all) {
    const d = (depth[p.c] ||= { c: p.c, right: 0, wrong: 0 });
    if (p.win) { d.right++; run++; best = Math.max(best, run); } else { d.wrong++; run = 0; }
  }
  const nerve = all.filter((p) => p.win).map((p) => p.w).sort((a, b) => a - b), h = nerve.length >> 1;
  return { n: all.length, right: nerve.length, depth: Object.values(depth).sort((a, b) => a.c - b.c),
    deepest: all.reduce((a, p) => (p.win ? Math.max(a, p.c) : a), 0), run, best,
    quick: nerve.length ? nerve[0] : null, usual: nerve.length ? (nerve.length % 2 ? nerve[h] : (nerve[h - 1] + nerve[h]) / 2) : null,
    close: all.filter((p) => p.off === 1).length, walked };
}
