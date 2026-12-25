(function(){
  'use strict';
  const editor=$('editor'),input=$('photoFile'),save=$('commitPhoto'),restore=$('restore');
  const status=$('editStatus'),limit=8*1024*1024;
  let record,url,payload,saving=false,sequence=0;
  const start=el('button','secondary','Replace photo');
  start.id='replace';
  $('save').after(start);

  function message(text,failed=false){
    status.textContent=text;
    status.dataset.error=String(failed);
  }
  function resetFile(){
    sequence++;
    if(url)URL.revokeObjectURL(url);
    url=null;payload=null;
    $('after').removeAttribute('src');
    $('after').hidden=save.disabled=true;
    $('chooseHint').hidden=false;
    message('');
  }
  start.onclick=()=>{
    record=filtered[current];
    if(!record)return;
    input.value='';
    resetFile();
    $('editRecord').textContent=record.id+' · '+title(record.site)+' · '+record.activity;
    $('before').src=$('save').href;
    restore.hidden=!record.revision;
    editor.showModal();
  };
  editor.addEventListener('keydown',e=>e.stopPropagation());
  editor.oncancel=e=>{if(saving)e.preventDefault()};
  $('dismiss').onclick=()=>editor.close();
  editor.onclose=resetFile;

  function render(image,width,height,quality){
    const canvas=document.createElement('canvas');
    canvas.width=width;canvas.height=height;
    const ctx=canvas.getContext('2d',{alpha:false});
    ctx.fillStyle='#fff';
    ctx.fillRect(0,0,width,height);
    ctx.drawImage(image,0,0,width,height);
    return new Promise((resolve,reject)=>canvas.toBlob(
      value=>value?resolve(value):reject(Error('Cannot encode image.')),'image/jpeg',quality));
  }
  async function prepare(file){
    if(!file.size||file.size>limit)throw Error('Choose a photo up to 8 MB.');
    const head=new Uint8Array(await file.slice(0,12).arrayBuffer());
    const jpeg=head[0]===255&&head[1]===216;
    const type=String.fromCharCode(...head);
    if(!jpeg&&!type.startsWith('\x89PNG')&&!(type.startsWith('RIFF')&&type.endsWith('WEBP')))
      throw Error('Choose a JPEG, PNG or WebP photo.');
    const image=await createImageBitmap(file).catch(()=>{throw Error('This photo could not be opened.')});
    try{
      const {width:w,height:h}=image;
      if(w*h>50000000||Math.max(w,h)>12000)throw Error('Choose a smaller resolution, up to 50 megapixels.');
      const photo=jpeg?file:await render(image,w,h,.95);
      if(photo.size>limit)throw Error('The converted JPEG exceeds 8 MB.');
      const ratio=Math.min(1,600/Math.max(w,h));
      const thumb=await render(image,Math.max(1,Math.round(w*ratio)),Math.max(1,Math.round(h*ratio)),.80);
      return {photo,thumb,info:w+' × '+h+' · '+size(photo.size)+(jpeg?' · JPEG':' · Converted to JPEG')};
    }finally{image.close()}
  }
  input.onchange=async()=>{
    resetFile();
    const file=input.files[0],key=sequence;
    if(!file)return;
    message('Preparing preview…');
    try{
      const ready=await prepare(file);
      if(key!==sequence)return;
      payload=ready;
      url=URL.createObjectURL(ready.photo);
      $('after').src=url;
      $('after').hidden=false;$('chooseHint').hidden=true;
      message(ready.info);
      save.disabled=saving;
    }catch(error){if(key===sequence)message(error.message,true)}
  };
  const problem={
    403:'Full access has expired. Sign in again.',
    409:'Another user changed this record. Reload before replacing it.',
    413:'Choose a smaller photo, up to 8 MB.',
    415:'The JPEG is invalid or incomplete. Export a new JPEG and retry.',
    507:'Replacement storage is full. Restore an earlier photo to free space.'
  };
  async function publish(remove){
    if(saving||(!remove&&!payload))return;
    if(busy)return message('Finish the ZIP download before changing this photo.',true);
    if(remove&&!confirm('Restore the delivered photo for '+record.id+'? The current replacement will be removed.'))return;
    saving=true;
    input.disabled=save.disabled=restore.disabled=$('dismiss').disabled=true;
    message(remove?'Restoring original…':'Saving photo…');
    try{
      const headers={'X-Revision':record.revision||'base'};
      const options={method:remove?'DELETE':'PUT',headers};
      if(!remove){
        headers['Content-Type']='application/octet-stream';
        headers['X-Photo-Size']=String(payload.photo.size);
        options.body=new Blob([payload.photo,payload.thumb]);
      }
      const response=await fetch('/replace/'+record.id,options);
      if(!response.ok)throw Error(problem[response.status]||'Could not save. Check your connection and retry.');
      const result=await response.json();
      RWChanges.update(catalog,record,result.active);
      showDownloads();showSites();draw();detail(current);
      if(remove){
        $('note').textContent='Original delivery restored. '+($('note').textContent||'');
        $('note').hidden=false;
      }
      editor.close();
    }catch(error){message(error.message,true)}
    finally{
      saving=input.disabled=restore.disabled=$('dismiss').disabled=false;
      save.disabled=!payload;
    }
  }
  save.onclick=()=>publish(false);
  restore.onclick=()=>publish(true);
})();
