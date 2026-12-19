// Public progress pilot: fail closed until an authorized human reviewer is configured.
async function progressAPI(req,env,url){
 const db=env.DB,bucket=env.PHOTOS,uid=req.headers.get('oai-authenticated-user-id'),email=req.headers.get('oai-authenticated-user-email');
 const adminEmail=String(env.PROGRESS_MODERATOR_EMAIL||'').trim().toLowerCase(),admin=!!(email&&adminEmail&&email.toLowerCase()===adminEmail);
 if(!uid||!email)return req.method==='GET'&&url.pathname==='/api/progress'?json({signedIn:false}):err('Sign in first.',401);
 if(!db||!bucket)return err('Photo storage unavailable.',503);
 const day=indiaDay(),banned=!!await one(db,'SELECT 1 FROM progress_bans WHERE uid=?',uid);
 const snapshot=async()=>{
  const own=await one(db,'SELECT id,day,category,status FROM progress_photos WHERE uid=? AND day=?',uid,day);
  if(banned)return {signedIn:true,banned:true,admin:false,day,feed:[]};
  const before=url.searchParams.get('before'),cursor=before&&/^[0-9]{10,16}:[a-f0-9]{32}$/.test(before)?before.split(':'):null;
  const posts=await many(db,"SELECT p.id,p.alias,p.category,p.day,p.created,p.uid=? AS mine,(SELECT emoji FROM progress_reactions WHERE post=p.id AND uid=?) AS reaction,(SELECT count(*) FROM progress_reactions WHERE post=p.id) AS cheers,(SELECT 1 FROM progress_reports WHERE post=p.id AND uid=?) AS reported FROM progress_photos p WHERE status='approved' AND NOT EXISTS(SELECT 1 FROM progress_bans b WHERE b.uid=p.uid) AND "+blockedClause('p.uid')+(cursor?" AND (p.created<? OR (p.created=? AND p.id<?))":"")+" ORDER BY p.created DESC,p.id DESC LIMIT 13",uid,uid,uid,uid,uid,...(cursor?[Number(cursor[0]),Number(cursor[0]),cursor[1]]:[]));const page=posts.slice(0,12),tail=page.at(-1),next=posts.length>12&&tail?tail.created+':'+tail.id:null;
  const queue=admin?await many(db,"SELECT p.id,p.alias,p.category,p.status,p.day,(SELECT count(*) FROM progress_reports WHERE post=p.id) AS reports FROM progress_photos p WHERE status='pending' OR (status='approved' AND EXISTS(SELECT 1 FROM progress_reports WHERE post=p.id)) ORDER BY p.created LIMIT 50"):[];
  const approvedDays=(await many(db,"SELECT day FROM progress_photos WHERE uid=? AND status='approved' ORDER BY day DESC LIMIT 400",uid)).map(x=>x.day);
  const todayCount=Number((await one(db,"SELECT count(*) AS n FROM progress_photos WHERE status='approved' AND day=? AND NOT EXISTS(SELECT 1 FROM progress_bans b WHERE b.uid=progress_photos.uid) AND "+blockedClause('progress_photos.uid'),day,uid,uid)).n);
  return {signedIn:true,approvedDays,todayCount,admin,ready:!!adminEmail,day,own:own||null,next,feed:page.map(x=>({id:x.id,alias:x.alias,category:x.category,day:x.day,mine:!!x.mine,reaction:x.reaction,reported:!!x.reported,cheers:x.mine?Number(x.cheers):undefined})),queue};
 };
 if(req.method==='GET'){
  if(url.pathname==='/api/progress')return json(await snapshot());
  const match=url.pathname.match(/^\/api\/progress\/photo\/([a-f0-9]{32})$/);
  if(!match)return err('Not found.',404);
  if(banned)return err('Account suspended.',403);
  const p=await one(db,'SELECT uid,status FROM progress_photos WHERE id=?',match[1]);
  if(!p||!['pending','approved'].includes(p.status)||(!admin&&p.status!=='approved'&&p.uid!==uid)||await one(db,'SELECT 1 FROM progress_bans WHERE uid=?',p.uid)||(!admin&&await isBlocked(db,uid,p.uid)))return err('Photo unavailable.',404);
  const ob=await bucket.get('progress/'+match[1]);if(!ob)return err('Photo unavailable.',404);
  return new Response(ob.body,{headers:{'Content-Type':'image/jpeg','Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff','Content-Security-Policy':"default-src 'none'",'Cross-Origin-Resource-Policy':'same-origin'}});
 }
 if(banned)return err('Account suspended.',403);
 if(req.method!=='POST'||req.headers.get('Origin')!==url.origin||!req.headers.get('Content-Type')?.startsWith('application/json'))return err('Same-origin JSON required.',403);
 const action=url.pathname.split('/').at(-1);
 let b;try{const reader=req.body.getReader(),dec=new TextDecoder();let size=0,s='';while(true){const v=await reader.read();if(v.done)break;size+=v.value.length;if(size>400000){await reader.cancel();return err('Photo is too large.',413)}s+=dec.decode(v.value,{stream:true})}b=JSON.parse(s+dec.decode());if(!b||Array.isArray(b)||typeof b!=='object')throw 0}catch{return err('Invalid request.')}
 const id=typeof b.id==='string'&&/^[a-f0-9]{32}$/.test(b.id)?b.id:null;
 if(action==='post'){
  if(!adminEmail)return err('Photo submission opens when a moderator is configured.',503);
  if(b.consent!==true||!WIN_CATEGORIES.includes(b.category)||!validLabel(b.alias,22))return err('Choose a safe win, nickname, and confirm public-sharing consent.');
  const captured=await one(db,'SELECT category FROM arc_daily WHERE uid=? AND day=?',uid,day);
  if(captured&&captured.category!==b.category)return err('Use the category of today’s clocked win.',409);
  const bytes=imageBytes(b.image);if(!bytes||bytes.length>270000)return err('Choose a compressed JPEG photo.');
  const stale=await many(db,"SELECT id FROM progress_photos WHERE status='uploading' AND created<? ORDER BY created LIMIT 10",Date.now()-15*60*1000);
  for(const x of stale){const changedRow=await run(db,"UPDATE progress_photos SET status='deleted' WHERE id=? AND status='uploading'",x.id);if(changed(changedRow)){try{await bucket.delete('progress/'+x.id);await run(db,"DELETE FROM progress_photos WHERE id=? AND status='deleted'",x.id)}catch{}}}
  const pending=await one(db,"SELECT count(*) AS n FROM progress_photos WHERE status IN ('pending','uploading')");
  if(pending.n>=100)return err('Review queue is full. Try again later.',429);
  const post=random();
  const result=await run(db,"INSERT OR IGNORE INTO progress_photos(id,uid,day,alias,category,status,created) SELECT ?,?,?,?,?,'uploading',? WHERE (SELECT count(*) FROM progress_photos WHERE status IN ('pending','uploading'))<100",post,uid,day,b.alias.trim(),b.category,Date.now());
  if(!changed(result)){if(await one(db,'SELECT 1 FROM progress_photos WHERE uid=? AND day=?',uid,day))return err('You already submitted one photo today.',409);return err('Review queue is full. Try again later.',429)}
  try{await bucket.put('progress/'+post,bytes,{httpMetadata:{contentType:'image/jpeg'}});const saved=await run(db,"UPDATE progress_photos SET status='pending' WHERE id=? AND status='uploading'",post);if(!changed(saved)){await bucket.delete('progress/'+post);return err('Submission no longer available.',409)}}
  catch(e){try{await bucket.delete('progress/'+post);await run(db,"DELETE FROM progress_photos WHERE id=? AND status='uploading'",post)}catch{await run(db,"UPDATE progress_photos SET status='deleted' WHERE id=? AND status='uploading'",post)};return err('Photo could not be saved. Try again.',503)}
 }else if(action==='remove'){
  if(!id)return err('Choose a photo.');const p=await one(db,'SELECT uid,status FROM progress_photos WHERE id=?',id);if(!p||p.uid!==uid)return err('Not available.',404);
  await run(db,"UPDATE progress_photos SET status='deleted' WHERE id=? AND uid=?",id,uid);await bucket.delete('progress/'+id);
 }else if(action==='react'||action==='report'){
  if(!id)return err('Choose a photo.');const p=await one(db,"SELECT uid FROM progress_photos WHERE id=? AND status='approved' AND NOT EXISTS(SELECT 1 FROM progress_bans b WHERE b.uid=progress_photos.uid)",id);
  if(!p||p.uid===uid||await isBlocked(db,uid,p.uid))return err('Photo not available.',404);
  if(action==='react'){if(b.emoji!==null&&!WIN_REACTIONS.includes(b.emoji))return err('Choose a positive reaction.');if(b.emoji===null)await run(db,'DELETE FROM progress_reactions WHERE post=? AND uid=?',id,uid);else await run(db,'INSERT INTO progress_reactions(post,uid,emoji) VALUES(?,?,?) ON CONFLICT(post,uid) DO UPDATE SET emoji=excluded.emoji',id,uid,b.emoji)}
  else await run(db,'INSERT OR IGNORE INTO progress_reports(post,uid,created) VALUES(?,?,?)',id,uid,Date.now());
 }else if(action==='review'){
  if(!admin)return err('Moderator only.',403);if(!id||!['approve','reject','ban'].includes(b.decision))return err('Choose a review outcome.');
  const p=await one(db,"SELECT uid,status FROM progress_photos WHERE id=? AND status IN ('pending','approved')",id);if(!p)return err('Photo no longer available.',404);
  if(b.decision==='approve'){await run(db,"UPDATE progress_photos SET status='approved' WHERE id=? AND status='pending'",id);await run(db,'DELETE FROM progress_reports WHERE post=?',id)}
  else if(b.decision==='reject'){await run(db,"UPDATE progress_photos SET status='rejected' WHERE id=?",id);await bucket.delete('progress/'+id)}
  else{if(p.uid===uid)return err('Cannot ban your own moderator account.');const images=await many(db,"SELECT id FROM progress_photos WHERE uid=? AND status IN ('pending','approved','uploading')",p.uid);
   await db.batch([stmt(db,'INSERT OR IGNORE INTO progress_bans(uid,created) VALUES(?,?)',p.uid,Date.now()),stmt(db,"UPDATE progress_photos SET status='rejected' WHERE uid=? AND status IN ('pending','approved','uploading')",p.uid)]);
   for(const x of images)await bucket.delete('progress/'+x.id).catch(()=>{});
  }
 }else return err('Not found.',404);
 return json(await snapshot())
}
