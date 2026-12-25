'use strict';
(()=>{
  const channel='BroadcastChannel' in window?new BroadcastChannel('rwhs-access'):null;
  const refresh=()=>location.replace('/');
  if(channel)channel.onmessage=refresh;
  const out=document.getElementById('signout');
  out.onclick=async()=>{
    out.disabled=true;
    try{
      const response=await fetch('/auth/logout',{method:'POST'});
      if(!response.ok)throw Error();
      channel?.postMessage('changed');refresh();
    }catch{out.disabled=false;alert('Sign out failed. Check your connection and retry.')}
  };
  let last=Date.now(),renewed=last,pending=false;
  async function active(){
    if(pending)return;
    const now=Date.now();
    if(now-last>=1800000){refresh();return}
    last=now;
    if(now-renewed<60000)return;
    pending=true;
    try{
      const response=await fetch('/auth/refresh',{method:'POST'});
      if(!response.ok||await response.text()!==document.body.dataset.role){refresh();return}
      renewed=now;
    }catch{/* Retry on the next interaction. */}
    finally{pending=false}
  }
  for(const type of ['pointerdown','keydown','scroll'])window.addEventListener(type,active,{passive:true});
  window.addEventListener('pageshow',event=>{if(event.persisted)refresh()});
  setInterval(()=>{
    if(document.querySelector('#job:not([hidden]) progress:not([hidden])'))active();
    else if(Date.now()-last>=1800000)refresh();
  },15000);
})();
