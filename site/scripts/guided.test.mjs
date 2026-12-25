import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {GUIDE_STEPS,GUIDE_FOCUSES,GUIDE_CUES,GUIDE_BARRIERS,GUIDE_MINUTES,guideDefault,normalizeGuide,guideView,setGuideCue,completeGuideStep} from '../web/guided-rules.js';
import {guideCard,guideExport,configureGuide,clearGuide} from '../web/guided.js';
import {t} from '../web/copy/index.js';
import {validFocusMinutes} from '../web/focus-rules.js';
const day='2026-12-26';
test('journey is personalised and permits exactly one session per date without missed-day penalties',()=>{
 let g=guideDefault();
 assert.equal(guideView(g,day,'career').focus,'career');
 g=completeGuideStep(g,day,'career');
 assert.deepEqual(g.days,[day]);assert.equal(g.focus,'career');
 assert.deepEqual(completeGuideStep(g,day,'money'),g);
 const later=guideView(g,'2027-01-11','health');
 assert.equal(later.count,1);assert.equal(later.step,'cue');assert.equal(later.focus,'career');assert.equal(later.doneToday,false);
 for(let i=11;i<=16;i++)g=completeGuideStep(g,'2027-01-'+i,'health');
 assert.equal(guideView(g,'2027-01-17').complete,true);
 assert.equal(g.days.length,GUIDE_STEPS.length);
 assert.deepEqual(completeGuideStep(g,'2027-01-17','mix'),g);
});
test('repair untrusted device data and preserve a cue without recording completion',()=>{
 const g=normalizeGuide({version:1,focus:'money',cue:'bad',days:[day,day,'2026-02-30','2026-12-27','bad']},day);
 assert.deepEqual(g,{version:1,focus:'money',cue:'breakfast',days:[day]});
 assert.deepEqual(normalizeGuide({version:2,days:[day]},day),guideDefault());
 const cue=setGuideCue(guideDefault(),day,'brush');assert.equal(cue.cue,'brush');assert.deepEqual(cue.days,[]);
 assert.throws(()=>setGuideCue(g,day,'x'));assert.throws(()=>completeGuideStep(g,'2026-02-30','health'));
});
test('all guided sessions, rescue choices and cues have copy and valid timer durations',()=>{
 for(const step of GUIDE_STEPS)for(const field of ['title','body'])assert.ok(t('guide.step_'+step+'_'+field));
 for(const focus of GUIDE_FOCUSES){assert.ok(t('guide.action_'+focus).length<=60);for(const cue of GUIDE_CUES){assert.ok(t('guide.habitName_'+focus,{cue:t('guide.cue_'+cue)}));}}
 for(const b of GUIDE_BARRIERS){assert.ok(validFocusMinutes(GUIDE_MINUTES[b]));for(const suffix of ['','_title','_body','_task'])assert.ok(t('guide.barrier_'+b+suffix));}
});
test('guide card is available on both core screens, exports private state, and does not grant XP',()=>{
 const old=globalThis.localStorage,m=new Map();globalThis.localStorage={getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,v),removeItem:k=>m.delete(k)};
 try{
  configureGuide({focus:()=> 'career',habit:()=>{throw Error('must only run on explicit action')}});
  const initial=guideCard();assert.match(initial,/Start small/);assert.match(initial,/data-guide="stuck"/);assert.match(initial,/aria-valuenow="0"/);assert.doesNotMatch(initial,/data-arc-action|data-life-action/);
  m.set('lifearc.arc2.guide.v1',JSON.stringify({version:1,focus:'career',cue:'brush',days:['2026-01-01']}));
  assert.match(guideCard(),/aria-valuenow="1"/);assert.equal(guideExport().days.length,1);
  clearGuide();assert.equal(guideExport().days.length,0);
 }finally{globalThis.localStorage=old}
 const app=readFileSync('web/app.js','utf8'),sw=readFileSync('web/sw.js','utf8'),html=readFileSync('web/index.html','utf8');
 assert.match(app,/function todayHome\(\).*guideCard\(\)/);assert.match(app,/function progressPageHub\(\).*guideCard\(\)/);
 for(const f of ['guided.js','guided-rules.js','styles/guide.css'])assert.ok(sw.includes(f));
 assert.match(html,/styles\/guide\.css/);
});
