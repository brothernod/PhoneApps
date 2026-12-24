// The knobs: the version, the family board's address, the players, the modes, the colors and the cell values.
// Plain constants, no code: anything can import it.

export const NAME = 'Halina'; // the Default player's name until they set their own in Settings
export const VERSION = '1.77'; // bump with CACHE in sw.js on every release
// The family board's Worker URL (server/README.md). Empty = the Family switch stays hidden, unless an invite
// link carried &api=... (kept in corgidoku:fam). Either way the board never writes a player's save.
export const FAMILY_API = 'https://corgidoku-board.brothernod.workers.dev';
// ---------- what a cell holds ----------
export const EMPTY = 0, PAW = 1, AUTO = 2, CORGI = 3, NOPE = 4; // NOPE = a wrong guess, shown as a red paw
// Two paws (v1.72; five slots before). Slot 0 = No corgi, stored as PAW: "I'm sure", the mark Sniff reads and
// Records counts. Slot 1 = Maybe, stored as 5: a what-if ("a corgi might go here") that both ignore. What each
// one LOOKS like comes from the player's loadout (db.paws, db.pawEdge; set in the Closet's Paws tab, rules in
// shop.js), looked up when drawing. Saves from before v1.72 can hold 6-8 (more brainstorm colors): they open as 5.
export const MAYBE = 5;

// ---------- players ----------
// Everyone sharing the phone gets their own progress, streak and settings.
// The default player keeps the original storage key so nothing already saved is lost.
export const PLAYERS = {
  main: { name: NAME, label: '🌈 Default', key: 'corgidoku:v1' },
  // The kid players' ids and storage keys never change; only their shown names can (Settings → Kid 1 / Kid 2 name).
  holden: { name: 'Holden', icon: '⭐', key: 'corgidoku:v1:holden', kid: true, color: '#46B3FF' },
  quentin: { name: 'Quentin', icon: '🐙', key: 'corgidoku:v1:quentin', kid: true, color: '#2FC27F' },
};

// ---------- modes ----------
// Each has its own puzzle file, ids (d daily, c Climb, b Bonus Yards), streak and Climb.
// kids: only the kids see it. grownup: the kids don't.
export const MODES = {
  kids: { file: 'puzzles-kids.json', d: 'kd', c: 'kc', b: 'kb', label: '🐣 Chill', climb: 'The Chill Climb', kids: true },
  cozy: { file: 'puzzles.json', d: 'd', c: 'c', b: 'b', label: '🌈 Cozy', climb: 'The Climb' },
  hard: { file: 'puzzles-hard.json', d: 'hd', c: 'hc', b: 'hb', label: '🔥 Hard', climb: 'The Hard Climb' },
  extreme: { file: 'puzzles-extreme.json', d: 'xd', c: 'xc', b: 'xb', label: '⚡ Extreme', climb: 'The Extreme Climb', grownup: true },
};

// ---------- colors ----------
export const YARD_COLORS = ['#FFA8D2', '#C9AEFF', '#93D7FF', '#93F0C8', '#FFE77A', '#FFBE8F', '#FF9C9C', '#EFB2F7', '#86E6EA', '#CDF78A'];
export const YARD_NAMES = ['pink', 'purple', 'blue', 'mint', 'yellow', 'orange', 'red', 'lavender', 'teal', 'lime']; // how Sniff names each yard color
// Confetti and bursts.
export const RAINBOW = ['#FF5FA8', '#FF9F45', '#FFD23C', '#3FD98B', '#46B3FF', '#9B6BFF'];
export const SPARK_COLORS = ['#FF5FA8', '#FF9F45', '#FFD23C', '#3FD98B', '#46B3FF', '#9B6BFF', '#FFFFFF'];
