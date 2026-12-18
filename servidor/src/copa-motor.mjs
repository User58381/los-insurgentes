// Física en unidades de bloque. Y apunta al cielo y el norte a -Z.
export const clamp=(x,min,max)=>Math.max(min,Math.min(max,x));
// Integrador compartido. El servidor avanza por pasos enteros, el navegador
// puede anticipar su propio movimiento con el mismo integrador.
export const STEP=20,DT=STEP/1000,TAU=Math.PI*2;
export const approach=(a,b,k)=>a+clamp(b-a,-k,k);
export function runner(x=0,z=0,y=0){
  return {x,y,z,vx:0,vy:0,vz:0,dir:0,on:true,walk:0,pace:0,air:0,land:0,coyote:.1,buffer:0,spin:0};
}
export function move(p,side,front,jump,height,speed=5.45){
  const len=Math.hypot(side,front),walk=Math.min(1,len),factor=len?walk*speed/len:0;
  const push=(p.on?34:22)*DT;
  p.vx=approach(p.vx,side*factor,push);
  p.vz=approach(p.vz,-front*factor,push);
  p.walk+=(walk-p.walk)*DT*13;
  if(len>.04){
    const diff=Math.atan2(side,front)-p.dir;
    p.dir+=Math.atan2(Math.sin(diff),Math.cos(diff))*DT*16;
    p.pace+=DT*Math.hypot(p.vx,p.vz)*2.32;
  }
  p.land=Math.max(0,p.land-DT*6);
  if(jump)p.buffer=.12;
  if(p.on)p.coyote=.1;
  const takeoff=p.buffer>1e-6&&p.coyote>1e-6;
  if(takeoff){
    p.vy=9.35;p.buffer=0;p.coyote=0;p.land=0;p.on=false;
  }
  p.x+=p.vx*DT;p.z+=p.vz*DT;
  p.vy=Math.max(-19,p.vy-22*DT);
  const surface=height(p.x,p.z),old=p.y;
  p.y+=p.vy*DT;
  if(p.vy<=0&&p.y<=surface&&old>=surface-.125){
    if(!p.on&&p.vy<-2)p.land=1;
    p.y=surface;p.vy=0;p.on=true;p.air=0;
  }else{
    p.air+=DT;p.on=false;
  }
  if(!p.on&&p.air>DT)p.coyote=Math.max(0,p.coyote-DT);
  if(!p.on)p.buffer=Math.max(0,p.buffer-DT);
  return takeoff;
}

export const GATES=[28,57,86,115,144],FINISH=156,LANE=4.4;
export const lane=x=>clamp(Math.floor(x/LANE+1.5),0,2);
export const center=i=>(i-1)*LANE;
// El borde de contacto queda delante de las hojas, incluyendo el cuerpo.
// El hueco central es más estrecho que la distancia entre postes. Un pie
// en un poste no elige la puerta contigua, ni siquiera durante un salto.
export const DOOR_FACE=1.12,DOOR_EXIT=1.22,OPEN_MS=160,CROSS_MS=320;
export const isDoor=g=>g===0||g===4;
export function doorway(x){
  const l=lane(x);
  return Math.abs(x-center(l))<=1.29?l:-1;
}
export function atPost(p){
  return isDoor(p.gate)&&!p.door&&!p.fx&&GATES[p.gate]+p.z<=DOOR_FACE+.04&&doorway(p.x)<0;
}
function walkThrough(p,t,authority){
  const d=p.door,line=GATES[p.gate];
  if(!p.on){
    // Si tocó la puerta saltando, cae delante del dintel antes de entrar.
    move(p,0,0,false,raceFloor);
    if(t>=d.go)p.door={...d,go:t+STEP};
  }
  const k=clamp((t-d.go)/CROSS_MS,0,1);
  p.dir+=Math.atan2(-Math.sin(p.dir),Math.cos(p.dir))*.32;
  p.x=mix(d.from,center(d.pick),smooth(clamp((t-d.at)/310,0,1)));
  p.z=-line+DOOR_FACE-(DOOR_FACE+DOOR_EXIT)*k;
  p.vx=0;p.vz=k>0?-(DOOR_EXIT+DOOR_FACE)*1000/CROSS_MS:0;
  p.walk=approach(p.walk,k>0?1:0,.21);p.pace+=DT*Math.abs(p.vz)*2.32;
  p.land=Math.max(0,p.land-DT*6);
  // Solo el servidor o la partida de ensayo pueden cambiar de pregunta.
  if(!authority||k<1||!p.on)return;
  if(!p.mistakes)p.correct++;
  notice(p,t,p.assist?'help':'right',{gate:p.gate,pick:d.pick});
  p.route=d.pick;p.passed=t;p.boost=t+(p.gate===4?280:850);p.door=null;
  p.gate++;p.cp=line+DOOR_EXIT;p.maxS=Math.max(p.maxS,p.cp);
  p.assist=false;p.mistakes=0;
}
export const mix=(a,b,k)=>a+(b-a)*k;
export const smooth=k=>k*k*(3-2*k);
export const ramp=s=>Math.max(0,Math.min(1.15,(s-3)*.23,(16-s)*.23));
// Cinco tramos de agilidad. Cada reto vive entre una respuesta ya resuelta
// y la próxima elección. El reloj de la sala anima y mueve las mismas piezas.
export const GEAR=39,BRIDGE=[66,70,72,75],PADS=[99,101,105,106.4],MILLS=130,FENCE=151;
export const challenges=[
  null,
  {kind:'gear',s:GEAR,early:3.15,late:1.43},
  {kind:'bridge',s:BRIDGE[1],early:2.28,late:.3},
  {kind:'pad',s:PADS[0]},
  {kind:'mill',s:MILLS,early:3,late:2.08},
  {kind:'fence',s:FENCE,early:3.12,late:1.14}
];
export const gearAngle=t=>t*.00235;
export const millAngle=(i,t)=>i*1.73+(i===1?-1:1)*t*.00218;
export const padLane=x=>Math.abs(x-center(lane(x)))<=1.99?lane(x):-1;
export function raceCue(p){
  if(p.finish||p.fx||p.door)return null;
  const h=challenges[p.gate];
  if(h){
    const d=h.s+p.z;
    if(d<8.9&&d>(h.kind==='pad'?-2:h.kind==='bridge'?-.16:-.38)){
      return {kind:h.kind,jump:p.on&&d<=h.early&&d>=h.late};
    }
  }
  if(p.gate===5&&FINISH+p.z<4.95){
    return {kind:'crown',jump:p.on&&FINISH+p.z<2.9&&Math.abs(p.x)<1.94};
  }
  return null;
}
export function struck(x,y,s,t){
  // Barril con tres ruedas dentadas y un eje acolchado continuo.
  if(Math.abs(s-GEAR)<.92){
    if(Math.abs(s-GEAR)<.54&&y<.72)return 'gear';
    if(Math.abs(x-center(lane(x)))<.84){
      const a=gearAngle(t);
      for(let i=0;i<6;i++){
        const angle=a+i*TAU/6;
        if(Math.abs(GEAR-s-.48*Math.sin(angle))<.38&&y<.56+.48*Math.cos(angle))return 'gear';
      }
    }
  }
  if(Math.abs(s-MILLS)<1.78&&y<.73){
    const i=lane(x),dx=x-center(i),dz=MILLS-s;
    if(dx*dx+dz*dz<.69**2)return 'mill';
    const a=millAngle(i,t),c=Math.cos(a),u=Math.sin(a);
    // Ejes locales del aspa. El corredor aporta 22 cm de radio.
    if(y<.61&&Math.abs(dx*c+dz*u)<1.65&&Math.abs(dz*c-dx*u)<.46)return 'mill';
  }
  if(Math.abs(s-FENCE)<.43&&y<.68)return 'fence';
  return '';
}
export function raceFloor(x,z){
  const s=-z;
  if(Math.abs(x)>6.78||s< -6||s>FINISH+4)return -Infinity;
  if(s>57&&s<64&&Math.abs(x-center(lane(x)))>1.85)return -Infinity;
  if(s>BRIDGE[1]&&s<BRIDGE[2]||s>PADS[1]&&s<PADS[2])return -Infinity;
  if(s>86&&s<94){
    const dx=x-center(lane(x)),ds=Math.min(Math.abs(s-87.99),Math.abs(s-91.94));
    if(dx*dx+ds*ds>2.14**2)return -Infinity;
  }
  if(s>115.4&&s<119.6)return -Infinity;
  return ramp(s);
}
export function racePlayer(index=0){
  return {...runner(index?((index%4)-1.5)*2.18:0,index?1+Math.floor((index-1)/4)*1.18:0),
    gate:0,mistakes:0,cp:0,shield:0,boost:0,route:-1,correct:0,effort:0,passed:0,
    maxS:0,finish:0,door:null,fx:null,event:null,tries:0,assist:false};
}
export function notice(p,at,type,data={}){
  p.event={at,type,...data};
}
function rescue(p,t,mode,duration,s,x){
  p.fx={mode,t,duration,s,x,ox:p.x,oz:p.z,oy:p.y};
  p.on=false;p.vx=p.vy=p.vz=p.buffer=p.coyote=0;
}
function bounce(p,t){
  const e=p.fx,k=clamp((t-e.t)/e.duration,0,1),from=e.oy;
  p.air+=DT;p.walk*=.84;
  if(e.mode==='disc'){
    // Circuito exterior de burbujas, más largo que el cruce central.
    p.x=mix(e.ox,e.x,Math.sin(k*Math.PI));
    p.z=e.oz-8*k;p.y=.13+Math.abs(Math.sin(3*k*Math.PI))*1.24;
    p.vy=Math.cos(3*k*Math.PI)*4;p.dir=Math.sin(k*TAU)*.9;
  }else if(e.mode==='spring'||e.mode==='pad'){
    p.x=mix(e.ox,e.x,smooth(k));p.z=mix(e.oz,-e.s,k);
    const h=e.mode==='pad'?3.16:4.15;
    p.y=from*(1-k)+Math.sin(k*Math.PI)*h;p.vy=h*Math.PI*1000/e.duration*Math.cos(k*Math.PI);
    p.spin=TAU*smooth(k);
  }else{
    const fall=e.mode==='void',bump=e.mode==='bump';
    const back=smooth(clamp(k/.68,0,1)),blow=clamp((k-.68)/.32,0,1);
    p.x=mix(e.ox,e.x,back);p.z=mix(e.oz,-e.s,back)+Math.sin(Math.PI*k)*.8;
    const high=fall?-1.8:bump?.33:1.5;
    p.y=mix(mix(from,high,back),ramp(e.s),blow)
      +Math.sin(Math.PI*clamp(k/.68,0,1))*(fall?0:bump?1.45:3.3)+Math.sin(Math.PI*blow)*.94;
    p.vy=k<.31?6:-4;p.spin=-TAU*back;
  }
  if(k<1)return;
  const x=e.mode==='disc'?e.ox:e.x;
  Object.assign(p,runner(x,-e.s,ramp(e.s)),{land:1,fx:null,shield:t+1460});
  if(e.mode==='void'||e.mode==='wrong')notice(p,t,'return');
}
export const pencils=[10,18,76,81];
export function hazard(i,t){
  const dir=i%2?-1:1,v=Math.sin(t*(.0023+i*.00017)+i*2.33);
  const s=pencils[i],y=ramp(s);
  if(i<2)return {s,x:dir*(3.54+2.5*v),y,half:1.16,tilt:.48*v*dir};
  return {s,x:dir*(5.93+1.95*v),y,half:2.63,tilt:0};
}
function retry(p,t,reason){
  const last=p.gate-1,through=isDoor(last)&&Math.abs(p.cp-GATES[last]-DOOR_EXIT)<.01;
  // El siguiente ejercicio ya está activo. Ni el rescate ni la animación
  // vuelven a evaluar la puerta ni cambian sus aciertos o sus intentos.
  const x=through&&p.route>=0?center(p.route):0;
  notice(p,t,'void',{reason});rescue(p,t,'void',1060,p.cp,x);
}
export function stepRace(p,u,t,q){
  if(p.finish){
    // Al coronarse, completa el salto y se vuelve a la grada.
    if(!p.on||p.land>0)move(p,0,0,false,raceFloor);
    if(t-p.finish>400)p.dir=approach(p.dir,Math.PI,.11);
    return;
  }
  if(p.fx){bounce(p,t);return;}
  if(p.door){walkThrough(p,t,!!q);return;}
  const g=p.gate,line=GATES[g],last=g===GATES.length;
  const old=-p.z,oldX=p.x;
  if(!q&&p.assist)return; // En red la ayuda también la conduce el servidor.
  let dx=u.x,df=u.f;
  if(p.assist&&old>=line-6.4&&df>0){
    dx=clamp((center(q.answer)-p.x)*1.25,-1,1);
    df=Math.abs(center(q.answer)-p.x)>1.08?0:1;
  }
  if(g===2&&old>=57&&old<64){
    // La regla elegida se acerca al centro del carril y sirve de guía.
    dx=clamp((center(p.route)-p.x)*1.7,-1,1);
  }
  if(g===3&&old>=86&&old<94){
    // Los dos discos se tocan por el centro del carril. El impulso y el
    // guiado vienen del acierto, sin un piso invisible en las esquinas.
    dx=clamp((center(p.route)-p.x)*2.33,-1,1);
  }
  const jump=move(p,dx,df,u.jump,raceFloor,p.boost>t?7.3:5.45);
  if(jump){
    // La franja de flechas ante las aspas permite sobrevolar el barrido
    // completo, incluso al cambiar de carril un poco antes del despegue.
    if(g===4&&old>=MILLS-3.35&&old<MILLS){p.vy+=1.62;p.y+=1.62*DT;}
    notice(p,t,'jump');p.effort++;
  }
  // En la tabla de salida, conservar impulso al saltar en diagonal.
  // No se inicia un salto sin pulsar el botón.
  if(!p.on&&p.y>=0&&df>.48){
    if(g===2&&old>BRIDGE[1]-2.8&&old<BRIDGE[2])p.vz=Math.min(p.vz,-5.65);
    if(g===4&&old>=MILLS-3.35&&old<MILLS+1.8)p.vz=Math.min(p.vz,-5.65);
  }
  if(Math.hypot(u.x,u.f)>.2)p.effort++;
  p.z=Math.min(p.z,p.cp>0?-Math.min(old,p.cp):3.8);
  if(last)p.z=Math.max(p.z,-FINISH);
  let s=-p.z;
  const face=isDoor(g)?line-DOOR_FACE:line;
  if(isDoor(g)&&s>=face){
    // Recorta el paso al plano de contacto, también al predecir con mala red.
    if(old<face&&s>old)p.x=mix(oldX,p.x,(face-old)/(s-old));
    p.z=-face;p.vz=0;s=face;
  }
  if(last&&s>FINISH-5)p.x=clamp(p.x,-3.65,3.65);
  if(p.on&&s>=0)p.maxS=Math.max(p.maxS,Math.min(line||FINISH,s));
  if(p.y< -1.1){
    retry(p,t,g===2?'bridge':g===3?'pad':'edge');return;
  }
  const hit=struck(p.x,p.y,s,t);
  if(hit){retry(p,t,hit);return;}
  if(g===3&&s>=PADS[0]&&s<=PADS[1]&&p.on&&df>.1&&padLane(p.x)>=0){
    notice(p,t,'pad');
    rescue(p,t,'pad',1040,PADS[3],center(padLane(p.x)));return;
  }
  if(p.shield<=t&&(p.on||p.y<2.3)){
    for(let i=0;i<pencils.length;i++){
      if(Math.abs(s-pencils[i])>.66)continue;
      const h=hazard(i,t);
      if(Math.abs(p.x-h.x)<h.half+.21&&p.y<h.y+.95){
        notice(p,t,'bump');rescue(p,t,'bump',680,Math.max(p.cp,s-2),clamp(p.x,-5.7,5.7));return;
      }
    }
  }
  if(last){
    if(s>=FINISH-1.04&&Math.abs(p.x)<1.94&&p.y>1.03){
      p.finish=t;notice(p,t,'finish');p.vx=p.vz=p.walk=p.buffer=0;
    }
    return;
  }
  if(s>=line-6&&p.cp<line-6&&p.on&&Math.abs(p.x)<=6.78){
    p.cp=line-6;
    if(!p.mistakes)notice(p,t,'checkpoint');
  }
  if(s<face)return;
  if(!q||Math.abs(p.x)>6.78||p.y<-.25){
    if(!isDoor(g))p.z=-line+.01;
    return;
  }
  if(isDoor(g)&&df<.12)return;
  const pick=isDoor(g)?doorway(p.x):lane(p.x);
  if(pick<0||!Number.isInteger(q.answer)||q.answer<0||q.answer>2)return;
  const right=pick===q.answer;
  // La ayuda orienta al alumno, pero jamás cambia el carril validado.
  if(p.assist&&!right){p.z=-face;p.vz=0;return;}
  p.tries++;p.cp=line-6;
  if(isDoor(g)&&right){
    p.vx=p.vz=p.buffer=0;
    p.door={at:t,go:t+OPEN_MS,from:p.x,pick};
    return;
  }
  if(!right){
    p.mistakes++;p.assist=p.mistakes>=2;
    notice(p,t,'wrong',{gate:g,pick});
    if(g!==2){rescue(p,t,'wrong',1500,p.cp,clamp(p.x,-4.4,4.4));return;}
  }else{
    if(!p.mistakes)p.correct++;
    notice(p,t,p.assist?'help':'right',{gate:g,pick});
    p.boost=t+(g===2?1700:970);
  }
  p.route=right?pick:q.answer;p.passed=t;
  p.assist=false;p.gate++;p.mistakes=0;p.cp=g===1||g===3?line+7:line+.1;
  if(g===1){p.x=clamp(p.x,center(p.route)-1.45,center(p.route)+1.45);p.vx=0;}
  if(g===2){
    p.cp=line+8;
    if(right){p.x=clamp(p.x,center(p.route)-.85,center(p.route)+.85);p.vx=0;}
    else rescue(p,t,'disc',2840,line+8,p.x>0?8.15:-8.15);
  }
  if(g===3)rescue(p,t,'spring',1100,line+7,center(p.route)*.68);
}

// La coordenada del centro de los pies pertenece al cuadro de la derecha
// y al de abajo en un borde exacto. El salto nunca cambia esa convención.
export const TILE=3,SIDE=6;
export const cell=(x,z)=>clamp(Math.floor(x/TILE+2),0,3)+clamp(Math.floor(z/TILE+2),0,3)*4;
export const site=i=>[(i%4-1.5)*TILE,((i>>2)-1.5)*TILE];
export function arenaPlayer(slot,n,ring){
  const theta=TAU*slot/n;
  const [x,z]=ring?[Math.sin(theta)*RADIUS,Math.cos(theta)*RADIUS]:site((slot*7+5)%16);
  return {...runner(x,z),dir:ring?Math.PI-theta:0,theta,pick:-1,correct:0,effort:0,
    event:null,out:0,hits:0,loss:0,shield:0,tile:cell(x,z),tries:0,fall:0,jumps:0};
}
const plane=()=>0;
export function stepFloor(p,u,t,locked){
  if(p.out)return;
  if(locked){
    if(p.fall){
      const k=clamp((t-p.fall)/1500,0,1);
      p.y=-Math.sin(Math.PI*k)*2.6+Math.sin(Math.PI*k*2)*.94;
      p.spin=TAU*smooth(k);p.vy=k>.54?4:-4;p.on=false;p.air=.28;
    }
    return;
  }
  if(p.fall)Object.assign(p,runner(p.x,p.z),{fall:0,land:1});
  if(move(p,u.x,u.f,u.jump,plane,5.52)){p.jumps++;notice(p,t,'jump');}
  p.x=clamp(p.x,-5.98,5.98);p.z=clamp(p.z,-5.98,5.98);
  if(Math.hypot(u.x,u.f)>.2||u.jump)p.effort++;
}
export function lockFloor(p,board,t,practice=false){
  if(p.out)return;
  p.tile=cell(p.x,p.z);
  p.vx=p.vy=p.vz=0;p.y=0;p.on=true;p.walk=0;p.air=0;p.buffer=0;
  p.tries++;
  const safe=board.cells[p.tile]===board.value;
  if(safe){p.correct++;notice(p,t,'right');}
  else{
    p.hits++;p.fall=t;
    if(!practice&&p.hits>=2)p.out=t;
    notice(p,t,'plop');
  }
}
export const RADIUS=5.35,BASE=TAU/5.4,RAMP_MS=1700,ROLL_HEIGHT=.78;
export const rollerFactor=(errors,right)=>clamp(1+errors*.08-right*.02,.85,1.8);
export function roller(){
  return {t:0,angle:-2.44,from:1,to:1};
}
export function factorAt(r,t){
  const k=clamp((t-r.t)/RAMP_MS,0,1);
  return mix(r.from,r.to,smooth(k));
}
// Integramos la velocidad interpolada. No se pierde la fase después de
// una aceleración, un frenado o un cuadro demasiado largo.
export function angleAt(r,t){
  const d=Math.max(0,t-r.t),u=Math.min(1,d/RAMP_MS);
  const integral=(u*u*u-.5*u*u*u*u)*RAMP_MS+Math.max(0,d-RAMP_MS);
  return r.angle+BASE*(d*r.from+(r.to-r.from)*integral)/1000;
}
export function accelerate(r,t,errors,right){
  return {t,angle:angleAt(r,t),from:factorAt(r,t),to:rollerFactor(errors,right)};
}
export function sweep(from,to,theta,y0,y1){
  const arc=.52/RADIUS;
  const turn=theta+TAU*Math.ceil((from-arc-theta)/TAU);
  if(turn-arc>to)return false;
  const delta=Math.max(to-from,1e-8);
  const entry=clamp((turn-arc-from)/delta,0,1),exit=clamp((turn+arc-from)/delta,0,1);
  return Math.min(mix(y0,y1,entry),mix(y0,y1,exit))<ROLL_HEIGHT;
}
export function stepRoller(p,u,t,from,to,index,practice=false){
  if(p.out)return;
  if(p.fall){
    const k=(t-p.fall)/1340;
    if(k<1){p.spin=k*TAU;p.y=Math.sin(k*TAU)*1.86;p.on=false;return;}
    Object.assign(p,runner(p.x,p.z),{dir:Math.PI-p.theta,fall:0,shield:t+1020});
  }
  if(u.choice===index&&u.pick>=0&&u.pick<3&&Number.isInteger(u.pick)&&p.pick!==u.pick){
    p.pick=u.pick;p.effort++;
  }
  const y=p.y;
  if(move(p,0,0,u.jump,plane)){p.effort++;p.jumps++;notice(p,t,'jump');}
  if(t>=1150&&p.shield<t&&sweep(from,to,p.theta,y,p.y)){
    p.hits++;p.fall=t;
    if(!practice)p.out=t;
    notice(p,t,'tumble');
  }
}
export function resolveRoller(players,t,index,active){
  let errors=0,right=0;
  for(const member of players){
    const {p,q,cpu}=member;
    if(!p.out&&active(member)){
      p.tries++;
      if(p.pick===q.answer){
        p.correct++;if(!cpu)right++;
      }else if(!cpu)errors++;
      notice(p,t,p.pick===q.answer?'right':'wrong',{index});
    }
    p.pick=-1;
  }
  return {errors,right};
}
