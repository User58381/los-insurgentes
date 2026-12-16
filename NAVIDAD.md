# Misión navideña · El misterio de las 12 estrellas

## Para jugar

Entra en [Los Insurgentes](https://user58381.github.io/los-insurgentes/) o en la [maquinita](https://user58381.github.io/los-insurgentes/maquinita.html) con tu perfil de 3.º A o 6.º B. La aventura está activa todo el año. La primera vez que entres, la película comenzará sola. Al terminar o tocar **Saltar historia**, aparecerán las doce misiones de tu grado. Participar es voluntario.

En los siguientes ingresos verás el menú de la aventura, incluso si saltaste la película.

- **Ver historia** o **Volver a ver** abre la película completa de 90 segundos. La maquinita muestra la misma historia y conserva el reloj del turno.
- **Comenzar aventura** o **Continuar aventura** abre el mapa del grupo con los lugares y las estrellas que ya recuperaste.
- **Seguir jugando libremente** te lleva al patio. Toca el pino o la brújula para volver. También puedes acercarte al pino y pulsar **A** o abrir **Mapa → ★ Misión navideña**.

## Sigue la brújula

1. Toca **Ir a buscarla**. Si estás en la calle, acércate al portón azul y pulsa **A** para entrar. Si estás en un salón, la brújula te mostrará la salida.
2. Camina con las flechas del teclado, la cruceta del teléfono o el control. La flecha de la brújula te guía alrededor de los edificios hasta la primera estrella pendiente.
3. Al llegar, toca la estrella o pulsa **A** o **Enter**. Resuelve el reto y elige **Buscar la siguiente estrella**. Puedes parar cuando quieras.
4. Sigue por la fuente, el teatro, la dirección, los salones de tercero y sexto, la cancha, los columpios, los toboganes, la cooperativa, Usos Múltiples, el pino y la explanada.

Si prefieres, toca directamente un número del mapa o un reto de la lista. Puedes repetir, adelantar o retomar un reto sin perder estrellas. Al reunir las doce recibirás tu personaje de oro. En **Ver mi recompensa** puedes volver al uniforme o ponerte el traje otra vez. Tus puntos de clase se conservan por separado.

La voz explica cómo salvar la Navidad, lee las pistas y anuncia tu progreso. Usa **Voz** para silenciar y **Repetir** para escuchar de nuevo. Los dos memoramas de los maestros en la explanada también leen las tarjetas. Los textos permanecen disponibles si juegas en silencio.

## Durante la película

Toca el video para pausar o continuar. Los controles permiten volver al inicio, elegir el momento, ajustar la calidad y el volumen, silenciar, mostrar subtítulos y ampliar la imagen. Si tu navegador bloquea el audio automático, la película se inicia con subtítulos. Pulsa **Escuchar desde el inicio** para oírla desde la primera campanada. Si el navegador también bloquea el video, pulsa el botón de reproducción. Si la descarga se queda diez segundos sin recibir datos mientras la película espera, el reproductor intenta continuar en una calidad más ligera desde la misma posición. En 480p intenta reconectar una vez. Puedes reintentar con ▶ o ir directo al mapa. La pausa y el cierre de la historia detienen la recuperación automática.

| Tecla | Acción |
| --- | --- |
| Espacio o K | Pausar o reanudar |
| Flechas izquierda y derecha | Retroceder o avanzar cinco segundos |
| C | Alternar subtítulos |
| M | Alternar sonido |
| F | Ampliar o salir de pantalla completa |
| Esc | Regresar |

El reloj de la maquinita sigue corriendo. Al terminar los tres minutos, se cierra la sesión, incluso durante la película. Si empiezas en un equipo y continúas en otro, cada uno conserva su propio avance navideño.

## Para docentes y mantenimiento

Al entrar con su pase habitual, Ángel, Emilio y Alex llevan automáticamente el traje de oro. Los jugadores de la misma zona pueden verlo. Desde **Sala** pueden elegir **Usar mi ropa normal** o **Usar mi traje de oro** durante la partida. Esta cortesía se activa al iniciar una sesión y queda fuera de los premios de los alumnos. Conserva los puntos, las estrellas y los permisos de cada persona.

La Galería de oro permite consultar por separado los premios registrados y los trajes en uso. El juego informa a la sala al obtener las doce estrellas o al entrar con ese logro ya guardado. Para registrar un premio anterior hay que volver a entrar desde el navegador en el que se ganó. Los avisos no contienen respuestas ni otorgan puntos adicionales. Las estrellas y el traje elegido siguen guardándose en el dispositivo habitual.

- Los maestros de los grupos participantes pueden abrir una vista de ejemplo desde el mapa. El pase de invitado sigue llevando al juego libre.
- El primer inicio de la película, la reproducción completa, las preferencias, las estrellas y el traje se guardan de forma independiente por perfil y navegador. Al cambiar de dispositivo o navegador, la película puede volver a empezar sola. El almacenamiento restringido y las sesiones temporales pueden perder esos datos al salir. Borrar los datos del sitio borra ese avance. El guardado habitual del juego y la puntuación en línea siguen su curso.
- El evento es permanente. El sufijo `navidad-2026` identifica el guardado original y se conserva para recuperar partidas anteriores. El reproductor `navidad-cine.js` solicita un MP4 al iniciar la película por primera vez tras entrar con un perfil participante o cuando se elige reproducirla de nuevo. Cambia de calidad si falla el medio y respeta el ahorro de datos cuando el navegador lo comunica. Los archivos de `assets/navidad` contienen el fondo y la mezcla estéreo. La figura, el uniforme y las operaciones se completan en el dispositivo con `navidad-actor.js`. Los archivos base no incluyen al protagonista en las escenas personalizables.
- El mapa y las actividades de `navidad-retos.js` corresponden al grado de la sesión. La película y los retos funcionan sin llamadas a generadores de video o voz. El cliente usa los sprites del juego.
- Las rutas parten de las colisiones del motor. Si modificas las zonas transitables, regenera el plano con `node tools/trazar-caminos.cjs`. Compruébalo con `node tools/trazar-caminos.cjs --check`. El mapa usa `navidad-ruta.js` y mantiene habilitada la entrada por lista incluso si la brújula tarda en descargarse.
- Los archivos MP3 de `assets/navidad/voz/` y `assets/audio/voz-memorama.mp3` se cargan al necesitarlos. `navidad-clips.js` contiene los intervalos de las frases. El audio de la búsqueda se detiene al salir o cambiar de perfil. Si falta Web Audio, la guía y los memoramas usan el reproductor de audio del dispositivo para escuchar las mismas grabaciones.
- Ejecuta `python3 preparar_version.py` después de sustituir medios o código. Verifica con `python3 preparar_version.py --check` y `node --test tests/navidad.cjs tests/navidad-ruta.cjs`. Para probar el recorrido manualmente, comprueba que la portada de acceso se abre sin descargar video. Verifica que el estreno comience solo tras iniciar sesión, que al saltarlo se abra el mapa correcto y que al volver con el mismo perfil aparezca el menú sin descargas de video. Repite con otro perfil y en la maquinita.
