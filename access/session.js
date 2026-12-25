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
