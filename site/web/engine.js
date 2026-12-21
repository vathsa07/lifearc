import {t as tr} from './copy/index.js';
export const FORMS = [
 {day:0,name:tr("legacy.awakening"),color:'#a8b5c6'}, {day:3,name:tr("legacy.initiate"),color:'#9ad0b4'},
 {day:7,name:tr("legacy.seeker"),color:'#7dcfd4'}, {day:14,name:tr("legacy.challenger"),color:'#78adf7'},
 {day:21,name:tr("legacy.warrior"),color:'#a998ff'}, {day:30,name:tr("legacy.guardian"),color:'#c79bed'},
 {day:45,name:tr("legacy.elite"),color:'#faac7d'}, {day:60,name:tr("legacy.champion"),color:'#facb73'},
 {day:75,name:tr("legacy.mythic"),color:'#f391bf'}, {day:90,name:tr("legacy.ascended"),color:'#ffdf8a'}
];
export const SEASONS = [
 {name:tr("legacy.awakening"),theme:tr("legacy.build_your_foundation"),reward:tr("legacy.dawn_crest")},
 {name:tr("legacy.uncharted"),theme:tr("legacy.try_something_new"),reward:tr("legacy.trailblazer_coat")},
 {name:tr("legacy.momentum"),theme:tr("legacy.grow_together"),reward:tr("legacy.storm_aura")},
 {name:tr("legacy.radiance"),theme:tr("legacy.celebrate_the_journey"),reward:tr("legacy.radiant_mantle")}
];
// Quest durations are suggested targets, never mandatory exercise or time penalties.
export const QUESTS = [
 {id:'read',title:tr("legacy.chapter_challenge"),desc:tr("legacy.read_for_25_minutes_and_write_three"),category:'Career',xp:30,mins:25,icon:'📖'},
 {id:'move',title:tr("legacy.photo_walk"),desc:tr("legacy.take_a_comfortable_walk_and_spot_three"),category:'Health',xp:30,mins:25,icon:'🚶',location:true},
 {id:'focus',title:tr("legacy.focus_sprint"),desc:tr("legacy.pick_a_meaningful_task_silence_distractions_and"),category:'Career',xp:35,mins:40,icon:'🎯'},
 {id:'friend',title:tr("legacy.catch_up_call"),desc:tr("legacy.have_a_relaxed_conversation_with_a_friend"),category:'Relationships',xp:25,mins:20,icon:'💬'},
 {id:'song',title:tr("legacy.karaoke_challenge"),desc:tr("legacy.practise_two_favourite_songs_or_hum_along"),category:'Creativity',xp:25,mins:20,icon:'🎤'},
 {id:'rest',title:tr("legacy.offline_recharge"),desc:tr("legacy.spend_some_screen_free_time_doing_something"),category:'Health',xp:25,mins:20,icon:'🌙'},
 {id:'budget',title:tr("legacy.money_detective"),desc:tr("legacy.privately_review_a_spending_habit_and_identify"),category:'Money',xp:25,mins:20,icon:'💰'},
 {id:'speak',title:tr("legacy.two_minute_pitch"),desc:tr("legacy.prepare_and_practise_a_two_minute_pitch"),category:'Relationships',xp:25,mins:25,icon:'🎙️'},
 {id:'tidy',title:tr("legacy.room_reset_challenge"),desc:tr("legacy.pick_one_cluttered_area_and_spend_20"),category:'Consistency',xp:25,mins:20,icon:'🧹'},
 {id:'gym',title:tr("legacy.gym_mission"),desc:tr("legacy.choose_a_comfortable_30_45_minute_gym"),category:'Health',xp:35,mins:45,icon:'🏋️',location:true},
 {id:'badminton',title:tr("legacy.badminton_rally"),desc:tr("legacy.enjoy_a_badminton_session_with_a_willing"),category:'Health',xp:30,mins:40,icon:'🏸',location:true},
 {id:'build',title:tr("legacy.build_a_mini_project"),desc:tr("legacy.make_something_small_in_45_minutes_a"),category:'Career',xp:35,mins:45,icon:'💻'},
 {id:'learn-skill',title:tr("legacy.skill_unlock"),desc:tr("legacy.pick_a_useful_skill_follow_a_short"),category:'Career',xp:30,mins:35,icon:'🧠'},
 {id:'teach',title:tr("legacy.explain_it_like_a_pro"),desc:tr("legacy.choose_a_topic_you_know_and_practise"),category:'Career',xp:30,mins:25,icon:'💡'},
 {id:'brain-teaser',title:tr("legacy.puzzle_arena"),desc:tr("legacy.try_a_puzzle_logic_problem_chess_exercise"),category:'Career',xp:30,mins:30,icon:'🧩'},
 {id:'dance',title:tr("legacy.dance_break"),desc:tr("legacy.put_on_a_favourite_playlist_and_learn"),category:'Health',xp:25,mins:20,icon:'💃'},
 {id:'stretch',title:tr("legacy.mobility_reset"),desc:tr("legacy.try_gentle_mobility_stretching_or_a_relaxing"),category:'Health',xp:25,mins:15,icon:'🧘'},
 {id:'board-game',title:tr("legacy.game_night_warm_up"),desc:tr("legacy.play_a_board_game_cards_or_a"),category:'Relationships',xp:30,mins:30,icon:'🎲'},
 {id:'kindness',title:tr("legacy.make_someone_s_day"),desc:tr("legacy.plan_and_do_a_thoughtful_act_with"),category:'Relationships',xp:25,mins:20,icon:'🤝'},
 {id:'playlist',title:tr("legacy.build_a_soundtrack"),desc:tr("legacy.create_a_five_song_playlist_for_a"),category:'Creativity',xp:25,mins:20,icon:'🎧'},
 {id:'photo-hunt',title:tr("legacy.photo_scavenger_hunt"),desc:tr("legacy.find_five_interesting_colours_or_textures_in"),category:'Creativity',xp:30,mins:30,icon:'📸',location:true},
 {id:'sketch',title:tr("legacy.sketch_sprint"),desc:tr("legacy.draw_an_object_design_a_character_or"),category:'Creativity',xp:30,mins:25,icon:'🎨'},
 {id:'cook',title:tr("legacy.kitchen_experiment"),desc:tr("legacy.try_a_simple_recipe_you_can_safely"),category:'Consistency',xp:30,mins:35,icon:'🍳'},
 {id:'plan',title:tr("legacy.design_your_ideal_day"),desc:tr("legacy.plan_tomorrow_with_three_meaningful_priorities_and"),category:'Consistency',xp:25,mins:20,icon:'🗓️'},
 {id:'declutter',title:tr("legacy.digital_clean_up"),desc:tr("legacy.organise_one_folder_remove_unwanted_shortcuts_or"),category:'Consistency',xp:25,mins:25,icon:'🗂️'},
 {id:'save-goal',title:tr("legacy.savings_goal_challenge"),desc:tr("legacy.write_a_personal_savings_goal_and_brainstorm"),category:'Money',xp:30,mins:25,icon:'🎯'},
 {id:'price-compare',title:tr("legacy.smart_shopper_mission"),desc:tr("legacy.compare_the_prices_and_features_of_three"),category:'Money',xp:25,mins:25,icon:'🛒'},
 {id:'side-idea',title:tr("legacy.side_hustle_brainstorm"),desc:tr("legacy.brainstorm_five_ideas_for_a_useful_product"),category:'Money',xp:30,mins:35,icon:'💡'},
 {id:'maker',title:tr("legacy.make_something_by_hand"),desc:tr("legacy.try_a_safe_craft_paper_model_or"),category:'Creativity',xp:35,mins:40,icon:'🧵'},
 {id:'story',title:tr("legacy.story_in_30_minutes"),desc:tr("legacy.write_a_short_fictional_story_with_a"),category:'Creativity',xp:30,mins:30,icon:'✍️'},
 {"id": "adventure-city-details", "title": tr("legacy.neighbourhood_detective"), "desc": tr("legacy.find_three_unusual_details_in_a_familiar"), "category": "Creativity", "xp": 35, "mins": 35, "icon": "🔎", "adventure": true, "location": true},
 {"id": "adventure-taste-test", "title": tr("legacy.blind_taste_challenge"), "desc": tr("legacy.with_food_you_already_have_compare_three"), "category": "Creativity", "xp": 30, "mins": 25, "icon": "🍋", "adventure": true},
 {"id": "adventure-rally", "title": tr("legacy.rally_record"), "desc": tr("legacy.play_a_friendly_badminton_or_table_tennis"), "category": "Health", "xp": 35, "mins": 40, "icon": "🏸", "adventure": true, "location": true},
 {"id": "adventure-movie-maker", "title": tr("legacy.one_minute_movie"), "desc": tr("legacy.create_a_tiny_silent_film_using_objects"), "category": "Creativity", "xp": 35, "mins": 40, "icon": "🎬", "adventure": true},
 {"id": "adventure-local-explorer", "title": tr("legacy.find_a_hidden_gem"), "desc": tr("legacy.explore_a_nearby_public_park_bookstore_library"), "category": "Health", "xp": 35, "mins": 35, "icon": "🧭", "adventure": true, "location": true},
 {"id": "adventure-mystery-chef", "title": tr("legacy.mystery_ingredient_cook_off"), "desc": tr("legacy.pick_an_ingredient_you_already_have_and"), "category": "Consistency", "xp": 35, "mins": 40, "icon": "🍳", "adventure": true},
 {"id": "adventure-friends-quiz", "title": tr("legacy.friendship_game"), "desc": tr("legacy.create_five_funny_kind_questions_and_play"), "category": "Relationships", "xp": 30, "mins": 30, "icon": "🎲", "adventure": true},
 {"id": "adventure-idea-lab", "title": tr("legacy.invent_something_ridiculous"), "desc": tr("legacy.spend_35_minutes_inventing_a_funny_product"), "category": "Career", "xp": 35, "mins": 35, "icon": "🚀", "adventure": true},
 {"id": "adventure-free-day", "title": tr("legacy.zero_cost_treasure_hunt"), "desc": tr("legacy.design_a_fun_outing_or_evening_using"), "category": "Money", "xp": 30, "mins": 35, "icon": "🗺️", "adventure": true, "location": true},
];
export const SIDE = [
 {id:'side-song',title:tr("legacy.the_secret_performance"),desc:tr("legacy.choose_a_song_practise_it_and_perform"),category:'Creativity',xp:35,mins:25,icon:'🎵',reward:tr("legacy.music_charm")},
 {id:'side-friend',title:tr("legacy.the_friendship_mission"),desc:tr("legacy.reconnect_with_someone_who_welcomes_contact_and"),category:'Relationships',xp:35,mins:25,icon:'🤝',reward:tr("legacy.companion_bracelet")},
 {id:'side-sport',title:tr("legacy.sports_adventure"),desc:tr("legacy.try_a_sport_or_comfortable_activity_you"),category:'Health',xp:40,mins:35,icon:'🏸',reward:tr("legacy.trail_sneakers"),location:true},
 {id:'side-create',title:tr("legacy.secret_artist"),desc:tr("legacy.make_a_sketch_fictional_character_design_or"),category:'Creativity',xp:35,mins:30,icon:'🎨',reward:tr("legacy.artist_pin")},
 {id:'side-cook',title:tr("legacy.chef_challenge"),desc:tr("legacy.make_a_simple_new_dish_or_design"),category:'Consistency',xp:35,mins:35,icon:'🍳',reward:tr("legacy.chef_emblem")},
 {id:'side-treasure',title:tr("legacy.hidden_treasures"),desc:tr("legacy.find_five_interesting_objects_colours_or_textures"),category:'Creativity',xp:40,mins:30,icon:'🔎',reward:tr("legacy.explorer_badge"),location:true},
 {id:'side-puzzle',title:tr("legacy.puzzle_master"),desc:tr("legacy.try_a_challenging_puzzle_or_build_a"),category:'Career',xp:40,mins:35,icon:'🧩',reward:tr("legacy.puzzle_crest")},
 {id:'side-memory',title:tr("legacy.memory_time_capsule"),desc:tr("legacy.create_a_private_page_about_one_favourite"),category:'Relationships',xp:35,mins:25,icon:'📔',reward:tr("legacy.memory_charm")},
];
export const ALL = [...QUESTS,...SIDE];
export const INTERESTS = [{id:'Health',icon:'💪',label:tr("legacy.health_fitness")},{id:'Career',icon:'💻',label:tr("legacy.career_learning")},{id:'Relationships',icon:'🤝',label:tr("legacy.relationships")},{id:'Money',icon:'💰',label:tr("legacy.money")},{id:'Creativity',icon:'🎨',label:tr("legacy.creative_time")},{id:'Consistency',icon:'🧹',label:tr("legacy.daily_habits")}];
export function cleanInterests(input){return Array.isArray(input)?[...new Set(input.filter(v=>INTERESTS.some(i=>i.id===v)))]:[];}
export function streak(s,key=dayKey()){
 const days=new Set(s.completions.map(c=>c.day)), cursor=new Date(key+'T12:00:00');
 if(!days.has(key))cursor.setDate(cursor.getDate()-1);
 let count=0;while(days.has(dayKey(cursor))){count++;cursor.setDate(cursor.getDate()-1)}return count;
}
export function dayKey(date = new Date()) {
 return [date.getFullYear(),String(date.getMonth()+1).padStart(2,'0'),String(date.getDate()).padStart(2,'0')].join('-');
}
export function quarter(key) { return key.slice(0,4)+'-Q'+(Math.floor((Number(key.slice(5,7))-1)/3)+1); }
export function seasonInfo(key=dayKey()){const index=Number(quarter(key).slice(-1))-1;return {...SEASONS[index],index,quarter:quarter(key)}}
export function freshState() {return {version:1,profile:{name:'',avatar:'ember',consent:false,interests:[]},completions:[],skips:{},revealed:{},posts:[],guild:null,reminder:'',timer:null,skin:null,collection:{claimed:[],equipped:null}};}
export function stats(s,key=dayKey()){
 const completed=s.completions.filter(c=>c.day===key);
 const xp=s.completions.reduce((n,c)=>n+c.xp,0);
 const days=[...new Set(s.completions.map(c=>c.day))].sort();
 const rank=FORMS.reduce((f,form,i)=>days.length>=form.day?i:f,0);
 const q=quarter(key), seasonal=days.filter(v=>quarter(v)===q).length;
 const eligible=days.length>=90&&seasonal>=15;
 return {xp,level:1+Math.floor(xp/250),levelXP:xp%250,days:days.length,rank,form:FORMS[rank],next:FORMS[rank+1],todayXP:completed.reduce((n,c)=>n+c.xp,0),today:completed,seasonal,eligible,season:q};
}
export function done(s,id,key=dayKey()){return s.completions.some(c=>c.id===id&&c.day===key)}
export function daily(s,key=dayKey()){
 const completed=s.completions.filter(c=>c.day===key&&!c.id.startsWith('side-')).map(c=>c.id);
 const excluded=new Set(s.skips[key]||[]);
 const dayIndex=Math.floor(Date.parse(key+'T00:00:00Z')/86400000);
 // Rotate by three slots each day, with interests providing a preference rather than a hard block.
 const offset=((dayIndex*3)%QUESTS.length+QUESTS.length)%QUESTS.length;
 let order=QUESTS.map((_,i)=>QUESTS[(i+offset)%QUESTS.length]);
 const interests=cleanInterests(s.profile?.interests);
 {
  const priority=order.filter(q=>(!interests.length||interests.includes(q.category))&&!excluded.has(q.id)&&!completed.includes(q.id));
  const distinct=[], categories=new Set();
  for(const quest of priority)if(!categories.has(quest.category)){categories.add(quest.category);distinct.push(quest)}
  const ids=new Set([...distinct,...priority].map(q=>q.id));
  order=[...distinct,...priority.filter(q=>!distinct.includes(q)),...order.filter(q=>!ids.has(q.id))];
 }
 let available=order.filter(q=>!completed.includes(q.id)&&!excluded.has(q.id));
 const adventures=QUESTS.filter(q=>q.adventure);
 const featured=adventures[((dayIndex%adventures.length)+adventures.length)%adventures.length];
 // One featured activity, with the usual swap control and no extra daily obligation.
 if(!completed.some(id=>QUESTS.find(q=>q.id===id)?.adventure)&&available.includes(featured)&&s.timer?.id!==featured.id){
   available=[featured,...available.filter(q=>q.id!==featured.id)];
 }
 const pinned=s.timer?.day===key&&!completed.includes(s.timer.id)&&!excluded.has(s.timer.id)?available.find(q=>q.id===s.timer.id):null;
 const chosen=[...completed.map(id=>QUESTS.find(q=>q.id===id)).filter(Boolean),...(pinned?[pinned]:[])];
 return [...chosen,...available.filter(q=>q.id!==pinned?.id)].slice(0,3);
}
export function complete(s,id,method="Proof submitted",key=dayKey(),extra={}){
 const q=ALL.find(q=>q.id===id);
 if(!q||done(s,id,key))return {ok:false,reason:'This quest is already completed or unavailable.'};
 if(!id.startsWith('side-')&&!daily(s,key).some(x=>x.id===id))return {ok:false,reason:'This quest was not selected today.'};
 if(id.startsWith('side-')&&s.revealed[key]!==id)return {ok:false,reason:'Reveal this side quest first.'};
 // The UI or server must create this receipt from actual accepted image bytes.
 // A receipt validates the submission contract, not the real-world activity.
 const proof=extra?.proof;
 if(!proof||typeof proof.proofId!=='string'||!/^[A-Za-z0-9_-]{8,128}$/.test(proof.proofId)||
    typeof proof.digest!=='string'||!/^[a-f0-9]{64}$/.test(proof.digest)||
    proof.status!=='submitted-unverified'||!['server','local-preview'].includes(proof.source)){
   return {ok:false,reason:'Submit a valid proof image to earn XP.'};
 }
 if(s.completions.some(c=>c.proof?.digest===proof.digest)){
   return {ok:false,reason:'This exact image was already submitted. Choose new evidence or skip the quest.'};
 }
 const receipt={proofId:proof.proofId,digest:proof.digest,status:'submitted-unverified',source:proof.source};
 const xp=Math.max(0,Math.min(q.xp,150-stats(s,key).todayXP));
 s.completions.push({id,day:key,xp,method:'Proof submitted (unverified)',when:Date.now(),duration:Math.max(0,Math.min(86400,Number(extra.duration)||0)),proof:receipt});
 return {ok:true,xp,quest:q,proof:receipt};
}
export function reveal(s,key=dayKey()){
 if(s.revealed[key])return SIDE.find(q=>q.id===s.revealed[key]);
 const d=new Date(key+'T12:00:00'), day=(d.getDay()+6)%7;
 d.setDate(d.getDate()-day);const start=dayKey(d);
 d.setDate(d.getDate()+6);const end=dayKey(d);
 if(Object.keys(s.revealed).filter(k=>k>=start&&k<=end).length>=2)return null;
 const q=SIDE[Number(key.replaceAll('-',''))%SIDE.length];s.revealed[key]=q.id;return q;
}
export function seasonForms(s){
 const days=[...new Set(s.completions.map(c=>c.day))].sort();
 if(days.length<90)return [];
 const unlockQuarter=quarter(days[89]);
 const counts={};for(const day of days){const q=quarter(day);counts[q]=(counts[q]||0)+1;}
 return Object.keys(counts).filter(q=>q>=unlockQuarter&&counts[q]>=15).sort();
}
export function safeState(raw){
 const base=freshState();if(!raw||raw.version!==1)return base;
 return {...base,...raw,profile:{...base.profile,...raw.profile},completions:Array.isArray(raw.completions)?raw.completions.filter(c=>ALL.some(q=>q.id===c.id)&&typeof c.day==='string'&&Number.isFinite(c.xp)&&c.xp>=0):[],posts:Array.isArray(raw.posts)?raw.posts:[],collection:cleanCollection(raw.collection)};
}

// Fixed, earned, non-expiring collectibles. A reveal is a surprise presentation, not a paid draw.
export const COLLECTIBLES = [
 {id:'first-spark',name:tr("legacy.first_spark"),day:1,glyph:'✦',color:'#ffba73',type:'Badge'},
 {id:'trail',name:tr("legacy.trail_compass"),day:2,glyph:'✧',color:'#62dfbe',type:'Aura'},
 {id:'blue-hour',name:tr("legacy.blue_hour"),day:3,glyph:'☾',color:'#82afff',type:'Aura'},
 {id:'wildcard',name:tr("legacy.wildcard"),day:5,glyph:'✷',color:'#e9a2ef',type:'Badge'},
 {id:'sunrise',name:tr("legacy.sunrise"),day:7,glyph:'☀',color:'#ffd479',type:'Aura'},
 {id:'starlight',name:tr("legacy.starlight"),day:10,glyph:'✶',color:'#aebdff',type:'Badge'},
 {id:'voyager',name:tr("legacy.voyager"),day:14,glyph:'◇',color:'#7aebff',type:'Aura'},
 {id:'emberwing',name:tr("legacy.emberwing"),day:21,glyph:'✹',color:'#ff8c78',type:'Badge'},
 {id:'jade-arc',name:tr("legacy.jade_arc"),day:30,glyph:'❖',color:'#7fe7a4',type:'Aura'},
 {id:'night-bloom',name:tr("legacy.night_bloom"),day:45,glyph:'✿',color:'#d5a1ff',type:'Badge'},
 {id:'aurora',name:tr("legacy.aurora"),day:60,glyph:'✺',color:'#7af5df',type:'Aura'},
 {id:'life-arc',name:tr("legacy.lifearc_crest"),day:90,glyph:'✦',color:'#ffe4a5',type:'Badge'}
];
export function cleanCollection(raw){
 const claimed=Array.isArray(raw?.claimed)?[...new Set(raw.claimed.filter(id=>COLLECTIBLES.some(c=>c.id===id)))]:[];
 return {claimed,equipped:claimed.includes(raw?.equipped)?raw.equipped:null};
}
export function collectibleStatus(s){
 const days=stats(s).days, c=cleanCollection(s.collection);
 const earned=COLLECTIBLES.filter(item=>days>=item.day);
 const owned=earned.filter(item=>c.claimed.includes(item.id));
 return {days,owned,ready:earned.filter(item=>!c.claimed.includes(item.id)),next:COLLECTIBLES.find(item=>days<item.day),equipped:owned.find(item=>item.id===c.equipped)};
}
export function openCollectible(s){
 const item=collectibleStatus(s).ready[0];
 if(!item)return null;
 s.collection=cleanCollection(s.collection);
 s.collection.claimed.push(item.id);
 return item;
}
export function equipCollectible(s,id){
 const status=collectibleStatus(s);
 if(id!==null&&!status.owned.some(item=>item.id===id))return false;
 s.collection=cleanCollection(s.collection);
 s.collection.equipped=id;
 return true;
}
