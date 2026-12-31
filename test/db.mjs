import {PGlite} from '@electric-sql/pglite';import fs from 'fs';
export async function make(){const db=new PGlite();await db.exec('create role anon;create role authenticated;');await db.exec(fs.readFileSync(new URL('../db/schema.sql',import.meta.url),'utf8'));
 return {db,async rpc(f,a){const k=Object.keys(a);return db.transaction(async t=>{await t.exec('set local role anon');const r=await t.query(`select public.${f}(${k.map((x,i)=>`${x}=>$${i+1}`)}) r`,k.map(x=>a[x]));return r.rows[0].r})}}}
