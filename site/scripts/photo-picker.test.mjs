import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {photoPickerMarkup} from '../web/components/photo-picker.js';
import worker from '../dist/server/index.js';
test('photo composer provides direct native camera and gallery actions, preview and remove control',()=>{
 const html=photoPickerMarkup();
 assert.match(html,/photo-stage/);assert.match(html,/photo-preview-slot/);
 assert.match(html,/data-source="camera"/);assert.match(html,/data-source="gallery"/);
 assert.match(html,/aria-label="Remove"/);assert.match(html,/type="button"/);
 assert.equal((html.match(/data-source=/g)||[]).length,2);
 assert.doesNotMatch(html,/type="submit"|<input/);
});
test('photo picker keeps original inputs, processed preview ids and native change path',()=>{
 const source=readFileSync('web/components/photo-picker.js','utf8');
 for(const name of ['arc2-preview','daily-photo-preview','instant-preview','progress-preview','proofpreview'])assert.ok(source.includes(name));
 assert.match(source,/slot\.append\(existing\)/);
 assert.match(source,/input\.setAttribute\('capture','environment'\)/);
 assert.match(source,/input\.removeAttribute\('capture'\)/);
 assert.match(source,/input\.value='';input\.dispatchEvent\(new Event\('change',\{bubbles:true\}\)\)/);
 assert.match(source,/URL\.revokeObjectURL/);
 assert.doesNotMatch(source,/fetch\(|getUserMedia\(/);
 for(const f of ['daily-hub.js','public-progress.js','arc2.js'])assert.match(readFileSync('web/'+f,'utf8'),/rev!==photoRevision/);
});
test('new focus and photo styles are in the same cached CSS bundle',async()=>{
 const get=async p=>(await worker.fetch(new Request('https://test.local'+p),{})).text();
 const css=await get('/lifearc.css'),sw=await get('/sw.js');
 assert.match(css,/\.focus-ring-progress/);assert.match(css,/\.photo-picker-v2 \.photo-stage/);
 assert.match(sw,/components\/photo-picker\.js/);
 assert.match(sw,/focus-session\.js/);
});
