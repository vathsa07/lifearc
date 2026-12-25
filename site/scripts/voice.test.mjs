import test from 'node:test';
import assert from 'node:assert/strict';
import {readdirSync,readFileSync} from 'node:fs';
import {DatabaseSync} from 'node:sqlite';
import worker from '../dist/server/index.js';
import {makeCloudflareWorker} from '../cloudflare/auth.js';
import {VOICE_MODEL,VOICE_RATE,VOICE_SECONDS,VOICE_MAX_WAV_BYTES,voiceWav,validVoiceWav} from '../web/voice-rules.js';

const tone=(n,rate)=>Float32Array.from({length:n},(_,i)=>.15*Math.sin(i*2*Math.PI*440/rate));
test('voice WAV is mono, 16k PCM, bounded and rejects silent, tiny and malformed recordings',()=>{
 for(const rate of [16000,44100,48000]){
  const a=tone(rate,rate),wav=voiceWav([a,a],rate);
  assert.ok(validVoiceWav(wav));assert.equal(wav.length,44+VOICE_RATE*2);
  const malformed=wav.slice();malformed[24]=0;assert.equal(validVoiceWav(malformed),false)
 }
 assert.equal(voiceWav([new Float32Array(16000)],16000),null);
 assert.equal(voiceWav([tone(3000,16000)],16000),null);
 assert.equal(voiceWav([tone(16000*(VOICE_SECONDS+2),16000)],16000).length,VOICE_MAX_WAV_BYTES);
 assert.equal(validVoiceWav(new Uint8Array(VOICE_MAX_WAV_BYTES+2)),false);
 assert.equal(validVoiceWav(new Uint8Array(16044)),false);
});
const origin='https://test.example';
class D1{
 constructor(){this.db=new DatabaseSync(':memory:');this.db.exec('PRAGMA foreign_keys=ON');for(const f of readdirSync('drizzle').filter(f=>f.endsWith('.sql')).sort())this.db.exec(readFileSync('drizzle/'+f,'utf8'))}
 prepare(q){const db=this.db;return {bind(...a){return {async first(){return db.prepare(q).get(...a)||null},async all(){return {results:db.prepare(q).all(...a)}},async run(){return {meta:db.prepare(q).run(...a)}}}}}}
}
const clip=voiceWav([tone(16000,16000)],16000);
const request=(body=clip,headers={})=>new Request(origin+'/api/coach/transcribe',{method:'POST',headers:{Origin:origin,'Content-Type':'audio/wav','X-LifeArc-Voice-Consent':'yes','oai-authenticated-user-id':'alice','oai-authenticated-user-email':'alice@example.test',...headers},body});
test('private voice API only accepts consented bounded audio, returns transcript, and stores nothing',async()=>{
 const DB=new D1();let calls=0;
 const env={DB,COACH_RATE:{async limit({key}){assert.equal(key,'alice');return {success:true}}},AI:{async run(model,input){calls++;assert.equal(model,VOICE_MODEL);assert.equal(input.task,'transcribe');assert.equal(input.language,'en');assert.deepEqual(Buffer.from(input.audio,'base64'),Buffer.from(clip));assert.deepEqual(Object.keys(input).sort(),['audio','condition_on_previous_text','language','task','vad_filter']);return {text:'I spent 120 rupees on lunch.'}}}};
 const ok=await worker.fetch(request(),env);assert.equal(ok.status,200);assert.equal(ok.headers.get('Cache-Control'),'no-store');assert.deepEqual(await ok.json(),{transcript:'I spent 120 rupees on lunch.'});assert.equal(calls,1);
 assert.equal((await worker.fetch(request(clip,{'X-LifeArc-Voice-Consent':'no'}),env)).status,403);
 assert.equal((await worker.fetch(request(clip,{Origin:'https://elsewhere.test'}),env)).status,403);
 assert.equal((await worker.fetch(request(clip,{'Content-Type':'application/json'}),env)).status,403);
 assert.equal((await worker.fetch(request(new Uint8Array(VOICE_MAX_WAV_BYTES+2)),env)).status,400);
 assert.equal((await worker.fetch(request(new Uint8Array(16044)),env)).status,400);
 assert.equal((await makeCloudflareWorker(worker).fetch(request(),{...env,APP_ORIGIN:origin})).status,401);
 assert.equal((await worker.fetch(request(),{DB})).status,503);
 assert.equal((await worker.fetch(request(),{...env,COACH_RATE:{async limit(){return {success:false}}}})).status,429);
 assert.equal(calls,1);
 assert.equal((await worker.fetch(request(),{...env,AI:{async run(){return {text:'  '}}}})).status,422);
 assert.equal((await worker.fetch(request(),{...env,AI:{async run(){throw Error('quota')}}})).status,503);
 assert.equal(DB.db.prepare('SELECT count(*) AS n FROM arc_daily').get().n,0);
});
test('voice UI captures locally, sends on Stop & transcribe, and prepares review only',async()=>{
 const originals=Object.fromEntries(['document','navigator','MediaRecorder','AudioContext','fetch'].map(k=>[k,Object.getOwnPropertyDescriptor(globalThis,k)]));
 const handlers={},dlgHandlers={},calls=[],drafts=[];let released=0,rec;
 const element=()=>({hidden:false,disabled:false,textContent:'',innerHTML:'',setAttribute(){},focus(){},querySelector(){return this.child??(this.child={textContent:''})}});
 const status=element(),mic=element(),browser=element(),transcribe=element(),discard=element(),prepare=element(),preview=element(),text={...element(),value:'',addEventListener(type,fn){this.input=fn}};
 const form={addEventListener(type,fn){this.submit=fn}};
 const nodes={'.assistant-status':status,'[data-assistant=mic]':mic,'[data-assistant=browser]':browser,'[data-assistant=transcribe]':transcribe,'[data-assistant=discard]':discard,'[data-assistant-prepare]':prepare,'.assistant-preview':preview,'textarea':text,'form':form};
 const dialog={...element(),open:false,classList:{toggle(){}},querySelector(selector){return nodes[selector]},addEventListener(type,fn){dlgHandlers[type]=fn},showModal(){this.open=true},close(){this.open=false;dlgHandlers.close?.()}};
 const define=(key,value)=>Object.defineProperty(globalThis,key,{configurable:true,writable:true,value});
 define('document',{documentElement:{dataset:{}},hidden:false,body:{append(){}},createElement(){return dialog},addEventListener(type,fn){handlers[type]=fn}});
 define('navigator',{mediaDevices:{async getUserMedia(){return {getTracks:()=>[{stop(){released++}}]}}}});
 define('MediaRecorder',class {static isTypeSupported(){return true}constructor(){rec=this;this.state='inactive';this.mimeType='audio/mp4'}start(){this.state='recording'}stop(){this.state='inactive';this.ondataavailable?.({data:new Blob([new Uint8Array(128)])});this.onstop?.()}});
 define('AudioContext',class {async decodeAudioData(){return {numberOfChannels:1,sampleRate:16000,getChannelData:()=>tone(16000,16000)}}async close(){}});
 define('fetch',async(url,options)=>{calls.push({url,options});return {ok:true,async json(){return {transcript:'I spent 120 rupees on lunch.'}}}});
 const click=(action,index)=>handlers.click({target:{closest(){return {dataset:{assistant:action,index}}}}});
 const wait=()=>new Promise(resolve=>setImmediate(resolve));
 try{
  const assistant=await import('../web/assistant.js?voice-ui-test');assistant.configureAssistant(a=>drafts.push(a));
  assistant.openAssistantUpdates();assert.equal(dialog.open,true);assert.equal(transcribe.hidden,true);
  click('mic');await wait();assert.equal(rec.state,'recording');assert.equal(calls.length,0);
  assert.match(mic.child.textContent,/Stop & transcribe/);
  click('mic');await wait();await wait();assert.equal(rec.state,'inactive');assert.equal(released,1);assert.equal(transcribe.hidden,true);assert.equal(calls.length,1);assert.equal(calls[0].url,'/api/coach/transcribe');assert.equal(calls[0].options.headers['X-LifeArc-Voice-Consent'],'yes');assert.ok(validVoiceWav(calls[0].options.body));assert.equal(text.value,'I spent 120 rupees on lunch.');assert.match(preview.innerHTML,/Expense draft/);assert.equal(preview.hidden,false);assert.equal(drafts.length,0);
  form.submit({preventDefault(){},stopPropagation(){}});assert.match(preview.innerHTML,/Expense draft/);assert.equal(drafts.length,0);
  click('review');assert.equal(drafts[0].type,'expense');assert.equal(drafts[0].amount,'120');assert.equal(dialog.open,false);
  assistant.openAssistantUpdates();text.value='Remind me to study at 7 PM every day';form.submit({preventDefault(){},stopPropagation(){}});assert.match(preview.innerHTML,/New routine task/);assert.match(preview.innerHTML,/19:00/);assert.equal(drafts.length,1);click('review');assert.equal(drafts[1].type,'routine-add');assert.equal(drafts[1].time,'19:00');
  assistant.openAssistantUpdates();click('mic');await wait();click('discard');await wait();assert.equal(calls.length,1);assert.equal(rec.state,'inactive');assert.equal(transcribe.hidden,true);assert.equal(released,2);
  // A timeout cannot upload without a new explicit tap; retry remains available.
  const nativeTimer=globalThis.setTimeout;let timeoutStop;
  globalThis.setTimeout=(fn,ms,...args)=>{if(ms===VOICE_SECONDS*1000){timeoutStop=fn;return 0}return nativeTimer(fn,ms,...args)};
  try{click('mic');await wait();assert.ok(timeoutStop);timeoutStop();await wait();await wait();assert.equal(calls.length,1);assert.equal(transcribe.hidden,false);click('transcribe');await wait();assert.equal(calls.length,2);}finally{globalThis.setTimeout=nativeTimer;}
  navigator.mediaDevices.getUserMedia=async()=>{throw Object.assign(Error('denied'),{name:'NotAllowedError'})};
  click('mic');await wait();assert.match(status.textContent,/access was denied/);assert.equal(calls.length,2);assert.equal(mic.disabled,false);
  assistant.closeAssistantUpdates();
 }finally{for(const [key,desc] of Object.entries(originals)){if(desc)Object.defineProperty(globalThis,key,desc);else delete globalThis[key]}}
});
test('voice module is present in offline app assets and no audio persistence is introduced',()=>{
 const sw=readFileSync('web/sw.js','utf8'),assistant=readFileSync('web/assistant.js','utf8'),api=readFileSync('worker/coach.js','utf8');
 assert.match(sw,/voice-rules\.js/);assert.doesNotMatch(assistant,/localStorage\.setItem|sessionStorage\.setItem|indexedDB/);
 const voice=api.slice(api.indexOf('async function coachTranscribe'));assert.doesNotMatch(voice,/INSERT|UPDATE|console\./);
});
