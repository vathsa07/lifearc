import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createFocus,actionChoices,syncFocus,remainingFocus,pauseFocus,resumeFocus,focusClock,validFocus,FOCUS_MINUTES,ACTIONS,validFocusMinutes} from '../web/focus-rules.js';
import {resolveAppearance,validAppearance} from '../web/appearance.js';
import {configureFocusSession,focusSessionCard,focusSessionExport,clearFocusSession,focusDurationView} from '../web/focus-session.js';
import en from '../web/copy/en.js';
const day='2026-12-22',now=Date.parse(day+'T00:00:00Z');
test('focus actions fit the chosen interest, rotate and allow any personal task',()=>{
 for(const focus of ['health','career','money','mix']){
  const options=actionChoices(focus,day);
  assert.equal(options.length,3);
  assert.equal(options.at(-1),'custom');
  assert.ok(options.slice(0,2).every(id=>focus==='mix'||ACTIONS[id].focus===focus));
  assert.ok(options.every(id=>typeof en.focusSession['action_'+id]==='string'));
 }
 assert.notEqual(actionChoices('health',day)[0],actionChoices('health','2026-12-23')[0]);
 assert.throws(()=>createFocus(day,'unknown',10,now));
 assert.throws(()=>createFocus(day,'move',181,now));
 assert.deepEqual(FOCUS_MINUTES,[10,20,30,45,60]);
});
test('focus countdown is deadline-based, reloadable, pausable and reset by the India date',()=>{
 let s=createFocus(day,'move',10,now);
 assert.equal(remainingFocus(s,now+180000),420000);
 assert.equal(focusClock(remainingFocus(s,now+180000)),'07:00');
 assert.deepEqual(syncFocus(JSON.parse(JSON.stringify(s)),day,now+180000),s);
 s=pauseFocus(s,day,now+180000);
 assert.equal(s.phase,'paused');
 assert.equal(remainingFocus(s,now+900000),420000);
 s=resumeFocus(s,day,now+900000);
 assert.equal(remainingFocus(s,now+1020000),300000);
 assert.equal(syncFocus(s,day,now+1320000).phase,'ready');
 assert.equal(remainingFocus(syncFocus(s,day,now+1320000),now+1400000),0);
 assert.equal(syncFocus(s,'2026-12-23',now+1400000),null);
 assert.equal(validFocus({...s,remaining:-1000},day),null);
 assert.equal(validFocus({...s,phase:'fake'},day),null);
 assert.equal(validFocus({...s,action:'external'},day),null);
 assert.equal(focusClock(1),'00:01');
});
test('focus timer stays available after a real win without automatically logging anything',()=>{
 let won=false;
 configureFocusSession({day:()=>day,focus:()=>'career',hasWin:()=>won,change:()=>{},log:()=>{throw Error('only direct user action should log')}});
 const card=focusSessionCard();
 assert.match(card,/Today’s focus/);assert.match(card,/data-focus-action="open"/);
 assert.match(card,/Study or practice one topic|Work on one career task/);
 assert.doesNotMatch(card,/data-arc-action="capture"/);
 assert.equal(focusSessionExport(),null);
 won=true;
 assert.match(focusSessionCard(),/data-focus-action="open"/);
 clearFocusSession();
});
test('default theme is dark, light and system are supported without modifying accounts',()=>{
 assert.equal(validAppearance(null),'dark');
 assert.equal(resolveAppearance('dark',false),'dark');
 assert.equal(resolveAppearance('light',true),'light');
 assert.equal(resolveAppearance('system',false),'light');
 assert.equal(resolveAppearance('system',true),'dark');
 const html=readFileSync('web/index.html','utf8');
 assert.match(html,/data-theme="dark"/);
 assert.match(html,/styles\/pilot\.css/);
 const app=readFileSync('web/app.js','utf8');
 assert.match(app,/data-appearance/);
 const sw=readFileSync('web/sw.js','utf8');
 for(const name of ['focus-session.js','focus-rules.js','appearance.js'])assert.ok(sw.includes(name));
});

test('custom focus minutes and task names survive reload, pause, resume and expiry',()=>{
 for(const n of [1,7,25,95,180]){assert.ok(validFocusMinutes(n));const s=createFocus(day,'custom',n,now,'Read');assert.equal(s.name,'Read');assert.deepEqual(validFocus(JSON.parse(JSON.stringify(s)),day),s);assert.equal(syncFocus(s,day,now+n*60000).phase,'ready')}
 for(const n of [0,181,2.5,'25',Infinity,NaN]){assert.equal(validFocusMinutes(n),false);assert.throws(()=>createFocus(day,'custom',n,now))}
 assert.throws(()=>createFocus(day,'custom',25,now,'x'.repeat(61)));
 assert.throws(()=>createFocus(day,'move',25,now,'other'));
 let s=createFocus(day,'custom',37,now,'  Java practice  ');s=pauseFocus(s,day,now+60000);s=resumeFocus(s,day,now+120000);assert.equal(s.name,'Java practice');assert.equal(remainingFocus(s,now+120000),36*60000);
 const markup=focusDurationView(37);assert.match(markup,/min="1" max="180" step="1" value="37"/);assert.match(markup,/data-focus-adjust="-5"/);assert.match(markup,/data-focus-minutes="45"/);assert.match(focusDurationView(45),/data-focus-minutes="45" aria-pressed="true"/);
});
