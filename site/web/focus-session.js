import {t} from './copy/index.js';
import {icon} from './components/icons.js';
import {ACTIONS,FOCUS_MINUTES,FOCUS_MIN,FOCUS_MAX,validFocusMinutes,actionChoices,createFocus,syncFocus,remainingFocus,pauseFocus,resumeFocus,focusClock} from './focus-rules.js';
import {playReminderSound} from './phone-reminders.js';
const KEY='lifearc.arc2.focus.v1',DURATION_KEY='lifearc.arc2.focus.duration';
const lastMinutes=()=>{try{const n=Number(localStorage.getItem(DURATION_KEY));if(validFocusMinutes(n))return n}catch{}return 10};
const text=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const tr=(key,params)=>t('focusSession.'+key,params);
const label=id=>tr('action_'+id);
const sessionLabel=s=>s.name||label(s.action);
let session=null,dialog=null,ticker=null,persisted=true,config=null;
try{session=JSON.parse(localStorage.getItem(KEY))||null}catch{}
export function configureFocusSession(options){config=options}
function setSession(next){
 session=next;
 try{if(next)localStorage.setItem(KEY,JSON.stringify(next));else localStorage.removeItem(KEY);persisted=true}catch{persisted=false}
}
function state(){
 if(!config)return null;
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
  if(previous==='running'){if(s?.phase==='ready')playReminderSound();refreshCard();if(dialog?.open)paintDialog()}
  return
 }
 const clock=focusClock(remainingFocus(s,Date.now()));
 for(const node of document.querySelectorAll('[data-focus-clock]'))if(node.textContent!==clock)node.textContent=clock;
 const pct=Math.max(0,Math.min(100,100*remainingFocus(s,Date.now())/(s.minutes*60000)));
 for(const ring of document.querySelectorAll('[data-focus-ring]'))ring.setAttribute('stroke-dasharray',pct+' 100');
}
function startTicker(){if(typeof document!=='undefined'&&ticker===null)ticker=setInterval(tick,1000)}
export function focusSessionCard(){
 if(!config)return '';
 const s=state(),suggest=actionChoices(config.focus(),config.day())[0];
 if(s?.phase==='running')startTicker();
 const caption=s?(s.phase==='ready'?tr('timerFinished'):sessionLabel(s)):tr('title');
 const detail=s?(s.phase==='ready'?tr(config.hasWin()?'completedHint':'finishHint'):s.phase==='paused'?tr('paused'):tr('inProgress')):label(suggest)+' · '+tr('minutes',{count:lastMinutes()});
 const clock=s&&s.phase!=='ready'?'<span class="focus-card-clock" data-focus-clock>'+focusClock(remainingFocus(s,Date.now()))+'</span>':'';
 return '<button type="button" class="focus-session-card" data-focus-action="open"><span class="focus-icon">'+icon(s?.phase==='ready'?'Check':'AlarmClock')+'</span><span class="focus-card-copy"><strong>'+text(caption)+'</strong><small>'+text(detail)+'</small></span>'+clock+'<span class="focus-card-cta">'+text(s?tr('open'):tr('start'))+'</span></button>'
}
export function focusDurationView(minutes=10){
 if(!validFocusMinutes(minutes))minutes=10;
 return '<fieldset class="focus-duration-field"><legend>'+text(tr('duration'))+'</legend><div class="focus-durations" role="group" aria-label="'+text(tr('presets'))+'">'+FOCUS_MINUTES.map(n=>'<button type="button" class="focus-preset" data-focus-minutes="'+n+'" aria-pressed="'+(minutes===n)+'">'+text(tr('minutes',{count:n}))+'</button>').join('')+'</div><div class="focus-time-editor"><button type="button" class="secondary focus-step" data-focus-adjust="-5" aria-label="'+text(tr('lessTime'))+'">−</button><label><span>'+text(tr('customMinutes'))+'</span><input name="minutes" type="number" inputmode="numeric" min="'+FOCUS_MIN+'" max="'+FOCUS_MAX+'" step="1" value="'+minutes+'" required></label><button type="button" class="secondary focus-step" data-focus-adjust="5" aria-label="'+text(tr('moreTime'))+'">+</button></div><small>'+text(tr('durationHelp'))+'</small></fieldset>'
}
function chooseView(){
 const actions=actionChoices(config.focus(),config.day());
 return '<p class="muted">'+text(tr('description'))+'</p><form class="focus-form" data-focus-form><fieldset><legend>'+text(tr('chooseAction'))+'</legend><div class="focus-options">'+actions.map((id,i)=>'<label class="focus-option"><input type="radio" name="action" value="'+id+'" '+(i===0?'checked':'')+' required><span class="focus-option-content">'+icon(ACTIONS[id].icon)+'<span>'+text(label(id))+'</span></span></label>').join('')+'</div><label class="field focus-task-name" hidden>'+text(tr('taskName'))+'<input name="taskName" maxlength="60" placeholder="'+text(tr('taskPlaceholder'))+'" disabled></label></fieldset>'+focusDurationView(lastMinutes())+'<button type="submit" class="ui-button ui-primary">'+text(tr('startTimer'))+'</button></form><p class="focus-help">'+icon('ShieldCheck')+'<span>'+text(tr('privateHint'))+'</span></p>'
}
function activeView(s){
 const ready=s.phase==='ready',remaining=remainingFocus(s,Date.now()),pct=Math.max(0,Math.min(100,100*remaining/(s.minutes*60000)));
 const ring='<div class="focus-timer-face"><svg viewBox="0 0 120 120" class="focus-ring" aria-hidden="true"><circle cx="60" cy="60" r="53" class="focus-ring-track"/><circle cx="60" cy="60" r="53" pathLength="100" class="focus-ring-progress" transform="rotate(-90 60 60)" data-focus-ring stroke-dasharray="'+pct+' 100"/></svg><div class="focus-timer-inner">'+icon(ready?'Check':ACTIONS[s.action].icon)+'<output class="focus-countdown" data-focus-clock aria-live="off" aria-label="'+text(tr('timeRemaining'))+'">'+focusClock(remaining)+'</output><small>'+text(tr('minutes',{count:s.minutes}))+'</small></div></div>';
 return '<div class="focus-session-active">'+ring+'<h3>'+text(sessionLabel(s))+'</h3><p class="muted">'+text(ready?tr(config.hasWin()?'completedHint':'finishHint'):tr(s.phase==='paused'?'paused':'inProgress'))+'</p></div><div class="focus-controls">'+(ready?(config.hasWin()?'':control(tr('log'),'log','primary'))+control(tr('chooseAgain'),'discard',config.hasWin()?'primary':'secondary'):control(s.phase==='paused'?tr('resume'):tr('pause'),s.phase==='paused'?'resume':'pause','primary')+control(tr('end'),'discard','secondary'))+'</div><p class="focus-help">'+icon('ShieldCheck')+'<span>'+text(persisted?tr('privateHint'):tr('notSaved'))+'</span></p>'
}
function paintDialog(){
 if(!dialog||!config)return;
 const s=state();dialog.innerHTML='<header class="daily-dialog-header"><h2 id="focus-session-title">'+text(s?tr('title'):tr('startTitle'))+'</h2><button type="button" class="iconbtn" data-focus-action="close" aria-label="'+text(tr('close'))+'">'+icon('X')+'</button></header><div class="daily-dialog-body">'+(s?activeView(s):chooseView())+'</div>';
 if(s?.phase==='running')startTicker()
}
function openDialog(){
 if(!config)return;
 if(!dialog){
  dialog=document.createElement('dialog');dialog.className='daily-dialog focus-dialog ui-sheet';dialog.setAttribute('aria-labelledby','focus-session-title');
  dialog.addEventListener('submit',event=>{
   const form=event.target;if(!form.matches('[data-focus-form]'))return;
   event.preventDefault();event.stopPropagation();
   const fd=new FormData(form),choice=String(fd.get('action')),mins=Number(fd.get('minutes'));
   if(!actionChoices(config.focus(),config.day()).includes(choice)||!validFocusMinutes(mins))return;
   const name=choice==='custom'?String(fd.get('taskName')||'').trim():'';
   try{setSession(createFocus(config.day(),choice,mins,Date.now(),name));try{localStorage.setItem(DURATION_KEY,String(mins))}catch{}}catch{return}
   refreshCard();paintDialog();startTicker()
  });
  const syncDuration=form=>{const n=Number(form.elements.minutes.value);for(const b of form.querySelectorAll('[data-focus-minutes]'))b.setAttribute('aria-pressed',String(validFocusMinutes(n)&&n===Number(b.dataset.focusMinutes)))};
  dialog.addEventListener('click',event=>{
   const b=event.target.closest('[data-focus-minutes],[data-focus-adjust]');if(!b)return;const form=b.closest('form'),input=form?.elements.minutes;if(!input)return;
   const n=b.dataset.focusMinutes?Number(b.dataset.focusMinutes):Math.max(FOCUS_MIN,Math.min(FOCUS_MAX,(validFocusMinutes(Number(input.value))?Number(input.value):lastMinutes())+Number(b.dataset.focusAdjust)));
   input.value=String(n);syncDuration(form)
  });
  dialog.addEventListener('input',event=>{if(event.target.name==='minutes')syncDuration(event.target.form)});
  dialog.addEventListener('change',event=>{if(event.target.name!=='action')return;const name=event.target.form.elements.taskName,custom=event.target.value==='custom';name.disabled=!custom;name.closest('label').hidden=!custom});
  dialog.addEventListener('close',()=>{if(session?.phase!=='running')stopTicker()});
  document.body.append(dialog)
 }
 paintDialog();if(!dialog.open)dialog.showModal()
}
function doAction(action){
 if(!config)return;
 if(action==='open'){openDialog();return}
 if(action==='close'){dialog?.close();return}
 if(action==='log'){if(!config.hasWin()){dialog?.close();config.log()}return}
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

// Pre-fill the adjustable focus form; never discard an active timer.
export function openRoutineFocus(name,minutes){
 openDialog();
 if(state()||!dialog?.open)return;
 const input=dialog.querySelector('[name=action][value=custom]');
 if(input){input.checked=true;input.dispatchEvent(new Event('change',{bubbles:true}));dialog.querySelector('[name=taskName]').value=String(name).slice(0,60)}
 if(validFocusMinutes(minutes)){
  const duration=dialog.querySelector('[name=minutes]');
  if(duration){duration.value=String(minutes);duration.dispatchEvent(new Event('input',{bubbles:true}))}
 }
}
