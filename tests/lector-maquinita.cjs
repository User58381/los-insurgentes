'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');
const archivo = require.resolve('../lector-maquinita.js');
const fuente = fs.readFileSync(archivo, 'utf8');
const A = 'ID00000001', B = 'IDABCDEF02';

// Reloj aislado por lector, sin consola, almacenamiento, red ni credenciales reales.
function preparar() {
  const leidos = [], largos = [], alarmas = new Map();
  let ahora = 0, errores = 0, secuencia = 0;
  const contexto = {
    setTimeout(fn, ms) {
      alarmas.set(++secuencia, {fn, vence: ahora + ms});
      return secuencia;
    },
    clearTimeout(id) { alarmas.delete(id); }
  };
  vm.runInNewContext(fuente, contexto);
  const lector = contexto.LectorMaquinita.crear({
    leer: id => leidos.push(id), parcial: n => largos.push(n), error: () => ++errores
  });
  function avanzar(ms) {
    ahora += ms;
    for (const [id, a] of alarmas) {
      if (a.vence <= ahora) {
        alarmas.delete(id);
        a.fn();
      }
    }
  }
  return {...lector, avanzar, leidos, largos, errores: () => errores};
}

test('lector de maquinita acepta CommonJS y normaliza el QR con Enter, CRLF o Tab', () => {
  assert.equal(typeof require(archivo).crear, 'function');
  for (const fin of ['\r', '\n', '\r\n', '\t']) {
    const l = preparar();
    l.escribir('15' + B.toLowerCase() + fin);
    l.avanzar(249);
    assert.deepEqual(l.leidos, []);
    l.avanzar(1);
    l.terminar();
    l.avanzar(5000);
    assert.deepEqual(l.leidos, [B]);
    assert.deepEqual(l.largos, [10, 0]);
    assert.equal(l.errores(), 0);
  }
});

test('la maquinita reconoce el prefijo docente, incluso tras los botones de la cabina', () => {
  const l=preparar(),demo='DOC'+'A'.repeat(24);
  l.escribir('15'+demo);l.avanzar(899);
  assert.deepEqual(l.leidos,[]);
  l.avanzar(1);
  assert.deepEqual(l.leidos,[demo]);
  assert.deepEqual(l.largos,[27,0]);
});

test('sin terminador solo se envía el código completo tras 900 ms desde la última letra', () => {
  const l = preparar();
  l.terminar();
  l.escribir('15');
  l.avanzar(5000);
  assert.deepEqual(l.largos, []);
  for (const c of A) {
    l.escribir(c);
    l.avanzar(400);
  }
  l.avanzar(499);
  assert.deepEqual(l.leidos, []);
  l.avanzar(1);
  assert.deepEqual(l.leidos, [A]);
  assert.equal(l.errores(), 0);
});

test('Enter anticipado conserva el fragmento y la última letra reinicia el reposo', () => {
  const l = preparar();
  l.escribir(B.slice(0, -1));
  l.terminar();
  l.avanzar(500);
  assert.equal(l.errores(), 0);
  l.escribir(B.slice(-1));
  l.avanzar(249);
  assert.deepEqual(l.leidos, []);
  l.avanzar(1);
  assert.deepEqual(l.leidos, [B]);
});

test('dos lecturas acumuladas eligen la última aunque la primera ya tenga Enter', () => {
  const l = preparar();
  l.escribir(A + '\n');
  l.avanzar(150);
  l.escribir(B);
  l.avanzar(899);
  assert.deepEqual(l.leidos, []);
  l.avanzar(1);
  l.escribir(B + ';' + A + '\r');
  l.avanzar(250);
  assert.deepEqual(l.leidos, [B, A]);
});

test('si el último QR está incompleto se descarta el anterior y el fragmento caduca', () => {
  const l = preparar();
  l.escribir(A + 'IDAB\t');
  l.avanzar(3999);
  assert.equal(l.largos.at(-1), 4);
  l.avanzar(1);
  assert.equal(l.errores(),1);
  // La D de la cola caducada también inicia una posible tarjeta docente.
  // Se rechaza este segundo fragmento, sin recomponer la lectura anterior.
  l.escribir(B.slice(4) + '\n');
  l.avanzar(5000);
  assert.equal(l.largos.at(-1), 0);
  assert.equal(l.errores(), 2);
  assert.deepEqual(l.leidos, []);
});

test('un QR dañado o con caracteres sobrantes nunca se recorta para dar acceso', () => {
  const l = preparar();
  for (const texto of ['ID00-000001', 'ID00000G01', A + '1', B + ' '.repeat(2048)]) {
    l.escribir(texto);
    l.terminar();
    l.avanzar(250);
  }
  assert.deepEqual(l.leidos, []);
  assert.equal(l.errores(), 4);
  assert.ok(l.largos.every(n => Number.isInteger(n) && n <= 11));
});

test('borrar y cancelar invalidan el envío anterior sin interferir en la siguiente tarjeta', () => {
  const l = preparar();
  l.escribir(A);
  l.terminar();
  l.avanzar(249);
  l.borrar();
  l.avanzar(900);
  l.escribir('2\t');
  l.limpiar();
  l.avanzar(5000);
  l.escribir(B);
  l.avanzar(900);
  assert.deepEqual(l.leidos, [B]);
  assert.equal(l.errores(), 0);
});

test('el lector distingue un pase de invitado de una tarjeta de alumno y entrega solo el último QR completo', () => {
  const l = preparar(), pase = 'INV-001ABCD9';
  l.escribir(A + '\r' + pase.toLowerCase() + '\t');
  l.avanzar(250);
  l.escribir(pase + B + '\n');
  l.avanzar(250);
  l.escribir(pase);
  l.borrar();
  l.terminar();
  l.avanzar(500);
  l.escribir('f');
  l.avanzar(250);
  l.escribir(pase);
  l.avanzar(900);
  assert.deepEqual(l.leidos, [pase, B, 'INV-001ABCDF', pase]);
  assert.equal(l.errores(), 0);
});

test('se rechazan pases incompletos, sin guion, alterados o demasiado largos', () => {
  const l = preparar();
  for (const texto of ['IN', 'INV', 'INV-', 'INV-ABCDEF0', 'INVABCDEF12', 'INV-ABCDEF0Z', 'INV-ABCDEF0123']) {
    l.escribir(texto);
    l.terminar();
    l.avanzar(4000);
  }
  assert.deepEqual(l.leidos, []);
  assert.equal(l.errores(), 7);
  assert.ok(l.largos.every(n => n <= 13));
});

test('personal de apoyo puede usar su QR tras una lectura parcial, con o sin Enter', () => {
  const demo='IX'+'0123ABCD'.repeat(3);
  for (const fin of ['','\r','\n','\t']){
    const lector=preparar();
    lector.escribir('15ID0');
    lector.escribir(demo.toLowerCase()+fin);
    lector.avanzar(1000);
    assert.deepEqual(lector.leidos,[demo]);
    assert.equal(lector.errores(),0);
    lector.escribir(demo.slice(0,-1)+'\r');
    lector.avanzar(5000);
    assert.deepEqual(lector.leidos,[demo]);
    assert.equal(lector.errores(),1);
  }
});

test('las cinco letras admiten teclado lento, minúsculas y correcciones sin enviar fragmentos', () => {
  const lector=preparar();
  for (const c of 'qTyd') {
    lector.escribir(c);
    lector.avanzar(9000);
  }
  lector.borrar();
  lector.escribir('M');
  lector.terminar();
  lector.avanzar(5000);
  assert.deepEqual(lector.leidos,[]);
  assert.equal(lector.errores(),0);
  lector.escribir('w');
  lector.avanzar(249);
  assert.deepEqual(lector.leidos,[]);
  lector.avanzar(1);
  assert.deepEqual(lector.leidos,['QTYMW']);
  assert.deepEqual(lector.largos,[1,2,3,4,3,4,5,0]);
});

test('código manual con o sin Enter, cancelación y caducidad', () => {
  const lector=preparar();
  lector.escribir('15abCde');
  lector.avanzar(899);
  assert.deepEqual(lector.leidos,[]);
  lector.avanzar(1);
  assert.deepEqual(lector.leidos,['ABCDE']);
  lector.escribir('abcde\r\n');
  lector.avanzar(249);
  lector.limpiar();
  lector.avanzar(30000);
  assert.deepEqual(lector.leidos,['ABCDE']);
  lector.escribir('abcd');
  lector.avanzar(30000);
  assert.equal(lector.errores(),1);
  assert.equal(lector.largos.at(-1),0);
  lector.escribir('xYzAb\t');
  lector.avanzar(250);
  assert.deepEqual(lector.leidos,['ABCDE','XYZAB']);
});

test('un fragmento de tarjeta, una cifra, un símbolo o una letra sobrante no dan acceso', () => {
  for (const entrada of ['IDABC','IXABC','DOCAB','INVAB','DABCD','AIBCD','AOBCE','áBCDE','AB1DE',
                         'ABC-D','#ABCDE','ABCDEF','ABCDE0','ABCDE_','ABCDE'.repeat(40)]) {
    const lector=preparar();
    lector.escribir(entrada);
    lector.terminar();
    lector.avanzar(30000);
    assert.deepEqual(lector.leidos,[]);
    assert.equal(lector.errores(),1);
  }
});

test('una lectura QR completa reemplaza las letras a medio escribir sin confundir el perfil', () => {
  for (const qr of [A,'INV-01234567','IX'+'0'.repeat(24),'DOC'+'0'.repeat(24)]) {
    const lector=preparar();
    lector.escribir('xYzd');
    lector.escribir(qr+'\n');
    lector.avanzar(250);
    assert.deepEqual(lector.leidos,[qr]);
    assert.equal(lector.errores(),0);
  }
});
