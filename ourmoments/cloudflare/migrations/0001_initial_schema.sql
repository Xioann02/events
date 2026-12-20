PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS users (
  clerk_user_id TEXT PRIMARY KEY,
  email TEXT NOT NULL DEFAULT '',
  first_name TEXT NOT NULL DEFAULT '',
  last_name TEXT NOT NULL DEFAULT '',
  image_url TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
) STRICT;

CREATE TABLE IF NOT EXISTS events (
  id TEXT PRIMARY KEY,
  owner_clerk_id TEXT NOT NULL REFERENCES users(clerk_user_id) ON DELETE CASCADE,
  public_slug TEXT NOT NULL UNIQUE,
  plan_id TEXT,
  title TEXT NOT NULL,
  site_json TEXT NOT NULL,
  dashboard_json TEXT NOT NULL,
  guest_upload_enabled INTEGER NOT NULL DEFAULT 1 CHECK (guest_upload_enabled IN (0, 1)),
  guest_upload_token_hash TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  deleted_at TEXT
) STRICT;

CREATE INDEX IF NOT EXISTS events_by_owner_updated ON events (owner_clerk_id, updated_at DESC);
CREATE INDEX IF NOT EXISTS events_by_public_slug ON events (public_slug);

CREATE TABLE IF NOT EXISTS event_assets (
  id TEXT PRIMARY KEY,
  event_id TEXT NOT NULL REFERENCES events(id) ON DELETE CASCADE,
  owner_clerk_id TEXT NOT NULL REFERENCES users(clerk_user_id) ON DELETE CASCADE,
  r2_key TEXT NOT NULL UNIQUE,
  file_name TEXT NOT NULL,
  content_type TEXT NOT NULL,
  byte_size INTEGER NOT NULL CHECK (byte_size >= 0),
  created_at TEXT NOT NULL
) STRICT;

CREATE INDEX IF NOT EXISTS event_assets_by_event ON event_assets (event_id, created_at DESC);
