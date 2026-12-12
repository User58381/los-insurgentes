// Run with Playwright and Chromium installed. All traffic stays in this test.
'use strict';
const assert = require('node:assert/strict');
const {chromium} = require('playwright');
const {resolve, sep} = require('node:path');
const root = resolve(__dirname,'..');
const sizes = [[320,568],[360,740],[390,844],[568,320],[640,360],[844,390],[768,1024],[1024,768],[1366,768]];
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
    const ctx = await browser.newContext({isMobile:true,hasTouch:true});
    const errors = [], logins = [];
    await ctx.addInitScript(()=>{ window.INSURGENTES_SALA_URL=location.origin+'/api/sala'; });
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
          const modal=document.querySelector('dialog[open]');
          if(modal && (modal.scrollWidth>modal.clientWidth+1 || modal.scrollHeight>modal.clientHeight+1)) issues.push(modal.id+' recortado');
          return issues;
        },{selectors,separate});
        assert.deepEqual(issues,[],phase+' '+width+'×'+height+' '+issues.join(', '));
      }
    }
    assert(!await page.locator('#title-music').isVisible());
    assert.equal(await page.locator('#start-screen [data-open-school-editor]').count(),0);
    await scan('Inicio',['#start-button','#title-controls-settings']);
    await page.locator('#start-button').tap();
    const remember=page.locator('[data-sala=remember]');
    await remember.waitFor({state:'visible'});
    assert(!await remember.isChecked());
    await scan('ID',['[data-sala=id]','[data-sala=join]','[data-sala=remember]']);
    await remember.check();
    await page.locator('[data-sala=id]').fill('ID00000001');
    await page.locator('[data-sala=join]').tap();
    await page.waitForFunction(()=>SchoolSala.authenticated());
    if(await page.locator('#welcome-dialog').isVisible()){
      await scan('Bienvenida',['#director-name','#director-message','#welcome-continue','#welcome-uniform']);
      await page.locator('#welcome-uniform').tap();
      await page.waitForFunction(()=>document.querySelector('#uniform-poster-sixth').naturalWidth>0);
      assert(await page.locator('#uniform-poster').isHidden());
      assert(await page.locator('#uniform-poster-sixth').isVisible());
      for(const [width,height] of sizes){
        await page.setViewportSize({width,height});
        assert(await page.locator('#uniform-dialog').evaluate(el=>el.clientWidth+1>=el.scrollWidth));
      }
      await page.locator('#uniform-return').tap();
      await page.locator('#welcome-continue').tap();
    }
    await page.waitForFunction(()=>!document.querySelector('#start-screen').offsetWidth && !document.querySelector('#sala-sidebar').hidden);
    await scan('Patio',['#world','#player-name','#objective','#sala-sidebar','#sala-hud-button','#map-button','#sound-button','#dpad','#action-button'],
      [['#player-name','#map-button'],['#objective','#sala-sidebar'],['#sala-sidebar','#dpad'],['#sala-sidebar','#location-tag'],['#interaction','#dpad'],['#interaction','#action-button']]);
    await page.locator('#sala-hud-button').tap();
    await scan('Sala',['[data-sala=close]','[data-sala=greet]','[data-sala=leave]','[data-sala=roster]']);
    assert.equal(await page.locator('[data-sala=roster] li').count(),58);
    await page.locator('[data-sala=leave]').tap();
    await page.locator('#change-id').waitFor({state:'visible'});
    await page.reload();
    await page.waitForFunction(()=>document.querySelector('#start-button').innerText==='USAR EL MISMO ID');
    assert.equal(logins.length,1);
    await scan('Acceso recordado',['#start-button','#change-id','#forget-id','#title-controls-settings'],
      [['#start-button','#change-id'],['#start-button','.adventure-title'],['#change-id','#forget-id']]);
    await page.locator('#change-id').tap();
    assert.equal(await page.locator('[data-sala=id]').inputValue(),'');
    assert(!await remember.isChecked());
    await page.locator('[data-sala=close]').tap();
    await page.locator('#start-button').tap();
    await page.waitForFunction(()=>SchoolSala.authenticated());
    assert.deepEqual(logins,['ID00000001','ID00000001']);
    await page.locator('#sala-hud-button').tap();
    await page.locator('[data-sala=leave]').tap();
    await page.locator('#forget-id').tap();
    await page.locator('#change-id').waitFor({state:'hidden'});
    assert.equal(await page.locator('#start-button').innerText(),'ENTRAR CON MI ID');
    assert.equal(logins.length,2);
    assert.deepEqual(errors,[]);
    console.log('Pantallas verificadas en '+sizes.length+' tamaños con 58 perfiles ficticios.');
  } finally { await browser.close(); }
}
run().catch(e=>{ console.error(e); process.exitCode=1; });
