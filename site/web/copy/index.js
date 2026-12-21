import en from './en.js';

let messages=en;
let language='en';
const get=(catalog,key)=>key.split('.').reduce((value,part)=>value?.[part],catalog);
export function t(key,params={}){
 const value=get(messages,key)??get(en,key);
 if(typeof value!=='string')throw new Error('Unknown copy key: '+key);
 return value.replace(/\{([A-Za-z0-9_]+)\}/g,(match,name)=>Object.hasOwn(params,name)?String(params[name]):match);
}
export async function setLanguage(locale='en'){
 const candidate=String(locale).toLowerCase();
 if(!/^[a-z]{2}$/.test(candidate))return language;
 try{messages=candidate==='en'?en:(await import('./'+candidate+'.js')).default;language=candidate}catch{messages=en;language='en'}
 if(typeof document!=='undefined')document.documentElement.lang=language;
 return language;
}
export const getLanguage=()=>language;

// Shared rule catalogs and server messages retain their original identifiers/values.
export function catalogText(value){
 if(typeof value!=='string')return value;
 const localized=messages.catalog;
 return Object.hasOwn(localized||{},value)?localized[value]:Object.hasOwn(en.catalog,value)?en.catalog[value]:value;
}
export function errorText(message){
 if(!message)return message;
 const localized=messages.serverErrors;
 return Object.hasOwn(localized||{},message)?localized[message]:Object.hasOwn(en.serverErrors||{},message)?en.serverErrors[message]:message;
}

// Load the optional language before dependent modules initialize their label constants.
// English remains the default. A missing locale falls back to English.
if(typeof document!=='undefined'&&typeof location!=='undefined'){
 const requested=new URLSearchParams(location.search).get('lang')||document.documentElement.lang||'en';
 if(requested!=='en')await setLanguage(requested);
}
