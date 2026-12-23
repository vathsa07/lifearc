// Private plan and money documents are physically separate, account-scoped and revision checked.
const lifeTable=kind=>kind==='plan'?'life_plans':'life_money';
const lifeDefault=kind=>kind==='plan'?lifePlanDefault():lifeMoneyDefault();
async function lifeRead(db,uid,kind){const row=await one(db,'SELECT document,revision FROM '+lifeTable(kind)+' WHERE uid=?',uid);return {doc:row?JSON.parse(row.document):lifeDefault(kind),revision:row?Number(row.revision):0}}
async function lifeWrite(db,uid,kind,doc,revision){
 const data=JSON.stringify(doc);if(data.length>700000)return false;
 const table=lifeTable(kind);
 const r=revision===0?await run(db,'INSERT OR IGNORE INTO '+table+'(uid,document,revision) VALUES(?,?,1)',uid,data):await run(db,'UPDATE '+table+' SET document=?,revision=revision+1 WHERE uid=? AND revision=?',data,uid,revision);return changed(r)>0
}
async function lifeBody(req,url,limit=4096){
 if(req.method!=='POST'||req.headers.get('Origin')!==url.origin||!req.headers.get('Content-Type')?.startsWith('application/json'))return null;
 try{const reader=req.body.getReader(),decoder=new TextDecoder();let data='',n=0;while(true){const x=await reader.read();if(x.done)break;n+=x.value.length;if(n>limit){await reader.cancel();return null}data+=decoder.decode(x.value,{stream:true})}const b=JSON.parse(data+decoder.decode());return b&&typeof b==='object'&&!Array.isArray(b)?b:null}catch{return null}
}
async function lifeAPI(req,env,url){
 const uid=req.headers.get('oai-authenticated-user-id'),email=req.headers.get('oai-authenticated-user-email'),db=env.DB;
 if(!uid||!email)return req.method==='GET'?json({signedIn:false}):err('Sign in first.',401);
 if(!db)return err('Private storage unavailable.',503);
 const [, , ,kind,action]=url.pathname.split('/');if(!['plan','money'].includes(kind))return err('Not found.',404);
 const state=await lifeRead(db,uid,kind);
 const account=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode('LifeArc-private|'+uid))),b=>b.toString(16).padStart(2,'0')).join('').slice(0,32);
 if(req.method==='GET'&&!action)return json({signedIn:true,account,day:indiaDay(),...state});
 const b=await lifeBody(req,url);if(!b)return err('Same-origin JSON required.',403);
 if(b.revision!==state.revision)return err('Your data changed on another device. Refresh and try again.',409);
 let doc;try{doc=(kind==='plan'?lifePlanChange:lifeMoneyChange)(state.doc,action,b,indiaDay())}catch(ex){return err(ex.message)}
 if(!await lifeWrite(db,uid,kind,doc,state.revision))return err('Data changed or storage limit reached. Refresh and try again.',409);
 if(kind==='plan'&&(action.startsWith('routine-')||action==='reminder'))await pushReschedule(db,uid,doc);
 return json({signedIn:true,account,day:indiaDay(),doc,revision:state.revision+1})
}
