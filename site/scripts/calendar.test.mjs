import assert from 'node:assert/strict';
import {test} from 'node:test';
import {calendarMonth,adjacentMonth,validScratchDay} from '../web/calendar-rules.js';
test('calendar positions Monday-first, leap days and year boundaries',()=>{
 assert.equal(calendarMonth('2024-02').days,29);
 assert.equal(calendarMonth('2025-02').days,28);
 assert.equal(calendarMonth('2026-12').offset,1);
 assert.equal(calendarMonth('2026-12').dates.at(-1),'2026-12-31');
 assert.equal(adjacentMonth('2026-12',1),'2027-01');
 assert.equal(adjacentMonth('2026-01',-1),'2025-12');
 assert.equal(validScratchDay('2024-02-29','2026-12-22'),true);
 assert.equal(validScratchDay('2025-02-29','2026-12-22'),false);
 assert.equal(validScratchDay('2026-12-23','2026-12-22'),false);
});
