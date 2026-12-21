import {analyticsTrack} from './analytics.js';
// Live squads run independently of the device-local personal journey.
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const key='lifearc.v1';
let dialog, data=null, busy=false, notice='', proofQuest=null, refreshTimer=null, mode='create', generation=0;
function localName(){try{return JSON.parse(localStorage.getItem(key))?.profile?.name||''}catch{return ''}}
const btn=(text,action,style='lt-button',extra='')=>'<button class="'+style+'" data-live-action="'+action+'" '+extra+'>'+esc(text)+'</button>';
const meter=(n,max)=>'<div class="lt-meter" role="progressbar" aria-label="Submitted quest points" aria-valuemin="0" aria-valuemax="'+max+'" aria-valuenow="'+Math.min(n,max)+'"><span style="width:'+Math.min(100,n/max*100)+'%"></span></div>';
const weekLabel=w=>new Intl.DateTimeFormat('en-IN',{day:'numeric',month:'short',timeZone:'UTC'}).format(new Date(w+'T00:00:00Z'));
async function api(action,body){
 const url='/api/squads'+(action?'/'+action:'');
 const response=await fetch(url,{method:body===undefined?'GET':'POST',credentials:'same-origin',cache:'no-store',headers:body===undefined?{'Accept':'application/json'}:{'Content-Type':'application/json','Accept':'application/json'},body:body===undefined?undefined:JSON.stringify(body),signal:AbortSignal.timeout(20000)});
 const result=await response.json();
 if(!response.ok)throw new Error(result.error||'Please try again.');
 return result;
}
function intro(){
 return '<div class="live-intro"><div class="live-versus"><span>🛡️</span><b>VS</b><span>⚔️</span></div><h3>Real friends. Real quests.</h3><p>Play the same weekly quests together. Complete a challenge, submit proof, and score a point for your squad.</p><div class="live-steps"><span>👥 2–4 players</span><span>🎯 3 quests + mystery</span><span>🏆 Weekly battle</span></div></div>';
}
function signIn(){
 return intro()+'<div class="lt-note">Sign in to share your squad progress across devices. Your personal LifeArc progress remains on this device.</div><a class="lt-button live-link" href="/signin-with-chatgpt?return_to=%2F%3Fsquad%3D1" target="_top">Sign in with ChatGPT</a>';
}
function setup(){
 return intro()+'<div class="lt-tabs"><button data-live-action="create-mode" class="'+(mode==='create'?'selected':'')+'">Create squad</button><button data-live-action="join-mode" class="'+(mode==='join'?'selected':'')+'">Join squad</button></div><form class="lt-form" data-live-form="'+mode+'"><label>Nickname<input name="alias" required minlength="2" maxlength="22" value="'+esc(localName())+'" placeholder="Your player name"></label>'+(mode==='create'?'<label>Squad name<input name="name" required minlength="2" maxlength="30" placeholder="The Underdogs"></label>':'<label>Invite code<input name="code" required maxlength="10" placeholder="10-character code" autocapitalize="characters"></label>')+'<button class="lt-button" type="submit">'+(mode==='create'?'Create my squad':'Join friends')+'</button></form><p class="lt-note">Your nickname and submitted quest points will be visible to your squad. Opponents only see squad names and aggregate points.</p>';
}
function quest(q,s){
 const done=s.done.includes(q.id);
 return '<article class="live-quest"><span class="lt-quest-icon">'+esc(q.icon)+'</span><div><b>'+esc(q.title)+'</b><small>'+q.mins+' min · 1 point</small></div>'+(done?'<span class="live-done">✓ Submitted</span>':btn('Start','quest','lt-button','data-id="'+esc(q.id)+'"'))+'</article>';
}
function battle(s){
 const max=s.battle?.max||s.members.length*4;
 if(s.battle)return '<section class="live-battle"><div class="live-battle-label">WEEKLY BATTLE</div><div class="live-scoreboard"><div><span class="live-emblem">🛡️</span><strong>'+esc(s.name)+'</strong><b>'+s.points+'</b><small>of '+max+'</small>'+meter(s.points,max)+'</div><span class="live-vs">VS</span><div><span class="live-emblem rival">⚔️</span><strong>'+esc(s.battle.name)+'</strong><b>'+s.battle.points+'</b><small>of '+max+'</small>'+meter(s.battle.points,max)+'</div></div><p class="lt-note">'+(s.battle.retired?'Opponent retired. You can still finish your quests.':s.points===s.battle.points?'Neck and neck!':s.points>s.battle.points?'Your squad is ahead!':'Every quest counts. You can catch up!')+' · Submitted, unverified points</p></section>';
 return '<section class="live-battle"><div class="live-battle-label">WEEKLY BATTLE</div><div class="live-versus"><span>🛡️</span><b>VS</b><span>❔</span></div><h3>'+(s.queued?'Looking for an opponent…':s.members.length<2?'Invite a friend to battle':'Ready for a fair matchup?')+'</h3><p>We match squads of the same size. No opponent chat. Rosters lock after matching.</p>'+(s.captain&&s.members.length>=2?btn(s.queued?'Check for opponent':'Find opponent','match')+(s.queued?btn('Cancel search','unqueue','lt-secondary'):''):'')+'</section>';
}
function hub(s){
 return battle(s)+'<section class="lt-banner live-squad"><div class="lt-progress-label"><h3>'+esc(s.name)+'</h3><strong>'+s.members.length+'/4</strong></div><div class="lt-progress-label"><b>'+s.points+' submitted points</b><span>Week of '+weekLabel(data.week)+'</span></div>'+meter(s.points,s.battle?.max||s.members.length*4)+'<div class="live-avatars">'+s.members.map(m=>'<div><span class="lt-avatar">'+esc(m.alias.slice(0,2).toUpperCase())+'</span><strong>'+esc(m.alias)+(m.you?' (you)':'')+'</strong><small>'+m.points+'/4 '+(m.captain?'· Captain':'')+'</small></div>').join('')+Array.from({length:4-s.members.length},()=>'<div><span class="lt-avatar live-empty">+</span><small>Open slot</small></div>').join('')+'</div>'+(s.invite?'<div class="live-invite"><div><small>Share with friends you trust</small><strong>'+esc(s.invite)+'</strong></div>'+btn('Copy','copy','lt-secondary')+'</div>':'')+'</section><div class="lt-heading"><h3>Squad quests</h3><small>'+s.done.length+'/4 submitted</small></div><div class="live-quests">'+s.quests.map(q=>quest(q,s)).join('')+'</div><div class="lt-hidden"><div><h3>✧ Mystery mission</h3><p>'+(s.hiddenUnlocked?'Your surprise quest is unlocked!':'Complete any two squad quests to reveal.')+'</p></div></div>'+(s.hiddenQuest?quest(s.hiddenQuest,s):'')+'<div class="lt-heading"><h3>Squad chat</h3><small>Members only</small></div><div class="live-cheers">'+s.cheers.map(p=>'<button class="lt-secondary" data-live-action="cheer" data-phrase="'+esc(p)+'">'+esc(p)+'</button>').join('')+'</div><div class="lt-feed">'+(s.feed.length?s.feed.map(m=>'<article class="lt-entry"><b>'+esc(m.alias)+(m.mine?' (you)':'')+'</b><p>'+esc(m.phrase)+'</p></article>').join(''):'<p class="lt-note">No messages yet. Give your squad some encouragement.</p>')+'</div><details class="live-details"><summary>Privacy & squad settings</summary><p>Proof images are processed to prevent exact duplicates but not stored or shared. Activity is not verified. Points are separate from personal XP. Leaving deletes your squad proofs and messages, including your contribution.</p>'+btn('Leave squad','leave','lt-secondary')+'</details>';
}
function proofPage(q){
 return '<div class="live-proof"><span class="lt-quest-icon">'+esc(q.icon)+'</span><h3>'+esc(q.title)+'</h3><strong>'+q.mins+' minutes · 1 squad point</strong><p>'+esc(q.description)+'</p><form class="lt-form" data-live-form="proof"><label>Add a photo or screenshot<input name="proof" required type="file" accept="image/*"></label><label class="live-check"><input type="checkbox" required name="honest">This is my own quest proof.</label><p class="lt-note">Choose non-private content. The image is sent for duplicate checking and discarded. Proof is not verified. You can stop early or skip freely.</p><button class="lt-button" type="submit">Submit proof</button></form>'+btn('Back','back','lt-secondary')+'</div>';
}
function render(){
 if(!dialog?.open)return;
 const sc=dialog.querySelector('.lt-content')?.scrollTop||0;
 dialog.innerHTML='<header class="lt-header"><div><small>ONLINE SQUAD PILOT</small><h2>Squad battle</h2><p>Real players · shared weekly quests</p></div><button class="lt-close" data-live-action="close" aria-label="Close squad">×</button></header><div class="lt-content" '+(busy?'aria-busy="true"':'')+'>'+(notice?'<p class="live-notice" role="status">'+esc(notice)+'</p>':'')+(busy?'<p class="lt-note">Loading…</p>':!data?'<p class="lt-note">Couldn’t load online squads.</p>'+btn('Retry','refresh'):!data.signedIn?signIn():proofQuest?proofPage(proofQuest):data.squad?hub(data.squad):setup())+(data?.signedIn&&!proofQuest&&!busy?'<button class="lt-text" data-live-action="refresh">Refresh squad</button>':'')+'</div>';
 dialog.querySelector('.lt-content').scrollTop=sc;
}
async function update(action,body,{quiet=false}={}){
 if(busy)return;
 const g=generation;busy=true;notice='';if(!quiet)render();
 try{const result=await api(action,body);if(action==='join'&&result.squad)analyticsTrack('crew_joined');if(g!==generation)return;data=result;if(action==='proof'){proofQuest=null;notice='Quest submitted! Your squad gained a point.'}if(action==='leave')notice='You left the squad.'}
 catch(e){if(g===generation)notice=e.message||'Connection failed.'}
 finally{if(g===generation){busy=false;render();}}
}
function close(){generation++;busy=false;proofQuest=null;clearInterval(refreshTimer);dialog.close()}
function open(){
 if(dialog.open)return;generation++;data=null;notice='';proofQuest=null;busy=false;mode='create';dialog.showModal();update();
 clearInterval(refreshTimer);
 refreshTimer=setInterval(()=>{if(dialog.open&&!busy&&data?.signedIn&&data?.squad&&!proofQuest)update(undefined,undefined,{quiet:true})},15000);
}
async function jpeg(file){
 if(!file||file.size>8*1024*1024)throw new Error('Choose an image under 8 MB.');
 const url=URL.createObjectURL(file);try{
 const img=new Image();await new Promise((res,rej)=>{img.onload=res;img.onerror=()=>rej(new Error('Image could not be opened.'));img.src=url});
 const scale=Math.min(1,1024/Math.max(img.naturalWidth,img.naturalHeight)),c=document.createElement('canvas');c.width=Math.max(1,Math.round(img.naturalWidth*scale));c.height=Math.max(1,Math.round(img.naturalHeight*scale));const ctx=c.getContext('2d');ctx.fillStyle='#fff';ctx.fillRect(0,0,c.width,c.height);ctx.drawImage(img,0,0,c.width,c.height);return c.toDataURL('image/jpeg',.75).split(',')[1];
 }finally{URL.revokeObjectURL(url)}
}
function mount(){
 dialog=document.createElement('dialog');dialog.id='life-live-dialog';dialog.className='life-live-dialog';dialog.setAttribute('aria-label','Online squad battle');document.body.append(dialog);
 dialog.addEventListener('cancel',ev=>{ev.preventDefault();close()});
 document.addEventListener('click',ev=>{if(ev.target.closest('[data-open-live-squad]'))open()});
 dialog.addEventListener('click',async ev=>{
 const b=ev.target.closest('[data-live-action]');if(!b)return;const act=b.dataset.liveAction;
 if(act==='close'){close();return}if(busy)return;
 if(act==='refresh')update();
 if(act==='create-mode'||act==='join-mode'){mode=act.split('-')[0];render()}
 if(act==='match'||act==='unqueue')update(act,{});
 if(act==='quest'){proofQuest=[...data.squad.quests,data.squad.hiddenQuest].filter(Boolean).find(q=>q.id===b.dataset.id);notice='';render();dialog.querySelector('.lt-content').scrollTop=0}
 if(act==='back'){proofQuest=null;render()}
 if(act==='cheer')update('cheer',{phrase:b.dataset.phrase});
 if(act==='copy'){try{await navigator.clipboard.writeText(data.squad.invite);notice='Invite code copied.';analyticsTrack('crew_invited')}catch{notice='Copy the code manually.'}render()}
 if(act==='leave'&&confirm('Leave this squad? Your shared proof records, memories and personal nook are removed. The home remains for your friends; if nobody remains, the home is deleted.'))update('leave',{});
 });
 dialog.addEventListener('submit',async ev=>{
 const form=ev.target.closest('[data-live-form]');if(!form)return;ev.preventDefault();if(busy)return;
 const f=new FormData(form),action=form.dataset.liveForm;
 if(action==='proof'){
  if(!f.get('honest'))return;const q=proofQuest,week=data.week,g=generation;busy=true;render();
  try{const image=await jpeg(f.get('proof'));if(g!==generation||!dialog.open)return;busy=false;await update('proof',{quest:q.id,week,honest:true,image})}catch(e){if(g===generation){busy=false;notice=e.message;render()}}
 }else{await update(action,{alias:f.get('alias'),name:f.get('name'),code:f.get('code')})}
 });
 // Return directly to squad setup after the user chooses to sign in.
 if(new URL(location.href).searchParams.get('squad')==='1'){
  const resume=()=>{const button=document.querySelector('[data-nav="guild"]');if(button){observer.disconnect();button.click();open();history.replaceState(null,'','/')}};const observer=new MutationObserver(resume);
  observer.observe(document.getElementById('app'),{childList:true,subtree:true});resume();
 }
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',mount,{once:true});else mount();
