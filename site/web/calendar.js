import {calendarMonth,adjacentMonth,SCRATCH_FIRST,validScratchDay} from './calendar-rules.js';
import {arcDay} from './arc-rules.js';
const e=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
let provider=()=>({days:[],wins:[],mode:'device'}),save=async()=>{},month='',dialog=null,operation=false,revision=0,openedDay='',scratch=null;
export function configureCalendar(read,write){provider=read;save=write}
const toMonth=d=>d.slice(0,7);
const fullDate=d=>new Intl.DateTimeFormat('en-IN',{weekday:'long',day:'numeric',month:'long',year:'numeric',timeZone:'UTC'}).format(new Date(d+'T00:00:00Z'));
const title=m=>new Intl.DateTimeFormat('en-IN',{month:'long',year:'numeric',timeZone:'UTC'}).format(new Date(m+'-01T00:00:00Z'));
const model=()=>{const x=provider(),today=x.today||arcDay(),days=new Set(x.days||[]),wins=new Set((x.wins||[]).map(w=>w.day));return {...x,today,days,wins}};
export function scratchCard(){
 const {days,today}=model(),done=days.has(today),n=[...days].filter(x=>toMonth(x)===toMonth(today)).length;
 return '<button class="scratch-entry" data-nav="calendar"><span class="scratch-entry-icon">'+(done?'✦':'▧')+'</span><span><strong>Scratch calendar</strong><small>'+(done?'Today is scratched!': 'Scratch off today when you’re done.')+' · '+n+' this month</small></span><b aria-hidden="true">›</b></button>'
}
export function calendarPage(){
 const {days,wins,today,mode,blocked,loading}=model();if(!month||month>toMonth(today))month=toMonth(today);
 const m=calendarMonth(month),n=m.dates.filter(d=>days.has(d)).length;
 const cells=Array.from({length:m.offset},()=>'<span class="scratch-empty" aria-hidden="true"></span>').join('')+m.dates.map(d=>{
  const checked=days.has(d),future=d>today,now=d===today,win=wins.has(d),status=checked?'scratched':future?'future':win?'win clocked, ready to scratch':'not scratched';
  return '<button type="button" class="scratch-cell '+(checked?'revealed':future?'future':'foil')+(now?' today':'')+'" data-scratch-day="'+d+'" '+(future||blocked||loading?'disabled':'')+' aria-label="'+e(fullDate(d)+', '+status)+'" '+(now?'aria-current="date"':'')+'><span class="scratch-date">'+Number(d.slice(-2))+'</span><span class="scratch-mark" aria-hidden="true">'+(checked?'✦':future?'':win?'•':'▧')+'</span></button>'
 }).join('');
 return '<button class="simple-link back-link" data-nav="progress">‹ Progress</button><header class="arc2-heading"><h1>Scratch<span>book.</span></h1><p>One little win. One satisfying scratch.</p></header><section class="scratch-hero"><div><span class="scratch-eyebrow">YOUR MONTH</span><div class="scratch-count"><strong>'+n+'</strong><span> / '+m.days+'</span></div><p>days scratched off</p></div><div class="scratch-coin" aria-hidden="true">✦</div><div class="scratch-progress" role="progressbar" aria-label="Days scratched this month" aria-valuemin="0" aria-valuemax="'+m.days+'" aria-valuenow="'+n+'"><i style="width:'+n/m.days*100+'%"></i></div></section><section class="scratch-panel"><div class="scratch-month"><button type="button" data-scratch-month="-1" class="secondary" aria-label="Previous month" '+(month<=toMonth(SCRATCH_FIRST)?'disabled':'')+'>‹</button><h2>'+title(month)+'</h2><button type="button" data-scratch-month="1" class="secondary" aria-label="Next month" '+(month>=toMonth(today)?'disabled':'')+'>›</button></div><div class="scratch-week">'+['Mon','Tue','Wed','Thu','Fri','Sat','Sun'].map(x=>'<span>'+x+'</span>').join('')+'</div><div class="scratch-grid">'+cells+'</div><div class="scratch-legend"><span><i class="gold"></i> Ready to scratch</span><span><i class="purple"></i> Scratched</span><span>• Win clocked</span></div><button type="button" class="secondary scratch-current" data-scratch-current>Back to today</button></section><p class="scratch-caption">'+(blocked?'Account unavailable. Manage your account in Me.':loading?'Checking your saved calendar…':mode==='account'?'Private · synced to your account.':'Private · saved on this device.')+' Scratch a day after doing something you’re proud of. No photo needed; scratches are personal tracking, not XP. Missed days can stay blank.</p>'
}
function repaint(){document.dispatchEvent(new CustomEvent('arc-calendar-change'))}
function getDialog(){
 if(dialog)return dialog;
 dialog=document.createElement('dialog');dialog.className='scratch-dialog';dialog.id='scratch-dialog';dialog.setAttribute('aria-labelledby','scratch-dialog-title');document.body.append(dialog);
 dialog.addEventListener('cancel',ev=>{ev.preventDefault();if(!operation)close()});return dialog
}
function close(){revision++;scratch=null;openedDay='';if(dialog?.open)dialog.close();if(dialog)dialog.innerHTML=''}
const header=d=>'<div class="scratch-dialog-head"><div><small>'+e(fullDate(d))+'</small><h2 id="scratch-dialog-title">'+(model().days.has(d)?'You showed up.':'Scratch off your day.')+'</h2></div><button type="button" class="iconbtn" data-scratch-close aria-label="Close">×</button></div>';
function openDay(day){
 const m=model();if(m.blocked||m.loading||!validScratchDay(day,m.today)||operation)return;
 openedDay=day;revision++;const d=getDialog(),done=m.days.has(day),logged=m.wins.has(day);
 d.innerHTML=header(day)+(done?'<div class="scratch-revealed-card"><span>✦</span><strong>Clocked it.</strong><small>One more day of showing up.</small></div><button class="secondary" data-scratch-undo>Undo this scratch</button>':'<p>'+ (logged?'Your win is already clocked. Reveal your day!':'Did something you’re proud of? Rub the foil to mark this day.')+'</p><div class="scratch-ticket"><div class="scratch-revealed-card" aria-hidden="true"><span>✦</span><strong>Clocked it.</strong><small>Small steps are still steps.</small></div><canvas width="320" height="182" aria-label="Scratch the gold foil using your finger or mouse"></canvas></div><div class="scratch-under"><span id="scratch-percent" aria-live="polite">Scratch to reveal</span><button type="button" class="plain" data-scratch-reveal>Reveal instead</button></div>')+'<p class="scratch-dialog-status" role="status"></p>';
 if(!d.open)d.showModal();if(!done)attachScratch(d.querySelector('canvas'),day,revision)
}
function attachScratch(canvas,day,rev){
 const ctx=canvas.getContext('2d',{willReadFrequently:true}),w=canvas.width,h=canvas.height;if(!ctx){canvas.hidden=true;return}
 const g=ctx.createLinearGradient(0,0,w,h);g.addColorStop(0,'#9e6a35');g.addColorStop(.22,'#fff3c3');g.addColorStop(.42,'#c98e49');g.addColorStop(.62,'#f8e2ac');g.addColorStop(1,'#99612e');ctx.fillStyle=g;ctx.fillRect(0,0,w,h);
 // Fine metallic grain and slanted foil lines, drawn deterministically.
 for(let i=0;i<1300;i++){const x=(i*73)%w,y=(i*41)%h;ctx.fillStyle=i%2?'#fff4d455':'#5d351c44';ctx.fillRect(x,y,1+(i%3),1)}
 ctx.strokeStyle='#fff5cf66';ctx.lineWidth=1;for(let i=-h;i<w;i+=15){ctx.beginPath();ctx.moveTo(i,0);ctx.lineTo(i+h,h);ctx.stroke()}
 ctx.strokeStyle='#65421a77';ctx.strokeRect(9,9,w-18,h-18);ctx.fillStyle='#523418';ctx.textAlign='center';ctx.font='700 18px system-ui';ctx.fillText('SCRATCH HERE',w/2,h/2-3);ctx.font='12px system-ui';ctx.fillText('✦  YOUR DAY  ✦',w/2,h/2+20);
 ctx.globalCompositeOperation='destination-out';let pointer=null,last=null,strokes=0,done=false;
 function point(ev){const r=canvas.getBoundingClientRect();return {x:(ev.clientX-r.left)*w/r.width,y:(ev.clientY-r.top)*h/r.height}}
 function rub(ev){
  if(done||operation||rev!==revision)return;const p=point(ev);ctx.lineCap='round';ctx.lineJoin='round';ctx.lineWidth=34;ctx.beginPath();ctx.moveTo(last?.x??p.x,last?.y??p.y);ctx.lineTo(p.x+.01,p.y);ctx.stroke();last=p;
  if(++strokes%4!==0&&ev.type==='pointermove')return;
  const a=ctx.getImageData(0,0,w,h).data;let clear=0,total=0;for(let y=3;y<h;y+=6)for(let x=3;x<w;x+=6){total++;if(a[(y*w+x)*4+3]<100)clear++}
  const percent=Math.round(clear/total*100),label=dialog.querySelector('#scratch-percent');if(label)label.textContent=percent+'% revealed';
  if(percent>=45){done=true;canvas.classList.add('scratch-fade');commit(day,true,rev)}
 }
 canvas.addEventListener('pointerdown',ev=>{if(pointer!==null||operation)return;pointer=ev.pointerId;last=null;canvas.setPointerCapture(pointer);rub(ev)});
 canvas.addEventListener('pointermove',ev=>{if(ev.pointerId===pointer)rub(ev)});
 for(const name of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(name,ev=>{if(ev.pointerId===pointer){if(name==='pointerup')rub(ev);pointer=null;last=null}});
 scratch={canvas,reset:()=>{done=false;canvas.classList.remove('scratch-fade')}};
}
async function commit(day,value,rev=revision){
 if(operation||rev!==revision||day!==openedDay)return;operation=true;const status=dialog.querySelector('.scratch-dialog-status');if(status)status.textContent='Saving…';dialog.querySelectorAll('button').forEach(b=>b.disabled=true);
 try{await save(day,value);if(rev!==revision)return;repaint();openResult(day,value);if(value){try{navigator.vibrate?.(25)}catch{}}}
 catch(ex){if(rev===revision){if(status)status.textContent=ex.message||'Could not save. Try again.';scratch?.reset();dialog.querySelectorAll('button').forEach(b=>b.disabled=false)}}
 finally{operation=false}
}
function openResult(day,value){
 scratch=null;dialog.innerHTML=header(day)+(value?'<div class="scratch-revealed-card celebrate"><span>✦</span><strong>Clocked it.</strong><small>Small steps are still steps.</small><i></i><i></i><i></i><i></i><i></i><i></i></div><p class="scratch-positive" role="status">Day saved to your scratchbook.</p><button class="arc2-primary" data-scratch-close>Done ✦</button><button class="plain" data-scratch-undo>Undo scratch</button>':'<p role="status">Scratch removed. You can reveal this day again whenever you’re ready.</p><button class="arc2-primary" data-scratch-close>Done</button>')+'<p class="scratch-dialog-status" role="status"></p>';
 dialog.querySelector('[data-scratch-close]')?.focus()
}
document.addEventListener('click',ev=>{
 const b=ev.target.closest('button');if(!b||b.disabled)return;
 if(b.dataset.scratchDay)openDay(b.dataset.scratchDay);
 else if(b.hasAttribute('data-scratch-month')){month=adjacentMonth(month,Number(b.dataset.scratchMonth));repaint()}
 else if(b.hasAttribute('data-scratch-current')){month=toMonth(model().today);repaint()}
 else if(b.hasAttribute('data-scratch-close')){if(!operation)close()}
 else if(b.hasAttribute('data-scratch-reveal'))commit(openedDay,true);
 else if(b.hasAttribute('data-scratch-undo')){if(!operation&&confirm('Remove this day’s scratch? Your clocked wins are not affected.'))commit(openedDay,false)}
});
