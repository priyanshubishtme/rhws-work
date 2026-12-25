'use strict';
// Cloudflare-only shell and safe catalogue. Render keeps using the original public directory.
const fs=require('node:fs/promises');
const path=require('node:path');
function project({id,block,site,activity,time}){
  if(!/^REC\d+$/.test(id))throw Error('Invalid preview ID');
  return {id,block,site,activity,time};
}
function replaceOnce(source,match,value){
  if(source.split(match).length!==2)throw Error('Unexpected delivery template at '+match);
  return source.replace(match,value);
}
function ownerScripts(client,sw){
  client=replaceOnce(client,"img.src='/thumb/'+p.id+'.webp';",
    "img.src='/thumb/'+(p.revision?p.asset:p.id+'.webp');");
  const thumbStart=client.indexOf('function thumbnail(p){');
  const thumbEnd=client.indexOf('function card(',thumbStart);
  if(thumbStart<0||thumbEnd<0)throw Error('Missing thumbnail function');
  client=client.slice(0,thumbStart)+'function thumbnail(p){return sheetTile(p)}\n'+client.slice(thumbEnd);
  client=replaceOnce(client,"['Delivery',p.changed===null?null:p.changed?'Edited':'Unchanged']","[null,null]");
  client=replaceOnce(client,"img.alt=p.activity+' · '+title(p.site);img.src=$('save').href;",
    "delete img.dataset.original;if($('loadOriginal'))$('loadOriginal').textContent='Load full resolution';img.alt=p.activity+' · '+title(p.site);img.src=photoPreview(p);");
  client=replaceOnce(client,"function zoom(on){","function zoom(on){\n  if(on)loadOriginal();");
  client=replaceOnce(client,"if(!$('detail').open)$('detail').showModal();",
    "markShortlist();if(!$('detail').open)$('detail').showModal();");
  client=replaceOnce(client,"filtered.sort(sorts[$('sort').value]);",
    "if(shortlistOnly)filtered=filtered.filter(p=>shortlisted.has(p.id));\n  filtered.sort(sorts[$('sort').value]);");
  client=replaceOnce(client,"photos=catalog.photos;","await RWChanges.apply(catalog);photos=catalog.photos;");
  client=replaceOnce(client,"RWZip.plan(await loadJSON('/layout.json'),rows)",
    "RWChanges.plan(await loadJSON('/layout.json'),await RWChanges.selection(rows))");
  sw=replaceOnce(sw,"importScripts('/zip.js');","importScripts('/zip.js','/revisions.js');");
  sw=replaceOnce(sw,"RWZip.plan(index,photos)","RWChanges.plan(index,await RWChanges.selection(photos))");
  return {client,sw};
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
  }else{
    out=replaceOnce(out,'<script defer src="/client.js"></script>',
      '<script defer src="/revisions.js"></script>$&<script defer src="/replace.js"></script>');
  }
  if(!out.includes('id="signout"')||!out.includes('session.js'))throw Error('Missing access controls');
  return out;
}
function bundledShell(html,icons){
  const out=html.replace(/<script defer src="\/(?:session|zip|revisions|replace)\.js"><\/script>/g,'')
    .replace('<link rel="stylesheet" href="/access.css">','');
  const symbols=icons.trim().replace('<svg ','<svg class="iconDefs" aria-hidden="true" ')
    .replaceAll('<symbol id="','<symbol id="icon-');
  return out.replace(/(<body[^>]*>)/,(_,body)=>body+symbols);
}
function localIcons(source){
  return source.replaceAll('/icons.svg#','#icon-');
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
  const icons=await read('icons.svg');
  await write('viewer.tpl',bundledShell(shell(html,'preview'),icons));
  const editor=await fs.readFile(path.join(__dirname,'editor.tpl'),'utf8');
  await write('owner.tpl',bundledShell(replaceOnce(shell(html,'full'),'</body>',editor+'</body>'),icons));
  const runtime=await require('./sheets.cjs').sheets(dest,photos);
  const {client,sw}=ownerScripts(await read('client.js'),await read('sw.js'));
  const source=file=>fs.readFile(path.join(__dirname,'..',file),'utf8');
  const session=await source('access/session.js');
  const zip=await source('public/zip.js');
  const revisions=await source('access/revisions.js');
  const replace=await source('access/replace.js');
  const join=(...parts)=>localIcons(parts.join('\n;\n'));
  await write('cf-client.js',join(zip,revisions,session,runtime,client,replace));
  let viewer=await fs.readFile(path.join(__dirname,'view.js'),'utf8');
  viewer=replaceOnce(viewer,viewer.slice(viewer.indexOf('function image(p){'),viewer.indexOf('function options(')),
    'function image(p){return sheetTile(p)}\n');
  await write('view.js',join(session,runtime,viewer));
  await write('style.css',(await source('public/style.css'))+'\n'+(await source('access/access.css'))+
    '\n.iconDefs{position:absolute;width:0;height:0;overflow:hidden}\n');
  await write('cf-sw.js',sw);
  await write('records.json',JSON.stringify(photos.map(p=>p.id)));
  await write('preview.json',JSON.stringify(rows));
  for(const file of ['signin.tpl','signin.js','session.js','access.css','revisions.js','replace.js']){
    await fs.copyFile(path.join(__dirname,file),path.join(dest,file));
  }
  await write('signin.tpl',(await source('access/signin.tpl')).replace('<link rel="stylesheet" href="/access.css">',''));
  console.log('Prepared',rows.length,'existing previews');
}
if(require.main===module)prepare(path.resolve(process.env.BUILD_DIR||'dist')).catch(e=>{console.error(e);process.exitCode=1});
module.exports={project,shell,prepare,ownerScripts};
