const common=new Set(['/mark.svg','/style.css','/access.css','/inter.woff2','/signin.js']);
const shared=new Set(['/icons.svg','/session.js']);
const preview=new Set(['/preview.json','/view.js']);
const full=new Set(['/client.js','/delivery.json','/layout.json','/report.xlsx','/zip.js','/sw.js']);
const thumb=/^\/thumb\/REC\d+\.webp$/;
const original=/^\/media\/REC\d+\.(jpg|png|webp)$/;
export function renderPath(path){
  return thumb.test(path)||original.test(path)||['/delivery.json','/layout.json','/report.xlsx'].includes(path);
}
export function allowed(role,path){
  if(common.has(path))return true;
  if(role!=='preview'&&role!=='full')return false;
  if(shared.has(path)||thumb.test(path))return true;
  if(role==='preview')return preview.has(path);
  return full.has(path)||original.test(path);
}
