// All account data is scoped to the hosting-platform authenticated identity.
// Never expose a stable platform uid in the client API.
const ARC_ERAS=['main','independent','soft','career','creative','social'];
const ARC_MODELS=['female','male'];
async function arcEarnedDays(db,uid){const row=await one(db,"SELECT COUNT(*) AS n FROM (SELECT day FROM arc_daily WHERE uid=? UNION SELECT day FROM progress_photos WHERE uid=? AND status IN ('pending','approved')) WHERE day<=?",uid,uid,indiaDay());return Number(row.n)}
const validReminder=v=>typeof v==='string'&&(v===''||/^([01]\d|2[0-3]):[0-5]\d$/.test(v));
const blockedClause=(actor)=>"NOT EXISTS(SELECT 1 FROM arc_blocks ab WHERE (ab.owner=? AND ab.target="+actor+") OR (ab.target=? AND ab.owner="+actor+"))";
const isBlocked=async(db,a,b)=>!!await one(db,'SELECT 1 FROM arc_blocks WHERE (owner=? AND target=?) OR (owner=? AND target=?)',a,b,b,a);
async function arcSettings(db,uid){
 const p=await one(db,'SELECT alias,model,fit,era,reminder FROM arc_profiles WHERE uid=?',uid);
 const h=await one(db,'SELECT layout,revision,styles FROM arc_solo_homes WHERE uid=?',uid);
 let decor=null;if(h){try{decor={layout:JSON.parse(h.layout),revision:Number(h.revision),styles:JSON.parse(h.styles||'{}')}}catch{}}
 const worn=await one(db,'SELECT badge FROM arc_worn_badges WHERE uid=?',uid);
 return {profile:p||null,decor,badge:worn?.badge||''};
}
async function saveArcSettings(db,uid,b,action){
 if(action==='badge'){
  if(typeof b.key!=='string'||(b.key!==''&&!/^\d{4}-Q[1-4]$/.test(b.key))||Object.keys(b).length!==1)return err('Choose a season keepsake.');
  if(!b.key){await run(db,'DELETE FROM arc_worn_badges WHERE uid=?',uid);return null}
  const days=await many(db,"SELECT day FROM arc_daily WHERE uid=? UNION SELECT day FROM progress_photos WHERE uid=? AND status IN ('pending','approved')",uid,uid);
  const records=arcSeasonRecords(days.map(x=>({...x,category:'win'})),indiaDay());
  if(![records.current,...records.archive].some(x=>x.key===b.key&&x.earned))return err('Earn this season keepsake before wearing it.',403);
  await run(db,'INSERT INTO arc_worn_badges(uid,badge) VALUES(?,?) ON CONFLICT(uid) DO UPDATE SET badge=excluded.badge',uid,b.key);return null
 }
 if(action==='profile'){
  if(!validLabel(b.alias,25)||!ARC_MODELS.includes(b.model)||!ARC_FASHION.some(f=>f.id===b.fit)||!ARC_ERAS.includes(b.era)||!validReminder(b.reminder))return err('Choose a valid nickname, model, outfit, era and reminder.');
  if(!arcFitOwned(b.fit,await arcEarnedDays(db,uid)))return err('Earn this outfit with real win days first.',403);
  await run(db,`INSERT INTO arc_profiles(uid,alias,model,fit,era,reminder,updated) VALUES(?,?,?,?,?,?,?) ON CONFLICT(uid) DO UPDATE SET alias=excluded.alias,model=excluded.model,fit=excluded.fit,era=excluded.era,reminder=excluded.reminder,updated=excluded.updated`,uid,b.alias.trim(),b.model,b.fit,b.era,b.reminder,Date.now());
  return null
 }
 if(action==='decor'){
  if(!Number.isInteger(b.revision)||b.revision<0||!b.layout||typeof b.layout!=='object'||Array.isArray(b.layout))return err('Choose valid display spots.');
  const days=await arcEarnedDays(db,uid),layout={},styles={},seen=new Set();
  const existing=await one(db,'SELECT styles FROM arc_solo_homes WHERE uid=?',uid);
  let rawStyles=b.styles; if(rawStyles===undefined){try{rawStyles=JSON.parse(existing?.styles||'{}')}catch{rawStyles={}}}
  if(!rawStyles||typeof rawStyles!=='object'||Array.isArray(rawStyles))return err('Choose valid room lighting.');
  for(const [room,palette] of Object.entries(rawStyles)){if(!ARC_ROOMS.some(r=>r.id===room&&r.cost<=days)||!arcPaletteOwned(palette,days)){if(b.styles===undefined)continue;return err('This room or lighting is not unlocked.',403)}styles[room]=palette}
  for(const [room,slots] of Object.entries(b.layout)){
   const r=ARC_ROOMS.find(x=>x.id===room);if(!r||r.cost>days||!Array.isArray(slots)||slots.length!==3)return err('That room is not unlocked.');
   for(const x of slots){if(x===null)continue;if(typeof x!=='string'||!ARC_ITEMS.some(i=>i.id===x&&i.cost<=days)||seen.has(x))return err('Collectibles must be earned and displayed only once.');seen.add(x)}
   layout[room]=slots
  }
  let result;
  if(b.revision===0)result=await run(db,'INSERT OR IGNORE INTO arc_solo_homes(uid,layout,revision,styles) VALUES(?,?,1,?)',uid,JSON.stringify(layout),JSON.stringify(styles));
  else result=await run(db,'UPDATE arc_solo_homes SET layout=?,styles=?,revision=revision+1 WHERE uid=? AND revision=?',JSON.stringify(layout),JSON.stringify(styles),uid,b.revision);
  if(!changed(result))return err('Your home changed on another device. Refresh, then try again.',409);
  return null
 }
 return err('Not found.',404)
}
async function blockTarget(db,uid,target,alias){
 if(target===uid||await one(db,'SELECT 1 FROM arc_blocks WHERE owner=? AND target=?',uid,target))return;
 // The token is independently random; it cannot be used to look up a user.
 await db.batch([
  stmt(db,'INSERT OR IGNORE INTO arc_blocks(owner,target,alias,token,created) VALUES(?,?,?,?,?)',uid,target,alias,random(),Date.now()),
  stmt(db,'DELETE FROM progress_reactions WHERE (uid=? AND post IN (SELECT id FROM progress_photos WHERE uid=?)) OR (uid=? AND post IN (SELECT id FROM progress_photos WHERE uid=?))',uid,target,target,uid),
  stmt(db,'DELETE FROM daily_win_reactions WHERE (uid=? AND post IN (SELECT id FROM daily_wins WHERE uid=?)) OR (uid=? AND post IN (SELECT id FROM daily_wins WHERE uid=?))',uid,target,target,uid),
  stmt(db,'DELETE FROM adventure_reactions WHERE (uid=? AND post IN (SELECT id FROM adventure_checkins WHERE uid=?)) OR (uid=? AND post IN (SELECT id FROM adventure_checkins WHERE uid=?))',uid,target,target,uid)
 ])
}
async function accountSnapshot(db,uid){
 return {signedIn:true,blocks:await many(db,'SELECT alias,token FROM arc_blocks WHERE owner=? ORDER BY created DESC',uid),deleting:!!await one(db,'SELECT 1 FROM arc_deletions WHERE uid=?',uid)}
}
async function deleteLifeArc(db,bucket,uid){
 // Make in-progress deletion private and retryable if object storage fails.
 await run(db,'INSERT OR IGNORE INTO arc_deletions(uid,created) VALUES(?,?)',uid,Date.now());
 await run(db,"UPDATE progress_photos SET status='deleted' WHERE uid=?",uid);
 const photos=await many(db,'SELECT id FROM progress_photos WHERE uid=?',uid);
 if(photos.length&&!bucket)return err('Photo storage unavailable. Your photo links are hidden; retry deletion shortly.',503);
 try{for(const p of photos)await bucket.delete('progress/'+p.id)}catch{return err('Photo links are hidden. Storage cleanup could not finish; retry deletion.',503)}
 const m=await member(db,uid);if(m)await leave(db,m,uid);
 // Anonymous crew home credits may remain for other current residents.
 await db.batch([
  stmt(db,'DELETE FROM progress_reactions WHERE uid=?',uid),
  stmt(db,'DELETE FROM progress_reports WHERE uid=?',uid),
  stmt(db,'DELETE FROM progress_photos WHERE uid=?',uid),
  stmt(db,'DELETE FROM adventure_reactions WHERE uid=?',uid),
  stmt(db,'DELETE FROM adventure_checkins WHERE uid=?',uid),
  stmt(db,'DELETE FROM daily_win_reactions WHERE uid=?',uid),
  stmt(db,'DELETE FROM daily_wins WHERE uid=?',uid),
  stmt(db,'DELETE FROM squad_proofs WHERE uid=?',uid),
  stmt(db,'DELETE FROM squad_cheers WHERE uid=?',uid),
  stmt(db,'DELETE FROM home_nooks WHERE uid=?',uid),
  ...communityDeleteStatements(db,uid),
  stmt(db,'DELETE FROM life_plans WHERE uid=?',uid),
  stmt(db,'DELETE FROM life_money WHERE uid=?',uid),
  stmt(db,'DELETE FROM arc_scratch_days WHERE uid=?',uid),
  stmt(db,'DELETE FROM arc_daily WHERE uid=?',uid),
  stmt(db,'DELETE FROM arc_profiles WHERE uid=?',uid),
  stmt(db,'DELETE FROM arc_solo_homes WHERE uid=?',uid),
  stmt(db,'DELETE FROM arc_worn_badges WHERE uid=?',uid),
  stmt(db,'DELETE FROM arc_blocks WHERE owner=? OR target=?',uid,uid),
  stmt(db,'DELETE FROM home_receipts WHERE token=?',await homeToken(uid,indiaDay())),
  stmt(db,'DELETE FROM arc_deletions WHERE uid=?',uid)
 ]);
 // A moderation suspension is retained so deletion cannot be used to evade a ban.
 return json({signedIn:true,deleted:true})
}
async function accountAPI(req,env,url){
 const db=env.DB,uid=req.headers.get('oai-authenticated-user-id'),email=req.headers.get('oai-authenticated-user-email');
 if(!uid||!email)return req.method==='GET'&&url.pathname==='/api/account'?json({signedIn:false}):err('Sign in first.',401);
 if(!db)return err('Account storage unavailable.',503);
 if(req.method==='GET'&&url.pathname==='/api/account')return json(await accountSnapshot(db,uid));
 if(req.method==='GET'&&url.pathname==='/api/account/export'){
  const privateData=await arcSettings(db,uid);
  return json({exportedAt:new Date().toISOString(),...privateData,
   community:await communityExport(db,uid),
   plan:(await lifeRead(db,uid,'plan')).doc,
   money:(await lifeRead(db,uid,'money')).doc,
   scratchDays:(await many(db,'SELECT day FROM arc_scratch_days WHERE uid=? ORDER BY day DESC',uid)).map(r=>r.day),
   wins:await many(db,'SELECT day,category,created FROM arc_daily WHERE uid=? ORDER BY day DESC',uid),
   photos:await many(db,'SELECT id,day,category,status,alias,created FROM progress_photos WHERE uid=? ORDER BY day DESC',uid),
   crewInstants:await instantExport(db,uid),
   crewInstantReactions:await one(db,"SELECT 1 FROM sqlite_master WHERE type='table' AND name='crew_instant_reactions'")?await many(db,'SELECT i.day,i.kind,r.reaction FROM crew_instant_reactions r JOIN crew_instants i ON i.id=r.post WHERE r.uid=? ORDER BY i.day DESC',uid):[],
   phoneNotifications:await one(db,"SELECT 1 FROM sqlite_master WHERE type='table' AND name='life_push_devices'")?await many(db,'SELECT next_at AS nextReminder FROM life_push_devices WHERE uid=?',uid):[],
   circleWins:await many(db,'SELECT day,category,deleted,created FROM daily_wins WHERE uid=? ORDER BY day DESC',uid),
   adventureCheckins:await many(db,'SELECT day,mood,deleted,created FROM adventure_checkins WHERE uid=? ORDER BY day DESC',uid),
   squadProofs:await many(db,'SELECT week,quest,created FROM squad_proofs WHERE uid=? ORDER BY created DESC',uid),
   blocks:(await accountSnapshot(db,uid)).blocks.map(x=>({alias:x.alias}))})
 }
 if(req.method!=='POST'||req.headers.get('Origin')!==url.origin||!req.headers.get('Content-Type')?.startsWith('application/json'))return err('Same-origin JSON required.',403);
 let b;try{const reader=req.body.getReader(),dec=new TextDecoder();let s='',n=0;while(true){const x=await reader.read();if(x.done)break;n+=x.value.length;if(n>2048){await reader.cancel();return err('Request too large.',413)}s+=dec.decode(x.value,{stream:true})}b=JSON.parse(s+dec.decode());if(!b||typeof b!=='object'||Array.isArray(b))throw 0}catch{return err('Invalid request.')}
 const action=url.pathname.split('/').at(-1);
 if(action==='delete'){if(b.confirm!=='DELETE'||Object.keys(b).length!==1)return err('Type DELETE to confirm.');return deleteLifeArc(db,env.PHOTOS,uid)}
 if(await one(db,'SELECT 1 FROM arc_deletions WHERE uid=?',uid))return err('Account deletion is in progress. Retry deletion.',409);
 if(action==='unblock'){
  if(typeof b.token!=='string'||!/^[a-f0-9]{32}$/.test(b.token))return err('Choose a blocked account.');
  await run(db,'DELETE FROM arc_blocks WHERE owner=? AND token=?',uid,b.token);
 }else if(action==='block'){
  if(await one(db,'SELECT 1 FROM progress_bans WHERE uid=?',uid))return err('Account suspended.',403);
  if(!['public','circle'].includes(b.scope)||typeof b.id!=='string'||!/^[a-f0-9]{32}$/.test(b.id))return err('Choose an account from a visible post.');
  let p;if(b.scope==='public')p=await one(db,"SELECT uid,alias FROM progress_photos WHERE id=? AND status='approved'",b.id);
  else{const m=await member(db,uid);if(m)p=await one(db,'SELECT w.uid,sm.alias FROM daily_wins w JOIN squad_members sm ON sm.uid=w.uid AND sm.squad=w.squad WHERE w.id=? AND w.squad=? AND w.deleted=0',b.id,m.squad)}
  if(!p||p.uid===uid)return err('Account unavailable.',404);
  await blockTarget(db,uid,p.uid,p.alias)
 }else return err('Not found.',404);
 return json(await accountSnapshot(db,uid))
}
