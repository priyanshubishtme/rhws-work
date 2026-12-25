export const LIMIT=8*1024*1024;
export const PREVIEW=320*1024;

// Basic container checks independent of the file extension. The editor also decodes
// the full image before enabling upload and renders a small, separate JPEG preview.
export function dimensions(bytes){
  const end=bytes.length;
  if(end<20||bytes[0]!==255||bytes[1]!==216||bytes[end-2]!==255||bytes[end-1]!==217)return;
  const read=i=>bytes[i]*256+bytes[i+1];
  let frame;
  for(let i=2;i+4<end;){
    if(bytes[i]!==255)return;
    while(bytes[i]===255)i++;
    const code=bytes[i++],length=read(i);
    if(length<2||i+length>end-2)return;
    if([192,193,194].includes(code)){
      if(length<11||frame)return;
      const height=read(i+3),width=read(i+5);
      if(!width||!height||width>12000||height>12000||width*height>50000000)return;
      frame={width,height};
    }
    if(code===218)return length>=8&&i+length<end-2?frame:undefined;
    i+=length;
  }
}

const table=Uint32Array.from({length:256},(_,n)=>{
  for(let j=0;j<8;j++)n=(n>>>1)^((n&1)?0xedb88320:0);
  return n;
});
export function crc32(bytes){
  let value=0xffffffff;
  for(let i=0;i<bytes.length;i++)value=(value>>>8)^table[(value^bytes[i])&255];
  return (~value)>>>0;
}

export async function describe(id,photo,preview){
  const frame=dimensions(photo),small=dimensions(preview);
  if(!frame||!small||Math.max(small.width,small.height)>640)return;
  const digest=await crypto.subtle.digest('SHA-256',photo);
  const checksum=Array.from(new Uint8Array(digest),x=>x.toString(16).padStart(2,'0')).join('');
  return {...frame,id,format:'JPEG',size:photo.length,checksum,crc:crc32(photo),
    revision:crypto.randomUUID(),updated:new Date().toISOString()};
}
