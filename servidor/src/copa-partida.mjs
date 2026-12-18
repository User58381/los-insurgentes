// Reglas puras de una Copa. Una instancia por sala en el servidor y una
// instancia local solo para ensayos sin premio. Sin acceso al DOM o a SQLite.
export const LIMIT=12;
export const GAMES=['race','floor','roller'];
export const TITLES=['La carrera de la corona','¡Piso o plop!','El rodillo desatado'];
export const HINTS=['¡Elige la respuesta, salta los obstáculos y toca la corona!','¡Busca el resultado y quédate encima!','¡Salta y resuelve para frenar el rodillo!'];
export const INTRO=3000,INTERMISSION=3000,FINAL=4000;
const plans={
  normal:{race:85000,floor:[7000,6500,6000,5500,5000,4500],roller:56000},
  flash:{race:60000,floor:[7000,6000,5000,4500],roller:40000},
  short:{race:48000,floor:[7000,6000],roller:16000},
  practice:{race:132000,floor:[11000,10500,10000,9500,9000,8500],roller:64000},
  drill:{race:62000,floor:[10000],roller:16000}
};
export const stages=game=>game==='cup'?[0,1,2]:[GAMES.indexOf(game)];
export function stageTime(stage,format){
  const a=plans[format];
  return stage===0?a.race:stage===1?a.floor.reduce((sum,ms)=>sum+ms+1500,0):a.roller;
}
export function duration(game,format){
  const rounds=stages(game);
  return rounds.reduce((n,k)=>n+INTRO+stageTime(k,format),0)+(rounds.length-1)*INTERMISSION+FINAL;
}
export function canFit(game,format,left){
  return duration(game,format)+4500<=left;
}
export function cycleAt(stage,format,index){
  const list=plans[format].floor;
  return stage===1?{count:list.length,length:list[index]}:{count:plans[format].roller/8000,length:8000};
}
export function standing(rows){
  const ranked=rows.filter(row=>!row.left).sort((a,b)=>b.total-a.total||b.precision-a.precision);
  for(const row of rows)row.place=0;
  ranked.forEach((row,i)=>{
    const prev=ranked[i-1];
    row.place=prev&&prev.total===row.total&&prev.precision===row.precision?prev.place:i+1;
  });
  return ranked;
}
// Todos los parámetros públicos de una sesión se copian al arrancar la ronda.
// La semilla y las respuestas ajenas nunca forman parte del estado de red.
export function createRules(M,A){
  const {GATES,FINISH,STEP,TAU,clamp,site,center}=M;
  const {hash,random,question,floorBoard}=A;
  function newGame({seed,game='cup',format='normal',mixed=false,profiles,settings=A.TEACHING}){
    const rows=profiles.map((profile,slot)=>({
      ...profile,slot,cpu:!!profile.cpu,connected:true,left:false,points:0,total:0,
      precision:0,place:0,history:[],last:null,mastered:'',miss:'',input:{x:0,f:0,jump:false}
    }));
    const match={seed,game,format,mixed,rows,settings,stages:stages(game),round:0,elapsed:0,
      practice:['practice','drill'].includes(format),phase:'intro',t:0};
    begin(match);
    return match;
  }
  function begin(m){
    m.stage=m.stages[m.round];m.phase='intro';m.t=0;
    m.limit=stageTime(m.stage,m.format);m.ring=M.roller();m.angle=m.ring.angle;
    m.index=0;m.cycles=0;m.locked=false;m.since=0;m.factorNote=0;m.announce=0;
    // Los invitados CPU no bajan el nivel de una sala de puro sexto.
    m.floorGroup=m.rows.some(r=>!r.left&&!r.cpu&&r.group==='3A')?'3A':'6B';
    m.board=m.stage===1?floorBoard(m.seed,0,m.settings,m.floorGroup,m.mixed):null;
    m.end=m.stage===0?m.limit:cycleAt(m.stage,m.format,0).length;
    for(const r of m.rows){
      r.p=m.stage===0?M.racePlayer(r.slot):M.arenaPlayer(r.slot,m.rows.length,m.stage===2);
      r.input={x:0,f:0,jump:false};r.feedback=null;r.review=null;r.actions=0;r.answers=0;r.last=null;
      r.brain={};ask(m,r,0);
    }
  }
  function ask(m,r,index){
    const group=m.stage===1&&r.cpu?m.floorGroup:r.group;
    r.q=question({seed:m.seed,slot:r.slot,stage:m.stage,index,group,mixed:m.mixed,
      plans:m.settings,board:m.board,repeat:r.miss});
    r.q.index=index;r.miss='';r.brain={};
  }
  function feedback(m,r,good){
    const q=r.q;
    r.feedback={time:m.t,right:good,solution:q.solution,hint:q.hint,index:q.index};
    if(good)r.mastered=q.solution;
    else r.miss=q.kind;
  }
  function bot(m,r){
    const {p,slot,q}=r,t=m.t,b=r.brain;
    if(p.out||p.finish||p.fx||p.door)return idle;
    if(b.stamp!==p.tries){
      b.stamp=p.tries;
      const dice=random(hash(m.seed,slot,m.stage,q.index,p.tries));
      b.lag=dice(140,620);b.speed=dice(78,99)/100;
      b.brave=dice(1,100)>18;b.decides=m.end-dice(1430,2530);
      b.err=dice(1,100)<=(m.stage===1?26:22);
      b.aim=b.err?(q.answer+dice(1,2))%3:q.answer;
      b.pause=dice(1,100)<40?dice(150,550):0;
      b.offset=dice(-46,46)/100;
      b.roll=null;
      if(m.stage===1){
        const want=String(m.board.value);
        const positions=q.options.map((v,k)=>({k,d:Math.hypot(site(k)[0]-p.x,site(k)[1]-p.z)}))
          .filter(e=>(q.options[e.k]===want)!==b.err).sort((a,b)=>a.d-b.d);
        b.goal=positions[dice(0,1)]?.k??positions[0].k;
        b.look=(slot*7+q.index*3+dice(0,2))%16;
      }
    }
    if(m.stage===0){
      const s=-p.z,target=GATES[p.gate]??FINISH,left=target-s;
      const free=left>13?Math.sin(s*.172+slot*2.39996)*3.97+b.offset:0;
      const h=M.challenges[p.gate],dist=h?h.s-s:Infinity;
      const runup=h&&dist<5.8&&dist>(h.kind==='bridge'?-2.1:-1.68);
      const goal=p.gate===5?0:runup?h.kind==='pad'?center(M.lane(p.x)):p.x:
        left>13?free:center(b.aim)+b.offset;
      if(t<b.lag||(p.gate<5&&left>7&&left<8.2&&b.pause>0)){b.pause-=STEP;return idle;}
      const dx=goal-p.x,d=Math.abs(dx);
      let jump=false;
      for(let i=0;i<M.pencils.length;i++)if(M.pencils[i]-s>1.2&&M.pencils[i]-s<2.2&&b.brave)jump=true;
      if(runup&&h.kind!=='pad'&&dist<=(h.kind==='bridge'?1.56:2.39)&&dist>.64)jump=true;
      if(p.gate===5&&left<2.5&&d<1.7)jump=true;
      const f=runup?1:left<2.9&&d>1.05?.09:b.speed;
      return {x:clamp(dx*.93,-.95,.95),f,jump:p.on&&jump};
    }
    if(m.stage===1){
      if(m.locked||t<m.since+b.lag)return idle;
      const [x,z]=site(t>b.decides?b.goal:b.look),dx=x-p.x+b.offset,dz=p.z-z+b.offset;
      return {x:clamp(dx*2,-1,1),f:clamp(dz*2,-1,1),jump:false};
    }
    const turn=Math.ceil((m.angle-p.theta)/TAU),dist=p.theta+turn*TAU-m.angle;
    if(turn!==b.roll){
      b.roll=turn;
      const roll=random(hash(m.seed,slot,turn,923));
      b.able=roll(1,100)>8+Math.min(18,t/3800);
      b.window=roll(27,49)/100;
    }
    const jump=p.on&&b.able&&dist/M.BASE/M.factorAt(m.ring,t)<=b.window;
    return {x:0,f:0,jump,pick:t>m.since+1800+b.lag*4?b.aim:-1,choice:m.index};
  }
  const idle={x:0,f:0,jump:false};
  const present=r=>!r.left&&r.connected;
  const alive=r=>present(r)&&!r.p.out;
  function settle(m){
    const n=m.stage,scheduled=n===0?5:m.cycles;
    const players=m.rows.filter(present);
    const ranks=players.map(r=>{
      const {p}=r;
      const status=n===0?(p.finish?1000000-p.finish:Math.round(100*Math.min(p.maxS,GATES[p.gate]??FINISH))):p.out||m.t+1;
      return {r,status,score:0};
    });
    const allOut=n!==0&&players.every(r=>r.p.out);
    ranks.sort((a,b)=>b.status-a.status||(allOut?b.r.p.correct-a.r.p.correct:0));
    ranks.forEach(({r,status},i)=>{
      const {p}=r,prev=ranks[i-1];
      const rank=prev&&prev.status===status&&(!allOut||p.correct===prev.r.p.correct)?prev.r.last.rank:i+1;
      const hasWorked=n===0?p.maxS>6&&p.effort>=25:
        n===1?r.actions>=6:!!p.jumps||!!r.answers;
      const legit=!r.left&&hasWorked;
      const active=legit&&(n===0?!!p.finish:n===1?p.tries>0:r.answers>0&&p.jumps>0);
      const precision=scheduled&&legit?Math.round(60*p.correct/scheduled):0;
      let performance=0;
      if(legit&&n===0)performance=p.finish?40-Math.floor(14*(rank-1)/Math.max(1,ranks.length-1)):
        Math.floor(25*clamp(p.maxS/FINISH,0,1));
      if(legit&&n!==0)performance=rank===1?40:Math.round(30*clamp(status/Math.max(1,m.t),0,1)+9*(1-(rank-1)/Math.max(1,ranks.length-1)));
      const win=legit&&rank===1&&(n!==0||!!p.finish);
      const points=m.practice||r.cpu||!legit?0:p.correct*2+(active?3:0);
      r.points+=points;
      r.last={stage:n,rank,win,precision,performance,points,correct:p.correct,opportunities:scheduled,
        time:p.finish||p.out||m.t,finished:n===0?!!p.finish:!p.out,active};
      r.history.push(r.last);r.total+=precision+performance;r.precision+=precision;
    });
    standing(m.rows.filter(present));
    m.phase=m.round===m.stages.length-1?'done':'result';
    m.period=m.t;m.t=0;
    if(m.phase==='done'&&m.game==='cup'&&!m.practice){
      for(const r of players)if(!r.cpu&&r.place===1&&r.history.some(v=>v.active))r.points+=5;
    }
  }
  function advance(m){
    if(m.phase==='done')return;
    m.elapsed+=STEP;m.t+=STEP;
    if(m.phase==='intro'){
      if(m.t>=INTRO){m.phase='play';m.t=0;}
      return;
    }
    if(m.phase==='result'){
      if(m.t>=INTERMISSION){m.round++;begin(m);}
      return;
    }
    const {t,stage,rows,practice}=m;
    const from=m.angle;
    if(stage===2)m.angle=M.angleAt(m.ring,t);
    let activeCount=0,survivors=0,humans=0,finished=0;
    for(const r of rows){
      if(!present(r))continue;
      activeCount++;if(!r.cpu)humans++;
      const {p}=r,u=r.cpu?bot(m,r):r.input;
      if(stage===0){
        const g=p.gate;
        M.stepRace(p,u,t,r.q);
        if(p.event?.at===t&&['right','wrong','help'].includes(p.event.type)){
          feedback(m,r,p.event.type==='right');
          if(p.gate>g&&p.gate<5)ask(m,r,p.gate);
          else if(p.gate===g)r.brain={};
        }
        if(p.finish)finished++;
      }else if(stage===1){
        const x=p.x,z=p.z;
        M.stepFloor(p,u,t,m.locked);
        if(p.x!==x||p.z!==z)r.actions++;
      }else{
        M.stepRoller(p,u,t,from,m.angle,m.index,practice);
      }
      if(!r.cpu){u.jump=false;u.pick=-1;}
      if(!p.out)survivors++;
    }
    let end=t>=m.limit;
    if(stage===0&&activeCount&&finished===activeCount)end=true;
    if(stage===1&&t>=m.end){
      if(!m.locked){
        m.locked=true;m.cycles++;m.end+=1500;
        for(const r of rows)if(alive(r)){
          M.lockFloor(r.p,m.board,t,practice);feedback(m,r,r.p.event.type==='right');
        }
      }else if(!end){
        if(!practice&&((activeCount>1&&survivors===1)||!survivors))end=true;
        else{
          m.locked=false;m.since=t;m.index++;
          m.end+=cycleAt(1,m.format,m.index).length;
          m.board=floorBoard(m.seed,m.index,m.settings,m.floorGroup,m.mixed);
          for(const r of rows)ask(m,r,m.index);
        }
      }
    }
    if(stage===2){
      if(t>=m.end){
        for(const r of rows){
          if(alive(r)){
            if(r.p.pick!==-1)r.answers++;
            feedback(m,r,r.p.pick===r.q.answer);
          }else if(present(r)&&!r.cpu){
            // La tribuna resuelve de forma privada, sin alterar la ronda.
            r.review={time:t,index:m.index,solution:r.q.solution,value:r.q.options[r.q.answer]};
          }
        }
        const {errors,right}=M.resolveRoller(rows,t,m.index,present);
        m.cycles++;m.index++;m.since=t;m.end+=8000;
        m.ring=M.accelerate(m.ring,t,errors,right);
        m.factorNote=m.ring.to>m.ring.from+.001?1:m.ring.to<m.ring.from-.001?-1:0;
        m.announce=t;
        if(!end)for(const r of rows)ask(m,r,m.index);
      }
      if(!practice&&(!survivors||activeCount>1&&survivors===1&&t>=8000))end=true;
    }
    if(end&&humans)settle(m);
  }
  function skip(m){
    const people=m.rows.filter(r=>!r.cpu&&!r.left);
    if(m.phase!=='play'||people.length!==1||!present(people[0]))return false;
    const p=people[0].p;
    if(m.stage?!p.out:!p.finish)return false;
    // Se simula el mismo desenlace y las mismas oportunidades que si el
    // jugador hubiera esperado. El botón nunca modifica su desempeño.
    const before=m.elapsed,max=Math.ceil(Math.max(0,m.limit-m.t)/STEP)+1;
    for(let i=0;i<max&&m.phase==='play';i++)advance(m);
    m.elapsed=before;
    return m.phase!=='play';
  }
  return {newGame,advance,skip};
}

/** @type {ReadonlyArray<[string,string,number]>} */
export const CATALOG=Object.freeze([
  ['stars','Lentes de estrella',30],['rocket','Mochilita de cohete',50],
  ['frog','Capucha de ranita',80],['owl','Búho Tiza',120],
  ['penguin','Pingüino Copito',150],['axolotl','Ajolote de nube',200],
  ['dragon','Dragón de papel',250],['noel','Traje Nochebuena',0]
]);
