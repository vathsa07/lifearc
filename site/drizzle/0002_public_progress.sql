CREATE TABLE progress_photos (id TEXT PRIMARY KEY, uid TEXT NOT NULL, day TEXT NOT NULL, alias TEXT NOT NULL, category TEXT NOT NULL, status TEXT NOT NULL, created INTEGER NOT NULL, UNIQUE(uid,day));
--> statement-breakpoint
CREATE INDEX progress_photos_feed ON progress_photos(status,created);
--> statement-breakpoint
CREATE TABLE progress_reactions (post TEXT NOT NULL REFERENCES progress_photos(id) ON DELETE CASCADE, uid TEXT NOT NULL, emoji TEXT NOT NULL, PRIMARY KEY(post,uid));
--> statement-breakpoint
CREATE TABLE progress_reports (post TEXT NOT NULL REFERENCES progress_photos(id) ON DELETE CASCADE, uid TEXT NOT NULL, created INTEGER NOT NULL, PRIMARY KEY(post,uid));
--> statement-breakpoint
CREATE TABLE progress_bans (uid TEXT PRIMARY KEY, created INTEGER NOT NULL);
