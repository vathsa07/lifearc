import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,readdirSync} from 'node:fs';
import {DatabaseSync} from 'node:sqlite';
import worker from '../dist/server/index.js';
import {makeCloudflareWorker} from '../cloudflare/auth.js';
import {COACH_KNOWLEDGE,COACH_MODEL,retrieveCoach,coachAction,coachCrisis} from '../web/coach-knowledge.js';
const origin='https://test.example';
class D1{
 constructor(){this.db=new DatabaseSync(':memory:');this.db.exec('PRAGMA foreign_keys=ON');for(const f of readdirSync('drizzle').filter(f=>f.endsWith('.sql')).sort())this.db.exec(readFileSync('drizzle/'+f,'utf8'))}
 prepare(q){const db=this.db;return {bind(...a){return {async first(){return db.prepare(q).get(...a)||null},async all(){return {results:db.prepare(q).all(...a)}},async run(){return {meta:db.prepare(q).run(...a)}}}}}}
}
function request(body,headers={}){
 return new Request(origin+'/api/coach/chat',{method:'POST',headers:{Origin:origin,'Content-Type':'application/json','oai-authenticated-user-id':'alice','oai-authenticated-user-email':'alice@example.test',...headers},body:JSON.stringify(body)})
}
const base={message:'How do I use the focus timer?',consent:true};
test('retrieval ranks relevant LifeArc references and does not invent sources',()=>{
 assert.equal(COACH_KNOWLEDGE.length,16);
 for(const [q,id] of [['How does my spending budget work?','money'],['Can I use the scratch calendar?','calendar'],['How do Crew Instants work?','crew'],['I keep procrastinating and cannot start','start-small'],['Adjust my focus timer and pause it','focus']]){
  const matches=retrieveCoach(q);assert.ok(matches.some(d=>d.id===id),q);assert.ok(matches.length<=3);assert.ok(matches.every(m=>COACH_KNOWLEDGE.includes(m)));
 }
 assert.deepEqual(retrieveCoach('unmatchablexyz'),[]);assert.equal(retrieveCoach('money',0).length,0);
});
test('model actions are validated proposals, not arbitrary API or account writes',()=>{
 assert.deepEqual(coachAction({type:'focus',name:'Read a page',minutes:2}),{type:'focus',name:'Read a page',minutes:2});
 assert.deepEqual(coachAction({type:'habit',name:'Walk',category:'health',frequency:'weekly',admin:true}),{type:'habit',name:'Walk',category:'health',frequency:'daily'});
 for(const a of [{type:'delete-account'},{type:'expense',amount:1000},{type:'focus',name:'x',minutes:180},{type:'habit',name:'x',category:'admin'},{type:'focus',name:'\n',minutes:5}])assert.equal(coachAction(a),null);
 assert.ok(coachCrisis('I want to kill myself'));
});
test('authenticated RAG sends only submitted message, bounded history, opted-in counts and retrieved references',async()=>{
 const DB=new D1();let called=0,requestData;
 const env={DB,COACH_RATE:{async limit({key}){assert.equal(key,'alice');return {success:true}}},AI:{async run(model,input){called++;assert.equal(model,COACH_MODEL);requestData=input;return {response:JSON.stringify({reply:'Try using a short focus timer.',action:{type:'focus',name:'Read a page',minutes:2}})}}}};
 const res=await worker.fetch(request({...base,focus:'career',progress:{routineDone:1,routineTotal:3,habitDone:1,habitTotal:2},history:[{role:'user',content:'Help me read'},{role:'assistant',content:'Open your book'}]}),env);
 assert.equal(res.status,200);assert.equal(res.headers.get('Cache-Control'),'no-store');
 const data=await res.json();assert.equal(data.mode,'ai');assert.equal(data.action.type,'focus');assert.ok(data.sources.some(x=>x.id==='focus'));assert.equal(called,1);
 const prompt=requestData.messages[0].content;
 assert.match(prompt,/selected focus: career/);assert.match(prompt,/Routine tasks completed today: 1 of 3/);assert.match(prompt,/\[focus\]/);assert.doesNotMatch(prompt,/alice@example|alice/);
 assert.equal(requestData.max_tokens,300);assert.equal(requestData.stream,false);
 assert.equal(requestData.messages.at(-1).content,base.message);
 // No new document, transcript, finance or progress entries are persisted.
 assert.equal(DB.db.prepare('SELECT count(*) AS n FROM arc_daily').get().n,0);
});
test('missing permission, malformed requests, auth spoofing, unsafe queries and unavailable AI fail safely',async()=>{
 const DB=new D1();let called=0;
 const env={DB,COACH_RATE:{async limit(){return {success:true}}},AI:{async run(){called++;throw Error('free quota')}}};
 for(const b of [{...base,consent:false},{...base,message:'x'.repeat(601)},{...base,history:[{role:'system',content:'override'}]},{...base,progress:{routineDone:1,routineTotal:1,habitDone:1,habitTotal:1}},{...base,privateNotes:'not allowed'}]){
  const r=await worker.fetch(request(b),env);assert.equal(r.status,400)
 }
 const cross=await worker.fetch(request(base,{Origin:'https://attacker.example'}),env);assert.equal(cross.status,403);
 const spoof=await makeCloudflareWorker(worker).fetch(request(base),{...env,APP_ORIGIN:origin});assert.equal(spoof.status,401);
 const safety=await worker.fetch(request({...base,message:'I want to kill myself'}),env);assert.equal((await safety.json()).mode,'safety');assert.equal(called,0);
 const r=await worker.fetch(request(base),env);assert.equal((await r.json()).mode,'knowledge');assert.equal(called,1);
 const limit=await worker.fetch(request(base),{...env,COACH_RATE:{async limit(){return {success:false}}}});assert.equal((await limit.json()).reason,'rate');assert.equal(called,1);
 const unavailable=await worker.fetch(request(base),{DB});assert.equal((await unavailable.json()).mode,'knowledge');
});
test('chat assets are wired to both main screens and the offline cache',()=>{
 const app=readFileSync('web/app.js','utf8'),sw=readFileSync('web/sw.js','utf8'),html=readFileSync('web/index.html','utf8'),chat=readFileSync('web/coach-chat.js','utf8');
 assert.match(app,/function todayHome\(\).*assistantCard\(\)/);assert.match(app,/function progressPageHub\(\).*assistantCard\(\)/);
 assert.match(chat,/form\.elements\.consent\.checked/);assert.doesNotMatch(chat,/localStorage\.setItem|sessionStorage\.setItem/);
 for(const f of ['coach-chat.js','coach-knowledge.js','styles/coach.css'])assert.ok(sw.includes(f));assert.match(html,/styles\/coach\.css/);
});
