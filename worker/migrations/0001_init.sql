-- ContextCards schema (Cloudflare D1 / SQLite)

CREATE TABLE IF NOT EXISTS cards (
  slug        TEXT PRIMARY KEY,           -- e.g. infra/home-router
  category    TEXT NOT NULL,              -- infra | projects | prefs
  title       TEXT NOT NULL,
  summary     TEXT NOT NULL DEFAULT '',
  tags_json   TEXT NOT NULL DEFAULT '[]',
  body_md     TEXT NOT NULL DEFAULT '',
  version     INTEGER NOT NULL DEFAULT 1,
  created_at  TEXT NOT NULL,
  updated_at  TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS card_revisions (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  slug        TEXT NOT NULL,
  version     INTEGER NOT NULL,
  title       TEXT NOT NULL,
  summary     TEXT NOT NULL,
  tags_json   TEXT NOT NULL,
  body_md     TEXT NOT NULL,
  change_note TEXT NOT NULL DEFAULT '',
  source      TEXT NOT NULL DEFAULT '',   -- note | session | import | manual | revert | delete
  created_at  TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_revisions_slug ON card_revisions(slug, version DESC);

-- Raw material waiting to be merged into cards by the model.
CREATE TABLE IF NOT EXISTS inbox (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  kind        TEXT NOT NULL,              -- note | session | import
  device_id   TEXT,
  harness     TEXT NOT NULL DEFAULT '',
  session_ref TEXT NOT NULL DEFAULT '',
  cwd         TEXT NOT NULL DEFAULT '',
  slug_hint   TEXT NOT NULL DEFAULT '',
  content     TEXT NOT NULL,
  status      TEXT NOT NULL DEFAULT 'pending',  -- pending | processing | done | failed
  attempts    INTEGER NOT NULL DEFAULT 0,
  lease_until TEXT,
  result      TEXT NOT NULL DEFAULT '',
  error       TEXT NOT NULL DEFAULT '',
  created_at  TEXT NOT NULL,
  updated_at  TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_inbox_status ON inbox(status, id);

-- Changes waiting for the owner's confirmation.
CREATE TABLE IF NOT EXISTS proposals (
  id           INTEGER PRIMARY KEY AUTOINCREMENT,
  inbox_id     INTEGER,
  action       TEXT NOT NULL,             -- create | update | delete
  slug         TEXT NOT NULL,
  category     TEXT NOT NULL DEFAULT '',
  title        TEXT NOT NULL DEFAULT '',
  summary      TEXT NOT NULL DEFAULT '',
  tags_json    TEXT NOT NULL DEFAULT '[]',
  body_md      TEXT NOT NULL DEFAULT '',
  base_version INTEGER NOT NULL DEFAULT 0,
  change_note  TEXT NOT NULL DEFAULT '',
  source       TEXT NOT NULL DEFAULT '',
  status       TEXT NOT NULL DEFAULT 'pending',  -- pending | accepted | rejected | requeued
  created_at   TEXT NOT NULL,
  resolved_at  TEXT
);
CREATE INDEX IF NOT EXISTS idx_proposals_status ON proposals(status, id);

CREATE TABLE IF NOT EXISTS devices (
  id           TEXT PRIMARY KEY,
  name         TEXT NOT NULL,
  token_hash   TEXT NOT NULL UNIQUE,
  token_hint   TEXT NOT NULL,
  created_at   TEXT NOT NULL,
  last_seen_at TEXT,
  revoked_at   TEXT
);

CREATE TABLE IF NOT EXISTS settings (
  key   TEXT PRIMARY KEY,
  value TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS login_failures (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  ip         TEXT NOT NULL,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_login_failures ON login_failures(created_at);
