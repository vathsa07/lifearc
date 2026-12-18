// Owner-controlled pilot: no location is sent to LifeArc or stored.
export function osmPositionUrl(lat, lon, accuracy=0) {
  if(!Number.isFinite(lat)||!Number.isFinite(lon)||Math.abs(lat)>85||Math.abs(lon)>180) throw new RangeError('Location outside map coverage');
  const span=Math.max(.0025, Math.min(.08, Math.max(0,accuracy)/55000));
  const west=Math.max(-180,lon-span), east=Math.min(180,lon+span);
  const south=Math.max(-85,lat-span), north=Math.min(85,lat+span);
  const q=new URLSearchParams({bbox:[west,south,east,north].join(','),layer:'mapnik',marker:[lat,lon].join(',')});
  return 'https://www.openstreetmap.org/export/embed.html?'+q;
}
export function mountWorldMap(doc=document, nav=navigator) {
  const app=doc.getElementById('app');
  if(!app || doc.getElementById('world-map')) return;
  const el=doc.createElement('aside');
  el.id='world-map'; el.hidden=true; el.setAttribute('aria-label','Private live map');
  el.innerHTML='<button class="map-toggle" type="button" aria-label="Open live map" aria-expanded="false">◎<span>Map</span></button><div class="map-panel" hidden><div class="map-heading"><strong>World map</strong><button class="map-close" type="button" aria-label="Collapse map">×</button></div><p class="map-note">Turn on location to display your position on an OpenStreetMap map. Your coordinates will be sent to OpenStreetMap, not LifeArc or other players. Stop anytime.</p><div class="map-controls"><button class="map-start" type="button">Enable live map</button><button class="map-stop" type="button" disabled>Stop location</button></div><p class="map-status" role="status">Location off</p><div class="map-view" hidden></div><a class="map-attribution" href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">© OpenStreetMap contributors</a></div>';
  doc.body.append(el);
  const q=s=>el.querySelector(s);
  const panel=q('.map-panel'), status=q('.map-status'), view=q('.map-view'), start=q('.map-start'), stop=q('.map-stop'), toggle=q('.map-toggle');
  let watch=null, frame=null, lastUpdate=0, generation=0, lastPosition=null;
  const expand=on=>{panel.hidden=!on&&!el.classList.contains('tracking');el.classList.toggle('expanded',on);toggle.setAttribute('aria-expanded',String(on));if(on) q('.map-close').focus();};
  const updateControls=on=>{start.disabled=on;stop.disabled=!on;el.classList.toggle('tracking',on);panel.hidden=!on&&!el.classList.contains('expanded');};
  const clear=(message='Location off')=>{
    generation++; if(watch!==null) nav.geolocation?.clearWatch(watch);
    watch=null; lastUpdate=0; lastPosition=null;frame?.remove();frame=null;view.hidden=true;
    status.textContent=message;updateControls(false);toggle.classList.remove('live');
  };
  const begin=()=>{
    if(!nav.geolocation || !globalThis.isSecureContext){status.textContent='Location needs an HTTPS browser with location access.';return;}
    if(watch!==null)return;
    const token=++generation;updateControls(true);status.textContent='Waiting for location permission / GPS…';
    try{
      watch=nav.geolocation.watchPosition(pos=>{
        if(token!==generation || doc.hidden)return;
        const {latitude,longitude,accuracy}=pos.coords;
        if(!Number.isFinite(accuracy)){status.textContent='Waiting for a usable GPS reading';return;}
        status.textContent='Location estimate · ±'+Math.round(accuracy)+' m. Not proof of attendance.';
        const now=Date.now();
        if(lastPosition && now-lastUpdate<20000)return;
        let url;
        try{url=osmPositionUrl(latitude,longitude,accuracy)}catch{status.textContent='Location outside map coverage.';return;}
        lastPosition={latitude,longitude};lastUpdate=now;
        if(!frame){frame=doc.createElement('iframe');frame.title='Current approximate position on OpenStreetMap';frame.referrerPolicy='no-referrer';frame.allow="geolocation 'none'";frame.setAttribute('sandbox','allow-scripts allow-same-origin');view.append(frame);}
        frame.src=url;view.hidden=false;toggle.classList.add('live');
      },err=>{
        if(token!==generation)return;
        clear(err.code===1?'Location unavailable or permission denied. No tracking is active.':'Location lost. Try again when ready.');
      },{enableHighAccuracy:true,maximumAge:10000,timeout:20000});
    }catch{clear('Location unavailable.');}
  };
  toggle.addEventListener('click',()=>expand(!el.classList.contains('expanded')));
  q('.map-close').addEventListener('click',()=>{expand(false);toggle.focus();});
  start.addEventListener('click',begin);stop.addEventListener('click',()=>clear());
  doc.addEventListener('visibilitychange',()=>{if(doc.hidden)clear('Location stopped. Re-enable when needed.');});
  globalThis.addEventListener('pagehide',()=>clear());
  // Keep the widget out of onboarding and signed-out screens.
  const sync=()=>{const ready=Boolean(app.querySelector('.shell .topbar'));if(!ready){clear();expand(false);}el.hidden=!ready;};
  new MutationObserver(sync).observe(app,{childList:true,subtree:true});sync();
}
if(typeof document!=='undefined') mountWorldMap();
