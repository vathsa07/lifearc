import {writeFileSync,existsSync} from 'node:fs';
const [origin,databaseId,bucket]=process.argv.slice(2);
if(!origin||!/^https:\/\/[a-z0-9.-]+\.workers\.dev$/.test(origin)||!/^([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})$/i.test(databaseId||'')||(bucket&&!/^[a-z0-9-]{3,63}$/.test(bucket))){
 console.error('Usage: npm run configure:cloudflare -- https://lifearc-pilot.YOUR-SUBDOMAIN.workers.dev D1_UUID [R2_BUCKET]');process.exit(1)
}
if(existsSync('wrangler.jsonc')){console.error('wrangler.jsonc already exists. Review it before changing settings.');process.exit(1)}
const settings={
 name:'lifearc-pilot',main:'cloudflare-build/worker.js',compatibility_date:'2026-12-22',workers_dev:true,preview_urls:false,keep_vars:true,
 assets:{directory:'./cloudflare-build/public',binding:'PUBLIC_ASSETS',html_handling:'none',run_worker_first:true},
 triggers:{crons:['*/5 * * * *']},
 ai:{binding:'AI'},
 ratelimits:[{name:'COACH_RATE',namespace_id:'27112601',simple:{limit:4,period:60}}],
 vars:{APP_ORIGIN:origin,PILOT_MAX_USERS:'100'},
 d1_databases:[{binding:'DB',database_name:'lifearc-pilot-db',database_id:databaseId,migrations_dir:'drizzle'}],
 ...(bucket?{r2_buckets:[{binding:'PHOTOS',bucket_name:bucket}]}:{})
};
// Use assets-first for public files, but guaranteed Worker routing for auth and API.
settings.assets.run_worker_first=['/','/index.html','/api/*','/auth/*','/admin/*','/analytics-admin.html','/signin-with-chatgpt'];
writeFileSync('wrangler.jsonc',JSON.stringify(settings,null,2)+'\n',{flag:'wx'});
console.log('Created private wrangler.jsonc. Google callback: '+origin+'/auth/google/callback');
