import {t} from './copy/index.js';
import {icon} from './components/icons.js';
import {retrieveCoach,coachAction,coachCrisis,COACH_CRISIS_REPLY,COACH_MAX_MESSAGE,COACH_MAX_HISTORY} from './coach-knowledge.js';
const tr=(k,p)=>t('coach.'+k,p);
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
let dlg=null,turns=[],pending=null,serial=0,config={focus:()=> 'mix',progress:()=>null,action:()=>{},updates:()=>{}};
const prompts=['promptStart','promptPlan','promptHabits','promptApp'];
export function configureCoachChat(options){config={...config,...options}}
function pageMatches(){
 if(document.documentElement.dataset.lifearcAuth!=='google')return true;
 try{const account=document.querySelector('meta[name="lifearc-account"]')?.content;return !!account&&account===localStorage.getItem('lifearc.cloudflare.account')}catch{return false}
}
function clear(){
 serial++;if(pending){pending.abort();pending=null}turns=[];
 if(dlg){dlg.querySelector('[data-coach-history]')?.replaceChildren();const form=dlg.querySelector('form');if(form)form.reset()}
}
export function closeCoachChat(){clear();if(dlg?.open)dlg.close()}
const badge=mode=>tr(mode==='ai'?'generated':mode==='safety'?'safety':'knowledge');
function localReply(message,reason){
 if(coachCrisis(message))return {mode:'safety',reply:COACH_CRISIS_REPLY,sources:[],action:null};
 const docs=retrieveCoach(message);
 return {mode:'knowledge',reason,reply:docs[0]?.body||tr('fallback'),sources:docs,action:null};
}
function actionLabel(a){
 if(a.type==='focus')return tr('reviewTimer',{count:a.minutes});
 if(a.type==='habit')return tr('reviewHabit');
 return tr('open_'+a.type);
}
function paint(){
 if(!dlg)return;
 const root=dlg.querySelector('[data-coach-history]');if(!root)return;
 root.innerHTML=turns.length?turns.map((m,i)=>{
  if(m.role==='user')return '<article class="coach-message coach-user"><span>'+esc(tr('you'))+'</span><p>'+esc(m.content)+'</p></article>';
  const a=coachAction(m.action),sources=Array.isArray(m.sources)?m.sources.filter(x=>x&&typeof x.title==='string'&&typeof x.body==='string').slice(0,3):[];
  return '<article class="coach-message coach-reply"><span>'+esc(badge(m.mode))+'</span><p>'+esc(m.content)+'</p>'+
   (m.reason?'<small class="coach-availability">'+esc(tr(m.reason==='rate'?'rate':'unavailable'))+'</small>':'')+
   (sources.length?'<details class="coach-sources"><summary>'+esc(tr('sources',{count:sources.length}))+'</summary>'+sources.map(s=>'<section><strong>'+esc(s.title)+'</strong><p>'+esc(s.body)+'</p></section>').join('')+'</details>':'')+
   (a?'<button type="button" class="ui-button ui-secondary" data-coach="action" data-index="'+i+'">'+esc(actionLabel(a))+'</button>':'')+'</article>';
 }).join(''):'<div class="coach-intro"><h3>'+esc(tr('welcome'))+'</h3><p>'+esc(tr('intro'))+'</p><div class="coach-prompts">'+prompts.map(p=>'<button type="button" class="ui-button ui-secondary" data-coach="prompt" data-key="'+p+'">'+esc(tr(p))+'</button>').join('')+'</div></div>';
 if(pending)root.insertAdjacentHTML('beforeend','<p class="coach-thinking" role="status">'+esc(tr('thinking'))+'</p>');
 root.scrollTop=root.scrollHeight;
 const send=dlg.querySelector('[data-coach-send]');if(send)send.disabled=!!pending;
}
function status(value){const node=dlg?.querySelector('[data-coach-status]');if(node)node.textContent=value}
async function send(form){
 if(pending||!pageMatches())return;
 const message=form.elements.message.value.trim();
 if(!message||message.length>COACH_MAX_MESSAGE)return;
 // Explicit consent before every conversation sends text. No account data is fetched.
 if(!form.elements.consent.checked){status(tr('consentRequired'));form.elements.consent.focus();return}
 const history=turns.slice(-COACH_MAX_HISTORY).map(x=>({role:x.role,content:x.content}));
 const focus=form.elements.focus.checked?config.focus():null;
 const progress=form.elements.focus.checked?config.progress():null;
 turns.push({role:'user',content:message});form.elements.message.value='';status('');
 const id=++serial,abort=new AbortController();pending=abort;paint();
 let result;
 const timer=setTimeout(()=>abort.abort(),22000);
 try{
  if(coachCrisis(message))result={mode:'safety',reply:COACH_CRISIS_REPLY,sources:[],action:null};
  else{
   const response=await fetch('/api/coach/chat',{method:'POST',headers:{'Content-Type':'application/json'},credentials:'same-origin',cache:'no-store',signal:abort.signal,body:JSON.stringify({message,history,focus,progress,consent:true})});
   if(!response.ok)throw Error('not available');
   const body=await response.json();
   if(!['ai','knowledge','safety'].includes(body.mode)||typeof body.reply!=='string'||!body.reply.trim())throw Error('bad response');
   result=body;
  }
 }catch{result=localReply(message,'unavailable')}
 finally{clearTimeout(timer)}
 if(id!==serial||!dlg?.open||!pageMatches())return;
 pending=null;
 turns.push({role:'assistant',mode:result.mode,reason:result.reason,content:result.reply.slice(0,1350),sources:result.sources,action:coachAction(result.action)});
 // Limit in-memory history. No transcript persistence, analytics or external logs.
 if(turns.length>12)turns=turns.slice(-12);
 paint();
}
export function openCoachChat(){
 if(!pageMatches()){location.reload();return}
 if(!dlg){
  dlg=document.createElement('dialog');dlg.className='daily-dialog ui-sheet coach-dialog';dlg.setAttribute('aria-labelledby','coach-title');document.body.append(dlg);
  dlg.addEventListener('close',()=>{if(!dlg.open)clear()});
  dlg.addEventListener('change',ev=>{
   if(!ev.target.matches('[name=focus]')||(!turns.length&&!pending))return;
   const form=ev.target.form,checked=ev.target.checked,consent=form.elements.consent.checked,draft=form.elements.message.value;
   clear();form.elements.focus.checked=checked;form.elements.consent.checked=consent;form.elements.message.value=draft;paint();status(tr('contextChanged'));
  });
  dlg.addEventListener('submit',ev=>{if(ev.target.matches('[data-coach-form]')){ev.preventDefault();ev.stopPropagation();send(ev.target)}});
 }
 clear();
 dlg.innerHTML='<header class="daily-dialog-header coach-head"><span class="arc-buddy" aria-hidden="true"><span class="arc-buddy-antenna"></span><span class="arc-buddy-face"><i></i><i></i><b></b></span></span><div><h2 id="coach-title">'+esc(tr('title'))+'</h2><small>'+esc(tr('subtitle'))+'</small></div><button type="button" class="iconbtn" data-coach="close" aria-label="'+esc(tr('close'))+'">'+icon('X')+'</button></header><div class="coach-tools"><button type="button" class="ui-button ui-text" data-coach="updates">'+icon('Mic')+esc(tr('quickUpdates'))+'</button><button type="button" class="ui-button ui-text" data-coach="clear">'+esc(tr('clear'))+'</button></div><div data-coach-history class="coach-history" role="log" aria-live="polite" aria-label="'+esc(tr('conversation'))+'"></div>'+
 '<form data-coach-form class="coach-composer"><label class="coach-consent"><input type="checkbox" name="consent" required><span>'+esc(tr('consent'))+'</span></label><label class="coach-consent"><input type="checkbox" name="focus"><span>'+esc(tr('shareFocus'))+'</span></label><label class="field"><span>'+esc(tr('message'))+'</span><textarea name="message" rows="2" maxlength="'+COACH_MAX_MESSAGE+'" required placeholder="'+esc(tr('placeholder'))+'"></textarea></label><button data-coach-send class="ui-button ui-primary" type="submit">'+esc(tr('send'))+' '+icon('ArrowRight')+'</button><p class="coach-note">'+esc(tr('privacy'))+' <a href="https://developers.cloudflare.com/workers-ai/platform/data-usage/" target="_blank" rel="noopener noreferrer">'+esc(tr('providerPrivacy'))+'</a></p><p data-coach-status role="status" class="coach-status"></p></form>';
 paint();if(!dlg.open)dlg.showModal();
}
if(typeof document!=='undefined'){
 document.addEventListener('click',ev=>{
  const b=ev.target.closest('[data-coach]');if(!b||!dlg?.open)return;
  const a=b.dataset.coach;
  if(a==='close'){closeCoachChat();return}
  if(a==='clear'){clear();paint();return}
  if(!pageMatches()){closeCoachChat();location.reload();return}
  if(a==='updates'){closeCoachChat();config.updates();return}
  if(a==='prompt'&&prompts.includes(b.dataset.key)){const field=dlg.querySelector('[name=message]');field.value=tr(b.dataset.key);field.focus();return}
  if(a==='action'&&!pending){const m=turns[Number(b.dataset.index)],action=m?.role==='assistant'?coachAction(m.action):null;if(action){closeCoachChat();config.action(action)}}
 });
 globalThis.addEventListener?.('storage',ev=>{if(ev.key==='lifearc.cloudflare.account'&&!pageMatches())closeCoachChat()});
}
