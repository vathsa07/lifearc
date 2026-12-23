// Web Push (RFC 8291/8292), no third-party SDK or paid notification service.
// Never include a task name, finance information or account identifier in a push.
const pushText=new TextEncoder();
const pushB64=bytes=>btoa(String.fromCharCode(...new Uint8Array(bytes))).replaceAll('+','-').replaceAll('/','_').replace(/=+$/,'');
function pushUnb64(s){if(typeof s!=='string'||! /^[A-Za-z0-9_-]+$/.test(s))throw Error('Invalid push key.');return Uint8Array.from(atob(s.replaceAll('-','+').replaceAll('_','/')+'='.repeat((4-s.length%4)%4)),c=>c.charCodeAt(0))}
const pushJoin=(...parts)=>{const a=new Uint8Array(parts.reduce((n,p)=>n+p.length,0));let i=0;for(const p of parts){a.set(p,i);i+=p.length}return a};
export function pushEndpoint(value){
 if(typeof value!=='string'||value.length>2000)return false;
 try{const u=new URL(value);return u.protocol==='https:'&&!u.username&&!u.password&&!u.port&&!u.hash&&['fcm.googleapis.com','updates.push.services.mozilla.com','web.push.apple.com'].some(h=>u.hostname===h||h==='web.push.apple.com'&&u.hostname.endsWith('.'+h))&&u.pathname.length>1}catch{return false}
}
async function pushSession(req,db,uid){
 const cookies=(req.headers.get('Cookie')||'').split(';').map(x=>x.trim()).filter(x=>x.startsWith('__Host-lifearc_session='));
 const value=cookies.length===1?cookies[0].split('=')[1]:'';
 if(!/^[A-Za-z0-9_-]{43}$/.test(value))return null;
 const hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',pushText.encode(value))),x=>x.toString(16).padStart(2,'0')).join('');
 return await one(db,'SELECT token_hash FROM google_auth_sessions WHERE token_hash=? AND uid=? AND expires>?',hash,uid,Date.now())?hash:null;
}
async function pushKey(db){
 let key=await one(db,'SELECT public_key,private_jwk FROM life_push_key WHERE id=1');
 if(!key){
  const pair=await crypto.subtle.generateKey({name:'ECDSA',namedCurve:'P-256'},true,['sign','verify']);
  const publicKey=pushB64(await crypto.subtle.exportKey('raw',pair.publicKey)),privateJwk=JSON.stringify(await crypto.subtle.exportKey('jwk',pair.privateKey));
  await run(db,'INSERT OR IGNORE INTO life_push_key(id,public_key,private_jwk) VALUES(1,?,?)',publicKey,privateJwk);
  key=await one(db,'SELECT public_key,private_jwk FROM life_push_key WHERE id=1');
 }
 return key;
}
async function pushHkdf(ikm,salt,info,length){
 const key=await crypto.subtle.importKey('raw',ikm,'HKDF',false,['deriveBits']);
 return new Uint8Array(await crypto.subtle.deriveBits({name:'HKDF',hash:'SHA-256',salt,info},key,length*8));
}
export async function pushEncrypt(device,payload){
 const receiver=pushUnb64(device.p256dh),auth=pushUnb64(device.auth);
 const peer=await crypto.subtle.importKey('raw',receiver,{name:'ECDH',namedCurve:'P-256'},false,[]);
 const pair=await crypto.subtle.generateKey({name:'ECDH',namedCurve:'P-256'},true,['deriveBits']);
 const pub=new Uint8Array(await crypto.subtle.exportKey('raw',pair.publicKey));
 const shared=new Uint8Array(await crypto.subtle.deriveBits({name:'ECDH',public:peer},pair.privateKey,256));
 const salt=crypto.getRandomValues(new Uint8Array(16));
 const ikm=await pushHkdf(shared,auth,pushJoin(pushText.encode('WebPush: info\0'),receiver,pub),32);
 const cek=await pushHkdf(ikm,salt,pushText.encode('Content-Encoding: aes128gcm\0'),16);
 const nonce=await pushHkdf(ikm,salt,pushText.encode('Content-Encoding: nonce\0'),12);
 const aes=await crypto.subtle.importKey('raw',cek,'AES-GCM',false,['encrypt']);
 const body=new Uint8Array(await crypto.subtle.encrypt({name:'AES-GCM',iv:nonce},aes,pushJoin(pushText.encode(payload),new Uint8Array([2]))));
 return pushJoin(salt,new Uint8Array([0,0,16,0,pub.length]),pub,body);
}
async function pushSend(db,device,origin,kind='routine',fetcher=fetch){
 if(!pushEndpoint(device.endpoint))return 410;
 const key=await pushKey(db),aud=new URL(device.endpoint).origin;
 const header=pushB64(pushText.encode(JSON.stringify({typ:'JWT',alg:'ES256'})));
 const claims=pushB64(pushText.encode(JSON.stringify({aud,exp:Math.floor(Date.now()/1000)+3600,sub:origin})));
 const token=header+'.'+claims,signKey=await crypto.subtle.importKey('jwk',JSON.parse(key.private_jwk),{name:'ECDSA',namedCurve:'P-256'},false,['sign']);
 const sig=pushB64(await crypto.subtle.sign({name:'ECDSA',hash:'SHA-256'},signKey,pushText.encode(token)));
 const body=await pushEncrypt(device,JSON.stringify({kind}));
 const r=await fetcher(device.endpoint,{method:'POST',redirect:'error',headers:{Authorization:'vapid t='+token+'.'+sig+', k='+key.public_key,'Content-Encoding':'aes128gcm','Content-Type':'application/octet-stream',TTL:'300',Urgency:'normal',Topic:'lifearc-routine'},body});
 if(r.body)await r.body.cancel();return r.status;
}
async function pushReschedule(db,uid,doc){
 // Old ChatGPT-hosted deployments may not have the independent migration.
 try{const now=Date.now(),next=nextRoutineAlert(doc,now);const pending=await many(db,'SELECT endpoint,next_at FROM life_push_devices WHERE uid=? AND next_at<=? AND next_at>?',uid,now,now-15*60000);const keep=pending.filter(d=>nextRoutineAlert(doc,d.next_at-1)===d.next_at);await run(db,'UPDATE life_push_devices SET next_at=? WHERE uid=?',next,uid);for(const d of keep)await run(db,'UPDATE life_push_devices SET next_at=? WHERE endpoint=? AND uid=?',d.next_at,d.endpoint,uid)}catch{}
}
async function pushAPI(req,env,url){
 const db=env.DB,uid=req.headers.get('oai-authenticated-user-id');
 if(!uid||!env.APP_ORIGIN||!db)return err('Phone notifications are unavailable.',403);
 if(await one(db,'SELECT 1 FROM progress_bans WHERE uid=?',uid))return err('Account suspended.',403);
 const session=await pushSession(req,db,uid);
 if(!session)return err('Sign in again to enable notifications.',401);
 if(!await one(db,"SELECT 1 FROM sqlite_master WHERE type='table' AND name='life_push_devices'"))return err('Phone notifications are not ready yet.',503);
 const action=url.pathname.split('/').at(-1);
 if(req.method==='GET'&&action==='key')return json({key:(await pushKey(db)).public_key});
 const b=await lifeBody(req,url,4096);if(!b)return err('Same-origin JSON required.',403);
 if(!pushEndpoint(b.endpoint))return err('Unsupported phone notification service.');
 const device=await one(db,'SELECT * FROM life_push_devices WHERE endpoint=? AND uid=? AND session_hash=?',b.endpoint,uid,session);
 if(action==='status')return json({enabled:!!device});
 if(action==='disable'){await run(db,'DELETE FROM life_push_devices WHERE endpoint=? AND uid=? AND session_hash=?',b.endpoint,uid,session);return json({enabled:false})}
 if(action==='enable'){
  await run(db,'DELETE FROM life_push_devices WHERE uid=? AND session_hash IN (SELECT token_hash FROM google_auth_sessions WHERE uid=? AND expires<=?)',uid,uid,Date.now());
  try{const p=pushUnb64(b.p256dh),a=pushUnb64(b.auth);if(p.length!==65||a.length!==16)throw 0;await crypto.subtle.importKey('raw',p,{name:'ECDH',namedCurve:'P-256'},false,[])}catch{return err('Invalid push key.')}
  const n=await one(db,'SELECT count(*) n FROM life_push_devices WHERE uid=? AND endpoint<>?',uid,b.endpoint);if(n.n>=3)return err('Enable notifications on up to three devices.',409);
  const plan=await lifeRead(db,uid,'plan');
  await run(db,'INSERT INTO life_push_devices(endpoint,uid,session_hash,p256dh,auth,next_at) VALUES(?,?,?,?,?,?) ON CONFLICT(endpoint) DO UPDATE SET uid=excluded.uid,session_hash=excluded.session_hash,p256dh=excluded.p256dh,auth=excluded.auth,next_at=excluded.next_at',b.endpoint,uid,session,b.p256dh,b.auth,nextRoutineAlert(plan.doc,Date.now()));
  return json({enabled:true});
 }
 if(action==='test'){
  if(!device)return err('Enable notifications first.',409);
  const now=Date.now();if(!changed(await run(db,'UPDATE life_push_devices SET last_test=? WHERE endpoint=? AND uid=? AND session_hash=? AND last_test<?',now,b.endpoint,uid,session,now-60000)))return err('Wait a minute before testing again.',429);
  const status=await pushSend(db,device,env.APP_ORIGIN,'test');
  if(status===404||status===410)await run(db,'DELETE FROM life_push_devices WHERE endpoint=? AND uid=? AND session_hash=?',b.endpoint,uid,session);
  if(status<200||status>=300)return err('Notification delivery failed. Turn notifications off and on, then retry.',503);
  return json({sent:true});
 }
 return err('Not found.',404);
}
export async function pushCron(env,now=Date.now(),fetcher=fetch){
 if(!env.DB||!env.APP_ORIGIN)return;
 const db=env.DB;
 // Bounded batches, indexed due times. Never send a backlog of stale alarms.
 const devices=await many(db,'SELECT d.*,p.document FROM life_push_devices d JOIN google_auth_sessions s ON s.token_hash=d.session_hash LEFT JOIN life_plans p ON p.uid=d.uid WHERE d.next_at<=? AND s.expires>? AND NOT EXISTS(SELECT 1 FROM arc_deletions a WHERE a.uid=d.uid) AND NOT EXISTS(SELECT 1 FROM progress_bans b WHERE b.uid=d.uid) ORDER BY d.next_at LIMIT 12',now,now);
 for(const d of devices){
  const doc=d.document?JSON.parse(d.document):lifePlanDefault();
  const next=nextRoutineAlert(doc,now);
  // Claim before sending. A concurrent plan edit or opt-out invalidates stale work.
  if(!changed(await run(db,'UPDATE life_push_devices SET next_at=? WHERE endpoint=? AND session_hash=? AND next_at=?',next,d.endpoint,d.session_hash,d.next_at)))continue;
  if(now-d.next_at>15*60000||nextRoutineAlert(doc,d.next_at-1)!==d.next_at)continue;
  try{if(!await one(db,'SELECT 1 FROM life_push_devices d JOIN google_auth_sessions s ON s.token_hash=d.session_hash WHERE d.endpoint=? AND d.session_hash=? AND s.expires>?',d.endpoint,d.session_hash,now))continue;const status=await pushSend(db,d,env.APP_ORIGIN,'routine',fetcher);if(status===404||status===410)await run(db,'DELETE FROM life_push_devices WHERE endpoint=? AND session_hash=?',d.endpoint,d.session_hash)}catch{/* Browser push can fail; no duplicate retries or private logs. */}
 }
}
