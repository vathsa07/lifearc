export const FORMS = [
 {day:0,name:'Awakening',color:'#a8b5c6'}, {day:3,name:'Initiate',color:'#9ad0b4'},
 {day:7,name:'Seeker',color:'#7dcfd4'}, {day:14,name:'Challenger',color:'#78adf7'},
 {day:21,name:'Warrior',color:'#a998ff'}, {day:30,name:'Guardian',color:'#c79bed'},
 {day:45,name:'Elite',color:'#faac7d'}, {day:60,name:'Champion',color:'#facb73'},
 {day:75,name:'Mythic',color:'#f391bf'}, {day:90,name:'Ascended',color:'#ffdf8a'}
];
export const SEASONS = [
 {name:'Awakening',theme:'Build your foundation',reward:'Dawn Crest'},
 {name:'Uncharted',theme:'Try something new',reward:'Trailblazer Coat'},
 {name:'Momentum',theme:'Grow together',reward:'Storm Aura'},
 {name:'Radiance',theme:'Celebrate the journey',reward:'Radiant Mantle'}
];
// Quest durations are suggested targets, never mandatory exercise or time penalties.
export const QUESTS = [
 {id:'read',title:'Chapter challenge',desc:'Read for 25 minutes and write three ideas you want to remember. A book or article works.',category:'Career',xp:30,mins:25,icon:'📖'},
 {id:'move',title:'Photo walk',desc:'Take a comfortable walk and spot three interesting colours, shapes or plants. Photograph only safe, non-private subjects or make a sketch instead.',category:'Health',xp:30,mins:25,icon:'🚶',location:true},
 {id:'focus',title:'Focus sprint',desc:'Pick a meaningful task, silence distractions and work toward one clear milestone in a 40-minute session. Pause when needed.',category:'Career',xp:35,mins:40,icon:'🎯'},
 {id:'friend',title:'Catch-up call',desc:'Have a relaxed conversation with a friend who welcomes it. If nobody is free, write a thoughtful message or journal instead.',category:'Relationships',xp:25,mins:20,icon:'💬'},
 {id:'song',title:'Karaoke challenge',desc:'Practise two favourite songs or hum along to a playlist. Record only your own practice if you want, or use a timer screenshot as proof.',category:'Creativity',xp:25,mins:20,icon:'🎤'},
 {id:'rest',title:'Offline recharge',desc:'Spend some screen-free time doing something you enjoy, like doodling or relaxing with music. Stop when you feel refreshed.',category:'Health',xp:25,mins:20,icon:'🌙'},
 {id:'budget',title:'Money detective',desc:'Privately review a spending habit and identify one realistic improvement. Use fictional numbers for practice if preferred; never upload financial records.',category:'Money',xp:25,mins:20,icon:'💰'},
 {id:'speak',title:'Two-minute pitch',desc:'Prepare and practise a two-minute pitch about an idea, hobby or project. Try a second version with fewer filler words.',category:'Relationships',xp:25,mins:25,icon:'🎙️'},
 {id:'tidy',title:'Room reset challenge',desc:'Pick one cluttered area and spend 20 minutes organising it. Take a photo of the clear space only if it contains no private details.',category:'Consistency',xp:25,mins:20,icon:'🧹'},
 {id:'gym',title:'Gym mission',desc:'Choose a comfortable 30–45 minute gym session, adjusted to your experience. Take breaks and use a lighter or recovery alternative whenever needed.',category:'Health',xp:35,mins:45,icon:'🏋️',location:true},
 {id:'badminton',title:'Badminton rally',desc:'Enjoy a badminton session with a willing partner or practise easy shots solo. Keep it friendly and take breaks.',category:'Health',xp:30,mins:40,icon:'🏸',location:true},
 {id:'build',title:'Build a mini project',desc:'Make something small in 45 minutes: a coding exercise, design mock-up or simple prototype. Finish one usable piece.',category:'Career',xp:35,mins:45,icon:'💻'},
 {id:'learn-skill',title:'Skill unlock',desc:'Pick a useful skill, follow a short tutorial and try it yourself. Take three notes on what you learned.',category:'Career',xp:30,mins:35,icon:'🧠'},
 {id:'teach',title:'Explain it like a pro',desc:'Choose a topic you know and practise explaining it simply. Write a short explanation or record your own voice privately.',category:'Career',xp:30,mins:25,icon:'💡'},
 {id:'brain-teaser',title:'Puzzle arena',desc:'Try a puzzle, logic problem, chess exercise or brain teaser. Aim to solve one without checking the solution until you give it a real attempt.',category:'Career',xp:30,mins:30,icon:'🧩'},
 {id:'dance',title:'Dance break',desc:'Put on a favourite playlist and learn a few comfortable dance moves or enjoy light movement. A seated rhythm game works too.',category:'Health',xp:25,mins:20,icon:'💃'},
 {id:'stretch',title:'Mobility reset',desc:'Try gentle mobility, stretching or a relaxing recovery session within your comfort. Stop if anything feels painful.',category:'Health',xp:25,mins:15,icon:'🧘'},
 {id:'board-game',title:'Game night warm-up',desc:'Play a board game, cards, or a cooperative puzzle with consenting friends. A solo puzzle is just as valid.',category:'Relationships',xp:30,mins:30,icon:'🎲'},
 {id:'kindness',title:'Make someone’s day',desc:'Plan and do a thoughtful act with consent, such as helping at home or writing a kind note. Do not record another person for proof.',category:'Relationships',xp:25,mins:20,icon:'🤝'},
 {id:'playlist',title:'Build a soundtrack',desc:'Create a five-song playlist for a mood or moment in your life. Give each song a short reason for belonging there.',category:'Creativity',xp:25,mins:20,icon:'🎧'},
 {id:'photo-hunt',title:'Photo scavenger hunt',desc:'Find five interesting colours or textures in a safe familiar place. Capture objects or make a collage without photographing strangers or private information.',category:'Creativity',xp:30,mins:30,icon:'📸',location:true},
 {id:'sketch',title:'Sketch sprint',desc:'Draw an object, design a character or create a tiny comic. The challenge is to finish a rough version, not make it perfect.',category:'Creativity',xp:30,mins:25,icon:'🎨'},
 {id:'cook',title:'Kitchen experiment',desc:'Try a simple recipe you can safely prepare with what you have. Or plan a new recipe and ingredient list.',category:'Consistency',xp:30,mins:35,icon:'🍳'},
 {id:'plan',title:'Design your ideal day',desc:'Plan tomorrow with three meaningful priorities and room for breaks, then prepare one small thing to make starting easier.',category:'Consistency',xp:25,mins:20,icon:'🗓️'},
 {id:'declutter',title:'Digital clean-up',desc:'Organise one folder, remove unwanted shortcuts or sort your own photos. Avoid deleting important files, and never upload private screen content.',category:'Consistency',xp:25,mins:25,icon:'🗂️'},
 {id:'save-goal',title:'Savings goal challenge',desc:'Write a personal savings goal and brainstorm three practical ways to work toward it. Use a generic example for proof, not actual account data.',category:'Money',xp:30,mins:25,icon:'🎯'},
 {id:'price-compare',title:'Smart shopper mission',desc:'Compare the prices and features of three everyday items you might need. Make a short list of pros and cons; no purchase is required.',category:'Money',xp:25,mins:25,icon:'🛒'},
 {id:'side-idea',title:'Side-hustle brainstorm',desc:'Brainstorm five ideas for a useful product or service, then sketch how one could help a customer. No spending or financial commitment needed.',category:'Money',xp:30,mins:35,icon:'💡'},
 {id:'maker',title:'Make something by hand',desc:'Try a safe craft, paper model or small creative project using materials you already have.',category:'Creativity',xp:35,mins:40,icon:'🧵'},
 {id:'story',title:'Story in 30 minutes',desc:'Write a short fictional story with a surprising ending, or outline and sketch three scenes.',category:'Creativity',xp:30,mins:30,icon:'✍️'},
 {"id": "adventure-city-details", "title": "Neighbourhood detective", "desc": "Find three unusual details in a familiar public place: a mural, a tree, or an interesting building. Make a mini photo story without capturing strangers. You can also do this at home with objects.", "category": "Creativity", "xp": 35, "mins": 35, "icon": "🔎", "adventure": true, "location": true},
 {"id": "adventure-taste-test", "title": "Blind taste challenge", "desc": "With food you already have, compare three flavours or textures and invent your own rating system. Invite a willing friend if you like; no eating contests or purchases.", "category": "Creativity", "xp": 30, "mins": 25, "icon": "🍋", "adventure": true},
 {"id": "adventure-rally", "title": "Rally record", "desc": "Play a friendly badminton or table tennis session. Try to beat your own comfortable rally count, or practise solo. Rest whenever needed.", "category": "Health", "xp": 35, "mins": 40, "icon": "🏸", "adventure": true, "location": true},
 {"id": "adventure-movie-maker", "title": "One-minute movie", "desc": "Create a tiny silent film using objects or a toy as characters. Plan, shoot and edit it in 40 minutes. Keep other people and private details out.", "category": "Creativity", "xp": 35, "mins": 40, "icon": "🎬", "adventure": true},
 {"id": "adventure-local-explorer", "title": "Find a hidden gem", "desc": "Explore a nearby public park, bookstore, library or familiar safe spot during opening hours. Note three things you hadn't noticed. An at-home virtual exploration counts too.", "category": "Health", "xp": 35, "mins": 35, "icon": "🧭", "adventure": true, "location": true},
 {"id": "adventure-mystery-chef", "title": "Mystery ingredient cook-off", "desc": "Pick an ingredient you already have and make a safe simple dish. Give it an invented restaurant name and rate your own creation.", "category": "Consistency", "xp": 35, "mins": 40, "icon": "🍳", "adventure": true},
 {"id": "adventure-friends-quiz", "title": "Friendship game", "desc": "Create five funny, kind questions and play a short trivia game with willing friends. Solo self-quiz or journaling works too.", "category": "Relationships", "xp": 30, "mins": 30, "icon": "🎲", "adventure": true},
 {"id": "adventure-idea-lab", "title": "Invent something ridiculous", "desc": "Spend 35 minutes inventing a funny product that solves a tiny everyday problem. Sketch it and give it a playful one-minute pitch.", "category": "Career", "xp": 35, "mins": 35, "icon": "🚀", "adventure": true},
 {"id": "adventure-free-day", "title": "Zero-cost treasure hunt", "desc": "Design a fun outing or evening using only free activities or items you already own. Try one of them and save a short recap.", "category": "Money", "xp": 30, "mins": 35, "icon": "🗺️", "adventure": true, "location": true},
];
export const SIDE = [
 {id:'side-song',title:'The secret performance',desc:'Choose a song, practise it and perform it for yourself. No audience or public posting required.',category:'Creativity',xp:35,mins:25,icon:'🎵',reward:'Music Charm'},
 {id:'side-friend',title:'The friendship mission',desc:'Reconnect with someone who welcomes contact and share a good memory. A thoughtful note or journal is fine if they are unavailable.',category:'Relationships',xp:35,mins:25,icon:'🤝',reward:'Companion Bracelet'},
 {id:'side-sport',title:'Sports adventure',desc:'Try a sport or comfortable activity you enjoy. Keep the challenge fun, accessible and safe.',category:'Health',xp:40,mins:35,icon:'🏸',reward:'Trail Sneakers',location:true},
 {id:'side-create',title:'Secret artist',desc:'Make a sketch, fictional character design or a tiny comic inspired by your day.',category:'Creativity',xp:35,mins:30,icon:'🎨',reward:'Artist Pin'},
 {id:'side-cook',title:'Chef challenge',desc:'Make a simple new dish or design a recipe using ingredients you already have. Keep kitchen safety first.',category:'Consistency',xp:35,mins:35,icon:'🍳',reward:'Chef Emblem'},
 {id:'side-treasure',title:'Hidden treasures',desc:'Find five interesting objects, colours or textures in a safe familiar area. Draw or photograph only non-private objects.',category:'Creativity',xp:40,mins:30,icon:'🔎',reward:'Explorer Badge',location:true},
 {id:'side-puzzle',title:'Puzzle master',desc:'Try a challenging puzzle or build a tiny puzzle for someone who wants to play. Work at your own pace.',category:'Career',xp:40,mins:35,icon:'🧩',reward:'Puzzle Crest'},
 {id:'side-memory',title:'Memory time capsule',desc:'Create a private page about one favourite memory and one goal for the future. Proof can be a timer or a non-sensitive cover page.',category:'Relationships',xp:35,mins:25,icon:'📔',reward:'Memory Charm'},
];
export const ALL = [...QUESTS,...SIDE];
export const INTERESTS = [{id:'Health',icon:'💪',label:'Health & fitness'},{id:'Career',icon:'💻',label:'Career & learning'},{id:'Relationships',icon:'🤝',label:'Relationships'},{id:'Money',icon:'💰',label:'Money'},{id:'Creativity',icon:'🎨',label:'Creative time'},{id:'Consistency',icon:'🧹',label:'Daily habits'}];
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
export function complete(s,id,method='Proof submitted',key=dayKey(),extra={}){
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
 {id:'first-spark',name:'First Spark',day:1,glyph:'✦',color:'#ffba73',type:'Badge'},
 {id:'trail',name:'Trail Compass',day:2,glyph:'✧',color:'#62dfbe',type:'Aura'},
 {id:'blue-hour',name:'Blue Hour',day:3,glyph:'☾',color:'#82afff',type:'Aura'},
 {id:'wildcard',name:'Wildcard',day:5,glyph:'✷',color:'#e9a2ef',type:'Badge'},
 {id:'sunrise',name:'Sunrise',day:7,glyph:'☀',color:'#ffd479',type:'Aura'},
 {id:'starlight',name:'Starlight',day:10,glyph:'✶',color:'#aebdff',type:'Badge'},
 {id:'voyager',name:'Voyager',day:14,glyph:'◇',color:'#7aebff',type:'Aura'},
 {id:'emberwing',name:'Emberwing',day:21,glyph:'✹',color:'#ff8c78',type:'Badge'},
 {id:'jade-arc',name:'Jade Arc',day:30,glyph:'❖',color:'#7fe7a4',type:'Aura'},
 {id:'night-bloom',name:'Night Bloom',day:45,glyph:'✿',color:'#d5a1ff',type:'Badge'},
 {id:'aurora',name:'Aurora',day:60,glyph:'✺',color:'#7af5df',type:'Aura'},
 {id:'life-arc',name:'LifeArc Crest',day:90,glyph:'✦',color:'#ffe4a5',type:'Badge'}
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
