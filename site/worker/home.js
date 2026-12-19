// Shared home: squad membership authorizes every read/write. Prior check-ins are
// grandfathered once. An opaque day receipt ensures one home point per player/day.
async function homeToken(uid,day){
 return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode('lifearc-home|'+uid+'|'+day))),x=>x.toString(16).padStart(2,'0')).join('');
}
async function ensureHome(db,squad,day=adventureDate()){
 const r=await run(db,`INSERT OR IGNORE INTO squad_homes(squad,points,created)
 SELECT s.id,(SELECT count(*) FROM adventure_checkins c WHERE c.squad=s.id AND c.deleted=0),?
 FROM squads s WHERE s.id=?`,Date.now(),squad);
 // Seed existing day receipts so today's already-counted moments cannot be credited again
 // after someone leaves or switches crews. The receipts contain no raw identity or photo.
 if(changed(r)){
  await run(db,"INSERT OR IGNORE INTO home_furniture(squad,room,slot,item) SELECT squad,'penthouse',0,'sofa' FROM squad_homes WHERE squad=?",squad);
  const existing=await many(db,'SELECT uid,id FROM adventure_checkins WHERE squad=? AND day=?',squad,day);
  if(existing.length)await db.batch(await Promise.all(existing.map(async c=>stmt(db,'INSERT OR IGNORE INTO home_receipts(token,day,checkin) VALUES(?,?,?)',await homeToken(c.uid,day),day,c.id))));
 }
 return one(db,'SELECT points FROM squad_homes WHERE squad=?',squad);
}
async function creditCheckin(db,uid,squad,day,checkinId,mood,digest,photoId){
 await ensureHome(db,squad,day);
 const token=await homeToken(uid,day);
 // All check-in and award mutations are atomic. A newly inserted receipt is unique
 // for this check-in; reusing a day token cannot earn points again.
 const results=await db.batch([
  stmt(db,'INSERT OR IGNORE INTO adventure_checkins(id,uid,squad,day,mood,digest,photo_id,created) SELECT ?,uid,squad,?,?,?,?,? FROM squad_members WHERE uid=? AND squad=?',checkinId,day,mood,digest,photoId,Date.now(),uid,squad),
  stmt(db,'INSERT OR IGNORE INTO home_receipts(token,day,checkin) SELECT ?,?,? WHERE EXISTS(SELECT 1 FROM adventure_checkins WHERE id=? AND squad=?)',token,day,checkinId,checkinId,squad),
  stmt(db,'UPDATE squad_homes SET points=points+1 WHERE squad=? AND EXISTS(SELECT 1 FROM home_receipts WHERE token=? AND checkin=?)',squad,token,checkinId),
  stmt(db,'DELETE FROM home_receipts WHERE day<?',day)
 ]);
 return changed(results[0]);
}
async function homeSnapshot(db,uid,m){
 if(!m)return {signedIn:true,squad:null};
 const h=await ensureHome(db,m.squad);
 if(!h)return {signedIn:true,squad:null};
 const members=await many(db,`SELECT sm.alias,sm.uid=? AS mine,n.theme,n.model,n.fit
 FROM squad_members sm LEFT JOIN home_nooks n ON n.squad=sm.squad AND n.uid=sm.uid
 WHERE sm.squad=? AND NOT EXISTS(SELECT 1 FROM progress_bans b WHERE b.uid=sm.uid) ORDER BY sm.joined,sm.uid`,uid,m.squad);
 const furniture=await many(db,'SELECT room,slot,item FROM home_furniture WHERE squad=? ORDER BY room,slot',m.squad);
 const memories=await many(db,`SELECT c.id,c.day,c.mood,sm.alias,CASE WHEN p.status='approved' AND p.uid=c.uid AND p.day=c.day THEN p.id ELSE NULL END AS photoId
 FROM adventure_checkins c JOIN squad_members sm ON sm.uid=c.uid AND sm.squad=c.squad LEFT JOIN progress_photos p ON p.id=c.photo_id
 WHERE c.squad=? AND c.deleted=0 AND NOT EXISTS(SELECT 1 FROM progress_bans b WHERE b.uid=c.uid)
 ORDER BY c.day DESC,c.created DESC LIMIT 12`,m.squad);
 return {signedIn:true,squad:{name:m.name,points:Number(h.points),members:members.map(x=>({...x,mine:!!x.mine})),furniture,memories:memories.map(x=>({...x,quest:adventureFor(x.day).title,icon:adventureFor(x.day).icon}))}};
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
  if(room.cost>h.points)return err('Earn more memories to unlock this room.',403);
  if(action==='place'){
   const item=HOME_ITEMS.find(x=>x.id===b.item);if(!item)return err('Choose a collectible.');
   if(item.cost>h.points)return err('This collectible is still locked.',403);
   // Moving an item removes its old position without duplicating it. Last explicit
   // placement wins; two members changing different slots do not overwrite each other.
   await db.batch([
    stmt(db,'DELETE FROM home_furniture WHERE squad=? AND item=? AND EXISTS(SELECT 1 FROM squad_members WHERE uid=? AND squad=?)',m.squad,item.id,uid,m.squad),
    stmt(db,'INSERT INTO home_furniture(squad,room,slot,item) SELECT squad,?,?,? FROM squad_members WHERE uid=? AND squad=? ON CONFLICT(squad,room,slot) DO UPDATE SET item=excluded.item',room.id,b.slot,item.id,uid,m.squad)
   ]);
  }else await run(db,'DELETE FROM home_furniture WHERE squad=? AND room=? AND slot=? AND EXISTS(SELECT 1 FROM squad_members WHERE uid=? AND squad=?)',m.squad,room.id,b.slot,uid,m.squad);
 }else if(action==='nook'){
  if(!HOME_THEMES.some(x=>x.id===b.theme)||!HOME_MODELS.includes(b.model)||!HOME_FITS.includes(b.fit))return err('Choose a theme, character and outfit.');
  await run(db,'INSERT INTO home_nooks(squad,uid,theme,model,fit) SELECT squad,uid,?,?,? FROM squad_members WHERE uid=? AND squad=? ON CONFLICT(squad,uid) DO UPDATE SET theme=excluded.theme,model=excluded.model,fit=excluded.fit',b.theme,b.model,b.fit,uid,m.squad);
 }else return err('Not found.',404);
 return json(await homeSnapshot(db,uid,await member(db,uid)));
}
