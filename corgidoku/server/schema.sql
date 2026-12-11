-- Corgidoku family board (leaderboard plan push 3, v1.59). Cloudflare D1.
-- Apply: npx wrangler d1 execute corgidoku-board --remote --file schema.sql   (--local for wrangler dev)
-- Safe to run again: every statement is IF NOT EXISTS.
-- A board made before v1.64 also needs the climbs column (once; it errors harmlessly if it's already there):
--   npx wrangler d1 execute corgidoku-board --remote --command "ALTER TABLE players ADD COLUMN climbs TEXT"

-- One row per grown-up on the board. uid = the app's db.uid (never sent back to anyone).
-- key_hash = SHA-256 of the secret key the server gave that player's phone at join (the key itself is never stored).
-- pid = the public number boards use, so a uid never leaves the server.
CREATE TABLE IF NOT EXISTS players (
  pid      INTEGER PRIMARY KEY AUTOINCREMENT,
  uid      TEXT NOT NULL UNIQUE,
  key_hash TEXT NOT NULL UNIQUE,
  name     TEXT NOT NULL,
  name_lc  TEXT NOT NULL UNIQUE,
  fit      TEXT,            -- JSON: today's outfit for the gallery strip { head, neck, face, scene, frame }
  summary  TEXT,            -- JSON: their standing per mode (board.js summarize), redone when they post
  climbs   TEXT,            -- JSON: their Climb race state (v1.64, board.js cleanClimbs), from their own save
  joined   TEXT NOT NULL,
  seen     TEXT
);

-- One row per posted solve. pass = 1 for a puzzle's first solve, 2+ for a re-climb (rc) of the same hold.
-- (uid, id, pass) is unique, so a phone that posts twice, or two devices restored from one backup,
-- never count a solve twice.
CREATE TABLE IF NOT EXISTS solves (
  uid    TEXT NOT NULL,
  id     TEXT NOT NULL,
  pass   INTEGER NOT NULL,
  md     TEXT NOT NULL,
  k      TEXT NOT NULL,
  at     TEXT NOT NULL,
  e      TEXT NOT NULL,     -- the entry as JSON (the fields records.js needs, no paw stats)
  posted TEXT NOT NULL,
  PRIMARY KEY (uid, id, pass)
);
CREATE INDEX IF NOT EXISTS solves_id ON solves (id, pass); -- today's dailies, for the race

-- Wrong family codes, per IP, for a simple lockout (20 an hour).
CREATE TABLE IF NOT EXISTS fails (
  ip TEXT NOT NULL,
  at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS fails_ip ON fails (ip, at);

-- Settings (v1.65): small switches the admin script sets, e.g. zoom_ballast_from = the first date Zoomies
-- ballast applies (admin.mjs zoom-ballast on|off). Run this file again after updating: it only adds this table.
CREATE TABLE IF NOT EXISTS settings (
  k TEXT PRIMARY KEY,
  v TEXT
);
