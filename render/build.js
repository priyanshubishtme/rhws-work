'use strict';
const fs=require('node:fs/promises');
const path=require('node:path');
const {staticFiles}=require('../build');
async function main(){
 const host=new URL(process.env.LIBRARY_URL);
 if(!(host.protocol==='https:'&&host.hostname.endsWith('.workers.dev'))&&host.hostname!=='127.0.0.1')throw Error('Check LIBRARY_URL');
 const dir=path.resolve('render-dist');
 await staticFiles(dir);
 const read=n=>fs.readFile(path.join(dir,n),'utf8');
 const write=(n,s)=>fs.writeFile(path.join(dir,n),s);
 const login=`<form id="access">
 <div class="brand"><img src="/mark.svg" width="40" height="40" alt="">RWHS</div>
 <h1>Photo library</h1><p class="muted">Enter the project password to view photos and download files.</p>
 <label>Project password<input type="password" autocomplete="current-password" required maxlength="128"></label>
 <button disabled class="primary">Open library</button><p role="status" id="loginStatus"></p>
 <a href="${host.origin}/" rel="noreferrer">Open direct library ↗</a></form>`;
 await write('index.html',(await read('index.html')).replace('src="/client.js"','src="/login.js"').replace('<body>','<body>'+login+'<div hidden id="portal">').replace('</body>','</div></body>'));
 await write('style.css',(await read('style.css'))+`
 #access{margin:12vh auto 20px;max-width:min(420px,94vw);padding:31px;background:white;border:1px solid var(--light);border-radius:18px;box-shadow:0 8px 38px #2032510a}
 #access h1{margin:28px 0 6px;font-size:28px}#access label{display:block;margin:25px 0 18px;font-weight:600}
 #access input{display:block;margin-top:8px;border:1px solid var(--light);padding:12px;border-radius:8px;font-weight:400}
 #access input:focus{outline:2px solid var(--blue)}#access button{width:100%}
 #loginStatus{color:#99451b;min-height:26px;margin-top:8px}#access a{color:var(--blue);font-size:13px}
 `);
 await write('login.js',await fs.readFile('render/login.js'));
 await write('sw.js','self.deliveryHost='+JSON.stringify(host.origin)+';\n'+await fs.readFile('render/bridge.js','utf8')+'\n'+await read('sw.js'));
}
main().catch(e=>{console.error(e.message);process.exitCode=1});
