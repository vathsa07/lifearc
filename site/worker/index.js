// Runtime uses platform-authenticated identity; proof bytes are hashed and discarded.
const CHEERS=['Let’s go, team!','Who wants to do a quest together?','Nice work!','Taking a rest today.','I’m in for this week!','We’ve got this!'];
const json=(v,status=200)=>new Response(JSON.stringify(v),{status,headers:{'Content-Type':'application/json','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}});
const err=(msg,status=400)=>json({error:msg},status);
const stmt=(db,q,...a)=>db.prepare(q).bind(...a);
const one=(db,q,...a)=>stmt(db,q,...a).first();
const many=async(db,q,...a)=>(await stmt(db,q,...a).all()).results||[];
const run=(db,q,...a)=>stmt(db,q,...a).run();
const changed=r=>Number(r?.meta?.changes||0);
const random=()=>crypto.randomUUID().replaceAll('-','');
const validLabel=(v,max)=>typeof v==='string'&&v.trim().length>=2&&v.trim().length<=max&&/^[\p{L}\p{N} _!.'-]+$/u.test(v.trim())&&!/\d{6,}/.test(v);
const weekNow=()=>weekKey(new Date());
const assignment=()=>weeklyAssignment('lifearc-global-squad');
const member=(db,uid)=>one(db,'SELECT m.uid,m.alias,m.squad,s.name,s.invite,s.leader FROM squad_members m JOIN squads s ON s.id=m.squad WHERE m.uid=?',uid);
const sizeOf=async(db,squad)=>Number((await one(db,'SELECT count(*) AS n FROM squad_members WHERE squad=?',squad)).n);
const scoreOf=async(db,squad,week)=>Number((await one(db,'SELECT count(*) AS n FROM squad_proofs p JOIN squad_members m ON m.uid=p.uid AND m.squad=p.squad WHERE p.squad=? AND p.week=?',squad,week)).n);
const matchOf=(db,squad,week)=>one(db,'SELECT s.match_id,m.size FROM squad_match_sides s JOIN squad_matches m ON s.match_id=m.id WHERE s.squad=? AND s.week=?',squad,week);
async function snapshot(db,uid){
 const m=await member(db,uid), week=weekNow(), a=assignment();
 if(!m)return {signedIn:true,week,squad:null};
 const squad=m.squad, members=await many(db,'SELECT m.alias,m.uid=? AS is_you,m.uid=s.leader AS captain,(SELECT count(*) FROM squad_proofs p WHERE p.uid=m.uid AND p.squad=m.squad AND p.week=?) AS points FROM squad_members m JOIN squads s ON s.id=m.squad WHERE m.squad=? ORDER BY m.joined,m.uid',uid,week,squad);
 // Avoid exposing stable platform user ids.
 const roster=members.map(row=>({alias:row.alias,you:!!row.is_you,captain:!!row.captain,points:Number(row.points)}));
 const done=(await many(db,'SELECT quest FROM squad_proofs WHERE uid=? AND squad=? AND week=?',uid,squad,week)).map(x=>x.quest);
 const unlocked=done.filter(id=>a.quests.some(q=>q.id===id)).length>=2;
 const feed=await many(db,'SELECT c.id,m.alias,c.uid=? AS mine,c.phrase,c.created FROM squad_cheers c JOIN squad_members m ON c.uid=m.uid AND c.squad=m.squad WHERE c.squad=? AND NOT EXISTS(SELECT 1 FROM progress_bans b WHERE b.uid=c.uid) AND '+blockedClause('c.uid')+' ORDER BY c.created DESC LIMIT 25',uid,squad,uid,uid);
 const match=await matchOf(db,squad,week);
 let battle=null;
 if(match){
  const other=await one(db,'SELECT s.id,s.name FROM squad_match_sides x JOIN squads s ON s.id=x.squad WHERE x.match_id=? AND s.id<>?',match.match_id,squad);
  battle={name:other?.name||'Squad retired',points:other?await scoreOf(db,other.id,week):0,max:Number(match.size)*4,retired:!other};
 }
 const queued=!!await one(db,'SELECT 1 FROM squad_queue WHERE squad=? AND week=?',squad,week);
 return {signedIn:true,week,squad:{name:m.name,invite:m.leader===uid?m.invite:null,captain:m.leader===uid,members:roster,points:await scoreOf(db,squad,week),done,quests:a.quests,hiddenQuest:unlocked?a.hiddenQuest:null,hiddenUnlocked:unlocked,feed,battle,queued,cheers:CHEERS}};
}
async function leave(db,m,uid){
 const s=m.squad;
 await ensureHome(db,s);
 // Remove this player's shared records; captain passes to oldest remaining member.
 await db.batch([
  stmt(db,'UPDATE daily_wins SET deleted=1 WHERE uid=? AND squad=?',uid,s),
  stmt(db,'DELETE FROM daily_win_reactions WHERE uid=? AND post IN (SELECT id FROM daily_wins WHERE squad=?)',uid,s),
  stmt(db,'DELETE FROM home_nooks WHERE squad=? AND uid=?',s,uid),
  stmt(db,'DELETE FROM adventure_reactions WHERE uid=? AND post IN (SELECT id FROM adventure_checkins WHERE squad=?)',uid,s),
  stmt(db,'DELETE FROM adventure_checkins WHERE uid=? AND squad=?',uid,s),
  stmt(db,'DELETE FROM squad_cheers WHERE uid=? AND squad=?',uid,s),
  stmt(db,'DELETE FROM squad_proofs WHERE uid=? AND squad=?',uid,s),
  stmt(db,'DELETE FROM squad_members WHERE uid=? AND squad=?',uid,s),
  stmt(db,'DELETE FROM squad_queue WHERE squad=?',s),
  stmt(db,'UPDATE squads SET leader=COALESCE((SELECT uid FROM squad_members WHERE squad=? ORDER BY joined,uid LIMIT 1),leader) WHERE id=? AND leader=?',s,s,uid),
  stmt(db,'DELETE FROM squads WHERE id=? AND NOT EXISTS(SELECT 1 FROM squad_members WHERE squad=?)',s,s)
 ]);
}
async function opponent(db,m,uid){
 const w=weekNow(),s=m.squad;
 if(m.leader!==uid)return err('Only the squad captain can find an opponent.',403);
 if(await matchOf(db,s,w))return json(await snapshot(db,uid));
 const size=await sizeOf(db,s);if(size<2)return err('Invite at least one friend first.');
 const o=await one(db,'SELECT q.squad FROM squad_queue q WHERE q.week=? AND q.size=? AND q.squad<>? AND (SELECT count(*) FROM squad_members WHERE squad=q.squad)=? AND NOT EXISTS(SELECT 1 FROM squad_match_sides x WHERE x.squad=q.squad AND x.week=q.week) ORDER BY q.created LIMIT 1',w,size,s,size);
 if(!o){await run(db,'INSERT INTO squad_queue(squad,week,size,created) VALUES(?,?,?,?) ON CONFLICT(squad,week) DO UPDATE SET size=excluded.size',s,w,size,Date.now());return json(await snapshot(db,uid))}
 const id=random();
 try{
 await db.batch([
  stmt(db,'INSERT INTO squad_matches(id,week,size,created) SELECT ?,?,?,? WHERE (SELECT count(*) FROM squad_members WHERE squad=?)=? AND (SELECT count(*) FROM squad_members WHERE squad=?)=? AND EXISTS(SELECT 1 FROM squad_queue WHERE squad=? AND week=? AND size=?)',id,w,size,Date.now(),s,size,o.squad,size,o.squad,w,size),
  stmt(db,'INSERT INTO squad_match_sides(squad,week,match_id) VALUES(?,?,?),(?,?,?)',s,w,id,o.squad,w,id),
  stmt(db,'DELETE FROM squad_queue WHERE week=? AND squad IN (?,?)',w,s,o.squad)
 ]);
 }catch(e){return err('The matchmaking pool changed. Try again.',409)}
 return json(await snapshot(db,uid));
}
function imageBytes(v){
 if(typeof v!=='string'||v.length>1500000||!/^[A-Za-z0-9+/]+={0,2}$/.test(v))return null;
 try{const bytes=Uint8Array.from(atob(v),x=>x.charCodeAt(0));
 if(bytes.length<100||bytes.length>1000000)return null;
 // The browser re-encodes an image as JPEG. Reject other payloads.
 return bytes[0]===255&&bytes[1]===216&&bytes[2]===255&&bytes.at(-2)===255&&bytes.at(-1)===217?bytes:null;
 }catch{return null}
}
async function squadAPI(req,db,url){
 const uid=req.headers.get('oai-authenticated-user-id');
 if(!uid||!req.headers.get('oai-authenticated-user-email'))return req.method==='GET'?json({signedIn:false}):err('Sign in to use live squads.',401);
 if(!db)return err('Shared storage is unavailable.',503);
 if(await one(db,'SELECT 1 FROM progress_bans WHERE uid=?',uid))return err('Account suspended.',403);
 if(req.method==='GET'&&url.pathname==='/api/squads')return json(await snapshot(db,uid));
 if(req.method!=='POST')return err('Not found.',404);
 if(req.headers.get('Origin')!==url.origin||!req.headers.get('Content-Type')?.startsWith('application/json'))return err('Request must be same-origin JSON.',403);
 if(Number(req.headers.get('Content-Length')||0)>1600000)return err('Request too large.',413);
 let b;try{
 const reader=req.body?.getReader();if(!reader)throw 0;const chunks=[];let total=0;
 while(true){const item=await reader.read();if(item.done)break;total+=item.value.length;if(total>1600000){await reader.cancel();return err('Request too large.',413)}chunks.push(item.value)}
 const combined=new Uint8Array(total);let offset=0;for(const chunk of chunks){combined.set(chunk,offset);offset+=chunk.length}
 b=JSON.parse(new TextDecoder().decode(combined));if(!b||typeof b!=='object'||Array.isArray(b))throw 0}catch{return err('Invalid request.')}
 const action=url.pathname.split('/').at(-1),m=await member(db,uid),w=weekNow();
 if(action==='create'||action==='join'){
  if(m)return err('Leave your current squad first.',409);
  if(!validLabel(b.alias,22))return err('Choose a 2–22 character nickname, without contact details.');
  if(action==='create'){
   if(!validLabel(b.name,30))return err('Choose a 2–30 character squad name.');
   const id=random(),code=random().slice(0,10).toUpperCase();
   try{await db.batch([stmt(db,'INSERT INTO squads(id,name,invite,leader,created) VALUES(?,?,?,?,?)',id,b.name.trim(),code,uid,Date.now()),stmt(db,'INSERT INTO squad_members(uid,squad,alias,joined) VALUES(?,?,?,?)',uid,id,b.alias.trim(),Date.now())])}catch{return err('Could not create squad. Try again.',409)}
  }else{
   const code=String(b.code||'').trim().toUpperCase();
   if(!/^[A-F0-9]{10}$/.test(code))return err('Enter the 10-character invite code.');
   const target=await one(db,'SELECT id FROM squads WHERE invite=?',code);
   if(!target)return err('Invite not found.',404);
   if(await one(db,'SELECT 1 FROM squad_members sm JOIN arc_blocks ab ON (ab.owner=? AND ab.target=sm.uid) OR (ab.target=? AND ab.owner=sm.uid) WHERE sm.squad=?',uid,uid,target.id))return err('This crew is unavailable.',403);
   try{
   const r=await run(db,'INSERT INTO squad_members(uid,squad,alias,joined) SELECT ?,id,?,? FROM squads WHERE id=? AND (SELECT count(*) FROM squad_members WHERE squad=squads.id)<4 AND NOT EXISTS(SELECT 1 FROM squad_match_sides WHERE squad=squads.id AND week=?)',uid,b.alias.trim(),Date.now(),target.id,w);
   if(!changed(r))return err('Squad is full or already in a battle this week.',409);
   await run(db,'DELETE FROM squad_queue WHERE squad=?',target.id);
   }catch{return err('Could not join. Try again.',409)}
  }
  return json(await snapshot(db,uid));
 }
 if(!m)return err('Create or join a squad first.',403);
 if(action==='leave'){await leave(db,m,uid);return json(await snapshot(db,uid))}
 if(action==='rotate-invite'){if(m.leader!==uid)return err('Captain only.',403);await run(db,'UPDATE squads SET invite=? WHERE id=? AND leader=?',random().slice(0,10).toUpperCase(),m.squad,uid);return json(await snapshot(db,uid))}
 if(action==='match')return opponent(db,m,uid);
 if(action==='unqueue'){if(m.leader!==uid)return err('Captain only.',403);await run(db,'DELETE FROM squad_queue WHERE squad=? AND week=?',m.squad,w);return json(await snapshot(db,uid))}
 if(action==='cheer'){
  if(!CHEERS.includes(b.phrase))return err('Choose a squad message.');
  const recent=await one(db,'SELECT count(*) AS n FROM squad_cheers WHERE uid=? AND created>?',uid,Date.now()-600000);
  if(recent.n>=10)return err('Take a short break before sending more messages.',429);
  await run(db,'INSERT INTO squad_cheers(id,squad,uid,phrase,created) VALUES(?,?,?,?,?)',random(),m.squad,uid,b.phrase,Date.now());
  return json(await snapshot(db,uid));
 }
 if(action==='proof'){
  const a=assignment();
  if(b.week!==w)return err('The week changed. Refresh and try again.',409);
  const quest=a.quests.find(q=>q.id===b.quest);
  if(!quest){if(b.quest!==a.hiddenQuest.id)return err('Quest not assigned.');const d=await many(db,'SELECT quest FROM squad_proofs WHERE uid=? AND squad=? AND week=?',uid,m.squad,w);if(d.filter(p=>a.quests.some(q=>q.id===p.quest)).length<2)return err('Complete two squad quests to unlock the mystery.',403)}
  if(b.honest!==true)return err('Confirm your own quest completion.');
  const bytes=imageBytes(b.image);if(!bytes)return err('Choose a valid image.');
  const digest=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),x=>x.toString(16).padStart(2,'0')).join('');
  try{const r=await run(db,'INSERT INTO squad_proofs(uid,squad,week,quest,digest,created) SELECT ?,squad,?,?,?,? FROM squad_members WHERE uid=? AND squad=?',uid,w,b.quest,digest,Date.now(),uid,m.squad);if(!changed(r))return err('Membership changed.',409)}catch{return err('Quest or exact image already submitted.',409)}
  return json(await snapshot(db,uid));
 }
 return err('Not found.',404);
}
// Daily wins share only a pre-approved category; photos never reach the server.
const WIN_CATEGORIES=['move','learn','create','care','connect','focus','courage','rest','career','money'];
const WIN_REACTIONS=['💜','👏','🔥','🙌','✨'];
const indiaDay=()=>new Date(Date.now()+19800000).toISOString().slice(0,10);
async function winsAPI(req,db,url){
 const uid=req.headers.get('oai-authenticated-user-id');
 if(!uid||!req.headers.get('oai-authenticated-user-email'))return req.method==='GET'?json({signedIn:false}):err('Sign in first.',401);
 if(!db)return err('Storage unavailable.',503);
 if(await one(db,'SELECT 1 FROM progress_bans WHERE uid=?',uid))return err('Account suspended.',403);
 const m=await member(db,uid),day=indiaDay();
 const snapshot=async()=>{
  const mine=await one(db,'SELECT id,category,deleted FROM daily_wins WHERE uid=? AND day=?',uid,day);
  if(!m)return {signedIn:true,hasSquad:false,day,mine:mine?{category:mine.category,deleted:!!mine.deleted}:null,feed:[]};
  const feed=await many(db,'SELECT w.id,w.category,w.uid=? AS mine,m.alias,(SELECT emoji FROM daily_win_reactions WHERE post=w.id AND uid=?) AS reaction,(SELECT count(*) FROM daily_win_reactions r JOIN squad_members sm ON sm.uid=r.uid AND sm.squad=w.squad WHERE r.post=w.id) AS cheers FROM daily_wins w JOIN squad_members m ON m.uid=w.uid AND m.squad=w.squad WHERE w.squad=? AND w.day=? AND w.deleted=0 AND NOT EXISTS(SELECT 1 FROM progress_bans b WHERE b.uid=w.uid) AND '+blockedClause('w.uid')+' ORDER BY w.created DESC',uid,uid,m.squad,day,uid,uid);
  return {signedIn:true,hasSquad:true,invite:m.leader===uid?m.invite:null,day,mine:mine?{category:mine.category,deleted:!!mine.deleted}:null,feed:feed.map(x=>({id:x.id,category:x.category,mine:!!x.mine,alias:x.alias,reaction:x.reaction,cheers:x.mine?Number(x.cheers):undefined}))};
 };
 if(req.method==='GET'&&url.pathname==='/api/wins')return json(await snapshot());
 if(req.method!=='POST'||req.headers.get('Origin')!==url.origin||!req.headers.get('Content-Type')?.startsWith('application/json'))return err('Same-origin JSON required.',403);
 let b;try{const reader=req.body.getReader();let all='',size=0;const dec=new TextDecoder();while(true){const v=await reader.read();if(v.done)break;size+=v.value.length;if(size>2048){await reader.cancel();return err('Only preset wins and reactions are permitted.',413)}all+=dec.decode(v.value,{stream:true})}b=JSON.parse(all+dec.decode());if(!b||Array.isArray(b)||typeof b!=='object')throw 0}catch{return err('Invalid request.')}
 const action=url.pathname.split('/').at(-1);
 if(action==='delete'){if(Object.keys(b).length)return err('Invalid request.');await run(db,'UPDATE daily_wins SET deleted=1 WHERE uid=? AND day=?',uid,day);return json(await snapshot())}
 if(!m)return err('Join a squad first.',403);
 if(action==='post'){
  if(Object.keys(b).length!==1||!WIN_CATEGORIES.includes(b.category))return err('Choose a preset win category only.');
  const captured=await one(db,'SELECT category FROM arc_daily WHERE uid=? AND day=?',uid,day);
  if(captured&&captured.category!==b.category)return err('Use the category of today’s clocked win.',409);
  const eligible=!!captured||!!await one(db,"SELECT 1 FROM progress_photos WHERE uid=? AND day=? AND category=? AND status IN ('pending','approved')",uid,day,b.category);
  const id=random();
  if(eligible)await ensureHome(db,m.squad,day);
  const results=await db.batch([
   stmt(db,'INSERT OR IGNORE INTO daily_wins(id,uid,squad,day,category,created) SELECT ?,uid,squad,?,?,? FROM squad_members WHERE uid=? AND squad=?',id,day,b.category,Date.now(),uid,m.squad),
   ...eligible?await homeDaySteps(db,uid,m.squad,day,id,'win'):[]
  ]);const r=results[0];
  if(!changed(r))return err('You already shared a win today, or your squad changed.',409);
  if(eligible)await crewChapter(db,m.squad,day);
 }else if(action==='react'){
  if(Object.keys(b).length!==2||typeof b.id!=='string'||b.id.length!==32||!(b.emoji===null||WIN_REACTIONS.includes(b.emoji)))return err('Choose a positive reaction.');
  const p=await one(db,'SELECT w.id FROM daily_wins w JOIN squad_members a ON a.uid=w.uid AND a.squad=w.squad JOIN squad_members r ON r.uid=? AND r.squad=w.squad WHERE w.id=? AND w.squad=? AND w.day=? AND w.deleted=0 AND w.uid<>? AND NOT EXISTS(SELECT 1 FROM progress_bans b WHERE b.uid=w.uid) AND '+blockedClause('w.uid'),uid,b.id,m.squad,day,uid,uid,uid);
  if(!p)return err('Win not available.',404);
  if(b.emoji===null)await run(db,'DELETE FROM daily_win_reactions WHERE post=? AND uid=?',b.id,uid);
  else await run(db,'INSERT INTO daily_win_reactions(post,uid,emoji) VALUES(?,?,?) ON CONFLICT(post,uid) DO UPDATE SET emoji=excluded.emoji',b.id,uid,b.emoji);
 }else return err('Not found.',404);
 return json(await snapshot())
}
export default {async fetch(req,env){
 try{
 const url=new URL(req.url);
 if(url.pathname.startsWith('/api/analytics/'))return await analyticsAPI(req,env,url);
 if(url.pathname==='/admin/funnel'&&!analyticsAdmin(req,env))return err('Admin only.',403);
 if(url.pathname==='/api/account'||url.pathname.startsWith('/api/account/'))return await accountAPI(req,env,url);
 const uid=req.headers.get('oai-authenticated-user-id');
 if(uid&&env.DB&&url.pathname.startsWith('/api/')&&!(req.method==='GET'&&url.pathname==='/api/arc')&&await one(env.DB,'SELECT 1 FROM arc_deletions WHERE uid=?',uid))return err('Account deletion is in progress. Open Me to retry cleanup.',409);
 if(url.pathname.startsWith('/api/coach/'))return await coachAPI(req,env,url);
 if(url.pathname==='/api/community'||url.pathname.startsWith('/api/community/'))return await communityAPI(req,env,url);
 if(url.pathname.startsWith('/api/push/'))return await pushAPI(req,env,url);
 if(url.pathname.startsWith('/api/life/'))return await lifeAPI(req,env,url);
 if(url.pathname==='/api/arc'||url.pathname.startsWith('/api/arc/'))return await arcAPI(req,env,url);
 if(url.pathname==='/api/home'||url.pathname.startsWith('/api/home/'))return await homeAPI(req,env,url);
 if(url.pathname==='/api/adventures'||url.pathname.startsWith('/api/adventures/'))return await adventuresAPI(req,env,url);
 if(url.pathname==='/api/progress'||url.pathname.startsWith('/api/progress/'))return await progressAPI(req,env,url);
 if(url.pathname==='/api/instants'||url.pathname.startsWith('/api/instants/'))return await instantsAPI(req,env,url);
 if(url.pathname==='/api/wins'||url.pathname.startsWith('/api/wins/'))return await winsAPI(req,env.DB,url);
 if(url.pathname==='/api/squads'||url.pathname.startsWith('/api/squads/'))return await squadAPI(req,env.DB,url);
 if(req.method!=='GET'&&req.method!=='HEAD')return err('Not found.',404);
 const key=url.pathname==='/'?'/index.html':url.pathname==='/admin/funnel'?'/analytics-admin.html':url.pathname;
 if(key==='/analytics-admin.html'&&!analyticsAdmin(req,env))return err('Admin only.',403);
 const asset=ASSETS[key];
 if(!asset)return new Response('Not found',{status:404});
 const bytes=Uint8Array.from(atob(asset[1]),c=>c.charCodeAt(0));
 return new Response(req.method==='HEAD'?null:bytes,{headers:{'Content-Type':asset[0],'Cache-Control':key==='/analytics-admin.html'?'no-store':'no-cache','X-Content-Type-Options':'nosniff','Referrer-Policy':'same-origin'}});
 }catch(e){console.error('LifeArc request failed',String(e?.message||e).slice(0,180));return err('Temporary service error. Please try again.',503)}
}};
