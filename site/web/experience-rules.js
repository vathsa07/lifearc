// Presentation rules only. Existing reward entitlements remain authoritative.
export const FOCUS_CHOICES=[['health','Health','Build healthy habits'],['career','Career','Work toward a goal'],['money','Money','Track spending privately'],['mix','Mix','A bit of everything']];
export const FLAG_DEFS=[
 ['habits','Habits',0],['goals','Goals',14],['money','Money tracker',14],['mood','Daily mood check-in',14],
 ['games','Mini games',3],['residence','My residence',3],['crew_home','Crew home',3],['season','Season collection',7],
 ['explore','Public wins',7],['community','Buddies & groups',14],['challenges','Weekly challenges',14],['battles','Squad battles',21],
 ['classic','Classic RPG',21],['world','Virtual city',21],['map','Live map',3],['clan_preview','Clan (preview)',21],['legacy_journal','Classic journal',21],['connections','Activity connections (planned)',21],['interests','Interest preferences',14]
];
export const focusTools=focus=>focus==='mix'?['habits','goals','money']:focus==='career'?['habits','goals']:focus==='money'?['habits','money']:['habits'];
export const preferredTool=focus=>focus==='career'?'goals':focus==='money'?'money':'habits';
export function experienceFlags(prefs,days){
 const n=Math.max(0,Number(days)||0),p=prefs||{},stored=Array.isArray(p.unlocked)?p.unlocked:[];
 return FLAG_DEFS.filter(([flag,,cost])=>p.legacy||stored.includes(flag)||focusTools(p.focus).includes(flag)||n>=cost).map(x=>x[0])
}
export function mapTab(route){return ({today:'today',progress:'progress',calendar:'progress',plan:'progress',guild:'crew',community:'crew',wins:'crew',adventure:'crew','shared-home':'crew',me:'character',hero:'character',season:'character',home:'character',world:'character',growth:'today'})[route]||null}
export function progressDays(rows,today){
 const days=new Set(rows.map(r=>r.day).filter(d=>d<=today));
 const shift=(d,n)=>new Date(Date.parse(d+'T00:00:00Z')+n*86400000).toISOString().slice(0,10);
 const dow=(new Date(today+'T00:00:00Z').getUTCDay()+6)%7,first=shift(today,-dow);
 let cursor=days.has(today)?today:shift(today,-1),streak=0;while(days.has(cursor)){streak++;cursor=shift(cursor,-1)}
 const week=Array.from({length:7},(_,i)=>{const date=shift(first,i);return {date,done:days.has(date),future:date>today}});
 return {streak,week,completed:week.filter(x=>x.done).length,total:days.size}
}
