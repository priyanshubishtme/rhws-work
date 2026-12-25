// Used by both Cloudflare download paths. Never mutate the delivered ZIP templates.
(function(scope){
  'use strict';
  const originals=new WeakMap();
  function update(catalog,p,change){
    if(!originals.has(p))originals.set(p,{...p});
    const oldSize=p.size;
    delete p.revision;
    delete p.crc;
    delete p.updated;
    Object.assign(p,originals.get(p));
    if(change){
      Object.assign(p,change);
      p.asset=p.id+'~'+p.revision+'.jpg';
      p.changed=true;
      p.note='Replaced on '+new Date(p.updated).toLocaleString()+'. The Excel report describes the original delivery.';
    }
    const archive=catalog.archives.find(a=>a.file===p.file);
    archive.size+=p.size-oldSize;
    delete archive.checksum;
  }
  async function list(){
    const response=await fetch('/changes.json',{cache:'no-store'});
    if(!response.ok)throw Error('Cannot check photo updates. Reload and try again.');
    return new Map((await response.json()).map(item=>[item.id,item]));
  }
  async function apply(catalog){
    const edits=await list();
    for(const p of catalog.photos)if(edits.has(p.id))update(catalog,p,edits.get(p.id));
    return catalog;
  }
  async function selection(rows){
    // Snapshot the latest rows after the save dialog, even on a long-lived tab.
    const edits=await list();
    return rows.map(p=>{
      const original=originals.get(p)||p;
      const edit=edits.get(p.id);
      return edit?{...original,...edit,asset:p.id+'~'+edit.revision+'.jpg'}:{...original};
    });
  }
  function fixHeader(data,offset,p){
    const view=new DataView(data.buffer,data.byteOffset,data.byteLength);
    if(view.getUint16(offset-6,true)!==0)throw Error('Expected a stored ZIP entry');
    view.setUint32(offset,p.crc,true);
    view.setUint32(offset+4,p.size,true);
    view.setUint32(offset+8,p.size,true);
  }
  function plan(entries,photos){
    const zip=scope.RWZip.plan(entries,photos);
    zip.files.forEach(({head,p},i)=>{
      if(!p?.revision)return;
      fixHeader(head,14,p);
      fixHeader(zip.central[i],16,p);
    });
    return zip;
  }
  scope.RWChanges={apply,selection,plan,update};
})(globalThis);
