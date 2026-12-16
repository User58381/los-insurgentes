// Run with Playwright and Chromium installed. All traffic stays in this test.
'use strict';
const assert = require('node:assert/strict');
const {chromium} = require('playwright');
const {resolve, sep} = require('node:path');
const root = resolve(__dirname,'..');
const mobile = [[320,568],[360,740],[390,844],[980,1800],[480,320],[568,320],[640,360],[844,390],[768,1024],[1024,768],[1366,768]];
const desktop = [[1366,768],[1920,1080],[3840,2160]];
const origin = 'https://escuela.test';
const online = Array.from({length:58}, (_,i) => ({
  playerId:'p'+i, displayName:'Estudiante'+i, group:i%2?'3A':'6B',
  joinedAt:Date.now()+i, room:i%3?'classroom6b':'outside'
}));
const session = {
  ok:true, token:'a'.repeat(64), profileKey:'b'.repeat(64), ...online[0], avatar:'girl',
  characterId:'s6b-01', type:'game', personalPoints:120, totals:{'3A':300,'6B':120},
  online, onlineCount:online.length, players:[]
};
async function run() {
  const browser = await chromium.launch({executablePath:process.env.CHROMIUM_PATH});
  try {
    await check(browser, mobile, true);
    await check(browser, desktop, false);
    console.log('Pantallas verificadas en '+mobile.length+' tamaños táctiles y '+desktop.length+' de escritorio con 58 perfiles ficticios.');
  } finally { await browser.close(); }
}
async function check(browser, sizes, touch) {
  const ctx = await browser.newContext({isMobile:touch,hasTouch:touch,deviceScaleFactor:touch?2:1});
  try {
    const errors = [], logins = [];
    await ctx.addInitScript(()=>{
      window.INSURGENTES_SALA_URL=location.origin+'/api/sala';
      // Capture the actual field of view in map units, independent of display density.
      const draw=CanvasRenderingContext2D.prototype.drawImage;
      CanvasRenderingContext2D.prototype.drawImage=function(image,...args){
        if(this.canvas.id==='world' && image.src?.includes('/assets/mapa.png')){
          const {a,d}=this.getTransform();
          window.mapView={w:Math.round(this.canvas.width/a),h:Math.round(this.canvas.height/d)};
        }
        return draw.call(this,image,...args);
      };
    });
    await ctx.route('**/*', async route=>{
      const request=route.request(), url=new URL(request.url());
      if(url.origin!==origin) return route.abort();
      if(url.pathname==='/api/sala') {
        const message=JSON.parse(request.postData());
        if(message.action==='join')logins.push(message.studentId);
        return route.fulfill({json:session});
      }
      const path=resolve(root,'.'+(url.pathname==='/'?'/index.html':url.pathname));
      if(!path.startsWith(root+sep)) return route.abort();
      return route.fulfill({path});
    });
    const page=await ctx.newPage();
    const press=selector=>touch?page.locator(selector).tap():page.locator(selector).click();
    page.on('pageerror',e=>errors.push(e.message));
    await page.goto(origin);
    await page.waitForFunction(()=>window.SchoolSala && !document.querySelector('#start-button').disabled);
    async function scan(phase, selectors, separate=[]) {
      for(const [width,height] of sizes) {
        await page.setViewportSize({width,height});
        const issues=await page.evaluate(async ({selectors,separate})=>{
          await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));
          const box=s=>document.querySelector(s)?.getBoundingClientRect();
          const issues=[];
          for(const s of selectors) {
            const r=box(s);
            if(!r?.width || !r.height || r.left < -1 || r.top < -1 || r.right>innerWidth+1 || r.bottom>innerHeight+1) issues.push(s+' fuera de pantalla');
          }
          for(const [a,b] of separate) {
            const x=box(a),y=box(b);
            if(x && y && x.left<y.right && x.right>y.left && x.top<y.bottom && x.bottom>y.top) issues.push(a+' cubre '+b);
          }
          if(selectors.includes('#world')){
            const {w,h}=window.mapView || {};
            const tall=innerHeight>=1.65*innerWidth;
            if(!(w>=200 && w<=(tall?400:1000) && h>=240)) issues.push('vista del mapa '+w+' × '+h);
            const minArrow=tall?Math.max(40,innerWidth*.08):40;
            const minAction=tall?Math.max(64,innerWidth*.14):64;
            for(const button of document.querySelectorAll('#touch-controls button')){
              const r=button.getBoundingClientRect();
              const minSize=button.id==='action-button'?minAction:minArrow;
              if(Math.min(r.width,r.height)+.1<minSize) issues.push(button.getAttribute('aria-label')+' demasiado pequeño');
              const hit=document.elementFromPoint(r.left+r.width/2,r.top+r.height/2);
              if(!button.contains(hit)) issues.push(button.getAttribute('aria-label')+' no recibe pulsaciones');
            }
          }
          const modal=document.querySelector('dialog[open]');
          if(modal){
            // The map also holds a long, vertically scrollable list of activities.
            const isMap=modal.id==='map-dialog';
            if(modal.scrollWidth>modal.clientWidth+1 || (!isMap && modal.scrollHeight>modal.clientHeight+1)) issues.push(modal.id+' recortado');
            if(isMap && box('#overview-image').width<200) issues.push('plano demasiado pequeño');
          }
          return issues;
        },{selectors,separate});
        assert.deepEqual(issues,[],phase+' '+width+'×'+height+' '+issues.join(', '));
      }
    }
    assert(!await page.locator('#title-music').isVisible());
    assert.equal(await page.locator('#start-screen [data-open-school-editor]').count(),0);
    await scan('Inicio',['#start-button','#guest-start','#title-controls-settings'],[['#start-button','#guest-start']]);
    await press('#start-button');
    const remember=page.locator('[data-sala=remember]');
    await remember.waitFor({state:'visible'});
    assert(!await remember.isChecked());
    await scan('ID',['[data-sala=id]','[data-sala=join]','[data-sala=remember]']);
    await remember.check();
    await page.locator('[data-sala=id]').fill('ID00000001');
    await press('[data-sala=join]');
    await page.waitForFunction(()=>SchoolSala.authenticated());
    if(await page.locator('#welcome-dialog').isVisible()){
      await scan('Bienvenida',['#director-name','#director-message','#welcome-continue','#welcome-uniform']);
      await press('#welcome-uniform');
      await page.waitForFunction(()=>document.querySelector('#uniform-poster-sixth').naturalWidth>0);
      assert(await page.locator('#uniform-poster').isHidden());
      assert(await page.locator('#uniform-poster-sixth').isVisible());
      for(const [width,height] of sizes){
        await page.setViewportSize({width,height});
        assert(await page.locator('#uniform-dialog').evaluate(el=>el.clientWidth+1>=el.scrollWidth));
      }
      await press('#uniform-return');
      await press('#welcome-continue');
    }
    await require('./juego-libre.cjs')(page.mainFrame());
    await page.waitForFunction(()=>!document.querySelector('#start-screen').offsetWidth && !document.querySelector('#sala-sidebar').hidden);
    await scan('Patio',['#world','#player-name','#objective','#stars','#points','#sala-sidebar','#sala-hud-button','#map-button','#sound-button','#dpad','#action-button'],
      [['#player-name','#map-button'],['#points','#map-button'],['#objective','#sala-sidebar'],['#objective','#location-tag'],
       ['#objective','#weather-badge'],['#sala-sidebar','#dpad'],['#sala-sidebar','#location-tag'],['#dpad','#action-button'],
       ['#interaction','#dpad'],['#interaction','#action-button'],['#interaction','#weather-badge'],
       ['#interaction','#objective'],['#sala-sidebar','#interaction'],['#points','#objective'],['#weather-badge','#location-tag']]);
    await press('#map-button');
    await scan('Mapa',['#map-dialog','#close-map','#map-title']);
    await press('#close-map');
    await press('#sala-hud-button');
    await scan('Sala',['[data-sala=close]','[data-sala=greet]','[data-sala=leave]','[data-sala=roster]']);
    assert.equal(await page.locator('[data-sala=roster] li').count(),58);
    await press('[data-sala=leave]');
    await page.locator('#change-id').waitFor({state:'visible'});
    await page.reload();
    await page.waitForFunction(()=>document.querySelector('#start-button').innerText==='USAR EL MISMO ID');
    assert.equal(logins.length,1);
    await scan('Acceso recordado',['#start-button','#guest-start','#change-id','#forget-id','#title-controls-settings'],
      [['#start-button','#change-id'],['#start-button','.adventure-title'],['#change-id','#forget-id']]);
    await press('#change-id');
    assert.equal(await page.locator('[data-sala=id]').inputValue(),'');
    assert(!await remember.isChecked());
    await press('[data-sala=close]');
    await press('#start-button');
    await page.waitForFunction(()=>SchoolSala.authenticated());
    assert.deepEqual(logins,['ID00000001','ID00000001']);
    await require('./juego-libre.cjs')(page.mainFrame());
    await press('#sala-hud-button');
    await press('[data-sala=leave]');
    await press('#forget-id');
    await page.locator('#change-id').waitFor({state:'hidden'});
    assert.equal(await page.locator('#start-button').innerText(),'ENTRAR CON MI ID');
    assert.equal(logins.length,2);
    assert.deepEqual(errors,[]);
  } finally { await ctx.close(); }
}
run().catch(e=>{ console.error(e); process.exitCode=1; });
