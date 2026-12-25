const enc=new TextEncoder();
const name='__Host-rwhs';
const ttl=1800;
const hex=value=>Array.from(new Uint8Array(value),v=>v.toString(16).padStart(2,'0')).join('');
const digest=async text=>hex(await crypto.subtle.digest('SHA-256',enc.encode(text)));

export function configured(env){
  const secrets=[env.PORTAL_PASSWORD,env.PREVIEW_PASSWORD,env.SESSION_KEY];
  return secrets.every(s=>typeof s==='string'&&s.length>=16)&&new Set(secrets).size===3&&env.SESSION_KEY.length>=32;
}
