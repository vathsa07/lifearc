ALTER TABLE arc_solo_homes ADD COLUMN styles TEXT NOT NULL DEFAULT '{}';
--> statement-breakpoint
CREATE TABLE arc_crew_badges (squad TEXT NOT NULL REFERENCES squads(id) ON DELETE CASCADE, week TEXT NOT NULL, earned INTEGER NOT NULL, PRIMARY KEY(squad,week));
--> statement-breakpoint
CREATE TABLE arc_worn_badges (uid TEXT PRIMARY KEY, badge TEXT NOT NULL);
