import {t} from '../copy/index.js';
import {icon} from './icons.js';

const tr=k=>t('photoPicker.'+k);
const PREVIEWS=['arc2-preview','daily-photo-preview','instant-preview','progress-preview','proofpreview'];
const content=()=>'<div class="photo-stage"><span class="photo-corner top-left" aria-hidden="true"></span><span class="photo-corner top-right" aria-hidden="true"></span><span class="photo-corner bottom-left" aria-hidden="true"></span><span class="photo-corner bottom-right" aria-hidden="true"></span><div class="photo-placeholder"><span class="photo-art">'+icon('Camera')+'</span><strong>'+tr('title')+'</strong><small>'+tr('help')+'</small></div><div class="photo-preview-slot"></div><span class="photo-state" hidden role="status"></span></div><div class="photo-sources" role="group" aria-label="'+t('pilotFeedback.photoSource')+'"><button type="button" data-source="camera" class="photo-source-camera">'+icon('Camera')+'<span>'+tr('camera')+'</span></button><button type="button" data-source="gallery">'+icon('Image')+'<span>'+tr('gallery')+'</span></button></div><div class="photo-selection" hidden><span class="photo-selection-name"></span><button type="button" class="photo-clear" aria-label="'+tr('remove')+'">'+icon('X')+'<span>'+tr('remove')+'</span></button></div>';
export const photoPickerMarkup=content;

// Enhance existing inputs instead of replacing their IDs, form names,
// required constraints or the original image-processing/consent handlers.
export function enhancePhotos(root){
 if(!root?.querySelectorAll)return;
 const inputs=[...(root.matches?.('input[type=file][accept*="image"]')?[root]:[]),...root.querySelectorAll('input[type=file][accept*="image"]')];
 for(const input of inputs){
  if(input.dataset.photoPicker)continue;
  input.dataset.photoPicker='true';
  const label=input.closest('label'),form=input.form||input.closest('form')||input.closest('dialog');
  const existing=form?PREVIEWS.map(id=>form.querySelector('#'+id)).find(Boolean):null;
  // Interactive buttons must not be nested inside a label.
  if(label){
   const group=document.createElement('div');
   for(const attr of label.attributes)if(attr.name!=='for')group.setAttribute(attr.name,attr.value);
   group.classList.add('photo-picker-shell');
   label.replaceWith(group);
   while(label.firstChild)group.append(label.firstChild);
   if(group.classList.contains('daily-upload')){
    for(const el of [...group.children])if(el!==input&&el.tagName==='SPAN')el.remove();
   }
  }
  input.classList.add('photo-native-input');
  input.tabIndex=-1;
  input.setAttribute('aria-label',t('pilotFeedback.addPhoto'));
  const control=document.createElement('div');control.className='photo-picker photo-picker-v2';
  control.innerHTML=content();
  input.insertAdjacentElement('afterend',control);
  const slot=control.querySelector('.photo-preview-slot'),placeholder=control.querySelector('.photo-placeholder'),status=control.querySelector('.photo-state'),selection=control.querySelector('.photo-selection'),name=control.querySelector('.photo-selection-name'),clear=control.querySelector('.photo-clear'),camera=control.querySelector('[data-source="camera"]'),gallery=control.querySelector('[data-source="gallery"]');
  // Keep legacy preview elements (including prefilled public photos) and all
  // original IDs alive; only their presentation and placement change.
  const preview=existing||document.createElement('div');
  if(existing)slot.append(existing);else{preview.className='photo-local-preview';slot.append(preview)}
  let version=0,pending=false,objectURL='';
  const revoke=()=>{if(objectURL){URL.revokeObjectURL(objectURL);objectURL=''}};
  function sync(){
   const file=input.files?.[0],img=preview.querySelector('img'),hasImage=!!img,detail=hasImage?null:preview.textContent.trim();
   const selected=!!file||hasImage;
   control.dataset.selected=String(selected);control.dataset.hasImage=String(hasImage);
   placeholder.hidden=hasImage;
   // The original preview text is visible under the frame (errors/proof receipts).
   status.hidden=!pending||hasImage||!!detail;
   status.textContent=pending?tr('preparing'):'';
   selection.hidden=!selected;
   name.textContent=file?.name||(hasImage?tr('existingPhoto'):'');
   clear.hidden=!file; // Prefilled public photo can be replaced, but no stale removal.
   camera.querySelector('span').textContent=selected?tr('retake'):tr('camera');
   gallery.querySelector('span').textContent=selected?tr('replace'):tr('gallery');
   if(detail&&!pending)control.dataset.previewMessage='true';else delete control.dataset.previewMessage;
  }
  // When the original compression/validation handler finishes, use its
  // processed preview rather than holding a second original-image copy.
  if(existing)new MutationObserver(()=>{
   if(preview.querySelector('img')||preview.textContent.trim())pending=false;
   sync();
  }).observe(preview,{childList:true,subtree:true,characterData:true});
  function genericPreview(file){
   if(!file||file.size>10*1024*1024)return;
   const n=version,url=URL.createObjectURL(file),img=document.createElement('img');objectURL=url;
   img.alt=tr('previewAlt');img.decoding='async';
   img.onload=()=>{if(n!==version)return;pending=false;revoke();sync()};
   img.onerror=()=>{if(n!==version)return;pending=false;revoke();img.remove();preview.textContent=tr('previewUnavailable');sync()};
   img.src=url;preview.append(img);
  }
  sync();
  control.querySelector('.photo-sources').addEventListener('click',ev=>{
   const source=ev.target.closest('button[data-source]');if(!source||input.disabled)return;
   if(source.dataset.source==='camera')input.setAttribute('capture','environment');else input.removeAttribute('capture');
   input.click();
  });
  clear.addEventListener('click',()=>{
   if(input.disabled||!input.files?.length)return;
   input.value='';input.dispatchEvent(new Event('change',{bubbles:true}));camera.focus();
  });
  input.addEventListener('change',()=>{
   version++;revoke();const file=input.files?.[0];pending=!!file&&!!existing;
   // Preserve form processing: original bubbling change listeners still run.
   preview.replaceChildren();
   if(!existing&&file)genericPreview(file);
   sync();
  });
  input.addEventListener('cancel',()=>queueMicrotask(()=>{if(!input.files?.length)pending=false;sync()}));
  input.addEventListener('invalid',()=>camera.focus());
  // Revoke raw local preview URL if the enclosing dialog closes while decoding.
  input.closest('dialog')?.addEventListener('close',()=>{version++;revoke()},{once:true});
 }
}
