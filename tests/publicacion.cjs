'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {execFileSync}=require('node:child_process');
const path=require('node:path');
const fs=require('node:fs');
const root=path.resolve(__dirname,'..');

test('la publicación corresponde a los archivos y todas las dependencias tienen una versión',()=>{
  execFileSync('python3',['preparar_version.py','--check'],{cwd:root});
  const manifest=require('../version.json');
  const bootstrap=fs.readFileSync(path.join(root,'bootstrap.js'),'utf8');
  const scripts=bootstrap.match(/const scripts = \[([^\]]+)\]/)[1].split(',').map(p=>p.trim().slice(1,-1));
  assert.equal(new Set(scripts).size,scripts.length);
  for(const file of [...scripts,'bootstrap.js','sala-online.css']){
    assert(Object.hasOwn(manifest.assets,file),file);
  }
  for(const module of ['cloud-save.js','recordar-id.js']){
    assert(scripts.includes(module) && scripts.indexOf(module)<scripts.indexOf('sala-online.js'));
  }
});

test('cada reto y pregunta de la web cabe en la partida que acepta el servidor',async()=>{
  const game=require('../engine.js'), chars=require('../characters.js'), save=require('../adventure-save.js');
  const cloud=require('../cloud-save.js');
  const {CHALLENGE_IDS,STATIONS,writeProgress}=await import('../servidor/src/progress.mjs');
  assert.deepEqual([...save.TASK_IDS].sort(),[...CHALLENGE_IDS].sort());
  assert.deepEqual(Object.keys(game.QUESTIONS).sort(),[...STATIONS].sort());
  const state=game.createState();
  chars.selectStudent(game,state,{group:'6B',displayName:'Nube',avatar:'boy'});
  state.started=true;
  state.challenges=Object.fromEntries(save.TASK_IDS.map(id=>[id,{won:true,best:10000,wins:1000000}]));
  const rooms=Object.fromEntries(Object.keys(game.WORLD).map(id=>[id,[2000,2000]]));
  const db={prepare:()=>({bind:()=>({first:()=>null,run:()=>{}})})};
  for(const station of STATIONS)for(const index of game.QUESTIONS[station].keys()){
    state.quiz={station,index,correct:true,awarded:true};
    const data=cloud.pack(save.validate(game,chars,save.capture(state)),{});
    const packet={seq:1,data};
    assert.deepEqual(writeProgress(db,{member_hash:'test',player_id:'fake'},packet,rooms,new Set(['up','down','left','right'])),{seq:1,rev:1});
    const message={action:'sync',token:'0'.repeat(64),room:data.scene,x:data.x,y:data.y,dir:data.facing,
      avatar:'girl',compact:1,ballKick:{revision:100000000,dir:'right'},greeting:'hola',save:packet};
    assert(Buffer.byteLength(JSON.stringify(message))<2048);
  }
});
