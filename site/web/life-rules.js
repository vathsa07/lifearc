// Pure shared rules: guest and server use these exact calculations and validation.
export const LIFE_CATEGORIES=['health','career','relationships','money'];
export const LIFE_VISIBILITY=['only me','buddies','group','public'];
export const LIFE_HABIT_LIMIT=24;
export const lifeDate=(d,offset=0)=>{const t=new Date(d+'T00:00:00Z');t.setUTCDate(t.getUTCDate()+offset);return t.toISOString().slice(0,10)};
export const lifeWeek=d=>lifeDate(d,-((new Date(d+'T00:00:00Z').getUTCDay()+6)%7));
export const lifeValidDate=d=>typeof d==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(d)&&Number.isFinite(Date.parse(d+'T00:00:00Z'))&&new Date(d+'T00:00:00Z').toISOString().slice(0,10)===d;
export const lifeText=(x,max)=>typeof x==='string'&&x.trim().length>0&&x.trim().length<=max&&!/[\u0000-\u001f\u007f]/.test(x);
export const lifeId=x=>typeof x==='string'&&/^[a-f0-9]{32}$/.test(x);
export const lifeNewId=()=>crypto.randomUUID().replaceAll('-','');
export const lifePlanDefault=()=>({habits:[],goals:[],checkins:{},routine:[],reminder:{enabled:false,time:'20:30',frequency:'daily'},ageConfirmed:false});
export const lifeMoneyDefault=()=>({transactions:[],budgets:{}});
const lifeFail=m=>{throw Error(m)};
export const lifePeriod=(d,f)=>f==='weekly'?lifeWeek(d):d;
export function lifeStreak(h,today){
 const step=h.frequency==='weekly'?7:1,cur=lifePeriod(today,h.frequency),first=lifePeriod(h.created,h.frequency),marks=new Set(h.marks||[]),freezes=new Set(h.freezes||[]);
 const get=p=>{let count=0;for(let i=0;i<step;i++)if(marks.has(lifeDate(p,i)))count++;return {count,complete:count>=h.target,frozen:freezes.has(p)}};
 let start=cur,current=get(cur);if(!current.complete&&!current.frozen)start=lifeDate(cur,-step);
 let streak=0;for(let d=start;d>=first&&streak<4000;d=lifeDate(d,-step)){const p=get(d);if(!p.complete&&!p.frozen)break;streak++}
 let best=0,run=0;for(let d=first>=lifeDate(today,-3650)?first:lifePeriod(lifeDate(today,-3650),h.frequency);d<=cur;d=lifeDate(d,step)){const p=get(d);run=p.complete||p.frozen?run+1:0;best=Math.max(best,run)}
 const prev=lifeDate(cur,-step),prior=get(prev),freezeUsed=(h.freezes||[]).some(f=>f.slice(0,7)===prev.slice(0,7));
 return {streak,best:Math.max(best,streak),count:current.count,complete:current.complete,canFreeze:prev>=first&&!prior.complete&&!prior.frozen&&!freezeUsed&&get(lifeDate(prev,-step)).complete,period:cur,previous:prev}
}
export function lifePlanChange(doc,action,b,today,id=lifeNewId()){
 const d=structuredClone(doc),habit=()=>{const h=d.habits.find(h=>h.id===b.id);if(!h)lifeFail('Habit not found.');return h},goal=()=>{const g=d.goals.find(g=>g.id===b.id);if(!g)lifeFail('Goal not found.');return g};
 if(action.startsWith('routine-')){
  d.routine=Array.isArray(d.routine)?d.routine:[];
  const task=d.routine.find(x=>x.id===b.id);
  if(action==='routine-add'||action==='routine-edit'){
   if(action==='routine-add'&&d.routine.length>=40)lifeFail('Keep up to 40 routine tasks.');
   if(action==='routine-edit'&&!task)lifeFail('Routine task not found.');
   if(!lifeText(b.name,80)||!routineValidTime(b.time)||!ROUTINE_SCHEDULES.includes(b.schedule)||typeof b.reminder!=='boolean')lifeFail('Enter a task, time and repeat schedule.');
   if(b.schedule==='once'&&(!lifeValidDate(b.day)||b.day<today||b.day>lifeDate(today,365)))lifeFail('Choose a date within the next year.');
   const fields={name:b.name.trim(),time:b.time,schedule:b.schedule,day:b.schedule==='once'?b.day:null,reminder:b.reminder};
   if(task&&action==='routine-edit'){Object.assign(task,fields);delete task.snooze;}
   else d.routine.push({id,...fields,created:today,marks:[]});
  }else if(action==='routine-check'){
   if(!task||!routineScheduled(task,today)||typeof b.done!=='boolean')lifeFail('Choose a task scheduled for today.');
   // Keep up to one year of completion dates per task, within the existing document limit.
   if(b.done){delete task.snooze;if(!task.marks.includes(today))task.marks=[...task.marks,today].sort().slice(-366)}
   else task.marks=task.marks.filter(x=>x!==today);
  }else if(action==='routine-snooze'){
   if(!task||!task.reminder||!routineScheduled(task,today)||task.marks.includes(today)||!routineValidTime(b.time)||b.time<=task.time)lifeFail('Choose a later reminder today.');
   task.snooze={day:today,time:b.time};
  }else if(action==='routine-remove'){
   if(!task)lifeFail('Routine task not found.');
   d.routine=d.routine.filter(x=>x.id!==task.id);
  }else lifeFail('Unknown action.');
 }else if(action==='habit-add'){
  if(d.habits.length>=LIFE_HABIT_LIMIT)lifeFail('Keep up to 24 active habits.');
  if(!lifeText(b.name,55)||!LIFE_CATEGORIES.includes(b.category)||!['daily','weekly'].includes(b.frequency))lifeFail('Choose a habit, category and schedule.');
  const target=b.frequency==='daily'?1:Number(b.target);if(!Number.isInteger(target)||target<1||target>7)lifeFail('Choose 1–7 days a week.');
  d.habits.push({id,name:b.name.trim(),category:b.category,frequency:b.frequency,target,created:today,marks:[],freezes:[],visibility:'only me'});
 }else if(action==='habit-check'){
  const h=habit();if(typeof b.done!=='boolean')lifeFail('Choose done or undone.');
  if(b.done&&!h.marks.includes(today)){if(h.marks.length>=3660)lifeFail('Habit history limit reached. Export it before creating a new habit.');h.marks.push(today)}else if(!b.done)h.marks=h.marks.filter(x=>x!==today);
 }else if(action==='habit-freeze'){
  const h=habit(),s=lifeStreak(h,today);if(!s.canFreeze)lifeFail('A freeze is only available for the previous missed period, once per calendar month.');
  h.freezes.push(s.previous);
 }else if(action==='habit-visibility'){
  const h=habit();if(!LIFE_VISIBILITY.includes(b.visibility))lifeFail('Choose an audience.');h.visibility=b.visibility;
 }else if(action==='habit-remove'){habit();d.habits=d.habits.filter(h=>h.id!==b.id)}
 else if(action==='goal-add'){
  if(d.goals.length>=40||!lifeText(b.name,80)||!LIFE_CATEGORIES.includes(b.category)||!lifeValidDate(b.deadline)||b.deadline<today||b.deadline>lifeDate(today,3650)||!Array.isArray(b.steps)||b.steps.length<1||b.steps.length>12||b.steps.some(s=>!lifeText(s,80)))lifeFail('Add a goal, future deadline and 1–12 small steps.');
  d.goals.push({id,name:b.name.trim(),category:b.category,deadline:b.deadline,steps:b.steps.map(s=>({text:s.trim(),done:false})),created:today});
 }else if(action==='goal-step'){
  const g=goal();if(!Number.isInteger(b.step)||!g.steps[b.step]||typeof b.done!=='boolean')lifeFail('Choose a goal step.');g.steps[b.step].done=b.done;
 }else if(action==='goal-remove'){goal();d.goals=d.goals.filter(g=>g.id!==b.id)}
 else if(action==='checkin'){
  if(!['great','good','okay','low','rough'].includes(b.mood)||!['win','steady','rest'].includes(b.progress)||typeof b.note!=='string'||b.note.length>180)lifeFail('Choose a mood and progress; keep notes under 180 characters.');
  d.checkins[today]={day:today,mood:b.mood,progress:b.progress,note:b.note.trim()};
  const keys=Object.keys(d.checkins).sort();if(keys.length>1096)lifeFail('Journal history limit reached. Export or delete an old entry.');
 }else if(action==='checkin-remove'){
  if(!lifeValidDate(b.day)||!d.checkins[b.day])lifeFail('Check-in not found.');delete d.checkins[b.day];
 }else if(action==='reminder'){
  if(typeof b.enabled!=='boolean'||!/^([01]\d|2[0-3]):[0-5]\d$/.test(b.time)||!['daily','weekly','weekdays'].includes(b.frequency))lifeFail('Choose a time and frequency.');
  d.reminder={enabled:b.enabled,time:b.time,frequency:b.frequency};
 }else if(action==='age-confirm'){if(b.confirmed!==true)lifeFail('Age confirmation is required.');d.ageConfirmed=true}
 else lifeFail('Unknown action.');
 return d
}
export const LIFE_EXPENSES=['Food','Transport','Shopping','Bills','Health','Entertainment','Education','Family','Other'];
export const LIFE_INCOMES=['Salary','Freelance','Gift','Other'];
export function lifePaise(input){
 if(typeof input!=='string'||!/^\d{1,9}(\.\d{1,2})?$/.test(input.trim()))return null;
 const [r,p='']=input.trim().split('.');const n=Number(r)*100+Number(p.padEnd(2,'0'));return Number.isSafeInteger(n)&&n>0?n:null
}
export const lifeINR=paise=>new Intl.NumberFormat('en-IN',{style:'currency',currency:'INR',maximumFractionDigits:2,minimumFractionDigits:paise%100?2:0}).format(paise/100);
export function lifeBudget(doc,month){
 const rows=doc.transactions.filter(t=>t.day.startsWith(month+'-')),categories={};let expenses=0,income=0;for(const t of rows)if(t.type==='expense'){expenses+=t.paise;categories[t.category]=(categories[t.category]||0)+t.paise}else income+=t.paise;
 const budget=doc.budgets[month]||0;return {expenses,income,balance:income-expenses,budget,remaining:budget-expenses,categories}
}
export function lifeMoneyChange(doc,action,b,today,id=lifeNewId()){
 const d=structuredClone(doc);
 if(action==='transaction-add'){
  const paise=lifePaise(b.amount),cats=b.type==='expense'?LIFE_EXPENSES:b.type==='income'?LIFE_INCOMES:[];
  if(!paise||!cats.includes(b.category)||!lifeValidDate(b.day)||b.day>today||b.day<'2000-01-01'||typeof b.note!=='string'||b.note.length>80||d.transactions.length>=3000)lifeFail('Enter a valid amount, category and date. History limit: 3,000 entries.');
  d.transactions.push({id,type:b.type,paise,category:b.category,day:b.day,note:b.note.trim()});
 }else if(action==='transaction-remove'){if(!d.transactions.some(t=>t.id===b.id))lifeFail('Entry not found.');d.transactions=d.transactions.filter(t=>t.id!==b.id)}
 else if(action==='budget'){
  if(typeof b.month!=='string'||!/^\d{4}-(0[1-9]|1[0-2])$/.test(b.month)||b.month<'2000-01'||b.month>today.slice(0,7))lifeFail('Choose a current or past month.');
  const p=b.amount==='0'||b.amount===''?0:lifePaise(b.amount);if(p===null)lifeFail('Enter a positive amount or zero to clear the budget.');if(p)d.budgets[b.month]=p;else delete d.budgets[b.month];
 }else lifeFail('Unknown action.');
 return d
}

// Personal routines are intentionally never included in shared streaks or XP.
export const ROUTINE_SCHEDULES=['daily','weekdays','weekends','once'];
export const routineValidTime=t=>typeof t==='string'&&/^([01]\d|2[0-3]):[0-5]\d$/.test(t);
export function routineScheduled(task,day){
 if(!lifeValidDate(day)||day<task.created)return false;
 const weekday=new Date(day+'T00:00:00Z').getUTCDay();
 return task.schedule==='daily'||(task.schedule==='weekdays'&&weekday>=1&&weekday<=5)||(task.schedule==='weekends'&&(weekday===0||weekday===6))||(task.schedule==='once'&&task.day===day);
}
export const routineTasks=doc=>Array.isArray(doc?.routine)?doc.routine:[];
export function routineToday(doc,day){
 const tasks=routineTasks(doc).filter(t=>routineScheduled(t,day)).sort((a,b)=>a.time.localeCompare(b.time)||a.id.localeCompare(b.id));
 return {tasks,done:tasks.filter(t=>t.marks.includes(day)).length,total:tasks.length};
}
export function routineClock(now=Date.now()){
 const iso=new Date(now+19800000).toISOString();return {day:iso.slice(0,10),time:iso.slice(11,16)};
}
export const routinePart=time=>time<'12:00'?'morning':time<'17:00'?'afternoon':time<'21:00'?'evening':'night';
export const routineAlertTime=(task,day)=>task.snooze?.day===day?task.snooze.time:task.time;
export function routineDue(doc,now=Date.now()){
 const {day,time}=routineClock(now),minutes=t=>Number(t.slice(0,2))*60+Number(t.slice(3));
 return routineToday(doc,day).tasks.filter(t=>t.reminder&&!t.marks.includes(day)&&minutes(time)>=minutes(routineAlertTime(t,day))&&minutes(time)-minutes(routineAlertTime(t,day))<15);
}
export function routineNext(task,now=Date.now()){
 const {day,time}=routineClock(now);
 if(task.schedule==='once')return routineScheduled(task,task.day)&&(task.day>day||task.day===day&&task.time>=time)?task.day:null;
 for(let i=0;i<=7;i++){const date=lifeDate(day,i);if(routineScheduled(task,date)&&(i>0||task.time>=time))return date}
 return null;
}

// Find the next private alert, excluding completed occurrences. A daily reminder
// is scheduled independently of task alerts; simultaneous alerts are grouped.
export function nextRoutineAlert(doc,now=Date.now()){
 const {day}=routineClock(now),r=doc?.reminder;let next=Infinity;
 for(let offset=0;offset<=7;offset++){
  const date=lifeDate(day,offset),weekday=new Date(date+'T00:00:00Z').getUTCDay();
  const at=time=>Date.parse(date+'T'+time+':00+05:30');
  for(const task of routineTasks(doc)){
   if(!task.reminder||!routineScheduled(task,date)||task.marks.includes(date))continue;
   const due=at(routineAlertTime(task,date));if(due>now)next=Math.min(next,due);
  }
  if(r?.enabled&&routineValidTime(r.time)&&(r.frequency==='daily'||r.frequency==='weekdays'&&weekday>=1&&weekday<=5||r.frequency==='weekly'&&weekday===1)){
   const due=at(r.time);if(due>now)next=Math.min(next,due);
  }
  if(Number.isFinite(next))break;
 }
 // One-time tasks can be farther out than the weekly search window.
 for(const task of routineTasks(doc))if(task.reminder&&task.schedule==='once'&&task.day>lifeDate(day,7)){
  const due=Date.parse(task.day+'T'+task.time+':00+05:30');if(due>now)next=Math.min(next,due);
 }
 return Number.isFinite(next)?next:null;
}
