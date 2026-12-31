// Every question, and how its answer rules stations in or out.
// ans(i,a) is the true answer if the hider's home station were station i. a is where and how the seekers asked:
// {lat,lon} the spot they asked from, x the extra pick (their station, borough or side of the river).
{
const S=CITY.st,R=Math.PI/180;
const mi=(a,b,c,d)=>{const x=Math.sin((c-a)*R/2),y=Math.sin((d-b)*R/2);return 7917.6*Math.asin(Math.sqrt(x*x+Math.cos(a*R)*Math.cos(c*R)*y*y))};
const dec=f=>{const o=[];let a=0,b=0;for(let i=0;i<f.length;i+=2){a+=f[i];b+=f[i+1];o.push([a/1e5,b/1e5])}return o};
window.GEO={mi,dec,coast:CITY.coast.map(dec),nearest:(L,la,lo)=>{let b=null,m=1e9;for(const p of L){const d=mi(la,lo,p[1],p[2]);if(d<m){m=d;b=p}}return{p:b,d:m}},
 station:(la,lo)=>{let b=0,m=1e9;S.forEach((s,i)=>{const d=mi(la,lo,s.la,s.lo);if(d<m){m=d;b=i}});return{i:b,d:m}},
 water:(la,lo)=>{const k=Math.cos(la*R)*69.17,q=68.99;let m=1e9;for(const c of GEO.coast)for(let i=1;i<c.length;i++){const ax=(c[i-1][1]-lo)*k,ay=(c[i-1][0]-la)*q,dx=(c[i][1]-lo)*k-ax,dy=(c[i][0]-la)*q-ay,t=Math.max(0,Math.min(1,-(ax*dx+ay*dy)/(dx*dx+dy*dy||1)));m=Math.min(m,(ax+t*dx)**2+(ay+t*dy)**2)}return Math.sqrt(m)}};
const shack=(la,lo)=>Math.min(...CITY.ss.map(p=>mi(la,lo,p[0],p[1])));
for(const s of S){s.w=GEO.water(s.la,s.lo);s.k=shack(s.la,s.lo)}
const share=(i,j)=>i===j||S[i].r.some(r=>S[j].r.includes(r)),TS=S.findIndex(s=>s.n.startsWith('Times Sq')),GC=[40.7527,-73.9772];
const yn=v=>v?'yes':'no',side=b=>b==='M'||b==='Bx'?'west':'east';
const YN=[['yes','Yes'],['no','No']],CF=[['closer','Closer'],['farther','Farther']];
window.BORO={M:'Manhattan',Bx:'the Bronx',Bk:'Brooklyn',Q:'Queens'};
const Q=window.QUESTIONS=[],add=(g,p,o)=>Q.push({g,p,...o});
const far=man=>man?1:2;
{const g='Yes or no',p=[3,1];
add(g,p,{id:'direct',t:'Can we ride from our station to yours without changing trains?',x:'station',opts:YN,ans:(i,a)=>yn(share(i,a.x))});
add(g,p,{id:'tsq',t:'Can you ride to Times Square without changing trains?',opts:YN,ans:i=>yn(share(i,TS))});
add(g,p,{id:'boro',t:'Is your station in the same borough as us?',x:'boro',city:1,opts:YN,ans:(i,a)=>yn(S[i].b===a.x),shape:a=>({boro:[a.x]})});
add(g,p,{id:'river',t:'Is your station on our side of the East River?',sub:'Manhattan and the Bronx are one side, Brooklyn and Queens the other.',x:'side',city:1,opts:YN,ans:(i,a)=>yn(side(S[i].b)===a.x),shape:a=>({boro:a.x==='west'?['M','Bx']:['Bk','Q']})});
add(g,p,{id:'letter',t:'Does a lettered train stop at your station?',sub:'The S shuttle counts.',opts:YN,ans:i=>yn(S[i].r.some(r=>/[A-Z]/.test(r)))});
add(g,p,{id:'multi',t:'Does more than one letter or number stop at your station?',opts:YN,ans:i=>yn(S[i].r.length>1)});
add(g,p,{id:'digit',t:'Is there a digit in your station’s name, like 42 St?',opts:YN,ans:i=>yn(S[i].d)});
add(g,p,{id:'out',t:'Is any platform at your station outdoors?',opts:YN,ans:i=>yn(S[i].o)});
add(g,p,{id:'sbux',t:'Is a Starbucks closer to your station than a Dunkin’?',opts:YN,ans:i=>yn(S[i].sb)});
add(g,p,{id:'gc',t:man=>`Is your station within ${man?3:6} miles of Grand Central?`,opts:YN,ans:(i,a,man)=>yn(mi(S[i].la,S[i].lo,...GC)<=(man?3:6)),shape:(a,man)=>({circles:[GC],r:man?3:6})});}
{const g='Closer or farther than us',p=[3,1],spot=1,to=(id,n,la,lo)=>add(g,p,{id,t:`Is your station closer to ${n} than we are?`,spot,opts:CF,ans:(i,a)=>mi(S[i].la,S[i].lo,la,lo)<mi(a.lat,a.lon,la,lo)?'closer':'farther',shape:a=>({circles:[[la,lo]],r:mi(a.lat,a.lon,la,lo)})});
to('statue','the Statue of Liberty',40.6892,-74.0445);to('yankee','Yankee Stadium',40.8296,-73.9262);to('coney','Coney Island',40.5749,-73.9786);to('jfk','JFK airport',40.6446,-73.7826);
add(g,p,{id:'water',t:'Is your station closer to the nearest waterfront than we are?',sub:'River, bay or ocean, not ponds.',spot,opts:CF,ans:(i,a)=>S[i].w<GEO.water(a.lat,a.lon)?'closer':'farther',shape:a=>({coast:GEO.water(a.lat,a.lon)})});
add(g,p,{id:'shack',t:'Is your station closer to a Shake Shack than we are?',spot,opts:CF,ans:(i,a)=>S[i].k<shack(a.lat,a.lon)?'closer':'farther',shape:a=>({circles:CITY.ss,r:shack(a.lat,a.lon)})});}
for(const[r,n]of[[.25,'a quarter mile'],[.5,'half a mile'],[1,'1 mile'],[3,'3 miles'],[5,'5 miles']])add('Radius',[2,1],{id:'r'+r,t:`Is your station within ${n} of us?`,rad:r,spot:1,opts:YN,ans:(i,a)=>yn(mi(S[i].la,S[i].lo,a.lat,a.lon)<=r),shape:a=>({circles:[[a.lat,a.lon]],r})});
for(const[id,k,L,n]of[['nsight','si',CITY.si.map(p=>p[0]),'famous sight'],['nmus','mu',CITY.mu.map(p=>p[0]),'museum'],['npark','pk',CITY.pk,'big park']])
 add('Name it',[4,2],{id,t:`Which ${n} is closest to your station?`,sub:man=>`${id==='npark'?'50 acres or more, measured to its edge. ':''}The answer is “too far” if the hider’s station is over ${man?'1 mile':'2 miles'} from the seekers.`,spot:1,list:L,key:k,
 ans:(i,a,man)=>mi(S[i].la,S[i].lo,a.lat,a.lon)>far(man)?'far':String(S[i][k])});
const say=(g,p,L)=>L.forEach(([id,t,sub])=>add(g,p,{id,t,sub,photo:1}));
say('Send a photo or clip',[2,1],[
['feet','Film 10 seconds of the sidewalk just ahead of your feet.','Stand still. No faces.'],
['bodega','Send a photo of the closest bodega, whole front in the shot.'],['tank','Send a photo of a water tank on a roof.'],
['escape','Send a photo of a fire escape, with the whole front of the building.'],['stoop','Send a photo of a stoop, from the sidewalk to the door.','House number out of the shot.'],
['cart','Send a photo of a food cart or truck.'],['top2','Send a photo of the top two floors of the closest building.'],
['menu','Send a photo of a menu in a window.','Restaurant name out of the shot.'],['lang','Send a photo of a sign in a language other than English.'],
['esb','Send a photo of any part of the Empire State Building or One World Trade Center.'],['two','Send a photo of two letters in a row from the closest store sign.']]);
say('Power questions',[4,2],[['peek','Live peek: we pick three directions, you film 10 seconds turning to each.','Like left, up and behind.'],
['exit','Send a photo of the view from the station exit you used.'],['across','Face the street and film the building straight ahead, tilting slowly from the ground to the roof.'],
['tall','Send a photo of the building that reaches highest in your view, top included.']]);
Q.forEach(q=>{if(q.g==='Power questions')q.power=1});
window.QBY=Object.fromEntries(Q.map(q=>[q.id,q]));
window.qtext=(q,man)=>typeof q.t==='function'?q.t(man):q.t;window.qsub=(q,man)=>typeof q.sub==='function'?q.sub(man):q.sub||'';
window.qanswer=(q,v)=>q.list&&v!=='far'?q.list[+v]:v==='far'?'Too far':(q.opts||[]).find(o=>o[0]===v)?.[1]||v;
// Which stations are still possible: index -> true/false.
window.alive=(asks,marks,man)=>{const on=asks.filter(k=>k.a&&k.a!=='sent'&&QBY[k.q]?.ans);
 return S.map((s,i)=>{if(man&&s.b!=='M')return false;const m=marks[i];if(m===1)return true;if(m===0)return false;return on.every(k=>QBY[k.q].ans(i,k,man)===k.a)})};
}
