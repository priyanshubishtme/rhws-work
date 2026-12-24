'use strict';
// Reconstruct every block as a stream and compare its digest to the supplied ZIP.
// All paths and byte offsets in the site and total ZIPs are checked by an independent reader.
const fs=require('node:fs/promises');
const {createHash}=require('node:crypto');
const path=require('node:path');
const assert=require('node:assert/strict');
const {Readable}=require('node:stream');
const {pipeline}=require('node:stream/promises');
const {createWriteStream}=require('node:fs');
const yauzl=require('yauzl');
const {plan,chunks}=require('./public/zip.js');
const {sha}=require('./storage');
const dest=path.resolve(process.env.BUILD_DIR||'dist');
async function run(){
 const catalog=JSON.parse(await fs.readFile(path.join(dest,'delivery.json')));
 const entries=JSON.parse(await fs.readFile(path.join(dest,'layout.json')));
 const load=async p=>{
   const bytes=await fs.readFile(path.join(dest,'media',p.asset));
   assert.equal(sha(bytes),p.checksum);
   return bytes;
 };
 assert.equal(sha(await fs.readFile(path.join(dest,'report.xlsx'))),catalog.report.checksum);
 for(const file of catalog.archives){
   const rows=catalog.photos.filter(p=>p.file===file.file);
   const z=plan(entries,rows);
   assert.equal(z.size,file.size);
   const h=createHash('sha256');
   for await(const part of chunks(z,load))h.update(part);
   assert.equal(h.digest('hex'),file.checksum);
   console.log(file.block,rows.length,'byte-for-byte match');
 }
 const groups=Object.values(Object.groupBy(catalog.photos,p=>p.block+'/'+p.site));
 const temp=await fs.mkdtemp(path.join(path.dirname(dest),'rwhs-check-'));
 const name=path.join(temp,'test.zip');
 try{
  for(const photos of [...groups,catalog.photos]){
   const z=plan(entries,photos);
   await pipeline(Readable.from(chunks(z,load)),createWriteStream(name));
   const zip=await yauzl.openPromise(name,{lazyEntries:true});
   const expected=new Map(photos.map(p=>[p.path,p]));
   for await(const entry of zip.eachEntry()){
    if(entry.fileName.endsWith('/'))continue;
    const p=expected.get(entry.fileName);
    assert.ok(p);expected.delete(entry.fileName);
    const hash=createHash('sha256');
    for await(const chunk of await zip.openReadStreamPromise(entry))hash.update(chunk);
    assert.equal(hash.digest('hex'),p.checksum);
   }
   assert.equal(expected.size,0);
  }
 }finally{await fs.unlink(name).catch(()=>{});await fs.rmdir(temp)}
 console.log(groups.length,'site ZIPs and',catalog.photos.length,'photos verified in total ZIP');
}
run().catch(e=>{console.error(e);process.exitCode=1});

