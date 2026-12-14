'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const Game=require('../engine.js'), Missions=require('../missions-engine.js');
const Rhythm=require('../theater-engine.js'), Hide=require('../hide-seek-engine.js');
const Patio=require('../playground-engine.js'), Maze=require('../pacman-engine.js');

// Exercise the same event consumers as the game, without a clock, network or rendering.
function ui(name,repeat=true,guest=false){
  const awards=[];
  const element=()=>({getContext(){},setAttribute(){},querySelector:element,querySelectorAll:()=>[],addEventListener(){},append(){}});
  const sandbox={
    SchoolHideSeek:Hide,SchoolPlayground:Patio,SchoolMissions:Missions,TheaterRhythm:Rhythm,PacmanGame:Maze,
    SchoolGamePoints:{record:key=>awards.push(key)},SchoolSala:{repeatScores:()=>repeat,isGuest:()=>guest},
    matchMedia:()=>({matches:false}),addEventListener(){},Audio:class{addEventListener(){}},
    document:{body:element(),createElement:element,getElementById:element,querySelectorAll:()=>[]}
  };
  sandbox.window=sandbox;
  const file=path.resolve(__dirname,'..',name+'-ui.js');
  const setup=name==='hide-seek'?'options={};world={challenges:{},points:0};session=s;drain()':'state=s;events()';
  const source=fs.readFileSync(file,'utf8').replace(/\}\)\(\);\s*$/,'window.processEvents=s=>{'+setup+'};})();');
  vm.runInNewContext(source,sandbox,{filename:file});
  return {awards,drain:sandbox.processEvents};
}

test('Laberinto cuenta las dos clases de bolita entre niveles y cada suma. Un reinicio limpia el contador',()=>{
  const {drain,awards}=ui('pacman');
  const s=Maze.createState();
  const feed=(type,n=1)=>{for(let i=0;i<n;i++)s.events.push({type});drain(s);};
  Maze.start(s);feed('dot',24);feed('wrong');feed('level');assert.equal(awards.length,0);
  feed('power');feed('correct',2);feed('dot',49);drain(s);
  assert.deepEqual(awards,['play:pacman-dots','play:pacman-sum','play:pacman-sum','play:pacman-dots']);
  s.phase='gameover';Maze.start(s);feed('dot');assert.equal(awards.length,4);
  feed('dot',24);assert.equal(awards.length,5);
});

test('Teatro registra cada diez notas y un solo bono por canción, incluso al repetirla',()=>{
  const {drain,awards}=ui('theater',true,true);
  const state=Rhythm.createState({beats:Array.from({length:20},(_,i)=>3+i),duration:24},{mode:'hard'});
  for(const [hits,threshold] of [[9,null],[10,50],[15,75],[18,90],[20,90],[20,90]]){
    const previous=awards.length;
    Rhythm.start(state);
    for(const note of state.notes.slice(0,hits))Rhythm.hit(state,note.lane,note.time);
    drain(state);
    assert.equal(awards.length-previous,Math.floor(hits/10));
    Rhythm.finish(state);drain(state);drain(state);
    const expected=Array(Math.floor(hits/10)).fill('play:theater-notes');
    if(threshold)expected.push('play:theater-'+threshold);
    assert.deepEqual(awards.slice(previous),expected);
  }
});

test('Las misiones premian la respuesta correcta, sin duplicar zonas repintadas y sin sumar errores',()=>{
  const {drain,awards}=ui('missions');
  for(const id of ['ingles','uniforme','puntualidad']){
    const s=Missions.createState(id,Game);
    Missions.action(s);
    const answer=s.cards[0].answer;
    Missions.answer(s,answer===0?1:0);Missions.answer(s,answer);Missions.answer(s,answer);
    drain(s);drain(s);
  }
  for(let round=0;round<2;round++){
    const s=Missions.createState('dibujo',Game);Missions.action(s);
    for(const region of s.regions.slice(0,2)){
      Missions.setCursor(s,...region.label);
      for(const color of [region.key-1,region.key%6,region.key-1]){
        Missions.color(s,color);Missions.action(s);drain(s);
      }
    }
  }
  assert.deepEqual(awards,['play:step:ingles','play:step:uniforme','play:step:puntualidad',...Array(4).fill('play:step:dibujo')]);
});

test('Los siete retos del patio premian aciertos, y escondidas cada hallazgo',()=>{
  const patio=ui('playground');
  for(const id of Object.keys(Patio.TASKS)){
    const s=Patio.createState(id);Patio.action(s);
    s.events.push({type:'try'},{type:'success'},{type:'complete',won:false});
    patio.drain(s);patio.drain(s);
  }
  assert.deepEqual(patio.awards,Object.keys(Patio.TASKS).map(id=>'play:step:'+id));
  const hidden=ui('hide-seek'),s=Hide.create(Game,'oliver',()=>.33);
  Hide.start(s);for(let i=0;i<60;i++)Hide.tick(s,.1);
  Hide.search(s,{x:0,y:0},Game);
  for(const spot of s.spots)Hide.search(s,spot,Game);
  hidden.drain(s);hidden.drain(s);
  assert.deepEqual(hidden.awards,Array(5).fill('play:step:romina'));
});

test('La sala anterior conserva sus premios únicos y la ruleta anterior recibe un solo bono',()=>{
  const maze=ui('pacman',false),s=Maze.createState();
  s.correct=3;s.events=[...Array(25).fill({type:'dot'}),{type:'correct'}];
  maze.drain(s);assert.deepEqual(maze.awards,['pacman:3']);
  for(const guest of [false,true]){
    const song=ui('theater',false,guest);
    const state=Rhythm.createState({beats:[4,5,6],duration:10});
    Rhythm.start(state);
    for(const note of state.notes)Rhythm.hit(state,note.lane,note.time);
    Rhythm.finish(state);song.drain(state);
    assert.deepEqual(song.awards,guest?['theater:90']:['theater:50','theater:75','theater:90']);
  }
});
