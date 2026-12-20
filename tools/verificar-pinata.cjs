'use strict';
// La sala completa vive en memoria. Solo las peticiones GET de la versión
// pública (verificación opcional) pueden salir a la red.
const path=require('node:path'),fs=require('node:fs'),assert=require('node:assert/strict');
const {chromium,webkit}=require('playwright');
const root=path.resolve(__dirname,'..'), origin='https://user58381.github.io';
const base=origin+'/los-insurgentes/', end=origin+'/api/sala';
const dir=process.env.PINATA_DIR;
if(dir)fs.mkdirSync(dir,{recursive:true});
async function harness(){
  const {testEnv}=await import('../servidor/test/test-db.mjs');
  const {prepare}=await import('../servidor/armar-config.mjs');
  const {default:api}=await import('../servidor/src/sala.mjs');
  const {SalaEscolar}=await import('../servidor/src/worker.mjs');
  const {scatter}=await import('../servidor/src/pinata-motor.mjs');
  const fetchPrior=globalThis.fetch;
  globalThis.fetch=async()=>{throw Error('Prueba sin red');};
  const group3=require('../engine.js').STUDENTS.slice(0,8).map(p=>p.id);
  const names=['Sol','Nube','Luna','Mar','Cielo','Cometa','Rayo','Luz'];
  const id=i=>'ID'+String(i+1).padStart(8,'0');
  const roster=['3A','6B'].map((classId,j)=>({classId,rows:names.map((displayName,i)=>({
    id:id(i+8*j),displayName,avatar:i%2?'girl':'boy',characterId:j?'s6b-'+String(i+1).padStart(2,'0'):group3[i]}))}));
  const sheets=roster.map(({classId})=>({classId,spreadsheetId:'test-'+classId,gid:'0'}));
  const env=testEnv([],{SCHOOL_CONFIG:prepare(sheets,roster)});
  const server={env,ctx:{},connections:new WeakMap()};
  const useKit=process.env.WEBKIT==='1';
  const browser=useKit?await webkit.launch():await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined,
    args:['--disable-background-timer-throttling','--disable-backgrounding-occluded-windows','--disable-renderer-backgrounding']});
  const errors=[];
  async function open(i,width,height,ws=true){
    const phone=width<1000;
    const context=await browser.newContext({viewport:{width,height},isMobile:phone,
      hasTouch:phone,deviceScaleFactor:1,locale:'es-MX',serviceWorkers:'block'});
    const page=await context.newPage();
    const client={page,i,states:[],frames:0,sockets:0,now:null,resources:new Set(),scatter};
    const capture=name=>dir&&page.screenshot({path:path.join(dir,name+'.png'),timeout:4500});
    client.capture=capture;
    page.setDefaultTimeout(14000);
    page.on('pageerror',e=>{console.error('Página',i,String(e.stack||e));errors.push(e.message);});
    function record(cmd,data,kind){
      if(!data.ok){
        console.log('Error de sala',cmd.action,cmd.op||'',data.code);
        errors.push(cmd.action+' '+data.code);
      }
      if(cmd.action==='join')client.owner=data.playerId;
      if(!data.party)return;
      const v=data.party;
      if(v.phase)client.now=v;
      if(!client.states.includes(v.phase)&&v.phase)client.states.push(v.phase);
      if(cmd.op==='frame')client.frames++;
      if(kind==='ws')client.sockets++;
      if(v.receipt)client.receipt=v.receipt;
      if(v.cheer)client.sawCheer=true;
    }
    await page.addInitScript(({ws,end})=>{
      window.INSURGENTES_SALA_URL=end;
      if(!ws)Object.defineProperty(window,'WebSocket',{value:undefined});
    },{ws,end});
    await page.routeWebSocket('**/*',s=>{
      let saved={at:Date.now()},cmd;
      const socket={serializeAttachment:v=>{saved=v;},deserializeAttachment:()=>saved,
        send:raw=>{record(cmd,JSON.parse(raw),'ws');s.send(raw);},close:()=>s.close()};
      s.onMessage(raw=>{
        cmd=JSON.parse(raw);
        return SalaEscolar.prototype.webSocketMessage.call(server,socket,raw);
      });
    });
    await page.route('**/*',async r=>{
      const req=r.request(),u=new URL(req.url());
      if(u.origin===origin&&u.pathname==='/api/sala'){
        const body=req.postData()||'{}',cmd=JSON.parse(body);
        const response=await api.fetch(new Request(end,{method:'POST',headers:{Origin:origin},body}),env,server.ctx);
        const data=await response.json();
        if(cmd.action==='join'&&!ws)data.transport='https';
        record(cmd,data,'http');
        return r.fulfill({status:response.status,json:data});
      }
      if(!u.href.startsWith(base)||!['GET','HEAD'].includes(req.method()))return r.abort();
      const rel=decodeURIComponent(u.pathname.slice('/los-insurgentes/'.length))||'index.html';
      client.resources.add(rel);
      if(process.env.PINATA_PUBLIC==='1')return r.continue();
      const file=path.resolve(root,rel);
      if(!file.startsWith(root+path.sep)||!fs.existsSync(file))return r.abort();
      return r.fulfill({path:file,...(file.endsWith('.mjs')?{contentType:'text/javascript'}:{})});
    });
    const press=selector=>phone?page.locator(selector).tap():page.locator(selector).click();
    client.press=press;
    await page.goto(base,{waitUntil:'domcontentloaded'});
    await press('#start-button');
    await page.locator('[data-sala=id]').fill(id(i));
    await press('[data-sala=join]');
    await require('./juego-libre.cjs')(page.mainFrame());
    assert(!client.resources.has('pinata-arte.js'));
    assert(!client.resources.has('assets/pinata/voz.mp3'));
    return client;
  }
  return {open,env,errors,browser,close:async()=>{await browser.close();globalThis.fetch=fetchPrior;}};
}

async function enterGame(c,group,invite=false){
  const {page,press}=c;
  await page.keyboard.press('m');
  await press('#map-pinata');
  await page.locator('#pn-game[data-page=home]').waitFor();
  await press('.pn-card[data-group="'+group+'"]');
  await page.waitForTimeout(330);
  await c.capture('menu'+c.i);
  await press(invite?'[data-pn=invite]':'[data-pn=solo]');
}
async function drive(c){
  const {page,press,i}=c;
  const shot=key=>c.capture(key+i);
  const sleep=ms=>page.waitForTimeout(ms);
  await page.locator('#pn-arena').waitFor();
  const box=await page.locator('#pn-arena').boundingBox();
  const span=await page.locator("#pn-arena").evaluate(a=>a.width);
  let intro=false,turn=false,burst=false,rush=false,cheer=false,lastHit,step=0,analysis=0,at=Date.now();
  while(Date.now()-at<68000){
    if(await page.locator('#pn-game[data-page=quiz]').count())break;
    const v=c.now;
    if(!v||v.phase==='lobby'){await sleep(80);continue;}
    const k=v.slot,mine=v.current===k;
    if(v.phase==='hit'){
      if(v.t>800&&!intro){intro=true;await shot('presenta');}
      if(!mine&&v.t>2500&&!turn){turn=true;await shot('fila');}
      if(mine&&v.t>=v.nextHit&&lastHit!==v.turn+'.'+v.used){
        lastHit=v.turn+'.'+v.used;
        if(page.viewportSize().width>=1000)await page.keyboard.press('Space');
        else{
          const b=await page.locator('[data-pn=swing]').boundingBox();
          await page.touchscreen.tap(b.x+b.width/2,b.y+b.height/2);
        }
      }else if(!mine&&!cheer&&await page.locator('[data-pn=swing]:enabled').count()){
        await press('[data-pn=swing]');cheer=true;
      }
    }else if(v.phase==='burst'&&!burst&&v.t-v.brokenAt>190){
      burst=true;await shot('estalla');
    }else if(v.phase==='collect'||v.phase==='burst'){
      const p=v.moves[k],drops=c.scatter(v.seed,v.group);
      const target=drops.filter(d=>v.owners[d.i]==='.').sort((a,b)=>
        Math.hypot(a.x-p[0],a.y-p[1])-Math.hypot(b.x-p[0],b.y-p[1]))[0];
      if(v.phase==='collect'&&!rush&&v.t-v.brokenAt>1690){rush=true;await shot('corre');}
      if(v.phase==='collect'&&v.t-v.brokenAt>4800&&!analysis){analysis=1;await shot('bolsa');}
      if(target&&step++%2===0){
        const x=box.x+box.width*(target.x+(span-960)*.5)/span,y=box.y+box.height*(target.y-10)/540;
        if(page.viewportSize().width<1000)await page.touchscreen.tap(x,y);
        else await page.mouse.click(x,y);
      }
    }
    await sleep(80);
  }
  await page.locator('#pn-game[data-page=quiz]').waitFor();
  await sleep(200);await shot('cuenta');
  const v=c.now,q=v.question,total=v.moves[v.slot][2]+v.moves[q.mate][2],index=q.choices.indexOf(total);
  console.log('Quiz',i,v.moves.map(p=>p[2]),v.owners.length,q.mate,q.choices,total,c.states,c.frames,c.sockets);
  assert(index>=0);assert(v.slot!==q.mate);
  for(let k=0;k<v.moves.length;k++)assert.equal([...v.owners].filter(n=>n===String(k)).length,v.moves[k][2]);
  assert.equal(await page.locator('#pn-game .pn-choices button').count(),3);
  assert(!c.receipt);
  if(i===0){
    await press('[data-answer="'+(index+1)%3+'"]');
    await page.locator('#pn-game .pn-wrong').waitFor();
    assert(!c.receipt);
    await sleep(850);await shot('ayuda');
  }
  await press('[data-answer="'+index+'"]');
  await sleep(400);await shot('premio');
  await page.locator('#pn-game[data-page=done]').waitFor();
  await sleep(200);await shot('fin');
  assert.equal(await page.locator('#pn-game .pn-roster li').count(),v.moves.length);
  assert.equal(c.receipt.added,10);assert.equal(c.receipt.personalPoints,10);
  if(process.env.WEBKIT!=='1'){
    assert(c.resources.has('assets/audio/limpieza-criss.mp3'));
    assert(c.resources.has('assets/pinata/voz.mp3'));
  }
  await press('[data-pn=back]');
  await page.locator('[data-pn=solo]').waitFor();
  await press('#pn-exit');
  await page.locator('#pn-game').waitFor({state:'hidden'});
}

(async()=>{
 const h=await harness();
 try{
   const [c,d,solo]=await Promise.all([h.open(0,1366,768),h.open(9,390,844),h.open(11,844,390,false)]);
   await c.page.waitForFunction(()=>window.SchoolSala.pinataGuests().length>0);
   await enterGame(c,'3A',true);await c.capture('invitar');
   await c.press('[data-guest="'+d.owner+'"]');
   await c.press('[data-pn=create]');
   await d.page.locator('#pn-invite:visible').waitFor();await d.capture('invitado');
   await d.press('#pn-invite button:first-of-type');
   await c.page.locator('#pn-game .pn-roster li:nth-child(2)').waitFor();
   await d.capture('lobby9');
   assert(!(await solo.page.locator('#pn-invite').isVisible()));
   await Promise.all([c.press('[data-pn=start]'),enterGame(solo,'6B')]);
   await Promise.all([drive(c),drive(d),drive(solo)]);
   assert.equal(c.now.owners,d.now.owners);
   assert.equal(c.now.id,d.now.id);
   assert.notEqual(c.now.id,solo.now.id);
   assert.equal(c.now.group,'3A');assert.equal(solo.now.group,'6B');
   assert(c.sockets>0&&d.sockets>0&&solo.frames>0&&solo.sockets===0);
   for(const p of [c,d,solo])assert.deepEqual(p.states.filter(v=>v!=='lobby'),['hit','burst','collect','quiz']);
   assert(c.sawCheer||d.sawCheer);
   assert.deepEqual(h.errors,[]);
   console.log('Piñata verificada con invitación privada, dos grupos, NPC, táctil, teclado, WebSocket y HTTPS.');
 }finally{await h.close();}
})().catch(e=>{console.error(e);process.exitCode=1;})
