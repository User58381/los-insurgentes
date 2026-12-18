// Las únicas partidas locales son los ensayos sin premio. En la sala se
// interpola a la compañía y se predice solo el cuerpo del jugador local.
const alias=['Pompón','Trompo','Menta','Gis','Pelusa','Pincel','Cometa','Chispa','Coco','Nube','Sol'];
const kits=['penguin','frog','dragon','owl','rocket','axolotl','stars','','owl','penguin',''];
const stop=()=>({x:0,f:0,jump:false,pick:-1,choice:-1});
const angleDelta=(x,y)=>Math.atan2(Math.sin(y-x),Math.cos(y-x));
function peer(p,i,n){
  const flags=p[5];
  return {x:p[0]/100,y:p[1]/100,z:p[2]/100,dir:p[3]/100,vy:p[4]/100,
    on:!!(flags&1),out:p[10]||0,doorAt:p[11]||0,finish:!!(flags&4),left:!!(flags&8),
    walk:p[6]/100,pace:p[7]/100,spin:p[8]/100,land:p[9]/100,theta:Math.PI*2*i/n};
}
function pose(a,b,u){
  return {...b,x:a.x+(b.x-a.x)*u,y:a.y+(b.y-a.y)*u,z:a.z+(b.z-a.z)*u,
    dir:a.dir+angleDelta(a.dir,b.dir)*u,pace:a.pace+angleDelta(a.pace,b.pace)*u,
    spin:a.spin+angleDelta(a.spin,b.spin)*u};
}
export function createPlay({M,A,Q},link,receive,signal){
  const rules=Q.createRules(M,A);
  let session=null,m=null,s=null,old=null,when=0,before=0,lag=0,clock=0,personal=null;
  let pending=0,urgent=false,seq=0,due=0,gen=0,frameAt=0,acc=0,previous=0,miss=0,action=stop(),edge=0;
  let jumpSent=0,changes=[],sent=-1000,practice=false;
  const active=()=>!!s&&!['done','result'].includes(s.phase);
  function apply(next,stamp,sentAt){
    const t=performance.now();
    if(stamp!==gen)return;
    if(next?.issue){
      if(!['waiting','time','late','invite','already','busy','wait','full'].includes(next.issue))leave(false);
      signal(next.issue,next);return;
    }
    if(!next?.phase)return;
    if(next.seat)session={id:next.id,seat:next.seat};
    if(!session)return;
    if(next.elapsed!=null&&s?.elapsed>next.elapsed)return;
    if(s?.id===next.id&&(next.ack<s.ack||s.phase==='done'||next.phase==='lobby'&&s.phase!=='lobby'))return;
    const same=s&&next.round===s.round&&next.phase===s.phase;
    const latency=Math.min(205,(t-sentAt)/2);
    lag=same?lag*.76+latency*.24:latency;
    if(!same){action=stop();jumpSent=0;urgent=false;personal=null;edge=0;changes=[];}
    const latest={...next,roster:next.roster||s?.roster,q:next.q||s?.q,practice:false};
    if(next.moves)latest.actors=next.moves.map((p,i)=>({...latest.roster[i],
      ...(i===next.slot?next.p:peer(p,i,next.moves.length))}));
    old=same&&s.actors?s:null;before=when;when=t;
    const predicted=next.t+lag+100;
    clock=same&&Math.abs(predicted-clock)<125?Math.max(clock-4,clock+(predicted-clock)*.25):predicted;
    if(next.ack>jumpSent)jumpSent=0;
    if(miss){miss=0;signal('connected');}
    s=latest;receive(s);
  }
  function publish(){
    const me=m.rows[0],p=me.p;
    const roster=m.rows.map(r=>({group:r.group,cpu:r.cpu,girl:r.girl,gold:r.gold,role:r.role,gear:r.gear,alias:r.alias,pet:r.pet}));
    const complete=m.phase==='done'||m.phase==='result';
    s={game:m.game,format:m.format,phase:m.phase,slot:0,round:m.round,t:m.t,stage:m.stage,limit:m.limit,
      locked:m.locked,end:m.end,index:m.index,roster,actors:m.rows.map((r,i)=>({...roster[i],...r.p})),
      practice:true,points:0,p,q:me.q,feedback:me.feedback&&m.t-me.feedback.time<=2000?me.feedback:null,
      ring:m.ring,pulse:m.announce,note:m.factorNote,group:me.group,
      review:me.review,safe:m.locked?m.board?.value:null,help:p.mistakes?me.q.answer:null,
      report:me.last,mastered:me.mastered,results:complete?m.rows.map(r=>({...r.last,total:r.total,place:r.place})):null};
    receive(s);
  }
  function startLocal(cfg,person){
    leave();
    const profiles=[{...person,cpu:false,group:cfg.level},...alias.slice(0,Math.max(1,(cfg.slots||12)-1)).map((name,i)=>({
      cpu:true,alias:name,group:i%2?'3A':'6B',gear:kits[i],gold:false,girl:i%2===0
    }))];
    const seed=crypto.getRandomValues(new Uint32Array(1))[0];
    practice=true;frameAt=performance.now();acc=0;
    m=rules.newGame({...cfg,seed,profiles});publish();
  }
  function leave(notify=true){
    const who=session;
    gen++;session=null;s=m=old=personal=null;action=stop();changes=[];jumpSent=edge=miss=0;
    pending=0;urgent=practice=false;sent=-1000;frameAt=when=due=seq=0;
    link?.cut();
    if(who&&notify)link?.call({...who,op:'leave'}).catch(()=>{});
  }
  async function command(op,cfg={}){
    if(!link)return signal('offline');
    const stamp=gen,date=performance.now();
    try{
      const next=await link.call({op,...session,...cfg});
      if(stamp!==gen){
        if(next?.seat&&['create','join','solo','resume'].includes(op))
          link.call({op:'leave',id:next.id,seat:next.seat}).catch(()=>{});
        return;
      }
      apply(next,stamp,date);
    }catch{if(stamp===gen)signal('offline');}
  }
  function send(time){
    if(!session||!s||s.phase==='done'||time<due)return;
    const fast=urgent&&link.isFast();
    if(pending>=(fast?2:1)||time-sent<(fast?24:58))return;
    const stamp=gen,packet={...action,...session,op:'frame',seq:++seq,round:s.round,qv:s.qv,rev:s.rev};
    if(packet.jump)jumpSent=seq;
    sent=time;pending++;urgent=false;
    due=time+(s.phase==='play'?(link.isFast()?94:148):s.phase==='lobby'?364:144);
    action.jump=false;
    link.call(packet).then(next=>apply(next,stamp,time)).catch(()=>{
      if(stamp!==gen||s?.phase==='done')return;
      if(packet.jump&&performance.now()-time<205)action.jump=true;
      if(!miss)signal('interrupted');
      miss++;due=performance.now()+Math.min(1100,miss*160);
      if(miss>=8){leave(false);signal('offline');}
    }).finally(()=>{if(stamp===gen)pending--;});
  }
  function predicted(time){
    if(!s?.actors||practice||s.phase!=='play')return s;
    clock=Math.min(s.t+340,clock+Math.min(95,Math.max(0,time-previous)));
    const t=Math.max(s.t,clock);
    const p={...s.p};
    const motion=s.p.door?Math.min(t,s.t+Math.max(0,time-when)):t;
    if(s.p.door)p.doorClock=motion;
    const count=Math.min(16,Math.round((motion-s.t)/M.STEP));
    let i=0;
    const epoch=when-lag-100;
    for(let k=1;k<=count;k++){
      const tm=s.t+k*M.STEP,at=epoch+k*M.STEP;
      while(i<changes.length&&changes[i].at<at)i++;
      const u=i?changes[i-1]:action;
      const jump=edge>0&&(action.jump||jumpSent>0&&s.ack<=jumpSent)&&edge<=at&&
        (edge>at-M.STEP||k===1&&s.ack===jumpSent);
      if(p.out||p.finish)break;
      if(s.stage===0)M.stepRace(p,{x:u.x,f:u.f,jump},tm,null);
      if(s.stage===1&&tm<s.end)M.stepFloor(p,{x:u.x,f:u.f,jump},tm,s.locked);
      if(s.stage===2)M.move(p,0,0,jump,()=>0);
    }
    if(personal&&p.on===personal.on&&!p.fx&&!p.out&&!p.finish&&
      (s.stage!==0||!p.door&&p.gate===personal.gate&&!M.atPost(p))){
      const ds=Math.hypot(p.x-personal.x,p.y-personal.y,p.z-personal.z);
      if(ds<1.46){
        const alpha=1-Math.exp(-Math.min(100,time-previous)/33);
        p.x=personal.x+alpha*(p.x-personal.x);p.z=personal.z+alpha*(p.z-personal.z);
        if(p.on)p.y=personal.y+alpha*(p.y-personal.y);
      }
    }
    personal=p;
    const u=old?M.clamp((time-when)/Math.max(38,Math.min(180,when-before)),0,1):1;
    const actors=s.actors.map((a,i)=>{
      if(i===s.slot)return {...a,...p,event:s.p.event};
      const prev=old?.actors[i];
      return prev&&!a.out&&prev.online===a.online?pose(prev,a,u):{...a};
    });
    return {...s,t:Math.min(t,s.limit),actors,p:actors[s.slot]};
  }
  function tick(time){
    if(!s)return;
    if(practice){
      acc+=Math.min(90,Math.max(0,time-frameAt));frameAt=time;
      let changed=false;
      while(acc>=M.STEP&&m.phase!=='done'){
        const r=m.rows[0];r.input={...action};action.jump=false;
        rules.advance(m);acc-=M.STEP;changed=true;
      }
      if(changed)publish();
    }else send(time);
    const view=predicted(time);previous=time;
    return view;
  }
  function input(x,f,jump=false,pick=-1){
    if(!active())return;
    x=Math.round(x*100)/100;f=Math.round(f*100)/100;
    if(s.phase!=='play'||s.p.out)return;
    if(action.choice!==s.index){action.pick=-1;action.choice=s.index;}
    if(x!==action.x||f!==action.f||jump||pick>=0){
      const time=performance.now();
      changes.push({at:time,x,f});if(changes.length>32)changes.shift();
      action.x=x;action.f=f;
      if(jump){action.jump=true;edge=time;}
      if(pick>=0)action.pick=pick;
      due=0;
      // Al acercarse a una decisión, envía también los cambios de dirección
      // sin esperar el siguiente pulso del movimiento normal.
      const near=s.stage===0&&!s.p.door&&!s.p.fx&&M.GATES[s.p.gate]+s.p.z<5;
      if(!practice&&(jump||pick>=0||near)){urgent=true;send(time);}
    }
  }
  function clear(){
    action=stop();changes=[];edge=0;urgent=false;due=0;
    if(active()&&!practice)send(performance.now());
    frameAt=performance.now();
  }
  function skip(){
    if(m){if(rules.skip(m))publish();}
    else if(session)void command('skip');
  }
  return {command,startLocal,leave,tick,clear,input,skip,current:()=>s,
    isLocal:()=>practice,isActive:active,latency:()=>Math.round(lag*2)};
}
