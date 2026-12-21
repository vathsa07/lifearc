import {t as tr} from './copy/index.js';
// Permanent earned districts, developed from genuine daily activity. No expiration.
import {GAMES} from './daily-puzzles.js';
const KEY="lifearc.arc.world.v1";
const DAILY="lifearc.daily.v1";
const read=k=>{try{return JSON.parse(localStorage.getItem(k))||{}}catch{return {}}};
const dateKey=()=>new Date(Date.now()+19800000).toISOString().slice(0,10);
export const DISTRICTS=[
 {name:tr("character.little_garden"),points:0,desc:tr("character.your_very_own_corner_of_the_world"),icon:'🌱',aura:'#a8d7b0'},
 {name:tr("character.chapter_cafe"),points:1,desc:tr("character.a_cozy_reading_studio_unlocked_by_showing"),icon:'📖',aura:'#dec6ff'},
 {name:tr("character.play_court"),points:5,desc:tr("character.a_place_to_move_meet_and_have"),icon:'🏸',aura:'#8ff3c9'},
 {name:tr("character.creator_studio"),points:12,desc:tr("character.make_music_art_and_your_next_big"),icon:'🎨',aura:'#f8b2b9'},
 {name:tr("character.skyline_loft"),points:25,desc:tr("character.a_rooftop_retreat_earned_through_your_progress"),icon:'🌆',aura:'#f5d386'},
 {name:tr("character.your_arc_city"),points:45,desc:tr("character.a_thriving_world_you_built_one_good"),icon:'🌟',aura:'#d0a9ff'}
];
export const HORIZONS=[tr("character.plant_a_seed_of_progress"),tr("character.a_little_focus_goes_a_long_way"),tr("character.make_space_for_your_people"),tr("character.build_something_you_re_proud_of"),tr("character.take_your_story_to_new_heights"),tr("character.look_how_far_you_ve_come")];
const validDay=x=>typeof x==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(x)&&x<=dateKey();
export function calculateWorld(games={},completions=[],approvedDays=[],day=dateKey()){
 const ledger=new Map();
 const get=d=>{if(!ledger.has(d))ledger.set(d,{games:0,action:false});return ledger.get(d)};
 for(const [d,v] of Object.entries(games||{})){if(!validDay(d)||!v||typeof v!=='object')continue;get(d).games=GAMES.filter(g=>v[g.id]===true).length}
 for(const q of completions||[])if(validDay(q?.day))get(q.day).action=true;
 for(const d of approvedDays||[])if(validDay(d))get(d).action=true;
 const points=[...ledger.values()].reduce((n,v)=>n+v.games+(v.action?2:0),0);
 const activeDays=[...ledger.values()].filter(v=>v.games||v.action).length;
 const index=DISTRICTS.findLastIndex(x=>x.points<=points),current=DISTRICTS[Math.max(index,0)],next=DISTRICTS[index+1]||null;
 const t=ledger.get(day)||{games:0,action:false};
 return {points,activeDays,index,current,next,today:t,remaining:next?next.points-points:0,percent:next?Math.round((points-current.points)/(next.points-current.points)*100):100};
}
export function recordApproved(days){if(!Array.isArray(days))return;const w=read(KEY);w.approved=[...new Set([...(Array.isArray(w.approved)?w.approved:[]),...days.filter(validDay)])].slice(-400);try{localStorage.setItem(KEY,JSON.stringify(w))}catch{}}
export function worldState(completions=[]){const data=read(DAILY),w=read(KEY);return calculateWorld(data.games||{},completions,Array.isArray(w.approved)?w.approved:[])}
export function clearWorld(){try{localStorage.removeItem(KEY)}catch{}}
export function worldAura(completions){const w=worldState(completions),equipped=read(KEY).aura;return Number.isInteger(equipped)&&equipped>0&&equipped<=w.index?DISTRICTS[equipped]:null}
export function equipAura(index,completions){const w=worldState(completions);if(!Number.isInteger(index)||index<0||index>w.index)return false;const data=read(KEY);data.aura=index;try{localStorage.setItem(KEY,JSON.stringify(data));return true}catch{return false}}
export const districtArt=(i,cls='')=>'<div class="world-art '+cls+'" style="--world-x:'+((i%3)*50)+'%;--world-y:'+(Math.floor(i/3)*100)+'%" role="img" aria-label="'+DISTRICTS[i].name+' miniature island"></div>';
const progress=w=>'<div class="world-meter" role="progressbar" aria-label=tr("character.nextDistrictProgress") aria-valuenow="'+w.percent+'" aria-valuemin="0" aria-valuemax="100"><i style="width:'+w.percent+'%"></i></div>';
export function worldCard(completions){const w=worldState(completions);return ("<section class=\"arc-world-card\"><div class=\"arc-world-copy\"><span class=\"world-kicker\">"+tr("character.your_world")+"</span><h2>")+w.current.name+'</h2><p>'+ (w.next? w.remaining+tr("character.spark")+(w.remaining===1?'':'s')+tr("character.until")+w.next.name:tr("character.every_district_unlocked"))+'</p>'+progress(w)+("<button class=\"world-visit\" data-nav=\"world\">"+tr("character.visit_my_city")+"</button></div>")+districtArt(w.index,'world-card-art')+'<span class="world-spark">✦ '+w.points+'</span></section>'}
export function worldPage(completions){const w=worldState(completions),aura=worldAura(completions);return ("<button class=\"simple-link back-link\" data-nav=\"today\">"+tr("character.today")+"</button><div class=\"welcome\"><div><h1>"+tr("character.my_arc_city")+"</h1><p>"+tr("character.build_your_world_by_living_your_life")+"</p></div><span class=\"world-spark world-spark-static\">✦ ")+w.points+'</span></div><section class="world-stage">'+districtArt(w.index,'world-stage-art')+'<div class="world-stage-info"><span>✧ '+(w.index+1)+' / '+DISTRICTS.length+(tr("character.districts")+"</span><h2>")+w.current.name+'</h2><p>'+w.current.desc+'</p></div></section><div class="world-goal"><div><strong>'+ (w.next?tr("character.next")+w.next.name:tr("character.your_city_is_complete"))+'</strong><span>'+ (w.next?w.remaining+tr("character.sparks_to_go"):w.activeDays+tr("character.active_days"))+'</span></div>'+progress(w)+("<small>"+tr("character.earn_1_spark_per_daily_puzzle_earn")+"</small></div><div class=\"world-today\"><h2>"+tr("character.today_s_sparks")+"</h2><div class=\"world-mission\"><span>✷</span><div><strong>"+tr("character.daily_puzzles")+"</strong><small>")+w.today.games+'/'+GAMES.length+(tr("character.solved_1_spark_each")+"</small></div><button class=\"secondary\" data-nav=\"today\">"+tr("character.play")+"</button></div><div class=\"world-mission\"><span>✦</span><div><strong>"+tr("character.do_one_real_thing")+"</strong><small>")+(w.today.action?tr("character.2_sparks_earned"):tr("character.quest_adventure_or_approved_win_2_sparks"))+("</small></div><button class=\"secondary\" data-nav=\"growth\">"+tr("character.quests")+"</button></div><button class=\"primary\" data-nav=\"wins\">"+tr("character.share_my_real_life_win")+"</button></div><h2 class=\"world-section-title\">"+tr("character.district_collection")+"</h2><div class=\"district-grid\">")+DISTRICTS.map((d,i)=>'<article class="district '+(i<=w.index?'unlocked':'locked')+'">'+districtArt(i)+'<strong>'+d.icon+' '+d.name+'</strong><small>'+(i<=w.index?tr("character.unlocked"):d.points+tr("character.sparks_to_unlock"))+'</small>'+(i>0&&i<=w.index?'<button class="secondary" data-action="world-aura" data-id="'+i+'" aria-pressed="'+(aura?.name===d.name)+'">'+(aura?.name===d.name?tr("character.aura_equipped"):tr("character.equip_aura"))+'</button>':'')+'</article>').join('')+'</div>'+(aura?("<button class=\"secondary\" data-action=\"world-aura\" data-id=\"0\">"+tr("character.remove_aura")+"</button>"):'')+("<p class=\"muted\">"+tr("character.city_and_aura_progress_is_saved_on")+"</p>")}
