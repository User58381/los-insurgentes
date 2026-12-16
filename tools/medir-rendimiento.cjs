'use strict';
// Ejecutar con Playwright y CHROMIUM_PATH. Datos ficticios, sin acceder a la sala real.
// ROOT permite evaluar otra versión del sitio con exactamente el mismo recorrido.
const {chromium}=require('playwright');
const {resolve,sep}=require('node:path');
const root=resolve(process.env.ROOT||resolve(__dirname,'..')),origin='https://escuela.test';
const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms));
async function measure(browser) {
  const page=await browser.newPage({viewport:{width:390,height:844},deviceScaleFactor:3,hasTouch:true,isMobile:true,locale:'es-MX',serviceWorkers:'block'});
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.addInitScript(()=>{
    window.INSURGENTES_SALA_URL=location.origin+'/api/sala';
    localStorage.setItem('insurgentes-sound','no');
    const raf=window.requestAnimationFrame.bind(window);
    let frames,mutations,draws,measurements,previous,handler;
    function reset(){
      frames=[];mutations=0;draws=0;measurements=0;previous=null;handler=[];
    }
    reset();
    window.requestAnimationFrame=fn=>raf(time=>{
      if(fn.name!=='frame')return fn(time);
      const start=performance.now();
      if(previous!==null)frames.push(time-previous);
      previous=time;
      fn(time);handler.push(performance.now()-start);
    });
    const proto=CanvasRenderingContext2D.prototype;
    for(const name of ['drawImage','fillRect','fillText','strokeText','measureText']){
      const method=proto[name];
      proto[name]=function(...args){
        if(this.canvas.id==='world'){if(name==='measureText')measurements++;else draws++;}
        return method.apply(this,args);
      };
    }
    const observer=new MutationObserver(records=>mutations+=records.length);
    observer.observe(document,{subtree:true,attributes:true,childList:true,characterData:true});
    window.sample=async ms=>{
      reset();
      await new Promise(resolve=>setTimeout(resolve,ms));
      const n=handler.length,round=x=>Math.round(100*x)/100;
      if(!frames.length)throw Error('Sin fotogramas');
      const percentile=(a,p)=>round(a.slice().sort((x,y)=>x-y)[Math.floor(a.length*p)]);
      return {frames:n,frameMsP50:percentile(frames,.5),frameMsP95:percentile(frames,.95),
        handlerMsP50:percentile(handler,.5),handlerMsP95:percentile(handler,.95),
        worldDraws:round(draws/n),worldTextMeasures:round(measurements/n),domChanges:round(mutations/n)};
    };
  });
  const player={playerId:'local',displayName:'Demo',group:'3A',avatar:'girl',room:'outside'};
  const peers=Array.from({length:24},(_,i)=>({...player,playerId:'virtual'+i,group:i%2?'3A':'6B',displayName:'Prueba '+i,x:180+i%6*170,y:170+Math.floor(i/6)*290,dir:'down'}));
  const classmates=Array.from({length:31},(_,i)=>['s6b-'+String(i+1).padStart(2,'0'),i%2,'Demo']);
  const session={...player,ok:true,token:'a'.repeat(64),profileKey:'b'.repeat(64),scoring:2,personalPoints:0,online:[player,...peers],players:peers,classmates,totals:{'3A':0,'6B':0}};
  await page.route('**/*',route=>{
    const u=new URL(route.request().url());
    if(u.origin!==origin)return route.abort();
    if(u.pathname==='/api/sala')return route.fulfill({json:{...session,world:{serverTime:Date.now(),ball:{revision:1,kickedAt:0,segments:[{x:605,y:285,t:0,vx:0,vy:0}]}}}});
    const path=resolve(root,'.'+(u.pathname==='/'?'/index.html':u.pathname));
    return path.startsWith(root+sep)?route.fulfill({path}):route.abort();
  });
  const cdp=await page.context().newCDPSession(page);
  const rate=Number(process.env.SLOWDOWN||4);
  await cdp.send('Emulation.setCPUThrottlingRate',{rate});
  await page.goto(origin+'/');
  await page.waitForFunction(()=>window.SchoolSala&&!document.querySelector('#start-button').disabled);
  const samples={rate};
  const sample=ms=>page.evaluate(ms=>window.sample(ms),ms);
  await wait(650);
  samples.title=await sample(1300);
  samples.imageBytes=await page.evaluate(()=>performance.getEntriesByType('resource').filter(r=>/\.(png|webp|jpg|jpeg)$/.test(new URL(r.name).pathname)).reduce((a,b)=>a+b.encodedBodySize,0));
  samples.styles=await page.evaluate(()=>performance.getEntriesByType('resource').filter(r=>new URL(r.name).pathname.endsWith('.css')).length);
  await page.locator('#start-button').tap();
  await page.locator('[data-sala=id]').fill('ID00000001');
  await page.locator('[data-sala=join]').tap();
  await page.locator('#welcome-continue').tap();
  await require('./juego-libre.cjs')(page.mainFrame());
  await wait(1600);
  await page.keyboard.press('Enter');
  await wait(650);
  await page.waitForFunction(()=>SchoolSala.authenticated()&&document.querySelector('#start-screen').hidden&&
    document.querySelectorAll('[data-online-people] li').length===25);
  await page.keyboard.down('ArrowLeft');
  samples.patio=await sample(3500);
  await page.keyboard.up('ArrowLeft');
  await page.evaluate(()=>PacmanArcade.open({playerName:'Demo',group:'3.º A'}));
  await page.locator('#pacman-start').tap();
  await page.waitForFunction(()=>PacmanArcade.snapshot()?.phase==='playing');
  await wait(250);
  samples.arcade=await sample(1850);
  await page.locator('#pacman-close').tap();
  await page.waitForFunction(()=>!PacmanArcade.isOpen());
  await wait(280);
  samples.return=await sample(700);
  if(errors.length)throw Error(errors.join('\n'));
  if(samples.patio.worldDraws<1||samples.return.worldDraws<1)throw Error('El patio no se volvió a dibujar');
  console.log(JSON.stringify(samples,null,2));
}
(async()=>{
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH});
  try{await measure(browser);}finally{await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
