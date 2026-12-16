import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import api from '../src/sala.mjs';
import { SalaEscolar } from '../src/worker.mjs';
import { testEnv } from './test-db.mjs';

const pass = 'INV-' + 'A'.repeat(8);
const digest = code => createHash('sha256').update(code).digest('hex');
const login = {action:'join', studentId:pass, avatar:'girl'};
const move = {action:'sync', room:'outside', x:605, y:285, dir:'right'};
const award = (token, key='trompo-win') => ({action:'score',token,key,eventId:crypto.randomUUID()});
const student = {action:'join',studentId:'ID00000001'};
function school(options) {
  const env = testEnv([
    {classId:'3A',rows:[{id:student.studentId,displayName:'Nube',characterId:'nube'}]},
    {classId:'6B',rows:[{id:'ID00000002',displayName:'Luna',characterId:'s6b-01'}]}
  ], {GUEST_ACCESS:digest(pass), PROFILES:{'6B':[['','Luna',1,'s6b-01']]}, ...options});
  async function send(body,status=200) {
    const response = await api.fetch(new Request('https://escuela.test/api/sala', {
      method:'POST',headers:{Origin:'https://user58381.github.io'},body:JSON.stringify(body)
    }),env);
    const data = await response.json();
    assert.equal(response.status, status, data.code);
    return data;
  }
  return {env,send};
}

test('un pase, avatares y perfiles simultáneos e independientes, sin padrón ni permisos de edición',async () => {
  const {env,send}=school();
  const sibling=await send(student);
  await send({...move,token:sibling.token,gold:true});
  const [a,b]=await Promise.all([send({...login,studentId:pass.toLowerCase(),role:'teacher',characterId:'angel'}),send({...login,avatar:'boy'})]);
  for (const attr of ['token','profileKey','playerId','displayName']) assert.notEqual(a[attr],b[attr]);
  assert.match(a.displayName,/^Invitada ⭐ \d{4}$/);assert.match(b.displayName,/^Invitado ⭐ \d{4}$/);
  assert.equal(a.avatar,'girl');assert.equal(b.avatar,'boy');
  const first=await send({...move,token:a.token,avatar:'boy',gold:true});
  assert.equal(first.players[0].gold,true);
  const other=await send({...move,token:b.token,greeting:'hola'});
  const resumed=await send({action:'resume',token:a.token});
  for(const session of [a,b,resumed]){
    assert.equal(session.role,'guest');assert.equal(session.group,'G');
    assert.equal(session.characterId,null);assert.deepEqual(session.classmates,[]);
    assert.equal(session.cloud,null);
  }
  assert.equal(other.players.find(p=>p.playerId===a.playerId).avatar,'girl');
  assert.equal(other.players.find(p=>p.playerId===a.playerId).gold,undefined);
  assert.equal(resumed.onlineCount,3);
  // Use the Worker adapter's actual WebSocket compaction and hibernation logic.
  const room=Object.assign(Object.create(SalaEscolar.prototype),{env,connections:new WeakMap()});
  const socket={send(s){this.data=JSON.parse(s);},serializeAttachment(){},deserializeAttachment(){}};
  await room.webSocketMessage(socket,JSON.stringify({...move,token:a.token,compact:1}));
  assert.equal(socket.data.moves.length,2);
  for(const value of [a,b,resumed,first,other,socket.data]){
    const text=JSON.stringify(value);
    for(const hidden of ['Nube','nube','Luna','s6b-01',pass,sibling.alias,sibling.token,sibling.profileKey])
      assert(!text.includes(hidden));
  }
  const regular=await send({...move,token:sibling.token});
  assert.equal(regular.players.filter(p=>p.role==='guest').length,2);
  assert.equal(regular.online.find(p=>p.playerId===sibling.playerId).displayName,'Nube');
  assert.equal((await send({action:'editor',token:a.token},403)).code,'teacher_only');
  assert.deepEqual((await send({action:'save',token:a.token,save:{}},200)).saved,{error:'guest'});
  await send({action:'leave',token:a.token,save:{}});
  assert.equal(env.DB.prepare('SELECT COUNT(*) AS n FROM sala_progress').first().n,0);
  assert.equal((await send({...move,token:a.token},401)).code,'expired');
  assert.equal((await send({...move,token:b.token})).onlineCount,2);
});

test('cambiar o retirar el pase revoca visitas. Los errores del pase no bloquean a alumnos', async () => {
  const {send,env} = school();
  for(const bad of [undefined,pass,'{',digest('otro')]){
    env.GUEST_ACCESS=bad;assert.equal((await send(login,401)).code,'invalid_id');
  }
  env.GUEST_ACCESS=digest(pass);
  await send({...login,group:'3A'},401);
  await send({...login,avatar:'angel'},400);
  const {token}=await send(login);
  env.GUEST_ACCESS=digest('distinto');
  for(const input of [move,award(token),{action:'resume'},{action:'editor'}])
    assert.equal((await send({...input,token},401)).code,'expired');
  for(let i=0;i<8;i++)await send(login,401);
  await send(login,429);
  assert.equal((await send(student)).group,'3A');
  assert.deepEqual((await send({action:'totals'})).totals,{'3A':0,'6B':0});
});

test('una ruleta por premio nuevo, con ambos grupos y reintentos sin cambiar el destino',async t=>{
  const {env,send}=school();
  const guest=await send(login), token=guest.token;
  const sibling=await send(student);
  await send(award(sibling.token));
  const first={...award(token),group:'6B',points:9999,role:'teacher'};
  let spins=0;
  const random=crypto.getRandomValues.bind(crypto);
  t.mock.method(crypto,'getRandomValues',arr=>arr.length===1?arr.fill(spins++===0?127:128):random(arr));
  const [a,b]=await Promise.all([send(first),send(first)]);
  assert.deepEqual([a.added,b.added].sort((x,y)=>x-y),[0,20]);
  assert.deepEqual(a.spin,{id:first.eventId,group:'3A',points:20});
  assert.deepEqual(a.spin,b.spin);
  const additional=await send(award(token,'challenge:romina'));
  assert.equal(spins,2);
  assert.equal(additional.spin.group,'6B');assert.equal(additional.spin.points,80);
  const duplicate=await send(award(token,'challenge:romina'));
  assert.equal(duplicate.added,0);assert.equal(duplicate.spin,undefined);
  assert.equal(duplicate.personalPoints,100);
  assert.deepEqual(duplicate.totals,{'3A':40,'6B':80});
  assert.equal((await send({action:'resume',token})).personalPoints,100);
  assert.equal((await send({...move,token:sibling.token})).personalPoints,20);
  await send(award(token,'goal'),400);
  await send(award(token,'fake'),400);
  const later=Date.now()+2*3600000+10;
  t.mock.method(Date,'now',()=>later);
  await send({action:'resume',token},401);
  const newVisit=await send(login);
  assert.equal(newVisit.personalPoints,0);
  assert.deepEqual(newVisit.totals,duplicate.totals);
  assert.equal(env.DB.prepare('SELECT COUNT(*) AS n FROM sala_guest_awards').first().n,0);
});

test('los aciertos rápidos no agotan los premios mayores de los invitados',async()=>{
  const {send}=school();
  const {token}=await send(login);
  const step=()=>award(token,'play:step:memoangel');
  for(let n=0;n<25;n++) assert.equal((await send(step())).added,5);
  for(let n=0;n<24;n++) assert.equal((await send(award(token,'play:challenge:memoangel'))).added,80);
  assert.equal((await send(award(token),429)).code,'rate_limited');
  for(let n=49;n<80;n++) assert.equal((await send(step())).added,5);
  assert.equal((await send(step(),429)).code,'rate_limited');
});

test('un solo giro de teatro agrupa todos los niveles recién conseguidos',async()=>{
  const {send}=school();
  const {token}=await send(login);
  const performance=level=>send(award(token,'theater:'+level));
  assert.equal((await performance(50)).spin.points,10);
  assert.equal((await performance(90)).spin.points,20);
  assert.equal((await performance(75)).spin,undefined);
  const b=await send(login);
  const top=await send(award(b.token,'theater:90'));
  assert.equal(top.spin.points,30);
  assert.equal(top.totals['3A']+top.totals['6B'],60);
});

test('el invitado recibe el giro del gol aunque otro jugador lo registre primero',async t=>{
  let now=Date.now();t.mock.method(Date,'now',()=>now);
  const {send}=school();
  const a=await send(login), b=await send(student);
  const shot=await send({...move,token:a.token,ballKick:{revision:0,dir:'right'}});
  now=shot.world.ball.goalAt+1;
  const sees=await send({...move,token:b.token});
  assert.equal(sees.world.lastGoal.spin,undefined);
  assert.equal(sees.personalPoints,0);
  const result=await send({...move,token:a.token});
  const spin=result.world.lastGoal.spin;
  assert.equal(result.world.lastGoal.by,a.playerId);
  assert.equal(spin.points,20);
  assert.equal(result.personalPoints,20);
  assert.equal(result.totals[spin.group],20);
  assert.equal(result.totals['3A']+result.totals['6B'],20);
  const next=await send({...move,token:a.token});
  assert.deepEqual(next.world.lastGoal.spin,spin);
  assert.deepEqual(next.totals,result.totals);
});
