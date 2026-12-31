import {make} from './db.mjs';import assert from 'assert';
const {db,rpc}=await make();let n=0;
const H=(await rpc('hs_create',{p_name:'Hana'})),K=(await rpc('hs_join',{p_code:H.code.toLowerCase(),p_name:'Sam'}));
const act=(w,a,p={},op)=>rpc('hs_do',{p_token:w.token,p_op:op||'o'+n++,p_act:a,p});const st=(w,v=-1)=>rpc('hs_state',{p_token:w.token,p_v:v});
const no=async(f,re)=>{await assert.rejects(f,e=>re.test(e.message)||(console.log(e.message),false))};
const deck=['b:6','c:slice','c:compass','c:mystery','p:trade','p:copy','p:pass','p:slow','p:double','b:12','b:18','c:taxi'];
await no(act(H,'start',{deck}),/one hider/);await act(H,'team',{team:'hide'});await act(K,'team',{team:'seek'});
await act(H,'start',{deck});await no(act(H,'seek'),/home station/);await no(act(K,'seek'),/still have time/);
await act(H,'home',{i:5,lat:40.75,lon:-73.98,r:.2});let s=(await act(H,'seek')).s;assert.equal(s.phase,'seek');
let k=(await st(K)).s;for(const x of['home','hand','bonus','spot','draw','zone_at','left'])assert(!(x in k),x);
// draw, idempotent retry
let a=await act(H,'draw',{n:3,keep:1,label:'q'},'same'),b=await act(H,'draw',{n:3,keep:1,label:'q'},'same');assert.deepEqual(a.s.draw,b.s.draw);
await no(act(H,'draw',{n:2,keep:1}),/already have/);await no(act(H,'keep',{ids:[]}),/exactly/);
s=(await act(H,'keep',{ids:[a.s.draw.cards[0].id]})).s;assert.equal(s.draw,null);
// force a known hand
await db.query(`update hs_games set s=s||'{"last":12,"bonus":0,"hand":[{"id":"a","c":"c:mystery"},{"id":"b","c":"p:copy"},{"id":"c","c":"c:compass"},{"id":"d","c":"p:trade"},{"id":"e","c":"p:slow"},{"id":"f","c":"p:double"}]}'`);
s=(await act(H,'power',{id:'b',other:'last'})).s;assert.equal(s.bonus,12);assert.equal(s.hand.length,5);
await no(act(H,'curse',{id:'a',pay:['a']}),/different/);
await act(H,'curse',{id:'a',pay:['e'],secret:'bench'});k=(await st(K)).s;assert(!JSON.stringify(k).includes('bench'));assert.equal(k.curses.length,1);
k=(await act(K,'guess',{id:'a',item:'flag'})).s;assert.equal(k.curses[0].st,'on');k=(await act(K,'guess',{id:'a',item:'bench'})).s;assert.equal(k.curses[0].st,'done');
await act(H,'curse',{id:'c',note:'North'});k=(await act(K,'done',{id:'c',from:[40.7,-73.98],to:[40.71,-73.98]})).s;assert.equal(k.curses[1].res,'closer');await no(act(K,'quit',{id:'c'}),/already over/);
await act(H,'power',{id:'f'});s=(await act(H,'draw',{n:3,keep:1})).s;assert.equal(s.draw.keep,2);s=(await act(H,'keep',{ids:s.draw.cards.slice(0,2).map(c=>c.id)})).s;assert.equal(s.double,false);
// pins and zone
await act(K,'pin',{lat:40.7,lon:-73.9});assert.equal((await st(H)).s.zone_at,null);await act(K,'pin',{lat:40.751,lon:-73.98});assert((await st(H)).s.zone_at);assert((await st(H)).players[1].pin);
await act(K,'pin',{lat:40.7,lon:-73.9});assert.equal((await st(H)).s.zone_at,null);
await act(K,'ask',{id:'q1',q:'r1',lat:40.7,lon:-73.9,a:null,x:null});assert.equal((await st(H)).s.spot.lat,40.7);assert(!('asks' in (await st(H)).s));
k=(await act(K,'answer',{id:'q1',a:'yes'})).s;assert.equal(k.asks[0].a,'yes');k=(await act(K,'mark',{i:7,m:1})).s;assert.equal(k.marks['7'],1);k=(await act(K,'mark',{i:7,m:null})).s;assert.deepEqual(k.marks,{});
await act(H,'pause');await act(H,'resume');await no(act(H,'ask',{}),/right now/);
await no(act(H,'confirm'),/Nobody/);await act(K,'found');s=(await act(H,'confirm')).s;assert.equal(s.phase,'over');assert((await st(K)).s.home);console.log(s.rounds);
s=(await act(K,'next')).s;assert.equal(s.phase,'lobby');assert.equal(s.rounds.length,1);assert.equal((await st(K,(await st(K)).v)).s,null);
await no(db.transaction(async t=>{await t.exec('set local role anon');await t.query('select * from hs_players')}),/permission denied/);
for(let i=0;i<60;i++)await act(H,'setup',{mins:30});console.log('ops kept',(await db.query('select array_length(ops,1) n from hs_games')).rows[0].n);
await act(K,'leave');assert((await st(K)).gone);console.log('rules ok');
