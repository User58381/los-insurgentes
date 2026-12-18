import * as M from './copa-motor.mjs';
import * as A from './copa-mates.mjs';
import { LIMIT, GAMES, duration, createRules } from './copa-partida.mjs';
import { dress, wardrobe, levels, setLevel, issueAwards } from './copa-vestidor.mjs';

const rules=createRules(M,A);
const GRACE=100,STOP=480,OFFLINE=3900,REMOVE=12500;
const names=['Canica','Pompón','Cometa','Trompo','Nube','Chispa','Menta','Sol','Lima','Chicle','Confeti','Rayito'];
const suits=['','rocket','stars','penguin','frog','owl','dragon','axolotl','','stars','penguin','owl'];
const state=cache=>cache.cups??={rooms:new Map(),byProfile:new Map(),invite:null,next:0,gc:0};
const roster=room=>room.match?.rows||room.people;
const human=r=>!r.cpu&&!r.left;
const live=r=>human(r)&&r.connected;
const rowFor=(room,key)=>roster(room).find(r=>human(r)&&r.key===key);
const host=room=>roster(room).find(live);
const left=t=>Number.isFinite(t)?Math.max(0,Math.round(t)):Infinity;
const need=room=>duration(room.game,room.format)+4500;
const okTime=(room,remaining,now)=>left(remaining)>=need(room)+Math.max(0,room.start-now);

function forget(c,room){
  if(c.invite===room.id)c.invite=null;
  c.rooms.delete(room.id);
  for(const r of roster(room))if(c.byProfile.get(r.key)===room.id)c.byProfile.delete(r.key);
}
function remove(c,room,row){
  row.left=true;row.connected=false;
  if(c.byProfile.get(row.key)===room.id)c.byProfile.delete(row.key);
  if(!room.match)room.people=room.people.filter(human);
  room.rev++;
  if(!roster(room).some(human))forget(c,room);
}
function sweep(c,now){
  if(now<c.gc)return;
  c.gc=now+1000;
  for(const room of c.rooms.values()){
    if(now-room.pulse>REMOVE||room.done&&now-room.done>45000)forget(c,room);
  }
}
export function invitation(cache,key,now){
  const c=cache.cups;
  if(!c)return null;
  sweep(c,now);
  const room=c.rooms.get(c.invite);
  if(!room||now-room.pulse>OFFLINE||room.start<=now||room.match||room.people.length>=room.slots||c.byProfile.has(key))return null;
  return {id:room.id,game:room.game,format:room.format,count:room.people.length,slots:room.slots,
    cpu:room.fill,starts:room.start,now,required:need(room)+room.start-now,mixed:room.mixed};
}
function profile(db,a,cmd,now){
  const w=wardrobe(db,a),isStudent=a.role==='student';
  return {key:a.key,group:isStudent?a.group:cmd.level==='6B'?'6B':'3A',
    role:a.role,team:a.group,girl:a.girl,
    // El usuario puede cambiar el día en el patio. Solo viaja el tipo
    // de uniforme de ese día. La variante y el oro salen de su perfil.
    uniform:[0,2,4,6].includes(cmd.uniform)&&['student','guest'].includes(a.role)
      ?cmd.uniform+Number(a.girl):null,characterId:a.role==='staff'||a.role==='teacher'?a.characterId:'',
    alias:a.alias,gear:w.gear,pet:w.pet,gold:w.gold,seen:now,connected:true,
    seat:crypto.randomUUID(),ack:0,expires:now+left(cmd.remaining)};
}
function prepare(c,room,now){
  room.people=room.people.filter(r=>{
    if(r.expires>=now+need(room)-1500&&now-r.seen<OFFLINE)return true;
    if(c.byProfile.get(r.key)===room.id)c.byProfile.delete(r.key);
    return false;
  });
  if(!room.people.length||!room.fill&&room.people.length<2){forget(c,room);return false;}
  if(c.invite===room.id)c.invite=null;
  const profiles=room.people.slice();
  if(room.fill)while(profiles.length<room.slots){
    const i=profiles.length,j=(i+room.seed)%LIMIT;
    profiles.push({cpu:true,girl:!!(j%2),group:i%2?'3A':'6B',role:'cpu',alias:names[j],gear:suits[j],pet:'',gold:false});
  }
  room.match=rules.newGame({...room,profiles});
  room.start=now;room.rev++;room.people=null;
  return true;
}
// El reloj nace en el servidor. Una sala se simula una sola vez hasta el
// último paso común, aunque lleguen entradas de doce dispositivos a la vez.
function pump(c,room,now,db){
  if(!room||!c.rooms.has(room.id))return false;
  if(now-room.pulse>REMOVE||room.done&&now-room.done>45000){forget(c,room);return false;}
  room.pulse=now;
  if(!room.match){
    for(const r of room.people.slice())if(now-r.seen>OFFLINE)remove(c,room,r);
    if(!room.people.length)return false;
    if(now>=room.start&&!prepare(c,room,now))return false;
  }
  const m=room.match;
  if(!m)return true;
  const target=now-room.start-GRACE;
  const people=m.rows.filter(human);
  while(m.phase!=='done'&&m.elapsed+M.STEP<=target){
    const tick=room.start+GRACE+m.elapsed+M.STEP;
    let count=0;
    for(const row of people){
      if(row.left)continue;
      const lag=tick-row.seen;
      if(lag>REMOVE||tick>=row.expires){remove(c,room,row);continue;}
      if(lag>STOP&&(row.input.x||row.input.f||row.input.jump))row.input={x:0,f:0,jump:false};
      if(row.connected&&lag>OFFLINE){
        row.connected=false;room.rev++;
        if(m.stage!==0&&m.phase==='play'&&!row.p.out)row.p.out=Math.max(1,m.t);
      }
      if(row.connected)count++;
    }
    // Sin jugadores que sostengan el reloj no se reproducen minutos
    // ausentes ni se adjudica la Copa a una CPU.
    if(!count){forget(c,room);return false;}
    rules.advance(m);
  }
  if(m.phase==='done'){
    room.done||=now;
    issueAwards(db,room,now);
  }
  return true;
}
function rosterView(room,me){
  return roster(room).map((r,i)=>{
    const anonymize=me.role==='guest'&&!r.cpu&&r!==me;
    return {alias:anonymize?'Jugador '+(i+1):r.alias,cpu:!!r.cpu,girl:r.girl,gold:r.gold,uniform:r.uniform,
      group:anonymize?'3A':r.team||r.group,role:anonymize?'student':r.role,
      characterId:anonymize?'':r.characterId||'',gear:r.gear,pet:r.pet,left:!!r.left,online:r.connected};
  });
}
const quant=n=>Math.round(n*100);
function motion(r){
  const p=r.p;
  return [quant(p.x),quant(p.y),quant(p.z),quant(p.dir),quant(p.vy),
    (p.on?1:0)|(p.out?2:0)|(p.finish?4:0)|(!r.connected?8:0),quant(p.walk),quant(p.pace),quant(p.spin),quant(p.land),
    ...(p.door?[0,p.door.at]:p.out?[p.out]:[])];
}
function mine(p){
  const own={};
  for(const k of Object.keys(p))own[k]=typeof p[k]==='number'?Math.round(p[k]*1000)/1000:p[k];
  return own;
}
function snapshot(room,me,cmd,now,db,a){
  const m=room.match,share=cmd.rev!==room.rev||cmd.op!=='frame';
  const out={id:room.id,now,game:room.game,format:room.format,mixed:room.mixed,friends:room.friends,
    slot:roster(room).indexOf(me),host:host(room)===me,ack:me.ack,rev:room.rev,group:me.group,
    phase:m?.phase||'lobby'};
  if(cmd.op!=='frame')out.seat=me.seat;
  if(share)out.roster=rosterView(room,me);
  if(!m)return {...out,starts:room.start,slots:room.slots,fill:room.fill};
  const {stage,t,round,limit,locked,end,index,ring,phase}=m;
  Object.assign(out,{stage,t,round,limit,locked,end,index,elapsed:m.elapsed});
  if(phase==='result'||phase==='done'){
    out.results=m.rows.map(r=>r.last&&!r.left?{rank:r.last.rank,win:r.last.win,place:r.place,
      total:r.total,finished:r.last.finished,time:r.last.time}:null);
    out.report=me.last;out.mastered=me.mastered;out.feedback=me.feedback;out.points=me.role==='guest'?0:me.points;
    if(phase==='done')out.wallet=wardrobe(db,a);
    return out;
  }
  out.p=mine(me.p);
  out.moves=m.rows.map(r=>r===me?null:motion(r));
  if(stage===2)Object.assign(out,{ring,note:m.factorNote,pulse:m.announce});
  const q=me.q,qv=round*100+q.index;
  out.qv=qv;
  if(cmd.qv!==qv||share)out.q={text:q.text,options:q.options,index:q.index};
  if(me.feedback&&t-me.feedback.time<=2000)out.feedback=me.feedback;
  // La solución privada solo se descubre tras el cierre o tras fallar
  // una decisión propia. No se entregan al cliente las operaciones de los demás.
  if(stage===0&&me.p.mistakes)out.help=q.answer;
  if(stage===1&&locked)out.safe=m.board.value;
  if(stage===2&&me.p.out&&me.review&&t-me.review.time<2000)out.review=me.review;
  return out;
}
function accept(me,cmd,m){
  if(!Number.isSafeInteger(cmd.seq)||cmd.seq<1||cmd.seq<=me.ack)return;
  me.ack=cmd.seq;
  if(!m||m.phase!=='play'||cmd.round!==m.round||me.p.out||me.p.finish)return;
  const axis=v=>Number.isFinite(v)?M.clamp(v,-1,1):0;
  const u=me.input;
  u.x=axis(cmd.x);u.f=axis(cmd.f);
  if(cmd.jump===true)u.jump=true;
  if(m.stage===2&&cmd.choice===m.index&&Number.isInteger(cmd.pick)&&cmd.pick>=0&&cmd.pick<3){
    u.choice=cmd.choice;u.pick=cmd.pick;
  }
}
function otherMatch(cache,a,now){
  const m=cache.match;
  return m&&m.phase!=='end'&&(!m.endAt||m.endAt>now)&&m.players.has(a.session);
}
export function handleCup(cache,db,a,cmd,now){
  const c=state(cache);
  sweep(c,now);
  const {op}=cmd;
  const prev=c.rooms.get(c.byProfile.get(a.key));
  if(op==='info'){
    const room=prev&&pump(c,prev,now,db)&&prev;
    return {wallet:wardrobe(db,a),settings:levels(db),teacher:a.role==='teacher'?a.group:'',
      invite:invitation(cache,a.key,now),resume:room&&rowFor(room,a.key)?{id:room.id,game:room.game,format:room.format}:null};
  }
  if(op==='buy'||op==='equip')return dress(db,a,cmd,now);
  if(op==='settings')return setLevel(db,a,cmd);
  let room=c.rooms.get(cmd.id);
  if(op==='solo'||op==='create'||op==='join'){
    if(otherMatch(cache,a,now))return {issue:'busy'};
    if(prev&&pump(c,prev,now,db)&&rowFor(prev,a.key)){
      if(!prev.done)return {issue:'already',resume:{id:prev.id,game:prev.game,format:prev.format}};
      remove(c,prev,rowFor(prev,a.key));
    }
    if(op==='join'){
      if(!room||!room.friends||room.start<=now||!pump(c,room,now,db)||room.match)return {issue:'late'};
      if(room.people.length>=room.slots)return {issue:'full'};
      if(!okTime(room,cmd.remaining,now))return {issue:'time'};
    }else{
      const friends=op==='create';
      if(!['cup',...GAMES].includes(cmd.game)||!['normal','flash','short'].includes(cmd.format)||
        (cmd.game==='cup'&&cmd.format==='short'))return {issue:'invalid'};
      if(friends){
        const open=c.rooms.get(c.invite);
        if(open&&open.start>now&&now-open.pulse<=OFFLINE)return {issue:'invite',invite:invitation(cache,a.key,now)};
        if(now<c.next)return {issue:'wait'};
      }
      const slots=Number.isInteger(cmd.slots)?M.clamp(cmd.slots,2,LIMIT):LIMIT;
      room={id:crypto.randomUUID(),rev:0,pulse:now,friends,game:cmd.game,format:cmd.format,mixed:cmd.mixed===true,
        slots,fill:!friends||cmd.fill!==false,people:[],seed:crypto.getRandomValues(new Uint32Array(1))[0],
        settings:levels(db),start:now};
      const slack=left(cmd.remaining)-need(room);
      if(slack<(friends?1300:0))return {issue:'time'};
      if(friends){room.start+=Math.min(20000,slack-350);c.invite=room.id;c.next=now+3500;}
      c.rooms.set(room.id,room);
    }
    const p=profile(db,a,cmd,now);
    room.people.push(p);room.rev++;c.byProfile.set(a.key,room.id);
    if(!room.friends)prepare(c,room,now);
    return snapshot(room,rowFor(room,a.key),cmd,now,db,a);
  }
  if(!room||room!==prev||!pump(c,room,now,db))return {issue:'closed'};
  let me=rowFor(room,a.key);
  if(!me)return {issue:'closed'};
  if(op==='resume'){
    const leftMs=left(cmd.remaining);
    if(leftMs<need(room)-(room.match?.elapsed||0)+Math.max(0,room.start-now)&&!room.done)return {issue:'time'};
    me.seat=crypto.randomUUID();me.ack=0;me.expires=now+leftMs;
    me.input={x:0,f:0,jump:false};
  }else if(!cmd.seat||cmd.seat!==me.seat)return {issue:'other'};
  if(op==='leave'){remove(c,room,me);return {left:true};}
  me.seen=now;
  if(!me.connected){me.connected=true;room.rev++;}
  if(op==='start'&&!room.match&&host(room)===me){
    if(!room.fill&&room.people.length<2)return {issue:'waiting'};
    if(!prepare(c,room,now))return {issue:'closed'};
    me=rowFor(room,a.key);
    if(!me)return {issue:'time'};
  }
  if(op==='skip'&&!room.friends&&room.match&&rules.skip(room.match)){
    if(room.match.phase==='done'){room.done=now;issueAwards(db,room,now);}
  }
  if(op==='frame')accept(me,cmd,room.match);
  return snapshot(room,me,cmd,now,db,a);
}
