'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {readFileSync}=require('node:fs'),path=require('node:path');
test('las mismas reglas de ajedrez y cartas rigen en navegador y en la sala',()=>{
  const read=f=>readFileSync(path.resolve(__dirname,'../servidor/test',f),'utf8').replaceAll('\r','');
  const core=read('../src/mesas.mjs'),chess=read('../../ajedrez.js'),cards=read('../../cartas.js');
  assert.ok(core.includes(chess.slice(chess.indexOf('  const files='),chess.indexOf('  const value={p:'))));
  assert.ok(core.includes(cards.slice(cards.indexOf('  const COLORS='),cards.lastIndexOf('});'))));
});

const D=require('../cartas.js'),T=require('../recreo-retos.js');
function random(seed=1728){
  return ()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
}
test('las sumas ofrecen 3 opciones distintas, con llevadas, variación y aritmética exacta en centavos',()=>{
  const rng=random(),prompts=new Set();
  for(const sixth of [true,false])for(let round=0;round<500;round++){
    const q=T.additions(sixth,rng);assert.equal(q.length,2);
    q.forEach(({text,answer,options,hint},i)=>{
      const decimal=sixth&&i===1;
      assert.equal(text.includes('$'),decimal);
      assert.equal(new Set(options).size,3);
      assert.ok(answer>=0&&answer<3&&hint.length>20);
      const number=v=>Number(v.replace(/[$.]/g,''));
      const args=text.match(/\d+(?:\.\d\d)?/g).map(number);
      assert.equal(args.length,2+i);
      assert.ok(args[0]%10+args[1]%10>=10);
      assert.equal(args.reduce((a,b)=>a+b),number(options[answer]));
      if(decimal)assert.ok(options.every(v=>/^\$\d+\.\d\d$/.test(v)));
      prompts.add(text);
    });
  }
  assert.ok(prompts.size>1750);
});
test('el medidor de cada lanzamiento tiene una ventana alcanzable y se repite en ambos sentidos',()=>{
  for(const slow of [false,true])for(let n=0;n<5;n++){
    let phases=0,was=false;
    for(let t=0;t<5000;t+=10){
      const a=T.aim(n,t,slow);
      assert.ok(a.pos>=0&&a.pos<=1);
      assert.ok(a.target-a.width>0&&a.target+a.width<1);
      assert.equal(a.hit,Math.abs(a.pos-a.target)<=a.width);
      if(a.hit&&!was)phases++;was=a.hit;
    }
    assert.ok(phases>=2);assert.equal(T.aim(n,0,slow).hit,false);
  }
});
test('el pino acepta únicamente ocho adornos y una estrella',()=>{
  for(const code of ['123451231','555555552','111111113'])assert.ok(T.valid(code));
  for(const code of ['1234','000000001','555555554','611111111',{},111111111,null])assert.equal(T.valid(code),false);
});
test('Insurgentes conserva las 50 cartas, el turno y la privacidad de las manos en toda la ronda',()=>{
  const rng=random();let bonus=0,draws=0,wilds=0;
  for(let n=0;n<500;n++){
    const s=D.start(rng);
    assert.ok(![2,8].includes(D.number(s.top)));assert.deepEqual(s.hands.map(h=>h.length),[6,6]);
    while(s.winner===null){
      const seat=s.side,cmd=D.robot(s,rng),options=D.moves(s),snapshot=JSON.stringify(s);
      assert.equal(D.play(s,1-seat,cmd,rng),false);
      if(options.length)assert.equal(D.play(s,seat,{turn:s.turn,card:-1},rng),false);
      assert.equal(JSON.stringify(s),snapshot);
      const played=cmd.card,extra=played>=0&&D.number(played)+D.number(s.top)===10;
      assert.ok(D.play(s,seat,cmd,rng));assert.equal(D.play(s,seat,cmd,rng),false);
      if(s.winner===null)assert.equal(s.side,extra?seat:1-seat);
      if(extra)bonus++;if(played<0)draws++;if(cmd.choice!==undefined){wilds++;assert.equal(s.active,cmd.choice);}
      const cards=[...s.deck,...s.discard,s.top,...s.hands.flat()];
      assert.equal(cards.length,50);assert.equal(new Set(cards).size,50);
      const view=D.publicState(s,seat);
      assert.equal(view.otherCount,s.hands[1-seat].length);assert.equal(view.hands,undefined);assert.equal(view.deck,undefined);
      assert.ok(s.turn<=D.MAX_TURNS);
    }
    assert.ok(s.turn===D.MAX_TURNS||s.passes>=2||s.hands[s.winner].length===0);
  }
  assert.ok(bonus>0&&draws>0&&wilds>0);
});
test('el 2 hace robar dos, el 8 elige color y sumar diez repite, incluida la última carta',()=>{
  const s={top:2,active:0,side:0,turn:0,hands:[[16,11,37],[28,39]],deck:[4,24,6],discard:[],winner:null,passes:0};
  assert.ok(D.play(s,0,{turn:0,card:16}));assert.equal(s.side,0);assert.equal(s.active,1);
  assert.ok(D.play(s,0,{turn:1,card:11}));assert.equal(s.hands[1].length,4);assert.equal(s.side,1);
  assert.equal(D.play(s,1,{turn:2,card:39}),false);
  assert.ok(D.play(s,1,{turn:2,card:-1}));assert.equal(s.hands[1].length,5);
  assert.ok(D.play(s,0,{turn:3,card:37}));assert.equal(s.winner,0);assert.equal(s.hands[0].length,0);
  assert.equal(D.play(s,0,{turn:4,card:-1}),false);
});
test('el comodín solo permite las cinco tintas y una jugada no puede inventar el color',()=>{
  const s={top:2,active:0,side:0,turn:0,hands:[[7,0],[32,22]],deck:[],discard:[],winner:null};
  const initial=JSON.stringify(s);
  for(const choice of [undefined,null,-1,5,'2',NaN,{},3.4]){
    assert.equal(D.play(s,0,{turn:0,card:7,choice}),false);
    assert.equal(JSON.stringify(s),initial);
  }
  assert.equal(D.play(s,0,{turn:0,card:0,choice:3}),false);
  assert.ok(D.play(s,0,{turn:0,card:7,choice:3}));
  assert.deepEqual(D.moves(s).map(o=>o.card),[32]);
});
test('cuando no quedan cartas para robar, dos pases seguidos terminan la partida',()=>{
  const s={top:9,active:0,side:0,turn:0,hands:[[16,15],[24]],deck:[],discard:[],winner:null,passes:0};
  assert.ok(D.play(s,0,{turn:0,card:-1}));assert.equal(s.winner,null);
  assert.ok(D.play(s,1,{turn:1,card:-1}));assert.equal(s.winner,1);
});
test('cada frase tiene una toma por voz con límites ordenados y coincide con las permitidas en el servidor',()=>{
  const read=p=>readFileSync(path.resolve(__dirname,'..',p),'utf8');
  const code=read('recreo.js'),server=read('servidor/src/sala.mjs');
  const speech=JSON.parse(code.split('const phrases=')[1].split(';')[0]);
  const cues=JSON.parse(code.split('const cues=')[1].split(';')[0]);
  assert.equal(Object.keys(speech).length,12);
  for(const kind of ['girl','boy']){
    const bytes=readFileSync(path.resolve(__dirname,'../assets/recreo',kind+'.mp3'));
    assert.ok(bytes.length>80000&&bytes.length<300000);
    assert.deepEqual(Object.keys(cues[kind]),Object.keys(speech));
    let end=0;
    for(const [id,[at,length]] of Object.entries(cues[kind])){
      assert.ok(at>end&&length>.4&&length<3);
      end=at+length;
      assert.ok(server.includes("'"+id+"'"));
    }
    assert.ok(end<20);
  }
});

test('cancelar una apertura antes o después del envío libera la mesa sin volver a crearla',()=>{
  const vm=require('node:vm');
  const school={recess:()=>true,cardTable:()=>true,tableName:()=>'',wake(){}};
  const context={window:{Ajedrez:{reglas:{}},SchoolSala:school,CartasInsurgentes:D},clearTimeout,setTimeout,
    document:{activeElement:null,getElementById(){return null;}}};
  vm.runInNewContext(readFileSync(path.resolve(__dirname,'../recreo-mesas.js'),'utf8'),context);
  const body={contains:()=>false,querySelector:()=>null};
  const room=context.window.RecreoMesas.create({body,style(){},focus(){},icon(){return '';}});
  room.start('ajedrez');room.act('create');room.stop();
  assert.notEqual(room.request()?.op,'create');
  room.start('diez');room.act('create');
  const sent=room.request();assert.equal(sent.op,'create');room.stop();
  assert.equal(room.request().op,'list');
  room.receive({current:{id:'prueba',kind:'diez',phase:'wait'}},sent);
  const leave=room.request();assert.equal(leave.id,'prueba');assert.equal(leave.op,'leave');
  room.receive({current:null},leave);assert.equal(room.atTable(),false);
});
test('al abrir una actividad ya resuelta la interfaz no marca una pregunta nueva como acertada',()=>{
  const context={window:{RecreoRetos:T}};
  require('node:vm').runInNewContext(readFileSync(path.resolve(__dirname,'../recreo.js'),'utf8'),context);
  const ui=context.window.SchoolRecreo;
  const q={station:'fountain',correct:true,index:0};ui.round(q);
  assert.equal(q.round[0].options.length,0);assert.equal(q.round[1].options.length,3);
  assert.doesNotMatch(JSON.stringify(q),/round/);
  const first=q.round[1];q.correct=false;q.index=1;ui.round(q);assert.equal(q.round[1],first);
  assert.equal(ui.phrase('constructor'),'');assert.equal(ui.phrase('jugar'),'¿Jugamos?');
  assert.equal(ui.phrase(['hola']),'');
});
