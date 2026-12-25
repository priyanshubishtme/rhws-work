const enc=new TextEncoder();
const name='__Host-rwhs';
const ttl=1800;
const hex=value=>Array.from(new Uint8Array(value),v=>v.toString(16).padStart(2,'0')).join('');
const digest=async text=>hex(await crypto.subtle.digest('SHA-256',enc.encode(text)));

export function configured(env){
  const secrets=[env.PORTAL_PASSWORD,env.PREVIEW_PASSWORD,env.SESSION_KEY];
  return secrets.every(s=>typeof s==='string'&&s.length>=16)&&new Set(secrets).size===3&&env.SESSION_KEY.length>=32;
}
function equal(a,b){
  let diff=0;
  for(let i=0;i<64;i++)diff|=a.charCodeAt(i)^b.charCodeAt(i);
  return diff===0;
}
export async function identify(input,env){
  const [given,full,preview]=await Promise.all([input,env.PORTAL_PASSWORD,env.PREVIEW_PASSWORD].map(digest));
  return equal(given,full)?'full':equal(given,preview)?'preview':null;
}
async function key(env,role){
  const pass=role==='full'?env.PORTAL_PASSWORD:env.PREVIEW_PASSWORD;
  return crypto.subtle.importKey('raw',enc.encode(JSON.stringify([env.SESSION_KEY,role,pass])),
    {name:'HMAC',hash:'SHA-256'},false,['sign','verify']);
}
const attributes='; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=';
export const clearCookie=name+'='+attributes+'0';
export async function issue(env,role,now=Date.now()){
  const payload=role+'.'+(now+ttl*1000)+'.'+crypto.randomUUID();
  const signature=await crypto.subtle.sign('HMAC',await key(env,role),enc.encode(payload));
  return name+'='+payload+'.'+hex(signature)+attributes+ttl;
}
export async function readRole(request,env,now=Date.now()){
  const cookie=(request.headers.get('Cookie')||'').split(';').map(v=>v.trim()).find(s=>s.startsWith(name+'='));
  if(!cookie)return null;
  const match=/^(full|preview)\.(\d{13})\.([a-f0-9-]{36})\.([0-9a-f]{64})$/.exec(cookie.slice(name.length+1));
  if(!match||Number(match[2])<=now)return null;
  const [,role,expires,nonce,mac]=match;
  const bytes=Uint8Array.from(mac.match(/../g),pair=>parseInt(pair,16));
  const ok=await crypto.subtle.verify('HMAC',await key(env,role),bytes,enc.encode([role,expires,nonce].join('.')));
  return ok?role:null;
}
