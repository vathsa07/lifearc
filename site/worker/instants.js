// Private, crew-only Instants. No public-feed publication, no new paid storage.
// A single receipt per user / India day, with limited, expiring media in D1.
const instantAdmin=(req,env)=>{const email=req.headers.get('oai-authenticated-user-email'),admin=String(env.PROGRESS_MODERATOR_EMAIL||'').trim().toLowerCase();return !!(email&&admin&&email.toLowerCase()===admin)};
const instantId=x=>typeof x==='string'&&/^[a-f0-9]{32}$/.test(x);
async function instantBody(req){
 if(req.method!=='POST'||req.headers.get('Origin')!==new URL(req.url).origin||!req.headers.get('Content-Type')?.startsWith('application/json'))return null;
 try{const reader=req.body.getReader(),decoder=new TextDecoder();let raw='',size=0;while(true){const part=await reader.read();if(part.done)break;size+=part.value.length;if(size>270000){await reader.cancel();return null}raw+=decoder.decode(part.value,{stream:true})}
 const b=JSON.parse(raw+decoder.decode());return b&&typeof b==='object'&&!Array.isArray(b)?b:null}catch{return null}
}
function instantDecode(v){
 if(typeof v!=='string'||v.length>260000||!/^[A-Za-z0-9+/]+={0,2}$/.test(v))return null;
 try{return Uint8Array.from(atob(v),x=>x.charCodeAt(0))}catch{return null}
}
async function instantVisible(db,uid,id,crew,allowMuted=false){
 const p=await one(db,"SELECT i.*,m.alias FROM crew_instants i JOIN squad_members m ON m.uid=i.uid AND m.squad=i.squad WHERE i.id=? AND i.squad=? AND i.day=? AND i.status='active' AND EXISTS(SELECT 1 FROM squad_members v WHERE v.uid=? AND v.squad=i.squad) AND NOT EXISTS(SELECT 1 FROM progress_bans b WHERE b.uid=i.uid) AND NOT EXISTS(SELECT 1 FROM arc_deletions d WHERE d.uid=i.uid) AND "+blockedClause('i.uid'),id,crew,indiaDay(),uid,uid,uid);
 if(!p)return null;
 if(!allowMuted&&await one(db,'SELECT 1 FROM life_mutes WHERE owner=? AND target=?',uid,p.uid))return null;
 return p;
}
async function instantSnapshot(db,uid,admin,crew,now=Date.now()){
 const day=indiaDay(),mine=crew?await one(db,"SELECT id,kind,category,status,created,expires FROM crew_instants WHERE uid=? AND squad=? AND day=? AND kind='photo'",uid,crew.squad,day):null;
 const ownVoice=crew?await one(db,"SELECT id,kind,category,status,created,expires FROM crew_instants WHERE uid=? AND squad=? AND day=? AND kind='audio'",uid,crew.squad,day):null;
 const friends=[],feed=[],together=[];
 if(crew){
  const roster=await many(db,"SELECT m.uid,m.alias,EXISTS(SELECT 1 FROM life_mutes WHERE owner=? AND target=m.uid) AS muted FROM squad_members m WHERE m.squad=? AND m.uid<>? AND NOT EXISTS(SELECT 1 FROM progress_bans WHERE uid=m.uid) AND NOT EXISTS(SELECT 1 FROM arc_deletions WHERE uid=m.uid) AND "+blockedClause('m.uid')+" ORDER BY m.joined,m.uid",uid,crew.squad,uid,uid,uid);
  for(const f of roster){
   const rows=await many(db,"SELECT a.day FROM crew_instants a JOIN crew_instants b ON b.day=a.day AND b.squad=a.squad WHERE a.uid=? AND b.uid=? AND a.squad=? AND a.status='active' AND b.status='active' AND a.kind='photo' AND b.kind='photo' AND a.day<=? ORDER BY a.day DESC",uid,f.uid,crew.squad,day);
   if(!f.muted)together.push(...rows.map(x=>x.day));
   const posts=await many(db,"SELECT id,kind,category,created,expires FROM crew_instants WHERE uid=? AND squad=? AND day=? AND status='active'",f.uid,crew.squad,day);
   const post=posts.find(p=>p.kind==='photo');
   friends.push({alias:f.alias,muted:!!f.muted,sent:!!post,postId:posts[0]?.id||null,...instantStreak(rows.map(x=>x.day),day)});
   if(!f.muted)for(const item of posts)if(item.expires>now)feed.push({...item,alias:f.alias,mine:false,media:true});
  }
  for(const own of [mine,ownVoice])if(own?.status==='active'&&own.expires>now)feed.push({...own,alias:crew.alias,mine:true,media:true});
 }
 // Only positive reactions from current, visible members. No private identifiers in feed.
 const reactionsReady=!!await one(db,"SELECT 1 FROM sqlite_master WHERE type='table' AND name='crew_instant_reactions'");
 if(reactionsReady)for(const p of feed){
  const rows=await many(db,"SELECT r.reaction,r.uid=? AS mine FROM crew_instant_reactions r JOIN squad_members m ON m.uid=r.uid AND m.squad=? WHERE r.post=? AND NOT EXISTS(SELECT 1 FROM life_mutes mu WHERE mu.owner=? AND mu.target=r.uid) AND NOT EXISTS(SELECT 1 FROM progress_bans b WHERE b.uid=r.uid) AND "+blockedClause('r.uid'),uid,crew.squad,p.id,uid,uid,uid);
  p.reaction=rows.find(r=>r.mine)?.reaction||null;p.cheers=rows.length;
 }
 const queue=admin?await many(db,"SELECT i.id,i.kind,i.day,i.category,m.alias,(SELECT count(*) FROM crew_instant_reports r WHERE r.post=i.id) AS reports,EXISTS(SELECT 1 FROM crew_instant_media im WHERE im.post=i.id AND im.expires>?) AS media FROM crew_instants i JOIN squad_members m ON m.uid=i.uid AND m.squad=i.squad WHERE i.status='reported' ORDER BY i.created LIMIT 50",now):[];
 return {signedIn:true,hasSquad:!!crew,day,mine,ownVoice,friends,weekly:instantWeekly(together,day),reactionsReady,feed:feed.sort((a,b)=>b.created-a.created),admin,queue};
}
async function instantExport(db,uid){
 if(!await one(db,"SELECT 1 FROM sqlite_master WHERE type='table' AND name='crew_instants'"))return [];
 return many(db,'SELECT day,kind,category,status,created,expires FROM crew_instants WHERE uid=? ORDER BY day DESC',uid);
}
async function instantsAPI(req,env,url){
 const db=env.DB,uid=req.headers.get('oai-authenticated-user-id');
 if(!uid||!req.headers.get('oai-authenticated-user-email'))return req.method==='GET'?json({signedIn:false}):err('Sign in first.',401);
 if(!db)return err('Storage unavailable.',503);
 if(await one(db,'SELECT 1 FROM progress_bans WHERE uid=?',uid))return err('Account suspended.',403);
 const crew=await member(db,uid),admin=instantAdmin(req,env),now=Date.now(),day=indiaDay(),action=url.pathname.split('/').at(-1);
 const snapshot=async()=>instantSnapshot(db,uid,admin,await member(db,uid),now);
 // On-access physical cleanup; expired media is never readable even before cleanup.
 await run(db,'DELETE FROM crew_instant_media WHERE expires<=?',now);
 if(req.method==='GET'){
  if(url.pathname==='/api/instants')return json(await snapshot());
  const match=url.pathname.match(/^\/api\/instants\/media\/([a-f0-9]{32})$/);
  if(!match)return err('Not found.',404);
  const id=match[1];
  const p=admin?await one(db,"SELECT id FROM crew_instants WHERE id=? AND status='reported'",id):null;
  const visible=p||(crew?await instantVisible(db,uid,id,crew.squad):null);
  if(!visible)return err('Instant unavailable.',404);
  const media=await one(db,'SELECT mime,payload FROM crew_instant_media WHERE post=? AND expires>?',id,now);
  if(!media||(!p&&visible.expires<=now))return err('Instant unavailable.',404);
  const bytes=instantDecode(media.payload);if(!bytes)return err('Instant unavailable.',404);
  const headers={'Content-Type':media.mime,'Content-Length':String(bytes.length),'Cache-Control':'no-store, private','X-Content-Type-Options':'nosniff','Cross-Origin-Resource-Policy':'same-origin','Accept-Ranges':'bytes'};
  const range=req.headers.get('Range');if(range){
   const parts=range.match(/^bytes=(\d+)-(\d*)$/);
   if(!parts||Number(parts[1])>=bytes.length)return new Response(null,{status:416,headers:{...headers,'Content-Range':'bytes */'+bytes.length,'Content-Length':'0'}});
   const start=Number(parts[1]),end=Math.min(bytes.length-1,parts[2]?Number(parts[2]):bytes.length-1);
   if(end<start)return new Response(null,{status:416,headers:{...headers,'Content-Range':'bytes */'+bytes.length,'Content-Length':'0'}});
   return new Response(bytes.slice(start,end+1),{status:206,headers:{...headers,'Content-Length':String(end-start+1),'Content-Range':'bytes '+start+'-'+end+'/'+bytes.length}});
  }
  return new Response(bytes,{headers});
 }
 const b=await instantBody(req);if(!b)return err('Same-origin JSON required.',403);
 if(action==='review'){
  if(!admin)return err('Moderator only.',403);
  if(!instantId(b.id)||!['approve','reject','ban'].includes(b.decision))return err('Choose a review outcome.');
  const p=await one(db,"SELECT uid FROM crew_instants WHERE id=? AND status='reported'",b.id);if(!p)return err('Instant unavailable.',404);
  if(b.decision==='approve'){await db.batch([stmt(db,"UPDATE crew_instants SET status='active' WHERE id=? AND status='reported'",b.id),stmt(db,'DELETE FROM crew_instant_reports WHERE post=?',b.id),stmt(db,'UPDATE crew_instant_media SET expires=(SELECT expires FROM crew_instants WHERE id=?) WHERE post=?',b.id,b.id)])}
  else if(b.decision==='reject')await db.batch([stmt(db,"UPDATE crew_instants SET status='rejected' WHERE id=?",b.id),stmt(db,'DELETE FROM crew_instant_media WHERE post=?',b.id)]);
  else {if(p.uid===uid)return err('Cannot ban your own moderator account.');await db.batch([stmt(db,'INSERT OR IGNORE INTO progress_bans(uid,created) VALUES(?,?)',p.uid,now),stmt(db,"UPDATE crew_instants SET status='rejected' WHERE uid=?",p.uid),stmt(db,'DELETE FROM crew_instant_media WHERE post IN (SELECT id FROM crew_instants WHERE uid=?)',p.uid)])}
  return json(await snapshot());
 }
 if(!crew)return err('Join a squad first.',403);
 if(action==='send'){
  if(b.consent!==true||!['photo','audio'].includes(b.kind))return err('Confirm your Instant is yours and appropriate.');
  const id=random(),expires=now+INSTANT_TTL;let mime='',payload='',category='';
  if(b.kind==='photo'){
   const image=imageBytes(b.media);if(!image||image.length>INSTANT_MAX_PHOTO)return err('Choose a smaller JPEG photo.');
   mime='image/jpeg';payload=b.media;
  }else if(b.kind==='audio'){
   const audio=instantDecode(b.media);if(!instantAudioMime(audio,b.mime))return err('Choose a short supported voice note.');
   mime=b.mime;payload=b.media;
  }
  // Same daily uniqueness applies across groups; membership checked inside INSERT.
  const results=await db.batch([
   stmt(db,"INSERT OR IGNORE INTO crew_instants(id,uid,squad,day,kind,category,status,created,expires) SELECT ?,uid,squad,?,?,?,'active',?,? FROM squad_members WHERE uid=? AND squad=?",id,day,b.kind,category,now,expires,uid,crew.squad),
   ...(payload?[stmt(db,'INSERT INTO crew_instant_media(post,mime,payload,expires) SELECT id,?,?,? FROM crew_instants WHERE id=?',mime,payload,expires,id)]:[])
  ]);
  if(!changed(results[0]))return err('You already sent this type of update today, or your crew changed.',409);
 }else if(action==='react'){
  if(!instantId(b.id)||!(b.reaction===null||['heart','clap','fire'].includes(b.reaction)))return err('Choose a positive reaction.');
  const p=await instantVisible(db,uid,b.id,crew.squad);if(!p||p.uid===uid||p.expires<=now)return err('Instant unavailable.',404);
  if(!await one(db,"SELECT 1 FROM sqlite_master WHERE type='table' AND name='crew_instant_reactions'"))return err('This feature is not ready yet.',503);
  if(b.reaction===null)await run(db,'DELETE FROM crew_instant_reactions WHERE post=? AND uid=?',p.id,uid);
  else await run(db,'INSERT INTO crew_instant_reactions(post,uid,reaction) VALUES(?,?,?) ON CONFLICT(post,uid) DO UPDATE SET reaction=excluded.reaction',p.id,uid,b.reaction);
 }else if(action==='remove'){
  if(!instantId(b.id))return err('Choose an Instant.');
  const p=await one(db,'SELECT id FROM crew_instants WHERE id=? AND uid=? AND squad=?',b.id,uid,crew.squad);if(!p)return err('Instant unavailable.',404);
  await db.batch([stmt(db,"UPDATE crew_instants SET status='removed' WHERE id=?",b.id),stmt(db,'DELETE FROM crew_instant_media WHERE post=?',b.id)]);
 }else if(['report','block','mute','unmute'].includes(action)){
  if(!instantId(b.id))return err('Choose an Instant.');
  const p=await instantVisible(db,uid,b.id,crew.squad,action==='unmute');
  if(!p||p.uid===uid)return err('Instant unavailable.',404);
  if(action==='report')await db.batch([stmt(db,'INSERT OR IGNORE INTO crew_instant_reports(post,reporter,created) VALUES(?,?,?)',p.id,uid,now),stmt(db,"UPDATE crew_instants SET status='reported' WHERE id=? AND status='active'",p.id),stmt(db,'UPDATE crew_instant_media SET expires=? WHERE post=?',now+7*INSTANT_TTL,p.id)]);
  else if(action==='block')await blockTarget(db,uid,p.uid,p.alias);
  else if(action==='mute')await run(db,'INSERT OR IGNORE INTO life_mutes(owner,target) VALUES(?,?)',uid,p.uid);
  else await run(db,'DELETE FROM life_mutes WHERE owner=? AND target=?',uid,p.uid);
 }else return err('Not found.',404);
 return json(await snapshot());
}
