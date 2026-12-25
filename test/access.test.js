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
});
test('role signatures bind access level, password and expiry',async()=>{
  const {identify,readRole,issue,configured}=await import('../access/session.mjs');
  assert.equal(await identify(env.PREVIEW_PASSWORD,env),'preview');
  assert.equal(await identify(env.PORTAL_PASSWORD,env),'full');
  assert.equal(await identify('wrong',env),null);
  assert.ok(!configured({...env,PREVIEW_PASSWORD:env.PORTAL_PASSWORD}));
  const start=Date.now();
  const cookie=(await issue(env,'preview',start)).split(';')[0];
  assert.equal(await readRole(request(cookie),env,start+1799000),'preview');
  assert.equal(await readRole(request(cookie),env,start+1800000),null);
  assert.equal(await readRole(request(cookie.replace('preview','full')),env),null);
  assert.equal(await readRole(request(cookie),{...env,PREVIEW_PASSWORD:crypto.randomUUID()}),null);
});
test('login is same-origin only and cookies are private',async()=>{
  const worker=(await import('../worker.mjs')).default;
  const login=origin=>worker.fetch(new Request(url+'/auth/login',{method:'POST',body:env.PORTAL_PASSWORD,
    headers:{Origin:origin,'Content-Type':'text/plain','Content-Length':String(env.PORTAL_PASSWORD.length)}}),env);
  assert.equal((await login('https://example.org')).status,403);
  const result=await login(url);
  assert.equal(await result.text(),'full');
  assert.match(result.headers.get('set-cookie'),/HttpOnly; Secure; SameSite=Lax/);
  assert.equal(result.headers.get('cache-control'),'private, no-store');
});
