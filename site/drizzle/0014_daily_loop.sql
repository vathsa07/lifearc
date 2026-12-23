-- Additive: opt-in push subscriptions are tied to the existing Google session.
-- Deleting/revoking that session automatically removes its device.
CREATE TABLE IF NOT EXISTS life_push_key (
 id INTEGER PRIMARY KEY CHECK(id=1),
 public_key TEXT NOT NULL,
 private_jwk TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS life_push_devices (
 endpoint TEXT PRIMARY KEY,
 uid TEXT NOT NULL REFERENCES google_auth_users(uid) ON DELETE CASCADE,
 session_hash TEXT NOT NULL REFERENCES google_auth_sessions(token_hash) ON DELETE CASCADE,
 p256dh TEXT NOT NULL,
 auth TEXT NOT NULL,
 next_at INTEGER,
 last_test INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS life_push_due ON life_push_devices(next_at);
CREATE INDEX IF NOT EXISTS life_push_uid ON life_push_devices(uid);
CREATE TABLE IF NOT EXISTS crew_instant_reactions (
 post TEXT NOT NULL REFERENCES crew_instants(id) ON DELETE CASCADE,
 uid TEXT NOT NULL REFERENCES squad_members(uid) ON DELETE CASCADE,
 reaction TEXT NOT NULL CHECK(reaction IN ('heart','clap','fire')),
 PRIMARY KEY(post,uid)
);
