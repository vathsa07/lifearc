import { createServer as createHttpServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { join, resolve } from 'node:path';
import { QUESTS, ALL, daily, done, complete, reveal } from './engine.js';
import { openDb, publicUser, getUserState, byEmail, byId, initialState, matchesPassword, createUser, writeState, startSession, getSessionUser, stopSession, deleteUser, AVATARS, insertProof, removeProofs, compactWal, cleanupExpiredProofs } from './server-db.mjs';
import { initGuild, handleGuild } from './guild-api.mjs';
import {parseProof,ProofError} from './server-proof.mjs';

const ROOT = fileURLToPath(new URL('./',import.meta.url));
const CONTENT = {
  '/':'index.html','/index.html':'index.html','/app.js':'app.js','/engine.js':'engine.js',
  '/styles.css':'styles.css','/world-map.css':'world-map.css','/world-map.js':'world-map.js','/sw.js':'sw.js','/manifest.webmanifest':'manifest.webmanifest',
  '/icon.png':'icon.png','/icon-512.png':'icon-512.png',
};
const MIME = {
  '.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8',
  '.css':'text/css; charset=utf-8','.webmanifest':'application/manifest+json; charset=utf-8',
  '.png':'image/png',
};
const COOKIE='lifearc_session';
const SERVER_TZ='Asia/Kolkata';
const DAY_FORMAT=new Intl.DateTimeFormat('en-CA',{timeZone:SERVER_TZ, year:'numeric',month:'2-digit',day:'2-digit'});
export function indiaDay() {
  const parts=Object.fromEntries(DAY_FORMAT.formatToParts(new Date()).map(x=>[x.type,x.value]));
  return `${parts.year}-${parts.month}-${parts.day}`;
}
class HttpError extends Error {
  constructor(status,message) {super(message); this.status=status;}
}
const fail=(status,message)=>{throw new HttpError(status,message)};
const avatarValid=avatar=>typeof avatar==='string'&&AVATARS.includes(avatar);
const validPassword=p=>typeof p==='string'&&p.length>=10&&Buffer.byteLength(p,'utf8')<=128;
const inputPassword=p=>typeof p==='string'&&p.length>0&&Buffer.byteLength(p,'utf8')<=128;
const validName=n=>typeof n==='string'&&n.trim().length>0&&n.trim().length<=25&&!/[\x00-\x1F\x7F]/.test(n);
const validEmail=e=>typeof e==='string'&&e.length<=254&&/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e);
const normalizeEmail=e=>e.trim().toLowerCase();
const validReminder=r=>r===''||(typeof r==='string'&&/^([01]\d|2[0-3]):[0-5]\d$/.test(r));

function securityHeaders(res) {
  res.setHeader('X-Content-Type-Options','nosniff');
  res.setHeader('X-Frame-Options','DENY');
  res.setHeader('Referrer-Policy','no-referrer');
  res.setHeader('Permissions-Policy','geolocation=(self), microphone=(), camera=()');
  // The UI uses CSS style attributes and object URLs for the private evidence preview.
  res.setHeader('Content-Security-Policy', "default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' blob: data:; connect-src 'self'; worker-src 'self'; manifest-src 'self'; form-action 'self'; base-uri 'none'; frame-src https://www.openstreetmap.org; frame-ancestors 'none'");
}
function json(res,status,payload) {
  if(res.writableEnded) return;
  res.statusCode=status;
  res.setHeader('Content-Type','application/json; charset=utf-8');
  res.setHeader('Cache-Control','no-store, private');
  res.end(JSON.stringify(payload));
}
function tokenFrom(req) {
  const value=(req.headers.cookie||'').split(';').map(v=>v.trim()).find(v=>v.startsWith(COOKIE+'='));
  return value?.slice(COOKIE.length+1)||'';
}
function sessionCookie(res,token,secure) {
  const age=token?7*24*60*60:0;
  res.setHeader('Set-Cookie',`${COOKIE}=${token}; HttpOnly; Path=/; SameSite=Strict; Max-Age=${age}${secure?'; Secure':''}`);
}
function csrfCheck(req,allowedOrigin) {
  if(req.headers['sec-fetch-site']==='cross-site') fail(403,'Cross-origin requests are blocked.');
  const origin=req.headers.origin;
  // Reject any browser Origin that differs from configured deployment origin, or
  // the direct HTTP Host. Do not trust arbitrary X-Forwarded-* headers.
  if(origin) {
    const expected=allowedOrigin || `${req.socket.encrypted?'https':'http'}://${req.headers.host}`;
    if(origin!==expected) fail(403,'Cross-origin requests are blocked.');
  }
  if((req.headers['content-type']||'').split(';')[0].trim().toLowerCase()!=='application/json') {
    fail(415,'Send a JSON request.');
  }
}
async function readBody(req,max=12*1024) {
  const chunks=[]; let size=0,settled=false;
  if(Number(req.headers['content-length'])>max) {req.resume();fail(413,'Request is too large.');}
  // Cap buffered bytes, reject immediately, then allow the stream to drain.
  const payload=await new Promise((resolve,reject)=>{
    req.on('data',chunk=>{
      if(settled) return;
      size+=chunk.length;
      if(size>max) {settled=true;chunks.length=0;reject(new HttpError(413,'Request is too large.'));return;}
      chunks.push(chunk);
    });
    req.on('end',()=>{
      if(!settled){settled=true;resolve(Buffer.concat(chunks).toString('utf8'));}
    });
    req.on('error',()=>{
      if(!settled){settled=true;reject(new HttpError(400,'Unable to read request.'));}
    });
    req.on('aborted',()=>{
      if(!settled){settled=true;reject(new HttpError(400,'Unable to read request.'));}
    });
  });
  let body;
  try{body=JSON.parse(payload||'{}')}catch{fail(400,'Invalid JSON.')}
  if(!body||Array.isArray(body)||typeof body!=='object') fail(400,'Expected a JSON object.');
  return body;
}

// Fixed-window limits are adequate for a small, single-process invite-only pilot.
// A deployment should use shared/proxy abuse controls and monitoring.
function limiter() {
  const records=new Map();
  let lastSweep=0;
  return (key,limit,windowMs)=>{
    const now=Date.now();
    if(now-lastSweep>60_000) {
      for(const [k,v] of records) if(v.until<=now) records.delete(k);
      lastSweep=now;
    }
    const entry=records.get(key);
    if(!entry||entry.until<=now) {
      if(records.size>=10_000) fail(429,'Too many requests. Try again later.');
      records.set(key,{count:1,until:now+windowMs});return;
    }
    if(entry.count>=limit) fail(429,'Too many requests. Try again later.');
    entry.count++;
  };
}
function authResponse(db,row) {
  // Re-read after writes for consistency with concurrent account updates.
  const current=byId(db,row.id);
  if(!current) fail(401,'Please sign in.');
  return {user:publicUser(current),state:getUserState(current),serverDay:indiaDay()};
}
function visibleQuest(state,id,day) {
  return daily(state,day).some(q=>q.id===id)||state.revealed[day]===id;
}
function completeWithProof({db,row,body,day}) {
  if(typeof body.id!=='string'||!ALL.some(q=>q.id===body.id)) fail(400,'Unknown quest.');
  const duration=body.duration===undefined?0:body.duration;
  if(!Number.isFinite(duration)||duration<0||duration>86400) fail(400,'Invalid duration.');
  const proof=parseProof(body.proof);
  const receipt={proofId:proof.proofId,digest:proof.digest,status:proof.status,source:proof.source};
  db.exec('BEGIN IMMEDIATE');
  try {
    const current=byId(db,row.id);
    if(!current) fail(401,'Please sign in.');
    const state=getUserState(current);
    if(done(state,body.id,day)) fail(409,'Quest already completed today.');
    if(state.completions.some(c=>c.proof?.digest===proof.digest)) fail(409,'This exact evidence image has already been submitted. Attach new evidence.');
    const result=complete(state,body.id,'Evidence submitted (unverified)',day,{duration:Math.floor(duration),proof:receipt});
    if(!result.ok) fail(409,result.reason);
    state.timer=null;
    insertProof(db,row.id,day,body.id,proof);
    writeState(db,row.id,state);
    db.exec('COMMIT');
    return {state,serverDay:day,result};
  } catch(err) {
    db.exec('ROLLBACK');
    if(String(err?.message).includes('UNIQUE constraint failed: proofs.')) fail(409,'This proof or quest has already been submitted.');
    throw err;
  }
}
function progress({db,row,body,day}) {
  if(body.action==='complete') return completeWithProof({db,row,body,day});
  const state=getUserState(row);
  let result;
  switch(body.action) {
    case 'skip': {
      if(typeof body.id!=='string'||!QUESTS.some(q=>q.id===body.id)||!daily(state,day).some(q=>q.id===body.id)||done(state,body.id,day)) fail(400,'This suggested quest cannot be swapped.');
      const ids=state.skips[day]??(state.skips[day]=[]);
      if(!ids.includes(body.id)) ids.push(body.id);
      if(state.timer?.id===body.id) state.timer=null;
      break;
    }
    case 'restore':
      delete state.skips[day];
      break;
    case 'reveal': {
      const quest=reveal(state,day);
      if(!quest) fail(409,'Two side quests have already been revealed this week.');
      result={ok:true,quest};
      break;
    }
    case 'profile': {
      if(body.name!==undefined) {
        if(!validName(body.name)) fail(400,'Choose a player name of 1–25 characters.');
        state.profile.name=body.name.trim();
      }
      if(body.avatar!==undefined) {
        if(!avatarValid(body.avatar)) fail(400,'Unknown avatar.');
        state.profile.avatar=body.avatar;
      }
      if(body.reminder!==undefined) {
        if(!validReminder(body.reminder)) fail(400,'Invalid reminder time.');
        state.reminder=body.reminder;
      }
      break;
    }
    case 'timer': {
      const t=body.timer;
      if(t===null) {state.timer=null;break;}
      if(!t||typeof t!=='object'||Array.isArray(t)||typeof t.id!=='string'||
         done(state,t.id,day)||!visibleQuest(state,t.id,day)||t.day!==day||
         !Number.isFinite(t.elapsed)||t.elapsed<0||t.elapsed>86400000||
         !(t.started===null||Number.isFinite(t.started)&&t.started<=Date.now()+5000&&t.started>=Date.now()-86400000)) {
        fail(400,'Invalid timer. Reopen today’s quest.');
      }
      // Retained for convenience only; timestamps cannot award XP or prove a task.
      state.timer={id:t.id,day,elapsed:Math.floor(t.elapsed),started:t.started===null?null:Math.floor(t.started)};
      break;
    }
    case 'reset': {
      // Explicit progress reset does not delete the account or guild membership.
      const clean=initialState(row.name,state.profile.avatar);
      db.exec('BEGIN IMMEDIATE');
      try {
        removeProofs(db,row.id);
        writeState(db,row.id,clean);
        db.exec('COMMIT');
      }catch(err){db.exec('ROLLBACK');throw err;}
      compactWal(db);
      return {state:clean,serverDay:day};
    }
    default: fail(400,'Unknown progress action.');
  }
  // The state read + update for these synchronous actions has no await boundary.
  writeState(db,row.id,state);
  return {state,serverDay:day,...(result?{result}:{})};
}
async function staticRoute(req,res,url,send) {
  if(req.method!=='GET'&&req.method!=='HEAD') return send(405,{error:'Method not allowed.'});
  const file=Object.hasOwn(CONTENT,url.pathname)?CONTENT[url.pathname]:null;
  if(!file) return send(404,{error:'Page not found.'});
  try{
    const buffer=await readFile(join(ROOT,file));
    const ext=file.slice(file.lastIndexOf('.'));
    res.setHeader('Content-Type',MIME[ext]||'application/octet-stream');
    res.setHeader('Cache-Control',file.endsWith('.png')?'public, max-age=86400':'no-cache');
    res.setHeader('Content-Length',buffer.length);
    res.statusCode=200;res.end(req.method==='HEAD'?undefined:buffer);
  }catch{send(404,{error:'File not found.'})}
}

export function createServer({dbPath=':memory:',allowedOrigin=process.env.APP_ORIGIN||null,secureCookie=process.env.SECURE_COOKIE==='1'||allowedOrigin?.startsWith('https://')||false}={}) {
  if(allowedOrigin) allowedOrigin=new URL(allowedOrigin).origin;
  const db=openDb(dbPath);
  initGuild(db);
  const limit=limiter();
  const server=createHttpServer(async(req,res)=>{
    const send=(status,payload)=>json(res,status,payload);
    securityHeaders(res);
    try{
      const url=new URL(req.url||'/', 'http://lifearc.invalid');
      if(!url.pathname.startsWith('/api/')) return await staticRoute(req,res,url,send);
      res.setHeader('Cache-Control','no-store, private');
      const method=req.method||'GET';
      const ip=req.socket.remoteAddress||'unknown';
      limit('all:'+ip,120,60_000);
      if(method==='GET'&&url.pathname==='/api/health') return send(200,{ok:true});
      if(!['GET','POST'].includes(method)) fail(405,'Method not allowed.');
      if(method==='POST') csrfCheck(req,allowedOrigin);
      const body=method==='POST'?await readBody(req,url.pathname==='/api/progress/action'?425*1024:12*1024):{};
      const token=tokenFrom(req);
      if(method==='POST'&&url.pathname==='/api/auth/register') {
        limit('register:'+ip,20,15*60_000);
        if(!validName(body.name)||!validEmail(body.email)||!validPassword(body.password)||body.adult!==true||
           (body.avatar!==undefined&&!avatarValid(body.avatar))) {
          fail(400,'Choose a name, valid email, password of at least 10 characters, and confirm age eligibility.');
        }
        const email=normalizeEmail(body.email);
        if(byEmail(db,email)) fail(409,'An account already exists for this email.');
        let row;
        try{row=await createUser(db,{name:body.name.trim(),email,password:body.password,avatar:body.avatar||'ember'})}
        catch(err){if(String(err.message).includes('UNIQUE constraint failed'))fail(409,'An account already exists for this email.');throw err;}
        stopSession(db,token);
        sessionCookie(res,startSession(db,row.id),secureCookie||req.socket.encrypted);
        return send(201,authResponse(db,row));
      }
      if(method==='POST'&&url.pathname==='/api/auth/login') {
        limit('login:'+ip,15,10*60_000);
        if(!validEmail(body.email)||!inputPassword(body.password)) fail(400,'Enter an email and password.');
        const email=normalizeEmail(body.email);
        limit('login-email:'+email,8,10*60_000);
        const row=byEmail(db,email);
        if(!await matchesPassword(row,body.password)) fail(401,'Email or password is incorrect.');
        // The row might have been deleted while scrypt was pending.
        if(!byId(db,row.id)) fail(401,'Email or password is incorrect.');
        stopSession(db,token);
        sessionCookie(res,startSession(db,row.id),secureCookie||req.socket.encrypted);
        return send(200,authResponse(db,row));
      }
      if(method==='POST'&&url.pathname==='/api/auth/logout') {
        stopSession(db,token);sessionCookie(res,'',secureCookie||req.socket.encrypted);
        return send(200,{ok:true});
      }
      const row=getSessionUser(db,token);
      if(!row) fail(401,'Please sign in.');
      if(method==='GET'&&url.pathname==='/api/me') return send(200,authResponse(db,row));
      if(method==='POST'&&url.pathname==='/api/progress/action') {
        if(body.action==='delete-account') {
          limit('delete:'+row.id,5,10*60_000);
          if(!inputPassword(body.password)||!await matchesPassword(row,body.password)) fail(403,'Current password is incorrect.');
          const current=getSessionUser(db,token);
          if(!current||current.id!==row.id) fail(401,'Please sign in.');
          deleteUser(db,row.id);
          sessionCookie(res,'',secureCookie||req.socket.encrypted);
          return send(200,{ok:true});
        }
        return send(200,progress({db,row,body,day:indiaDay()}));
      }
      if(url.pathname==='/api/guild'||url.pathname.startsWith('/api/guild/')) {
        if(await handleGuild({req,res,url,db,user:publicUser(row),body,send})) return;
        fail(404,'Guild route not found.');
      }
      fail(404,'API route not found.');
    }catch(err){
      if(err instanceof HttpError||err instanceof ProofError) return send(err.status,{error:err.message});
      // No passwords, request bodies or sensitive account/activity data in logs.
      console.error('LifeArc request failed:',err?.name||'Error');
      return send(500,{error:'Unexpected server error.'});
    }
  });
  server.requestTimeout=15_000;
  server.headersTimeout=10_000;
  server.maxHeadersCount=60;
  const retentionTimer=setInterval(()=>{
    try {cleanupExpiredProofs(db)}catch {console.error('LifeArc scheduled evidence cleanup failed');}
  },60*60*1000);
  retentionTimer.unref();
  server.on('close',()=>{clearInterval(retentionTimer);db.close()});
  return server;
}

if(process.argv[1] && import.meta.url===pathToFileURL(resolve(process.argv[1])).href) {
  const port=Number(process.env.PORT||8080),host=process.env.HOST||'127.0.0.1';
  const dbPath=process.env.DB_PATH||join(ROOT,'data','lifearc.sqlite');
  const server=createServer({dbPath});
  server.listen(port,host,()=>console.log(`LifeArc pilot listening at http://${host}:${server.address().port}`));
  const shutdown=()=>{server.close(()=>process.exit(0));setTimeout(()=>process.exit(1),5000).unref();};
  process.once('SIGTERM',shutdown);process.once('SIGINT',shutdown);
}
