import {t as tr,errorText} from './copy/index.js';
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
 return '<button class="scratch-entry" data-nav="calendar"><span class="scratch-entry-icon">'+(done?'✦':'▧')+("</span><span><strong>"+tr("calendar.scratch_calendar")+"</strong><small>")+(done?tr("calendar.today_is_scratched"): tr("calendar.scratch_off_today_when_you_re_done"))+' · '+n+(tr("calendar.this_month")+"</small></span><b aria-hidden=\"true\">›</b></button>")
}
export function calendarPage(){
 const {days,wins,today,mode,blocked,loading}=model();if(!month||month>toMonth(today))month=toMonth(today);
 const m=calendarMonth(month),n=m.dates.filter(d=>days.has(d)).length;
 const cells=Array.from({length:m.offset},()=>'<span class="scratch-empty" aria-hidden="true"></span>').join('')+m.dates.map(d=>{
  const checked=days.has(d),future=d>today,now=d===today,win=wins.has(d),status=checked?tr("calendar.marked"):future?tr("calendar.future"):win?tr("calendar.win_clocked_ready_to_scratch"):tr("calendar.notMarked");
  return '<button type="button" class="scratch-cell '+(checked?'revealed':future?'future':'foil')+(now?tr("calendar.today"):'')+'" data-scratch-day="'+d+'" '+(future||blocked||loading?'disabled':'')+' aria-label="'+e(fullDate(d)+', '+status)+'" '+(now?'aria-current="date"':'')+'><span class="scratch-date">'+Number(d.slice(-2))+'</span><span class="scratch-mark" aria-hidden="true">'+(checked?'✦':future?'':win?'•':'▧')+'</span></button>'
 }).join('');
 return ("<button class=\"simple-link back-link\" data-nav=\"progress\">"+tr("calendar.progress")+"</button><header class=\"arc2-heading\"><h1>"+tr("calendar.scratch")+"<span>"+tr("calendar.book")+"</span></h1><p>"+tr("calendar.one_little_win_one_satisfying_scratch")+"</p></header><section class=\"scratch-hero\"><div><span class=\"scratch-eyebrow\">"+tr("calendar.your_month")+"</span><div class=\"scratch-count\"><strong>")+n+'</strong><span> / '+m.days+("</span></div><p>"+tr("calendar.days_scratched_off")+("</p></div><div class=\"scratch-coin\" aria-hidden=\"true\">✦</div><div class=\"scratch-progress\" role=\"progressbar\" aria-label=\""+tr("calendar.days_scratched_this_month")+"\" aria-valuemin=\"0\" aria-valuemax=\""))+m.days+'" aria-valuenow="'+n+'"><i style="width:'+n/m.days*100+("%\"></i></div></section><section class=\"scratch-panel\"><div class=\"scratch-month\"><button type=\"button\" data-scratch-month=\"-1\" class=\"secondary\" aria-label=\""+tr("calendar.previous_month")+"\" ")+(month<=toMonth(SCRATCH_FIRST)?'disabled':'')+'>‹</button><h2>'+title(month)+("</h2><button type=\"button\" data-scratch-month=\"1\" class=\"secondary\" aria-label=\""+tr("calendar.next_month")+"\" ")+(month>=toMonth(today)?'disabled':'')+'>›</button></div><div class="scratch-week">'+[tr("calendar.mon"),tr("calendar.tue"),tr("calendar.wed"),tr("calendar.thu"),tr("calendar.fri"),tr("calendar.sat"),tr("calendar.sun")].map(x=>'<span>'+x+'</span>').join('')+'</div><div class="scratch-grid">'+cells+("</div><div class=\"scratch-legend\"><span><i class=\"gold\"></i>"+tr("calendar.ready_to_scratch")+"</span><span><i class=\"purple\"></i>"+tr("calendar.scratched")+"</span><span>"+tr("calendar.win_clocked")+"</span></div><button type=\"button\" class=\"secondary scratch-current\" data-scratch-current>"+tr("calendar.back_to_today")+"</button></section><p class=\"scratch-caption\">")+(blocked?tr("errors.calendar_account_unavailable_manage_your_account_in_me"):loading?tr("calendar.checking_your_saved_calendar"):mode==='account'?tr("calendar.private_synced_to_your_account"):tr("calendar.private_saved_on_this_device"))+(tr("calendar.scratch_a_day_after_doing_something_you")+"</p>")
}
function repaint(){document.dispatchEvent(new CustomEvent('arc-calendar-change'))}
function getDialog(){
 if(dialog)return dialog;
 dialog=document.createElement('dialog');dialog.className='scratch-dialog';dialog.id='scratch-dialog';dialog.setAttribute('aria-labelledby','scratch-dialog-title');document.body.append(dialog);
 dialog.addEventListener('cancel',ev=>{ev.preventDefault();if(!operation)close()});return dialog
}
function close(){revision++;scratch=null;openedDay='';if(dialog?.open)dialog.close();if(dialog)dialog.innerHTML=''}
const header=d=>'<div class="scratch-dialog-head"><div><small>'+e(fullDate(d))+'</small><h2 id="scratch-dialog-title">'+(model().days.has(d)?tr("calendar.you_showed_up"):tr("calendar.scratch_off_your_day"))+("</h2></div><button type=\"button\" class=\"iconbtn\" data-scratch-close aria-label=\""+tr("calendar.close")+"\">×</button></div>");
function openDay(day){
 const m=model();if(m.blocked||m.loading||!validScratchDay(day,m.today)||operation)return;
 openedDay=day;revision++;const d=getDialog(),done=m.days.has(day),logged=m.wins.has(day);
 d.innerHTML=header(day)+(done?("<div class=\"scratch-revealed-card\"><span>✦</span><strong>"+tr("calendar.clocked_it")+"</strong><small>"+tr("calendar.one_more_day_of_showing_up")+"</small></div><button class=\"secondary\" data-scratch-undo>"+tr("calendar.undo_this_scratch")+"</button>"):'<p>'+ (logged?tr("calendar.your_win_is_already_clocked_reveal_your"):tr("calendar.did_something_you_re_proud_of_rub"))+("</p><div class=\"scratch-ticket\"><div class=\"scratch-revealed-card\" aria-hidden=\"true\"><span>✦</span><strong>"+tr("calendar.clocked_it")+"</strong><small>"+tr("calendar.small_steps_are_still_steps")+"</small></div><canvas width=\"320\" height=\"182\" aria-label=\""+tr("calendar.scratch_the_gold_foil_using_your_finger")+"\"></canvas></div><div class=\"scratch-under\"><span id=\"scratch-percent\" aria-live=\"polite\">"+tr("calendar.scratch_to_reveal")+"</span><button type=\"button\" class=\"plain\" data-scratch-reveal>"+tr("calendar.reveal_instead")+"</button></div>"))+'<p class="scratch-dialog-status" role="status"></p>';
 if(!d.open)d.showModal();if(!done)attachScratch(d.querySelector('canvas'),day,revision)
}
function attachScratch(canvas,day,rev){
 const ctx=canvas.getContext('2d',{willReadFrequently:true}),w=canvas.width,h=canvas.height;if(!ctx){canvas.hidden=true;return}
 const g=ctx.createLinearGradient(0,0,w,h);g.addColorStop(0,'#9e6a35');g.addColorStop(.22,'#fff3c3');g.addColorStop(.42,'#c98e49');g.addColorStop(.62,'#f8e2ac');g.addColorStop(1,'#99612e');ctx.fillStyle=g;ctx.fillRect(0,0,w,h);
 // Fine metallic grain and slanted foil lines, drawn deterministically.
 for(let i=0;i<1300;i++){const x=(i*73)%w,y=(i*41)%h;ctx.fillStyle=i%2?'#fff4d455':'#5d351c44';ctx.fillRect(x,y,1+(i%3),1)}
 ctx.strokeStyle='#fff5cf66';ctx.lineWidth=1;for(let i=-h;i<w;i+=15){ctx.beginPath();ctx.moveTo(i,0);ctx.lineTo(i+h,h);ctx.stroke()}
 ctx.strokeStyle='#65421a77';ctx.strokeRect(9,9,w-18,h-18);ctx.fillStyle='#523418';ctx.textAlign='center';ctx.font='700 18px system-ui';ctx.fillText(tr("calendar.scratch_here"),w/2,h/2-3);ctx.font='12px system-ui';ctx.fillText(tr("calendar.your_day"),w/2,h/2+20);
 ctx.globalCompositeOperation='destination-out';let pointer=null,last=null,strokes=0,done=false;
 function point(ev){const r=canvas.getBoundingClientRect();return {x:(ev.clientX-r.left)*w/r.width,y:(ev.clientY-r.top)*h/r.height}}
 function rub(ev){
  if(done||operation||rev!==revision)return;const p=point(ev);ctx.lineCap='round';ctx.lineJoin='round';ctx.lineWidth=34;ctx.beginPath();ctx.moveTo(last?.x??p.x,last?.y??p.y);ctx.lineTo(p.x+.01,p.y);ctx.stroke();last=p;
  if(++strokes%4!==0&&ev.type==='pointermove')return;
  const a=ctx.getImageData(0,0,w,h).data;let clear=0,total=0;for(let y=3;y<h;y+=6)for(let x=3;x<w;x+=6){total++;if(a[(y*w+x)*4+3]<100)clear++}
  const percent=Math.round(clear/total*100),label=dialog.querySelector('#scratch-percent');if(label)label.textContent=percent+tr("calendar.revealed");
  if(percent>=45){done=true;canvas.classList.add('scratch-fade');commit(day,true,rev)}
 }
 canvas.addEventListener('pointerdown',ev=>{if(pointer!==null||operation)return;pointer=ev.pointerId;last=null;canvas.setPointerCapture(pointer);rub(ev)});
 canvas.addEventListener('pointermove',ev=>{if(ev.pointerId===pointer)rub(ev)});
 for(const name of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(name,ev=>{if(ev.pointerId===pointer){if(name==='pointerup')rub(ev);pointer=null;last=null}});
 scratch={canvas,reset:()=>{done=false;canvas.classList.remove('scratch-fade')}};
}
async function commit(day,value,rev=revision){
 if(operation||rev!==revision||day!==openedDay)return;operation=true;const status=dialog.querySelector('.scratch-dialog-status');if(status)status.textContent=tr("calendar.saving");dialog.querySelectorAll('button').forEach(b=>b.disabled=true);
 try{await save(day,value);if(rev!==revision)return;repaint();openResult(day,value);if(value){try{navigator.vibrate?.(25)}catch{}}}
 catch(ex){if(rev===revision){if(status)status.textContent=errorText(ex.message)||tr("errors.calendar_could_not_save_try_again");scratch?.reset();dialog.querySelectorAll('button').forEach(b=>b.disabled=false)}}
 finally{operation=false}
}
function openResult(day,value){
 scratch=null;dialog.innerHTML=header(day)+(value?("<div class=\"scratch-revealed-card celebrate\"><span>✦</span><strong>"+tr("calendar.clocked_it")+"</strong><small>"+tr("calendar.small_steps_are_still_steps")+"</small><i></i><i></i><i></i><i></i><i></i><i></i></div><p class=\"scratch-positive\" role=\"status\">"+tr("calendar.day_saved_to_your_scratchbook")+"</p><button class=\"arc2-primary\" data-scratch-close>"+tr("calendar.done")+"</button><button class=\"plain\" data-scratch-undo>"+tr("calendar.undo_scratch")+"</button>"):("<p role=\"status\">"+tr("calendar.scratch_removed_you_can_reveal_this_day")+"</p><button class=\"arc2-primary\" data-scratch-close>"+tr("calendar.done")+"</button>"))+'<p class="scratch-dialog-status" role="status"></p>';
 dialog.querySelector('[data-scratch-close]')?.focus()
}
document.addEventListener('click',ev=>{
 const b=ev.target.closest('button');if(!b||b.disabled)return;
 if(b.dataset.scratchDay)openDay(b.dataset.scratchDay);
 else if(b.hasAttribute('data-scratch-month')){month=adjacentMonth(month,Number(b.dataset.scratchMonth));repaint()}
 else if(b.hasAttribute('data-scratch-current')){month=toMonth(model().today);repaint()}
 else if(b.hasAttribute('data-scratch-close')){if(!operation)close()}
 else if(b.hasAttribute('data-scratch-reveal'))commit(openedDay,true);
 else if(b.hasAttribute('data-scratch-undo')){if(!operation&&confirm(tr("calendar.remove_this_day_s_scratch_your_clocked")))commit(openedDay,false)}
});
