// Private daily ledger: photo bytes are validated/hashed and discarded. Public media
// stays in the separately moderated progress pipeline.
async function arcSnapshot(db,uid){
 const day=indiaDay();
 const rows=await many(db,`SELECT day,category,'captured' AS source FROM arc_daily WHERE uid=?
 UNION ALL SELECT day,category,'public' FROM progress_photos WHERE uid=? AND status IN ('pending','approved')
 ORDER BY day DESC`,uid,uid);
 const wins=[];const seen=new Set();
 for(const r of rows){if(seen.has(r.day))continue;seen.add(r.day);wins.push(r)}
 const account=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode('LifeArc-2-device|'+uid))),b=>b.toString(16).padStart(2,'0')).join('').slice(0,32);
 const post=await one(db,'SELECT status,category FROM progress_photos WHERE uid=? AND day=?',uid,day);
 const m=await member(db,uid);
 const shared=await one(db,'SELECT category,deleted FROM daily_wins WHERE uid=? AND day=?',uid,day);
 const scratchDays=(await many(db,"SELECT day FROM arc_scratch_days WHERE uid=? AND day<=? ORDER BY day DESC",uid,day)).map(r=>r.day);
 return {signedIn:true,account,day,wins,scratchDays,post:post||null,hasSquad:!!m,shared:shared||null,...await arcSettings(db,uid)};
}
async function arcAPI(req,env,url){
 const uid=req.headers.get('oai-authenticated-user-id'),email=req.headers.get('oai-authenticated-user-email'),db=env.DB;
 if(!uid||!email)return req.method==='GET'&&url.pathname==='/api/arc'?json({signedIn:false,day:indiaDay()}):err('Sign in first.',401);
 if(!db)return err('Personal progress storage unavailable.',503);
 if(req.method==='GET'&&url.pathname==='/api/arc'&&await one(db,'SELECT 1 FROM arc_deletions WHERE uid=?',uid))return json({signedIn:true,deleting:true,day:indiaDay(),wins:[],profile:null,decor:null,hasSquad:false});
 if(await one(db,'SELECT 1 FROM progress_bans WHERE uid=?',uid))return req.method==='GET'&&url.pathname==='/api/arc'?json({signedIn:true,banned:true,day:indiaDay(),wins:[],profile:null,decor:null,hasSquad:false}):err('Account suspended.',403);
 if(req.method==='GET'&&url.pathname==='/api/arc')return json(await arcSnapshot(db,uid));
 if(req.method!=='POST'||req.headers.get('Origin')!==url.origin||!req.headers.get('Content-Type')?.startsWith('application/json'))return err('Same-origin JSON required.',403);
 let b;try{const reader=req.body.getReader(),dec=new TextDecoder();let s='',n=0;while(true){let v=await reader.read();if(v.done)break;n+=v.value.length;if(n>400000){await reader.cancel();return err('Photo too large.',413)}s+=dec.decode(v.value,{stream:true})}b=JSON.parse(s+dec.decode());if(!b||typeof b!=='object'||Array.isArray(b))throw 0}catch{return err('Invalid request.')}
 const action=url.pathname.split('/').at(-1),day=indiaDay();
 if(action==='capture'){
  if(b.day!==day)return err('A new day has started. Refresh and try again.',409);
  if(b.honest!==true||!WIN_CATEGORIES.includes(b.category))return err('Choose a win and confirm it is yours.');
  const image=imageBytes(b.image);if(!image||image.length>270000)return err('Choose a compressed JPEG proof.');
  const own=await one(db,'SELECT category FROM progress_photos WHERE uid=? AND day=?',uid,day);
  if(own&&own.category!==b.category)return err('Your public submission already sets today’s win category.',409);
  const dig=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',image)),x=>x.toString(16).padStart(2,'0')).join('');
  const r=await run(db,'INSERT OR IGNORE INTO arc_daily(uid,day,category,digest,created) VALUES(?,?,?,?,?)',uid,day,b.category,dig,Date.now());
  if(!changed(r)){const same=await one(db,'SELECT category,digest FROM arc_daily WHERE uid=? AND day=?',uid,day);if(!same||same.category!==b.category||same.digest!==dig)return err('A win is already clocked today, or this proof was used before.',409)}
 }else if(action==='profile'||action==='decor'||action==='badge'){const failure=await saveArcSettings(db,uid,b,action);if(failure)return failure;
 }else if(action==='scratch'){
  if(!validScratchDay(b.day,day)||typeof b.scratched!=='boolean'||Object.keys(b).length!==2)return err('Choose a real date on or before today.');
  if(b.scratched)await run(db,'INSERT OR IGNORE INTO arc_scratch_days(uid,day,created) VALUES(?,?,?)',uid,b.day,Date.now());
  else await run(db,'DELETE FROM arc_scratch_days WHERE uid=? AND day=?',uid,b.day);
 }else if(action==='clear'){
  if(b.confirm!==true||Object.keys(b).length!==1)return err('Confirm deleting your private ledger.');
  await db.batch([stmt(db,'DELETE FROM arc_daily WHERE uid=?',uid),stmt(db,'DELETE FROM arc_scratch_days WHERE uid=?',uid),stmt(db,'DELETE FROM arc_solo_homes WHERE uid=?',uid),stmt(db,'DELETE FROM arc_worn_badges WHERE uid=?',uid)]);
 }else return err('Not found.',404);
 return json(await arcSnapshot(db,uid));
}
