// Only the signed-in tab holds the credential. Ask it again after a service worker restart.
self.addEventListener('message',event=>{
  if(event.data==='page-id')event.ports[0].postMessage(event.source.id);
});
self.privateReader=async id=>{
  const page=await self.clients.get(id);
  if(!page)throw Error('Keep the gallery open');
  const channel=new MessageChannel();
  const auth=await new Promise((resolve,reject)=>{
    const timer=setTimeout(()=>reject(Error('Please sign in again')),8000);
    channel.port1.onmessage=e=>{clearTimeout(timer);resolve(e.data);channel.port1.close()};
    page.postMessage('delivery-access',[channel.port2]);
  });
  if(!auth)throw Error('Login required');
  return (path,options={})=>fetch(self.deliveryHost+path,{method:'POST',body:auth,
    cache:'no-store',credentials:'omit',redirect:'error',referrerPolicy:'no-referrer',signal:options.signal});
};
self.addEventListener('fetch',event=>{
  const url=new URL(event.request.url);
  if(url.origin!==self.location.origin || !/^\/(media\/|thumb\/|delivery\.json$|layout\.json$|report\.xlsx$)/.test(url.pathname))return;
  event.respondWith((async()=>{
    try{
      const read=await self.privateReader(event.clientId);
      const response=await read(url.pathname);
      if(!response.ok)return new Response('',{status:response.status});
      return new Response(response.body,{headers:{'Content-Type':response.headers.get('Content-Type')||'application/octet-stream',
        'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'}});
    }catch{return new Response('',{status:503})}
  })());
});
