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
