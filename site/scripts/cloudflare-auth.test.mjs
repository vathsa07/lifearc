import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync,readdirSync} from 'node:fs';
import app from '../dist/server/index.js';
import {makeCloudflareWorker,safeReturn} from '../cloudflare/auth.js';
class D1 {
 constructor(){this.db=new DatabaseSync(':memory:');this.db.exec('PRAGMA foreign_keys=ON');for(const f of readdirSync('drizzle').filter(x=>x.endsWith('.sql')).sort())this.db.exec(readFileSync('drizzle/'+f,'utf8'))}
 prepare(q){const db=this.db;return {bind(...a){return {async first(){return db.prepare(q).get(...a)||null},async all(){return {results:db.prepare(q).all(...a)}},async run(){return {meta:db.prepare(q).run(...a)}}}}}}
 async batch(stmts){this.db.exec('BEGIN');try{const out=[];for(const s of stmts)out.push(await s.run());this.db.exec('COMMIT');return out}catch(e){this.db.exec('ROLLBACK');throw e}}
}
const origin='https://lifearc.test',id='test-client',sec='test-secret';
const now=Date.now();
const keys=await crypto.subtle.generateKey({name:'RSASSA-PKCS1-v1_5',modulusLength:2048,publicExponent:new Uint8Array([1,0,1]),hash:'SHA-256'},true,['sign','verify']);
const jwk={...await crypto.subtle.exportKey('jwk',keys.publicKey),kid:'pilot-test',alg:'RS256'};
const b64=v=>Buffer.from(v).toString('base64url');
async function token(c){const base=b64(JSON.stringify({alg:'RS256',kid:jwk.kid}))+'.'+b64(JSON.stringify(c));const signature=await crypto.subtle.sign('RSASSA-PKCS1-v1_5',keys.privateKey,new TextEncoder().encode(base));return base+'.'+b64(signature)}
const cookie=(r,name)=>r.headers.getSetCookie().find(x=>x.startsWith(name+'='))?.split(';')[0];
function harness(capacity=100){
 let time=now,claim=null,exchanges=0;
 const env={DB:new D1(),APP_ORIGIN:origin,GOOGLE_CLIENT_ID:id,GOOGLE_CLIENT_SECRET:sec,PILOT_MAX_USERS:String(capacity),ANALYTICS_ADMIN_EMAIL:'owner@gmail.com'};
 const fetcher=async(url,options)=>{
  if(url.includes('/certs'))return Response.json({keys:[jwk]});
  exchanges++;assert.equal(options.body.get('client_secret'),sec);assert.ok(options.body.get('code_verifier'));assert.equal(options.body.get('redirect_uri'),origin+'/auth/google/callback');
  return Response.json({id_token:await token(claim)});
 };
 const worker=makeCloudflareWorker(app,{fetcher,clock:()=>time});
 const req=(path,{cookie='',body,form,headers={},method=body||form?'POST':'GET'}={})=>worker.fetch(new Request(origin+path,{method,headers:{...(body?{'Content-Type':'application/json',Origin:origin}:form?{'Content-Type':'application/x-www-form-urlencoded',Origin:origin}:{}),...(cookie?{Cookie:cookie}:{}),...headers},body:body?JSON.stringify(body):form?new URLSearchParams(form).toString():undefined}),env);
 async function begin(sub='a',extra={}){
  const start=await req('/auth/google',{form:{adult:'yes',return_to:'/'}});
  assert.equal(start.status,303);
  const location=new URL(start.headers.get('location'));assert.equal(location.origin,'https://accounts.google.com');assert.equal(location.searchParams.get('code_challenge_method'),'S256');
  const state=location.searchParams.get('state');claim={iss:'https://accounts.google.com',sub,email:sub+'@gmail.com',email_verified:true,aud:id,nonce:location.searchParams.get('nonce'),iat:Math.floor(time/1000),exp:Math.floor(time/1000)+300,...extra};
  return {path:'/auth/google/callback?code=test-code&state='+state,opts:{cookie:cookie(start,'__Host-lifearc_oauth')}};
 }
 async function login(sub,extra){const x=await begin(sub,extra),r=await req(x.path,x.opts);return {r,session:cookie(r,'__Host-lifearc_session'),attempt:x}}
 return {req,begin,login,env,advance:ms=>time+=ms,exchanges:()=>exchanges}
}
test('independent login age gate, same-origin requests, and spoofed identity fail closed',async()=>{
 const h=harness(),spoof={'oai-authenticated-user-id':'owner','oai-authenticated-user-email':'owner@gmail.com'};
 assert.equal((await h.req('/')).status,200);assert.match(await (await h.req('/')).text(),/Continue with Google/);
 assert.equal((await h.req('/auth/google',{form:{adult:'no'}})).status,400);
 assert.equal((await h.req('/auth/google',{form:{adult:'yes'},headers:{Origin:'https://evil.test'}})).status,403);
 assert.equal((await h.req('/admin/funnel',{headers:spoof})).status,403);
 assert.equal((await (await h.req('/api/life/money',{headers:spoof})).json()).signedIn,false);
 assert.equal(safeReturn('//evil.test',origin),'/');assert.equal(safeReturn('/\\evil.test',origin),'/');assert.equal(safeReturn('/?crew=abc',origin),'/?crew=abc');
});
test('login and signout form pages preserve same-origin POSTs without exposing cross-origin referrers',async()=>{
 const h=harness();
 for(const path of ['/','/index.html','/auth/google','/auth/signout']){
  const response=await h.req(path);
  assert.equal(response.status,200);
  assert.equal(response.headers.get('Referrer-Policy'),'same-origin',path);
 }
 for(const invalid of ['null','https://evil.test','']){
  const rejected=await h.req('/auth/google',{form:{adult:'yes'},headers:{Origin:invalid}});
  assert.equal(rejected.status,403);
  assert.match(await rejected.text(),/blocked for security/);
 }
 const start=await h.req('/auth/google',{form:{adult:'yes'}});
 assert.equal(start.status,303);
 assert.equal(start.headers.get('Referrer-Policy'),'no-referrer');
 assert.equal(new URL(start.headers.get('location')).origin,'https://accounts.google.com');
 const invalidCallback=await h.req('/auth/google/callback?state=invalid');
 assert.equal(invalidCallback.status,400);
 assert.equal(invalidCallback.headers.get('Referrer-Policy'),'no-referrer');
});

test('welcome page is branded, mobile-friendly, and preserves protected form behavior',async()=>{
 const h=harness();
 const page=await h.req('/'),markup=await page.text();
 assert.match(markup,/<html lang="en" data-theme="dark">/);
 assert.match(markup,/\/styles\/auth\.css/);
 assert.match(markup,/\/adventure-cover\.webp/);
 assert.match(markup,/\/lifearc-mark-192\.png/);
 assert.match(markup,/Do one real thing a day/);
 assert.match(markup,/class="auth-features"/);
 assert.match(markup,/Example week/);
 assert.equal((markup.match(/class="auth-day-logged"/g)||[]).length,3);
 assert.ok((markup.match(/<svg /g)||[]).length>=5);
 assert.match(markup,/<form method="post" action="\/auth\/google"/);
 assert.match(markup,/type="checkbox" name="adult" value="yes" required/);
 assert.match(markup,/class="auth-google-mark"/);
 assert.doesNotMatch(markup,/<script/);
 assert.match(page.headers.get('Content-Security-Policy'),/img-src 'self'/);
 assert.equal(page.headers.get('Referrer-Policy'),'same-origin');
 assert.match(page.headers.get('Cache-Control'),/no-store/);
 for(const [path,mime] of [['/styles/tokens.css','text/css'],['/styles/auth.css','text/css'],['/adventure-cover.webp','image/webp'],['/lifearc-mark-192.png','image/png']]){
  const asset=await h.req(path);
  assert.equal(asset.status,200,path);
  assert.ok(asset.headers.get('Content-Type').startsWith(mime),path);
 }
 const style=await (await h.req('/styles/auth.css')).text();
 assert.match(style,/@media \(min-width: 840px\)/);
 assert.match(style,/@media \(prefers-reduced-motion: reduce\)/);
 assert.doesNotMatch(style,/url\(https?:/);
 const err=await h.req('/auth/google',{form:{adult:'no'}});
 assert.equal(err.status,400);
 assert.match(await err.text(),/Return to LifeArc/);
});

test('signed-out and signed-in LifeArc declare install metadata and correctly sized artwork',async()=>{
 const h=harness();
 const prelogin=await h.req('/');
 const before=await prelogin.text();
 const {session}=await h.login('pwa-test');
 const after=await (await h.req('/',{cookie:session})).text();
 for(const markup of [before,after]){
  assert.match(markup,/rel="manifest" href="(?:\.\/|\/)manifest\.webmanifest"/);
  assert.match(markup,/rel="apple-touch-icon" sizes="180x180" href="\/lifearc-mark-180\.png"/);
  assert.match(markup,/name="apple-mobile-web-app-capable" content="yes"/);
  assert.match(markup,/name="apple-mobile-web-app-title" content="LifeArc"/);
 }
 assert.match(prelogin.headers.get('Content-Security-Policy'),/manifest-src 'self'/);
 const res=await h.req('/manifest.webmanifest'),manifest=await res.json();
 assert.equal(res.status,200);
 assert.equal(manifest.display,'standalone');
 assert.equal(manifest.start_url,'/');
 assert.equal(manifest.scope,'/');
 assert.equal(manifest.id,'/');
 assert.ok(manifest.icons.some(i=>i.sizes==='512x512'&&i.purpose.includes('maskable')));
 for(const size of [180,192,512]){
  const img=await h.req('/lifearc-mark-'+size+'.png');
  assert.equal(img.status,200);
  assert.match(img.headers.get('Content-Type'),/^image\/png/);
  const buf=Buffer.from(await img.arrayBuffer());
  assert.equal(buf.readUInt32BE(16),size);
  assert.equal(buf.readUInt32BE(20),size);
 }
 const appSource=await (await h.req('/app.js')).text(),sw=await (await h.req('/sw.js')).text();
 assert.match(appSource,/class="brandmark brand-logo" src="\/lifearc-mark-192\.png"/);
 for(const size of [180,192,512])assert.ok(sw.includes('lifearc-mark-'+size+'.png'));
});

test('Google callback verifies signature, nonce, audience and email; state is one-time',async()=>{
 const h=harness();
 for(const bad of [{aud:'other'},{nonce:'wrong'},{email_verified:false},{iss:'evil'},{exp:0}]){
  const x=await h.login('a',bad);assert.equal(x.r.status,400);assert.equal(x.session,undefined)
 }
 const attempt=await h.begin('a');assert.equal((await h.req(attempt.path,{cookie:''})).status,400);
 const r=await h.req(attempt.path,attempt.opts);assert.equal(r.status,303);
 assert.match(r.headers.getSetCookie().join(';'),/Secure; HttpOnly; SameSite=Lax/);
 assert.equal((await h.req(attempt.path,attempt.opts)).status,400);
 const session=cookie(r,'__Host-lifearc_session');
 assert.equal((await (await h.req('/api/arc',{cookie:session})).json()).signedIn,true);
 assert.match(await (await h.req('/',{cookie:session})).text(),/lifearc-account/);
});
test('Google identities are isolated, admin protected, sign-out revokes session and cap is enforced',async()=>{
 const h=harness(2);
 const a=(await h.login('owner')).session,b=(await h.login('other')).session;
 assert.ok(a&&b);assert.notEqual(a,b);
 assert.equal((await h.req('/admin/funnel',{cookie:a})).status,200);
 assert.equal((await h.req('/admin/funnel',{cookie:b,headers:{'oai-authenticated-user-email':'owner@gmail.com'}})).status,403);
 const money=await h.req('/api/life/money/transaction-add',{cookie:a,body:{revision:0,type:'expense',amount:'12.50',category:'Food',day:new Date().toISOString().slice(0,10),note:'Private'}});
 assert.equal(money.status,200,await money.clone().text());
 assert.equal((await (await h.req('/api/life/money',{cookie:b})).json()).doc.transactions.length,0);
 assert.equal((await h.login('third')).r.status,403);
 assert.equal((await h.req('/auth/signout',{cookie:a})).status,200);
 assert.equal((await (await h.req('/api/arc',{cookie:a})).json()).signedIn,true);
 assert.equal((await h.req('/auth/signout',{cookie:a,method:'POST',headers:{Origin:'https://evil.test'}})).status,403);
 assert.equal((await h.req('/auth/signout',{cookie:a,method:'POST',headers:{Origin:origin}})).status,200);
 assert.equal((await (await h.req('/api/arc',{cookie:a})).json()).signedIn,false);
 h.advance(31*86400000);assert.equal((await (await h.req('/api/arc',{cookie:b})).json()).signedIn,false);
});
test('deleting a Google pilot account removes all sessions and private finance records',async()=>{
 const h=harness(),a=(await h.login('owner')).session,b=(await h.login('owner')).session;
 const del=await h.req('/api/account/delete',{cookie:a,body:{confirm:'DELETE'}});
 assert.equal(del.status,200,await del.clone().text());assert.equal((await del.json()).deleted,true);
 assert.equal((await (await h.req('/api/arc',{cookie:b})).json()).signedIn,false);
 assert.equal(h.env.DB.db.prepare('SELECT count(*) AS n FROM google_auth_users').get().n,0);
 assert.equal(h.env.DB.db.prepare('SELECT count(*) AS n FROM google_auth_sessions').get().n,0);
});

test('two Google identities have separate account nicknames and document-bound opaque keys',async()=>{
 const {accountPageMatches,accountProfile}=await import('../web/account-profile.js');
 const h=harness(),a=(await h.login('alice')).session,b=(await h.login('bob')).session;
 const profile=(alias,model)=>({alias,model,fit:'iris',era:'main',reminder:''});
 for(const [cookie,alias,model] of [[a,'Alice','male'],[b,'Bob','female']]){
  const response=await h.req('/api/arc/profile',{cookie,body:profile(alias,model)});
  assert.equal(response.status,200,await response.clone().text());
 }
 const [first,second]=await Promise.all([h.req('/api/arc',{cookie:a}).then(x=>x.json()),h.req('/api/arc',{cookie:b}).then(x=>x.json())]);
 const html=await (await h.req('/',{cookie:b})).text(),uid=html.match(/name="lifearc-account" content="([^"]+)"/)?.[1];
 assert.ok(uid);
 assert.equal(await accountPageMatches(uid,second.account),true);
 assert.equal(await accountPageMatches(uid,first.account),false);
 assert.equal(accountProfile({name:'Alice',avatar:'ember',consent:true},second.profile,true).name,'Bob');
 assert.equal(accountProfile({name:'Alice'},second.profile,true).characterPresentation,'female');
 assert.equal(accountProfile({name:'Alice'},null,true).name,'');
 assert.equal(accountProfile({name:'Alice'},null,false).name,'Alice');
});

test('routine tasks sync privately across sessions, never cross accounts, and export/delete with the existing plan',async()=>{
 const h=harness(),a=(await h.login('routine-owner')).session,a2=(await h.login('routine-owner')).session,b=(await h.login('routine-other')).session;
 const initial=await h.req('/api/life/plan',{cookie:a}).then(x=>x.json());
 const added=await h.req('/api/life/plan/routine-add',{cookie:a,body:{revision:initial.revision,name:'Private routine at 6',time:'06:00',schedule:'daily',reminder:true}});
 assert.equal(added.status,200,await added.clone().text());
 const saved=await added.json(),id=saved.doc.routine[0].id;
 assert.equal((await h.req('/api/life/plan',{cookie:b}).then(x=>x.json())).doc.routine.length,0);
 const same=await h.req('/api/life/plan',{cookie:a2}).then(x=>x.json());assert.equal(same.doc.routine[0].name,'Private routine at 6');
 const attack=await h.req('/api/life/plan/routine-check',{cookie:b,body:{revision:0,id,done:true}});assert.equal(attack.status,400);
 const mark=await h.req('/api/life/plan/routine-check',{cookie:a2,body:{revision:saved.revision,id,done:true}});
 assert.equal(mark.status,200,await mark.clone().text());assert.equal((await mark.json()).doc.routine[0].marks.length,1);
 assert.equal((await h.req('/api/life/plan/routine-check',{cookie:a,body:{revision:saved.revision,id,done:false}})).status,409);
 assert.equal((await h.req('/api/account/export',{cookie:a}).then(x=>x.json())).plan.routine[0].id,id);
 assert.equal((await h.req('/api/account/export',{cookie:b}).then(x=>x.json())).plan.routine.length,0);
 assert.equal((await h.req('/api/account/delete',{cookie:a,body:{confirm:'DELETE'}})).status,200);
 assert.equal(h.env.DB.db.prepare('SELECT count(*) AS n FROM life_plans').get().n,0);
});
