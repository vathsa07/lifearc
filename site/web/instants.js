import {t,errorText} from './copy/index.js';
import {icon} from './components/icons.js';
import {INSTANT_MAX_PHOTO,INSTANT_MAX_AUDIO,INSTANT_CLIP_SECONDS} from './instant-rules.js';
import {enhancePhotos} from './components/photo-picker.js';
const e=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
let info=null,loading=false,error='',dialog=null,kind='photo',media='',mime='',objectURL='',busy=false,recording=null,stream=null,recordTimer=null,rev=0,loadRev=0;
const btn=(label,action,cls='secondary',id='')=>'<button type="button" class="'+cls+'" data-instant="'+action+'"'+(id?' data-id="'+e(id)+'"':'')+'>'+label+'</button>';
const mediaURL=id=>'/api/instants/media/'+encodeURIComponent(id);
async function request(action='',body){
 const r=await fetch('/api/instants'+(action?'/'+action:''),{method:body===undefined?'GET':'POST',credentials:'same-origin',headers:body===undefined?{'Accept':'application/json'}:{'Content-Type':'application/json'},body:body===undefined?undefined:JSON.stringify(body),cache:'no-store',signal:AbortSignal.timeout(15000)});
 const d=await r.json();if(!r.ok)throw Error(errorText(d.error)||t('instants.failed'));return d;
}
function postMedia(p){return p.kind==='photo'?'<img class="instant-photo" src="'+mediaURL(p.id)+'" alt="'+e(t('instants.photoAlt'))+'" loading="lazy" decoding="async">':'<audio class="instant-audio" controls preload="none" src="'+mediaURL(p.id)+'"></audio>'}
function queue(){
 if(!info?.admin)return '';
 return '<details class="instant-review"><summary>'+t('instants.reviewQueue')+' ('+info.queue.length+')</summary>'+ (info.queue.length?info.queue.map(x=>'<article class="instant-post"><strong>'+e(x.alias)+' · '+e(x.day)+'</strong>'+(x.media?postMedia(x):'<p>'+t('instants.mediaExpired')+'</p>')+'<div class="instant-post-actions">'+btn(t('instants.approve'),'approve','secondary',x.id)+btn(t('instants.reject'),'reject','secondary',x.id)+btn(t('instants.ban'),'ban','secondary',x.id)+'</div></article>').join(''):'<p>'+t('instants.noReports')+'</p>')+'</details>';
}
function reactionBar(p){
 if(!info?.reactionsReady)return '';
 if(p.mine)return p.cheers?'<p class="instant-success">'+icon('Heart')+' '+t('instants.cheers',{count:p.cheers})+'</p>':'';
 return '<div class="instant-reactions">'+[['heart','Heart'],['clap','HandHeart'],['fire','Flame']].map(([r,i])=>'<button class="secondary" data-instant="react" data-id="'+e(p.id)+'" data-reaction="'+r+'" aria-pressed="'+(p.reaction===r)+'" aria-label="'+e(t(({heart:'instants.react_heart',clap:'instants.react_clap',fire:'instants.react_fire'})[r]))+'">'+icon(i)+'</button>').join('')+'</div>';
}
function content(){
 if(loading&&!info)return '<p role="status">'+t('instants.loading')+'</p>';
 if(error)return '<p role="alert">'+e(error)+'</p>'+btn(t('instants.retry'),'refresh');
 if(!info)return '<p>'+t('instants.loading')+'</p>';
 if(!info.signedIn)return '<p>'+t('instants.signIn')+'</p>';
 if(!info.hasSquad)return '<p>'+t('instants.inviteHelp')+'</p><button class="primary" data-nav="adventure">'+t('instants.invite')+'</button>'+queue();
 const mine=info.mine,voice=info.ownVoice,weekly=info.weekly,active=mine?.status==='active',friends=info.friends.filter(f=>!f.muted);
 const people=[{alias:t('instants.you'),sent:active},...friends];
 const roster='<div class="instant-roster">'+people.map(f=>'<div class="instant-person"><span class="instant-avatar '+(f.sent?'sent':'')+'">'+e(f.alias.slice(0,1).toUpperCase())+(f.sent?'<i>'+icon('Check')+'</i>':'')+'</span><strong>'+e(f.alias)+'</strong><small>'+t(f.sent?'instants.sentLabel':'instants.notSent')+'</small></div>').join('')+(people.length<4?'<button class="instant-invite" data-nav="adventure"><span class="instant-avatar">'+icon('Plus')+'</span><small>'+t('instants.inviteFriend')+'</small></button>':'')+'</div>';
 const week=weekly&&friends.length?'<div class="instant-week"><div class="instant-row"><span class="instant-week-icon">'+icon('Trophy')+'</span><div><h3>'+t('instants.weeklyGoal')+'</h3><small>'+t('instants.weeklyHelp')+'</small></div><strong>'+weekly.count+'/'+weekly.target+'</strong></div><div class="instant-week-days">'+weekly.marks.map((done,i)=>'<span class="'+(done?'done':'')+'"><small>'+t(['instants.day0','instants.day1','instants.day2','instants.day3','instants.day4','instants.day5','instants.day6'][i])+'</small>'+icon(done?'Check':'Circle')+'</span>').join('')+'</div>'+(weekly.count>=weekly.target?'<p class="instant-success">'+t('instants.weeklyDone')+'</p>':'')+'</div>':'';

 return roster+week+'<div class="instant-actions"><button type="button" class="primary" data-instant="photo" '+(mine?'disabled':'')+'>'+icon(active?'Check':'Camera')+'<span>'+t(mine?'instants.sentToday':'instants.sendPhoto')+'</span></button><button type="button" class="secondary" data-instant="voice" '+(voice?'disabled':'')+'>'+icon('Mic')+'<span>'+t(voice?'instants.voiceSent':'instants.voiceNote')+'</span></button></div>'+
 (mine&&mine.status!=='active'?'<p class="instant-status">'+t('instants.photoUnavailable')+'</p>':'')+
 '<div class="instant-pairs"><h3>'+t('instants.friendStreaks')+'</h3>'+(info.friends.length?info.friends.map(f=>'<div class="instant-friend"><span class="instant-avatar">'+e(f.alias.slice(0,1).toUpperCase())+'</span><div><strong>'+e(f.alias)+'</strong><small>'+t(f.todayDone?'instants.bothSent':f.sent?'instants.friendSent':mine?.status==='active'?'instants.waitingFriend':'instants.readyTogether')+'</small></div><span class="instant-streak '+(f.todayDone?'complete':'')+'" aria-label="'+e(t('instants.streakCount',{count:f.streak}))+'">'+icon('Flame')+'<b>'+f.streak+'</b></span>'+(f.muted&&f.postId?btn(t('instants.unmute'),'unmute','instant-link',f.postId):'')+'</div>').join(''):'<p>'+t('instants.inviteHelp')+'</p><button class="secondary" data-nav="adventure">'+t('instants.invite')+'</button>')+'</div>'+
 '<div class="instant-feed"><div class="instant-row"><h3>'+t('instants.todaysInstants')+'</h3>'+btn(t('instants.refresh'),'refresh','instant-link')+'</div>'+(info.feed.length?info.feed.map(p=>'<article class="instant-post"><div class="instant-row"><strong>'+e(p.mine?t('instants.you'):p.alias)+'</strong><small>'+t(p.kind==='photo'?'instants.photo':'instants.voiceNote')+'</small></div>'+postMedia(p)+reactionBar(p)+'<div class="instant-post-actions">'+(p.mine?btn(t('instants.remove'),'remove','instant-link',p.id):btn(t('instants.report'),'report','instant-link',p.id)+btn(t('instants.mute'),'mute','instant-link',p.id)+btn(t('instants.block'),'block','instant-link',p.id))+'</div></article>').join(''):'<p>'+t('instants.emptyFeed')+'</p>')+'</div>'+queue();
}
export function instantSection(){return '<section class="instant-section"><div class="instant-header"><div><h2>'+t('instants.title')+'</h2><p>'+t('instants.help')+'</p></div><span class="instant-camera" aria-hidden="true">'+icon('Camera')+'</span></div><div id="crew-instants" aria-live="polite">'+content()+'</div></section>'}
function paint(){const root=document.querySelector('#crew-instants');if(root)root.innerHTML=content()}
export async function refreshInstants(){
 if(!document.querySelector('#crew-instants')||loading)return;
 const n=++loadRev;loading=true;error='';paint();
 try{const d=await request();if(n===loadRev)info=d}catch(ex){if(n===loadRev)error=ex.message}finally{if(n===loadRev){loading=false;paint()}}
}
export function clearInstants(){loadRev++;info=null;loading=false;error='';close()}
function status(s){const el=dialog?.querySelector('.instant-status');if(el)el.textContent=s}
function release(){
 rev++;
 if(recordTimer){clearTimeout(recordTimer);recordTimer=null}
 if(recording&&recording.state!=='inactive')try{recording.stop()}catch{}
 recording=null;
 if(stream){for(const track of stream.getTracks())track.stop();stream=null}
 if(objectURL){URL.revokeObjectURL(objectURL);objectURL=''}
 media='';mime='';
}
function close(){release();if(dialog?.open)dialog.close();if(dialog)dialog.innerHTML=''}
function open(type){
 if(!info?.hasSquad||busy||(type==='photo'?info.mine:info.ownVoice))return;
 release();kind=type;
 if(!dialog){dialog=document.createElement('dialog');dialog.className='instant-dialog';dialog.setAttribute('aria-label',t('instants.title'));document.body.append(dialog);dialog.addEventListener('close',()=>release());dialog.addEventListener('cancel',ev=>{if(busy)ev.preventDefault()});dialog.addEventListener('change',ev=>{if(ev.target.matches('[name=instantPhoto]'))choosePhoto(ev.target);if(ev.target.name==='consent')sync()});dialog.addEventListener('submit',send)}
 dialog.innerHTML='<div class="instant-row"><h2>'+t(type==='photo'?'instants.sendPhoto':'instants.voiceNote')+'</h2>'+btn('×','close','iconbtn')+'</div><p>'+t(type==='photo'?'instants.photoHelp':'instants.audioHelp')+'</p><form data-instant-form>'+(type==='photo'?'<label class="daily-upload"><strong>'+t('instants.choosePhoto')+'</strong><input type="file" name="instantPhoto" accept="image/jpeg,image/png,image/webp" required></label>':'<div class="instant-record"><button type="button" class="secondary" data-instant="record">'+icon('Mic')+' '+t('instants.record')+'</button><button type="button" class="secondary" data-instant="stop" hidden>'+t('instants.stop')+'</button></div>')+'<div id="instant-preview"></div><label class="instant-consent"><input type="checkbox" name="consent" required><span>'+t(type==='photo'?'instants.photoConsent':'instants.audioConsent')+'</span></label><button class="primary" type="submit" disabled>'+t('instants.send')+'</button><p class="instant-status" role="status"></p></form><small>'+t('instants.retention')+'</small>';
 if(type==='photo')enhancePhotos(dialog);if(!dialog.open)dialog.showModal();
}
function sync(){const b=dialog?.querySelector('button[type=submit]');if(b)b.disabled=busy||!media||!dialog.querySelector('[name=consent]')?.checked}
function b64(bytes){let result='';for(let i=0;i<bytes.length;i+=8192)result+=String.fromCharCode(...bytes.subarray(i,i+8192));return btoa(result)}
async function choosePhoto(input){
 const n=++rev;media='';sync();const preview=dialog.querySelector('#instant-preview');preview.innerHTML='';status('');if(!input.files?.length){if(objectURL)URL.revokeObjectURL(objectURL);objectURL='';return}
 const file=input.files?.[0];if(!file||!file.type.startsWith('image/')||file.size>12*1024*1024){preview.textContent=t('instants.invalidPhoto');status(t('instants.invalidPhoto'));return}
 const url=URL.createObjectURL(file);
 try{
  const image=new Image();image.src=url;await image.decode();const canvas=document.createElement('canvas'),ratio=Math.min(1,640/Math.max(image.naturalWidth,image.naturalHeight));canvas.width=Math.max(1,Math.round(image.naturalWidth*ratio));canvas.height=Math.max(1,Math.round(image.naturalHeight*ratio));const c=canvas.getContext('2d');c.fillStyle='#fff';c.fillRect(0,0,canvas.width,canvas.height);c.drawImage(image,0,0,canvas.width,canvas.height);let blob;for(const quality of [.74,.55,.38]){blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/jpeg',quality));if(blob&&blob.size<=INSTANT_MAX_PHOTO)break}
  if(n!==rev||!dialog.open)return;
  if(!blob||blob.size>INSTANT_MAX_PHOTO)throw Error(t('instants.invalidPhoto'));
  const bytes=new Uint8Array(await blob.arrayBuffer());if(n!==rev||!dialog.open)return;
  media=b64(bytes);mime='image/jpeg';if(objectURL)URL.revokeObjectURL(objectURL);objectURL=URL.createObjectURL(blob);preview.innerHTML='<img class="instant-photo" alt="'+e(t('instants.photoAlt'))+'" src="'+objectURL+'">';sync()
 }catch(ex){if(n===rev){preview.textContent=ex.message||t('instants.invalidPhoto');status(preview.textContent)}}finally{URL.revokeObjectURL(url)}
}
async function record(){
 if(recording||busy)return;
 if(!navigator.mediaDevices?.getUserMedia||typeof MediaRecorder==='undefined'){status(t('instants.audioUnavailable'));return}
 const n=++rev;media='';sync();status(t('instants.micPermission'));
 const start=dialog.querySelector('[data-instant=record]'),stop=dialog.querySelector('[data-instant=stop]');start.disabled=true;
 try{
  const captured=await navigator.mediaDevices.getUserMedia({audio:true});if(n!==rev||!dialog.open){captured.getTracks().forEach(x=>x.stop());return}
  stream=captured;const supported=['audio/webm;codecs=opus','audio/mp4','audio/ogg;codecs=opus','audio/webm'].find(x=>MediaRecorder.isTypeSupported?.(x));
  const mr=supported?new MediaRecorder(stream,{mimeType:supported,audioBitsPerSecond:32000}):new MediaRecorder(stream);recording=mr;
  const chunks=[];mr.ondataavailable=ev=>{if(ev.data.size)chunks.push(ev.data)};
  mr.onstop=async()=>{
   if(recordTimer)clearTimeout(recordTimer);recordTimer=null;
   captured.getTracks().forEach(x=>x.stop());if(stream===captured)stream=null;if(recording===mr)recording=null;
   if(n!==rev||!dialog?.open)return;
   const type=(mr.mimeType||chunks[0]?.type||'').split(';')[0];const blob=new Blob(chunks,{type});
   start.disabled=false;stop.hidden=true;
   if(!['audio/webm','audio/mp4','audio/ogg'].includes(type)||blob.size<64||blob.size>INSTANT_MAX_AUDIO){status(t('instants.audioTooLarge'));return}
   const bytes=new Uint8Array(await blob.arrayBuffer());if(n!==rev||!dialog.open)return;media=b64(bytes);mime=type;if(objectURL)URL.revokeObjectURL(objectURL);objectURL=URL.createObjectURL(blob);dialog.querySelector('#instant-preview').innerHTML='<audio controls src="'+objectURL+'"></audio>';sync();status(t('instants.audioReady'))
  };
  mr.onerror=()=>{if(n===rev){release();start.disabled=false;stop.hidden=true;status(t('instants.audioUnavailable'))}};
  mr.start();stop.hidden=false;status(t('instants.recording'));recordTimer=setTimeout(()=>{if(mr.state!=='inactive')mr.stop()},INSTANT_CLIP_SECONDS*1000);
 }catch{if(n===rev){release();start.disabled=false;stop.hidden=true;status(t('instants.audioUnavailable'))}}
}
async function send(ev){
 if(!ev.target.matches('[data-instant-form]'))return;ev.preventDefault();ev.stopPropagation();if(busy||!media||!dialog.querySelector('[name=consent]').checked)return;
 busy=true;sync();status(t('instants.sending'));
 try{info=await request('send',{kind,media,mime,consent:true});close();paint();document.dispatchEvent(new CustomEvent('life-toast',{detail:t('instants.sentConfirmation')}))}catch(ex){status(ex.message)}finally{busy=false;sync()}
}
async function change(action,id,reaction){
 if(busy||!id)return;
 const messages={remove:'instants.confirmRemove',report:'instants.confirmReport',block:'instants.confirmBlock',ban:'instants.confirmBan',reject:'instants.confirmReject'};
 if(messages[action]&&!confirm(t(messages[action])))return;
 busy=true;
 try{const review=['approve','reject','ban'].includes(action);info=await request(review?'review':action,review?{id,decision:action}:action==='react'?{id,reaction:info.feed.find(p=>p.id===id)?.reaction===reaction?null:reaction}:{id});error='';paint()}catch(ex){error=ex.message;paint()}finally{busy=false}
}
document.addEventListener('click',ev=>{
 const b=ev.target.closest('[data-instant]');if(!b||b.disabled)return;
 const a=b.dataset.instant;if(a==='refresh')refreshInstants();else if(a==='photo'||a==='voice')open(a==='photo'?'photo':'audio');else if(a==='close'&&!busy)close();else if(a==='record')record();else if(a==='stop'&&recording?.state==='recording')recording.stop();else if(['remove','report','mute','unmute','block','approve','reject','ban','react'].includes(a))change(a,b.dataset.id,b.dataset.reaction);
});
