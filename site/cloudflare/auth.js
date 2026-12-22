// Independent deployment only. Never trust platform headers arriving from the network.
import en from '../web/copy/en.js';
import {icon} from '../web/components/icons.js';
const T=en.googleAuth;
const AUTH='https://accounts.google.com/o/oauth2/v2/auth';
const TOKEN='https://oauth2.googleapis.com/token';
const JWKS='https://www.googleapis.com/oauth2/v3/certs';
const STATE='__Host-lifearc_oauth';
const SESSION='__Host-lifearc_session';
const ATTEMPT_TTL=600;
const SESSION_TTL=30*24*60*60;
const enc=new TextEncoder();
const esc=v=>String(v??'').replace(/[&<>"']/g,x=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[x]);
const base64url=bytes=>btoa(String.fromCharCode(...bytes)).replaceAll('+','-').replaceAll('/','_').replace(/=+$/,'');
const random=()=>base64url(crypto.getRandomValues(new Uint8Array(32)));
const hashBytes=async v=>new Uint8Array(await crypto.subtle.digest('SHA-256',enc.encode(v)));
const digest=async v=>Array.from(await hashBytes(v),v=>v.toString(16).padStart(2,'0')).join('');
const decode=v=>{if(!/^[A-Za-z0-9_-]+$/.test(v))throw Error('encoding');return Uint8Array.from(atob(v.replaceAll('-','+').replaceAll('_','/')+'='.repeat((4-v.length%4)%4)),x=>x.charCodeAt(0))};
const parse=v=>JSON.parse(new TextDecoder().decode(decode(v)));
const stmt=(db,q,...a)=>db.prepare(q).bind(...a);
const one=(db,q,...a)=>stmt(db,q,...a).first();
const run=(db,q,...a)=>stmt(db,q,...a).run();
const changed=r=>Number(r?.meta?.changes||0);
const cookie=(name,value,maxAge)=>name+'='+value+'; Path=/; Secure; HttpOnly; SameSite=Lax; Max-Age='+maxAge;
function getCookie(req,name){
 const matches=(req.headers.get('cookie')||'').split(';').map(x=>x.trim()).filter(x=>x.startsWith(name+'='));
 const value=matches.length===1?matches[0].slice(name.length+1):'';
 return /^[A-Za-z0-9_-]{43}$/.test(value)?value:'';
}
export function safeReturn(value,origin){
 if(typeof value!=='string'||value.length>2048||!value.startsWith('/')||value.startsWith('//')||/[\\\u0000-\u0020\u007f]/.test(value))return '/';
 try{const u=new URL(value,origin);return u.origin===origin&&(u.pathname==='/'||u.pathname==='/admin/funnel')?u.pathname+u.search:'/'}catch{return '/'}
}
function configured(env,url){
 // APP_ORIGIN must be an exact known HTTPS origin, not request-derived.
 try{const u=new URL(env.APP_ORIGIN);if(u.protocol!=='https:'||u.origin!==env.APP_ORIGIN||u.origin!==url.origin)return false}catch{return false}
 return !!(env.DB&&env.GOOGLE_CLIENT_ID&&env.GOOGLE_CLIENT_SECRET);
}
const headers=()=>new Headers({'Cache-Control':'no-store, private','Referrer-Policy':'no-referrer','X-Content-Type-Options':'nosniff','X-Frame-Options':'DENY','Content-Security-Policy':"default-src 'none'; style-src 'self'; img-src 'self'; manifest-src 'self'; form-action 'self' https://accounts.google.com; base-uri 'none'; frame-ancestors 'none'"});
function redirect(location,cookies=[]){
 const h=headers();h.set('Location',location);for(const c of cookies)h.append('Set-Cookie',c);
 return new Response(null,{status:303,headers:h});
}
// The auth pages have a dedicated, small stylesheet and reuse the product's
// existing art, tokens and Lucide icons. No scripts or third-party assets are
// required to render the welcome screen.
const googleMark='<svg class="auth-google-mark" viewBox="0 0 48 48" width="20" height="20" aria-hidden="true" focusable="false"><path fill="#4285F4" d="M43.6 24.5c0-1.4-.1-2.8-.4-4.1H24v7.9h11a9.4 9.4 0 0 1-4.1 6.2v5.1h6.6c3.9-3.6 6.1-8.8 6.1-15.1Z"/><path fill="#34A853" d="M24 44c5.5 0 10.2-1.8 13.5-4.9l-6.6-5.1c-1.8 1.2-4.1 2-6.9 2-5.3 0-9.8-3.6-11.5-8.5H5.7v5.3A20 20 0 0 0 24 44Z"/><path fill="#FBBC05" d="M12.5 27.5a12 12 0 0 1 0-7V15.2H5.7a20 20 0 0 0 0 17.6l6.8-5.3Z"/><path fill="#EA4335" d="M24 12c3 0 5.6 1 7.7 3l5.8-5.8A19.2 19.2 0 0 0 24 4 20 20 0 0 0 5.7 15.2l6.8 5.3C14.2 15.6 18.7 12 24 12Z"/></svg>';
function html(content,status=200,cookies=[],clear=false,{heading=T.title,welcome=false}={}){
 const h=headers();h.set('Content-Type','text/html; charset=utf-8');if(clear){h.set('Clear-Site-Data','"storage"');h.set('Content-Security-Policy',"default-src 'none'; style-src 'self'; img-src 'self'; manifest-src 'self'; script-src 'self'; form-action 'self' https://accounts.google.com; base-uri 'none'; frame-ancestors 'none'")}for(const c of cookies)h.append('Set-Cookie',c);
 return new Response(`<!doctype html><html lang="en" data-theme="dark"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><meta name="theme-color" content="#141619"><title>${esc(T.title)}</title><link rel="manifest" href="/manifest.webmanifest"><link rel="icon" type="image/png" href="/lifearc-mark-192.png"><link rel="apple-touch-icon" sizes="180x180" href="/lifearc-mark-180.png"><meta name="apple-mobile-web-app-capable" content="yes"><meta name="apple-mobile-web-app-title" content="${esc(T.brand)}"><link rel="stylesheet" href="/styles/tokens.css"><link rel="stylesheet" href="/styles/auth.css"></head><body class="auth-page"><main class="auth-layout${welcome?' auth-welcome':''}"><header class="auth-brand"><img src="/lifearc-mark-192.png" width="44" height="44" alt=""><span>${esc(T.brand)}</span></header><figure class="auth-art"><div class="auth-image"><img src="/adventure-cover.webp" width="1152" height="648" alt="" fetchpriority="high" decoding="async"></div>${welcome?weekPreview():''}</figure><section class="auth-content" aria-labelledby="auth-title"><h1 id="auth-title">${esc(heading)}</h1>${content}</section></main>${clear?'<script src="/cloudflare-session.js"></script>':''}</body></html>`,{status,headers:h});
}
// A no-referrer policy on a document containing a POST form causes browsers
// to send Origin: null, including for a same-origin form submission. Keep
// referrers private from other origins while preserving the Origin CSRF check.
function formPage(content,options){
 const response=html(content,200,[],false,options);response.headers.set('Referrer-Policy','same-origin');return response;
}
const failed=(message=T.failed,status=400,cookies=[])=>html('<p class="auth-support" role="alert">'+esc(message)+'</p><a class="auth-button auth-secondary" href="/">'+esc(T.back)+'</a>',status,cookies,false,{heading:T.errorTitle});
const expired=()=>cookie(STATE,'',0);
const sessionExpired=()=>cookie(SESSION,'',0);
function weekPreview(){
 const days=T.exampleDays.map((day,i)=>'<li'+(i<3?' class="auth-day-logged"':'')+'><span>'+esc(day)+'</span><span class="auth-day-cell">'+(i<3?icon('Check'):'')+'</span></li>').join('');
 return '<figcaption class="auth-week"><div class="auth-week-title"><span>'+esc(T.exampleWeek)+'</span><strong>'+esc(T.exampleWins)+'</strong></div><ol class="auth-week-days" aria-hidden="true">'+days+'</ol></figcaption>';
}
function startPage(path){
 const features=[['Check',T.wins],['UserRound',T.character],['Users',T.crew]].map(([name,label])=>'<li><span class="auth-feature-icon">'+icon(name)+'</span><span>'+esc(label)+'</span></li>').join('');
 return formPage(`<p class="auth-intro">${esc(T.intro)}</p><ul class="auth-features">${features}</ul><form method="post" action="/auth/google" class="auth-form"><input type="hidden" name="return_to" value="${esc(path)}"><label class="auth-age"><input type="checkbox" name="adult" value="yes" required><span>${esc(T.adult)}</span></label><button type="submit" class="auth-button auth-google">${googleMark}<span>${esc(T.signIn)}</span></button></form><p class="auth-privacy">${icon('ShieldCheck')}<span>${esc(T.privacy)}</span></p>`,{heading:T.headline,welcome:true});
}
let cache={keys:[],expires:0};
async function googleKeys(fetcher,now,refresh=false){
 if(!refresh&&cache.expires>now)return cache.keys;
 const r=await fetcher(JWKS,{headers:{Accept:'application/json'},signal:AbortSignal.timeout(8000)});
 if(!r.ok)throw Error('keys');
 const value=await r.json();
 if(!Array.isArray(value.keys))throw Error('keys');
 const seconds=Math.max(60,Math.min(3600,Number(r.headers.get('cache-control')?.match(/max-age=(\d+)/)?.[1]||300)));
 cache={keys:value.keys,expires:now+seconds*1000};return cache.keys;
}
export async function verifyGoogleIdToken(idToken,{clientId,nonce,now=Date.now(),fetcher=fetch}){
 if(typeof idToken!=='string'||idToken.length>16384)throw Error('token');
 const p=idToken.split('.');if(p.length!==3)throw Error('token');
 const h=parse(p[0]),c=parse(p[1]);
 if(h.alg!=='RS256'||typeof h.kid!=='string'||h.kid.length>160)throw Error('algorithm');
 let key=(await googleKeys(fetcher,now)).find(k=>k.kid===h.kid&&k.kty==='RSA'&&(!k.alg||k.alg==='RS256'));
 if(!key)key=(await googleKeys(fetcher,now,true)).find(k=>k.kid===h.kid&&k.kty==='RSA'&&(!k.alg||k.alg==='RS256'));
 if(!key)throw Error('key');
 const rsa=await crypto.subtle.importKey('jwk',key,{name:'RSASSA-PKCS1-v1_5',hash:'SHA-256'},false,['verify']);
 if(!await crypto.subtle.verify('RSASSA-PKCS1-v1_5',rsa,decode(p[2]),enc.encode(p[0]+'.'+p[1])))throw Error('signature');
 const sec=Math.floor(now/1000);
 if(!['accounts.google.com','https://accounts.google.com'].includes(c.iss)||c.aud!==clientId||(c.azp&&c.azp!==clientId)||c.nonce!==nonce||typeof c.exp!=='number'||c.exp<=sec||typeof c.iat!=='number'||c.iat>sec+60||c.iat<sec-600)throw Error('claims');
 if(typeof c.sub!=='string'||!/^[A-Za-z0-9_-]{1,255}$/.test(c.sub)||c.email_verified!==true||typeof c.email!=='string'||c.email.length>254||!/^[!-~]+$/.test(c.email)||!/^[^@]+@[^@]+$/.test(c.email))throw Error('identity');
 // Never use email as an account key. Google subject is the stable identifier.
 return {uid:'google:'+await digest(c.sub),email:c.email.toLowerCase()};
}
async function session(req,db,now){
 const token=getCookie(req,SESSION);if(!token||!db)return null;
 return one(db,'SELECT u.uid,u.email FROM google_auth_sessions s JOIN google_auth_users u ON u.uid=s.uid WHERE s.token_hash=? AND s.expires>?',await digest(token),now);
}
async function start(req,env,url,now){
 if(req.method==='GET')return startPage(safeReturn(url.searchParams.get('return_to'),url.origin));
 if(req.method!=='POST'||req.headers.get('Origin')!==url.origin)return failed(T.formOriginFailed,403);
 if(!req.headers.get('Content-Type')?.startsWith('application/x-www-form-urlencoded'))return failed(T.failed,415);
 // Bound the form body even when no Content-Length is supplied.
 const reader=req.body?.getReader();if(!reader)return failed();
 let formText='',size=0;const dec=new TextDecoder();
 while(true){const item=await reader.read();if(item.done)break;size+=item.value.length;if(size>4096){await reader.cancel();return failed(T.failed,413)}formText+=dec.decode(item.value,{stream:true})}
 const form=new URLSearchParams(formText+dec.decode());if(form.get('adult')!=='yes')return failed(T.ageRequired,400);
 const state=random(),nonce=random(),verifier=random(),path=safeReturn(form.get('return_to'),url.origin);
 await env.DB.batch([stmt(env.DB,'DELETE FROM google_auth_attempts WHERE expires<=?',now),stmt(env.DB,'INSERT INTO google_auth_attempts(state_hash,nonce,pkce_verifier,return_path,expires) VALUES(?,?,?,?,?)',await digest(state),nonce,verifier,path,now+ATTEMPT_TTL*1000)]);
 const q=new URLSearchParams({client_id:env.GOOGLE_CLIENT_ID,redirect_uri:env.APP_ORIGIN+'/auth/google/callback',response_type:'code',scope:'openid email',state,nonce,code_challenge:base64url(await hashBytes(verifier)),code_challenge_method:'S256',access_type:'online',prompt:'select_account'});
 return redirect(AUTH+'?'+q,[cookie(STATE,state,ATTEMPT_TTL)]);
}
async function callback(req,env,url,now,fetcher){
 if(req.method!=='GET')return failed(T.failed,405);
 const state=getCookie(req,STATE),received=url.searchParams.get('state'),code=url.searchParams.get('code');
 if(!state||state!==received)return failed(T.failed,400,[expired()]);
 const attempt=await one(env.DB,'SELECT nonce,pkce_verifier,return_path,expires FROM google_auth_attempts WHERE state_hash=?',await digest(state));
 const consumed=await run(env.DB,'DELETE FROM google_auth_attempts WHERE state_hash=?',await digest(state));
 if(!attempt||!changed(consumed)||attempt.expires<=now||!code||code.length>4096||url.searchParams.has('error'))return failed(T.failed,400,[expired()]);
 try{
  const tokens=await fetcher(TOKEN,{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded','Accept':'application/json'},body:new URLSearchParams({client_id:env.GOOGLE_CLIENT_ID,client_secret:env.GOOGLE_CLIENT_SECRET,code,code_verifier:attempt.pkce_verifier,grant_type:'authorization_code',redirect_uri:env.APP_ORIGIN+'/auth/google/callback'}),signal:AbortSignal.timeout(15000)});
  if(!tokens.ok)throw Error('exchange');
  const result=await tokens.json(),user=await verifyGoogleIdToken(result.id_token,{clientId:env.GOOGLE_CLIENT_ID,nonce:attempt.nonce,now,fetcher});
  const capacity=Math.max(1,Math.min(1000,Number(env.PILOT_MAX_USERS)||100));
  // The INSERT limit is checked in D1, avoiding automatic account creation beyond the pilot cap.
  await run(env.DB,'INSERT OR IGNORE INTO google_auth_users(uid,email,adult_confirmed_at,created,updated) SELECT ?,?,?,?,? WHERE (SELECT count(*) FROM google_auth_users)<?',user.uid,user.email,now,now,now,capacity);
  const existing=await one(env.DB,'SELECT uid FROM google_auth_users WHERE uid=?',user.uid);
  if(!existing)return failed(T.full,403,[expired()]);
  const token=random(),prev=getCookie(req,SESSION);
  const steps=[stmt(env.DB,'DELETE FROM google_auth_sessions WHERE expires<=?',now),stmt(env.DB,'UPDATE google_auth_users SET email=?,updated=? WHERE uid=?',user.email,now,user.uid)];
  if(prev)steps.push(stmt(env.DB,'DELETE FROM google_auth_sessions WHERE token_hash=?',await digest(prev)));
  steps.push(stmt(env.DB,'INSERT INTO google_auth_sessions(token_hash,uid,expires,created) VALUES(?,?,?,?)',await digest(token),user.uid,now+SESSION_TTL*1000,now));
  await env.DB.batch(steps);
  return redirect(safeReturn(attempt.return_path,url.origin),[expired(),cookie(SESSION,token,SESSION_TTL)]);
 }catch{return failed(T.failed,400,[expired()])}
}
async function signOut(req,env,url){
 if(req.method==='GET')return formPage('<p class="auth-support">'+esc(T.signOutHelp)+'</p><form method="post" action="/auth/signout" class="auth-form"><button class="auth-button auth-primary" type="submit">'+esc(T.signOut)+'</button></form><a class="auth-button auth-secondary" href="/">'+esc(T.back)+'</a>',{heading:T.signOut});
 if(req.method!=='POST'||req.headers.get('Origin')!==url.origin)return failed(T.formOriginFailed,403);
 const token=getCookie(req,SESSION);if(token)await run(env.DB,'DELETE FROM google_auth_sessions WHERE token_hash=?',await digest(token));
 return html('<p class="auth-support">'+esc(T.signOutHelp)+'</p><a class="auth-button auth-primary" href="/">'+esc(T.back)+'</a>',200,[sessionExpired(),expired()],true,{heading:T.signedOut});
}
export function makeCloudflareWorker(app,{fetcher=fetch,clock=Date.now}={}){
 return {async fetch(req,env){
  const url=new URL(req.url),now=clock();
  try{
   // Fail closed on the legacy identity header boundary, even for requests without sessions.
   const h=new Headers(req.headers);h.delete('oai-authenticated-user-id');h.delete('oai-authenticated-user-email');
   if(url.pathname==='/signin-with-chatgpt')return redirect('/auth/google?return_to='+encodeURIComponent(safeReturn(url.searchParams.get('return_to'),url.origin)));
   if(url.pathname.startsWith('/auth/')){
    if(!configured(env,url))return failed(T.unavailable,503);
    if(url.pathname==='/auth/google')return await start(req,env,url,now);
    if(url.pathname==='/auth/google/callback')return await callback(req,env,url,now,fetcher);
    if(url.pathname==='/auth/signout')return await signOut(req,env,url);
    return failed(T.failed,404);
   }
   let user=null;
   if(configured(env,url)&&(url.pathname==='/'||url.pathname==='/index.html'||url.pathname.startsWith('/api/')||url.pathname==='/admin/funnel'||url.pathname==='/analytics-admin.html'))user=await session(req,env.DB,now);
   if((url.pathname==='/'||url.pathname==='/index.html')&&!user){
    if(!configured(env,url))return failed(T.unavailable,503);
    return startPage(safeReturn(url.pathname==='/'?url.pathname+url.search:'/',url.origin));
   }
   if(user){h.set('oai-authenticated-user-id',user.uid);h.set('oai-authenticated-user-email',user.email)}
   // Email-based admin grants are restricted to verified Gmail addresses in this pilot.
   const bindings={...env};
   for(const key of ['PROGRESS_MODERATOR_EMAIL','ANALYTICS_ADMIN_EMAIL'])if(!/^[^@\s]+@gmail\.com$/i.test(bindings[key]||''))bindings[key]='';
   const result=await app.fetch(new Request(req,{headers:h}),bindings);
   if(user&&(url.pathname==='/'||url.pathname==='/index.html')&&req.method==='GET'&&result.ok){
    const rh=new Headers(result.headers);rh.set('Cache-Control','no-store, private');
    const page=(await result.text()).replace('<head>','<head><meta name="lifearc-account" content="'+esc(user.uid)+'"><script src="/cloudflare-session.js"></script>');
    return new Response(page,{status:result.status,headers:rh});
   }
   if(user&&req.method==='POST'&&url.pathname==='/api/account/delete'&&result.ok){
    const body=await result.clone().json();
    if(body.deleted===true){
     // Core deletion has finished. Revoke every independent session and remove the stored email.
     await env.DB.batch([stmt(env.DB,'DELETE FROM google_auth_sessions WHERE uid=?',user.uid),stmt(env.DB,'DELETE FROM google_auth_users WHERE uid=?',user.uid)]);
     const rh=new Headers(result.headers);rh.append('Set-Cookie',sessionExpired());
     return new Response(result.body,{status:result.status,headers:rh});
    }
   }
   return result;
  }catch{return url.pathname.startsWith('/api/')?new Response(JSON.stringify({error:T.unavailable}),{status:503,headers:{'Content-Type':'application/json','Cache-Control':'no-store'}}):failed(T.unavailable,503)}
 }};
}
