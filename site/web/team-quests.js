// Pure server-side rules for the next multiplayer iteration. Not yet wired into API.
export const TEAM_CAPS=Object.freeze({squad:4,clan:50});
export const STANDARD_QUESTS=Object.freeze([
{id:'read-page',icon:'📖',title:'Book club challenge',description:'Read for 25 minutes and share one non-sensitive idea with willing teammates.',mins:25},
{id:'creative-five',icon:'🎨',title:'Creative showdown',description:'Make a tiny illustration, song or fictional story. Share only your own work if you want.',mins:30},
{id:'kind-note',icon:'💬',title:'Friendship check-in',description:'Have a conversation or write a kind note to someone who welcomes it.',mins:20},
{id:'move-gently',icon:'🚶',title:'Photo walk challenge',description:'Enjoy a comfortable walk or adapted activity and find three interesting colours. Avoid photos of other people.',mins:25},
{id:'learn-one',icon:'💡',title:'Skill swap',description:'Learn a useful skill from a tutorial or a willing teammate, then practise it.',mins:35},
{id:'puzzle-team',icon:'🧩',title:'Puzzle party',description:'Solve a safe puzzle alone or with willing teammates. Compare solutions for fun.',mins:30},
{id:'mini-build',icon:'💻',title:'Mini build challenge',description:'Create a small working prototype, sketch or project in a focused session.',mins:45},
{id:'game-night',icon:'🎲',title:'Friendly game',description:'Play a board game, cards or a solo puzzle. Keep it friendly and optional.',mins:30},
].map(Object.freeze));
export const HIDDEN_QUESTS=Object.freeze([
{id:'share-song',icon:'🎵',title:'Secret karaoke',description:'Practise two songs for yourself or a willing teammate.',mins:25},
{id:'small-game',icon:'🏸',title:'Mystery game break',description:'Try a safe sport or game with a willing friend, or solo.',mins:30},
{id:'small-kindness',icon:'🤝',title:'Kindness mission',description:'Do something thoughtful without filming anyone.',mins:20},
{id:'treasure-hunt',icon:'🔎',title:'Treasure hunt',description:'Find five interesting colours or textures in a safe familiar place. No private photos.',mins:25},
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

