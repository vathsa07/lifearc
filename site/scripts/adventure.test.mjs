import {test} from 'node:test';
import assert from 'node:assert/strict';
import {ADVENTURES,adventureFor,adventureWeek,shiftAdventureDay,memoryLevel} from '../web/adventure-rules.js';
test('daily adventures are deterministic, accessible and rotate for 28 days',()=>{
 const start='2026-12-19';
 assert.equal(ADVENTURES.length,28);
 assert.equal(new Set(Array.from({length:28},(_,i)=>adventureFor(shiftAdventureDay(start,i)).title)).size,28);
 for(let day=0;day<365;day++){const d=shiftAdventureDay(start,day),q=adventureFor(d);assert.ok(q.mins>=10&&q.mins<=20);assert.ok(q.proof&&q.description);assert.deepEqual(q,adventureFor(d))}
 assert.equal(adventureWeek('2026-12-19'),'2026-12-14');
 assert.equal(adventureWeek('2026-12-21'),'2026-12-21');
 assert.equal(memoryLevel(10,1),'✨ First memory');assert.match(memoryLevel(10,2),/City crew/);
});
