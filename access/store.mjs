import {describe,LIMIT,PREVIEW} from './jpeg.mjs';

const partSize=512*1024;
const budget=800*1024*1024; // Leave room for SQLite pages and indexes on the free tier.
const fail=status=>new Response(null,{status});

// One private object for the active overlay. The immutable delivery stays in Assets.
export class PhotoStore{
  constructor(ctx){
    this.storage=ctx.storage;
    this.sql=ctx.storage.sql;
    this.sql.exec('CREATE TABLE IF NOT EXISTS edits(id TEXT PRIMARY KEY,rev TEXT,meta TEXT,bytes INTEGER,thumb BLOB)');
    this.sql.exec('CREATE TABLE IF NOT EXISTS parts(id TEXT,n INTEGER,body BLOB,PRIMARY KEY(id,n))');
  }

  async fetch(request){
    const [,action,id,revision]=new URL(request.url).pathname.split('/');
    if(action==='list'||action==='previews'){
      const rows=action==='list'?
        this.sql.exec('SELECT meta FROM edits').toArray().map(r=>JSON.parse(r.meta)):
        this.sql.exec('SELECT id,rev AS revision FROM edits').toArray();
      return Response.json(rows);
    }
    if(action==='thumb'||action==='media'){
      const fields=action==='thumb'?'thumb':'meta';
      const [row]=this.sql.exec('SELECT '+fields+' FROM edits WHERE id=? AND rev=?',id,revision);
      if(!row)return fail(404);
      const body=row.thumb||new Blob(this.sql.exec('SELECT body FROM parts WHERE id=? ORDER BY n',id).toArray().map(r=>r.body));
      return new Response(body,{headers:{'Content-Type':'image/jpeg'}});
    }
    if(action!=='edit'||!/^REC\d+$/.test(id))return fail(404);
    const expected=request.headers.get('X-Revision');
    const remove=request.method==='DELETE';
    let photo,thumb,meta;
    if(!remove){
      const size=Number(request.headers.get('X-Photo-Size'));
      const bytes=new Uint8Array(await request.arrayBuffer());
      if(!Number.isInteger(size)||size<1||size>LIMIT||bytes.length<=size||bytes.length-size>PREVIEW)return fail(413);
      photo=bytes.subarray(0,size);
      thumb=bytes.subarray(size);
      meta=await describe(id,photo,thumb);
      if(!meta)return fail(415);
    }

    // Re-check after asynchronous work. A stale tab must not overwrite another editor.
    const status=this.storage.transactionSync(()=>{
      const [current]=this.sql.exec('SELECT rev,bytes FROM edits WHERE id=?',id);
      if((current?.rev||'base')!==expected||(!current&&remove))return 409;
      if(meta){
        const used=this.sql.exec('SELECT coalesce(sum(bytes),0) AS total FROM edits').one().total;
        if(used-(current?.bytes||0)+photo.length+thumb.length>budget)return 507;
      }
      this.sql.exec('DELETE FROM parts WHERE id=?',id);
      this.sql.exec('DELETE FROM edits WHERE id=?',id);
      if(meta){
        this.sql.exec('INSERT INTO edits VALUES(?,?,?,?,?)',id,meta.revision,JSON.stringify(meta),photo.length+thumb.length,thumb);
        for(let i=0;i<photo.length;i+=partSize)
          this.sql.exec('INSERT INTO parts VALUES(?,?,?)',id,i,photo.subarray(i,i+partSize));
      }
      return 200;
    });
    return status===200?Response.json({id,active:meta||null}):fail(status);
  }
}
