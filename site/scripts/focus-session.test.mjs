import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createFocus,actionChoices,syncFocus,remainingFocus,pauseFocus,resumeFocus,focusClock,validFocus,FOCUS_MINUTES,ACTIONS} from '../web/focus-rules.js';
import {resolveAppearance,validAppearance} from '../web/appearance.js';
import {configureFocusSession,focusSessionCard,focusSessionExport,clearFocusSession} from '../web/focus-session.js';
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
 assert.throws(()=>createFocus(day,'move',90,now));
 assert.deepEqual(FOCUS_MINUTES,[10,20,30]);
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
test('focus card is a single optional action and disappears once a real win is logged',()=>{
 let won=false;
 configureFocusSession({day:()=>day,focus:()=>'career',hasWin:()=>won,change:()=>{},log:()=>{throw Error('only direct user action should log')}});
 const card=focusSessionCard();
 assert.match(card,/Today’s focus/);assert.match(card,/data-focus-action="open"/);
 assert.match(card,/Study or practice one topic|Work on one career task/);
 assert.doesNotMatch(card,/data-arc-action="capture"/);
 assert.equal(focusSessionExport(),null);
 won=true;
 assert.equal(focusSessionCard(),'');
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
