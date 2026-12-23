import {t as tr} from './copy/index.js';
import {icon} from './components/icons.js';
import {ROUTINE_SCHEDULES,routineToday,routineTasks,routinePart,routineNext,routineClock,routineAlertTime} from './life-rules.js';
import {phoneControls} from './phone-reminders.js';
const e=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const label=k=>tr('routine.'+k);
const tap=(action,html,attrs='',classes='secondary')=>'<button type="button" class="'+classes+'" data-life="'+action+'" '+attrs+'>'+html+'</button>';
const idAttr=task=>'data-id="'+e(task.id)+'"';
const fmtTime=t=>{const [h,m]=t.split(':').map(Number);return (h%12||12)+':'+String(m).padStart(2,'0')+' '+(h<12?'AM':'PM')};
const fmtDate=d=>new Intl.DateTimeFormat('en-IN',{weekday:'short',day:'numeric',month:'short',timeZone:'UTC'}).format(new Date(d+'T00:00:00Z'));
const parts=[['morning','Sun'],['afternoon','Coffee'],['evening','Sun'],['night','Moon']];
function row(task,day,today=true){
 const done=task.marks.includes(day),name=e(task.name),now=routineClock(),due=today&&now.day===day&&!done&&task.reminder&&routineAlertTime(task,day)<=now.time,reminder=task.reminder?'<span class="routine-bell" title="'+e(label('reminderOn'))+'">'+icon('Bell')+'</span>':'';
 return '<article class="routine-task '+(done?'is-done':'')+'"><div class="routine-task-time"><strong>'+fmtTime(task.time)+'</strong>'+reminder+'</div><div class="routine-task-text"><strong>'+name+'</strong><small>'+e(label(task.schedule))+(task.schedule==='once'?' · '+e(fmtDate(task.day)):'')+'</small>'+(task.snooze?.day===day?'<small class="routine-snoozed">'+e(tr('routine.snoozedUntil',{time:fmtTime(task.snooze.time)}))+'</small>':'')+'</div>'+
 (today?tap('routine-check',done?icon('Check'):'<span class="routine-check-ring"></span>',idAttr(task)+' data-value="'+(!done)+'" aria-pressed="'+done+'" aria-label="'+e(tr(done?'routine.undoTask':'routine.completeTask',{name:task.name}))+'"','routine-check'): '')+
 tap('routine-edit',icon('Pencil'),idAttr(task)+' aria-label="'+e(tr('routine.editTask',{name:task.name}))+'"','routine-edit')+
 (today&&!done?'<div class="routine-task-actions">'+tap('routine-focus',icon('AlarmClock')+label('focus'),idAttr(task),'routine-mini')+(due&&now.time<'23:50'?tap('routine-snooze',icon('Bell')+label('snooze'),idAttr(task),'routine-mini'):'')+(task.schedule==='once'?tap('routine-tomorrow',label('tomorrow'),idAttr(task),'routine-mini'):'')+'</div>':'')+'</article>'
}
export function routineEntry(doc,day){
 const s=doc?routineToday(doc,day):null;
 return '<button class="routine-entry" data-action="open-routine" data-routine-entry><span class="routine-entry-icon">'+icon('CalendarDays')+'</span><span><strong>'+label('title')+'</strong><small>'+e(s&&s.total?tr('routine.count',{done:s.done,total:s.total})+(s.tasks.find(t=>!t.marks.includes(day))?' · '+s.tasks.find(t=>!t.marks.includes(day)).name:''):label('entryHelp'))+'</small></span>'+icon('ChevronRight')+'</button>'
}
export function routinePage(doc,day){
 const {tasks,total,done}=routineToday(doc,day),other=routineTasks(doc).filter(t=>!tasks.some(x=>x.id===t.id)).sort((a,b)=>a.time.localeCompare(b.time)),pct=total?Math.round(done/total*100):0,next=tasks.find(t=>!t.marks.includes(day));
 return '<section class="routine-overview life-card"><div class="routine-overview-top"><div><p class="routine-date">'+e(fmtDate(day))+' · '+label('indiaTime')+'</p><h2>'+label('title')+'</h2><p>'+label('pageHelp')+'</p></div><span class="routine-count"><strong>'+done+'/'+total+'</strong><small>'+pct+'% '+label('done')+'</small></span></div><div class="life-bar routine-progress" role="progressbar" aria-label="'+e(label('completion'))+'" aria-valuemin="0" aria-valuemax="100" aria-valuenow="'+pct+'"><i style="width:'+pct+'%"></i></div>'+tap('routine-add',icon('Plus')+label('addTask'),'','life-primary routine-add')+'</section>'+
 (next?'<section class="routine-next life-card"><span class="routine-next-icon">'+icon('AlarmClock')+'</span><div><small>'+label('next')+'</small><h3>'+e(next.name)+'</h3><p>'+fmtTime(next.time)+'</p></div>'+tap('routine-check',icon('Check')+label('markDone'),idAttr(next)+' data-value="true"','secondary')+'</section>':'')+
 (total?parts.map(([part,i])=>{const group=tasks.filter(t=>routinePart(t.time)===part);return group.length?'<section class="routine-period" data-part="'+part+'"><h3>'+icon(i)+label(part)+'</h3><div class="routine-list">'+group.map(t=>row(t,day)).join('')+'</div></section>':''}).join(''):'<section class="life-empty routine-empty">'+icon('CalendarDays')+'<h3>'+label('empty')+'</h3><p>'+label('emptyHelp')+'</p></section>')+
 (other.length?'<details class="life-card routine-other"><summary>'+label('otherTasks')+' ('+other.length+')</summary>'+other.map(t=>row(t,day,false)).join('')+'</details>':'')+
 phoneControls()+
 '<details class="life-card routine-info"><summary>'+label('calendarFallback')+'</summary><p>'+label('reminderHelp')+'</p>'+tap('routine-calendar-all',icon('Download')+label('calendarAll'),routineTasks(doc).some(t=>t.reminder&&routineNext(t))?'':'disabled','secondary routine-calendar')+'<small>'+label('calendarHelp')+'</small></details>'
}
export function routineForm(task,day){
 const time=task?.time||'07:00',schedule=task?.schedule||'daily',date=task?.day&&task.day>=day?task.day:day;
 return '<label class="field">'+label('name')+'<input name="name" required maxlength="80" value="'+e(task?.name||'')+'" placeholder="'+e(label('placeholder'))+'"></label><label class="field">'+label('time')+'<input type="time" name="time" required value="'+time+'"></label><label class="field">'+label('repeat')+'<select name="schedule" data-routine-schedule>'+ROUTINE_SCHEDULES.map(s=>'<option value="'+s+'" '+(s===schedule?'selected':'')+'>'+label(s)+'</option>').join('')+'</select></label><label class="field" data-routine-date '+(schedule==='once'?'':'hidden')+'>'+label('date')+'<input type="date" name="day" min="'+day+'" value="'+date+'"></label><label class="life-step routine-reminder-field"><input type="checkbox" name="reminder" '+((task?task.reminder:true)?'checked':'')+'><span>'+label('reminderOn')+'<small>'+label('reminderToggleHelp')+'</small></span></label>'
}
export function routineEditActions(task){
 return (task.reminder&&routineNext(task)?tap('routine-calendar',icon('Download')+label('calendarOne'),idAttr(task),'secondary routine-calendar'):'')+tap('routine-remove',label('deleteTask'),idAttr(task),'secondary danger routine-delete');
}
// Calendar dates use UTC equivalents of fixed India time, including day changes.
const icsEscape=s=>String(s).replace(/\\/g,'\\\\').replace(/\r?\n/g,'\\n').replace(/;/g,'\\;').replace(/,/g,'\\,');
const stamp=d=>d.toISOString().replace(/[-:]/g,'').replace(/\.\d{3}/,'');
function fold(s){let lines=[],line='',bytes=0;for(const ch of s){const n=new TextEncoder().encode(ch).length;if(bytes+n>75){lines.push(line);line=' ';bytes=1}line+=ch;bytes+=n}return [...lines,line].join('\r\n')}
export function routineCalendar(tasks,now=Date.now(),{alarmText='LifeArc routine reminder'}={}){
 const lines=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//LifeArc//Routine//EN','CALSCALE:GREGORIAN'];
 for(const task of tasks){const next=routineNext(task,now);if(!task.reminder||!next)continue;
  const utc=new Date(Date.parse(next+'T'+task.time+':00+05:30'));
  // recurrence follows the IST day; BYDAY is adjusted for UTC when time is before 05:30.
  const dayNames=['SU','MO','TU','WE','TH','FR','SA'],offset=task.time<'05:30'?-1:0;
  const byDays=(task.schedule==='weekdays'?[1,2,3,4,5]:[0,6]).map(n=>dayNames[(n+offset+7)%7]).join(',');
  const rule=task.schedule==='daily'?'FREQ=DAILY':task.schedule==='once'?'':'FREQ=WEEKLY;BYDAY='+byDays;
  lines.push('BEGIN:VEVENT','UID:'+task.id+'@lifearc-routine','DTSTAMP:'+stamp(new Date(now)),'DTSTART:'+stamp(utc),'DURATION:PT5M','CLASS:PRIVATE','SUMMARY:'+icsEscape(task.name),...(rule?['RRULE:'+rule]:[]),'BEGIN:VALARM','TRIGGER:PT0M','ACTION:DISPLAY','DESCRIPTION:'+icsEscape(alarmText),'END:VALARM','END:VEVENT');
 }
 lines.push('END:VCALENDAR');
 return lines.map(fold).join('\r\n')+'\r\n'
}
