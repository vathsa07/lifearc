// Original collection. Points are shared, never spent, and never expire while a squad exists.
export const HOME_ROOMS=[
 {id:'penthouse',name:'The Penthouse',subtitle:'Your crew’s first address',cost:0,icon:'🛋️',x:0,y:0},
 {id:'lounge',name:'After Hours',subtitle:'The listening lounge',cost:3,icon:'🎧',x:100,y:0},
 {id:'gallery',name:'The Archive',subtitle:'A gallery of your era',cost:7,icon:'🖼️',x:0,y:100},
 {id:'rooftop',name:'Cloud Nine',subtitle:'The sky garden',cost:12,icon:'🌆',x:100,y:100}
];
export const HOME_ITEMS=[
 {id:'sofa',name:'Cloud Sofa',cost:0,icon:'🛋️',x:0,y:0},
 {id:'lamp',name:'Halo Lamp',cost:2,icon:'💡',x:50,y:0},
 {id:'plant',name:'Jade Bloom',cost:4,icon:'🌿',x:100,y:0},
 {id:'vinyl',name:'Velvet Vinyl',cost:6,icon:'💿',x:0,y:100},
 {id:'frame',name:'Golden Hour',cost:9,icon:'🖼️',x:50,y:100},
 {id:'daybed',name:'Lunar Daybed',cost:12,icon:'🌙',x:100,y:100}
];
export const HOME_THEMES=[{id:'lilac',name:'Lilac luxe',color:'#a68bdf'},{id:'rose',name:'Rose quartz',color:'#d58ba8'},{id:'jade',name:'Matcha club',color:'#86c6aa'},{id:'noir',name:'Midnight',color:'#7e9bbd'}];
export const HOME_FITS=['iris','ember','jade'];
export const HOME_MODELS=['female','male'];
export const HOME_SLOTS=[0,1,2];
export const homeNext=points=>[...HOME_ROOMS,...HOME_ITEMS].filter(x=>x.cost>points).sort((a,b)=>a.cost-b.cost)[0]||null;
