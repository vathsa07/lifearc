import {t} from '../copy/index.js';
import {icon} from './icons.js';

// Enhance existing inputs rather than replacing their IDs, form names, validation,
// or image-processing handlers. Source selection is always a user gesture.
export function enhancePhotos(root){
 if(!root?.querySelectorAll)return;
 const inputs=[...(root.matches?.('input[type=file][accept*="image"]')?[root]:[]),...root.querySelectorAll('input[type=file][accept*="image"]')];
 for(const input of inputs){
  if(input.dataset.photoPicker)continue;
  input.dataset.photoPicker='true';
  // A real interactive button must not be nested inside a label.
  const label=input.closest('label');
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
  const control=document.createElement('div');control.className='photo-picker';
  control.innerHTML='<button class="photo-add" type="button" aria-expanded="false">'+icon('Plus')+'<span></span></button><div class="photo-sources" hidden role="group" aria-label="'+t('pilotFeedback.photoSource')+'"><button type="button" data-source="camera">'+icon('Camera')+'<span>'+t('pilotFeedback.camera')+'</span></button><button type="button" data-source="gallery">'+icon('Image')+'<span>'+t('pilotFeedback.gallery')+'</span></button></div>';
  input.insertAdjacentElement('afterend',control);
  const add=control.querySelector('.photo-add'),sources=control.querySelector('.photo-sources');
  function sync(){add.querySelector('span').textContent=t(input.files?.length?'pilotFeedback.changePhoto':'pilotFeedback.addPhoto')}
  function expand(value){sources.hidden=!value;add.setAttribute('aria-expanded',String(value))}
  sync();
  add.addEventListener('click',()=>expand(sources.hidden));
  sources.addEventListener('click',ev=>{
   const source=ev.target.closest('button[data-source]');if(!source)return;
   if(source.dataset.source==='camera')input.setAttribute('capture','environment');else input.removeAttribute('capture');
   expand(false);input.click();
  });
  input.addEventListener('change',()=>{sync();expand(false)});
  input.addEventListener('cancel',()=>queueMicrotask(sync));
  input.addEventListener('invalid',()=>{expand(true);add.focus()});
 }
}
