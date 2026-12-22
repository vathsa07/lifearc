import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {icon,glyphIcon} from '../web/components/icons.js';
import {button,tabBar,skeleton,emptyState} from '../web/components/index.js';
import worker from '../dist/server/index.js';

const tokens=readFileSync(new URL('../web/styles/tokens.css',import.meta.url),'utf8');
const theme=(source)=>Object.fromEntries([...source.matchAll(/--([a-z0-9-]+):(#(?:[a-f0-9]{6}|[a-f0-9]{3}))(?![a-f0-9])/gi)].map(m=>[m[1],m[2]]));
const luminance=hex=>{let n=hex.slice(1);if(n.length===3)n=[...n].map(x=>x+x).join('');let rgb=[0,2,4].map(i=>parseInt(n.slice(i,i+2),16)/255).map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4);return rgb[0]*.2126+rgb[1]*.7152+rgb[2]*.0722};
const contrast=(a,b)=>{const x=luminance(a),y=luminance(b);return (Math.max(x,y)+.05)/(Math.min(x,y)+.05)};
test('design theme text and interactive color pairs meet AA contrast',()=>{
 const dark=theme(tokens.match(/:root\{([\s\S]*?)\}/)[1]),light=theme(tokens.match(/:root\[data-theme=light\]\{([\s\S]*?)\}/)[1]);
 for(const palette of [dark,light]){
  const pairs=['bg','panel','panel2'].flatMap(bg=>['text','muted','accent'].map(fg=>[fg,bg])).concat([['on-primary','primary'],['success','success-bg'],['warning','warning-bg'],['danger','danger-bg']]);
  for(const [fg,bg] of pairs)assert.ok(contrast(palette[fg],palette[bg])>=4.5,fg+' / '+bg+' '+contrast(palette[fg],palette[bg]));
  for(const bg of ['panel','panel2'])assert.ok(contrast(palette.line,palette[bg])>=3,'Control border contrast');
 }
});
test('design components escape labels and use offline accessible SVG',()=>{
 assert.match(button('<img>','primary'),/&lt;img&gt;/);
 assert.match(tabBar('bottom','Navigation',''),/aria-label="Navigation"/);
 assert.match(icon('House'),/aria-hidden="true"/);
 assert.match(glyphIcon('🔥'),/<svg/);
 assert.match(skeleton(),/aria-hidden="true"/);
 assert.match(emptyState(''),/ui-empty/);
});
test('built app uses ordered bundled CSS and caches its design assets',async()=>{
 const get=async p=>(await worker.fetch(new Request('https://test.local'+p),{})).text();
 const html=await get('/index.html'),css=await get('/lifearc.css'),sw=await get('/sw.js');
 assert.equal([...html.matchAll(/rel="stylesheet"/g)].length,1);
 assert.match(html,/lifearc\.css/);
 assert.ok(css.indexOf('--f12:12px')<css.indexOf('.ui-button'));
 assert.match(css,/\.scratch-cell\.foil:after\{background:transparent\}/);
 for(const f of ['./lifearc.css','./components/index.js','./components/icons.js'])assert.ok(sw.includes(f),f);
});
