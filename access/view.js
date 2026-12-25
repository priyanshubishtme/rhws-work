'use strict';
const $=id=>document.getElementById(id);
const node=(tag,style,text)=>{
  const e=document.createElement(tag);
  if(style)e.className=style;
  if(text!==undefined)e.textContent=text;
  return e;
};
function icon(name){
  const ns='http://www.w3.org/2000/svg';
  const svg=document.createElementNS(ns,'svg'),use=document.createElementNS(ns,'use');
  use.setAttribute('href','/icons.svg#'+name);svg.setAttribute('aria-hidden','true');
  svg.append(use);return svg;
}
for(const i of document.querySelectorAll('[data-icon]'))i.replaceWith(icon(i.dataset.icon));
const title=s=>s.replace(/_/g,' ').replace(/\s+/g,' ').replace(/\s*,\s*/g,', ').trim().toLowerCase()
  .replace(/\b\w/g,l=>l.toUpperCase()).replace(/\b(Rwhs|Gwp|Phc|Sh)\b/g,l=>l.toUpperCase());
const date=t=>t?new Date(t.slice(0,10)+'T12:00:00').toLocaleDateString('en-GB',{day:'numeric',month:'short',year:'numeric'}):'No date';
const values=(rows,key)=>[...new Set(rows.map(p=>p[key]).filter(Boolean))].sort();
const count=n=>n.toLocaleString('en-US');
const src=p=>'/thumb/'+p.id+(p.revision?'~'+p.revision+'.jpg':'.webp');
let photos=[],sites=[],rows=[],page=0,current=0,turns=0;
const limit=24;

for(const action of ['contextmenu','dragstart']){
  document.addEventListener(action,event=>{
    if(event.target.closest('img,.card,.browse,#canvas'))event.preventDefault();
  });
}
function image(p){
  const img=node('img');img.src=src(p);img.alt=title(p.site)+' · '+p.activity;
  img.draggable=false;img.loading='lazy';return img;
}
function options(id,choices,label,show=x=>x){
  const field=$(id),old=field.value;
  field.replaceChildren(new Option(label,''));
  for(const v of choices)field.add(new Option(show(v),v));
  if(choices.includes(old))field.value=old;
}
function reset(){
  for(const id of ['block','site','activity','day','search'])$(id).value='';
}
function update(){
  const match=k=>p=>!$(k).value||p[k]===$(k).value;
  const block=photos.filter(match('block'));
  options('site',values(block,'site'),'All sites',title);
  const site=block.filter(match('site'));
  options('activity',values(site,'activity'),'All activities',title);
  const activity=site.filter(match('activity'));
  options('day',values(activity,'day'),'All dates',date);
  const q=$('search').value.trim().toLowerCase();
  const id=q.match(/^(?:rec\s*)?(\d+)$/)?.[1];
  rows=activity.filter(match('day')).filter(p=>id?Number(p.id.slice(3))===Number(id):p.key.includes(q));
  const oldest=(a,b)=>(a.time||'').localeCompare(b.time||'')||a.id.localeCompare(b.id);
  const order={old:oldest,new:(a,b)=>oldest(b,a),site:(a,b)=>a.site.localeCompare(b.site)||oldest(a,b),
    id:(a,b)=>a.id.localeCompare(b.id,'en',{numeric:true}),mix:(a,b)=>a.rank-b.rank};
  rows.sort(order[$('sort').value]);
  $('count').textContent=count(rows.length)+(rows.length===1?' photo':' photos');
  $('clear').hidden=!q&&!['block','site','activity','day'].some(k=>$(k).value);
  draw(0);
}
function draw(n){
  page=n;
  const host=$('photos'),pages=$('pages'),start=page*limit,last=Math.ceil(rows.length/limit);
  host.replaceChildren();pages.replaceChildren();
  if(!rows.length)host.append(node('div','empty','No matching photos. Try clearing filters.'));
  rows.slice(start,start+limit).forEach((p,i)=>{
    const card=node('article','card'),open=node('button','open'),frame=node('div','frame');
    const badge=node('span','badge',p.block),body=node('div','body');
    const foot=node('div','foot'),time=node('span','when');
    badge.dataset.block=p.block;frame.append(image(p));
    time.append(icon('calendar-days'),date(p.time));foot.append(time,node('span','id',p.id));
    body.append(node('h3',null,title(p.site)),node('p','activity',p.activity.replaceAll('_',' ')),foot);
    open.append(frame,badge,body);open.onclick=()=>view(start+i);
    card.append(open);host.append(card);
  });
  function go(label,step){
    const b=node('button','secondary');b.append(icon(step===1?'chevron-right':'chevron-left'),label);
    b.disabled=page+step<0||page+step>=last;
    b.onclick=()=>{draw(page+step);scrollTo(0,0)};
    return b;
  }
  if(last>1)pages.append(go('Previous',-1),node('span',null,'Page '+(page+1)+' of '+last),go('Next',1));
}
function showSites(){
  const text=$('siteSearch').value.toLowerCase().trim(),block=$('siteBlock').value;
  const list=sites.filter(s=>(!block||block===s.block)&&[s.block,s.site,title(s.site)].join(' ').toLowerCase().includes(text));
  $('siteCount').textContent=list.length+' sites · '+count(list.reduce((n,s)=>n+s.photos.length,0))+' photos';
  const host=$('locations');host.replaceChildren();
  if(!list.length)host.append(node('p','empty','No matching sites'));
  for(const s of list){
    const locationCard=node('article','location'),button=node('button','browse'),text=node('div');
    text.append(node('h3',null,title(s.site)),node('p','muted',s.block+' · '+s.photos.length+' photos'));
    button.append(image(s.photos[0]),text);
    button.onclick=()=>{
      reset();$('block').value=s.block;
      options('site',[s.site],'All sites',title);$('site').value=s.site;
      update();location.hash='gallery';
    };
    locationCard.append(button);host.append(locationCard);
  }
}
function view(i){
  const p=rows[i];if(!p)return;
  current=i;turns=0;
  $('siteName').textContent=title(p.site);$('record').textContent=p.id;$('work').textContent=p.activity;
  const fields=$('fields');fields.replaceChildren();
  for(const [k,v]of [['Block',p.block],['Register date',date(p.time)],['Register time',p.time?.slice(11)]]){
    if(v)fields.append(node('dt',null,k),node('dd',null,v));
  }
  $('note').textContent='Preview only · Original files require full access.';$('note').hidden=false;
  $('prev').disabled=i===0;$('next').disabled=i===rows.length-1;
  const img=$('full');img.hidden=false;img.className='';img.draggable=false;
  img.alt=title(p.site);$('retryFull').hidden=true;
  img.onerror=()=>{img.hidden=true;$('retryFull').hidden=false};
  img.src=src(p);
  if(!$('detail').open)$('detail').showModal();
}
function route(){
  const site=location.hash==='#sites';
  $('gallery').hidden=site;$('sites').hidden=!site;
  $(site?'siteNav':'galleryNav').setAttribute('aria-current','page');
  $(site?'galleryNav':'siteNav').removeAttribute('aria-current');
  document.title=(site?'Sites':'Photo library')+' · Preview';
  scrollTo(0,0);
}
$('rotate').onclick=()=>{turns=(turns+1)%4;$('full').className='r'+turns};
$('prev').onclick=()=>view(current-1);$('next').onclick=()=>view(current+1);
$('retryFull').onclick=()=>view(current);$('close').onclick=()=>$('detail').close();
$('detail').onclick=e=>{if(e.target===$('detail'))$('detail').close()};
window.addEventListener('keydown',e=>{
  if($('detail').open){
    if(e.key==='ArrowLeft')view(current-1);
    if(e.key==='ArrowRight')view(current+1);
  }else if(e.key==='/'&&!['INPUT','SELECT'].includes(e.target.tagName)){
    e.preventDefault();$($('gallery').hidden?'siteSearch':'search').focus();
  }
});
for(const k of ['block','site','activity','day','sort'])$(k).onchange=()=>{
  const keys=['block','site','activity','day'];
  if(keys.includes(k))for(const name of keys.slice(keys.indexOf(k)+1))$(name).value='';
  update();
};
for(const k of ['grid','list'])$(k).onclick=()=>{
  $('photos').className=k;
  for(const id of ['grid','list'])$(id).setAttribute('aria-pressed',String(id===k));
};
$('search').oninput=update;$('clear').onclick=()=>{reset();update()};
$('siteSearch').oninput=showSites;$('siteBlock').onchange=showSites;
$('retry').onclick=()=>location.reload();
window.onhashchange=route;
async function init(){
  const response=await fetch('/preview.json');
  if(response.status===401||response.status===403){location.replace('/');return}
  if(!response.ok)throw Error('Unavailable');
  photos=await response.json();
  const latest=await fetch('/previews.json');
  if(!latest.ok)throw Error('Cannot load current previews');
  const revisions=new Map((await latest.json()).map(item=>[item.id,item.revision]));
  const groups=new Map();
  for(const p of photos){
    p.revision=revisions.get(p.id);
    p.day=p.time?.slice(0,10);
    p.key=[p.id,p.block,p.site,title(p.site),p.activity].join(' ').toLowerCase();
    const key=p.block+'/'+p.site;
    if(!groups.has(key))groups.set(key,{block:p.block,site:p.site,photos:[]});
    groups.get(key).photos.push(p);
  }
  sites=[...groups.values()].sort((a,b)=>a.site.localeCompare(b.site));
  const blocks=values(photos,'block');
  const groupsByBlock=blocks.map(b=>sites.filter(s=>s.block===b));
  for(const [k,group]of groupsByBlock.entries()){
    group.forEach((s,i)=>s.photos.forEach((p,j)=>{p.rank=j*sites.length*blocks.length+i*blocks.length+k}));
  }
  options('block',blocks,'All blocks');options('siteBlock',blocks,'All blocks');
  $('stats').textContent=blocks.length+' blocks  ·  '+sites.length+' sites  ·  '+values(photos,'activity').length+' activities';
  $('photos').className='grid';update();showSites();route();
}
init().catch(()=>{$('error').hidden=false;$('stats').textContent='Previews unavailable'});
