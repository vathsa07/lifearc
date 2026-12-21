import {readFileSync,readdirSync,mkdirSync,rmSync,writeFileSync,copyFileSync} from 'node:fs';
const mime={html:'text/html; charset=utf-8',js:'text/javascript; charset=utf-8',css:'text/css; charset=utf-8',png:'image/png',webp:'image/webp',jpg:'image/jpeg',webmanifest:'application/manifest+json'};
const assets=Object.fromEntries(readdirSync('web').map(f=>['/'+f,[mime[f.split('.').at(-1)]||'application/octet-stream',readFileSync('web/'+f).toString('base64')]]));
const source='const ASSETS='+JSON.stringify(assets)+';\n'+readFileSync('web/team-quests.js','utf8')+'\n'+readFileSync('web/adventure-rules.js','utf8')+'\n'+readFileSync('web/home-rules.js','utf8')+'\n'+readFileSync('web/arc-rules.js','utf8')+'\n'+readFileSync('web/calendar-rules.js','utf8')+'\n'+readFileSync('worker/index.js','utf8')+'\n'+readFileSync('worker/progress.js','utf8')+'\n'+readFileSync('worker/adventures.js','utf8')+'\n'+readFileSync('worker/home.js','utf8')+'\n'+readFileSync('worker/arc.js','utf8')+'\n'+readFileSync('worker/account.js','utf8');
rmSync('dist',{recursive:true,force:true});mkdirSync('dist/server',{recursive:true});mkdirSync('dist/.openai',{recursive:true});
writeFileSync('dist/server/index.js',source);copyFileSync('.openai/hosting.json','dist/.openai/hosting.json');
console.log('Built LifeArc worker with '+Object.keys(assets).length+' embedded assets.');
