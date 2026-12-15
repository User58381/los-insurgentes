// Lector USB en modo teclado. El código solo se conserva mientras se recibe.
(function (root, build) {
  'use strict';
  if (typeof module === 'object' && module.exports) module.exports = build();
  else root.LectorMaquinita = build();
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';
  const COMPLETO = /^(?:(?:ID|INV-)[0-9A-F]{8}|(?:DOC|IX)[0-9A-F]{24})$/;
  const FRAGMENTO = /^(?:I|IN|INV|(?:ID|INV-)[0-9A-F]{0,7}|D|DO|(?:DOC|IX)[0-9A-F]{0,23})$/;
  // Las cinco letras no comparten el inicio de ningún QR. Un QR truncado
  // jamás puede convertirse en un código corto por llevar cinco letras.
  const CORTO = /^[A-CE-HJ-NP-Z][A-HJ-NP-Z]{4}$/;
  const INICIO_CORTO = /^[A-CE-HJ-NP-Z]/;
  const largo = texto => INICIO_CORTO.test(texto) ? 5 : texto.startsWith('D') ? 27 : texto.startsWith('IX') ? 26 : texto.startsWith('INV-') ? 12 : 10;
  const REPOSO = 250, SIN_ENTER = 900, INACTIVIDAD = 4000, ESCRITURA = 30000;

  function crear({leer, parcial = () => {}, error = () => {}}) {
    let texto = '', terminado = false, ultimaD = false, pendiente;

    function limpiar() {
      clearTimeout(pendiente);
      texto = '';
      terminado = false;
      ultimaD = false;
      parcial(0);
    }

    function confirmar() {
      const candidato = texto;
      limpiar();
      if (COMPLETO.test(candidato) || CORTO.test(candidato)) leer(candidato);
      else error();
    }

    function programar() {
      clearTimeout(pendiente);
      if (!texto) return;
      // Algunos lectores envían Enter antes de la última letra. Nunca
      // validar un fragmento ni cambiar al alumno de la lectura anterior.
      const escribiendo = INICIO_CORTO.test(texto) && texto.length < 5;
      const espera = escribiendo ? ESCRITURA : FRAGMENTO.test(texto) ? INACTIVIDAD : terminado ? REPOSO : SIN_ENTER;
      pendiente = setTimeout(confirmar, espera);
    }

    function terminar() {
      if (!texto) return;
      terminado = true;
      programar();
    }

    function escribir(entrada) {
      if (typeof entrada !== 'string' || !entrada) return;
      for (const tecla of entrada) {
        const letra = /^[a-z]$/.test(tecla) ? tecla.toUpperCase() : tecla;
        // La D también es un dígito hexadecimal. Reiniciar solo al detectar DO.
        const docente = ultimaD && letra === 'O';
        ultimaD = letra === 'D';
        if (docente) {
          texto = 'DO';
          terminado = false;
        } else if (letra === 'I' || (!texto && letra === 'D')) {
          // Una nueva I siempre inicia la última tarjeta, incluso al pegar varias.
          texto = letra;
          terminado = false;
        } else if (!texto) {
          // Los botones de la maquinita también emiten 1 y 5. No recortar
          // otros prefijos inválidos de un código pegado o mal escaneado.
          if (/^[15\r\n\t]$/.test(letra)) continue;
          texto = INICIO_CORTO.test(letra) ? letra : '?';
        } else if (tecla === '\r' || tecla === '\n' || tecla === '\t') {
          terminado = true;
        } else if (texto.length <= largo(texto)) {
          // Conservar un carácter de exceso para rechazar la lectura. Un código
          // mal formado o demasiado largo no debe convertirse en otro válido.
          texto += letra;
        }
      }
      if (texto) {
        programar();
        parcial(texto.length, INICIO_CORTO.test(texto));
      }
    }

    function borrar() {
      if (!texto) return;
      if (texto.length > largo(texto)) return limpiar();
      texto = texto.slice(0, -1);
      ultimaD = texto.endsWith('D');
      terminado = false;
      programar();
      parcial(texto.length, INICIO_CORTO.test(texto));
    }

    return {escribir, terminar, limpiar, borrar};
  }
  return {crear};
});
