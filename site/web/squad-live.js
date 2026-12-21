import {t as tr,catalogText,errorText} from './copy/index.js';
import {analyticsTrack} from './analytics.js';
// Live squads run independently of the device-local personal journey.
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const key="lifearc.v1";
let dialog, data=null, busy=false, notice='', proofQuest=null, refreshTimer=null, mode='create', generation=0;
function localName(){try{return JSON.parse(localStorage.getItem(key))?.profile?.name||''}catch{return ''}}
const btn=(text,action,style='lt-button',extra='')=>'<button class="'+style+'" data-live-action="'+action+'" '+extra+'>'+esc(text)+'</button>';
const meter=(n,max)=>'<div class="lt-meter" role="progressbar" aria-label=tr("crewChallenge.submittedPoints") aria-valuemin="0" aria-valuemax="'+max+'" aria-valuenow="'+Math.min(n,max)+'"><span style="width:'+Math.min(100,n/max*100)+'%"></span></div>';
const weekLabel=w=>new Intl.DateTimeFormat('en-IN',{day:'numeric',month:'short',timeZone:'UTC'}).format(new Date(w+'T00:00:00Z'));
async function api(action,body){
 const url='/api/squads'+(action?'/'+action:'');
 const response=await fetch(url,{method:body===undefined?'GET':'POST',credentials:'same-origin',cache:'no-store',headers:body===undefined?{'Accept':'application/json'}:{'Content-Type':'application/json','Accept':'application/json'},body:body===undefined?undefined:JSON.stringify(body),signal:AbortSignal.timeout(20000)});
 const result=await response.json();
 if(!response.ok)throw new Error(errorText(result.error)||tr("crewChallenge.please_try_again"));
 return result;
}
function intro(){
 return ("<div class=\"live-intro\"><div class=\"live-versus\"><span>🛡️</span><b>"+tr("crewChallenge.vs")+"</b><span>⚔️</span></div><h3>"+tr("crewChallenge.real_friends_real_quests")+"</h3><p>"+tr("crewChallenge.play_the_same_weekly_quests_together_complete")+"</p><div class=\"live-steps\"><span>"+tr("crewChallenge.2_4_players")+"</span><span>"+tr("crewChallenge.3_quests_mystery")+"</span><span>"+tr("crewChallenge.weekly_battle")+"</span></div></div>");
}
function signIn(){
 return intro()+("<div class=\"lt-note\">"+tr("crewChallenge.sign_in_to_share_your_squad_progress")+"</div><a class=\"lt-button live-link\" href=\"/signin-with-chatgpt?return_to=%2F%3Fsquad%3D1\" target=\"_top\">"+tr("crewChallenge.sign_in_with_chatgpt")+"</a>");
}
function setup(){
 return intro()+'<div class="lt-tabs"><button data-live-action="create-mode" class="'+(mode==='create'?'selected':'')+("\">"+tr("crewChallenge.create_squad")+"</button><button data-live-action=\"join-mode\" class=\"")+(mode==='join'?'selected':'')+("\">"+tr("crewChallenge.join_squad")+"</button></div><form class=\"lt-form\" data-live-form=\"")+mode+("\"><label>"+tr("crewChallenge.nickname")+"<input name=\"alias\" required minlength=\"2\" maxlength=\"22\" value=\"")+esc(localName())+("\" placeholder=\""+tr("crewChallenge.your_player_name")+"\"></label>")+(mode==='create'?("<label>"+tr("crewChallenge.squad_name")+"<input name=\"name\" required minlength=\"2\" maxlength=\"30\" placeholder=\""+tr("crewChallenge.the_underdogs")+"\"></label>"):("<label>"+tr("crewChallenge.invite_code")+"<input name=\"code\" required maxlength=\"10\" placeholder=\""+tr("crewChallenge.10_character_code")+"\" autocapitalize=\"characters\"></label>"))+'<button class="lt-button" type="submit">'+(mode==='create'?tr("crewChallenge.create_my_squad"):tr("crewChallenge.join_friends"))+("</button></form><p class=\"lt-note\">"+tr("crewChallenge.your_nickname_and_submitted_quest_points_will")+"</p>");
}
function quest(q,s){
 const done=s.done.includes(q.id);
 return '<article class="live-quest"><span class="lt-quest-icon">'+esc(q.icon)+'</span><div><b>'+esc(catalogText(q.title))+'</b><small>'+q.mins+(tr("crewChallenge.min_1_point")+"</small></div>")+(done?("<span class=\"live-done\">"+tr("crewChallenge.submitted")+"</span>"):btn(tr("crewChallenge.start"),'quest','lt-button','data-id="'+esc(q.id)+'"'))+'</article>';
}
function battle(s){
 const max=s.battle?.max||s.members.length*4;
 if(s.battle)return ("<section class=\"live-battle\"><div class=\"live-battle-label\">"+tr("crewChallenge.weekly_battle")+"</div><div class=\"live-scoreboard\"><div><span class=\"live-emblem\">🛡️</span><strong>")+esc(s.name)+'</strong><b>'+s.points+("</b><small>"+tr("crewChallenge.of"))+max+'</small>'+meter(s.points,max)+("</div><span class=\"live-vs\">"+tr("crewChallenge.vs")+"</span><div><span class=\"live-emblem rival\">⚔️</span><strong>")+esc(s.battle.name)+'</strong><b>'+s.battle.points+("</b><small>"+tr("crewChallenge.of"))+max+'</small>'+meter(s.battle.points,max)+'</div></div><p class="lt-note">'+(s.battle.retired?tr("crewChallenge.opponent_retired_you_can_still_finish_your"):s.points===s.battle.points?tr("crewChallenge.neck_and_neck"):s.points>s.battle.points?tr("crewChallenge.your_squad_is_ahead"):tr("crewChallenge.every_quest_counts_you_can_catch_up"))+(tr("crewChallenge.submitted_unverified_points")+"</p></section>");
 return ("<section class=\"live-battle\"><div class=\"live-battle-label\">"+tr("crewChallenge.weekly_battle")+"</div><div class=\"live-versus\"><span>🛡️</span><b>"+tr("crewChallenge.vs")+"</b><span>❔</span></div><h3>")+(s.queued?tr("crewChallenge.looking_for_an_opponent"):s.members.length<2?tr("crewChallenge.invite_a_friend_to_battle"):tr("crewChallenge.ready_for_a_fair_matchup"))+("</h3><p>"+tr("crewChallenge.we_match_squads_of_the_same_size")+"</p>")+(s.captain&&s.members.length>=2?btn(s.queued?tr("crewChallenge.check_for_opponent"):tr("crewChallenge.find_opponent"),'match')+(s.queued?btn(tr("crewChallenge.cancel_search"),'unqueue','lt-secondary'):''):'')+'</section>';
}
function hub(s){
 return battle(s)+'<section class="lt-banner live-squad"><div class="lt-progress-label"><h3>'+esc(s.name)+'</h3><strong>'+s.members.length+'/4</strong></div><div class="lt-progress-label"><b>'+s.points+(tr("crewChallenge.submitted_points")+"</b><span>"+tr("crewChallenge.week_of"))+weekLabel(data.week)+'</span></div>'+meter(s.points,s.battle?.max||s.members.length*4)+'<div class="live-avatars">'+s.members.map(m=>'<div><span class="lt-avatar">'+esc(m.alias.slice(0,2).toUpperCase())+'</span><strong>'+esc(m.alias)+(m.you?tr("crewChallenge.you"):'')+'</strong><small>'+m.points+'/4 '+(m.captain?tr("crewChallenge.captain"):'')+'</small></div>').join('')+Array.from({length:4-s.members.length},()=>("<div><span class=\"lt-avatar live-empty\">+</span><small>"+tr("crewChallenge.open_slot")+"</small></div>")).join('')+'</div>'+(s.invite?("<div class=\"live-invite\"><div><small>"+tr("crewChallenge.share_with_friends_you_trust")+"</small><strong>")+esc(s.invite)+'</strong></div>'+btn(tr("crewChallenge.copy"),'copy','lt-secondary')+'</div>':'')+("</section><div class=\"lt-heading\"><h3>"+tr("crewChallenge.squad_quests")+"</h3><small>")+s.done.length+(tr("crewChallenge.4_submitted")+"</small></div><div class=\"live-quests\">")+s.quests.map(q=>quest(q,s)).join('')+("</div><div class=\"lt-hidden\"><div><h3>"+tr("crewChallenge.mystery_mission")+"</h3><p>")+(s.hiddenUnlocked?tr("crewChallenge.your_surprise_quest_is_unlocked"):tr("crewChallenge.complete_any_two_squad_quests_to_reveal"))+'</p></div></div>'+(s.hiddenQuest?quest(s.hiddenQuest,s):'')+("<div class=\"lt-heading\"><h3>"+tr("crewChallenge.squad_chat")+"</h3><small>"+tr("crewChallenge.members_only")+"</small></div><div class=\"live-cheers\">")+s.cheers.map(p=>'<button class="lt-secondary" data-live-action="cheer" data-phrase="'+esc(p)+'">'+esc(catalogText(p))+'</button>').join('')+'</div><div class="lt-feed">'+(s.feed.length?s.feed.map(m=>'<article class="lt-entry"><b>'+esc(m.alias)+(m.mine?tr("crewChallenge.you"):'')+'</b><p>'+esc(m.phrase)+'</p></article>').join(''):("<p class=\"lt-note\">"+tr("emptyStates.crewChallenge_no_messages_yet_give_your_squad_some")+"</p>"))+("</div><details class=\"live-details\"><summary>"+tr("crewChallenge.privacy_squad_settings")+"</summary><p>"+tr("crewChallenge.proof_images_are_processed_to_prevent_exact")+"</p>")+btn(tr("crewChallenge.leave_squad"),'leave','lt-secondary')+'</details>';
}
function proofPage(q){
 return '<div class="live-proof"><span class="lt-quest-icon">'+esc(q.icon)+'</span><h3>'+esc(catalogText(q.title))+'</h3><strong>'+q.mins+(tr("crewChallenge.minutes_1_squad_point")+"</strong><p>")+esc(catalogText(q.description))+("</p><form class=\"lt-form\" data-live-form=\"proof\"><label>"+tr("crewChallenge.add_a_photo_or_screenshot")+"<input name=\"proof\" required type=\"file\" accept=\"image/*\"></label><label class=\"live-check\"><input type=\"checkbox\" required name=\"honest\">"+tr("crewChallenge.this_is_my_own_quest_proof")+"</label><p class=\"lt-note\">"+tr("crewChallenge.choose_non_private_content_the_image_is")+"</p><button class=\"lt-button\" type=\"submit\">"+tr("crewChallenge.submit_proof")+"</button></form>")+btn(tr("crewChallenge.back"),'back','lt-secondary')+'</div>';
}
function render(){
 if(!dialog?.open)return;
 const sc=dialog.querySelector('.lt-content')?.scrollTop||0;
 dialog.innerHTML=("<header class=\"lt-header\"><div><small>"+tr("crewChallenge.online_squad_pilot")+"</small><h2>"+tr("crewChallenge.squad_battle")+"</h2><p>"+tr("crewChallenge.real_players_shared_weekly_quests")+"</p></div><button class=\"lt-close\" data-live-action=\"close\" aria-label=\""+tr("crewChallenge.close_squad")+"\">×</button></header><div class=\"lt-content\" ")+(busy?'aria-busy="true"':'')+'>'+(notice?'<p class="live-notice" role="status">'+esc(notice)+'</p>':'')+(busy?("<p class=\"lt-note\">"+tr("crewChallenge.loading")+"</p>"):!data?("<p class=\"lt-note\">"+tr("errors.crewChallenge_couldn_t_load_online_squads")+"</p>")+btn(tr("crewChallenge.retry"),'refresh'):!data.signedIn?signIn():proofQuest?proofPage(proofQuest):data.squad?hub(data.squad):setup())+(data?.signedIn&&!proofQuest&&!busy?("<button class=\"lt-text\" data-live-action=\"refresh\">"+tr("crewChallenge.refresh_squad")+"</button>"):'')+'</div>';
 dialog.querySelector('.lt-content').scrollTop=sc;
}
async function update(action,body,{quiet=false}={}){
 if(busy)return;
 const g=generation;busy=true;notice='';if(!quiet)render();
 try{const result=await api(action,body);if(action==='join'&&result.squad)analyticsTrack('crew_joined');if(g!==generation)return;data=result;if(action==='proof'){proofQuest=null;notice=tr("crewChallenge.quest_submitted_your_squad_gained_a_point")}if(action==='leave')notice=tr("crewChallenge.you_left_the_squad")}
 catch(e){if(g===generation)notice=errorText(e.message)||tr("crewChallenge.connection_failed")}
 finally{if(g===generation){busy=false;render();}}
}
function close(){generation++;busy=false;proofQuest=null;clearInterval(refreshTimer);dialog.close()}
function open(){
 if(dialog.open)return;generation++;data=null;notice='';proofQuest=null;busy=false;mode='create';dialog.showModal();update();
 clearInterval(refreshTimer);
 refreshTimer=setInterval(()=>{if(dialog.open&&!busy&&data?.signedIn&&data?.squad&&!proofQuest)update(undefined,undefined,{quiet:true})},15000);
}
async function jpeg(file){
 if(!file||file.size>8*1024*1024)throw new Error(tr("crewChallenge.choose_an_image_under_8_mb"));
 const url=URL.createObjectURL(file);try{
 const img=new Image();await new Promise((res,rej)=>{img.onload=res;img.onerror=()=>rej(new Error(tr("errors.crewChallenge_image_could_not_be_opened")));img.src=url});
 const scale=Math.min(1,1024/Math.max(img.naturalWidth,img.naturalHeight)),c=document.createElement('canvas');c.width=Math.max(1,Math.round(img.naturalWidth*scale));c.height=Math.max(1,Math.round(img.naturalHeight*scale));const ctx=c.getContext('2d');ctx.fillStyle='#fff';ctx.fillRect(0,0,c.width,c.height);ctx.drawImage(img,0,0,c.width,c.height);return c.toDataURL('image/jpeg',.75).split(',')[1];
 }finally{URL.revokeObjectURL(url)}
}
function mount(){
 dialog=document.createElement('dialog');dialog.id='life-live-dialog';dialog.className='life-live-dialog';dialog.setAttribute('aria-label',tr("crewChallenge.online_squad_battle"));document.body.append(dialog);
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
 if(act==='copy'){try{await navigator.clipboard.writeText(data.squad.invite);notice=tr("crewChallenge.invite_code_copied");analyticsTrack('crew_invited')}catch{notice=tr("crewChallenge.copy_the_code_manually")}render()}
 if(act==='leave'&&confirm(tr("crewChallenge.leave_this_squad_your_shared_proof_records")))update('leave',{});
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
