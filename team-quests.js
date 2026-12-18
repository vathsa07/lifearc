// Pure server-side rules for the next multiplayer iteration. Not yet wired into API.
export const TEAM_CAPS=Object.freeze({squad:4,clan:50});
export const STANDARD_QUESTS=Object.freeze([
{id:'read-page',title:'One page forward',description:'Read one page of your choice.'},
{id:'creative-five',title:'Creative spark',description:'Spend five minutes singing, sketching, or another creative activity.'},
{id:'kind-note',title:'Connection',description:'Send a kind message to someone you already know. Never share private conversations.'},
{id:'move-gently',title:'Move your way',description:'Choose a short comfortable walk, stretch, adapted movement or rest alternative.'},
{id:'learn-one',title:'Curiosity',description:'Learn one new fact or skill, in a format that suits you.'}
].map(Object.freeze));
export const HIDDEN_QUESTS=Object.freeze([
{id:'share-song',title:'Sound of life',description:'Enjoy or practise a song of your choice.'},
{id:'small-game',title:'Play break',description:'Try a short safe game, indoors or outdoors, with a willing friend or solo.'},
{id:'small-kindness',title:'Kindness',description:'Do a small kind act without recording other people.'}
].map(Object.freeze));
const dayFormat=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Kolkata',year:'numeric',month:'2-digit',day:'2-digit'});
export function weekKey(at=new Date()){
  const p=Object.fromEntries(dayFormat.formatToParts(at).map(v=>[v.type,v.value]));
  const d=new Date(Date.UTC(+p.year,+p.month-1,+p.day));
  d.setUTCDate(d.getUTCDate()-((d.getUTCDay()+6)%7));
  return d.toISOString().slice(0,10);
}
function hash(str){let h=2166136261;for(const c of str){h=Math.imul(h^c.charCodeAt(0),16777619);}return h>>>0;}
export function weeklyAssignment(teamId, at=new Date()){
  if(typeof teamId!=='string'||!teamId)throw new TypeError('Team ID required');
  const week=weekKey(at), seed=teamId+':'+week;
  const ordered=[...STANDARD_QUESTS].sort((a,b)=>hash(seed+':'+a.id)-hash(seed+':'+b.id)||a.id.localeCompare(b.id));
  return {week,quests:ordered.slice(0,3),hiddenQuest:HIDDEN_QUESTS[hash(seed+':hidden')%HIDDEN_QUESTS.length]};
}
export function canJoin(type,memberCount){
  return Object.hasOwn(TEAM_CAPS,type)&&Number.isInteger(memberCount)&&memberCount>=0&&memberCount<TEAM_CAPS[type];
}
// The server supplies membership and approved evidence counts, never client claims.
export function publicWeeklyAssignment(assignment, approvedQuestIds=[]){
  const approved=new Set(approvedQuestIds.filter(id=>assignment.quests.some(q=>q.id===id)));
  return {week:assignment.week,quests:assignment.quests,hiddenQuest:approved.size>=2?assignment.hiddenQuest:null,hiddenUnlocked:approved.size>=2};
}
export function clanProgress(approvedMemberIds, currentMemberIds, target=10){
  if(!Number.isInteger(target)||target<1||target>TEAM_CAPS.clan)throw new RangeError('Invalid clan target');
  const current=new Set(currentMemberIds);
  const count=new Set(approvedMemberIds.filter(id=>current.has(id))).size;
  return {count,target,complete:count>=target};
}
