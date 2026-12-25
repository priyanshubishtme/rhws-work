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
