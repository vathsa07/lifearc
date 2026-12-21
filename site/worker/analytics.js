// First-party anonymous, opt-in cohort data. Platform identity is used only
// for authorizing the aggregate admin read, never for identifying event senders.
function analyticsAdmin(req,env){
 const allowed=String(env.ANALYTICS_ADMIN_EMAIL||env.PROGRESS_MODERATOR_EMAIL||'').trim().toLowerCase();
 return !!allowed&&!!req.headers.get('oai-authenticated-user-id')&&req.headers.get('oai-authenticated-user-email')?.trim().toLowerCase()===allowed
}
async function analyticsHash(token){return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode('LifeArc anonymous analytics v1|'+token))),x=>x.toString(16).padStart(2,'0')).join('')}
async function analyticsPrune(db,today){
 const cutoff=analyticsShift(today,-89);
 await db.batch([stmt(db,'DELETE FROM life_analytics_events WHERE token_hash IN (SELECT token_hash FROM life_analytics_clients WHERE first_day < ?)',cutoff),stmt(db,'DELETE FROM life_analytics_clients WHERE first_day < ?',cutoff)])
}
async function analyticsFunnel(db,today){
 await analyticsPrune(db,today);
 const count=async(event)=>Number((await one(db,'SELECT count(DISTINCT token_hash) AS n FROM life_analytics_events WHERE event=?',event)).n);
 const total=Number((await one(db,'SELECT count(*) AS n FROM life_analytics_clients')).n);
 const eligible=async(days)=>Number((await one(db,'SELECT count(*) AS n FROM life_analytics_clients WHERE first_day <= ?',analyticsShift(today,-days))).n);
 const detail=async(event)=>Object.fromEntries((await many(db,'SELECT detail,count(DISTINCT token_hash) AS devices,count(*) AS events FROM life_analytics_events WHERE event=? GROUP BY detail',event)).map(x=>[x.detail,{devices:Number(x.devices),events:Number(x.events)}]));
 return {day:today,window:90,visitors:total,firstLog:await count('first_log'),day2:{returned:await count('day_2_return'),eligible:await eligible(1)},day7:{returned:await count('day_7_return'),eligible:await eligible(6)},crewInvited:await count('crew_invited'),crewJoined:await count('crew_joined'),tabs:await detail('tab_opened'),flags:await detail('flag_unlocked')}
}
async function analyticsAPI(req,env,url){
 const path=url.pathname,db=env.DB;
 if(req.method==='GET'&&path==='/api/analytics/access')return json({admin:analyticsAdmin(req,env)});
 if(req.method==='GET'&&path==='/api/analytics/admin'){
  if(!analyticsAdmin(req,env))return err('Admin only.',403);
  if(!db)return err('Analytics storage unavailable.',503);
  return json(await analyticsFunnel(db,analyticsDay()))
 }
 if(req.method!=='POST'||!['/api/analytics/event','/api/analytics/forget'].includes(path))return err('Not found.',404);
 if(req.headers.get('Origin')!==url.origin||!req.headers.get('Content-Type')?.startsWith('application/json'))return err('Same-origin JSON required.',403);
 if(!db)return err('Analytics storage unavailable.',503);
 let b;try{const reader=req.body.getReader();const dec=new TextDecoder();let s='',n=0;while(true){const v=await reader.read();if(v.done)break;n+=v.value.length;if(n>1024){await reader.cancel();return err('Invalid event.',413)}s+=dec.decode(v.value,{stream:true})}b=JSON.parse(s+dec.decode());if(!b||Array.isArray(b)||typeof b!=='object'||!(/^[a-f0-9]{32}$/).test(b.token||''))throw 0}catch{return err('Invalid event.')}
 const key=await analyticsHash(b.token),today=analyticsDay();
 if(path.endsWith('/forget')){
  if(Object.keys(b).length!==1)return err('Invalid request.');
  await db.batch([stmt(db,'DELETE FROM life_analytics_events WHERE token_hash=?',key),stmt(db,'DELETE FROM life_analytics_clients WHERE token_hash=?',key)]);
  return json({ok:true})
 }
 if(Object.keys(b).length!==4||b.consent!==true||typeof b.detail!=='string'||!analyticsValidEvent(b.event,b.detail))return err('Invalid event.');
 await analyticsPrune(db,today);
 await run(db,'INSERT OR IGNORE INTO life_analytics_clients(token_hash,first_day) VALUES(?,?)',key,today);
 const cohort=await one(db,'SELECT first_day FROM life_analytics_clients WHERE token_hash=?',key);
 const add=(event,detail='',once=false)=>once?stmt(db,'INSERT OR IGNORE INTO life_analytics_events(token_hash,event,detail,day) SELECT ?,?,?,? WHERE NOT EXISTS(SELECT 1 FROM life_analytics_events WHERE token_hash=? AND event=? AND detail=?)',key,event,detail,today,key,event,detail):stmt(db,'INSERT OR IGNORE INTO life_analytics_events(token_hash,event,detail,day) VALUES(?,?,?,?)',key,event,detail,today);
 const steps=[add('visit')],returned=analyticsReturn(cohort.first_day,today);
 if(returned)steps.push(add(returned,'',true));
 if(b.event!=='visit')steps.push(add(b.event,b.detail,b.event!=='tab_opened'));
 await db.batch(steps);return json({ok:true})
}
