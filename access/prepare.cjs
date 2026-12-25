'use strict';
// Cloudflare-only shell and safe catalogue. Render keeps using the original public directory.
const fs=require('node:fs/promises');
const path=require('node:path');
function project({id,block,site,activity,time}){
  if(!/^REC\d+$/.test(id))throw Error('Invalid preview ID');
  return {id,block,site,activity,time};
}
function shell(html,role){
  const preview=role==='preview';
  const toolbar='<div class="accessBox"><span>'+(preview?'Preview only':'Full access')+
    '</span><button type="button" class="secondary" id="signout">Sign out</button></div>';
  let out=html.replace('<body>','<body data-role="'+role+'">')
    .replace('<link rel="stylesheet" href="/style.css">','$&<link rel="stylesheet" href="/access.css"><script defer src="/session.js"></script>')
    .replace(/<div class="org">.*?<\/span><\/div>/,toolbar);
  if(preview){
    out=out.replace('<script defer src="/zip.js"></script>','').replace('/client.js','/view.js')
      .replace(/<a id="downloadNav".*?<\/a>/,'')
      .replace(/<a class="primary" href="#downloads">.*?<\/a>/,'')
      .replace(/<section id="downloads"[\s\S]*?<\/section>/,'')
      .replace(/<button id="filtered".*?<\/button>/,'')
      .replace(/<button id="zoom".*?<\/button>/,'')
      .replace(/<a class="primary" id="save".*?<\/a>/,'')
      .replace(/<aside id="job".*?<\/aside>/,'');
    if(/download|zip\.js|client\.js/i.test(out))throw Error('Unexpected download UI');
  }
  if(!out.includes('id="signout"')||!out.includes('session.js'))throw Error('Missing access controls');
  return out;
}
async function prepare(dest){
  const read=file=>fs.readFile(path.join(dest,file),'utf8');
  const write=(file,value)=>fs.writeFile(path.join(dest,file),value);
  const {photos}=JSON.parse(await read('delivery.json'));
  const rows=photos.map(project);
  const groups=Object.groupBy(photos,p=>p.block+'/'+p.site);
  const covers=new Set();
  for(const list of Object.values(groups)){
    let cover=list.find(p=>p.width>p.height&&p.activity===list[0].activity);
    if(!cover&&list[0].activity==='Post Survey'&&list[0].width<list[0].height)
      cover=list.find(p=>p.activity==='Shaft Cleaning');
    if(cover)covers.add(cover.id);
  }
  rows.sort((a,b)=>Number(covers.has(b.id))-Number(covers.has(a.id)));
  const thumbs=new Set(await fs.readdir(path.join(dest,'thumb')));
  if(rows.some(p=>!thumbs.has(p.id+'.webp')))throw Error('Missing existing preview');
  const html=await read('index.html');
  await write('viewer.tpl',shell(html,'preview'));
  await write('owner.tpl',shell(html,'full'));
  await write('preview.json',JSON.stringify(rows));
  for(const file of ['signin.tpl','signin.js','session.js','view.js','access.css']){
    await fs.copyFile(path.join(__dirname,file),path.join(dest,file));
  }
  console.log('Prepared',rows.length,'existing previews');
}
if(require.main===module)prepare(path.resolve(process.env.BUILD_DIR||'dist')).catch(e=>{console.error(e);process.exitCode=1});
module.exports={project,shell,prepare};
