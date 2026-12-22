import {enhancePhotos} from './photo-picker.js';
import {t as tr} from '../copy/index.js';
import {icon,glyphIcon} from './icons.js';
export {icon};
const safe=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
// Markup helpers accept trusted static attributes; values and labels are escaped.
export const button=(label,variant='secondary',attrs='')=>'<button class="ui-button ui-'+variant+'" '+attrs+'>'+safe(label)+'</button>';
export const card=body=>'<section class="ui-card">'+body+'</section>';
export const listRow=body=>'<div class="ui-row">'+body+'</div>';
export const tabBar=(cls,label,body)=>'<nav class="'+cls+' ui-tabs" aria-label="'+safe(label)+'">'+body+'</nav>';
export const topBar=body=>'<header class="topbar ui-topbar">'+body+'</header>';
export const input=attrs=>'<input class="ui-input" '+attrs+'>';
export const toggle=attrs=>'<input class="ui-toggle" type="checkbox" '+attrs+'>';
export const bottomSheet=body=>'<div class="ui-sheet">'+body+'</div>';
export const toast=body=>'<div class="ui-toast" role="status">'+safe(body)+'</div>';
export const emptyState=body=>'<div class="ui-empty">'+icon('Inbox')+body+'</div>';
export const skeleton=()=>'<div class="ui-skeleton" aria-hidden="true"><i></i><i></i><i></i></div>';
export const badge=label=>'<span class="ui-badge">'+safe(label)+'</span>';

// Apply consistent presentation to existing dynamic views without altering their handlers,
// form fields, identifiers, visibility flags, user text, or game data.
const classes=[
 ['.primary,.arc2-primary,.life-primary,.step-primary,.home-primary,.adv-primary','ui-button ui-primary'],
 ['.secondary,.arc2-ghost,.step-tool,.life-secondary,.home-secondary,.adv-secondary','ui-button ui-secondary'],
 ['.plain,.simple-link,.life-link,.arc2-text-button','ui-button ui-text'],
 ['.card,.life-card,.step-hero,.step-week-card,.step-crew-card,.arc2-circle-hero,.arc2-section,.scratch-panel,.arc3-evolution-card,.arc3-season-stage,.closet-stage,.home-panel,.adv-card','ui-card'],
 ['.arc2-list-card,.life-habit-top,.step-extra,.step-row,.quest,.life-entry','ui-row'],
 ['input:not([type=checkbox]):not([type=radio]):not([type=file]):not([type=hidden]),select,textarea','ui-input'],
 ['input[type=checkbox]','ui-toggle'],
 ['.pill,.badge,.step-lock,.level-tag,.win-tag,.era-pill,.life-chip','ui-badge'],
 ['.arc2-empty,.life-empty,.scratch-empty,.home-empty,.adv-empty,.empty-state','ui-empty'],
 ['dialog','ui-sheet'],['#toast','ui-toast'],['.topbar','ui-topbar'],['.bottom','ui-tabs']
];
const iconSlots='.glyph,.iconbtn,.step-crew-icon,.arc2-list-icon,.arc2-quest-icon,.arc2-success-icon,.arc3-crest,.arc3-worn-crest,.clock-icon,.collect-glyph,.daily-feed-icon,.friend-icon,.home-gate-icon,.home-item-badge,.home-memory-symbol,.life-entry-icon,.life-cat,.lt-quest-icon,.qicon,.quest-icon,.reveal-glyph,.scratch-entry-icon,.positive-reactions button,.community-reactions button,.adv-reaction-row button,.adv-icon,.arc2-empty>span,.era-option>span,.step-week b,.fit-state,.community-tile>span,[data-action=skip],[data-close],.brandmark,.scratch-mark,.scratch-entry-icon,.scratch-revealed-card>span,.arc3-season-link>span:first-child,.arc3-evolution-link>b,.arc3-season-link>b,.life-month button,.scratch-month button,.arc2-list-card>span:first-child';
const symbols=/[\p{Extended_Pictographic}\u2302\u25A7\u25CE\u25CB\u2661\u2713\u2737\u2726\u2727\u2699\u00D7\u219B\u21BB\u2039\u203A\uFF0B]\uFE0F?/gu;
function upgradeIcons(el){
 for(const node of [...el.childNodes]){
  if(node.nodeType!==3)continue;
  const value=node.textContent;
  if(!value.trim())continue;
  let found=false,html='',last=0;
  for(const match of value.matchAll(symbols)){
   const svg=el.matches('.scratch-mark')?icon(match[0]==='✦'?'Check':match[0]==='▧'?'Circle':'Check'):glyphIcon(match[0]);if(!svg)continue;
   html+=safe(value.slice(last,match.index))+svg;last=match.index+match[0].length;found=true;
  }
  if(!found)continue;
  if(el.matches('button')&&!el.hasAttribute('aria-label')&&value.trim().replace(symbols,'').trim()===''){
   const labels={'💜':tr('design.heart'),'👏':tr('design.applaud'),'🔥':tr('design.cheer'),'🙌':tr('design.encourage'),'✨':tr('design.celebrate')};
   el.setAttribute('aria-label',labels[value.trim()]||el.title||tr('design.action'));
  }
  const tpl=document.createElement('template');tpl.innerHTML=html+safe(value.slice(last));node.replaceWith(tpl.content);
 }
}
function upgrade(root){
 if(!root?.querySelectorAll)return;
 enhancePhotos(root);
 const match=s=>[...(root.matches?.(s)?[root]:[]),...root.querySelectorAll(s)];
 for(const [selector,names] of classes)for(const el of match(selector))el.classList.add(...names.split(' '));
 for(const el of match(iconSlots))upgradeIcons(el);
 const loadingLabels=[tr('common.getting_ready'),tr('progress.loading_your_progress'),tr('community.opening_your_community'),tr('community.loading'),tr('today.opening_your_circle'),tr('crew.getting_your_adventure'),tr('public.loading')];
 for(const el of match('p[role=status],.life-card,.onboarding>.card,#public-progress p,.home-loading')){
  if(!loadingLabels.some(label=>el.textContent.trim()===label||el.querySelector('h1')?.textContent.trim()===label)||el.querySelector('.ui-skeleton')||el.nextElementSibling?.classList.contains('ui-skeleton'))continue;
  el.insertAdjacentHTML(el.matches('p')?'afterend':'beforeend',skeleton());
 }
}
export function mountDesign(){
 upgrade(document);
 // Only observe inserted nodes; legacy views continue to own all state and network actions.
 new MutationObserver(records=>{for(const r of records)for(const n of r.addedNodes){if(n.nodeType===1)upgrade(n);else if(n.nodeType===3&&r.target.matches?.(iconSlots))upgradeIcons(r.target)}}).observe(document.body,{childList:true,subtree:true});
 const banner=document.createElement('div');banner.className='ui-offline';banner.setAttribute('role','status');
 banner.innerHTML=icon('WifiOff')+'<span>'+safe(tr('design.offline'))+'</span>';
 document.body.prepend(banner);
 const sync=()=>{banner.hidden=navigator.onLine};sync();window.addEventListener('online',sync);window.addEventListener('offline',sync);
}
