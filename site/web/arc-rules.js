// Brand copy can evolve independently of reward logic.
export const ARC_COPY={brand:'LifeArc',line:'Main character energy.',capture:'Clock my win',done:'Clocked it.',share:'Share the glow',home:'Our Place',circle:'My people',explore:'Explore',drop:'Daily side quest'};
export const ARC_ROOMS=[
 {id:'penthouse',name:'The Penthouse',cost:0,icon:'🛋️',x:0,y:0,subtitle:'Your own little world'},
 {id:'lounge',name:'After Hours',cost:7,icon:'🎧',x:100,y:0,subtitle:'Listen, unwind, recharge'},
 {id:'gallery',name:'The Archive',cost:21,icon:'🖼️',x:0,y:100,subtitle:'A gallery of growth'},
 {id:'rooftop',name:'Cloud Nine',cost:45,icon:'🌆',x:100,y:100,subtitle:'A new perspective'}
];
export const ARC_ITEMS=[
 {id:'sofa',name:'Cloud Sofa',cost:0,x:0,y:0},
 {id:'lamp',name:'Halo Lamp',cost:3,x:50,y:0},
 {id:'plant',name:'Jade Bloom',cost:14,x:100,y:0},
 {id:'vinyl',name:'Velvet Vinyl',cost:30,x:0,y:100},
 {id:'frame',name:'Golden Hour',cost:60,x:50,y:100},
 {id:'daybed',name:'Lunar Daybed',cost:90,x:100,y:100}
];
export const ARC_CHAPTERS=[{name:'The opening scene',cost:0},{name:'The glow-up',cost:7},{name:'In my era',cost:21},{name:'Skyline season',cost:45},{name:'The signature collection',cost:90}];
export const arcDay=()=>new Date(Date.now()+19800000).toISOString().slice(0,10);
export const arcEntries=(rows,day=arcDay())=>[...new Map((Array.isArray(rows)?rows:[]).filter(x=>x&&typeof x.day==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(x.day)&&x.day<=day&&typeof x.category==='string'&&!x.deleted).sort((a,b)=>b.day.localeCompare(a.day)).map(x=>[x.day,x])).values()];
export const arcNext=n=>[...ARC_ROOMS,...ARC_ITEMS].filter(x=>x.cost>n).sort((a,b)=>a.cost-b.cost)[0]||null;
export function arcMilestone(n){return ARC_CHAPTERS.filter(x=>x.cost<=n).at(-1)||ARC_CHAPTERS[0]}
