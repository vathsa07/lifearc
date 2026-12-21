import assert from 'node:assert/strict';import {test} from 'node:test';
import {experienceFlags,preferredTool,mapTab,progressDays,FLAG_DEFS} from '../web/experience-rules.js';
test('focus tools immediate, additional features are flags, earned access retained',()=>{
 assert.equal(preferredTool('career'),'goals');assert.equal(preferredTool('money'),'money');
 assert.deepEqual(experienceFlags({focus:'health'},0),['habits']);
 assert.deepEqual(experienceFlags({focus:'career'},0),['habits','goals']);
 assert.deepEqual(experienceFlags({focus:'money'},0),['habits','money']);
 assert.deepEqual(experienceFlags({focus:'mix'},0),['habits','goals','money']);
 assert.ok(experienceFlags({focus:'health'},3).includes('games'));
 assert.ok(!experienceFlags({focus:'health'},3).includes('season'));
 assert.ok(experienceFlags({focus:'health'},7).includes('season'));
 assert.ok(experienceFlags({focus:'health',unlocked:['residence','goals']},0).includes('residence'));
 assert.ok(experienceFlags({focus:'health',unlocked:['residence','goals']},0).includes('goals'));
 assert.deepEqual(experienceFlags({legacy:true},0),FLAG_DEFS.map(x=>x[0]));
 assert.equal(mapTab('calendar'),'progress');assert.equal(mapTab('adventure'),'crew');assert.equal(mapTab('hero'),'character');assert.equal(mapTab('settings'),null)
});
test('weekly progress and streak derive only from real-win dates, not future or duplicate events',()=>{
 const w=progressDays([{day:'2026-12-20'},{day:'2026-12-21'},{day:'2026-12-21'},{day:'2026-12-22'},{day:'2026-12-24'}],'2026-12-22');
 assert.equal(w.completed,2);assert.equal(w.streak,3);assert.equal(w.total,3);assert.equal(w.week[0].date,'2026-12-21');assert.equal(w.week[2].future,true);
 assert.equal(progressDays([{day:'2026-12-20'}],'2026-12-22').streak,0)
});
