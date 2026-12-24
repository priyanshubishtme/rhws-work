'use strict';
const fs=require('node:fs');
const path=require('node:path');
const {createHash}=require('node:crypto');
const sha=data=>createHash('sha256').update(data).digest('hex');
const directory=()=>path.resolve(process.env.DATA_DIR||'data');
function check(c){
  const files=new Map(c.archives.map(f=>[f.file,f]));
  const ids=new Set();
  if(!c.photos.length||files.size!==4||!c.report)throw Error('Incomplete delivery');
  for(const a of [...files.values(),c.report]){
    if(!/^[\w .-]+\.(zip|xlsx)$/i.test(a.file)||!/^[a-f0-9]{64}$/.test(a.checksum)
      ||!Number.isSafeInteger(a.size)||a.size<=0)throw Error('Invalid file manifest');
  }
  for(const p of c.photos){
    if(!files.has(p.file)||!/^REC\d+$/.test(p.id)||ids.has(p.id)||!p.path.startsWith(p.block+'/')||
       /(^|\/)\.\.(\/|$)|[\\:\x00-\x1F]/.test(p.path)||!Number.isSafeInteger(p.offset)||p.offset<0||
       !Number.isSafeInteger(p.size)||p.size<1||p.size>25*1024*1024||
       p.offset+p.size>files.get(p.file).size||!/^[a-f0-9]{64}$/.test(p.checksum))throw Error('Invalid record '+p.id);
    ids.add(p.id);
  }
  return c;
}
function disk(){
  const {folder,catalog}=JSON.parse(fs.readFileSync(path.join(directory(),'release.json')));
  check(catalog);
  for(const a of [...catalog.archives,catalog.report]){
    if(fs.statSync(path.join(folder,a.file)).size!==a.size)throw Error('Run prepare:delivery again for '+a.file);
  }
  return {folder,catalog};
}
module.exports={disk,check,sha,directory};

