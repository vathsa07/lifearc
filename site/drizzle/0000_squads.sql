CREATE TABLE squads (id TEXT PRIMARY KEY, name TEXT NOT NULL, invite TEXT NOT NULL UNIQUE, leader TEXT NOT NULL, created INTEGER NOT NULL);
--> statement-breakpoint
CREATE TABLE squad_members (uid TEXT PRIMARY KEY, squad TEXT NOT NULL REFERENCES squads(id) ON DELETE CASCADE, alias TEXT NOT NULL, joined INTEGER NOT NULL);
--> statement-breakpoint
CREATE INDEX squad_members_squad ON squad_members(squad);
--> statement-breakpoint
CREATE TABLE squad_proofs (uid TEXT NOT NULL, squad TEXT NOT NULL REFERENCES squads(id) ON DELETE CASCADE, week TEXT NOT NULL, quest TEXT NOT NULL, digest TEXT NOT NULL, created INTEGER NOT NULL, PRIMARY KEY(uid,week,quest), UNIQUE(uid,digest));
--> statement-breakpoint

CREATE INDEX squad_proofs_score ON squad_proofs(squad,week);
--> statement-breakpoint

CREATE TABLE squad_cheers (id TEXT PRIMARY KEY, squad TEXT NOT NULL REFERENCES squads(id) ON DELETE CASCADE, uid TEXT NOT NULL, phrase TEXT NOT NULL, created INTEGER NOT NULL);
--> statement-breakpoint
CREATE INDEX squad_cheers_feed ON squad_cheers(squad,created);
--> statement-breakpoint
CREATE TABLE squad_queue (squad TEXT NOT NULL REFERENCES squads(id) ON DELETE CASCADE, week TEXT NOT NULL, size INTEGER NOT NULL, created INTEGER NOT NULL, PRIMARY KEY(squad,week));
--> statement-breakpoint
CREATE TABLE squad_matches (id TEXT PRIMARY KEY, week TEXT NOT NULL, size INTEGER NOT NULL, created INTEGER NOT NULL);
--> statement-breakpoint
CREATE TABLE squad_match_sides (squad TEXT NOT NULL REFERENCES squads(id) ON DELETE CASCADE, week TEXT NOT NULL, match_id TEXT NOT NULL REFERENCES squad_matches(id) ON DELETE CASCADE, PRIMARY KEY(squad,week));
--> statement-breakpoint
CREATE INDEX squad_match_id ON squad_match_sides(match_id);
