'use strict';
// Cloudflare-only shell and safe catalogue. Render keeps using the original public directory.
const fs=require('node:fs/promises');
const path=require('node:path');
function project({id,block,site,activity,time}){
  if(!/^REC\d+$/.test(id))throw Error('Invalid preview ID');
  return {id,block,site,activity,time};
}
function shell(html,role){
  const preview=role==='preview';
