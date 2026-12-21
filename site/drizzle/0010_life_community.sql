CREATE TABLE life_social_profiles (uid TEXT PRIMARY KEY, handle TEXT UNIQUE NOT NULL, discoverable INTEGER NOT NULL DEFAULT 0, created INTEGER NOT NULL);
--> statement-breakpoint
CREATE TABLE life_buddies (id TEXT PRIMARY KEY,a TEXT NOT NULL,b TEXT NOT NULL,requested_by TEXT NOT NULL,status TEXT NOT NULL CHECK(status IN ('pending','accepted')),created INTEGER NOT NULL,UNIQUE(a,b),CHECK(a<b),CHECK(requested_by=a OR requested_by=b));
--> statement-breakpoint
CREATE INDEX life_buddies_b ON life_buddies(b,status);
--> statement-breakpoint
CREATE TABLE life_encouragement (sender TEXT NOT NULL,recipient TEXT NOT NULL,day TEXT NOT NULL,message TEXT NOT NULL,PRIMARY KEY(sender,recipient,day));
--> statement-breakpoint
CREATE TABLE life_group_members (uid TEXT NOT NULL,group_id TEXT NOT NULL,joined INTEGER NOT NULL,PRIMARY KEY(uid,group_id));
--> statement-breakpoint
CREATE TABLE life_group_posts (id TEXT PRIMARY KEY,uid TEXT NOT NULL,group_id TEXT NOT NULL,parent TEXT REFERENCES life_group_posts(id) ON DELETE CASCADE,body TEXT NOT NULL,visibility TEXT NOT NULL,status TEXT NOT NULL,created INTEGER NOT NULL);
--> statement-breakpoint
CREATE INDEX life_group_posts_feed ON life_group_posts(group_id,created);
--> statement-breakpoint
CREATE TABLE life_group_reactions (post TEXT NOT NULL REFERENCES life_group_posts(id) ON DELETE CASCADE,uid TEXT NOT NULL,emoji TEXT NOT NULL,PRIMARY KEY(post,uid));
--> statement-breakpoint
CREATE TABLE life_challenge_members (uid TEXT NOT NULL,challenge TEXT NOT NULL,week TEXT NOT NULL,visible INTEGER NOT NULL,PRIMARY KEY(uid,challenge,week));
--> statement-breakpoint
CREATE TABLE life_challenge_days (uid TEXT NOT NULL,challenge TEXT NOT NULL,week TEXT NOT NULL,day TEXT NOT NULL,PRIMARY KEY(uid,challenge,week,day),FOREIGN KEY(uid,challenge,week) REFERENCES life_challenge_members(uid,challenge,week) ON DELETE CASCADE);
--> statement-breakpoint
CREATE TABLE life_mutes (owner TEXT NOT NULL,target TEXT NOT NULL,PRIMARY KEY(owner,target));
--> statement-breakpoint
CREATE TABLE life_reports (id TEXT PRIMARY KEY,reporter TEXT NOT NULL,target_type TEXT NOT NULL,target_id TEXT NOT NULL,target_uid TEXT NOT NULL,reason TEXT NOT NULL,status TEXT NOT NULL DEFAULT 'open',created INTEGER NOT NULL,UNIQUE(reporter,target_type,target_id));
