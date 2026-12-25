import {t} from './copy/index.js';
import {icon} from './components/icons.js';
import {guideDefault,guideView,normalizeGuide,setGuideCue,completeGuideStep,GUIDE_CUES,GUIDE_BARRIERS,GUIDE_MINUTES} from './guided-rules.js';
import {openRoutineFocus} from './focus-session.js';
import {arcDay} from './arc-rules.js';
const KEY='lifearc.arc2.guide.v1';
const tr=(key,params)=>t('guide.'+key,params);
const e=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const btn=(label,action,kind='secondary',extra='')=>'<button type="button" class="ui-button ui-'+kind+'" data-guide="'+action+'" '+extra+'>'+e(label)+'</button>';
let config={focus:()=> 'mix',habit:()=>{}},dialog=null,screen='step',barrier='start',speech=null,paintedDay='';
export function configureGuide(options){config=options}
// Do not read or write another Google account's data if a second tab switched accounts.
function pageMatches(){
 if(typeof document==='undefined'||document.documentElement.dataset.lifearcAuth!=='google')return true;
 try{const account=document.querySelector('meta[name="lifearc-account"]')?.content;return !!account&&account===localStorage.getItem('lifearc.cloudflare.account')}catch{return false}
}
function read(){
 if(!pageMatches())return guideDefault();
 try{return normalizeGuide(JSON.parse(localStorage.getItem(KEY)),arcDay())}catch{return guideDefault()}
}
function save(next){
 if(!pageMatches())return false;
 try{localStorage.setItem(KEY,JSON.stringify(next));return true}catch{return false}
}
const view=()=>guideView(read(),arcDay(),config.focus());
export const guideExport=()=>read();
export function clearGuide(){
 stopAudio();if(dialog?.open)dialog.close();
 if(pageMatches())try{localStorage.removeItem(KEY)}catch{}
}
const marks=v=>'<div class="guide-steps" role="progressbar" aria-label="'+e(tr('progress'))+'" aria-valuemin="0" aria-valuemax="7" aria-valuenow="'+v.count+'">'+Array.from({length:7},(_,i)=>'<span class="'+(i<v.count?'done':i===v.count?'current':'')+'">'+(i<v.count?icon('Check'):'')+'</span>').join('')+'</div>';
export function guideCard(){
 const v=view(),done=v.complete||v.doneToday;
 return '<section class="guide-card" data-guide-card><div class="guide-card-top"><span class="guide-symbol">'+icon(done?'Check':'Sprout')+'</span><div><h2>'+e(tr(v.complete?'finishedTitle':'title'))+'</h2><p>'+e(tr(v.complete?'finishedCard':v.doneToday?'doneCard':'cardHelp'))+'</p></div></div>'+marks(v)+'<div class="guide-card-meta"><span>'+e(tr('sessionCount',{count:v.count}))+'</span><span>'+e(tr('privateShort'))+'</span></div><div class="guide-card-actions">'+btn(tr(v.complete?'review':v.doneToday?'reviewToday':'nextStep'),'open','primary')+btn(tr('stuck'),'stuck')+'</div></section>'
}
function refresh(){if(typeof document!=='undefined')for(const el of document.querySelectorAll('[data-guide-card]'))el.outerHTML=guideCard()}
function status(key){const el=dialog?.querySelector('[data-guide-status]');if(el)el.textContent=tr(key)}
function stopAudio(){
 if(speech&&typeof speechSynthesis!=='undefined'){speech=null;speechSynthesis.cancel()}
}
function audioSupported(){return typeof speechSynthesis!=='undefined'&&typeof SpeechSynthesisUtterance!=='undefined'}
function audioButton(){return audioSupported()?btn(tr('listen'),'listen','text'):'<small class="guide-note">'+e(tr('audioUnavailable'))+'</small>'}
function coachText(v){
 return screen==='barrier'?tr('barrier_'+barrier+'_body'):v.complete?tr('completeBody'):v.doneToday?tr('savedBody'):tr('step_'+v.step+'_body')+' '+tr('action_'+v.focus);
}
function listen(){
 if(speech){stopAudio();paint();return}
 if(!audioSupported())return;
 try{
  const u=new SpeechSynthesisUtterance(coachText(view()));u.lang='en-IN';u.rate=.94;
  // Speak authored guidance only, never a user's task, mood, finances or other private data.
  const local=speechSynthesis.getVoices().find(x=>x.localService&&/^en[-_]/i.test(x.lang));
  if(local)u.voice=local;
  speech=u;u.onend=u.onerror=()=>{if(speech===u){speech=null;if(dialog?.open)paint()}};
  speechSynthesis.speak(u);paint();
 }catch{speech=null;status('audioUnavailable')}
}
function journey(v){
 if(v.complete||v.doneToday)return '<div class="guide-message"><span class="guide-symbol">'+icon('Check')+'</span><h3>'+e(tr(v.complete?'finishedTitle':'doneTitle'))+'</h3><p>'+e(coachText(v))+'</p></div>'+marks(v)+'<div class="guide-card-actions">'+audioButton()+btn(tr('finish'),'close','primary')+'</div>'+(v.complete?btn(tr('saveHabit'),'habit'): '');
 const anchor=v.step==='cue'||v.step==='repeat';
 return '<div class="guide-step-label">'+e(tr('stepCount',{number:v.count+1}))+'</div>'+marks(v)+'<div class="guide-message"><h3>'+e(tr('step_'+v.step+'_title'))+'</h3><p>'+e(tr('step_'+v.step+'_body'))+'</p></div><div class="guide-action-box"><span>'+e(tr('yourAction'))+'</span><strong>'+e(tr('action_'+v.focus))+'</strong><small>'+e(tr('minutes',{count:v.minutes}))+'</small></div>'+
 (anchor?'<fieldset class="guide-cues"><legend>'+e(tr('cueTitle'))+'</legend>'+GUIDE_CUES.map(c=>'<button type="button" class="ui-button ui-secondary" data-guide="cue" data-value="'+c+'" aria-pressed="'+(c===v.state.cue)+'">'+e(tr('cue_'+c))+'</button>').join('')+'</fieldset><p class="guide-note">'+e(tr('cueHelp'))+'</p>':'')+
 '<div class="guide-card-actions">'+btn(tr('timer',{count:v.minutes}),'timer','primary')+audioButton()+'</div>'+
 (anchor?btn(tr('saveHabit'),'habit'): '')+
 '<div class="guide-completion">'+btn(tr('didIt'),'complete')+btn(tr('notNow'),'close','text')+'</div><small class="guide-note">'+e(tr('honestHelp'))+'</small>'
}
function rescue(){
 return '<p>'+e(tr('rescueHelp'))+'</p><div class="guide-barriers" role="group" aria-label="'+e(tr('stuck'))+'">'+GUIDE_BARRIERS.map(id=>'<button class="ui-button ui-secondary" type="button" data-guide="barrier" data-value="'+id+'" aria-pressed="'+(barrier===id)+'">'+icon({start:'Footprints',distracted:'Smartphone',overwhelmed:'CheckSquare',tired:'Heart'}[id])+e(tr('barrier_'+id))+'</button>').join('')+'</div><div class="guide-message"><h3>'+e(tr('barrier_'+barrier+'_title'))+'</h3><p>'+e(tr('barrier_'+barrier+'_body'))+'</p></div><div class="guide-card-actions">'+btn(tr('timer',{count:GUIDE_MINUTES[barrier]}),'timer','primary')+audioButton()+'</div>'+btn(tr('rest'),'close','text');
}
function paint(){
 if(!dialog)return;const v=view();paintedDay=arcDay();
 dialog.innerHTML='<header class="daily-dialog-header"><h2 id="guide-title">'+e(tr(screen==='barrier'?'stuck':'title'))+'</h2><button type="button" class="iconbtn" data-guide="close" aria-label="'+e(tr('finish'))+'">'+icon('X')+'</button></header><div class="daily-dialog-body guide-body">'+(screen==='barrier'?rescue():journey(v))+'<p class="guide-note">'+e(tr('privacy'))+'</p><p data-guide-status role="status" class="guide-status"></p></div>';
 if(speech){const b=dialog.querySelector('[data-guide=listen]');if(b)b.textContent=tr('stopAudio')}
}
function open(which){
 if(!pageMatches()){location.reload();return}
 stopAudio();screen=which;barrier='start';
 if(!dialog){dialog=document.createElement('dialog');dialog.className='daily-dialog ui-sheet guide-dialog';dialog.setAttribute('aria-labelledby','guide-title');document.body.append(dialog);dialog.addEventListener('close',stopAudio)}
 paint();if(!dialog.open)dialog.showModal();
}
function close(){stopAudio();if(dialog?.open)dialog.close()}
if(typeof document!=='undefined'){
 document.addEventListener('click',ev=>{
  const b=ev.target.closest('[data-guide]');if(!b)return;
  const action=b.dataset.guide;
  if(action==='open'||action==='stuck'){open(action==='open'?'step':'barrier');return}
  if(!dialog?.open)return;
  if(action==='close'){close();return}
  if(!pageMatches()){close();location.reload();return}
  if(paintedDay!==arcDay()){stopAudio();paint();return}
  const v=view();
  if(action==='listen'){listen();return}
  if(action==='barrier'&&GUIDE_BARRIERS.includes(b.dataset.value)){stopAudio();barrier=b.dataset.value;paint();return}
  if(action==='cue'&&GUIDE_CUES.includes(b.dataset.value)){if(!save(setGuideCue(v.state,arcDay(),b.dataset.value)))status('saveError');else paint();return}
  if(action==='timer'){
   const name=screen==='barrier'?tr('barrier_'+barrier+'_task'):tr('action_'+v.focus);
   const mins=screen==='barrier'?GUIDE_MINUTES[barrier]:v.minutes;
   close();openRoutineFocus(name,mins);return;
  }
  if(action==='complete'&&screen==='step'&&!v.complete&&!v.doneToday){
   if(!save(completeGuideStep(read(),arcDay(),v.focus))){status('saveError');return}
   stopAudio();refresh();paint();status('saved');return;
  }
  if(action==='habit'){
   const name=tr('habitName_'+v.focus,{cue:tr('cue_'+v.state.cue)}).slice(0,55);
   close();config.habit({type:'habit',name,category:v.focus==='mix'?'health':v.focus,frequency:'daily'});
  }
 });
 document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible'){refresh();if(dialog?.open&&!speech)paint()}});
 globalThis.addEventListener?.('storage',ev=>{if(ev.key===KEY)refresh();if(ev.key==='lifearc.cloudflare.account'&&!pageMatches()){close();refresh()}});
}
