'use strict';
// Primer ingreso: salir del estreno. Regresos: elegir juego libre en el menú.
// Fuera de temporada sigue disponible la bienvenida normal del director.
const assert=require('node:assert/strict');
module.exports=async function juegoLibre(frame){
  await frame.waitForFunction(()=>window.SchoolSala?.authenticated()&&window.SchoolNavidad&&
    !window.SchoolNavidad.wantsIntro()&&document.querySelector('#start-screen').hidden&&
    !document.querySelector('#navidad[open][data-page=loading]'));
  const welcome=frame.locator('#welcome-dialog[open]');
  if(await welcome.isVisible())await frame.locator('#welcome-continue').click();
  const movie=frame.locator('#navidad[open][data-page=movie]');
  if(await movie.isVisible()){
    assert.equal(await movie.locator('video').count(),1);
    await movie.locator('[data-nv=home]').click();
  }
  // Al entrar con perfil nuevo también puede aparecer el corto de la Copa.
  const trailer=frame.locator('#navidad[open][data-page=trailer]');
  if(await trailer.isVisible())await trailer.locator('[data-nv=back]').click();
  const invite=frame.locator('#navidad[open][data-page=intro]');
  if(await invite.isVisible()){
    assert.equal(await invite.locator('video').count(),0);
    await invite.locator('[data-nv=free]').click();
    assert(!await invite.isVisible());
  }
  return frame;
};
