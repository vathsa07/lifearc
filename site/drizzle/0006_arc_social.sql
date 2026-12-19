CREATE TABLE arc_profiles (uid TEXT PRIMARY KEY, alias TEXT NOT NULL, model TEXT NOT NULL, fit TEXT NOT NULL, era TEXT NOT NULL, reminder TEXT NOT NULL DEFAULT '', updated INTEGER NOT NULL);
--> statement-breakpoint
CREATE TABLE arc_solo_homes (uid TEXT PRIMARY KEY, layout TEXT NOT NULL, revision INTEGER NOT NULL DEFAULT 1);
--> statement-breakpoint
CREATE TABLE arc_blocks (owner TEXT NOT NULL, target TEXT NOT NULL, alias TEXT NOT NULL, token TEXT NOT NULL UNIQUE, created INTEGER NOT NULL, PRIMARY KEY(owner,target), CHECK(owner<>target));
--> statement-breakpoint
CREATE INDEX arc_blocks_target ON arc_blocks(target,owner);
--> statement-breakpoint
CREATE TABLE arc_deletions (uid TEXT PRIMARY KEY, created INTEGER NOT NULL);
--> statement-breakpoint
ALTER TABLE squad_homes ADD COLUMN legacy_points INTEGER NOT NULL DEFAULT 0;
--> statement-breakpoint
UPDATE squad_homes SET legacy_points=points;
--> statement-breakpoint
CREATE TABLE home_days (squad TEXT NOT NULL REFERENCES squad_homes(squad) ON DELETE CASCADE, day TEXT NOT NULL, receipt TEXT NOT NULL, PRIMARY KEY(squad,day));
--> statement-breakpoint
INSERT OR IGNORE INTO home_days(squad,day,receipt) SELECT c.squad,c.day,'legacy:'||c.day FROM adventure_checkins c JOIN squad_homes h ON h.squad=c.squad WHERE c.deleted=0 GROUP BY c.squad,c.day;
--> statement-breakpoint
INSERT OR IGNORE INTO home_days(squad,day,receipt) SELECT w.squad,w.day,'legacy:'||w.day FROM daily_wins w JOIN squad_homes h ON h.squad=w.squad WHERE w.deleted=0 AND (EXISTS(SELECT 1 FROM arc_daily a WHERE a.uid=w.uid AND a.day=w.day AND a.category=w.category) OR EXISTS(SELECT 1 FROM progress_photos p WHERE p.uid=w.uid AND p.day=w.day AND p.category=w.category AND p.status IN ('pending','approved'))) GROUP BY w.squad,w.day;
