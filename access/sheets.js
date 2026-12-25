// Gallery previews are drawn only when they enter the viewport.
const sheetCache=new Map();
let shortlistOnly=false;
const shortlisted=new Set((()=>{try{return JSON.parse(sessionStorage.getItem('rwShortlist')||'[]')}catch{return []}})());
function markShortlist(){
  const button=document.getElementById('shortlistPhoto');
  if(!button)return;
  const p=filtered[current];
  button.textContent=p&&shortlisted.has(p.id)?'Remove from shortlist':'Add to shortlist';
}
function sheetImage(name){
  if(sheetCache.has(name)){
    const cached=sheetCache.get(name);
    sheetCache.delete(name);sheetCache.set(name,cached);return cached;
  }
  const promise=new Promise((resolve,reject)=>{
    const img=new Image();
    img.onload=()=>resolve(img);
    img.onerror=()=>{sheetCache.delete(name);reject(Error('Preview unavailable'))};
    img.src='/thumb/'+name+'.webp';
  });
  sheetCache.set(name,promise);
  if(sheetCache.size>12)sheetCache.delete(sheetCache.keys().next().value);
  return promise;
}
const sheetObserver=new IntersectionObserver(entries=>{
  for(const entry of entries){
    if(!entry.isIntersecting)continue;
    const canvas=entry.target;
    sheetObserver.unobserve(canvas);
    const [name,x,y]=canvas.sheet;
    sheetImage(name).then(img=>{
      canvas.getContext('2d').drawImage(img,x*160,y*120,160,120,0,0,160,120);
    }).catch(()=>{canvas.classList.add('previewFailed')});
  }
},{rootMargin:'120px'});
function sheetTile(p){
  const pos=globalThis.previewSheets[p.id];
  if(!pos||p.revision){
    const img=document.createElement('img');
    img.alt=p.site+' · '+p.activity;
    img.loading='lazy';
    img.src='/thumb/'+p.id+(p.revision?'~'+p.revision+'.jpg':'.webp');
    return img;
  }
  const canvas=document.createElement('canvas');
  canvas.width=160;canvas.height=120;canvas.sheet=pos;
  canvas.setAttribute('role','img');
  canvas.setAttribute('aria-label',p.site+' · '+p.activity);
  sheetObserver.observe(canvas);
  return canvas;
}
function photoPreview(p){
  return '/thumb/'+(p.revision?p.asset:p.id+'.webp');
}
function loadOriginal(){
  const p=filtered[current],img=document.getElementById('full');
  if(!p||img.dataset.original===p.id)return;
  img.dataset.original=p.id;
  const button=document.getElementById('loadOriginal');
  if(button)button.textContent='Loading full resolution…';
  const finish=()=>{
    if(img.dataset.original===p.id&&button)button.textContent='Full resolution loaded';
  };
  img.addEventListener('load',finish,{once:true});
  img.src='/media/'+p.asset;
}
function wireGallery(){
  const $=id=>document.getElementById(id);
  if($('save')){
    const full=document.createElement('button');
    full.className='secondary';full.id='loadOriginal';full.textContent='Load full resolution';
    $('save').before(full);
    full.onclick=()=>loadOriginal();
    const mark=document.createElement('button');
    mark.id='shortlistPhoto';mark.className='secondary';mark.textContent='Add to shortlist';
    $('save').before(mark);
    mark.onclick=()=>{
      const p=filtered[current];if(!p)return;
      if(shortlisted.has(p.id))shortlisted.delete(p.id);else shortlisted.add(p.id);
      try{sessionStorage.setItem('rwShortlist',JSON.stringify([...shortlisted]))}catch{}
      markShortlist();
      $('shortlistView').textContent='Shortlist ('+shortlisted.size+')';
    };
    const filter=document.createElement('button');
    filter.id='shortlistView';filter.className='secondary';
    filter.textContent='Shortlist ('+shortlisted.size+')';
    $('photos').before(filter);
    filter.onclick=()=>{
      shortlistOnly=!shortlistOnly;
      filter.setAttribute('aria-pressed',String(shortlistOnly));
      update();
    };
    const zip=document.createElement('button');
    zip.id='shortlistZip';zip.className='secondary';zip.textContent='Download shortlist';
    filter.after(zip);
    zip.onclick=()=>{const chosen=photos.filter(p=>shortlisted.has(p.id));if(chosen.length)download(chosen,'RWHS-shortlist.zip')};
  }
  let start;
  $('canvas').addEventListener('touchstart',e=>{
    if(e.touches.length===1)start=[e.touches[0].clientX,e.touches[0].clientY];
  },{passive:true});
  $('canvas').addEventListener('touchend',e=>{
    if(!start||$('canvas').classList.contains('zoom'))return;
    const dx=e.changedTouches[0].clientX-start[0],dy=e.changedTouches[0].clientY-start[1];
    start=null;
    if(Math.abs(dx)>55&&Math.abs(dx)>Math.abs(dy)*1.5)$(dx<0?'next':'prev').click();
  },{passive:true});
}
document.addEventListener('DOMContentLoaded',wireGallery,{once:true});
