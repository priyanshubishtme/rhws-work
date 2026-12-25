import {configured,identify,issue,readRole,clearCookie} from './access/session.mjs';
import {allowed,renderPath} from './access/policy.mjs';
import {LIMIT,PREVIEW} from './access/jpeg.mjs';
export {PhotoStore} from './access/store.mjs';

const security={
  'Cache-Control':'private, no-store',
  'X-Content-Type-Options':'nosniff',
  'X-Robots-Tag':'noindex, nofollow',
  'Referrer-Policy':'no-referrer',
  'Content-Security-Policy':"default-src 'self'; img-src 'self' blob:; object-src 'none'; frame-ancestors 'self'; base-uri 'none'; form-action 'self'"
};
const send=(status,body=null,headers={})=>new Response(body,{status,headers:{...security,...headers}});
async function asset(env,url,path,method,headers={}){
  const file=await env.ASSETS.fetch(new Request(new URL(path,url.origin),{method}));
  if(file.status!==200)return send(404);
  const h=new Headers(file.headers);
  for(const [k,v]of Object.entries({...security,...headers}))h.set(k,v);
  return new Response(file.body,{headers:h});
}
async function smallBody(request){
  const n=Number(request.headers.get('content-length'));
  if(n<1||n>512||!Number.isInteger(n))return '';
  return request.text();
}
async function render(request,env,url){
  // Preserve the existing Render protocol, which only accepts the original full password.
  const headers={'Access-Control-Allow-Origin':env.FRONTEND_ORIGIN,'Vary':'Origin'};
  const given=await smallBody(request);
  const hash=s=>crypto.subtle.digest('SHA-256',new TextEncoder().encode(s));
  const [a,b]=await Promise.all([hash(given),hash('Basic '+btoa('client:'+env.PORTAL_PASSWORD))]);
  if(!crypto.subtle.timingSafeEqual(a,b))return send(401,null,headers);
  return asset(env,url,url.pathname,'GET',headers);
}
async function auth(request,env,url){
  if(request.headers.get('Origin')!==url.origin)return send(403);
  if(url.pathname==='/auth/logout')return send(204,null,{'Set-Cookie':clearCookie});
  let role;
  if(url.pathname==='/auth/login'){
    if(request.headers.get('content-type')!=='text/plain')return send(415);
    role=await identify(await smallBody(request),env);
  }else if(url.pathname==='/auth/refresh')role=await readRole(request,env);
  else return send(404);
  if(!role)return send(401,null,{'Set-Cookie':clearCookie});
  return send(200,role,{'Set-Cookie':await issue(env,role)});
}
async function store(env,path,options={}){
  const ns=env.PHOTO_STORE;
  const result=await ns.get(ns.idFromName('delivery')).fetch('https://internal/'+path,options);
  return send(result.status,result.body,{'Content-Type':result.headers.get('Content-Type')||'text/plain'});
}
async function edit(request,env,url){
  if(request.headers.get('Origin')!==url.origin||await readRole(request,env)!=='full')return send(403);
  const id=/^\/replace\/(REC\d{1,10})$/.exec(url.pathname)?.[1];
  if(!id)return send(404);
  const revision=request.headers.get('X-Revision');
  if(!revision||! /^(base|[a-f0-9-]{36})$/.test(revision))return send(428);
  const options={method:request.method,headers:{'X-Revision':revision}};
  if(request.method==='PUT'){
    const size=Number(request.headers.get('X-Photo-Size'));
    const length=Number(request.headers.get('Content-Length'));
    if(request.headers.get('Content-Type')!=='application/octet-stream')return send(415);
    if(!Number.isInteger(size)||size<1||size>LIMIT||length<=size||length>size+PREVIEW)return send(413);
    options.headers['X-Photo-Size']=String(size);
    options.body=request.body;
  }
  const ids=await env.ASSETS.fetch(new URL('/records.json',url.origin));
  if(!ids.ok)return send(503);
  if(!(await ids.json()).includes(id))return send(404);
  return store(env,'edit/'+id,options);
}
export default {
  async fetch(request,env){
    if(!configured(env))return send(503,'Access is not configured.');
    const url=new URL(request.url);
    const path=url.pathname;
    if(request.method==='PUT'||request.method==='DELETE')return edit(request,env,url);
    if(request.method==='POST'){
      if(path.startsWith('/auth/'))return auth(request,env,url);
      if(env.FRONTEND_ORIGIN&&request.headers.get('Origin')===env.FRONTEND_ORIGIN&&renderPath(path))
        return render(request,env,url);
      return send(403);
    }
    if(!['GET','HEAD'].includes(request.method))return send(405);
    const role=await readRole(request,env);
    if(path==='/'){
      const page=role==='full'?'owner':role==='preview'?'viewer':'signin';
      return asset(env,url,'/'+page+'.tpl',request.method,{'Content-Type':'text/html; charset=utf-8'});
    }
    if(!allowed(role,path))return send(role?403:401);
    if(path==='/changes.json')return store(env,'list');
    if(path==='/previews.json')return store(env,'previews');
    const version=/^\/(media|thumb)\/(REC\d+)~([a-f0-9-]{36})\.jpg$/.exec(path);
    if(version)return store(env,version.slice(1).join('/'));
    if(path==='/client.js'||path==='/sw.js')return asset(env,url,'/cf-'+path.slice(1),request.method);
    return asset(env,url,path,request.method);
  }
};

