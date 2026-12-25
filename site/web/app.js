import {accountProfile} from './account-profile.js';
import {clearInstants} from './instants.js';
import {assistantLauncher,configureAssistant,openAssistantUpdates,closeAssistantUpdates} from './assistant.js';
import {configureCoachChat,closeCoachChat} from './coach-chat.js';
import {openRoutineFocus} from './focus-session.js';
import {guideCard,configureGuide,clearGuide} from './guided.js';
import {assistantFeature} from './assistant-rules.js';
import {startStory,storyChoose,storyScene,storyCount} from './story-rules.js';
import {icon,tabBar,mountDesign,skeleton} from './components/index.js';
import {getAppearance,setAppearance} from './appearance.js';
import {t as tr,catalogText,errorText} from './copy/index.js';
import {analyticsTrack,analyticsSetConsent,analyticsConsent,analyticsVisit,analyticsIsAdmin} from './analytics.js';
import {FOCUS_CHOICES,mapTab} from './experience-rules.js';
import {initExperience,resetExperience,chooseFocus,experienceFocus,experiencePreferred,focusField,focusLabel,markExistingAccount,updateExperience,featureEnabled,featureList,enablePrivateTool,restoreExtras,applyFeatures,featureEarned} from './experience.js';
import {configureShareCard} from './share-card.js';
import {communityPage,refreshCommunity} from './community.js';
import {personalRoutineEntry,coachProgressSummary,startRoutineReminders,lifePage,lifeSelect,lifeSection,lifeAssistantDraft,refreshLife,refreshLifeSummary,lifeOnboardField,lifeFirstHabit,lifeDeviceExport,clearLifeCache} from './life-hub.js';
import {calendarPage} from './calendar.js';
import {arcToday,arcWin,arcProgressOverview,arcHistoryPage,arcSettingsLinks,arcAccountHistory,arcCircle,arcCircleRefresh,arcExplore,arcHome,arcMe,refreshArc,arcExport,clearArcLocal,arcPaint,arcSignedIn,arcProfile,arcSaveProfile,arcDays,arcSeasonPage,arcEvolutionCard,arcWornBadge} from './arc2.js';
import {homeCard,homePage,refreshHome} from './home.js';
import {adventureCard,adventurePage,refreshAdventures} from './adventures.js';
import {worldCard,worldPage,worldAura,equipAura,clearWorld} from './arc-world.js';
import {progressCard,progressPage,refreshProgress} from './public-progress.js';
import {dailyHub,winCard,circleWins,reminderCard,clearDaily,startGame} from './daily-hub.js';
import {ERAS,CLOCK,PARTY,TWISTS,dailyIndex,cleanPlay} from './era.js';
import {ARC_FASHION as FITS,arcFitOwned} from './arc-rules.js';
import {FORMS,SEASONS,QUESTS,SIDE,ALL,dayKey,seasonInfo,freshState,stats,done,daily,complete,reveal,seasonForms,safeState,INTERESTS,cleanInterests,streak,COLLECTIBLES,collectibleStatus,openCollectible,equipCollectible} from './engine.js';
const KEY="lifearc.v1", MODE_KEY="lifearc.serverMode.v1";
const googlePilot=document.documentElement.dataset.lifearcAuth==='google';
let serverMode=false,user=null,serverDay=null,remoteGuild=null,guildLoaded=false,authMode='register',busy=false,booting=true,bootError='',guildError='';
let guildRefreshTimer=null,dayRefreshTimer=null,guildRevision=0,stateRevision=0;
let proofDraft=null,proofRevision=0;
const MAX_INPUT=5*1024*1024,MAX_PROOF=300*1024,MAX_DIMENSION=1600;
const indiaDate=()=>{const parts=new Intl.DateTimeFormat('en-IN',{timeZone:'Asia/Kolkata',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(new Date());const v=t=>parts.find(p=>p.type===t)?.value;return v('year')+'-'+v('month')+'-'+v('day')};
let state;try{state=safeState(JSON.parse(localStorage.getItem(KEY)))}catch{state=freshState()}
initExperience(!!state.profile.consent);
const presentationOf=v=>v==='female'?'female':'male';
const play=()=>state.play=cleanPlay(state.play);
const identity=()=>{const v=arcProfile()||googlePilot?accountProfile(state.profile,arcProfile(),true):{...state.profile,era:play().era,reminder:state.reminder};return {...v,avatar:arcFitOwned(v.avatar,arcDays())?v.avatar:'iris'}};
let nameNeedsReview=false;
function adoptAccountProfile(){
 const p=arcProfile();if(!arcSignedIn()||!p)return;
 // Mirror confirmed settings for older modules that prefill nicknames from the device.
 state.profile=accountProfile(state.profile,p,true);state.reminder=p.reminder;
 selected=state.profile.avatar;selectedPresentation=presentationOf(state.profile.characterPresentation);save();
}
configureShareCard(()=>({fit:identity().avatar,model:identity().characterPresentation}));
async function syncLook(patch={}){const p=identity();return arcSaveProfile({alias:p.name,model:presentationOf(p.characterPresentation),fit:p.avatar,era:p.era,reminder:p.reminder||'',...patch})}
async function changeLook(patch,local,after){if(arcSignedIn()){if(busy)return;busy=true;try{await syncLook(patch);after()}catch(ex){toast(ex.message)}finally{busy=false}}else{local();save();after()}}

let archivedOpen=false,storySession=null,activeTwist=0,partyIndex=0,memory=null,memoryTimeout=null;
let selectedPresentation=state.profile.characterPresentation?presentationOf(state.profile.characterPresentation):'female';
let onboardingStep=1, onboardingName='', onboardingInterests=[];
let tab='today', selected=state.profile.avatar, timerTicker=null, previewURL=null, toastTimer;
let communityOpened=false;const sharedCommunity=new URLSearchParams(location.search).has('buddy')||new URLSearchParams(location.search).get('community')==='1';
const sharedGame=new URLSearchParams(location.search).get('game'),sharedAdventure=new URLSearchParams(location.search).get('adventure')==='1',sharedHome=new URLSearchParams(location.search).get('home')==='1';let sharedOpened=false,adventureOpened=false,homeOpened=false,adventureRefreshTimer=null,homeRefreshTimer=null;
const app=document.querySelector('#app'), modal=document.querySelector('#modal');
const e=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const fmt=n=>Number(n).toLocaleString('en-IN');
const date=()=>serverMode||googlePilot?(serverDay||indiaDate()):dayKey();
const nav=[['today','House',tr("common.today")],['progress','ChartNoAxesColumnIncreasing',tr("common.progress")],['guild','Users',tr("common.crew")],['me','UserRound',tr("common.character")]];
function save(){if(serverMode)return true;try{localStorage.setItem(KEY,JSON.stringify(state));return true}catch{toast(tr("errors.common_storage_is_unavailable_progress_can_only_be"));return false}}
function toast(t){const el=document.querySelector('#toast');el.textContent=t;el.classList.add('visible');clearTimeout(toastTimer);toastTimer=setTimeout(()=>el.classList.remove('visible'),3200)}
function brand(){return '<div class="brand arc2-brand"><img class="brandmark brand-logo" src="/lifearc-mark-192.png" alt="" width="32" height="32"><span>'+tr("googleAuth.brand")+'</span></div>'}
function navHTML(cls){const group=({plan:'progress',calendar:'progress',history:'progress',community:'guild',growth:'today',games:'today',world:'me',adventure:'guild',wins:'guild','shared-home':'guild',home:'me',hero:'me',season:'me',profile:'settings',extras:'settings'})[tab]||tab;return tabBar(cls,tr('common.main_navigation'),nav.map(([id,name,n])=>'<button data-nav="'+id+'" '+(group===id?'class="active" aria-current="page"':'')+'><span class="glyph" aria-hidden="true">'+icon(name)+'</span><span>'+n+'</span></button>').join(''))}

function avatar(form=stats(state,date()).form,style=identity().avatar,presentation=presentationOf(identity().characterPresentation)){
 const fit=FITS.find(x=>x.id===style)||FITS[0],model=presentationOf(presentation), cosmetic=serverMode?null:collectibleStatus(state).equipped, aura=worldAura(state.completions),keepsake=arcWornBadge();
 return '<div class="fashion-avatar '+(fit.atlas==='couture'?'couture-avatar ':'')+(cosmetic?'fashion-equipped':'')+(aura?' world-aura-equipped':'')+'" style="--fit-x:'+fit.x+'%;--fit-y:'+(model==='female'?'0%':'100%')+';--fit-color:'+fit.color+(cosmetic?';--cosmetic:'+cosmetic.color:'')+(aura?';--world-aura:'+aura.aura:'')+'" role="img" aria-label="'+e(model+tr("common.avatar_wearing")+fit.name+(cosmetic?', '+cosmetic.name+tr("common.equipped"):'')+(aura?', '+aura.name+tr("common.aura"):'')+(keepsake?', '+keepsake.name+tr("common.keepsake"):''))+'"><div class="fashion-sprite"></div>'+(cosmetic?'<span class="fashion-badge" title="'+e(cosmetic.name)+'">'+cosmetic.glyph+'</span>':'')+(keepsake?'<span class="arc3-worn-crest" style="--season:'+keepsake.color+'" title="'+e(keepsake.name+tr("common.keepsake"))+'">'+keepsake.glyph+'</span>':'')+'</div>'
}
function bar(value){return '<div class="bar" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="'+Math.round(Math.max(0,Math.min(100,value)))+'"><i style="width:'+Math.max(0,Math.min(100,value))+'%"></i></div>'}
function picker(compact=false){
 const options=FITS.filter(f=>!state.profile.consent?!f.cost:arcFitOwned(f.id,arcDays()));
 const clothes=("<div class=\"picker-label\">"+tr("common.choose_your_fit")+"</div><div class=\"avatar-picker fit-picker\" role=\"group\" aria-label=\""+tr("common.outfit")+"\">")+options.map(f=>'<button type="button" data-avatar="'+f.id+'" class="'+(selected===f.id?'selected':'')+'" aria-pressed="'+(selected===f.id)+'"><span class="fit-thumb '+(f.atlas==='couture'?'couture-thumb':'')+'" style="--fit-x:'+f.x+'%;--fit-y:'+(selectedPresentation==='female'?'0%':'100%')+'"></span><span>'+f.name+'</span></button>').join('')+'</div>';
 const models=serverMode?'':("<div class=\"picker-label\">"+tr("common.character_model")+"</div><div class=\"model-picker fashion-models\" role=\"group\" aria-label=\""+tr("common.character_model")+"\">")+[['female',tr("common.female")],['male',tr("common.male")]].map(([id,name])=>'<button type="button" data-presentation="'+id+'" class="'+(selectedPresentation===id?'selected':'')+'" aria-pressed="'+(selectedPresentation===id)+'"><strong>'+name+'</strong><small class="model-status">'+(selectedPresentation===id?tr("common.selected"):tr("common.select"))+'</small></button>').join('')+'</div>';
 return models+(compact?("<details class=\"life-fit-details\"><summary>"+tr("onboarding.choose_an_outfit_optional")+"</summary>")+clothes+'</details>':clothes)
}
function refreshAvatarPicker(){
 document.querySelectorAll('[data-avatar]').forEach(x=>{const match=x.dataset.avatar===selected;x.classList.toggle('selected',match);x.setAttribute('aria-pressed',String(match))});
 document.querySelectorAll('[data-presentation]').forEach(x=>{const match=x.dataset.presentation===selectedPresentation;x.classList.toggle('selected',match);x.setAttribute('aria-pressed',String(match));const status=x.querySelector('.model-status');if(status)status.textContent=match?tr("common.selected"):tr("common.select")});
 document.querySelectorAll('.fit-thumb').forEach(x=>x.style.setProperty('--fit-y',selectedPresentation==='female'?'0%':'100%'));
 const a=document.querySelector('#onboard-avatar,#profile-avatar,#closet-avatar');if(a)a.innerHTML=avatar(stats(state,date()).form,selected,selectedPresentation)
}
function charter(){return ("<p>"+tr("common.lifearc_celebrates_safe_voluntary_real_life_progress")+"</p><ul><li>"+tr("common.skip_substitute_pause_or_rest_at_any")+"</li><li>"+tr("common.no_danger_threats_harassment_coercion_illegal_acts")+"</li><li>"+tr("common.respect_other_people_s_consent_do_not")+"</li><li>"+tr("common.xp_and_characters_never_determine_your_worth")+"</li></ul><p class=\"muted\">"+tr("common.prototype_charter_not_final_legal_terms")+"</p>")}
function interestPicker(values=[]){return '<div class="interest-grid">'+INTERESTS.map(i=>'<label class="interest-choice"><input type="checkbox" name="interest" value="'+i.id+'" '+(values.includes(i.id)?'checked':'')+'><span><span aria-hidden="true">'+i.icon+'</span>'+i.label+'</span></label>').join('')+'</div>'}
function localOnboarding(){
 app.innerHTML='<main class="onboarding arc2-onboarding">'+brand()+("<div class=\"arc2-onboard-intro\"><span class=\"arc2-kicker\">"+tr("onboarding.your_life_your_era")+"</span><h1>"+tr("onboarding.small_steps")+"<br><em>"+tr("onboarding.big_things")+"</em></h1><p>"+tr("common.do_one_real_thing_a_day_grow")+"</p></div><form id=\"setup-arc\" class=\"card setup-card\"><div id=\"onboard-avatar\">")+avatar(FORMS[0],selected,selectedPresentation)+("</div><label class=\"field\">"+tr("onboarding.your_name")+"<input name=\"name\" maxlength=\"25\" placeholder=\""+tr("onboarding.your_nickname")+"\" required autocomplete=\"nickname\"></label>")+picker(true)+focusField()+("<details class=\"step-starter\"><summary>"+tr("onboarding.start_a_habit_optional")+"</summary>")+lifeOnboardField()+("</details><label class=\"choice step-consent\"><input name=\"analytics\" type=\"checkbox\">"+tr("onboarding.share_anonymous_usage_counts_to_help_improve")+"</label>")+("<label class=\"choice\"><input name=\"adult\" type=\"checkbox\" required>"+tr("onboarding.i_am_18_or_older")+"</label><label class=\"choice\"><input name=\"consent\" type=\"checkbox\" required>"+tr("onboarding.i_agree_to_safe_voluntary_quests")+"</label><button type=\"button\" class=\"plain\" data-action=\"charter\">"+tr("common.read_the_rules")+"</button><button class=\"arc2-primary\" type=\"submit\">"+tr("onboarding.start_my_arc")+"</button><small>"+tr("common.play_solo_first_sign_in_later_for")+"</small></form></main>");
}
function onboarding(){
 if(!serverMode){localOnboarding();return}
 const logging=serverMode&&authMode==='login';
 const fields=serverMode?("<label class=\"field\">"+tr("common.email")+"<input name=\"email\" type=\"email\" required autocomplete=\"email\" placeholder=\""+tr("common.you_example_com")+"\" maxlength=\"254\"></label><label class=\"field\">"+tr("common.password")+"<input name=\"password\" type=\"password\" ")+(logging?'':'minlength="10"')+' maxlength="128" required autocomplete="'+(logging?'current-password':'new-password')+'"></label>'+(logging?'':("<small>"+tr("common.at_least_10_characters_use_a_unique")+"</small>")):'';
 const identity=logging?'':'<div id="onboard-avatar">'+avatar(FORMS[0],selected,selectedPresentation)+'</div>'+picker()+("<label class=\"field\">"+tr("common.player_name")+"<input id=\"name\" name=\"name\" maxlength=\"25\" placeholder=\""+tr("common.your_alias")+"\" required autocomplete=\"nickname\"></label><div class=\"notice\">"+tr("onboarding.choose_your_free_full_body_character_and")+"</div>");
 app.innerHTML='<main class="onboarding">'+brand()+'<div class="eyebrow">'+(logging?tr("common.continue_your_journey"):tr("common.begin_your_journey"))+'</div><h1>'+ (logging?tr("common.welcome_back"):tr("common.become_your_own_hero"))+("</h1><p class=\"muted\">"+tr("common.choose_your_look_start_small_and_earn")+"</p>")+(serverMode?("<div class=\"notice\">"+tr("common.account_mode_progress_is_saved_on_this")+"</div>"):'')+'<form id="onboard" class="card">'+identity+fields+(logging?'':("<label class=\"choice\"><input id=\"age\" name=\"adult\" type=\"checkbox\" required>"+tr("onboarding.i_am_18_or_older")+"</label><label class=\"choice\"><input name=\"consent\" type=\"checkbox\" required>"+tr("onboarding.i_agree_to_the_player_charter_all")+"</label><button type=\"button\" class=\"plain\" data-action=\"charter\">"+tr("common.read_the_player_charter")+"</button>"))+'<button class="primary" type="submit">'+(logging?tr("common.sign_in"):serverMode?tr("onboarding.create_account"):tr("onboarding.start_my_arc_2"))+'</button>'+(serverMode?'<button type="button" class="secondary" data-action="auth-toggle">'+(logging?tr("common.create_an_account"):tr("onboarding.already_have_an_account_sign_in"))+("</button><small>"+tr("common.no_email_verification_or_password_recovery_in")+"</small>"):("<small>"+tr("common.local_prototype_data_stays_in_this_browser")+"</small>"))+'</form></main>';
}
function proofStatus(id){
 const completion=state.completions.find(x=>x.id===id&&x.day===date());
 const receipt=completion?.proof;
 return receipt?.status==='submitted-unverified'?(receipt.source==='local-preview'?tr("common.proof_saved_unverified"):tr("common.submitted_unverified")):tr("common.previously_recorded");
}
function questIcon(q){return q?.id==='gym'?'<div class="qicon quest-icon gym-icon" aria-hidden="true"><i class="dumbbell"></i></div>':'<div class="qicon quest-icon" aria-hidden="true">'+e(q?.icon||'✧')+'</div>'}
function questCard(q,s){const finished=done(state,q.id,date());return '<article class="quest simple-quest">'+questIcon(q)+'<div class="qbody"><div class="qtitle">'+e(q.title)+(q.adventure?("<span class=\"adventure-tag\">"+tr("common.adventure")+"</span>"):'')+'</div><div class="meta">'+q.mins+(tr("common.min")+"<span class=\"quest-xp\">+")+q.xp+(tr("common.xp")+"</span></div></div><div class=\"qactions\">")+(finished?("<div class=\"proof-complete\"><span class=\"done\">"+tr("common.done")+"</span><small>")+e(proofStatus(q.id))+'</small></div>':'<button class="secondary swap-quest" data-action="skip" data-id="'+q.id+'" aria-label="Swap '+e(q.title)+("\" title=\""+tr("common.swap_quest")+"\">↻</button><button class=\"primary\" data-action=\"quest\" data-id=\"")+q.id+("\">"+tr("common.start")+"</button>"))+'</div></article>'}
function collectionCard(){
 if(serverMode)return '';
 const c=collectibleStatus(state);
 const next=c.next, ready=c.ready.length;
 return '<section class="loot-card '+(ready?'loot-ready':'')+'"><div class="loot-chest" aria-hidden="true"><i></i><b>✦</b></div><div class="loot-copy"><strong>'+(ready?tr("common.reward_ready"):next?tr("common.your_next_treasure"):tr("common.collection_complete"))+'</strong><small>'+(ready?ready+tr("common.unlocked_open_anytime"):next?(c.days===0?tr("common.finish_any_quest_to_unlock"):(next.day-c.days)+tr("common.more_active_day")+(next.day-c.days===1?'':'s')+tr("common.to_unlock")):c.owned.length+' / '+COLLECTIBLES.length+tr("common.collected"))+'</small>'+(!ready&&next?bar(c.days/next.day*100):'')+'</div><button class="'+(ready?'primary':'secondary')+'" data-action="'+(ready?'open-loot':'collection')+'">'+(ready?tr("common.open"):tr("common.view"))+'</button></section>';
}
function collectionBody(){
 const c=collectibleStatus(state);
 return '<div class="collection-head"><strong>'+c.owned.length+' / '+COLLECTIBLES.length+(tr("common.collected")+"</strong><small>"+tr("common.earn_through_active_days_no_streak_required")+"</small></div>")+(c.ready.length?("<button class=\"primary\" data-action=\"open-loot\">"+tr("common.open_earned_reward"))+c.ready.length+')</button>':'')+'<div class="collect-grid">'+COLLECTIBLES.map(item=>{
 const owned=c.owned.some(x=>x.id===item.id), equipped=c.equipped?.id===item.id;
 return '<div class="collect-item '+(owned?'owned':'locked')+'" style="--collect:'+item.color+'"><div class="collect-glyph" aria-hidden="true">'+(owned?item.glyph:'?')+'</div><strong>'+e(owned?item.name:tr("common.mystery")+item.type.toLowerCase())+'</strong><small>'+(owned?item.type:item.day+tr("common.active_day")+(item.day===1?'':'s'))+'</small>'+(owned?'<button class="secondary" data-action="equip-loot" data-id="'+item.id+'" '+(equipped?'disabled':'')+'>'+(equipped?tr("common.equipped_2"):tr("common.equip"))+'</button>':'')+'</div>';
 }).join('')+'</div>'+(c.equipped?("<button class=\"secondary\" data-action=\"unequip-loot\">"+tr("common.remove_current_cosmetic")+"</button>"):'');
}
function adventureJournal(){
 const entries=state.completions.filter(c=>ALL.find(q=>q.id===c.id)?.adventure||c.id.startsWith('side-')).slice().reverse();
 return ("<details class=\"quiet-details\"><summary>"+tr("common.adventure_memories"))+entries.length+')</summary>'+(entries.length?'<div class="memory-list">'+entries.slice(0,30).map(c=>{const q=ALL.find(q=>q.id===c.id);return '<div>'+questIcon(q)+'<span><strong>'+e(q.title)+'</strong><small>'+e(c.day)+' · +'+c.xp+(tr("common.xp")+"</small></span></div>")}).join('')+'</div>':("<p class=\"muted\">"+tr("common.your_completed_adventures_will_appear_here")+"</p>"))+'</details>';
}
function growthIntro({front=false}={}){
 const run=streak(state,date());
 return (front?'':"<button class=\"simple-link back-link\" data-nav=\"today\">"+tr("common.today")+"</button>")+("<div class=\"today-greeting\"><div><div class=\"date-small\">")+new Intl.DateTimeFormat('en-IN',{weekday:'long',day:'numeric',month:'short',timeZone:'Asia/Kolkata'}).format(new Date())+("</div><h1>"+(identity().name?tr("today.greeting",{name:e(identity().name)}):tr("common.today")))+("</h1></div><button class=\"streak-chip\" data-action=\"streak-info\" aria-label=\""+tr("common.active_day_streak")+"\">🔥 <b>")+run+("</b>"+tr("common.day"))+(run===1?'':'s')+("</button></div>");
}
function growthRewards(){const s=stats(state,date());return ("<section class=\"hero today-hero\"><div class=\"info\"><div class=\"level-tag\">"+tr("common.level"))+s.level+'</div><h2>'+e(s.form.name)+'</h2><div class="xp-line"><strong>'+fmt(s.xp)+(tr("common.xp")+"</strong><small>")+(250-s.levelXP)+(tr("common.to_next_level")+"</small></div>")+bar(s.levelXP/250*100)+("<button class=\"simple-link\" data-nav=\"hero\">"+tr("common.my_hero")+"</button></div>")+avatar(s.form)+'</section>'+collectionCard();
}
function ideasToday(){
 const s=stats(state,date()),qs=daily(state,date()),finished=s.today.filter(x=>!x.id.startsWith('side-')).length,side=SIDE.find(q=>q.id===state.revealed[date()]);
 return ("<div class=\"sectiontop today-section\"><div><h2>"+tr("common.today_s_quests")+"</h2><p class=\"muted\">")+(finished===3?tr("common.all_done_enjoy_the_rest_of_your"):tr("common.choose_a_challenge_and_earn_xp"))+'</p></div><span class="quest-count">'+finished+(tr("common.3_done")+"</span></div><div class=\"daily-track\" aria-label=\"")+finished+' of 3 quests complete">'+[0,1,2].map(i=>'<i class="'+(i<finished?'filled':'')+'"></i>').join('')+'</div><div class="questlist">'+qs.map(q=>questCard(q,s)).join('')+(!qs.length?("<div class=\"notice\">"+tr("emptyStates.common_nothing_left_today_rest_or_try_again")+"</div><button class=\"secondary\" data-action=\"restore\">"+tr("common.show_quests_again")+"</button>"):'')+'</div><div class="hidden mystery-card">'+questIcon(side)+'<div class="content"><h3>'+e(side?side.title:tr("common.mystery_mission"))+'</h3><div class="meta">'+e(side?tr("common.reward")+side.reward:tr("common.a_surprise_activity"))+'</div></div>'+(side?(done(state,side.id,date())?("<span class=\"done\">"+tr("common.done")+"</span>"):'<button class="primary" data-action="quest" data-id="'+side.id+("\">"+tr("common.start")+"</button>")):("<button class=\"primary\" data-action=\"reveal\">"+tr("common.reveal")+"</button>"))+("</div><details class=\"quiet-details\"><summary>"+tr("common.how_do_quests_work")+"</summary><p>"+tr("common.choose_a_quest_do_it_in_real")+"</p></details>");
}
function growth(){return growthIntro()+growthRewards()+ideasToday()}
function todayHome(){return '<div class="ideas-home">'+growthIntro({front:true})+(nameNeedsReview?'<section class="name-review"><p>'+tr('pilotFeedback.checkAccountName')+'</p><button class="secondary" data-nav="profile">'+tr('pilotFeedback.editAccountName')+'</button></section>':'')+guideCard()+personalRoutineEntry()+ideasToday()+
 (featureEnabled('games')?'<div class="ideas-home-tools"><button class="secondary" data-nav="games">'+tr('common.games_quests')+'</button></div>':'')+
 growthRewards()+arcToday(identity().name,avatar(),{greeting:false,showCharacter:false})+'</div>'}
function clockCard(){
 const i=dailyIndex(date(),CLOCK.length),q=CLOCK[i],vote=play().votes[date()],answered=Number.isInteger(vote);
 return ("<section class=\"clock-card\"><div class=\"clock-top\"><div class=\"clock-icon\">✦</div><div><h2>"+tr("common.clock_it")+"</h2><p>"+tr("common.today_s_dilemma")+"</p></div><span class=\"clock-time\">"+tr("common.1_min")+"</span></div><h3>")+e(q.q)+'</h3><div class="clock-options">'+q.a.map((a,j)=>'<button data-action="clock-vote" data-id="'+j+'" class="'+(answered&&vote===j?'picked':'')+'" '+(answered?'disabled':'')+'><span>'+e(a)+'</span>'+(answered&&vote===j?'<b>✓</b>':'<span class="choice-dot"></span>')+'</button>').join('')+'</div>'+(answered?("<div class=\"clock-answer\"><strong>"+tr("common.your_take")+"</strong><p>")+e(q.r[vote])+("</p><small>"+tr("common.private_choice_no_public_ranking")+"</small></div><button class=\"secondary clock-share\" data-action=\"share-clock\">"+tr("common.share_dilemma_with_a_friend")+"</button>"):'')+'</section>';
}
function today(){
 if(serverMode)return growth();
 const s=stats(state,date()),era=ERAS.find(x=>x.id===identity().era)||ERAS[0];
 return '<div class="era-welcome"><div><p>'+new Intl.DateTimeFormat('en-IN',{weekday:'long',day:'numeric',month:'short'}).format(new Date())+("</p><h1>"+tr("common.hey"))+e(identity().name)+(". <span>✦</span></h1></div><button class=\"era-change\" data-action=\"choose-era\" aria-label=\""+tr("common.choose_your_era")+"\">")+era.icon+'</button></div>'+adventureCard()+(featureEnabled('crew_home')?homeCard():'')+'<section class="era-hero" style="--era-color:'+era.color+("\"><div class=\"hero-pattern\"></div><div class=\"era-copy\"><span class=\"era-pill\">"+tr("common.my_era")+"</span><h2>")+e(era.name)+("<br><em>"+tr("common.era")+"</em></h2><p>")+e(era.line)+("</p><button class=\"era-cta\" data-nav=\"hero\">"+tr("common.style_my_avatar")+"</button><button class=\"era-subtle\" data-action=\"choose-era\">"+tr("common.switch_era")+"</button></div><div class=\"era-model\">")+avatar(s.form)+("</div><span class=\"era-level\">"+tr("common.level"))+s.level+'</span></section>'+(featureEnabled('world')?worldCard(state.completions):'')+progressCard()+dailyHub()+("<div class=\"play-section\"><h2>"+tr("common.pick_your_vibe")+"</h2><div class=\"play-tiles\"><button class=\"play-tile twist-tile\" data-action=\"plot-twist\"><span class=\"tile-art\">✷</span><strong>"+tr("common.story_game")+"</strong><small>"+tr("common.choose_your_story")+"</small></button><button class=\"play-tile match-tile\" data-action=\"memory-play\"><span class=\"tile-art\">✿</span><strong>"+tr("common.quick_match")+"</strong><small>"+tr("common.match_the_cards")+"</small></button><button class=\"play-tile circle-tile\" data-nav=\"guild\"><span class=\"tile-art\">♡</span><strong>"+tr("common.my_circle")+"</strong><small>"+tr("common.play_with_friends")+"</small></button></div></div>")+clockCard()+("<section class=\"own-growth\"><div><strong>"+tr("common.my_growth")+"</strong><small>"+tr("common.real_life_goals_on_your_terms")+"</small></div><button class=\"secondary\" data-nav=\"growth\">"+tr("common.open_quests")+"</button></section>");
}
function eraBody(){const current=identity().era;return ("<p class=\"muted\">"+tr("common.choose_how_you_want_this_chapter_to")+"</p><div class=\"era-select-grid\">")+ERAS.map(v=>'<button class="era-option '+(current===v.id?'selected':'')+'" data-action="set-era" data-id="'+v.id+'" style="--choice-color:'+v.color+'"><span>'+v.icon+'</span><strong>'+e(v.name)+'</strong><small>'+e(v.line)+'</small></button>').join('')+'</div>'}
function wardrobe(){
 const s=stats(state,date()),model=presentationOf(identity().characterPresentation),current=identity().avatar,n=arcDays();
 const tile=f=>{const owned=arcFitOwned(f.id,n);return '<button class="closet-fit '+(current===f.id?'active-fit':'')+(!owned?" arc3-locked-fit":'')+'" data-action="'+(owned?'closet-fit':'preview-fit')+'" data-id="'+f.id+'" aria-label="'+e(f.name+(owned?tr("common.earned"):tr("common.preview")+f.cost+tr("common.win_days")))+'" aria-pressed="'+(current===f.id)+'"><span class="fit-thumb '+(f.atlas==='couture'?'couture-thumb':'')+'" style="--fit-x:'+f.x+'%;--fit-y:'+(model==='female'?'0%':'100%')+'"></span><strong>'+e(catalogText(f.name))+'</strong><small>'+e(catalogText(f.desc))+'</small><span class="fit-state">'+(current===f.id?tr("common.wearing"):owned?tr("common.wear_this"):'🔒 '+f.cost+tr("common.days_preview"))+'</span></button>'};
 return ("<section class=\"closet-stage arc3-closet\"><div class=\"closet-info\"><span class=\"era-pill\">"+tr("common.your_closet")+"</span><h2>")+e(FITS.find(f=>f.id===current)?.name||tr("common.lilac_club"))+("</h2><p>"+tr("common.earn_your_look_with_real_wins")+"</p><button class=\"secondary\" data-action=\"choose-era\">"+tr("common.choose_era")+"</button></div><div id=\"closet-avatar\">")+avatar(s.form)+("</div></section><div class=\"closet-models\" role=\"group\" aria-label=\""+tr("common.character_model")+"\">")+[['female',tr("common.female_model")],['male',tr("common.male_model")]].map(([id,label])=>'<button class="secondary '+(model===id?'active-fit':'')+'" data-action="closet-model" data-id="'+id+'" aria-pressed="'+(model===id)+'">'+label+'</button>').join('')+'</div>'+arcEvolutionCard()+("<div class=\"sectiontop\"><h2>"+tr("common.earned_couture")+"</h2><small>"+tr("common.7_21_90_win_days")+"</small></div><div class=\"closet-fits arc3-fits\">")+FITS.filter(f=>f.cost>0).map(tile).join('')+("</div><div class=\"sectiontop\"><h2>"+tr("common.starter_collection")+"</h2></div><div class=\"closet-fits\">")+FITS.filter(f=>!f.cost).map(tile).join('')+'</div>';
}
function plotBody(){const scene=storyScene(storySession);return '<div class="plot-scene"><span class="story-art" aria-hidden="true">'+icon('BookOpen')+'</span><small>'+e(scene.stage===3?tr('pilotFeedback.storyComplete'):tr('pilotFeedback.storyChapter',{count:scene.stage+1}))+'</small><h3>'+e(scene.title)+'</h3><p>'+e(scene.text)+'</p>'+(scene.prompt?'<p>'+e(scene.prompt)+'</p>':'')+'</div>'+(scene.options.length?'<div class="clock-options">'+scene.options.map((v,i)=>'<button data-action="plot-choose" data-id="'+i+'">'+e(v)+'</button>').join('')+'</div>':'<button class="primary" data-action="plot-next">'+tr('pilotFeedback.newStory')+'</button>')+'<button class="secondary" data-close>'+tr('pilotFeedback.storyDone')+'</button>'}
function partyBody(){return '<div class="party-scene"><span>♡</span><h3>'+e(PARTY[partyIndex%PARTY.length])+("</h3><small>"+tr("common.play_together_on_one_phone_skip_any")+"</small></div><button class=\"primary\" data-action=\"party-next\">"+tr("common.next_prompt")+"</button><button class=\"secondary\" data-close>"+tr("common.done")+"</button>")}
const cards=['✦','✿','☾','♡','✷','◇'];
function shuffle(a){for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a}
function memoryBody(){if(!memory)return '';return '<div class="match-head"><div><strong>'+memory.matched.length/2+(tr("common.6_pairs")+"</strong><small>")+memory.moves+(tr("common.turns")+"</small></div><button class=\"secondary\" data-action=\"memory-play\">"+tr("common.new_game")+"</button></div><div class=\"memory-grid\">")+memory.deck.map((v,i)=>{const visible=memory.matched.includes(i)||memory.flipped.includes(i);return '<button class="memory-cell '+(visible?'revealed':'')+(memory.matched.includes(i)?tr("common.matched"):'')+'" data-action="memory-flip" data-id="'+i+'" aria-label="'+(visible?v:tr("common.hidden_card")+(i+1))+'" '+(memory.matched.includes(i)||memory.flipped.includes(i)||memory.flipped.length===2?'disabled':'')+'><span>'+ (visible?v:'✧')+'</span></button>'}).join('')+'</div>'+(memory.matched.length===12?("<div class=\"match-win\">"+tr("common.you_ate_that_all_pairs_matched")+"</div><button class=\"primary\" data-action=\"memory-play\">"+tr("common.play_again")+"</button>"):("<p class=\"muted\">"+tr("common.flip_two_cards_to_find_a_matching")+"</p>"))}
function hero(){const s=stats(state,date()), rewards=[...new Set(state.completions.map(c=>SIDE.find(q=>q.id===c.id)?.reward).filter(Boolean))], seasonal=seasonForms(state);return ("<div class=\"welcome\"><div><h1>"+tr("common.the_glow_up")+"</h1><p>"+tr("common.your_style_your_story")+"</p></div></div>")+(!serverMode?wardrobe()+("<button class=\"arc3-season-link\" data-feature=\"season\" data-nav=\"season\"><span>✦</span><div><strong>"+tr("common.season_collection")+"</strong><small>"+tr("common.your_quarterly_keepsakes")+"</small></div><b>›</b></button>"):'')+("<details class=\"arc2-details\" data-feature=\"classic\"><summary>"+tr("common.classic_rpg_progress")+"</summary>")+(featureEnabled('world')?worldCard(state.completions):'')+("<section class=\"hero growth-hero\"><div class=\"info\"><span class=\"eyebrow\">"+tr("common.upgrade"))+(s.rank+1)+(tr("common.of_10")+"</span><h2>")+e(s.form.name)+("</h2><div class=\"barlabel\"><span>"+tr("common.level_xp")+"</span><span>")+s.levelXP+'/250</span></div>'+bar(s.levelXP/250*100)+'<p class="muted">'+(s.next?tr("common.next")+e(s.next.name)+tr("common.at")+s.next.day+tr("common.active_days"):tr("common.all_initial_forms_earned"))+'</p></div>'+avatar(s.form)+'</section>'+(!serverMode?collectionCard()+adventureJournal():'')+("<div class=\"sectiontop\"><h2>"+tr("common.character_upgrades")+"</h2><small>")+s.days+(tr("common.active_days_2")+"</small></div><div class=\"form-grid\">")+FORMS.map((f,i)=>'<button class="form '+(i<=s.rank?'unlocked':'')+'" style="--formcolor:'+f.color+'" data-action="form" data-id="'+i+'"><span class="num">'+(i+1)+'</span><strong>'+f.name+'</strong><small>'+(i<=s.rank?tr("common.unlocked"):f.day+tr("common.days"))+'</small></button>').join('')+("</div><div class=\"sectiontop\"><h2>"+tr("common.mystery_mission_rewards")+"</h2><small>")+rewards.length+'</small></div><div class="grid2">'+(rewards.length?rewards.map(r=>'<div class="item"><div class="prop">✧</div><strong>'+e(r)+("</strong><small>"+tr("common.mystery_mission_reward")+"</small></div>")).join(''):("<div class=\"notice\" style=\"grid-column:1/-1\">"+tr("common.complete_a_mystery_mission_to_earn_your")+"</div>"))+("</div><section class=\"card\"><h2>"+tr("common.season_rewards")+"</h2>")+(seasonal.length?seasonal.map(x=>'<div class="notice">'+e(x)+' · '+SEASONS[Number(x.slice(-1))-1].reward+'</div>').join(''):("<p class=\"muted\">"+tr("common.reach_upgrade_10_then_earn_a_free")+"</p>"))+("<button class=\"secondary\" data-nav=\"season\">"+tr("common.view_season_collection")+"</button></section></details>")}
function localGuild(){return ("<div class=\"welcome\"><div><h1>"+tr("common.my_circle")+"</h1><p>"+tr("common.good_people_better_memories")+"</p></div></div>")+homeCard()+adventureCard()+progressCard()+(" <section class=\"circle-party\"><div><span>✦</span><h2>"+tr("common.pass_the_phone")+"</h2><p>"+tr("common.funny_prompts_for_your_people_no_sign")+"</p><button class=\"primary\" data-action=\"party\">"+tr("common.play_together")+"</button></div><div class=\"circle-party-art\">♡<i>✷</i></div></section><p class=\"demo-note\">"+tr("common.online_squads_are_live_clan_is_a")+"</p><div class=\"friends-grid\"><button class=\"friend-card squad-card\" data-open-live-squad><span class=\"friend-icon\">👥</span><span><strong>"+tr("common.squad")+"</strong><small>"+tr("common.up_to_4_players_weekly_battles")+"</small></span><span class=\"friend-open\">"+tr("common.open")+"</span></button><button class=\"friend-card clan-card\" data-open-team=\"clan\"><span class=\"friend-icon\">🛡️</span><span><strong>"+tr("common.clan")+"</strong><small>"+tr("common.up_to_50_players_group_quests")+"</small></span><span class=\"friend-open\">"+tr("common.open")+"</span></button></div><details class=\"quiet-details friends-extra\"><summary>"+tr("common.my_progress_journal")+"</summary><div class=\"sectiontop\"><h2>"+tr("common.small_wins")+"</h2><button class=\"plain\" data-action=\"post\">"+tr("common.add")+"</button></div><div class=\"feed\">")+(state.posts.length?state.posts.slice().reverse().map(p=>'<article class="feeditem"><div class="qicon">✦</div><div style="flex:1"><strong>'+e(state.profile.name)+'</strong><p>'+e(p.text)+'</p><small>'+e(p.day)+'</small></div><button class="link" data-action="deletepost" data-id="'+e(p.id)+("\">"+tr("common.delete")+"</button></article>")).join(''):("<p class=\"muted\">"+tr("common.save_your_wins_privately_on_this_device")+"</p>"))+("</div></details><details class=\"quiet-details friends-extra\"><summary>"+tr("common.my_saved_group_draft")+"</summary><h2>")+e(state.guild?.name||tr("common.create_a_group_draft"))+'</h2>'+(state.guild?'<p>'+e(state.guild.goal)+("</p><button class=\"secondary\" data-action=\"leave\">"+tr("common.remove_draft")+"</button>"):("<button class=\"secondary\" data-action=\"guild\">"+tr("common.create_draft")+"</button>"))+'</details>'}
function serverGuild(){
 const g=remoteGuild;
 const header=("<div class=\"welcome\"><div><div class=\"eyebrow\">"+tr("common.together_not_competitive")+"</div><h1>"+tr("common.guild_hall")+"</h1><p>"+tr("common.celebrate_genuine_progress_with_friends")+"</p></div><button class=\"secondary\" data-action=\"guild-refresh\">"+tr("common.refresh")+"</button></div>");
 if(!guildLoaded)return header+'<div class="notice">'+e(guildError||tr("common.loading_your_private_guild"))+'</div>';
 if(!g)return header+(guildError?'<div class="notice">'+e(guildError)+'</div>':'')+("<div class=\"notice\">"+tr("common.private_guilds_are_invite_only_share_milestones")+"</div><section class=\"card\"><h2>"+tr("common.find_your_people")+"</h2><p class=\"muted\">"+tr("common.create_a_guild_with_a_shared_positive")+"</p><div class=\"buttonrow\"><button class=\"primary\" data-action=\"guild\">"+tr("common.create_guild")+"</button><button class=\"secondary\" data-action=\"join\">"+tr("common.join_guild")+"</button></div></section>");
 const members=Array.isArray(g.members)?g.members:[];
 const feed=Array.isArray(g.feed)?g.feed:[];
 return header+("<div class=\"notice\">"+tr("common.private_members_only_feed_do_not_share")+"</div>")+(guildError?'<div class="notice">'+e(guildError)+'</div>':'')+'<section class="card"><h2>'+e(g.name)+'</h2><p>'+e(g.goal)+'</p><div class="barlabel"><span>'+members.length+(tr("common.8_members")+"</span></div>")+bar(members.length/8*100)+(g.inviteCode?("<label class=\"field\">"+tr("common.invite_code")+"<input readonly value=\"")+e(g.inviteCode)+("\" aria-label=\""+tr("common.guild_invitation_code")+"\"></label><small>"+tr("common.send_the_code_only_to_friends_you")+"</small>"):'')+'<div class="member-list">'+members.map(m=>'<span class="pill">'+e(m.name)+(m.id===user?.id?tr("common.you"):'')+'</span>').join('')+("</div><button class=\"secondary\" data-action=\"leave\">"+tr("common.leave_guild")+"</button></section><div class=\"sectiontop\"><h2>"+tr("common.guild_milestones")+"</h2><button class=\"plain\" data-action=\"post\">"+tr("common.share_a_milestone")+"</button></div><div class=\"feed\">")+(feed.length?feed.map(p=>'<article class="feeditem"><div class="qicon">✦</div><div style="flex:1"><strong>'+e(p.authorName)+'</strong><p>'+e(p.text)+'</p><small>'+e(p.day)+(tr("common.guild_journal")+"</small></div>")+(p.authorId===user?.id?'<button class="link" data-action="deletepost" data-id="'+e(p.id)+("\">"+tr("common.delete")+"</button>"):'')+'</article>').join(''):("<div class=\"notice\">"+tr("emptyStates.common_no_entries_yet_record_your_own_small")+"</div>"))+("</div><small>"+tr("common.feed_refreshes_while_you_re_viewing_this")+"</small>");
}
function guild(){return serverMode?serverGuild():localGuild()}
function season(){return arcSeasonPage()}
function profile(){return ("<div class=\"welcome\"><div><h1>"+tr("common.profile")+"</h1><p>"+tr("common.manage_your_character_and"))+(serverMode||arcSignedIn()?tr("common.account"):tr("common.local_data"))+'</p></div></div><form id="profile" class="card profile-form"><div id="profile-avatar">'+avatar(stats(state,date()).form,selected,selectedPresentation)+'</div>'+picker()+("<label class=\"field\">"+tr("common.player_name")+"<input name=\"name\" maxlength=\"25\" required value=\"")+e(identity().name)+'"></label>'+(serverMode?("<small>"+tr("common.signed_in_as"))+e(user?.email)+'</small>':'')+''+(!serverMode?("<details class=\"quiet-details\" data-feature=\"interests\"><summary>"+tr("common.my_interests")+"</summary>")+interestPicker(cleanInterests(state.profile.interests))+'</details>':'')+("<details class=\"quiet-details profile-reminders\"><summary>"+tr("common.reminders")+"<span class=\"reminder-summary\">")+e(identity().reminder||tr("common.not_set"))+("</span></summary><div class=\"reminder-fields\"><label class=\"field\" for=\"reminder-time\">"+tr("common.preferred_time")+"<input id=\"reminder-time\" name=\"reminder\" type=\"time\" value=\"")+e(identity().reminder)+("\"></label><small>"+tr("common.for_daily_alerts_use_the_calendar_reminder")+"</small></div></details><button class=\"primary\">"+tr("common.save_preferences")+"</button></form>")+reminderCard()+("<details class=\"card quiet-details\" data-feature=\"connections\"><summary>"+tr("common.activity_connections")+"</summary><div class=\"notice\">"+tr("common.planned_permission_dependent_strava_activity_imports_will")+"</div><div class=\"feed\">")+['Strava','Playo','Cult.fit'].map(n=>'<div class="feeditem"><div class="qicon">↗</div><div><strong>'+n+("</strong><p class=\"muted\">"+tr("common.not_connected")+"</p></div></div>")).join('')+("</div></details><details class=\"card quiet-details profile-privacy\"><summary>"+tr("common.privacy_safety")+"</summary><div class=\"profile-privacy-actions\"><button class=\"secondary\" data-action=\"charter\">"+tr("common.player_rules")+"</button><button class=\"secondary\" data-action=\"export\">"+tr("common.export_my_progress")+"</button>")+(serverMode?("<button class=\"secondary\" data-action=\"logout\">"+tr("common.sign_out")+"</button></div><div class=\"profile-danger-zone\"><h3>"+tr("common.manage_account_data")+"</h3><small>"+tr("common.these_actions_cannot_be_undone")+"</small><button class=\"secondary danger\" data-action=\"reset\">"+tr("common.reset_personal_progress")+"</button><button class=\"secondary danger\" data-action=\"delete-account\">"+tr("common.delete_account")+"</button></div><small>"+tr("common.progress_is_stored_on_the_server_submitted")+"</small>"):("</div><div class=\"profile-danger-zone\"><h3>"+tr("common.delete_local_data")+"</h3><small>"+tr("common.permanently_removes_your_progress_from_this_device")+"</small><button class=\"secondary danger\" data-action=\"reset\">"+tr("common.delete_my_data")+"</button></div><small>"+tr("common.guest_preferences_stay_on_this_device_signed")+"</small>"))+'</details>'}
let adminAccess=false,adminChecked=false,lastAnalyticsTab='';
function trackCurrentTab(){const k=mapTab(tab);if(k&&k!==lastAnalyticsTab){lastAnalyticsTab=k;analyticsTrack('tab_opened',k)}}
function refreshAdminLink(){if(adminChecked)return;adminChecked=true;analyticsIsAdmin().then(x=>{adminAccess=x;if(tab==='settings')render()})}
const featureRoutes={habits:'plan',goals:'plan',money:'plan',mood:'plan',residence:'home',crew_home:'shared-home',season:'season',community:'community',challenges:'community',explore:'wins',world:'world',classic:'hero',legacy_journal:'legacy',connections:'profile',interests:'profile'};
function featureButton(f,label){return '<button class="step-tool" data-feature="'+f+'" data-action="open-feature" data-id="'+f+'">'+e(label)+'</button>'}
function progressPageHub(){return lifePage(()=>guideCard()+personalRoutineEntry()+arcProgressOverview()+'<div class="progress-home-actions"><button class="primary" data-arc-action="capture">'+tr(arcWin()?'pilotFeedback.viewWin':'pilotFeedback.logWin')+'</button>'+ (featureEnabled('games')?'<button class="secondary" data-nav="games">'+tr('pilotFeedback.moreIdeas')+'</button>':'')+'</div>')}
function appearanceCard(){return '<section class="life-card appearance-card"><h2>'+tr('appearance.title')+'</h2><label class="appearance-field"><span>'+tr('appearance.label')+'</span><select class="ui-input" data-appearance>'+['dark','light','system'].map(value=>'<option value="'+value+'" '+(getAppearance()===value?'selected':'')+'>'+tr('appearance.'+value)+'</option>').join('')+'</select></label></section>'}
function archiveLinks(){const links=[['residence','home',tr('settings.my_residence')],['crew_home','shared-home',tr('settings.crew_home')],['world','world',tr('settings.virtual_city')]].filter(([f])=>featureEarned(f));return links.length?'<details class="life-card archive-extras"><summary>'+tr('pilotFeedback.archive')+'</summary><p>'+tr('pilotFeedback.archiveHelp')+'</p>'+links.map(([f,route,label])=>'<button class="secondary" data-action="open-archive" data-id="'+route+'">'+e(label)+'</button>').join('')+'</details>':''}
function settingsPage(){return (document.documentElement.dataset.lifearcAuth==='google'&&arcSignedIn()?'<section class="life-card"><a class="life-primary" href="/auth/signout">'+tr("googleAuth.signOut")+'</a></section>':'')+("<header class=\"step-progress-head\"><h1>"+tr("common.settings")+"</h1></header>")+appearanceCard()+'<section class="life-card"><h2>'+tr('phoneReminders.title')+'</h2><button class="secondary" data-action="open-routine">'+tr('phoneReminders.manage')+'</button></section>'+arcSettingsLinks()+archiveLinks()+("<section class=\"life-card\"><h2>"+tr("common.my_focus")+"</h2><p>")+e(focusLabel())+(tr("common.your_private_tools_are_available_in_progress")+"</p><form id=\"focus-settings\">")+focusField(experienceFocus())+("<button class=\"life-primary\">"+tr("common.save_focus")+"</button></form></section><section class=\"life-card\"><h2>"+tr("common.extra_features")+"</h2><p>"+tr("common.discover_more_as_you_grow_existing_rewards")+"</p><button class=\"secondary\" data-nav=\"extras\">"+tr("common.browse_extras")+"</button></section><section class=\"life-card\"><h2>"+tr("common.anonymous_usage_analytics")+"</h2><label class=\"step-analytics-toggle\"><input type=\"checkbox\" id=\"analytics-consent\" ")+(analyticsConsent()?'checked':'')+((">"+tr("common.share_app_usage_events")+"</label><p>")+tr("common.optional_only_random_browser_ids_event_names")+"</p></section>")+(adminAccess?("<section class=\"life-card\"><h2>"+tr("common.admin")+"</h2><a class=\"secondary step-admin-link\" href=\"/admin/funnel\">"+tr("common.product_funnel")+"</a></section>"):'')}
function extrasPage(){
 return ("<button class=\"simple-link back-link\" data-nav=\"settings\">"+tr("common.settings_2")+"</button><h1>"+tr("common.extra_features_2")+"</h1><p class=\"muted\">"+tr("common.a_little_more_to_explore_no_rewards")+"</p><div class=\"step-extra-list\">")+featureList().map(f=>'<section class="life-card step-extra"><div><strong>'+e(catalogText(f.name))+'</strong><small>'+(f.enabled?tr("common.available"):f.days+tr("common.real_win_days_to_discover"))+'</small></div>'+(f.enabled?'<button class="secondary" data-action="open-feature" data-id="'+f.id+("\">"+tr("common.open")+"</button>"):['habits','goals','money','mood'].includes(f.id)?'<button class="secondary" data-action="enable-tool" data-id="'+f.id+("\">"+tr("common.enable")+"</button>"):("<span class=\"step-lock\">"+tr("common.locked")+"</span>"))+'</section>').join('')+'</div>'+(arcSignedIn()?("<section class=\"life-card\"><h2>"+tr("common.already_used_lifearc")+"</h2><p>"+tr("common.if_you_are_returning_on_a_new")+"</p><button class=\"secondary\" data-action=\"restore-extras\">"+tr("common.restore_extra_feature_access")+"</button></section>"):'')
}
function gamesPage(){return ("<button class=\"simple-link back-link\" data-nav=\"extras\">"+tr("common.extras")+"</button><h1>"+tr("common.games_quests")+"</h1>")+dailyHub()+("<div class=\"step-tool-list\"><button class=\"secondary\" data-action=\"plot-twist\">"+tr("common.plot_twist_game")+"</button><button class=\"secondary\" data-action=\"memory-play\">"+tr("common.quick_match")+"</button><button class=\"secondary\" data-action=\"party\">"+tr("common.pass_the_phone")+"</button><button class=\"secondary\" data-nav=\"today\">"+tr("common.more_real_life_quests")+"</button></div>")+clockCard()}
function openFeature(f){if(!featureEnabled(f))return;if(['habits','goals','money','mood'].includes(f)){lifeSelect(f==='mood'?'checkin':f);setTab('plan');return}if(f==='games'){setTab('games');return}if(f==='map'){document.querySelector('[data-open-map]')?.click();return}if(f==='battles'){document.querySelector('[data-open-live-squad]')?.click();return}if(f==='clan_preview'){document.querySelector('[data-open-team=clan]')?.click();return}if(featureRoutes[f])setTab(featureRoutes[f])}
const seenHints=new Set();let hintRoute='',hintVisible=false;
function clearCopyHints(){seenHints.clear();hintRoute="";hintVisible=false;for(const k of ["today","progress","guild","me"])try{localStorage.removeItem("lifearc.copyHint.v1."+k)}catch{}}
function firstUseHint(route){
 if(!['today','progress','guild','me'].includes(route)){hintRoute='';return ''}
 if(hintRoute!==route){
  hintRoute=route;const key='lifearc.copyHint.v1.'+route;
  let seen=seenHints.has(route);try{seen=seen||localStorage.getItem(key)==='1'}catch{}
  hintVisible=!seen;seenHints.add(route);try{localStorage.setItem(key,'1')}catch{}
 }
 return hintVisible?'<p class="copy-first-use">'+e(({today:tr('hints.today'),progress:tr('hints.progress'),guild:tr('hints.guild'),me:tr('hints.me')})[route])+'</p>':''
}
function render(){
 if(booting||bootError){app.innerHTML='<main class="onboarding">'+brand()+'<section class="card"><h1>'+ (booting?tr("common.getting_ready"):tr("errors.common_connection_unavailable"))+'</h1><p class="muted">'+e(bootError||tr("common.checking_for_your_lifearc_account_server"))+'</p>'+(booting?skeleton():("<button class=\"primary\" data-action=\"retry-boot\">"+tr("common.try_again")+"</button>"))+'</section></main>';return;}
 if(serverMode?!user:!state.profile.consent){onboarding();return;}
 initExperience(true);const accountHistory=arcAccountHistory();if(accountHistory!==null)markExistingAccount(accountHistory);updateExperience(arcDays());
 if(sharedCommunity&&!communityOpened){communityOpened=true;setTimeout(()=>setTab('community'),50)}
 if(sharedHome&&!homeOpened){homeOpened=true;}
 if(sharedAdventure&&!adventureOpened&&!sharedHome){adventureOpened=true;setTimeout(()=>setTab('adventure'),50)}
 if(sharedGame&&!sharedOpened&&!sharedAdventure&&!sharedHome){sharedOpened=true;setTimeout(()=>startGame(sharedGame),100)}
 const era=ERAS.find(x=>x.id===identity().era)||ERAS[0];
 const contents={today:todayHome,progress:progressPageHub,history:arcHistoryPage,settings:settingsPage,extras:extrasPage,games:gamesPage,legacy:localGuild,calendar:calendarPage,plan:progressPageHub,community:communityPage,growth,hero,guild:arcCircle,season,profile,wins:()=>progressPage(),adventure:adventurePage,home:arcHome,'shared-home':homePage,me:()=>arcMe(identity().name,avatar(),era),world:()=>worldPage(state.completions)}[tab]();
 app.innerHTML='<div class="shell"><aside class="side">'+brand()+navHTML('nav')+("<div class=\"sidefoot\">"+tr("common.lifearc_2_4_playtest")+"<br>"+tr("common.your_life_your_era_2")+"</div></aside><main class=\"main\"><header class=\"topbar\"><div class=\"mobilebrand\">")+brand()+'</div><span class="topdate" '+(tab==='today'?'style="visibility:hidden"':'')+'>'+new Intl.DateTimeFormat('en-IN',{weekday:'long',month:'long',day:'numeric',...(serverMode?{timeZone:'Asia/Kolkata'}:{})}).format(new Date())+'</span><div class="top-actions">'+("<button class=\"iconbtn\" type=\"button\" data-open-map hidden aria-label=\""+tr("common.open_live_map")+"\">"+tr("common.map")+"</button><button class=\"iconbtn step-settings-icon\" data-nav=\"settings\" aria-label=\""+tr("common.settings_2")+"\" title=\""+tr("common.settings_2")+"\">⚙</button><button data-open-live-squad hidden aria-label=\""+tr("common.open_squad_battle")+"\"></button><button data-open-team=\"clan\" hidden aria-label=\""+tr("common.open_clan_preview")+"\"></button></div></header>")+firstUseHint(tab)+contents+'</main>'+navHTML('bottom')+assistantLauncher()+'</div>';applyFeatures(app);if(tab==='guild'||tab==='wins')arcPaint();if(tab==='settings')refreshAdminLink();trackCurrentTab();
}
function show(title,body){closeModal();modal.innerHTML=("<div class=\"dialoghead\"><div><div class=\"eyebrow\">"+tr("common.lifearc")+"</div><h2>")+e(title)+("</h2></div><button class=\"iconbtn\" data-close aria-label=\""+tr("common.close")+"\">×</button></div><div class=\"stack\">")+body+'</div>';modal.showModal()}
function clearProof(){
 proofRevision++;proofDraft=null;
 if(previewURL){URL.revokeObjectURL(previewURL);previewURL=null}
}
function closeModal(){clearInterval(timerTicker);timerTicker=null;clearProof();if(modal.open)modal.close();modal.innerHTML=''}
modal.addEventListener('cancel',ev=>{ev.preventDefault();if(!busy)closeModal()});
function delta(){const t=state.timer;if(!t)return 0;return Math.floor((t.elapsed+(t.started?Math.max(0,Date.now()-t.started):0))/1000)}
function clock(n){return String(Math.floor(n/60)).padStart(2,'0')+':'+String(n%60).padStart(2,'0')}
function timerText(){const elapsed=delta(),t=modal.querySelector('#timerface');if(t)t.textContent=clock(elapsed);const btn=modal.querySelector('#timer-toggle');if(btn)btn.textContent=state.timer?.started?tr("common.pause_timer"):elapsed?tr("common.resume_timer"):tr("common.start_timer");const goal=modal.querySelector('#quest-time-goal');if(goal){const target=Number(goal.dataset.seconds);const ratio=Math.min(100,Math.round(elapsed/target*100));goal.setAttribute('aria-valuenow',String(ratio));goal.querySelector('i').style.width=ratio+'%';const label=modal.querySelector('#quest-time-label');if(label)label.textContent=elapsed>=target?tr("common.time_target_reached"):Math.max(0,Math.ceil((target-elapsed)/60))+tr("common.min_to_target")}}
function openQuest(id){
 const q=ALL.find(v=>v.id===id);if(!q||done(state,id,date()))return;
 if(state.timer?.id!==id||state.timer.day!==date())state.timer={id,day:date(),started:null,elapsed:0};
 save();
 show(q.title,'<div class="quest-intro">'+questIcon(q)+'<div><p>'+e(q.desc)+'</p><small>'+q.mins+tr("common.min_2")+q.xp+(tr("common.xp")+"</small></div></div><div class=\"quest-step\"><h3>"+tr("common.1_do_the_quest")+"</h3><div class=\"quest-target\"><span>"+tr("common.suggested_target")+"</span><strong>")+q.mins+(tr("common.min_3")+"</strong></div><div class=\"timer\" id=\"timerface\">")+clock(delta())+'</div><div class="bar" id="quest-time-goal" data-seconds="'+q.mins*60+("\" role=\"progressbar\" aria-label=\""+tr("common.time_target")+"\" aria-valuemin=\"0\" aria-valuemax=\"100\" aria-valuenow=\"0\"><i style=\"width:0%\"></i></div><small id=\"quest-time-label\">"+tr("common.timer_is_optional")+"</small><p class=\"quest-time-note\">"+tr("common.take_breaks_or_finish_early_when_needed")+"</p><button class=\"secondary\" id=\"timer-toggle\" data-action=\"timer\">")+(state.timer.started?tr("common.pause_timer"):delta()?tr("common.resume_timer"):tr("common.start_timer"))+'</button>'+(q.location?("<button class=\"secondary location-quest\" type=\"button\" data-open-map>"+tr("common.open_map_optional")+"</button>"):'')+("</div><div class=\"quest-step\"><h3>"+tr("common.2_add_proof")+"</h3><p>"+tr("common.use_a_relevant_photo_or_screenshot_keep")+"</p><label class=\"field\">"+tr("common.choose_image")+"<input type=\"file\" id=\"proof\" accept=\"image/jpeg,image/png,image/webp\" aria-describedby=\"proofpreview\" required></label><div id=\"proofpreview\" class=\"receipt proof-preview\" role=\"status\" aria-live=\"polite\">"+tr("errors.common_no_image_selected")+"</div><label class=\"choice\"><input type=\"checkbox\" id=\"honest\">"+tr("common.i_completed_this_quest_or_a_safe")+"</label><button class=\"primary\" data-action=\"finish\" data-id=\"")+id+'" disabled>Claim +'+q.xp+(tr("common.xp")+"</button><small>"+tr("common.proof_is_not_verified"))+(serverMode?tr("common.images_are_privately_retained_for_up_to"):tr("common.the_image_stays_on_your_device"))+("</small></div><details class=\"quiet-details\"><summary>"+tr("common.proof_and_safety")+"</summary><p>"+tr("common.jpeg_png_or_webp_max_5_mb")+"</p></details><button class=\"plain\" data-close>"+tr("common.not_now")+"</button>"));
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
  img.onerror=()=>{URL.revokeObjectURL(url);reject(new Error(tr("errors.common_could_not_decode_this_image_try_a")))};
  img.src=url;
 });
}
async function prepareProof(file){
 const decoded=await decodeProof(file),canvas=document.createElement('canvas');
 try{
  const w=decoded.naturalWidth||decoded.width,h=decoded.naturalHeight||decoded.height;
  if(!w||!h||w*h>40000000)throw new Error(tr("common.image_is_too_large_or_invalid_use"));
  let scale=Math.min(1,MAX_DIMENSION/Math.max(w,h));
  for(let round=0;round<5;round++){
   canvas.width=Math.max(1,Math.round(w*scale));canvas.height=Math.max(1,Math.round(h*scale));
   const ctx=canvas.getContext('2d');if(!ctx)throw new Error(tr("common.image_processing_is_unavailable_in_this_browser"));
   ctx.fillStyle='#ffffff';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.drawImage(decoded,0,0,canvas.width,canvas.height);
   for(const quality of [0.85,0.72,0.58,0.45]){
    const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/jpeg',quality));
    if(!blob||blob.type!=='image/jpeg'||blob.size<4||blob.size>MAX_PROOF)continue;
    const bytes=new Uint8Array(await blob.arrayBuffer());
    if(bytes[0]!==255||bytes[1]!==216||bytes[bytes.length-2]!==255||bytes[bytes.length-1]!==217)continue;
    // Secure browser contexts expose SubtleCrypto; a local digest receipt must never be fabricated.
    if(!globalThis.crypto?.subtle)throw new Error(tr("common.image_digests_require_https_or_localhost_open"));
    const hash=new Uint8Array(await crypto.subtle.digest('SHA-256',bytes));
    const digest=Array.from(hash,b=>b.toString(16).padStart(2,'0')).join('');
    return {blob,bytes,digest,width:canvas.width,height:canvas.height};
   }
   scale*=0.75;
  }
  throw new Error(tr("errors.common_could_not_reduce_the_image_to_300"));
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
 if(!file){box.textContent=tr("errors.common_no_image_selected_choose_an_image_before");return}
 if(!['image/jpeg','image/png','image/webp'].includes(file.type)||!file.size||file.size>MAX_INPUT){input.value='';box.textContent=tr("common.choose_a_valid_jpeg_png_or_webp");return}
 const rev=proofRevision,id=modal.querySelector('[data-action="finish"]')?.dataset.id,day=date();
 box.textContent=tr("common.preparing_a_smaller_jpeg_without_embedded_metadata");
 try{
  const p=await prepareProof(file);
  if(!activeProofInput(input,rev))return;
  if(seenProof(p.digest)){input.value='';box.textContent=tr("common.this_exact_image_already_has_a_receipt");return}
  proofDraft={...p,id,day};previewURL=URL.createObjectURL(p.blob);
  const img=document.createElement('img');img.src=previewURL;img.alt=tr("common.preview_of_the_prepared_evidence_image");img.className='preview';box.replaceChildren(img,document.createTextNode(tr("common.ready")+Math.ceil(p.blob.size/1024)+tr("common.kb")+p.width+' × '+p.height+tr("common.metadataRemoved")));
  refreshProofButton();
 }catch(err){
  if(!activeProofInput(input,rev))return;
  clearProof();input.value='';box.textContent=errorText(err.message)||tr("errors.common_could_not_prepare_this_image_try_a");refreshProofButton();
 }
}
async function api(path,body){
 const response=await fetch(path,{...(typeof AbortSignal.timeout==='function'?{signal:AbortSignal.timeout(15000)}:{}),method:body===undefined?'GET':'POST',credentials:'same-origin',cache:'no-store',headers:body===undefined?{'Accept':'application/json'}:{'Accept':'application/json','Content-Type':'application/json'},...(body===undefined?{}:{body:JSON.stringify(body)})});
 let payload;try{payload=await response.json()}catch{throw Object.assign(new Error(tr("common.the_server_returned_an_unexpected_response_try")),{status:response.status})}
 if(!response.ok)throw Object.assign(new Error(errorText(payload.error)||tr("errors.common_request_failed_try_again")),{status:response.status});
 if(!payload||typeof payload!=='object')throw new Error(tr("common.the_server_returned_an_invalid_response"));
 return payload;
}
function applyServer(data){
 if(!data.state||typeof data.state!=='object')throw new Error(tr("errors.common_could_not_load_your_progress"));
 if(typeof data.serverDay==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(data.serverDay))serverDay=data.serverDay;
 if(data.user)user=data.user;
 state=safeState(data.state);selected=state.profile.avatar;selectedPresentation=presentationOf(state.profile.characterPresentation);
 if(user)user={...user,name:state.profile.name};
}
function clearSession(){closeCoachChat();closeAssistantUpdates();clearGuide();clearInstants();storySession=null;lifeSelect('week');stateRevision++;guildRevision++;user=null;state=freshState();selected=state.profile.avatar;selectedPresentation=presentationOf(state.profile.characterPresentation);serverDay=null;remoteGuild=null;guildLoaded=false;guildError='';tab='today';clearLifeCache();authMode='login';clearInterval(guildRefreshTimer);guildRefreshTimer=null;closeModal();render()}
function failure(err){if(err?.status===401&&serverMode&&user){clearSession();toast(tr("common.your_session_ended_sign_in_again"))}else toast(err?.message||tr("errors.common_network_unavailable_try_again"))}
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
 catch(err){if(user?.id!==uid||tab!=='guild'||revision!==guildRevision)return;if(err.status===401){failure(err);return}guildError=errorText(err.message)||tr("errors.common_could_not_refresh_guild");if(!silent)toast(guildError);if(!modal.open&&!busy)render()}
}
async function guildAction(action,fields={}){guildRevision++;const data=await api('/api/guild/'+action,fields);remoteGuild=data.guild||null;guildLoaded=true;guildError='';closeModal();render()}
function setTab(id){if(['home','world','shared-home'].includes(id)&&!archivedOpen)id='extras';if(id==='progress')lifeSelect('week');if(!['community','plan','season','growth','world','adventure','shared-home','hero','profile','wins','calendar','home','settings','extras','history','games','legacy'].includes(id)&&!nav.some(n=>n[0]===id))return;tab=id;if(!['home','world','shared-home'].includes(id))archivedOpen=false;selected=identity().avatar;selectedPresentation=presentationOf(identity().characterPresentation);guildRevision++;if(id==='guild'&&serverMode){remoteGuild=null;guildLoaded=false;guildError=''}render();window.scrollTo({top:0,behavior:'instant'});if(id==='today'||id==='progress')refreshLifeSummary();if(id==='community')refreshCommunity();if(id==='plan'||id==='progress')refreshLife();if(id==='wins')refreshProgress();if(id==='guild')arcCircleRefresh();if(id==='today'||id==='me'||id==='home'||id==='calendar'||id==='progress')refreshArc();clearInterval(homeRefreshTimer);homeRefreshTimer=null;if(id==='shared-home'){refreshHome();homeRefreshTimer=setInterval(()=>{if(document.visibilityState==='visible')refreshHome({silent:true})},20000)}clearInterval(adventureRefreshTimer);adventureRefreshTimer=null;if(id==='adventure'){refreshAdventures();adventureRefreshTimer=setInterval(()=>{if(document.visibilityState==='visible')refreshAdventures({silent:true})},30000)}clearInterval(guildRefreshTimer);guildRefreshTimer=null;if(serverMode&&user&&id==='guild'){refreshGuild();guildRefreshTimer=setInterval(()=>{if(document.visibilityState==='visible'&&!busy&&!modal.open)refreshGuild({silent:true})},10000)}}
async function refreshDate(){
 if(!serverMode||!user||busy||document.visibilityState==='hidden'||date()===indiaDate())return;
 const revision=stateRevision,uid=user.id;
 try{const data=await api('/api/me');if(user?.id!==uid||revision!==stateRevision||busy)return;const oldDate=serverDay;applyServer(data);if(oldDate!==serverDay){closeModal();render();toast(tr("common.a_new_day_is_ready"))}}catch(err){if(err.status===401&&user?.id===uid&&revision===stateRevision)failure(err)}
}
async function boot(){
 booting=true;bootError='';render();
 // Explicit local-only builds never contact a platform's unrelated /api routes.
 if(document.documentElement.dataset.lifearcMode==='local'){
  serverMode=false;
  if(googlePilot){
   const snapshot=await refreshArc();
   if(!snapshot?.signedIn){bootError=tr('googleAuth.unavailable');}
   else if(snapshot.profile){nameNeedsReview=!!(state.profile.consent&&state.profile.name&&state.profile.name!==snapshot.profile.alias);adoptAccountProfile();}
   else if(!snapshot.banned&&!snapshot.deleting){
    state.profile=freshState().profile;selected=state.profile.avatar;selectedPresentation='female';
   }else{state.profile={...freshState().profile,consent:true};}
  }
  booting=false;render();return;
 }
 let known=false;try{known=localStorage.getItem(MODE_KEY)==='yes'}catch{}
 try{
  const r=await fetch('/api/health',{...(typeof AbortSignal.timeout==='function'?{signal:AbortSignal.timeout(8000)}:{}),headers:{'Accept':'application/json'},cache:'no-store',credentials:'same-origin'});
  const contentType=r.headers.get('content-type')||'';
  if(!r.ok&&r.status!==404){serverMode=true;throw new Error(tr("common.the_account_server_is_unavailable_try_again"))}
  let healthy=false;if(r.ok&&contentType.includes('application/json')){const health=await r.json();healthy=health?.ok===true;}
  if(!healthy){if(contentType.includes('application/json')&&r.ok)serverMode=true;if(known||serverMode)throw new Error(tr("common.the_account_server_is_unavailable_your_progress"));serverMode=false;booting=false;render();return;}
  serverMode=true;try{localStorage.setItem(MODE_KEY,'yes')}catch{}
  state=freshState();selected=state.profile.avatar;selectedPresentation=presentationOf(state.profile.characterPresentation);authMode=known?'login':'register';
  try{applyServer(await api('/api/me'))}catch(err){if(err.status!==401)throw err;user=null;}
  clearInterval(dayRefreshTimer);dayRefreshTimer=setInterval(refreshDate,60000);
 }catch(err){if(known||serverMode){serverMode=true;bootError=errorText(err.message)||tr("common.the_account_server_is_unavailable_try_again");}else{serverMode=false;}}
 booting=false;render()
}
document.addEventListener('visibilitychange',refreshDate);
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible')refreshArc()});
document.addEventListener('click',async ev=>{const b=ev.target.closest('button');if(!b)return;if(b.hasAttribute('data-close')){if(!busy)closeModal();return}if(b.dataset.nav){if(!busy){closeModal();setTab(b.dataset.nav)}return}if(b.dataset.avatar){if(busy)return;if(arcFitOwned(b.dataset.avatar,arcDays()))selected=b.dataset.avatar;refreshAvatarPicker();return}if(b.dataset.presentation){if(busy||serverMode)return;selectedPresentation=presentationOf(b.dataset.presentation);refreshAvatarPicker();return}const a=b.dataset.action,id=b.dataset.id;if(!a||busy)return;
switch(a){
case 'open-routine':lifeSelect('routine');setTab('plan');break;
case 'open-feature':openFeature(id);break;
case 'enable-tool':if(enablePrivateTool(id)){render();toast(tr("common.private_tool_enabled"))}break;
case 'restore-extras':restoreExtras();render();toast(tr("common.extra_features_restored"));break;
case 'clock-vote':{const v=Number(id);if(!Number.isInteger(v)||v<0||v>3||Number.isInteger(play().votes[date()]))break;play().votes[date()]=v;save();render();break}
case 'share-clock':{const q=CLOCK[dailyIndex(date(),CLOCK.length)],text=tr("common.clock_it_2")+q.q+'\n'+q.a.map((v,i)=>(i+1)+'. '+v).join('\n')+tr("common.what_would_you_do");try{if(navigator.share){await navigator.share({text})}else{await navigator.clipboard.writeText(text);toast(tr("common.dilemma_copied"))}}catch(e){if(e.name!=='AbortError')toast(tr("errors.common_could_not_share"))}break}
case 'choose-era':show(tr("common.choose_your_era"),eraBody());break;
case 'set-era':if(ERAS.some(v=>v.id===id))await changeLook({era:id},()=>{play().era=id},()=>{closeModal();render();toast(tr("common.era_changed"))});break;
case 'preview-fit':{const f=FITS.find(v=>v.id===id);if(f)show(f.name,'<div class="arc3-fit-preview">'+avatar(stats(state,date()).form,f.id,presentationOf(identity().characterPresentation))+'</div><p>'+e(catalogText(f.desc))+'</p><div class="notice">'+Math.max(0,f.cost-arcDays())+(tr("common.more_real_win_days_to_earn_no")+"</div><button class=\"primary\" data-close>"+tr("common.love_it")+"</button>"));break;}
case 'closet-fit':if(!serverMode&&arcFitOwned(id,arcDays()))await changeLook({fit:id},()=>{state.profile.avatar=id},()=>{selected=id;render();toast(tr("common.fit_changed"))});break;
case 'closet-model':if(!serverMode&&['male','female'].includes(id))await changeLook({model:id},()=>{state.profile.characterPresentation=id},()=>{selectedPresentation=id;render()});break;
case 'open-archive':{const flag=({home:'residence','shared-home':'crew_home',world:'world'})[id];if(flag&&featureEarned(flag)){archivedOpen=true;setTab(id)}break}
case 'plot-twist':if(!storySession||storySession.day!==date()){activeTwist=dailyIndex(date(),storyCount);storySession=startStory(activeTwist,date())}show(tr("common.plot_twist"),plotBody());break;
case 'plot-choose':{if(!storySession)break;const next=storyChoose(storySession,Number(id));if(next===storySession)break;storySession=next;if(next.choices.length===3){play().games++;save()}show(tr("common.plot_twist"),plotBody());break}
case 'plot-next':activeTwist=(activeTwist+1)%storyCount;storySession=startStory(activeTwist,date());show(tr("common.plot_twist"),plotBody());break;
case 'party':partyIndex=Math.floor(Math.random()*PARTY.length);show(tr("common.pass_the_phone"),partyBody());break;
case 'party-next':partyIndex=(partyIndex+1)%PARTY.length;play().games++;save();show(tr("common.pass_the_phone"),partyBody());break;
case 'memory-play':clearTimeout(memoryTimeout);memory={deck:shuffle([...cards,...cards]),flipped:[],matched:[],moves:0};show(tr("common.quick_match"),memoryBody());break;
case 'memory-flip':{const i=Number(id);if(!memory||!Number.isInteger(i)||i<0||i>=12||memory.flipped.length>=2||memory.flipped.includes(i)||memory.matched.includes(i))break;memory.flipped.push(i);if(memory.flipped.length===2){memory.moves++;const [j,k]=memory.flipped;if(memory.deck[j]===memory.deck[k]){memory.matched.push(j,k);memory.flipped=[];if(memory.matched.length===12){play().games++;save()}}else{const active=memory;memoryTimeout=setTimeout(()=>{if(memory===active){memory.flipped=[];if(modal.open&&modal.querySelector('.memory-grid'))show(tr("common.quick_match"),memoryBody())}},700)}}show(tr("common.quick_match"),memoryBody());break}
case 'setup-back':onboardingInterests=[...document.querySelectorAll('#setup-goals input[name="interest"]:checked')].map(x=>x.value);onboardingStep=1;render();break;
case 'streak-info':show(tr("common.active_day_streak"),("<p>"+tr("common.one_quest_on_a_day_counts_toward")+"</p><button class=\"primary\" data-close>"+tr("common.got_it")+"</button>"));break;
case 'world-aura':if(equipAura(Number(id),state.completions)){render();toast(Number(id)?tr("common.aura_equipped"):tr("common.aura_removed"))}break;
case 'retry-boot':bootAndRefresh();analyticsVisit();break;
case 'auth-toggle':authMode=authMode==='login'?'register':'login';render();break;
case 'charter':show(tr("common.player_charter"),charter()+("<button class=\"primary\" data-close>"+tr("common.understood")+"</button>"));break;
case 'collection':if(!serverMode)show(tr("common.my_collection"),collectionBody());break;
case 'open-loot':{if(serverMode)break;const item=openCollectible(state);if(!item){show(tr("common.my_collection"),collectionBody());break}save();render();show(tr("common.treasure_unlocked"),'<div class="loot-reveal" style="--collect:'+item.color+'"><div class="reveal-rays"></div><div class="reveal-glyph">'+item.glyph+'</div><strong>'+e(item.name)+'</strong><span>'+item.type+(tr("common.yours_to_keep")+"</span></div><button class=\"primary\" data-action=\"equip-loot\" data-id=\"")+item.id+("\">"+tr("common.equip_now")+"</button><button class=\"secondary\" data-action=\"collection\">"+tr("common.view_collection")+"</button>"));break}
case 'equip-loot':if(!serverMode&&equipCollectible(state,id)){save();render();show(tr("common.my_collection"),collectionBody());toast(tr("common.cosmetic_equipped"))}break;
case 'unequip-loot':if(!serverMode&&equipCollectible(state,null)){save();render();show(tr("common.my_collection"),collectionBody());toast(tr("common.cosmetic_removed"))}break;
case 'quest':openQuest(id);break;
case 'timer':if(state.timer.started){state.timer.elapsed+=Date.now()-state.timer.started;state.timer.started=null}else state.timer.started=Date.now();save();timerText();break;
case 'finish':{
 if(!modal.querySelector('#honest')?.checked){toast(tr("common.please_confirm_honestly_before_completing"));return}
 if(!proofDraft||proofDraft.id!==id||proofDraft.day!==date()){toast(tr("common.choose_a_valid_proof_image_before_completing"));refreshProofButton();return}
 if(state.timer?.id!==id||state.timer.day!==date()){closeModal();render();toast(tr("common.a_new_day_has_begun_reopen_today"));return}
 const before=stats(state,date()),dur=Math.min(delta(),86400),draft=proofDraft;
 if(seenProof(draft.digest)){clearProof();const input=modal.querySelector('#proof');if(input)input.value='';const box=modal.querySelector('#proofpreview');if(box)box.textContent=tr("common.this_proof_has_already_been_used_choose");refreshProofButton();toast(tr("common.duplicate_proof_image"));return}
 const finish=result=>{if(!result?.ok){toast(result?.reason||tr("common.proof_could_not_be_accepted"));return;}state.timer=null;save();closeModal();render();const after=stats(state,date());show(after.level>before.level?tr("common.level_up"):tr("common.quest_complete"), '<div class="reward-pop"><div class="reward-star">✦</div><strong>+'+result.xp+(tr("common.xp")+"</strong><p>")+(after.rank>before.rank?tr("common.new_character_upgrade")+e(after.form.name):tr("common.nice_work"))+'</p>'+bar(after.levelXP/250*100)+("<small>"+tr("common.level"))+after.level+(tr("common.proof_not_verified")+"</small></div>")+(!serverMode&&collectibleStatus(state).ready.length?("<button class=\"primary\" data-action=\"open-loot\">"+tr("common.open_your_reward")+"</button><button class=\"secondary\" data-close>"+tr("common.later")+"</button>"):("<button class=\"primary\" data-close>"+tr("common.nice")+"</button>")));try{navigator.vibrate?.(35)}catch{}};
 if(serverMode){
  const input=modal.querySelector('#proof'),honest=modal.querySelector('#honest');
  if(input)input.disabled=true;if(honest)honest.disabled=true;
  await runRemote(async()=>{finish(await progress('complete',{id,duration:dur,proof:{imageBase64:proofBase64(draft.bytes)}}))},b);
  if(input?.isConnected)input.disabled=false;if(honest?.isConnected)honest.disabled=false;
  refreshProofButton();
 }else{
  const receipt={proofId:crypto.randomUUID?.()||'local-'+Date.now()+'-'+draft.digest.slice(0,16),digest:draft.digest,status:'submitted-unverified',source:'local-preview'};
  finish(complete(state,id,"Self-confirmed + local proof receipt",date(),{duration:dur,proof:receipt}));
 }
 break;
}
case 'skip':if(done(state,id,date()))return;if(serverMode){await runRemote(async()=>{await progress('skip',{id});render();toast(tr("common.quest_swapped_no_penalty"))},b)}else{(state.skips[date()]??=[]).push(id);save();render();toast(tr("common.quest_swapped_no_penalty"))}break;
case 'restore':if(serverMode){await runRemote(async()=>{await progress('restore');render()},b)}else{delete state.skips[date()];save();render()}break;
case 'reveal':if(serverMode){await runRemote(async()=>{await progress('reveal');render();toast(tr("common.mystery_mission_revealed"))},b)}else{const q=reveal(state,date());if(!q){toast(tr("common.two_mystery_missions_already_revealed_this_week"));break}save();render();toast(tr("common.mystery_mission_revealed"))}break;
case 'form':{const f=FORMS[Number(id)];if(!f)return;show(f.name,avatar(f)+ '<p>'+ (stats(state,date()).days>=f.day?tr("common.earned_character_form"):tr("common.unlock_after")+f.day+tr("common.active_days_no_streak_reset_or_purchase"))+("</p><button class=\"primary\" data-close>"+tr("common.back_to_locker")+"</button>"));break}
case 'guild-refresh':refreshGuild();break;
case 'guild':show(serverMode?tr("common.create_a_guild"):tr("common.create_a_guild_draft"),("<form id=\"guild-form\" class=\"stack\"><label class=\"field\">"+tr("common.guild_name")+"<input name=\"name\" maxlength=\"30\" required placeholder=\""+tr("common.the_underdogs")+"\"></label><label class=\"field\">"+tr("common.shared_positive_goal")+"<input name=\"goal\" maxlength=\"100\" required placeholder=\""+tr("common.show_up_for_ourselves_this_week")+"\"></label><button class=\"primary\">")+(serverMode?tr("common.create_private_guild"):tr("common.save_local_draft"))+'</button></form>');break;
case 'join':if(serverMode)show(tr("common.join_a_private_guild"),("<form id=\"join-form\" class=\"stack\"><label class=\"field\">"+tr("common.invite_code")+"<input name=\"code\" required maxlength=\"40\" autocomplete=\"off\" placeholder=\""+tr("common.enter_invitation_code")+"\"></label><p class=\"muted\">"+tr("common.you_can_leave_at_any_time_choose")+"</p><button class=\"primary\">"+tr("common.join_guild")+"</button></form>"));break;
case 'leave':show(serverMode?tr("common.leave_guild_2"):tr("common.remove_guild_draft"),'<p>'+(serverMode?tr("common.you_will_lose_access_to_this_guild"):tr("common.this_removes_the_local_guild_draft_not"))+'</p><button class="secondary danger" data-action="confirmleave">'+(serverMode?tr("common.leave_guild"):tr("common.remove_draft"))+'</button>');break;
case 'confirmleave':if(serverMode){await runRemote(()=>guildAction('leave'),b)}else{state.guild=null;save();closeModal();render()}break;
case 'post':show(tr("common.celebrate_a_small_win"),("<form id=\"post-form\" class=\"stack\"><label class=\"field\">"+tr("common.what_went_well")+"<textarea name=\"text\" maxlength=\"280\" required placeholder=\""+tr("common.i_finished_a_chapter_sang_a_song")+"\"></textarea></label><p class=\"muted\">")+(serverMode?tr("common.this_entry_will_be_visible_to_current"):tr("common.local_journal_only_don_t_include_personal"))+'</p><button class="primary">'+(serverMode?tr("common.share_milestone"):tr("common.save_entry"))+'</button></form>');break;
case 'deletepost':if(serverMode){await runRemote(()=>guildAction('deletepost',{id}),b)}else{state.posts=state.posts.filter(p=>p.id!==id);save();render()}break;
case 'skin':show(id,("<div class=\"prop\" style=\"height:130px\">✧</div><p>"+tr("common.cosmetic_concept_no_payment_is_available_in")+"</p><button class=\"primary\" data-close>"+tr("common.back")+"</button>"));break;
case 'reminder':show(tr("common.reminders"),'<p>'+ (state.reminder?tr("common.preferred_time_2")+e(state.reminder):tr("common.no_preferred_time_yet"))+("</p><p class=\"muted\">"+tr("common.background_notifications_require_a_server_or_supported")+"</p><button class=\"primary\" data-nav=\"profile\">"+tr("common.set_preferences")+"</button>"));break;
case 'export':{const exportData=serverMode?{...state,timer:null,guild:null,posts:[]}:state;const blob=new Blob([JSON.stringify({...exportData,arc2:arcExport(),deviceProgress:lifeDeviceExport()},null,2)],{type:'application/json'}),url=URL.createObjectURL(blob),link=document.createElement('a');link.href=url;link.download="lifearc-progress.json";link.click();setTimeout(()=>URL.revokeObjectURL(url),1000);toast(tr("common.personal_progress_export_prepared"));break}
case 'logout':if(serverMode)await runRemote(async()=>{await api('/api/auth/logout',{});clearSession();toast(tr("common.signed_out"))},b);break;
case 'reset':show(serverMode?tr("common.reset_personal_progress_2"):tr("common.delete_all_local_data"),'<p>'+(serverMode?tr("common.this_permanently_resets_your_character_progress_and"):tr("common.this_removes_your_local_profile_wins_scratchbook"))+("</p><div class=\"delete-confirm-actions\"><button class=\"secondary\" data-close>"+tr("common.cancel")+"</button><button class=\"danger-confirm\" data-action=\"confirmreset\">")+(serverMode?tr("common.reset_progress"):tr("common.delete_all_data"))+'</button></div>');break;
case 'confirmreset':closeCoachChat();closeAssistantUpdates();clearGuide();lifeSelect('week');storySession=null;if(serverMode){await runRemote(async()=>{await progress('reset');tab='progress';closeModal();render();toast(tr("common.personal_progress_reset"))},b)}else{state=freshState();onboardingStep=1;onboardingName='';onboardingInterests=[];try{localStorage.removeItem(KEY);clearDaily();clearWorld();clearArcLocal();clearLifeCache();resetExperience();clearCopyHints();analyticsSetConsent(false)}catch{}selected=state.profile.avatar;selectedPresentation=presentationOf(state.profile.characterPresentation);tab='progress';closeModal();render();toast(tr("common.local_data_deleted"))}break;
case 'delete-account':if(serverMode)show(tr("common.delete_account_permanently"),("<p>"+tr("common.this_permanently_removes_your_account_personal_progress")+"</p><form id=\"delete-account-form\" class=\"stack\"><label class=\"field\">"+tr("common.current_password")+"<input type=\"password\" name=\"password\" required autocomplete=\"current-password\"></label><button class=\"primary danger\" type=\"submit\">"+tr("common.permanently_delete_my_account")+"</button><button class=\"secondary\" type=\"button\" data-close>"+tr("common.cancel")+"</button></form>"));break;
}});
document.addEventListener('submit',async ev=>{const form=ev.target;ev.preventDefault();if(busy)return;const data=new FormData(form),submit=form.querySelector('[type="submit"]')||form.querySelector('button:last-child');
 if(form.id==='setup-arc'&&!serverMode){const name=String(data.get('name')||'').trim(),focus=String(data.get('focus')||'health');if(!name||!data.has('adult')||!data.has('consent')||!chooseFocus(focus,{newUser:true}))return;
 if(document.documentElement.dataset.lifearcAuth==='google'){
  busy=true;if(submit)submit.disabled=true;
  try{await refreshArc();if(!arcSignedIn())throw Error(tr("googleAuth.failed"));
   if(!arcProfile())await arcSaveProfile({alias:name,model:selectedPresentation,fit:selected,era:play().era,reminder:''});
   if(!arcProfile())throw Error(tr('googleAuth.failed'));
   if(['health','mix'].includes(focus)&&form.querySelector('.step-starter')?.open)await lifeFirstHabit(String(data.get("firstHabit")||'none'),true);
  }catch(ex){toast(ex.message);return}finally{busy=false;if(submit)submit.disabled=false}
 }
 analyticsSetConsent(data.has('analytics'));state.profile=googlePilot?accountProfile({interests:[]},arcProfile(),true):{name,avatar:selected,characterPresentation:selectedPresentation,consent:true,interests:[]};if(document.documentElement.dataset.lifearcAuth!=='google'&&['health','mix'].includes(focus)&&form.querySelector('.step-starter')?.open)lifeFirstHabit(String(data.get("firstHabit")||'none'));save();lifeSelect('week');tab='today';render();refreshArc();window.scrollTo(0,0);return}
 if(form.id==='focus-settings'){if(chooseFocus(String(data.get('focus')))){lifeSelect(experiencePreferred());render();toast(tr("common.focus_saved_your_existing_tools_stay_available"))}return}
 if(form.id==='setup-name'&&!serverMode){onboardingName=String(data.get('name')||'').trim();if(!onboardingName)return;onboardingStep=2;render();window.scrollTo(0,0);return}
 if(form.id==='setup-goals'&&!serverMode){if(!data.has('adult')||!data.has('consent')||!onboardingName)return;state.profile={name:onboardingName,avatar:selected,characterPresentation:selectedPresentation,consent:true,interests:cleanInterests(data.getAll('interest'))};save();onboardingStep=1;onboardingName='';onboardingInterests=[];render();window.scrollTo(0,0);return}
 if(form.id==='onboard'){
  const name=String(data.get('name')||'').trim();
  if(serverMode){if(authMode==='register'&&!name){toast(tr("onboarding.choose_a_player_name"));return;}await runRemote(async()=>{const fields={email:String(data.get('email')||'').trim(),password:String(data.get('password')||'')};const path=authMode==='login'?'login':'register';if(path==='register')Object.assign(fields,{name,avatar:selected,adult:data.has('adult')});const result=await api('/api/auth/'+path,fields);applyServer(result);tab='today';render();toast(path==='login'?tr("common.welcome_back_2"):tr("onboarding.welcome_to_lifearc"))},submit)}
  else{if(!name){toast(tr("onboarding.choose_a_player_name"));return}state.profile={name,avatar:selected,characterPresentation:selectedPresentation,consent:true};save();render();toast(tr("onboarding.welcome_to_lifearc"))}
 }
 if(form.id==='profile'){const name=String(data.get('name')||'').trim();if(!name)return;const reminder=String(data.get('reminder')||'');if(serverMode){await runRemote(async()=>{await progress('profile',{name,avatar:selected,reminder});render();toast(tr("common.preferences_saved"))},submit)}else if(arcSignedIn()){submit.disabled=true;try{await syncLook({alias:name,fit:selected,model:selectedPresentation,reminder});if(googlePilot){nameNeedsReview=false;adoptAccountProfile()}state.profile.interests=cleanInterests(data.getAll('interest'));save();render();toast(tr("common.account_preferences_synced"))}catch(ex){toast(ex.message);submit.disabled=false}}else{state.profile.name=name;state.profile.avatar=selected;state.profile.characterPresentation=selectedPresentation;state.profile.interests=cleanInterests(data.getAll('interest'));state.reminder=reminder;save();render();toast(tr("common.preferences_saved"))}}
 if(form.id==='guild-form'){const name=String(data.get('name')||'').trim(),goal=String(data.get('goal')||'').trim();if(!name||!goal)return;if(serverMode){await runRemote(()=>guildAction('create',{name,goal}),submit)}else{state.guild={name,goal};save();closeModal();render();toast(tr("common.guild_draft_saved"))}}
 if(form.id==='join-form'&&serverMode){const code=String(data.get('code')||'').trim();if(code)await runRemote(()=>guildAction('join',{code}),submit)}
 if(form.id==='post-form'){const text=String(data.get('text')||'').trim();if(!text)return;if(serverMode){await runRemote(()=>guildAction('post',{text}),submit)}else{state.posts.push({id:crypto.randomUUID?.()||Date.now().toString(),day:date(),text});save();closeModal();render();toast(tr("common.milestone_saved_locally"))}}
 if(form.id==='delete-account-form'&&serverMode){await runRemote(async()=>{await api('/api/progress/action',{action:'delete-account',password:String(data.get('password')||'')});clearSession();toast(tr("common.your_account_has_been_deleted"))},submit)}
});

document.addEventListener('change',ev=>{
 if(ev.target.matches('[data-appearance]')){setAppearance(ev.target.value);return}
 if(ev.target.id==='analytics-consent'){if(analyticsSetConsent(ev.target.checked)){lastAnalyticsTab='';trackCurrentTab();toast(ev.target.checked?tr("common.anonymous_analytics_enabled"):tr("common.analytics_off_removal_requested"))}else{ev.target.checked=false;toast(tr("errors.common_could_not_save_this_preference"))}return}
 if(ev.target.id==='proof'){selectProof(ev.target);return}
 if(ev.target.id==='honest')refreshProofButton();
});
// Cancelling a subsequent file picker must never leave an old proof eligible.
document.addEventListener('cancel',ev=>{
 if(ev.target.id!=='proof'||busy)return;
 const box=modal.querySelector('#proofpreview');
 clearProof();ev.target.value='';if(box)box.textContent=tr("errors.common_no_image_selected_choose_a_proof_image");refreshProofButton();
},true);
async function reviewAssistantDraft(draft){
 if(draft.type==='win'){setTab('today');document.querySelector('[data-arc-action="capture"]')?.click();return}
 if(draft.type==='focus'){openRoutineFocus(draft.name||tr('coach.focusDraft'),draft.minutes);return}
 const feature=assistantFeature(draft.type);if(!feature)return;
 // An intentional request to review a specific private tool enables that tool.
 if(feature!=='routine'&&!featureEnabled(feature)&&!enablePrivateTool(feature)){toast(tr('assistant.reviewUnavailable'));return}
 lifeSelect(feature==='mood'?'checkin':feature);setTab('plan');
 if(!await lifeAssistantDraft(draft))toast(tr('assistant.reviewUnavailable'));
}
configureAssistant(reviewAssistantDraft);
configureGuide({focus:experienceFocus,habit:reviewAssistantDraft});
configureCoachChat({focus:experienceFocus,progress:coachProgressSummary,updates:openAssistantUpdates,action:draft=>{
 if(draft.type==='focus'){openRoutineFocus(draft.name,draft.minutes);return}
 if(draft.type==='guide'){setTab('today');document.querySelector('[data-guide="open"]')?.click();return}
 if(draft.type==='routine'){lifeSelect('routine');setTab('plan');return}
 reviewAssistantDraft(draft)
}});
async function bootAndRefresh(){await boot();if(!googlePilot)await refreshArc();if(!bootError){startRoutineReminders();refreshLifeSummary();if(new URLSearchParams(location.search).get('routine')==='1'&&state.profile.consent){lifeSelect('routine');setTab('plan')}}}
mountDesign();bootAndRefresh();
if(googlePilot){
 window.addEventListener('pageshow',ev=>{if(ev.persisted)location.reload()});
 window.addEventListener('storage',ev=>{if(ev.key==='lifearc.cloudflare.account'&&ev.newValue!==document.querySelector('meta[name="lifearc-account"]')?.content)location.reload()});
}
if('serviceWorker' in navigator&&location.protocol!=='file:')navigator.serviceWorker.register('./sw.js').catch(()=>{});

document.addEventListener('daily-hub-change',()=>{if(!booting&&!bootError&&state.profile.consent)render()});

if(new URLSearchParams(location.search).get('progress')==='1'){setTimeout(()=>{if(state.profile.consent)arcExplore()},800)}
document.addEventListener('arc2-change',()=>{if(!booting&&!bootError&&googlePilot&&arcProfile())adoptAccountProfile();if(!booting&&!bootError&&state.profile.consent&&(['today','growth','guild','home','me','hero','season','calendar','history','settings','extras'].includes(tab)||(['progress','plan'].includes(tab)&&lifeSection()==='week')))render()});
navigator.serviceWorker?.addEventListener('message',ev=>{if(ev.data?.type==='open-routine'&&state.profile.consent){lifeSelect('routine');setTab('plan')}});
document.addEventListener('life-toast',ev=>toast(ev.detail));
document.addEventListener('arc-calendar-change',()=>{if(!booting&&!bootError&&state.profile.consent&&(['calendar','today'].includes(tab)||(['progress','plan'].includes(tab)&&lifeSection()==='week')))render()});
document.addEventListener('arc2-nav',ev=>setTab(ev.detail));
document.addEventListener('arc2-explore',arcExplore);
document.addEventListener('arc2-capture',()=>document.querySelector('[data-arc-action="capture"]')?.click());

document.addEventListener('open-arc-world',()=>setTab('world'));

new MutationObserver(records=>{if(records.some(r=>r.addedNodes.length))applyFeatures(app)}).observe(app,{childList:true,subtree:true});
