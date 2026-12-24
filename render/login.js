(async()=>{
 const form=document.getElementById('access'),notice=document.getElementById('loginStatus');
 const button=form.querySelector('button'),input=form.querySelector('input[type=password]');
 let auth='';
 try{
   if(!navigator.serviceWorker)throw Error();
   await navigator.serviceWorker.register('/sw.js');
   await navigator.serviceWorker.ready;
   if(!navigator.serviceWorker.controller)await new Promise(r=>navigator.serviceWorker.addEventListener('controllerchange',r,{once:true}));
   navigator.serviceWorker.addEventListener('message',e=>{
     if(e.data==='delivery-access')e.ports[0].postMessage(auth);
   });
   const ch=new MessageChannel();
   navigator.serviceWorker.controller.postMessage('page-id',[ch.port2]);
   window.deliveryPage=await new Promise(r=>ch.port1.onmessage=e=>r(e.data));
   button.disabled=false;
   notice.textContent='';
 }catch{
   notice.textContent='Use a regular browser window or open the direct library below.';return;
 }
 form.onsubmit=async e=>{
   e.preventDefault();button.disabled=true;
   notice.textContent='Checking access…';
   try{
     auth='Basic '+btoa('client:'+input.value);
     const r=await fetch('/delivery.json',{cache:'no-store'});
     if(!r.ok)throw Error(r.status===401?'Check the password and try again.':'Could not connect. Try the direct library.');
     const catalog=await r.json();
     if(!catalog.photos?.length)throw Error('The library is unavailable.');
     window.initialDelivery=catalog;
     // Native download navigations may not expose a service worker client ID.
     // Keep private single-file requests in this tab and save their response locally.
     document.addEventListener('click',async event=>{
       const a=event.target.closest('a[download]');
       if(!a||a.protocol==='blob:')return;
       event.preventDefault();
       try{
         const file=await fetch(a.href);
         if(!file.ok)throw Error();
         const link=document.createElement('a');
         link.href=URL.createObjectURL(await file.blob());
         link.download=a.download;link.click();
         setTimeout(()=>URL.revokeObjectURL(link.href),60000);
       }catch{alert('File unavailable. Please try the download again.')}
     });
     input.value='';form.remove();
     document.getElementById('portal').hidden=false;
     const script=document.createElement('script');script.src='/client.js';document.body.append(script);
   }catch(err){auth='';notice.textContent=err.message;button.disabled=false}
 };
})();
