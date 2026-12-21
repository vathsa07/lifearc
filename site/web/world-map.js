import {t as tr} from './copy/index.js';
// Owner-controlled pilot: no location is sent to LifeArc or stored.
export function osmPositionUrl(lat, lon, accuracy=0) {
  if(!Number.isFinite(lat)||!Number.isFinite(lon)||Math.abs(lat)>85||Math.abs(lon)>180) throw new RangeError(tr("map.location_outside_map_coverage"));
  const span=Math.max(.0025, Math.min(.08, Math.max(0,accuracy)/55000));
  const west=Math.max(-180,lon-span), east=Math.min(180,lon+span);
  const south=Math.max(-85,lat-span), north=Math.min(85,lat+span);
  const q=new URLSearchParams({bbox:[west,south,east,north].join(','),layer:'mapnik',marker:[lat,lon].join(',')});
  return 'https://www.openstreetmap.org/export/embed.html?'+q;
}
export function mountWorldMap(doc=document, nav=navigator) {
  const app=doc.getElementById('app');
  if(!app || doc.getElementById('world-map-dialog')) return;
  const panel=doc.createElement('dialog');
  panel.id='world-map-dialog';panel.setAttribute('aria-labelledby','world-map-title');
  panel.innerHTML=("<div class=\"map-heading\"><h2 id=\"world-map-title\">"+tr("map.world_map")+"</h2><button class=\"map-close\" type=\"button\" aria-label=\""+tr("map.close_map")+"\">×</button></div><div class=\"map-body\"><p class=\"map-note\">"+tr("map.enable_gps_to_see_your_position_coordinates")+"</p><div class=\"map-controls\"><button class=\"map-start\" type=\"button\">"+tr("map.enable_live_map")+"</button><button class=\"map-stop\" type=\"button\" disabled>"+tr("map.stop_location")+"</button></div><p class=\"map-status\" role=\"status\">"+tr("map.location_off")+"</p><div class=\"map-view\" hidden></div><a class=\"map-external\" hidden target=\"_blank\" rel=\"noopener noreferrer\">"+tr("map.open_full_map_in_openstreetmap")+"</a><a class=\"map-attribution\" href=\"https://www.openstreetmap.org/copyright\" target=\"_blank\" rel=\"noopener noreferrer\">"+tr("map.openstreetmap_contributors")+"</a></div>");
  doc.body.append(panel);
  const q=s=>panel.querySelector(s);
  const status=q('.map-status'), view=q('.map-view'), start=q('.map-start'), stop=q('.map-stop'), external=q('.map-external');
  let opener=null, watch=null, frame=null, lastUpdate=0, generation=0, lastPosition=null;
  const expand=on=>{if(on&&!panel.open){panel.showModal();q('.map-close').focus()}else if(!on&&panel.open)panel.close()};
  const updateControls=on=>{start.disabled=on;stop.disabled=!on;};
  const clear=(message=tr("map.location_off"))=>{
    generation++; if(watch!==null) nav.geolocation?.clearWatch(watch);
    watch=null; lastUpdate=0; lastPosition=null;frame?.remove();frame=null;view.hidden=true;external.hidden=true;external.removeAttribute('href');
    status.textContent=message;updateControls(false);
  };
  const begin=()=>{
    if(!nav.geolocation || !globalThis.isSecureContext){status.textContent=tr("map.location_needs_an_https_browser_with_location");return;}
    if(watch!==null)return;
    const token=++generation;updateControls(true);status.textContent=tr("map.waiting_for_location_permission_gps");
    try{
      watch=nav.geolocation.watchPosition(pos=>{
        if(token!==generation || doc.hidden)return;
        const {latitude,longitude,accuracy}=pos.coords;
        if(!Number.isFinite(accuracy)){status.textContent=tr("map.waiting_for_a_usable_gps_reading");return;}
        status.textContent=tr("map.location_estimate")+Math.round(accuracy)+tr("map.m_not_proof_of_attendance");
        const now=Date.now();
        if(lastPosition && now-lastUpdate<20000)return;
        let url;
        try{url=osmPositionUrl(latitude,longitude,accuracy)}catch{status.textContent=tr("map.location_outside_map_coverage_2");return;}
        lastPosition={latitude,longitude};lastUpdate=now;
        if(!frame){frame=doc.createElement('iframe');frame.title=tr("map.current_approximate_position_on_openstreetmap");frame.referrerPolicy='no-referrer';frame.allow=tr("map.geolocation_none");frame.setAttribute('sandbox','allow-scripts allow-same-origin');view.append(frame);}
        frame.src=url;external.href='https://www.openstreetmap.org/?mlat='+encodeURIComponent(latitude)+'&mlon='+encodeURIComponent(longitude)+'#map=16/'+encodeURIComponent(latitude)+'/'+encodeURIComponent(longitude);external.hidden=false;view.hidden=false;
      },err=>{
        if(token!==generation)return;
        clear(err.code===1?tr("map.location_unavailable_or_permission_denied_no_tracking"):tr("map.location_lost_try_again_when_ready"));
      },{enableHighAccuracy:true,maximumAge:10000,timeout:20000});
    }catch{clear(tr("map.location_unavailable"));}
  };
  doc.addEventListener('click',ev=>{const btn=ev.target.closest('[data-open-map]');if(btn){opener=btn;expand(true)}});
  q('.map-close').addEventListener('click',()=>expand(false));
  panel.addEventListener('close',()=>{clear();if(opener?.isConnected)opener.focus();opener=null});
  start.addEventListener('click',begin);stop.addEventListener('click',()=>clear());
  doc.addEventListener('visibilitychange',()=>{if(doc.hidden)clear(tr("map.location_stopped_re_enable_when_needed"));});
  globalThis.addEventListener('pagehide',()=>clear());
  // Keep the widget out of onboarding and signed-out screens.
  const sync=()=>{if(!app.querySelector('.shell .topbar')){clear();expand(false)}};
  new MutationObserver(sync).observe(app,{childList:true,subtree:true});sync();
}
if(typeof document!=='undefined') mountWorldMap();

