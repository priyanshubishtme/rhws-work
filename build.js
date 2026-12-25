'use strict';
// Only one full-resolution copy per photo. Keep ZIP headers, directory entries and offsets separately.
const fs=require('node:fs/promises');
const path=require('node:path');
const sharp=require('sharp');
const {disk,sha}=require('./storage');
const html=path.resolve('public');
const dest=path.resolve(process.env.BUILD_DIR||'dist');
const icons='images layout-grid arrow-down-to-line map-pin sliders-horizontal list building-2 file-spreadsheet check search x download chevron-down calendar-days layers folder-down folder-archive square-check expand image arrow-up-down map calendar cloud-download chevron-left chevron-right zoom-in zoom-out arrow-left arrow-right info circle-check circle-x refresh-cw package blocks activity droplets list-filter clipboard-list hard-drive archive triangle-alert'.split(' ');
async function staticFiles(dir){
  await fs.cp(html,dir,{recursive:true});
  const pkg=name=>path.join(__dirname,'node_modules',name);
  const symbols=await Promise.all([...icons,'rotate-cw'].map(async name=>{
    const src=await fs.readFile(pkg('lucide-static/icons/'+name+'.svg'),'utf8');
    return '<symbol id="'+name+'" viewBox="0 0 24 24">'+src.split(/<svg[^>]*>/)[1].split('</svg>')[0]+'</symbol>';
  }));
  await fs.writeFile(path.join(dir,'icons.svg'),'<svg xmlns="http://www.w3.org/2000/svg">'+symbols.join('')+'</svg>');
  await fs.copyFile(pkg('@fontsource-variable/inter/files/inter-latin-wght-normal.woff2'),path.join(dir,'inter.woff2'));
  await fs.copyFile(pkg('lucide-static/LICENSE'),path.join(dir,'lucide-license.txt'));
  await fs.copyFile(pkg('@fontsource-variable/inter/LICENSE'),path.join(dir,'inter-license.txt'));
}
async function read(f,at,len){
  const buf=Buffer.alloc(len);
  if((await f.read(buf,0,len,at)).bytesRead!==len)throw Error('Short ZIP read');
  return buf;
}
async function build(){
  const {folder,catalog}=disk();
  const map=new Map(catalog.photos.map(p=>[p.path,p]));
  const entries=[];
  // Build to a new directory so deleted records cannot remain online.
  await fs.mkdir(dest,{recursive:true});
  if((await fs.readdir(dest)).length)throw Error('Use an empty BUILD_DIR for a new delivery');
  await staticFiles(dest);
  const report=await fs.readFile(path.join(folder,catalog.report.file));
  if(sha(report)!==catalog.report.checksum)throw Error('Report mismatch');
  await fs.writeFile(path.join(dest,'report.xlsx'),report);
  for(const name of ['media','thumb'])await fs.mkdir(path.join(dest,name));
  for(const zip of catalog.archives){
    const f=await fs.open(path.join(folder,zip.file));
    try{
      const end=await read(f,zip.size-22,22);
      if(end.readUInt32LE(0)!==0x06054b50||end.readUInt16LE(20)!==0)throw Error('Expected standard ZIP end record');
      const central=await read(f,end.readUInt32LE(16),end.readUInt32LE(12));
      const photos=[];
      let pos=0,offset=0;
      for(let i=0;i<end.readUInt16LE(10);i++){
        const c=central.subarray(pos);
        const n=c.readUInt16LE(28),length=46+n+c.readUInt16LE(30)+c.readUInt16LE(32);
        const name=c.toString('utf8',46,46+n);
        if(c.readUInt32LE(0)!==0x02014b50||c.readUInt32LE(42)!==offset||c.readUInt16LE(10)!==0||c.readUInt16LE(8)&8)
          throw Error('Expected a stored ZIP with contiguous members');
        const head=await read(f,offset,30);
        const local=await read(f,offset,30+head.readUInt16LE(26)+head.readUInt16LE(28));
        const p=map.get(name);
        if(!p&&!name.endsWith('/'))throw Error('Unknown file '+name);
        entries.push([name,p?.id||null,local.toString('base64'),c.subarray(0,length).toString('base64')]);
        if(p){
          if(p.offset!==offset+local.length||p.size!==c.readUInt32LE(20))throw Error('Invalid index '+p.id);
          photos.push(p);
        }
        offset+=local.length+c.readUInt32LE(20);pos+=length;
      }
      if(offset!==end.readUInt32LE(16)||pos!==central.length)throw Error('Unexpected ZIP layout');
      for(let i=0;i<photos.length;i+=4){
        await Promise.all(photos.slice(i,i+4).map(async p=>{
          const raw=await read(f,p.offset,p.size);
          if(sha(raw)!==p.checksum)throw Error('Image mismatch '+p.id);
          p.asset=p.id+'.'+({JPEG:'jpg',WEBP:'webp',PNG:'png'}[p.format]);
          await fs.writeFile(path.join(dest,'media',p.asset),raw);
          await sharp(raw).rotate().resize(630,520,{fit:'inside',withoutEnlargement:true}).webp({quality:79}).toFile(path.join(dest,'thumb',p.id+'.webp'));
        }));
      }
      console.log(zip.block,photos.length);
    }finally{await f.close()}
  }
  if(catalog.photos.some(p=>!p.asset))throw Error('Unindexed photos');
  await fs.writeFile(path.join(dest,'layout.json'),JSON.stringify(entries));
  await fs.writeFile(path.join(dest,'delivery.json'),JSON.stringify({...catalog,photos:catalog.photos.map(({offset,...rest})=>rest)}));
  await require('./access/prepare.cjs').prepare(dest);
  console.log('Prepared',catalog.photos.length,'photos at',dest);
}
if(require.main===module)build().catch(e=>{console.error(e);process.exitCode=1});
module.exports={staticFiles,build};
