import {t} from '../web/copy/index.js';
import {readFileSync,readdirSync,mkdirSync,rmSync,writeFileSync,copyFileSync} from 'node:fs';
const mime={html:'text/html; charset=utf-8',js:'text/javascript; charset=utf-8',css:'text/css; charset=utf-8',png:'image/png',webp:'image/webp',jpg:'image/jpeg',webmanifest:'application/manifest+json'};
const assetFiles=(dir='')=>readdirSync('web/'+dir,{withFileTypes:true}).flatMap(entry=>entry.isDirectory()?assetFiles(dir+entry.name+'/'):[dir+entry.name]);
const htmlEscape=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
function readAsset(f){
 const bytes=readFileSync('web/'+f);
 if(f.endsWith('.html'))return Buffer.from(bytes.toString().replace(/(<([a-z][a-z0-9]*)\b[^>]*data-copy="([^"]+)"[^>]*>)[^<]*(<\/\2>)/gi,(_,open,tag,key,close)=>open+htmlEscape(t(key))+close).replace(/content="" data-copy-meta="([^"]+)"/g,(_,key)=>'content="'+htmlEscape(t(key))+'"'));
 if(f==='sw.js')return Buffer.from(bytes.toString().replace('const files=[','const files=['+assetFiles().filter(f=>f.startsWith('copy/')&&f.endsWith('.js')&&!['copy/en.js','copy/index.js'].includes(f)).map(f=>JSON.stringify('./'+f)+',').join('')));
 if(f==='manifest.webmanifest')return Buffer.from(JSON.stringify({...JSON.parse(bytes.toString()),name:t('pages.title')}));
 return bytes;
}
const assets=Object.fromEntries(assetFiles().map(f=>['/'+f,[mime[f.split('.').at(-1)]||'application/octet-stream',readAsset(f).toString('base64')]]));
const source='const ASSETS='+JSON.stringify(assets)+';\n'+readFileSync('web/team-quests.js','utf8')+'\n'+readFileSync('web/adventure-rules.js','utf8')+'\n'+readFileSync('web/home-rules.js','utf8')+'\n'+readFileSync('web/arc-rules.js','utf8')+'\n'+readFileSync('web/calendar-rules.js','utf8')+'\n'+readFileSync('web/life-rules.js','utf8')+'\n'+readFileSync('web/community-rules.js','utf8')+'\n'+readFileSync('web/analytics-rules.js','utf8')+'\n'+readFileSync('worker/index.js','utf8')+'\n'+readFileSync('worker/progress.js','utf8')+'\n'+readFileSync('worker/adventures.js','utf8')+'\n'+readFileSync('worker/home.js','utf8')+'\n'+readFileSync('worker/arc.js','utf8')+'\n'+readFileSync('worker/account.js','utf8')+'\n'+readFileSync('worker/life.js','utf8')+'\n'+readFileSync('worker/community.js','utf8')+'\n'+readFileSync('worker/analytics.js','utf8');
rmSync('dist',{recursive:true,force:true});mkdirSync('dist/server',{recursive:true});mkdirSync('dist/.openai',{recursive:true});
writeFileSync('dist/server/index.js',source);copyFileSync('.openai/hosting.json','dist/.openai/hosting.json');
console.log('Built LifeArc worker with '+Object.keys(assets).length+' embedded assets.');
