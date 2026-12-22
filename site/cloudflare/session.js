// Runs before app modules. Prevent local data crossing account boundaries on shared phones.
(() => {
 const key='lifearc.cloudflare.account';
 const account=document.querySelector('meta[name="lifearc-account"]')?.content||'';
 try{
  if(!account||localStorage.getItem(key)!==account){
   for(const k of Object.keys(localStorage))if(k.startsWith('lifearc'))localStorage.removeItem(k);
   for(const k of Object.keys(sessionStorage))if(k.startsWith('lifearc'))sessionStorage.removeItem(k);
   if(account)localStorage.setItem(key,account);
  }
 }catch{}
})();
