import {t as tr} from './copy/index.js';
// Original daily puzzles: deterministic dates, original clue sets, no paid rewards.
export const themes=[
 [tr("games.train"),tr("games.bus"),tr("games.metro"),tr("games.tram"),tr("games.transit"),[tr("games.transit"),tr("games.music"),tr("games.kitchen"),tr("games.weather")]],
 [tr("games.cumin"),tr("games.clove"),tr("games.pepper"),tr("games.cardamom"),tr("games.spices"),[tr("games.furniture"),tr("games.spices"),tr("games.sports"),tr("games.flowers")]],
 [tr("games.novel"),tr("games.poem"),tr("games.essay"),tr("games.memoir"),tr("games.writing"),[tr("games.writing"),tr("games.dance"),tr("games.medicine"),tr("games.travel")]],
 [tr("games.mars"),tr("games.venus"),tr("games.saturn"),tr("games.neptune"),tr("games.planets"),[tr("games.oceans"),tr("games.planets"),tr("games.colors"),tr("games.cities")]],
 [tr("games.frame"),tr("games.lens"),tr("games.shutter"),tr("games.focus"),tr("games.photography"),[tr("games.cooking"),tr("games.clothing"),tr("games.photography"),tr("games.gardening")]],
 [tr("games.bishop"),tr("games.pawn"),tr("games.rook"),tr("games.knight"),tr("games.chess"),[tr("games.chess"),tr("games.hiking"),tr("games.music"),tr("games.coding")]],
 [tr("games.coral"),tr("games.kelp"),tr("games.reef"),tr("games.tide"),tr("games.ocean"),[tr("games.forest"),tr("games.ocean"),tr("games.desert"),tr("games.space")]],
 [tr("games.denim"),tr("games.linen"),tr("games.silk"),tr("games.cotton"),tr("games.fabrics"),[tr("games.fruits"),tr("games.fabrics"),tr("games.instruments"),tr("games.vehicles")]],
 [tr("games.bass"),tr("games.tempo"),tr("games.chord"),tr("games.melody"),tr("games.music"),[tr("games.math"),tr("games.music"),tr("games.art"),tr("games.travel")]],
 [tr("games.orbit"),tr("games.comet"),tr("games.galaxy"),tr("games.nebula"),tr("games.space"),[tr("games.space"),tr("games.school"),tr("games.games"),tr("games.food")]],
 [tr("games.sketch"),tr("games.brush"),tr("games.canvas"),tr("games.palette"),tr("games.painting"),[tr("games.running"),tr("games.painting"),tr("games.swimming"),tr("games.reading")]],
 [tr("games.basil"),tr("games.mint"),tr("games.thyme"),tr("games.rosemary"),tr("games.herbs"),[tr("games.herbs"),tr("games.stones"),tr("games.animals"),tr("games.tools")]],
 [tr("games.sprint"),tr("games.relay"),tr("games.hurdle"),tr("games.marathon"),tr("games.running"),[tr("games.cooking"),tr("games.running"),tr("games.music"),tr("games.film")]],
 [tr("games.loop"),'Array',tr("games.function"),tr("games.variable"),tr("games.coding"),[tr("games.sewing"),tr("games.coding"),tr("games.farming"),tr("games.dance")]]
];
export const dayNumber=day=>Math.floor(Date.parse(day+'T00:00:00Z')/86400000);
export function rng(seed){let n=(seed>>>0)||1;return()=>{n=(Math.imul(1664525,n)+1013904223)>>>0;return n/4294967296}}
export function shuffled(a,r){a=[...a];for(let i=a.length-1;i>0;i--){const j=Math.floor(r()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a}
export function puzzle(day,id){
 const n=dayNumber(day),r=rng(n*37+id.length);
 if(id==='vibe'){const t=themes[((n%themes.length)+themes.length)%themes.length];return {clues:shuffled(t.slice(0,4),r),answer:t[4],options:shuffled(t[5],r)}}
 if(id==='metro')return metroPuzzle(day);
 if(id==='grid'){const nums=shuffled([1,2,3,4],r),rows=shuffled([0,1],r).flatMap(x=>shuffled([2*x,2*x+1],r)),cols=shuffled([0,1],r).flatMap(x=>shuffled([2*x,2*x+1],r));const answer=rows.flatMap(x=>cols.map(y=>nums[(x*2+Math.floor(x/2)+y)%4]));const givens=answer.map((v,i)=>((i+Math.floor(i/4)+n)%2+2)%2===0?v:0);return {answer,givens}}
 // Number chains: infer the arithmetic rule and select missing value.
 const a=2+Math.floor(r()*8),d=2+Math.floor(r()*6),kind=Math.floor(r()*3);
 const answer=Array.from({length:5},(_,i)=>kind===0?a+d*i:kind===1?a+d*i+i*i:a+d*(i*(i+1)/2));
 const gap=1+Math.floor(r()*3),v=answer[gap];return {chain:answer.map((x,i)=>i===gap?'?':x),answer:v,options:shuffled([v,v+1,v+d,v-1],r),explanation:kind===0?tr("games.add")+d+tr("games.each_time"):kind===1?tr("games.the_gap_increases_by_2_each_time"):tr("games.add")+d+tr("games.then")+(2*d)+tr("games.then")+(3*d)+tr("games.then")+(4*d)+'.'}
}
export function gridValid(g,givens){if(g.length!==16||g.some((v,i)=>!Number.isInteger(v)||v<1||v>4||(givens[i]&&givens[i]!==v)))return false;for(let i=0;i<4;i++){if(new Set(g.slice(i*4,i*4+4)).size!==4||new Set([g[i],g[i+4],g[i+8],g[i+12]]).size!==4)return false}for(const base of [0,2,8,10])if(new Set([g[base],g[base+1],g[base+4],g[base+5]]).size!==4)return false;return true}
export const GAMES=[{id:'vibe',name:tr("games.vibe_check"),icon:'✳',desc:tr("games.find_the_connection"),color:'lilac'},{id:'grid',name:tr("games.grid_glow"),icon:'▦',desc:tr("games.mini_number_grid"),color:'mint'},{id:'chain',name:tr("games.big_brain"),icon:'✦',desc:tr("games.crack_the_pattern"),color:'peach'},{id:'metro',name:tr("games.metro_rush"),icon:'▰',desc:tr("games.collect_tickets_and_find_the_shortest_route"),color:'violet'}];
export const WIN_TYPES=[['move','🏃',tr("games.moved_my_body")],['learn','📚',tr("games.learned_something")],['create','🎨',tr("games.made_something")],['care','🌱',tr("games.took_care_of_myself")],['connect','🤝',tr("games.showed_up_for_someone")],['focus','🎯',tr("games.finished_something")],['career','💼',tr("games.made_career_progress")],['money','💸',tr("games.managed_my_money")],['courage','✨',tr("games.did_something_brave")],['rest','🌙',tr("games.rested_intentionally")]];
export const REACTIONS=['💜','👏','🔥','🙌','✨'];

// Original 5x5 route challenge. Seeded boards, shortest route measured in steps.
export function neighbors(i){return [i-5,i+5,i%5?i-1:-1,i%5!==4?i+1:-1].filter(v=>v>=0&&v<25)}
export function metroStep(p,current,tickets,next){if(!neighbors(current).includes(next)||p.walls.includes(next))return null;const collected=tickets|(next===p.stops[0]?1:0)|(next===p.stops[1]?2:0);return {current:next,tickets:collected,won:next===p.end&&collected===3}}
export function metroShortest(p){const q=[[p.start,0,0]],seen=new Set([p.start+':0']);for(let i=0;i<q.length;i++){const [at,t,d]=q[i];for(const n of neighbors(at)){const x=metroStep(p,at,t,n);if(!x)continue;if(x.won)return d+1;const k=x.current+':'+x.tickets;if(!seen.has(k)){seen.add(k);q.push([x.current,x.tickets,d+1])}}}return -1}
export function metroPuzzle(day){const r=rng(dayNumber(day)*101+71);for(let i=0;i<100;i++){const list=shuffled(Array.from({length:25},(_,j)=>j),r),p={start:list[0],end:list[1],stops:list.slice(2,4),walls:list.slice(4,9)};const best=metroShortest(p);if(best>=8&&best<=20)return {...p,best}}const p={start:0,end:24,stops:[4,20],walls:[7,12,17,18]};return {...p,best:metroShortest(p)}}

// Route state is independent from the UI, so undo and replay are deterministic.
export const metroInitial=p=>({current:p.start,tickets:0,moves:0,path:[p.start],won:false});
export function metroAdvance(p,state,next){
 if(state.won||!Number.isInteger(next))return null;
 const move=metroStep(p,state.current,state.tickets,next);if(!move)return null;
 return {...move,moves:state.moves+1,path:[...state.path,next]};
}
export function metroUndo(p,state){
 if(!state.moves)return state;
 return state.path.slice(1,-1).reduce((route,next)=>metroAdvance(p,route,next)||route,metroInitial(p));
}
export function metroTiles(p,state){
 return Array.from({length:25},(_,i)=>{
  const blocked=p.walls.includes(i),current=state.current===i,ticket=p.stops.indexOf(i),uncollected=ticket>=0&&!(state.tickets&(1<<ticket));
  return {i,blocked,current,uncollected,collected:ticket>=0&&!uncollected,station:i===p.end,visited:state.path.includes(i),near:!state.won&&!blocked&&neighbors(state.current).includes(i)};
 });
}
