// A private, self-paced seven-session starter journey. Deliberately independent of XP.
export const GUIDE_STEPS=Object.freeze(['tiny','cue','friction','focus','recover','reflect','repeat']);
export const GUIDE_FOCUSES=Object.freeze(['health','career','money','mix']);
export const GUIDE_CUES=Object.freeze(['brush','breakfast','desk','evening']);
export const GUIDE_BARRIERS=Object.freeze(['start','distracted','overwhelmed','tired']);
export const GUIDE_MINUTES=Object.freeze({start:2,distracted:5,overwhelmed:2,tired:2});
export const STEP_MINUTES=Object.freeze([2,2,2,10,2,2,5]);
const validDate=d=>{
 if(typeof d!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(d))return false;
 const dt=new Date(d+'T00:00:00Z');return Number.isFinite(dt.getTime())&&dt.toISOString().slice(0,10)===d;
};
export const guideDefault=()=>({version:1,focus:null,cue:'breakfast',days:[]});
export function normalizeGuide(value,day){
 if(!validDate(day)||!value||value.version!==1)return guideDefault();
 const focus=GUIDE_FOCUSES.includes(value.focus)?value.focus:null;
 const days=focus&&Array.isArray(value.days)?[...new Set(value.days.filter(d=>validDate(d)&&d<=day))].sort().slice(0,GUIDE_STEPS.length):[];
 return {version:1,focus,cue:GUIDE_CUES.includes(value.cue)?value.cue:'breakfast',days};
}
export function guideView(value,day,preferred='mix'){
 const state=normalizeGuide(value,day),count=state.days.length;
 return {state,focus:state.focus||(GUIDE_FOCUSES.includes(preferred)?preferred:'mix'),count,complete:count===GUIDE_STEPS.length,
  doneToday:state.days.includes(day),step:GUIDE_STEPS[Math.min(count,GUIDE_STEPS.length-1)],minutes:STEP_MINUTES[Math.min(count,GUIDE_STEPS.length-1)]};
}
export function setGuideCue(value,day,cue){
 if(!GUIDE_CUES.includes(cue))throw Error('invalid cue');
 return {...normalizeGuide(value,day),cue};
}
export function completeGuideStep(value,day,preferred){
 if(!validDate(day))throw Error('invalid day');
 const v=guideView(value,day,preferred);
 if(v.complete||v.doneToday)return v.state;
 return {...v.state,focus:v.focus,days:[...v.state.days,day].sort()};
}
