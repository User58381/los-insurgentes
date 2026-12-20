'use strict';
// Run with Node 22.13+ (node:sqlite), Playwright and Chromium.
// CHROMIUM_PATH=/path/to/chromium node tools/verificar-maquinita.cjs
// All fixtures use synthetic students, a loopback server and in-memory SQLite.
// The native HTTP requests also exercise actual pagehide/keepalive behavior.
// Only the outer kiosk clock is advanced. The game and Worker use real time.
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const freePlay=require('./juego-libre.cjs');
const fs=require('node:fs/promises');
const path=require('node:path');
const dir=path.resolve(__dirname,'..');
const mime={mjs:'text/javascript; charset=utf-8',html:'text/html; charset=utf-8',js:'text/javascript; charset=utf-8',css:'text/css; charset=utf-8',json:'application/json',png:'image/png',webp:'image/webp',mp3:'audio/mpeg',jpg:'image/jpeg',jpeg:'image/jpeg',svg:'image/svg+xml',ogg:'audio/ogg',wav:'audio/wav'};
const http=require('node:http');
const students=[
  {id:'ID0000A0B1',displayName:'Rocío',avatar:'girl',characterId:'demo',group:'3A'},
  {id:'ID0000C0D2',displayName:'Coral',avatar:'boy',characterId:'s6b-01',group:'6B'},
  {id:'ID00000003',displayName:'Iris',avatar:'girl',characterId:'s6b-02',group:'6B'},
  {id:'ID00000004',displayName:'Índigo',avatar:'girl',characterId:'s6b-13',group:'6B'}];
const [a,b,home,npc]=students,unknown='ID000000FF',professor='DOC'+'A'.repeat(24);
const ids=[...students.map(s=>s.id),unknown,professor];
const containsId=str=>ids.some(id=>String(str).toUpperCase().includes(id));
const delay=ms=>new Promise(r=>setTimeout(r,ms));
async function until(predicate,reason,timeout=9000){
 const until=Date.now()+timeout;
 while(!(await predicate())){if(Date.now()>=until)throw Error('Timeout: '+reason);await delay(60);}
}
let stage='boot';
async function run(browser) {
 const errors=[],leaked=[],requests=[],strays=[],joins=[],leaves=[],sessions=new Map();
 globalThis.fetch=()=>{throw new Error('No external network');};
 const school=(await import('../servidor/src/sala.mjs')).default;
 const {testEnv}=await import('../servidor/test/test-db.mjs');
 const {prepare}=await import('../servidor/armar-config.mjs');
 const roster=['3A','6B'].map(classId=>({classId,rows:students.filter(row=>row.group===classId)}));
 const sources=roster.map(({classId})=>({classId,spreadsheetId:'test-'+classId,gid:'0'}));
 const env=testEnv([],{SCHOOL_CONFIG:prepare(sources,roster)});
 const scalar=(sql)=>env.DB.prepare(sql).first().n;
 const sessionCount=()=>scalar('SELECT count(*) AS n FROM sala_sessions');
 let lag=0,abortNext=false,consumed=false;
 const context=await browser.newContext({viewport:{width:768,height:1280},locale:'es-MX',serviceWorkers:'block',reducedMotion:'reduce'});
 async function fixture(context){
 await context.addInitScript(npcName=>{
  window.INSURGENTES_SALA_URL=location.origin+'/api/sala';
  // Observe a real nameplate, not a chat or roster entry. This NPC never logs in.
  const fill=CanvasRenderingContext2D.prototype.fillText;
  window.__npcDraws=window.__npcOutsideSession=0;
  window.addEventListener('sala-joined',()=>{window.__selfLabel='';window.__npcDraws=0;});
  CanvasRenderingContext2D.prototype.fillText=function(label,...args){
   if(this.canvas.id==='world' && typeof label==='string'){
    if(label.startsWith('Tú · '))window.__selfLabel=label;
    if(label===npcName+' · 6.º B')window.__npcDraws++;
    if(label.includes(npcName) && !window.SchoolSala?.authenticated())window.__npcOutsideSession++;
   }
   return fill.call(this,label,...args);
  };
  Object.defineProperty(window,'WebSocket',{value:undefined});
  Object.defineProperty(document,'modelContext',{configurable:true,value:{registerTool(t){(window.__uiTools??={})[t.name]=t;}}});
  if(window===top&&location.pathname.endsWith('maquinita.html')){
   const real=Date.now.bind(Date);
   window.__clockDelta=0;Date.now=()=>real()+window.__clockDelta;
  }
 },npc.displayName);
 }
 const server=http.createServer(async(req,res)=>{
   const url=new URL(req.url,origin);
   if(req.headers.host!==new URL(origin).host){res.writeHead(403);res.end();return;}
   let raw='';for await(const chunk of req)raw+=chunk;
   res.setHeader('Cache-Control','no-store');

   if(containsId(url.href))leaked.push('URL');
   if(url.origin!==origin){if(!url.hostname.includes('open-meteo'))strays.push(url.hostname);return res.destroy();}
   if(url.pathname==='/api/sala'){
     const data=JSON.parse(raw||'{}');
     if(data.action!=='join'&&containsId(raw))leaked.push('unexpected ID in payload');
     if(data.action==='join'){
       if(abortNext){consumed=true;abortNext=false;res.writeHead(503,{'Content-Type':'application/json'});return res.end(JSON.stringify({ok:false,code:'unavailable'}));}
       if(lag)await delay(lag);
     }
     const rsp=await school.fetch(new Request('https://sala.test/api/sala',{method:'POST',headers:{Origin:'https://user58381.github.io','Content-Type':'text/plain;charset=UTF-8'},body:JSON.stringify(data)}),env);
     const json=await rsp.json();
     if(containsId(JSON.stringify(json)))leaked.push('ID in return JSON');
     if(data.action==='join'){
       if(json.ok)sessions.set(json.token,json.displayName);
       joins.push({id:data.studentId.toUpperCase(),status:rsp.status,name:json.displayName,cloud:json.cloud,points:json.personalPoints});
     }
     if(data.action==='leave')leaves.push({name:sessions.get(data.token),status:rsp.status,packet:data.save?.data,saved:json.saved});
     if(data.action==='resume')errors.push('Unexpected auto-resume');
     requests.push([data.action,rsp.status]);
     res.writeHead(rsp.status,{'Content-Type':'application/json'});return res.end(JSON.stringify(json));
   }
   if(!url.href.startsWith(base)){res.writeHead(204);return res.end();}
   const asset=decodeURIComponent(url.pathname.slice(new URL(base).pathname.length))||'index.html';
   const file=path.resolve(dir,asset);
   if(!file.startsWith(dir+path.sep))return res.destroy();
   try {
    const body=req.method==='HEAD'?Buffer.alloc(0):await fs.readFile(file);
    res.writeHead(200,{'Content-Type':mime[asset.split('.').at(-1)]||'application/octet-stream'});return res.end(body);
   }
   catch{res.writeHead(404);return res.end('Missing asset');}
 });
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 const origin='http://127.0.0.1:'+server.address().port;
 const base=origin+'/los-insurgentes/', kiosk=base+'maquinita.html';
 await fixture(context);
 const page=await context.newPage();
 const err=e=>{errors.push(e.message);console.error('PAGE ERROR',e.message.slice(0,260));};
 page.on('pageerror',err);page.on('dialog',async d=>d.accept());page.setDefaultTimeout(8500);
 const $=s=>page.locator(s);
 const clock=$('#reloj');
 const frame=async()=>await (await $('#juego').elementHandle()).contentFrame();
 const stats=async f=>f.evaluate(()=>window.__uiTools.read_school_adventure.execute({}));
 const advance=ms=>page.evaluate(ms=>{window.__clockDelta+=ms;window.dispatchEvent(new Event('focus'));},ms);
 const state=()=>page.evaluate(()=>document.body.dataset.estado);
 const waitState=async t=>page.waitForFunction(t=>document.body.dataset.estado===t,t,{timeout:16000});
 async function check(label){
   assert.deepEqual(errors,[]);assert.deepEqual(leaked,[]);assert.deepEqual(strays,[]);
   for(const f of page.frames()){
     const leak=await f.evaluate(ids=>[localStorage,sessionStorage].some(s=>ids.some(id=>JSON.stringify(s).toUpperCase().includes(id)))||ids.some(id=>document.cookie.includes(id)||document.body.innerText.toUpperCase().includes(id)||decodeURIComponent(location.href).includes(id)),ids);
     assert(!leak,'Raw ID in storage, cookie, URL or text');
   }
   console.log('OK',label);stage=label;
 }
 async function checkClassmate(f,playing){
   assert.equal(await f.evaluate(id=>SchoolSala.classmateName(id),npc.characterId),playing?npc.displayName:'');
   if(playing)return;
   assert.equal(await f.evaluate(()=>SchoolSala.classmates().length),0);
   assert(!await f.evaluate(name=>document.body.innerText.includes(name),npc.displayName));
   // Also catch transient draws between turns, even if the frame was hidden.
   assert.equal(await f.evaluate(()=>window.__npcOutsideSession),0);
 }
 async function checkSelfLabel(f,student){
   const group=student.group==='3A'?'3.º A ◆':'6.º B ●';
   await until(()=>f.evaluate(()=>Boolean(window.__selfLabel)),'local player nameplate on canvas');
   assert.equal(await f.evaluate(()=>window.__selfLabel),'Tú · '+student.displayName+' · '+group);
 }
 async function ready(){
   await waitState('listo');await until(()=>sessionCount()===0,'server released old profile');
   const f=await frame();
   assert(!await f.evaluate(()=>window.SchoolSala?.authenticated()));
   await checkClassmate(f,false);
   assert(await page.evaluate(()=>!/(?:Rocío|Coral|Iris|Usar el mismo ID|Cambiar ID|Editar escuela)/i.test(document.body.innerText.replaceAll(/Los Insurgentes/gi,''))), 'Previous player leaked to waiting screen');
   assert.equal(await f.locator('dialog[open]').count(),0);
 }
 async function type(qr,key='Enter'){
   await page.keyboard.type(qr,{delay:8});if(key)await page.keyboard.press(key);
 }
 async function play(student,qr=student.id,key='Enter'){
   const prev=joins.length;
   await type(qr,key);
   await waitState('jugando');
   assert.equal(joins.length,prev+1);
   const j=joins.at(-1);assert(j.id===student.id&&j.name===student.displayName&&j.status===200,'Wrong identity or status');
   const f=await frame();
   assert.equal(sessionCount(),1);
   assert(await f.evaluate(name=>window.SchoolSala?.authenticated()&&SchoolSala.identity().includes(name),student.displayName));
   await checkClassmate(f,true);
   await clock.waitFor({state:'visible'});
   assert.match((await clock.innerText()).trim(),/03:00|02:59/);
   if(await f.locator('#welcome-dialog').isVisible())await f.locator('#welcome-continue').click();
   await f.locator('#map-button').waitFor({state:'visible'});
   assert((await f.locator('#player-name').textContent()).includes(student.displayName));
   await freePlay(f);
   await checkSelfLabel(f,student);
   return f;
 }
 async function expire(student,withMap=true){
   const before=leaves.length;
   const f=await frame();
   if(withMap){
     await f.locator('#map-button').click();
     await f.locator('#map-dialog').waitFor({state:'visible'});
     assert(!await f.locator('#teacher-edit').isVisible());
     assert(await clock.isVisible());
   }
   await advance(withMap?156000:164000);
   await until(async()=>/00:(?:2[0-4]|1[0-9]|0\d)/.test(await clock.innerText()),'timer near end');
   assert.equal(await state(),'jugando');
   await advance(withMap?24100:16100);
   await until(async()=>(await state())!=='jugando','clock closes session',1800);
   await ready();
   assert.equal(leaves.length,before+1);assert(await page.evaluate(()=>!!document.fullscreenElement),'full screen should remain active across turns');
   assert(leaves.at(-1).name===student.displayName&&leaves.at(-1).status===200);
 }
 async function homeReady(p,saved){
   await p.waitForFunction(saved=>{const start=document.querySelector('#start-button');return window.SchoolSala&&start&&!start.disabled&&!document.querySelector('#start-screen').hidden&&(saved?/usar el mismo id/i:/entrar con mi id/i).test(start.innerText);},saved,{timeout:16000});
   assert(!await p.evaluate(()=>SchoolSala.authenticated()));
   await checkClassmate(p,false);
 }
 async function homeEnter(p,student,remember=false){
   await p.locator('#start-button').click();await p.locator('[data-sala=id]').fill(student.id);
   if(remember)await p.locator('[data-sala=remember]').check();
   await p.locator('[data-sala=join]').click();
   await p.waitForFunction(()=>SchoolSala.authenticated()&&document.querySelector('#start-screen').hidden);
   if(await p.locator('#welcome-dialog').isVisible())await p.locator('#welcome-continue').click();
   assert((await p.locator('#player-name').textContent()).includes(student.displayName));
   await checkClassmate(p,true);
   await freePlay(p);
   await checkSelfLabel(p,student);
 }
 async function homeLeave(p,saved=false){
   await p.locator('#sala-hud-button').click();await p.locator('[data-sala=leave]').click();await homeReady(p,saved);
   await until(()=>sessionCount()===0,'release home');
 }
 try{
   await page.goto(base,{waitUntil:'domcontentloaded'});await homeReady(page,false);
   await homeEnter(page,home,true);await homeLeave(page,true);
   await check('normal page preloaded remembered sibling without kiosk');
   const n=joins.length;
   await page.goto(kiosk,{waitUntil:'domcontentloaded'});await ready();await delay(250);
   assert.equal(joins.length,n);await check('no remembered login, no resume');
   await $('#pantalla').click(); await page.waitForFunction(()=>!!document.fullscreenElement,null,{timeout:2200});await check('user gesture activates fullscreen');
   await type('15');await type('IDABC');await type('ID000000000');
   await delay(1200);assert.equal(joins.length,n);
   await check('noise and malformed IDs skipped');
   // The current reader accepts DOC + 24 hex digits. An unknown teacher
   // must be rejected by the same test server that validates student scans.
   await type(professor);
   await until(()=>joins.length===n+1,'unknown teacher');await ready();
   assert.equal(joins.at(-1).status,401);assert.equal(sessionCount(),0);
   await check('unregistered teacher QR cannot start a turn');
   await type(unknown);
   await until(()=>joins.length===n+2,'unknown request');await ready();assert.equal(joins.at(-1).status,401);
   await check('unknown ID rejected and reader re-armed');
   abortNext=true;
   await type(a.id);
   await until(()=>consumed,'network fault');await ready();
   await check('join failure returns to scanner');
   lag=1150;
   const promise=play(a,'15'+b.id+a.id.toLowerCase(),'Tab');
   await waitState('validando');
   assert.equal(sessionCount(),0);await type(b.id);
   const f=await promise;lag=0;
   await check('last QR + lowercase + Tab, no admission during validation');
   const prev=joins.length;
   const original=(await stats(f)).position;
   await type(b.id);await delay(1020);
   assert.equal(joins.length,prev);assert.equal(sessionCount(),1);
   assert((await f.evaluate(()=>SchoolSala.identity())).includes(a.displayName));assert.equal(await state(),'jugando');
   assert.deepEqual((await stats(f)).position,original,'scanning a card during play must not move the player');
   await check('extra QR cannot replace current player');
   if(await f.locator('#map-dialog').isVisible())await f.locator('#close-map').click();
   if(await f.locator('#sala-dialog').isVisible())await f.locator('[data-sala=close]').click();
   // Enter the school through the gate and walk left toward the fountain.
   let at=(await stats(f)).position;
   if(at.y>1150){await f.locator('#action-button').evaluate(el=>el.click());await delay(150);}
   at=(await stats(f)).position;
   assert(at.y<1140,'must enter through gate');
   await f.locator('#world').focus();await page.keyboard.down('ArrowLeft');
   // Keep the offline classmate at x=918 inside the narrow mobile view after restoring.
   try{await until(async()=>(await stats(f)).position.x<1034,'reach fountain');}finally{await page.keyboard.up('ArrowLeft');}
   await until(()=>f.evaluate(()=>window.__npcDraws>0),'6B classmate label at fountain');
   await check('authenticated cabinet displays the offline 6B classmate near the fountain');
   await f.locator('#world').focus();await page.keyboard.press('Enter');
   await f.locator('#quiz-dialog').waitFor({state:'visible'});
   // La fuente ahora sortea los números. Resolver las dos sumas mostradas.
   for(const n of [2,3]){
      const terms=(await f.locator('#question').innerText()).match(/\d+/g).map(Number);
      assert.equal(terms.length,n);
      const sum=terms.reduce((a,b)=>a+b,0);
      await f.locator('#answers button b').filter({hasText:new RegExp('^'+sum+'$')}).click();
      await f.locator('#next-question').click();
   }
   await f.locator('#quiz-dialog').waitFor({state:'hidden'});
   await until(async()=>await f.evaluate(()=>SchoolSala.personalPoints()===20&&SchoolSala.totals()['3A']===20),'points for fountain');
   await check('two real answers credited to the 3A game scoreboard');
   // Live household and kiosk use the same room. Two isolated browser contexts.
   const parallel=await browser.newContext({viewport:{width:884,height:690},serviceWorkers:'block',locale:'es-MX'});
   try{
     await fixture(parallel);
     const other=await parallel.newPage();other.on('pageerror',err);
     await other.goto(base,{waitUntil:'domcontentloaded'});await homeReady(other,false);
     await homeEnter(other,home);
     await until(async()=>(await f.locator('[data-online-people]').innerText()).includes(home.displayName),'household visible on arcade');
     await until(async()=>(await other.locator('[data-online-people]').innerText()).includes(a.displayName),'arcade visible at home');
     assert.equal(await other.evaluate(()=>SchoolSala.totals()['3A']),20);
     await other.locator('#sala-hud-button').click(); await other.locator('[data-sala=leave]').click();
     await until(()=>sessionCount()===1,'close separate household');
     await check('two distinct browsers see each other in the same room and share the scoreboard');
   }finally{await parallel.close();}
   await page.bringToFront(); await f.locator('#world').focus();await page.keyboard.down('ArrowDown');await delay(255);await page.keyboard.up('ArrowDown');
   await delay(100);const moved=(await stats(f)).position;
   assert.notDeepEqual(original,moved,'arrows must move the player');
   await expire(a);
   const saved=leaves.at(-1);
   assert(saved.saved?.rev>0&&saved.packet?.started&&saved.packet.x===moved.x&&saved.packet.y===moved.y,'cloud leave must persist progress');
   await check('timer 180s interrupts map, closes dialogs, clears session and saves final position');
   const g=await play(b,b.id,'NumpadEnter');
   assert(!joins.at(-1).cloud.data,'second player must not receive first player save');
   assert.notDeepEqual((await stats(g)).position,moved);
   await check('new 6B player via NumpadEnter without leaked progress');
   await expire(b,false);await check('timeout in open patio releases second profile');
   const posada=await play(b);
   await posada.locator('#map-button').click();
   await posada.locator('#map-pinata').click();
   await posada.locator('[data-pn=solo]').click();
   await posada.locator('#pn-arena').waitFor();
   assert(await clock.isVisible());
   await expire(b,false);await check('timer also releases a profile during the piñata');
   const h=await play(a,a.id,null);
   assert(!await h.locator('#pn-game').isVisible());
   assert.deepEqual((await stats(h)).position,moved);assert.equal(joins.at(-1).points,20);
   await check('reader without terminator autojoins and restores prior 3A progress');
   await h.locator('#sala-hud-button').click();await h.locator('[data-sala=leave]').click();await ready();
   await check('manual sign-out returns directly to scanner');
   await play(b);const postReload=joins.length;
   await page.reload({waitUntil:'domcontentloaded'});await ready();await delay(1200);
   assert.equal(joins.length,postReload,'reload must not resume or automatically authenticate');
   await check('turn interrupted by reload cannot resume previous ID');

   await page.goto(base,{waitUntil:'domcontentloaded'});await homeReady(page,true);
   await $('#start-button').click();await page.waitForFunction(()=>SchoolSala.authenticated());
   assert.equal(joins.at(-1).name,home.displayName);
   await freePlay(page);
   await checkSelfLabel(page,home);
   await homeLeave(page,true);
   await check('home shortcut still logs in original saved player');
   const second=await browser.newContext({viewport:{width:412,height:875},serviceWorkers:'block',locale:'es-MX',hasTouch:true,isMobile:true});
   try{
     await fixture(second);
     const clean=await second.newPage();clean.on('pageerror',err);
     await clean.goto(base,{waitUntil:'domcontentloaded'});await homeReady(clean,false);
     await homeEnter(clean,a);assert.deepEqual((await stats(clean)).position,moved);assert.equal(joins.at(-1).points,20);
     await clean.locator('#world').focus();await clean.keyboard.down('ArrowUp');
     try{await until(async()=>(await stats(clean)).position.y<1037,'return to fountain on mobile');}finally{await clean.keyboard.up('ArrowUp');}
     await until(()=>clean.evaluate(()=>window.__npcDraws>0),'6B classmate label on mobile');
     await check('mobile game displays the same offline classmate near the fountain');
     await homeLeave(clean);await check('fresh mobile browser restored kiosk progress from SQLite');
   }finally{await second.close();}
   console.log('PASS',{joins:joins.length,leaves:leaves.length,openSessions:sessionCount(),profiles:scalar('SELECT count(*) AS n FROM sala_progress')});
 }catch(e){
   console.error('Failed after',stage,'requests',requests.slice(-7),'errors',errors);
   console.error(await page.evaluate(()=>({state:document.body.dataset.estado,outer:document.body.innerText.slice(0,285),active:document.activeElement.tagName,inner:[...document.querySelectorAll('iframe')].map(f=>[f.contentWindow.document.querySelector('#load-status')?.textContent,f.contentWindow.document.activeElement?.id,Array.from(f.contentWindow.document.querySelectorAll('dialog[open]')).map(d=>d.id)])})).catch(()=>{}));
   throw e;
 }finally{await context.close();server.closeAllConnections();server.close();}
}
(async()=>{
 const browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_PATH,args:['--disable-component-update','--disable-dev-shm-usage','--no-proxy-server','--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1','--disable-background-networking']});
 try{await run(browser);}finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
