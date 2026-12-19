CREATE TABLE arc_daily (
 uid TEXT NOT NULL,
 day TEXT NOT NULL,
 category TEXT NOT NULL,
 digest TEXT NOT NULL,
 created INTEGER NOT NULL,
 PRIMARY KEY(uid,day),
 UNIQUE(uid,digest)
);
