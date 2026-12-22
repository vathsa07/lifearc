-- Independent Cloudflare pilot only. No changes to the old platform migrations.
CREATE TABLE IF NOT EXISTS google_auth_users (
 uid TEXT PRIMARY KEY,
 email TEXT NOT NULL,
 adult_confirmed_at INTEGER NOT NULL,
 created INTEGER NOT NULL,
 updated INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS google_auth_attempts (
 state_hash TEXT PRIMARY KEY,
 nonce TEXT NOT NULL,
 pkce_verifier TEXT NOT NULL,
 return_path TEXT NOT NULL,
 expires INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS google_auth_attempt_expiry ON google_auth_attempts(expires);
CREATE TABLE IF NOT EXISTS google_auth_sessions (
 token_hash TEXT PRIMARY KEY,
 uid TEXT NOT NULL REFERENCES google_auth_users(uid) ON DELETE CASCADE,
 expires INTEGER NOT NULL,
 created INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS google_auth_session_expiry ON google_auth_sessions(expires);
CREATE INDEX IF NOT EXISTS google_auth_session_uid ON google_auth_sessions(uid);
