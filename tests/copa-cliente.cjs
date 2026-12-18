'use strict';

const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const read=file=>fs.readFileSync(path.join(__dirname,'..',file),'utf8');
const flush=()=>new Promise(resolve=>setImmediate(resolve));

async function game(t){
  const [M,A,Q,net]=await Promise.all([
    import('../servidor/src/copa-motor.mjs'),import('../servidor/src/copa-mates.mjs'),
    import('../servidor/src/copa-partida.mjs'),
    import('data:text/javascript;base64,'+Buffer.from(read('copa-red.js')).toString('base64'))
  ]);
  let now=2000;
  t.mock.method(performance,'now',()=>now);
  const events=[],updates=[],pending=[];
  const link={
    isFast:()=>true,
    cut(){},
    call(cmd){
      if(cmd.op==='leave')return Promise.resolve({left:true});
      return new Promise(resolve=>pending.push({cmd,resolve}));
    }
  };
  const play=net.createPlay({M,A,Q},link,s=>updates.push(s),err=>events.push(err));
  const frame={id:'ensayo',seat:'asiento',slot:0,rev:1,ack:0,elapsed:3800,t:800,end:8000,
    stage:2,round:0,index:0,phase:'play',limit:56000,moves:[null],roster:[{girl:true}],
    p:M.arenaPlayer(0,1,true),q:{text:'7 + 7',options:['13','14','15']},qv:0,ring:M.roller()};
  return {play,pending,events,updates,frame,advance:ms=>now+=ms};
}

test('Salto y respuesta con retraso, máximo dos solicitudes. Un acuse viejo no hace retroceder el juego',async t=>{
  const {play,pending,frame,advance,events}=await game(t);
  const ready=play.command('solo',{game:'roller',format:'normal'});
  pending.shift().resolve(frame);await ready;
  play.tick(advance(15));assert.equal(pending.length,1);
  advance(38);play.input(0,0,true,2);
  assert.equal(pending.length,2);assert.equal(pending[1].cmd.jump,true);
  assert.equal(pending[1].cmd.pick,2);assert.equal(pending[1].cmd.seq,2);
  assert.ok(play.tick(advance(48)).p.y>0);
  play.input(0,0,false,1);play.tick(advance(52));assert.equal(pending.length,2);
  pending[1].resolve({...frame,ack:2,t:938,elapsed:3938,seat:undefined});await flush();
  pending[0].resolve({...frame,ack:1,t:884,elapsed:3884,seat:undefined});await flush();
  assert.equal(play.current().ack,2);assert.equal(play.current().t,938);
  play.tick(advance(25));assert.equal(pending[2].cmd.pick,1);
  assert.equal(pending[2].cmd.jump,false);
  play.leave();pending[2].resolve({...frame,ack:3});await flush();
  assert.equal(play.current(),null);assert.deepEqual(events,[]);
});

test('Práctica local con avatar femenino, traje y acompañante, sin red ni avance durante suspensión',async t=>{
  const {play,pending,advance}=await game(t);
  play.startLocal({level:'3A',game:'race',format:'practice',slots:12},{girl:true,gear:'owl',pet:'penguin'});
  const s=play.current();
  assert.equal(s.roster.length,12);assert.equal(s.roster[0].girl,true);
  assert.equal(s.roster[0].gear,'owl');assert.equal(s.roster[0].pet,'penguin');
  assert.ok(s.roster.slice(1).every(r=>r.cpu));assert.equal(s.points,0);
  play.clear();advance(17000);play.clear();play.tick(advance(25));
  assert.equal(play.current().t,20);assert.deepEqual(pending,[]);
  play.leave();assert.equal(play.current(),null);
});

test('Carga al elegir la tarjeta, manifiesto completo, sin dependencias de construcción ni guardados de saldo locales',()=>{
  const page=read('index.html'),boot=read('saltos-ui.js'),manifest=JSON.parse(read('version.json'));
  const names=Object.keys(manifest.assets).filter(f=>/(^|\/)copa[-.]/.test(f));
  assert.ok(names.includes('copa-prueba.html'));assert.ok(names.includes('assets/copa-portada.webp'));
  for(const part of ['motor','mates','partida'])assert.ok(names.includes('servidor/src/copa-'+part+'.mjs'));
  assert.match(page,/id="arcade-copa"/);
  assert.doesNotMatch(page,/<script[^>]+src="copa-/);
  assert.match(boot,/async function startCup/);
  assert.doesNotMatch(names.join(' '),/vestidor\.mjs|copa\.mjs|isla/i);
  for(const file of names.filter(s=>/\.(?:m?js|html|css)$/.test(s))){
    const data=read(file);
    assert.doesNotMatch(data,/isla[-_.]|islandEdit|sala_isla|localStorage\.setItem\([^\n]*(?:balance|puntos|wallet|oro|gold|earned)/i);
    assert.doesNotMatch(data,/\beval\s*\(|new Function\s*\(/);
  }
  assert.doesNotMatch(read('copa-prueba.html'),/api\/sala|sala-online\.js|\.workers\.dev/);
});
