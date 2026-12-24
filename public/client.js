'use strict';
const $=id=>document.getElementById(id);
const el=(tag,cl,text)=>{
  const item=document.createElement(tag);
  if(cl)item.className=cl;
  if(text!==undefined)item.textContent=text;
  return item;
};
function icon(name){
  const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
  svg.setAttribute('aria-hidden','true');
  const symbol=document.createElementNS(svg.namespaceURI,'use');
  symbol.setAttribute('href','/icons.svg#'+name);
  svg.append(symbol);return svg;
}
for(const i of document.querySelectorAll('[data-icon]'))i.replaceWith(icon(i.dataset.icon));
const count=n=>n.toLocaleString('en-US');
const size=n=>n>=1e9?(n/1e9).toFixed(2)+' GB':n>=1e6?(n/1e6).toFixed(1)+' MB':Math.ceil(n/1000)+' KB';
const title=s=>s.replace(/_/g,' ').replace(/\s+/g,' ').replace(/\s*,\s*/g,', ').trim().toLowerCase().replace(/\b\w/g,l=>l.toUpperCase()).replace(/\b(Rwhs|Gwp|Phc|Sh)\b/g,l=>l.toUpperCase());
const date=t=>t?new Date(t.slice(0,10)+'T12:00:00').toLocaleDateString('en-GB',{day:'numeric',month:'short',year:'numeric'}):'No date';
const total=rows=>rows.reduce((n,p)=>n+p.size,0);
const unique=a=>[...new Set(a)].sort((a,b)=>a.localeCompare(b));
const textFor=p=>[p.id,p.site,title(p.site),p.activity,p.block].join(' ').toLowerCase();
const slug=s=>s.replace(/[^a-zA-Z0-9]+/g,'-').replace(/^-|-$/g,'');
let catalog,photos=[],sites=[],filtered=[],page=0,current=0,view='grid',busy=false;
const perPage=24;
function button(label,ic,fn,cl='secondary'){
  const b=el('button',cl);
  b.type='button';b.append(icon(ic),label);b.onclick=fn;return b;
}
function badge(block){
  const b=el('span','badge',block);b.dataset.block=block;return b;
}
function downloadPhoto(p,cl){
  const a=el('a',cl);a.href='/media/'+p.asset;a.download=p.path.split('/').pop();
  a.setAttribute('aria-label','Download '+p.id);a.title='Download photo';a.append(icon('download'));return a;
}
function thumbnail(p){
  const img=el('img');img.alt=title(p.site)+' · '+p.activity;img.loading='lazy';
  img.src='/thumb/'+p.id+'.webp';
  img.onerror=()=>{img.onerror=null;img.src='/media/'+p.asset};
  return img;
}
function card(p,i){
  const c=el('article','card');
  const open=el('button','open');
  open.setAttribute('aria-label','View '+p.id+' at '+title(p.site));
  const frame=el('div','frame');frame.append(thumbnail(p));
  const body=el('div','body'),name=el('h3',null,title(p.site));name.title=p.site;
  const type=el('p','activity',p.activity.replaceAll('_',' '));
  const foot=el('div','foot'),when=el('span','when');
  when.append(icon('calendar-days'),date(p.time));
  foot.append(when,el('span','id',p.id));
  body.append(name,type,foot);
  open.append(frame,badge(p.block),body);
  open.onclick=()=>detail(i);
  c.append(open,downloadPhoto(p,'quick'));return c;
}
function fill(key,values,placeholder,label=x=>x){
  const target=$(key),v=target.value;
  target.replaceChildren(new Option(placeholder,''));
  for(const x of values)target.add(new Option(label(x),x));
  if(values.includes(v))target.value=v;
}
function update(){
  const inBlock=photos.filter(p=>!$('block').value||p.block===$('block').value);
  fill('site',unique(inBlock.map(p=>p.site)),'All sites',title);
  const atSite=inBlock.filter(p=>!$('site').value||p.site===$('site').value);
  fill('activity',unique(atSite.map(p=>p.activity)),'All activities',s=>s.replaceAll('_',' '));
  const work=atSite.filter(p=>!$('activity').value||p.activity===$('activity').value);
  fill('day',unique(work.map(p=>p.time?.slice(0,10)).filter(Boolean)),'All dates',date);
  const q=$('search').value.trim().toLowerCase();
  const code=q.match(/^(?:rec\s*)?(\d+)$/);
  filtered=work.filter(p=>(!$('day').value||p.time?.startsWith($('day').value))&&
    (!q||(code?Number(p.id.slice(3))===Number(code[1]):textFor(p).includes(q))));
  const byDate=(a,b)=>(a.time||'').localeCompare(b.time||'')||a.id.localeCompare(b.id);
  const sorts={old:byDate,new:(a,b)=>byDate(b,a),id:(a,b)=>a.id.localeCompare(b.id,'en',{numeric:true}),site:(a,b)=>a.site.localeCompare(b.site)||byDate(a,b),mix:(a,b)=>a.order-b.order};
  filtered.sort(sorts[$('sort').value]);
  $('clear').hidden=!(q||['block','site','activity','day'].some(k=>$(k).value));
  $('filtered').hidden=$('clear').hidden||!filtered.length;
  $('count').textContent=count(filtered.length)+(filtered.length===1?' photo':' photos');
  page=0;draw();
}
function reset(){
  for(const k of ['search','block','site','activity','day'])$(k).value='';
  update();
}
function draw(){
  const host=$('photos'),pages=$('pages');host.className=view;
  host.replaceChildren();pages.replaceChildren();
  const start=page*perPage,last=Math.ceil(filtered.length/perPage);
  if(!filtered.length){
    const e=el('div','empty');e.append(icon('search'),el('h2',null,'No matching photos'),button('Clear filters','refresh-cw',reset));host.append(e);return;
  }
  filtered.slice(start,start+perPage).forEach((p,i)=>host.append(card(p,start+i)));
  const turn=n=>{page=n;draw();window.scrollTo({top:0,behavior:'instant'})};
  if(last>1){
    const prev=button('Previous','chevron-left',()=>turn(page-1));
    prev.disabled=!page;
    const next=button('Next','chevron-right',()=>turn(page+1));
    next.disabled=page===last-1;
    pages.append(prev,el('span',null,'Page '+(page+1)+' of '+last),next);
  }
}
function showSites(){
  const block=$('siteBlock').value,q=$('siteSearch').value.toLowerCase().trim();
  const shown=sites.filter(s=>(!block||s.block===block)&&[s.site,title(s.site),s.block].join(' ').toLowerCase().includes(q));
  $('siteCount').textContent=count(shown.length)+' sites · '+count(shown.reduce((n,s)=>n+s.rows.length,0))+' photos';
  const host=$('locations');host.replaceChildren();
  if(!shown.length)host.append(el('p','empty','No matching sites'));
  for(const s of shown){
    const row=el('article','location');
    const b=el('button','browse');
    const text=el('div');text.append(el('h3',null,title(s.site)),el('p','muted',s.block+' · '+s.rows.length+' photos'));
    b.append(thumbnail(s.rows[0]),text);
    b.onclick=()=>{
      reset();$('block').value=s.block;update();$('site').value=s.site;update();
      location.hash='gallery';
    };
    const save=button('','download',()=>download(s.rows,slug(s.block+'-'+s.site)+'.zip'),'square');
    save.title='Download site ZIP · '+size(total(s.rows));save.setAttribute('aria-label','Download '+title(s.site)+' ZIP');
    row.append(b,save);host.append(row);
  }
}
function showDownloads(){
  const host=$('files');host.replaceChildren();
  function line(name,info,ic,control){
    const r=el('article','file'),left=el('span','fileIcon'),text=el('div','fileText');
    left.append(icon(ic));text.append(el('h3',null,name),el('p','muted',info));
    r.append(left,text,control);host.append(r);
  }
  line('All photos',count(photos.length)+' photos · 4 block folders · '+size(total(photos)),'folder-archive',
    button('Download ZIP','download',()=>download(photos,'RWHS-All-Photos.zip'),'primary'));
  const report=el('a','secondary');report.href='/report.xlsx';report.download=catalog.report.file;
  report.append(icon('file-spreadsheet'),'Excel report');
  line('Delivery history','File paths, original metadata and recorded changes · '+size(catalog.report.size),'file-spreadsheet',report);
  host.append(el('h2',null,'By block'));
  for(const a of catalog.archives){
    const rows=photos.filter(p=>p.file===a.file);
    line(a.block,count(rows.length)+' photos · '+unique(rows.map(p=>p.site)).length+' sites · '+size(a.size),'archive',
      button('Download ZIP','download',()=>download(rows,a.file)));
  }
}
function route(){
  const target=['sites','downloads'].includes(location.hash.slice(1))?location.hash.slice(1):'gallery';
  for(const [id,nav]of [['gallery','galleryNav'],['downloads','downloadNav'],['sites','siteNav']]){
    $(id).hidden=target!==id;
    if(target===id)$(nav).setAttribute('aria-current','page');else $(nav).removeAttribute('aria-current');
  }
  document.title=$(target).querySelector('h1').textContent+' · RWHS';
  window.scrollTo(0,0);
}
function zoom(on){
  $('canvas').classList.toggle('zoom',on);
  $('zoom').replaceChildren(icon(on?'zoom-out':'zoom-in'));
  $('zoom').setAttribute('aria-label',on?'Zoom out':'Zoom in');
}
function detail(i){
  if(!filtered[i])return;
  current=i;
  const p=filtered[i],img=$('full');
  $('siteName').textContent=title(p.site);$('record').textContent=p.id;
  img.className='';turns=0;
  $('work').textContent=p.activity;
  const fields=$('fields');fields.replaceChildren();
  for(const [k,v]of [['Block',p.block],['Register date',date(p.time)],['Register time',p.time?.slice(11)],['Filename',p.path.split('/').pop()],['Image',p.format+' · '+p.width+' × '+p.height],['File size',size(p.size)],['Delivery',p.changed===null?null:p.changed?'Edited':'Unchanged']]){
    if(v)fields.append(el('dt',null,k),el('dd',null,v));
  }
  const note=p.note||(p.format==='JPEG'&&p.path.endsWith('.png')?'The source uses a .png filename for a JPEG image. The ZIP keeps that name.':'');
  $('note').hidden=!note;$('note').textContent=note;
  $('save').href='/media/'+p.asset;$('save').download=p.path.split('/').pop();
  $('prev').disabled=i===0;$('next').disabled=i===filtered.length-1;
  zoom(false);img.hidden=false;$('retryFull').hidden=true;
  img.alt=p.activity+' · '+title(p.site);img.src=$('save').href;
  img.onerror=()=>{img.hidden=true;$('retryFull').hidden=false};
  if(!$('detail').open)$('detail').showModal();
}
let turns=0;
$('rotate').onclick=()=>{
  zoom(false);
  turns=(turns+1)%4;
  $('full').className='r'+turns;
};
$('prev').onclick=()=>detail(current-1);$('next').onclick=()=>detail(current+1);
$('retryFull').onclick=()=>detail(current);$('close').onclick=()=>$('detail').close();
$('zoom').onclick=$('full').onclick=()=>zoom(!$('canvas').classList.contains('zoom'));
$('detail').onclick=e=>{if(e.target===$('detail'))$('detail').close()};
document.addEventListener('keydown',e=>{
  if($('detail').open){
    if(e.key==='ArrowLeft')detail(current-1);
    if(e.key==='ArrowRight')detail(current+1);
  }else if(e.key==='/'&&!['INPUT','SELECT'].includes(e.target.tagName)){
    e.preventDefault();
    if(!$('gallery').hidden)$('search').focus();
    else if(!$('sites').hidden)$('siteSearch').focus();
  }
});
for(const k of ['block','site','activity','day','sort'])$(k).onchange=()=>{
  const names=['block','site','activity','day'];
  if(names.includes(k))for(const name of names.slice(names.indexOf(k)+1))$(name).value='';
  update();
};
$('search').oninput=update;$('clear').onclick=reset;
$('filtered').onclick=()=>download(filtered,slug($('site').value||$('block').value||'RWHS')+'-selection.zip');
$('siteSearch').oninput=showSites;$('siteBlock').onchange=showSites;
$('retry').onclick=()=>location.reload();
for(const k of ['grid','list'])$(k).onclick=()=>{
  view=k;for(const id of ['grid','list'])$(id).setAttribute('aria-pressed',String(k===id));draw();
};
window.onhashchange=route;
async function loadJSON(url){
  const r=await fetch(url);if(!r.ok)throw Error('Unable to load '+url);return r.json();
}
const registration='serviceWorker'in navigator?navigator.serviceWorker.register('/sw.js').catch(()=>null):null;
async function download(rows,name){
  if(busy)return;
  busy=true;
  const controls=[...document.querySelectorAll('#files button,#filtered,.location .square')];
  controls.forEach(b=>b.disabled=true);
  const status=$('jobStatus'),progress=$('progress'),task=new AbortController();
  $('job').hidden=false;$('jobName').textContent=name;progress.hidden=false;progress.value=0;progress.max=rows.length;
  status.textContent='Preparing '+count(rows.length)+' photos · '+size(total(rows));
  const update=(done,all)=>{progress.value=done;status.textContent=count(done)+' of '+count(all)+' photos · Keep this tab open'};
  let sink,channel,frame;
  $('stop').onclick=()=>task.abort();
  try{
    if(window.showSaveFilePicker){
      const h=await showSaveFilePicker({suggestedName:name,types:[{description:'ZIP archive',accept:{'application/zip':['.zip']}}]});
      const plan=RWZip.plan(await loadJSON('/layout.json'),rows);
      sink=await h.createWritable();
      for await(const bytes of RWZip.chunks(plan,p=>RWZip.fetchBytes(p,task.signal),update)){
        task.signal.throwIfAborted();
        await sink.write(bytes);
      }
      await sink.close();sink=null;
    }else{
      await registration;
      if(!navigator.serviceWorker?.controller&&registration){
        await Promise.race([new Promise(resolve=>navigator.serviceWorker.addEventListener('controllerchange',resolve,{once:true})),new Promise(r=>setTimeout(r,2500))]);
      }
      if(!navigator.serviceWorker?.controller||!window.BroadcastChannel)throw Error('Use a current Chrome, Edge or Firefox browser for ZIP downloads.');
      const key=crypto.randomUUID();
      channel=new BroadcastChannel(key);
      frame=el('iframe');frame.hidden=true;frame.name=key;document.body.append(frame);
      const form=el('form');form.method='POST';form.action='/make-zip';form.target=key;
      for(const [n,value] of Object.entries({ids:rows.map(p=>p.id).join(','),key,name,page:window.deliveryPage||''})){
        const input=el('input');input.type='hidden';input.name=n;input.value=value;form.append(input);
      }
      document.body.append(form);
      await new Promise((resolve,reject)=>{
        let timer;
        const tick=()=>{clearTimeout(timer);timer=setTimeout(()=>reject(Error('Download stalled. Please retry.')),90000)};
        tick();
        task.signal.onabort=()=>{clearTimeout(timer);navigator.serviceWorker.controller?.postMessage({cancel:key});reject(task.signal.reason)};
        channel.onmessage=({data})=>{
          clearTimeout(timer);
          if(data.error)reject(Error(data.error));else if(data.complete)resolve();else{update(data.done,data.total);tick()}
        };
        form.submit();form.remove();
      });
    }
    status.textContent='ZIP ready · '+count(rows.length)+' photos';
  }catch(e){
    if(sink)await sink.abort().catch(()=>{});
    status.textContent=e.name==='AbortError'?'Download cancelled':e.message;
    task.abort();
  }finally{
    channel?.close();if(frame)setTimeout(()=>frame.remove(),10000);
    progress.hidden=true;busy=false;controls.forEach(b=>b.disabled=false);
    $('stop').onclick=()=>{$('job').hidden=true};
  }
}
async function init(){
  route();
  catalog=window.initialDelivery||await loadJSON('/delivery.json');photos=catalog.photos;
  const blocks=unique(photos.map(p=>p.block));
  fill('block',blocks,'All blocks');fill('siteBlock',blocks,'All blocks');
  const groups=new Map();
  for(const p of photos){
    const key=p.block+'/'+p.site;
    if(!groups.has(key))groups.set(key,{block:p.block,site:p.site,rows:[]});
    groups.get(key).rows.push(p);
  }
  sites=[...groups.values()].sort((a,b)=>a.site.localeCompare(b.site));
  // Rotate through blocks and sites to avoid a wall of near-identical photos from one visit.
  for(const s of sites){
    const cover=s.rows.findIndex(p=>p.width>p.height && p.activity===s.rows[0].activity) ;
    const i=cover>=0?cover:s.rows.findIndex(p=>p.activity==='Shaft Cleaning'&&s.rows[0].activity==='Post Survey'&&s.rows[0].width<s.rows[0].height);
    if(i>0)s.rows.unshift(...s.rows.splice(i,1));
  }
  const byBlock=blocks.map(b=>sites.filter(s=>s.block===b));
  let idx=0;
  for(let n=0;idx<photos.length;n++){
    for(let i=0;i<Math.max(...byBlock.map(b=>b.length));i++){
      for(const group of byBlock){
        const p=group[i]?.rows[n];if(p)p.order=idx++;
      }
    }
  }
  $('stats').textContent=blocks.length+' blocks  ·  '+sites.length+' sites  ·  '+unique(photos.map(p=>p.activity)).length+' activities';
  showDownloads();showSites();update();route();
}
init().catch(e=>{$('error').hidden=false;$('stats').textContent='Delivery unavailable';console.error(e)});

