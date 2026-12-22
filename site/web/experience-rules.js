import {t as tr} from './copy/index.js';
// Presentation rules only. Existing reward entitlements remain authoritative.
export const FOCUS_CHOICES=[['health',tr("settings.health"),tr("settings.build_healthy_habits")],['career',tr("settings.career"),tr("settings.work_toward_a_goal")],['money',tr("settings.money"),tr("settings.track_spending_privately")],['mix',tr("settings.mix"),tr("settings.a_bit_of_everything")]];
export const FLAG_DEFS=[
 ['habits',tr("settings.habits"),0],['goals',tr("settings.goals"),14],['money',tr("settings.money_tracker"),14],['mood',tr("settings.daily_mood_check_in"),14],
 ['games',tr("settings.mini_games"),3],['residence',tr("settings.my_residence"),3],['crew_home',tr("settings.crew_home"),3],['season',tr("settings.season_collection"),7],
 ['explore',tr("settings.public_wins"),7],['community',tr("settings.buddies_groups"),14],['challenges',tr("settings.weekly_challenges"),14],['battles',tr("settings.squad_battles"),21],
 ['classic',tr("settings.classic_rpg"),21],['world',tr("settings.virtual_city"),21],['map',tr("settings.live_map"),3],['clan_preview',tr("settings.clan_preview"),21],['legacy_journal',tr("settings.classic_journal"),21],['connections',tr("settings.activity_connections_planned"),21],['interests',tr("settings.interest_preferences"),14]
];
export const focusTools=focus=>focus==='mix'?['habits','goals','money']:focus==='career'?['habits','goals']:focus==='money'?['habits','money']:['habits'];
export const preferredTool=focus=>focus==='career'?'goals':focus==='money'?'money':'habits';
export function experienceFlags(prefs,days){
 const n=Math.max(0,Number(days)||0),p=prefs||{},stored=Array.isArray(p.unlocked)?p.unlocked:[];
 return FLAG_DEFS.filter(([flag,,cost])=>p.legacy||stored.includes(flag)||focusTools(p.focus).includes(flag)||n>=cost).map(x=>x[0])
}
export function mapTab(route){return ({today:'today',progress:'progress',calendar:'progress',plan:'progress',guild:'crew',community:'crew',wins:'crew',adventure:'crew','shared-home':'crew',me:'character',hero:'character',season:'character',home:'character',world:'character',growth:'today'})[route]||null}
export const retiredFeatures = new Set(["residence","crew_home","world","map"]);
export function progressDays(rows,today,scratch=[]){
 const marks=new Set(scratch.filter(d=>d<=today));
 const days=new Set(rows.map(r=>r.day).filter(d=>d<=today));
 const shift=(d,n)=>new Date(Date.parse(d+'T00:00:00Z')+n*86400000).toISOString().slice(0,10);
 const dow=(new Date(today+'T00:00:00Z').getUTCDay()+6)%7,first=shift(today,-dow);
 let cursor=days.has(today)?today:shift(today,-1),streak=0;while(days.has(cursor)){streak++;cursor=shift(cursor,-1)}
 const week=Array.from({length:7},(_,i)=>{const date=shift(first,i);return {date,done:days.has(date),marked:days.has(date)||marks.has(date),scratched:marks.has(date),future:date>today}});
 return {streak,week,completed:week.filter(x=>x.done).length,markedCount:week.filter(x=>x.marked).length,total:days.size}
}
