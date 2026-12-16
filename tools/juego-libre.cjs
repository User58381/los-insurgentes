'use strict';
// Las pruebas del patio seleccionan la opción de juego libre cuando hay
// invitación de temporada. La invitación nunca debe pedir una película.
const assert=require('node:assert/strict');
module.exports=async function juegoLibre(frame){
  await frame.waitForFunction(()=>window.SchoolNavidad&&!window.SchoolNavidad.wantsIntro());
  const invite=frame.locator('#navidad[open][data-page=intro]');
  if(await invite.isVisible()){
    assert.equal(await invite.locator('video').count(),0);
    await invite.locator('[data-nv=free]').click();
    assert(!await invite.isVisible());
  }
  return frame;
};
