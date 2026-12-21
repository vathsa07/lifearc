import {t as tr,catalogText,errorText} from './copy/index.js';
import { weeklyAssignment, TEAM_CAPS } from './team-quests.js';

// Local-only design playtest. Never writes to LifeArc's quest ledger or sends anything.
const APP_KEY="lifearc.v1", TEAM_KEY="lifearc.teams.preview.v1";
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const read=(key,fallback)=>{try{return JSON.parse(localStorage.getItem(key))??fallback}catch{return fallback}};
const fresh=()=>({chat:[],announcements:[],revealed:[]});
let state=(()=>{const s=read(TEAM_KEY,fresh());return {chat:Array.isArray(s.chat)?s.chat.slice(-30):[],announcements:Array.isArray(s.announcements)?s.announcements.slice(-20):[],revealed:Array.isArray(s.revealed)?s.revealed.slice(-20):[]};})();
let active='squad', role='member', message='', dialog=null;
const DEMO_MEMBERS=[{name:tr("crewChallenge.mira"),initial:'M',days:2,color:'#d6abf8'},{name:tr("crewChallenge.arjun"),initial:'A',days:1,color:'#a6d5ef'},{name:tr("crewChallenge.nila"),initial:'N',days:2,color:'#b4dbb8'}];
const RIVALS=[{name:tr("crewChallenge.trailblazers"),days:7},{name:tr("crewChallenge.sunline"),days:5},{name:tr("crewChallenge.dawn_circle"),days:6}];
const DEMO_CHAT=[{author:tr("crewChallenge.mira_demo"),text:tr("crewChallenge.one_small_step_is_plenty_let_s")},{author:tr("crewChallenge.arjun_demo"),text:tr("crewChallenge.i_m_choosing_a_short_learning_quest")}];
const DEMO_NEWS=[{author:tr("crewChallenge.demo_clan_leader"),text:tr("crewChallenge.this_week_choose_an_enjoyable_quest_rest")}];
function write(){try{localStorage.setItem(TEAM_KEY,JSON.stringify(state));return true}catch{return false}}
function receiptDays(app,week){
 const end=new Date(week+'T00:00:00Z');end.setUTCDate(end.getUTCDate()+7);const next=end.toISOString().slice(0,10);
 const entries=Array.isArray(app?.completions)?app.completions:[];
 return new Set(entries.filter(x=>typeof x?.day==='string'&&x.day>=week&&x.day<next&&x.proof?.source==='local-preview'&&x.proof?.status==='submitted-unverified'&&/^[a-f0-9]{64}$/.test(x.proof?.digest||'')).map(x=>x.day)).size;
}
function dateLabel(week){return new Intl.DateTimeFormat('en-IN',{dateStyle:'medium',timeZone:'UTC'}).format(new Date(week+'T00:00:00Z'))}
function entries(items,empty){return items.length?items.map(x=>`<article class="lt-entry"><b>${esc(x.author)}</b><p>${esc(x.text)}</p></article>`).join(''):`<p class="lt-note">${esc(empty)}</p>`}
function progress(n,total){const value=Math.min(total,Math.max(0,n));return `<div class="lt-meter" role="progressbar" aria-label=tr("crewChallenge.previewProgress") aria-valuemin="0" aria-valuemax="${total}" aria-valuenow="${value}"><span style="width:${value/total*100}%"></span></div>`}
function questList(quests){return `<div class="lt-quests">${quests.map(q=>`<article><span class="lt-quest-icon" aria-hidden="true">${esc(q.icon||"✧")}</span><div><b>${esc(catalogText(q.title))} <span class="lt-quest-mins">${q.mins||20}${tr("crewChallenge.min")}</span></b><p>${esc(catalogText(q.description))}</p></div></article>`).join('')}</div>`}
function postForm(action,label,max){return `<form class="lt-form" data-team-form="${action}"><label>${label}<textarea name="text" maxlength="${max}" placeholder="${tr("crewChallenge.a_positive_non_sensitive_note")}" required rows="2"></textarea></label><button class="lt-button" type="submit">${tr("crewChallenge.save_locally")}</button></form>`}
function squad(app,assign){
 const name=app?.profile?.name||tr("crewChallenge.you_2"), personal=Math.min(receiptDays(app,assign.week),3), total=personal+DEMO_MEMBERS.reduce((n,m)=>n+m.days,0);
 const all=[{name,initial:String(name).slice(0,1).toUpperCase()||'Y',days:personal,color:'#ffb373',you:true},...DEMO_MEMBERS];
 const hidden=state.revealed.includes(assign.week);
 return `<section class="lt-banner"><small>DEMO · 4 / ${TEAM_CAPS.squad}${tr("crewChallenge.players")}</small><h3>${tr("crewChallenge.trail_team")}</h3><p>${tr("crewChallenge.one_real_life_quest_on_three_different")}</p><div class="lt-progress-label"><b>${total}${tr("crewChallenge.12_days")}</b><span>${tr("crewChallenge.demo_players_included")}</span></div>${progress(total,12)}</section>
 <div class="lt-members">${all.map(m=>`<div class="lt-member"><span class="lt-avatar" style="--lt-color:${m.color}">${esc(m.initial)}</span><div><b>${esc(m.name)}${m.you?tr("crewChallenge.you"):''}</b><small>${m.you?tr("crewChallenge.proof_saved_unverified"):tr("crewChallenge.demo_teammate")}</small></div><strong>${m.days}/3</strong></div>`).join('')}</div>
 <p class="lt-note">${tr("crewChallenge.your_active_days_come_from_today_s")}</p>
 <div class="lt-heading"><h3>${tr("crewChallenge.this_week_s_quests")}</h3><small>${tr("crewChallenge.optional")}</small></div>${questList(assign.quests)}<button class="lt-secondary" data-team-action="today">${tr("crewChallenge.today_s_quests")}</button>
 <div class="lt-hidden"><div><h3>${tr("crewChallenge.mystery_mission")}</h3><p>${hidden?esc(catalogText(assign.hiddenQuest.description)):tr("crewChallenge.a_surprise_activity_for_fun")}</p></div>${hidden?`<small>${esc(catalogText(assign.hiddenQuest.title))}</small>`:("<button class=\"lt-button\" data-team-action=\"reveal\">"+tr("crewChallenge.reveal")+"</button>")}</div>
 <div class="lt-heading"><h3>${tr("crewChallenge.opponent_squads")}</h3><small>${tr("crewChallenge.demo")}</small></div><div class="lt-rivals">${RIVALS.map(r=>`<div>${esc(r.name)} <b>${r.days}/12</b></div>`).join('')}</div>
 <div class="lt-heading"><h3>${tr("crewChallenge.squad_chat")}</h3><small>${tr("crewChallenge.on_this_browser_only")}</small></div><p class="lt-note">${tr("crewChallenge.demo_chat_messages_stay_on_this_device")}</p><div class="lt-feed">${entries([...DEMO_CHAT,...state.chat.map(x=>({author:tr("crewChallenge.you_unsent_local_note"),text:x.text}))],tr("emptyStates.crewChallenge_no_messages_yet"))}</div>${postForm('chat',tr("crewChallenge.write_a_message"),240)}`;
}
function clan(assign){
 return `<section class="lt-banner lt-clan-banner"><small>DEMO CLAN · 12 / ${TEAM_CAPS.clan}${tr("crewChallenge.slots")}</small><h3>${tr("crewChallenge.horizon_collective")}</h3><p>${tr("crewChallenge.work_toward_a_shared_goal_at_your")}</p><div class="lt-progress-label"><b>${tr("crewChallenge.12_50_demo_slots")}</b><span>${tr("crewChallenge.8_sample_members_contributing")}</span></div>${progress(12,50)}</section>
 <div class="lt-heading"><h3>${tr("crewChallenge.clan_role")}</h3><small>${tr("crewChallenge.demo_only")}</small></div><div class="lt-tabs lt-role"><button class="${role==='member'?'selected':''}" data-team-action="role-member" aria-pressed="${role==='member'}">${tr("crewChallenge.member_view")}</button><button class="${role==='leader'?'selected':''}" data-team-action="role-leader" aria-pressed="${role==='leader'}">${tr("crewChallenge.leader_view")}</button></div><p class="lt-note">${tr("crewChallenge.try_both_roles_in_this_demo")}</p>
 <h3>${tr("crewChallenge.this_week_s_quests")}</h3>${questList(assign.quests)}<p class="lt-note">${tr("crewChallenge.try_these_optional_quests_no_extra_xp")}</p><button class="lt-secondary" data-team-action="today">${tr("crewChallenge.today_s_quests")}</button>
 <div class="lt-heading"><h3>${tr("crewChallenge.clan_announcements")}</h3><small>${role==='leader'?tr("crewChallenge.leader_only_posting"):tr("crewChallenge.member_read_only")}</small></div><div class="lt-feed">${entries([...DEMO_NEWS,...state.announcements.map(x=>({author:tr("crewChallenge.demo_leader_unsent_local_announcement"),text:x.text}))],tr("emptyStates.crewChallenge_no_announcements"))}</div>${role==='leader'?postForm('announcement',tr("crewChallenge.write_an_announcement"),240):("<div class=\"lt-note lt-readonly\">"+tr("crewChallenge.members_can_read_announcements_but_cannot_post")+"</div>")}`;
}
function render(){
 if(!dialog)return;
 const app=read(APP_KEY,{}), assignment=weeklyAssignment(active==='squad'?'trail-team':'horizon-collective');
 dialog.innerHTML=`<header class="lt-header"><div><small>${tr("crewChallenge.local_playtest")}</small><h2>${tr("crewChallenge.teams")}</h2><p>Week of ${esc(dateLabel(assignment.week))}${tr("crewChallenge.india_time")}</p></div><button class="lt-close" data-team-action="close" aria-label="${tr("crewChallenge.close_teams")}">×</button></header><div class="lt-content"><div class="lt-tabs"><button data-team-action="squad" class="${active==='squad'?'selected':''}" aria-pressed="${active==='squad'}">${tr("crewChallenge.squad_4")}</button><button data-team-action="clan" class="${active==='clan'?'selected':''}" aria-pressed="${active==='clan'}">${tr("crewChallenge.clan_up_to_50")}</button></div><p class="lt-demo">${tr("crewChallenge.demo_only_players_scores_and_messages_are")}</p>${active==='squad'?squad(app,assignment):clan(assignment)}<p class="lt-feedback" role="status" aria-live="polite">${esc(message)}</p><button class="lt-text" data-team-action="clear">${tr("crewChallenge.clear_saved_demo_messages")}</button></div>`;
}
function hide(){if(dialog?.open)dialog.close();message=''}
function open(kind='squad'){if(!dialog)return;active=kind==='clan'?'clan':'squad';role='member';message='';render();if(!dialog.open)dialog.showModal()}
function mount(){
 const app=document.getElementById('app');if(!app)return;
 if(!dialog){dialog=document.createElement('dialog');dialog.id='life-teams-dialog';dialog.setAttribute('aria-label',tr("crewChallenge.squad_and_clan_local_playtest"));document.body.append(dialog);dialog.addEventListener('cancel',()=>{message=''});dialog.addEventListener('click',handleClick);dialog.addEventListener('submit',handleSubmit)}
 function update(){const ready=!!app.querySelector('.topbar')&&!!read(APP_KEY,null)?.profile?.consent;if(!ready){hide();if(!read(APP_KEY,null)){state=fresh();try{localStorage.removeItem(TEAM_KEY)}catch{}}}}
 app.addEventListener('click',ev=>{const btn=ev.target.closest('[data-open-team]');if(btn)open(btn.dataset.openTeam)});
 update();new MutationObserver(update).observe(app,{childList:true,subtree:true});
}
function handleClick(ev){const action=ev.target.closest('[data-team-action]')?.dataset.teamAction;if(!action)return;ev.preventDefault();ev.stopPropagation();message='';
 if(action==='close'){hide();return}
 if(action==='today'){hide();document.querySelector('.bottom [data-nav="today"],.nav [data-nav="today"]')?.click();return}
 if(action==='squad'||action==='clan'){active=action;render();dialog.querySelector('.lt-content').scrollTop=0;return}
 if(action==='role-member'||action==='role-leader'){role=action.slice(5);render();return}
 if(action==='reveal'){const week=weeklyAssignment('trail-team').week;if(!state.revealed.includes(week))state.revealed.push(week);write();render();return}
 if(action==='clear'){state.chat=[];state.announcements=[];message=write()?tr("crewChallenge.your_local_drafts_were_cleared"):tr("crewChallenge.drafts_cleared_in_this_session");render()}
}
function handleSubmit(ev){const form=ev.target.closest('[data-team-form]');if(!form)return;ev.preventDefault();ev.stopPropagation();const what=form.dataset.teamForm;
 if(what==='announcement'&&role!=='leader'){message=tr("crewChallenge.member_view_is_read_only");render();return}
 const text=String(new FormData(form).get('text')||'').trim().replace(/\s+/g,' ');if(!text||text.length>240||/(?:https?:\/\/|www\.|[\w.+-]+@[\w.-]+\.[a-z]{2,}|(?:\d[ ().+-]*){10,})/i.test(text)){message=tr("crewChallenge.use_a_short_non_sensitive_note_without");render();return}
 if(what==='chat'){state.chat.push({text});state.chat=state.chat.slice(-30)}else if(what==='announcement'){state.announcements.push({text});state.announcements=state.announcements.slice(-20)}else return;
 message=write()?tr("crewChallenge.saved_locally_only_nothing_was_sent"):tr("crewChallenge.saved_for_this_session_only_nothing_was");render();dialog.querySelector('.lt-feedback')?.scrollIntoView({block:'nearest'});
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',mount,{once:true});else mount();
