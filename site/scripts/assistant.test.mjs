import {test} from 'node:test';
import assert from 'node:assert/strict';
import {parseAssistant,assistantFeature} from '../web/assistant-rules.js';
test('voice/typed expense produces a reviewable INR draft, not a saved entry',()=>{
 assert.deepEqual(parseAssistant('I spent 120 rupees on lunch'),{type:'expense',amount:'120',category:'Food',note:'I spent 120 rupees on lunch'});
 assert.equal(parseAssistant('I spent 1,200.50 on petrol').amount,'1200.50');
 assert.equal(parseAssistant('I spent 2k on food').amount,'');
 assert.equal(parseAssistant('I spent 20 and 50 on lunch').amount,'');
 assert.equal(parseAssistant('I received my salary of 50000').category,'Salary');
 assert.equal(assistantFeature('expense'),'money');
});
test('mood, goal, and habit suggestions are local drafts and ambiguous moods remain blank',()=>{
 assert.equal(parseAssistant('I feel good and made progress today').mood,'good');
 assert.equal(parseAssistant('I feel good and made progress today').progress,'win');
 assert.equal(parseAssistant('I feel not good today').mood,'');
 assert.equal(parseAssistant('Create a habit to walk every day').name,'walk');
 assert.equal(parseAssistant('Set a goal to finish a course').name,'finish a course');
 assert.equal(parseAssistant('Log today’s win').type,'win');
 assert.equal(parseAssistant('Tell me a joke'),null);
});

test('voice commands create routine reminders, schedules and editable focus drafts',()=>{
 assert.deepEqual(parseAssistant('Remind me to study at 7 PM every day'),{type:'routine-add',name:'study',time:'19:00',schedule:'daily',dayOffset:0,reminder:true});
 assert.equal(parseAssistant('Remind me to call Dad at 7:30 a.m. tomorrow').time,'07:30');
 assert.equal(parseAssistant('Remind me to call Dad at 7:30 a.m. tomorrow').dayOffset,1);
 assert.equal(parseAssistant('Remind me to call Dad at 7 tomorrow').time,'');
 assert.equal(parseAssistant('Add routine task walk at 19:30 on weekdays').schedule,'weekdays');
 assert.equal(parseAssistant('Add routine task walk at 27:30 daily').time,'');
 assert.deepEqual(parseAssistant('Focus on coding for 40 minutes'),{type:'focus',minutes:40,name:'coding'});
 assert.deepEqual(parseAssistant('Start a 25-minute focus timer'),{type:'focus',minutes:25,name:''});
 assert.equal(parseAssistant('Start a 200 minute focus timer').minutes,null);
 assert.equal(assistantFeature('routine-add'),'routine');
});
test('budget and completion drafts require review; names must be unique',async()=>{
 const {assistantMatch}=await import('../web/assistant-rules.js');
 assert.deepEqual(parseAssistant('Set my monthly budget to 15,000 rupees'),{type:'budget',amount:'15000'});
 assert.equal(parseAssistant('Set my budget to 10 or 15000 rupees').amount,'');
 assert.equal(parseAssistant('Set my budget to 12.345 rupees').amount,'');
 assert.equal(parseAssistant('Set next month budget to 15000').type,'money');
 assert.deepEqual(parseAssistant('Mark habit walk as done'),{type:'habit-check',name:'walk'});
 assert.deepEqual(parseAssistant('Complete routine task Read a book'),{type:'routine-check',name:'Read a book'});
 assert.deepEqual(parseAssistant('Mark goal step Read chapter 1 as complete'),{type:'goal-step',name:'Read chapter 1'});
 assert.equal(assistantMatch([{name:'Walk',id:'1'}],'walk'),'1');
 assert.equal(assistantMatch([{name:'Walk',id:'1'},{name:'walk',id:'2'}],'walk'),'');
 assert.equal(assistantMatch([{name:'Walk 10 minutes',id:'1'}],'walk'),'');
 assert.equal(parseAssistant('Create a habit to walk 3 times a week').target,3);
 assert.equal(parseAssistant('Set a goal to finish a course in 30 days').dayOffset,30);
 for(const text of ['Delete my money entries','How do I create a habit?','Create a habit to walk and log an expense','Show my money tracker','I did not spend 500 rupees']){
  assert.deepEqual(parseAssistant(text),text==='Show my money tracker'?{type:'money'}:null,text)
 }
});
