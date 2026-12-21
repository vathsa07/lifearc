// Shared allowlist. Never include names, photos, focus answers, text, account IDs or money.
export const ANALYTICS_TABS=['today','progress','crew','character'];
export const ANALYTICS_FLAGS=['private_tools','games','residence','season','community','challenges','battles','explore','classic','map','mood','goals','money','habits','crew_home','world','clan_preview','legacy_journal','connections','interests'];
export const ANALYTICS_EVENTS=['visit','first_log','crew_invited','crew_joined','tab_opened','flag_unlocked'];
export const analyticsDay=(now=Date.now())=>new Date(now+19800000).toISOString().slice(0,10);
export const analyticsShift=(d,n)=>new Date(Date.parse(d+'T00:00:00Z')+n*86400000).toISOString().slice(0,10);
export const analyticsValidEvent=(event,detail='')=>ANALYTICS_EVENTS.includes(event)&&(event==='tab_opened'?ANALYTICS_TABS.includes(detail):event==='flag_unlocked'?ANALYTICS_FLAGS.includes(detail):detail==='');
export const analyticsReturn=(start,today)=>today===analyticsShift(start,1)?'day_2_return':today===analyticsShift(start,6)?'day_7_return':null;
