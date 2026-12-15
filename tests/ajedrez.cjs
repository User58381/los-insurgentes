'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),A=require('../ajedrez.js');
const uci=m=>A.coord(m.from)+A.coord(m.to)+(m.promo||'');
const moves=s=>A.legal(s).map(uci);
function pos(fen,side=1,rights=0){
  return {...A.start(),b:[...fen.replaceAll('/','').replace(/[1-8]/g,n=>'.'.repeat(+n))].map(c=>c==='.'?'':c),side,rights};
}
function play(s,line){
  for(const str of line.split(' ')){
    const m=A.legal(s).find(m=>uci(m)===str);
    assert(m,'Movimiento ilegal '+str);s=A.move(s,m);
  }
  return s;
}
function perft(s,depth){
  if(depth===0)return 1;
  return A.legal(s).reduce((n,m)=>n+perft(A.move(s,m),depth-1),0);
}
test('Ajedrez · árbol de jugadas desde la salida y desde Kiwipete',()=>{
  const s=A.start();
  assert.equal(perft(s,3),8902);
  assert.deepEqual(s,A.start());
  const k=pos('r3k2r/p1ppqpb1/bn2pnp1/3PN3/1p2P3/2N2Q1p/PPPBBPPP/R3K2R',1,15);
  assert.equal(perft(k,2),2039);
});
test('Ajedrez · enroque, jaque en el trayecto y pérdida de derechos',()=>{
  const s=pos('r3k2r/8/8/8/8/8/8/R3K2R',1,15);
  const next=play(s,'e1g1 e8c8');
  assert.equal(next.b[61],'R');assert.equal(next.b[3],'r');assert.equal(next.rights,0);
  assert.ok(!moves(play(s,'h1h2 a8a7 h2h1 a7a8')).includes('e1g1'));
  const risk=pos('r3kr2/8/8/8/8/8/8/R3K2R',1,15);
  assert(!moves(risk).includes('e1g1'));
  assert(moves(risk).includes('e1c1'));
});
test('Ajedrez · captura al paso inmediata, no si descubre un jaque',()=>{
  const s=play(A.start(),'e2e4 a7a6 e4e5 d7d5');
  assert.equal(play(s,'e5d6').b[27],'');
  assert.notEqual(A.position(s),A.position({...s,ep:-1}));
  assert(!moves(play(s,'h2h3 h7h6')).includes('e5d6'));
  const pin=play(pos('k3r3/3p4/8/4P3/8/8/8/4K3',-1),'d7d5');
  assert(!moves(pin).includes('e5d6'));
  assert.equal(A.position(pin),A.position({...pin,ep:-1}));
});
test('Ajedrez · la promoción permite cuatro elecciones',()=>{
  const s=pos('6k1/P7/8/8/8/8/8/4K3');
  for(const p of 'qnbr')assert.equal(play(s,'a7a8'+p).b[0],p.toUpperCase());
  assert(!moves(s).includes('a7a8'));
});
test('Ajedrez · mate de pastor, mate rival, rey ahogado y tablas',()=>{
  const status=s=>A.outcome(s,A.legal(s),1);
  const s=play(A.start(),'e2e4 e7e5 f1c4 b8c6 d1h5 g8f6');
  assert.equal(uci(A.choose(s,A.legal(s))),'h5f7');
  assert.equal(status(play(s,'h5f7')),'win');
  assert.equal(status(play(A.start(),'f2f3 e7e5 g2g4 d8h4')),'loss');
  assert.equal(status(pos('k7/8/1QK5/8/8/8/8/8',-1)),'ahogado');
  assert.equal(status(pos('k7/8/2K5/8/8/8/8/7B')),'material');
  assert.equal(status({...s,quiet:150}),'75 jugadas');
  assert.equal(A.outcome(s,A.legal(s),5),'repetición');
  assert.equal(A.position(play(A.start(),'g1f3 g8f6 f3g1 f6g8')),A.position(A.start()));
});
test('Ajedrez · el rival solo hace jugadas legales y respeta las posiciones originales',()=>{
  let s=A.start(),seed=318;
  const rng=()=>((seed=seed*16807%2147483647)/2147483647);
  for(let i=0;i<45;i++){
    const snapshot=JSON.stringify(s),options=A.legal(s);
    if(!options.length)break;
    const m=A.choose(s,options,true,rng);
    assert(options.includes(m));assert.equal(JSON.stringify(s),snapshot);
    s=A.move(s,m);
  }
});
