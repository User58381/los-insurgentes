'use strict';
// Node 22.13+, Playwright and Chromium. No production requests, passes or pupils.
// CHROMIUM_PATH=/path/to/chromium node tools/verificar-invitados.cjs
const assert = require('node:assert/strict');
const {createHash,randomBytes} = require('node:crypto');
const {resolve,sep} = require('node:path');
const {chromium} = require('playwright');
const root=resolve(__dirname,'..'), origin='https://escuela.test';
const pass='INV-'+randomBytes(4).toString('hex').toUpperCase();
const pupil={id:'ID0000C0D2',displayName:'Coralina',avatar:'girl',characterId:'s6b-01'};

async function run(browser) {
  globalThis.fetch=()=>{throw Error('External services disabled in this test');};
  const school=(await import('../servidor/src/sala.mjs')).default;
  const {testEnv}=await import('../servidor/test/test-db.mjs');
  const {prepare}=await import('../servidor/armar-config.mjs');
  const roster=[{classId:'3A',rows:[{id:'ID0000A0B1',displayName:'Esmeralda',characterId:'demo'}]},
                {classId:'6B',rows:[pupil]}];
  const sources=roster.map(({classId})=>({classId,spreadsheetId:'test-'+classId,gid:'0'}));
  const env=testEnv([],{
    SCHOOL_CONFIG:prepare(sources,roster),
    GUEST_ACCESS:createHash('sha256').update(pass).digest('hex')
  });
  const count=table=>env.DB.prepare('SELECT count(*) AS n FROM '+table).first().n;
  const log=[],errors=[],visitors=new Set();
  function report(err){
    errors.push(err.message);
    console.error('Error in guest test:',err.message);
  }
  const totals={'3A':0,'6B':0};
  let dropNext=false;
  async function api(input) {
    const response=await school.fetch(new Request(origin+'/api/sala',{
      method:'POST',headers:{Origin:'https://user58381.github.io'},body:JSON.stringify(input)
    }),env);
    const data=await response.json();
    if(data.role==='guest'&&data.token)visitors.add(data.token);
    if(visitors.has(input.token)||data.role==='guest'){
      assert(!input.save&&input.action!=='save','Guest sent a cloud save');
      const payload=JSON.stringify(data);
      for(const word of [pass,pupil.displayName,pupil.characterId,pupil.id,'Esmeralda']){
        assert(!payload.includes(word),'Student identity or pass disclosed to guest');
      }
      if(data.role==='guest'){
        assert.equal(data.group,'G');
        assert(!data.characterId&&!data.cloud&&!data.classmates?.length);
      }
    }
    log.push({input,data});
    return {status:response.status,json:data};
  }
  async function open(kiosk){
    const context=await browser.newContext({viewport:kiosk?{width:1366,height:768}:{width:390,height:844},
      locale:'es-MX',hasTouch:!kiosk,isMobile:!kiosk,serviceWorkers:'block',reducedMotion:kiosk?'reduce':'no-preference'});
    await context.addInitScript(()=>{
      window.INSURGENTES_SALA_URL=location.origin+'/api/sala';
      Object.defineProperty(window,'WebSocket',{value:undefined});
      if(window===top&&location.pathname.endsWith('maquinita.html')){
        const now=Date.now.bind(Date);
        window.__advance=ms=>{ Date.now=()=>now()+ms; window.dispatchEvent(new Event('focus')); };
      }
    });
    await context.route('**/*',async route=>{
      const req=route.request(), u=new URL(req.url());
      if(u.origin!==origin)return route.abort();
      try{
        assert(!u.href.includes(pass));
        if(u.pathname==='/api/sala'){
          const input=JSON.parse(req.postData());
          const result=await api(input);
          // Drop a successful acknowledgement. The same award must retry without a reroll.
          if(dropNext&&input.action==='score'){dropNext=false;return route.abort();}
          return route.fulfill(result);
        }
        const path=resolve(root,'.'+(u.pathname==='/'?'/index.html':u.pathname));
        if(!path.startsWith(root+sep))return route.abort();
        return route.fulfill({path});
      }catch(err){report(err);await route.abort();}
    });
    const page=await context.newPage();
    page.setDefaultTimeout(14000);
    page.on('pageerror',report);
    await page.goto(origin+(kiosk?'/maquinita.html':'/'));
    if(kiosk)await page.waitForFunction(()=>document.body.dataset.estado==='listo');
    else await page.waitForFunction(()=>window.SchoolSala&&!document.querySelector('#start-button').disabled);
    return page;
  }
  const frame=async page=>(await page.locator('#juego').elementHandle()).contentFrame();
  const idle=page=>page.waitForFunction(()=>document.body.dataset.estado==='listo');
  const leave=async p=>{
    await p.locator('#sala-hud-button').click();
    await p.locator('[data-sala=leave]').click();
    await p.waitForFunction(()=>!SchoolSala.authenticated());
  };
  async function guest(page,avatar,scan=false){
    const kiosk=page.url().endsWith('maquinita.html');
    if(scan){await page.keyboard.type(pass);await page.keyboard.press('Enter');}
    else await page.locator(kiosk?'#guest-button':'#guest-start').click();
    await page.locator('#guest-pass[open]').waitFor();
    if(!scan){
      const code=page.locator('#guest-code');
      if(!kiosk){
        const bad=pass.slice(0,-1)+(pass.endsWith('0')?'1':'0');
        await code.fill(bad);
        await page.locator('label[for=guest-boy]').click();
        await page.locator('#guest-play').click();
        await page.locator('#guest-error').filter({hasText:/\S/}).waitFor();
        assert(!await page.evaluate(()=>SchoolSala.authenticated()));
      }
      await code.fill(kiosk?pass.slice(4).toLowerCase():pass);
    }
    await page.locator('label[for=guest-'+avatar+']').click();
    await page.locator('#guest-play').click();
    await page.locator('#guest-pass').waitFor({state:'hidden'});
    assert.equal(await page.locator('#guest-code').inputValue(),'');
    if(kiosk)await page.waitForFunction(()=>document.body.dataset.estado==='jugando');
    const p=kiosk?await frame(page):page;
    await p.waitForFunction(()=>SchoolSala.isGuest()&&SchoolSala.authenticated());
    if(await p.locator('#welcome-dialog').isVisible())await p.locator('#welcome-continue').click();
    await p.locator('#map-button').waitFor();
    assert(!await p.evaluate(()=>SchoolSala.isTeacher()||SchoolSala.classmates().length>0));
    const joined=log.filter(r=>r.input.action==='join'&&r.data.ok).at(-1).data;
    assert.equal(joined.role,'guest');
    assert.equal(joined.avatar,avatar);
    assert.equal(joined.personalPoints,0);
    assert((await p.locator('#player-name').textContent()).includes(joined.displayName));
    assert(!await p.evaluate(({pass,profile})=>[localStorage,sessionStorage].some(s=>
      JSON.stringify(s).toUpperCase().includes(pass)||JSON.stringify(s).includes(profile)),{pass,profile:joined.profileKey}));
    return {p,joined};
  }
  async function checkSidebar(p,atEnd=false){
    const list=p.locator('[data-online-people]');
    await list.locator('li').nth(1).waitFor();
    const clipped=await list.evaluate(async(ul,atEnd)=>{
      const viewport=ul.closest('.online-scroll') || ul;
      await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
      viewport.scrollTop=atEnd?viewport.scrollHeight:0;
      const box=viewport.getBoundingClientRect();
      const rows=[...ul.children];
      return (atEnd?rows.slice(-2):rows.slice(0,2)).flatMap((row,i)=>['b','small'].flatMap(tag=>{
        const el=row.querySelector(tag), r=el.getBoundingClientRect();
        const overflow=Math.max(box.top-r.top, r.bottom-box.bottom, box.left-r.left, r.right-box.right);
        return r.height && overflow<=1 ? [] : [{row:i+1,tag,overflow}];
      }));
    },atEnd);
    assert.deepEqual(clipped,[],'Online names and locations must fit for both players');
  }
  async function award({p,joined},key,points,loseAck=false){
    const start=log.length;
    dropNext=loseAck;
    await p.evaluate(k=>SchoolGamePoints.record(k),key);
    const result=p.locator('#school-roulette[data-phase=won]');
    await result.waitFor();
    const responses=log.slice(start).filter(r=>r.input.action==='score'&&r.input.token===joined.token);
    assert.equal(responses.length,loseAck?2:1);
    const spin=responses[0].data.spin;
    assert(spin&&Object.hasOwn(totals,spin.group));
    assert.equal(spin.points,points);
    assert.deepEqual(responses.at(-1).data.spin,spin);
    assert.equal(await result.getAttribute('data-group'),spin.group);
    assert((await result.locator('.ru-points').innerText()).includes(String(points)));
    assert((await result.locator('.ru-target').innerText()).includes(spin.group==='3A'?'3.º A':'6.º B'));
    totals[spin.group]+=points;
    assert.deepEqual(responses.at(-1).data.totals,totals);
    await p.locator('#school-roulette').waitFor({state:'hidden'});
    assert.deepEqual(errors,[]);
  }
  const [home,cab]=await Promise.all([open(false),open(true)]);
  // A classmate in the same room must remain anonymous to visitors.
  const student=(await api({action:'join',studentId:pupil.id})).json;
  assert.equal(student.displayName,pupil.displayName);
  await api({action:'sync',token:student.token,x:1064,y:1170,dir:'up',room:'outside'});
  const girl=await guest(home,'girl');
  // Both the visitor's "(tú)" and the anonymous pupil's class can wrap on phones.
  await checkSidebar(girl.p);
  const boy=await guest(cab,'boy');
  assert.notEqual(girl.joined.profileKey,boy.joined.profileKey);
  assert.notEqual(girl.joined.playerId,boy.joined.playerId);
  assert.equal(count('sala_sessions'),3);
  for(const [one,other] of [[girl,boy],[boy,girl]]){
    await one.p.locator('[data-online-people]').filter({hasText:other.joined.displayName}).waitFor();
    await checkSidebar(one.p);
    await checkSidebar(one.p,true);
    assert(!await one.p.evaluate(name=>document.body.innerText.includes(name),pupil.displayName));
    assert(one.joined.online.some(row=>row.playerId===student.playerId&&!row.characterId&&row.displayName!==pupil.displayName));
    assert(log.some(r=>r.input.action==='sync'&&r.input.token===one.joined.token&&r.input.avatar===one.joined.avatar));
  }
  console.log('OK concurrent guests, chosen avatars and anonymous pupil');
  await home.locator('#map-button').click();
  await home.locator('#guest-info').waitFor();
  for(const selector of ['#personal-saves','#teacher-edit','#adventure-export']){
    assert(!await home.locator(selector).isVisible(),'Private option visible '+selector);
  }
  await home.locator('#close-map').click();
  await award(girl,'trompo-win',20,true);
  await award(boy,'theater:90',30);
  assert.equal(await home.evaluate(()=>SchoolSala.personalPoints()),20);
  assert.equal(await boy.p.evaluate(()=>SchoolSala.personalPoints()),30);
  const board=(await api({action:'totals'})).json;
  assert.deepEqual(board.totals,totals);
  assert.equal(totals['3A']+totals['6B'],50);
  const active=(await api({action:'sync',token:student.token,x:1064,y:1170,dir:'up',room:'outside'})).json;
  assert.equal(active.personalPoints,0);
  assert.deepEqual(active.totals,totals);
  for(const {joined} of [girl,boy]){
    assert(active.players.some(p=>p.playerId===joined.playerId&&p.displayName===joined.displayName&&p.avatar===joined.avatar));
  }
  console.log('OK two confirmed spins, one lost acknowledgement, 50 points on the shared board');
  await cab.evaluate(()=>window.__advance(180001));
  await idle(cab);
  assert(!await boy.p.evaluate(()=>SchoolSala.authenticated()));
  const next=await guest(cab,'girl',true);
  assert.notEqual(next.joined.profileKey,boy.joined.profileKey);
  assert.deepEqual(next.joined.totals,totals);
  await leave(next.p);await idle(cab);
  await leave(home);
  await api({action:'leave',token:student.token});
  assert.equal(count('sala_progress'),0);
  assert.equal(count('sala_sessions'),0);
  assert.deepEqual(errors,[]);
  console.log('PASS QR admission, three-minute timeout, clean next turn, sign-out, no guest saves');
}
(async()=>{
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH});
  try{await run(browser);}finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
