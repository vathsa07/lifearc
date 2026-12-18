import test from 'node:test';
import assert from 'node:assert/strict';
import { weekKey, weeklyAssignment, canJoin, publicWeeklyAssignment, clanProgress } from './team-quests.js';
import {osmPositionUrl} from './world-map.js';
test('IST Monday rollover',()=>{
 assert.equal(weekKey(new Date('2026-12-20T18:29:59Z')),'2026-12-14');
 assert.equal(weekKey(new Date('2026-12-20T18:30:00Z')),'2026-12-21');
});
test('same team/week gets same quest list and unique standard quests',()=>{
 const a=weeklyAssignment('squad-1',new Date('2026-12-21T01:00:00Z'));
 const b=weeklyAssignment('squad-1',new Date('2026-12-26T01:00:00Z'));
 assert.deepEqual(a,b);assert.equal(new Set(a.quests.map(q=>q.id)).size,3);
 assert.equal(publicWeeklyAssignment(a,[a.quests[0].id,a.quests[0].id]).hiddenQuest,null);
 assert.equal(publicWeeklyAssignment(a,[a.quests[0].id,a.quests[1].id]).hiddenQuest,a.hiddenQuest);
});
test('capacity boundaries and unique current clan member contributions',()=>{
 assert.ok(canJoin('squad',3));assert.ok(!canJoin('squad',4));
 assert.ok(canJoin('clan',49));assert.ok(!canJoin('clan',50));
 assert.ok(!canJoin('guild',1));assert.ok(!canJoin('clan',-1));
 assert.deepEqual(clanProgress(['m1','m1','former'],['m1','m2'],2),{count:1,target:2,complete:false});
});
test('map uses fixed provider host with bounded position and rejects bad coordinates',()=>{
 const u=new URL(osmPositionUrl(12,77,20));
 assert.equal(u.origin,'https://www.openstreetmap.org');
 assert.equal(u.searchParams.get('marker'),'12,77');
 assert.throws(()=>osmPositionUrl(90,77,5));assert.throws(()=>osmPositionUrl(NaN,77));
});
