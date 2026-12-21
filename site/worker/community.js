// Community APIs never read life_money. Only explicitly opted-in habit streaks leave life_plans.
const groupIds=COMMUNITY_GROUPS.map(x=>x.id),challengeIds=COMMUNITY_CHALLENGES.map(x=>x.id);
const communityIsAdmin=(email,env)=>!!(email&&env.PROGRESS_MODERATOR_EMAIL&&email.toLowerCase()===String(env.PROGRESS_MODERATOR_EMAIL).trim().toLowerCase());
// Comments are disabled until the owner resolves the previous reaction-only design requirement.
const COMMUNITY_COMMENTS=false;
const communitySafe=(db,actor,target)=>actor===target?Promise.resolve(true):Promise.all([
 isBlocked(db,actor,target),one(db,'SELECT 1 FROM life_mutes WHERE owner=? AND target=?',actor,target),one(db,'SELECT 1 FROM progress_bans WHERE uid=?',target),one(db,'SELECT 1 FROM arc_deletions WHERE uid=?',target)
 ]).then(r=>!r.some(Boolean));
const communityBuddy=(db,a,b)=>one(db,"SELECT id FROM life_buddies WHERE status='accepted' AND ((a=? AND b=?) OR (a=? AND b=?))",a,b,b,a);
const communityMember=(db,uid,g)=>one(db,'SELECT 1 FROM life_group_members WHERE uid=? AND group_id=?',uid,g);
const communityProfile=(db,uid)=>one(db,'SELECT handle,discoverable FROM life_social_profiles WHERE uid=?',uid);
const communityTarget=(db,handle)=>one(db,'SELECT uid,handle,discoverable FROM life_social_profiles WHERE handle=?',handle);
const communityLink=(db,uid,id)=>one(db,'SELECT * FROM life_buddies WHERE id=? AND (a=? OR b=?)',id,uid,uid);
async function communityPostVisible(db,uid,p){
 if(!p)return false;if(p.uid===uid)return true;if(p.status!=='approved'||!await communitySafe(db,uid,p.uid))return false;
 if(p.visibility==='public')return true;
 if(p.visibility==='group')return !!await communityMember(db,uid,p.group_id);
 if(p.visibility==='buddies')return !!await communityBuddy(db,uid,p.uid);
 return false
}
async function communityUserVisible(db,uid,t){
 if(!t||t.uid===uid)return false;
 if(t.discoverable||await one(db,'SELECT 1 FROM life_buddies WHERE (a=? AND b=?) OR (a=? AND b=?)',uid,t.uid,t.uid,uid))return true;
 if(await one(db,"SELECT 1 FROM life_challenge_members WHERE uid=? AND visible=1 AND week=?",t.uid,lifeWeek(indiaDay())))return true;
 const posts=await many(db,"SELECT * FROM life_group_posts WHERE uid=? AND status='approved' ORDER BY created DESC LIMIT 30",t.uid);
 for(const p of posts)if(await communityPostVisible(db,uid,p))return true;return false
}
async function communityGroup(db,uid,g){
 if(!groupIds.includes(g))return null;const joined=!!await communityMember(db,uid,g);
 const rows=await many(db,"SELECT p.*,s.handle,(SELECT emoji FROM life_group_reactions r WHERE r.post=p.id AND r.uid=?) AS reaction FROM life_group_posts p JOIN life_social_profiles s ON s.uid=p.uid WHERE p.group_id=? AND p.parent IS NULL AND p.status<>'removed' AND (p.uid=? OR (p.status='approved' AND NOT EXISTS(SELECT 1 FROM progress_bans WHERE uid=p.uid) AND NOT EXISTS(SELECT 1 FROM arc_deletions WHERE uid=p.uid) AND "+blockedClause('p.uid')+" AND NOT EXISTS(SELECT 1 FROM life_mutes WHERE owner=? AND target=p.uid) AND (p.visibility='public' OR (p.visibility='group' AND ?=1) OR (p.visibility='buddies' AND EXISTS(SELECT 1 FROM life_buddies f WHERE f.status='accepted' AND ((f.a=? AND f.b=p.uid) OR (f.b=? AND f.a=p.uid))))))) ORDER BY p.created DESC LIMIT 20",uid,g,uid,uid,uid,uid,joined?1:0,uid,uid);
 const posts=[];for(const p of rows){const comments=[];
  if(COMMUNITY_COMMENTS){const rs=await many(db,"SELECT p.*,s.handle,(SELECT emoji FROM life_group_reactions r WHERE r.post=p.id AND r.uid=?) AS reaction FROM life_group_posts p JOIN life_social_profiles s ON s.uid=p.uid WHERE p.parent=? AND (p.uid=? OR p.status='approved') ORDER BY created LIMIT 30",uid,p.id,uid);for(const c of rs)if(await communityPostVisible(db,uid,c))comments.push({id:c.id,handle:c.handle,body:c.body,visibility:c.visibility,status:c.status,mine:c.uid===uid,reaction:c.reaction})}
  posts.push({id:p.id,handle:p.handle,body:p.body,visibility:p.visibility,status:p.status,mine:p.uid===uid,created:p.created,reaction:p.reaction,comments});if(posts.length>=20)break
 }
 return {id:g,joined,posts}
}
async function communityChallenge(db,uid,id,week){
 if(!challengeIds.includes(id))return null;const own=await one(db,'SELECT visible FROM life_challenge_members WHERE uid=? AND challenge=? AND week=?',uid,id,week),days=(await many(db,'SELECT day FROM life_challenge_days WHERE uid=? AND challenge=? AND week=? ORDER BY day',uid,id,week)).map(r=>r.day);
 const rows=await many(db,"SELECT m.uid,s.handle,(SELECT count(*) FROM life_challenge_days d WHERE d.uid=m.uid AND d.challenge=m.challenge AND d.week=m.week) AS days FROM life_challenge_members m JOIN life_social_profiles s ON s.uid=m.uid WHERE m.challenge=? AND m.week=? AND m.visible=1 AND NOT EXISTS(SELECT 1 FROM progress_bans WHERE uid=m.uid) AND NOT EXISTS(SELECT 1 FROM arc_deletions WHERE uid=m.uid) AND "+blockedClause('m.uid')+" AND NOT EXISTS(SELECT 1 FROM life_mutes WHERE owner=? AND target=m.uid) ORDER BY days DESC,s.handle LIMIT 40",id,week,uid,uid,uid);
 let rank=0,last=-1,n=0;const leaderboard=rows.map(r=>{n++;if(r.days!==last){rank=n;last=r.days}return {handle:r.handle,days:Number(r.days),rank,mine:r.uid===uid}});
 return {id,week,joined:!!own,visible:!!own?.visible,days,leaderboard}
}
async function communityModeration(db){
 const pending=await many(db,"SELECT p.id,p.body,p.group_id,p.visibility,p.parent,s.handle FROM life_group_posts p JOIN life_social_profiles s ON s.uid=p.uid WHERE p.status='pending' ORDER BY p.created LIMIT 40");
 const reports=await many(db,"SELECT r.id,r.target_type,CASE WHEN r.target_type='post' THEN r.target_id ELSE NULL END AS target_id,r.reason,r.created,s.handle,COALESCE(p.body,'') AS body FROM life_reports r LEFT JOIN life_social_profiles s ON s.uid=r.target_uid LEFT JOIN life_group_posts p ON r.target_type='post' AND r.target_id=p.id WHERE r.status='open' ORDER BY r.created LIMIT 40");
 return {pending,reports}
}
async function communitySnapshot(db,uid,admin,url){
 const p=await communityProfile(db,uid);if(!p)return {signedIn:true,profile:null,admin,comments:COMMUNITY_COMMENTS};
 const day=indiaDay(),week=lifeWeek(day),links=await many(db,"SELECT l.*,s.uid,s.handle,lp.document,EXISTS(SELECT 1 FROM life_encouragement WHERE sender=? AND recipient=s.uid AND day=?) AS cheered,EXISTS(SELECT 1 FROM life_mutes WHERE owner=? AND target=s.uid) AS muted FROM life_buddies l JOIN life_social_profiles s ON s.uid=CASE WHEN l.a=? THEN l.b ELSE l.a END LEFT JOIN life_plans lp ON lp.uid=s.uid AND l.status='accepted' WHERE (l.a=? OR l.b=?) AND NOT EXISTS(SELECT 1 FROM progress_bans WHERE uid=s.uid) AND NOT EXISTS(SELECT 1 FROM arc_deletions WHERE uid=s.uid) AND "+blockedClause('s.uid')+" ORDER BY l.created DESC LIMIT 100",uid,day,uid,uid,uid,uid,uid,uid);
 const buddies=[];for(const l of links){let streaks=[],cheered=false;if(l.status==='accepted'&&!l.muted){
  const plan=l.document?JSON.parse(l.document):lifePlanDefault();
  // Never project a private note, goal, money balance or transaction. Hide habit names to prevent accidental disclosure.
  streaks=plan.habits.filter(h=>h.visibility==='buddies').slice(0,12).map(h=>({category:h.category,frequency:h.frequency,streak:lifeStreak(h,day).streak}));
  cheered=!!l.cheered
 }
 buddies.push({id:l.id,handle:l.handle,status:l.status,direction:l.requested_by===uid?'out':'in',muted:!!l.muted,streaks,cheered})}
 const incoming=await many(db,"SELECT e.message,s.handle,e.day FROM life_encouragement e JOIN life_social_profiles s ON s.uid=e.sender JOIN life_buddies f ON f.status='accepted' AND ((f.a=e.sender AND f.b=?) OR (f.b=e.sender AND f.a=?)) WHERE e.recipient=? AND e.day>=? AND "+blockedClause('e.sender')+" AND NOT EXISTS(SELECT 1 FROM life_mutes WHERE owner=? AND target=e.sender) AND NOT EXISTS(SELECT 1 FROM progress_bans WHERE uid=e.sender) AND NOT EXISTS(SELECT 1 FROM arc_deletions WHERE uid=e.sender) ORDER BY e.day DESC LIMIT 20",uid,uid,uid,lifeDate(day,-6),uid,uid,uid);
 const joined=(await many(db,'SELECT group_id FROM life_group_members WHERE uid=?',uid)).map(x=>x.group_id);
 const muted=await many(db,'SELECT s.handle FROM life_mutes m JOIN life_social_profiles s ON s.uid=m.target WHERE m.owner=?',uid);
 return {signedIn:true,day,week,profile:{handle:p.handle,discoverable:!!p.discoverable},buddies,incoming,joined,muted,group:await communityGroup(db,uid,url.searchParams.get('group')),challenge:await communityChallenge(db,uid,url.searchParams.get('challenge'),week),admin,comments:COMMUNITY_COMMENTS,moderation:admin?await communityModeration(db):null}
}
async function communityAPI(req,env,url){
 const uid=req.headers.get('oai-authenticated-user-id'),email=req.headers.get('oai-authenticated-user-email'),db=env.DB;
 if(!uid||!email)return req.method==='GET'?json({signedIn:false}):err('Sign in first.',401);
 if(!db)return err('Community unavailable.',503);
 const admin=communityIsAdmin(email,env),day=indiaDay(),week=lifeWeek(day);
 if(await one(db,'SELECT 1 FROM progress_bans WHERE uid=?',uid))return err('Account suspended.',403);
 const action=url.pathname.split('/').at(-1);if(req.method==='GET'&&action==='community')return json(await communitySnapshot(db,uid,admin,url));
 const b=await lifeBody(req,url);if(!b)return err('Same-origin JSON required.',403);
 const profile=await communityProfile(db,uid);
 if(action==='profile'){
  if(!communityHandle(b.handle)||typeof b.discoverable!=='boolean'||(!profile&&b.adult!==true))return err('A 3–20 character handle and age confirmation are required.');
  try{await run(db,'INSERT INTO life_social_profiles(uid,handle,discoverable,created) VALUES(?,?,?,?) ON CONFLICT(uid) DO UPDATE SET handle=excluded.handle,discoverable=excluded.discoverable',uid,b.handle,b.discoverable?1:0,Date.now())}catch{return err('Handle already taken.',409)}
 }else if(!profile)return err('Set up your community profile first.',403);
 else if(action==='buddy-request'){
  if(!communityHandle(b.handle))return err('Enter an exact handle.');
  const t=await communityTarget(db,b.handle);if(!t||t.uid===uid||!t.discoverable||!await communitySafe(db,uid,t.uid))return err('Buddy unavailable.',404);
  const [a,c]=[uid,t.uid].sort();
  await run(db,"INSERT OR IGNORE INTO life_buddies(id,a,b,requested_by,status,created) SELECT ?,?,?,?,'pending',? WHERE (SELECT count(*) FROM life_buddies WHERE a=? OR b=?)<100 AND (SELECT count(*) FROM life_buddies WHERE a=? OR b=?)<100 AND (SELECT count(*) FROM life_buddies WHERE requested_by=? AND status='pending')<20 AND NOT EXISTS(SELECT 1 FROM arc_blocks WHERE (owner=? AND target=?) OR (owner=? AND target=?))",random(),a,c,uid,Date.now(),uid,uid,t.uid,t.uid,uid,uid,t.uid,t.uid,uid);
  if(!await one(db,'SELECT 1 FROM life_buddies WHERE a=? AND b=?',a,c))return err('Invitation limit reached.',409);
 }else if(['buddy-respond','buddy-remove','cheer'].includes(action)){
  if(!lifeId(b.id))return err('Choose a buddy.');
  const l=await communityLink(db,uid,b.id);if(!l)return err('Buddy unavailable.',404);const target=l.a===uid?l.b:l.a;
  if(action==='buddy-remove')await run(db,'DELETE FROM life_buddies WHERE id=?',b.id);
  else if(action==='buddy-respond'){if(l.status!=='pending'||l.requested_by===uid||typeof b.accept!=='boolean'||!await communitySafe(db,uid,target))return err('Only the invited buddy can respond.',403);if(b.accept)await run(db,"UPDATE life_buddies SET status='accepted' WHERE id=? AND status='pending' AND requested_by<>?",b.id,uid);else await run(db,'DELETE FROM life_buddies WHERE id=?',b.id)}
  else{if(l.status!=='accepted'||!COMMUNITY_CHEERS.includes(b.message)||!await communitySafe(db,uid,target))return err('Encouragement unavailable.',403);await run(db,'INSERT OR IGNORE INTO life_encouragement(sender,recipient,day,message) VALUES(?,?,?,?)',uid,target,day,b.message)}
 }else if(action==='group-join'||action==='group-leave'){
  if(!groupIds.includes(b.group))return err('Choose a group.');
  if(action==='group-join')await run(db,'INSERT OR IGNORE INTO life_group_members(uid,group_id,joined) VALUES(?,?,?)',uid,b.group,Date.now());
  else await db.batch([stmt(db,'DELETE FROM life_group_members WHERE uid=? AND group_id=?',uid,b.group),stmt(db,"UPDATE life_group_posts SET status='removed' WHERE uid=? AND group_id=? AND visibility='group'",uid,b.group)]);
 }else if(action==='group-post'){
  if(!groupIds.includes(b.group)||!await communityMember(db,uid,b.group))return err('Join the group first.',403);
  if(!lifeText(b.body,280)||!LIFE_VISIBILITY.includes(b.visibility)||/[₹$€£]|\b(?:INR|rupees|rs\.?\s*\d)\b/i.test(b.body))return err('Write up to 280 characters without private financial amounts.');
  let parent=null;if(b.parent){if(!COMMUNITY_COMMENTS)return err('Comments are not enabled.',403);parent=await one(db,'SELECT * FROM life_group_posts WHERE id=? AND parent IS NULL AND group_id=?',b.parent,b.group);if(!parent||!await communityPostVisible(db,uid,parent)||parent.status!=='approved'||b.visibility!==parent.visibility)return err('Comment unavailable.',403)}
  const count=await one(db,"SELECT count(*) AS n FROM life_group_posts WHERE uid=? AND created>=?",uid,Date.now()-86400000);if(count.n>=10)return err('You can share up to 10 entries per day.',429);
  const status=b.visibility==='only me'?'private':'pending';if(status==='pending'&&!env.PROGRESS_MODERATOR_EMAIL)return err('Moderation is not configured. Save as only me instead.',503);
  await run(db,'INSERT INTO life_group_posts(id,uid,group_id,parent,body,visibility,status,created) VALUES(?,?,?,?,?,?,?,?)',random(),uid,b.group,parent?.id||null,b.body.trim(),b.visibility,status,Date.now());
 }else if(['group-react','group-remove','group-visibility'].includes(action)){
  if(!lifeId(b.id))return err('Choose a post.');
  const p=await one(db,'SELECT * FROM life_group_posts WHERE id=?',b.id);if(!p)return err('Post unavailable.',404);
  if(action==='group-remove'){if(p.uid!==uid)return err('Only the author can remove a post.',403);await run(db,"UPDATE life_group_posts SET status='removed' WHERE id=? OR parent=?",b.id,b.id)}
  else if(action==='group-visibility'){if(p.uid!==uid||!LIFE_VISIBILITY.includes(b.visibility)||p.status==='removed'||p.parent)return err('Choose your own post and audience.',403);if(b.visibility!=='only me'&&!env.PROGRESS_MODERATOR_EMAIL)return err('Moderation unavailable.',503);await db.batch([stmt(db,'UPDATE life_group_posts SET visibility=?,status=? WHERE id=?',b.visibility,b.visibility==='only me'?'private':'pending',p.id),stmt(db,"UPDATE life_group_posts SET status='removed' WHERE parent=?",p.id),stmt(db,'DELETE FROM life_group_reactions WHERE post=?',p.id)])}
  else{if(p.status!=='approved'||p.uid===uid||!await communityPostVisible(db,uid,p)||b.emoji!==null&&!COMMUNITY_REACTIONS.includes(b.emoji))return err('Reaction unavailable.',403);if(b.emoji===null)await run(db,'DELETE FROM life_group_reactions WHERE post=? AND uid=?',b.id,uid);else await run(db,'INSERT INTO life_group_reactions(post,uid,emoji) VALUES(?,?,?) ON CONFLICT(post,uid) DO UPDATE SET emoji=excluded.emoji',b.id,uid,b.emoji)}
 }else if(['challenge-join','challenge-check','challenge-leave','challenge-visibility'].includes(action)){
  if(!challengeIds.includes(b.challenge))return err('Choose a challenge.');
  const own=await one(db,'SELECT visible FROM life_challenge_members WHERE uid=? AND challenge=? AND week=?',uid,b.challenge,week);
  if(action==='challenge-join'){if(typeof b.visible!=='boolean')return err('Choose leaderboard visibility.');await run(db,'INSERT OR IGNORE INTO life_challenge_members(uid,challenge,week,visible) VALUES(?,?,?,?)',uid,b.challenge,week,b.visible?1:0)}
  else if(!own)return err('Join this week’s challenge first.',403);
  else if(action==='challenge-visibility'){if(typeof b.visible!=='boolean')return err('Choose visibility.');await run(db,'UPDATE life_challenge_members SET visible=? WHERE uid=? AND challenge=? AND week=?',b.visible?1:0,uid,b.challenge,week)}
  else if(action==='challenge-leave')await db.batch([stmt(db,'DELETE FROM life_challenge_days WHERE uid=? AND challenge=? AND week=?',uid,b.challenge,week),stmt(db,'DELETE FROM life_challenge_members WHERE uid=? AND challenge=? AND week=?',uid,b.challenge,week)]);
  else {if(typeof b.done!=='boolean')return err('Choose done or undo.');if(b.done)await run(db,'INSERT OR IGNORE INTO life_challenge_days(uid,challenge,week,day) VALUES(?,?,?,?)',uid,b.challenge,week,day);else await run(db,'DELETE FROM life_challenge_days WHERE uid=? AND challenge=? AND week=? AND day=?',uid,b.challenge,week,day)}
 }else if(['mute','unmute','block','report'].includes(action)){
  let target,contentId,targetType;
  if(b.handle&&communityHandle(b.handle)){target=await communityTarget(db,b.handle);if(!target||target.uid===uid)return err('Account unavailable.',404);const existing=await one(db,'SELECT 1 FROM life_mutes WHERE owner=? AND target=?',uid,target.uid);if(!existing&&!await communityUserVisible(db,uid,target))return err('Account unavailable.',404);contentId=target.uid;targetType='profile'}
  else if(lifeId(b.id)&&b.scope==='post'){const p=await one(db,'SELECT * FROM life_group_posts WHERE id=?',b.id);if(!p||p.uid===uid||!await communityPostVisible(db,uid,p))return err('Post unavailable.',404);target={uid:p.uid,handle:(await communityProfile(db,p.uid))?.handle||'Member'};contentId=p.id;targetType='post'}
  else return err('Choose content or a visible account.');
  if(action==='block'){await blockTarget(db,uid,target.uid,target.handle);await db.batch([stmt(db,'DELETE FROM life_buddies WHERE (a=? AND b=?) OR (a=? AND b=?)',uid,target.uid,target.uid,uid),stmt(db,'DELETE FROM life_encouragement WHERE (sender=? AND recipient=?) OR (sender=? AND recipient=?)',uid,target.uid,target.uid,uid),stmt(db,'DELETE FROM life_group_reactions WHERE (uid=? AND post IN (SELECT id FROM life_group_posts WHERE uid=?)) OR (uid=? AND post IN (SELECT id FROM life_group_posts WHERE uid=?))',uid,target.uid,target.uid,uid)])}
  else if(action==='mute')await run(db,'INSERT OR IGNORE INTO life_mutes(owner,target) VALUES(?,?)',uid,target.uid);
  else if(action==='unmute')await run(db,'DELETE FROM life_mutes WHERE owner=? AND target=?',uid,target.uid);
  else{if(!COMMUNITY_REASONS.includes(b.reason))return err('Choose a report reason.');const count=await one(db,'SELECT count(*) AS n FROM life_reports WHERE reporter=? AND created>=?',uid,Date.now()-86400000);if(count.n>=20)return err('Daily report limit reached.',429);await run(db,'INSERT OR IGNORE INTO life_reports(id,reporter,target_type,target_id,target_uid,reason,created) VALUES(?,?,?,?,?,?,?)',random(),uid,targetType,contentId,target.uid,b.reason,Date.now())}
 }else if(action==='moderate'){
  if(!admin||!lifeId(b.id)||!['approve','remove','resolve','resolve-remove'].includes(b.decision))return err('Moderator only.',403);
  if(b.decision==='approve')await run(db,"UPDATE life_group_posts SET status='approved' WHERE id=? AND status='pending' AND visibility<>'only me'",b.id);
  else if(b.decision==='remove')await run(db,"UPDATE life_group_posts SET status='removed' WHERE id=? OR parent=?",b.id,b.id);
  else{const r=await one(db,'SELECT * FROM life_reports WHERE id=?',b.id);if(!r)return err('Report not found.',404);if(b.decision==='resolve-remove'&&r.target_type==='post')await run(db,"UPDATE life_group_posts SET status='removed' WHERE id=? OR parent=?",r.target_id,r.target_id);await run(db,"UPDATE life_reports SET status='resolved' WHERE id=?",b.id)}
 }else return err('Not found.',404);
 return json(await communitySnapshot(db,uid,admin,url))
}
async function communityExport(db,uid){
 return {profile:await communityProfile(db,uid),groups:await many(db,'SELECT group_id,joined FROM life_group_members WHERE uid=?',uid),posts:await many(db,'SELECT id,group_id,parent,body,visibility,status,created FROM life_group_posts WHERE uid=?',uid),challenges:await many(db,'SELECT challenge,week,visible FROM life_challenge_members WHERE uid=?',uid),challengeDays:await many(db,'SELECT challenge,week,day FROM life_challenge_days WHERE uid=?',uid),buddies:await many(db,'SELECT s.handle,b.status FROM life_buddies b JOIN life_social_profiles s ON s.uid=CASE WHEN b.a=? THEN b.b ELSE b.a END WHERE b.a=? OR b.b=?',uid,uid,uid),muted:await many(db,'SELECT s.handle FROM life_mutes m JOIN life_social_profiles s ON s.uid=m.target WHERE m.owner=?',uid),reports:await many(db,'SELECT target_type,reason,status,created FROM life_reports WHERE reporter=?',uid)}
}
function communityDeleteStatements(db,uid){
 return [stmt(db,'DELETE FROM life_group_reactions WHERE uid=?',uid),stmt(db,'DELETE FROM life_group_posts WHERE uid=?',uid),stmt(db,'DELETE FROM life_group_members WHERE uid=?',uid),stmt(db,'DELETE FROM life_buddies WHERE a=? OR b=?',uid,uid),stmt(db,'DELETE FROM life_encouragement WHERE sender=? OR recipient=?',uid,uid),stmt(db,'DELETE FROM life_challenge_days WHERE uid=?',uid),stmt(db,'DELETE FROM life_challenge_members WHERE uid=?',uid),stmt(db,'DELETE FROM life_mutes WHERE owner=? OR target=?',uid,uid),stmt(db,'DELETE FROM life_reports WHERE reporter=? OR target_uid=?',uid,uid),stmt(db,'DELETE FROM life_social_profiles WHERE uid=?',uid)]
}
