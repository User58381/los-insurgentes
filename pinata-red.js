// El juego en línea envía intenciones. Solo anticipamos en pantalla el
// movimiento local. Las bolsas, los turnos y la suma los decide la sala.
export function create(M,link,receive,issue){
  let state=null,previous=null,at=0,lastAt=0,lag=0,seq=0,deadline=0,lastSent=0;
  let practice=null,started=0,serial=0,pending=false,missed=0,hit=null,closed=false;
  let input={dx:0,dy:0},predicted=null,cheered=0;

  function accept(next,stamp,sent){
    if(closed||serial!==stamp)return;
    if(next.issue){issue(next.issue);return;}
    if(!next.phase||state&&next.id!==state.id)return;
    // La respuesta de la fila puede llegar por WebSocket después de que
    // Empezar respondió por HTTPS. La fila todavía no lleva reloj de juego.
    if(state&&next.rev<state.rev)return;
    if(next.t!=null&&state?.t>next.t)return;
    const now=performance.now();
    if(missed)issue('connected');
    missed=0;
    previous=state;lastAt=at;at=now;
    lag=practice?0:Math.min(180,(now-sent)*.5);
    state={...next,roster:next.roster||previous?.roster};
    seq=Math.max(seq,next.ack||0);
    if(!state.roster){issue('closed');return;}
    if(hit&&(state.phase!=='hit'||hit.turn!==state.turn||hit.swing!==state.used))hit=null;
    if(state.phase!==previous?.phase){
      input={dx:0,dy:0};predicted=null;
    }
    receive(state,previous);
  }

  async function command(op,data={}){
    const stamp=serial,sent=performance.now();
    if(practice){
      if(op==='answer'){
        const q=state.question;
        const solved=q.choices[data.choice]===state.moves[0][2]+state.moves[q.mate][2];
        accept({...state,solved,attempts:(state.attempts||0)+Number(!solved)},stamp,sent);
      }
      return;
    }
    if(!link){issue('offline');return;}
    try{
      const msg=await link.call({op,id:state?.id,...data});
      if((serial!==stamp||closed)&&msg?.id&&['solo','create','join'].includes(op)){
        void link.call({op:'leave',id:msg.id}).catch(()=>{});
        return;
      }
      accept(msg,stamp,sent);
    }catch{
      if(!closed&&stamp===serial)issue('offline');
    }
  }
  function local(roster,group){
    const seed=crypto.getRandomValues(new Uint32Array(1))[0];
    started=performance.now();
    practice=M.createGame(seed,group,roster);
    accept({id:'practice',practice:true,roster,group,seed,slot:0,...M.view(practice,0)},serial,started);
  }
  function time(now){
    if(!state)return 0;
    if(practice)return Math.floor(now-started);
    return (state.t||0)+Math.min(420,Math.max(0,now-at+lag));
  }
  function send(now){
    if(!state||pending||closed||now<deadline||now-lastSent<65||state.phase==='quiz')return;
    const stamp=serial;
    const rush=state.phase==='collect'||state.phase==='burst'||state.teacher===state.slot;
    const ms=state.phase==='lobby'?550:rush?(link.isFast()?91:163):201;
    deadline=now+ms;lastSent=now;
    const packet={op:'frame',id:state.id,rev:state.rev,seq:++seq,...input,...hit,
      ...(cheered===state.turn?{cheer:cheered}:{})};
    pending=true;
    link.call(packet).then(msg=>accept(msg,stamp,now)).catch(()=>{
      if(stamp!==serial||closed)return;
      if(!missed)issue('reconnecting');
      missed++;
      deadline=performance.now()+Math.min(1200,missed*160);
      if(missed===6)issue('offline');
    }).finally(()=>{if(stamp===serial)pending=false;});
  }
  function swing(){
    const now=performance.now();
    if(!state||state.phase!=='hit'||hit)return;
    if(state.slot!==state.current){
      if(time(now)<M.READY||cheered===state.turn||state.teacher===state.slot)return;
      cheered=state.turn;deadline=0;
      if(!practice)send(now);
      return;
    }
    if(time(now)<state.nextHit)return;
    hit={at:time(now),turn:state.turn,swing:state.used};
    deadline=0;
    if(!practice)send(now);
  }
  function move(dx,dy,tx,ty){
    const x=Math.round(dx*100)/100,y=Math.round(dy*100)/100;
    if(x!==input.dx||y!==input.dy||tx!==input.tx||ty!==input.ty)deadline=0;
    input={dx:x,dy:y,tx,ty};
  }
  function tick(now){
    if(!state||closed)return null;
    if(practice&&practice.phase!=='quiz'){
      const t=time(now);
      if(t-practice.t>=M.STEP||hit){
        M.advance(practice,t);M.control(practice,0,{...input,...hit,cheer:cheered});
        accept({...state,cheer:null,...M.view(practice,0)},serial,now);
      }
    }else if(!practice)send(now);
    if(!state)return null;
    if(state.phase==='lobby')return {...state,wait:Math.max(0,state.wait-(now-at))};
    const t=time(now);
    if(!state.moves||state.phase!=='collect'||practice)return {...state,t};
    const u=Math.max(0,Math.min(1,(now-at)/Math.max(60,Math.min(210,at-lastAt))));
    const moves=state.moves.map((row,i)=>{
      const a=previous?.moves?.[i];
      if(!a)return row;
      if(i!==state.slot)return [a[0]+(row[0]-a[0])*u,a[1]+(row[1]-a[1])*u,...row.slice(2)];
      const p={x:row[0],y:row[1]};
      const dist=M.SPEED*Math.min(175,t-state.t)/1000;
      const dx=input.tx==null?input.dx:input.tx-p.x,dy=input.ty==null?input.dy:input.ty-p.y;
      const d=Math.max(1,input.tx==null?1:dist,Math.hypot(dx,dy));
      M.move(p,dx/d,dy/d,dist);
      if(predicted&&Math.hypot(predicted.x-p.x,predicted.y-p.y)<78){
        const blend=1-Math.exp(-Math.max(0,now-predicted.at)/34);
        p.x=predicted.x+(p.x-predicted.x)*blend;p.y=predicted.y+(p.y-predicted.y)*blend;
      }
      predicted={...p,at:now};
      return [p.x,p.y,row[2],dx/d*100,dy/d*100,row[5]];
    });
    return {...state,t,moves};
  }
  function leave(){
    const id=state?.id;
    serial++;pending=false;hit=predicted=null;
    state=previous=null;deadline=missed=seq=lastSent=cheered=0;
    input={dx:0,dy:0};
    link?.cut();
    const notify=id&&!practice&&link;
    practice=null;
    if(notify)return link.call({op:'leave',id}).catch(()=>{});
  }
  function close(){leave();closed=true;link?.close();}
  return {tick,move,swing,command,local,leave,close,current:()=>state,cheered:()=>cheered};
}
