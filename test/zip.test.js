'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {plan,chunks}=require('../public/zip');
const {check,sha}=require('../storage');
const {Readable}=require('node:stream');
const {buffer}=require('node:stream/consumers');
const photos=Array.from({length:18},(_,i)=>({block:'North',id:'REC'+i,path:'North/'+(i%2?'Lake':'Hill')+'/'+i+'.jpg',size:2,offset:0,file:'north.zip',checksum:sha(Buffer.from([i,0]))}));
const encode=b=>b.toString('base64');
const rows=[['North/',null],['North/Lake/',null],['North/Hill/',null],...photos.map(p=>[p.path,p.id])].map(([name,id])=>[name,id,encode(Buffer.alloc(30)),encode(Buffer.alloc(46))]);
test('site selection keeps only its parent folders and original order',async()=>{
  const p=plan(rows,photos.filter(p=>p.path.includes('/Lake/')).reverse());
  assert.equal(p.files.length,11);
  assert.equal(p.files[2].p.id,'REC1');
  const bytes=await buffer(Readable.from(chunks(p,async p=>Buffer.from([+p.id.slice(3),0]))));
  assert.equal(bytes.length,p.size);
  assert.equal(bytes.readUInt32LE(bytes.length-22),0x06054b50);
  assert.equal(bytes.readUInt16LE(bytes.length-12),11);
  const offset=bytes.readUInt32LE(bytes.length-6);
  assert.equal(bytes.readUInt32LE(offset+46*3+42),92);
});
test('a download never returns a silently incomplete archive',async()=>{
  assert.throws(()=>plan(rows,[]));
  assert.throws(()=>plan(rows.slice(0,-1),photos));
  await assert.rejects(buffer(Readable.from(chunks(plan(rows,photos),async()=>Buffer.alloc(1)))),/Incomplete image/);
});
test('manifest rejects duplicate record IDs and path traversal',()=>{
  const archives=['north','east','south','west'].map(s=>({file:s+'.zip',size:100,checksum:sha(s)}));
  const c={archives,photos,report:{file:'register.xlsx',size:10,checksum:sha('report')}};
  check(c);
  assert.throws(()=>check({...c,photos:[...photos,photos[0]]}));
  assert.throws(()=>check({...c,photos:[{...photos[0],path:'North/../secret'}]}));
});
test('worker fails closed when the login is missing',async()=>{
  const worker=(await import('../worker.mjs')).default;
  const response=await worker.fetch(new Request('https://local.example/delivery.json'),{});
  assert.equal(response.status,503);
});
