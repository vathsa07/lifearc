import assert from 'node:assert/strict';
import {test} from 'node:test';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync,readdirSync} from 'node:fs';
import worker from '../dist/server/index.js';
import {instantStreak,instantShift,instantAudioMime,INSTANT_TTL} from '../web/instant-rules.js';
class D1{
 constructor(){this.db=new DatabaseSync(':memory:');this.db.exec('PRAGMA foreign_keys=ON');for(const file of readdirSync('drizzle').filter(x=>x.endsWith('.sql')).sort())this.db.exec(readFileSync('drizzle/'+file,'utf8'))}
 prepare(q){const db=this.db;return {bind(...a){return {async first(){return db.prepare(q).get(...a)||null},async all(){return {results:db.prepare(q).all(...a)}},async run(){return {meta:db.prepare(q).run(...a)}}}}}}
 async batch(steps){this.db.exec('BEGIN');try{const results=[];for(const step of steps)results.push(await step.run());this.db.exec('COMMIT');return results}catch(e){this.db.exec('ROLLBACK');throw e}}
}
const origin='https://test.example';
const photo=Buffer.from([255,216,255,...Array(120).fill(12),255,217]).toString('base64');
const audio=Buffer.from([0x1a,0x45,0xdf,0xa3,...Array(80).fill(1)]).toString('base64');
const today=()=>new Date(Date.now()+19800000).toISOString().slice(0,10);
test('friendship streak counts consecutive mutual photo days and keeps yesterday while today is open',()=>{
 assert.deepEqual(instantStreak(['2026-12-20','2026-12-21'],'2026-12-22'),{streak:2,todayDone:false});
 assert.deepEqual(instantStreak(['2026-12-20','2026-12-22'],'2026-12-22'),{streak:1,todayDone:true});
 assert.deepEqual(instantStreak(['2026-12-18'],'2026-12-22'),{streak:0,todayDone:false});
 assert.ok(instantAudioMime(Buffer.from(audio,'base64'),'audio/webm'));
 assert.equal(instantAudioMime(Buffer.from(audio,'base64'),'text/html'),false);
});
test('private Crew Instants: pair-specific streaks, one photo and voice daily, isolation, report, review and expiry',async()=>{
 const db=new D1(),env={DB:db,PROGRESS_MODERATOR_EMAIL:'moderator@example.invalid'};
 const call=async(uid,path,body,extra={})=>{
  const headers=new Headers(extra);if(uid){headers.set('oai-authenticated-user-id',uid);headers.set('oai-authenticated-user-email',uid+'@example.invalid')}
  if(body!==undefined){headers.set('Content-Type','application/json');headers.set('Origin',origin)}
  const r=await worker.fetch(new Request(origin+path,{method:body===undefined?'GET':'POST',headers,body:body===undefined?undefined:JSON.stringify(body)}),env);
  return {status:r.status,data:r.headers.get('Content-Type')?.includes('application/json')?await r.json():new Uint8Array(await r.arrayBuffer()),headers:r.headers};
 };
 const a=await call('alice','/api/squads/create',{alias:'Alice',name:'Aces'});assert.equal(a.status,200);
 const invite=a.data.squad.invite;await call('bob','/api/squads/join',{alias:'Bob',code:invite});await call('cara','/api/squads/join',{alias:'Cara',code:invite});
 await call('dave','/api/squads/create',{alias:'Dave',name:'Other'});
 assert.equal((await call(null,'/api/instants')).data.signedIn,false);
 const crew=db.db.prepare('SELECT squad FROM squad_members WHERE uid=?').get('alice').squad;
 const insert=db.db.prepare("INSERT INTO crew_instants(id,uid,squad,day,kind,status,created,expires) VALUES(?,?,?,?,'photo','active',?,?)");
 for(const [i,uid,offset] of [[1,'alice',-2],[2,'alice',-1],[3,'bob',-2],[4,'bob',-1],[5,'cara',-1]])insert.run(String(i).padStart(32,'0'),uid,crew,instantShift(today(),offset),Date.now()-INSTANT_TTL,Date.now()-1);
 let res=await call('alice','/api/instants');assert.equal(res.data.friends.find(x=>x.alias==='Bob').streak,2);assert.equal(res.data.friends.find(x=>x.alias==='Cara').streak,1);
 assert.equal((await call('alice','/api/instants/send',{kind:'photo',media:photo,consent:false})).status,400);
 res=await call('alice','/api/instants/send',{kind:'photo',media:photo,consent:true});assert.equal(res.status,200);const id=res.data.mine.id;
 assert.equal((await call('alice','/api/instants/send',{kind:'photo',media:photo,consent:true})).status,409);
 const v=await call('alice','/api/instants/send',{kind:'audio',mime:'audio/webm',media:audio,consent:true});assert.equal(v.status,200);const voice=v.data.ownVoice.id;
 assert.equal((await call('alice','/api/instants/send',{kind:'audio',mime:'audio/webm',media:audio,consent:true})).status,409);
 res=await call('bob','/api/instants');assert.equal(res.data.friends.find(f=>f.alias==='Alice').todayDone,false);
 assert.equal((await call('bob','/api/instants/send',{kind:'audio',mime:'audio/webm',media:audio,consent:true})).status,200);
 assert.equal((await call('bob','/api/instants')).data.friends.find(f=>f.alias==='Alice').todayDone,false);
 await call('bob','/api/instants/send',{kind:'photo',media:photo,consent:true});
 res=await call('alice','/api/instants');assert.equal(res.data.friends.find(x=>x.alias==='Bob').streak,3);
 assert.ok(res.data.weekly.count>=1);assert.equal(res.data.weekly.target,5);
 assert.equal((await call('dave','/api/instants/react',{id,reaction:'heart'})).status,404);
 assert.equal((await call('alice','/api/instants/react',{id,reaction:'heart'})).status,404);
 assert.equal((await call('bob','/api/instants/react',{id,reaction:'bad'})).status,400);
 let reaction=await call('bob','/api/instants/react',{id,reaction:'heart'});
 assert.equal(reaction.status,200);assert.equal(reaction.data.feed.find(x=>x.id===id).reaction,'heart');
 assert.equal((await call('alice','/api/instants')).data.feed.find(x=>x.id===id).cheers,1);
 assert.equal((await call('bob','/api/instants/react',{id,reaction:'fire'})).data.feed.find(x=>x.id===id).reaction,'fire');
 assert.equal((await call('bob','/api/instants/react',{id,reaction:null})).data.feed.find(x=>x.id===id).reaction,null);assert.equal(res.data.friends.find(x=>x.alias==='Cara').streak,1);
 assert.equal((await call('dave','/api/instants/media/'+id)).status,404);
 assert.equal((await call('bob','/api/instants/media/'+id)).status,200);
 assert.equal((await call('bob','/api/instants/media/'+voice,undefined,{Range:'bytes=0-9'})).status,206);
 assert.equal((await call('bob','/api/instants/mute',{id})).status,200);assert.equal((await call('bob','/api/instants/media/'+id)).status,404);
 assert.equal((await call('bob','/api/instants/unmute',{id})).status,200);
 assert.equal((await call('bob','/api/instants/report',{id})).status,200);
 assert.equal((await call('cara','/api/instants/media/'+id)).status,404);
 const moderator=await call('moderator','/api/instants');assert.equal(moderator.data.queue[0].id,id);
 assert.equal((await call('moderator','/api/instants/media/'+id)).status,200);
 assert.equal((await call('moderator','/api/instants/review',{id,decision:'approve'})).status,200);
 assert.equal((await call('cara','/api/instants/media/'+id)).status,200);
 assert.equal((await call('cara','/api/instants/block',{id})).status,200);
 assert.equal((await call('cara','/api/instants/media/'+id)).status,404);
 assert.equal((await call('cara','/api/instants')).data.friends.some(x=>x.alias==='Alice'),false);
 const exported=await call('alice','/api/account/export');assert.ok(exported.data.crewInstants.some(x=>x.day===today()));
 assert.ok(!JSON.stringify(exported.data.crewInstants).includes(photo));
 db.db.prepare('UPDATE crew_instant_media SET expires=? WHERE post=?').run(Date.now()-1,voice);
 assert.equal((await call('bob','/api/instants/media/'+voice)).status,404);
 assert.equal(db.db.prepare('SELECT count(*) n FROM crew_instant_media WHERE post=?').get(voice).n,0);
 assert.equal((await call('alice','/api/squads/leave',{})).status,200);
 assert.equal(db.db.prepare("SELECT count(*) n FROM crew_instants WHERE uid='alice'").get().n,0);
});
