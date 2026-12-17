// La revisión global avanza sólo leyendo páginas de la sala. Un recibo de edición
// puede adelantarse a otros autores, así que se ordena por celda de forma separada.
export function connect(B,E,school,source,people,notify,onChange){
  const slot=school.islandSlot(),key=slot&&'insurgentes:isla:1:'+slot;
  const known=new Map(),pending=new Map(),others=new Map(),{p}=E;
  let rev=0,ready=false,write=false,moderate=false,active=false,closed=false,latest=null;
  let busy=false,retry=0,timer=0,seen=0,unavailable=false,resume=null,loaded=false;
  const storageGet=()=>{try{return key?JSON.parse(localStorage.getItem(key)):null;}catch{return null;}};
  function store(){
    if(!key||closed)return;
    const pos=loaded?[p.x,p.y,p.z,E.view.yaw,p.fly]:resume?.pos;
    try{localStorage.setItem(key,JSON.stringify({pos,items:loaded?[...pending.values()]:resume?.items}));}catch{}
  }
  const get=k=>known.get(k);
  function install(k){
    const kind=pending.get(k)?.[1]??known.get(k)?.kind??0;
    E.set(k,kind);
  }
  function apply(k,kind,mine,v){
    const prev=known.get(k);
    if(prev&&prev.v>=v)return;
    // Una retirada no necesita memoria una vez que el cursor ha pasado por ella.
    if(prev||kind||v>rev)known.set(k,{kind,mine:!!mine,v});
    install(k);
  }
  function updatePeers(rows,find){
    const ids=new Set();
    for(const [id,X,Y,Z,angle,action,held,girl,gold] of rows){
      const info=find(id)||{label:'Compañero'},x=X/100,y=Y/100,z=Z/100,dir=angle*Math.PI/180;
      ids.add(id);
      let a=others.get(id);
      if(!a){
        a={id,x,y,z,dir,pace:0,walk:0,use:0};others.set(id,a);
      }
      const style=[info.characterId,info.group,info.role,girl,gold].join('|');
      if(a.style!==style){
        a.style=style;a.look=people.costume(source,info,girl,gold);
      }
      if(Math.hypot(x-a.x,y-a.y,z-a.z)>11)Object.assign(a,{x,y,z,dir});
      a.tx=x;a.ty=y;a.tz=z;a.tdir=dir;a.fly=!!(action&2);a.walking=!!(action&1);
      if(action&4)a.use=.3;
      a.held=held;a.label=info.label;
    }
    for(const id of others.keys())if(!ids.has(id))others.delete(id);
  }
  function animate(dt){
    for(const a of others.values()){
      const b=1-Math.exp(-dt*7.5),dx=(a.tx-a.x)*b,dz=(a.tz-a.z)*b;
      a.x+=dx;a.y+=(a.ty-a.y)*b;a.z+=dz;
      const r=a.tdir-a.dir;a.dir+=Math.atan2(Math.sin(r),Math.cos(r))*b;
      a.walk+=((a.walking||Math.hypot(dx,dz)>.02?1:0)-a.walk)*b;
      a.pace+=Math.max(2.2*Math.hypot(dx,dz),dt*5*a.walk);a.use=Math.max(0,a.use-dt);
    }
  }
  function request(){
    if(!active||closed)return;
    const dir=(Math.round(p.dir*180/Math.PI)%360+360)%360;
    return latest={v:1,rev,pos:[p.x,p.y,p.z].map(v=>Math.round(v*100)).concat(dir,
      (p.walk>.1?1:0)|(p.fly?2:0)|(p.use>0?4:0),p.held||5)};
  }
  function receive(data,req,find){
    if(!active||closed||req!==latest)return;
    if(!data){unavailable=true;return;}
    unavailable=false;seen=Date.now();write=!!data.edit;moderate=!!data.moderate;
    if(data.reset){
      for(const k of known.keys())E.set(k,0);
      known.clear();pending.clear();rev=0;ready=false;resume=null;store();
    }
    updatePeers(data.people,find);
    for(const row of data.changes)apply(...row);
    rev=data.rev;
    for(const [k,c] of known)if(!c.kind&&c.v<=rev&&!pending.has(k))known.delete(k);
    if(data.more){school.wake();return;}
    const first=!ready;
    ready=true;
    if(!loaded){
      loaded=true;
      if(Array.isArray(resume?.items)&&write){
        for(const item of resume.items.slice(0,128)){
          if(!Array.isArray(item)||item.length!==3||!item.every(Number.isSafeInteger))continue;
          const [k,m,v]=item;
          if(B.buildable(k)&&m>=0&&m<=B.MAX_KIND&&v>=0&&v<=rev){
            pending.set(k,item);install(k);
          }
        }
      }
      if(Array.isArray(resume?.pos)&&resume.pos.slice(0,4).length===4&&resume.pos.slice(0,4).every(Number.isFinite)){
        const [x,y,z,angle,fly]=resume.pos;E.warp(x,z,y,angle,!!fly);
      }else{
        // Reparte las llegadas entre las plazas libres de la explanada.
        const [x,y,z]=B.SPAWN;
        const places=[0,1.34,-1.34,2.1,-2.1];
        for(const space of [0,-1,1].flatMap(dz=>places.map(dx=>[x+dx,z+dz]))){
          if([...others.values()].every(a=>Math.hypot(a.x-space[0],a.y-y,a.z-space[1])>.82)){
            E.warp(space[0],space[1],y);break;
          }
        }
      }
      resume=null;
    }
    E.resolve();
    if(first){if(pending.size)plan(40);onChange(write,moderate);}
  }
  function plan(ms){
    if(closed||busy||timer||!pending.size)return;
    timer=setTimeout(()=>{timer=0;flush();},ms);
  }
  async function flush(){
    clearTimeout(timer);timer=0;
    if(busy||closed||!pending.size||!write||slot!==school.islandSlot())return;
    busy=true;
    const edits=[...pending.values()].slice(0,16);
    try{
      const result=await school.editIsland(edits);
      if(closed)return;
      if(!Array.isArray(result?.receipts)||result.receipts.length!==edits.length)throw Error('sin recibo');
      let error=0;
      for(const [k,m,mine,v,status] of result.receipts){
        pending.delete(k);apply(k,m,mine,v);install(k);error=Math.max(error,status);
      }
      if(error&&active)notify(error===2?'Ese bloque es de un compañero':'Esa casilla cambió. Vuelve a elegirla.');
      E.resolve();retry=0;store();
      if(active)school.wake();
    }catch(err){
      if(closed)return;
      if(err.status===400||err.status===403){
        for(const [k] of edits){pending.delete(k);install(k);}
        if(active)notify('No se pudieron guardar esos cambios. Revisa el lugar.');
        store();
      }else retry=Math.min(12000,retry?retry*2:1050);
    }finally{busy=false;plan(retry||180);}
  }
  function place(k,m){
    if(!ready||!write||pending.has(k)||pending.size>=128||!B.buildable(k))return false;
    pending.set(k,[k,m,Math.max(rev,known.get(k)?.v||0)]);
    install(k);store();plan(120);return true;
  }
  function status(){
    if(unavailable)return 'Sala en actualización';
    if(retry||!navigator.onLine||seen&&Date.now()-seen>10800)return pending.size?'Pendientes · '+pending.size:'Reconectando…';
    if(!ready)return 'Conectando…';
    if(!write)return 'Visitante';
    return pending.size?'Guardando · '+pending.size:'Guardado';
  }
  function start(){
    if(!loaded)resume=storageGet();
    latest=null;active=true;ready=false;seen=0;unavailable=false;school.wake();
  }
  function stop(){
    active=false;latest=null;others.clear();store();flush();school.wake();
  }
  function dispose(){
    if(active)stop();else{store();flush();}
    closed=true;clearTimeout(timer);
  }
  return {start,stop,dispose,request,receive,animate,place,store,flush,others,known,pending,get,status,
    get ready(){return ready;},get write(){return write;},get moderate(){return moderate;},get rev(){return rev;}};
}
