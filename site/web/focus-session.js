import {t} from './copy/index.js';
import {icon} from './components/icons.js';
import {ACTIONS,FOCUS_MINUTES,actionChoices,createFocus,syncFocus,remainingFocus,pauseFocus,resumeFocus,focusClock} from './focus-rules.js';
const KEY='lifearc.arc2.focus.v1';
const text=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const tr=(key,params)=>t('focusSession.'+key,params);
const label=id=>tr('action_'+id);
let session=null,dialog=null,ticker=null,persisted=true,config=null;
try{session=JSON.parse(localStorage.getItem(KEY))||null}catch{}
export function configureFocusSession(options){config=options}
function setSession(next){
 session=next;
 try{if(next)localStorage.setItem(KEY,JSON.stringify(next));else localStorage.removeItem(KEY);persisted=true}catch{persisted=false}
}
function state(){
 if(!config)return null;
 if(config.hasWin()){if(session)setSession(null);stopTicker();return null}
 const next=syncFocus(session,config.day(),Date.now());
 if(!next||next.phase!==session?.phase){if(session||next)setSession(next)}
 return next
}
export function clearFocusSession(){setSession(null);stopTicker();if(dialog?.open)dialog.close()}
export function focusSessionExport(){return state()}
const control=(caption,action,kind='secondary')=>'<button type="button" class="ui-button ui-'+kind+'" data-focus-action="'+action+'">'+text(caption)+'</button>';
function stopTicker(){if(ticker!==null){clearInterval(ticker);ticker=null}}
function refreshCard(){config?.change()}
function tick(){
 const previous=session?.phase,s=state();
 if(!s||s.phase!=='running'){
  stopTicker();
  if(previous==='running'){refreshCard();if(dialog?.open)paintDialog()}
  return
 }
 const clock=focusClock(remainingFocus(s,Date.now()));
 for(const node of document.querySelectorAll('[data-focus-clock]'))if(node.textContent!==clock)node.textContent=clock;
}
function startTicker(){if(typeof document!=='undefined'&&ticker===null)ticker=setInterval(tick,1000)}
export function focusSessionCard(){
 if(!config||config.hasWin()){if(session)clearFocusSession();return ''}
 const s=state(),suggest=actionChoices(config.focus(),config.day())[0];
 if(s?.phase==='running')startTicker();
 const caption=s?(s.phase==='ready'?tr('timerFinished'):label(s.action)):tr('title');
 const detail=s?(s.phase==='ready'?tr('finishHint'):s.phase==='paused'?tr('paused'):tr('inProgress')):label(suggest)+' · '+tr('minutes',{count:10});
 const clock=s&&s.phase!=='ready'?'<span class="focus-card-clock" data-focus-clock>'+focusClock(remainingFocus(s,Date.now()))+'</span>':'';
 return '<button type="button" class="focus-session-card" data-focus-action="'+(s?.phase==='ready'?'log':'open')+'"><span class="focus-icon">'+icon(s?.phase==='ready'?'Check':'AlarmClock')+'</span><span class="focus-card-copy"><strong>'+text(caption)+'</strong><small>'+text(detail)+'</small></span>'+clock+'<span class="focus-card-cta">'+text(s?.phase==='ready'?tr('log'):s?tr('open'):tr('start'))+'</span></button>'
}
function chooseView(){
 const actions=actionChoices(config.focus(),config.day());
 return '<p class="muted">'+text(tr('description'))+'</p><form class="focus-form" data-focus-form><fieldset><legend>'+text(tr('chooseAction'))+'</legend><div class="focus-options">'+actions.map((id,i)=>'<label class="focus-option"><input type="radio" name="action" value="'+id+'" '+(i===0?'checked':'')+' required><span class="focus-option-content">'+icon(ACTIONS[id].icon)+'<span>'+text(label(id))+'</span></span></label>').join('')+'</div></fieldset><fieldset><legend>'+text(tr('duration'))+'</legend><div class="focus-durations">'+FOCUS_MINUTES.map((n,i)=>'<label><input type="radio" name="minutes" value="'+n+'" '+(i===0?'checked':'')+' required><span>'+text(tr('minutes',{count:n}))+'</span></label>').join('')+'</div></fieldset><button type="submit" class="ui-button ui-primary">'+text(tr('startTimer'))+'</button></form><p class="focus-help">'+icon('ShieldCheck')+'<span>'+text(tr('privateHint'))+'</span></p>'
}
function activeView(s){
 const ready=s.phase==='ready';
 return '<div class="focus-session-active"><div class="focus-icon focus-icon-large">'+icon(ready?'Check':ACTIONS[s.action].icon)+'</div><h3>'+text(label(s.action))+'</h3>'+(ready?'<p>'+text(tr('finishHint'))+'</p>':'<p class="muted">'+text(s.phase==='paused'?tr('paused'):tr('inProgress'))+'</p><output class="focus-countdown" data-focus-clock aria-live="off" aria-label="'+text(tr('timeRemaining'))+'">'+focusClock(remainingFocus(s,Date.now()))+'</output>')+'</div><div class="focus-controls">'+(ready?control(tr('log'),'log','primary')+control(tr('chooseAgain'),'discard','secondary'):control(s.phase==='paused'?tr('resume'):tr('pause'),s.phase==='paused'?'resume':'pause','primary')+control(tr('end'),'discard','secondary'))+'</div><p class="focus-help">'+icon('ShieldCheck')+'<span>'+text(persisted?tr('privateHint'):tr('notSaved'))+'</span></p>'
}
function paintDialog(){
 if(!dialog||!config)return;
 if(config.hasWin()){dialog.close();return}
 const s=state();dialog.innerHTML='<header class="daily-dialog-header"><h2 id="focus-session-title">'+text(s?tr('title'):tr('startTitle'))+'</h2><button type="button" class="iconbtn" data-focus-action="close" aria-label="'+text(tr('close'))+'">'+icon('X')+'</button></header><div class="daily-dialog-body">'+(s?activeView(s):chooseView())+'</div>';
 if(s?.phase==='running')startTicker()
}
function openDialog(){
 if(!config||config.hasWin())return;
 if(!dialog){
  dialog=document.createElement('dialog');dialog.className='daily-dialog focus-dialog ui-sheet';dialog.setAttribute('aria-labelledby','focus-session-title');
  dialog.addEventListener('submit',event=>{
   const form=event.target;if(!form.matches('[data-focus-form]'))return;
   event.preventDefault();event.stopPropagation();
   if(config.hasWin())return;
   const fd=new FormData(form),choice=String(fd.get('action')),mins=Number(fd.get('minutes'));
   if(!actionChoices(config.focus(),config.day()).includes(choice)||!FOCUS_MINUTES.includes(mins))return;
   setSession(createFocus(config.day(),choice,mins,Date.now()));refreshCard();paintDialog();startTicker()
  });
  dialog.addEventListener('close',()=>{if(session?.phase!=='running')stopTicker()});
  document.body.append(dialog)
 }
 paintDialog();if(!dialog.open)dialog.showModal()
}
function doAction(action){
 if(!config)return;
 if(action==='open'){openDialog();return}
 if(action==='close'){dialog?.close();return}
 if(action==='log'){dialog?.close();config.log();return}
 const current=state(),day=config.day(),now=Date.now();
 if(action==='discard'){setSession(null);stopTicker()}
 else if(action==='pause'&&current){setSession(pauseFocus(current,day,now));stopTicker()}
 else if(action==='resume'&&current){setSession(resumeFocus(current,day,now));startTicker()}
 else return;
 refreshCard();if(dialog?.open)paintDialog()
}
if(typeof document!=='undefined'){
 document.addEventListener('click',event=>{
  const target=event.target.closest('[data-focus-action]');if(!target)return;
  event.preventDefault();doAction(target.dataset.focusAction)
 });
 document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible'&&session?.phase==='running')tick()})
}
