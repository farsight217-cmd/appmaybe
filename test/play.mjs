import {chromium,devices} from 'playwright-core';import {serve} from './server.mjs';import assert from 'assert';import fs from 'fs';
fs.mkdirSync('shots',{recursive:true});const srv=await serve(8123);
// TILES=1 loads the real street tiles too (needs HTTPS_PROXY here); without it the run stays offline.
const TILES=process.env.TILES;const b=await chromium.launch({executablePath:fs.existsSync('/opt/pw-browsers/chromium/chrome-linux/chrome')?'/opt/pw-browsers/chromium/chrome-linux/chrome':'/usr/bin/google-chrome',...(TILES?{proxy:{server:process.env.HTTPS_PROXY,bypass:'localhost'}}:{})});
const errs=[];async function phone(vw,vh,lat,lon){const c=await b.newContext({ignoreHTTPSErrors:!!TILES,viewport:{width:vw,height:vh},deviceScaleFactor:2,isMobile:true,hasTouch:true,geolocation:{latitude:lat,longitude:lon},permissions:['geolocation','clipboard-write','clipboard-read']});if(!TILES)await c.route('**/tile.openstreetmap.org/**',r=>r.abort());const p=await c.newPage();p.setDefaultTimeout(6000);p.on('pageerror',e=>errs.push(e.message));p.on('console',m=>m.type()==='error'&&!/ERR_FAILED/.test(m.text())&&errs.push(m.text()));p.c=c;return p}
const U='http://localhost:8123/',H=await phone(390,844,40.7223,-73.9874),K=await phone(360,640,40.7527,-73.9772);
let n=0;const shot=(p,x)=>p.screenshot({path:`shots/${String(++n).padStart(2,'0')}-${x}.png`}),t=(p,s,o={})=>p.locator(`button:visible`,{hasText:s}).first().click(o);
const over=async(p,w)=>{const o=await p.evaluate(()=>[document.documentElement.scrollWidth-innerWidth,...[...document.querySelectorAll('.in')].map(e=>e.scrollWidth-e.clientWidth)]);if(o.some(x=>x>1))errs.push('overflow '+w+o)};
try{
await H.goto(U);await shot(H,'home');await H.fill('#nm','Hana');await t(H,'Start a new game');await H.waitForSelector('.code');const code=(await H.textContent('.code')).trim();
await K.goto(U+'#'+code);await K.fill('#nm','Sam');await t(K,'Join game');await K.waitForSelector('.team');await K.locator('.team.s button').click();await H.locator('.team.h button').click();await H.waitForTimeout(1200);await shot(H,'lobby');await over(K,'lobby');
await t(H,'Start the hiding');await H.waitForSelector('.dock');await H.waitForTimeout(700);await shot(H,'hide-map');await t(H,'Pick home station');await shot(H,'home-pick');await H.locator('.item').nth(0).click();await H.waitForTimeout(900);await shot(H,'home-zone');await t(H,'We’re hidden');
await K.waitForTimeout(1200);await shot(K,'seek-map');
// ask: radius 3 -> yes
await t(K,'Ask');await over(K,'ask');await shot(K,'ask');await K.locator('.item',{hasText:'within 3 miles'}).click();await K.waitForTimeout(200);await shot(K,'ask-one');await t(K,'Copy it');await K.waitForTimeout(500);assert.match(await K.evaluate(()=>navigator.clipboard.readText()),/within 3 miles/);
// hider side
await H.waitForTimeout(1200);await t(H,'We got a question');await H.locator('.item',{hasText:'within 3 miles'}).click();await shot(H,'answer');assert.equal((await H.textContent('.ans')).trim(),'Yes');await t(H,'Draw 2, keep 1');await H.waitForSelector('.hand');await H.waitForTimeout(300);await shot(H,'draw');await H.locator('.cwrap .btn').first().click();await t(H,'Done');await H.waitForTimeout(400);
await K.locator('.btn.dark',{hasText:'Yes'}).click();await K.waitForTimeout(600);await shot(K,'shaded');
await t(K,'Ask');await K.locator('.item',{hasText:'closer to the Statue'}).click();await K.locator('.btn.dark',{hasText:'Closer'}).click();await K.waitForTimeout(500);
await t(K,'Ask');await K.locator('.item',{hasText:'closer to a Shake Shack'}).click();await K.locator('.btn.dark',{hasText:'Closer'}).click();await K.waitForTimeout(500);
await t(K,'Ask');await K.locator('.item',{hasText:'closer to the nearest waterfront'}).click();await K.locator('.btn.dark',{hasText:'Closer'}).click();await K.waitForTimeout(500);
await t(K,'Ask');await K.locator('.item',{hasText:'Which museum'}).click();await over(K,'name');await shot(K,'nameit');await K.locator('[aria-label=Close]').click();await K.waitForTimeout(1200);await shot(K,'shaded2');
// known hand
await srv.db.query(`update hs_games set v=v+1,s=s||'{"draw":null,"last":12,"hand":[{"id":"a1","c":"c:nota"},{"id":"a2","c":"c:sight"},{"id":"a3","c":"p:slow"},{"id":"a4","c":"c:mystery"},{"id":"a5","c":"c:compass"},{"id":"a6","c":"p:trade"}]}'`);
await H.waitForTimeout(1200);if(await H.locator('.sh').count())await H.locator('[aria-label=Close]').click();await t(H,'Cards');await H.waitForTimeout(300);await shot(H,'hand');await H.locator('.card').first().click();await H.waitForTimeout(600);await shot(H,'hand-flip');
await H.locator('[data-a=play][data-id=a1]').click();await t(H,'I did it');await shot(H,'play');await t(H,'Curse the seekers');await H.waitForSelector('text=on their phones');await shot(H,'played');
await H.locator('[aria-label=Close]').click();await t(H,'Cards');await H.locator('[data-a=play][data-id=a4]').click();await t(H,'bench');await H.locator('.mini .card').first().click();await shot(H,'pay');await t(H,'Curse the seekers');await H.waitForSelector('text=on their phones');await H.locator('[aria-label=Close]').click();
await K.waitForTimeout(1200);await shot(K,'cursed');await over(K,'cursed');await K.locator('[data-a=guess][data-v=flag]').click();await K.waitForTimeout(400);await K.locator('[data-a=guess][data-v=bench]').click();await K.waitForTimeout(500);await t(K,'We did it');await K.waitForTimeout(500);assert.equal(await K.locator('.alert.curse').count(),0);
await t(H,'Cards');await H.locator('[data-a=play][data-id=a5]').click();await t(H,'south');await t(H,'Curse the seekers');await H.waitForSelector('text=on their phones');await H.locator('[aria-label=Close]').click();await K.waitForTimeout(1200);await t(K,'Start walking');await K.c.setGeolocation({latitude:40.749,longitude:-73.978});await K.waitForTimeout(5500);await shot(K,'compass');await t(K,'We’re there');await K.waitForTimeout(600);await shot(K,'compass-done');
await t(H,'Cards');await H.locator('[data-a=play][data-id=a3]').click();await t(H,'Play Slow');await K.waitForTimeout(1200);assert.match(await K.textContent('#slow'),/Slow Reply/);
// pick a spot by hand
await t(K,'Ask');await K.locator('.item',{hasText:'within half a mile'}).click();await t(K,'Pick on the map');await K.waitForTimeout(300);await shot(K,'pick');await t(K,'Use this spot');await K.locator('.btn.dark',{hasText:'No'}).click();await K.waitForTimeout(500);
// walk into the zone, reload, found
await K.c.setGeolocation({latitude:40.7232,longitude:-73.9890});await K.waitForTimeout(1000);await K.reload();await K.waitForTimeout(4000);await shot(K,'reloaded');await H.waitForTimeout(500);await shot(H,'zone-alert');assert.equal(await H.locator('#spot').count(),1);
await t(K,'Found you');await H.waitForTimeout(1200);await H.locator('[data-a=confirm]').click();await H.waitForTimeout(500);await shot(H,'over');await K.waitForTimeout(1200);await shot(K,'over-seek');await t(K,'Set up the next');await K.waitForTimeout(600);await K.locator('.team.h button').click();await K.waitForTimeout(500);await shot(K,'lobby2');
console.log('played through')}catch(e){console.log('FAIL',e.message.slice(0,600));await shot(H,'fail-h');await shot(K,'fail-k')}
console.log('errors',[...new Set(errs)]);await b.close();srv.close();process.exit();
