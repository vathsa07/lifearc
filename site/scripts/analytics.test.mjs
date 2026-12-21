import assert from 'node:assert/strict';
import {test} from 'node:test';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import worker from '../dist/server/index.js';
import {analyticsDay,analyticsShift,analyticsReturn,analyticsValidEvent} from '../web/analytics-rules.js';
class D1{
 constructor(){this.db=new DatabaseSync(':memory:');this.db.exec('PRAGMA foreign_keys=ON');this.db.exec(readFileSync('drizzle/0011_privacy_analytics.sql','utf8'))}
 prepare(q){const db=this.db;return {bind(...a){return {async first(){return db.prepare(q).get(...a)||null},async all(){return {results:db.prepare(q).all(...a)}},async run(){return {meta:db.prepare(q).run(...a)}}}}}}
 async batch(stmts){this.db.exec('BEGIN');try{const r=[];for(const s of stmts)r.push(await s.run());this.db.exec('COMMIT');return r}catch(e){this.db.exec('ROLLBACK');throw e}}
}
const origin='https://test.example',a='a'.repeat(32),b='b'.repeat(32);
test('analytics returns are exact India calendar days and event detail is an allowlist',()=>{
 assert.equal(analyticsDay(Date.parse('2026-12-21T18:30:00Z')),'2026-12-22');
 assert.equal(analyticsReturn('2026-12-22','2026-12-23'),'day_2_return');
 assert.equal(analyticsReturn('2026-12-22','2026-12-28'),'day_7_return');
 assert.equal(analyticsReturn('2026-12-22','2026-12-29'),null);
 assert.equal(analyticsValidEvent('tab_opened','progress'),true);
 assert.equal(analyticsValidEvent('flag_unlocked','₹12345'),false)
});
test('analytics anonymous opt-in, dedup, exact cohorts, admin isolation, erasure, and expiry',async()=>{
 const db=new D1(),env={DB:db,PROGRESS_MODERATOR_EMAIL:'admin@example.invalid'};
 const call=async(path,body,role,source=origin)=>{const headers=new Headers();if(body!==undefined){headers.set('Origin',source);headers.set('Content-Type','application/json')}if(role){headers.set('oai-authenticated-user-id','platform-'+role);headers.set('oai-authenticated-user-email',role+'@example.invalid')}const r=await worker.fetch(new Request(origin+path,{method:body===undefined?'GET':'POST',headers,body:body===undefined?undefined:JSON.stringify(body)}),env);return {status:r.status,type:r.headers.get('Content-Type'),data:await (r.headers.get('Content-Type')?.includes('json')?r.json():r.text())}};
 const event=(token,event,detail='',consent=true,role)=>call('/api/analytics/event',{token,event,detail,consent},role);
 assert.equal((await call('/api/analytics/admin')).status,403);
 assert.equal((await call('/api/analytics/admin',undefined,'other')).status,403);
 assert.equal((await call('/admin/funnel')).status,403);
 assert.equal((await call('/analytics-admin.html')).status,403);
 assert.equal((await call('/admin/funnel',undefined,'admin')).status,200);
 assert.equal((await event(a,'first_log','',false)).status,400);
 assert.equal((await event(a,'first_log','private name')).status,400);
 assert.equal((await call('/api/analytics/event',{token:a,event:'visit',detail:'',consent:true,email:'test@example.com'})).status,400);
 assert.equal((await call('/api/analytics/event',{token:a,event:'visit',detail:'',consent:true},undefined,'https://evil.invalid')).status,403);
 assert.equal(db.db.prepare('SELECT count(*) n FROM life_analytics_clients').get().n,0);
 assert.equal((await event(a,'visit','','true')).status,400);
 assert.equal((await event(a,'visit','',true,'alice')).status,200);
 await event(a,'tab_opened','today');await event(a,'tab_opened','today');await event(a,'first_log');await event(a,'first_log');await event(a,'crew_invited');await event(a,'flag_unlocked','games');
 await event(b,'visit');await event(b,'crew_joined');await event(b,'tab_opened','crew');
 const today=analyticsDay(),ids=db.db.prepare('SELECT token_hash FROM life_analytics_clients ORDER BY rowid').all().map(x=>x.token_hash);
 assert.equal(ids.length,2);assert.ok(ids.every(x=>x.length===64&&x!==a&&x!==b));
 db.db.prepare('UPDATE life_analytics_clients SET first_day=? WHERE token_hash=?').run(analyticsShift(today,-1),ids[0]);
 db.db.prepare('UPDATE life_analytics_clients SET first_day=? WHERE token_hash=?').run(analyticsShift(today,-6),ids[1]);
 await event(a,'visit');await event(b,'visit');await event(b,'visit');
 const funnel=(await call('/api/analytics/admin',undefined,'admin')).data;
 assert.equal(funnel.visitors,2);assert.equal(funnel.firstLog,1);assert.deepEqual(funnel.day2,{returned:1,eligible:2});assert.deepEqual(funnel.day7,{returned:1,eligible:1});assert.equal(funnel.crewInvited,1);assert.equal(funnel.crewJoined,1);assert.deepEqual(funnel.tabs.today,{devices:1,events:1});assert.deepEqual(funnel.flags.games,{devices:1,events:1});
 assert.ok(!JSON.stringify(funnel).includes(ids[0]));
 await call('/api/analytics/forget',{token:a});assert.equal((await call('/api/analytics/admin',undefined,'admin')).data.visitors,1);
 db.db.prepare('UPDATE life_analytics_clients SET first_day=?').run(analyticsShift(today,-90));
 assert.equal((await call('/api/analytics/admin',undefined,'admin')).data.visitors,0);assert.equal(db.db.prepare('SELECT count(*) n FROM life_analytics_events').get().n,0)
});
