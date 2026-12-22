import {test} from 'node:test';
import assert from 'node:assert/strict';
import {progressDays,retiredFeatures,experienceFlags} from '../web/experience-rules.js';
import {storyCount,startStory,storyChoose,storyScene} from '../web/story-rules.js';
import {lifeBudget,lifeMoneyDefault,lifeMoneyChange} from '../web/life-rules.js';
test('calendar marks fill the week without creating verified wins or double counting',()=>{
 const today='2026-12-22',wins=[{day:'2026-12-22'}];
 const result=progressDays(wins,today,['2026-12-21','2026-12-22','2026-12-22','2026-12-23']);
 assert.equal(result.markedCount,2);assert.equal(result.completed,1);assert.equal(result.streak,1);assert.equal(result.total,1);
 assert.equal(result.week[0].scratched,true);assert.equal(result.week[0].done,false);assert.equal(result.week[2].marked,false);
 assert.equal(progressDays(wins,today,[]).markedCount,1);
});
test('story choices continue the same story through three chapters and conclude once',()=>{
 for(let i=0;i<storyCount;i++)for(let a=0;a<3;a++)for(let b=0;b<3;b++)for(let c=0;c<3;c++){
  let state=startStory(i,'2026-12-22');const title=storyScene(state).title;
  for(const choice of [a,b,c]){const scene=storyScene(state);assert.equal(scene.title,title);assert.equal(scene.options.length,3);state=storyChoose(state,choice);assert.equal(storyScene(state).title,title);assert.ok(storyScene(state).text)}
  assert.equal(storyScene(state).options.length,0);assert.equal(storyChoose(state,0),state);
 }
 assert.equal(storyChoose(startStory(0,'2026-12-22'),8).choices.length,0);
});
test('retired feature presentation preserves earned feature flags',()=>{
 const ids=experienceFlags({legacy:true},0);
 for(const feature of retiredFeatures)assert.ok(ids.includes(feature));
});
test('budget state uses integer paise at exact threshold',()=>{
 let doc=lifeMoneyDefault(),today='2026-12-22';
 doc=lifeMoneyChange(doc,'budget',{month:'2026-12',amount:'100'},today);
 assert.equal(lifeBudget(doc,'2026-12').remaining,10000);
 doc=lifeMoneyChange(doc,'transaction-add',{type:'expense',category:'Food',day:today,note:'',amount:'100'},today);
 assert.equal(lifeBudget(doc,'2026-12').remaining,0);
 doc=lifeMoneyChange(doc,'transaction-add',{type:'expense',category:'Food',day:today,note:'',amount:'1'},today);
 assert.equal(lifeBudget(doc,'2026-12').remaining,-100);
});
