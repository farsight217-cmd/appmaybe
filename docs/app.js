// NYC hide and seek. Rooms, timers and cards live in Supabase (db/schema.sql); questions are asked in the players' own group chat.
{
const $=q=>document.querySelector(q),S=CITY.st,Mem=(()=>{try{localStorage.x=1;return localStorage}catch{return{}}})();
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt()+';');
const h=(a,...v)=>({raw:a.reduce((o,s,i)=>o+s+(i<v.length?out(v[i]):''),'')}),out=v=>v==null||v===false?'':Array.isArray(v)?v.map(out).join(''):v.raw!=null?v.raw:esc(v);
let me=null,v=-1,g=null,P=[],code='',team=null,myId=0,skew=0,gps=null,gpsBad='',sheet=null,busy=0,offline=0,sentPin=null,pick=null,lastUi='',flips={};
const now=()=>Date.now()+skew,man=()=>g?.area==='man',inArea=i=>!man()||S[i].b==='M',uid=()=>Array.from(crypto.getRandomValues(new Uint8Array(6)),b=>b.toString(16).padStart(2,'0')).join('');
const toast=t=>{const e=$('#toast');e.textContent=t;e.classList.add('on');clearTimeout(toast.t);toast.t=setTimeout(()=>e.classList.remove('on'),Math.max(2200,t.length*60))};
const clock=ms=>{const s=Math.max(0,Math.floor(ms/1000)),H=Math.floor(s/3600),m=Math.floor(s/60)%60;return(H?H+':'+String(m).padStart(2,'0'):m)+':'+String(s%60).padStart(2,'0')};
const ago=t=>{const m=Math.round((now()-t)/60000);return m<1?'just now':m===1?'1 minute ago':m<90?m+' minutes ago':'over an hour ago'};
const miles=d=>d<.095?Math.max(1,Math.round(d*528))*10+' feet':d.toFixed(d<1?2:1)+' miles',sname=i=>S[i].n.split(' / ')[0];
const tags=i=>({raw:S[i].r.map(routeTag).join(' ')});
async function rpc(f,a,tries=1){for(let k=0;;k++){let r;try{const c=new AbortController(),t=setTimeout(()=>c.abort(),12000);r=await fetch(`${CONFIG.url}/rest/v1/rpc/${f}`,{method:'POST',headers:{apikey:CONFIG.key,'content-type':'application/json'},body:JSON.stringify(a),signal:c.signal});var j=await r.json();clearTimeout(t)}
  catch{if(!offline){offline=1;ui()}if(k>=tries-1)throw Error('No signal. Try again when you’re back online.');await new Promise(z=>setTimeout(z,1500*(k+1)));continue}
  if(offline){offline=0;ui()}if(!r.ok)throw Error(j.message||'Something went wrong');return j}}
function take(r){if(r.gone){forget();return}skew=r.now-Date.now();const was=g,wt=team;code=r.code;team=r.team;myId=r.me;P=r.players||[];if(r.v<v&&r.s===null)return;v=r.v;if(r.s){g=r.s;if(was&&wt===team)news(was,g)}ui()}
// The same op id is reused on a retry, so a card can't be drawn twice when the signal drops halfway.
async function act(a,p={},quiet){if(busy&&!quiet)return false;const op=uid(),t=me;if(!quiet){busy=1;document.body.style.cursor='progress'}try{const r=await rpc('hs_do',{p_token:t,p_op:op,p_act:a,p},quiet?1:4);if(me===t)take(r);return true}catch(e){if(!quiet)toast(e.message);return false}finally{if(!quiet){busy=0;document.body.style.cursor=''}}}
async function poll(){if(me&&!document.hidden&&!busy){const t=me;try{const r=await rpc('hs_state',{p_token:t,p_v:v});if(me===t&&!busy)take(r)}catch{}}}
function buzz(){try{navigator.vibrate?.([200,100,200])}catch{}}
function news(a,b){if(a.phase!==b.phase){sheet=null;drawSheet();if(b.phase==='lobby')flips={}}
 if(team==='seek'&&b.curses.length>a.curses.length){buzz();open('curses')}
 if(b.notice&&b.notice.at!==a.notice?.at&&team==='seek'){buzz();if(b.notice.k==='pass')toast('The hider passed. Ask something else.')}
 if(team==='seek'){for(const c of b.curses){const o=a.curses.find(x=>x.id===c.id);if(c.res&&!o?.res)toast(`That walk took you ${c.res==='closer'?'closer to':'farther from'} the hider.`)}}
 if(team==='hide'){if((b.claim&&!a.claim)||(b.zone_at&&!a.zone_at))buzz();for(const c of b.curses){const o=a.curses.find(x=>x.id===c.id);if(o&&o.st!==c.st)toast(c.st==='quit'?`They gave up on ${CURSES[c.c.slice(2)]?.t}. You get 20 minutes.`:`They finished ${CURSES[c.c.slice(2)]?.t}.`)}}
 if(sheet&&LIVE[sheet.k])drawSheet()}
const LIVE={hand:1,curses:1,log:1,station:1,home:1,menu:1};
function enter(r){me=r.token;code=r.code;v=-1;g=null;Mem.hs=JSON.stringify({token:me,code});history.replaceState(null,'','#'+code);poll()}
function forget(){me=null;g=null;v=-1;team=null;code='';P=[];sheet=null;pick=null;delete Mem.hs;history.replaceState(null,'',location.pathname);stopGps();drawSheet();ui()}
// location
let watch=null;function startGps(){if(watch!=null||!navigator.geolocation)return;watch=navigator.geolocation.watchPosition(p=>{const first=!gps;gps={lat:p.coords.latitude,lon:p.coords.longitude,at:Date.now(),acc:p.coords.accuracy};gpsBad='';paint();sendPin();if(first&&g?.phase==='seek'&&team==='seek')ui()},e=>{gpsBad=e.code===1?'Location is blocked for this page. You can turn it on in your browser settings, or pick spots on the map.':'Can’t find you right now.';if(e.code===1)stopGps()},{enableHighAccuracy:true,maximumAge:10000,timeout:30000})}
function stopGps(){if(watch!=null)navigator.geolocation.clearWatch(watch);watch=null}
function sendPin(){if(team!=='seek'||g?.phase!=='seek'||!gps||Mem.nopin)return;if(sentPin&&Date.now()-sentPin.t<60000&&(Date.now()-sentPin.t<12000||GEO.mi(sentPin.lat,sentPin.lon,gps.lat,gps.lon)<.02))return;sentPin={...gps,t:Date.now()};act('pin',{lat:gps.lat,lon:gps.lon,v},1)}
const fresh=()=>gps&&Date.now()-gps.at<180000?gps:null;
const seeker=()=>{let b=null;for(const p of P)if(p.team==='seek'&&p.pin&&(!b||p.pin[2]>b[2]))b=p.pin;return b&&now()-b[2]<20*60000?{lat:b[0],lon:b[1],at:b[2]}:null};
const open=(k,o={})=>{sheet={k,...o};drawSheet(1)},close=()=>{sheet=null;drawSheet()};
const share=async t=>{if(navigator.share)try{await navigator.share({text:t});return}catch(e){if(e.name==='AbortError')return}copy(t)};
const copy=async t=>{try{await navigator.clipboard.writeText(t);toast('Copied. Paste it in your group chat.')}catch{toast('Couldn’t copy. Press and hold the text instead.')}};
const activeCurses=()=>(g?.curses||[]).filter(c=>c.st==='on'),slow=()=>g?.notice?.k==='slow'&&g.notice.until>now()?g.notice.until:0;
const elapsed=()=>g.seek_at?(g.pause_at||g.claim?.at||now())-g.seek_at-g.paused:0;
// ---- map paint ----
function paint(){if(!g||g.phase==='lobby')return;let al=null,sh=[],marks=[];
 if(team==='seek'&&g.phase!=='hide'){al=alive(g.asks,g.marks,man());if(man())sh.push({boro:['M'],keep:1});for(const k of g.asks){const q=QBY[k.q];if(k.a&&q?.shape)sh.push({...q.shape(k,man()),keep:k.a==='yes'||k.a==='closer'})}
  for(const c of activeCurses()){const m=place(c);if(m)marks.push(m)}}
 const pins=g.phase==='seek'?P.filter(p=>p.pin&&p.id!==myId).map(p=>({la:p.pin[0],lo:p.pin[1],t:p.name,old:now()-p.pin[2]>300000})):[];
 MAP.set({alive:al,shapes:sh,area:man()?S.map(s=>s.b==='M'):null,home:team==='hide'||g.phase==='over'?g.home?.i??null:null,pins,marks,me:gps?[gps.lat,gps.lon]:null,meColor:team==='hide'?'#c4122f':'#1750a8',spot:team==='hide'&&g.spot&&g.phase==='seek'?[g.spot.lat,g.spot.lon]:null})}
function place(c){const k=c.c.slice(2);if(k==='firehouse'){const f=CITY.fire.find(x=>x[0]===c.note);return f&&{la:f[1],lo:f[2],t:f[0]}}if(k==='sight'){const f=CITY.si.find(x=>x[0]===c.note);return f&&{la:f[1],lo:f[2],t:f[0]}}
 if(k==='grass'){const p=fresh()||seeker();if(!p)return null;const f=GEO.nearest(CITY.parks,p.lat,p.lon).p;return{la:f[1],lo:f[2],t:f[0]}}}
// ---- main screens ----
function ui(){const e=$('#ui');document.body.classList.toggle('nogame',!g||g.phase==='lobby');document.body.classList.toggle('t-hide',team==='hide');let H;
 if(!me)H=home();else if(!g)H=h`<div class="page"><div class="top"><h1>Opening your game</h1><p>${offline?'No signal. Still trying.':'One second.'}</p></div><div class="col"><button class="btn" data-a="forget">Leave this game</button></div></div>`;
 else if(g.phase==='lobby'||!team)H=lobby();else if(g.phase==='over'&&!ui.map)H=over();else H=game();
 if(g?.phase!=='over')ui.map=0;
 if(H.raw!==lastUi){const f=document.activeElement,keep=e.contains(f)&&f.id&&{id:f.id,s:f.selectionStart},vals=[...e.querySelectorAll('input')].map(i=>[i.id,i.value]),sc=e.querySelector('.page')?.scrollTop;e.innerHTML=lastUi=H.raw;for(const[i,x]of vals){const n=document.getElementById(i);if(n)n.value=x}if(keep)document.getElementById(keep.id)?.focus();const p=e.querySelector('.page');if(p&&sc)p.scrollTop=sc}
 if(g&&g.phase!=='lobby'&&team){startGps();if(!MAP.m){MAP.start({station:tapStation});if(team==='hide'&&g.home)MAP.go(g.home.lat,g.home.lon,14.5);else if(team==='seek'&&alive(g.asks,g.marks,man()).some(Boolean))fitLive();else MAP.fit(S.filter((s,i)=>inArea(i)).map(s=>[s.la,s.lo]))}else if(ui.was!==g.phase)MAP.size();paint();sendPin()}ui.was=g?.phase;tick()}
// The picture on the first screen: the real subway around Midtown, dark everywhere except inside one circle, the way the map looks late in a round.
let art;const zonesArt=()=>art||(art=(()=>{const cx=132,cy=84,R=58,X=lo=>(lo+73.981)*2600+cx,Y=la=>(40.7527-la)*3432+cy,inn=(x,y)=>x>-20&&x<520&&y>-20&&y<200,near=(x,y,r)=>(x-cx)**2+(y-cy)**2<r*r,dim=[],lit={};
 for(const[r,L]of CITY.lines)for(const p of L){let d='',c='',on=0,li=0,lx,ly;for(const[la,lo]of GEO.dec(p)){const x=X(lo),y=Y(la);if(!inn(x,y)){on=li=0;continue}if(on&&Math.abs(x-lx)+Math.abs(y-ly)<1.5)continue;
   const t=x.toFixed(1)+' '+y.toFixed(1);d+=(on?'L':'M')+t;if(near(x,y,R+14)){c+=(li?'L':'M')+t;li=1}else li=0;on=1;lx=x;ly=y}dim.push(d);const k=MAP.lc[r[0]==='S'?'S':r];(lit[k]=lit[k]||[]).push(c)}
 const st=S.map(s=>[X(s.lo),Y(s.la)]).filter(([x,y])=>inn(x,y)),dot=([x,y],a)=>({raw:`<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" ${a}/>`});
 return h`<svg class="zones" viewBox="0 0 400 168" preserveAspectRatio="xMinYMid slice" aria-hidden="true"><clipPath id="zc"><circle cx="${cx}" cy="${cy}" r="${R}"/></clipPath><path d="${dim.join('')}" fill="none" stroke="#45413a" stroke-width="1.7"/>${st.map(p=>dot(p,'r="2.3" fill="#77726a"'))}
 <circle cx="${cx}" cy="${cy}" r="${R}" fill="#f4f2ea"/><g clip-path="url(#zc)" fill="none" stroke-width="3" stroke-linecap="round" stroke-linejoin="round">${Object.entries(lit).map(([k,d])=>h`<path d="${d.join('')}" stroke="${k}"/>`)}${st.filter(p=>near(p[0],p[1],R)).map(p=>dot(p,'r="3.6" fill="#f7c600" stroke="#1b1a17" stroke-width="1.4"'))}</g><circle cx="${cx}" cy="${cy}" r="${R}" fill="none" stroke="#f7c600" stroke-width="4"/></svg>`})());
function home(){const c=(location.hash.match(/^#([A-Za-z]{5})$/)||[])[1]?.toUpperCase()||'';return h`<div class="page"><div class="top"><h1 class="mark">NYC hide<br>and seek</h1><p>The map and the cards for your game. You ask and answer questions in your own group chat.</p></div>${zonesArt()}<div class="col">
 <label><span>Your name</span><input type="text" id="nm" maxlength="20" autocomplete="given-name" value="${Mem.nm||''}"></label>
 ${c?h`<button class="btn go" data-a="join" data-c="${c}">Join game ${c}</button><button class="btn" data-a="nocode">Do something else</button>`:h`<button class="btn go" data-a="create">Start a new game</button>
 <label><span>Or join with a code</span><div class="row"><input type="text" id="cd" maxlength="5" autocapitalize="characters" autocomplete="off" spellcheck="false" placeholder="5 letters"><button class="btn dark" data-a="join" style="flex:0 0 110px">Join</button></div></label>`}
 <p class="note">Station, park and firehouse data: MTA and NYC Open Data. Not made by or connected to the MTA.</p></div></div>`}
function lobby(){const list=t=>P.filter(p=>p.team===t),mid=g.phase!=='lobby',ready=list('hide').length&&list('seek').length,box=(t,n,c)=>h`<div class="team ${c}"><h3>${n}</h3><ul>${list(t).map(p=>h`<li>${p.name}${p.id===myId?' (you)':''}</li>`)}</ul>${team===t?h`<button class="btn" disabled>You’re here</button>`:h`<button class="btn" data-a="team" data-t="${t}" ${mid&&t==='hide'?'disabled':''}>Join</button>`}</div>`;
 const un=P.filter(p=>!p.team);return h`<div class="page"><div class="top"><p class="lab">Game code</p><div class="code">${code}</div></div><div class="col">
 <button class="btn go" data-a="invite">Invite players</button>
 <div class="row">${box('hide','Hiders','h')}${box('seek','Seekers','s')}</div>
 ${un.length?h`<p class="note">Still picking a team: ${un.map(p=>p.name).join(', ')}</p>`:''}
 ${mid?h`<p class="warn">This round already started. You can join the seekers.</p>`:h`<div><div class="lab">Where are you playing?</div><div class="row seg"><button class="btn ${g.area==='city'?'on':''}" data-a="area" data-v="city">Whole city</button><button class="btn ${man()?'on':''}" data-a="area" data-v="man">Manhattan only</button></div></div>
 <div><div class="lab">Time to hide</div><div class="row seg">${[20,30,45,60].map(m=>h`<button class="btn ${g.mins===m?'on':''}" data-a="mins" data-v="${m}">${m} min</button>`)}</div></div>
 <button class="btn dark" data-a="start" ${ready?'':'disabled'}>${ready?'Start the hiding time':'You need a hider and a seeker'}</button>`}
 ${g.rounds.length?h`<div>${scores()}</div>`:''}<button class="btn" data-a="leave">Leave this game</button>
 <p class="note">Each side only needs one phone. Curses are a first draft and nobody has played them yet.</p></div></div>`}
const scores=()=>h`<h2>Scores so far</h2><table class="tbl">${[...g.rounds].sort((a,b)=>b.secs+b.bonus*60-a.secs-a.bonus*60).map(r=>h`<tr><td>${r.who}${r.home!=null?h`<div class="note">${sname(r.home)}</div>`:''}</td><td>${clock((r.secs+r.bonus*60)*1000)}</td></tr>`)}</table>`;
function over(){const r=g.rounds.at(-1);return h`<div class="page"><div class="top"><h1>Found at ${r.home!=null?sname(r.home):'their spot'}</h1><div class="score">${clock((r.secs+r.bonus*60)*1000)}</div><p>${clock(r.secs*1000)} hidden, plus ${r.bonus} bonus minutes. That’s the score for ${r.who}.</p></div><div class="col">
 <button class="btn go" data-a="next">Set up the next round</button><button class="btn" data-a="overmap">Look at the map</button><div>${scores()}</div><p class="note">The next round starts with a full deck. Switch teams in the lobby.</p></div></div>`}
function game(){const ac=activeCurses(),al=[],over=g.phase==='over';let what,dock='';
 if(g.phase==='hide')what=team==='hide'?h`<b>${g.home?'Get to '+sname(g.home.i):'Find somewhere to hide'}</b>${g.home?'Tap “We’re hidden” when you’re set.':'Pick your home station before time runs out.'}`:h`<b>The hiders are hiding</b>You can start when this hits zero.`;
 else if(over)what=h`<b>Round over</b>`;
 else if(team==='hide')what=h`<b>${sname(g.home?.i??0)}</b>${g.bonus} bonus minutes so far`;
 else{const n=alive(g.asks,g.marks,man()).filter(Boolean).length;what=h`<b>${n} ${n===1?'station':'stations'} left</b>${g.asks.length} asked so far`}
 if(pick)al.push(h`<div class="alert sun"><span>${pick.msg}</span></div>`);
 if(offline)al.push(h`<div class="alert"><span>No signal. The map still works.<small>Anything new shows up when you’re back online.</small></span></div>`);
 if(!pick&&!over){if(g.pause_at)al.push(h`<div class="alert sun"><span>The clock is paused.</span><button class="btn" data-a="resume">Resume</button></div>`);
 if(team==='hide'){if(g.claim)al.push(h`<div class="alert hide"><span>${g.claim.who} says they found you.</span><button class="btn" data-a="deny">No</button><button class="btn" data-a="confirm">Yes</button></div>`);
  if(g.phase==='seek'&&!g.home)al.push(h`<div class="alert hide"><span>Time’s up. Pick your home station now.<small>Tap it on the map.</small></span></div>`);
  if(g.zone_at)al.push(h`<div class="alert hide"><span><span id="spot"></span><small>No new curses while they’re in your zone.</small></span><button class="btn" data-a="zoneoff">They left</button></div>`);
  if(g.draw)al.push(h`<button class="alert sun" data-a="hand"><span>You have cards to pick from.</span></button>`);
  if(ac.length)al.push(h`<button class="alert curse" data-a="curses"><span>Seekers are cursed: ${ac.map(c=>CURSES[c.c.slice(2)].t).join(', ')}</span></button>`)}
 else{if(g.claim)al.push(h`<div class="alert sun"><span>Waiting for the hider to confirm you found them.</span><button class="btn" data-a="unfound">Undo</button></div>`);
  if(ac.length)al.push(h`<button class="alert curse" data-a="curses"><span>${ac.length>1?ac.length+' curses':'Curse: '+CURSES[ac[0].c.slice(2)].t}<small>No questions until ${ac.length>1?'they’re':'it’s'} done.</small></span><span class="pill" style="color:var(--ink);flex:none">Open</span></button>`);
  if(slow())al.push(h`<div class="alert sun"><span id="slow"></span></div>`);
  const w=g.asks.filter(k=>k.a==null);for(const k of w.slice(-2))al.push(h`<button class="alert" data-a="reopen" data-id="${k.id}"><span>Waiting for an answer<small>${qtext(QBY[k.q],man())}</small></span><span class="pill">Answer</span></button>`)}}
 if(pick)dock=h`<button class="btn slim" data-a="pickno">Cancel</button><button class="btn go" data-a="pickyes">Use this spot</button>`;
 else if(over)dock=h`<button class="btn dark" data-a="results">Back to the score</button>`;
 else if(team==='hide')dock=g.phase==='hide'?h`<button class="btn ${g.home?'':'go'}" data-a="homepick">${g.home?'Change station':'Pick home station'}</button><button class="btn hide" data-a="hidden" ${g.home?'':'disabled'}>We’re hidden</button>`:h`<button class="btn go" data-a="gotq">We got a question</button><button class="btn dark" data-a="hand">Cards (${g.hand.length})</button>`;
 else dock=g.phase==='hide'?h`<button class="btn" data-a="rules">How to play</button>`:h`<button class="btn go" data-a="ask">Ask</button><button class="btn" data-a="log">Answers</button><button class="btn seek" data-a="found">Found you</button>`;
 return h`<div class="bar"><div class="time" id="time"></div><div class="what">${what}</div><button data-a="menu">Menu</button></div><div class="alerts">${al}</div>
 ${pick?h`<svg class="aim" viewBox="0 0 44 44"><circle cx="22" cy="22" r="14" fill="none" stroke="#fff" stroke-width="7"/><circle cx="22" cy="22" r="14" fill="none" stroke="#1b1a17" stroke-width="3"/><path d="M22 2v12M22 30v12M2 22h12M30 22h12" stroke="#1b1a17" stroke-width="3"/></svg>`:''}
 <button class="loc" data-a="locate" aria-label="Show where I am"><svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6"><circle cx="12" cy="12" r="6"/><path d="M12 1v5M12 18v5M1 12h5M18 12h5"/></svg></button><div class="dock">${dock}</div>`}
function tick(){if(!g)return;const e=$('#time');if(!e)return;let t;
 if(g.phase==='hide'){const left=g.hide_until-(g.pause_at||now());t=clock(left);if(left<=0&&!tick.b&&!g.pause_at){tick.b=1;act('seek',{},1).then(()=>setTimeout(()=>tick.b=0,3000))}}
 else t=g.phase==='over'?clock(g.rounds.at(-1).secs*1000):clock(elapsed());if(e.textContent!==t)e.textContent=t;
 const s=$('#spot');if(s){const l=g.zone_at+300000-(g.pause_at||now());s.textContent=l>0?`Seekers are in your zone. Pick your final spot: ${clock(l)}`:'Your spot is locked. Don’t move.'}
 const w=$('#slow');if(w){const l=slow();if(l)w.textContent=`Slow Reply: your answer comes in ${clock(l-now())}. No other questions until then.`;else ui()}}
setInterval(tick,500);setInterval(poll,CONFIG.poll||3000);setInterval(sendPin,15000);document.addEventListener('visibilitychange',()=>{if(!document.hidden)poll()});
// ---- sheets ----
function drawSheet(top){const e=$('#sheet'),old=e.querySelector('.in')?.scrollTop||0,hx=e.querySelector('.hand')?.scrollLeft||0;if(!sheet||!g){e.classList.remove('on');e.innerHTML='';return}
 const vals=top?[]:[...e.querySelectorAll('input')].map(i=>[i.id,i.value,i.checked]);const[t,b]=SH[sheet.k]();
 e.innerHTML=h`<div class="sh ${top?'new':''}" role="dialog" aria-label="${t}"><header><h2>${t}</h2><button data-a="close" aria-label="Close"><svg width="20" height="20" viewBox="0 0 20 20" aria-hidden="true"><path d="M3 3l14 14M17 3 3 17" fill="none" stroke="currentColor" stroke-width="3"/></svg></button></header><div class="in">${b}</div></div>`.raw;e.classList.add('on');
 for(const[i,x,c]of vals){const n=i&&document.getElementById(i);if(n){n.value=x;n.checked=c}}if(!top){e.querySelector('.in').scrollTop=old;const k=e.querySelector('.hand');if(k)k.scrollLeft=hx}}
const fill=(c,note)=>c.do.replace('{note}',note||'…').replace(/\{note\}/,'');
// One card, drawn as a curb sign. The code in the corner is the card's number in its own list.
const ARROW={raw:'<svg class="ar" viewBox="0 0 40 14" aria-hidden="true"><path d="M0 7 9 0v4.6h22V0l9 7-9 7V9.4H9V14z"/></svg>'},codeOf=(k,id)=>k==='b'?'B-'+String(id).padStart(2,'0'):(k==='p'?'P-':'C-')+String(Object.keys(k==='p'?POWERS:CURSES).indexOf(id)+1).padStart(2,'0');
function card(c,o={}){const[k,id]=c.c.split(':'),f=flips[c.id]?'flip':'',no=codeOf(k,id),foot=t=>h`<span class="tap">${t&&!o.a?h`${ARROW}<span>${t}</span>`:h`<span></span>`}<i>${no}</i></span>`,K=(a,b)=>h`<span class="k"><span>${a}</span>${b?h`<span>${b}</span>`:''}</span>`;
 if(k==='b')return h`<button class="card bonus ${o.sel?'sel':''}" data-a="${o.a||'none'}" data-id="${c.id}"><span class="f"><span class="face">${K('Bonus time')}<span class="big">+${id}</span><span class="tx"><p>minutes added to your hiding time as soon as you keep it.</p></span>${foot('')}</span></span></button>`;
 if(k==='p'){const p=POWERS[id];return h`<button class="card power ${f} ${o.sel?'sel':''}" data-a="${o.a||'flip'}" data-id="${c.id}"><span class="f"><span class="face">${K('Power card')}<h3>${p.t}</h3><span class="tx"><p>${p.do}</p></span>${foot('Tap for the small print')}</span><span class="face back">${K('The small print')}<h3>${p.t}</h3><span class="tx"><p>${p.fine}</p></span>${foot('Tap to flip')}</span></span></button>`}
 const q=CURSES[id]||{t:id,do:'',pay:'',fine:'',where:''},gr=q.pic==='grades'?h`<div class="grades"><i style="color:#2a5fb0">A</i><i style="color:#23803c">B</i><i style="color:#d5701a">C</i><i class="p">Grade Pending</i></div>`:'',note=c.note||(q.ask?.pick?'(your pick)':q.ask?.num?'(your number)':q.near?'the nearest one':'(your pick)');
 const front=o.seek?h`${K('Curse',q.where)}<h3>${q.t}</h3><span class="tx"><p>${fill(q,c.note)}</p>${gr}</span>`:h`${K('Curse',q.where)}<h3>${q.t}</h3><span class="tx"><p><b>You pay:</b> ${q.pay}</p>${gr}</span>`;
 const back=o.seek?h`${K('What the hider paid')}<h3>${q.t}</h3><span class="tx"><p>${q.pay}</p><p class="fine">${q.fine}</p></span>`:h`${K('What the seekers do')}<h3>${q.t}</h3><span class="tx"><p>${fill(q,note)}</p><p class="fine">${q.fine}</p></span>`;
 return h`<button class="card ${f} ${o.sel?'sel':''}" data-a="${o.a||'flip'}" data-id="${c.id}"><span class="f"><span class="face">${front}${foot('Tap to flip')}</span><span class="face back">${back}${foot('Tap to flip')}</span></span></button>`}
const cw=(c,o,x)=>h`<div class="cwrap">${card(c,o)}${x}</div>`;
const near=(a,o)=>GEO.nearest(a,o.lat,o.lon);
function sun(la,lo){const d=new Date(now()),n=(Date.UTC(d.getUTCFullYear(),d.getUTCMonth(),d.getUTCDate())-Date.UTC(d.getUTCFullYear(),0,0))/864e5,R=Math.PI/180,dec=-23.44*Math.cos(R*360/365*(n+10)),B=R*360/364*(n-81),eq=9.87*Math.sin(2*B)-7.53*Math.cos(B)-1.5*Math.sin(B),H=((d.getUTCHours()*60+d.getUTCMinutes()+eq+4*lo)/60-12)*15;return Math.sin(la*R)*Math.sin(dec*R)+Math.cos(la*R)*Math.cos(dec*R)*Math.cos(H*R)>-.0145}
// Can this curse be played right now? Returns {no:reason} or {note,warn}.
function check(id){const q=CURSES[id],p=seeker();if(g.phase!=='seek')return{no:'You can play it once the seekers start.'};if(g.zone_at)return{no:'No new curses once a seeker is in your zone.'};
 if(q.cost?.curse&&!g.hand.some(c=>c.c.startsWith('c:')&&c.c!=='c:'+id))return{no:'You need another curse card to pay for it.'};if(q.cost?.cards&&g.hand.length<=q.cost.cards)return{no:`You need ${q.cost.cards} other card${q.cost.cards>1?'s':''} to pay for it.`};
 if(q.near==='day')return sun(40.73,-73.95)?{}:{no:'Only before sunset.'};if(!q.near)return{};
 if(!p)return{no:'It needs the seekers’ spot on the map, and there’s no recent one. Ask them to open the game above ground.'};
 if(q.near==='taxi'){const s=S[GEO.station(p.lat,p.lon).i];return s.b==='M'&&p.lat<40.7838-(p.lon+73.9432)*.419?{}:{no:'The seekers aren’t in Manhattan below 96th Street.'}}
 if(q.near==='fire'){const f=near(CITY.fire,p);return f.d<=.6?{note:f.p[0]}:{no:'The closest firehouse is over 15 minutes away from them.'}}
 if(q.near==='sight'){const f=near(CITY.si,p);return f.d>=.25&&f.d<=1?{note:f.p[0]}:{no:f.d<.25?'They’re already next to a famous sight.':'No famous sight is within a mile of them.'}}return{}}
// ---- questions ----
const spotOf=s=>s.spot||(fresh()?{lat:fresh().lat,lon:fresh().lon,me:1}:null);
function extras(q,s,p){if(!q.x)return'';const st=s.st??(p?GEO.station(p.lat,p.lon).i:null);
 if(q.x==='station')return h`<div><div class="lab">${team==='hide'?'Station the seekers are at':'Your station'}</div><button class="btn" data-a="pickst">${st!=null?h`${sname(st)} ${tags(st)}`:'Tap to choose it on the map'}</button></div>`;
 const b=s.x??(st!=null?S[st].b:null),L=q.x==='boro'?Object.entries(BORO):[['west','Manhattan or the Bronx'],['east','Brooklyn or Queens']],cur=q.x==='boro'?b:b==='west'||b==='east'?b:b&&(b==='M'||b==='Bx'?'west':'east');
 return h`<div><div class="lab">${team==='hide'?'The seekers are in':'We’re in'}</div><div class="wrap">${L.map(([k,n])=>h`<button class="btn ${cur===k?'on':''}" data-a="setx" data-v="${k}">${n.replace('the ','The ')}</button>`)}</div></div>`}
function xval(q,s,p){const st=s.st??(p?GEO.station(p.lat,p.lon).i:null);if(!q.x)return null;if(q.x==='station')return st;const b=s.x??(st!=null?S[st].b:null);return q.x==='boro'?b:b==='west'||b==='east'?b:b?(b==='M'||b==='Bx'?'west':'east'):null}
const price=p=>`Draw ${p[0]}, keep ${p[1]}`;
const qlist=()=>{const used=new Set(team==='seek'?g.asks.map(k=>k.q):[]),pow=team==='hide'||g.asks.some(k=>k.a==='yes'&&QBY[k.q].rad<=1),gs=[...new Set(QUESTIONS.map(q=>q.g))];
 return gs.map(n=>{const L=QUESTIONS.filter(q=>q.g===n&&!(man()&&q.city));return h`<div class="grp"><h3>${n}<small>${price(L[0].p)}</small></h3>${L[0].power&&!pow?h`<p class="note">These unlock after a yes on a radius of 1 mile or less.</p>`:''}${L.map(q=>h`<button class="item ${used.has(q.id)?'used':''}" data-a="q" data-q="${q.id}" ${q.power&&!pow?'disabled':''}><span>${qtext(q,man())}</span>${used.has(q.id)?h`<b>Asked</b>`:''}</button>`)}</div>`})};
const SH={
menu:()=>['Menu',h`<div class="row"><div><div class="lab">Game code</div><div class="code" style="font-size:40px">${code}</div></div><button class="btn" data-a="invite">Invite</button></div>
 ${g.phase==='hide'||g.phase==='seek'?h`<button class="btn" data-a="${g.pause_at?'resume':'pause'}">${g.pause_at?'Resume the clock':'Pause the clock'}</button>`:''}
 ${team==='seek'?h`<button class="btn" data-a="pintoggle">${Mem.nopin?'Share our spot with the hiders':'Stop sharing our spot'}</button><p class="note">The hiders see your dot while this page is open. Some curses need it, and it warns them when you reach their zone. You never see theirs.</p>`:''}
 ${team==='hide'&&g.phase==='seek'&&!g.zone_at?h`<button class="btn" data-a="zoneon">Seekers are in our zone</button><p class="note">This starts your 5 minutes to pick a final spot. It starts by itself when their dot enters your zone, but phones lose their spot underground.</p>`:''}
 ${gpsBad?h`<p class="warn">${gpsBad}</p>`:''}<button class="btn" data-a="rules">How to play</button>
 ${team==='hide'&&g.phase==='seek'?h`<button class="btn bad" data-a="sure" data-w="give">End this round</button>`:''}<button class="btn bad" data-a="sure" data-w="leave">Leave the game</button>`],
sure:()=>sheet.w==='give'?['End the round?',h`<p>The clock stops now and your score is saved. You can’t undo this.</p><button class="btn hide" data-a="give">End the round</button><button class="btn" data-a="close">Keep playing</button>`]:sheet.w==='quit'?['Give up on this curse?',h`<p>The hider gets 20 extra minutes, and you can ask questions again.</p><button class="btn hide" data-a="quit" data-id="${sheet.id}">Give up</button><button class="btn" data-a="curses">Keep trying</button>`]:['Leave the game?',h`<p>The others keep playing. You can join again with the code ${code}, but only as a seeker once a round has started.</p><button class="btn hide" data-a="leave">Leave</button><button class="btn" data-a="close">Stay</button>`],
rules:()=>['How to play',h`<p><b>Hide.</b> The hiders take the subway anywhere and pick a home station. Their hiding zone is the circle around it, and they stay inside it.</p><p><b>Ask.</b> The seekers pick a question here, then send it in your group chat. When the answer comes back they tap it, and the map rules out stations.</p><p><b>Cards.</b> Every question lets the hider draw cards. Bonus cards add minutes. Curses stop the seekers from asking until they finish a challenge. Hiders can hold 6 cards.</p><p><b>The end.</b> When a seeker reaches the zone, the hiders have 5 minutes to pick a final spot that’s free and open to everyone. Get within about 10 feet and tap “Found you”. The longest time wins.</p><p class="note">This page can’t buzz your phone when it’s locked, so text each other when you play a curse.</p>`],
station:()=>{const i=sheet.i,a=team==='seek'&&g.phase==='seek'?alive(g.asks,g.marks,man())[i]:null,d=fresh()?GEO.mi(gps.lat,gps.lon,S[i].la,S[i].lo):null;return[S[i].n,h`<div class="wrap">${tags(i)}</div><p>Hiding zone: ${miles(S[i].z)} around the middle of the station.${d!=null?` It’s ${miles(d)} from you.`:''}</p>
 ${a!=null?h`<p>${a?'The hiders could still be here.':'This one is ruled out.'}</p><button class="btn ${a?'dark':'go'}" data-a="mark" data-i="${i}" data-m="${a?0:1}">${a?'Cross it off':'Bring it back'}</button>${g.marks[i]!=null?h`<button class="btn" data-a="mark" data-i="${i}">Undo my change</button>`:''}`:''}
 ${team==='hide'&&g.phase!=='over'&&(g.phase==='hide'||!g.home)?(inArea(i)?g.home?.i===i?h`<p class="warn">This is your home station.</p>`:h`<button class="btn hide" data-a="sethome" data-i="${i}">Make this our home station</button>`:h`<p class="warn">You’re playing in Manhattan only.</p>`):''}`]},
home:()=>{const p=fresh(),L=p?S.map((s,i)=>[i,GEO.mi(p.lat,p.lon,s.la,s.lo)]).filter(x=>inArea(x[0])).sort((a,b)=>a[1]-b[1]).slice(0,6):[];return['Pick your home station',h`<p>You can change it until the seekers start. They can’t see it.</p>${L.length?h`<div>${L.map(([i,d])=>h`<button class="item" data-a="sethome" data-i="${i}"><span>${sname(i)}<br>${tags(i)}</span><b>${miles(d)}</b></button>`)}</div>`:h`<p class="note">${gpsBad||'Your location isn’t ready yet.'}</p>`}<button class="btn dark" data-a="close">Tap it on the map instead</button>`]},
ask:()=>{const c=activeCurses().length;return['Pick a question',h`${c?h`<p class="warn">You’re cursed. Finish ${c>1?'your curses':'it'} before you ask anything new.</p>`:slow()?h`<p class="warn">The hider played Slow Reply. Wait for that answer before you ask again.</p>`:''}<p class="note">The number is how many cards the hiders get for it. Each question can be asked once a round.</p>${qlist()}`]},
gotq:()=>['What did they ask?',h`<p class="note">Pick it to see the right answer and draw your cards.</p>${qlist()}<div class="grp"><h3>Something else</h3><div class="wrap">${[[2,1],[3,1],[4,2]].map(p=>h`<button class="btn" data-a="draw" data-n="${p[0]}" data-k="${p[1]}">${price(p)}</button>`)}</div></div>`],
q:()=>{const q=QBY[sheet.q],m=man(),t=qtext(q,m),sb=qsub(q,m);
 if(team==='hide'){let p=sheet.spot||(g.spot?{lat:g.spot.lat,lon:g.spot.lon,at:g.spot.at}:null)||seeker(),need=q.spot,x=xval(q,sheet,p),A=null;
  if(q.ans&&g.home&&(!need||p)&&(!q.x||x!=null))A=qanswer(q,q.ans(g.home.i,{...p,x},m));
  return[q.photo?'Send it to them':'Your answer',h`<div class="say">${t}<small>${sb}</small></div>${q.photo?h`<p>Shoot it from where you’re standing within 5 minutes and send it in the chat. If you turn all the way around and can’t see one, say “none in sight.”</p>`:h`${A?h`<div class="ans">${A}</div>`:''}${extras(q,sheet,p)}${need?h`<p class="note">${p?`Measured from ${sheet.spot?'the spot you picked':p.at?`the seekers’ spot, ${ago(p.at)}`:'their spot'}.`:'The app needs to know where the seekers are.'} <button class="pill" data-a="pickspot">Change it</button></p>`:''}${A?h`<button class="btn" data-a="copy" data-t="${A}">Copy the answer</button>`:''}<p class="note">Answers are about your home station, not where you’re standing.</p>`}
  <button class="btn go" data-a="draw" data-n="${q.p[0]}" data-k="${q.p[1]}" data-l="${t}" ${g.draw||g.phase!=='seek'?'disabled':''}>${g.draw?'Finish your last draw first':`${price([q.p[0],q.p[1]+(g.double?1:0)])}${g.double?' (Double Dip)':''}`}</button>`]}
 const k=g.asks.find(k=>k.id===sheet.id),p=k?{lat:k.lat,lon:k.lon}:spotOf(sheet),x=k?k.x:xval(q,sheet,p),ok=(!q.spot||p?.lat!=null)&&(!q.x||x!=null);
 let opts='';if(ok&&!q.photo){if(q.list){const L=q.list.map((n,i)=>[i,n]).filter(([i])=>S.some((s,j)=>inArea(j)&&s[q.key]===i&&GEO.mi(s.la,s.lo,p.lat,p.lon)<=(m?1:2)));opts=h`<div class="wrap">${L.map(([i,n])=>h`<button class="btn ${k?.a===String(i)?'on':''}" data-a="answer" data-v="${i}">${n}</button>`)}<button class="btn ${k?.a==='far'?'on':''}" data-a="answer" data-v="far">Too far</button></div>`}
  else opts=h`<div class="row">${q.opts.map(([v2,n])=>h`<button class="btn dark ${k?.a===v2?'on':''}" data-a="answer" data-v="${v2}">${n}</button>`)}</div>`}
 return[k?'Fill in the answer':'Send this in your chat',h`<div class="say">${t}<small>${sb}</small></div>
 ${k?'':h`${q.spot?h`<div><div class="lab">Asking from</div><div class="row seg"><button class="btn ${p&&!sheet.spot?'on':''}" data-a="myspot">Where we are</button><button class="btn ${sheet.spot?'on':''}" data-a="pickspot">Pick on the map</button></div>${p?'':h`<p class="note" style="margin-top:6px">${gpsBad||'Your location isn’t ready yet, so pick it on the map.'}</p>`}</div>`:''}${extras(q,sheet,p)}
 <div class="row"><button class="btn go" data-a="send" data-w="copy" ${ok?'':'disabled'}>Copy it</button>${navigator.share?h`<button class="btn go" data-a="send" data-w="share" ${ok?'':'disabled'}>Send it</button>`:''}</div>`}
 ${q.photo?(k?h`<button class="btn dark" data-a="answer" data-v="sent">They sent it</button>`:h`<p class="note">Photos don’t shade the map. If one rules out a station, tap that station and cross it off.</p>`):opts?h`<div><div class="lab">What did they answer?</div>${opts}</div>`:''}
 ${k?h`<button class="btn bad" data-a="unask" data-id="${k.id}">Remove this question</button>`:''}`]},
log:()=>['Answers so far',h`${g.asks.length?h`<div>${[...g.asks].reverse().map(k=>{const q=QBY[k.q];return h`<button class="item" data-a="reopen" data-id="${k.id}"><span>${qtext(q,man())}</span><b>${k.a==null?'Waiting':k.a==='sent'?'Sent':qanswer(q,k.a)}</b></button>`})}</div><p class="note">Tap one to fix or remove it.</p>`:h`<p>Nothing yet. Ask a question to start ruling out stations.</p>`}
 ${Object.keys(g.marks).length?h`<div class="grp"><h3>Changed by hand</h3>${Object.entries(g.marks).map(([i,m])=>h`<button class="item" data-a="mark" data-i="${i}"><span>${sname(+i)} ${tags(+i)}</span><b>${m?'Kept':'Crossed off'} · Undo</b></button>`)}</div>`:''}`],
curses:()=>{const on=activeCurses(),done=g.curses.filter(c=>c.st!=='on');return[team==='seek'?(on.length?'You’re cursed':'Curses'):'Curses you played',h`${on.length?h`<div class="hand ${on.length===1?'one':''}">${on.map(c=>cw(c,{seek:1},team==='seek'?h`${tool(c)}<button class="btn bad" data-a="sure" data-w="quit" data-id="${c.id}">Give up (+20 min for them)</button>`:''))}</div>${team==='seek'?h`<p class="note">You can still ride, walk and catch the hider.</p>`:''}`:h`<p>${team==='seek'?'None right now. Ask away.':'None active right now.'}</p>`}
 ${done.length?h`<div>${done.reverse().map(c=>h`<div class="item"><span>${CURSES[c.c.slice(2)].t}${c.res?`: you got ${c.res}`:''}</span><b>${c.st==='quit'?'Gave up':'Done'}</b></div>`)}</div>`:''}`]},
hand:()=>{if(g.draw){const s=sheet.sel||(sheet.sel=[]),k=g.draw.keep;return[`Keep ${k} of ${g.draw.cards.length}`,h`<div class="hand">${g.draw.cards.map(c=>cw(c,{a:'pickcard',sel:s.includes(c.id),back:1},h`<button class="btn ${s.includes(c.id)?'on go':''}" data-a="pickcard" data-id="${c.id}">${s.includes(c.id)?'Keeping this':'Keep this'}</button>`))}</div><button class="btn dark" data-a="keep" ${s.length===k?'':'disabled'}>${s.length===k?'Done':`Pick ${k-s.length} more`}</button>`]}
 const full=g.hand.length>6;return[`Your cards (${g.hand.length} of 6)`,h`${full?h`<p class="warn">You can only hold 6. Discard ${g.hand.length-6}.</p>`:''}${g.double?h`<p class="warn">Double Dip is on. You keep 1 extra card from your next draw.</p>`:''}
 ${g.hand.length?h`<div class="hand">${g.hand.map(c=>{const cu=c.c[0]==='c'?check(c.c.slice(2)):{};return cw(c,{},h`${cu.no?h`<p class="note">${cu.no}</p>`:''}<button class="btn go" data-a="play" data-id="${c.id}" ${cu.no||full||g.phase!=='seek'?'disabled':''}>Play it</button>${sheet.del===c.id?h`<button class="btn hide" data-a="toss" data-id="${c.id}">Yes, discard it</button>`:h`<button class="btn" data-a="del" data-id="${c.id}">Discard</button>`}`)})}</div>`:h`<p>No cards yet. You draw every time the seekers ask a question.</p>`}
 <p class="note">${g.bonus} bonus minutes banked. ${g.left} cards left in the deck.</p>`]},
play:()=>{const c=g.hand.find(x=>x.id===sheet.id);if(!c)return['Gone',h`<p>That card isn’t in your hand anymore.</p>`];const[k,id]=c.c.split(':'),others=g.hand.filter(x=>x.id!==c.id),pay=sheet.pay||(sheet.pay=[]);
 const pickers=(L,n)=>h`<div class="hand mini">${L.map(x=>cw(x,{a:'paycard',sel:pay.includes(x.id)},''))}</div>`;
 if(k==='p'){const p=POWERS[id];let L=id==='copy'?others.filter(x=>x.c!=='p:copy'):others;if(p.other)return[p.t,h`<p>${p.do}</p>${id==='copy'&&g.last?h`<button class="btn ${pay[0]==='last'?'on':''}" data-a="paycard" data-id="last">The last bonus card: +${g.last} minutes</button>`:''}<div class="lab">${p.other}</div>${L.length?pickers(L):h`<p class="note">You have no other card for this.</p>`}<button class="btn go" data-a="power" ${pay.length?'':'disabled'}>Play ${p.t}</button>`];
  return[p.t,h`<p>${p.do}</p><p class="note">${p.fine}</p><button class="btn go" data-a="power">Play ${p.t}</button>`]}
 const q=CURSES[id],ck=check(id),a=q.ask,need=q.cost?.cards||q.cost?.curse||(sheet.coin==='heads'&&others.length?1:0),L=q.cost?.curse?others.filter(x=>x.c.startsWith('c:')):others;
 if(a?.stations&&!sheet.three){const pool=S.map((s,i)=>i).filter(i=>i!==g.home?.i&&inArea(i));sheet.three=Array.from({length:3},()=>pool.splice(Math.random()*pool.length|0,1)[0])}
 const val=sheet.val??'',ok=!ck.no&&pay.length===need&&(!q.cost?.coin||sheet.coin)&&(!a||String(val).trim()!==''||sheet.miss)&&(q.cost||sheet.paid||id==='compass');
 return[q.t,h`<p><b>You pay:</b> ${q.pay}</p>${ck.no?h`<p class="warn">${ck.no}</p>`:''}${ck.note?h`<p>They’ll be sent to <b>${ck.note}</b>.</p>`:''}
 ${q.cost?.coin?(sheet.coin?h`<div class="ans">${sheet.coin==='heads'?'Heads':'Tails'}</div><p>${sheet.coin==='heads'?(others.length?'Pick a card to discard.':'You have nothing else to discard, so it’s free.'):'It’s free.'}</p>`:h`<button class="btn dark" data-a="mycoin">Flip the coin</button>`):''}
 ${need?h`<div><div class="lab">Discard ${need} ${q.cost?.curse?'curse ':''}card${need>1?'s':''}</div>${pickers(L)}</div>`:''}
 ${a?h`<div><div class="lab">${a.label}</div>${a.pick||a.secret||a.stations?h`<div class="wrap">${(a.pick||a.secret||sheet.three.map(i=>sname(i)+' ('+S[i].r.map(r=>r[0]).join(' ')+')')).map(o=>h`<button class="btn ${val===o?'on':''}" data-a="val" data-v="${o}">${o}</button>`)}</div>`:a.num?h`<input type="number" inputmode="numeric" id="val" data-i="val" min="${a.num[0]}" max="${a.num[1]}" value="${val}">${a.miss?h`<button class="btn" style="margin-top:8px" data-a="miss">${a.miss}</button>`:''}`:h`<input type="text" id="val" data-i="val" maxlength="60" placeholder="${a.text}" value="${val}">`}</div>`:''}
 ${q.cost||id==='compass'?'':h`<button class="btn ${sheet.paid?'on':''}" data-a="paid">${sheet.paid?'Done':/^You/.test(q.pay)?'OK, I’ll do that':'I did it'}</button>`}
 <button class="btn go" data-a="curse" ${ok?'':'disabled'}>Curse the seekers</button>`]},
played:()=>['They’re cursed',h`<p>It’s on their phones now. Text them too, because this page can’t buzz a locked phone.</p><div class="say">We played a curse on you: ${sheet.t}. Open the game to see it.</div><button class="btn go" data-a="copy" data-t="We played a curse on you: ${sheet.t}. Open the game to see it.">Copy the text</button>`]};
function tool(c){const id=c.c.slice(2),q=CURSES[id],m=place(c),map=m?h`<button class="btn" data-a="show" data-la="${m.la}" data-lo="${m.lo}">Show ${m.t} on the map</button>`:'',s=Mem['c'+c.id]?JSON.parse(Mem['c'+c.id]):{};
 if(q.tool==='mystery')return h`<div class="wrap">${q.ask.secret.map(o=>h`<button class="btn" data-a="guess" data-id="${c.id}" data-v="${o}" ${c.tried?.includes(o)?'disabled':''}>${o}</button>`)}</div><p class="note">Tap one after you photograph it.</p>`;
 if(q.tool==='coin')return h`${s.n?h`<div class="ans">${s.last}: turn ${s.last==='Heads'?'left':'right'}</div>`:''}${(s.n||0)<5?h`<button class="btn go" data-a="coin" data-id="${c.id}">Flip at corner ${(s.n||0)+1} of 5</button>`:h`<button class="btn go" data-a="done" data-id="${c.id}">We made all 5 turns</button>`}`;
 if(q.tool==='compass'){const p=fresh();if(!s.from)return h`<button class="btn go" data-a="cstart" data-id="${c.id}">Start walking ${c.note}</button>${p?'':h`<p class="note">Your location isn’t ready. You can still walk it, but the app can’t say if you got closer.</p>`}`;
  const d=p&&s.from[0]?GEO.mi(s.from[0],s.from[1],p.lat,p.lon):null;return h`<div class="ans" id="cd">${d==null?'Walking':Math.min(d,.25).toFixed(2)+' of 0.25 mi'}</div><button class="btn go" data-a="done" data-id="${c.id}">We’re there, or we’re blocked</button>`}
 return h`${map}<button class="btn go" data-a="done" data-id="${c.id}">We did it</button>`}
setInterval(()=>{if(sheet?.k==='curses'&&team==='seek'&&g?.curses.some(c=>c.st==='on'&&c.c==='c:compass'))drawSheet()},5000);
function tapStation(i){if(!g||g.phase==='lobby')return;if(pick){if(pick.st){const b=pick.back;pick=null;b.st=i;sheet=b;drawSheet(1);ui()}return}open('station',{i})}
function fitLive(){const a=alive(g.asks,g.marks,man());MAP.fit(S.filter((s,i)=>a[i]).map(s=>[s.la,s.lo]))}
const mine=c=>Mem['c'+c]?JSON.parse(Mem['c'+c]):{},keepC=(c,o)=>{Mem['c'+c]=JSON.stringify(o)};
async function saveAsk(a){const q=QBY[sheet.q],p=spotOf(sheet),x=xval(q,sheet,p),id=uid(),s=sheet;const r=await act('ask',{id,q:q.id,a:a??null,x,lat:p?.lat??null,lon:p?.lon??null});if(r&&sheet===s)sheet.id=id;return r}
const name=()=>{const n=($('#nm')?.value||'').trim();if(!n){toast('Type your name first.');$('#nm')?.focus();return''}Mem.nm=n;return n};
const DO={none(){},close,forget,
async create(){const n=name();if(!n||busy)return;busy=1;try{enter(await rpc('hs_create',{p_name:n}))}catch(e){toast(e.message)}finally{busy=0;poll()}},
async join(d){const n=name();if(!n||busy)return;const c=(d.c||$('#cd')?.value||'').trim();if(c.length!==5){toast('Codes are 5 letters.');return}busy=1;try{enter(await rpc('hs_join',{p_code:c,p_name:n}))}catch(e){toast(e.message)}finally{busy=0;poll()}},
nocode(){history.replaceState(null,'',location.pathname);ui()},
invite(){share(`Join our NYC hide and seek game: ${location.origin+location.pathname}#${code}`)},
team:d=>act('team',{team:d.t}),area:d=>act('setup',{area:d.v}),mins:d=>act('setup',{mins:+d.v}),start:()=>act('start',{deck:DECK}),
async leave(){if(await act('leave'))forget();else if(!me)forget()},next(){ui.map=0;act('next',{},1).then(()=>{v=-1;poll()})},overmap(){ui.map=1;ui();if(g.home)MAP.go(g.home.lat,g.home.lon,14)},results(){ui.map=0;ui()},
menu:()=>open('menu'),rules:()=>open('rules'),sure:d=>open('sure',d),pause(){act('pause');close()},resume(){act('resume');close()},
pintoggle(){if(Mem.nopin)delete Mem.nopin;else{Mem.nopin=1;act('nopin',{},1)}sentPin=null;sendPin();drawSheet()},
zoneon(){act('zone',{in:true});close()},zoneoff:()=>act('zone',{in:false}),give:()=>act('give'),confirm:()=>act('confirm'),deny:()=>act('deny'),found:()=>act('found'),unfound:()=>act('unfound'),
locate(){if(gps)MAP.go(gps.lat,gps.lon,15);else{startGps();toast(gpsBad||'Looking for you. Allow location if your phone asks.')}},
homepick:()=>open('home'),async sethome(d){const i=+d.i,s=S[i];if(await act('home',{i,lat:s.la,lon:s.lo,r:s.z})){close();MAP.go(s.la,s.lo,14.5)}},hidden:()=>act('seek'),
ask:()=>open('ask'),gotq:()=>open('gotq'),log:()=>open('log'),hand:()=>open('hand'),curses:()=>open('curses'),
q:d=>open('q',{q:d.q}),reopen(d){const k=g.asks.find(x=>x.id===d.id);if(k)open('q',{q:k.q,id:k.id})},
setx(d){sheet.x=d.v;drawSheet()},myspot(){sheet.spot=null;if(!fresh())toast(gpsBad||'Your location isn’t ready yet.');drawSheet()},
pickspot(){pick={back:sheet,msg:'Move the map so the target is on the right spot.'};sheet=null;drawSheet();ui()},pickst(){pick={back:sheet,st:1,msg:'Tap the station on the map.'};sheet=null;drawSheet();ui()},
pickno(){sheet=pick.back;pick=null;drawSheet(1);ui()},pickyes(){const b=pick.back,c=MAP.center();if(pick.st)b.st=GEO.station(c.lat,c.lon).i;else b.spot=c;pick=null;sheet=b;drawSheet(1);ui()},
async send(d){const t=qtext(QBY[sheet.q],man()),s=qsub(QBY[sheet.q],man()),x=s?t+' '+s:t;const c=d.w==='share'?share(x):copy(x);await saveAsk();await c;drawSheet()},
async answer(d){const k=g.asks.find(x=>x.id===sheet.id),n0=alive(g.asks,g.marks,man()).filter(Boolean).length,ok=k?await act('answer',{id:k.id,a:d.v}):await saveAsk(d.v);if(ok){close();const n=alive(g.asks,g.marks,man()).filter(Boolean).length;if(d.v!=='sent'&&n)fitLive();if(d.v!=='sent')toast(n?`${Math.max(0,n0-n)} stations ruled out. ${n} left.`:'That rules out every station, so one answer must be off. Check Answers.')}},
async unask(d){if(await act('unask',{id:d.id}))close()},async mark(d){await act('mark',{i:+d.i,m:d.m==null?null:+d.m});if(sheet?.k==='station')close();else drawSheet()},
copy:d=>copy(d.t),async draw(d){if(await act('draw',{n:+d.n,keep:+d.k,label:d.l||''}))open('hand')},
flip(d,e){flips[d.id]=!flips[d.id];e.classList.toggle('flip')},
pickcard(d){const s=sheet.sel,k=s.indexOf(d.id);if(k>=0)s.splice(k,1);else{if(s.length>=g.draw.keep)s.shift();s.push(d.id)}drawSheet()},
async keep(){const b=g.bonus;if(await act('keep',{ids:sheet.sel})){sheet&&(sheet.sel=null);if(g.bonus>b)toast(`${g.bonus-b} minutes added.`);drawSheet()}},
del(d){sheet.del=d.id;drawSheet()},async toss(d){await act('discard',{ids:[d.id]});if(sheet)drawSheet()},play:d=>open('play',{id:d.id}),
paycard(d){const p=sheet.pay,k=p.indexOf(d.id),c=g.hand.find(x=>x.id===sheet.id),q=CURSES[c.c.slice(2)],n=c.c[0]==='p'?1:q.cost?.cards||1;if(k>=0)p.splice(k,1);else{if(p.length>=n)p.shift();p.push(d.id)}drawSheet()},
val(d){sheet.val=d.v;sheet.miss=0;drawSheet()},paid(){sheet.paid=!sheet.paid;drawSheet()},mycoin(){sheet.coin=Math.random()<.5?'heads':'tails';drawSheet()},
async miss(){const c=g.hand.find(x=>x.id===sheet.id);if(await act('curse',{id:c.id,pay:[],miss:true})){toast('The card is wasted.');open('hand')}},
async power(){const c=g.hand.find(x=>x.id===sheet.id),id=c.c.slice(2);if(await act('power',{id:c.id,other:sheet.pay?.[0]})){if(id==='trade'||id==='copy')open('hand');else{close();toast({pass:'They’ll see that you passed. Say it in the chat too.',slow:'They’ll see a 10 minute timer. Answer when it ends.',double:'You keep 1 extra card from your next draw.'}[id])}}},
async curse(){const c=g.hand.find(x=>x.id===sheet.id),id=c.c.slice(2),q=CURSES[id],a=q.ask,ck=check(id);let val=sheet.val;if(ck.no){toast(ck.no);return}
 if(a?.num){val=Math.round(+val);if(!(val>=a.num[0]&&val<=a.num[1])){toast(`Type a number from ${a.num[0]} to ${a.num[1]}.`);return}if(a.min)val=Math.max(a.min,val);val=String(val);if(a.min)val+=' steps'}
 if(await act('curse',{id:c.id,pay:sheet.pay,note:a?.secret?'':a?val:ck.note||'',secret:a?.secret?val:''}))open('played',{t:q.t})},
show(d){close();MAP.go(+d.la,+d.lo,15)},guess:async d=>{const n=g.curses.find(c=>c.id===d.id);if(await act('guess',{id:d.id,item:d.v}))toast(g.curses.find(c=>c.id===d.id).st==='done'?'That’s the one!':'No, not that one.')},
coin(d){const s=mine(d.id);s.n=(s.n||0)+1;s.last=Math.random()<.5?'Heads':'Tails';keepC(d.id,s);drawSheet()},cstart(d){const p=fresh();keepC(d.id,{from:p?[p.lat,p.lon]:[null]});drawSheet()},
async done(d){const s=mine(d.id),p=fresh();if(await act('done',{id:d.id,...(s.from?.[0]&&p?{from:s.from,to:[p.lat,p.lon]}:{})})){delete Mem['c'+d.id];if(!activeCurses().length)close();const c=g.curses.find(c=>c.id===d.id);if(!c?.res)toast('Curse done. You can ask again.')}},
quit:async d=>{if(await act('quit',{id:d.id}))close()}};
document.addEventListener('click',e=>{if(e.target.id==='sheet'){if(!g?.draw||sheet?.k!=='hand'||1)close();return}const b=e.target.closest('[data-a]');if(b&&!b.disabled)DO[b.dataset.a]?.(b.dataset,b)});
document.addEventListener('input',e=>{if(e.target.dataset.i==='val'){sheet.val=e.target.value;const c=g.hand.find(x=>x.id===sheet.id),b=$('[data-a=curse]');if(b&&c){const was=e.target.selectionStart;b.disabled=!(String(sheet.val).trim()&&(CURSES[c.c.slice(2)].cost?sheet.pay.length===(CURSES[c.c.slice(2)].cost.cards||CURSES[c.c.slice(2)].cost.curse||0):sheet.paid))}}});
document.addEventListener('keydown',e=>{if(e.key==='Escape')close();if(e.key==='Enter'&&e.target.id==='cd')DO.join({})});
addEventListener('hashchange',()=>{const c=location.hash.slice(1).toUpperCase();if(me&&c.length===5&&c!==code){toast('Leave this game first to join another one.');history.replaceState(null,'','#'+code)}else ui()});
try{const s=JSON.parse(Mem.hs||'null'),c=location.hash.slice(1).toUpperCase();if(s&&(!c||c===s.code)){me=s.token;code=s.code}}catch{}
if('serviceWorker'in navigator&&location.protocol==='https:')navigator.serviceWorker.register('sw.js').catch(()=>{});
ui();poll();
}
