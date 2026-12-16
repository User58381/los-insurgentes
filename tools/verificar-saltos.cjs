'use strict';
// CHROMIUM_PATH=/path/to/chromium node tools/verificar-saltos.cjs
// Isolated local student sessions. Never send IDs, points or traffic to a live room.
const assert = require('node:assert/strict');
const {resolve,sep} = require('node:path');
const {chromium} = require('playwright');
const origin='https://escuela.test', root=resolve(__dirname,'..');
const sizes=[[280,400],[320,480],[412,278],[568,320],[844,390],[1366,768],[390,844],[345,584,200]];
const menu=['#arcade-mario','#arcade-pacman','#arcade-exit'];
const play=['#saltos-left','#saltos-right','#saltos-jump','#saltos-pause','#saltos-back'];

async function enter(page,cabinet,scores){
  const player={playerId:'local',displayName:'Estudiante',group:cabinet?'6B':'3A',avatar:'boy',room:'outside'};
  const session={...player,ok:true,token:'a'.repeat(64),profileKey:'b'.repeat(64),
    type:'game',scoring:2,personalPoints:0,online:[player],players:[],totals:{'3A':0,'6B':0}};
  await page.addInitScript(()=>{
    window.INSURGENTES_SALA_URL=location.origin+'/api/sala';
    Object.defineProperty(window,'WebSocket',{value:undefined});
    // Only the cabinet timer advances. Physics, answer timers and saves run in real time.
    if(window===top&&location.pathname==='/maquinita.html'){
      const now=Date.now.bind(Date);
      window.expireTurn=()=>{Date.now=()=>now()+181000;window.dispatchEvent(new Event('focus'));};
    }
  });
  await page.route('**/*',route=>{
    const req=route.request(),u=new URL(req.url());
    if(u.origin!==origin)return route.abort();
    if(u.pathname==='/api/sala'){
      const body=JSON.parse(req.postData()||'{}');
      if(body.action==='score'){
        scores.push({key:body.key,eventId:body.eventId});
        session.personalPoints+=10;
        session.totals[player.group]+=10;
      }
      return route.fulfill({json:session});
    }
    const path=resolve(root,'.'+(u.pathname==='/'?'/index.html':decodeURIComponent(u.pathname)));
    return path.startsWith(root+sep)?route.fulfill({path}):route.abort();
  });
  await page.goto(origin+(cabinet?'/maquinita.html':'/'));
  if(cabinet){
    await page.waitForFunction(()=>document.body.dataset.estado==='listo');
    await page.keyboard.type('ID00000001');
    await page.keyboard.press('Enter');
    await page.waitForFunction(()=>document.body.dataset.estado==='jugando');
    await page.evaluate(async()=>{if(document.fullscreenElement)await document.exitFullscreen();});
    return require('./juego-libre.cjs')(await (await page.locator('#juego').elementHandle()).contentFrame());
  }
  await page.locator('#start-button').tap();
  await page.locator('[data-sala=id]').fill('ID00000001');
  await page.locator('[data-sala=join]').tap();
  await page.locator('#welcome-continue').tap();
  return require('./juego-libre.cjs')(page.mainFrame());
}

// Detect clipped controls before Playwright can scroll them into view. The cabinet
// frame has less height than the main page because its clock is always present.
async function inspect(frame,selectors,percent){
  return frame.evaluate(async ({selectors,percent})=>{
    document.documentElement.style.fontSize=percent?percent+'%':'';
    await new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(done)));
    const issues=[];
    for(const selector of selectors){
      const list=document.querySelectorAll(selector);
      if(!list.length)issues.push(selector+' ausente');
      for(const el of list){
        const r=el.getBoundingClientRect();
        if(!el.checkVisibility({checkOpacity:true,checkVisibilityCSS:true})||r.left<-.5||r.top<-.5||
           r.right>innerWidth+.5||r.bottom>innerHeight+.5||!r.width||!r.height){
          issues.push(selector+' fuera de pantalla');
        }else if(el instanceof HTMLCanvasElement){
          const ratio=el.width/el.height;
          if(getComputedStyle(el).objectFit!=='contain'&&Math.abs(r.width/r.height-ratio)>.025)
            issues.push(selector+' deformado');
          if(Math.min(r.width,r.height*ratio)<140)issues.push(selector+' demasiado pequeño');
        }else if([[.5,.5],[.5,.15],[.5,.85],[.15,.5],[.85,.5]].some(([x,y])=>
          !el.contains(document.elementFromPoint(r.left+x*r.width,r.top+y*r.height))))
          issues.push(selector+' tapado o recortado');
      }
    }
    return issues;
  },{selectors,percent});
}

// Expose a standard controller to the school's normal per-frame input loop.
// A neutral frame separates each action so holding A cannot skip a menu.
async function controller(frame){
  await frame.evaluate(()=>{
    const gamepad={index:0,mapping:'standard',id:'Prueba',connected:true,buttons:[],axes:[0,0]};
    Object.defineProperty(navigator,'getGamepads',{value:()=>[gamepad]});
    window.holdButtons=down=>{
      gamepad.buttons=Array.from({length:17},(_,i)=>Number(down.includes(i)));
      return new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(done)));
    };
  });
  const hold=(...keys)=>frame.evaluate(down=>holdButtons(down),keys);
  const press=async key=>{await hold(key);await hold();};
  return {hold,press};
}

async function check(browser,cabinet){
  const context=await browser.newContext({viewport:{width:390,height:844},isMobile:true,
    hasTouch:true,deviceScaleFactor:2,serviceWorkers:'block',locale:'es-MX'});
  let stage='inicio';
  try{
    const page=await context.newPage(),errors=[],scores=[];
    page.setDefaultTimeout(12000);
    page.on('pageerror',err=>errors.push(err.message));
    const f=await enter(page,cabinet,scores);
    const tap=selector=>f.locator(selector).tap();
    const snapshot=()=>f.evaluate(()=>SaltosArcade.snapshot());
    const phase=name=>f.waitForFunction(name=>SaltosArcade.snapshot()?.phase===name,name);
    async function scan(label,selectors){
      stage=label;
      for(const [width,height,percent] of sizes){
        await page.setViewportSize({width,height});
        for(const issue of await inspect(f,selectors,percent))
          errors.push([label,width+'×'+height,(percent||100)+'%',issue].join(' '));
      }
      assert.deepEqual(errors,[]);
      await f.evaluate(()=>document.documentElement.style.removeProperty('font-size'));
      await page.setViewportSize({width:390,height:844});
    }

    stage='mapa';
    await tap('#map-button');
    await tap('#map-arcade');
    await f.locator('#arcade-dialog[open]').waitFor();
    await scan('selector',menu);
    await tap('#arcade-mario');
    await phase('ready');
    await scan('inicio de Mario',['#saltos-start','#saltos-back']);
    await tap('#saltos-start');
    await phase('playing');

    stage='movimiento y salto multitáctil';
    const cdp=await context.newCDPSession(page);
    const touch=(type,...touchPoints)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints});
    async function center(selector,id){
      const box=await f.locator(selector).boundingBox();
      assert(box,selector);
      return {id,x:box.x+box.width/2,y:box.y+box.height/2};
    }
    const right=await center('#saltos-right',1),jump=await center('#saltos-jump',2);
    const initial=await snapshot();
    assert.equal(initial.level,1);
    await touch('touchStart',right);
    await f.waitForFunction(x=>SaltosArcade.snapshot().x>x+3,initial.x,{timeout:1500});
    await touch('touchStart',right,jump);
    await f.waitForFunction(s=>{
      const p=SaltosArcade.snapshot();
      return p.x>s.x+9&&p.y<s.y-10;
    },initial,{timeout:1500});
    await touch('touchEnd');
    await f.waitForFunction(y=>Math.abs(SaltosArcade.snapshot().y-y)<1,initial.y,{timeout:2500});
    stage='teclado';
    const moved=await snapshot();
    await page.keyboard.down('ArrowLeft');
    await f.waitForFunction(x=>SaltosArcade.snapshot().x<x-4,moved.x,{timeout:1500});
    await page.keyboard.up('ArrowLeft');
    await page.keyboard.press('Enter');
    await f.waitForFunction(y=>SaltosArcade.snapshot().y<y-5,moved.y,{timeout:1500});
    await tap('#saltos-pause');
    await phase('paused');
    const paused=await snapshot();
    await scan('pausa',['#saltos-start','#saltos-back']);
    assert.deepEqual(await snapshot(),paused,'La pausa debe congelar la partida');
    await tap('#saltos-start');
    await phase('playing');
    stage='suma';
    await f.waitForFunction(()=>!!SaltosArcade.snapshot().question);
    const {a,b,answers}=(await snapshot()).question;
    assert(a>=1&&a<=12&&b>=1&&b<=12);
    assert.equal(answers.length,3);
    assert.equal(new Set(answers).size,3);
    assert(answers.includes(a+b));
    const choices=f.locator('[data-saltos-answer]');
    assert.equal(await choices.count(),3);
    await scan('juego y suma',[...play,'#saltos-canvas','[data-saltos-answer]']);
    stage='respuesta y marcador';
    const before=await snapshot();
    await choices.nth(answers.indexOf(a+b)).tap();
    await f.waitForFunction(n=>SaltosArcade.snapshot().correct===n+1,before.correct);
    assert((await snapshot()).score>before.score);
    await f.waitForFunction(()=>SchoolSala.personalPoints()>0);
    assert.equal(scores.length,1,'Una sola solicitud por acierto');
    assert.equal(scores[0].key,'play:pacman-sum','Premio compartido de suma de la maquinita');
    assert(scores[0].eventId);
    if(cabinet)assert(await page.locator('#reloj').isVisible());
    await tap('#saltos-back');
    await f.locator('#arcade-dialog[open]').waitFor();
    assert(!await f.locator('#saltos-dialog').isVisible());
    const record=await f.evaluate(()=>JSON.parse(localStorage.getItem(
      'insurgentes-profile:'+'b'.repeat(64)+':insurgentes-mario1-v1')));
    assert(record.best>0&&record.level===1,'Récord de Mario guardado en el perfil del alumno');

    stage='Pac-Man y regreso';
    await tap('#arcade-pacman');
    await tap('#pacman-start');
    await f.waitForFunction(()=>PacmanArcade.snapshot()?.phase==='playing');
    await tap('#pacman-close');
    await f.locator('#arcade-dialog[open]').waitFor();
    await tap('#arcade-exit');
    assert.equal(await f.locator('dialog[open]').count(),0);
    assert(await f.locator('#map-button').isVisible());

    if(cabinet){
      stage='mando de la maquinita';
      await tap('#map-button');await tap('#map-arcade');
      const pad=await controller(f);
      const selected=()=>f.evaluate(()=>document.activeElement.id);
      await pad.press(15); // Right, then cycle to Mario.
      for(let i=0;i<3&&await selected()!=='arcade-mario';i++)await pad.press(15);
      assert.equal(await selected(),'arcade-mario');
      await pad.press(0);await phase('ready');
      await pad.press(0);await phase('playing');
      const start=await snapshot();
      await pad.hold(15,0); // Run and jump together.
      await f.waitForFunction(s=>{
        const p=SaltosArcade.snapshot();
        return p.x>s.x+3&&p.y<s.y-5;
      },start,{timeout:1500});
      await pad.hold();
      await pad.press(9);await phase('paused');
      await pad.press(9);await phase('playing');
      stage='fin del turno en pleno juego';
      await page.evaluate(()=>expireTurn());
      await page.waitForFunction(()=>document.body.dataset.estado==='listo');
      assert(!await f.evaluate(()=>SchoolSala.authenticated()));
      assert.equal(await f.locator('dialog[open]').count(),0);
      assert.equal(await page.locator('#reloj').textContent(),'03:00');
    }
    assert.deepEqual(errors,[]);
    console.log('OK',cabinet?'maquinita 6B, mando y fin de turno':'celular 3A',sizes.length,
      'tamaños, selector, salto multitáctil, teclado, pausa, suma, marcador, récord y regreso');
  }catch(error){console.error('Etapa:',stage);throw error;}
  finally{await context.close();}
}
(async()=>{
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH});
  try{for(const cabinet of [false,true])await check(browser,cabinet);}
  finally{await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
