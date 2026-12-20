CREATE TABLE IF NOT EXISTS rsvp_responses (
  id TEXT PRIMARY KEY,
  event_id TEXT NOT NULL REFERENCES events(id) ON DELETE CASCADE,
  response_key TEXT NOT NULL,
  name TEXT NOT NULL,
  contact TEXT NOT NULL,
  party_size INTEGER NOT NULL CHECK (party_size BETWEEN 1 AND 12),
  note TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL CHECK (status IN ('attending', 'declined')),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  UNIQUE (event_id, response_key)
) STRICT;

CREATE INDEX IF NOT EXISTS rsvp_responses_by_event_updated ON rsvp_responses (event_id, updated_at DESC);

-- A small, database-backed abuse guard for the public RSVP endpoint. It is not
-- a replacement for Turnstile on a high-traffic public event site.
CREATE TABLE IF NOT EXISTS public_rate_limits (
  rate_key TEXT PRIMARY KEY,
  request_count INTEGER NOT NULL DEFAULT 1,
  expires_at TEXT NOT NULL
) STRICT;
