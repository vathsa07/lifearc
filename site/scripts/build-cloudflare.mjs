import './build.mjs';
import {readFileSync,writeFileSync,mkdirSync,rmSync} from 'node:fs';
import {gzipSync} from 'node:zlib';
import {dirname} from 'node:path';
// Retain the same API and build; only independent deployment assets are changed.
const input=readFileSync('dist/server/index.js','utf8'),line=input.indexOf('\n');
const assets=JSON.parse(input.slice('const ASSETS='.length,line-1));
for(const [path,[mime,encoded]] of Object.entries(assets)){
 if(!/\.(js|html)$/.test(path))continue;
 let source=Buffer.from(encoded,'base64').toString('utf8').replaceAll('/signin-with-chatgpt','/auth/google');
 if(path==='/copy/en.js')source=source.replaceAll('Sign in with ChatGPT','Sign in with Google').replaceAll('ChatGPT account','Google account').replaceAll('ChatGPT identity','Google identity');
 if(path==='/index.html')source=source.replace('data-lifearc-mode="local"','data-lifearc-mode="local" data-lifearc-auth="google"');
 // Do not cache authenticated navigation HTML or an unauthenticated login page.
 if(path==='/sw.js')source=source.replace(/const cacheName='[^']+'/,"const cacheName='lifearc-cloudflare-v11'").replace("'./','./index.html',",'');
 assets[path]=[mime,Buffer.from(source).toString('base64')];
}
assets['/cloudflare-session.js']=['text/javascript; charset=utf-8',readFileSync('cloudflare/session.js').toString('base64')];
rmSync('cloudflare-build',{recursive:true,force:true});mkdirSync('cloudflare-build/public',{recursive:true});
// Only authenticated documents remain in Worker code. Everything else is a static
// asset (free static requests, no base64 decoding on Cloudflare's CPU budget).
const privateAssets={};
for(const [path,asset] of Object.entries(assets)){
 if(['/index.html','/analytics-admin.html'].includes(path)){privateAssets[path]=asset;continue}
 const out='cloudflare-build/public'+path;
 mkdirSync(dirname(out),{recursive:true});writeFileSync(out,Buffer.from(asset[1],'base64'));
}
const output='const ASSETS='+JSON.stringify(privateAssets)+';\n'+input.slice(line+1);
writeFileSync('cloudflare-build/legacy.js',output);
writeFileSync('cloudflare-build/worker.js',"import app, {pushCron} from './legacy.js';\nimport {makeCloudflareWorker} from '../cloudflare/auth.js';\nexport default {...makeCloudflareWorker(app), scheduled(event,env,ctx){ctx.waitUntil(pushCron(env,Date.now()));}};\n");
const zipped=gzipSync(output).length+gzipSync(readFileSync('cloudflare/auth.js')).length+gzipSync(readFileSync('web/copy/en.js')).length;
console.log('Independent Worker build estimate: '+Math.ceil(zipped/1024)+' KiB gzip (free Worker limit 3 MiB).');
if(zipped>3*1024*1024)throw Error('Worker exceeds free-tier compressed size');
