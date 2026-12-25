import {t} from './copy/index.js';
import {parseAssistant} from './assistant-rules.js';
import {icon} from './components/icons.js';
import {openCoachChat} from './coach-chat.js';
let dlg=null,recognition=null,session=0,draft=null,openDraft=()=>{};
const escape=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const mascot=(large=false)=>'<span class="arc-buddy'+(large?' arc-buddy-large':'')+'" aria-hidden="true"><span class="arc-buddy-antenna"></span><span class="arc-buddy-face"><i></i><i></i><b></b></span></span>';
export function configureAssistant(open){openDraft=open}
export function assistantCard(){return '<button type="button" class="assistant-launch" data-assistant="open">'+mascot()+'<span><strong>'+t('coach.title')+'</strong><small>'+t('coach.cardHelp')+'</small></span><span class="assistant-mic-icon">'+icon('MessageCircle')+'</span></button>'}
// The shared authenticated shell owns a single launcher; the legacy card remains available.
export function assistantLauncher(){return '<button type="button" class="coach-fab" data-assistant="open" aria-haspopup="dialog" aria-label="'+escape(t('coach.launch'))+'" title="'+escape(t('coach.launch'))+'">'+mascot()+'<span class="coach-fab-label">'+escape(t('coach.shortName'))+'</span></button>'}
export function openAssistantUpdates(){open()}
const examples=['assistant.exampleExpense','assistant.exampleMood','assistant.exampleHabit','assistant.exampleGoal'];
const speech=()=>globalThis.SpeechRecognition||globalThis.webkitSpeechRecognition;
function stop(){session++;if(recognition){try{recognition.abort()}catch{}recognition=null}}
function close(){stop();draft=null;if(dlg?.open)dlg.close();if(dlg)dlg.innerHTML=''}
function status(text){const el=dlg?.querySelector('.assistant-status');if(el)el.textContent=text}
function setListening(on){if(!dlg)return;dlg.classList.toggle('listening',on);const b=dlg.querySelector('[data-assistant=mic]');if(b){b.setAttribute('aria-pressed',String(on));b.querySelector('span').textContent=t(on?'assistant.stop':'assistant.speak')}}
function open(){
 if(!dlg){dlg=document.createElement('dialog');dlg.className='assistant-dialog';dlg.setAttribute('aria-label',t('assistant.title'));document.body.append(dlg);dlg.addEventListener('close',()=>{stop();draft=null;dlg.innerHTML=''})}
 stop();draft=null;
 dlg.innerHTML='<div class="assistant-head">'+mascot(true)+'<div><h2>'+t('assistant.title')+'</h2><small>'+t('assistant.subtitle')+'</small></div><button type="button" class="iconbtn" data-assistant="close" aria-label="'+t('common.close')+'">×</button></div><p>'+t('assistant.prompt')+'</p><form class="assistant-form"><label class="field">'+t('assistant.updateLabel')+'<textarea name="update" rows="3" maxlength="420" placeholder="'+escape(t('assistant.exampleExpense'))+'"></textarea></label><div class="assistant-buttons"><button type="button" class="secondary" data-assistant="mic" aria-pressed="false">'+icon('Mic')+'<span>'+t('assistant.speak')+'</span></button><button class="primary" type="submit">'+t('assistant.prepare')+'</button></div></form><p class="assistant-privacy">'+t(speech()?'assistant.voicePrivacy':'assistant.voiceUnavailable')+'</p><p class="assistant-status" role="status"></p><div class="assistant-preview" hidden></div><div class="assistant-examples"><strong>'+t('assistant.try')+'</strong>'+examples.map((key,i)=>'<button class="secondary" type="button" data-assistant="example" data-index="'+i+'">'+escape(t(key))+'</button>').join('')+'</div>';
 if(!dlg.open)dlg.showModal();
 if(!speech())dlg.querySelector('[data-assistant=mic]').disabled=true;
 dlg.querySelector('form').addEventListener('submit',ev=>{ev.preventDefault();ev.stopPropagation();prepare()});
 dlg.querySelector('textarea').addEventListener('input',()=>{draft=null;dlg.querySelector('.assistant-preview').hidden=true;status('')});
}
function prepare(){
 stop();setListening(false);
 const value=dlg.querySelector('textarea').value;draft=parseAssistant(value);
 const root=dlg.querySelector('.assistant-preview');root.hidden=!draft;
 if(!draft){status(t('assistant.notUnderstood'));return}
 status('');
 const labels={expense:'assistant.expense',income:'assistant.income',checkin:'assistant.checkin',habit:'assistant.habit',goal:'assistant.goal',win:'assistant.win',habits:'assistant.openHabits',goals:'assistant.openGoals',money:'assistant.openMoney'};
 const detail=draft.amount?'₹'+escape(draft.amount)+(draft.category?' · '+escape(draft.category):''):draft.name?escape(draft.name):draft.type==='checkin'?escape(draft.note):'';
 root.innerHTML='<strong>'+t(labels[draft.type])+'</strong>'+(detail?'<p>'+detail+'</p>':'')+'<p>'+t('assistant.reviewHelp')+'</p><button type="button" class="primary" data-assistant="review">'+t('assistant.review')+'</button>';
}
function listen(){
 if(recognition){stop();setListening(false);status(t('assistant.stopped'));return}
 const Speech=speech();if(!Speech){status(t('assistant.voiceUnavailable'));return}
 const thisSession=++session;
 try{
  const r=new Speech();recognition=r;r.lang='en-IN';r.continuous=false;r.interimResults=false;r.maxAlternatives=1;
  r.onstart=()=>{if(thisSession===session){setListening(true);status(t('assistant.listening'))}};
  r.onresult=ev=>{if(thisSession!==session||!dlg?.open)return;const transcript=String(ev.results?.[0]?.[0]?.transcript||'').trim();if(transcript){const input=dlg.querySelector('textarea');input.value=transcript.slice(0,420);draft=null;dlg.querySelector('.assistant-preview').hidden=true;status(t('assistant.transcribed'))}};
  r.onerror=()=>{if(thisSession===session)status(t('assistant.voiceError'))};
  r.onend=()=>{if(thisSession===session){recognition=null;setListening(false)}};
  r.start();
 }catch{recognition=null;setListening(false);status(t('assistant.voiceError'))}
}
document.addEventListener('click',ev=>{
 const b=ev.target.closest('[data-assistant]');if(!b)return;
 if(b.dataset.assistant==='open')openCoachChat();
 else if(b.dataset.assistant==='updates')open();
 else if(b.dataset.assistant==='close')close();
 else if(b.dataset.assistant==='mic')listen();
 else if(b.dataset.assistant==='example'){const key=examples[Number(b.dataset.index)];if(!key)return;dlg.querySelector('textarea').value=t(key);prepare()}
 else if(b.dataset.assistant==='review'&&draft){const command=draft;close();openDraft(command)}
});
