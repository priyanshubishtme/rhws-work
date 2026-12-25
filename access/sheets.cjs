'use strict';
const fs=require('node:fs/promises');
const path=require('node:path');
const sharp=require('sharp');

function galleryOrder(photos){
  const blocks=[...new Set(photos.map(p=>p.block))].sort((a,b)=>a.localeCompare(b));
  const groups=new Map();
  for(const p of photos){
    const key=p.block+'/'+p.site;
    if(!groups.has(key))groups.set(key,{block:p.block,site:p.site,rows:[]});
    groups.get(key).rows.push(p);
  }
  const sites=[...groups.values()].sort((a,b)=>a.site.localeCompare(b.site));
  for(const s of sites){
    let i=s.rows.findIndex(p=>p.width>p.height&&p.activity===s.rows[0].activity);
    if(i<0)i=s.rows.findIndex(p=>p.activity==='Shaft Cleaning'&&s.rows[0].activity==='Post Survey'&&s.rows[0].width<s.rows[0].height);
    if(i>0)s.rows.unshift(...s.rows.splice(i,1));
  }
  const byBlock=blocks.map(b=>sites.filter(s=>s.block===b)),result=[];
  const maxSites=Math.max(...byBlock.map(b=>b.length));
  const maxRows=Math.max(...sites.map(s=>s.rows.length));
  for(let n=0;n<maxRows;n++)for(let i=0;i<maxSites;i++)for(const group of byBlock){
    const p=group[i]?.rows[n];if(p)result.push(p);
  }
  return result;
}
// Pack the existing previews into sheets for the gallery. Originals stay untouched.
async function sheets(dest,photos){
  photos=galleryOrder(photos);
  const map={};
  const cellW=160,cellH=120,columns=8,perSheet=64;
  if(photos.some(p=>Number(p.id.slice(3))>=900000))throw Error('Preview sheet IDs overlap');
  for(let start=0;start<photos.length;start+=perSheet){
    const group=photos.slice(start,start+perSheet),name='REC'+(900000+Math.floor(start/perSheet));
    const layers=await Promise.all(group.map(async(p,i)=>{
      const input=await sharp(path.join(dest,'thumb',p.id+'.webp'))
        .resize(cellW,cellH,{fit:'cover'}).png().toBuffer();
      const x=i%columns,y=Math.floor(i/columns);
      map[p.id]=[name,x,y];
      return {input,left:x*cellW,top:y*cellH};
    }));
    await sharp({create:{width:cellW*columns,height:cellH*8,channels:3,background:'#e4ebf2'}})
      .composite(layers).webp({quality:78}).toFile(path.join(dest,'thumb',name+'.webp'));
  }
  const runtime=await fs.readFile(path.join(__dirname,'sheets.js'),'utf8');
  return 'globalThis.previewSheets='+JSON.stringify(map)+';\n'+runtime+'\n';
}
module.exports={sheets};
