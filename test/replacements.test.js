'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const sharp=require('sharp');
const {ownerScripts,shell}=require('../access/prepare.cjs');
const read=name=>fs.readFileSync(path.join(__dirname,'../public',name),'utf8');

test('Cloudflare scripts cover both download methods without exposing the editor in preview',()=>{
  const {client,sw}=ownerScripts(read('client.js'),read('sw.js'));
  assert.match(client,/RWChanges.apply/);
  for(const file of [client,sw])assert.match(file,/RWChanges.plan.*RWChanges.selection/);
  assert.match(shell(read('index.html'),'full'),/replace\.js/);
  assert.doesNotMatch(shell(read('index.html'),'preview'),/replace\.js/);
});

test('replacement endpoints enforce roles, same origin and upload bounds',async()=>{
  const {issue}=await import('../access/session.mjs');
  const worker=(await import('../worker.mjs')).default;
  const env=Object.fromEntries(['PREVIEW_PASSWORD','PORTAL_PASSWORD','SESSION_KEY'].map(k=>[k,crypto.randomUUID()]));
  const origin='https://photos.example';
  async function check(role,method,route,from=origin){
    const Cookie=(await issue(env,role)).split(';')[0];
    const headers={Cookie,Origin:from,'X-Revision':'base','Content-Type':'application/octet-stream','X-Photo-Size':'9000000'};
    return (await worker.fetch(new Request(origin+route,{method,headers}),env)).status;
  }
  for(const method of ['PUT','DELETE']){
    assert.equal(await check('preview',method,'/replace/REC1'),403);
    assert.equal(await check('full',method,'/replace/REC1','https://elsewhere.example'),403);
  }
  for(const route of ['/changes.json','/records.json','/replace.js','/media/REC1~'+crypto.randomUUID()+'.jpg'])
    assert.equal(await check('preview','GET',route),403);
  assert.equal(await check('full','PUT','/replace/REC1'),413);
});

test('JPEG inspection rejects truncated files and oversized thumbnails',async()=>{
  const {describe,crc32}=await import('../access/jpeg.mjs');
  const jpeg=w=>sharp({create:{width:w,height:250,channels:3,background:'white'}}).jpeg().toBuffer();
  const photo=await jpeg(800),preview=await jpeg(360);
  assert.equal(await describe('REC1',photo.subarray(0,-2),preview),undefined);
  assert.equal(await describe('REC1',photo,photo),undefined);
  const r=await describe('REC1',photo,preview);
  assert.equal(r.width,800);
  assert.equal(r.height,250);
  assert.equal(r.size,photo.length);
  assert.equal(crc32(Buffer.from('123456789')),0xcbf43926);
});

test('revised ZIP sizes, CRCs, file offsets and archive totals reverse cleanly',()=>{
  globalThis.RWZip=require('../public/zip.js');
  require('../access/revisions.js');
  const p={id:'REC1',path:'a.jpg',asset:'REC1.jpg',size:11,file:'b.zip',changed:false,note:null};
  const next={...p,id:'REC2',path:'b.jpg'};
  const catalog={photos:[p,next],archives:[{file:'b.zip',size:250}]};
  const entries=catalog.photos.map(r=>[r.path,r.id,Buffer.alloc(30).toString('base64'),Buffer.alloc(46).toString('base64')]);
  RWChanges.update(catalog,p,{size:25,crc:123,revision:crypto.randomUUID(),updated:new Date().toISOString()});
  const plan=RWChanges.plan(entries,catalog.photos);
  for(const [data,offset] of [[plan.files[0].head,14],[plan.central[0],16]]){
    const view=new DataView(data.buffer);
    assert.deepEqual([0,4,8].map(i=>view.getUint32(i+offset,true)),[123,25,25]);
  }
  assert.equal(new DataView(plan.central[1].buffer).getUint32(42,true),55);
  assert.equal(catalog.archives[0].size,264);
  RWChanges.update(catalog,p,null);
  assert.equal(catalog.archives[0].size,250);
  assert.equal(p.asset,'REC1.jpg');
  assert.equal(p.revision,undefined);
});
