-- Additive. Existing crew membership and account deletion cascades remove private receipts.
CREATE TABLE IF NOT EXISTS crew_instants (
 id TEXT PRIMARY KEY,
 uid TEXT NOT NULL REFERENCES squad_members(uid) ON DELETE CASCADE,
 squad TEXT NOT NULL REFERENCES squads(id) ON DELETE CASCADE,
 day TEXT NOT NULL,
 kind TEXT NOT NULL CHECK(kind IN ('photo','audio')),
 category TEXT NOT NULL DEFAULT '',
 status TEXT NOT NULL DEFAULT 'active' CHECK(status IN ('active','reported','removed','rejected')),
 created INTEGER NOT NULL,
 expires INTEGER NOT NULL,
 UNIQUE(uid,day,kind)
);
CREATE INDEX IF NOT EXISTS crew_instants_pair ON crew_instants(squad,uid,day,status);
CREATE INDEX IF NOT EXISTS crew_instants_today ON crew_instants(squad,day,status);
CREATE TABLE IF NOT EXISTS crew_instant_media (
 post TEXT PRIMARY KEY REFERENCES crew_instants(id) ON DELETE CASCADE,
 mime TEXT NOT NULL,
 payload TEXT NOT NULL,
 expires INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS crew_instant_media_expiry ON crew_instant_media(expires);
CREATE TABLE IF NOT EXISTS crew_instant_reports (
 post TEXT NOT NULL REFERENCES crew_instants(id) ON DELETE CASCADE,
 reporter TEXT NOT NULL REFERENCES squad_members(uid) ON DELETE CASCADE,
 created INTEGER NOT NULL,
 PRIMARY KEY(post,reporter)
);
