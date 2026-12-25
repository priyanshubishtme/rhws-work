'use strict';
const field=document.getElementById('password');
const reveal=document.getElementById('reveal');
const submit=document.getElementById('enter');
const notice=document.getElementById('status');
reveal.onclick=()=>{
  const show=field.type==='password';
  field.type=show?'text':'password';
  reveal.textContent=show?'Hide':'Show';
};
document.getElementById('access').onsubmit=async event=>{
  event.preventDefault();
  submit.disabled=true;notice.textContent='';
  try{
    const result=await fetch('/auth/login',{method:'POST',headers:{'Content-Type':'text/plain'},body:field.value,redirect:'error'});
    field.value='';
    if(!result.ok){
      notice.textContent=result.status===401?'Incorrect password. Please try again.':'Sign-in unavailable. Please try again.';
      field.focus();return;
    }
    if('BroadcastChannel' in window)new BroadcastChannel('rwhs-access').postMessage('changed');
    location.replace('/');
  }catch{notice.textContent='Could not connect. Check your connection.'}
  finally{submit.disabled=false}
};
