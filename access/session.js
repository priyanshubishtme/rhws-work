'use strict';
(()=>{
  const channel='BroadcastChannel' in window?new BroadcastChannel('rwhs-access'):null;
  const refresh=()=>location.replace('/');
  if(channel)channel.onmessage=refresh;
