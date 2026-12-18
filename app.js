import {FORMS,SEASONS,QUESTS,SIDE,ALL,dayKey,seasonInfo,freshState,stats,done,daily,complete,reveal,seasonForms,safeState} from './engine.js';
const KEY='lifearc.v1', MODE_KEY='lifearc.serverMode.v1';
let serverMode=false,user=null,serverDay=null,remoteGuild=null,guildLoaded=false,authMode='register',busy=false,booting=true,bootError='',guildError='';
let guildRefreshTimer=null,dayRefreshTimer=null,guildRevision=0,stateRevision=0;
let proofDraft=null,proofRevision=0;
const MAX_INPUT=5*1024*1024,MAX_PROOF=300*1024,MAX_DIMENSION=1600;
const indiaDate=()=>{const parts=new Intl.DateTimeFormat('en-IN',{timeZone:'Asia/Kolkata',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(new Date());const v=t=>parts.find(p=>p.type===t)?.value;return v('year')+'-'+v('month')+'-'+v('day')};
let state;try{state=safeState(JSON.parse(localStorage.getItem(KEY)))}catch{state=freshState()}
let tab='today', selected=state.profile.avatar, timerTicker=null, previewURL=null, toastTimer;
const app=document.querySelector('#app'), modal=document.querySelector('#modal');
const e=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const fmt=n=>Number(n).toLocaleString('en-IN');
const date=()=>serverMode?(serverDay||indiaDate()):dayKey();
const nav=[['today','◷','Today'],['hero','◇','Hero'],['guild','✦','Guild'],['season','◈','Season'],['profile','◎','Profile']];
function save(){if(serverMode)return true;try{localStorage.setItem(KEY,JSON.stringify(state));return true}catch{toast('Storage is unavailable. Progress can only be kept in this session.');return false}}
function toast(t){const el=document.querySelector('#toast');el.textContent=t;el.classList.add('visible');clearTimeout(toastTimer);toastTimer=setTimeout(()=>el.classList.remove('visible'),3200)}
function brand(){return '<div class="brand"><span class="brandmark">↗</span><span>Life<span style="color:var(--accent)">Arc</span></span></div>'}
function navHTML(cls){return '<nav class="'+cls+'" aria-label="Main navigation">'+nav.map(([id,icon,n])=>'<button data-nav="'+id+'" '+(tab===id?'class="active" aria-current="page"':'')+'><span class="glyph" aria-hidden="true">'+icon+'</span><span>'+n+'</span></button>').join('')+'</nav>'}
function avatar(form=stats(state,date()).form,style=state.profile.avatar){const a=['ember','iris','jade'].includes(style)?style:'ember';return '<div class="avatar-stage '+a+'" style="--formcolor:'+form.color+'" aria-label="Original stylised '+e(form.name)+' avatar"><div class="aura"></div><div class="rings"></div><div class="bust"><div class="neck"></div><div class="head"><i class="eye left"></i><i class="eye right"></i><i class="mouth"></i></div><div class="hair"></div><div class="coat"><div class="lapel"></div><div class="crest"></div></div></div></div>'}
function bar(value){return '<div class="bar" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="'+Math.round(Math.max(0,Math.min(100,value)))+'"><i style="width:'+Math.max(0,Math.min(100,value))+'%"></i></div>'}
function picker(){return '<div class="avatar-picker">'+[['ember','Ember'],['iris','Iris'],['jade','Jade']].map(([id,n])=>'<button type="button" data-avatar="'+id+'" class="'+(selected===id?'selected':'')+'">'+n+'</button>').join('')+'</div>'}
function charter(){return '<p>LifeArc celebrates safe, voluntary real-life progress. Your health, consent and privacy come first.</p><ul><li>Skip, substitute, pause or rest at any time, without penalties.</li><li>No danger, threats, harassment, coercion, illegal acts, extreme exercise, restrictive dieting or sleep deprivation.</li><li>Respect other people’s consent; do not share private data or photos.</li><li>XP and characters never determine your worth. Purchases will be optional and cosmetic only.</li></ul><p class="muted">Prototype charter, not final legal terms.</p>'}
function onboarding(){
 const logging=serverMode&&authMode==='login';
 const fields=serverMode?'<label class="field">Email<input name="email" type="email" required autocomplete="email" placeholder="you@example.com" maxlength="254"></label><label class="field">Password<input name="password" type="password" '+(logging?'':'minlength="10"')+' maxlength="128" required autocomplete="'+(logging?'current-password':'new-password')+'"></label>'+(logging?'':'<small>At least 10 characters. Use a unique password.</small>'):'';
 const identity=logging?'':'<div id="onboard-avatar">'+avatar(FORMS[0],selected)+'</div>'+picker()+'<label class="field">Player name<input id="name" name="name" maxlength="25" placeholder="Your alias" required autocomplete="nickname"></label><div class="notice">Free starter avatar preset. Personalised selfie-to-anime generation is planned; no selfie is requested at sign-up.</div>';
 app.innerHTML='<main class="onboarding">'+brand()+'<div class="eyebrow">'+(logging?'Continue your journey':'Begin your journey')+'</div><h1>'+ (logging?'Welcome back.':'Become your own hero.')+'</h1><p class="muted">Choose your look, start small, and earn character forms through genuine real-world progress.</p>'+(serverMode?'<div class="notice">Account mode · progress is saved on this server. This is a closed-beta prototype.</div>':'')+'<form id="onboard" class="card">'+identity+fields+(logging?'':'<label class="choice"><input id="age" name="adult" type="checkbox" required> I am 18 or older.</label><label class="choice"><input name="consent" type="checkbox" required> I agree to the player charter: all quests are safe and voluntary.</label><button type="button" class="plain" data-action="charter">Read the player charter</button>')+'<button class="primary" type="submit">'+(logging?'Sign in':serverMode?'Create account ↗':'Start my arc ↗')+'</button>'+(serverMode?'<button type="button" class="secondary" data-action="auth-toggle">'+(logging?'Create an account':'Already have an account? Sign in')+'</button><small>No email verification or password recovery in this prototype. Keep your credentials safe.</small>':'<small>Local prototype. Data stays in this browser; no account is created.</small>')+'</form></main>';
}
function proofStatus(id){
 const completion=state.completions.find(x=>x.id===id&&x.day===date());
 const receipt=completion?.proof;
 return receipt?.status==='submitted-unverified'?(receipt.source==='local-preview'?'Local receipt · unverified':'Submitted · unverified'):'Recorded before proof rule';
}
function questCard(q,s){const finished=done(state,q.id,date());return '<article class="quest"><div class="qicon" aria-hidden="true">'+q.icon+'</div><div class="qbody"><div class="qtitle">'+e(q.title)+'</div><div class="meta">'+e(q.category)+' · ~'+q.mins+' min · +'+q.xp+' XP</div></div><div class="qactions">'+(finished?'<div class="proof-complete"><span class="done">✓ Done</span><small>'+e(proofStatus(q.id))+'</small></div>':'<button class="secondary" data-action="skip" data-id="'+q.id+'" aria-label="Swap '+e(q.title)+'">↻</button><button class="primary" data-action="quest" data-id="'+q.id+'">Start</button>')+'</div></article>'}
function today(){const s=stats(state,date()), season=seasonInfo(date());const next=s.next, progress=next?(s.days-s.form.day)/(next.day-s.form.day)*100:100;const side=SIDE.find(q=>q.id===state.revealed[date()]);return '<div class="welcome"><div><div class="eyebrow">Your journey</div><h1>Hey, '+e(state.profile.name)+'.</h1><p>Small steps. Real progress.</p></div><span class="pill">'+e(season.name)+' · Q'+(season.index+1)+'</span></div><section class="hero"><div class="info"><span class="eyebrow">Level '+s.level+' · Form '+(s.rank+1)+'</span><h2>'+e(s.form.name)+'</h2><p class="muted">'+(next?'Your next form is '+e(next.name)+'. Keep showing up at your own pace.':'You earned all ten starting forms. Seasonal journeys await.')+'</p><div class="barlabel"><span>'+s.days+' qualifying days</span><span>'+(next?next.day+' to unlock':'Complete')+'</span></div>'+bar(progress)+'<button class="primary" data-nav="hero">View hero ↗</button></div>'+avatar(s.form)+'</section><div class="statgrid"><div class="stat"><div class="muted">Total XP</div><strong>'+fmt(s.xp)+'</strong></div><div class="stat"><div class="muted">Active days</div><strong>'+s.days+'</strong></div><div class="stat"><div class="muted">Quests today</div><strong>'+s.today.filter(x=>!x.id.startsWith('side-')).length+'/3</strong></div></div><div class="sectiontop"><h2>Today’s quests</h2><span class="muted">Choose what fits you</span></div><div class="questlist">'+daily(state,date()).map(q=>questCard(q,s)).join('')+(daily(state,date()).length===0?'<div class="notice">No quests left today. Take a break, or restore your suggestions.</div><button class="secondary" data-action="restore">Restore suggestions</button>':'')+'</div><div class="hidden"><div class="qicon">✧</div><div class="content"><div class="eyebrow" style="color:#d8b5f4">Side quest</div><h3>'+e(side?side.title:'A hidden adventure')+'</h3><div class="meta">'+e(side?'Reward: '+side.reward:'Discover something beyond your usual routine.')+'</div></div>'+(side?(done(state,side.id,date())?'<div class="proof-complete"><span class="done">✓ Done</span><small>'+e(proofStatus(side.id))+'</small></div>':'<button class="primary" data-action="quest" data-id="'+side.id+'">Explore</button>'):'<button class="primary" data-action="reveal">Reveal</button>')+'</div><p class="caption" style="margin-top:15px">You can skip any quest. Rest is progress, too.</p>'}
function hero(){const s=stats(state,date()), rewards=[...new Set(state.completions.map(c=>SIDE.find(q=>q.id===c.id)?.reward).filter(Boolean))], seasonal=seasonForms(state);return '<div class="welcome"><div><div class="eyebrow">Character locker</div><h1>Your evolution</h1><p>Power is earned, not bought.</p></div><span class="pill">Level '+s.level+'</span></div><section class="hero"><div class="info"><span class="eyebrow">Form '+(s.rank+1)+' of 10</span><h2>'+e(s.form.name)+'</h2><div class="barlabel"><span>Level XP</span><span>'+s.levelXP+'/250</span></div>'+bar(s.levelXP/250*100)+'<p class="muted">'+(s.next?'Next: '+e(s.next.name)+' at '+s.next.day+' active days.':'All initial forms earned!')+'</p></div>'+avatar(s.form)+'</section><div class="sectiontop"><h2>Ten free forms</h2><small>'+s.days+' qualifying days</small></div><div class="form-grid">'+FORMS.map((f,i)=>'<button class="form '+(i<=s.rank?'unlocked':'')+'" style="--formcolor:'+f.color+'" data-action="form" data-id="'+i+'"><span class="num">'+(i+1)+'</span><strong>'+f.name+'</strong><small>'+(i<=s.rank?'✓ Unlocked':f.day+' days')+'</small></button>').join('')+'</div><div class="sectiontop"><h2>Earned props</h2><small>'+rewards.length+'</small></div><div class="grid2">'+(rewards.length?rewards.map(r=>'<div class="item"><div class="prop">✧</div><strong>'+e(r)+'</strong><small>Earned from side quests</small></div>').join(''):'<div class="notice" style="grid-column:1/-1">Complete a hidden quest to earn your first prop.</div>')+'</div><section class="card"><h2>Seasonal forms</h2>'+(seasonal.length?seasonal.map(x=>'<div class="notice">'+e(x)+' · '+SEASONS[Number(x.slice(-1))-1].reward+'</div>').join(''):'<p class="muted">After Form 10, unlock a free form in each eligible quarter with 15 active days.</p>')+'</section>'}
function localGuild(){return '<div class="welcome"><div><div class="eyebrow">Together, not competitive</div><h1>Guild hall</h1><p>Celebrate genuine progress with friends.</p></div></div><div class="notice">Local preview only. No live accounts, invitations or shared feed yet. Your entries stay on this device.</div><section class="card"><h2>'+e(state.guild?.name||'Start a guild')+'</h2><p class="muted">'+(state.guild?'Your private guild draft. Invite and live sync will be added with the backend.':'Create a private guild draft and make a positive shared goal.')+'</p>'+(state.guild?'<p>'+e(state.guild.goal)+'</p><div class="barlabel"><span>Personal contribution</span><span>'+Math.min(stats(state,date()).days,7)+'/7 days</span></div>'+bar(Math.min(stats(state,date()).days,7)/7*100)+'<button class="secondary" data-action="leave">Remove guild draft</button>':'<button class="primary" data-action="guild">Create guild draft</button>')+'</section><div class="sectiontop"><h2>Progress journal</h2><button class="plain" data-action="post">+ Share a milestone</button></div><div class="feed">'+(state.posts.length?state.posts.slice().reverse().map(p=>'<article class="feeditem"><div class="qicon">✦</div><div style="flex:1"><strong>'+e(state.profile.name)+'</strong><p>'+e(p.text)+'</p><small>'+e(p.day)+' · Local journal</small></div><button class="link" data-action="deletepost" data-id="'+e(p.id)+'">Delete</button></article>').join(''):'<div class="notice">No entries yet. Record a small win, a creative moment or a new skill.</div>')+'</div>'}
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
function season(){const s=stats(state,date()), sc=seasonInfo(date());let items=[['Royal Coat','◈',99],['Celestial Aura','✧',149],['Explorer Pack','◇',199]];return '<div class="welcome"><div><div class="eyebrow">Season '+(sc.index+1)+' · '+sc.quarter.slice(0,4)+'</div><h1>'+e(sc.name)+'</h1><p>'+e(sc.theme)+'.</p></div></div><div class="seasonbanner"><span class="eyebrow">Quarterly adventure</span><h2>'+e(sc.reward)+'</h2><p>Earn a free themed character after unlocking all ten initial forms and completing 15 qualifying days this quarter.</p><div class="barlabel"><span>'+Math.min(s.seasonal,15)+'/15 seasonal days</span><span>'+(s.eligible?'✓ Earned':s.rank<9?'Initial forms in progress':'Keep it up')+'</span></div>'+bar(s.seasonal/15*100)+'</div><div class="sectiontop"><h2>Collectibles preview</h2><small>Not for sale yet</small></div><div class="grid2">'+items.map(([n,ic,price])=>'<div class="item"><div class="prop">'+ic+'</div><strong>'+n+'</strong><small>Proposed ₹'+price+' · Cosmetic only</small><button class="secondary" data-action="skin" data-id="'+n+'">Preview</button></div>').join('')+'</div><section class="card"><h2>Season archive</h2><p class="muted">Earned characters stay yours. Missed seasonal reward archive is planned; there is no deadline penalty.</p><div class="feed">'+SEASONS.map((x,i)=>'<div class="feeditem"><div class="qicon">Q'+(i+1)+'</div><div><strong>'+x.name+'</strong><p>'+x.theme+'</p></div></div>').join('')+'</div></section>'}
function profile(){return '<div class="welcome"><div><div class="eyebrow">Your choices</div><h1>Profile</h1><p>Manage your preferences and '+(serverMode?'account.':'local data.')+'</p></div></div><form id="profile" class="card"><div id="profile-avatar">'+avatar(stats(state,date()).form,selected)+'</div>'+picker()+'<label class="field">Player name<input name="name" maxlength="25" required value="'+e(state.profile.name)+'"></label>'+(serverMode?'<small>Signed in as '+e(user?.email)+'</small>':'')+'<label class="field">Optional preferred reminder time<input name="reminder" type="time" value="'+e(state.reminder)+'"></label><small>'+(serverMode?'Stored with your account.':'Stored on-device.')+' This build has no background push notification service.</small><button class="primary">Save preferences</button></form><section class="card"><h2>Activity connections</h2><div class="notice">Planned, permission-dependent. Strava activity imports will be private, per provider rules. Playo and Cult.fit require partnership confirmation.</div><div class="feed">'+['Strava','Playo','Cult.fit'].map(n=>'<div class="feeditem"><div class="qicon">↗</div><div><strong>'+n+'</strong><p class="muted">Not connected</p></div></div>').join('')+'</div></section><section class="card"><h2>Privacy & safety</h2><button class="secondary" data-action="charter">Player charter</button><button class="secondary" data-action="export">Export my progress</button>'+(serverMode?'<button class="secondary" data-action="logout">Sign out</button><button class="secondary danger" data-action="reset">Reset personal progress</button><button class="secondary danger" data-action="delete-account">Delete account</button><small>Progress is stored on the server. Submitted proof images are private, retained for up to 30 days and not AI-verified. Guild milestones are visible only to current members. This prototype is not a public production launch.</small>':'<button class="secondary danger" data-action="reset">Delete my local data</button><small>No cloud account. The local preview saves only a proof receipt and digest, never the image. The image is not uploaded or AI-verified. Data is editable on this device, so it is not competitive or server-authoritative.</small>')+'</section>'}
function render(){
 if(booting||bootError){app.innerHTML='<main class="onboarding">'+brand()+'<section class="card"><h1>'+ (booting?'Getting ready…':'Connection unavailable')+'</h1><p class="muted">'+e(bootError||'Checking for your LifeArc account server.')+'</p>'+(booting?'':'<button class="primary" data-action="retry-boot">Try again</button>')+'</section></main>';return;}
 if(serverMode?!user:!state.profile.consent){onboarding();return;}
 const contents={today,hero,guild,season,profile}[tab]();
 app.innerHTML='<div class="shell"><aside class="side">'+brand()+navHTML('nav')+'<div class="sidefoot">v0.2 · '+(serverMode?'Account prototype':'Local prototype')+'<br>Real life comes first.</div></aside><main class="main"><header class="topbar"><div class="mobilebrand">'+brand()+'</div><span class="topdate">'+new Intl.DateTimeFormat('en-IN',{weekday:'long',month:'long',day:'numeric',...(serverMode?{timeZone:'Asia/Kolkata'}:{})}).format(new Date())+'</span><div class="top-actions"><button class="iconbtn" data-action="reminder" aria-label="Reminder">◷</button><button class="iconbtn" data-nav="profile" aria-label="Profile">'+e(state.profile.name.slice(0,1).toUpperCase())+'</button></div></header>'+contents+'</main>'+navHTML('bottom')+'</div>'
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
function timerText(){const t=modal.querySelector('#timerface');if(t)t.textContent=clock(delta());const btn=modal.querySelector('#timer-toggle');if(btn)btn.textContent=state.timer?.started?'Pause timer':delta()?'Resume timer':'Start timer'}
function openQuest(id){
 const q=ALL.find(v=>v.id===id);if(!q||done(state,id,date()))return;
 if(state.timer?.id!==id||state.timer.day!==date())state.timer={id,day:date(),started:null,elapsed:0};
 save();
 show(q.title,'<p>'+e(q.desc)+'</p><div class="notice">Optional and safe. Stop, swap, or rest whenever you need. Suggested '+q.mins+' minutes, not a requirement.</div><div class="timer" id="timerface">'+clock(delta())+'</div><button class="secondary" id="timer-toggle" data-action="timer">'+(state.timer.started?'Pause timer':delta()?'Resume timer':'Start timer')+'</button><div class="proof-instructions"><p><strong>Evidence required to earn XP.</strong> Choose a relevant photo or screenshot, such as a photo of notes, a timer screen, or a redacted activity check-in. You may submit a safe, non-sensitive alternative.</p><p>Never include bystanders, IDs, addresses, bank details, intimate photos, confidential work, or private conversations. Redact them before choosing the image.</p></div><label class="field">Proof image (JPEG, PNG or WebP; max 5 MB)<input type="file" id="proof" accept="image/jpeg,image/png,image/webp" aria-describedby="proofpreview" required></label><div id="proofpreview" class="receipt proof-preview" role="status" aria-live="polite">No image selected. Choose an image to preview it before submission.</div><label class="choice"><input type="checkbox" id="honest"> I honestly completed this activity or a safe equivalent, and this evidence is mine to share.</label><button class="primary" data-action="finish" data-id="'+id+'" disabled>'+ (serverMode?'Submit proof':'Record local proof receipt')+' · +'+q.xp+' XP</button><small>'+(serverMode?'Images are re-encoded to remove embedded metadata, privately retained for up to 30 days, and structurally accepted only. This is not AI or human verification.':'Local preview only: a digest receipt is saved. The image is discarded after submission and never uploaded. No AI or human verification.')+'</small><button class="plain" data-close>Not now · no penalty</button>');
 timerTicker=setInterval(timerText,500);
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
 state=safeState(data.state);selected=state.profile.avatar;
 if(user)user={...user,name:state.profile.name};
}
function clearSession(){stateRevision++;guildRevision++;user=null;state=freshState();selected=state.profile.avatar;serverDay=null;remoteGuild=null;guildLoaded=false;guildError='';tab='today';authMode='login';clearInterval(guildRefreshTimer);guildRefreshTimer=null;closeModal();render()}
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
function setTab(id){if(!nav.some(n=>n[0]===id))return;tab=id;selected=state.profile.avatar;guildRevision++;if(id==='guild'&&serverMode){remoteGuild=null;guildLoaded=false;guildError=''}render();window.scrollTo({top:0,behavior:'instant'});clearInterval(guildRefreshTimer);guildRefreshTimer=null;if(serverMode&&user&&id==='guild'){refreshGuild();guildRefreshTimer=setInterval(()=>{if(document.visibilityState==='visible'&&!busy&&!modal.open)refreshGuild({silent:true})},10000)}}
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
  state=freshState();selected=state.profile.avatar;authMode=known?'login':'register';
  try{applyServer(await api('/api/me'))}catch(err){if(err.status!==401)throw err;user=null;}
  clearInterval(dayRefreshTimer);dayRefreshTimer=setInterval(refreshDate,60000);
 }catch(err){if(known||serverMode){serverMode=true;bootError=err.message||'The account server is unavailable. Try again.';}else{serverMode=false;}}
 booting=false;render()
}
document.addEventListener('visibilitychange',refreshDate);
document.addEventListener('click',async ev=>{const b=ev.target.closest('button');if(!b)return;if(b.hasAttribute('data-close')){if(!busy)closeModal();return}if(b.dataset.nav){if(!busy){closeModal();setTab(b.dataset.nav)}return}if(b.dataset.avatar){if(busy)return;selected=b.dataset.avatar;document.querySelectorAll('[data-avatar]').forEach(x=>x.classList.toggle('selected',x.dataset.avatar===selected));const a=document.querySelector('#onboard-avatar,#profile-avatar');if(a)a.innerHTML=avatar(stats(state,date()).form,selected);return}const a=b.dataset.action,id=b.dataset.id;if(!a||busy)return;
switch(a){
case 'retry-boot':boot();break;
case 'auth-toggle':authMode=authMode==='login'?'register':'login';render();break;
case 'charter':show('Player charter',charter()+'<button class="primary" data-close>Understood</button>');break;
case 'quest':openQuest(id);break;
case 'timer':if(state.timer.started){state.timer.elapsed+=Date.now()-state.timer.started;state.timer.started=null}else state.timer.started=Date.now();save();timerText();break;
case 'finish':{
 if(!modal.querySelector('#honest')?.checked){toast('Please confirm honestly before completing.');return}
 if(!proofDraft||proofDraft.id!==id||proofDraft.day!==date()){toast('Choose a valid proof image before completing.');refreshProofButton();return}
 if(state.timer?.id!==id||state.timer.day!==date()){closeModal();render();toast('A new day has begun. Reopen today’s quest.');return}
 const before=stats(state,date()),dur=Math.min(delta(),86400),draft=proofDraft;
 if(seenProof(draft.digest)){clearProof();const input=modal.querySelector('#proof');if(input)input.value='';const box=modal.querySelector('#proofpreview');if(box)box.textContent='This proof has already been used. Choose another image.';refreshProofButton();toast('Duplicate proof image.');return}
 const finish=result=>{if(!result?.ok){toast(result?.reason||'Proof could not be accepted.');return;}state.timer=null;save();closeModal();render();const after=stats(state,date());const xp=result.xp+' XP';toast((serverMode?'Proof submitted · unverified':'Local receipt saved · unverified')+' · '+(after.rank>before.rank?'New form: '+after.form.name:xp))};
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
case 'reveal':if(serverMode){await runRemote(async()=>{await progress('reveal');render();toast('Side quest discovered!')},b)}else{const q=reveal(state,date());if(!q){toast('Two side quests revealed this week. Enjoy your time!');break}save();render();toast('Side quest discovered!')}break;
case 'form':{const f=FORMS[Number(id)];if(!f)return;show(f.name,avatar(f)+ '<p>'+ (stats(state,date()).days>=f.day?'Earned character form.':'Unlock after '+f.day+' qualifying active days. No streak reset or purchase.')+'</p><button class="primary" data-close>Back to locker</button>');break}
case 'guild-refresh':refreshGuild();break;
case 'guild':show(serverMode?'Create a guild':'Create a guild draft','<form id="guild-form" class="stack"><label class="field">Guild name<input name="name" maxlength="30" required placeholder="The Underdogs"></label><label class="field">Shared positive goal<input name="goal" maxlength="100" required placeholder="Show up for ourselves this week"></label><button class="primary">'+(serverMode?'Create private guild':'Save local draft')+'</button></form>');break;
case 'join':if(serverMode)show('Join a private guild','<form id="join-form" class="stack"><label class="field">Invite code<input name="code" required maxlength="40" autocomplete="off" placeholder="Enter invitation code"></label><p class="muted">You can leave at any time. Choose a guild that respects your privacy and boundaries.</p><button class="primary">Join guild</button></form>');break;
case 'leave':show(serverMode?'Leave guild?':'Remove guild draft?','<p>'+(serverMode?'You will lose access to this guild and its feed. Your shared posts are removed. Personal character progress stays yours.':'This removes the local guild draft, not your personal progress.')+'</p><button class="secondary danger" data-action="confirmleave">'+(serverMode?'Leave guild':'Remove draft')+'</button>');break;
case 'confirmleave':if(serverMode){await runRemote(()=>guildAction('leave'),b)}else{state.guild=null;save();closeModal();render()}break;
case 'post':show('Celebrate a small win','<form id="post-form" class="stack"><label class="field">What went well?<textarea name="text" maxlength="280" required placeholder="I finished a chapter, sang a song, or talked to a friend…"></textarea></label><p class="muted">'+(serverMode?'This entry will be visible to current members of your private guild. Don’t include photos, locations or anyone else’s personal details.':'Local journal only. Don’t include personal details about someone else.')+'</p><button class="primary">'+(serverMode?'Share milestone':'Save entry')+'</button></form>');break;
case 'deletepost':if(serverMode){await runRemote(()=>guildAction('deletepost',{id}),b)}else{state.posts=state.posts.filter(p=>p.id!==id);save();render()}break;
case 'skin':show(id,'<div class="prop" style="height:130px">✧</div><p>Cosmetic concept. No payment is available in this prototype. All earned progress stays free.</p><button class="primary" data-close>Back</button>');break;
case 'reminder':show('Reminders','<p>'+ (state.reminder?'Preferred time: '+e(state.reminder):'No preferred time yet.')+'</p><p class="muted">Background notifications require a server or supported permission-based push implementation. Nothing is sent by this prototype.</p><button class="primary" data-nav="profile">Set preferences</button>');break;
case 'export':{const exportData=serverMode?{...state,timer:null,guild:null,posts:[]}:state;const blob=new Blob([JSON.stringify(exportData,null,2)],{type:'application/json'}),url=URL.createObjectURL(blob),link=document.createElement('a');link.href=url;link.download='lifearc-progress.json';link.click();setTimeout(()=>URL.revokeObjectURL(url),1000);toast('Personal progress export prepared.');break}
case 'logout':if(serverMode)await runRemote(async()=>{await api('/api/auth/logout',{});clearSession();toast('Signed out.')},b);break;
case 'reset':show(serverMode?'Reset personal progress?':'Delete all local data?','<p>'+(serverMode?'This permanently resets your character progress and personal preferences on the server. Your account and guild membership remain.':'This will permanently remove your profile, progress, timer, guild draft and journal from this browser.')+'</p><div class="buttonrow"><button class="secondary" data-close>Cancel</button><button class="primary" data-action="confirmreset">'+(serverMode?'Reset progress':'Delete all data')+'</button></div>');break;
case 'confirmreset':if(serverMode){await runRemote(async()=>{await progress('reset');tab='today';closeModal();render();toast('Personal progress reset.')},b)}else{state=freshState();try{localStorage.removeItem(KEY)}catch{}selected=state.profile.avatar;tab='today';closeModal();render();toast('Local data deleted.')}break;
case 'delete-account':if(serverMode)show('Delete account permanently?','<p>This permanently removes your account, personal progress, guild membership and your shared milestones. This cannot be undone.</p><form id="delete-account-form" class="stack"><label class="field">Current password<input type="password" name="password" required autocomplete="current-password"></label><button class="primary danger" type="submit">Permanently delete my account</button><button class="secondary" type="button" data-close>Cancel</button></form>');break;
}});
document.addEventListener('submit',async ev=>{const form=ev.target;ev.preventDefault();if(busy)return;const data=new FormData(form),submit=form.querySelector('[type="submit"]')||form.querySelector('button:last-child');
 if(form.id==='onboard'){
  const name=String(data.get('name')||'').trim();
  if(serverMode){if(authMode==='register'&&!name){toast('Choose a player name.');return;}await runRemote(async()=>{const fields={email:String(data.get('email')||'').trim(),password:String(data.get('password')||'')};const path=authMode==='login'?'login':'register';if(path==='register')Object.assign(fields,{name,avatar:selected,adult:data.has('adult')});const result=await api('/api/auth/'+path,fields);applyServer(result);tab='today';render();toast(path==='login'?'Welcome back!':'Welcome to LifeArc!')},submit)}
  else{if(!name){toast('Choose a player name.');return}state.profile={name,avatar:selected,consent:true};save();render();toast('Welcome to LifeArc!')}
 }
 if(form.id==='profile'){const name=String(data.get('name')||'').trim();if(!name)return;const reminder=String(data.get('reminder')||'');if(serverMode){await runRemote(async()=>{await progress('profile',{name,avatar:selected,reminder});render();toast('Preferences saved.')},submit)}else{state.profile.name=name;state.profile.avatar=selected;state.reminder=reminder;save();render();toast('Preferences saved.')}}
 if(form.id==='guild-form'){const name=String(data.get('name')||'').trim(),goal=String(data.get('goal')||'').trim();if(!name||!goal)return;if(serverMode){await runRemote(()=>guildAction('create',{name,goal}),submit)}else{state.guild={name,goal};save();closeModal();render();toast('Guild draft saved.')}}
 if(form.id==='join-form'&&serverMode){const code=String(data.get('code')||'').trim();if(code)await runRemote(()=>guildAction('join',{code}),submit)}
 if(form.id==='post-form'){const text=String(data.get('text')||'').trim();if(!text)return;if(serverMode){await runRemote(()=>guildAction('post',{text}),submit)}else{state.posts.push({id:crypto.randomUUID?.()||Date.now().toString(),day:date(),text});save();closeModal();render();toast('Milestone saved locally.')}}
 if(form.id==='delete-account-form'&&serverMode){await runRemote(async()=>{await api('/api/progress/action',{action:'delete-account',password:String(data.get('password')||'')});clearSession();toast('Your account has been deleted.')},submit)}
});

document.addEventListener('change',ev=>{
 if(ev.target.id==='proof'){selectProof(ev.target);return}
 if(ev.target.id==='honest')refreshProofButton();
});
// Cancelling a subsequent file picker must never leave an old proof eligible.
document.addEventListener('cancel',ev=>{
 if(ev.target.id!=='proof'||busy)return;
 const box=modal.querySelector('#proofpreview');
 clearProof();ev.target.value='';if(box)box.textContent='No image selected. Choose a proof image before completing.';refreshProofButton();
},true);
boot();
if('serviceWorker' in navigator&&location.protocol!=='file:')navigator.serviceWorker.register('./sw.js').catch(()=>{});
