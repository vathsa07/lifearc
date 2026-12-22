import {t as tr} from './copy/index.js';
import {FOCUS_CHOICES,FLAG_DEFS,experienceFlags,preferredTool,focusTools,retiredFeatures} from './experience-rules.js';
import {analyticsTrack} from './analytics.js';
const KEY="lifearc.experience.v1";
const read=()=>{try{return JSON.parse(localStorage.getItem(KEY))||null}catch{return null}};
const persist=p=>{try{localStorage.setItem(KEY,JSON.stringify(p));return true}catch{return false}};
let prefs=read(),earned=0;
export function initExperience(existing){if(!prefs&&existing){prefs={legacy:true,focus:'mix',unlocked:FLAG_DEFS.map(x=>x[0]),seenAccount:false};persist(prefs)}}
export function resetExperience(){prefs=null;earned=0;try{localStorage.removeItem(KEY)}catch{}}
export function experienceFocus(){return prefs?.focus||'health'}
export const experiencePreferred=()=>preferredTool(experienceFocus());
export function chooseFocus(focus,{newUser=false}={}){
 if(!FOCUS_CHOICES.some(x=>x[0]===focus))return false;
 if(newUser||!prefs){prefs={focus,legacy:false,unlocked:[],seenAccount:false}}
 else prefs={...prefs,focus};
 persist(prefs);return true
}
export function markExistingAccount(hasHistory){
 if(!prefs||prefs.seenAccount)return;
 prefs={...prefs,seenAccount:true,...(hasHistory?{legacy:true,unlocked:FLAG_DEFS.map(x=>x[0])}:{})};persist(prefs)
}
export function updateExperience(days){
 earned=Math.max(0,Number(days)||0);if(!prefs)return;
 const next=experienceFlags(prefs,earned),prev=new Set(prefs.unlocked||[]);
 if(!prefs.legacy)for(const f of next)if(!prev.has(f))analyticsTrack('flag_unlocked',f);
 if(next.some(f=>!prev.has(f))){prefs={...prefs,unlocked:[...prev,...next.filter(f=>!prev.has(f))]};persist(prefs)}
}
export const featureEarned=f=>experienceFlags(prefs,earned).includes(f);
export const featureEnabled=f=>!retiredFeatures.has(f)&&featureEarned(f);
export const featureList=()=>FLAG_DEFS.filter(([id])=>!retiredFeatures.has(id)).map(([id,name,days])=>({id,name,days,enabled:featureEnabled(id)}));
export function enablePrivateTool(id){if(!['habits','goals','money','mood'].includes(id)||!prefs)return false;if(!featureEnabled(id))analyticsTrack('flag_unlocked',id);prefs={...prefs,unlocked:[...new Set([...(prefs.unlocked||[]),id])]};persist(prefs);return true}
// Existing users can restore access on a different browser without altering any earned state.
export function restoreExtras(){if(!prefs)return; prefs={...prefs,legacy:true,unlocked:FLAG_DEFS.map(x=>x[0])};persist(prefs)}
export function focusField(value='health'){return ("<fieldset class=\"step-focus\"><legend>"+tr("onboarding.what_are_you_focusing_on")+"</legend><div>")+FOCUS_CHOICES.map(([id,name,desc])=>'<label><input type="radio" name="focus" value="'+id+'" '+(value===id?'checked':'')+' required><span><strong>'+name+'</strong><small>'+desc+'</small></span></label>').join('')+'</div></fieldset>'}
export const focusLabel=()=>FOCUS_CHOICES.find(x=>x[0]===experienceFocus())?.[1]||tr("onboarding.health");
export function applyFeatures(root=document){
 for(const el of root.querySelectorAll('[data-feature]')){el.hidden=!featureEnabled(el.dataset.feature)}
}
