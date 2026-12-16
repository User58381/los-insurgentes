import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import api from '../src/sala.mjs';
import { testEnv } from './test-db.mjs';

// Deliberately artificial IDs for this in-memory school only.
const dummy = letter => 'DOC' + letter.repeat(24);
const digest = id => createHash('sha256').update(id).digest('hex');
const access = (a = 'A', b = 'B') => JSON.stringify({'3A':digest(dummy(a)), '6B':digest(dummy(b))});
const students = [
  {classId:'3A', rows:[{id:'ID00000001', displayName:'Sol', characterId:'sol', avatar:'girl'}]},
  {classId:'6B', rows:[{id:'ID00000002', displayName:'Luna', characterId:'s6b-01', avatar:'girl'}]}
];
const move = {action:'sync', room:'outside', x:605, y:285, dir:'right'};
const join = studentId => ({action:'join', studentId});
const score = (token, key = 'trompo-win') => ({action:'score', token, key, eventId:crypto.randomUUID()});
function school(options) {
  const env = testEnv(students, {TEACHER_ACCESS:access(), ...options});
  async function send(input, status = 200) {
    const request = new Request('https://sala.test/api/sala', {
      method:'POST', headers:{Origin:'https://user58381.github.io'}, body:JSON.stringify(input)
    });
    const response = await api.fetch(request, env);
    const data = await response.json();
    assert.equal(response.status, status, data.code);
    return data;
  }
  return {env, send};
}

test('cada docente entra y recupera su propio perfil aunque no haya conexión con las listas', async t => {
  const network = t.mock.method(globalThis, 'fetch', async () => { throw Error('offline'); });
  const {env, send} = school({SCHOOL_CONFIG:JSON.stringify({
    key:'0'.repeat(64), sources:{'3A':'unusedA','6B':'unusedB'}, profiles:{}
  })});
  for (const [letter, group, characterId, displayName] of [
    ['A','3A','angel','Maestro Ángel'], ['B','6B','emilio','Maestro Emilio']
  ]) {
    const session = await send({...join(' ' + dummy(letter).toLowerCase() + ' '), role:'student', characterId:'otro'});
    const resumed = await send({action:'resume', token:session.token});
    for (const actor of [session, resumed]) {
      assert.equal(actor.playerId, session.playerId);
      assert.equal(actor.staffGold, 1);
      assert.equal(actor.role, 'teacher');
      assert.equal(actor.group, group);
      assert.equal(actor.characterId, characterId);
      assert.equal(actor.displayName, displayName);
      assert.equal(actor.avatar, 'boy');
      assert.equal(actor.online.find(p => p.playerId === actor.playerId).role, 'teacher');
    }
    assert.deepEqual(await send({action:'editor', token:session.token}), {ok:true, role:'teacher', group, characterId});
    const stored = JSON.stringify(env.DB.prepare('SELECT * FROM sala_sessions').all().results);
    for (const secret of [dummy(letter), digest(dummy(letter)), session.token]) assert(!stored.includes(secret));
  }
  assert.equal(network.mock.callCount(), 0);
  assert.equal((await send({...join(dummy('A')),group:'6B'},401)).code, 'invalid_id');
});

test('la presencia identifica al maestro sin exponer sus credenciales ni admitir privilegios del cliente', async () => {
  const {send} = school();
  const teacher = await send(join(dummy('A')));
  const fake = {role:'teacher', teacher_revision:digest(dummy('A')).slice(0,32), characterId:'angel'};
  const student = await send({...join('ID00000001'), ...fake});
  assert.equal(student.role, undefined);
  assert.equal(student.characterId, 'sol');
  assert.equal((await send({action:'editor', token:student.token, ...fake},403)).code, 'teacher_only');
  await send({...move,token:teacher.token,gold:true});
  const peer = await send({...move,token:student.token, ...fake});
  assert.equal(peer.onlineCount, 2);
  assert.equal(peer.players[0].role, 'teacher');
  assert.equal(peer.players[0].characterId, 'angel');
  assert.equal(peer.players[0].gold,true);
  assert.equal((await send({...move,token:teacher.token})).players[0].gold,undefined);
  assert.equal(peer.online.find(p=>p.playerId === student.playerId).role, undefined);
  for (const secret of [teacher.token, teacher.profileKey, dummy('A'), fake.teacher_revision])
    assert(!JSON.stringify(peer).includes(secret));
  const replacement = await send(join(dummy('A')));
  assert.equal(replacement.onlineCount, 2);
  assert.equal((await send({action:'editor', token:teacher.token},401)).code, 'expired');
  await send({action:'leave', token:replacement.token});
  assert.equal((await send({action:'editor', token:replacement.token},401)).code, 'expired');
});

test('un secreto ausente, malformado o repetido no habilita al docente ni afecta al alumno', async () => {
  for (const secret of [undefined, '{', access('A','A'), JSON.stringify({'3A':dummy('A')})]) {
    const {send} = school({TEACHER_ACCESS:secret});
    assert.equal((await send(join(dummy('A')),401)).code, 'invalid_id');
    assert.equal((await send(join('ID00000002'))).group, '6B');
  }
});

test('cambiar o retirar una clave revoca solo las sesiones del docente correspondiente', async () => {
  const {env,send} = school({SCHOOL_CONFIG:JSON.stringify({key:'0'.repeat(64), sources:{}, profiles:{}})});
  const a = await send(join(dummy('A'))), b = await send(join(dummy('B')));
  env.TEACHER_ACCESS = access('C');
  for (const input of [move, score(a.token), {action:'editor'}, {action:'resume'}, {action:'save'}]) {
    assert.equal((await send({...input,token:a.token},401)).code,'expired');
  }
  assert.equal((await send(join(dummy('A')),401)).code, 'invalid_id');
  const replacement = await send(join(dummy('C')));
  assert.equal(replacement.profileKey, a.profileKey);
  assert.equal((await send({action:'editor',token:b.token})).group, '6B');
  env.TEACHER_ACCESS = JSON.stringify({'6B':digest(dummy('B'))});
  assert.equal((await send({action:'editor',token:replacement.token},401)).code, 'expired');
  assert.equal((await send({action:'resume',token:b.token})).role, 'teacher');
});

test('los retos y goles de práctica del maestro no suman y los puntos del alumno se conservan', async t => {
  let now = Date.now();
  t.mock.method(Date, 'now', () => now);
  const {env,send} = school();
  const teacher = await send(join(dummy('B'))), student = await send(join('ID00000001'));
  for (const key of ['trompo-win','challenge:romina','pacman:1']) {
    const result = await send({...score(teacher.token,key), role:'student'});
    assert.equal(result.added, 0);
    assert.equal(result.personalPoints, 0);
  }
  const kick = (token, revision) => send({...move,token,ballKick:{revision,dir:'right'}});
  const practice = await kick(teacher.token,0);
  assert(practice.world.ball.goalAt > now);
  now = practice.world.ball.goalAt + 10;
  const observed = await send({...move,token:student.token});
  assert.equal(observed.world.lastGoal.by, null);
  assert.deepEqual(observed.totals, {'3A':0,'6B':0});
  assert.equal(env.DB.prepare('SELECT COUNT(*) AS n FROM sala_awards').first().n,0);
  const shot = await kick(student.token,observed.world.ball.revision);
  assert(shot.world.ball.goalAt > now);
  now = shot.world.ball.goalAt + 10;
  const goal = await send({...move,token:teacher.token});
  assert.equal(goal.world.lastGoal.by, student.playerId);
  assert.deepEqual(goal.totals, {'3A':20,'6B':0});
  assert.deepEqual((await send(score(student.token))).totals, {'3A':40,'6B':0});
});
