// Device preference only; no profile or authentication changes.
const KEY='lifearc.appearance.v1';
const choices=['dark','light','system'];
export function validAppearance(value){return choices.includes(value)?value:'dark'}
export function resolveAppearance(value,systemDark){const v=validAppearance(value);return v==='system'?(systemDark?'dark':'light'):v}
let preference='dark';
try{preference=validAppearance(localStorage.getItem(KEY))}catch{}
export const getAppearance=()=>preference;
function apply(){
 if(typeof document==='undefined')return;
 const systemDark=typeof matchMedia==='function'&&matchMedia('(prefers-color-scheme: dark)').matches;
 const effective=resolveAppearance(preference,systemDark);
 document.documentElement.dataset.theme=effective;
 document.querySelector('meta[name="theme-color"]')?.setAttribute('content',effective==='dark'?'#141619':'#f4f5f7');
}
export function setAppearance(value){
 if(!choices.includes(value))return false;
 preference=value;
 try{localStorage.setItem(KEY,value)}catch{}
 apply();return true
}
if(typeof document!=='undefined'){
 apply();
 if(typeof matchMedia==='function')matchMedia('(prefers-color-scheme: dark)').addEventListener?.('change',apply);
}
