import test from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createServer } from './server.mjs';
import { DatabaseSync } from 'node:sqlite';
import { ALL, daily, stats } from './engine.js';

const PASSWORD = 'test-only-12345';
// Small real baseline JPEG data, generated offline from solid colours (not user data).
const JPEG_FIXTURES = [
  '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',
];
const proof = (i=0) => ({imageBase64:JPEG_FIXTURES[i]});

const indiaDay = () => {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit', day: '2-digit'
  }).formatToParts(new Date());
  const value = key => parts.find(part => part.type === key).value;
  return [value('year'), value('month'), value('day')].join('-');
};

async function startServer(dbPath = ':memory:'){
  const server = createServer({dbPath, secureCookie:false});
  server.listen(0, '127.0.0.1');
  await once(server,'listening');
  const url = 'http://127.0.0.1:' + server.address().port;
  const close = async () => {
    if (!server.listening) return;
    const closed = once(server,'close');
    server.close();
    await closed;
  };
  return { server, url, close };
}

async function withServer(fn){
  const runtime = await startServer();
  try { await fn(runtime); } finally { await runtime.close(); }
}

function client(url){
  let cookie = '';
  return {
    get cookie(){ return cookie; },
    async request(path, {method = 'GET', body, headers = {}, auth=true, keepCookie=true} = {}){
      const reqHeaders = {...headers};
      if (auth && cookie) reqHeaders.cookie = cookie;
      if (body !== undefined) reqHeaders['content-type'] ??= 'application/json';
      const response = await fetch(url + path, {
        method,
        headers: reqHeaders,
        body: body === undefined ? undefined : (typeof body === 'string' ? body : JSON.stringify(body)),
        redirect:'manual',
        signal:AbortSignal.timeout(3000)
      });
      const setCookie = response.headers.get('set-cookie');
      if (setCookie && keepCookie) cookie = setCookie.split(';',1)[0];
      const text = await response.text();
      const data = response.headers.get('content-type')?.includes('application/json') && text ? JSON.parse(text) : text;
      return {status: response.status, data, headers: response.headers, setCookie};
    },
    post(path, body = {}, extras){ return this.request(path,{method:'POST',body,...extras}); }
  };
}

const account = (name, email = name.toLowerCase()+'@test.invalid', overrides={}) => ({
  name,email,password:PASSWORD,adult:true,avatar:'ember',...overrides
});

async function register(c,name,overrides={}){
  const request = account(name, undefined, overrides);
  const response = await c.post('/api/auth/register',request);
  assert.equal(response.status,201,JSON.stringify(response.data));
  assert.equal(response.data.user.name,name);
  assert.ok(response.data.user.id);
  assert.equal(response.data.serverDay,indiaDay());
  assert.ok(c.cookie.startsWith('lifearc_session='));
  return response;
}

function assertNoSecret(data, ...secrets){
  const encoded = JSON.stringify(data);
  for (const secret of secrets.filter(Boolean)) assert.ok(!encoded.includes(secret),'Response leaks secret');
  assert.doesNotMatch(encoded, /"(?:password|password_hash|session_token|session_hash|salt|passwordHash)"\s*:/i);
}

test('health, app assets, and authentication guards', async ()=>{
  await withServer(async ({url})=>{
    const anon = client(url);
    const health = await anon.request('/api/health');
    assert.equal(health.status,200);
    assert.equal(health.data.ok,true);
    const root = await anon.request('/');
    assert.equal(root.status,200);
    assert.match(root.data,/LifeArc/);
    assert.equal((await anon.request('/engine.js')).status,200);
    assert.equal((await anon.request('/api/me')).status,401);
    assert.equal((await anon.request('/api/guild')).status,401);
    assert.equal((await anon.post('/api/progress/action',{action:'complete',id:'read'})).status,401);
    assert.notEqual((await anon.request('/server.mjs')).status,200);
    assert.notEqual((await anon.request('/server-db.mjs')).status,200);
  });
});

test('registration, email uniqueness, password validation and session confidentiality',async()=>{
  await withServer(async ({url})=>{
    const c = client(url);
    const short = await c.post('/api/auth/register',account('Short',undefined,{password:'bad'}));
    assert.equal(short.status,400);
    const minor = await c.post('/api/auth/register',account('Minor',undefined,{adult:false}));
    assert.equal(minor.status,400);
    const response = await register(c,'Asha');
    assert.match(response.setCookie,/HttpOnly/i);
    assert.match(response.setCookie,/SameSite=(?:Lax|Strict)/i);
    assert.match(response.headers.get('cache-control')||'',/no-store/i);
    assertNoSecret(response.data,PASSWORD,c.cookie.split('=')[1]);
    const me = await c.request('/api/me');
    assert.equal(me.status,200);
    assert.equal(me.data.user.id,response.data.user.id);
    assertNoSecret(me.data,PASSWORD,c.cookie.split('=')[1]);
    const duplicate = await client(url).post('/api/auth/register',account('Duplicate','ASHA@TEST.INVALID'));
    assert.equal(duplicate.status,409);
    const badLogin = await client(url).post('/api/auth/login',{email:'asha@test.invalid',password:'wrong-password'});
    assert.equal(badLogin.status,401);
    const loggedIn = client(url);
    const login = await loggedIn.post('/api/auth/login',{email:'ASHA@TEST.INVALID',password:PASSWORD});
    assert.equal(login.status,200);
    assert.equal(login.data.user.id,response.data.user.id);
    assert.notEqual(loggedIn.cookie,c.cookie);
    const signedOut = await loggedIn.post('/api/auth/logout');
    assert.equal(signedOut.status,200);
    assert.equal((await loggedIn.request('/api/me')).status,401);
    assert.equal((await c.request('/api/me')).status,200,'Logging out one session must not affect another');
  });
});

test('cross-origin writes and non-JSON auth mutations fail without changing account',async()=>{
  await withServer(async ({url})=>{
    const c=client(url); const registered=await register(c,'Mira');
    const q=daily(registered.data.state,registered.data.serverDay)[0];
    const malicious={action:'complete',id:q.id,duration:0,proof:proof(0)};
    const cross=await c.post('/api/progress/action',malicious,{headers:{origin:'https://attacker.invalid'}});
    assert.equal(cross.status,403);
    const form=await c.request('/api/progress/action',{method:'POST',body:'action=complete&id='+q.id,headers:{'content-type':'application/x-www-form-urlencoded'}});
    assert.ok(form.status>=400);
    const me=await c.request('/api/me');
    assert.equal(me.data.state.completions.length,0);
    const oversized=await c.post('/api/progress/action',{action:'profile',name:'x'.repeat(500000)});
    assert.equal(oversized.status,413);
    const malformed=await c.post('/api/progress/action','{broken',{headers:{'content-type':'application/json'}});
    assert.ok(malformed.status>=400);
    assert.equal((await c.request('/api/me')).status,200);
  });
});

test('server-calculated XP, server day and atomic duplicate completion with account isolation',async()=>{
  await withServer(async ({url})=>{
    const a=client(url), b=client(url);
    const ar=await register(a,'Arun');
    const br=await register(b,'Bina');
    assert.notEqual(ar.data.user.id,br.data.user.id);
    const key=ar.data.serverDay; const q=daily(ar.data.state,key)[0];
    const invalid=await a.post('/api/progress/action',{action:'complete',id:'not-a-real-quest',duration:0,proof:proof(0)});
    assert.ok(invalid.status>=400);
    const fake={action:'complete',id:q.id,duration:25,day:'1900-01-01',xp:999999,userId:br.data.user.id,state:{completions:[{xp:999999}]},method:'verified',proof:proof(0)};
    const first=await a.post('/api/progress/action',fake);
    if (first.status === 200){
      const saved=first.data.state.completions.find(item=>item.id===q.id);
      assert.equal(saved.xp,q.xp);
      assert.equal(saved.day,key);
      assert.equal(saved.proof.status,'submitted-unverified');
      assert.notEqual(saved.method,'verified');
    } else {
      assert.ok(first.status>=400);
      const normal=await a.post('/api/progress/action',{action:'complete',id:q.id,duration:25,proof:proof(0)});
      assert.equal(normal.status,200,JSON.stringify(normal.data));
    }
    const duplicate=await a.post('/api/progress/action',{action:'complete',id:q.id,duration:25,proof:proof(0)});
    assert.equal(duplicate.status,409);
    let me=await a.request('/api/me');
    const second=daily(me.data.state,key).find(quest=>quest.id!==q.id);
    assert.equal((await a.post('/api/progress/action',{action:'complete',id:second.id,duration:15,proof:proof(0)})).status,409,'Same uploaded image must not award XP twice');
    const duplicates=await Promise.all([0,1].map(()=>a.post('/api/progress/action',{action:'complete',id:second.id,duration:15,proof:proof(1)})));
    assert.deepEqual(duplicates.map(x=>x.status).sort((x,y)=>x-y),[200,409]);
    me=await a.request('/api/me');
    assert.equal(me.data.state.completions.length,2);
    assert.equal(stats(me.data.state,key).xp,q.xp+second.xp);
    assert.equal(stats(me.data.state,key).days,1);
    assert.equal(me.data.state.completions.filter(item=>item.proof?.status==='submitted-unverified').length,2);
    assertNoSecret(me.data,...JPEG_FIXTURES);
    const other=await b.request('/api/me');
    assert.equal(other.data.state.completions.length,0);
    assert.equal(other.data.user.id,br.data.user.id);
    assert.equal(me.data.serverDay,indiaDay());
  });
});

test('daily quest eligibility, side quest reveal and reset preserve legitimate identity',async()=>{
  await withServer(async ({url})=>{
    const c=client(url); const r=await register(c,'Tara');
    const key=r.data.serverDay;
    const q=daily(r.data.state,key)[0];
    const unavailable=ALL.find(quest=>!quest.id.startsWith('side-')&&!daily(r.data.state,key).some(x=>x.id===quest.id));
    assert.ok(unavailable);
    assert.ok((await c.post('/api/progress/action',{action:'complete',id:unavailable.id,duration:1,proof:proof(0)})).status>=400);
    const skip=await c.post('/api/progress/action',{action:'skip',id:q.id});
    assert.equal(skip.status,200);
    assert.ok(!daily(skip.data.state,key).some(x=>x.id===q.id));
    assert.ok((await c.post('/api/progress/action',{action:'complete',id:q.id,duration:1,proof:proof(0)})).status>=400);
    const restore=await c.post('/api/progress/action',{action:'restore'});
    assert.equal(restore.status,200);
    assert.ok(daily(restore.data.state,key).some(x=>x.id===q.id));
    const sideAttempt=await c.post('/api/progress/action',{action:'complete',id:'side-song',duration:1,proof:proof(0)});
    assert.ok(sideAttempt.status>=400);
    const revealed=await c.post('/api/progress/action',{action:'reveal'});
    assert.equal(revealed.status,200);
    const side=revealed.data.state.revealed[key];
    assert.ok(side?.startsWith('side-'));
    const done=await c.post('/api/progress/action',{action:'complete',id:side,duration:1,proof:proof(0)});
    assert.equal(done.status,200);
    assert.equal((await c.post('/api/progress/action',{action:'complete',id:side,duration:1,proof:proof(0)})).status,409);
    const reset=await c.post('/api/progress/action',{action:'reset'});
    assert.equal(reset.status,200);
    assert.equal(reset.data.state.completions.length,0);
    assert.equal(reset.data.state.profile.name,'Tara');
    assert.equal((await c.request('/api/me')).data.user.id,r.data.user.id);
  });
});

test('private guild membership, invite join, shared text-only feed and author-only delete',async()=>{
  await withServer(async ({url})=>{
    const a=client(url),b=client(url), outsider=client(url);
    const owner=await register(a,'Ira'); const friend=await register(b,'Dev'); await register(outsider,'Riya');
    assert.equal((await a.request('/api/guild')).data.guild,null);
    assert.equal((await a.request('/api/guild/no-such-route')).status,404);
    const created=await a.post('/api/guild/create',{name:'The Kind Crew',goal:'One safe step each day'});
    assert.equal(created.status,200,JSON.stringify(created.data));
    const id=created.data.guild.id, code=created.data.guild.inviteCode;
    assert.ok(id&&code);
    assert.equal(created.data.guild.members.length,1);
    const stranger=await outsider.request('/api/guild');
    assert.equal(stranger.data.guild,null);
    assert.equal((await outsider.post('/api/guild/post',{text:'should not enter'})).status,403);
    assert.ok((await outsider.post('/api/guild/join',{code:'BADCODEINVALID'})).status>=400);
    const joined=await b.post('/api/guild/join',{code});
    assert.equal(joined.status,200,JSON.stringify(joined.data));
    assert.equal(joined.data.guild.id,id);
    assert.equal(joined.data.guild.members.length,2);
    assert.deepEqual(new Set(joined.data.guild.members.map(m=>m.id)),new Set([owner.data.user.id,friend.data.user.id]));
    assertNoSecret(joined.data,PASSWORD);
    const post=await b.post('/api/guild/post',{text:'I read a page today.',authorId:owner.data.user.id});
    assert.equal(post.status,200);
    const entry=post.data.guild.feed[0];
    assert.equal(entry.text,'I read a page today.');
    assert.equal(entry.authorId,friend.data.user.id);
    assert.equal(entry.authorName,'Dev');
    assert.equal((await a.request('/api/guild')).data.guild.feed[0].id,entry.id);
    assert.equal((await outsider.request('/api/guild')).data.guild,null);
    assert.equal((await a.post('/api/guild/deletepost',{id:entry.id})).status,403);
    const deletion=await b.post('/api/guild/deletepost',{id:entry.id});
    assert.equal(deletion.status,200);
    assert.equal(deletion.data.guild.feed.length,0);
    assert.equal((await b.post('/api/guild/post',{text:'x'.repeat(1000)})).status,400);
    assert.equal((await b.post('/api/guild/post',{text:'   '})).status,400);
    const leave=await b.post('/api/guild/leave');
    assert.equal(leave.status,200);
    assert.equal(leave.data.guild,null);
    assert.equal((await a.request('/api/guild')).data.guild.members.length,1);
    assert.equal((await b.post('/api/guild/post',{text:'post after leaving'})).status,403);
  });
});

test('guild membership is bounded to eight accounts',async()=>{
  await withServer(async ({url})=>{
    const owner=client(url); await register(owner,'Owner');
    const created=await owner.post('/api/guild/create',{name:'Eight friends',goal:'Practice kindness'});
    assert.equal(created.status,200);
    const code=created.data.guild.inviteCode;
    for(let i=1;i<=7;i++){
      const c=client(url); await register(c,'Member'+i);
      const joined=await c.post('/api/guild/join',{code});
      assert.equal(joined.status,200,JSON.stringify(joined.data));
      assert.equal(joined.data.guild.members.length,i+1);
    }
    const extra=client(url); await register(extra,'Extra');
    assert.equal((await extra.post('/api/guild/join',{code})).status,409);
    assert.equal((await extra.request('/api/guild')).data.guild,null);
    assert.equal((await owner.request('/api/guild')).data.guild.members.length,8);
  });
});

test('SQLite state persists across restart and account deletion revokes access',async()=>{
  const dir=await mkdtemp(join(tmpdir(),'lifearc-qa-'));
  let runtime;
  try {
    const dbPath=join(dir,'test.sqlite');
    runtime=await startServer(dbPath);
    const c=client(runtime.url); const r=await register(c,'Nila');
    const d=r.data.serverDay; const q=daily(r.data.state,d)[0];
    assert.equal((await c.post('/api/progress/action',{action:'complete',id:q.id,duration:1,proof:proof(0)})).status,200);
    await runtime.close();
    runtime=await startServer(dbPath);
    const second=client(runtime.url);
    const login=await second.post('/api/auth/login',{email:'nila@test.invalid',password:PASSWORD});
    assert.equal(login.status,200);
    assert.equal(login.data.user.id,r.data.user.id);
    assert.equal(login.data.state.completions[0].xp,q.xp);
    assert.equal(login.data.state.completions[0].proof.status,'submitted-unverified');
    { const db=new DatabaseSync(dbPath,{readOnly:true}); try{assert.equal(db.prepare('SELECT count(*) AS n FROM proofs WHERE user_id=?').get(r.data.user.id).n,1);}finally{db.close();} }
    assert.equal((await second.post('/api/progress/action',{action:'delete-account',password:'wrong-password'})).status,403);
    assert.equal((await second.request('/api/me')).status,200);
    const deleteAccount=await second.post('/api/progress/action',{action:'delete-account',password:PASSWORD});
    assert.equal(deleteAccount.status,200);
    assert.equal(deleteAccount.data.ok,true);
    assert.equal((await second.request('/api/me')).status,401);
    assert.equal((await client(runtime.url).post('/api/auth/login',{email:'nila@test.invalid',password:PASSWORD})).status,401);
    { const db=new DatabaseSync(dbPath,{readOnly:true}); try{assert.equal(db.prepare('SELECT count(*) AS n FROM proofs WHERE user_id=?').get(r.data.user.id).n,0);}finally{db.close();} }
  } finally {
    if(runtime) await runtime.close();
    await rm(dir,{recursive:true,force:true});
  }
});

test('proof is mandatory, private, bounded, and removed on reset',async()=>{
  const dir=await mkdtemp(join(tmpdir(),'lifearc-proof-qa-'));
  let runtime;
  try{
    const dbPath=join(dir,'proofs.sqlite');
    runtime=await startServer(dbPath);
    const a=client(runtime.url),b=client(runtime.url);
    const ar=await register(a,'ProofA');
    const br=await register(b,'ProofB');
    const key=ar.data.serverDay;
    const q=daily(ar.data.state,key)[0];
    const complete=(evidence)=>a.post('/api/progress/action',{action:'complete',id:q.id,duration:3,...(evidence===undefined?{}:{proof:evidence})});
    assert.equal((await complete()).status,400,'No image, no XP');
    assert.equal((await complete({imageBase64:'%%%'})).status,400);
    assert.equal((await complete({imageBase64:Buffer.from('not a photo').toString('base64')})).status,400);
    assert.equal((await complete({imageBase64:Buffer.from([0xff,0xd8,0xff,0xd9]).toString('base64')})).status,400);
    const truncated=Buffer.from(JPEG_FIXTURES[2],'base64').subarray(0,-2);
    assert.equal((await complete({imageBase64:truncated.toString('base64')})).status,400);
    assert.equal((await complete({imageBase64:Buffer.alloc(301*1024).toString('base64')})).status,413);
    const before=await a.request('/api/me');
    assert.equal(before.data.state.completions.length,0);
    assert.equal(stats(before.data.state,key).xp,0);
    const awarded=await complete(proof(2));
    assert.equal(awarded.status,200,JSON.stringify(awarded.data));
    const recorded=awarded.data.state.completions[0];
    assert.equal(recorded.xp,q.xp);
    assert.equal(recorded.proof.status,'submitted-unverified');
    assert.ok(recorded.proof.proofId);
    assertNoSecret(awarded.data,JPEG_FIXTURES[2]);
    assertNoSecret((await a.request('/api/me')).data,JPEG_FIXTURES[2]);
    assert.equal((await b.request('/api/me')).data.state.completions.length,0);
    const created=await a.post('/api/guild/create',{name:'Proof Friends',goal:'Private progress'});
    assert.equal(created.status,200);
    const joined=await b.post('/api/guild/join',{code:created.data.guild.inviteCode});
    assert.equal(joined.status,200);
    assert.equal(joined.data.guild.feed.length,0,'Completing with evidence must not create a public guild post');
    assertNoSecret(joined.data,JPEG_FIXTURES[2],recorded.proof.proofId);
    assert.equal((await b.request('/api/proofs/'+recorded.proof.proofId)).status,404);
    { const db=new DatabaseSync(dbPath,{readOnly:true}); try{
      assert.equal(db.prepare('SELECT count(*) AS n FROM proofs WHERE user_id=?').get(ar.data.user.id).n,1);
      assert.equal(db.prepare('SELECT count(*) AS n FROM proofs WHERE user_id=?').get(br.data.user.id).n,0);
    }finally{db.close();} }
    assert.equal((await a.post('/api/progress/action',{action:'reset'})).status,200);
    const resetState=await a.request('/api/me');
    assert.equal(resetState.data.state.completions.length,0);
    { const db=new DatabaseSync(dbPath,{readOnly:true});try{
      assert.equal(db.prepare('SELECT count(*) AS n FROM proofs WHERE user_id=?').get(ar.data.user.id).n,0);
    }finally{db.close();} }
  }finally{
    if(runtime)await runtime.close();
    await rm(dir,{recursive:true,force:true});
  }
});
