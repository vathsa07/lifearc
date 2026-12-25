import {t} from './copy/index.js';
import {parseAssistant} from './assistant-rules.js';
import {icon} from './components/icons.js';
import {openCoachChat} from './coach-chat.js';
import {VOICE_SECONDS,VOICE_MAX_CAPTURE_BYTES,voiceWav} from './voice-rules.js';
let sendOnStop=false;
let dlg=null,recognition=null,recorder=null,stream=null,recordTimer=null,requestAbort=null,wav=null,phase='idle',session=0,draft=null,openDraft=()=>{};
const escape=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const mascot=(large=false)=>'<span class="arc-buddy'+(large?' arc-buddy-large':'')+'" aria-hidden="true"><span class="arc-buddy-antenna"></span><span class="arc-buddy-face"><i></i><i></i><b></b></span></span>';
export function configureAssistant(open){openDraft=open}
export function assistantCard(){return '<button type="button" class="assistant-launch" data-assistant="open">'+mascot()+'<span><strong>'+t('coach.title')+'</strong><small>'+t('coach.cardHelp')+'</small></span><span class="assistant-mic-icon">'+icon('MessageCircle')+'</span></button>'}
// The shared authenticated shell owns a single launcher; the legacy card remains available.
export function assistantLauncher(){return '<button type="button" class="coach-fab" data-assistant="open" aria-haspopup="dialog" aria-label="'+escape(t('coach.launch'))+'" title="'+escape(t('coach.launch'))+'">'+mascot()+'<span class="coach-fab-label">'+escape(t('coach.shortName'))+'</span></button>'}
export function openAssistantUpdates(){open()}
export function closeAssistantUpdates(){close()}
const examples=['assistant.exampleRoutine','assistant.exampleExpense','assistant.exampleHabit','assistant.exampleFocus','assistant.exampleBudget','assistant.exampleHabitCheck','assistant.exampleGoal','assistant.exampleIncome','assistant.exampleMood'];
const speech=()=>globalThis.SpeechRecognition||globalThis.webkitSpeechRecognition;
const audioContext=()=>globalThis.AudioContext||globalThis.webkitAudioContext;
const canCapture=()=>!!(globalThis.navigator?.mediaDevices?.getUserMedia&&globalThis.MediaRecorder&&audioContext());
const tr=(k,p)=>t('assistant.'+k,p);
function pageMatches(){
 if(document.documentElement.dataset.lifearcAuth!=='google')return true;
 try{const uid=document.querySelector('meta[name="lifearc-account"]')?.content;return !!uid&&uid===localStorage.getItem('lifearc.cloudflare.account')}catch{return false}
}
function active(id){return id===session&&!!dlg?.open&&pageMatches()}
function releaseMic(){if(stream){stream.getTracks().forEach(track=>track.stop());stream=null}}
function clearTimer(){clearTimeout(recordTimer);recordTimer=null}
function stop(){
 session++;clearTimer();if(requestAbort){requestAbort.abort();requestAbort=null}
 if(recognition){try{recognition.abort()}catch{}recognition=null}
 if(recorder){const r=recorder;recorder=null;try{if(r.state!=='inactive')r.stop()}catch{}}
 releaseMic();sendOnStop=false;wav=null;phase='idle';paintVoice()
}
function close(){stop();draft=null;if(dlg?.open)dlg.close();if(dlg)dlg.innerHTML=''}
function status(key,params){const el=dlg?.querySelector('.assistant-status');if(el)el.textContent=key?tr(key,params):''}
function paintVoice(){
 if(!dlg)return;
 dlg.classList.toggle('listening',phase==='recording'||phase==='browser');
 const mic=dlg.querySelector('[data-assistant=mic]'),browser=dlg.querySelector('[data-assistant=browser]'),transcribe=dlg.querySelector('[data-assistant=transcribe]'),discard=dlg.querySelector('[data-assistant=discard]'),prepareButton=dlg.querySelector('[data-assistant-prepare]');
 const busy=['requesting','processing','transcribing'].includes(phase);
 if(mic){mic.disabled=busy||(!canCapture()&&!speech())||(canCapture()&&phase==='browser');mic.setAttribute('aria-pressed',String(phase==='recording'||(!canCapture()&&phase==='browser')));mic.querySelector('span').textContent=tr(canCapture()?(phase==='recording'?'stopTranscribe':phase==='ready'?'recordAgain':'recordVoice'):(phase==='browser'?'stop':'speak'))}
 if(browser){browser.hidden=!canCapture()||!speech();browser.disabled=busy||phase==='recording';browser.textContent=tr(phase==='browser'?'stop':'browserVoice');browser.setAttribute('title',tr('browserPrivacy'))}
 if(transcribe){transcribe.hidden=phase!=='ready';transcribe.disabled=busy}
 if(discard)discard.hidden=!['requesting','recording','processing','ready','transcribing','browser'].includes(phase);
 if(prepareButton)prepareButton.disabled=busy||phase==='browser'||phase==='recording';
}
function open(){
 if(!pageMatches()){location.reload();return}
 if(!dlg){
  dlg=document.createElement('dialog');dlg.className='assistant-dialog';dlg.setAttribute('aria-label',tr('title'));document.body.append(dlg);
  dlg.addEventListener('close',()=>{if(!dlg.open){stop();draft=null;dlg.innerHTML=''}})
 }
 stop();draft=null;
 dlg.innerHTML='<div class="assistant-head">'+mascot()+'<div><h2>'+tr('title')+'</h2></div><button type="button" class="iconbtn" data-assistant="close" autofocus aria-label="'+t('common.close')+'">'+icon('X')+'</button></div>'+
 '<form class="assistant-form"><div class="assistant-voice-main"><button type="button" class="primary assistant-record" data-assistant="mic" aria-pressed="false">'+icon('Mic')+'<span>'+tr('recordVoice')+'</span></button><p class="assistant-privacy">'+tr(canCapture()?'recordPrivacy':speech()?'voicePrivacy':'voiceUnsupported')+'</p></div>'+
 '<div class="assistant-transcribe-actions"><button type="button" class="primary" data-assistant="transcribe" hidden>'+icon('ArrowRight')+tr('transcribe')+'</button><button type="button" class="plain" data-assistant="discard" hidden>'+tr('discardVoice')+'</button></div>'+
 '<div class="assistant-type-row"><label><span class="coach-sr-only">'+tr('updateLabel')+'</span><textarea name="update" rows="2" maxlength="420" placeholder="'+escape(tr('exampleExpense'))+'"></textarea></label><button data-assistant-prepare class="secondary" type="submit" aria-label="'+tr('prepare')+'" title="'+tr('prepare')+'">'+icon('ArrowRight')+'</button></div></form>'+
 '<p class="assistant-status" role="status" aria-live="polite"></p><div class="assistant-preview" hidden></div>'+
 '<div class="assistant-quick-links"><button type="button" class="plain" data-assistant="ask">'+tr('askBuddy')+'</button><details class="assistant-examples"><summary>'+tr('try')+'</summary>'+examples.map((key,i)=>'<button class="secondary" type="button" data-assistant="example" data-index="'+i+'">'+escape(t(key))+'</button>').join('')+'</details></div>'+
 '<details class="assistant-options"><summary>'+tr('voiceOptions')+'</summary><button type="button" class="plain assistant-browser" data-assistant="browser" hidden>'+tr('browserVoice')+'</button><p class="assistant-browser-note assistant-privacy">'+tr('browserPrivacy')+'</p><p class="assistant-privacy">'+tr('keyboardVoice')+' <a href="https://developers.cloudflare.com/workers-ai/platform/data-usage/" target="_blank" rel="noopener noreferrer">'+t('coach.providerPrivacy')+'</a></p></details>';

 if(!dlg.open)dlg.showModal();paintVoice();
 dlg.querySelector('form').addEventListener('submit',ev=>{ev.preventDefault();ev.stopPropagation();prepare()});
 dlg.querySelector('textarea').addEventListener('input',()=>{draft=null;dlg.querySelector('.assistant-preview').hidden=true;if(phase==='idle')status('')});
}
function prepare(){
 if(!dlg?.open||!pageMatches())return;
 stop();renderDraft();
}
function renderDraft(){
 const value=dlg.querySelector('textarea').value;draft=parseAssistant(value);
 const root=dlg.querySelector('.assistant-preview');root.hidden=!draft;
 if(!draft){status('notUnderstood');return}
 status('');
 const labels={expense:'expense',income:'income',checkin:'checkin',habit:'habit',goal:'goal',win:'win',habits:'openHabits',goals:'openGoals',money:'openMoney',budget:'budgetDraft',focus:'focusDraft',routine:'openRoutine','routine-add':'routineDraft','habit-check':'habitCheck','routine-check':'routineCheck','goal-step':'goalStep'};
 const detail=[draft.amount?'₹'+Number(draft.amount).toLocaleString('en-IN',{maximumFractionDigits:2}):'',draft.amount&&draft.category?draft.category:'',draft.name||'',draft.time||'',draft.schedule?t('routine.'+draft.schedule):'',draft.minutes?tr('timerMinutes',{count:draft.minutes}):'',draft.type==='checkin'?draft.note:''].filter(Boolean).map(escape).join(' · ');
 root.innerHTML='<strong>'+tr(labels[draft.type])+'</strong>'+(detail?'<p>'+detail+'</p>':'')+'<button type="button" class="primary" data-assistant="review">'+tr('review')+'</button>';
}
function transcript(value){
 const text=String(value||'').trim().slice(0,420);if(!text){status('voiceNoSpeech');return}
 dlg.querySelector('textarea').value=text;renderDraft()
}
function micError(err){
 const name=err?.name||err;
 return ['NotAllowedError','SecurityError','not-allowed','service-not-allowed'].includes(name)?'micDenied':['NotFoundError','DevicesNotFoundError','audio-capture'].includes(name)?'micMissing':['NotReadableError','TrackStartError'].includes(name)?'micBusy':name==='no-speech'?'voiceNoSpeech':name==='network'?'voiceNetwork':'voiceRecordingError'
}
async function convertClip(blob){
 const Ctx=audioContext(),ctx=new Ctx();
 try{
  const decoded=await ctx.decodeAudioData(await blob.arrayBuffer());
  const channels=Array.from({length:decoded.numberOfChannels},(_,i)=>decoded.getChannelData(i));
  return voiceWav(channels,decoded.sampleRate)
 }finally{try{await ctx.close()}catch{}}
}
function stopRecording(sendAfterStop=false){
 if(recorder?.state==='recording'){
  clearTimer();if(sendAfterStop)sendOnStop=true;phase='processing';paintVoice();status('processingVoice');
  try{recorder.stop()}catch{stop();status('voiceRecordingError')}
 }
}
async function record(){
 if(phase==='recording'){stopRecording(true);return}
 if(!canCapture()){if(speech())listenBrowser();else status('voiceUnsupported');return}
 if(!['idle','ready'].includes(phase)||!pageMatches())return;
 stop();draft=null;dlg.querySelector('.assistant-preview').hidden=true;const id=session;phase='requesting';paintVoice();status('recordRequest');
 try{
  const captured=await navigator.mediaDevices.getUserMedia({audio:{channelCount:1,echoCancellation:true},video:false});
  if(!active(id)||document.hidden){captured.getTracks().forEach(track=>track.stop());if(active(id)){stop();status('recordDiscarded')}return}
  stream=captured;
  const mime=['audio/webm;codecs=opus','audio/mp4','audio/ogg;codecs=opus','audio/webm'].find(x=>MediaRecorder.isTypeSupported?.(x));
  let r;try{r=new MediaRecorder(stream,mime?{mimeType:mime,audioBitsPerSecond:32000}:{audioBitsPerSecond:32000})}catch{r=new MediaRecorder(stream)}
  recorder=r;const parts=[];let size=0;
  r.ondataavailable=ev=>{if(!active(id)||!ev.data?.size)return;size+=ev.data.size;if(size>VOICE_MAX_CAPTURE_BYTES){stop();status('voiceRecordingError');return}parts.push(ev.data)};
  r.onerror=()=>{if(active(id)){stop();status('voiceRecordingError')}};
  r.onstop=async()=>{
   if(!active(id))return;clearTimer();recorder=null;releaseMic();phase='processing';paintVoice();status('processingVoice');
   try{
    const clip=new Blob(parts,{type:r.mimeType||parts[0]?.type||''});if(!clip.size)throw Error('empty');
    const converted=await convertClip(clip);if(!active(id))return;
    if(!converted){stop();status('voiceNoSpeech');return}
    wav=converted;phase='ready';paintVoice();status('clipReady');if(sendOnStop){sendOnStop=false;transcribeRecording()}
   }catch{if(active(id)){stop();status('voiceRecordingError')}}
  };
  r.start();phase='recording';paintVoice();status('recording',{count:VOICE_SECONDS});recordTimer=setTimeout(()=>{if(active(id))stopRecording()},VOICE_SECONDS*1000);
 }catch(err){if(active(id)){stop();status(micError(err))}}
}
async function transcribeRecording(){
 if(phase!=='ready'||!wav||!pageMatches())return;
 const id=session,abort=new AbortController();requestAbort=abort;phase='transcribing';paintVoice();status('transcribing');
 const timeout=setTimeout(()=>abort.abort(),30000);
 try{
  const res=await fetch('/api/coach/transcribe',{method:'POST',headers:{'Content-Type':'audio/wav','X-LifeArc-Voice-Consent':'yes'},credentials:'same-origin',cache:'no-store',signal:abort.signal,body:wav});
  if(!active(id))return;
  if(!res.ok){phase='ready';paintVoice();status(res.status===429?'voiceServiceBusy':res.status===422?'voiceNoSpeech':'voiceServiceError');return}
  const result=await res.json();if(!active(id))return;
  if(typeof result.transcript!=='string'||!result.transcript.trim())throw Error('no transcript');
  stop();transcript(result.transcript)
 }catch{if(active(id)){phase='ready';paintVoice();status('voiceServiceError')}}
 finally{clearTimeout(timeout);if(requestAbort===abort)requestAbort=null}
}
function listenBrowser(){
 if(phase==='browser'&&recognition){
  // stop() collects the last spoken phrase; abort() would discard it.
  try{recognition.stop();status('processingVoice')}catch{stop();status('voiceRecordingError')}return
 }
 if(!speech()||!['idle','ready'].includes(phase)){status('voiceUnavailable');return}
 stop();draft=null;dlg.querySelector('.assistant-preview').hidden=true;const id=session,Speech=speech();phase='browser';paintVoice();status('recordRequest');let received=false,error=false;
 try{
  const r=new Speech();recognition=r;r.lang='en-IN';r.continuous=false;r.interimResults=false;r.maxAlternatives=1;
  r.onstart=()=>{if(active(id)){status('listening');clearTimer();recordTimer=setTimeout(()=>{if(active(id))try{r.stop()}catch{stop();status('voiceListeningEnded')}},VOICE_SECONDS*1000)}};
  r.onresult=ev=>{if(active(id)){const value=Array.from(ev.results||[]).map(x=>x?.[0]?.transcript||'').join(' ').trim();if(value){received=true;transcript(value)}}};
  r.onerror=ev=>{if(active(id)){error=true;status(micError(ev.error));clearTimer();recognition=null;phase='idle';paintVoice()}};
  r.onend=()=>{if(active(id)){clearTimer();recognition=null;phase='idle';paintVoice();if(!received&&!error)status('voiceListeningEnded')}};
  recordTimer=setTimeout(()=>{if(active(id)&&recognition===r){stop();status('voiceListeningEnded')}},8000);r.start()
 }catch(err){if(active(id)){stop();status(micError(err))}}
}
if(typeof document!=='undefined'){
 document.addEventListener('click',ev=>{
  const b=ev.target.closest('[data-assistant]');if(!b)return;
  const action=b.dataset.assistant;if(action==='open'){openCoachChat();return}if(action==='updates'){open();return}if(!dlg?.open)return;
  if(action==='close'){close();return}
  if(!pageMatches()){close();location.reload();return}
  if(action==='mic')record();
  else if(action==='browser')listenBrowser();
  else if(action==='transcribe')transcribeRecording();
  else if(action==='discard'){stop();status('recordDiscarded')}
  else if(action==='example'){const key=examples[Number(b.dataset.index)];if(!key)return;dlg.querySelector('textarea').value=t(key);prepare()}
  else if(action==='ask'){const question=dlg.querySelector('textarea').value.trim();close();openCoachChat(question)}
  else if(action==='review'&&draft){const command=draft;close();openDraft(command)}
 });
 document.addEventListener('visibilitychange',()=>{if(document.hidden&&dlg?.open&&['recording','browser'].includes(phase)){stop();status('recordDiscarded')}});
 globalThis.addEventListener?.('storage',event=>{if(event.key==='lifearc.cloudflare.account'&&!pageMatches())close()});
}
