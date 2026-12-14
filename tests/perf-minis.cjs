'use strict';
const assert=require('node:assert/strict');
const {test}=require('node:test');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const maze=require('../pacman-engine.js');

// Exercise the same draw calls on a board with and without the wall layer.
// In particular, a cached ordinary pellet must disappear the instant it is eaten.
function surface(){
  const pixels=new Uint32Array(maze.COLS*maze.TILE*maze.ROWS*maze.TILE);
  const context={
    pixels,rects:0,save(){},restore(){},
    fillRect(x,y,w,h){
      this.rects++;
      const color=parseInt(this.fillStyle.slice(1),16);
      for(let j=y;j<y+h;j++){
        const p=j*maze.COLS*maze.TILE;
        pixels.fill(color,p+Math.max(x,0),p+Math.min(x+w,maze.COLS*maze.TILE));
      }
    },
    drawImage(source){pixels.set(source.getContext('2d').pixels);}
  };
  return context;
}
test('laberinto: el fondo se reutiliza y conserva bolitas, destellos, reinicios y restauración del contexto',()=>{
  const state=maze.createState({random:()=>.25}),cached=surface(),reference=surface(),layer=surface();
  let restored;
  cached.canvas={ownerDocument:{createElement(){return {
    getContext:()=>layer,addEventListener(type,callback){if(type==='contextrestored')restored=callback;}
  };}}};
  function compare(){
    cached.rects=0;
    maze.draw(state,reference);maze.draw(state,cached);
    assert.deepEqual(cached.pixels,reference.pixels);
  }
  compare();const initial=layer.rects;
  state.time=.4;compare();
  assert.ok(initial>0);assert.equal(layer.rects,initial);
  assert.ok(cached.rects<200,'los personajes se pintan por tramos de píxeles');
  maze.start(state);compare();
  const before=state.foodEaten;
  for(let i=0;i<20;i++)maze.tick(state,.1);
  assert.ok(state.foodEaten>before);
  compare();
  state.phase='levelclear';state.time=.2;compare();
  state.time=.45;compare();
  layer.pixels.fill(0);restored();compare();
  state.phase='gameover';maze.start(state);compare();
});

function arcade(){
  const nodes=new Map();
  let draws=0;
  function element(id){
    if(!nodes.has(id))nodes.set(id,{
      getContext(){return {};},classList:{toggle(){}},style:{setProperty(){}},
      addEventListener(){},setAttribute(){},querySelector:element,querySelectorAll(){return [];},showModal(){this.open=true;},
      close(){this.open=false;},focus(){}
    });
    return nodes.get(id);
  }
  const sandbox={
    addEventListener(){},PacmanGame:{...maze,draw(){draws++;}},
    SchoolKeyboard:{focus(){},clear(){}},matchMedia:()=>({matches:false}),
    document:{getElementById:element}
  };
  sandbox.window=sandbox;
  vm.runInNewContext(fs.readFileSync(path.join(__dirname,'..','pacman-ui.js'),'utf8'),sandbox);
  return {ui:sandbox.PacmanArcade,element,frames:()=>draws};
}

test('laberinto: espera y pausa no redibujan, al reanudar avanza y al cambiar de jugador se renueva el marcador',()=>{
  const {ui,element,frames}=arcade();
  ui.open();const intro=frames();
  for(let i=0;i<60;i++)ui.tick(1/60);
  assert.equal(frames(),intro);
  ui.confirm();
  for(let i=0;i<120;i++)ui.tick(1/60);
  assert.ok(ui.snapshot().score>0);
  assert.equal(element('pacman-score').textContent,String(ui.snapshot().score));
  ui.togglePause();
  const paused=frames();
  for(let i=0;i<60;i++)ui.tick(1/60);
  assert.equal(frames(),paused);
  ui.togglePause();ui.tick(1/60);
  assert.ok(frames()>paused);
  ui.close();ui.open();assert.equal(element('pacman-score').textContent,'0');ui.close();
});
