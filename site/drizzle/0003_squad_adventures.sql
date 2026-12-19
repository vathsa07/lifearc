CREATE TABLE adventure_checkins (id TEXT PRIMARY KEY, uid TEXT NOT NULL, squad TEXT NOT NULL REFERENCES squads(id) ON DELETE CASCADE, day TEXT NOT NULL, mood TEXT NOT NULL, digest TEXT NOT NULL, photo_id TEXT REFERENCES progress_photos(id) ON DELETE SET NULL, created INTEGER NOT NULL, deleted INTEGER NOT NULL DEFAULT 0, UNIQUE(uid,day), UNIQUE(uid,digest));
--> statement-breakpoint
CREATE INDEX adventure_squad_day ON adventure_checkins(squad,day);
--> statement-breakpoint
CREATE TABLE adventure_reactions (post TEXT NOT NULL REFERENCES adventure_checkins(id) ON DELETE CASCADE, uid TEXT NOT NULL, emoji TEXT NOT NULL, PRIMARY KEY(post,uid));
