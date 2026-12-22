import {t as tr} from './copy/index.js';
import {ARC_FASHION} from './arc-rules.js';
// The image intentionally excludes habit names, notes, usernames, amounts, photographs and locations.
let current=null,dialog=null,objectUrl='',file=null,revision=0,look=()=>({fit:'iris',model:'female'});
export function configureShareCard(provider){look=provider}
function release(){revision++;if(objectUrl)URL.revokeObjectURL(objectUrl);objectUrl='';file=null;current=null;if(dialog)dialog.innerHTML=''}
function image(src){return new Promise((resolve,reject)=>{const img=new Image();img.onload=()=>resolve(img);img.onerror=reject;img.src=src})}
async function renderCard(info){
 const canvas=document.createElement('canvas');canvas.width=1080;canvas.height=1350;const c=canvas.getContext('2d'),w=canvas.width,h=canvas.height;
 const bg=c.createLinearGradient(0,0,w,h);bg.addColorStop(0,'#261638');bg.addColorStop(.58,'#51346a');bg.addColorStop(1,'#18121f');c.fillStyle=bg;c.fillRect(0,0,w,h);
 const glow=c.createRadialGradient(780,690,40,780,690,555);glow.addColorStop(0,'#bc94e685');glow.addColorStop(1,'#61428b00');c.fillStyle=glow;c.fillRect(0,0,w,h);
 c.strokeStyle='#d6b8f655';c.lineWidth=3;c.strokeRect(47,47,w-94,h-94);
 c.fillStyle='#f8e7ff';c.font='700 60px system-ui';c.fillText(tr("share.brandStart"),86,142);c.fillStyle='#d5b5ff';c.fillText(tr("share.arc"),178,142);
 c.font='600 22px system-ui';c.fillStyle='#dfccd6';c.fillText(tr("share.small_steps_big_things"),86,203);
 c.strokeStyle='#e3c8f133';c.beginPath();c.moveTo(87,230);c.lineTo(990,230);c.stroke();
 const goal=info.goal===true,amount=goal?'✦':String(Math.max(0,Math.min(9999,Number(info.streak)||0))),unit=info.frequency==='weekly'?tr("share.week"):info.challenge?tr("share.day"):tr("share.day");
 c.fillStyle='#f7e4b6';c.font='800 '+(amount.length>3?220:292)+'px system-ui';c.fillText(amount,72,545);
 c.fillStyle='#fff2fa';c.font='800 55px system-ui';c.fillText(goal?tr("share.goal_complete"):unit+' '+(info.challenge?tr("share.check_ins"):tr("share.streak")),86,630);
 c.font='500 34px system-ui';c.fillStyle='#e8d9eb';c.fillText(goal?tr("share.i_did_the_little_things"):tr("share.i_kept_showing_up"),86,688);
 // Personalised cosmetic art from original LifeArc assets, not the user's photo.
 try{const p=look(),fit=ARC_FASHION.find(x=>x.id===p.fit)||ARC_FASHION[0],img=await image(fit.atlas==='couture'?'/couture.webp':'/avatars.webp'),cw=img.naturalWidth/3,ch=img.naturalHeight/2,sx=fit.x/100*2*cw,sy=p.model==='male'?ch:0;c.save();c.beginPath();c.roundRect(475,728,519,500,34);c.clip();c.drawImage(img,sx,sy,cw,ch,475,728,519,500);c.restore()}catch{}
 c.fillStyle='#e2bfdc';c.font='600 38px system-ui';c.fillText(tr("share.progress"),86,865);c.fillText(tr("share.over"),86,918);c.fillText(tr("share.perfection"),86,971);
 c.fillStyle='#f8e3af';c.font='700 43px system-ui';c.fillText(tr("share.clocked_it"),86,1163);
 c.fillStyle='#cdb6d9';c.font='500 22px system-ui';c.fillText(tr("share.lifearc_my_real_life_progress"),86,1257);
 return await new Promise((resolve,reject)=>canvas.toBlob(blob=>blob?resolve(blob):reject(Error(tr("share.image_export_unavailable"))),'image/png'))
}
async function show(info){
 if(!info.goal&&(!Number.isFinite(info.streak)||info.streak<1))return;
 release();const n=revision;current=info;
 if(!dialog){dialog=document.createElement('dialog');dialog.className='life-dialog share-dialog';document.body.append(dialog);dialog.addEventListener('close',release)}
 dialog.innerHTML=("<div class=\"life-dialog-head\"><h2>"+tr("share.share_your_progress")+"</h2><button type=\"button\" class=\"iconbtn\" data-share-card=\"close\" aria-label=\""+tr("share.close")+"\">×</button></div><div class=\"share-card-preview\" role=\"status\">"+tr("share.creating_your_card")+"</div><p class=\"life-meta\">"+tr("share.only_the_milestone_is_included_no_names")+"</p><div class=\"community-buttons\"><button class=\"life-primary\" data-share-card=\"share\" disabled>"+tr("share.share_image")+"</button><button class=\"secondary\" data-share-card=\"download\" disabled>"+tr("share.save_png")+"</button></div><p class=\"share-card-status\" role=\"status\"></p>");if(!dialog.open)dialog.showModal();
 try{const blob=await renderCard(info);if(n!==revision)return;file=new File([blob],"lifearc-milestone.png",{type:'image/png'});objectUrl=URL.createObjectURL(blob);dialog.querySelector('.share-card-preview').innerHTML='<img alt="'+tr("share.imageAlt")+'" src="'+objectUrl+'">';dialog.querySelector('[data-share-card=download]').disabled=false;const share=dialog.querySelector('[data-share-card=share]');share.disabled=false;if(!navigator.canShare?.({files:[file]}))share.textContent=tr("share.copy_app_link")}
 catch(ex){if(n===revision)dialog.querySelector('.share-card-status').textContent=tr("errors.share_could_not_generate_an_image_on_this")}
}
document.addEventListener('life-share-habit',ev=>show(ev.detail));
document.addEventListener('click',async ev=>{const b=ev.target.closest('button[data-share-card]');if(!b||b.disabled)return;const action=b.dataset.shareCard;if(action==='close'){dialog?.close();return}if(!file||!objectUrl)return;const status=dialog.querySelector('.share-card-status');
 if(action==='download'){const a=document.createElement('a');a.href=objectUrl;a.download=file.name;a.click();status.textContent=tr("share.save_the_image_and_share_it_in")}
 else if(action==='share'){try{if(navigator.canShare?.({files:[file]})){await navigator.share({files:[file],title:tr("share.my_lifearc_milestone"),text:tr("share.small_steps_big_things")});status.textContent=tr("share.share_sheet_completed")}else if(navigator.clipboard){await navigator.clipboard.writeText(location.origin);status.textContent=tr("share.app_link_copied_save_the_png_to")}else{status.textContent=tr("share.save_png_then_attach_it_in_your")}}catch(ex){if(ex.name!=='AbortError')status.textContent=tr("share.sharing_unavailable_save_the_png_instead")}}
});
