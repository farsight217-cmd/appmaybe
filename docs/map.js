// The map: our own drawing of the city, street tiles once you zoom in, and the shading.
{
const C=CITY,S=C.st,{dec,mi}=GEO,LC={1:'#d32f2f',2:'#d32f2f',3:'#d32f2f',4:'#0a7d3c',5:'#0a7d3c',6:'#0a7d3c',7:'#a030a5',A:'#1f4fb8',C:'#1f4fb8',E:'#1f4fb8',B:'#e8661b',D:'#e8661b',F:'#e8661b',M:'#e8661b',G:'#5da83a',J:'#8a5a2b',Z:'#8a5a2b',L:'#7b8087',N:'#e0a800',Q:'#e0a800',R:'#e0a800',W:'#e0a800',S:'#6b7078',SF:'#6b7078',SR:'#6b7078'};
window.routeTag=r=>`<i class="rt" style="background:${LC[r]};font-style:normal">${r[0]}</i>`;
const box=p=>{const b=[90,180,-90,-180];for(const[x,y]of p){b[0]=Math.min(b[0],x);b[1]=Math.min(b[1],y);b[2]=Math.max(b[2],x);b[3]=Math.max(b[3],y)}return b};
const shp=p=>({p,b:box(p)}),land=Object.entries(C.land).map(([k,L])=>[k,L.map(p=>shp(dec(p)))]),green=C.green.map(p=>shp(dec(p))),lines=C.lines.map(([r,L])=>[LC[r[0]==='S'?'S':r],L.map(p=>shp(dec(p)))]),coast=GEO.coast.map(shp);
let map,st={alive:null,shapes:[],home:null,pins:[],me:null,spot:null,marks:[]},cb={};
const Lay=L.Layer.extend({initialize(pane,draw){this.pn=pane;this.dr=draw},
 onAdd(m){this.m=m;const c=this.c=L.DomUtil.create('canvas','leaflet-zoom-animated');m.getPane(this.pn).appendChild(c);m.on('move viewreset resize moveend',this.go,this);m.on('zoomanim',this.za,this);this.go()},
 za(e){const s=this.m.getZoomScale(e.zoom),o=this.m._latLngBoundsToNewLayerBounds(this.m.getBounds(),e.zoom,e.center).min;L.DomUtil.setTransform(this.c,o,s)},
 go(){if(!this.f)this.f=requestAnimationFrame(()=>{this.f=0;const m=this.m,s=m.getSize(),d=Math.min(2,devicePixelRatio||1),c=this.c;if(c.width!==s.x*d||c.height!==s.y*d){c.width=s.x*d;c.height=s.y*d;c.style.width=s.x+'px';c.style.height=s.y+'px'}
  L.DomUtil.setTransform(c,m.containerPointToLayerPoint([0,0]),1);const g=c.getContext('2d');g.setTransform(d,0,0,d,0,0);g.clearRect(0,0,s.x,s.y);this.dr(g,s,d)})}});
let ox,oy,sc,vb;const pt=(la,lo)=>{const r=Math.sin(la*Math.PI/180);return[(lo/360+.5)*sc-ox,(.5-Math.log((1+r)/(1-r))/(4*Math.PI))*sc-oy]};
const view=()=>{const z=map.getZoom();sc=256*2**z;const o=map.getPixelBounds().min;ox=o.x;oy=o.y;const b=map.getBounds().pad(.05);vb=[b.getSouth(),b.getWest(),b.getNorth(),b.getEast()];return z};
const seen=b=>b[0]<vb[2]&&b[2]>vb[0]&&b[1]<vb[3]&&b[3]>vb[1],px=(m,la)=>m*1609.34/(40075016.7*Math.cos(la*Math.PI/180)/sc);
const path=(g,o,close)=>{o.p.forEach(([a,b],i)=>{const[x,y]=pt(a,b);i?g.lineTo(x,y):g.moveTo(x,y)});if(close)g.closePath()};
function base(g,s){const z=view();g.fillStyle='#c3d2d9';g.fillRect(0,0,s.x,s.y);g.beginPath();for(const[,L]of land)for(const o of L)if(seen(o.b))path(g,o,1);g.fillStyle='#f4f2ea';g.fill();g.strokeStyle='#a3b4bc';g.lineWidth=1;g.stroke();
 g.beginPath();for(const o of green)if(seen(o.b))path(g,o,1);g.fillStyle='#d6e1c4';g.fill()}
let A,B,Hc;const buf=(k,s)=>{const c=k||document.createElement('canvas');if(c.width!==s.x||c.height!==s.y){c.width=s.x;c.height=s.y}const g=c.getContext('2d');g.globalCompositeOperation='source-over';g.clearRect(0,0,s.x,s.y);return[c,g]};
// Fill everything a set of answers rules out, then lay it over the map once.
function shade(g,s){let a,b;[A,a]=buf(A,s);
 for(const h of st.shapes){[B,b]=buf(B,s);b.fillStyle=b.strokeStyle='#000';b.lineJoin=b.lineCap='round';if(!h.keep){}else{b.fillRect(0,0,s.x,s.y);b.globalCompositeOperation='destination-out'}
  if(h.boro){b.beginPath();for(const[k,L]of land)if(h.boro.includes(k))for(const o of L)path(b,o,1);b.fill()}
  if(h.circles){b.beginPath();for(const[la,lo]of h.circles){const[x,y]=pt(la,lo),r=px(h.r,la);b.moveTo(x+r,y);b.arc(x,y,r,0,7)}b.fill()}
  if(h.coast!=null){b.beginPath();for(const o of coast)path(b,o);b.lineWidth=Math.max(1,2*px(h.coast,40.73));b.stroke()}
  a.drawImage(B,0,0)}
 // With few stations left, only their zones stay lit. Before that, the whole area that still fits does.
 const n=st.alive?st.alive.filter(Boolean).length:0;if(n&&n<=25)a.fillRect(0,0,s.x,s.y);
 if(n){a.globalCompositeOperation='destination-out';a.beginPath();S.forEach((q,i)=>{if(st.alive[i]){const[x,y]=pt(q.la,q.lo),r=px(q.z,q.la);a.moveTo(x+r,y);a.arc(x,y,r,0,7)}});a.fill()}
 if(st.shapes.length||n<=25&&n){a.globalCompositeOperation='source-in';a.fillStyle='#1b1a17';a.fillRect(0,0,s.x,s.y);g.globalAlpha=.34;g.drawImage(A,0,0,s.x,s.y);
  // Ruled-out ground is also hatched. The lines are drawn sharp and pinned to the ground, so they don't swim when the map moves.
  const d=Math.min(2,devicePixelRatio||1),k=(Hc=Hc||document.createElement('canvas')).getContext('2d'),P=9,ph=((ox+oy)%P+P)%P;if(Hc.width!==s.x*d||Hc.height!==s.y*d){Hc.width=s.x*d;Hc.height=s.y*d}
  k.setTransform(d,0,0,d,0,0);k.globalCompositeOperation='source-over';k.clearRect(0,0,s.x,s.y);k.beginPath();for(let c=-ph;c<s.x+s.y+P;c+=P){k.moveTo(c,0);k.lineTo(c-s.y,s.y)}k.lineWidth=1.2;k.strokeStyle='#1b1a17';k.stroke();
  k.globalCompositeOperation='destination-in';k.drawImage(A,0,0,s.x,s.y);g.globalAlpha=.3;g.drawImage(Hc,0,0,s.x,s.y);g.globalAlpha=1}}
function over(g,s){const z=view();g.lineJoin=g.lineCap='round';g.lineWidth=z<12?2:z<14?3:4;g.globalAlpha=z>=14?.45:.85;for(const[c,L]of lines){g.strokeStyle=c;g.beginPath();for(const o of L)if(seen(o.b))path(g,o);g.stroke()}g.globalAlpha=1;
 shade(g,s);const live=st.alive,n=live?live.filter(Boolean).length:0;
 const vis=S.map((q,i)=>[q,i,q.la>vb[0]&&q.la<vb[2]&&q.lo>vb[1]&&q.lo<vb[3]]).filter(v=>v[2]);
 if(live){g.beginPath();for(const[q,i]of vis)if(live[i]){const[x,y]=pt(q.la,q.lo),r=px(q.z,q.la);g.moveTo(x+r,y);g.arc(x,y,r,0,7)}g.fillStyle='#f7c60059';g.fill('nonzero');g.lineWidth=z<13?1:2;g.strokeStyle='#1b1a17';if(z>=12)g.stroke()}
 if(st.home!=null){const q=S[st.home],[x,y]=pt(q.la,q.lo),r=px(q.z,q.la);g.beginPath();g.arc(x,y,r,0,7);g.fillStyle='#c4122f2e';g.fill();g.lineWidth=3;g.strokeStyle='#c4122f';g.stroke()}
 const R=z<10.5?2.2:z<11?2.6:z<12?3.6:z<14?5:7;
 for(const ok of[0,1])for(const[q,i]of vis){const on=live?live[i]:st.area?st.area[i]:true;if(+!!on!==ok)continue;const[x,y]=pt(q.la,q.lo);g.beginPath();g.arc(x,y,on?R:R*.62,0,7);if(on){g.fillStyle=i===st.home?'#c4122f':live?'#f7c600':'#fbfaf6';g.fill();g.lineWidth=z<12?1.2:2;g.strokeStyle='#1b1a17';g.stroke()}else{g.fillStyle='#a39d92';g.fill()}}
 if(z>=14||(live&&n<=25)){g.font='600 13px Text,sans-serif';g.textAlign='center';g.lineWidth=3.5;g.strokeStyle='#fbfaf6';g.fillStyle='#1b1a17';const used=[];for(const[q,i]of vis){if(live&&!live[i])continue;const[x,y]=pt(q.la,q.lo),t=q.n.split(' / ')[0],w=g.measureText(t).width/2+3;if(used.some(u=>Math.abs(u[0]-x)<u[2]+w&&Math.abs(u[1]-y)<16))continue;used.push([x,y,w]);g.strokeText(t,x,y-R-6);g.fillText(t,x,y-R-6)}}
 for(const m of st.marks){const[x,y]=pt(m.la,m.lo);g.beginPath();g.moveTo(x,y);g.lineTo(x-10,y-17);g.arc(x,y-20,10.5,Math.PI*.9,Math.PI*2.1);g.closePath();g.fillStyle='#c4122f';g.fill();g.lineWidth=2;g.strokeStyle='#fbfaf6';g.stroke();g.fillStyle='#1b1a17';g.font='600 14px Text,sans-serif';g.textAlign='center';g.lineWidth=4;g.strokeText(m.t,x,y+16);g.fillText(m.t,x,y+16)}
 if(st.spot){const[x,y]=pt(...st.spot);g.lineWidth=5;for(const[c,w]of[['#fbfaf6',7],['#1750a8',3.5]]){g.strokeStyle=c;g.lineWidth=w;g.beginPath();g.moveTo(x-7,y-7);g.lineTo(x+7,y+7);g.moveTo(x+7,y-7);g.lineTo(x-7,y+7);g.stroke()}}
 for(const p of st.pins){const[x,y]=pt(p.la,p.lo);g.globalAlpha=p.old?.5:1;g.beginPath();g.arc(x,y,9,0,7);g.fillStyle='#1750a8';g.fill();g.lineWidth=3;g.strokeStyle='#fbfaf6';g.stroke();g.font='600 13px Text,sans-serif';g.textAlign='center';g.lineWidth=4;g.strokeText(p.t,x,y+24);g.fillStyle='#1750a8';g.fillText(p.t,x,y+24);g.globalAlpha=1}
 if(st.me){const[x,y]=pt(...st.me);g.beginPath();g.arc(x,y,14,0,7);g.fillStyle=(st.meColor||'#1750a8')+'33';g.fill();g.beginPath();g.arc(x,y,7,0,7);g.fillStyle=st.meColor||'#1750a8';g.fill();g.lineWidth=3;g.strokeStyle='#fbfaf6';g.stroke()}}
let l1,l2;window.MAP={lc:LC,
 start(on){cb=on;map=MAP.m=L.map('map',{zoomControl:false,minZoom:9,maxZoom:18,zoomSnap:.25,maxBounds:[[40.35,-74.4],[41.1,-73.45]],attributionControl:false}).setView([40.735,-73.94],10.75);
  L.control.attribution({prefix:false,position:'bottomleft'}).addTo(map);map.createPane('under').style.zIndex=100;map.createPane('over').style.zIndex=450;map.getPane('over').style.pointerEvents='none';
  L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{minZoom:14,maxZoom:18,maxNativeZoom:19,attribution:'© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'}).addTo(map);
  l1=new Lay('under',base).addTo(map);l2=new Lay('over',over).addTo(map);document.fonts?.load('600 13px Text').then(()=>l2.go());
  map.on('click',e=>{const p=map.latLngToContainerPoint(e.latlng);view();let b=null,m=30;S.forEach((q,i)=>{const[x,y]=pt(q.la,q.lo),d=Math.hypot(x-p.x,y-p.y);if(d<m){m=d;b=i}});if(b!=null)cb.station(b)})},
 set(o){Object.assign(st,o);l2?.go()},size(){map?.invalidateSize();l1?.go();l2?.go()},center(){const c=map.getCenter();return{lat:c.lat,lon:c.lng}},
 go(la,lo,z){map.setView([la,lo],Math.max(z||0,map.getZoom()),{animate:false})},
 fit(P){if(P.length)map.fitBounds(L.latLngBounds(P).pad(.25),{animate:false,maxZoom:15,paddingTopLeft:[0,90],paddingBottomRight:[0,80]})}};
}
