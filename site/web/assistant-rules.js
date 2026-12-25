// Local command parser. No language model or external service sees typed updates.
// The parser proposes drafts only; never treats free text as a saved transaction.
const clean=s=>String(s??'').trim().replace(/\s+/g,' ');
const cap=(s,n)=>clean(s).slice(0,n);
const expenses=[['Food',/\b(food|lunch|dinner|breakfast|coffee|snacks?|groceries|restaurant)\b/i],['Transport',/\b(transport|bus|metro|cab|fuel|petrol|auto|train)\b/i],['Shopping',/\b(shopping|clothes|shoes)\b/i],['Bills',/\b(bills?|rent|electricity|internet)\b/i],['Health',/\b(health|gym|medicine|doctor)\b/i],['Entertainment',/\b(movie|cinema|entertainment|concert)\b/i],['Education',/\b(course|education|books?|tuition)\b/i],['Family',/\b(family)\b/i]];
const incomes=[['Salary',/\b(salary|paycheck|payday)\b/i],['Freelance',/\b(freelance|freelancing)\b/i],['Gift',/\b(gift)\b/i],['Other',/\b(investment|dividend|interest)\b/i]];
const areas=[['health',/\b(gym|workout|walk|run|exercise|sleep|water|meditat|yoga|health|fitness)\b/i],['career',/\b(study|learn|course|read|code|coding|job|career|work|interview)\b/i],['money',/\b(save|saving|spend|budget|money|finance)\b/i],['relationships',/\b(friend|family|partner|relationship|call|parents)\b/i]];
function amountOf(text){
 if(/(?:\d\s*(?:k|lakh|lac|crore|thousand|million)\b|[-−]\s*\d)/i.test(text))return '';
 const matches=[...text.matchAll(/(?:₹\s*|rs\.?\s*)?(\d[\d,]*(?:\.\d{1,2})?)(?:\s*(?:rupees?|inr))?/gi)];
 if(matches.length!==1)return '';
 const raw=matches[0][1];
 if(raw.includes(',')&&!/^\d{1,3}(?:,\d{2})*,\d{3}(?:\.\d{1,2})?$|^\d{1,3}(?:,\d{3})+(?:\.\d{1,2})?$/.test(raw))return '';
 if(/\d+\.\d{3,}\b/.test(text))return '';
 const n=raw.replaceAll(',','');
 return /^\d{1,9}(?:\.\d{1,2})?$/.test(n)&&Number(n)>0?n:'';
}
const categoryOf=(text,defs)=>defs.find(x=>x[1].test(text))?.[0]||'';
// Exact, unique names only. A partial match must be picked explicitly in the form.
export function assistantMatch(items,name){
 const normal=s=>clean(s).toLocaleLowerCase('en-IN').replace(/[.!?]+$/,'');
 const matches=items.filter(item=>normal(item.name)===normal(name)&&normal(name));
 return matches.length===1?matches[0].id:'';
}
function timeOf(text){
 const m=text.match(/\b(?:at|for)\s+(\d{1,2})(?::(\d{2}))?\s*(a\.?\s*m\.?|p\.?\s*m\.?)?(?=\s|[,.!?]|$)/i);
 if(!m)return '';
 let h=Number(m[1]),min=Number(m[2]||0);const mer=m[3]?.toLowerCase()[0];
 if(min>59||h>23||(mer&&(h<1||h>12))||(!mer&&!m[2])||(!mer&&h>0&&h<13))return '';
 if(mer)h=h%12+(mer==='p'?12:0);
 return String(h).padStart(2,'0')+':'+String(min).padStart(2,'0');
}
const end=s=>clean(s).replace(/[.!?]+$/,'').trim();
function routineDraft(text){
 const schedule=/\bweekdays?\b/i.test(text)?'weekdays':/\bweekends?\b/i.test(text)?'weekends':/\b(every day|daily|each day)\b/i.test(text)?'daily':/\b(today|tomorrow|once)\b/i.test(text)||/^remind\b/i.test(text)?'once':'daily';
 const name=end(text.replace(/^(?:remind me(?:\s+to)?|(?:add|create|schedule|set)\s+(?:a\s+)?(?:new\s+)?(?:routine(?:\s+task)?|reminder)(?:\s+to)?)[\s:]+/i,'').replace(/\s+\b(?:at|for)\s+\d{1,2}(?::\d{2})?\s*(?:a\.?\s*m\.?|p\.?\s*m\.?)?/i,' ').replace(/\b(?:every day|each day|daily|every weekday|weekdays?|every weekend|weekends?|today|tomorrow|once)\b/gi,' '));
 return {type:'routine-add',name:cap(name,80),time:timeOf(text),schedule,dayOffset:/\btomorrow\b/i.test(text)?1:0,reminder:true};
}
export function parseAssistant(value){
 const text=clean(value);if(!text||text.length>420)return null;
 const command=end(text.replace(/^please\s+/i,'')),t=command.toLowerCase();
 // Questions, destructive actions and multiple mutations go to chat/manual tools.
 if(/^(?:how|why|what|when|where|can i|should i|could i|do i|don't|do not|never)\b/.test(t)||/\b(?:delete|remove|erase|reset|cancel|undo)\b/.test(t)||/\b(?:and then|and (?:add|create|log|set|remind|start|mark|complete|update)|also (?:add|create|log|set|remind|start|mark|complete|update))\b/.test(t))return null;
 if(/^(?:open|show|view|go to)\b/.test(t)){
  if(/\b(routine|my day|reminders?)\b/.test(t))return {type:'routine'};
  if(/\bhabits?\b/.test(t))return {type:'habits'};
  if(/\bgoals?\b/.test(t))return {type:'goals'};
  if(/\b(money|budget|expenses?|spending|income)\b/.test(t))return {type:'money'};
 }
 if(/^(?:set|change|update|adjust|create)\b.*\bbudget\b/.test(t)){
  if(/\b(last|next|previous)\s+month\b/.test(t))return {type:'money'};
  return {type:'budget',amount:amountOf(command)};
 }
 const check=command.match(/^(?:mark|complete|check off|finish)\s+(?:my\s+|the\s+)?(habit|routine(?: task)?|goal step)\s*[: ]\s*(.+?)(?:\s+(?:as\s+)?(?:done|complete|completed|finished))?$/i);
 if(check)return {type:check[1].toLowerCase()==='habit'?'habit-check':check[1].toLowerCase()==='goal step'?'goal-step':'routine-check',name:cap(check[2],100)};
 if(/^(?:remind me\b|(?:add|create|schedule|set)\s+(?:a\s+)?(?:new\s+)?(?:routine(?: task)?|reminder)\b)/.test(t))return routineDraft(command);
 if(/^(?:start|set|open|create)\b.*\b(?:focus(?: timer| session)?|timer)\b|^focus\b/.test(t)){
  const duration=[...t.matchAll(/\b(\d{1,3})[\s-]*(?:minutes?|mins?)\b/g)];
  const minutes=duration.length===1&&+duration[0][1]>=1&&+duration[0][1]<=180?+duration[0][1]:null;
  const name=end(clean(command.replace(/\b(?:for\s+)?\d{1,3}[\s-]*(?:minutes?|mins?)\b/i,'')).replace(/^(?:(?:start|set|open|create)\s+(?:a\s+)?(?:focus(?: timer| session)?|timer)|focus)\b/i,'').replace(/^\s*(?:on|for|to)\s+/i,''));
  return {type:'focus',minutes,name:cap(name,80)};
 }
 if(/\b(?:did not|didn't|not spent|not paid|will spend|will pay|would spend)\b/.test(t))return null;
 if(/^(?:edit|change|update|correct)\b.*\b(?:expense|income|transaction|entry)\b/.test(t))return {type:'money'};
 if(/\b(spent|expense|paid|payment|bought|debit)\b/.test(t))return {type:'expense',amount:amountOf(text),category:categoryOf(text,expenses),note:cap(text,80),...(/\byesterday\b/.test(t)?{dayOffset:-1}:{})};
 if(/\b(received|earned|income|salary|credited)\b/.test(t))return {type:'income',amount:amountOf(text),category:categoryOf(text,incomes),note:cap(text,80),...(/\byesterday\b/.test(t)?{dayOffset:-1}:{})};
 if(/\b(goal|objective)\b/.test(t)&&/\b(add|create|set|start|new|want)\b/.test(t)){
  const deadline=t.match(/\b(?:in (\d{1,3}) days?|by (today|tomorrow))$/);
  const name=cap(command.replace(/^(?:add|create|set|start|new)\s+(?:a\s+)?(?:new\s+)?(?:goal\s*(?:to|:)?\s*)?/i,'').replace(/\s+(?:in \d{1,3} days?|by (?:today|tomorrow))$/i,''),80);
  return {type:'goal',name,category:categoryOf(name,areas),...(deadline?{dayOffset:deadline[1]?Number(deadline[1]):deadline[2]==='tomorrow'?1:0}:{})};
 }
 if(/\b(habit|every day|daily|weekly)\b/.test(t)&&/\b(add|create|start|want|new)\b/.test(t)){
  const target=t.match(/\b([1-7])\s+(?:times?|days?)\s+(?:a|per|each)\s+week\b/);
  const name=cap(command.replace(/^(?:add|create|start|new)\s+(?:a\s+)?(?:new\s+)?(?:habit\s*(?:to|of|:)?\s*)?/i,'').replace(/\s+(?:(?:[1-7])\s+(?:times?|days?)\s+(?:a|per|each)\s+week|every day|daily|weekly)\s*$/i,''),55);
  return {type:'habit',name,category:categoryOf(name,areas),frequency:target||/\bweekly\b/i.test(t)?'weekly':'daily',...(target?{target:Number(target[1])}:{})};
 }
 if(/\b(mood|feel|feeling|check.?in|today was|i am|i'm)\b/.test(t)){
  const moods=[['great',/\b(great|amazing|excellent|fantastic)\b/],['good',/\b(good|happy|positive)\b/],['okay',/\b(okay|ok|fine|neutral)\b/],['low',/\b(low|sad|tired|down)\b/],['rough',/\b(rough|terrible|awful|overwhelmed)\b/]];
  const candidates=moods.filter(([,re])=>re.test(t));
  const mood=candidates.length===1&&!/\b(not|never|but)\b/.test(t)?candidates[0][0]:'';
  return {type:'checkin',mood,progress:/\b(rested|needed rest|taking a rest)\b/.test(t)?'rest':/\b(made progress|completed|finished|achieved)\b/.test(t)?'win':'',note:cap(text,180)};
 }
 if(/\b(win|log today|photo|proof)\b/.test(t))return {type:'win'};
 if(/\b(habit|habits)\b/.test(t))return {type:'habits'};
 if(/\b(goal|goals)\b/.test(t))return {type:'goals'};
 if(/\b(budget|money|spending)\b/.test(t))return {type:'money'};
 if(/\b(routine|reminder|my day)\b/.test(t))return {type:'routine'};
 return null;
}
export const assistantFeature=type=>({expense:'money',income:'money',money:'money',budget:'money',habit:'habits',habits:'habits','habit-check':'habits',goal:'goals',goals:'goals','goal-step':'goals',checkin:'mood',routine:'routine','routine-add':'routine','routine-check':'routine'})[type]||null;
