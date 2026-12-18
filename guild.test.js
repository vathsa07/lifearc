import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { handleGuild, initGuild } from './guild-api.mjs';

function setup(t) {
  const db = new DatabaseSync(':memory:');
  db.exec('PRAGMA foreign_keys=ON; CREATE TABLE users (id TEXT PRIMARY KEY,name TEXT NOT NULL);');
  initGuild(db);
  const people = Array.from({length: 10},(_,i)=>({id:`user-${i}`,name:`Player ${i}`}));
  for (const p of people) db.prepare('INSERT INTO users VALUES (?,?)').run(p.id,p.name);
  t.after(()=>db.close());
  async function call(path, user, body = {}, method = path==='/api/guild'?'GET':'POST') {
    let result;
    const handled = await handleGuild({req:{method},url:new URL(path,'http://localhost'),db,user,body,
      send(status,payload){result={status,...payload};}});
    assert.equal(handled,true);
    return JSON.parse(JSON.stringify(result));
  }
  return {db,people,call};
}

test('separate guilds, author-only deletion and private membership', async t=>{
  const {people:[a,b,c],call} = setup(t);
  const created = await call('/api/guild/create',a,{name:'Quest group',goal:'Read together'});
  assert.equal(created.status,200);
  const joined = await call('/api/guild/join',b,{code:created.guild.inviteCode});
  assert.equal(joined.guild.members.length,2);
  const p = await call('/api/guild/post',a,{text:'Read one chapter today!'});
  const id = p.guild.feed[0].id;
  assert.equal((await call('/api/guild',b)).guild.feed[0].text,'Read one chapter today!');
  assert.equal((await call('/api/guild',c)).guild,null);
  assert.equal((await call('/api/guild/deletepost',b,{id})).status,403);
  assert.equal((await call('/api/guild/deletepost',c,{id})).status,403);
  assert.equal((await call('/api/guild/deletepost',a,{id})).guild.feed.length,0);
  assert.equal((await call('/api/guild',null)).status,401);
});

test('caps at eight and rejects joining a second guild', async t=>{
  const {people,call} = setup(t);
  const a=people[0];
  const {guild} = await call('/api/guild/create',a,{name:'Squad',goal:'Improve consistently'});
  for (const p of people.slice(1,8)) assert.equal((await call('/api/guild/join',p,{code:guild.inviteCode})).status,200);
  assert.equal((await call('/api/guild/join',people[8],{code:guild.inviteCode})).status,409);
  const second = await call('/api/guild/create',people[8],{name:'Another squad',goal:'Positive action'});
  assert.equal((await call('/api/guild/join',a,{code:second.guild.inviteCode})).status,409);
});

test('leaving removes shared posts and deleting final account removes empty guild', async t=>{
  const {db,people:[a,b],call} = setup(t);
  const {guild} = await call('/api/guild/create',a,{name:'Squad',goal:'Keep learning'});
  await call('/api/guild/join',b,{code:guild.inviteCode});
  await call('/api/guild/post',a,{text:'Completed my reading'});
  assert.equal((await call('/api/guild/leave',a)).guild,null);
  assert.equal((await call('/api/guild',b)).guild.feed.length,0);
  db.prepare('DELETE FROM users WHERE id=?').run(b.id);
  assert.equal(db.prepare('SELECT COUNT(*) AS n FROM guilds').get().n,0);
  assert.equal(db.prepare('SELECT COUNT(*) AS n FROM guild_posts').get().n,0);
});

test('limits text length, private contact info, and posting burst across post deletion', async t=>{
  const {people:[a],call}=setup(t);
  assert.equal((await call('/api/guild/create',a,{name:'A'.repeat(31),goal:'Read'})).status,400);
  await call('/api/guild/create',a,{name:'Team',goal:'Learn'});
  for (const text of ['X'.repeat(281),'See https://example.com','email me at test@example.com','my number 9876543210']) {
    assert.equal((await call('/api/guild/post',a,{text})).status,400);
  }
  for(let i=0;i<5;i++) {
    const response=await call('/api/guild/post',a,{text:`Useful action ${i}`});
    assert.equal(response.status,200);
    await call('/api/guild/deletepost',a,{id:response.guild.feed[0].id});
  }
  assert.equal((await call('/api/guild/post',a,{text:'another'})).status,429);
});
