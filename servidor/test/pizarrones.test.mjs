import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { testEnv } from './test-db.mjs';
import { prepare } from '../armar-config.mjs';
import api from '../src/sala.mjs';

const origin='https://user58381.github.io';
const digest=s=>createHash('sha256').update(s).digest('hex');
const visitor='INV-1234ABCD',teacher='DOC'+'E'.repeat(24);
const extras={'s6b-08':['Sol','Norte'],'s6b-12':['Sol','Sur']};
function school(t,options={}){
  t.mock.method(globalThis,'fetch',async()=>{throw Error('Prueba sin red');});
  const people=[
    ['Nube','nube'],['Nube','nube_valeria'],['Luna','luna'],['Luna','luna_alejandro'],
    ['Sol','s6b-12'],['Sol','s6b-08'],['Mar','s6b-01'],['Cielo','s6b-02']
  ].map(([displayName,characterId],i)=>({displayName,characterId,id:'ID'+String(i+1).padStart(8,'0')}));
  const roster=[{classId:'3A',rows:people.slice(0,4)},{classId:'6B',rows:people.slice(4)}];
  const sheets=roster.map(({classId})=>({classId,spreadsheetId:'test-'+classId,gid:'0'}));
  const env=testEnv([],{
    SCHOOL_CONFIG:prepare(sheets,roster),SIXTH_GIVEN_NAMES:JSON.stringify(extras),
    GUEST_ACCESS:digest(visitor),TEACHER_ACCESS:JSON.stringify({'6B':digest(teacher)}),...options
  });
  const send=async(body,site=origin,path='/api/sala')=>{
    const r=await api.fetch(new Request('https://sala.test'+path,{method:'POST',headers:{Origin:site},body:JSON.stringify(body)}),env);
    return r.json();
  };
  const login=i=>send({action:'join',studentId:people[i].id});
  const view=(a,extra={})=>send({action:'classBoard',both:1,token:a.token,...extra});
  const win=a=>send({action:'score',token:a.token,key:'trompo-win',eventId:crypto.randomUUID()});
  return {env,send,login,view,win};
}
test('Dos pizarrones · tocayos, empates, desconectados y nombres estables al cambiar de posición',async t=>{
  const {login,view,win,send}=school(t);
  const p=[];
  for(let i=0;i<8;i++)p.push(await login(i));
  for(const i of [0,1,2,3,3,4,5,5,6])assert.equal((await win(p[i])).added,20);
  await send({action:'leave',token:p[1].token});
  const a=await view(p[0],{group:'6B'}),b=await view(p[4]);
  assert.equal(a.group,'3A');
  assert.equal(b.group,'6B');
  assert.equal(a.boards['3A'].total,100);
  assert.equal(a.boards['6B'].total,80);
  assert.deepEqual(a.boards['3A'].rows.map(r=>[r.name,r.points,r.me]),[
    ['Luna Alejandro',40,false],['Luna',20,false],['Nube',20,true],['Nube Valeria',20,false]
  ]);
  assert.deepEqual(a.boards['6B'].rows.map(r=>[r.name,r.points,r.me]),[
    ['Sol Norte',40,false],['Mar',20,false],['Sol Sur',20,false]
  ]);
  assert.deepEqual(b.boards['6B'].rows.filter(r=>r.me).map(r=>r.name),['Sol Sur']);
  assert(!b.boards['3A'].rows.some(r=>r.me));
  assert.deepEqual(Object.keys(a).sort(),['boards','group','ok']);
  for(const group of Object.values(a.boards)){
    assert.deepEqual(Object.keys(group).sort(),['rows','total']);
    for(const row of group.rows)assert.deepEqual(Object.keys(row).sort(),['me','name','points']);
  }
  assert(!JSON.stringify(a).includes('s6b-'));
  assert(!JSON.stringify(a).includes('ID0000'));
  const old=await send({action:'classBoard',token:p[0].token,group:'6B'});
  assert.deepEqual(old,{ok:true,group:'3A',rows:a.boards['3A'].rows});
  for(let i=0;i<2;i++)await win(p[4]);
  const refreshed=await view(p[0]);
  assert.equal(refreshed.boards['6B'].total,120);
  assert.deepEqual(refreshed.boards['6B'].rows[0],{name:'Sol Sur',points:60,me:false});
  assert.deepEqual(refreshed.boards['3A'],a.boards['3A']);
});
test('Los dos profesores pueden consultar, sin participar en el top ni mezclar el cero personal',async t=>{
  const {send,view,login,win,env}=school(t);
  const student=await login(0),six=await login(7);
  const other='DOC'+'B'.repeat(24);
  env.TEACHER_ACCESS=JSON.stringify({'3A':digest(other),'6B':digest(teacher)});
  const teachers=await Promise.all([teacher,other].map(studentId=>send({action:'join',studentId})));
  for(const a of teachers){
    assert.equal(a.role,'teacher');
    assert.deepEqual((await view(a)).boards,{'3A':{rows:[],total:0},'6B':{rows:[],total:0}});
  }
  assert.deepEqual((await view(student)).boards['3A'].rows,[{name:'Nube',points:0,me:true}]);
  assert.deepEqual((await view(six)).boards['6B'].rows,[{name:'Cielo',points:0,me:true}]);
  await win(student);await win(six);
  for(const a of teachers){
    const boards=(await view(a)).boards;
    assert.deepEqual(boards['3A'].rows,[{name:'Nube',points:20,me:false}]);
    assert.deepEqual(boards['6B'].rows,[{name:'Cielo',points:20,me:false}]);
  }
});
test('Los puntajes son de solo lectura para alumnos y maestros con sesión vigente y origen escolar',async t=>{
  const {send,view,login,win,env}=school(t);
  const v=await send({action:'join',studentId:visitor,avatar:'girl'});
  assert.equal((await view(v)).code,'forbidden');
  const guestWin=await win(v),student=await login(0);
  const before=env.DB.prepare('SELECT * FROM sala_game_scores').all().results;
  const entry=await view(student),group=guestWin.spin.group;
  assert.equal(entry.boards[group].total,20);
  assert(!entry.boards[group].rows.some(r=>r.points));
  assert.deepEqual(env.DB.prepare('SELECT * FROM sala_game_scores').all().results,before);
  const input={action:'classBoard',token:student.token,both:1};
  assert.equal((await send(input,'https://otra.test')).code,'forbidden');
  assert.equal((await send(input,origin,'/')).code,'forbidden');
  assert(!(await send({action:'classBoard',both:1})).boards);
  assert(!(await send({action:'totals',both:1})).boards);
  assert(!(await send({...input,both:true})).boards);
  await send({action:'leave',token:student.token});
  assert.equal((await view(student)).code,'expired');
  const url='https://sala.test/';
  const info=await (await api.fetch(new Request(url),env)).json();
  assert.equal(info.schoolBoard,1);assert(!info.boards&&!info.rows);
});
test('No se adivinan segundos nombres ni se sustituyen por números si la revisión está incompleta',async t=>{
  const {env,login,win,view}=school(t);
  const a=await login(4),b=await login(5);
  await win(a);await win(b);
  for(const bad of [undefined,'{',JSON.stringify({...extras,'s6b-08':['Sol','NO REVISADO']}),JSON.stringify({...extras,'s6b-08':['Otro','Norte']})]){
    env.SIXTH_GIVEN_NAMES=bad;
    const rows=(await view(a)).boards['6B'].rows;
    assert.equal(new Set(rows.map(r=>r.name)).size,2);
    for(const row of rows)assert.match(row.name,/^Sol [★◆]$/);
  }
});
