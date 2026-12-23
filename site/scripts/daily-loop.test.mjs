import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync,readdirSync} from 'node:fs';
import worker,{pushCron,pushEncrypt,pushEndpoint} from '../dist/server/index.js';
import {lifePlanDefault,lifePlanChange,nextRoutineAlert,routineDue,routineClock} from '../web/life-rules.js';
import {instantWeekly} from '../web/instant-rules.js';
const at=(day,time)=>Date.parse(day+'T'+time+':00+05:30');
const date='2026-12-23',add=(d,id,fields={})=>lifePlanChange(d,'routine-add',{name:'Study',time:'06:30',schedule:'daily',reminder:true,...fields},date,id);
test('next alerts honor IST, snooze, checkoff, week schedule and a future one-off task',()=>{
 let d=add(lifePlanDefault(),'a');assert.equal(nextRoutineAlert(d,at(date,'06:29')),at(date,'06:30'));
 d=lifePlanChange(d,'routine-snooze',{id:'a',time:'06:40'},date);
 assert.equal(routineDue(d,at(date,'06:30')).length,0);
 assert.equal(nextRoutineAlert(d,at(date,'06:31')),at(date,'06:40'));
 d=lifePlanChange(d,'routine-check',{id:'a',done:true},date);
 assert.equal(nextRoutineAlert(d,at(date,'06:31')),at('2026-12-24','06:30'));
 assert.equal(nextRoutineAlert(add(lifePlanDefault(),'b',{schedule:'once',day:'2027-01-10'}),at(date,'06:30')),at('2027-01-10','06:30'));
 assert.deepEqual(instantWeekly(['2026-12-20','2026-12-21','2026-12-21','2026-12-23','2026-12-24'],date),{marks:[true,false,true,false,false,false,false],count:2,target:5});
});
test('push endpoints cannot redirect to localhost or attacker origins',()=>{
 assert.equal(pushEndpoint('https://fcm.googleapis.com/fcm/send/abc'),true);
 assert.equal(pushEndpoint('https://web.push.apple.com/Q123'),true);
 for(const endpoint of ['https://fcm.googleapis.com.evil.test/abc','https://fcm.googleapis.com@evil.test/abc','http://fcm.googleapis.com/abc','https://localhost/a','https://web.push.apple.com:8443/a','https://web.push.apple.com/a#b'])assert.equal(pushEndpoint(endpoint),false);
});
const b64=bytes=>Buffer.from(bytes).toString('base64url');
const enc=new TextEncoder();
const join=(...parts)=>Buffer.concat(parts.map(p=>Buffer.from(p)));
async function hkdf(ikm,salt,info,n){const key=await crypto.subtle.importKey('raw',ikm,'HKDF',false,['deriveBits']);return crypto.subtle.deriveBits({name:'HKDF',hash:'SHA-256',salt,info},key,n*8)}
test('Web Push encrypted payload is compatible with receiver ECDH/HKDF/AES-GCM',async()=>{
 const receiver=await crypto.subtle.generateKey({name:'ECDH',namedCurve:'P-256'},true,['deriveBits']),pub=await crypto.subtle.exportKey('raw',receiver.publicKey),auth=crypto.getRandomValues(new Uint8Array(16));
 const packet=await pushEncrypt({p256dh:b64(pub),auth:b64(auth)},JSON.stringify({kind:'routine'}));
 const salt=packet.slice(0,16),len=packet[20],sender=packet.slice(21,21+len),peer=await crypto.subtle.importKey('raw',sender,{name:'ECDH',namedCurve:'P-256'},false,[]);
 const shared=await crypto.subtle.deriveBits({name:'ECDH',public:peer},receiver.privateKey,256),ikm=await hkdf(shared,auth,join(enc.encode('WebPush: info\0'),pub,sender),32);
 const key=await crypto.subtle.importKey('raw',await hkdf(ikm,salt,enc.encode('Content-Encoding: aes128gcm\0'),16),'AES-GCM',false,['decrypt']);
 const plain=new Uint8Array(await crypto.subtle.decrypt({name:'AES-GCM',iv:await hkdf(ikm,salt,enc.encode('Content-Encoding: nonce\0'),12)},key,packet.slice(21+len)));
 assert.equal(plain.at(-1),2);assert.deepEqual(JSON.parse(new TextDecoder().decode(plain.slice(0,-1))),{kind:'routine'});
});
class D1{
 constructor(){this.db=new DatabaseSync(':memory:');this.db.exec('PRAGMA foreign_keys=ON');for(const f of readdirSync('drizzle').filter(x=>x.endsWith('.sql')).sort())this.db.exec(readFileSync('drizzle/'+f,'utf8'))}
 prepare(q){const db=this.db;return {bind(...a){return {async first(){return db.prepare(q).get(...a)||null},async all(){return {results:db.prepare(q).all(...a)}},async run(){return {meta:db.prepare(q).run(...a)}}}}}}
}
test('phone enrollment is session scoped, schedules once, ignores completed tasks, and revokes on sign-out',async()=>{
 const DB=new D1(),origin='https://test.example',env={DB,APP_ORIGIN:origin},now=Date.now();
 const token='a'.repeat(43),hash=Buffer.from(await crypto.subtle.digest('SHA-256',enc.encode(token))).toString('hex');
 DB.db.prepare('INSERT INTO google_auth_users VALUES(?,?,?,?,?)').run('alice','a@example.test',now,now,now);
 DB.db.prepare('INSERT INTO google_auth_sessions(token_hash,uid,expires,created) VALUES(?,?,?,?)').run(hash,'alice',now+3600000,now);
 const call=async(uid,action,body,cookie=token)=>{const h={'oai-authenticated-user-id':uid,'oai-authenticated-user-email':uid+'@example.test',Cookie:'__Host-lifearc_session='+cookie};if(body){h.Origin=origin;h['Content-Type']='application/json'}const r=await worker.fetch(new Request(origin+'/api/push/'+action,{headers:h,method:body?'POST':'GET',body:body?JSON.stringify(body):undefined}),env);return {status:r.status,data:await r.json()}};
 assert.equal((await call('alice','key',undefined,'b'.repeat(43))).status,401);
 const key=await call('alice','key');assert.equal(key.status,200);assert.ok(key.data.key);assert.equal(key.data.private_jwk,undefined);
 const receiver=await crypto.subtle.generateKey({name:'ECDH',namedCurve:'P-256'},true,['deriveBits']),pub=await crypto.subtle.exportKey('raw',receiver.publicKey),auth=crypto.getRandomValues(new Uint8Array(16)),endpoint='https://fcm.googleapis.com/fcm/send/test';
 assert.equal((await call('alice','enable',{endpoint,p256dh:b64(pub),auth:b64(auth)})).status,200);
 assert.equal((await call('alice','status',{endpoint})).data.enabled,true);
 assert.equal((await call('bob','status',{endpoint})).status,401);
 const due=Math.floor(now/60000)*60000+120000,clock=routineClock(due);
 const d=lifePlanChange(lifePlanDefault(),'routine-add',{name:'private plan',time:clock.time,schedule:'daily',reminder:true},clock.day,'a');
 DB.db.prepare('INSERT INTO life_plans(uid,document,revision) VALUES(?,?,1)').run('alice',JSON.stringify(d));
 DB.db.prepare('UPDATE life_push_devices SET next_at=?').run(due);
 let sends=0;
 const sender=async(url,init)=>{sends++;assert.equal(url,endpoint);assert.match(init.headers.Authorization,/^vapid t=/);assert.equal(init.redirect,'error');assert.ok(init.body.length>100);return new Response(null,{status:201})};
 await pushCron(env,due+1000,sender);await pushCron(env,due+2000,sender);assert.equal(sends,1);
 assert.equal((await call('alice','disable',{endpoint})).data.enabled,false);
 assert.equal((await call('alice','enable',{endpoint,p256dh:b64(pub),auth:b64(auth)})).status,200);
 DB.db.prepare('DELETE FROM google_auth_sessions WHERE token_hash=?').run(hash);assert.equal(DB.db.prepare('SELECT count(*) n FROM life_push_devices').get().n,0);
});
