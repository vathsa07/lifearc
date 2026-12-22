// Pure device-local focus-session rules. Timer completion is not a logged win.
export const FOCUS_MINUTES=Object.freeze([10,20,30,45,60]);
export const FOCUS_MIN=1,FOCUS_MAX=180;
export const validFocusMinutes=n=>Number.isInteger(n)&&n>=FOCUS_MIN&&n<=FOCUS_MAX;
const validFocusName=name=>typeof name==='string'&&name.length<=60&&!/[\u0000-\u001f\u007f]/.test(name);
export const ACTIONS=Object.freeze({
 move:{focus:'health',icon:'Activity'},
 reset:{focus:'health',icon:'Heart'},
 learn:{focus:'career',icon:'BookOpen'},
 career:{focus:'career',icon:'Target'},
 review:{focus:'money',icon:'Wallet'},
 plan:{focus:'money',icon:'Target'},
 custom:{focus:'mix',icon:'Target'}
});
export function actionChoices(focus,day){
 const allowed=Object.keys(ACTIONS).filter(id=>id!=='custom'&&(focus==='mix'||ACTIONS[id].focus===focus));
 const ids=allowed.length?allowed:Object.keys(ACTIONS).filter(id=>ACTIONS[id].focus==='health');
 const n=Math.abs(Number(day?.replaceAll('-',''))||0)%ids.length;
 return [...[...ids.slice(n),...ids.slice(0,n)].slice(0,2),'custom']
}
const validDay=day=>typeof day==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(day);
export function createFocus(day,action,minutes,now,name=''){
 if(!validDay(day)||!Object.hasOwn(ACTIONS,action)||!validFocusMinutes(minutes)||!Number.isFinite(now)||!validFocusName(name)||(action!=='custom'&&name!==''))throw Error('invalid focus');
 return {day,action,minutes,phase:'running',end:now+minutes*60000,remaining:minutes*60000,...(name.trim()?{name:name.trim()}:{})}
}
export function validFocus(value,day){
 if(!value||!validDay(day)||value.day!==day||!Object.hasOwn(ACTIONS,value.action)||!validFocusMinutes(value.minutes)||(value.name!==undefined&&(!validFocusName(value.name)||value.action!=='custom'))||!['running','paused','ready'].includes(value.phase))return null;
 if(!Number.isFinite(value.end)||!Number.isFinite(value.remaining)||value.remaining<0||value.remaining>value.minutes*60000)return null;
 if(value.phase==='running'&&(value.end<=0||value.remaining===0))return null;
 if(value.phase==='paused'&&(value.remaining===0||value.end!==0))return null;
 if(value.phase==='ready'&&(value.end!==0||value.remaining!==0))return null;
 return {day:value.day,action:value.action,minutes:value.minutes,phase:value.phase,end:value.end,remaining:value.remaining,...(value.name?.trim()?{name:value.name.trim()}:{})}
}
export function remainingFocus(s,now){
 if(!s)return 0;
 return s.phase==='running'?Math.max(0,Math.min(s.remaining,s.end-now)):s.phase==='paused'?s.remaining:0
}
export function syncFocus(value,day,now){
 const s=validFocus(value,day);if(!s)return null;
 return s.phase==='running'&&remainingFocus(s,now)===0?{...s,phase:'ready',end:0,remaining:0}:s
}
export function pauseFocus(s,day,now){
 const v=syncFocus(s,day,now);if(!v||v.phase!=='running')return v;
 return {...v,phase:'paused',end:0,remaining:remainingFocus(v,now)}
}
export function resumeFocus(s,day,now){
 const v=syncFocus(s,day,now);if(!v||v.phase!=='paused')return v;
 return {...v,phase:'running',end:now+v.remaining}
}
export function focusClock(ms){
 const s=Math.max(0,Math.ceil(ms/1000));return String(Math.floor(s/60)).padStart(2,'0')+':'+String(s%60).padStart(2,'0')
}
