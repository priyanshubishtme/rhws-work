// Static assets must always run through this gate, including original photos.
export default {
  async fetch(request,env) {
    if (!env.PORTAL_PASSWORD || env.PORTAL_PASSWORD.length < 16)
      return new Response('Delivery access is not configured.',{status:503});
    const hash = text => crypto.subtle.digest('SHA-256',new TextEncoder().encode(text));
    const url=new URL(request.url);
    const remote=request.method==='POST' && !!env.FRONTEND_ORIGIN &&
      request.headers.get('Origin')===env.FRONTEND_ORIGIN &&
      /^\/(thumb\/REC\d+\.webp|media\/REC\d+\.(jpg|png|webp)|delivery\.json|layout\.json|report\.xlsx)$/.test(url.pathname);
    const cors=remote?{'Access-Control-Allow-Origin':env.FRONTEND_ORIGIN,'Vary':'Origin'}:{};
    if(remote&&(!request.headers.get('content-length')||Number(request.headers.get('content-length'))>256))
      return new Response('Invalid request',{status:400});
    const given = remote?await request.text():request.headers.get('Authorization') || '';
    const expected = 'Basic '+btoa('client:'+env.PORTAL_PASSWORD);
    const [a,b]=await Promise.all([hash(given),hash(expected)]);
    if(!crypto.subtle.timingSafeEqual(a,b))
      return new Response('Sign in to access this photo library.',{status:401,headers:{
        ...cors,...(remote?{}:{'WWW-Authenticate':'Basic realm="RWHS"'}),'Cache-Control':'no-store'
      }});
    if(!remote&&!['GET','HEAD'].includes(request.method))return new Response('Method not allowed',{status:405});
    const response=await env.ASSETS.fetch(new Request(url,{method:remote?'GET':request.method}));
    const headers=new Headers(response.headers);
    for(const [key,v]of Object.entries(cors))headers.set(key,v);
    headers.set('Cache-Control',url.pathname.startsWith('/thumb/')?'private, max-age=1800':'private, no-cache');
    headers.set('X-Content-Type-Options','nosniff');
    headers.set('Referrer-Policy','no-referrer');
    headers.set('Content-Security-Policy',"default-src 'self'; object-src 'none'; frame-ancestors 'self'; base-uri 'none'; form-action 'self'");
    return new Response(response.body,{headers,status:response.status});
  }
};

