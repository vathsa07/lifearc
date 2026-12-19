// Shared home: squad membership authorizes every read/write. Prior check-ins are
// grandfathered once. An opaque day receipt ensures one home point per player/day.
async function homeToken(uid,day){
 return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode('lifearc-home|'+uid+'|'+day))),x=>x.toString(16).padStart(2,'0')).join('');
}
async function ensureHome(db,squad,day=adventureDate()){
 const r=await run(db,`INSERT OR IGNORE INTO squad_homes(squad,points,created)
 SELECT s.id,(SELECT count(DISTINCT c.day) FROM adventure_checkins c WHERE c.squad=s.id AND c.deleted=0),?
 FROM squads s WHERE s.id=?`,Date.now(),squad);
 if(changed(r)){
  await db.batch([
   stmt(db,"INSERT OR IGNORE INTO home_furniture(squad,room,slot,item) VALUES(?,'penthouse',0,'sofa')",squad),
   stmt(db,"INSERT OR IGNORE INTO home_days(squad,day,receipt) SELECT squad,day,'legacy:'||day FROM adventure_checkins WHERE squad=? AND deleted=0 GROUP BY squad,day",squad)
  ]);
  const existing=await many(db,'SELECT uid,id FROM adventure_checkins WHERE squad=? AND day=?',squad,day);
  if(existing.length)await db.batch(await Promise.all(existing.map(async c=>stmt(db,'INSERT OR IGNORE INTO home_receipts(token,day,checkin) VALUES(?,?,?)',await homeToken(c.uid,day),day,c.id))));
 }
 return one(db,'SELECT points,legacy_points FROM squad_homes WHERE squad=?',squad);
}
// One global day receipt per player and one credited date per crew. Both entry
// points use the same transaction, so a win and an adventure cannot double-award.
async function homeDaySteps(db,uid,squad,day,id,source){
 const token=await homeToken(uid,day),table=source==='win'?'daily_wins':'adventure_checkins';
 return [
  stmt(db,`INSERT OR IGNORE INTO home_receipts(token,day,checkin) SELECT ?,?,? WHERE EXISTS(SELECT 1 FROM ${table} WHERE id=? AND squad=? AND deleted=0)`,token,day,id,id,squad),
  stmt(db,'INSERT OR IGNORE INTO home_days(squad,day,receipt) SELECT ?,?,? WHERE EXISTS(SELECT 1 FROM home_receipts WHERE token=? AND checkin=?)',squad,day,id,token,id),
  stmt(db,'UPDATE squad_homes SET points=points+1 WHERE squad=? AND EXISTS(SELECT 1 FROM home_days WHERE squad=? AND day=? AND receipt=?)',squad,squad,day,id),
  stmt(db,'DELETE FROM home_receipts WHERE day<?',day)
 ];
}
// Crew badges are durable once earned, and expose only group totals, never individual activity.
async function crewChapter(db,squad,day=indiaDay()){
 const week=adventureWeek(day),end=shiftAdventureDay(week,6);
 const dates=await one(db,'SELECT count(*) AS n FROM home_days WHERE squad=? AND day BETWEEN ? AND ?',squad,week,end);
 const contributors=await one(db,`SELECT COUNT(DISTINCT uid) AS n FROM (
 SELECT c.uid AS uid FROM adventure_checkins c JOIN squad_members m ON m.uid=c.uid AND m.squad=c.squad
 WHERE c.squad=? AND c.day BETWEEN ? AND ? AND c.deleted=0
 UNION SELECT w.uid AS uid FROM daily_wins w JOIN squad_members m ON m.uid=w.uid AND m.squad=w.squad
 WHERE w.squad=? AND w.day BETWEEN ? AND ? AND w.deleted=0
 AND (EXISTS(SELECT 1 FROM arc_daily a WHERE a.uid=w.uid AND a.day=w.day AND a.category=w.category) OR EXISTS(SELECT 1 FROM progress_photos p WHERE p.uid=w.uid AND p.day=w.day AND p.category=w.category AND p.status IN ('pending','approved')))
 ) AS contributors WHERE NOT EXISTS(SELECT 1 FROM progress_bans b WHERE b.uid=contributors.uid)`,squad,week,end,squad,week,end);
 const days=Number(dates.n),people=Number(contributors.n);
 if(days>=3&&people>=2)await run(db,'INSERT OR IGNORE INTO arc_crew_badges(squad,week,earned) VALUES(?,?,?)',squad,week,Date.now());
 const badges=await many(db,'SELECT week FROM arc_crew_badges WHERE squad=? ORDER BY week DESC LIMIT 52',squad);
 const total=await one(db,'SELECT count(*) AS n FROM arc_crew_badges WHERE squad=?',squad);
 return {week,end,days,people,earned:badges.some(x=>x.week===week),total:Number(total.n),archive:badges.map(x=>x.week)};
}
async function creditCheckin(db,uid,squad,day,checkinId,mood,digest,photoId){
 await ensureHome(db,squad,day);
 const results=await db.batch([
  stmt(db,'INSERT OR IGNORE INTO adventure_checkins(id,uid,squad,day,mood,digest,photo_id,created) SELECT ?,uid,squad,?,?,?,?,? FROM squad_members WHERE uid=? AND squad=?',checkinId,day,mood,digest,photoId,Date.now(),uid,squad),
  ...await homeDaySteps(db,uid,squad,day,checkinId,'adventure')
 ]);
 const saved=changed(results[0]);if(saved)await crewChapter(db,squad,day);return saved;
}
const HOME_WIN_LABELS={move:['🏃','Moved my body'],learn:['📚','Learned something'],create:['🎨','Made something'],care:['🌱','Took care of myself'],connect:['🤝','Showed up for someone'],focus:['🎯','Finished something'],courage:['✨','Did something brave'],rest:['🌙','Rested intentionally'],career:['💼','Made career progress'],money:['💸','Managed my money']};
async function homeSnapshot(db,uid,m){
 if(!m)return {signedIn:true,squad:null};
 const h=await ensureHome(db,m.squad);
 if(!h)return {signedIn:true,squad:null};
 const members=await many(db,`SELECT sm.alias,sm.uid=? AS mine,n.theme,n.model,n.fit
 FROM squad_members sm LEFT JOIN home_nooks n ON n.squad=sm.squad AND n.uid=sm.uid
 WHERE sm.squad=? AND NOT EXISTS(SELECT 1 FROM progress_bans b WHERE b.uid=sm.uid) AND ${blockedClause('sm.uid')} ORDER BY sm.joined,sm.uid`,uid,m.squad,uid,uid);
 const furniture=await many(db,'SELECT room,slot,item FROM home_furniture WHERE squad=? ORDER BY room,slot',m.squad);
 const memories=await many(db,`SELECT c.id,c.day,c.mood,sm.alias,CASE WHEN p.status='approved' AND p.uid=c.uid AND p.day=c.day THEN p.id ELSE NULL END AS photoId
 FROM adventure_checkins c JOIN squad_members sm ON sm.uid=c.uid AND sm.squad=c.squad LEFT JOIN progress_photos p ON p.id=c.photo_id
 WHERE c.squad=? AND c.deleted=0 AND NOT EXISTS(SELECT 1 FROM progress_bans b WHERE b.uid=c.uid)
 AND ${blockedClause('c.uid')} ORDER BY c.day DESC,c.created DESC LIMIT 12`,m.squad,uid,uid);
 const shared=await many(db,`SELECT w.id,w.day,w.category,sm.alias,CASE WHEN p.status='approved' THEN p.id ELSE NULL END AS photoId
 FROM daily_wins w JOIN squad_members sm ON sm.uid=w.uid AND sm.squad=w.squad
 LEFT JOIN progress_photos p ON p.uid=w.uid AND p.day=w.day AND p.category=w.category
 WHERE w.squad=? AND w.deleted=0 AND NOT EXISTS(SELECT 1 FROM progress_bans b WHERE b.uid=w.uid) AND ${blockedClause('w.uid')}
 AND (EXISTS(SELECT 1 FROM arc_daily a WHERE a.uid=w.uid AND a.day=w.day AND a.category=w.category) OR p.status IN ('pending','approved'))
 ORDER BY w.day DESC,w.created DESC LIMIT 12`,m.squad,uid,uid);
 const ownDays=await arcEarnedDays(db,uid);
 const all=[...memories.map(x=>({...x,quest:adventureFor(x.day).title,icon:adventureFor(x.day).icon})),...shared.map(x=>({...x,mood:'Daily win',quest:(HOME_WIN_LABELS[x.category]||['✦','Daily win'])[1],icon:(HOME_WIN_LABELS[x.category]||['✦','Daily win'])[0]}))].sort((a,b)=>b.day.localeCompare(a.day)).slice(0,12);
 return {signedIn:true,squad:{name:m.name,points:Number(h.points),legacyPoints:Number(h.legacy_points),members:members.map(x=>({...x,mine:!!x.mine})),furniture,memories:all,ownFits:ARC_FASHION.filter(f=>f.cost<=ownDays).map(f=>f.id),chapter:await crewChapter(db,m.squad)}};
}
async function homeAPI(req,env,url){
 const uid=req.headers.get('oai-authenticated-user-id'),email=req.headers.get('oai-authenticated-user-email'),db=env.DB;
 if(!uid||!email)return req.method==='GET'&&url.pathname==='/api/home'?json({signedIn:false}):err('Sign in first.',401);
 if(!db)return err('Home storage unavailable.',503);
 if(await one(db,'SELECT 1 FROM progress_bans WHERE uid=?',uid))return err('Account suspended.',403);
 const m=await member(db,uid);
 if(req.method==='GET'&&url.pathname==='/api/home')return json(await homeSnapshot(db,uid,m));
 if(req.method!=='POST'||req.headers.get('Origin')!==url.origin||!req.headers.get('Content-Type')?.startsWith('application/json'))return err('Same-origin JSON required.',403);
 if(!m)return err('Join a squad first.',403);
 let b;try{const reader=req.body.getReader(),dec=new TextDecoder();let n=0,s='';while(true){const v=await reader.read();if(v.done)break;n+=v.value.length;if(n>2048){await reader.cancel();return err('Request too large.',413)}s+=dec.decode(v.value,{stream:true})}b=JSON.parse(s+dec.decode());if(!b||typeof b!=='object'||Array.isArray(b))throw 0}catch{return err('Invalid request.')}
 const h=await ensureHome(db,m.squad);if(!h)return err('Squad not found.',404);
 const action=url.pathname.split('/').at(-1);
 // Never take a squad id or target member from client input.
 if(action==='place'||action==='remove'){
  const room=HOME_ROOMS.find(x=>x.id===b.room);
  if(!room||!HOME_SLOTS.includes(b.slot))return err('Choose a room and display spot.');
  if(!homeUnlocked(room,h.points,h.legacy_points))return err('Earn more memories to unlock this room.',403);
  if(action==='place'){
   const item=HOME_ITEMS.find(x=>x.id===b.item);if(!item)return err('Choose a collectible.');
   if(!homeUnlocked(item,h.points,h.legacy_points))return err('This collectible is still locked.',403);
   // Moving an item removes its old position without duplicating it. Last explicit
   // placement wins; two members changing different slots do not overwrite each other.
   await db.batch([
    stmt(db,'DELETE FROM home_furniture WHERE squad=? AND item=? AND EXISTS(SELECT 1 FROM squad_members WHERE uid=? AND squad=?)',m.squad,item.id,uid,m.squad),
    stmt(db,'INSERT INTO home_furniture(squad,room,slot,item) SELECT squad,?,?,? FROM squad_members WHERE uid=? AND squad=? ON CONFLICT(squad,room,slot) DO UPDATE SET item=excluded.item',room.id,b.slot,item.id,uid,m.squad)
   ]);
  }else await run(db,'DELETE FROM home_furniture WHERE squad=? AND room=? AND slot=? AND EXISTS(SELECT 1 FROM squad_members WHERE uid=? AND squad=?)',m.squad,room.id,b.slot,uid,m.squad);
 }else if(action==='nook'){
  if(!HOME_THEMES.some(x=>x.id===b.theme)||!HOME_MODELS.includes(b.model)||!ARC_FASHION.some(f=>f.id===b.fit))return err('Choose a theme, character and outfit.');
  if(!arcFitOwned(b.fit,await arcEarnedDays(db,uid)))return err('Earn this outfit before displaying it in your crew nook.',403);
  await run(db,'INSERT INTO home_nooks(squad,uid,theme,model,fit) SELECT squad,uid,?,?,? FROM squad_members WHERE uid=? AND squad=? ON CONFLICT(squad,uid) DO UPDATE SET theme=excluded.theme,model=excluded.model,fit=excluded.fit',b.theme,b.model,b.fit,uid,m.squad);
 }else return err('Not found.',404);
 return json(await homeSnapshot(db,uid,await member(db,uid)));
}
