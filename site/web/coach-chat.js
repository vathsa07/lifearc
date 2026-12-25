import {t} from './copy/index.js';
import {icon} from './components/icons.js';
import {COACH_KNOWLEDGE,retrieveCoach,coachAction,coachCrisis,COACH_CRISIS_REPLY,COACH_MAX_MESSAGE,COACH_MAX_HISTORY} from './coach-knowledge.js';
const tr=(k,p)=>t('coach.'+k,p);
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
let dlg=null,turns=[],pending=null,serial=0,consented=false,config={focus:()=> 'mix',progress:()=>null,action:()=>{},updates:()=>{}};
// Topics are deterministic local help, not model output. No network, account read or write.
export const COACH_TOPICS=Object.freeze([
 {key:'voice',label:'topicVoice',icon:'Mic'},
 {key:'stuck',label:'topicStuck',icon:'HandHeart',answer:'answerStuck',refs:['start-small','rescue'],action:{type:'guide'}},
 {key:'plan',label:'topicPlan',icon:'CalendarDays',answer:'answerPlan',refs:['planning','routine'],action:{type:'routine'}},
 {key:'habits',label:'topicHabits',icon:'Sprout',answer:'answerHabits',refs:['habits'],action:{type:'habits'}},
 {key:'focus',label:'topicFocus',icon:'AlarmClock',answer:'answerFocus',refs:['focus'],action:{type:'focus',minutes:5}},
 {key:'app',label:'topicApp',icon:'CircleHelp',answer:'answerApp',refs:['win','calendar','crew']},
].map(Object.freeze));
export function coachQuickHelp(key){
 const topic=COACH_TOPICS.find(t=>t.key===key);
 if(!topic?.answer)return null;
 const action=topic.key==='focus'?{...topic.action,name:tr('focusDraft')}:topic.action;
 return {question:tr(topic.label),reply:tr(topic.answer),mode:'knowledge',sources:topic.refs.map(id=>COACH_KNOWLEDGE.find(d=>d.id===id)).filter(Boolean),action:coachAction(action)};
}
function topicMenu(){
 return '<div class="coach-intro"><h3>'+esc(tr('welcomeShort'))+'</h3><div class="coach-prompts">'+COACH_TOPICS.map(topic=>'<button type="button" class="coach-topic" data-coach="topic" data-key="'+topic.key+'"><span class="coach-topic-icon" data-topic="'+topic.key+'">'+icon(topic.icon)+'</span><span>'+esc(tr(topic.label))+'</span>'+icon('ChevronRight')+'</button>').join('')+'</div></div>';
}
export function configureCoachChat(options){config={...config,...options}}
function pageMatches(){
 if(document.documentElement.dataset.lifearcAuth!=='google')return true;
 try{const account=document.querySelector('meta[name="lifearc-account"]')?.content;return !!account&&account===localStorage.getItem('lifearc.cloudflare.account')}catch{return false}
}
function clear(){
 serial++;if(pending){pending.abort();pending=null}turns=[];consented=false;
 if(dlg){dlg.querySelector('[data-coach-history]')?.replaceChildren();const form=dlg.querySelector('form');if(form)form.reset();resetConsentPanel();status('')}
}
function resetConsentPanel(){
 const panel=dlg?.querySelector('[data-coach-privacy]'),approval=dlg?.querySelector('[data-coach-approval]');
 if(panel)panel.open=false;if(approval)approval.hidden=true;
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
 }).join(''):topicMenu();
 if(pending)root.insertAdjacentHTML('beforeend','<p class="coach-thinking" role="status">'+esc(tr('thinking'))+'</p>');
 const tools=dlg.querySelector('[data-coach-tools]');if(tools)tools.hidden=!turns.length;
 root.scrollTop=root.scrollHeight;
 const send=dlg.querySelector('[data-coach-send]');if(send)send.disabled=!!pending;
}
function status(value){const node=dlg?.querySelector('[data-coach-status]');if(node)node.textContent=value}
async function send(form){
 if(pending||!pageMatches())return;
 const message=form.elements.message.value.trim();
 if(!message||message.length>COACH_MAX_MESSAGE)return;
 // Explicit consent before every conversation sends text. No account data is fetched.
 if(!consented){
  const panel=dlg.querySelector('[data-coach-privacy]'),approval=dlg.querySelector('[data-coach-approval]');
  panel.open=true;approval.hidden=false;status('');approval.querySelector('[data-coach=agree]').focus();return
 }
 const history=turns.slice(-COACH_MAX_HISTORY).map(x=>({role:x.role,content:x.content}));
 const focus=form.elements.focus.checked?config.focus():null;
 const progress=form.elements.focus.checked?config.progress():null;
 turns.push({role:'user',content:message});form.elements.message.value='';resetConsentPanel();status('');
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
export function openCoachChat(initialMessage=''){
 if(!pageMatches()){location.reload();return}
 if(!dlg){
  dlg=document.createElement('dialog');dlg.className='daily-dialog ui-sheet coach-dialog';dlg.id='coach-dialog';dlg.setAttribute('aria-labelledby','coach-title');document.body.append(dlg);
  dlg.addEventListener('close',()=>{if(!dlg.open)clear()});
  dlg.addEventListener('change',ev=>{
   if(!ev.target.matches('[name=focus]')||!consented||(!turns.length&&!pending))return;
   const form=ev.target.form,checked=ev.target.checked,consent=consented,draft=form.elements.message.value;
   clear();consented=consent;form.elements.focus.checked=checked;form.elements.message.value=draft;paint();status(tr('contextChanged'));
   dlg.querySelector('[data-coach-privacy]').open=true;
   if(!consented&&draft.trim())dlg.querySelector('[data-coach-approval]').hidden=false;
   form.elements.focus.focus();
  });
  dlg.addEventListener('submit',ev=>{if(ev.target.matches('[data-coach-form]')){ev.preventDefault();ev.stopPropagation();send(ev.target)}});
 }
 clear();
 dlg.innerHTML='<header class="daily-dialog-header coach-head"><span class="arc-buddy" aria-hidden="true"><span class="arc-buddy-antenna"></span><span class="arc-buddy-face"><i></i><i></i><b></b></span></span><div><h2 id="coach-title">'+esc(tr('title'))+'</h2></div><button type="button" class="iconbtn" data-coach="close" autofocus aria-label="'+esc(tr('close'))+'">'+icon('X')+'</button></header><div class="coach-tools" data-coach-tools hidden><button type="button" class="ui-button ui-text" data-coach="updates">'+icon('Mic')+esc(tr('quickUpdates'))+'</button><button type="button" class="ui-button ui-text" data-coach="clear">'+esc(tr('newChat'))+'</button></div><div data-coach-history class="coach-history" role="log" aria-live="polite" aria-label="'+esc(tr('conversation'))+'"></div>'+
 '<form data-coach-form class="coach-composer"><div class="coach-input-row"><label class="coach-sr-only" for="coach-message">'+esc(tr('message'))+'</label><textarea id="coach-message" name="message" rows="1" maxlength="'+COACH_MAX_MESSAGE+'" required placeholder="'+esc(tr('askAnything'))+'"></textarea><button data-coach-send class="ui-button ui-primary" type="submit" aria-label="'+esc(tr('send'))+'" title="'+esc(tr('send'))+'">'+icon('ArrowRight')+'</button></div><details data-coach-privacy class="coach-privacy"><summary>'+icon('ShieldCheck')+'<span>'+esc(tr('privacyTitle'))+'</span></summary><details class="coach-privacy-detail"><summary>'+esc(tr('privacyDetails'))+'</summary><p class="coach-note">'+esc(tr('privacyShort'))+' '+esc(tr('privacy'))+' <a href="https://developers.cloudflare.com/workers-ai/platform/data-usage/" target="_blank" rel="noopener noreferrer">'+esc(tr('providerPrivacy'))+'</a></p></details><label class="coach-consent"><input type="checkbox" name="focus"><span>'+esc(tr('shareFocus'))+'</span></label><div data-coach-approval hidden class="coach-approval"><p>'+esc(tr('consentPrompt'))+'</p><div><button type="button" class="ui-button ui-primary" data-coach="agree">'+esc(tr('agreeSend'))+'</button><button type="button" class="ui-button ui-secondary" data-coach="decline">'+esc(tr('notNow'))+'</button></div></div></details><p data-coach-status role="status" class="coach-status"></p></form>';
 paint();if(!dlg.open)dlg.showModal();
 if(initialMessage){const input=dlg.querySelector('[name=message]');input.value=String(initialMessage).slice(0,COACH_MAX_MESSAGE);input.focus()}
}
if(typeof document!=='undefined'){
 document.addEventListener('click',ev=>{
  const b=ev.target.closest('[data-coach]');if(!b||!dlg?.open)return;
  const a=b.dataset.coach;
  if(a==='close'){closeCoachChat();return}
  if(a==='clear'){clear();paint();dlg.querySelector('[data-coach=topic]')?.focus();return}
  if(!pageMatches()){closeCoachChat();location.reload();return}
  if(a==='updates'){closeCoachChat();config.updates();return}
  if(a==='decline'){resetConsentPanel();dlg.querySelector('[name=message]').focus();return}
  if(a==='agree'&&!pending){
   const form=dlg.querySelector('form');if(!form.elements.message.value.trim())return;
   consented=true;send(form);return
  }
  if(a==='topic'&&!pending){
   const topic=COACH_TOPICS.find(t=>t.key===b.dataset.key);if(!topic)return;
   if(topic.key==='voice'){closeCoachChat();config.updates();return}
   const help=coachQuickHelp(topic.key);if(!help)return;
   turns.push({role:'user',content:help.question},{role:'assistant',content:help.reply,mode:help.mode,sources:help.sources,action:help.action});
   if(turns.length>12)turns=turns.slice(-12);
   paint();const next=dlg.querySelector('[data-coach=action]')||dlg.querySelector('[data-coach=clear]');next?.focus({preventScroll:true});return
  }
  if(a==='action'&&!pending){const m=turns[Number(b.dataset.index)],action=m?.role==='assistant'?coachAction(m.action):null;if(action){closeCoachChat();config.action(action)}}
 });
 globalThis.addEventListener?.('storage',ev=>{if(ev.key==='lifearc.cloudflare.account'&&!pageMatches())closeCoachChat()});
}
