import {t,errorText} from './copy/index.js';
import {icon} from './components/icons.js';
const tr=k=>t('phoneReminders.'+k);
const supported=()=>typeof navigator!=='undefined'&&'serviceWorker' in navigator&&'PushManager' in globalThis&&'Notification' in globalThis;
let enabled=false,pending=false,status='',audio=null,sound=false,checking=false;
const btn=(key,a,cls='secondary')=>'<button type="button" class="'+cls+'" data-phone="'+a+'">'+tr(key)+'</button>';
export function phoneControls(){
 return '<section class="life-card phone-panel" data-phone-panel><div class="phone-head">'+icon('Bell')+'<div><h3>'+tr('title')+'</h3><p>'+tr('help')+'</p></div></div><div class="phone-controls" data-phone-controls></div><p class="phone-status" data-phone-status role="status"></p></section>';
}
async function api(action,body){
 const r=await fetch('/api/push/'+action,{method:body?'POST':'GET',credentials:'same-origin',cache:'no-store',headers:body?{'Content-Type':'application/json'}:{},body:body?JSON.stringify(body):undefined,signal:AbortSignal.timeout(15000)});
 const data=await r.json();if(!r.ok)throw Error(errorText(data.error)||tr('failed'));return data;
}
function display(){
 if(typeof document==='undefined')return;
 for(const node of document.querySelectorAll('[data-phone-controls]')){
  const available=supported(),denied=available&&Notification.permission==='denied';
  node.innerHTML=(available&&!denied?btn(enabled?'disable':'enable',enabled?'disable':'enable',enabled?'secondary':'life-primary')+(enabled?btn('test','test'):''):'<p class="phone-note">'+tr(denied?'denied':'unsupported')+'</p>')+
   '<div class="phone-sound">'+icon('AlarmClock')+'<div><strong>'+tr('alarm')+'</strong><small>'+tr('alarmHelp')+'</small></div>'+btn(sound?'soundOff':'soundOn','sound')+'</div>';
  for(const b of node.querySelectorAll('button'))b.disabled=pending;
 }
 for(const p of document.querySelectorAll('[data-phone-status]'))p.textContent=status||(enabled?tr('active'):'');
}
async function registration(){return navigator.serviceWorker.getRegistration().then(r=>r?.active?r:Promise.race([navigator.serviceWorker.ready,new Promise((_,reject)=>setTimeout(()=>reject(Error(tr('failed'))),8000))]))}
export async function syncPhoneControls(){
 display();if(!supported()||checking||pending||!document.querySelector('[data-phone-panel]'))return;
 checking=true;
 try{const reg=await registration(),sub=await reg.pushManager.getSubscription();enabled=!!sub&&Notification.permission==='granted'&&(await api('status',{endpoint:sub.endpoint})).enabled}catch{enabled=false}finally{checking=false;display()}
}
function decode(s){return Uint8Array.from(atob(s.replaceAll('-','+').replaceAll('_','/')+'='.repeat((4-s.length%4)%4)),c=>c.charCodeAt(0))}
export function playReminderSound(){
 if(!sound||!audio||audio.state!=='running')return;
 try{const start=audio.currentTime;for(let i=0;i<3;i++){const osc=audio.createOscillator(),gain=audio.createGain(),at=start+i*.4;osc.type='sine';osc.frequency.value=[660,880,660][i];gain.gain.setValueAtTime(0,at);gain.gain.linearRampToValueAtTime(.12,at+.03);gain.gain.exponentialRampToValueAtTime(.001,at+.25);osc.connect(gain);gain.connect(audio.destination);osc.start(at);osc.stop(at+.26)}}catch{}
}
async function toggleSound(){
 if(sound){sound=false;display();return}
 try{const Context=globalThis.AudioContext||globalThis.webkitAudioContext;if(!Context)throw 0;audio ||= new Context();await audio.resume();sound=audio.state==='running';if(!sound)throw 0;playReminderSound();status=tr('soundReady')}catch{sound=false;status=tr('soundFailed')}display();
}
async function act(action){
 if(pending)return;if(action==='sound'){await toggleSound();return}
 if(!supported())return;
 pending=true;status='';display();
 try{
  if(action==='enable'){
   // Permission must be requested immediately from a user action (not after fetch).
   const permission=await Notification.requestPermission();if(permission!=='granted')throw Error(tr('denied'));
   const reg=await registration(),key=(await api('key')).key;
   let sub=await reg.pushManager.getSubscription();
   if(sub&&sub.options?.applicationServerKey&&new Uint8Array(sub.options.applicationServerKey).join(',')!==decode(key).join(',')){await sub.unsubscribe();sub=null}
   sub ||= await reg.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:decode(key)});
   const data=sub.toJSON();await api('enable',{endpoint:data.endpoint,p256dh:data.keys.p256dh,auth:data.keys.auth});enabled=true;status=tr('enabled');
  }else{
   const reg=await registration(),sub=await reg.pushManager.getSubscription();
   if(!sub){enabled=false;throw Error(tr('failed'))}
   if(action==='disable'){await api('disable',{endpoint:sub.endpoint});enabled=false;await sub.unsubscribe();status=tr('disabled')}
   else if(action==='test'){await api('test',{endpoint:sub.endpoint});status=tr('testSent')}
  }
 }catch(ex){status=ex.message||tr('failed')}finally{pending=false;display()}
}
if(typeof document!=='undefined'){
 document.addEventListener('click',ev=>{const b=ev.target.closest('[data-phone]');if(b&&!b.disabled)act(b.dataset.phone)});
 // Paint newly rendered panels without polling the server on every DOM mutation.
 new MutationObserver(records=>{if(records.some(r=>[...r.addedNodes].some(n=>n.nodeType===1&&(n.matches('[data-phone-panel]')||n.querySelector('[data-phone-panel]')))))syncPhoneControls()}).observe(document.body,{subtree:true,childList:true});
 document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible')syncPhoneControls()});
}
