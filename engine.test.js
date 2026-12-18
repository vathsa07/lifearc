import test from 'node:test';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
import {freshState,stats,daily,complete,dayKey,reveal,seasonForms,quarter} from './engine.js';
let proofNumber=0;
const receipt=()=>{const n=++proofNumber;return {proof:{proofId:'test-proof-'+n,digest:createHash('sha256').update(String(n)).digest('hex'),status:'submitted-unverified',source:'server'}}};
const earn=(s,id,method,day)=>complete(s,id,method,day,receipt());
test('single reward and qualifying day per calendar day',()=>{
 const s=freshState(),d='2027-01-01',q=daily(s,d)[0];
 assert.equal(earn(s,q.id,'Self-confirmed',d).ok,true);
 assert.equal(earn(s,q.id,'Self-confirmed',d).ok,false);
 const q2=daily(s,d).find(x=>x.id!==q.id);
 assert.equal(earn(s,q2.id,'Self-confirmed',d).ok,true);
 assert.equal(stats(s,d).days,1);
});
test('10 forms earned at 90 days, gaps do not reset',()=>{
 const s=freshState();let d=new Date(2027,0,1,12);
 for(let i=0;i<90;i++){const k=dayKey(d);earn(s,daily(s,k)[0].id,'Self-confirmed',k);d.setDate(d.getDate()+(i%4===0?2:1));}
 assert.equal(stats(s).rank,9);assert.equal(stats(s).days,90);
});
test('side quest weekly limit and no duplicate reward',()=>{
 const s=freshState();
 const a=reveal(s,'2027-01-04');assert.ok(a);assert.equal(reveal(s,'2027-01-04').id,a.id);
 assert.ok(reveal(s,'2027-01-05'));assert.equal(reveal(s,'2027-01-06'),null);
 assert.equal(earn(s,a.id,'Self-confirmed','2027-01-04').ok,true);
 assert.equal(earn(s,a.id,'Self-confirmed','2027-01-04').ok,false);
});
test('season grants after 90 active days and 15 in current quarter',()=>{
 const s=freshState();let d=new Date(2027,0,1,12);
 for(let i=0;i<105;i++){const k=dayKey(d);earn(s,daily(s,k)[0].id,'Self-confirmed',k);d.setDate(d.getDate()+1)}
 assert.equal(quarter('2027-04-15'),'2027-Q2');assert.equal(stats(s,'2027-04-15').eligible,true);
 assert.deepEqual(seasonForms(s),['2027-Q1','2027-Q2']);
});
test('no progression from unselected or unrevealed quests',()=>{const s=freshState();assert.equal(earn(s,'side-song','Self-confirmed','2027-01-01').ok,false);assert.equal(stats(s).xp,0)});

test('proof receipt required and duplicate image cannot earn XP',()=>{
 const s=freshState(),day='2027-01-01',qs=daily(s,day);
 assert.equal(complete(s,qs[0].id,'Self-confirmed',day).ok,false);
 assert.equal(complete(s,qs[0].id,'Timer',day,{duration:180}).ok,false);
 assert.equal(stats(s,day).xp,0);
 const first=receipt();
 assert.equal(complete(s,qs[0].id,'Proof submitted',day,first).ok,true);
 const before=stats(s,day).xp;
 assert.equal(complete(s,qs[1].id,'Proof submitted',day,first).ok,false);
 assert.equal(stats(s,day).xp,before);
 assert.equal(s.completions[0].proof.status,'submitted-unverified');
});
