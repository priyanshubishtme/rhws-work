'use strict';
const $=id=>document.getElementById(id);
const node=(tag,style,text)=>{
  const e=document.createElement(tag);
  if(style)e.className=style;
