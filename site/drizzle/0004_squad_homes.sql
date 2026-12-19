CREATE TABLE squad_homes (squad TEXT PRIMARY KEY REFERENCES squads(id) ON DELETE CASCADE, points INTEGER NOT NULL DEFAULT 0 CHECK(points>=0), created INTEGER NOT NULL);
--> statement-breakpoint
CREATE TABLE home_receipts (token TEXT PRIMARY KEY, day TEXT NOT NULL, checkin TEXT NOT NULL);
--> statement-breakpoint
CREATE INDEX home_receipts_day ON home_receipts(day);
--> statement-breakpoint
CREATE TABLE home_furniture (squad TEXT NOT NULL REFERENCES squad_homes(squad) ON DELETE CASCADE, room TEXT NOT NULL, slot INTEGER NOT NULL CHECK(slot BETWEEN 0 AND 2), item TEXT NOT NULL, PRIMARY KEY(squad,room,slot), UNIQUE(squad,item));
--> statement-breakpoint
CREATE TABLE home_nooks (squad TEXT NOT NULL REFERENCES squad_homes(squad) ON DELETE CASCADE, uid TEXT NOT NULL, theme TEXT NOT NULL, model TEXT NOT NULL, fit TEXT NOT NULL, PRIMARY KEY(squad,uid));
