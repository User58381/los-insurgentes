'use strict';
// CHROMIUM_PATH=/path/to/chromium node tools/verificar-minijuegos.cjs
// Both entrances run against the local build with a synthetic pupil and no network.
const assert = require('node:assert/strict');
const {resolve,sep} = require('node:path');
const {chromium} = require('playwright');
const origin='https://escuela.test', root=resolve(__dirname,'..');
const sizes=[[345,584],[320,480],[280,400],[412,278],[390,844],[568,320],[640,320],[844,390],[1366,768]];

async function enter(page,cabinet) {
  const player={playerId:'local',displayName:'Estudiante',group:'3A',avatar:'boy',room:'outside'};
  const session={...player,ok:true,token:'a'.repeat(64),profileKey:'b'.repeat(64),type:'game',
    personalPoints:0,online:[player],players:[],totals:{'3A':0,'6B':0}};
  await page.addInitScript(()=>{window.INSURGENTES_SALA_URL=location.origin+'/api/sala';});
  await page.route('**/*',route=>{
    const u=new URL(route.request().url());
    if(u.origin!==origin)return route.abort();
    if(u.pathname==='/api/sala')return route.fulfill({json:session});
    const path=resolve(root,'.'+(u.pathname==='/'?'/index.html':u.pathname));
    return path.startsWith(root+sep)?route.fulfill({path}):route.abort();
  });
  await page.goto(origin+(cabinet?'/maquinita.html':'/'));
  if(cabinet) {
    await page.waitForFunction(()=>document.body.dataset.estado==='listo');
    await page.keyboard.type('ID00000001');
    await page.keyboard.press('Enter');
    await page.waitForFunction(()=>document.body.dataset.estado==='jugando');
    // Resizing the test viewport requires leaving native scanner fullscreen.
    await page.evaluate(async()=>{if(document.fullscreenElement)await document.exitFullscreen();});
    return require('./juego-libre.cjs')(await (await page.locator('#juego').elementHandle()).contentFrame());
  }
  await page.locator('#start-button').tap();
  await page.locator('[data-sala=id]').fill('ID00000001');
  await page.locator('[data-sala=join]').tap();
  await page.locator('#welcome-continue').tap();
  return require('./juego-libre.cjs')(page.mainFrame());
}

// Check actual hit targets before Playwright can scroll a clipped control into view.
async function inspect(frame,selectors) {
  return frame.evaluate(async selectors=>{
    await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
    const errors=[];
    for(const selector of selectors) {
      const el=document.querySelector(selector);
      if(!el){errors.push(selector+' ausente');continue;}
      const r=el.getBoundingClientRect();
      if(!el.checkVisibility({checkOpacity:true,checkVisibilityCSS:true}) || !r.width || !r.height || r.top<-.5 || r.left<-.5 || r.bottom>innerHeight+.5 || r.right>innerWidth+.5)
        errors.push(selector+' fuera de pantalla');
      const hits=[[.5,.5],[.5,.12],[.5,.88],[.12,.5],[.88,.5]];
      if(hits.some(([x,y])=>!el.contains(document.elementFromPoint(r.left+x*r.width,r.top+y*r.height))))
        errors.push(selector+' tapado o recortado');
      if(el instanceof HTMLCanvasElement){
        const ratio=el.width/el.height,fit=getComputedStyle(el).objectFit;
        if(fit!=='contain' && Math.abs(r.width/r.height-ratio)>.015)errors.push('laberinto deformado');
        if(Math.min(r.width,r.height*ratio)<145)errors.push('laberinto demasiado pequeño');
      }
    }
    return errors;
  },selectors);
}

async function check(browser,cabinet) {
  const context=await browser.newContext({viewport:{width:390,height:844},isMobile:true,
    hasTouch:true,deviceScaleFactor:2,serviceWorkers:'block',locale:'es-MX'});
  try{
    const page=await context.newPage(),errors=[];
    page.setDefaultTimeout(16000);
    page.on('pageerror',e=>errors.push(e.message));
    const f=await enter(page,cabinet);
    const tap=selector=>f.locator(selector).tap();
    const phase=stage=>f.waitForFunction(stage=>PacmanArcade.snapshot()?.phase===stage,stage);
    await f.evaluate(()=>PacmanArcade.open({playerName:'Estudiante',group:'3.º A'}));
    async function scan(stage,selectors){
      for(const [width,height] of sizes){
        await page.setViewportSize({width,height});
        for(const issue of await inspect(f,selectors))errors.push(stage+' '+width+'×'+height+' '+issue);
      }
      assert(!errors.length,errors.join('\n'));
    }
    const start='#pacman-start',close='#pacman-close',pause='#pacman-pause';
    await scan('Inicio',[start,'#pacman-range',close]);
    await page.setViewportSize({width:345,height:584});
    // A large reading size may scroll the explanation, never the main action.
    await f.evaluate(()=>{document.documentElement.style.fontSize='200%';});
    assert.deepEqual(await inspect(f,[start,'#pacman-range',close]),[]);
    const guide=f.locator('#pacman-guide');
    assert(await guide.evaluate(el=>el.scrollHeight>el.clientHeight && el.clientHeight>=52));
    await f.locator('#pacman-range').selectOption('49');
    await tap(start);
    await phase('playing');
    await f.evaluate(()=>{document.documentElement.style.removeProperty('font-size');});
    const dirs=['up','left','right','down'].map(d=>'[data-pac-direction='+d+']');
    await tap(dirs[2]);
    await f.waitForFunction(()=>PacmanArcade.snapshot().player.x>10);
    await scan('Juego',['#pacman-canvas',pause,close,...dirs]);
    await tap(pause);
    await phase('paused');
    await scan('Pausa',[start,close]);
    await page.setViewportSize({width:568,height:320});
    await tap(start);
    await phase('playing');
    await tap(close);
    assert(!await f.locator('#pacman-dialog').isVisible());
    assert.deepEqual(errors,[]);
    console.log('OK',cabinet?'maquinita':'celular',sizes.length,'tamaños, jugar, mover, pausar, continuar y salir');
  }finally{await context.close();}
}
(async()=>{
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH});
  try{
    for(const cabinet of [false,true]){
      try{await check(browser,cabinet);}
      catch(err){console.error(cabinet?'maquinita':'celular',err);process.exitCode=1;}
    }
  }
  finally{await browser.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
