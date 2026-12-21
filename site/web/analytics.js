import {analyticsDay,analyticsShift,analyticsValidEvent} from './analytics-rules.js';
const KEY='lifearc.analytics.v1';
const read=()=>{try{return JSON.parse(localStorage.getItem(KEY))||{}}catch{return {}}};
const save=v=>{try{localStorage.setItem(KEY,JSON.stringify(v));return true}catch{return false}};
let queue=Promise.resolve(),pending=new Set();
const post=(path,b)=>fetch('/api/analytics/'+path,{method:'POST',credentials:'omit',headers:{'Content-Type':'application/json'},body:JSON.stringify(b),keepalive:true,cache:'no-store'}).then(r=>r.ok).catch(()=>false);
export const analyticsConsent=()=>read().enabled===true;
export function analyticsTrack(event,detail=''){
 let a=read();if(!a.enabled||!a.token||!analyticsValidEvent(event,detail))return;
 if(a.started&&analyticsDay()>=analyticsShift(a.started,90)){a={enabled:true,token:token(),sent:[],started:analyticsDay(),forget:a.token};if(!save(a))return;queue=queue.then(()=>flushForget()).catch(()=>{})}
 const id=[event,detail,event==='visit'||event==='tab_opened'?analyticsDay():'once'].join('|');
 if(a.sent?.includes(id)||pending.has(id))return;pending.add(id);
 queue=queue.then(async()=>{try{
  const v=read();if(!v.enabled||v.token!==a.token)return;
  if(await post('event',{token:v.token,consent:true,event,detail})){
   const latest=read();if(latest.enabled&&latest.token===a.token){const cutoff=new Date(Date.now()-90*86400000).toISOString().slice(0,10);latest.sent=[...new Set([...(latest.sent||[]).filter(x=>x.endsWith('|once')||x.split('|').at(-1)>=cutoff),id])].slice(-600);save(latest)}
  }
 }finally{pending.delete(id)}}).catch(()=>{})
}
function token(){return Array.from(crypto.getRandomValues(new Uint8Array(16)),x=>x.toString(16).padStart(2,'0')).join('')}
export function analyticsSetConsent(enabled){
 const a=read();
 if(enabled){if(a.enabled)return true;const next={enabled:true,token:token(),sent:[],started:analyticsDay(),forget:a.forget||null};if(!save(next))return false;analyticsTrack('visit');return true}
 const forget=a.token||a.forget;save({enabled:false,forget});if(forget)queue=queue.then(()=>flushForget()).catch(()=>{});return true
}
async function flushForget(){const a=read();if(a.forget&&await post('forget',{token:a.forget})){const v=read();if(v.forget===a.forget){delete v.forget;save(v)}}}
export function analyticsVisit(){if(document.visibilityState==='visible'){queue=queue.then(()=>flushForget()).catch(()=>{});analyticsTrack('visit')}}
document.addEventListener('visibilitychange',analyticsVisit);window.addEventListener('online',analyticsVisit);
export async function analyticsIsAdmin(){try{const r=await fetch('/api/analytics/access',{credentials:'same-origin',cache:'no-store'});return r.ok&&(await r.json()).admin===true}catch{return false}}
