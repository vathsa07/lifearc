import {t as tr,errorText} from './copy/index.js';
import {featureEnabled} from './experience.js';
import {LIFE_CATEGORIES,LIFE_VISIBILITY,LIFE_EXPENSES,LIFE_INCOMES,lifeDate,lifeWeek,lifeStreak,lifePlanDefault,lifeMoneyDefault,lifePlanChange,lifeMoneyChange,lifeBudget,lifeINR} from './life-rules.js';
import {LIFE_COPY as C} from './life-copy.js';
import {arcDay} from './arc-rules.js';
import {routineTasks,routineDue,routineClock,routineAlertTime,routineToday,routineScheduled} from './life-rules.js';
import {routineEntry,routinePage,routineForm,routineEditActions,routineCalendar} from './routine-ui.js';
import {playReminderSound} from './phone-reminders.js';
import {openRoutineFocus} from './focus-session.js';
import {assistantMatch} from './assistant-rules.js';
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const KEY="lifearc.arc2.life.";
let kind='week',mode='loading',accountKey='',states={},error='',busy=false,loadSeq=0,modal=null,moneyMonth='',formMode='',formId='';
const today=()=>arcDay();
let routineLastMinute='',routineFresh=0,routineDay='',routinePolling=false,routineSeen=new Set(),foregroundLoad=0,summaryLoading=false;
const google=()=>document.documentElement.dataset.lifearcAuth==='google';
async function verified(r){
 if(!google())return r;
 const uid=document.querySelector('meta[name="lifearc-account"]')?.content;
 const hash=uid?Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode('LifeArc-private|'+uid))),x=>x.toString(16).padStart(2,'0')).join('').slice(0,32):'';
 if(!r.signedIn||!hash||hash!==r.account){clearLifeCache();location.reload();throw Error(tr("progress.account_changed_reopen_your_progress"))}
 return r;
}
export function personalRoutineEntry(){return routineEntry(states.plan?.doc,today())}
// Optional user-approved aggregate only; never include record names, notes or monetary values.
export function coachProgressSummary(){
 const d=states.plan?.doc;
 if(!d||!['account','device'].includes(mode)||Date.now()-routineFresh>360000)return null;
 if(google()){try{if(localStorage.getItem('lifearc.cloudflare.account')!==document.querySelector('meta[name="lifearc-account"]')?.content)return null}catch{return null}}
 const day=today(),routine=routineToday(d,day),habits=Array.isArray(d.habits)?d.habits:[];
 return {routineDone:routine.done,routineTotal:routine.total,habitDone:habits.filter(h=>Array.isArray(h.marks)&&h.marks.includes(day)).length,habitTotal:habits.length};
}
function paintRoutineEntry(){const el=document.querySelector('[data-routine-entry]');if(el)el.outerHTML=personalRoutineEntry()}
function routineAlerts(){
 if(document.visibilityState!=='visible'||!document.querySelector('.shell')||!states.plan||!['account','device'].includes(mode)||Date.now()-routineFresh>360000)return;
 if(google()){try{if(localStorage.getItem('lifearc.cloudflare.account')!==document.querySelector('meta[name="lifearc-account"]')?.content)return}catch{return}}
 const day=routineClock().day,key='lifearc.routine.alerts.'+accountKey+'.'+day;
 let seen=[];try{seen=JSON.parse(sessionStorage.getItem(key)||'[]');if(!Array.isArray(seen))seen=[]}catch{}
 const receipt=task=>task.id+'@'+routineAlertTime(task,day);
 const due=routineDue(states.plan.doc).filter(task=>!seen.includes(receipt(task))&&!routineSeen.has(key+receipt(task)));
 if(!due.length)return;
 for(const task of due){seen.push(receipt(task));routineSeen.add(key+receipt(task))}
 try{sessionStorage.setItem(key,JSON.stringify(seen));for(const k of Object.keys(sessionStorage))if(k.startsWith('lifearc.routine.alerts.')&&!k.endsWith('.'+day))sessionStorage.removeItem(k)}catch{}
 playReminderSound();
 document.dispatchEvent(new CustomEvent('life-toast',{detail:due.length===1?tr('routine.alert',{name:due[0].name}):tr('routine.alertMany',{count:due.length})}));
}
export function startRoutineReminders(){
 if(routinePolling)return;routinePolling=true;
 // Foreground alert fallback; background notification delivery is opt-in.
 const tick=()=>{if(document.visibilityState!=='visible'||!document.querySelector('.shell'))return;if(!routineFresh||(routineTasks(states.plan?.doc).some(t=>t.reminder)&&Date.now()-routineFresh>=300000))refreshLifeSummary();else routineAlerts();if(kind==='routine'&&!modal?.open&&!busy&&document.querySelector('#life-body')){const clock=routineClock();if(routineLastMinute!==clock.time||routineDay!==clock.day){routineLastMinute=clock.time;routineDay=clock.day;paint()}}};
 setInterval(tick,30000);document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible'){routineFresh=0;tick()}});
}
const readGuest=k=>{try{return JSON.parse(localStorage.getItem(KEY+k))||defaultDoc(k)}catch{return defaultDoc(k)}};
const defaultDoc=k=>k==='plan'?lifePlanDefault():lifeMoneyDefault();
const active=()=>kind==='money'?'money':'plan';
const state=k=>states[k]?.doc||defaultDoc(k);
const storeGuest=(k,doc)=>{try{localStorage.setItem(KEY+k,JSON.stringify(doc));return true}catch{return false}};
const button=(label,action,extra='',cls='secondary')=>'<button type="button" class="'+cls+'" data-life="'+action+'" '+extra+'>'+label+'</button>';
const opt=(value,label,selected=false)=>'<option value="'+esc(value)+'" '+(selected?'selected':'')+'>'+esc(label)+'</option>';
const catOptions=()=>LIFE_CATEGORIES.map(x=>opt(x,C.category[x])).join('');
const moneyLabel=month=>new Intl.DateTimeFormat('en-IN',{month:'long',year:'numeric',timeZone:'UTC'}).format(new Date(month+'-01T00:00:00Z'));
export function lifeOnboardField(){return ("<label class=\"field life-first\">"+tr("progress.your_first_habit")+"<select name=\"firstHabit\">")+C.firstHabits.map(([n,c],i)=>opt(String(i),n)).join('')+opt('none',tr("progress.choose_later"))+'</select></label>'}
export function lifeFirstHabit(index,account=false){
 const selected=C.firstHabits[Number(index)];if(index==='none'||!selected)return;
 if(account)return (async()=>{const r=await api('plan');if(!r.signedIn)throw Error(tr("googleAuth.failed"));if(!r.doc.habits.length)await api('plan','habit-add',{name:selected[0],category:selected[1],frequency:'daily',revision:r.revision})})();
 const d=readGuest('plan');if(d.habits.length)return;try{storeGuest('plan',lifePlanChange(d,'habit-add',{name:selected[0],category:selected[1],frequency:'daily'},today()))}catch{}
}
export function lifeEntry(){const d=states.plan?.doc,visible=mode==='account'||mode==='device',h=visible&&d?.habits?.length?d.habits:null,done=h?h.filter(x=>x.marks.includes(today())).length:0;return '<button class="life-entry" data-life-entry data-nav="plan"><span class="life-entry-icon" aria-hidden="true">✓</span><span><strong>'+(h?tr("progress.my_progress")+done+'/'+h.length+tr("progress.habits"):tr("progress.my_progress_2"))+'</strong><small>'+(h?esc(h.find(x=>!x.marks.includes(today()))?.name||tr("progress.all_habits_checked_today")):tr("progress.habits_goals_check_ins_amp_money"))+'</small></span><span class="life-entry-arrow" aria-hidden="true">›</span></button>'}
export function lifeDeviceExport(){return {plan:readGuest('plan'),money:readGuest('money')}}
export function clearLifeCache(){loadSeq++;foregroundLoad=0;accountKey='';states={};mode='loading';error='';routineFresh=0;routineSeen.clear();if(modal?.open)modal.close()}
function adopt(k,r){const key=r.signedIn?'account:'+r.account:'device';if(key!==accountKey){states={};accountKey=key;routineSeen.clear()}mode=r.signedIn?'account':'device';states[k]=r.signedIn?{doc:r.doc,revision:r.revision}:{doc:readGuest(k),revision:0};error='';if(k==='plan'){routineFresh=Date.now();routineDay=today()}}
export async function refreshLifeSummary(){
 if(!document.querySelector('.shell')||busy||modal?.open||foregroundLoad||summaryLoading)return;
 // Never interrupt a money/goal/check-in form or clear its errors just for reminder polling.
 if(document.querySelector('#life-body')&&kind!=='week'&&kind!=='routine'&&mode!=='account'&&mode!=='device')return;
 const n=++loadSeq,revision=states.plan?.revision,previousKey=accountKey,previousDay=routineDay;summaryLoading=true;
 try{const r=await api('plan');if(n!==loadSeq||busy)return;adopt('plan',r);const el=document.querySelector('[data-life-entry]');if(el)el.outerHTML=lifeEntry();paintRoutineEntry();if(kind==='routine'&&(revision!==states.plan?.revision||previousKey!==accountKey||previousDay!==routineDay))paint();routineAlerts()}catch{}finally{summaryLoading=false}
}


async function api(k,action,b){const r=await fetch('/api/life/'+k+(action?'/'+action:''),{method:action?'POST':'GET',headers:action?{'Content-Type':'application/json'}:{'Accept':'application/json'},body:action?JSON.stringify(b):undefined,credentials:'same-origin',cache:'no-store',signal:AbortSignal.timeout(12000)});const d=await r.json();if(!r.ok)throw Error(errorText(d.error)||tr("errors.progress_could_not_save"));return verified(d)}
export async function refreshLife(){
 if(kind==='week')return;
 const seq=++loadSeq,k=active();foregroundLoad=seq;if(!states[k])mode='loading';paint();
 try{const r=await api(k);if(seq!==loadSeq)return;adopt(k,r)}
 catch(ex){if(seq!==loadSeq)return;if(accountKey==='device' && !navigator.onLine){mode='device';states[k]={doc:readGuest(k),revision:0};error=tr("progress.offline_saved_on_this_device")}else{mode='error';error=tr("errors.progress_could_not_load_your_private_progress_try")}}finally{if(foregroundLoad===seq)foregroundLoad=0}
 paint();if(k==='plan'){paintRoutineEntry();routineAlerts()}
}
let weekContent=()=>'';
export function lifeSelect(k){if(k==='week'||Object.hasOwn(C.tabs,k))kind=k}
export const lifeSection=()=>kind;
export function lifePage(week){
 if(typeof week==='function')weekContent=week;
 if(!['week','routine'].includes(kind)&&!featureEnabled(kind==='checkin'?'mood':kind))kind='week';
 return ("<header class=\"life-heading\"><h1>"+tr("progress.my_progress_2")+"<span>.</span></h1><p>"+tr("progress.make_the_little_things_count")+"</p></header><div class=\"life-tabs\" role=\"group\" aria-label=\""+tr("progress.progress_sections")+"\">")+Object.entries({week:tr("pilotFeedback.week"),...C.tabs}).filter(([k])=>k==='week'||k==='routine'||featureEnabled(k==='checkin'?'mood':k)).map(([k,label])=>button(label,'tab','data-value="'+k+'" aria-pressed="'+(kind===k)+'"','life-tab')).join('')+'</div><div id="life-body" aria-live="polite">'+body()+'</div>'
}
function body(){
 if(kind==='week')return weekContent();
 if(mode==='error')return '<section class="life-card"><p role="alert">'+esc(error)+'</p>'+button(tr("progress.retry"),'retry')+'</section>';
 if(mode==='loading'||!states[active()])return ("<section class=\"life-card\"><p role=\"status\">"+tr("progress.loading_your_progress")+"</p></section>");
 const note=error?'<p role="alert" class="life-error">'+esc(error)+'</p>':'';
 const html=kind==='routine'?routinePage(state('plan'),today()):kind==='habits'?habits():kind==='goals'?goals():kind==='checkin'?checkin():money();
 return note+html+'<p class="life-privacy">🔒 '+(mode==='account'?tr("progress.private_account_data_synced"):tr("progress.private_saved_on_this_device"))+(kind==='money'?tr("progress.never_shared"):'')+'</p>'
}
function paint(){
 const root=document.querySelector('#life-body');if(!root)return;
 root.innerHTML=body();document.querySelectorAll('[data-life="tab"]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.value===kind)));
}
function habitProgress(h){
 const s=lifeStreak(h,today()),checked=h.marks.includes(today()),unit=h.frequency==='daily'?'day':'week',first=lifeWeek(today());
 const week=Array.from({length:7},(_,i)=>lifeDate(first,i));
 return '<article class="life-habit"><div class="life-habit-top"><span class="life-cat" data-cat="'+h.category+'">'+C.categoryIcon[h.category]+'</span><div><h3>'+esc(h.name)+'</h3><span class="life-meta">'+C.category[h.category]+' · '+(h.frequency==='daily'?tr("progress.daily"):h.target+tr("progress.days_week"))+'</span></div>'+button(checked?'✓':'○','habit-check','aria-label="'+esc((checked?tr("progress.undo"):tr("progress.check_in"))+h.name)+'" data-id="'+h.id+'" data-value="'+(!checked)+'" aria-pressed="'+checked+'"','life-check '+(checked?'checked':''))+'</div><div class="life-habit-stats"><span><strong>'+s.streak+'</strong> '+unit+(tr("progress.streak")+"</span><span>")+s.best+(tr("progress.best")+"</span>")+(h.frequency==='weekly'?'<span>'+s.count+'/'+h.target+(tr("progress.this_week")+"</span>"):'')+'</div><div class="life-days">'+week.map((d,i)=>'<span class="'+(h.marks.includes(d)?'done':d>today()?'future':'')+'" title="'+d+'"><small>'+['M','T','W','T','F','S','S'][i]+'</small><b>'+ (h.marks.includes(d)?'✓':d>today()?'·':'○')+'</b></span>').join('')+'</div><div class="life-habit-actions">'+(s.canFreeze?button(tr("progress.use_streak_freeze"),'habit-freeze','data-id="'+h.id+'"','life-link'):'')+button(tr("progress.settings"),'habit-settings','data-id="'+h.id+'"','life-link')+button(tr("progress.share_card"),'share-habit','data-id="'+h.id+'" '+(s.streak===0?'disabled':''),'life-link')+'</div></article>'
}
function habits(){
 const d=state('plan'),total=d.habits.length,done=d.habits.filter(h=>h.marks.includes(today())).length;
 const prompt=mode==='account'&&total===0&&readGuest('plan').habits.length?("<section class=\"life-card life-inline\"><div><strong>"+tr("progress.device_habit_found")+"</strong><small>"+tr("progress.bring_its_name_and_schedule_into_this")+"</small></div>")+button(tr("progress.add"),'import-first')+'</section>':'';
 return ("<section class=\"life-hero\"><div><small>"+tr("progress.today_s_habits")+"</small>")+(total?'<h2>'+done+'<span> / '+total+'</span></h2>':("<h2 class=\"life-start-title\">"+tr("progress.start_today")+"</h2>"))+'<p>'+(total?done===total?tr("progress.you_showed_up_for_yourself"):tr("progress.one_small_step_is_enough"):tr("progress.start_with_something_easy"))+'</p></div><div class="life-ring" style="--pct:'+(total?done/total*100:0)+'%"><span>'+ (total?Math.round(done/total*100):0)+("%</span></div></section><div class=\"life-section-head\"><h2>"+tr("progress.my_habits")+"</h2>")+button(tr("progress.habit"),'habit-add','','life-primary')+'</div>'+prompt+(total?d.habits.map(habitProgress).join(''):("<div class=\"life-empty\"><h3>"+tr("progress.start_with_one")+"</h3><p>"+tr("progress.pick_something_that_fits_your_real_life")+"</p><div class=\"life-starters\">")+C.firstHabits.map(([n,c],i)=>button(esc(n),'preset','data-value="'+i+'"','life-chip')).join('')+'</div></div>')+("<section class=\"life-card life-inline\"><div><strong>"+tr("progress.reminders")+"</strong><small>")+(d.reminder.enabled?esc(d.reminder.time)+' · '+d.reminder.frequency:tr("progress.off_you_re_in_control"))+'</small></div>'+button(tr("progress.manage"),'reminder')+'</section>'
}
function goals(){
 const d=state('plan');return ("<div class=\"life-section-head\"><h2>"+tr("progress.my_goals")+"</h2>")+button(tr("progress.goal"),'goal-add','','life-primary')+'</div>'+(d.goals.length?d.goals.map(g=>{const n=g.steps.filter(x=>x.done).length;return '<article class="life-card life-goal"><div class="life-habit-top"><span class="life-cat">'+C.categoryIcon[g.category]+'</span><div><h3>'+esc(g.name)+'</h3><small>'+esc(C.category[g.category])+tr("progress.by")+esc(g.deadline)+'</small></div><b>'+n+'/'+g.steps.length+'</b></div><div class="life-bar"><i style="width:'+n/g.steps.length*100+'%"></i></div>'+g.steps.map((s,i)=>'<label class="life-step"><input type="checkbox" data-life-step data-id="'+g.id+'" data-step="'+i+'" '+(s.done?'checked':'')+'><span>'+esc(s.text)+'</span></label>').join('')+(n===g.steps.length?button(tr("progress.share_milestone"),'share-goal','data-id="'+g.id+'"','life-link'):'')+button(tr("progress.delete_goal"),'goal-remove' ,'data-id="'+g.id+'"','life-link')+'</article>'}).join(''):("<section class=\"life-empty\"><h3>"+tr("progress.a_goal_you_actually_care_about")+"</h3><p>"+tr("progress.give_it_a_deadline_then_break_it")+"</p></section>"))
}
const moodFace={great:"😄",good:"🙂",okay:"😐",low:"😔",rough:"😣"};
function checkin(){
 const d=state('plan'),entry=d.checkins[today()],start=lifeWeek(today()),rows=Array.from({length:7},(_,i)=>d.checkins[lifeDate(start,i)]).filter(Boolean);
 return ("<section class=\"life-card checkin-card\"><h2>"+tr("progress.how_are_you_really")+"</h2><p>"+tr("progress.30_seconds_just_for_you")+"</p><form data-life-form=\"checkin\" class=\"life-form\"><fieldset><legend>"+tr("progress.today_s_mood")+"</legend><div class=\"life-moods\">")+Object.entries(C.moods).map(([k,v])=>'<label><input type="radio" name="mood" value="'+k+'" '+(entry?.mood===k?'checked':'')+' required><span class="mood-option" data-mood="'+k+'"><i aria-hidden="true">'+(moodFace[k]||'😐')+'</i><span>'+esc(v)+'</span></span></label>').join('')+("</div></fieldset><label class=\"field\">"+tr("progress.progress")+"<select name=\"progress\">")+Object.entries(C.progress).map(([k,v])=>opt(k,v,entry?.progress===k)).join('')+("</select></label><label class=\"field\">"+tr("progress.anything_you_want_to_remember_optional")+"<textarea name=\"note\" maxlength=\"180\" rows=\"2\" placeholder=\""+tr("progress.one_sentence_is_enough")+"\">")+esc(entry?.note||'')+'</textarea></label><button class="life-primary" type="submit">'+(entry?tr("progress.update_check_in"):tr("progress.save_check_in"))+("</button></form></section><section class=\"life-card\"><div class=\"life-section-head\"><h2>"+tr("progress.this_week_2")+"</h2><b>")+rows.length+(tr("progress.7_days")+"</b></div><div class=\"life-mood-week\">")+Array.from({length:7},(_,i)=>{const day=lifeDate(start,i),r=d.checkins[day];return '<div><small>'+[tr("progress.mon"),tr("progress.tue"),tr("progress.wed"),tr("progress.thu"),tr("progress.fri"),tr("progress.sat"),tr("progress.sun")][i]+'</small><span title="'+esc(r?C.moods[r.mood]:tr("progress.no_entry"))+'">'+(r?(moodFace[r.mood]||'😐'):'·')+'</span></div>'}).join('')+'</div><p>'+rows.filter(r=>r.progress==='win').length+tr("progress.progress_days")+rows.filter(r=>r.progress==='rest').length+(tr("progress.rest_days")+"</p>")+rows.slice().reverse().map(r=>'<div class="life-journal"><div><strong>'+esc(r.day)+' · '+esc(C.moods[r.mood])+'</strong><small>'+esc(C.progress[r.progress])+(r.note?' · '+esc(r.note):'')+'</small></div>'+button(tr("progress.delete"),'checkin-remove','data-value="'+r.day+'"','life-link')+'</div>').join('')+'</section>'
}
function money(){
 const doc=state('money');if(!moneyMonth)moneyMonth=today().slice(0,7);
 const m=lifeBudget(doc,moneyMonth),status=m.expenses>m.budget?'over':m.expenses===m.budget?'exact':'under',items=doc.transactions.filter(t=>t.day.startsWith(moneyMonth+'-')).sort((a,b)=>b.day.localeCompare(a.day));
 return ("<section class=\"life-money-hero\"><div class=\"life-month\"><button type=\"button\" class=\"life-link\" data-life=\"money-month\" data-value=\"-1\" aria-label=\""+tr("progress.previous_month")+"\">‹</button><strong>")+moneyLabel(moneyMonth)+("</strong><button type=\"button\" class=\"life-link\" data-life=\"money-month\" data-value=\"1\" aria-label=\""+tr("progress.next_month")+"\" ")+(moneyMonth>=today().slice(0,7)?'disabled':'')+(">›</button></div><small>"+tr("progress.spent_this_month")+"</small><h2>")+lifeINR(m.expenses)+("</h2><div class=\"life-money-split\"><div><small>"+tr("progress.income")+"</small><strong>")+lifeINR(m.income)+("</strong></div><div><small>"+tr("progress.net_flow")+"</small><strong>")+lifeINR(m.balance)+'</strong></div></div><div class="life-budget"><div><span>'+ (m.budget?tr("progress.budget")+lifeINR(m.budget):tr("emptyStates.progress_no_budget_set"))+'</span>'+button(m.budget?tr("progress.edit"):tr("progress.set_budget"),'budget','','life-link')+'</div>'+(m.budget?'<div class="life-bar budget-meter" data-budget="'+status+'" role="progressbar" aria-label="'+tr('pilotFeedback.'+status)+'" aria-valuemin="0" aria-valuemax="100" aria-valuenow="'+Math.min(100,Math.round(m.expenses/m.budget*100))+'"><i style="width:'+Math.min(100,m.expenses/m.budget*100)+'%"></i></div><small class="budget-status" data-budget="'+status+'">'+tr('pilotFeedback.'+status)+' · '+lifeINR(Math.abs(m.remaining))+(m.remaining<0?tr("progress.over_budget"):tr("progress.remaining"))+'</small>':'')+("</div></section><div class=\"life-section-head\"><h2>"+tr("progress.spending_breakdown")+"</h2>")+button(tr("progress.entry"),'transaction-add','','life-primary')+'</div><section class="life-card">'+(Object.keys(m.categories).length?Object.entries(m.categories).sort((a,b)=>b[1]-a[1]).map(([c,v])=>'<div class="life-spend-row"><div><span>'+esc(c)+'</span><strong>'+lifeINR(v)+'</strong></div><div class="life-bar"><i style="width:'+v/m.expenses*100+'%"></i></div></div>').join(''):("<p>"+tr("progress.no_expenses_recorded_this_month")+"</p>"))+("</section><div class=\"life-section-head\"><h2>"+tr("progress.entries")+"</h2></div>")+(items.length?items.map(t=>'<article class="life-transaction"><span class="life-cat">'+(t.type==='income'?'↙':'↗')+'</span><div><strong>'+esc(t.category)+'</strong><small>'+t.day+(t.note?' · '+esc(t.note):'')+'</small></div><b class="'+t.type+'">'+(t.type==='income'?'+':'−')+lifeINR(t.paise)+'</b>'+button('×','transaction-remove','data-id="'+t.id+'" aria-label="Delete '+esc(t.category)+tr("progress.entry_2"),'life-link')+'</article>').join(''):("<section class=\"life-empty\">"+tr("progress.add_your_first_expense_or_income_no")+"</section>"))
}
function dialog(title,html){if(!modal){modal=document.createElement('dialog');modal.className='life-dialog';document.body.append(modal);modal.addEventListener('cancel',ev=>{if(busy)ev.preventDefault()})}modal.innerHTML='<div class="life-dialog-head"><h2>'+esc(title)+'</h2>'+button('×','close','aria-label="Close"','iconbtn')+'</div>'+html+'<p class="life-dialog-status" role="status"></p>';if(!modal.open)modal.showModal()}
const form=(action,body,extra='')=>'<form class="life-form" data-life-form="'+action+'" '+extra+'>'+body+("<button type=\"submit\" class=\"life-primary\">"+tr("progress.save")+"</button></form>");
function addHabit(preset){const p=preset?C.firstHabits[Number(preset)]:null;dialog(tr("progress.new_habit"),form('habit-add',("<label class=\"field\">"+tr("progress.habit_name")+"<input name=\"name\" value=\"")+esc(p?.[0]||'')+("\" maxlength=\"55\" placeholder=\""+tr("progress.e_g_10_minute_walk")+"\" required></label><label class=\"field\">"+tr("progress.area")+"<select name=\"category\">")+LIFE_CATEGORIES.map(x=>opt(x,C.category[x],p?.[1]===x)).join('')+("</select></label><label class=\"field\">"+tr("progress.schedule")+"<select name=\"frequency\" data-life-frequency>")+opt('daily',tr("progress.every_day"))+opt('weekly',tr("progress.weekly"))+("</select></label><label class=\"field\" data-life-weekly hidden>"+tr("progress.days_per_week")+"<input type=\"number\" name=\"target\" min=\"1\" max=\"7\" value=\"3\"></label><p class=\"life-meta\">"+tr("progress.private_by_default_no_photo_or_xp")+"</p>")))}
function addGoal(){dialog(tr("progress.new_goal"),form('goal-add',("<label class=\"field\">"+tr("progress.what_do_you_want_to_achieve")+"<input name=\"name\" maxlength=\"80\" placeholder=\""+tr("progress.e_g_finish_a_course")+"\" required></label><label class=\"field\">"+tr("progress.area")+"<select name=\"category\">")+catOptions()+("</select></label><label class=\"field\">"+tr("progress.deadline")+"<input type=\"date\" name=\"deadline\" min=\"")+today()+'" value="'+lifeDate(today(),7)+("\" required></label><label class=\"field\">"+tr("pilotFeedback.goalStep")+"<textarea name=\"steps\" required rows=\"2\" maxlength=\"972\" placeholder=\""+tr("pilotFeedback.goalPlaceholder")+"\"></textarea><small>"+tr("pilotFeedback.goalStepHelp")+"</small></label>")))}
function habitSettings(id){const h=state('plan').habits.find(x=>x.id===id);if(!h)return;dialog(h.name,form('habit-visibility',("<label class=\"field\">"+tr("progress.streak_audience")+"<select name=\"visibility\">")+LIFE_VISIBILITY.map(x=>opt(x,C.visibility[x],h.visibility===x)).join('')+("</select></label><small>"+tr("progress.only_your_habit_name_and_streak_are")+"</small>"),'data-id="'+id+'"')+button(tr("progress.delete_habit"),'habit-remove','data-id="'+id+'"','life-link'))}
function reminder(){const r=state('plan').reminder;dialog(tr("progress.reminder_preferences"),form('reminder','<label class="life-step"><input name="enabled" type="checkbox" '+(r.enabled?'checked':'')+("> <span>"+tr("progress.enable_reminder_preference")+"</span></label><label class=\"field\">"+tr("progress.time_india")+"<input type=\"time\" name=\"time\" value=\"")+r.time+("\" required></label><label class=\"field\">"+tr("progress.frequency")+"<select name=\"frequency\">")+['daily','weekdays','weekly'].map(x=>opt(x,x,r.frequency===x)).join('')+("</select></label><p class=\"life-meta\">"+tr("progress.add_the_repeating_event_to_your_phone")+"</p>"))+(r.enabled?button(tr("progress.download_calendar_reminder"),'reminder-download'):'')+("<small>"+tr("progress.to_stop_imported_alerts_remove_the_event")+"</small>"))}
function downloadReminder(){const r=state('plan').reminder;if(!r.enabled)return;const now=today().replaceAll('-',''),tm=r.time.replace(':','')+'00',rule=r.frequency==='daily'?'FREQ=DAILY':r.frequency==='weekly'?'FREQ=WEEKLY':'FREQ=WEEKLY;BYDAY=MO,TU,WE,TH,FR';const text=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//LifeArc//Reminder//EN','BEGIN:VEVENT','UID:lifearc-personal-reminder@lifearc','DTSTAMP:'+new Date().toISOString().replaceAll('-','').replaceAll(':','').replace(/\.\d{3}/,''),'DTSTART;TZID=Asia/Kolkata:'+now+'T'+tm,'DURATION:PT5M','RRULE:'+rule,'SUMMARY:'+tr('notifications.reminderTitle'),'BEGIN:VALARM','TRIGGER:PT0M','ACTION:DISPLAY','DESCRIPTION:'+tr('notifications.reminderBody'),'END:VALARM','END:VEVENT','END:VCALENDAR'].join('\r\n');const url=URL.createObjectURL(new Blob([text],{type:'text/calendar'})),a=document.createElement('a');a.href=url;a.download="lifearc-reminder.ics";a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)}
function editRoutine(id){
 const task=id?routineTasks(state('plan')).find(t=>t.id===id):null;
 if(id&&!task)return;
 dialog(tr(task?'routine.edit':'routine.addTask'),form(task?'routine-edit':'routine-add',routineForm(task,today()),task?'data-id="'+esc(task.id)+'"':'')+(task?routineEditActions(task):''))
}
function downloadRoutine(id){
 const tasks=routineTasks(state('plan')).filter(t=>!id||t.id===id),calendar=routineCalendar(tasks,Date.now(),{alarmText:tr('routine.calendarAlarm')});
 if(!calendar.includes('BEGIN:VEVENT'))return;
 const url=URL.createObjectURL(new Blob([calendar],{type:'text/calendar;charset=utf-8'})),a=document.createElement('a');
 a.href=url;a.download=id?'lifearc-task.ics':'lifearc-routine.ics';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
 document.dispatchEvent(new CustomEvent('life-toast',{detail:tr('routine.calendarDownloaded')}));
}
function transaction(){dialog(tr("progress.add_entry"),form('transaction-add',("<label class=\"field\">"+tr("progress.type")+"<select name=\"type\" data-life-type>")+opt('expense',tr("progress.expense"))+opt('income',tr("progress.income"))+("</select></label><label class=\"field\">"+tr("progress.amount")+"<input name=\"amount\" inputmode=\"decimal\" placeholder=\"0.00\" required pattern=\"[0-9]{1,9}(\\.[0-9]{1,2})?\"></label><label class=\"field\">"+tr("progress.category")+"<select name=\"category\">")+LIFE_EXPENSES.map(x=>opt(x,x)).join('')+("</select></label><label class=\"field\">"+tr("progress.date")+"<input name=\"day\" type=\"date\" value=\"")+today()+'" max="'+today()+("\" min=\"2000-01-01\" required></label><label class=\"field\">"+tr("progress.note_optional")+"<input name=\"note\" maxlength=\"80\" placeholder=\""+tr("progress.e_g_lunch")+"\"></label>")))}
function budget(){const value=state('money').budgets[moneyMonth]||0;dialog(tr("progress.monthly_budget"),form('budget',("<label class=\"field\">"+tr("progress.budget_for"))+moneyLabel(moneyMonth)+' (₹)<input name="amount" inputmode="decimal" value="'+(value?value/100:'')+("\" placeholder=\""+tr("progress.enter_amount")+"\" pattern=\"[0-9]{1,9}(\\.[0-9]{1,2})?\"></label><small>"+tr("progress.leave_blank_to_clear_the_budget")+"</small>")))}
async function mutate(k,action,b,keep=false){
 if(busy||!states[k])return;const updated=action==='checkin'&&!!states[k].doc.checkins[today()];busy=true;loadSeq++;error='';const dlg=modal?.open?modal:null;if(dlg){dlg.querySelectorAll('button').forEach(x=>x.disabled=true);dlg.querySelector('.life-dialog-status').textContent=tr("progress.saving")}
 try{if(mode==='account'){const next=await api(k,action,{...b,revision:states[k].revision});if('account:'+next.account!==accountKey)throw Error(tr("progress.account_changed_reopen_your_progress"));states[k]={doc:next.doc,revision:next.revision}}else if(mode==='device'){const doc=(k==='plan'?lifePlanChange:lifeMoneyChange)(states[k].doc,action,b,today());if(!storeGuest(k,doc))throw Error(tr("errors.progress_device_storage_unavailable"));states[k]={doc,revision:0}}else throw Error(tr("progress.reconnect_to_save"));
 if(k==='plan'){routineFresh=Date.now();routineDay=today();paintRoutineEntry()}
 if(dlg&&!keep)dlg.close();paint();if(action.startsWith('routine-'))document.dispatchEvent(new CustomEvent('life-toast',{detail:tr(action==='routine-check'?(b.done?'routine.completed':'routine.unchecked'):action==='routine-remove'?'routine.removed':action==='routine-snooze'?'routine.snoozeSaved':'routine.saved')}));if(keep)reminder();if(action==='checkin')document.dispatchEvent(new CustomEvent('life-toast',{detail:tr(updated?'pilotFeedback.checkinUpdated':'pilotFeedback.checkinSaved')}))
 }catch(ex){error=ex.message;if(dlg?.open)dlg.querySelector('.life-dialog-status').textContent=ex.message;else paint()}
 finally{busy=false;if(modal?.open)modal.querySelectorAll('button').forEach(x=>x.disabled=false)}
}
document.addEventListener('submit',ev=>{const f=ev.target,action=f.dataset.lifeForm;if(!action)return;ev.preventDefault();ev.stopPropagation();const fd=new FormData(f),b=Object.fromEntries(fd);if(action==='goal-add')b.steps=String(b.steps).split(/\n/).map(s=>s.trim()).filter(Boolean);if(action==='habit-add')b.target=Number(b.target||1);if(action==='reminder')b.enabled=fd.has('enabled');if(action==='routine-add'||action==='routine-edit')b.reminder=fd.has('reminder'); if(action==='budget')b.month=moneyMonth;if(['habit-check','routine-check','goal-step'].includes(action)){b.done=true;if(action==='goal-step'){const [id,step]=String(b.choice||'').split(':');b.id=id;b.step=Number(step);delete b.choice;}}if(f.dataset.id)b.id=f.dataset.id;mutate(active(),action,b,action==='reminder')});
document.addEventListener('change',ev=>{const x=ev.target;if(x.matches('[data-routine-schedule]'))x.closest('form').querySelector('[data-routine-date]').hidden=x.value!=='once';if(x.matches('[data-life-frequency]'))x.closest('form').querySelector('[data-life-weekly]').hidden=x.value!=='weekly';if(x.matches('[data-life-type]'))x.closest('form').querySelector('[name=category]').innerHTML=(x.value==='income'?LIFE_INCOMES:LIFE_EXPENSES).map(c=>opt(c,c)).join('');if(x.hasAttribute('data-life-step'))mutate('plan','goal-step',{id:x.dataset.id,step:Number(x.dataset.step),done:x.checked})});
document.addEventListener('click',ev=>{const b=ev.target.closest('button[data-life]');if(!b||b.disabled||busy)return;const a=b.dataset.life,id=b.dataset.id,v=b.dataset.value;
 if(a==='tab'){if(v!=='week'&&!C.tabs[v])return;kind=v;error='';loadSeq++;paint();refreshLife()}
 else if(a==='retry')refreshLife();else if(a==='close')modal?.close();
 else if(a==='routine-add')editRoutine();else if(a==='routine-edit')editRoutine(id);
 else if(a==='routine-focus'){const task=routineTasks(state('plan')).find(t=>t.id===id);if(task)openRoutineFocus(task.name)}
 else if(a==='routine-tomorrow'){const task=routineTasks(state('plan')).find(t=>t.id===id);if(task?.schedule==='once'&&!task.marks.includes(today()))mutate('plan','routine-edit',{...task,day:lifeDate(today(),1)})}
 else if(a==='routine-snooze'){const {day,time}=routineClock(),next=routineClock(Date.now()+600000);if(day===next.day&&next.time>time)mutate('plan',a,{id,time:next.time});}
 else if(a==='routine-check')mutate('plan',a,{id,done:v==='true'});
 else if(a==='routine-remove'){if(confirm(tr('routine.confirmDelete')))mutate('plan',a,{id})}
 else if(a==='routine-calendar'||a==='routine-calendar-all')downloadRoutine(id);
 else if(a==='habit-add')addHabit();else if(a==='preset')addHabit(v);else if(a==='goal-add')addGoal();else if(a==='habit-settings')habitSettings(id);else if(a==='reminder')reminder();else if(a==='reminder-download')downloadReminder();else if(a==='transaction-add')transaction();else if(a==='budget')budget();
 else if(a==='habit-check')mutate('plan',a,{id,done:v==='true'});else if(a==='habit-freeze')mutate('plan',a,{id});
 else if(a==='import-first'){const h=readGuest('plan').habits[0];if(h)mutate('plan','habit-add',{name:h.name,category:h.category,frequency:h.frequency,target:h.target})}
 else if(a==='habit-remove'||a==='goal-remove'||a==='transaction-remove'||a==='checkin-remove'){if(confirm(tr("progress.delete_this_private_entry")))mutate(a==='transaction-remove'?'money':'plan',a,a==='checkin-remove'?{day:v}:{id})}
 else if(a==='money-month'){let [y,m]=moneyMonth.split('-').map(Number);const next=new Date(Date.UTC(y,m-1+Number(v),1)).toISOString().slice(0,7);if(next>='2000-01'&&next<=today().slice(0,7)){moneyMonth=next;paint()}}
 else if(a==='share-goal'){const g=state('plan').goals.find(x=>x.id===id);if(g&&g.steps.every(s=>s.done))document.dispatchEvent(new CustomEvent('life-share-habit',{detail:{goal:true}}))}
 else if(a==='share-habit'){const h=state('plan').habits.find(h=>h.id===id);if(h)document.dispatchEvent(new CustomEvent('life-share-habit',{detail:{name:h.name,category:h.category,streak:lifeStreak(h,today()).streak,frequency:h.frequency,visibility:h.visibility}}))}
});


// Arc buddy only opens and pre-fills the normal, reviewable private form.
// It never invokes mutate() or creates a record itself.
export async function lifeAssistantDraft(draft){
 const expected=({expense:'money',income:'money',money:'money',budget:'money',habit:'habits',habits:'habits','habit-check':'habits',goal:'goals',goals:'goals','goal-step':'goals',checkin:'checkin',routine:'routine','routine-add':'routine','routine-check':'routine'})[draft.type];
 if(!expected||kind!==expected)return false;
 await refreshLife();
 if(kind!==expected||!document.querySelector('#life-body')||!['account','device'].includes(mode)||!states[active()])return false;
 if(['habits','goals','money','routine'].includes(draft.type))return true;
 let f;
 if(draft.type==='expense'||draft.type==='income'){
  transaction();f=modal.querySelector('form');
  const type=f.elements.type;type.value=draft.type;type.dispatchEvent(new Event('change',{bubbles:true}));
  if(draft.amount)f.elements.amount.value=draft.amount;
  if([...f.elements.category.options].some(o=>o.value===draft.category))f.elements.category.value=draft.category;
  f.elements.note.value=draft.note||'';
  if(draft.dayOffset===-1)f.elements.day.value=lifeDate(today(),-1);
 }else if(draft.type==='budget'){
  moneyMonth=today().slice(0,7);paint();budget();f=modal.querySelector('form');
  f.elements.amount.value=draft.amount||'';f.elements.amount.required=true;
  f.querySelector('small').textContent=tr('assistant.budgetHelp');
 }else if(draft.type==='routine-add'){
  editRoutine();f=modal.querySelector('form');f.elements.name.value=draft.name||'';
  f.elements.time.value=draft.time||'';
  f.elements.schedule.value=draft.schedule;f.elements.schedule.dispatchEvent(new Event('change',{bubbles:true}));
  f.elements.day.value=lifeDate(today(),draft.dayOffset||0);f.elements.reminder.checked=draft.reminder===true;
 }else if(['habit-check','routine-check','goal-step'].includes(draft.type)){
  const plan=state('plan');
  const items=draft.type==='habit-check'?plan.habits.filter(h=>!h.marks.includes(today())):draft.type==='routine-check'?routineTasks(plan).filter(task=>routineScheduled(task,today())&&!task.marks.includes(today())):plan.goals.flatMap(g=>g.steps.flatMap((step,i)=>step.done?[]:[{id:g.id+':'+i,name:step.text,label:g.name+' · '+step.text}]));
  if(!items.length){document.dispatchEvent(new CustomEvent('life-toast',{detail:tr('assistant.noPending')}));return true}
  const selected=assistantMatch(items,draft.name);
  dialog(tr('assistant.confirmComplete'),form(draft.type,'<label class="field">'+tr('assistant.chooseRecord')+'<select name="'+(draft.type==='goal-step'?'choice':'id')+'" required>'+opt('',tr('assistant.chooseRecord'),!selected)+items.map(item=>opt(item.id,item.label||item.name,item.id===selected)).join('')+'</select></label><p class="life-meta">'+tr('assistant.completionHelp')+'</p>'));
  f=modal.querySelector('form');
 }else if(draft.type==='habit'){
  addHabit();f=modal.querySelector('form');
  f.elements.name.value=draft.name||'';
  if(LIFE_CATEGORIES.includes(draft.category))f.elements.category.value=draft.category;
  f.elements.frequency.value=draft.frequency==='weekly'?'weekly':'daily';
  f.elements.frequency.dispatchEvent(new Event('change',{bubbles:true}));
  if(draft.target)f.elements.target.value=String(draft.target);
 }else if(draft.type==='goal'){
  addGoal();f=modal.querySelector('form');f.elements.name.value=draft.name||'';
  if(LIFE_CATEGORIES.includes(draft.category))f.elements.category.value=draft.category;
  if(Number.isInteger(draft.dayOffset))f.elements.deadline.value=lifeDate(today(),draft.dayOffset);
 }else if(draft.type==='checkin'){
  f=document.querySelector('[data-life-form=checkin]');if(!f)return false;
  if(draft.mood){const radio=[...f.querySelectorAll('[name=mood]')].find(n=>n.value===draft.mood);if(radio)radio.checked=true}
  if(draft.progress)f.elements.progress.value=draft.progress;
  if(draft.note)f.elements.note.value=draft.note;
 }
 return !!f;
}
