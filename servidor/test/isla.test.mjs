import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {testEnv} from './test-db.mjs';
import api from '../src/sala.mjs';
import {SalaEscolar} from '../src/worker.mjs';
import {N,H,cell,buildable} from '../src/isla-base.mjs';

const origin='https://user58381.github.io';
const digest=s=>createHash('sha256').update(s).digest('hex');
const teacherId='DOC'+'A'.repeat(24),visit='INV-'+'0'.repeat(8);
const pos=[4850,400,5750,345,3,13],spot=cell(48,4,53);
const move={action:'sync',room:'outside',dir:'up',x:302,y:530};
async function school(){
  const env=testEnv([
    {classId:'3A',rows:[{id:'ID00000001',displayName:'Sol',characterId:'sol',avatar:'girl'}]},
    {classId:'6B',rows:[{id:'ID00000002',displayName:'Mar',avatar:'boy'}]}
  ],{TEACHER_ACCESS:JSON.stringify({'3A':digest(teacherId)}),GUEST_ACCESS:digest(visit)});
  async function send(body,from=origin,to=env){
    const res=await api.fetch(new Request('https://sala.test/api/sala',{method:'POST',headers:{Origin:from},body:JSON.stringify(body)}),to);
    return res.json();
  }
  const join=studentId=>send({action:'join',studentId,avatar:'boy'});
  const a=await join('ID00000001'),b=await join('ID00000002');
  assert.equal(a.isla,1);assert.equal(b.isla,1);
  const view=(user,rev=0,to=env)=>send({...move,token:user.token,island:{v:1,rev,pos}},origin,to);
  const edit=(user,...edits)=>send({action:'islandEdit',token:user.token,edits});
  return {env,join,a,b,send,view,edit};
}
test('isla · obra de un grupo visible para el otro, después de volver a entrar y de dormir la sala',async()=>{
  const {env,join,a,b,send,view,edit}=await school();
  assert.deepEqual((await view(a)).island.changes,[]);
  const first=await edit(a,[spot,5,0],[spot+1,28,0]);
  assert.deepEqual(first.receipts,[[spot,5,1,1,0],[spot+1,28,1,2,0]]);
  assert.deepEqual((await view(b)).island.changes,[[spot,5,0,1],[spot+1,28,0,2]]);
  assert.deepEqual((await view(b,2)).island.changes,[]);
  const again=await join('ID00000001');
  const boot={...env,DB:{...env.DB}};
  const state=(await view(again,0,boot)).island;
  assert.deepEqual(state.changes,[[spot,5,1,1],[spot+1,28,1,2]]);
  assert.ok(!JSON.stringify(state).includes(a.profileKey));
  assert.ok(!JSON.stringify(state).includes('ID00000001'));
  assert.equal((await edit(a,[spot,0,2])).code,'expired');
  assert.equal((await edit(again,[spot,0,2])).rev,3);
  assert.deepEqual((await view(b,2)).island.changes,[[spot,0,0,3]]);
  assert.deepEqual((await view(b)).island.changes,[[spot+1,28,0,2]]);
  assert.equal((await send({...move,token:b.token})).island,undefined);
  for(const name of ['sala_game_scores','sala_court_tree','sala_holiday_2026','sala_gold_2026','sala_awards'])
    assert.equal(env.DB.prepare('SELECT COUNT(*) n FROM '+name).first().n,0);
});
test('isla · dos jugadores comparten el terreno, los reintentos y los conflictos respetan la propiedad',async()=>{
  const {a,b,view,edit,join,send}=await school();
  const [one,two]=await Promise.all([edit(a,[spot,4,0]),edit(b,[spot,9,0])]);
  const [winner,other,kind]=one.receipts[0][4]===0?[a,b,4]:[b,a,9];
  assert.deepEqual([one.rev,two.rev],[1,1]);
  assert.equal((await edit(winner,[spot,kind,0])).rev,1);
  const fake=await send({action:'islandEdit',token:other.token,teacher:true,role:'teacher',edits:[[spot,0,1]]});
  assert.equal(fake.receipts[0][4],2);
  const r=await edit(other,[spot,1,1],[spot+1,7,0]);
  assert.deepEqual(r.receipts,[[spot,kind,0,1,2],[spot+1,7,1,2,0]]);
  const t=await join(teacherId);assert.ok((await view(t)).island.moderate);
  assert.equal((await edit(t,[spot,0,2])).rev,3);
  assert.equal((await edit(winner,[spot,kind,0])).receipts[0][4],1);
  assert.equal((await edit(other,[spot,11,3])).rev,4);
  assert.equal((await edit(t,[spot,0,2])).receipts[0][4],1);
  assert.equal((await view(winner)).island.changes.at(-1)[1],11);
});
test('isla · centro libre, celdas válidas, acceso escolar y límite de escritura',async()=>{
  const {env,join,a,send,view,edit}=await school();
  const guest=await join(visit);
  assert.equal((await view(guest)).island.edit,false);
  assert.equal((await edit(guest,[spot,9,0])).code,'forbidden');
  assert.equal((await send({action:'islandEdit',token:a.token,edits:[[spot,9,0]]},'https://otro.test')).code,'forbidden');
  for(const invalid of [[-1,2,0],[N*N*H,1,0],[cell(48,4,57),2,0],[cell(48,3,52),7,0],[cell(51,6,49),7,0],
    [spot+1,33,0],[spot+1,-1,0],[spot+1,1,-1],[spot+1,3.1,0],[spot,3,0],[spot+2,'texto',0],[spot+2,1],null])
    assert.equal((await edit(a,[spot,2,0],invalid)).code,'invalid_request');
  assert.equal((await view(a)).island.rev,0);
  const rows=Array.from({length:33},(_,i)=>[cell(23+i,30,70),4,0]);
  assert.equal((await edit(a,...rows)).code,'invalid_request');
  assert.ok((await edit(a,...rows.slice(0,16))).ok);assert.ok((await edit(a,...rows.slice(16,32))).ok);
  assert.equal((await edit(a,...rows.slice(0,16))).code,'rate_limited');
  assert.equal(env.DB.prepare('SELECT COUNT(*) n FROM sala_isla').first().n,32);
});
test('isla · movimiento entre salones, WebSocket compacto y retirada al salir de la maquinita',async()=>{
  const {env,a,b,send,view,edit}=await school();
  await send({...move,token:a.token,gold:true,room:'classroom',island:{v:1,rev:0,pos}});
  await edit(a,[spot,22,0]);
  const room=Object.assign(Object.create(SalaEscolar.prototype),{env,connections:new WeakMap()});
  const sock={send(t){this.data=JSON.parse(t)},deserializeAttachment(){},serializeAttachment(){},close(){}};
  await room.webSocketMessage(sock,JSON.stringify({...move,compact:1,token:b.token,island:{v:1,rev:0,pos}}));
  const scene=sock.data.island;assert.equal(scene.people.length,1);
  assert.deepEqual(scene.people[0].slice(0,7),[a.playerId,...pos]);assert.equal(scene.people[0].at(-1),1);
  assert.equal(scene.changes[0][1],22);assert.ok(!JSON.stringify(scene).includes(a.token));
  await send({...move,token:a.token});assert.deepEqual((await view(b,1)).island.people,[]);
});
test('isla · páginas sin huecos, incluso si cambia una celda mientras se descarga el mundo',async()=>{
  const {env,a,b,view,edit}=await school();
  const start=cell(2,25,10),add=env.DB.prepare('INSERT INTO sala_isla(cell,kind,owner,rev) VALUES(?,5,?,?)');
  let count=0;
  env.DB.transaction(()=>{
    for(let k=start;count<550;k++)if(buildable(k))add.bind(k,'owner',++count).run();
  });
  const first=(await view(a)).island;
  assert.equal(first.changes.length,512);assert.ok(first.more);assert.equal(first.rev,512);
  await edit(b,[spot,8,0]);
  const next=(await view(a,first.rev)).island;
  assert.equal(next.changes.length,39);assert.equal(next.more,false);assert.equal(next.rev,551);
  assert.equal(next.changes.at(-1)[0],spot);
  const reset=(await view(a,9999)).island;assert.ok(reset.reset);assert.deepEqual(reset.changes,first.changes);
});
