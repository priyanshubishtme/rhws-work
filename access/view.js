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
