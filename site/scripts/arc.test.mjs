import assert from 'node:assert/strict';
import {test} from 'node:test';
import {arcEntries,arcNext,arcMilestone,ARC_ROOMS,ARC_ITEMS} from '../web/arc-rules.js';
test('home milestones count distinct active days, not consecutive days or multiple check-ins',()=>{
 const rows=[{day:'2026-12-01',category:'move'},{day:'2026-12-01',category:'learn'},{day:'2026-12-05',category:'care'},{day:'2026-12-20',category:'rest'},{day:'2026-12-07',category:'rest',deleted:true}];
 assert.equal(arcEntries(rows,'2026-12-19').length,2);
 assert.equal(arcNext(0).name,'Halo Lamp');assert.equal(arcNext(3).name,'After Hours');
 assert.equal(arcMilestone(21).name,'In my era');
 assert.equal(ARC_ROOMS.at(-1).cost,45);assert.equal(ARC_ITEMS.at(-1).cost,90);
});
