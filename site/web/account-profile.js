// The signed-in account profile is authoritative, even when an old local profile exists.
export function accountProfile(local,profile,signedIn){
 if(!signedIn)return {...local};
 if(!profile)return {name:'',avatar:'iris',characterPresentation:'female',consent:false,interests:[]};
 return {...local,name:profile.alias,avatar:profile.fit,characterPresentation:profile.model,era:profile.era,reminder:profile.reminder,consent:true};
}
// Match the existing opaque /api/arc key to the authenticated document. Never store the raw uid here.
export async function accountPageMatches(uid,key){
 if(!uid||typeof key!=='string')return false;
 const bytes=await crypto.subtle.digest('SHA-256',new TextEncoder().encode('LifeArc-2-device|'+uid));
 const expected=Array.from(new Uint8Array(bytes),x=>x.toString(16).padStart(2,'0')).join('').slice(0,32);
 return expected===key;
}
