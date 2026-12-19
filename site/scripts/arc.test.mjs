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

import {arcFitOwned,arcPaletteOwned,arcEvolution,arcNextEvolution,arcSeasonRecords,arcCrewRitual} from '../web/arc-rules.js';
test('world rewards use real win days, quarter boundaries, and nonconsecutive history',()=>{
 assert.equal(arcFitOwned('moonlight',6),false);
 assert.equal(arcFitOwned('moonlight',7),true);
 assert.equal(arcFitOwned('afterhours',20),false);
 assert.equal(arcFitOwned('icon',90),true);
 assert.equal(arcPaletteOwned('gold',179),false);
 assert.equal(arcPaletteOwned('gold',180),true);
 assert.equal(arcEvolution(365).name,'LifeArc legend');
 assert.equal(arcNextEvolution(365),null);
 const rows=[];
 for(let i=1;i<=15;i++)rows.push({day:'2026-09-'+String(i).padStart(2,'0'),category:'learn'});
 for(let i=1;i<=7;i++)rows.push({day:'2026-10-'+String(i).padStart(2,'0'),category:'move'});
 rows.push({day:'2026-10-01',category:'rest'},{day:'2026-11-11',category:'rest',deleted:true},{day:'2027-01-01',category:'rest'});
 const q=arcSeasonRecords(rows,'2026-12-19');
 assert.equal(q.current.name,'Afterglow');assert.equal(q.current.days,7);assert.equal(q.current.earned,true);assert.equal(q.current.signature,false);
 assert.equal(q.archive[0].name,'Monsoon Club');assert.equal(q.archive[0].signature,true);assert.equal(q.earned,2);
 assert.equal(arcSeasonRecords(rows,'2027-01-01').archive[0].key,'2026-Q4');
 assert.notEqual(arcCrewRitual('2026-12-07').name,arcCrewRitual('2026-12-14').name);
});
