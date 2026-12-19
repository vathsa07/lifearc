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

// Fashion rewards are cosmetic and use the same distinct-day ledger as the home.
export const ARC_FASHION=[
 {id:'iris',name:'Lilac Club',desc:'Varsity luxe',x:0,color:'#cab0ff',cost:0,atlas:'starter'},
 {id:'ember',name:'Cherry Rush',desc:'Statement streetwear',x:50,color:'#ef6b85',cost:0,atlas:'starter'},
 {id:'jade',name:'Matcha Mode',desc:'Quiet cool',x:100,color:'#b9d8ae',cost:0,atlas:'starter'},
 {id:'moonlight',name:'Moonlight',desc:'Pearl & silver streetwear',x:0,color:'#dbe5f5',cost:7,atlas:'couture'},
 {id:'afterhours',name:'After Hours',desc:'Midnight amethyst couture',x:50,color:'#b6a3ff',cost:21,atlas:'couture'},
 {id:'icon',name:'The Icon',desc:'Champagne-gold signature',x:100,color:'#eacb90',cost:90,atlas:'couture'}
];
export const arcFitOwned=(id,n)=>ARC_FASHION.some(f=>f.id===id&&f.cost<=n);
export const ARC_PALETTES=[
 {id:'lilac',name:'Lilac luxe',color:'#b48ce7',glow:'#8f46cc',cost:0},
 {id:'cream',name:'Champagne',color:'#ffe2b5',glow:'#c9913e',cost:0},
 {id:'noir',name:'Midnight',color:'#9bb6ff',glow:'#3853b2',cost:7},
 {id:'jade',name:'Matcha',color:'#b8edce',glow:'#278b77',cost:21},
 {id:'rose',name:'Rose quartz',color:'#f6b5d6',glow:'#ba3974',cost:45},
 {id:'aurora',name:'Aurora',color:'#a9f4e9',glow:'#39bdae',cost:90},
 {id:'gold',name:'Golden legacy',color:'#ffe096',glow:'#d5982d',cost:180}
];
export const arcPaletteOwned=(id,n)=>ARC_PALETTES.some(x=>x.id===id&&x.cost<=n);
export const ARC_EVOLUTIONS=[
 {cost:0,name:'Opening scene',glyph:'✦',color:'#cfb6f5',reward:'Your story starts here'},
 {cost:1,name:'Plot started',glyph:'✧',color:'#e7bbff',reward:'Your first memory'},
 {cost:7,name:'The glow-up',glyph:'☾',color:'#d9e4ff',reward:'Moonlight fit + Midnight lighting'},
 {cost:21,name:'In my era',glyph:'❋',color:'#a9f3dc',reward:'After Hours fit + Matcha lighting'},
 {cost:45,name:'Skyline season',glyph:'◇',color:'#e8aeda',reward:'Cloud Nine + Rose quartz'},
 {cost:90,name:'The signature',glyph:'✺',color:'#f3ca80',reward:'The Icon fit + Aurora lighting'},
 {cost:180,name:'Golden legacy',glyph:'☀',color:'#ffe19d',reward:'Golden legacy lighting'},
 {cost:365,name:'LifeArc legend',glyph:'✷',color:'#f9e4b5',reward:'One-year story crest'}
];
export const arcEvolution=n=>ARC_EVOLUTIONS.filter(x=>x.cost<=n).at(-1)||ARC_EVOLUTIONS[0];
export const arcNextEvolution=n=>ARC_EVOLUTIONS.find(x=>x.cost>n)||null;
export const ARC_SEASONS=[
 {name:'Fresh Bloom',glyph:'✿',color:'#b4eccd',line:'Fresh starts and making space for yourself.'},
 {name:'Golden Hour',glyph:'☀',color:'#f3cf92',line:'Step into the light, one small adventure at a time.'},
 {name:'Monsoon Club',glyph:'☂',color:'#a8d9f6',line:'Make memories, rain or shine.'},
 {name:'Afterglow',glyph:'✦',color:'#e9b8fb',line:'Celebrate the progress that already belongs to you.'}
];
export function arcQuarter(day){const y=Number(day.slice(0,4)),q=Math.floor((Number(day.slice(5,7))-1)/3);return {key:y+'-Q'+(q+1),year:y,quarter:q+1,...ARC_SEASONS[q]}}
export function arcSeasonRecords(rows,day=arcDay()){
 const current=arcQuarter(day),counts=new Map();
 for(const r of arcEntries(rows,day)){const q=arcQuarter(r.day);if(!Number.isFinite(q.year)||!q.glyph)continue;counts.set(q.key,(counts.get(q.key)||0)+1)}
 const records=[...counts.entries()].map(([key,days])=>{const q=Number(key.at(-1)),year=Number(key.slice(0,4));return {key,year,quarter:q,...ARC_SEASONS[q-1],days,earned:days>=7,signature:days>=15}});
 const now=records.find(x=>x.key===current.key)||{...current,days:0,earned:false,signature:false};
 return {current:now,archive:records.filter(x=>x.key!==current.key).sort((a,b)=>b.key.localeCompare(a.key)),earned:records.filter(x=>x.earned).length}
}
export const ARC_CREW_RITUALS=[
 {name:'The little things',glyph:'♡',line:'Collect three good days with your people.'},
 {name:'Crew in motion',glyph:'✷',line:'Show up for your own goals and cheer each other on.'},
 {name:'Better together',glyph:'✦',line:'Every contribution matters, even the smallest one.'},
 {name:'The memories club',glyph:'◇',line:'Build three new pages of your shared story.'}
];
export function arcCrewRitual(week){const i=Math.floor(Date.parse(week+'T00:00:00Z')/604800000);return ARC_CREW_RITUALS[((i%4)+4)%4]||ARC_CREW_RITUALS[0]}
