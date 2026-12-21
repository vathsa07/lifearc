import assert from 'node:assert/strict';
import {test} from 'node:test';
import {lifePlanDefault,lifeMoneyDefault,lifePlanChange,lifeMoneyChange,lifeStreak,lifeBudget,lifeINR,lifePaise} from '../web/life-rules.js';
test('daily streak is preserved today, missed day breaks, freeze bridges exactly one missing period',()=>{
 let d=lifePlanChange(lifePlanDefault(),'habit-add',{name:'Walk',category:'health',frequency:'daily'},'2026-12-01','a');const mark=day=>{d=lifePlanChange(d,'habit-check',{id:'a',done:true},day)};
 mark('2026-12-01');mark('2026-12-02');assert.equal(lifeStreak(d.habits[0],'2026-12-03').streak,2);
 assert.equal(lifeStreak(d.habits[0],'2026-12-04').streak,0);assert.equal(lifeStreak(d.habits[0],'2026-12-04').canFreeze,true);
 d=lifePlanChange(d,'habit-freeze',{id:'a'},'2026-12-04');mark('2026-12-04');assert.equal(lifeStreak(d.habits[0],'2026-12-04').streak,4);
 assert.throws(()=>lifePlanChange(d,'habit-freeze',{id:'a'},'2026-12-06'));mark('2026-12-04');assert.equal(d.habits[0].marks.length,3)
});
test('weekly streak uses Monday periods, target days, and no double check-in',()=>{
 let d=lifePlanChange(lifePlanDefault(),'habit-add',{name:'Read',category:'career',frequency:'weekly',target:2},'2026-12-07','a');for(const day of ['2026-12-07','2026-12-08','2026-12-14','2026-12-20'])d=lifePlanChange(d,'habit-check',{id:'a',done:true},day);
 assert.equal(lifeStreak(d.habits[0],'2026-12-20').streak,2);assert.equal(lifeStreak(d.habits[0],'2026-12-21').streak,2);assert.equal(lifeStreak(d.habits[0],'2026-12-28').canFreeze,true);
});
test('budget calculations are exact paise, scoped by month and Indian format',()=>{
 let d=lifeMoneyDefault();const day='2026-12-22';
 d=lifeMoneyChange(d,'budget',{month:'2026-12',amount:'1000.50'},day);
 for(const [type,amount,category,date] of [['expense','123.45','Food',day],['expense','0.55','Food',day],['income','2500','Salary',day],['expense','70','Food','2026-11-01']])d=lifeMoneyChange(d,'transaction-add',{type,amount,category,day:date,note:''},day);
 assert.deepEqual(lifeBudget(d,'2026-12'),{expenses:12400,income:250000,balance:237600,budget:100050,remaining:87650,categories:{Food:12400}});
 assert.equal(lifePaise('1.001'),null);assert.equal(lifePaise('-2'),null);assert.equal(lifeINR(1234567800),'₹1,23,45,678');
 assert.throws(()=>lifeMoneyChange(d,'transaction-add',{type:'expense',amount:'1',category:'Food',day:'2026-12-23',note:''},day))
});
