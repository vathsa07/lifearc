-- Anonymous, opt-in installation cohorts; deliberately no account foreign keys.
CREATE TABLE life_analytics_clients (
 token_hash TEXT PRIMARY KEY NOT NULL,
 first_day TEXT NOT NULL
);
CREATE TABLE life_analytics_events (
 token_hash TEXT NOT NULL REFERENCES life_analytics_clients(token_hash) ON DELETE CASCADE,
 event TEXT NOT NULL CHECK(event IN ('visit','first_log','day_2_return','day_7_return','crew_invited','crew_joined','tab_opened','flag_unlocked')),
 detail TEXT NOT NULL DEFAULT '',
 day TEXT NOT NULL,
 PRIMARY KEY(token_hash,event,detail,day)
);
CREATE INDEX life_analytics_cohort_day ON life_analytics_clients(first_day);
CREATE INDEX life_analytics_event_day ON life_analytics_events(event,day,detail);
