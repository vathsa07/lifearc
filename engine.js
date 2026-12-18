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
export const QUESTS = [
 {id:'read',title:'One page forward',desc:'Read at least one page of a book or an article you choose.',category:'Learning',xp:30,mins:5,icon:'▤'},
 {id:'move',title:'Move your way',desc:'Enjoy gentle movement that suits your ability, or choose a recovery break.',category:'Strength',xp:30,mins:5,icon:'↗'},
 {id:'focus',title:'A little focus',desc:'Spend five minutes on a useful task. Stop whenever you need to.',category:'Learning',xp:30,mins:5,icon:'◷'},
 {id:'friend',title:'A kind hello',desc:'Send a friendly message to someone who welcomes contact.',category:'Connection',xp:25,mins:2,icon:'✦'},
 {id:'song',title:'Your own rhythm',desc:'Sing or hum a favourite song in a comfortable setting.',category:'Creativity',xp:25,mins:3,icon:'♫'},
 {id:'rest',title:'Recovery mode',desc:'Take a calm, planned break away from unnecessary screens.',category:'Recovery',xp:25,mins:5,icon:'☾'},
 {id:'budget',title:'Money check-in',desc:'Privately review one spending habit. No documents or financial details needed.',category:'Resourcefulness',xp:25,mins:5,icon:'◈'},
 {id:'speak',title:'Find your voice',desc:'Practise introducing yourself aloud for one minute, privately if you prefer.',category:'Connection',xp:25,mins:2,icon:'◎'},
 {id:'tidy',title:'Clear a little space',desc:'Tidy one small area at your own pace.',category:'Consistency',xp:25,mins:5,icon:'◇'},
];
export const SIDE = [
 {id:'side-song',title:'The hidden performer',desc:'Sing or play an entire song you enjoy. No audience required.',category:'Creativity',xp:35,mins:5,icon:'♫',reward:'Music Charm'},
 {id:'side-friend',title:'The companion',desc:'Reconnect with a friend who is happy to chat.',category:'Connection',xp:35,mins:5,icon:'✦',reward:'Companion Bracelet'},
 {id:'side-sport',title:'The playful explorer',desc:'Play an enjoyable sport if safe and accessible, or try a gentle alternative.',category:'Adventure',xp:40,mins:15,icon:'↗',reward:'Trail Sneakers'},
 {id:'side-create',title:'The little artist',desc:'Sketch or write something just for fun.',category:'Creativity',xp:35,mins:5,icon:'✧',reward:'Artist Pin'},
 {id:'side-cook',title:'The kitchen explorer',desc:'Try a simple recipe you can prepare safely, or plan one.',category:'Adventure',xp:35,mins:10,icon:'◇',reward:'Chef Emblem'},
];
export const ALL = [...QUESTS,...SIDE];
export function dayKey(date = new Date()) {
 return [date.getFullYear(),String(date.getMonth()+1).padStart(2,'0'),String(date.getDate()).padStart(2,'0')].join('-');
}
export function quarter(key) { return key.slice(0,4)+'-Q'+(Math.floor((Number(key.slice(5,7))-1)/3)+1); }
export function seasonInfo(key=dayKey()){const index=Number(quarter(key).slice(-1))-1;return {...SEASONS[index],index,quarter:quarter(key)}}
export function freshState() {return {version:1,profile:{name:'',avatar:'ember',consent:false},completions:[],skips:{},revealed:{},posts:[],guild:null,reminder:'',timer:null,skin:null};}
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
 const n=Number(key.replaceAll('-',''));
 const order=QUESTS.map((_,i)=>QUESTS[(i+n)%QUESTS.length]);
 return [...completed.map(id=>QUESTS.find(q=>q.id===id)).filter(Boolean),...order.filter(q=>!completed.includes(q.id)&&!excluded.has(q.id))].slice(0,3);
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
 return {...base,...raw,profile:{...base.profile,...raw.profile},completions:Array.isArray(raw.completions)?raw.completions.filter(c=>ALL.some(q=>q.id===c.id)&&typeof c.day==='string'&&Number.isFinite(c.xp)&&c.xp>=0):[],posts:Array.isArray(raw.posts)?raw.posts:[]};
}
