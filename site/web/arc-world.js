// Permanent earned districts, developed from genuine daily activity. No expiration.
import {GAMES} from './daily-puzzles.js';
const KEY='lifearc.arc.world.v1';
const DAILY='lifearc.daily.v1';
const read=k=>{try{return JSON.parse(localStorage.getItem(k))||{}}catch{return {}}};
const dateKey=()=>new Date(Date.now()+19800000).toISOString().slice(0,10);
export const DISTRICTS=[
 {name:'Little Garden',points:0,desc:'Your very own corner of the world.',icon:'🌱',aura:'#a8d7b0'},
 {name:'Chapter Café',points:1,desc:'A cozy reading studio, unlocked by showing up.',icon:'📖',aura:'#dec6ff'},
 {name:'Play Court',points:5,desc:'A place to move, meet and have fun.',icon:'🏸',aura:'#8ff3c9'},
 {name:'Creator Studio',points:12,desc:'Make music, art and your next big idea.',icon:'🎨',aura:'#f8b2b9'},
 {name:'Skyline Loft',points:25,desc:'A rooftop retreat, earned through your progress.',icon:'🌆',aura:'#f5d386'},
 {name:'Your Arc City',points:45,desc:'A thriving world you built, one good day at a time.',icon:'🌟',aura:'#d0a9ff'}
];
export const HORIZONS=['Plant a seed of progress','A little focus goes a long way','Make space for your people','Build something you’re proud of','Take your story to new heights','Look how far you’ve come'];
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
const progress=w=>'<div class="world-meter" role="progressbar" aria-label="Next district progress" aria-valuenow="'+w.percent+'" aria-valuemin="0" aria-valuemax="100"><i style="width:'+w.percent+'%"></i></div>';
export function worldCard(completions){const w=worldState(completions);return '<section class="arc-world-card"><div class="arc-world-copy"><span class="world-kicker">YOUR WORLD</span><h2>'+w.current.name+'</h2><p>'+ (w.next? w.remaining+' spark'+(w.remaining===1?'':'s')+' until '+w.next.name:'Every district unlocked!')+'</p>'+progress(w)+'<button class="world-visit" data-nav="world">Visit my city</button></div>'+districtArt(w.index,'world-card-art')+'<span class="world-spark">✦ '+w.points+'</span></section>'}
export function worldPage(completions){const w=worldState(completions),aura=worldAura(completions);return '<button class="simple-link back-link" data-nav="today">‹ Today</button><div class="welcome"><div><h1>My Arc City</h1><p>Build your world by living your life.</p></div><span class="world-spark world-spark-static">✦ '+w.points+'</span></div><section class="world-stage">'+districtArt(w.index,'world-stage-art')+'<div class="world-stage-info"><span>✧ '+(w.index+1)+' / '+DISTRICTS.length+' districts</span><h2>'+w.current.name+'</h2><p>'+w.current.desc+'</p></div></section><div class="world-goal"><div><strong>'+ (w.next?'Next: '+w.next.name:'Your city is complete!')+'</strong><span>'+ (w.next?w.remaining+' sparks to go':w.activeDays+' active days')+'</span></div>'+progress(w)+'<small>Earn 1 spark per daily puzzle. Earn 2 more from completing a quest, checking in to a squad adventure, or sharing an approved daily win. No points expire.</small></div><div class="world-today"><h2>Today’s sparks</h2><div class="world-mission"><span>✷</span><div><strong>Daily puzzles</strong><small>'+w.today.games+'/'+GAMES.length+' solved · 1 spark each</small></div><button class="secondary" data-nav="today">Play</button></div><div class="world-mission"><span>✦</span><div><strong>Do one real thing</strong><small>'+(w.today.action?'✓ 2 sparks earned':'Quest, adventure or approved win · 2 sparks')+'</small></div><button class="secondary" data-nav="growth">Quests</button></div><button class="primary" data-nav="wins">Share my real-life win</button></div><h2 class="world-section-title">District collection</h2><div class="district-grid">'+DISTRICTS.map((d,i)=>'<article class="district '+(i<=w.index?'unlocked':'locked')+'">'+districtArt(i)+'<strong>'+d.icon+' '+d.name+'</strong><small>'+(i<=w.index?'✓ Unlocked':d.points+' sparks to unlock')+'</small>'+(i>0&&i<=w.index?'<button class="secondary" data-action="world-aura" data-id="'+i+'" aria-pressed="'+(aura?.name===d.name)+'">'+(aura?.name===d.name?'Aura equipped':'Equip aura')+'</button>':'')+'</article>').join('')+'</div>'+(aura?'<button class="secondary" data-action="world-aura" data-id="0">Remove aura</button>':'')+'<p class="muted">City and aura progress is saved on this device. Your unlocked districts never expire.</p>'}
