// Original daily puzzles: deterministic dates, original clue sets, no paid rewards.
export const themes=[
 ['Train','Bus','Metro','Tram','Transit',['Transit','Music','Kitchen','Weather']],
 ['Cumin','Clove','Pepper','Cardamom','Spices',['Furniture','Spices','Sports','Flowers']],
 ['Novel','Poem','Essay','Memoir','Writing',['Writing','Dance','Medicine','Travel']],
 ['Mars','Venus','Saturn','Neptune','Planets',['Oceans','Planets','Colors','Cities']],
 ['Frame','Lens','Shutter','Focus','Photography',['Cooking','Clothing','Photography','Gardening']],
 ['Bishop','Pawn','Rook','Knight','Chess',['Chess','Hiking','Music','Coding']],
 ['Coral','Kelp','Reef','Tide','Ocean',['Forest','Ocean','Desert','Space']],
 ['Denim','Linen','Silk','Cotton','Fabrics',['Fruits','Fabrics','Instruments','Vehicles']],
 ['Bass','Tempo','Chord','Melody','Music',['Math','Music','Art','Travel']],
 ['Orbit','Comet','Galaxy','Nebula','Space',['Space','School','Games','Food']],
 ['Sketch','Brush','Canvas','Palette','Painting',['Running','Painting','Swimming','Reading']],
 ['Basil','Mint','Thyme','Rosemary','Herbs',['Herbs','Stones','Animals','Tools']],
 ['Sprint','Relay','Hurdle','Marathon','Running',['Cooking','Running','Music','Film']],
 ['Loop','Array','Function','Variable','Coding',['Sewing','Coding','Farming','Dance']]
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
 const gap=1+Math.floor(r()*3),v=answer[gap];return {chain:answer.map((x,i)=>i===gap?'?':x),answer:v,options:shuffled([v,v+1,v+d,v-1],r),explanation:kind===0?'Add '+d+' each time.':kind===1?'The gap increases by 2 each time.':'Add '+d+', then '+(2*d)+', then '+(3*d)+', then '+(4*d)+'.'}
}
export function gridValid(g,givens){if(g.length!==16||g.some((v,i)=>!Number.isInteger(v)||v<1||v>4||(givens[i]&&givens[i]!==v)))return false;for(let i=0;i<4;i++){if(new Set(g.slice(i*4,i*4+4)).size!==4||new Set([g[i],g[i+4],g[i+8],g[i+12]]).size!==4)return false}for(const base of [0,2,8,10])if(new Set([g[base],g[base+1],g[base+4],g[base+5]]).size!==4)return false;return true}
export const GAMES=[{id:'vibe',name:'Vibe Check',icon:'✳',desc:'Find the connection',color:'lilac'},{id:'grid',name:'Grid Glow',icon:'▦',desc:'Mini number grid',color:'mint'},{id:'chain',name:'Big Brain',icon:'✦',desc:'Crack the pattern',color:'peach'},{id:'metro',name:'Metro Rush',icon:'▰',desc:'Collect tickets and find the shortest route',color:'violet'}];
export const WIN_TYPES=[['move','🏃','Moved my body'],['learn','📚','Learned something'],['create','🎨','Made something'],['care','🌱','Took care of myself'],['connect','🤝','Showed up for someone'],['focus','🎯','Finished something'],['career','💼','Made career progress'],['money','💸','Managed my money'],['courage','✨','Did something brave'],['rest','🌙','Rested intentionally']];
export const REACTIONS=['💜','👏','🔥','🙌','✨'];

// Original 5x5 route challenge. Seeded boards, shortest route measured in steps.
export function neighbors(i){return [i-5,i+5,i%5?i-1:-1,i%5!==4?i+1:-1].filter(v=>v>=0&&v<25)}
export function metroStep(p,current,tickets,next){if(!neighbors(current).includes(next)||p.walls.includes(next))return null;const collected=tickets|(next===p.stops[0]?1:0)|(next===p.stops[1]?2:0);return {current:next,tickets:collected,won:next===p.end&&collected===3}}
export function metroShortest(p){const q=[[p.start,0,0]],seen=new Set([p.start+':0']);for(let i=0;i<q.length;i++){const [at,t,d]=q[i];for(const n of neighbors(at)){const x=metroStep(p,at,t,n);if(!x)continue;if(x.won)return d+1;const k=x.current+':'+x.tickets;if(!seen.has(k)){seen.add(k);q.push([x.current,x.tickets,d+1])}}}return -1}
export function metroPuzzle(day){const r=rng(dayNumber(day)*101+71);for(let i=0;i<100;i++){const list=shuffled(Array.from({length:25},(_,j)=>j),r),p={start:list[0],end:list[1],stops:list.slice(2,4),walls:list.slice(4,9)};const best=metroShortest(p);if(best>=8&&best<=20)return {...p,best}}const p={start:0,end:24,stops:[4,20],walls:[7,12,17,18]};return {...p,best:metroShortest(p)}}
