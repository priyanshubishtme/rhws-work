'use strict';
// Index stored ZIP members in place. Optional private register supplies the planned time and edit count.
const fs=require('node:fs/promises');
const path=require('node:path');
const {createReadStream}=require('node:fs');
const {createHash}=require('node:crypto');
const yauzl=require('yauzl');
const sharp=require('sharp');
const {directory,check,sha}=require('./storage');
async function describe(folder,file){
  const filename=path.join(folder,file);
  const hash=createHash('sha256');
  for await(const chunk of createReadStream(filename))hash.update(chunk);
  return {file,size:(await fs.stat(filename)).size,checksum:hash.digest('hex')};
}
async function prepare(folder){
  const dir=directory();
  await fs.mkdir(dir,{recursive:true});
  const previous=await fs.readFile(path.join(dir,'catalog.json'),'utf8').then(JSON.parse).catch(e=>{
    if(e.code!=='ENOENT') throw e;
    return {photos:[]};
  });
  const register=new Map(previous.photos.map(p=>[p.path,p]));
  const photos=[],archives=[];
  const zips=(await fs.readdir(folder)).filter(f=>/\.zip$/i.test(f)).sort();
  if(zips.length!==4)throw Error('Select the folder containing four separate block ZIPs');
  for(const file of zips){
    const a=await describe(folder,file);
    const zip=await yauzl.openPromise(path.join(folder,file),{lazyEntries:true});
    for await(const entry of zip.eachEntry()){
      if(entry.fileName.endsWith('/'))continue;
      const pieces=entry.fileName.split('/');
      const [block,site,activity]=pieces;
      const id=pieces.at(-1).match(/^(REC\d+)\.(jpe?g|png|webp)$/i)?.[1];
      if(!id||pieces.length!==4||entry.compressionMethod!==0||entry.isEncrypted()||
        entry.uncompressedSize>32*1024*1024)throw Error('Unsupported member '+entry.fileName);
      if(a.block && a.block!==block)throw Error('Expected one block per ZIP');
      a.block=block;
      const head=await zip.readLocalFileHeaderPromise(entry);
      const bytes=await require('node:stream/consumers').buffer(await zip.openReadStreamPromise(entry));
      const checksum=sha(bytes);
      const ref=register.get(entry.fileName);
      if(register.size && (!ref || ref.checksum!==checksum))throw Error('Register mismatch '+id);
      const {width,height,format}=await sharp(bytes,{limitInputPixels:40000000}).metadata();
      if(!['jpeg','webp','png'].includes(format))throw Error('Unexpected image type');
      photos.push({id,block,site:ref?.site||site,activity:ref?.activity||activity,time:ref?.time||null,
        edits:ref?.edits??null,changed:ref?.changed??null,note:ref?.note??null,path:entry.fileName,file,
        offset:head.fileDataStart,size:bytes.length,width,height,format:format.toUpperCase(),checksum});
    }
    if(!a.block)throw Error('Empty archive');
    archives.push(a);
    console.log(a.block,photos.filter(p=>p.file===file).length);
  }
  if(new Set(archives.map(a=>a.block)).size!==4 || (register.size && register.size!==photos.length))
    throw Error('Delivery count mismatch');
  const report=await describe(folder,'RWHS Delivery History.xlsx');
  const catalog=check({archives,photos,report});
  await fs.writeFile(path.join(dir,'release.json'),JSON.stringify({folder,catalog}));
  console.log(photos.length,'photos. Release ID',sha(JSON.stringify(catalog)));
}
if(require.main===module) prepare(path.resolve(process.argv[2]||directory())).catch(e=>{console.error(e.message);process.exitCode=1});
module.exports=prepare;

