# Copa Insurgente 3D · ¡Sumas y tumbos!

En la **escuela**, abre el mapa, entra a **La maquinita** y elige **Copa Insurgente 3D**. También se puede entrar por **Sala → Invitar a jugar** cuando hay compañeros en línea. El gabinete con QR comparte la tarjeta y conserva el turno de 180 s. [La práctica abierta](./copa-prueba.html) usa rivales CPU y permite cambiar de monito, grado y atuendo. Funciona con HTTP en un servidor que entregue los módulos .mjs como JavaScript. No inicia sesión.

## Cómo jugar

- **Jugar ya** inicia la Copa contra once CPU identificadas. **Con amigos** permite elegir prueba o Copa, 2 a 12 plazas y si se completan con CPU. Hasta la salida tienen prioridad las personas. Se puede volver a competir en la prueba siguiente aunque se haya caído en la anterior.
- **Prueba rápida** permite elegir entre las tres pistas. **Práctica** da más tiempo, pistas y reintentos, sin premios. **Ensayar salto** permite aprender cuándo brincar. En el engrane hay controles de sonido, contraste, movimiento reducido, modo ligero, vibración y modalidad. Los maestros pueden guardar ajustes de su grupo. El grado del alumno lo valida la sala.
- **Carrera de la corona**. Elige el resultado y entra por el centro de su carril. El triángulo marca hacia dónde vas. Entra cuando se abra la puerta. Chocar con un poste no consume un intento. Si te equivocas dos veces, mantén la dirección al frente y Tiza te guiará por el carril correcto. Cada corredor valida su propia respuesta, incluso si otra persona ha abierto la puerta.
  - Salta sobre los engranes después de la primera puerta. Cruza la regla correcta y salta el hueco del puente de madera.
  - Después de los discos, pisa una estrella para volar sobre las nubes. Elige el trampolín numerado y salta las aspas del campanario.
  - Pasa la última puerta, salta la valla y vuelve a saltar en el centro para tocar la corona.
  - Las flechas dobles indican dónde saltar. El botón cambia a **¡AHORA!**. Si caes, la nube te devuelve al tramo que ya alcanzaste sin cobrar otro intento ni repetir la cuenta. El rescate conserva la puntuación de esa partida.
- **¡Piso o plop!**. Párate sobre el resultado, aunque tengas que cambiar de casilla al final. Cuentan tus pies, incluso en el aire. Hay una burbuja de rescate. Los dos grupos ven el mismo piso con operaciones adaptadas.
- **El rodillo desatado**. Elige una respuesta y salta el lápiz. Puedes cambiar tu elección hasta el cierre. El grupo comparte la velocidad, únicamente se cuentan las respuestas de humanos activos. En la tribuna puedes seguir practicando.

En el modo normal, 3.º A empieza con resultados hasta 10 y avanza hasta 20. En 6.º B se llega hasta 99. Se respetan límites más bajos del maestro y la opción de practicar solo sumas. **Operaciones mixtas** habilita los otros tipos autorizados. Al compartir pista hay una misma ubicación para el acierto de cada tramo y ejercicios adaptados al grado de cada jugador.

| Equipo | Movimiento | Salto | Respuesta en el rodillo |
| --- | --- | --- | --- |
| Pantalla táctil | Toca un letrero o una casilla, o usa la palanca izquierda | SALTAR a la derecha | Toca un número con el otro pulgar |
| Teclado | Flechas o WASD. En la carrera, 1, 2 y 3 eligen carril | Espacio | 1, 2, 3 o izquierda/derecha y Enter |
| Mando estándar | Palanca o cruceta | A | Izquierda/derecha y X o arriba |

En la carrera, toca el número que elegiste. Tu personaje corre hacia ese carril hasta llegar a la puerta. Elige otro letrero para cambiar el rumbo o toca **PARAR** para frenar. En la última recta toca el letrero de la corona. Tú decides cuándo saltar. La palanca, las flechas y el mando siempre pueden retomar el control.

En **¡Piso o plop!** toca la casilla a la que quieres caminar. Espera encima hasta que termine la cuenta. El juego admite cambiar de casilla mientras quede tiempo. Cada toque usa la misma velocidad y las mismas barreras que el movimiento manual. Al girar el teléfono, el movimiento se detiene y los botones se acomodan a la nueva orientación.

En el menú usa la dirección y confirma con Enter o A. Esc o B regresan. El resultado de cada prueba suma hasta 60 de precisión al primer intento y 40 de desempeño. La Copa suma las tres pruebas, desempata por precisión acumulada y comparte la corona si persiste el empate. Una foto se descarga en el dispositivo, sin nombres ni datos de acceso.

## Vestidor y perfil

**Gana puntos estudiando en los juegos de la escuela.** Solo usas esos puntos en el Vestidor 3D. **Has ganado** suma tus puntos escolares y los premios de la Copa. **Te quedan** muestra los que todavía puedes canjear por trajes. Si ganaste 50 puntos y canjeas los lentes de 30, te quedan 20. Tu grupo conserva sus puntos.

El **traje Nochebuena** es un regalo de 0 puntos. Selecciónalo y toca **Equipar**. Con los demás, toca **Canjear**, revisa la resta y confirma para añadir el artículo a tu colección. Luego toca **Equipar** para llevarlo. Elige el búho o el pingüino para activar su miniacompañante. El traje del patio conserva su propia elección. Se puede usar el oro si lo reconoce la escuela. El perfil de alumno conserva la variante niña o niño y la indumentaria del día.

La sesión escolar recupera saldo, propiedad, atuendo, acompañante y elección del oro desde el servidor. Si falla la confirmación, se consulta el perfil antes de mostrar éxito. Las preferencias de sonido y accesibilidad son de cada dispositivo. En invitado y práctica local se puede ensayar sin acumular puntos, gastar ni desbloquear oro.

El servidor suma puntos personales verificados y premios confirmados de Copa y descuenta los costos históricos de las compras. No modifica el pizarrón del grupo. Se otorgan 2 puntos por respuesta inicial correcta, 3 por terminar activamente la prueba y 5 adicionales por ganar una Copa con actividad. El abono se confirma al final de la partida, no en los intermedios. Si sales antes de llegar al podio, los puntos de esa partida no se abonan.

## Arquitectura y operación

- Los módulos de dibujo y sonido se cargan al elegir la Copa. El render usa WebGL 1 y tiene alternativa por software. El motor de dibujo, atlas, muestreo del uniforme, animación y proyección se adaptaron de la revisión histórica 2d85e4f6. Solo hay pistas prediseñadas y un catálogo fijo. La retirada 08f3e79b permanece vigente.
- Las reglas compartidas viven en `servidor/src/copa-motor.mjs`, `copa-mates.mjs` y `copa-partida.mjs`. Los controles viajan al servidor numerados. Cada partida tiene un simulador de paso fijo de 20 ms. La sala resuelve reloj, posición, operación, colisiones y resultados. El cliente predice el movimiento y corrige con las muestras confirmadas.
- La Copa normal reserva 203.5 s y la exprés hasta 147.5 s con introducciones, intermedios y 4 s de podio. Se exigen otros 4.5 s de margen al entrar. Si no alcanza, las pruebas cortas reservan 55 s de carrera o 23 s de piso o rodillo. El marco del gabinete comunica el tiempo restante solo al juego del mismo origen.
- Se anula la entrada a los 480 ms sin señal. Al superar 3.9 s se deja de contar al jugador y en supervivencia pasa a tribuna. Si hay compañeros puede recuperar su sitio durante el margen de reconexión. A los 12.5 s se libera. Si no quedan personas conectadas se cierra la simulación. Una sala efímera perdida no genera premios pendientes. Se conservan las compras y los abonos confirmados.
- `copa-vestidor.mjs` y `copa.mjs` son del servidor. Las tablas aditivas son `copa_compras_v1`, `copa_premios_v1`, `copa_ropa_v1` y `copa_nivel_v1`. Compra única por artículo y perfil, premio único por partida y perfil, equipo con revisión. El catálogo y sus precios se ajustan en `copa-partida.mjs`. Las reglas de operaciones se ajustan en `copa-mates.mjs`.
- El banco de audio pertenece al proyecto escolar. La Copa comparte su contexto y no añade archivos de música. Alterna bonus, pradera, cancha, jefe, meta y victoria. El resorte, el soplido y el plop se sintetizan en el juego.

## Verificación y publicación

1. Usa Node con SQLite integrado y ejecuta `node --test tests/*.cjs servidor/test/*.test.mjs`. Para trabajar solo en la Copa usa `node --test tests/copa-cliente.cjs servidor/test/copa*.test.mjs`. Las identidades de prueba son ficticias.
2. Regenera las huellas con `python3 preparar_version.py` y comprueba con `python3 preparar_version.py --check`. Verifica la vista de prueba y las rutas desde el mapa, Sala y gabinete. Un perfil real nunca debe usarse como dato de prueba.
3. El servidor se activa primero. Integra únicamente los cambios de la Copa en la base desplegada de la escuela y conserva las funciones propias de esa base. Comprueba en la salud pública que `copa` vale 1 y que se conservan las demás funciones. Publica después la web, incluyendo la versión y el manifiesto de recursos. Comprueba el MIME de los tres módulos compartidos y que los hashes correspondan.
4. Para retirar únicamente la Copa publica una revisión nueva sin su tarjeta, aviso ni entradas del selector y regenera el manifiesto. Tras cerrar las partidas en curso se puede retirar el manejador de Copa en la base activa de la sala. Conserva las tablas de compras, premios, ropa y ajustes. No restaures revisiones de funcionalidades retiradas ni reemplaces cambios posteriores.

## Referencias de diseño

La entrevista [Behind the Beans sobre Snowball Survival](https://www.fallguys.com/news/behind-the-beans-the-story-of-snowball-survival?lang=en-US) orientó la anticipación del peligro y la comprobación con pocos o muchos participantes. [Fall Forever](https://www.fallguys.com/news/fall-forever-update) inspiró la recuperación rápida, las ayudas de salto y la referencia de caída. [Moving Parts](https://www.fallguys.com/news/moving-parts-the-brains-behind-the-blocks) motivó agrupar la animación de obstáculos por fase. Pistas, personajes escolares, rótulos y reglas matemáticas son propios de Los Insurgentes. Los tiempos se calibraron para este proyecto.
