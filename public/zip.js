// Assemble stored ZIPs from the delivered member headers. Browser and Node share the same writer.
(function(scope){
  'use strict';
  const decode=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0));
  function plan(entries,photos){
    const wanted=new Map(photos.map(p=>[p.id,p]));
    const folders=new Set();
    for(const p of photos){
      let prefix='';
      for(const dir of p.path.split('/').slice(0,-1)){
        prefix+=dir+'/';folders.add(prefix);
      }
    }
    let size=0,count=0;
    const files=[],central=[];
    for(const [name,id,local,cd] of entries){
      const p=wanted.get(id);
      if(id?!p:!folders.has(name))continue;
      if(p&&p.path!==name)throw Error('Record path mismatch');
      const head=decode(local),index=decode(cd);
      new DataView(index.buffer).setUint32(42,size,true);
      files.push({head,p});central.push(index);
      size+=head.length+(p?.size||0);
      if(p)count++;
    }
    if(!count||count!==photos.length)throw Error('Incomplete selection');
    const length=central.reduce((s,c)=>s+c.length,0);
    if(size+length+22>=4294967295||files.length>=65535)throw Error('Choose a smaller ZIP');
    const end=new Uint8Array(22),d=new DataView(end.buffer);
    d.setUint32(0,0x06054b50,true);
    d.setUint16(8,files.length,true);d.setUint16(10,files.length,true);
    d.setUint32(12,length,true);d.setUint32(16,size,true);
    return {files,central,end,size:size+length+22,photos:files.filter(x=>x.p).map(x=>x.p)};
  }
  async function* chunks(plan,load,onProgress=()=>{}){
    let done=0;
    const pending=[];
    function fill(){
      while(pending.length<5 && done+pending.length<plan.photos.length){
        const p=plan.photos[done+pending.length];
        pending.push(Promise.resolve().then(()=>load(p)).catch(error=>({error})));
      }
    }
    fill();
    for(const {head,p} of plan.files){
      yield head;
      if(p){
        const bytes=await pending.shift();
        if(bytes.error)throw bytes.error;
        if(bytes.length!==p.size)throw Error('Incomplete image '+p.id);
        done++;fill();
        yield bytes;
        onProgress(done,plan.photos.length);
      }
    }
    yield* plan.central;
    yield plan.end;
  }
  async function fetchBytes(p,signal,request=fetch){
    for(let trial=0;trial<3;trial++){
      signal?.throwIfAborted();
      try{
        const response=await request('/media/'+p.asset,{signal,cache:trial?'reload':'default'});
        if(!response.ok)throw Error('Cannot load '+p.id);
        const bytes=new Uint8Array(await response.arrayBuffer());
        const hash=await crypto.subtle.digest('SHA-256',bytes);
        if(Array.from(new Uint8Array(hash),x=>x.toString(16).padStart(2,'0')).join('')!==p.checksum)throw Error('Photo check failed for '+p.id);
        return bytes;
      }catch(err){
        if(trial===2||signal?.aborted)throw err;
        await new Promise(r=>setTimeout(r,500*(trial+1)));
      }
    }
  }
  const zip={plan,chunks,fetchBytes};
  if(typeof module==='object')module.exports=zip;else scope.RWZip=zip;
})(globalThis);

