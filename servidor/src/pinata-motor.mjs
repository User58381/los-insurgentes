// La sala y la práctica usan las mismas reglas. Todos los tiempos son ms desde
// el comienzo. La animación del papel y los dulces no cambia las colisiones.
export const WIDTH=960, HEIGHT=540, STEP=40, READY=1800, RUSH=12500;
export const MIN_PLAYERS=6, MAX_PLAYERS=8, SPEED=252, RANGE=25;
export const FIELD={left:42,right:918,top:199,bottom:498};
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
const TURN=4900, GAP=650, FLIGHT=1140;

export function randomFrom(seed){
  let n=seed>>>0;
  return ()=>{
    n=(Math.imul(n,1664525)+1013904223)>>>0;
    return n/4294967296;
  };
}
function shuffle(values,rng){
  for(let i=values.length-1;i>0;i--){
    const j=Math.floor(rng()*(i+1));
    [values[i],values[j]]=[values[j],values[i]];
  }
  return values;
}

// En tercero se favorecen parejas que caben en dos decenas. En sexto, una
// llevada o cantidades algo mayores. Todos los compañeros pueden salir.
export function question(rows,slot,group,rng=Math.random){
  const a=rows[slot].count, older=group==='6B';
  const peers=[];
  for(let i=0;i<rows.length;i++)if(i!==slot){
    const b=rows[i].count, carry=a%10+b%10>=10;
    const weight=1+Number(b>0)+3*Number(older?carry||a+b>20:a+b<=20&&b>0);
    for(let k=0;k<weight;k++)peers.push(i);
  }
  const mate=peers[Math.floor(rng()*peers.length)];
  const b=rows[mate].count, sum=a+b;
  const offsets=shuffle(older?[-10,10,-1,1,-2,2]:[-2,2,-1,1,3,-3],rng);
  // Evita distractores imposibles (menos que cualquiera de las bolsas)
  // y que la respuesta correcta termine siempre en medio.
  const choices=[sum];
  for(const d of offsets){
    if(sum+d>=Math.max(a,b)&&(d!==10||sum>=10))choices.push(sum+d);
    if(choices.length===3)break;
  }
  return {mate,choices:shuffle(choices,rng)};
}

export function seat(i,n){
  const a=Math.PI*(.07+.86*i/(n-1));
  return {x:Math.round(480-337*Math.cos(a)),y:Math.round(275+176*Math.sin(a))};
}

// Un punto de suspensión móvil, longitud variable y un impulso amortiguado
// en cada golpe. El mismo cálculo decide el golpe doble y enciende el botón.
export function pendulum(s,t){
  const sec=t/1000, phase=(s.seed%997)*.0063;
  const manual=clamp(1-(t-s.pullAt-270)/600,0,1);
  const pivot=480+27*Math.sin(sec*1.82+phase)+manual*s.pullX*55;
  const lift=41*Math.cos(sec*2.83+phase)+manual*s.pullY*48;
  const length=clamp(100+lift,54,149);
  const age=s.last?(t-s.last.at)/1000:5;
  const kick=age>=0&&age<1.6?.57*Math.sin(9*age)*Math.exp(-2.2*age):0;
  const angle=.45*Math.sin(sec*3.55+phase)+kick;
  const x=pivot+Math.sin(angle)*length,y=93+Math.cos(angle)*length;
  return {pivot,x,y,angle,low:y>=193&&Math.abs(x-480)<88};
}

// Un dulce en cada celda elegida al azar, con variación dentro de la celda.
// La misma semilla reconstruye el vuelo y el tipo en todos los navegadores.
export function scatter(seed,group){
  const rng=randomFrom(seed^0xbaa315);
  const n=(group==='6B'?63:49)+Math.floor(rng()*(group==='6B'?18:13));
  const cells=shuffle(Array.from({length:16*7},(_,i)=>i),rng);
  return cells.slice(0,n).map((cell,i)=>{
    const x=55+(cell%16+rng()*.8)*54;
    const y=202+(Math.floor(cell/16)+rng()*.72)*42;
    const launch=Math.floor(rng()*260);
    const flight=630+Math.floor(rng()*640);
    return {i,x,y,type:Math.floor(rng()*6),launch,flight,
      arc:86+rng()*125,spin:(rng()-.5)*9,ready:Math.max(FLIGHT,launch+flight+150),owner:-1};
  });
}
export function candyPose(c,from,elapsed){
  const dt=elapsed-c.launch;
  if(dt<0)return null;
  const u=clamp(dt/c.flight,0,1);
  const bounce=dt-c.flight;
  const tail=clamp(bounce/460,0,1);
  const f=.91*u+.09*tail;
  const h=bounce<0?(1-u)*(315-from.y)+4*c.arc*u*(1-u):
    bounce<260?30*Math.sin(Math.PI*bounce/260):
    bounce<460?10*Math.sin(Math.PI*(bounce-260)/200):0;
  return {x:from.x+(c.x-from.x)*f,y:315+(c.y-315)*f,h,rotation:c.spin*(1-f)};
}

function nextTurn(s,t){
  s.turn++;
  s.current=(s.turn-1)%s.rows.length;
  s.used=0;
  s.turnAt=t;
  s.nextHit=t+240;
  const player=s.rows[s.current];
  s.until=t+(player.cpu||player.left?760+Math.floor(s.rng()*510):player.idle?2400:TURN);
}

export function createGame(seed,group,profiles){
  if(profiles.length<2||profiles.length>MAX_PLAYERS)throw RangeError('Faltan jugadores o la fila está llena.');
  const rng=randomFrom(seed), rows=profiles.map((p,i)=>({
    ...seat(i,profiles.length),group:p.group,cpu:!!p.cpu,left:false,count:0,
    dx:0,dy:0,moveAt:-1000,tx:null,ty:null,speed:106+rng()*42,
    target:-1,think:0,rest:0,steps:0,hits:0,cheered:0,idle:false
  }));
  const strength=2*(rows.length+rows.filter(p=>!p.cpu).length)+2;
  const s={seed,group,rows,rng,t:0,phase:'hit',turn:0,hp:strength,strength,
    last:null,brokenAt:0,pullX:0,pullY:0,pullAt:-1000,teacher:profiles.findIndex(p=>p.role==='teacher'&&p.group===group)};
  nextTurn(s,READY);
  return s;
}

function strike(s,t,sample=t,automatic=false){
  const p=s.rows[s.current],pos=pendulum(s,sample);
  const damage=pos.low?2:1;
  s.hp=Math.max(0,s.hp-damage);
  p.hits++;
  s.used++;
  s.last={at:t,slot:s.current,damage,x:Math.round(pos.x),y:Math.round(pos.y)};
  if(!s.hp){
    s.phase='burst';
    s.brokenAt=t;
    s.candies=scatter(s.seed,s.group);
    s.remaining=s.candies.length;
    s.tick=t+FLIGHT;
    s.until=s.tick+RUSH;
    for(const r of s.rows)r.think=s.tick+180+s.rng()*590;
  }else if(s.used===2||p.cpu||p.left||automatic)nextTurn(s,t+410);
  else s.nextHit=t+GAP;
}

// Nunca se aceptan coordenadas del alumno, inventario, ni marcas de tiempo
// para adelantar la ronda. Una pulsación retransmitida corresponde a un único
// lugar de la fila y a un único golpe.
export function control(s,slot,cmd){
  const p=s.rows[slot];
  if(!p||p.cpu||p.left)return;
  const stick=Number.isFinite(cmd.dx)&&Number.isFinite(cmd.dy)&&
    Math.abs(cmd.dx)<=1&&Math.abs(cmd.dy)<=1;
  if(s.phase==='hit'){
    if(s.current!==slot&&cmd.cheer===s.turn&&p.cheered!==s.turn&&s.t>=READY){
      p.cheered=s.turn;
      s.cheer={slot,at:s.t,turn:s.turn};
    }
    if(s.teacher===slot&&s.current!==slot&&stick){
      s.pullX=cmd.dx;s.pullY=cmd.dy;s.pullAt=s.t;
    }
    if(s.current===slot&&cmd.turn===s.turn&&cmd.swing===s.used&&s.t>=s.nextHit){
      const sample=Number.isFinite(cmd.at)?clamp(Math.round(cmd.at),Math.max(s.t-210,s.turnAt),s.t):s.t;
      p.idle=false;
      strike(s,s.t,sample);
    }
  }else if((s.phase==='collect'||s.phase==='burst')&&stick){
    const mag=Math.max(1,Math.hypot(cmd.dx,cmd.dy));
    p.dx=cmd.dx/mag;p.dy=cmd.dy/mag;p.moveAt=s.t;
    p.tx=p.ty=null;
    if(Number.isFinite(cmd.tx)&&Number.isFinite(cmd.ty)){
      p.tx=clamp(cmd.tx,FIELD.left,FIELD.right);
      p.ty=clamp(cmd.ty,FIELD.top,FIELD.bottom);
    }
  }
}

export function move(p,dx,dy,distance){
  const x=p.x,y=p.y;
  p.x=clamp(x+dx*distance,FIELD.left,FIELD.right);
  p.y=clamp(y+dy*distance,FIELD.top,FIELD.bottom);
}
function chase(s,p,t){
  if(t<p.rest){p.dx=p.dy=0;return;}
  if(t>=p.think){
    let min=Infinity;
    p.target=-1;
    for(const c of s.candies){
      if(c.owner!==-1||s.brokenAt+c.ready>t+350)continue;
      const d=((c.x-p.x)**2+(c.y-p.y)**2)*(.81+.46*s.rng());
      if(d<min){min=d;p.target=c.i;}
    }
    p.think=t+180+s.rng()*240;
  }
  const c=s.candies[p.target];
  if(!c){p.dx=p.dy=0;return;}
  if(c.owner!==-1)p.think=Math.min(p.think,t+50);
  const scale=1/Math.max(8,Math.hypot(c.x-p.x,c.y-p.y));
  p.dx=(c.x-p.x)*scale;p.dy=(c.y-p.y)*scale;
}

function collect(s,t){
  for(const p of s.rows){
    if(p.cpu||p.left)chase(s,p,t);
    else if(t>p.moveAt+550)p.dx=p.dy=0;
    else if(p.tx!==null){
      const dx=p.tx-p.x,dy=p.ty-p.y;
      const mag=Math.max(SPEED*STEP/1000,Math.hypot(dx,dy));
      p.dx=dx/mag;p.dy=dy/mag;
    }
    const distance=(p.cpu||p.left?p.speed:SPEED)*STEP/1000;
    move(p,p.dx,p.dy,distance);
    if(p.dx||p.dy)p.steps++;
  }
  // Recorremos una sola vez los dulces libres, con distancias al cuadrado.
  // Si dos se cruzan en el mismo paso gana el más cercano. Los empates
  // exactos usan un sorteo, nunca el orden de llegada de los paquetes.
  for(const c of s.candies){
    if(c.owner!==-1||c.ready>t-s.brokenAt)continue;
    let best=RANGE*RANGE,who=-1;
    for(let i=0;i<s.rows.length;i++){
      const p=s.rows[i];
      if(t<p.rest||Math.abs(c.x-p.x)>RANGE||Math.abs(c.y-p.y)>RANGE)continue;
      const d=(c.x-p.x)**2+(c.y-p.y)**2;
      if(d<best||(d===best&&s.rng()<.5)){best=d;who=i;}
    }
    if(who<0)continue;
    c.owner=who;
    const p=s.rows[who];
    p.count++;s.remaining--;
    if(p.cpu||p.left){p.think=t;p.rest=t+140+s.rng()*230;}
  }
}

export function advance(s,ms){
  if(!Number.isFinite(ms)||ms<s.t||s.phase==='quiz')return;
  s.t=Math.floor(ms);
  while(s.phase==='hit'&&s.t>=s.until){
    const p=s.rows[s.current];
    // El turno vence aunque alguien se desconecte o deje el celular en la mesa.
    if(p.cpu||p.left||p.idle)strike(s,s.until,s.until,true);
    else{
      p.idle=s.used===0;
      nextTurn(s,s.until);
    }
  }
  if(s.phase==='burst'&&s.t>=s.tick)s.phase='collect';
  if(s.phase!=='collect')return;
  while(s.tick+STEP<=Math.min(s.t,s.until)&&s.remaining){
    s.tick+=STEP;
    collect(s,s.tick);
  }
  if(s.t>=s.until||!s.remaining){
    s.phase='quiz';
    s.questions=s.rows.map((p,i)=>!p.cpu&&!p.left?question(s.rows,i,p.group==='6B'||p.group==='3A'?p.group:s.group,s.rng):null);
  }
}

export function view(s,slot){
  const {t,phase,turn,current,turnAt,nextHit,used,until,hp,strength,last,brokenAt,pullX,pullY,pullAt,teacher}=s;
  return {slot,t,phase,turn,current,turnAt,nextHit,used,until,hp,strength,last,brokenAt,pullX,pullY,pullAt,teacher,
    ...(s.cheer&&t-s.cheer.at<1100?{cheer:s.cheer}:{}),
    moves:s.rows.map(p=>[Math.round(p.x),Math.round(p.y),p.count,Math.round(p.dx*100),Math.round(p.dy*100),Number(p.left)]),
    ...(s.candies?{owners:s.candies.map(c=>c.owner<0?'.':c.owner).join('')}:{}),
    ...(s.questions?{question:s.questions[slot]}:{})};
}
