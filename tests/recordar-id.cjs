'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {webcrypto}=require('node:crypto');
const {seal,unseal}=require('../recordar-id.js');
const scope='/juego/|https://escuela.test/api/sala';
const fixture='ID00000001';

test('el acceso recordado cifra el ID, usa una clave no exportable y cambia en cada guardado',async()=>{
  const a=await seal(webcrypto,scope,' '+fixture.toLowerCase()+' ');
  const b=await seal(webcrypto,scope,fixture);
  assert.deepEqual(Object.keys(a).sort(),['data','iv','key']);
  assert.equal(a.key.algorithm.name,'AES-GCM');
  assert.equal(a.key.extractable,false);
  assert.notDeepEqual(a.iv,b.iv);
  assert.notDeepEqual(a.data,b.data);
  assert.equal(await unseal(webcrypto,scope,structuredClone(a)),fixture);
  await assert.rejects(webcrypto.subtle.exportKey('raw',a.key));
});

test('un cambio de juego, servidor o contenido impide reutilizar el ID de otro origen',async()=>{
  const a=await seal(webcrypto,scope,fixture);
  for(const changed of [scope.replace('/juego/','/otro/'),scope.replace('escuela.test','otro.test')]){
    await assert.rejects(unseal(webcrypto,changed,a));
  }
  new Uint8Array(a.data)[0]^=1;
  await assert.rejects(unseal(webcrypto,scope,a));
  await assert.rejects(seal(webcrypto,scope,'incorrecto'));
  await assert.rejects(unseal(webcrypto,scope,null));
});

test('el acceso breve admite minúsculas y se cifra solo en el dispositivo elegido',async()=>{
  const a=await seal(webcrypto,scope,'  qtymw  ');
  assert.equal(a.key.extractable,false);
  assert.equal(a.key.algorithm.name,'AES-GCM');
  assert.equal(await unseal(webcrypto,scope,structuredClone(a)),'QTYMW');
  for(const invalid of ['ABCD','AB1DE','ABCDEF','ÍABCD','A-BDE','ID1B2','DOCAB','INVAB']){
    await assert.rejects(seal(webcrypto,scope,invalid));
  }
});
