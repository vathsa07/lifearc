export const COMMUNITY_GROUPS=[
 {id:'health',name:'Feel good club',icon:'♥',desc:'Movement, rest and everyday care'},
 {id:'career',name:'Career glow-up',icon:'↗',desc:'Learn, build and celebrate small wins'},
 {id:'relationships',name:'Good energy',icon:'♡',desc:'Connection, kindness and boundaries'},
 {id:'money',name:'Money mindful',icon:'₹',desc:'Reflect on habits, never share amounts'}
];
export const COMMUNITY_CHALLENGES=[
 {id:'move',name:'Move a little',icon:'♥',desc:'Move in a way that suits you each day. Rest is okay.'},
 {id:'spend',name:'Mindful money week',icon:'₹',desc:'Reflect before optional purchases. Essential spending is always okay.'},
 {id:'focus',name:'20-minute focus',icon:'↗',desc:'Take one focused session on something meaningful.'},
 {id:'connect',name:'Reach out',icon:'♡',desc:'Make one kind connection, in person or online.'}
];
export const COMMUNITY_CHEERS=['You’ve got this!','Proud of you ✦','One day at a time','Showing up matters','Take it at your pace'];
export const COMMUNITY_REACTIONS=['❤️','🙌','✨','🔥','💜'];
export const COMMUNITY_REASONS=['harassment','spam','unsafe','privacy','other'];
export const communityHandle=h=>typeof h==='string'&&/^[a-z][a-z0-9_]{2,19}$/.test(h)&&!/\d{6}/.test(h);
