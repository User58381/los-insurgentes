// Partidas efímeras del mismo Durable Object del patio. Los identificadores
// corresponden a la sesión autenticada, nunca a un ID escolar del mensaje.
import { MIN_PLAYERS, MAX_PLAYERS, createGame, control, advance, view } from './pinata-motor.mjs';

const LOBBY=40000, LIFE=12*60000;
const room=cache=>cache.pinatas??=new Map();
const player=(m,id)=>m.people.findIndex(p=>p.id===id&&!p.left);
const allowed=(m,id)=>!m.guests||m.guests.has(id);

function remove(cache,m,slot){
  if(m.game){
    m.people[slot].left=m.game.rows[slot].left=true;
    m.game.rows[slot].think=m.game.t;
  }else m.people.splice(slot,1);
  m.rev++;
  if(!m.people.some(p=>!p.cpu&&!p.left))room(cache).delete(m.id);
}

export function leavePinata(cache,id){
  if(!cache.pinatas)return;
  for(const m of cache.pinatas.values()){
    const slot=player(m,id);
    if(slot>=0)remove(cache,m,slot);
    m.guests?.delete(id);
  }
}

function clean(cache,now){
  for(const [key,m] of room(cache)){
    if(now>=m.expires)room(cache).delete(key);
  }
}
export function pinataInvites(cache,id,now){
  if(!cache.pinatas?.size)return [];
  clean(cache,now);
  const open=[];
  for(const m of cache.pinatas.values()){
    if(player(m,id)>=0)return [];
    if(!m.game&&now<m.deadline&&m.people.length<MAX_PLAYERS&&allowed(m,id))
      open.push({id:m.id,host:m.people[0].id,group:m.group,size:m.people.length});
  }
  return open.slice(-8).reverse();
}

function person(actor){
  const {id,group,role,girl,gold,characterId}=actor;
  return {id,group,role,girl,gold,characterId,seq:0,attempts:0};
}

function start(m,now,classmates){
  const pool=classmates(m.group,m.people);
  for(const child of pool){
    if(m.people.length>=MIN_PLAYERS)break;
    m.people.push({...child,cpu:true,role:'student'});
  }
  m.rev++;
  m.start=now;
  m.game=createGame(crypto.getRandomValues(new Uint32Array(1))[0],m.group,m.people);
}

function snapshot(m,slot,rev,now){
  const state={id:m.id,slot,group:m.group,rev:m.rev,ack:m.people[slot].seq};
  if(rev!==m.rev){
    const guest=m.people[slot].group==='G';
    state.roster=m.people.map(p=>{
      const hide=guest&&p.group!=='G';
      return {id:p.id,group:p.group,girl:p.girl,cpu:!!p.cpu,gold:!!p.gold,
        ...(!hide?{characterId:p.characterId,role:p.role}:{})};
    });
  }
  if(!m.game)return {...state,phase:'lobby',wait:m.deadline-now};
  const me=m.people[slot];
  return {...state,seed:m.game.seed,...view(m.game,slot),
    ...(me.solved?{solved:true}:{}),...(me.attempts?{attempts:me.attempts}:{})};
}

function answer(m,slot,input,now,reward){
  const p=m.people[slot],q=m.game?.questions?.[slot];
  if(!q||!Number.isInteger(input.choice)||input.choice<0||input.choice>2)return {issue:'wait'};
  const rows=m.game.rows;
  if(q.choices[input.choice]!==rows[slot].count+rows[q.mate].count){
    if(!p.solved&&(!p.tried||now-p.tried>=550)){p.attempts++;p.tried=now;}
    return {};
  }
  if(!p.solved&&p.tried&&now-p.tried<550)return {issue:'wait'};
  // Un único recibo del servidor por partida y perfil, también si se
  // perdió la respuesta HTTP. Nunca publicar esta clave en action:score.
  const receipt=p.limited?{limited:true,added:0}:reward(m.receipt);
  if(receipt.limited)p.limited=true;
  p.solved=true;
  return {receipt};
}

export function handlePinata(cache,actor,input,now,classmates,reward){
  const {op,id}=input,who=actor.id;
  const book=room(cache);
  if(op!=='frame')clean(cache,now);
  if(op==='list')return {invites:pinataInvites(cache,who,now)};
  let m=book.get(id);
  if(op==='solo'||op==='create'||op==='join'){
    const current=[...book.values()].find(x=>player(x,who)>=0);
    if(current){
      const i=player(current,who);
      if(!current.people[i].solved){
        if(!current.game&&now>=current.deadline)start(current,now,classmates);
        if(current.game)advance(current.game,now-current.start);
        return snapshot(current,i,null,now);
      }
      remove(cache,current,i);
    }
    if(op==='join'){
      if(!m||m.game||now>=m.deadline||!allowed(m,who))return {issue:'closed'};
      if(m.people.length>=MAX_PLAYERS)return {issue:'full'};
      m.people.push(person(actor));m.rev++;
    }else{
      if(!['3A','6B'].includes(input.group))return {issue:'group'};
      if(input.guests!==undefined&&(!Array.isArray(input.guests)||!input.guests.length||
          input.guests.length>=MAX_PLAYERS||input.guests.some(k=>typeof k!=='string'||!/^[0-9a-f]{24}$/.test(k))))
        return {issue:'guests'};
      if(book.size>=128)return {issue:'full'};
      if(op==='create'){
        const rate=cache.pinataRate??=new Map();
        for(const [k,until] of rate)if(until<=now)rate.delete(k);
        if(rate.has(who))return {issue:'soon'};
        rate.set(who,now+8000);
      }
      m={id:crypto.randomUUID(),receipt:crypto.randomUUID(),people:[person(actor)],rev:1,
        guests:input.guests?new Set(input.guests):null,group:input.group,
        deadline:now+LOBBY,expires:now+LIFE};
      if(op==='solo')start(m,now,classmates);
      book.set(m.id,m);
    }
    return snapshot(m,player(m,who),null,now);
  }
  if(!m||now>=m.expires)return {issue:'closed'};
  const slot=player(m,who);
  if(slot<0)return {issue:'closed'};
  if(op==='leave'){remove(cache,m,slot);return {left:true};}
  if(op==='start'&&slot!==0)return {issue:'host'};
  if(!m.game&&(op==='start'||now>=m.deadline))start(m,now,classmates);
  let result;
  if(m.game){
    advance(m.game,now-m.start);
    const p=m.people[slot];
    if(op==='frame'&&Number.isSafeInteger(input.seq)&&input.seq>p.seq){
      p.seq=input.seq;
      control(m.game,slot,input);
    }
    if(op==='answer')result=answer(m,slot,input,now,reward);
  }
  return {...snapshot(m,slot,input.rev,now),...result};
}
