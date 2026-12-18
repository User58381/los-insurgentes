'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { nearTree, normalize, openRecord, openCloud, count, arrival } = require('../navidad');
const { timing } = require('../navidad-actor');
const { places, track, questions } = require('../navidad-retos');
const repo = file => path.resolve(__dirname, '..', file);
const text = file => fs.readFileSync(repo(file), 'utf8');
const mem = () => {
  const data = new Map();
  return { data, getItem: key => data.get(key), setItem: (key, val) => data.set(key, val) };
};

test('El evento es permanente y conserva el estreno único de cada perfil', () => {
  const active={group:'3A',role:'student'};
  for(const day of ['2026-09-13','2026-12-24','2027-02-01','2028-06-10']){
    assert.equal(arrival(active,normalize(),false,new Date(day)),'movie');
    assert.equal(arrival(active,normalize({filmStarted:true}),false,new Date(day)),'menu');
  }
  assert.ok(nearTree({x:150,y:845})&&nearTree({x:187,y:904}));
  assert.ok(!nearTree({x:340,y:845}));
});

test('El primer ingreso reproduce una vez y los siguientes abren el menú incluso al saltar', () => {
  const s=mem(),key='5'.repeat(64),day=new Date('2026-12-23T20:00:00Z');
  const profile={group:'3A'};
  const first=openRecord(s,key),second=openRecord(s,key);
  assert.equal(arrival(profile,first.data,false,day),'movie');
  assert.ok(first.claimPremiere());
  assert.equal(first.data.watched,false);
  assert.equal(second.claimPremiere(),false);
  first.set({stars:5});
  const back=openRecord(s,key);
  assert.equal(arrival(profile,back.data,false,day),'menu');
  assert.equal(arrival(profile,back.data,true,day),'');
  assert.equal(back.data.stars,5);
  assert.equal(back.claimPremiere(),false);
  back.set({watched:true});
  assert.equal(arrival(profile,openRecord(s,key).data,false,day),'menu');
  assert.equal(arrival({group:'6B'},openRecord(s,'6'.repeat(64)).data,false,day),'movie');
});

test('Una invitación antigua no impide el estreno y nunca se repite una historia ya vista', () => {
  const day=new Date('2026-12-26T16:00:00Z'),profile={group:'6B',role:'student'};
  const s=mem(),key='b'.repeat(64),storageKey=openRecord(s,key).key;
  s.setItem(storageKey,JSON.stringify({offered:true,stars:7,quality:'480'}));
  const a=openRecord(s,key);
  assert.equal(arrival(profile,a.data,false,day),'movie');
  assert.ok(a.claimPremiere());
  assert.equal(a.data.stars,7);
  assert.equal(a.data.quality,'480');
  s.setItem(storageKey,JSON.stringify({offered:true,watched:true,stars:4095,gold:true}));
  const b=openRecord(s,key);
  assert.equal(arrival(profile,b.data,false,day),'menu');
  assert.equal(b.claimPremiere(),false);
  assert.ok(b.data.gold);
});

test('El estreno respeta grupos, invitados y vista docente temporal', () => {
  const now=new Date('2026-12-25T12:00:00Z');
  for(const profile of [null,{group:'G',role:'guest'},{group:'3A',role:'guest'},{group:'P',role:'staff'},{group:'4B'}])
    assert.equal(arrival(profile,normalize(),false,now),'');
  assert.equal(arrival({group:'6B',role:'teacher',temporary:true},normalize(),false,now),'menu');
  assert.equal(arrival({group:'3A'},normalize(),false,new Date('2027-01-11T12:00:00Z')),'movie');
});

test('Los registros solo aceptan claves de perfil y no pisan el progreso escolar', () => {
  const s = mem();
  for (const value of [undefined, '', 'invitado', '1'.repeat(63), {}, ['1'.repeat(64)]])
    assert.equal(openRecord(s,value),null);
  const a = openRecord(s,'a'.repeat(64));
  const b = openRecord(s,'b'.repeat(64));
  assert.notEqual(a.key,b.key);
  s.setItem('insurgentes-profile:'+'a'.repeat(64),'original');
  a.set({offered:true,stars:8,extra:'ignorar'});
  assert.equal(s.data.size,2);
  assert.equal(s.getItem('insurgentes-profile:'+'a'.repeat(64)),'original');
  assert.equal(JSON.parse(s.getItem(a.key)).extra,undefined);
  assert.equal(a.data.watched,false);
  assert.deepEqual(b.data,normalize());
});

test('Dos pestañas conservan la unión de estrellas, historial y preferencias', () => {
  const s = mem(), key = 'f'.repeat(64);
  const a = openRecord(s,key), b = openRecord(s,key);
  a.set({offered:true,stars:2047,cc:false,quality:'720',watched:true});
  b.set({stars:2048,watched:true});
  assert.equal(count(b.data.stars),12);
  assert.equal(b.data.gold,true);
  assert.equal(b.data.quality,'720');
  assert.equal(b.data.cc,false);
  b.set({gold:false,volume:.5});
  a.set({stars:2,quality:'480'});
  const fresh = openRecord(s,key).data;
  assert.equal(fresh.stars,4095);
  assert.ok(fresh.offered && fresh.watched);
  assert.equal(fresh.gold,false);
  assert.equal(fresh.volume,.5);
  assert.equal(fresh.quality,'480');
});

test('Un registro dañado o el bloqueo de almacenamiento permiten seguir en la sesión', () => {
  for (const stars of [-1, 4096, '4095', 4095.8, NaN, null]) {
    const d=normalize({stars, gold:true, volume:-8, quality:'9999'});
    assert.equal(d.stars,0);
    assert.equal(d.gold,false);
    assert.equal(d.volume,0);
    assert.equal(d.quality,'auto');
  }
  const s=mem(), key='7'.repeat(64), a=openRecord(s,key);
  s.setItem(a.key,'{');
  const b=openRecord(s,key);
  assert.equal(b.persistent(),false);
  assert.ok(b.set({stars:1}));
  assert.equal(b.data.stars,1);
  const denied=()=>{throw new Error('denied');};
  const c=openRecord({getItem:denied,setItem:denied},key);
  assert.equal(c.set({stars:1}),false);
  c.set({stars:4});
  assert.equal(c.data.stars,5);
  assert.equal(c.persistent(),false);
});

const receipt = (stars=0,gold=stars===4095,rev=0,seq=0) => ({stars,gold,rev,seq});
test('Nube navideña · un celular sin historial recupera lo ganado aunque se bloquee el almacenamiento', () => {
  const denied=()=>{throw Error('sin almacenamiento');};
  for(const store of [mem(),{getItem:denied,setItem:denied}]){
    const record=openRecord(store,'a'.repeat(64)),cloud=openCloud(record,receipt(4095));
    assert.equal(record.data.stars,4095);assert.equal(record.data.gold,true);
    assert.equal(cloud.packet(),null);
    record.set({cc:false,stars:2});
    assert.equal(record.data.gold,true);
    cloud.choose(false);
    const sent=cloud.packet();
    assert.deepEqual(sent,{stars:4095,gold:false,seq:1});
    assert.ok(cloud.accept(receipt(4095,false,1,1),sent));
    assert.equal(cloud.packet(),null);assert.equal(record.data.gold,false);
    assert.equal(record.data.stars,4095);assert.equal(record.data.cc,false);
  }
});
test('Nube navideña · se unen dos mapas sin contar dos veces una estrella ni transmitir preferencias de sonido', () => {
  const s=mem(),key='9'.repeat(64),a=openRecord(s,key);
  a.set({stars:2047,guide:false,quality:'720',watched:true,cc:false});
  const c=openCloud(a,receipt(2049));
  assert.deepEqual(c.packet(),{stars:4095});assert.ok(a.data.gold);
  assert.equal(c.accept(receipt(2049),c.packet()),false);
  assert.equal(c.accept(null,c.packet()),false);
  assert.deepEqual(c.packet(),{stars:4095});
  assert.equal(c.accept(receipt(4095),c.packet()),true);
  assert.equal(c.packet(),null);
  const b=openRecord(s,key);
  assert.ok(b.data.watched);assert.equal(b.data.quality,'720');
  assert.equal(b.data.guide,false);assert.equal(b.data.cc,false);
  assert.equal(openRecord(s,'8'.repeat(64)).data.stars,0);
});
test('Nube navideña · otra estrella y dos cambios de ropa antes de la primera respuesta sobreviven al retraso', () => {
  const a=openRecord(mem(),'e'.repeat(64)),c=openCloud(a,receipt(1023));
  a.set({stars:2047});const partial=c.packet();
  a.set({stars:4095});const full=c.packet();
  assert.deepEqual(full,{stars:4095});
  assert.ok(c.accept(receipt(2047),partial));
  assert.equal(a.data.gold,true);assert.deepEqual(c.packet(),full);
  c.choose(false);const normal=c.packet();
  c.choose(true);const gold=c.packet();
  assert.ok(c.accept(receipt(4095),full));
  assert.ok(c.accept(receipt(4095,false,1,1),normal));
  assert.deepEqual(c.packet(),gold);assert.equal(a.data.gold,true);
  assert.ok(c.accept(receipt(4095,true,2,2),gold));
  assert.equal(c.accept(receipt(4095,false,1,1),normal),false);
  assert.equal(c.packet(),null);assert.equal(a.data.gold,true);
});
test('Nube navideña · la elección pendiente se reenvía tras un corte y cede ante una revisión más nueva', () => {
  const key='4'.repeat(64),s=mem(),r=openRecord(s,key);
  const c=openCloud(r,receipt(4095,true,3,7));
  c.choose(false);assert.equal(c.packet().seq,8);
  const again=openCloud(openRecord(s,key),receipt(4095,true,3));
  assert.deepEqual(again.packet(),{stars:4095,gold:false,seq:1});
  const restored=openRecord(s,key),fresh=openCloud(restored,receipt(4095,true,5));
  assert.equal(fresh.packet(),null);assert.ok(restored.data.gold);
  assert.equal(restored.data.pendingRev,null);
});
test('Nube navideña · importa el uniforme anterior sin volver a imponérselo a un perfil más reciente', () => {
  const r=openRecord(mem(),'a'.repeat(64));
  r.set({stars:4095});r.set({gold:false});
  const c=openCloud(r,receipt(4095));
  assert.deepEqual(c.packet(),{stars:4095,gold:false,seq:1});
  assert.ok(c.accept(receipt(4095,false,1,1),c.packet()));
  assert.equal(openCloud(r,receipt(4095,true,2)).packet(),null);
  assert.equal(r.data.gold,true);
  for(const bad of [null,{},false,receipt(4096),receipt(10,true),receipt(3,false,-1),receipt(3,false,1,1.2)]){
    assert.equal(openCloud(r,bad),null);
    assert.ok(r.data.gold);
  }
});

test('El recorrido visita exactamente doce zonas y cada grado tiene su propio desafío', () => {
  assert.equal(places.length,12);
  assert.equal(new Set(places.map(p=>p[0])).size,12);
  assert.deepEqual([...track].sort((a,b)=>a-b),Array.from({length:12},(_,i)=>i));
  for (const [,x,y,u,v] of places) assert.ok(x>=0&&x<=1214&&y>=0&&y<=1295&&u>=0&&u<=1000&&v>=0&&v<=1000);
  const a=questions(3), b=questions(6);
  assert.equal(a.length,12);
  assert.equal(b.length,12);
  for (const [i,task] of a.entries()) {
    assert.notDeepEqual(task,b[i]);
    assert.equal(task.id,i);
    assert.equal(task.place,b[i].place);
    assert.equal(task.place,places[i][0]);
    for(const t of [task,b[i]]) for(const q of t.items||[]) {
      if(t.type!=='quiz')continue;
      assert.ok(q.right && q.hint);
      assert.equal(new Set([q.right,...q.others]).size,q.others.length+1);
    }
  }
  assert.equal(a[4].items[0].right,'24');
  assert.equal(b[4].items[0].right,'18');
  for (const [t,correct] of [[a[9],v=>v==='d'],[b[9],v=>v.endsWith('7')]])
    assert.deepEqual(t.valid,t.pool.flatMap((v,i)=>correct(v)?[i]:[]));
});

test('El inicio no descarga videos. La historia de 90 segundos y el corto de la Copa son independientes', () => {
  assert.doesNotMatch(text('index.html'),/<video\b|\.mp4(?:\?|["'])/i);
  assert.doesNotMatch(text('bootstrap.js'),/assets\/navidad\/.*\.mp4/);
  const {assets}=JSON.parse(text('version.json'));
  const files=Object.keys(assets).filter(k=>k.startsWith('assets/navidad/')&&k.endsWith('.mp4'));
  const trailer='assets/navidad/copa-navidad.mp4';
  assert.deepEqual(files.sort(),[480,720,1080].map(q=>'assets/navidad/completa-'+q+'.mp4').concat(trailer).sort());
  assert.ok(assets['assets/navidad/copa-navidad.webp']);
  const menu=text('navidad.js');
  assert.doesNotMatch(menu,/data-nv="cut"|versión corta/);
  assert.match(menu,/<video [^>]*playsinline controls preload="none"/);
  assert.match(menu,/video\.muted=false/);
  assert.match(menu,/data-nv="with-sound"/);
  assert.match(menu,/<track kind="captions" srclang="es"/);
  assert.ok(assets['assets/navidad/copa-puntos.vtt']);
  assert.match(text('assets/navidad/copa-puntos.vtt'),/Gana puntos estudiando\s+en los juegos de la escuela/);
  assert.doesNotMatch(text('navidad-cine.js'),/copa-navidad/);
  const cut='completa';
  let size=0;
  for(const q of [480,720,1080]){
    const file='assets/navidad/'+cut+'-'+q+'.mp4';
    assert.ok(files.includes(file));
    const next=fs.statSync(repo(file)).size;
    assert.ok(next>size);
    size=next;
  }
});

test('Las apariciones y los 31 subtítulos se ajustan a la película de 90 segundos', () => {
  const cine=text('navidad-cine.js');
  const captions=JSON.parse(cine.match(/const captions=(\[[\s\S]*?\]);/)[1]);
  const seconds=s=>s.split(':').reduce((acc,n)=>60*acc+(+n),0);
  const name='completa', n=31, duration=90;
  let t=0;
  assert.deepEqual(Object.keys(timing),['fuente','aprender','oro','ayuda']);
  for(const [start,end] of Object.values(timing)){
    assert.ok(start>=t && start<end && end<duration);
    t=end;
  }
  const cues=text('assets/navidad/'+name+'.vtt').trim().split(/\r?\n\r?\n/).slice(1);
  assert.equal(cues.length,n);
  assert.equal(captions.length,n);
  t=0;
  for(const [i,cue] of cues.entries()){
    const [range,...lines]=cue.split(/\r?\n/);
    const [start,end]=range.split(' --> ').map(seconds);
    const [a,b,who,dialogue]=captions[i];
    assert.ok(start>=t && start<end && end<=duration);
    assert.ok(Math.abs(start-a)<.002 && Math.abs(end-b)<.002);
    assert.ok('ANE'.includes(who));
    assert.equal(lines.join('\n').replace(/<[^>]+>/g,''),dialogue);
    t=end;
  }
});

test('La Copa se estrena una vez por perfil aunque el alumno ya tuviera oro. El cuento sigue aparte',()=>{
  const storage=mem(),key='2'.repeat(64),user={group:'3A',cupFilmSeen:false};
  const original=openRecord(storage,key),otherTab=openRecord(storage,key);
  original.set({stars:4095,filmStarted:true,watched:true});
  assert.equal(arrival(user,original.data),'trailer');
  assert.equal(arrival(user,original.data,true),'');
  original.set({cupFilmSeen:true});
  otherTab.set({cupFilmSeen:false,stars:1});
  const local=openRecord(storage,key).data;
  assert.equal(arrival(user,local),'menu');
  assert.equal(local.gold,true);
  assert.equal(local.watched,true);
  const empty=openRecord(storage,'3'.repeat(64)).data;
  assert.equal(arrival(user,empty),'trailer');
  assert.equal(arrival({...user,cupFilmSeen:true},empty),'menu');
  assert.equal(arrival({...user,group:'6B',role:'teacher'},empty),'trailer');
  assert.equal(arrival({...user,group:'G',role:'guest'},empty),'');
  assert.equal(arrival(user,normalize({cupFilmSeen:'sí'})),'trailer');
  assert.equal(normalize({cupFilmSeen:true}).filmStarted,false);
});
