import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,readdirSync} from 'node:fs';
import {DatabaseSync} from 'node:sqlite';
import worker from '../dist/server/index.js';
import {makeCloudflareWorker} from '../cloudflare/auth.js';
import {COACH_KNOWLEDGE,COACH_MODEL,retrieveCoach,coachAction,coachCrisis} from '../web/coach-knowledge.js';
import {COACH_TOPICS,coachQuickHelp} from '../web/coach-chat.js';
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
test('the corner launcher is mounted once in the signed-in shell and chat assets stay offline-capable',()=>{
 const app=readFileSync('web/app.js','utf8'),sw=readFileSync('web/sw.js','utf8'),html=readFileSync('web/index.html','utf8'),chat=readFileSync('web/coach-chat.js','utf8'),assistant=readFileSync('web/assistant.js','utf8'),css=readFileSync('web/styles/coach.css','utf8');
 assert.equal((app.match(/assistantLauncher\(\)/g)||[]).length,1);
 assert.match(app,/navHTML\('bottom'\)\+assistantLauncher\(\)/);
 assert.ok(app.indexOf("if(serverMode?!user:!state.profile.consent){onboarding();return;}")<app.indexOf("navHTML('bottom')+assistantLauncher()"));
 assert.doesNotMatch(app,/assistantCard\(\)/);
 assert.match(assistant,/class="coach-fab".*aria-haspopup="dialog"/);
 assert.match(css,/\.coach-fab\{position:fixed;[^}]*bottom:calc\(80px \+ env\(safe-area-inset-bottom\)\)/);
 assert.match(css,/padding-bottom:calc\(156px \+ env\(safe-area-inset-bottom\)\)/);
 assert.match(chat,/if\(!consented\)\{[\s\S]*?approval.hidden=false;[\s\S]*?return/);
 assert.match(chat,/consented=true;send\(form\)/);
 assert.doesNotMatch(chat,/localStorage\.setItem|sessionStorage\.setItem/);
 for(const f of ['coach-chat.js','coach-knowledge.js','styles/coach.css'])assert.ok(sw.includes(f));assert.match(html,/styles\/coach\.css/);
});
test('quick topics have useful local answers and validated reviewable actions without an AI call',()=>{
 assert.deepEqual(COACH_TOPICS.map(x=>x.key),['voice','stuck','plan','habits','focus','app']);
 for(const [key,type] of [['stuck','guide'],['plan','routine'],['habits','habits'],['focus','focus'],['app',null]]){
  const help=coachQuickHelp(key);
  assert.equal(help.mode,'knowledge');assert.ok(help.reply.length>30);assert.ok(help.sources.length);
  assert.ok(help.sources.every(d=>COACH_KNOWLEDGE.includes(d)));
  assert.equal(help.action?.type??null,type);
 }
 assert.deepEqual(coachQuickHelp('focus').action,{type:'focus',name:'One small task',minutes:5});
 assert.equal(coachQuickHelp('voice'),null);assert.equal(coachQuickHelp('unknown'),null);
});

test('corner help interaction: topic, review, custom consent, decline, send, close',async()=>{
 // Minimal DOM boundary lets us drive the actual delegated click/submit handlers without a browser dependency.
 const originalDoc=globalThis.document,originalFetch=globalThis.fetch;
 const documentHandlers={},dialogHandlers={},requests=[],actions=[];
 const element=()=>({innerHTML:'',textContent:'',hidden:false,open:false,scrollTop:0,scrollHeight:0,focus(){},replaceChildren(){this.innerHTML=''},insertAdjacentHTML(_,html){this.innerHTML+=html}});
 const root=element(),privacy=element(),approval=element(),tools=element(),status=element(),sendButton=element(),choice=element();
 approval.querySelector=()=>choice;
 const message={value:'',focus(){}},focus={checked:false,focus(){}};
 const form={elements:{message,focus},reset(){message.value='';focus.checked=false},matches(selector){return selector==='[data-coach-form]'}};
 const queries={'[data-coach-history]':root,'[data-coach-privacy]':privacy,'[data-coach-approval]':approval,'[data-coach-tools]':tools,'[data-coach-status]':status,'[data-coach-send]':sendButton,'form':form,'[name=message]':message,'[data-coach=topic]':choice,'[data-coach=action]':choice,'[data-coach=clear]':choice};
 const dialog={...element(),setAttribute(){},addEventListener(type,fn){dialogHandlers[type]=fn},querySelector(selector){return queries[selector]||null},showModal(){this.open=true},close(){this.open=false;dialogHandlers.close?.()}};
 globalThis.document={documentElement:{dataset:{}},body:{append(){}},createElement(tag){assert.equal(tag,'dialog');return dialog},addEventListener(type,fn){documentHandlers[type]=fn}};
 globalThis.fetch=async(_,request)=>{requests.push(JSON.parse(request.body));return {ok:true,async json(){return {mode:'ai',reply:'Try a two-minute step.',sources:[],action:null}}}};
 const click=(action,key,index)=>documentHandlers.click({target:{closest(){return {dataset:{coach:action,key,index}}}}});
 const submit=()=>dialogHandlers.submit({target:form,preventDefault(){},stopPropagation(){}});
 try{
  const chat=await import('../web/coach-chat.js?interaction-test');
  chat.configureCoachChat({focus:()=> 'career',progress:()=>({routineDone:1,routineTotal:2,habitDone:0,habitTotal:1}),action:a=>actions.push(a),updates:()=>actions.push('voice')});
  chat.openCoachChat();assert.ok(dialog.open);assert.match(root.innerHTML,/I feel stuck/);assert.ok(tools.hidden);
  click('topic','focus');assert.match(root.innerHTML,/five minutes/);assert.match(root.innerHTML,/LifeArc guide/);assert.equal(requests.length,0);
  click('action',undefined,'1');assert.equal(actions[0].type,'focus');assert.equal(dialog.open,false);
  chat.openCoachChat();click('topic','voice');assert.equal(actions[1],'voice');assert.equal(requests.length,0);
  chat.openCoachChat();click('topic','plan');assert.match(root.innerHTML,/Pick one important thing/);
  message.value='How do I plan for an interview?';submit();assert.equal(requests.length,0);assert.ok(privacy.open);assert.equal(approval.hidden,false);
  click('decline');assert.equal(requests.length,0);assert.equal(privacy.open,false);assert.match(message.value,/interview/);
  submit();focus.checked=true;click('agree');await new Promise(resolve=>setImmediate(resolve));
  assert.equal(requests.length,1);assert.equal(requests[0].consent,true);assert.equal(requests[0].focus,'career');assert.equal(requests[0].history.length,2);assert.match(root.innerHTML,/Arc Buddy · AI/);
  chat.closeCoachChat();chat.openCoachChat();assert.ok(tools.hidden);assert.match(root.innerHTML,/Speak a command/);assert.equal(focus.checked,false);
  chat.closeCoachChat();chat.openCoachChat('Another question');assert.equal(message.value,'Another question');assert.equal(requests.length,1);submit();assert.equal(requests.length,1);assert.ok(privacy.open);
  chat.closeCoachChat();
 }finally{
  if(originalDoc===undefined)delete globalThis.document;else globalThis.document=originalDoc;
  globalThis.fetch=originalFetch;
 }
});
