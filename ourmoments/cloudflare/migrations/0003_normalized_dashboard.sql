PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS event_guests (
  id TEXT NOT NULL,
  event_id TEXT NOT NULL REFERENCES events(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  email TEXT NOT NULL DEFAULT '',
  phone TEXT NOT NULL DEFAULT '',
  adults INTEGER NOT NULL DEFAULT 1 CHECK (adults >= 0),
  children INTEGER NOT NULL DEFAULT 0 CHECK (children >= 0),
  party_size INTEGER NOT NULL DEFAULT 1 CHECK (party_size >= 1),
  rsvp_status TEXT NOT NULL DEFAULT 'pending' CHECK (rsvp_status IN ('attending', 'pending', 'declined')),
  invited_via TEXT NOT NULL DEFAULT '',
  invited_at TEXT NOT NULL DEFAULT '',
  attended INTEGER CHECK (attended IN (0, 1) OR attended IS NULL),
  note TEXT NOT NULL DEFAULT '',
  seating_table_id TEXT,
  meal TEXT NOT NULL DEFAULT '',
  invitation_reply INTEGER NOT NULL DEFAULT 0 CHECK (invitation_reply IN (0, 1)),
  sort_order INTEGER NOT NULL DEFAULT 0,
  updated_at TEXT NOT NULL,
  PRIMARY KEY (event_id, id)
) STRICT;

CREATE INDEX IF NOT EXISTS event_guests_by_event ON event_guests (event_id, sort_order);
CREATE INDEX IF NOT EXISTS event_guests_by_status ON event_guests (event_id, rsvp_status);

CREATE TABLE IF NOT EXISTS seating_tables (
  id TEXT NOT NULL,
  event_id TEXT NOT NULL REFERENCES events(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  capacity INTEGER NOT NULL DEFAULT 8 CHECK (capacity >= 1),
  sort_order INTEGER NOT NULL DEFAULT 0,
  updated_at TEXT NOT NULL,
  PRIMARY KEY (event_id, id)
) STRICT;

CREATE INDEX IF NOT EXISTS seating_tables_by_event ON seating_tables (event_id, sort_order);

CREATE TABLE IF NOT EXISTS floor_plan_shapes (
  id TEXT NOT NULL,
  event_id TEXT NOT NULL REFERENCES events(id) ON DELETE CASCADE,
  shape_type TEXT NOT NULL,
  label TEXT NOT NULL DEFAULT '',
  shape_json TEXT NOT NULL,
  sort_order INTEGER NOT NULL DEFAULT 0,
  updated_at TEXT NOT NULL,
  PRIMARY KEY (event_id, id)
) STRICT;

CREATE INDEX IF NOT EXISTS floor_plan_shapes_by_event ON floor_plan_shapes (event_id, sort_order);

CREATE TABLE IF NOT EXISTS vendors (
  id TEXT NOT NULL,
  event_id TEXT NOT NULL REFERENCES events(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  category TEXT NOT NULL DEFAULT 'Other',
  contact_name TEXT NOT NULL DEFAULT '',
  email TEXT NOT NULL DEFAULT '',
  phone TEXT NOT NULL DEFAULT '',
  website TEXT NOT NULL DEFAULT '',
  cost TEXT NOT NULL DEFAULT '',
  deposit TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'researching',
  note TEXT NOT NULL DEFAULT '',
  sort_order INTEGER NOT NULL DEFAULT 0,
  updated_at TEXT NOT NULL,
  PRIMARY KEY (event_id, id)
) STRICT;

CREATE INDEX IF NOT EXISTS vendors_by_event ON vendors (event_id, sort_order);

CREATE TABLE IF NOT EXISTS music_items (
  id TEXT NOT NULL,
  event_id TEXT NOT NULL REFERENCES events(id) ON DELETE CASCADE,
  name TEXT NOT NULL DEFAULT '',
  link TEXT NOT NULL DEFAULT '',
  platform TEXT NOT NULL DEFAULT '',
  content_type TEXT NOT NULL DEFAULT '',
  moment_type TEXT NOT NULL DEFAULT 'other',
  sort_order INTEGER NOT NULL DEFAULT 0,
  updated_at TEXT NOT NULL,
  PRIMARY KEY (event_id, id)
) STRICT;

CREATE INDEX IF NOT EXISTS music_items_by_event ON music_items (event_id, sort_order);

CREATE TABLE IF NOT EXISTS gifts (
  id TEXT NOT NULL,
  event_id TEXT NOT NULL REFERENCES events(id) ON DELETE CASCADE,
  guest_id TEXT NOT NULL DEFAULT '',
  guest_name TEXT NOT NULL DEFAULT '',
  gift_type TEXT NOT NULL CHECK (gift_type IN ('money', 'item')),
  amount TEXT NOT NULL DEFAULT '',
  currency TEXT NOT NULL DEFAULT 'EUR',
  gift_name TEXT NOT NULL DEFAULT '',
  note TEXT NOT NULL DEFAULT '',
  thanked INTEGER NOT NULL DEFAULT 0 CHECK (thanked IN (0, 1)),
  sort_order INTEGER NOT NULL DEFAULT 0,
  updated_at TEXT NOT NULL,
  PRIMARY KEY (event_id, id)
) STRICT;

CREATE INDEX IF NOT EXISTS gifts_by_event ON gifts (event_id, sort_order);

CREATE TABLE IF NOT EXISTS event_messages (
  id TEXT NOT NULL,
  event_id TEXT NOT NULL REFERENCES events(id) ON DELETE CASCADE,
  guest_id TEXT NOT NULL DEFAULT '',
  recipient_name TEXT NOT NULL DEFAULT '',
  email TEXT NOT NULL DEFAULT '',
  phone TEXT NOT NULL DEFAULT '',
  message TEXT NOT NULL DEFAULT '',
  sent_at TEXT NOT NULL DEFAULT '',
  direction TEXT NOT NULL DEFAULT 'received' CHECK (direction IN ('sent', 'received')),
  channel TEXT NOT NULL DEFAULT 'website',
  is_read INTEGER NOT NULL DEFAULT 0 CHECK (is_read IN (0, 1)),
  sort_order INTEGER NOT NULL DEFAULT 0,
  updated_at TEXT NOT NULL,
  PRIMARY KEY (event_id, id)
) STRICT;

CREATE INDEX IF NOT EXISTS event_messages_by_event ON event_messages (event_id, sent_at DESC);

CREATE TABLE IF NOT EXISTS dashboard_photos (
  id TEXT NOT NULL,
  event_id TEXT NOT NULL REFERENCES events(id) ON DELETE CASCADE,
  title TEXT NOT NULL DEFAULT '',
  uploader TEXT NOT NULL DEFAULT '',
  asset_ref TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved')),
  sort_order INTEGER NOT NULL DEFAULT 0,
  updated_at TEXT NOT NULL,
  PRIMARY KEY (event_id, id)
) STRICT;

CREATE INDEX IF NOT EXISTS dashboard_photos_by_event ON dashboard_photos (event_id, sort_order);

CREATE TABLE IF NOT EXISTS calendar_events (
  id TEXT NOT NULL,
  event_id TEXT NOT NULL REFERENCES events(id) ON DELETE CASCADE,
  event_date TEXT NOT NULL,
  event_time TEXT NOT NULL DEFAULT '',
  title TEXT NOT NULL,
  sort_order INTEGER NOT NULL DEFAULT 0,
  updated_at TEXT NOT NULL,
  PRIMARY KEY (event_id, id)
) STRICT;

CREATE INDEX IF NOT EXISTS calendar_events_by_event_date ON calendar_events (event_id, event_date, event_time);

CREATE TABLE IF NOT EXISTS daily_notes (
  event_id TEXT NOT NULL REFERENCES events(id) ON DELETE CASCADE,
  note_date TEXT NOT NULL,
  content TEXT NOT NULL DEFAULT '',
  updated_at TEXT NOT NULL,
  PRIMARY KEY (event_id, note_date)
) WITHOUT ROWID, STRICT;

CREATE TABLE IF NOT EXISTS general_notes (
  id TEXT NOT NULL,
  event_id TEXT NOT NULL REFERENCES events(id) ON DELETE CASCADE,
  title TEXT NOT NULL DEFAULT '',
  content TEXT NOT NULL DEFAULT '',
  sort_order INTEGER NOT NULL DEFAULT 0,
  updated_at TEXT NOT NULL,
  PRIMARY KEY (event_id, id)
) STRICT;

CREATE INDEX IF NOT EXISTS general_notes_by_event ON general_notes (event_id, sort_order);

CREATE TABLE IF NOT EXISTS dashboard_activity (
  id TEXT NOT NULL,
  event_id TEXT NOT NULL REFERENCES events(id) ON DELETE CASCADE,
  activity_text TEXT NOT NULL,
  activity_time TEXT NOT NULL DEFAULT '',
  tone TEXT NOT NULL DEFAULT 'neutral',
  sort_order INTEGER NOT NULL DEFAULT 0,
  updated_at TEXT NOT NULL,
  PRIMARY KEY (event_id, id)
) STRICT;

CREATE INDEX IF NOT EXISTS dashboard_activity_by_event ON dashboard_activity (event_id, sort_order);

CREATE TABLE IF NOT EXISTS dashboard_settings (
  event_id TEXT PRIMARY KEY REFERENCES events(id) ON DELETE CASCADE,
  site_url TEXT NOT NULL DEFAULT '',
  published INTEGER NOT NULL DEFAULT 0 CHECK (published IN (0, 1)),
  table_shape TEXT NOT NULL DEFAULT 'round',
  floor_width INTEGER,
  floor_height INTEGER,
  vendor_example_added INTEGER NOT NULL DEFAULT 0 CHECK (vendor_example_added IN (0, 1)),
  fixed_notes TEXT NOT NULL DEFAULT '',
  updated_at TEXT NOT NULL
) WITHOUT ROWID, STRICT;
