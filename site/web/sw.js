const cacheName='lifearc-v2.7.0';
const files=['./story-rules.js','./components/photo-picker.js','./styles/feedback.css','./styles/pilot.css','./appearance.js','./focus-session.js','./focus-rules.js','./lifearc-mark-180.png','./lifearc-mark-192.png','./lifearc-mark-512.png',"./styles/tokens.css","./styles/components.css","./components/index.js","./components/icons.js",'./copy/en.js','./copy/index.js','./step1.css','./analytics.js','./analytics-rules.js','./experience.js','./experience-rules.js','./share-card.js','./community-rules.js','./community.js','./life-rules.js','./life-copy.js','./life-hub.js','./life.css','./calendar.js','./calendar-rules.js','./calendar.css','./couture.webp','./arc3.css','./arc2.js','./arc-rules.js','./arc2.css','./home.js','./home-rules.js','./home.css','./home-rooms.webp','./home-items.webp','./adventures.js','./adventure-rules.js','./adventures.css','./adventure-cover.webp','./','./index.html','./styles.css','./app.js','./era.js','./daily-hub.js','./public-progress.js','./public-progress.css','./daily-puzzles.js','./arc-world.js','./arc-world.css','./world-atlas.webp','./daily-hub.css','./era.css','./avatars.webp','./engine.js','./world-map.js','./world-map.css','./squad-live.js','./squad-live.css','./team-quests.js','./teams-preview.js','./teams-preview.css','./manifest.webmanifest','./icon.png','./icon-512.png'];
self.addEventListener('install',e=>e.waitUntil(caches.open(cacheName).then(c=>c.addAll(files)).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('lifearc-')&&k!==cacheName).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{
 const u=new URL(e.request.url);
 if(e.request.method!=='GET'||u.origin!==self.location.origin||u.pathname.startsWith('/api/'))return;
 const scope=new URL(self.registration.scope);
 if(!files.some(f=>new URL(f,scope).pathname===u.pathname))return;
 e.respondWith(fetch(e.request).catch(()=>caches.match(e.request).then(r=>r||Response.error())));
});
