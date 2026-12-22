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
 const n=matches[0][1].replaceAll(',','');
 return /^\d{1,9}(?:\.\d{1,2})?$/.test(n)&&Number(n)>0?n:'';
}
const categoryOf=(text,defs)=>defs.find(x=>x[1].test(text))?.[0]||'';
export function parseAssistant(value){
 const text=clean(value);if(!text||text.length>420)return null;
 const t=text.toLowerCase();
 if(/\b(spent|expense|paid|payment|bought|debit)\b/.test(t))return {type:'expense',amount:amountOf(text),category:categoryOf(text,expenses),note:cap(text,80)};
 if(/\b(received|earned|income|salary|credited)\b/.test(t))return {type:'income',amount:amountOf(text),category:categoryOf(text,incomes),note:cap(text,80)};
 if(/\b(habit|every day|daily|weekly)\b/.test(t)&&/\b(add|create|start|want|new)\b/.test(t)){
  const name=cap(text.replace(/^(?:please\s+)?(?:add|create|start|new)\s+(?:a\s+)?(?:new\s+)?(?:habit\s*(?:to|of|:)?\s*)?/i,'').replace(/\s+(every day|daily|weekly)\s*$/i,''),55);
  return {type:'habit',name,category:categoryOf(text,areas),frequency:/\bweekly\b/i.test(t)?'weekly':'daily'};
 }
 if(/\b(goal|objective)\b/.test(t)&&/\b(add|create|set|start|new|want)\b/.test(t)){
  const name=cap(text.replace(/^(?:please\s+)?(?:add|create|set|start|new)\s+(?:a\s+)?(?:new\s+)?(?:goal\s*(?:to|:)?\s*)?/i,''),80);
  return {type:'goal',name,category:categoryOf(text,areas)};
 }
 if(/\b(mood|feel|feeling|check.?in|today was|i am|i'm)\b/.test(t)){
  const moods=[['great',/\b(great|amazing|excellent|fantastic)\b/],['good',/\b(good|happy|positive)\b/],['okay',/\b(okay|ok|fine|neutral)\b/],['low',/\b(low|sad|tired|down)\b/],['rough',/\b(rough|terrible|awful|overwhelmed)\b/]];
  // Ambiguous or negated moods require the user to choose in the review form.
  const candidates=moods.filter(([,re])=>re.test(t));
  const mood=candidates.length===1&&!/\b(not|never|but)\b/.test(t)?candidates[0][0]:'';
  return {type:'checkin',mood,progress:/\b(rested|needed rest|taking a rest)\b/.test(t)?'rest':/\b(made progress|completed|finished|achieved)\b/.test(t)?'win':'',note:cap(text,180)};
 }
 if(/\b(win|log today|photo|proof)\b/.test(t))return {type:'win'};
 if(/\b(habit|habits)\b/.test(t))return {type:'habits'};
 if(/\b(goal|goals)\b/.test(t))return {type:'goals'};
 if(/\b(budget|money|spending)\b/.test(t))return {type:'money'};
 return null;
}
export const assistantFeature=type=>({expense:'money',income:'money',money:'money',habit:'habits',habits:'habits',goal:'goals',goals:'goals',checkin:'mood'})[type]||null;
