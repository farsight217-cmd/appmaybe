// Local stand-in for Supabase: serves site/ and answers the same RPC calls from an in-memory Postgres.
import http from 'http';import fs from 'fs';import path from 'path';import {make} from './db.mjs';
const root=new URL('../docs',import.meta.url).pathname,T={html:'text/html',js:'text/javascript',css:'text/css',svg:'image/svg+xml',json:'application/json',woff2:'font/woff2'};
export async function serve(port=8123){const d=await make();const s=http.createServer(async(q,r)=>{const u=new URL(q.url,'http://x');if(q.method==='POST'){let b='';for await(const c of q)b+=c;r.setHeader('content-type','application/json');try{r.end(JSON.stringify(await d.rpc(u.pathname.split('/').pop(),JSON.parse(b))))}catch(e){r.statusCode=400;r.end(JSON.stringify({message:e.message}))}return}
 if(u.pathname==='/config.js'){r.setHeader('content-type',T.js);r.end(`window.CONFIG={url:location.origin,key:'local',poll:700}`);return}
 const f=path.join(root,u.pathname==='/'?'index.html':path.normalize(u.pathname));if(!fs.existsSync(f)){r.statusCode=404;r.end();return}r.setHeader('content-type',T[f.split('.').pop()]||'text/plain');r.end(fs.readFileSync(f))}).listen(port);return{...d,close:()=>s.close()}}
