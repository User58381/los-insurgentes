import {test} from 'node:test';
import assert from 'node:assert/strict';
import * as M from '../src/copa-motor.mjs';

const press=(x=0,f=0,jump=false)=>({x,f,jump});
const agility=p=>{
  const h=M.challenges[p.gate];
  if(!h||h.kind==='pad')return false;
  const d=h.s+p.z;
  return d>1&&d<(h.kind==='bridge'?1.64:2.34);
};
const cross=(p,t,answer)=>M.stepRace(p,press(0,1),t,{answer});
test('Puerta individual y rescate de 1.50 s sin arrastrar al compañero',()=>{
  const a=M.racePlayer(),b=M.racePlayer();
  for(const p of [a,b]){p.z=-(28-M.DOOR_FACE-.01);p.vz=-5;p.cp=22;}
  cross(a,1000,0);cross(b,1000,1);
  assert.equal(a.event.type,'wrong');assert.equal(b.door.pick,1);
  assert.equal(b.gate,0);
  for(let t=1020;t<=1000+M.OPEN_MS+M.CROSS_MS;t+=M.STEP)cross(b,t,1);
  assert.equal(b.event.type,'right');
  assert.equal(b.gate,1);assert.equal(b.correct,1);
  for(let t=1020;t<=2500;t+=20)cross(a,t,0);
  assert.equal(a.fx,null);assert.equal(a.z,-22);assert.equal(a.gate,0);assert.ok(a.shield>2500);
  for(let t=2520;t<7800&&a.gate===0;t+=20)cross(a,t,0);
  assert.equal(a.gate,1);assert.equal(a.tries,3);assert.equal(a.correct,0);
  assert.equal(a.event.type,'help');assert.equal(M.lane(a.x),0);
});

import {TEACHING,teaching,question,floorBoard} from '../src/copa-mates.mjs';
function checkQuestion(q,board,group){
  const {a,b,unit,value,answer,options,kind}=q;
  const res={sum:a+b,missing:b,decimal:a+b,minus:a-b,times:a*b,divide:a/b}[kind];
  assert.equal(res,value);
  assert.ok([a,b,value].every(n=>Number.isInteger(n)&&n>=0));
  assert.ok(value<=unit*TEACHING[group].range);
  assert.equal(options[answer],String(res/unit));
  assert.ok(options.every(n=>Number(n)>=0));
  assert.equal(new Set(options.map(Number)).size,board?4:3);
  assert.equal(options.filter(n=>n===options[answer]).length,board?4:1);
  if(board){
    assert.deepEqual(options.map(Number),board.cells);
    assert.equal(value/unit,board.value);
    for(const off of [0,2,8,10]){
      assert.equal(new Set([0,1,4,5].map(j=>board.cells[j+off])).size,4);
    }
  }
}
test('8,000 operaciones por grado, distribución de carriles y piso común con y sin decimales',()=>{
  const seen=new Set(),dist=[0,0,0];
  for(let seed=1;seed<=4000;seed++){
    const index=seed%6,board=floorBoard(seed,index);
    for(const group of ['3A','6B']){
      const opts={seed,slot:seed%12,stage:seed%2?0:2,index,group,mixed:seed%3!==0};
      const q=question(opts);seen.add(q.kind);dist[q.answer]++;
      checkQuestion(q,null,group);
      if(!opts.mixed)assert.ok(['sum','minus'].includes(q.kind));
      if(group==='3A'&&!index)assert.ok(q.value<=20&&q.kind==='sum');
      checkQuestion(question({...opts,board,stage:1}),board,group);
    }
  }
  assert.equal(seen.size,6);
  assert.ok(dist.every(n=>Math.abs(n-8000/3)<220));
});
test('Nivel inicial configurable, cambios no permitidos se ignoran',()=>{
  const a=teaching('3A',{range:1000,decimal:true,divide:true,carry:false});
  assert.equal(a.range,20);assert.equal(a.decimal,false);assert.equal(a.divide,false);
  const plans={'3A':a,'6B':teaching('6B',{range:99,carry:false})};
  for(let seed=1;seed<1500;seed++){
    const index=seed%6;
    for(const group of ['3A','6B']){
      const q=question({seed,index,slot:0,stage:0,group,plans});
      assert.ok(q.kind==='minus'?q.a%10>=q.b%10:q.a%10+q.b%10<10);
    }
  }
});

test('Bordes de casilla, primer plop en el aire, burbuja, eliminación y práctica',()=>{
  assert.equal(M.cell(-.00001,0),9);assert.equal(M.cell(0,0),10);
  assert.equal(M.cell(6,6),15);assert.equal(M.cell(-6,-6),0);
  const p=M.arenaPlayer(0,12,false),board={cells:Array(16).fill(0),value:1};
  for(let t=20;t<=380;t+=20)M.stepFloor(p,press(0,0,t===20),t,false);
  assert.ok(p.y>1);
  M.lockFloor(p,board,380);
  assert.equal(p.hits,1);assert.equal(p.out,0);
  for(let t=400;t<=1880;t+=20)M.stepFloor(p,press(1,0),t,true);
  M.stepFloor(p,press(),1900,false);assert.ok(p.on&&p.fall===0);
  M.lockFloor(p,board,6500);assert.equal(p.out,6500);
  board.value=0;M.lockFloor(p,board,9000);assert.equal(p.correct,0);
  const newbie=M.arenaPlayer(1,3,false);
  board.value=1;M.lockFloor(newbie,board,5000,true);M.lockFloor(newbie,board,10500,true);
  assert.equal(newbie.out,0);
});
test('Barrido continuo a 3 s/vuelta y salto al acelerar, fase independiente de FPS',()=>{
  let r=M.roller();
  for(const [e,a,w] of [[0,0,1],[1,0,1.08],[5,5,1.3],[10,0,1.8],[0,10,.85]])assert.ok(Math.abs(M.rollerFactor(e,a)-w)<1e-8);
  const phi=M.angleAt(r,8000);
  r=M.accelerate(r,8000,10,0);
  assert.equal(M.angleAt(r,8000),phi);assert.equal(M.factorAt(r,8000),1);
  assert.equal(M.factorAt(r,9700),1.8);
  assert.ok(Math.abs(M.angleAt(r,12700)-M.angleAt(r,9700)-M.TAU)<1e-9);
  const u=M.accelerate(r,16000,0,10);
  assert.equal(M.factorAt(u,17700),.85);
  assert.equal(M.angleAt(u,16000),M.angleAt(r,16000));
  assert.ok(M.sweep(6,6.8,0,0,0));assert.ok(!M.sweep(6,6.8,0,1,1));
  let slow=phi;
  for(let t=8250;t<=16000;t+=250)slow+=M.angleAt(r,t)-M.angleAt(r,t-250);
  assert.ok(Math.abs(slow-M.angleAt(r,16000))<1e-9);
  const p=M.arenaPlayer(0,1,true),other=M.arenaPlayer(0,1,true);
  other.theta=p.theta=M.angleAt(r,8820);
  for(let t=8020;t<=9400;t+=20)for(const who of [p,other])
    M.stepRoller(who,press(0,0,t===8420&&who===p),t,M.angleAt(r,t-20),M.angleAt(r,t),1);
  assert.equal(p.out,0);assert.ok(other.out>0);
});
test('Cuenta al humano inactivo, excluye CPU, desconectados y eliminados, respeta la última opción',()=>{
  const people=Array.from({length:5},(_,id)=>({p:M.arenaPlayer(id,5,true),cpu:id===1,id,q:{answer:2}}));
  const p=people[0].p;
  for(const pick of [0,2])M.stepRoller(p,{...press(),choice:3,pick},200,0,.2,3);
  people[2].p.out=910;
  assert.deepEqual(M.resolveRoller(people,8000,3,m=>m.id!==3),{errors:1,right:1});
  assert.equal(p.correct,1);assert.equal(p.pick,-1);
  assert.deepEqual(M.resolveRoller(people,16000,4,m=>m.cpu),{errors:0,right:0});
});

import {createRules,standing,duration,stageTime} from '../src/copa-partida.mjs';
import * as A from '../src/copa-mates.mjs';
test('Las cinco decisiones, vuelo y retorno, regla con huecos, atajos y salto final',()=>{
  for(let gate=0;gate<5;gate++)for(let correct=0;correct<3;correct++)for(let pick=0;pick<3;pick++){
    const s=M.GATES[gate],p=M.racePlayer();
    Object.assign(p,{x:M.center(pick),z:-s+.014+(M.isDoor(gate)?M.DOOR_FACE:0),vz:-4,gate,cp:s-6});
    cross(p,2000,correct);
    if(M.isDoor(gate)&&pick===correct){
      assert.equal(p.gate,gate);
      assert.equal(p.door.pick,pick);
      for(let t=2020;t<=2000+M.OPEN_MS+M.CROSS_MS;t+=M.STEP)cross(p,t,correct);
    }
    assert.equal(p.correct,Number(pick===correct));
    assert.equal(p.gate,gate+Number(pick===correct||gate===2));
    if(pick!==correct)assert.equal(p.fx.mode,gate===2?'disc':'wrong');
    else if(gate===3)assert.equal(p.fx.mode,'spring');
    else assert.equal(p.fx,null);
    for(let t=2020;t<=4900&&p.fx;t+=20)cross(p,t,correct);
    assert.equal(p.fx,null);
    if(pick!==correct&&gate!==2)assert.equal(p.z,-s+6);
  }
  assert.equal(M.raceFloor(2.2,-59),-Infinity);assert.equal(M.raceFloor(0,-59),0);
  const p=M.racePlayer();Object.assign(p,{x:7,z:-27.98,y:1,on:false,vz:-5});
  for(let i=1;i<=160;i++)cross(p,20*i,2);
  assert.equal(p.gate,0);assert.ok(p.on);assert.ok(p.y>=0);
  Object.assign(p,M.racePlayer(),{z:-M.FINISH,x:0,gate:5,cp:145});
  cross(p,5000,0);assert.equal(p.finish,0);
  for(let t=5020;t<5380;t+=20)M.stepRace(p,press(0,1,t===5020),t,null);
  assert.ok(p.finish&&p.finish>5000);
});
test('Tolerancia después del borde y memoria de salto antes de tocar el suelo',()=>{
  const a=M.runner(),b=M.runner();
  for(let i=0;i<5;i++)M.move(a,0,1,false,()=>-Infinity);
  assert.equal(M.move(a,0,1,true,()=>-Infinity),true);
  assert.equal(M.move(a,0,1,true,()=>-Infinity),false);
  Object.assign(b,{on:false,coyote:0,y:.24,vy:-2});
  let jumps=0;
  for(let i=0;i<12;i++)jumps+=Number(M.move(b,0,0,i===0,()=>0));
  assert.equal(jumps,1);
});
test('Orden de Copa por suma y precisión, empates, supervivencia simultánea y partida individual',()=>{
  const ranked=standing([{total:200,precision:140},{total:211,precision:100},{total:200,precision:141},
    {total:200,precision:141},{total:300,precision:180,left:true}]);
  assert.deepEqual(ranked.map(r=>r.place),[1,2,2,4]);
  const rules=createRules(M,A);
  const profiles=[{group:'3A'},{group:'6B'}],m=rules.newGame({seed:23,profiles,game:'floor'});
  for(let i=0;i<2;i++)Object.assign(m.rows[i],{actions:100});
  for(const r of m.rows){r.p.hits=1;[r.p.x,r.p.z]=M.site(m.board.cells.findIndex(n=>n!==m.board.value));}
  while(m.phase!=='done')rules.advance(m);
  assert.equal(m.cycles,1);assert.deepEqual(m.rows.map(r=>r.last.rank),[1,1]);
  assert.deepEqual(m.rows.map(r=>r.last.precision),[0,0]);
  const single=rules.newGame({seed:5,profiles:profiles.slice(0,1),game:'roller',format:'short'});
  while(single.phase!=='done')rules.advance(single);
  assert.equal(single.cycles,0);assert.equal(single.rows[0].points,0);assert.equal(single.rows[0].last.precision,0);
});
test('Copa completa contra CPU con reingreso, sin premios de práctica y límites de lectura',()=>{
  const rules=createRules(M,A);
  assert.equal(stageTime(1,'flash'),28500);assert.equal(duration('cup','flash'),147500);
  for(let seed=1;seed<=12;seed++){
    const m=rules.newGame({seed,format:'flash',profiles:Array.from({length:12},(_,slot)=>({group:slot%2?'3A':'6B',cpu:slot!==0}))});
    const me=m.rows[0];
    let stamp=0,count=0;
    while(m.phase!=='done'&&m.elapsed<duration('cup','flash')){
      if(m.stage===0&&m.phase==='play'){
        const {p,q}=me,delta=(p.gate===5?0:M.center(q.answer))-p.x;
        const hop=agility(p)||M.pencils.some(n=>n+p.z<2.3&&n+p.z>1)||M.FINISH+p.z<2.65;
        me.input=press(M.clamp(delta,-1,1),1,p.on&&hop);
        if(p.gate>count){
          assert.ok(m.t-stamp>=4000&&m.t-stamp<=6000);
          stamp=m.t;count=p.gate;
        }
      }
      rules.advance(m);
    }
    assert.equal(count,5);assert.equal(me.history.length,3);assert.ok(me.history[0].finished);
    assert.equal(me.history[0].precision,60);
    assert.ok(m.rows.slice(1).every(r=>r.history[0].finished&&r.points===0));
    assert.ok(m.elapsed+4000<=150000);
  }
  const m=rules.newGame({seed:1,game:'floor',format:'drill',profiles:[{group:'3A'}]});
  while(m.phase!=='done'){
    const [x,z]=M.site(m.board.cells.indexOf(m.board.value)),me=m.rows[0];
    me.input=press(M.clamp(x-me.p.x,-1,1),M.clamp(me.p.z-z,-1,1));rules.advance(m);
  }
  assert.equal(m.rows[0].points,0);
});


test('Ver resultado en tres momentos conserva supervivencia, precisión, podio y premios',()=>{
  const rules=createRules(M,A);
  const profiles=Array.from({length:12},(_,i)=>({group:i%2?'3A':'6B',cpu:i!==0}));
  const result=m=>m.rows.map(r=>[r.points,r.total,r.place,r.last]);
  for(const game of ['roller','floor','race']){
    const m=rules.newGame({seed:127,profiles,game});
    for(let k=0;k<16000&&!(m.rows[0].p.out||m.rows[0].p.finish);k++){
      const {p,q}=m.rows[0];
      if(!m.stage){
        const x=(p.gate===5?0:M.center(q.answer))-p.x;
        m.rows[0].input=press(M.clamp(x,-1,1),1,p.on&&(agility(p)||M.FINISH+p.z<2.53));
      }else if(m.stage===1)m.rows[0].input=press(m.t<820?1:0,0);
      else if(m.t===380)m.rows[0].input=press(0,0,true);
      rules.advance(m);
    }
    const a=structuredClone(m),before=a.elapsed;
    assert.equal(rules.skip(a),true);
    assert.equal(a.elapsed,before);assert.equal(a.phase,'done');
    for(let i=0;i<80&&m.phase!=='done';i++)rules.advance(m);
    const b=structuredClone(m);
    if(b.phase!=='done')assert.equal(rules.skip(b),true);
    while(m.phase!=='done')rules.advance(m);
    assert.deepEqual(result(a),result(m));assert.deepEqual(result(b),result(m));
  }
});


test('Cruce de discos con borde real, impulso y salida sin caer en la junta',()=>{
  assert.equal(M.raceFloor(2.14,-89.96),-Infinity);
  assert.equal(M.raceFloor(0,-89.96),0);
  for(const option of [0,1,2])for(const delta of [-2.1,0,2.1]){
    const p={...M.racePlayer(),x:M.center(option)+delta,z:-85.999,gate:2};
    cross(p,4000,option);
    for(let t=4020;t<5700;t+=20){
      M.stepRace(p,press(-1,1),t,{answer:option});
      assert.ok(!p.fx&&p.on);
      if(-p.z>=94)break;
    }
    assert.ok(-p.z>=94);
    assert.equal(p.gate,3);
  }
});

test('Un poste, la orilla o un salto no eligen una puerta por el alumno',()=>{
  for(const gate of [0,4]){
    const face=M.GATES[gate]-M.DOOR_FACE;
    for(const x of [-6.54,-2.25,-2.2,-2.15,2.15,2.2,2.25,6.54]){
      const p={...M.racePlayer(),gate,x,z:-face+.05,vz:-5.45,cp:face-4};
      for(let t=20;t<4000;t+=20){
        M.stepRace(p,press(0,1,t%900===20),t,{answer:M.lane(x)});
        assert.ok(-p.z<=face+1e-8);
        assert.equal(p.gate,gate);assert.equal(p.tries,0);
        assert.ok(!p.door&&!p.fx);
      }
      assert.equal(M.atPost(p),true);
      // Al apartarse de lado para elegir número, todavía puede cambiar de idea.
      for(let t=4000;t<=4500;t+=20)M.stepRace(p,press(-Math.sign(x),0),t,{answer:1});
      assert.equal(p.tries,0);
    }
    for(let pick=0;pick<3;pick++){
      const p={...M.racePlayer(),gate,x:M.center(pick),z:-face+.07,vz:-5.45,cp:face-4};
      M.stepRace(p,press(0,1,true),20,{answer:(pick+1)%3});
      assert.equal(p.fx.mode,'wrong');assert.equal(p.event.pick,pick);
      for(let t=40;t<=1520;t+=20){
        M.stepRace(p,press(1,1,true),t,{answer:(pick+1)%3});
        assert.ok(-p.z<=face+1e-8);assert.equal(p.gate,gate);
      }
      assert.equal(p.fx,null);assert.equal(p.correct,0);
    }
  }
});

test('La hoja abre antes del paso, el carril queda fijado y no se puede retroceder por la puerta',()=>{
  for(const gate of [0,4])for(const pick of [0,1,2])for(const jump of [true,false]){
    const line=M.GATES[gate],face=line-M.DOOR_FACE;
    const p={...M.racePlayer(),gate,x:M.center(pick)+1.14,z:-face+.03,vz:-5,cp:line-6};
    M.stepRace(p,press(0,1,jump),20,{answer:pick});
    assert.equal(p.door.pick,pick);
    for(let t=40;t<2400&&p.gate===gate;t+=20){
      M.stepRace(p,press(-1,-1,true),t,{answer:pick});
      assert.equal(M.doorway(p.x),pick);
      if(t<=20+M.OPEN_MS||!p.on)assert.equal(-p.z,face);
      if(-p.z>face)assert.ok(p.on);
    }
    assert.equal(p.gate,gate+1);assert.equal(p.correct,1);assert.equal(p.door,null);
    assert.equal(p.route,pick);assert.equal(p.tries,1);
    for(let t=2400;t<3300;t+=20)M.stepRace(p,press(0,-1),t,{answer:pick});
    assert.ok(-p.z>=line+M.DOOR_EXIT-1e-8);assert.equal(p.tries,1);
  }
});

test('Sin veredicto se espera frente a la puerta. La ayuda recorre la distancia de extremo a extremo',()=>{
  for(const gate of [0,4])for(const pick of [0,2]){
    const line=M.GATES[gate],face=line-M.DOOR_FACE,x=M.center(2-pick);
    const p={...M.racePlayer(),gate,x,z:-face+.05,vz:-5.45,cp:line-6};
    for(let t=20;t<600;t+=20)M.stepRace(p,press(0,1),t,null);
    assert.equal(-p.z,face);assert.equal(p.tries,0);assert.equal(p.gate,gate);
    Object.assign(p,{assist:true,mistakes:2,tries:2});
    for(let t=600;t<4600&&p.gate===gate;t+=20){
      const prev=p.x;
      M.stepRace(p,press(Math.sign(x),1),t,{answer:pick});
      assert.ok(Math.abs(p.x-prev)<.151);
      if(M.doorway(p.x)!==pick)assert.ok(-p.z<=face);
      if(p.door)assert.equal(p.door.pick,pick);
    }
    assert.equal(p.gate,gate+1);assert.equal(p.correct,0);assert.equal(p.tries,3);
    assert.equal(p.event.type,'help');assert.equal(p.event.pick,pick);assert.equal(p.route,pick);
  }
});

test('Los doce ven el mismo paso correcto con opciones privadas. El próximo no se determina por el grado',()=>{
  const slots=new Set(),ops=new Set();
  for(let seed=0;seed<150;seed++)for(let index=0;index<5;index++){
    const safe=A.raceLane(seed,index);slots.add(safe);
    for(let slot=0;slot<12;slot++){
      const q=question({seed,index,slot,stage:0,group:slot%2?'6B':'3A',mixed:!!(seed%2)});
      assert.equal(q.answer,safe);assert.equal(Number(q.options[safe]),q.value/q.unit);ops.add(q.text);
    }
    if(index>=2&&safe===A.raceLane(seed,index-1))assert.notEqual(safe,A.raceLane(seed,index-2));
  }
  assert.equal(slots.size,3);assert.ok(ops.size>150);
});

test('En normal 3.º hasta 20 y 6.º hasta 99, también con rangos antiguos. Solo sumas y restas sencillas',()=>{
  for(const carry of [false,true])for(const group of ['3A','6B']){
    const junior=group==='3A',cap=junior?20:99;
    const plans={'3A':teaching('3A',{range:99,carry}),'6B':teaching('6B',{range:999,carry})};
    const kinds=new Set();
    for(let seed=0;seed<3000;seed++){
      const index=seed%5,stage=seed%3;
      const board=stage===1?floorBoard(seed,index,plans,junior||seed%2?'3A':'6B'):null;
      const q=question({seed,index,stage,group,slot:seed%12,board,plans});
      checkQuestion(q,board,group);kinds.add(q.kind);
      assert.ok(q.a>0&&q.b>0&&q.a<=cap&&q.b<=(junior?10:30));
      assert.ok(q.options.every(n=>Number(n)<=cap&&Number.isInteger(Number(n))));
      assert.match(q.text,/^\d{1,2} [−+] \d{1,2}$/);
      if(junior&&index===0)assert.ok(q.a<=9&&q.b<=9&&q.value<=10);
      if(!carry)assert.ok(q.kind==='minus'?q.a%10>=q.b%10:q.a%10+q.b%10<10);
    }
    assert.deepEqual([...kinds].sort(),['minus','sum']);
    plans[group].subtract=false;
    for(let index=0;index<6;index++)assert.equal(question({plans,group,index,slot:1,stage:2,seed:10}).kind,'sum');
  }
});

test('El grado en el piso lo fijan los alumnos reales y las CPU no lo bajan. Una sola solución compartida',()=>{
  const rules=createRules(M,A);
  for(let seed=0;seed<180;seed++){
    const six=rules.newGame({seed,game:'floor',profiles:[{group:'6B'},{group:'3A',cpu:true}]});
    assert.ok(six.board.value>=18&&six.board.value<=50);
    const both=rules.newGame({seed,game:'floor',profiles:[{group:'6B'},{group:'3A'}]});
    assert.ok(both.board.value<=10);
    for(const m of [six,both])for(const r of m.rows){
      assert.equal(r.q.value,m.board.value);
      assert.deepEqual(r.q.options.map(Number),m.board.cells);
    }
  }
});

const saved=(gate,lane=1)=>{
  const cp=[0,28+M.DOOR_EXIT,64,94,122,144+M.DOOR_EXIT][gate];
  return {...M.racePlayer(),gate,route:lane,correct:gate,tries:gate,cp,maxS:cp,x:M.center(lane),z:-cp};
};
test('Sin saltar se cae en el rodillo, puente, molino y valla. Vuelve al último acierto, incluso con escudo',()=>{
  for(const gate of [1,2,4,5])for(const lane of [0,1,2]){
    const p=saved(gate,lane);
    for(let t=20,n=0;n<2;n++){
      p.shield=1e6;
      while(!p.fx&&t<15000){cross(p,t,1);t+=M.STEP;}
      assert.equal(p.fx?.mode,'void');
      assert.equal(p.event.reason,M.challenges[gate].kind);
      const start=p.fx.t;
      while(p.fx&&t<15000){cross(p,t,1);t+=M.STEP;}
      assert.equal(p.event.at-start,1060);
      assert.equal(p.gate,gate);assert.equal(p.tries,gate);assert.equal(p.correct,gate);
      assert.equal(-p.z,p.cp);assert.equal(p.x,gate===1||gate===5?M.center(lane):0);
      assert.equal(p.on,true);assert.equal(M.raceFloor(p.x,p.z),0);
      assert.equal(p.finish,0);
    }
  }
});
test('Un salto a tiempo libra cada mecanismo en los tres carriles con las mismas colisiones en el cliente',()=>{
  for(const gate of [1,2,4,5])for(const lane of [0,1,2])for(let offset=0;offset<3000;offset+=100){
    const p=saved(gate,lane),local=structuredClone(p);
    const h=M.challenges[gate];
    let jumps=0;
    for(let t=20;t<=3400;t+=M.STEP){
      const hop=p.on&&agility(p);
      if(hop){assert.equal(M.raceCue(p)?.jump,true);jumps++;}
      const u=press(0,1,hop);
      M.stepRace(p,u,t+offset,{answer:lane});M.stepRace(local,u,t+offset,null);
      assert.ok(!p.fx&&!local.fx);
      assert.equal(local.z,p.z);assert.equal(local.y,p.y);
      if(-p.z>h.s+2.1&&p.on)break;
    }
    assert.equal(jumps,1);assert.ok(-p.z>h.s+2.1);assert.ok(p.on);
    assert.equal(p.gate,gate);assert.equal(p.tries,gate);
  }
  assert.ok(M.struck(1.22,.4,M.MILLS,0)!==M.struck(1.22,.4,M.MILLS,720));
});
test('El puente tiene vacío real. Cada trampolín de estrella cruza el segundo hueco sin contestar por ti',()=>{
  for(const x of [-6,-2.2,0,2.2,6]){
    assert.equal(M.raceFloor(x,-71),-Infinity);assert.equal(M.raceFloor(x,-103),-Infinity);
  }
  for(const lane of [0,1,2]){
    const p=saved(3,lane);
    let high=0,launch=0;
    for(let t=20;t<3000;t+=20){
      cross(p,t,0);high=Math.max(high,p.y);
      if(p.fx){assert.equal(p.fx.mode,'pad');launch=p.fx.t;}
      if(launch&&!p.fx){
        assert.equal(-p.z,M.PADS[3]);assert.equal(t-launch,1040);break;
      }
    }
    assert.ok(launch>0&&high>3&&p.on);assert.equal(p.x,M.center(lane));
    assert.equal(p.tries,3);assert.equal(p.gate,3);assert.equal(p.correct,3);
  }
  const gap={...saved(3),x:2.2};
  for(let t=20;t<=3200;t+=20){
    cross(gap,t,1);
    if(gap.event?.type==='return')break;
  }
  assert.equal(gap.event?.type,'return');assert.equal(gap.z,-94);assert.equal(gap.gate,3);
});
test('La pregunta siguiente se conserva tras caer y no se cobra de nuevo el acierto de la puerta',()=>{
  const rules=createRules(M,A);
  const m=rules.newGame({seed:5,game:'race',format:'normal',profiles:[{group:'3A'}]});
  const r=m.rows[0],lane=r.q.answer;
  Object.assign(r.p,{x:M.center(lane),z:-26.87,vz:-4,cp:22});
  let q=null,falls=0;
  for(let i=0;i<640;i++){
    r.input=press(0,1);rules.advance(m);
    if(r.p.gate===1){
      if(!q)q=r.q;
      assert.equal(r.q,q);assert.equal(r.q.index,1);
      assert.equal(r.p.correct,1);assert.equal(r.p.tries,1);
      if(r.p.event?.at===m.t&&r.p.event?.type==='return'&&++falls===2)break;
    }
  }
  assert.equal(falls,2);assert.equal(r.p.gate,1);assert.equal(r.points,0);
});
