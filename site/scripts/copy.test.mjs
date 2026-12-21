import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,readdirSync} from 'node:fs';
import en from '../web/copy/en.js';
import {t,catalogText,errorText,setLanguage,getLanguage} from '../web/copy/index.js';

const files=readdirSync('web',{withFileTypes:true}).filter(f=>f.isFile()&&/\.(js|html|webmanifest)$/.test(f.name)).map(f=>f.name);
const fileText=f=>readFileSync('web/'+f,'utf8');
const get=key=>key.split('.').reduce((value,part)=>value?.[part],en);
test('every explicit UI translation key exists, including static page metadata',()=>{
 const keys=new Set();
 for(const f of files){
  const source=fileText(f);
  for(const m of source.matchAll(/\b(?:t|tr)\(\s*(['"])([\w]+\.[\w]+)\1/g))keys.add(m[2]);
  for(const m of source.matchAll(/data-copy(?:-meta)?="([\w]+\.[\w]+)"/g))keys.add(m[1]);
 }
 assert.ok(keys.size>1000, 'expected migrated UI dictionary references');
 for(const key of keys)assert.equal(typeof get(key),'string','Missing '+key);
 assert.equal(t('today.weekCount',{count:3}),'3 of 7 days logged');
 assert.equal(t('character.level',{number:2}),'Level 2');
 assert.throws(()=>t('today.does_not_exist'),/Unknown copy key/);
});
test('retired labels cannot be reintroduced as hard-coded UI copy',()=>{
 // Shared pure rule catalogs still carry original API values, mapped at presentation.
 // The guard covers legacy renderers, dialogs, reminders, page metadata and visible labels.
 const shared=new Set(['arc-rules.js','team-quests.js','home-rules.js','adventure-rules.js','community-rules.js','life-rules.js']);
 const retired=/\b(?:Clock My Win|Clocked it\.|Our Place|My Circle|My People|Scratchbook|Season collection|Squad battles?|Main character energy|Your life\. Your era\.|Share the glow|Pick your vibe|The Glow-up\.)\b/i;
 for(const f of files.filter(f=>!shared.has(f))) {
  const source=fileText(f);
  // Only string literals and template chunks: do not interpret comments or state identifiers as UI copy.
  const strings=source.match(/"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|`(?:\\.|[^`\\])*`/gs)||[];
  for(const s of strings)assert.ok(!retired.test(s),f+' contains retired label: '+s.slice(0,120));
 }
});
test('shared rule values can be localized without changing storage or API values',()=>{
 assert.equal(catalogText('Our Place'),'Home');
 assert.equal(catalogText('a user supplied name'),'a user supplied name');
 assert.equal(errorText('Sign in first.'),'Sign in to continue.');
 assert.equal(catalogText('__proto__'),'__proto__');
});
test('missing future language gracefully uses English',async()=>{
 assert.equal(await setLanguage('kn'),'en');
 assert.equal(getLanguage(),'en');
 assert.equal(t('today.log_today_s_win'),'Log today’s win');
 await setLanguage('en');
});
