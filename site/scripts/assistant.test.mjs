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
