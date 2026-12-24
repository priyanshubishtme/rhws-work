importScripts('/zip.js');
self.addEventListener('install',event=>event.waitUntil(self.skipWaiting()));
self.addEventListener('activate',event=>event.waitUntil(self.clients.claim()));
const jobs=new Map();
self.addEventListener('message',event=>{
  if(event.data?.cancel)jobs.get(event.data.cancel)?.abort();
});
self.addEventListener('fetch',event=>{
  const path=new URL(event.request.url);
  if(path.origin!==self.location.origin||path.pathname!=='/make-zip'||event.request.method!=='POST')return;
  event.respondWith(serve(event.request,event.clientId));
});
async function serve(request,clientId){
  const f=await request.formData();
  const key=f.get('key'),channel=new BroadcastChannel(key),job=new AbortController();
  jobs.set(key,job);
  const notify=(message)=>channel.postMessage(message);
  const finish=()=>{jobs.delete(key);channel.close()};
  try{
    const ids=new Set(f.get('ids').split(','));
    const read=self.privateReader?await self.privateReader(f.get('page')||clientId):fetch;
    const [catalog,index]=await Promise.all(['/delivery.json','/layout.json'].map(f=>read(f).then(r=>r.json())));
    const photos=catalog.photos.filter(p=>ids.has(p.id));
    if(photos.length!==ids.size)throw Error('Missing records');
    const plan=RWZip.plan(index,photos);
    const source=RWZip.chunks(plan,p=>RWZip.fetchBytes(p,job.signal,read),(done,total)=>{
      if(done===1||done%4===0||done===total)notify({done,total});
    });
    const stream=new ReadableStream({
      async pull(controller){
        try{
          job.signal.throwIfAborted();
          const item=await source.next();
          if(item.done){controller.close();notify({complete:true});finish()}
          else controller.enqueue(item.value);
        }catch(e){controller.error(e);notify({error:e.message});job.abort();finish()}
      },
      cancel(){notify({error:'Download stopped'});job.abort();finish()}
    });
    const name=String(f.get('name')).replace(/[^a-zA-Z0-9._-]/g,'_');
    return new Response(stream,{headers:{'Content-Type':'application/zip','Content-Length':String(plan.size),
      'Content-Disposition':'attachment; filename="'+name+'"','Cache-Control':'no-store'}});
  }catch(e){notify({error:e.message});finish();return new Response('Unable to create ZIP',{status:500})}
}
