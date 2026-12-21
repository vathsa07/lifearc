import {analyticsTrack,analyticsSetConsent,analyticsConsent,analyticsVisit,analyticsIsAdmin} from './analytics.js';
import {FOCUS_CHOICES,mapTab} from './experience-rules.js';
import {initExperience,resetExperience,chooseFocus,experienceFocus,experiencePreferred,focusField,focusLabel,markExistingAccount,updateExperience,featureEnabled,featureList,enablePrivateTool,restoreExtras,applyFeatures} from './experience.js';
import {configureShareCard} from './share-card.js';
import {communityPage,refreshCommunity} from './community.js';
import {lifePage,lifeSelect,refreshLife,refreshLifeSummary,lifeOnboardField,lifeFirstHabit,lifeDeviceExport,clearLifeCache} from './life-hub.js';
import {calendarPage} from './calendar.js';
import {arcToday,arcProgressOverview,arcHistoryPage,arcSettingsLinks,arcAccountHistory,arcCircle,arcCircleRefresh,arcExplore,arcHome,arcMe,refreshArc,arcExport,clearArcLocal,arcPaint,arcSignedIn,arcProfile,arcSaveProfile,arcDays,arcSeasonPage,arcEvolutionCard,arcWornBadge} from './arc2.js';
import {homeCard,homePage,refreshHome} from './home.js';
import {adventureCard,adventurePage,refreshAdventures} from './adventures.js';
import {worldCard,worldPage,worldAura,equipAura,clearWorld} from './arc-world.js';
import {progressCard,progressPage,refreshProgress} from './public-progress.js';
import {dailyHub,winCard,circleWins,reminderCard,clearDaily,startGame} from './daily-hub.js';
import {ERAS,CLOCK,PARTY,TWISTS,dailyIndex,cleanPlay} from './era.js';
import {ARC_FASHION as FITS,arcFitOwned} from './arc-rules.js';
import {FORMS,SEASONS,QUESTS,SIDE,ALL,dayKey,seasonInfo,freshState,stats,done,daily,complete,reveal,seasonForms,safeState,INTERESTS,cleanInterests,streak,COLLECTIBLES,collectibleStatus,openCollectible,equipCollectible} from './engine.js';
const KEY='lifearc.v1', MODE_KEY='lifearc.serverMode.v1';
let serverMode=false,user=null,serverDay=null,remoteGuild=null,guildLoaded=false,authMode='register',busy=false,booting=true,bootError='',guildError='';
let guildRefreshTimer=null,dayRefreshTimer=null,guildRevision=0,stateRevision=0;
let proofDraft=null,proofRevision=0;
const MAX_INPUT=5*1024*1024,MAX_PROOF=300*1024,MAX_DIMENSION=1600;
const indiaDate=()=>{const parts=new Intl.DateTimeFormat('en-IN',{timeZone:'Asia/Kolkata',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(new Date());const v=t=>parts.find(p=>p.type===t)?.value;return v('year')+'-'+v('month')+'-'+v('day')};
let state;try{state=safeState(JSON.parse(localStorage.getItem(KEY)))}catch{state=freshState()}
initExperience(!!state.profile.consent);
const presentationOf=v=>v==='female'?'female':'male';
const play=()=>state.play=cleanPlay(state.play);
const identity=()=>{const p=arcProfile(),v=p?{...state.profile,name:p.alias,avatar:p.fit,characterPresentation:p.model,era:p.era,reminder:p.reminder}:{...state.profile,era:play().era,reminder:state.reminder};return {...v,avatar:arcFitOwned(v.avatar,arcDays())?v.avatar:'iris'}};
configureShareCard(()=>({fit:identity().avatar,model:identity().characterPresentation}));
async function syncLook(patch={}){const p=identity();return arcSaveProfile({alias:p.name,model:presentationOf(p.characterPresentation),fit:p.avatar,era:p.era,reminder:p.reminder||'',...patch})}
async function changeLook(patch,local,after){if(arcSignedIn()){if(busy)return;busy=true;try{await syncLook(patch);after()}catch(ex){toast(ex.message)}finally{busy=false}}else{local();save();after()}}

let activeTwist=0,partyIndex=0,memory=null,memoryTimeout=null;
let selectedPresentation=state.profile.characterPresentation?presentationOf(state.profile.characterPresentation):'female';
let onboardingStep=1, onboardingName='', onboardingInterests=[];
let tab='today', selected=state.profile.avatar, timerTicker=null, previewURL=null, toastTimer;
let communityOpened=false;const sharedCommunity=new URLSearchParams(location.search).has('buddy')||new URLSearchParams(location.search).get('community')==='1';
const sharedGame=new URLSearchParams(location.search).get('game'),sharedAdventure=new URLSearchParams(location.search).get('adventure')==='1',sharedHome=new URLSearchParams(location.search).get('home')==='1';let sharedOpened=false,adventureOpened=false,homeOpened=false,adventureRefreshTimer=null,homeRefreshTimer=null;
const app=document.querySelector('#app'), modal=document.querySelector('#modal');
const e=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const fmt=n=>Number(n).toLocaleString('en-IN');
const date=()=>serverMode?(serverDay||indiaDate()):dayKey();
const nav=[['today','⌂','Today'],['progress','▧','Progress'],['guild','♡','Crew'],['me','◎','Character']];
function save(){if(serverMode)return true;try{localStorage.setItem(KEY,JSON.stringify(state));return true}catch{toast('Storage is unavailable. Progress can only be kept in this session.');return false}}
function toast(t){const el=document.querySelector('#toast');el.textContent=t;el.classList.add('visible');clearTimeout(toastTimer);toastTimer=setTimeout(()=>el.classList.remove('visible'),3200)}
function brand(){return '<div class="brand arc2-brand"><span class="brandmark" aria-hidden="true">✦</span><span>life<span>arc.</span></span></div>'}
function navHTML(cls){const group=({plan:'progress',calendar:'progress',history:'progress',community:'guild',growth:'today',world:'me',adventure:'guild',wins:'guild','shared-home':'guild',home:'me',hero:'me',season:'me',profile:'settings',extras:'settings'})[tab]||tab;return '<nav class="'+cls+'" aria-label="Main navigation">'+nav.map(([id,icon,n])=>'<button data-nav="'+id+'" '+(group===id?'class="active" aria-current="page"':'')+'><span class="glyph" aria-hidden="true">'+icon+'</span><span>'+n+'</span></button>').join('')+'</nav>'}

function avatar(form=stats(state,date()).form,style=identity().avatar,presentation=presentationOf(identity().characterPresentation)){
 const fit=FITS.find(x=>x.id===style)||FITS[0],model=presentationOf(presentation), cosmetic=serverMode?null:collectibleStatus(state).equipped, aura=worldAura(state.completions),keepsake=arcWornBadge();
 return '<div class="fashion-avatar '+(fit.atlas==='couture'?'couture-avatar ':'')+(cosmetic?'fashion-equipped':'')+(aura?' world-aura-equipped':'')+'" style="--fit-x:'+fit.x+'%;--fit-y:'+(model==='female'?'0%':'100%')+';--fit-color:'+fit.color+(cosmetic?';--cosmetic:'+cosmetic.color:'')+(aura?';--world-aura:'+aura.aura:'')+'" role="img" aria-label="'+e(model+' avatar wearing '+fit.name+(cosmetic?', '+cosmetic.name+' equipped':'')+(aura?', '+aura.name+' aura':'')+(keepsake?', '+keepsake.name+' keepsake':''))+'"><div class="fashion-sprite"></div>'+(cosmetic?'<span class="fashion-badge" title="'+e(cosmetic.name)+'">'+cosmetic.glyph+'</span>':'')+(keepsake?'<span class="arc3-worn-crest" style="--season:'+keepsake.color+'" title="'+e(keepsake.name+' keepsake')+'">'+keepsake.glyph+'</span>':'')+'</div>'
}
function bar(value){return '<div class="bar" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="'+Math.round(Math.max(0,Math.min(100,value)))+'"><i style="width:'+Math.max(0,Math.min(100,value))+'%"></i></div>'}
function picker(compact=false){
 const options=FITS.filter(f=>!state.profile.consent?!f.cost:arcFitOwned(f.id,arcDays()));
 const clothes='<div class="picker-label">Choose your fit</div><div class="avatar-picker fit-picker" role="group" aria-label="Outfit">'+options.map(f=>'<button type="button" data-avatar="'+f.id+'" class="'+(selected===f.id?'selected':'')+'" aria-pressed="'+(selected===f.id)+'"><span class="fit-thumb '+(f.atlas==='couture'?'couture-thumb':'')+'" style="--fit-x:'+f.x+'%;--fit-y:'+(selectedPresentation==='female'?'0%':'100%')+'"></span><span>'+f.name+'</span></button>').join('')+'</div>';
 const models=serverMode?'':'<div class="picker-label">Character model</div><div class="model-picker fashion-models" role="group" aria-label="Character model">'+[['female','Female'],['male','Male']].map(([id,name])=>'<button type="button" data-presentation="'+id+'" class="'+(selectedPresentation===id?'selected':'')+'" aria-pressed="'+(selectedPresentation===id)+'"><strong>'+name+'</strong><small class="model-status">'+(selectedPresentation===id?'Selected':'Select')+'</small></button>').join('')+'</div>';
 return models+(compact?'<details class="life-fit-details"><summary>Choose an outfit (optional)</summary>'+clothes+'</details>':clothes)
}
function refreshAvatarPicker(){
 document.querySelectorAll('[data-avatar]').forEach(x=>{const match=x.dataset.avatar===selected;x.classList.toggle('selected',match);x.setAttribute('aria-pressed',String(match))});
 document.querySelectorAll('[data-presentation]').forEach(x=>{const match=x.dataset.presentation===selectedPresentation;x.classList.toggle('selected',match);x.setAttribute('aria-pressed',String(match));const status=x.querySelector('.model-status');if(status)status.textContent=match?'Selected':'Select'});
 document.querySelectorAll('.fit-thumb').forEach(x=>x.style.setProperty('--fit-y',selectedPresentation==='female'?'0%':'100%'));
 const a=document.querySelector('#onboard-avatar,#profile-avatar,#closet-avatar');if(a)a.innerHTML=avatar(stats(state,date()).form,selected,selectedPresentation)
}
function charter(){return '<p>LifeArc celebrates safe, voluntary real-life progress. Your health, consent and privacy come first.</p><ul><li>Skip, substitute, pause or rest at any time, without penalties.</li><li>No danger, threats, harassment, coercion, illegal acts, extreme exercise, restrictive dieting or sleep deprivation.</li><li>Respect other people’s consent; do not share private data or photos.</li><li>XP and characters never determine your worth. Purchases will be optional and cosmetic only.</li></ul><p class="muted">Prototype charter, not final legal terms.</p>'}
function interestPicker(values=[]){return '<div class="interest-grid">'+INTERESTS.map(i=>'<label class="interest-choice"><input type="checkbox" name="interest" value="'+i.id+'" '+(values.includes(i.id)?'checked':'')+'><span><span aria-hidden="true">'+i.icon+'</span>'+i.label+'</span></label>').join('')+'</div>'}
function localOnboarding(){
 app.innerHTML='<main class="onboarding arc2-onboarding">'+brand()+'<div class="arc2-onboard-intro"><span class="arc2-kicker">YOUR LIFE. YOUR ERA.</span><h1>Small steps.<br><em>Big things.</em></h1><p>Do one real thing a day, grow your character, with up to 3 friends.</p></div><form id="setup-arc" class="card setup-card"><div id="onboard-avatar">'+avatar(FORMS[0],selected,selectedPresentation)+'</div><label class="field">Your name<input name="name" maxlength="25" placeholder="Your nickname" required autocomplete="nickname"></label>'+picker(true)+focusField()+'<details class="step-starter"><summary>Start a habit (optional)</summary>'+lifeOnboardField()+'</details><label class="choice step-consent"><input name="analytics" type="checkbox"> Share anonymous usage counts to help improve LifeArc. Optional; switch off anytime in Settings.</label>'+'<label class="choice"><input name="adult" type="checkbox" required> I am 18 or older.</label><label class="choice"><input name="consent" type="checkbox" required> I agree to safe, voluntary quests.</label><button type="button" class="plain" data-action="charter">Read the rules</button><button class="arc2-primary" type="submit">Start my arc ✦</button><small>Play solo first. Sign in later for shared wins and friends.</small></form></main>';
}
function onboarding(){
 if(!serverMode){localOnboarding();return}
 const logging=serverMode&&authMode==='login';
 const fields=serverMode?'<label class="field">Email<input name="email" type="email" required autocomplete="email" placeholder="you@example.com" maxlength="254"></label><label class="field">Password<input name="password" type="password" '+(logging?'':'minlength="10"')+' maxlength="128" required autocomplete="'+(logging?'current-password':'new-password')+'"></label>'+(logging?'':'<small>At least 10 characters. Use a unique password.</small>'):'';
 const identity=logging?'':'<div id="onboard-avatar">'+avatar(FORMS[0],selected,selectedPresentation)+'</div>'+picker()+'<label class="field">Player name<input id="name" name="name" maxlength="25" placeholder="Your alias" required autocomplete="nickname"></label><div class="notice">Choose your free full-body character and outfit. You can switch either whenever you like. Personalised selfie-to-anime generation is planned; no selfie is requested at sign-up.</div>';
 app.innerHTML='<main class="onboarding">'+brand()+'<div class="eyebrow">'+(logging?'Continue your journey':'Begin your journey')+'</div><h1>'+ (logging?'Welcome back.':'Become your own hero.')+'</h1><p class="muted">Choose your look, start small, and earn character forms through genuine real-world progress.</p>'+(serverMode?'<div class="notice">Account mode · progress is saved on this server. This is a closed-beta prototype.</div>':'')+'<form id="onboard" class="card">'+identity+fields+(logging?'':'<label class="choice"><input id="age" name="adult" type="checkbox" required> I am 18 or older.</label><label class="choice"><input name="consent" type="checkbox" required> I agree to the player charter: all quests are safe and voluntary.</label><button type="button" class="plain" data-action="charter">Read the player charter</button>')+'<button class="primary" type="submit">'+(logging?'Sign in':serverMode?'Create account ↗':'Start my arc ↗')+'</button>'+(serverMode?'<button type="button" class="secondary" data-action="auth-toggle">'+(logging?'Create an account':'Already have an account? Sign in')+'</button><small>No email verification or password recovery in this prototype. Keep your credentials safe.</small>':'<small>Local prototype. Data stays in this browser; no account is created.</small>')+'</form></main>';
}
function proofStatus(id){
 const completion=state.completions.find(x=>x.id===id&&x.day===date());
 const receipt=completion?.proof;
 return receipt?.status==='submitted-unverified'?(receipt.source==='local-preview'?'Proof saved · unverified':'Submitted · unverified'):'Previously recorded';
}
function questIcon(q){return q?.id==='gym'?'<div class="qicon quest-icon gym-icon" aria-hidden="true"><i class="dumbbell"></i></div>':'<div class="qicon quest-icon" aria-hidden="true">'+e(q?.icon||'✧')+'</div>'}
function questCard(q,s){const finished=done(state,q.id,date());return '<article class="quest simple-quest">'+questIcon(q)+'<div class="qbody"><div class="qtitle">'+e(q.title)+(q.adventure?'<span class="adventure-tag">Adventure</span>':'')+'</div><div class="meta">'+q.mins+' min <span class="quest-xp">+'+q.xp+' XP</span></div></div><div class="qactions">'+(finished?'<div class="proof-complete"><span class="done">✓ Done</span><small>'+e(proofStatus(q.id))+'</small></div>':'<button class="secondary swap-quest" data-action="skip" data-id="'+q.id+'" aria-label="Swap '+e(q.title)+'" title="Swap quest">↻</button><button class="primary" data-action="quest" data-id="'+q.id+'">Start</button>')+'</div></article>'}
function collectionCard(){
 if(serverMode)return '';
 const c=collectibleStatus(state);
 const next=c.next, ready=c.ready.length;
 return '<section class="loot-card '+(ready?'loot-ready':'')+'"><div class="loot-chest" aria-hidden="true"><i></i><b>✦</b></div><div class="loot-copy"><strong>'+(ready?'Reward ready!':next?'Your next treasure':'Collection complete')+'</strong><small>'+(ready?ready+' unlocked · open anytime':next?(c.days===0?'Finish any quest to unlock':(next.day-c.days)+' more active day'+(next.day-c.days===1?'':'s')+' to unlock'):c.owned.length+' / '+COLLECTIBLES.length+' collected')+'</small>'+(!ready&&next?bar(c.days/next.day*100):'')+'</div><button class="'+(ready?'primary':'secondary')+'" data-action="'+(ready?'open-loot':'collection')+'">'+(ready?'Open':'View')+'</button></section>';
}
function collectionBody(){
 const c=collectibleStatus(state);
 return '<div class="collection-head"><strong>'+c.owned.length+' / '+COLLECTIBLES.length+' collected</strong><small>Earn through active days. No streak required; rewards never expire.</small></div>'+(c.ready.length?'<button class="primary" data-action="open-loot">Open earned reward ('+c.ready.length+')</button>':'')+'<div class="collect-grid">'+COLLECTIBLES.map(item=>{
 const owned=c.owned.some(x=>x.id===item.id), equipped=c.equipped?.id===item.id;
 return '<div class="collect-item '+(owned?'owned':'locked')+'" style="--collect:'+item.color+'"><div class="collect-glyph" aria-hidden="true">'+(owned?item.glyph:'?')+'</div><strong>'+e(owned?item.name:'Mystery '+item.type.toLowerCase())+'</strong><small>'+(owned?item.type:item.day+' active day'+(item.day===1?'':'s'))+'</small>'+(owned?'<button class="secondary" data-action="equip-loot" data-id="'+item.id+'" '+(equipped?'disabled':'')+'>'+(equipped?'Equipped':'Equip')+'</button>':'')+'</div>';
 }).join('')+'</div>'+(c.equipped?'<button class="secondary" data-action="unequip-loot">Remove current cosmetic</button>':'');
}
function adventureJournal(){
 const entries=state.completions.filter(c=>ALL.find(q=>q.id===c.id)?.adventure||c.id.startsWith('side-')).slice().reverse();
 return '<details class="quiet-details"><summary>Adventure memories ('+entries.length+')</summary>'+(entries.length?'<div class="memory-list">'+entries.slice(0,30).map(c=>{const q=ALL.find(q=>q.id===c.id);return '<div>'+questIcon(q)+'<span><strong>'+e(q.title)+'</strong><small>'+e(c.day)+' · +'+c.xp+' XP</small></span></div>'}).join('')+'</div>':'<p class="muted">Your completed adventures will appear here.</p>')+'</details>';
}
function growth(){
 const s=stats(state,date()), qs=daily(state,date()), finished=s.today.filter(x=>!x.id.startsWith('side-')).length, side=SIDE.find(q=>q.id===state.revealed[date()]), run=streak(state,date());
 return '<button class="simple-link back-link" data-nav="today">‹ Today</button><div class="today-greeting"><div><div class="date-small">'+new Intl.DateTimeFormat('en-IN',{weekday:'long',day:'numeric',month:'short'}).format(new Date())+'</div><h1>Hey, '+e(state.profile.name)+'!</h1></div><button class="streak-chip" data-action="streak-info" aria-label="Active day streak">🔥 <b>'+run+'</b> day'+(run===1?'':'s')+'</button></div><section class="hero today-hero"><div class="info"><div class="level-tag">LEVEL '+s.level+'</div><h2>'+e(s.form.name)+'</h2><div class="xp-line"><strong>'+fmt(s.xp)+' XP</strong><small>'+(250-s.levelXP)+' to next level</small></div>'+bar(s.levelXP/250*100)+'<button class="simple-link" data-nav="hero">My hero</button></div>'+avatar(s.form)+'</section>'+collectionCard()+'<div class="sectiontop today-section"><div><h2>Today’s quests</h2><p class="muted">'+(finished===3?'All done! Enjoy the rest of your day.':'Choose a challenge and earn XP.')+'</p></div><span class="quest-count">'+finished+'/3 done</span></div><div class="daily-track" aria-label="'+finished+' of 3 quests complete">'+[0,1,2].map(i=>'<i class="'+(i<finished?'filled':'')+'"></i>').join('')+'</div><div class="questlist">'+qs.map(q=>questCard(q,s)).join('')+(!qs.length?'<div class="notice">Nothing left today. Rest or try again.</div><button class="secondary" data-action="restore">Show quests again</button>':'')+'</div><div class="hidden mystery-card">'+questIcon(side)+'<div class="content"><h3>'+e(side?side.title:'Mystery mission')+'</h3><div class="meta">'+e(side?'Reward: '+side.reward:'A surprise activity')+'</div></div>'+(side?(done(state,side.id,date())?'<span class="done">✓ Done</span>':'<button class="primary" data-action="quest" data-id="'+side.id+'">Start</button>'):'<button class="primary" data-action="reveal">Reveal</button>')+'</div><details class="quiet-details"><summary>How do quests work?</summary><p>Choose a quest, do it in real life, then add a photo or screenshot to earn XP. You can swap or skip anything. Proof is not verified in this demo.</p></details>';
}
function clockCard(){
 const i=dailyIndex(date(),CLOCK.length),q=CLOCK[i],vote=play().votes[date()],answered=Number.isInteger(vote);
 return '<section class="clock-card"><div class="clock-top"><div class="clock-icon">✦</div><div><h2>Clock it.</h2><p>Today’s dilemma</p></div><span class="clock-time">1 min</span></div><h3>'+e(q.q)+'</h3><div class="clock-options">'+q.a.map((a,j)=>'<button data-action="clock-vote" data-id="'+j+'" class="'+(answered&&vote===j?'picked':'')+'" '+(answered?'disabled':'')+'><span>'+e(a)+'</span>'+(answered&&vote===j?'<b>✓</b>':'<span class="choice-dot"></span>')+'</button>').join('')+'</div>'+(answered?'<div class="clock-answer"><strong>Your take ✦</strong><p>'+e(q.r[vote])+'</p><small>Private choice · no public ranking</small></div><button class="secondary clock-share" data-action="share-clock">Share dilemma with a friend</button>':'')+'</section>';
}
function today(){
 if(serverMode)return growth();
 const s=stats(state,date()),era=ERAS.find(x=>x.id===identity().era)||ERAS[0];
 return '<div class="era-welcome"><div><p>'+new Intl.DateTimeFormat('en-IN',{weekday:'long',day:'numeric',month:'short'}).format(new Date())+'</p><h1>Hey, '+e(state.profile.name)+'. <span>✦</span></h1></div><button class="era-change" data-action="choose-era" aria-label="Choose your era">'+era.icon+'</button></div>'+adventureCard()+homeCard()+'<section class="era-hero" style="--era-color:'+era.color+'"><div class="hero-pattern"></div><div class="era-copy"><span class="era-pill">MY ERA</span><h2>'+e(era.name.replace(' era',''))+'<br><em>era.</em></h2><p>'+e(era.line)+'</p><button class="era-cta" data-nav="hero">Style my avatar</button><button class="era-subtle" data-action="choose-era">Switch era</button></div><div class="era-model">'+avatar(s.form)+'</div><span class="era-level">✦ Level '+s.level+'</span></section>'+worldCard(state.completions)+progressCard()+dailyHub()+'<div class="play-section"><h2>Pick your vibe</h2><div class="play-tiles"><button class="play-tile twist-tile" data-action="plot-twist"><span class="tile-art">✷</span><strong>Story game</strong><small>Choose your story</small></button><button class="play-tile match-tile" data-action="memory-play"><span class="tile-art">✿</span><strong>Quick match</strong><small>Match the cards</small></button><button class="play-tile circle-tile" data-nav="guild"><span class="tile-art">♡</span><strong>My circle</strong><small>Play with friends</small></button></div></div>'+clockCard()+'<section class="own-growth"><div><strong>My growth</strong><small>Real-life goals, on your terms.</small></div><button class="secondary" data-nav="growth">Open quests</button></section>';
}
function eraBody(){const current=identity().era;return '<p class="muted">Choose how you want this chapter to feel. You can change it anytime.</p><div class="era-select-grid">'+ERAS.map(v=>'<button class="era-option '+(current===v.id?'selected':'')+'" data-action="set-era" data-id="'+v.id+'" style="--choice-color:'+v.color+'"><span>'+v.icon+'</span><strong>'+e(v.name)+'</strong><small>'+e(v.line)+'</small></button>').join('')+'</div>'}
function wardrobe(){
 const s=stats(state,date()),model=presentationOf(identity().characterPresentation),current=identity().avatar,n=arcDays();
 const tile=f=>{const owned=arcFitOwned(f.id,n);return '<button class="closet-fit '+(current===f.id?'active-fit':'')+(!owned?' arc3-locked-fit':'')+'" data-action="'+(owned?'closet-fit':'preview-fit')+'" data-id="'+f.id+'" aria-label="'+e(f.name+(owned?' — earned':' — preview, '+f.cost+' win days'))+'" aria-pressed="'+(current===f.id)+'"><span class="fit-thumb '+(f.atlas==='couture'?'couture-thumb':'')+'" style="--fit-x:'+f.x+'%;--fit-y:'+(model==='female'?'0%':'100%')+'"></span><strong>'+e(f.name)+'</strong><small>'+e(f.desc)+'</small><span class="fit-state">'+(current===f.id?'✓ Wearing':owned?'Wear this':'🔒 '+f.cost+' days · Preview')+'</span></button>'};
 return '<section class="closet-stage arc3-closet"><div class="closet-info"><span class="era-pill">YOUR CLOSET</span><h2>'+e(FITS.find(f=>f.id===current)?.name||'Lilac Club')+'</h2><p>Earn your look with real wins.</p><button class="secondary" data-action="choose-era">Choose era</button></div><div id="closet-avatar">'+avatar(s.form)+'</div></section><div class="closet-models" role="group" aria-label="Character model">'+[['female','Female model'],['male','Male model']].map(([id,label])=>'<button class="secondary '+(model===id?'active-fit':'')+'" data-action="closet-model" data-id="'+id+'" aria-pressed="'+(model===id)+'">'+label+'</button>').join('')+'</div>'+arcEvolutionCard()+'<div class="sectiontop"><h2>Earned couture</h2><small>7 · 21 · 90 win days</small></div><div class="closet-fits arc3-fits">'+FITS.filter(f=>f.cost>0).map(tile).join('')+'</div><div class="sectiontop"><h2>Starter collection</h2></div><div class="closet-fits">'+FITS.filter(f=>!f.cost).map(tile).join('')+'</div>';
}
function plotBody(result=null){const t=TWISTS[activeTwist%TWISTS.length];return '<div class="plot-scene"><span>✷</span><h3>'+e(t.title)+'</h3><p>'+e(result===null?t.q:t.r[result])+'</p></div>'+(result===null?'<div class="clock-options">'+t.a.map((v,i)=>'<button data-action="plot-choose" data-id="'+i+'">'+e(v)+'</button>').join('')+'</div>':'<button class="primary" data-action="plot-next">Another story</button><button class="secondary" data-close>Done for now</button>')}
function partyBody(){return '<div class="party-scene"><span>♡</span><h3>'+e(PARTY[partyIndex%PARTY.length])+'</h3><small>Play together on one phone. Skip any prompt.</small></div><button class="primary" data-action="party-next">Next prompt</button><button class="secondary" data-close>Done</button>'}
const cards=['✦','✿','☾','♡','✷','◇'];
function shuffle(a){for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a}
function memoryBody(){if(!memory)return '';return '<div class="match-head"><div><strong>'+memory.matched.length/2+' / 6 pairs</strong><small>'+memory.moves+' turns</small></div><button class="secondary" data-action="memory-play">New game</button></div><div class="memory-grid">'+memory.deck.map((v,i)=>{const visible=memory.matched.includes(i)||memory.flipped.includes(i);return '<button class="memory-cell '+(visible?'revealed':'')+(memory.matched.includes(i)?' matched':'')+'" data-action="memory-flip" data-id="'+i+'" aria-label="'+(visible?v:'Hidden card '+(i+1))+'" '+(memory.matched.includes(i)||memory.flipped.includes(i)||memory.flipped.length===2?'disabled':'')+'><span>'+ (visible?v:'✧')+'</span></button>'}).join('')+'</div>'+(memory.matched.length===12?'<div class="match-win">You ate that! ✦ All pairs matched.</div><button class="primary" data-action="memory-play">Play again</button>':'<p class="muted">Flip two cards to find a matching pair. No time limit.</p>')}
function hero(){const s=stats(state,date()), rewards=[...new Set(state.completions.map(c=>SIDE.find(q=>q.id===c.id)?.reward).filter(Boolean))], seasonal=seasonForms(state);return '<div class="welcome"><div><h1>The Glow-up.</h1><p>Your style. Your story.</p></div></div>'+(!serverMode?wardrobe()+'<button class="arc3-season-link" data-feature="season" data-nav="season"><span>✦</span><div><strong>Season collection</strong><small>Your quarterly keepsakes</small></div><b>›</b></button>':'')+'<details class="arc2-details" data-feature="classic"><summary>Classic RPG progress</summary>'+worldCard(state.completions)+'<section class="hero growth-hero"><div class="info"><span class="eyebrow">Upgrade '+(s.rank+1)+' of 10</span><h2>'+e(s.form.name)+'</h2><div class="barlabel"><span>Level XP</span><span>'+s.levelXP+'/250</span></div>'+bar(s.levelXP/250*100)+'<p class="muted">'+(s.next?'Next: '+e(s.next.name)+' at '+s.next.day+' active days.':'All initial forms earned!')+'</p></div>'+avatar(s.form)+'</section>'+(!serverMode?collectionCard()+adventureJournal():'')+'<div class="sectiontop"><h2>Character upgrades</h2><small>'+s.days+' active days</small></div><div class="form-grid">'+FORMS.map((f,i)=>'<button class="form '+(i<=s.rank?'unlocked':'')+'" style="--formcolor:'+f.color+'" data-action="form" data-id="'+i+'"><span class="num">'+(i+1)+'</span><strong>'+f.name+'</strong><small>'+(i<=s.rank?'✓ Unlocked':f.day+' days')+'</small></button>').join('')+'</div><div class="sectiontop"><h2>Mystery mission rewards</h2><small>'+rewards.length+'</small></div><div class="grid2">'+(rewards.length?rewards.map(r=>'<div class="item"><div class="prop">✧</div><strong>'+e(r)+'</strong><small>Mystery mission reward</small></div>').join(''):'<div class="notice" style="grid-column:1/-1">Complete a mystery mission to earn your first item.</div>')+'</div><section class="card"><h2>Season rewards</h2>'+(seasonal.length?seasonal.map(x=>'<div class="notice">'+e(x)+' · '+SEASONS[Number(x.slice(-1))-1].reward+'</div>').join(''):'<p class="muted">Reach upgrade 10, then earn a free reward with 15 active days in a season.</p>')+'<button class="secondary" data-nav="season">View season collection</button></section></details>'}
function localGuild(){return '<div class="welcome"><div><h1>My Circle</h1><p>Good people. Better memories.</p></div></div>'+homeCard()+adventureCard()+progressCard()+' <section class="circle-party"><div><span>✦</span><h2>Pass the phone</h2><p>Funny prompts for your people. No sign-in needed.</p><button class="primary" data-action="party">Play together</button></div><div class="circle-party-art">♡<i>✷</i></div></section><p class="demo-note">Online squads are live. Clan is a preview.</p><div class="friends-grid"><button class="friend-card squad-card" data-open-live-squad><span class="friend-icon">👥</span><span><strong>Squad</strong><small>Up to 4 players · weekly battles</small></span><span class="friend-open">Open</span></button><button class="friend-card clan-card" data-open-team="clan"><span class="friend-icon">🛡️</span><span><strong>Clan</strong><small>Up to 50 players · group quests</small></span><span class="friend-open">Open</span></button></div><details class="quiet-details friends-extra"><summary>My progress journal</summary><div class="sectiontop"><h2>Small wins</h2><button class="plain" data-action="post">+ Add</button></div><div class="feed">'+(state.posts.length?state.posts.slice().reverse().map(p=>'<article class="feeditem"><div class="qicon">✦</div><div style="flex:1"><strong>'+e(state.profile.name)+'</strong><p>'+e(p.text)+'</p><small>'+e(p.day)+'</small></div><button class="link" data-action="deletepost" data-id="'+e(p.id)+'">Delete</button></article>').join(''):'<p class="muted">Save your wins privately on this device.</p>')+'</div></details><details class="quiet-details friends-extra"><summary>My saved group draft</summary><h2>'+e(state.guild?.name||'Create a group draft')+'</h2>'+(state.guild?'<p>'+e(state.guild.goal)+'</p><button class="secondary" data-action="leave">Remove draft</button>':'<button class="secondary" data-action="guild">Create draft</button>')+'</details>'}
function serverGuild(){
 const g=remoteGuild;
 const header='<div class="welcome"><div><div class="eyebrow">Together, not competitive</div><h1>Guild hall</h1><p>Celebrate genuine progress with friends.</p></div><button class="secondary" data-action="guild-refresh">Refresh</button></div>';
 if(!guildLoaded)return header+'<div class="notice">'+e(guildError||'Loading your private guild…')+'</div>';
 if(!g)return header+(guildError?'<div class="notice">'+e(guildError)+'</div>':'')+'<div class="notice">Private guilds are invite-only. Share milestones by choice; proof images are never shared with guilds.</div><section class="card"><h2>Find your people</h2><p class="muted">Create a guild with a shared positive goal, or join your friends using their invitation code.</p><div class="buttonrow"><button class="primary" data-action="guild">Create guild</button><button class="secondary" data-action="join">Join guild</button></div></section>';
 const members=Array.isArray(g.members)?g.members:[];
 const feed=Array.isArray(g.feed)?g.feed:[];
 return header+'<div class="notice">Private members-only feed. Do not share personal or sensitive information, proof screenshots, or anything about others without consent.</div>'+(guildError?'<div class="notice">'+e(guildError)+'</div>':'')+'<section class="card"><h2>'+e(g.name)+'</h2><p>'+e(g.goal)+'</p><div class="barlabel"><span>'+members.length+' / 8 members</span></div>'+bar(members.length/8*100)+(g.inviteCode?'<label class="field">Invite code<input readonly value="'+e(g.inviteCode)+'" aria-label="Guild invitation code"></label><small>Send the code only to friends you want to invite.</small>':'')+'<div class="member-list">'+members.map(m=>'<span class="pill">'+e(m.name)+(m.id===user?.id?' (you)':'')+'</span>').join('')+'</div><button class="secondary" data-action="leave">Leave guild</button></section><div class="sectiontop"><h2>Guild milestones</h2><button class="plain" data-action="post">+ Share a milestone</button></div><div class="feed">'+(feed.length?feed.map(p=>'<article class="feeditem"><div class="qicon">✦</div><div style="flex:1"><strong>'+e(p.authorName)+'</strong><p>'+e(p.text)+'</p><small>'+e(p.day)+' · Guild journal</small></div>'+(p.authorId===user?.id?'<button class="link" data-action="deletepost" data-id="'+e(p.id)+'">Delete</button>':'')+'</article>').join(''):'<div class="notice">No entries yet. Record your own small win if you feel comfortable sharing it.</div>')+'</div><small>Feed refreshes while you’re viewing this page. Reporting and moderation tooling is planned before public launch.</small>';
}
function guild(){return serverMode?serverGuild():localGuild()}
function season(){return arcSeasonPage()}
function profile(){return '<div class="welcome"><div><h1>Profile</h1><p>Manage your character and '+(serverMode||arcSignedIn()?'account.':'local data.')+'</p></div></div><form id="profile" class="card profile-form"><div id="profile-avatar">'+avatar(stats(state,date()).form,selected,selectedPresentation)+'</div>'+picker()+'<label class="field">Player name<input name="name" maxlength="25" required value="'+e(identity().name)+'"></label>'+(serverMode?'<small>Signed in as '+e(user?.email)+'</small>':'')+''+(!serverMode?'<details class="quiet-details" data-feature="interests"><summary>My interests</summary>'+interestPicker(cleanInterests(state.profile.interests))+'</details>':'')+'<details class="quiet-details profile-reminders"><summary>Reminders<span class="reminder-summary">'+e(identity().reminder||'Not set')+'</span></summary><div class="reminder-fields"><label class="field" for="reminder-time">Preferred time<input id="reminder-time" name="reminder" type="time" value="'+e(identity().reminder)+'"></label><small>For daily alerts, use the calendar reminder below.</small></div></details><button class="primary">Save preferences</button></form>'+reminderCard()+'<details class="card quiet-details" data-feature="connections"><summary>Activity connections</summary><div class="notice">Planned, permission-dependent. Strava activity imports will be private, per provider rules. Playo and Cult.fit require partnership confirmation.</div><div class="feed">'+['Strava','Playo','Cult.fit'].map(n=>'<div class="feeditem"><div class="qicon">↗</div><div><strong>'+n+'</strong><p class="muted">Not connected</p></div></div>').join('')+'</div></details><details class="card quiet-details profile-privacy"><summary>Privacy & safety</summary><div class="profile-privacy-actions"><button class="secondary" data-action="charter">Player rules</button><button class="secondary" data-action="export">Export my progress</button>'+(serverMode?'<button class="secondary" data-action="logout">Sign out</button></div><div class="profile-danger-zone"><h3>Manage account data</h3><small>These actions cannot be undone.</small><button class="secondary danger" data-action="reset">Reset personal progress</button><button class="secondary danger" data-action="delete-account">Delete account</button></div><small>Progress is stored on the server. Submitted proof images are private, retained for up to 30 days and not AI-verified. Guild milestones are visible only to current members. This prototype is not a public production launch.</small>':'</div><div class="profile-danger-zone"><h3>Delete local data</h3><small>Permanently removes your progress from this device.</small><button class="secondary danger" data-action="reset">Delete my data</button></div><small>Guest preferences stay on this device. Signed-in appearance and solo décor sync when you save them. For cloud account deletion use Me → Account &amp; safety; public photos are only uploaded with explicit consent. Photos are not AI-verified.</small>')+'</details>'}
let adminAccess=false,adminChecked=false,lastAnalyticsTab='';
function trackCurrentTab(){const k=mapTab(tab);if(k&&k!==lastAnalyticsTab){lastAnalyticsTab=k;analyticsTrack('tab_opened',k)}}
function refreshAdminLink(){if(adminChecked)return;adminChecked=true;analyticsIsAdmin().then(x=>{adminAccess=x;if(tab==='settings')render()})}
const featureRoutes={habits:'plan',goals:'plan',money:'plan',mood:'plan',residence:'home',crew_home:'shared-home',season:'season',community:'community',challenges:'community',explore:'wins',world:'world',classic:'hero',legacy_journal:'legacy',connections:'profile',interests:'profile'};
function featureButton(f,label){return '<button class="step-tool" data-feature="'+f+'" data-action="open-feature" data-id="'+f+'">'+e(label)+'</button>'}
function progressPageHub(){return arcProgressOverview()+'<section class="step-tools"><h2>Private tools</h2><p>Your records are never automatically shared.</p><div class="step-tool-list">'+[...new Set([experiencePreferred(),'habits','goals','money','mood'])].filter(featureEnabled).map(f=>featureButton(f,({habits:'Habits',goals:'Goals',money:'Money',mood:'Daily check-in'})[f])).join('')+'</div></section>'}
function settingsPage(){return '<header class="step-progress-head"><h1>Settings.</h1></header>'+arcSettingsLinks()+'<section class="life-card"><h2>My focus</h2><p>'+e(focusLabel())+' · Your private tools are available in Progress.</p><form id="focus-settings">'+focusField(experienceFocus())+'<button class="life-primary">Save focus</button></form></section><section class="life-card"><h2>Extra features</h2><p>Discover more as you grow. Existing rewards stay yours.</p><button class="secondary" data-nav="extras">Browse extras</button></section><section class="life-card"><h2>Anonymous usage analytics</h2><label class="step-analytics-toggle"><input type="checkbox" id="analytics-consent" '+(analyticsConsent()?'checked':'')+'> Share app usage events</label><p>Optional. Only random browser IDs, event names and dates; no photos, amounts, names, contacts or GPS. Cohorts expire after 90 days. Turning this off stops tracking and requests deletion of this browser’s analytics.</p></section>'+(adminAccess?'<section class="life-card"><h2>Admin</h2><a class="secondary step-admin-link" href="/admin/funnel">Product funnel</a></section>':'')}
function extrasPage(){
 return '<button class="simple-link back-link" data-nav="settings">‹ Settings</button><h1>Extra features.</h1><p class="muted">A little more to explore. No rewards or data are removed.</p><div class="step-extra-list">'+featureList().map(f=>'<section class="life-card step-extra"><div><strong>'+e(f.name)+'</strong><small>'+(f.enabled?'Available':f.days+' real win days to discover')+'</small></div>'+(f.enabled?'<button class="secondary" data-action="open-feature" data-id="'+f.id+'">Open</button>':['habits','goals','money','mood'].includes(f.id)?'<button class="secondary" data-action="enable-tool" data-id="'+f.id+'">Enable</button>':'<span class="step-lock">Locked</span>')+'</section>').join('')+'</div>'+(arcSignedIn()?'<section class="life-card"><h2>Already used LifeArc?</h2><p>If you are returning on a new device, restore the original feature menu without changing your earned rewards.</p><button class="secondary" data-action="restore-extras">Restore extra feature access</button></section>':'')
}
function gamesPage(){return '<button class="simple-link back-link" data-nav="extras">‹ Extras</button><h1>Games & quests.</h1>'+dailyHub()+'<div class="step-tool-list"><button class="secondary" data-action="plot-twist">Plot twist game</button><button class="secondary" data-action="memory-play">Quick match</button><button class="secondary" data-action="party">Pass the phone</button><button class="secondary" data-nav="growth">More real-life quests</button></div>'+clockCard()}
function openFeature(f){if(!featureEnabled(f))return;if(['habits','goals','money','mood'].includes(f)){lifeSelect(f==='mood'?'checkin':f);setTab('plan');return}if(f==='games'){setTab('games');return}if(f==='map'){document.querySelector('[data-open-map]')?.click();return}if(f==='battles'){document.querySelector('[data-open-live-squad]')?.click();return}if(f==='clan_preview'){document.querySelector('[data-open-team=clan]')?.click();return}if(featureRoutes[f])setTab(featureRoutes[f])}
function render(){
 if(booting||bootError){app.innerHTML='<main class="onboarding">'+brand()+'<section class="card"><h1>'+ (booting?'Getting ready…':'Connection unavailable')+'</h1><p class="muted">'+e(bootError||'Checking for your LifeArc account server.')+'</p>'+(booting?'':'<button class="primary" data-action="retry-boot">Try again</button>')+'</section></main>';return;}
 if(serverMode?!user:!state.profile.consent){onboarding();return;}
 initExperience(true);const accountHistory=arcAccountHistory();if(accountHistory!==null)markExistingAccount(accountHistory);updateExperience(arcDays());
 if(sharedCommunity&&!communityOpened){communityOpened=true;setTimeout(()=>setTab('community'),50)}
 if(sharedHome&&!homeOpened){homeOpened=true;setTimeout(()=>setTab('shared-home'),50)}
 if(sharedAdventure&&!adventureOpened&&!sharedHome){adventureOpened=true;setTimeout(()=>setTab('adventure'),50)}
 if(sharedGame&&!sharedOpened&&!sharedAdventure&&!sharedHome){sharedOpened=true;setTimeout(()=>startGame(sharedGame),100)}
 const era=ERAS.find(x=>x.id===identity().era)||ERAS[0];
 const contents={today:()=>arcToday(identity().name,avatar()),progress:progressPageHub,history:arcHistoryPage,settings:settingsPage,extras:extrasPage,games:gamesPage,legacy:localGuild,calendar:calendarPage,plan:lifePage,community:communityPage,growth,hero,guild:arcCircle,season,profile,wins:()=>progressPage(),adventure:adventurePage,home:arcHome,'shared-home':homePage,me:()=>arcMe(identity().name,avatar(),era),world:()=>worldPage(state.completions)}[tab]();
 app.innerHTML='<div class="shell"><aside class="side">'+brand()+navHTML('nav')+'<div class="sidefoot">LifeArc 2.4 · playtest<br>Your life. Your era.</div></aside><main class="main"><header class="topbar"><div class="mobilebrand">'+brand()+'</div><span class="topdate" '+(tab==='today'?'style="visibility:hidden"':'')+'>'+new Intl.DateTimeFormat('en-IN',{weekday:'long',month:'long',day:'numeric',...(serverMode?{timeZone:'Asia/Kolkata'}:{})}).format(new Date())+'</span><div class="top-actions">'+'<button class="iconbtn" type="button" data-open-map hidden aria-label="Open live map">Map</button><button class="iconbtn step-settings-icon" data-nav="settings" aria-label="Settings" title="Settings">⚙</button><button data-open-live-squad hidden aria-label="Open squad battle"></button><button data-open-team="clan" hidden aria-label="Open clan preview"></button></div></header>'+contents+'</main>'+navHTML('bottom')+'</div>';applyFeatures(app);if(tab==='guild'||tab==='wins')arcPaint();if(tab==='settings')refreshAdminLink();trackCurrentTab();
}
function show(title,body){closeModal();modal.innerHTML='<div class="dialoghead"><div><div class="eyebrow">LifeArc</div><h2>'+e(title)+'</h2></div><button class="iconbtn" data-close aria-label="Close">×</button></div><div class="stack">'+body+'</div>';modal.showModal()}
function clearProof(){
 proofRevision++;proofDraft=null;
 if(previewURL){URL.revokeObjectURL(previewURL);previewURL=null}
}
function closeModal(){clearInterval(timerTicker);timerTicker=null;clearProof();if(modal.open)modal.close();modal.innerHTML=''}
modal.addEventListener('cancel',ev=>{ev.preventDefault();if(!busy)closeModal()});
function delta(){const t=state.timer;if(!t)return 0;return Math.floor((t.elapsed+(t.started?Math.max(0,Date.now()-t.started):0))/1000)}
function clock(n){return String(Math.floor(n/60)).padStart(2,'0')+':'+String(n%60).padStart(2,'0')}
function timerText(){const elapsed=delta(),t=modal.querySelector('#timerface');if(t)t.textContent=clock(elapsed);const btn=modal.querySelector('#timer-toggle');if(btn)btn.textContent=state.timer?.started?'Pause timer':elapsed?'Resume timer':'Start timer';const goal=modal.querySelector('#quest-time-goal');if(goal){const target=Number(goal.dataset.seconds);const ratio=Math.min(100,Math.round(elapsed/target*100));goal.setAttribute('aria-valuenow',String(ratio));goal.querySelector('i').style.width=ratio+'%';const label=modal.querySelector('#quest-time-label');if(label)label.textContent=elapsed>=target?'Time target reached!':Math.max(0,Math.ceil((target-elapsed)/60))+' min to target'}}
function openQuest(id){
 const q=ALL.find(v=>v.id===id);if(!q||done(state,id,date()))return;
 if(state.timer?.id!==id||state.timer.day!==date())state.timer={id,day:date(),started:null,elapsed:0};
 save();
 show(q.title,'<div class="quest-intro">'+questIcon(q)+'<div><p>'+e(q.desc)+'</p><small>'+q.mins+' min · +'+q.xp+' XP</small></div></div><div class="quest-step"><h3>1. Do the quest</h3><div class="quest-target"><span>Suggested target</span><strong>'+q.mins+' min</strong></div><div class="timer" id="timerface">'+clock(delta())+'</div><div class="bar" id="quest-time-goal" data-seconds="'+q.mins*60+'" role="progressbar" aria-label="Time target" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0"><i style="width:0%"></i></div><small id="quest-time-label">Timer is optional.</small><p class="quest-time-note">Take breaks or finish early when needed. Proof is still required.</p><button class="secondary" id="timer-toggle" data-action="timer">'+(state.timer.started?'Pause timer':delta()?'Resume timer':'Start timer')+'</button>'+(q.location?'<button class="secondary location-quest" type="button" data-open-map>🗺️ Open map (optional)</button>':'')+'</div><div class="quest-step"><h3>2. Add proof</h3><p>Use a relevant photo or screenshot. Keep private details and other people out.</p><label class="field">Choose image<input type="file" id="proof" accept="image/jpeg,image/png,image/webp" aria-describedby="proofpreview" required></label><div id="proofpreview" class="receipt proof-preview" role="status" aria-live="polite">No image selected.</div><label class="choice"><input type="checkbox" id="honest"> I completed this quest or a safe alternative, and this proof is mine.</label><button class="primary" data-action="finish" data-id="'+id+'" disabled>Claim +'+q.xp+' XP</button><small>Proof is not verified. '+(serverMode?'Images are privately retained for up to 30 days.':'The image stays on your device.')+'</small></div><details class="quiet-details"><summary>Proof and safety</summary><p>JPEG, PNG or WebP · max 5 MB. Never include faces of bystanders, addresses, bank details, IDs, private chats or confidential information. Stop or skip any quest without penalty.</p></details><button class="plain" data-close>Not now</button>');
 timerText();timerTicker=setInterval(timerText,500);
}
function activeProofInput(input,rev){return modal.open&&modal.querySelector('#proof')===input&&proofRevision===rev}
function refreshProofButton(){
 const finish=modal.querySelector('[data-action="finish"]');
 if(finish)finish.disabled=busy||!proofDraft||proofDraft.id!==finish.dataset.id||proofDraft.day!==date()||!modal.querySelector('#honest')?.checked;
}
async function decodeProof(file){
 if(typeof createImageBitmap==='function'){try{return await createImageBitmap(file)}catch{}}
 return await new Promise((resolve,reject)=>{
  const url=URL.createObjectURL(file),img=new Image();
  img.onload=()=>{URL.revokeObjectURL(url);resolve(img)};
  img.onerror=()=>{URL.revokeObjectURL(url);reject(new Error('Could not decode this image. Try a different photo or screenshot.'))};
  img.src=url;
 });
}
async function prepareProof(file){
 const decoded=await decodeProof(file),canvas=document.createElement('canvas');
 try{
  const w=decoded.naturalWidth||decoded.width,h=decoded.naturalHeight||decoded.height;
  if(!w||!h||w*h>40000000)throw new Error('Image is too large or invalid. Use a smaller photo or screenshot.');
  let scale=Math.min(1,MAX_DIMENSION/Math.max(w,h));
  for(let round=0;round<5;round++){
   canvas.width=Math.max(1,Math.round(w*scale));canvas.height=Math.max(1,Math.round(h*scale));
   const ctx=canvas.getContext('2d');if(!ctx)throw new Error('Image processing is unavailable in this browser.');
   ctx.fillStyle='#ffffff';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.drawImage(decoded,0,0,canvas.width,canvas.height);
   for(const quality of [0.85,0.72,0.58,0.45]){
    const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/jpeg',quality));
    if(!blob||blob.type!=='image/jpeg'||blob.size<4||blob.size>MAX_PROOF)continue;
    const bytes=new Uint8Array(await blob.arrayBuffer());
    if(bytes[0]!==255||bytes[1]!==216||bytes[bytes.length-2]!==255||bytes[bytes.length-1]!==217)continue;
    // Secure browser contexts expose SubtleCrypto; a local digest receipt must never be fabricated.
    if(!globalThis.crypto?.subtle)throw new Error('Image digests require HTTPS or localhost. Open LifeArc in a secure browser.');
    const hash=new Uint8Array(await crypto.subtle.digest('SHA-256',bytes));
    const digest=Array.from(hash,b=>b.toString(16).padStart(2,'0')).join('');
    return {blob,bytes,digest,width:canvas.width,height:canvas.height};
   }
   scale*=0.75;
  }
  throw new Error('Could not reduce the image to 300 KB. Choose a simpler screenshot or photo.');
 }finally{decoded.close?.();canvas.width=canvas.height=0}
}
function proofBase64(bytes){
 // Chunking avoids argument-length limits while preserving exact JPEG bytes.
 let str='';for(let i=0;i<bytes.length;i+=8192)str+=String.fromCharCode(...bytes.subarray(i,i+8192));
 return btoa(str);
}
function seenProof(digest){return state.completions.some(c=>c.proof?.digest===digest)}
async function selectProof(input){
 if(busy)return;
 const file=input.files?.[0],box=modal.querySelector('#proofpreview');
 clearProof();refreshProofButton();
 if(!box||!modal.open)return;
 if(!file){box.textContent='No image selected. Choose an image before completing.';return}
 if(!['image/jpeg','image/png','image/webp'].includes(file.type)||!file.size||file.size>MAX_INPUT){input.value='';box.textContent='Choose a valid JPEG, PNG or WebP under 5 MB.';return}
 const rev=proofRevision,id=modal.querySelector('[data-action="finish"]')?.dataset.id,day=date();
 box.textContent='Preparing a smaller JPEG without embedded metadata…';
 try{
  const p=await prepareProof(file);
  if(!activeProofInput(input,rev))return;
  if(seenProof(p.digest)){input.value='';box.textContent='This exact image already has a receipt. Choose a different, relevant image.';return}
  proofDraft={...p,id,day};previewURL=URL.createObjectURL(p.blob);
  const img=document.createElement('img');img.src=previewURL;img.alt='Preview of the prepared evidence image';img.className='preview';box.replaceChildren(img,document.createTextNode(' Ready: '+Math.ceil(p.blob.size/1024)+' KB, '+p.width+' × '+p.height+'. Metadata removed. Not yet submitted.'));
  refreshProofButton();
 }catch(err){
  if(!activeProofInput(input,rev))return;
  clearProof();input.value='';box.textContent=err.message||'Could not prepare this image. Try a different photo.';refreshProofButton();
 }
}
async function api(path,body){
 const response=await fetch(path,{...(typeof AbortSignal.timeout==='function'?{signal:AbortSignal.timeout(15000)}:{}),method:body===undefined?'GET':'POST',credentials:'same-origin',cache:'no-store',headers:body===undefined?{'Accept':'application/json'}:{'Accept':'application/json','Content-Type':'application/json'},...(body===undefined?{}:{body:JSON.stringify(body)})});
 let payload;try{payload=await response.json()}catch{throw Object.assign(new Error('The server returned an unexpected response. Try again.'),{status:response.status})}
 if(!response.ok)throw Object.assign(new Error(payload.error||'Request failed. Try again.'),{status:response.status});
 if(!payload||typeof payload!=='object')throw new Error('The server returned an invalid response.');
 return payload;
}
function applyServer(data){
 if(!data.state||typeof data.state!=='object')throw new Error('Could not load your progress.');
 if(typeof data.serverDay==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(data.serverDay))serverDay=data.serverDay;
 if(data.user)user=data.user;
 state=safeState(data.state);selected=state.profile.avatar;selectedPresentation=presentationOf(state.profile.characterPresentation);
 if(user)user={...user,name:state.profile.name};
}
function clearSession(){stateRevision++;guildRevision++;user=null;state=freshState();selected=state.profile.avatar;selectedPresentation=presentationOf(state.profile.characterPresentation);serverDay=null;remoteGuild=null;guildLoaded=false;guildError='';tab='today';authMode='login';clearInterval(guildRefreshTimer);guildRefreshTimer=null;closeModal();render()}
function failure(err){if(err?.status===401&&serverMode&&user){clearSession();toast('Your session ended. Sign in again.')}else toast(err?.message||'Network unavailable. Try again.')}
async function runRemote(fn,source){
 if(busy)return;busy=true;
 if(source)source.disabled=true;
 try{await fn()}catch(err){failure(err)}finally{busy=false;if(source?.isConnected)source.disabled=false;}
}
async function progress(action,fields={}){
 stateRevision++;
 try{
  const data=await api('/api/progress/action',{action,...fields});
  applyServer(data);
  return data.result;
 }catch(err){
  if(err.status===409||err.status===400){
   try{applyServer(await api('/api/me'));closeModal();render()}catch{}
  }
  throw err;
 }
}
async function refreshGuild({silent=false}={}){
 if(!serverMode||!user||tab!=='guild')return;
 const revision=++guildRevision,uid=user.id;
 try{const data=await api('/api/guild');if(user?.id!==uid||tab!=='guild'||revision!==guildRevision)return;remoteGuild=data.guild||null;guildLoaded=true;guildError='';if(!modal.open&&!busy)render()}
 catch(err){if(user?.id!==uid||tab!=='guild'||revision!==guildRevision)return;if(err.status===401){failure(err);return}guildError=err.message||'Could not refresh guild.';if(!silent)toast(guildError);if(!modal.open&&!busy)render()}
}
async function guildAction(action,fields={}){guildRevision++;const data=await api('/api/guild/'+action,fields);remoteGuild=data.guild||null;guildLoaded=true;guildError='';closeModal();render()}
function setTab(id){if(!['community','plan','season','growth','world','adventure','shared-home','hero','profile','wins','calendar','home','settings','extras','history','games','legacy'].includes(id)&&!nav.some(n=>n[0]===id))return;tab=id;selected=identity().avatar;selectedPresentation=presentationOf(identity().characterPresentation);guildRevision++;if(id==='guild'&&serverMode){remoteGuild=null;guildLoaded=false;guildError=''}render();window.scrollTo({top:0,behavior:'instant'});if(id==='today')refreshLifeSummary();if(id==='community')refreshCommunity();if(id==='plan')refreshLife();if(id==='wins')refreshProgress();if(id==='guild')arcCircleRefresh();if(id==='today'||id==='me'||id==='home'||id==='calendar'||id==='progress')refreshArc();clearInterval(homeRefreshTimer);homeRefreshTimer=null;if(id==='shared-home'){refreshHome();homeRefreshTimer=setInterval(()=>{if(document.visibilityState==='visible')refreshHome({silent:true})},20000)}clearInterval(adventureRefreshTimer);adventureRefreshTimer=null;if(id==='adventure'){refreshAdventures();adventureRefreshTimer=setInterval(()=>{if(document.visibilityState==='visible')refreshAdventures({silent:true})},30000)}clearInterval(guildRefreshTimer);guildRefreshTimer=null;if(serverMode&&user&&id==='guild'){refreshGuild();guildRefreshTimer=setInterval(()=>{if(document.visibilityState==='visible'&&!busy&&!modal.open)refreshGuild({silent:true})},10000)}}
async function refreshDate(){
 if(!serverMode||!user||busy||document.visibilityState==='hidden'||date()===indiaDate())return;
 const revision=stateRevision,uid=user.id;
 try{const data=await api('/api/me');if(user?.id!==uid||revision!==stateRevision||busy)return;const oldDate=serverDay;applyServer(data);if(oldDate!==serverDay){closeModal();render();toast('A new day is ready.')}}catch(err){if(err.status===401&&user?.id===uid&&revision===stateRevision)failure(err)}
}
async function boot(){
 booting=true;bootError='';render();
 // Explicit local-only builds never contact a platform's unrelated /api routes.
 if(document.documentElement.dataset.lifearcMode==='local'){
  serverMode=false;booting=false;render();return;
 }
 let known=false;try{known=localStorage.getItem(MODE_KEY)==='yes'}catch{}
 try{
  const r=await fetch('/api/health',{...(typeof AbortSignal.timeout==='function'?{signal:AbortSignal.timeout(8000)}:{}),headers:{'Accept':'application/json'},cache:'no-store',credentials:'same-origin'});
  const contentType=r.headers.get('content-type')||'';
  if(!r.ok&&r.status!==404){serverMode=true;throw new Error('The account server is unavailable. Try again.')}
  let healthy=false;if(r.ok&&contentType.includes('application/json')){const health=await r.json();healthy=health?.ok===true;}
  if(!healthy){if(contentType.includes('application/json')&&r.ok)serverMode=true;if(known||serverMode)throw new Error('The account server is unavailable. Your progress remains on the server.');serverMode=false;booting=false;render();return;}
  serverMode=true;try{localStorage.setItem(MODE_KEY,'yes')}catch{}
  state=freshState();selected=state.profile.avatar;selectedPresentation=presentationOf(state.profile.characterPresentation);authMode=known?'login':'register';
  try{applyServer(await api('/api/me'))}catch(err){if(err.status!==401)throw err;user=null;}
  clearInterval(dayRefreshTimer);dayRefreshTimer=setInterval(refreshDate,60000);
 }catch(err){if(known||serverMode){serverMode=true;bootError=err.message||'The account server is unavailable. Try again.';}else{serverMode=false;}}
 booting=false;render()
}
document.addEventListener('visibilitychange',refreshDate);
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible')refreshArc()});
document.addEventListener('click',async ev=>{const b=ev.target.closest('button');if(!b)return;if(b.hasAttribute('data-close')){if(!busy)closeModal();return}if(b.dataset.nav){if(!busy){closeModal();setTab(b.dataset.nav)}return}if(b.dataset.avatar){if(busy)return;if(arcFitOwned(b.dataset.avatar,arcDays()))selected=b.dataset.avatar;refreshAvatarPicker();return}if(b.dataset.presentation){if(busy||serverMode)return;selectedPresentation=presentationOf(b.dataset.presentation);refreshAvatarPicker();return}const a=b.dataset.action,id=b.dataset.id;if(!a||busy)return;
switch(a){
case 'open-feature':openFeature(id);break;
case 'enable-tool':if(enablePrivateTool(id)){render();toast('Private tool enabled.')}break;
case 'restore-extras':restoreExtras();render();toast('Extra features restored.');break;
case 'clock-vote':{const v=Number(id);if(!Number.isInteger(v)||v<0||v>3||Number.isInteger(play().votes[date()]))break;play().votes[date()]=v;save();render();break}
case 'share-clock':{const q=CLOCK[dailyIndex(date(),CLOCK.length)],text='Clock it: '+q.q+'\n'+q.a.map((v,i)=>(i+1)+'. '+v).join('\n')+'\nWhat would you do?';try{if(navigator.share){await navigator.share({text})}else{await navigator.clipboard.writeText(text);toast('Dilemma copied.')}}catch(e){if(e.name!=='AbortError')toast('Could not share.')}break}
case 'choose-era':show('Choose your era',eraBody());break;
case 'set-era':if(ERAS.some(v=>v.id===id))await changeLook({era:id},()=>{play().era=id},()=>{closeModal();render();toast('Era changed ✦')});break;
case 'preview-fit':{const f=FITS.find(v=>v.id===id);if(f)show(f.name,'<div class="arc3-fit-preview">'+avatar(stats(state,date()).form,f.id,presentationOf(identity().characterPresentation))+'</div><p>'+e(f.desc)+'</p><div class="notice">'+Math.max(0,f.cost-arcDays())+' more real-win days to earn. No purchase required.</div><button class="primary" data-close>Love it</button>');break;}
case 'closet-fit':if(!serverMode&&arcFitOwned(id,arcDays()))await changeLook({fit:id},()=>{state.profile.avatar=id},()=>{selected=id;render();toast('Fit changed.')});break;
case 'closet-model':if(!serverMode&&['male','female'].includes(id))await changeLook({model:id},()=>{state.profile.characterPresentation=id},()=>{selectedPresentation=id;render()});break;
case 'plot-twist':activeTwist=dailyIndex(date(),TWISTS.length);show('Plot twist',plotBody());break;
case 'plot-choose':{const i=Number(id);if(Number.isInteger(i)&&i>=0&&i<3){play().games++;save();show('Plot twist',plotBody(i))}break}
case 'plot-next':activeTwist=(activeTwist+1)%TWISTS.length;show('Plot twist',plotBody());break;
case 'party':partyIndex=Math.floor(Math.random()*PARTY.length);show('Pass the phone',partyBody());break;
case 'party-next':partyIndex=(partyIndex+1)%PARTY.length;play().games++;save();show('Pass the phone',partyBody());break;
case 'memory-play':clearTimeout(memoryTimeout);memory={deck:shuffle([...cards,...cards]),flipped:[],matched:[],moves:0};show('Quick match',memoryBody());break;
case 'memory-flip':{const i=Number(id);if(!memory||!Number.isInteger(i)||i<0||i>=12||memory.flipped.length>=2||memory.flipped.includes(i)||memory.matched.includes(i))break;memory.flipped.push(i);if(memory.flipped.length===2){memory.moves++;const [j,k]=memory.flipped;if(memory.deck[j]===memory.deck[k]){memory.matched.push(j,k);memory.flipped=[];if(memory.matched.length===12){play().games++;save()}}else{const active=memory;memoryTimeout=setTimeout(()=>{if(memory===active){memory.flipped=[];if(modal.open&&modal.querySelector('.memory-grid'))show('Quick match',memoryBody())}},700)}}show('Quick match',memoryBody());break}
case 'setup-back':onboardingInterests=[...document.querySelectorAll('#setup-goals input[name="interest"]:checked')].map(x=>x.value);onboardingStep=1;render();break;
case 'streak-info':show('Active day streak','<p>One quest on a day counts toward your streak. Rest whenever you need — your XP and character upgrades stay yours.</p><button class="primary" data-close>Got it</button>');break;
case 'world-aura':if(equipAura(Number(id),state.completions)){render();toast(Number(id)?'Aura equipped!':'Aura removed.')}break;
case 'retry-boot':boot();analyticsVisit();refreshArc().then(refreshLifeSummary);break;
case 'auth-toggle':authMode=authMode==='login'?'register':'login';render();break;
case 'charter':show('Player charter',charter()+'<button class="primary" data-close>Understood</button>');break;
case 'collection':if(!serverMode)show('My collection',collectionBody());break;
case 'open-loot':{if(serverMode)break;const item=openCollectible(state);if(!item){show('My collection',collectionBody());break}save();render();show('Treasure unlocked!','<div class="loot-reveal" style="--collect:'+item.color+'"><div class="reveal-rays"></div><div class="reveal-glyph">'+item.glyph+'</div><strong>'+e(item.name)+'</strong><span>'+item.type+' · yours to keep</span></div><button class="primary" data-action="equip-loot" data-id="'+item.id+'">Equip now</button><button class="secondary" data-action="collection">View collection</button>');break}
case 'equip-loot':if(!serverMode&&equipCollectible(state,id)){save();render();show('My collection',collectionBody());toast('Cosmetic equipped!')}break;
case 'unequip-loot':if(!serverMode&&equipCollectible(state,null)){save();render();show('My collection',collectionBody());toast('Cosmetic removed.')}break;
case 'quest':openQuest(id);break;
case 'timer':if(state.timer.started){state.timer.elapsed+=Date.now()-state.timer.started;state.timer.started=null}else state.timer.started=Date.now();save();timerText();break;
case 'finish':{
 if(!modal.querySelector('#honest')?.checked){toast('Please confirm honestly before completing.');return}
 if(!proofDraft||proofDraft.id!==id||proofDraft.day!==date()){toast('Choose a valid proof image before completing.');refreshProofButton();return}
 if(state.timer?.id!==id||state.timer.day!==date()){closeModal();render();toast('A new day has begun. Reopen today’s quest.');return}
 const before=stats(state,date()),dur=Math.min(delta(),86400),draft=proofDraft;
 if(seenProof(draft.digest)){clearProof();const input=modal.querySelector('#proof');if(input)input.value='';const box=modal.querySelector('#proofpreview');if(box)box.textContent='This proof has already been used. Choose another image.';refreshProofButton();toast('Duplicate proof image.');return}
 const finish=result=>{if(!result?.ok){toast(result?.reason||'Proof could not be accepted.');return;}state.timer=null;save();closeModal();render();const after=stats(state,date());show(after.level>before.level?'Level up!':'Quest complete!', '<div class="reward-pop"><div class="reward-star">✦</div><strong>+'+result.xp+' XP</strong><p>'+(after.rank>before.rank?'New character upgrade: '+e(after.form.name):'Nice work!')+'</p>'+bar(after.levelXP/250*100)+'<small>Level '+after.level+' · proof not verified</small></div>'+(!serverMode&&collectibleStatus(state).ready.length?'<button class="primary" data-action="open-loot">Open your reward</button><button class="secondary" data-close>Later</button>':'<button class="primary" data-close>Nice!</button>'));try{navigator.vibrate?.(35)}catch{}};
 if(serverMode){
  const input=modal.querySelector('#proof'),honest=modal.querySelector('#honest');
  if(input)input.disabled=true;if(honest)honest.disabled=true;
  await runRemote(async()=>{finish(await progress('complete',{id,duration:dur,proof:{imageBase64:proofBase64(draft.bytes)}}))},b);
  if(input?.isConnected)input.disabled=false;if(honest?.isConnected)honest.disabled=false;
  refreshProofButton();
 }else{
  const receipt={proofId:crypto.randomUUID?.()||'local-'+Date.now()+'-'+draft.digest.slice(0,16),digest:draft.digest,status:'submitted-unverified',source:'local-preview'};
  finish(complete(state,id,'Self-confirmed + local proof receipt',date(),{duration:dur,proof:receipt}));
 }
 break;
}
case 'skip':if(done(state,id,date()))return;if(serverMode){await runRemote(async()=>{await progress('skip',{id});render();toast('Quest swapped. No penalty.')},b)}else{(state.skips[date()]??=[]).push(id);save();render();toast('Quest swapped. No penalty.')}break;
case 'restore':if(serverMode){await runRemote(async()=>{await progress('restore');render()},b)}else{delete state.skips[date()];save();render()}break;
case 'reveal':if(serverMode){await runRemote(async()=>{await progress('reveal');render();toast('Mystery mission revealed!')},b)}else{const q=reveal(state,date());if(!q){toast('Two mystery missions already revealed this week.');break}save();render();toast('Mystery mission revealed!')}break;
case 'form':{const f=FORMS[Number(id)];if(!f)return;show(f.name,avatar(f)+ '<p>'+ (stats(state,date()).days>=f.day?'Earned character form.':'Unlock after '+f.day+' active days. No streak reset or purchase.')+'</p><button class="primary" data-close>Back to locker</button>');break}
case 'guild-refresh':refreshGuild();break;
case 'guild':show(serverMode?'Create a guild':'Create a guild draft','<form id="guild-form" class="stack"><label class="field">Guild name<input name="name" maxlength="30" required placeholder="The Underdogs"></label><label class="field">Shared positive goal<input name="goal" maxlength="100" required placeholder="Show up for ourselves this week"></label><button class="primary">'+(serverMode?'Create private guild':'Save local draft')+'</button></form>');break;
case 'join':if(serverMode)show('Join a private guild','<form id="join-form" class="stack"><label class="field">Invite code<input name="code" required maxlength="40" autocomplete="off" placeholder="Enter invitation code"></label><p class="muted">You can leave at any time. Choose a guild that respects your privacy and boundaries.</p><button class="primary">Join guild</button></form>');break;
case 'leave':show(serverMode?'Leave guild?':'Remove guild draft?','<p>'+(serverMode?'You will lose access to this guild and its feed. Your shared posts are removed. Personal character progress stays yours.':'This removes the local guild draft, not your personal progress.')+'</p><button class="secondary danger" data-action="confirmleave">'+(serverMode?'Leave guild':'Remove draft')+'</button>');break;
case 'confirmleave':if(serverMode){await runRemote(()=>guildAction('leave'),b)}else{state.guild=null;save();closeModal();render()}break;
case 'post':show('Celebrate a small win','<form id="post-form" class="stack"><label class="field">What went well?<textarea name="text" maxlength="280" required placeholder="I finished a chapter, sang a song, or talked to a friend…"></textarea></label><p class="muted">'+(serverMode?'This entry will be visible to current members of your private guild. Don’t include photos, locations or anyone else’s personal details.':'Local journal only. Don’t include personal details about someone else.')+'</p><button class="primary">'+(serverMode?'Share milestone':'Save entry')+'</button></form>');break;
case 'deletepost':if(serverMode){await runRemote(()=>guildAction('deletepost',{id}),b)}else{state.posts=state.posts.filter(p=>p.id!==id);save();render()}break;
case 'skin':show(id,'<div class="prop" style="height:130px">✧</div><p>Cosmetic concept. No payment is available in this prototype. All earned progress stays free.</p><button class="primary" data-close>Back</button>');break;
case 'reminder':show('Reminders','<p>'+ (state.reminder?'Preferred time: '+e(state.reminder):'No preferred time yet.')+'</p><p class="muted">Background notifications require a server or supported permission-based push implementation. Nothing is sent by this prototype.</p><button class="primary" data-nav="profile">Set preferences</button>');break;
case 'export':{const exportData=serverMode?{...state,timer:null,guild:null,posts:[]}:state;const blob=new Blob([JSON.stringify({...exportData,arc2:arcExport(),deviceProgress:lifeDeviceExport()},null,2)],{type:'application/json'}),url=URL.createObjectURL(blob),link=document.createElement('a');link.href=url;link.download='lifearc-progress.json';link.click();setTimeout(()=>URL.revokeObjectURL(url),1000);toast('Personal progress export prepared.');break}
case 'logout':if(serverMode)await runRemote(async()=>{await api('/api/auth/logout',{});clearSession();toast('Signed out.')},b);break;
case 'reset':show(serverMode?'Reset personal progress?':'Delete all local data?','<p>'+(serverMode?'This permanently resets your character progress and personal preferences on the server. Your account and guild membership remain.':'This removes your local profile, wins, scratchbook, décor, games and preferences. Synced private win history, public photos and squad data are separate; manage them in Me and Circle.')+'</p><div class="delete-confirm-actions"><button class="secondary" data-close>Cancel</button><button class="danger-confirm" data-action="confirmreset">'+(serverMode?'Reset progress':'Delete all data')+'</button></div>');break;
case 'confirmreset':if(serverMode){await runRemote(async()=>{await progress('reset');tab='today';closeModal();render();toast('Personal progress reset.')},b)}else{state=freshState();onboardingStep=1;onboardingName='';onboardingInterests=[];try{localStorage.removeItem(KEY);clearDaily();clearWorld();clearArcLocal();clearLifeCache();resetExperience();analyticsSetConsent(false)}catch{}selected=state.profile.avatar;selectedPresentation=presentationOf(state.profile.characterPresentation);tab='today';closeModal();render();toast('Local data deleted.')}break;
case 'delete-account':if(serverMode)show('Delete account permanently?','<p>This permanently removes your account, personal progress, guild membership and your shared milestones. This cannot be undone.</p><form id="delete-account-form" class="stack"><label class="field">Current password<input type="password" name="password" required autocomplete="current-password"></label><button class="primary danger" type="submit">Permanently delete my account</button><button class="secondary" type="button" data-close>Cancel</button></form>');break;
}});
document.addEventListener('submit',async ev=>{const form=ev.target;ev.preventDefault();if(busy)return;const data=new FormData(form),submit=form.querySelector('[type="submit"]')||form.querySelector('button:last-child');
 if(form.id==='setup-arc'&&!serverMode){const name=String(data.get('name')||'').trim(),focus=String(data.get('focus')||'health');if(!name||!data.has('adult')||!data.has('consent')||!chooseFocus(focus,{newUser:true}))return;analyticsSetConsent(data.has('analytics'));state.profile={name,avatar:selected,characterPresentation:selectedPresentation,consent:true,interests:[]};if(['health','mix'].includes(focus)&&form.querySelector('.step-starter')?.open)lifeFirstHabit(String(data.get('firstHabit')||'none'));save();lifeSelect(experiencePreferred());tab='today';render();refreshArc();window.scrollTo(0,0);return}
 if(form.id==='focus-settings'){if(chooseFocus(String(data.get('focus')))){lifeSelect(experiencePreferred());render();toast('Focus saved. Your existing tools stay available.')}return}
 if(form.id==='setup-name'&&!serverMode){onboardingName=String(data.get('name')||'').trim();if(!onboardingName)return;onboardingStep=2;render();window.scrollTo(0,0);return}
 if(form.id==='setup-goals'&&!serverMode){if(!data.has('adult')||!data.has('consent')||!onboardingName)return;state.profile={name:onboardingName,avatar:selected,characterPresentation:selectedPresentation,consent:true,interests:cleanInterests(data.getAll('interest'))};save();onboardingStep=1;onboardingName='';onboardingInterests=[];render();window.scrollTo(0,0);return}
 if(form.id==='onboard'){
  const name=String(data.get('name')||'').trim();
  if(serverMode){if(authMode==='register'&&!name){toast('Choose a player name.');return;}await runRemote(async()=>{const fields={email:String(data.get('email')||'').trim(),password:String(data.get('password')||'')};const path=authMode==='login'?'login':'register';if(path==='register')Object.assign(fields,{name,avatar:selected,adult:data.has('adult')});const result=await api('/api/auth/'+path,fields);applyServer(result);tab='today';render();toast(path==='login'?'Welcome back!':'Welcome to LifeArc!')},submit)}
  else{if(!name){toast('Choose a player name.');return}state.profile={name,avatar:selected,characterPresentation:selectedPresentation,consent:true};save();render();toast('Welcome to LifeArc!')}
 }
 if(form.id==='profile'){const name=String(data.get('name')||'').trim();if(!name)return;const reminder=String(data.get('reminder')||'');if(serverMode){await runRemote(async()=>{await progress('profile',{name,avatar:selected,reminder});render();toast('Preferences saved.')},submit)}else if(arcSignedIn()){submit.disabled=true;try{await syncLook({alias:name,fit:selected,model:selectedPresentation,reminder});state.profile.interests=cleanInterests(data.getAll('interest'));save();render();toast('Account preferences synced.')}catch(ex){toast(ex.message);submit.disabled=false}}else{state.profile.name=name;state.profile.avatar=selected;state.profile.characterPresentation=selectedPresentation;state.profile.interests=cleanInterests(data.getAll('interest'));state.reminder=reminder;save();render();toast('Preferences saved.')}}
 if(form.id==='guild-form'){const name=String(data.get('name')||'').trim(),goal=String(data.get('goal')||'').trim();if(!name||!goal)return;if(serverMode){await runRemote(()=>guildAction('create',{name,goal}),submit)}else{state.guild={name,goal};save();closeModal();render();toast('Guild draft saved.')}}
 if(form.id==='join-form'&&serverMode){const code=String(data.get('code')||'').trim();if(code)await runRemote(()=>guildAction('join',{code}),submit)}
 if(form.id==='post-form'){const text=String(data.get('text')||'').trim();if(!text)return;if(serverMode){await runRemote(()=>guildAction('post',{text}),submit)}else{state.posts.push({id:crypto.randomUUID?.()||Date.now().toString(),day:date(),text});save();closeModal();render();toast('Milestone saved locally.')}}
 if(form.id==='delete-account-form'&&serverMode){await runRemote(async()=>{await api('/api/progress/action',{action:'delete-account',password:String(data.get('password')||'')});clearSession();toast('Your account has been deleted.')},submit)}
});

document.addEventListener('change',ev=>{
 if(ev.target.id==='analytics-consent'){if(analyticsSetConsent(ev.target.checked)){lastAnalyticsTab='';trackCurrentTab();toast(ev.target.checked?'Anonymous analytics enabled.':'Analytics off. Removal requested.')}else{ev.target.checked=false;toast('Could not save this preference.')}return}
 if(ev.target.id==='proof'){selectProof(ev.target);return}
 if(ev.target.id==='honest')refreshProofButton();
});
// Cancelling a subsequent file picker must never leave an old proof eligible.
document.addEventListener('cancel',ev=>{
 if(ev.target.id!=='proof'||busy)return;
 const box=modal.querySelector('#proofpreview');
 clearProof();ev.target.value='';if(box)box.textContent='No image selected. Choose a proof image before completing.';refreshProofButton();
},true);
boot();refreshArc().then(refreshLifeSummary);
if('serviceWorker' in navigator&&location.protocol!=='file:')navigator.serviceWorker.register('./sw.js').catch(()=>{});

document.addEventListener('daily-hub-change',()=>{if(!booting&&!bootError&&state.profile.consent)render()});

if(new URLSearchParams(location.search).get('progress')==='1'){setTimeout(()=>{if(state.profile.consent)arcExplore()},800)}
document.addEventListener('arc2-change',()=>{if(!booting&&!bootError&&state.profile.consent&&['today','guild','home','me','hero','season','calendar','progress','history','settings','extras'].includes(tab))render()});
document.addEventListener('arc-calendar-change',()=>{if(!booting&&!bootError&&state.profile.consent&&['calendar','today','progress'].includes(tab))render()});
document.addEventListener('arc2-nav',ev=>setTab(ev.detail));
document.addEventListener('arc2-explore',arcExplore);
document.addEventListener('arc2-capture',()=>document.querySelector('[data-arc-action="capture"]')?.click());

document.addEventListener('open-arc-world',()=>setTab('world'));

new MutationObserver(records=>{if(records.some(r=>r.addedNodes.length))applyFeatures(app)}).observe(app,{childList:true,subtree:true});
