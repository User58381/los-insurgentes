# Misión navideña · El misterio de las 12 estrellas

## Para jugar

Entra en [Los Insurgentes](https://user58381.github.io/los-insurgentes/) o en la [maquinita](https://user58381.github.io/los-insurgentes/maquinita.html) con tu perfil de 3.º A o 6.º B. El evento va del 15 de diciembre de 2026 al 10 de enero de 2027, hora de Matamoros. La primera vez que entres durante esas fechas, la película comenzará sola. Al terminar o tocar **Saltar historia**, aparecerán las doce misiones de tu grado. Participar es voluntario.

En los siguientes ingresos verás el menú de la aventura, incluso si saltaste la película.

- **Ver historia** o **Volver a ver** abre la película completa de 90 segundos. La maquinita muestra la misma historia y conserva el reloj del turno.
- **Comenzar aventura** permite ir directo a las doce estrellas. Prueba primero la del pino si te gusta buscar objetos o la del teatro si prefieres leer.
- **Seguir jugando libremente** te lleva al patio. Para volver, abre **Mapa → ★ Misión navideña**. Esta entrada también sirve después de las vacaciones.

Puedes hacer los retos en cualquier orden, repetirlos o salir. Cada reto terminado devuelve una estrella. Tras recuperar las doce, abre **Ver mi recompensa** para probar el traje de oro o volver a tu uniforme. El traje se ve en tu pantalla. Los retos no cambian los puntos de la clase.

## Durante la película

Toca el video para pausar o continuar. Los controles permiten volver al inicio, elegir el momento, ajustar la calidad y el volumen, silenciar, mostrar subtítulos y ampliar la imagen. Si tu navegador bloquea el audio automático, la película se inicia con subtítulos. Pulsa **Escuchar desde el inicio** para oírla desde la primera campanada. Si el navegador también bloquea el video, pulsa el botón de reproducción. Si una descarga falla, puedes reintentar o ir directo al mapa.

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

- Los maestros de los grupos participantes pueden abrir una vista de ejemplo desde el mapa. El pase de invitado sigue llevando al juego libre.
- El primer inicio de la película, la reproducción completa, las preferencias, las estrellas y el traje se guardan de forma independiente por perfil y navegador. Al cambiar de dispositivo o navegador, la película puede volver a empezar sola. El almacenamiento restringido y las sesiones temporales pueden perder esos datos al salir. Borrar los datos del sitio borra ese avance. El guardado habitual del juego y la puntuación en línea siguen su curso.
- La temporada se configura en `navidad.js`. El reproductor `navidad-cine.js` solicita un MP4 al iniciar la película por primera vez tras entrar con un perfil participante o cuando se elige reproducirla de nuevo. Cambia de calidad si falla el medio y respeta el ahorro de datos cuando el navegador lo comunica. Los archivos de `assets/navidad` contienen el fondo y la mezcla estéreo. La figura, el uniforme y las operaciones se completan en el dispositivo con `navidad-actor.js`. Los archivos base no incluyen al protagonista en las escenas personalizables.
- El mapa y las actividades de `navidad-retos.js` corresponden al grado de la sesión. La película y los retos funcionan sin llamadas a generadores de video o voz. El cliente usa los sprites del juego.
- Ejecuta `python3 preparar_version.py` después de sustituir medios o código. Verifica con `python3 preparar_version.py --check` y `node --test tests/navidad.cjs`. Para probar el recorrido manualmente, comprueba que la portada de acceso se abre sin descargar video. Verifica que el estreno comience solo tras iniciar sesión, que al saltarlo se abra el mapa correcto y que al volver con el mismo perfil aparezca el menú sin descargas de video. Repite con otro perfil y en la maquinita.
