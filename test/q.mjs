import fs from 'fs';import vm from 'vm';import assert from 'assert';
const w={};w.window=w;vm.createContext(w);for(const f of['data','cards','questions'])vm.runInContext(fs.readFileSync('docs/'+f+'.js','utf8'),w);
assert.equal(w.DECK.length,80);const S=w.CITY.st,f=n=>S.findIndex(s=>s.n.includes(n));
let bad=0;const sizes={};
for(let t=0;t<40;t++){const h=Math.random()*424|0,a={lat:40.65+Math.random()*.2,lon:-74+Math.random()*.15};const st=w.GEO.station(a.lat,a.lon).i;
 for(const q of w.QUESTIONS)if(q.ans){const k={q:q.id,...a,x:q.x==='station'?st:q.x==='boro'?S[st].b:q.x==='side'?('M Bx'.includes(S[st].b)?'west':'east'):null};k.a=q.ans(h,k,false);const L=w.alive([k],{},false);if(!L[h])bad++;(sizes[q.id]??=[]).push(L.filter(Boolean).length)}}
console.log('home wrongly removed',bad,Object.fromEntries(Object.entries(sizes).map(([k,v])=>[k,Math.round(v.reduce((a,b)=>a+b)/v.length)])));
for(const n of['Coney Island','Union Sq','Flushing','Forest Hills','Wall St'])console.log(S[f(n)].n,'water mi',S[f(n)].w.toFixed(2),'shack',S[f(n)].k.toFixed(2),w.CITY.mu[S[f(n)].mu][0],w.CITY.pk[S[f(n)].pk]);
const far=[...S].sort((a,b)=>b.w-a.w).slice(0,3);console.log(far.map(s=>[s.n,s.w.toFixed(2)]));const e=S[f('Jamaica-179')];console.log(e.n,e.w);const wo=S[f('Woodlawn')];console.log('Woodlawn',wo.w)
