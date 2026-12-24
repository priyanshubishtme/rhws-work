'use strict';
const express=require('express');
const path=require('node:path');
const fs=require('node:fs');
const {Readable}=require('node:stream');
const {pipeline}=require('node:stream/promises');
const {plan,chunks}=require('./public/zip.js');
const {sha}=require('./storage');
function app(dir=path.resolve(process.env.BUILD_DIR||'dist')){
  const catalog=JSON.parse(fs.readFileSync(path.join(dir,'delivery.json')));
  const index=JSON.parse(fs.readFileSync(path.join(dir,'layout.json')));
  const api=express();
  api.disable('x-powered-by');
  api.use((req,res,next)=>{
    res.set({'X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer','Cache-Control':'private, no-cache',
      'Content-Security-Policy':"default-src 'self'; object-src 'none'; frame-ancestors 'self'; base-uri 'none'; form-action 'self'"});
    next();
  });
  api.use(express.static(dir,{dotfiles:'deny'}));
  api.post('/make-zip',express.urlencoded({extended:false,limit:'80kb'}),async(req,res)=>{
    const ids=new Set(String(req.body?.ids||'').split(','));
    const selected=catalog.photos.filter(p=>ids.has(p.id));
    if(!selected.length||selected.length!==ids.size)return res.sendStatus(400);
    const zip=plan(index,selected);
    const name=String(req.body.name||'RWHS.zip').replace(/[^a-zA-Z0-9._-]/g,'_');
    res.attachment(name).set('Content-Length',String(zip.size));
    await pipeline(Readable.from(chunks(zip,async p=>{
      const bytes=await fs.promises.readFile(path.join(dir,'media',p.asset));
      if(sha(bytes)!==p.checksum)throw Error('Image mismatch');
      return bytes;
    })),res);
  });
  api.use((err,req,res,next)=>res.headersSent?res.destroy():res.status(500).send('Could not read delivery'));
  return api;
}
if(require.main===module){
  const server=app().listen(Number(process.env.PORT||3010),'127.0.0.1',()=>console.log('RWHS http://127.0.0.1:'+server.address().port));
}
module.exports=app;

