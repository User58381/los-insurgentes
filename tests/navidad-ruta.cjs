'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const G=require('../engine'),D=require('../direccion'),R=require('../navidad-ruta');
const {questions,track}=require('../navidad-retos');
const {normalize,openRecord}=require('../navidad');
const {clips,words}=require('../navidad-clips');
const read=f=>fs.readFileSync(path.resolve(__dirname,'..',f),'utf8');
const nav=R.create(G,D);

test('La brújula busca la menor estrella pendiente en cualquier partida anterior',()=>{
  assert.deepEqual(track,Array.from({length:12},(_,i)=>i));
  for(let stars=0;stars<=4095;stars++){
    const next=R.next(stars);
    assert.equal(next,track.findIndex(i=>(stars&(1<<i))===0));
    if(next===-1)assert.equal(R.goal('outside',{x:0,y:0},next,G).kind,'gold');
  }
});

function travel(scene,x,y,id){
  const actor={x,y};
  const open=(x,y)=>D.has(scene)?D.canStand(scene,x,y):G.canStand(scene,x,y);
  const dest=R.goal(scene,actor,id,G);
  assert.ok(open(x,y)&&open(dest.x,dest.y),'Extremos accesibles en '+scene+' '+dest.title);
  for(let n=0;n<510;n++){
    if(R.goal(scene,actor,id,G).near)return actor;
    const aim=nav.aim(scene,actor,dest);
    const angle=Math.round(Math.atan2(aim.y-actor.y,aim.x-actor.x)*4/Math.PI)*Math.PI/4;
    for(let step=0;step<3;step++){
      const x=actor.x+2*Math.cos(angle),y=actor.y+2*Math.sin(angle);
      if(open(x,actor.y))actor.x=x;
      if(open(actor.x,y))actor.y=y;
    }
  }
  assert.fail('Ruta sin salida en '+scene+' hacia '+dest.title);
}
test('La cruceta llega a las doce estrellas desde la entrada respetando las colisiones del patio',()=>{
  assert.equal(R.goal('outside',{x:1034,y:1174},0,G).kind,'gate');
  let p={x:1104,y:1033};
  for(const i of track)p=travel('outside',p.x,p.y,i);
});
test('La ruta del portón y las salidas interiores lleva al umbral correcto',()=>{
  for(const [scene,x,y] of [['outside',156,1175],['classroom',156,340],['classroom6b',1000,241],['direccion',478,618],['juntas',647,642]]){
    const p=travel(scene,x,y,0);
    assert.equal(R.goal(scene,p,0,G).kind,scene==='outside'?'gate':'exit');
  }
});

test('Las voces duran un intervalo positivo y apuntan a bancos locales del manifiesto',()=>{
  const {assets}=JSON.parse(read('version.json')),last=new Map();
  for(const [key,[bank,start,end]] of Object.entries(clips)){
    const file=bank==='patio'?'assets/audio/voz-memorama.mp3':'assets/navidad/voz/'+bank+'.mp3';
    assert.ok(assets[file],key+' → '+file);
    assert.ok(end>start&&start>=(last.get(bank)||0),key);
    last.set(bank,end);
  }
  assert.equal(last.size,16);
  assert.equal(Object.keys(clips).length,220);
  const cuts=JSON.parse(read('memoramas-ui.js').match(/const cuts=(\[[\s\S]+?\]);/)[1]);
  for(let i=0;i<25;i++)assert.deepEqual(cuts[i],clips['patio'+i].slice(1));
  assert.doesNotMatch(read('navidad-voz.js'),/https?:|speechSynthesis|localStorage/i);
});
test('El mapa, el progreso, las preguntas, las opciones y las tarjetas de ambos grados tienen audio',()=>{
  const has=k=>assert.ok(clips[k],k+' requiere audio');
  const spoken=w=>{assert.ok(Object.hasOwn(words,w),String(w));has(words[w]);};
  for(const key of ['salvar','brujula','cerca','entrada','salida','destino','menu','lleno','regreso','premio','repite','mem','rompe','eco','rojo','azul','ambar','verde','luz','ecoayuda','par','noPar','objeto','siguiente'])has(key);
  for(let n=1;n<=12;n++){has('s'+n);has('ruta'+n);}
  for(const g of [3,6])for(const task of questions(g)){
    const key=g+'_'+task.id;
    if(task.reading)has('cuento'+g);
    if(task.items)task.items.forEach(({right,others},i)=>{
      has('q'+key+'_'+i);has('h'+key+'_'+i);
      [right,...others].forEach(spoken);
    });
    if(task.pairs)task.pairs.flat().forEach(spoken);
    if(task.tokens)task.tokens.forEach(spoken);
    if(task.sets)task.sets.flat().forEach(spoken);
    if(['word','sort','observe','find'].includes(task.type))has('t'+key);
    if(['word','sort','observe'].includes(task.type))has('y'+key);
  }
});
test('Voz, película, recompensa y progreso son preferencias independientes de cada perfil',()=>{
  const data=new Map(),storage={getItem:k=>data.get(k),setItem:(k,v)=>data.set(k,v)};
  const pref=k=>openRecord(storage,k.repeat(64));
  pref('a').set({guide:false,stars:1,filmStarted:true});
  pref('b').set({stars:4095});
  assert.equal(pref('a').data.guide,false);
  assert.equal(pref('b').data.guide,true);
  assert.equal(pref('b').data.gold,true);
  assert.equal(pref('a').data.gold,false);
  assert.equal(normalize({gold:true,stars:4094}).gold,false);
  assert.equal(pref('b').data.filmStarted,false);
});
