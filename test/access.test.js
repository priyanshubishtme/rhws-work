const test=require('node:test');
const assert=require('node:assert/strict');
const {project}=require('../access/prepare.cjs');
const env=Object.fromEntries(['PREVIEW_PASSWORD','PORTAL_PASSWORD','SESSION_KEY'].map(k=>[k,crypto.randomUUID()]));
const url='https://photos.example';
const request=cookie=>new Request(url,{headers:{Cookie:cookie}});

test('preview includes display fields only',()=>{
  const p={id:'REC42',block:'East',site:'Tank',activity:'Survey',time:null};
  assert.deepEqual(project({...p,checksum:'abc',path:'private',note:'private',asset:'original'}),p);
});
test('only full sessions allow originals, layout, report and ZIP code',async()=>{
  const {allowed}=await import('../access/policy.mjs');
  for(const path of ['/media/REC42.jpg','/layout.json','/delivery.json','/report.xlsx','/zip.js','/sw.js']){
    assert.ok(allowed('full',path));
    assert.ok(!allowed('preview',path)&&!allowed(null,path));
  }
  assert.ok(allowed('preview','/thumb/REC42.webp'));
  assert.ok(!allowed(null,'/thumb/REC42.webp'));
  assert.ok(!allowed('preview','/new-data.json'));
