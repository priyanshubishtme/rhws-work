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
