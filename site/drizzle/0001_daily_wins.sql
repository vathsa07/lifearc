CREATE TABLE daily_wins (id TEXT PRIMARY KEY, uid TEXT NOT NULL, squad TEXT NOT NULL, day TEXT NOT NULL, category TEXT NOT NULL, created INTEGER NOT NULL, deleted INTEGER NOT NULL DEFAULT 0, UNIQUE(uid,day));
--> statement-breakpoint
CREATE INDEX daily_wins_feed ON daily_wins(squad,day,deleted);
--> statement-breakpoint
CREATE TABLE daily_win_reactions (post TEXT NOT NULL REFERENCES daily_wins(id) ON DELETE CASCADE, uid TEXT NOT NULL, emoji TEXT NOT NULL, PRIMARY KEY(post,uid));
