// Private squad story. Uploaded proof is hashed and discarded; approved public photos
// can be linked only by their owner, with explicit consent. No captions or free text.
async function adventuresAPI(req,env,url){
 const db=env.DB,uid=req.headers.get('oai-authenticated-user-id'),email=req.headers.get('oai-authenticated-user-email');
 if(!uid||!email)return req.method==='GET'&&url.pathname==='/api/adventures'?json({signedIn:false,day:adventureDate(),quest:adventureFor(adventureDate())}):err('Sign in first.',401);
 if(!db)return err('Adventure storage unavailable.',503);
 const day=adventureDate(),week=adventureWeek(day),m=await member(db,uid);
 if(await one(db,'SELECT 1 FROM progress_bans WHERE uid=?',uid))return err('Account suspended.',403);
 const wanted=url.searchParams.get('week')||week;
 const weeks=Array.from({length:8},(_,i)=>shiftAdventureDay(week,-7*i));
 if(!weeks.includes(wanted))return err('Choose a recent story week.');
 const snap=async()=>{
  const ownDays=(await many(db,'SELECT day FROM adventure_checkins WHERE uid=? AND deleted=0 ORDER BY day DESC LIMIT 400',uid)).map(x=>x.day);
  const base={signedIn:true,day,week,quest:adventureFor(day),weeks,ownDays};
  if(!m)return {...base,squad:null};
  const roster=await many(db,'SELECT sm.alias,sm.uid=? AS mine,EXISTS(SELECT 1 FROM adventure_checkins c WHERE c.uid=sm.uid AND c.squad=sm.squad AND c.day=? AND c.deleted=0) AS done FROM squad_members sm WHERE sm.squad=? AND NOT EXISTS(SELECT 1 FROM progress_bans b WHERE b.uid=sm.uid) ORDER BY sm.joined,sm.uid',uid,day,m.squad);
  const own=await one(db,'SELECT id,deleted FROM adventure_checkins WHERE uid=? AND day=?',uid,day);
  const ownWin=await one(db,"SELECT id,status FROM progress_photos WHERE uid=? AND day=? AND status IN ('pending','approved')",uid,day);
  const rows=await many(db,`SELECT c.id,c.day,c.mood,c.uid=? AS mine,sm.alias,c.uid,
    CASE WHEN p.status='approved' AND p.uid=c.uid AND p.day=c.day THEN p.id ELSE NULL END AS photoId,
    (SELECT emoji FROM adventure_reactions WHERE post=c.id AND uid=?) AS reaction,
    (SELECT count(*) FROM adventure_reactions r JOIN squad_members rm ON rm.uid=r.uid AND rm.squad=c.squad WHERE r.post=c.id AND NOT EXISTS(SELECT 1 FROM progress_bans b WHERE b.uid=r.uid)) AS cheers
    FROM adventure_checkins c JOIN squad_members sm ON sm.uid=c.uid AND sm.squad=c.squad
    LEFT JOIN progress_photos p ON p.id=c.photo_id
    WHERE c.squad=? AND c.day>=? AND c.day<=? AND c.deleted=0
    AND NOT EXISTS(SELECT 1 FROM progress_bans b WHERE b.uid=c.uid)
    ORDER BY c.day DESC,c.created DESC`,uid,uid,m.squad,wanted,shiftAdventureDay(wanted,6));
  const people=new Set(rows.map(r=>r.uid)).size,days=new Set(rows.map(r=>r.day)).size;
  const moments=rows.map(({uid:ignored,...r})=>({...r,mine:!!r.mine,cheers:Number(r.cheers),quest:adventureFor(r.day)}));
  return {...base,squad:{name:m.name,invite:m.leader===uid?m.invite:null,members:roster.map(r=>({alias:r.alias,mine:!!r.mine,done:!!r.done})),own,ownWin,story:{week:wanted,days,people,total:rows.length,level:memoryLevel(rows.length,people),moments}}};
 };
 if(req.method==='GET'&&url.pathname==='/api/adventures')return json(await snap());
 if(req.method!=='POST'||req.headers.get('Origin')!==url.origin||!req.headers.get('Content-Type')?.startsWith('application/json'))return err('Same-origin JSON required.',403);
 if(!m)return err('Create or join a squad first.',403);
 let b;try{const reader=req.body.getReader(),dec=new TextDecoder();let n=0,s='';while(true){const v=await reader.read();if(v.done)break;n+=v.value.length;if(n>400000){await reader.cancel();return err('Image too large.',413)}s+=dec.decode(v.value,{stream:true})}b=JSON.parse(s+dec.decode());if(!b||Array.isArray(b)||typeof b!=='object')throw 0}catch{return err('Invalid request.')}
 const action=url.pathname.split('/').at(-1);
 if(action==='checkin'){
  if(b.day!==day)return err('The day changed. Refresh to see today’s adventure.',409);
  if(b.honest!==true||!ADVENTURE_MOODS.some(x=>x[0]===b.mood))return err('Choose a mood and confirm you completed the adventure.');
  let digest,photoId=null;
  if(b.photoId){
   if(b.sharePhoto!==true||typeof b.photoId!=='string'||!/^[a-f0-9]{32}$/.test(b.photoId)||b.image)return err('Choose your own public photo and confirm sharing.');
   const owned=await one(db,"SELECT id FROM progress_photos WHERE id=? AND uid=? AND day=? AND status IN ('pending','approved')",b.photoId,uid,day);
   if(!owned)return err('Only your own photo from today may be linked.',404);
   photoId=owned.id;digest='public:'+photoId;
  }else{
   const bytes=imageBytes(b.image);if(!bytes||bytes.length>270000)return err('Choose a valid photo as proof.');
   digest=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),x=>x.toString(16).padStart(2,'0')).join('');
  }
  const r=await run(db,'INSERT OR IGNORE INTO adventure_checkins(id,uid,squad,day,mood,digest,photo_id,created) SELECT ?,uid,squad,?,?,?,?,? FROM squad_members WHERE uid=? AND squad=?',random(),day,b.mood,digest,photoId,Date.now(),uid,m.squad);
  if(!changed(r))return err('You already checked in today, reused a proof image, or your squad changed.',409);
 }else if(action==='react'){
  if(typeof b.id!=='string'||!/^[a-f0-9]{32}$/.test(b.id)||!(b.emoji===null||ADVENTURE_REACTIONS.includes(b.emoji)))return err('Choose a positive reaction.');
  const p=await one(db,'SELECT c.id FROM adventure_checkins c JOIN squad_members sm ON sm.uid=c.uid AND sm.squad=c.squad WHERE c.id=? AND c.squad=? AND c.uid<>? AND c.deleted=0 AND NOT EXISTS(SELECT 1 FROM progress_bans b WHERE b.uid=c.uid)',b.id,m.squad,uid);
  if(!p)return err('Memory not available.',404);
  if(b.emoji===null)await run(db,'DELETE FROM adventure_reactions WHERE post=? AND uid=?',b.id,uid);
  else await run(db,'INSERT INTO adventure_reactions(post,uid,emoji) SELECT ?,uid,? FROM squad_members WHERE uid=? AND squad=? ON CONFLICT(post,uid) DO UPDATE SET emoji=excluded.emoji',b.id,b.emoji,uid,m.squad);
 }else if(action==='remove'){
  const p=await one(db,'SELECT id FROM adventure_checkins WHERE id=? AND uid=? AND squad=? AND deleted=0',String(b.id||''),uid,m.squad);
  if(!p)return err('Memory not available.',404);
  await db.batch([stmt(db,'UPDATE adventure_checkins SET deleted=1,photo_id=NULL WHERE id=?',p.id),stmt(db,'DELETE FROM adventure_reactions WHERE post=?',p.id)]);
 }else return err('Not found.',404);
 return json(await snap());
}
