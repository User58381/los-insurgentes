# La posada de Los Insurgentes

## Jugar en clase

En la explanada, frente al salón de 1.º A, hay dos piñatas. El puesto y su marcador del mapa llevan a la misma actividad. Cada persona puede elegir cualquiera de las dos fiestas. La estrella de Ángel tiene siete picos y una nochebuena de papel. Emilio cuida el muñeco con gorro, bufanda y nariz de zanahoria.

La persona que invita puede seleccionar hasta siete compañeros conectados. Sin selección, la invitación queda abierta. Quien la crea puede empezar enseguida. A los 40 segundos la fila arranca con quienes se hayan unido. Si hay menos de seis participantes, se agregan niños del juego hasta llegar a seis. Pueden jugar hasta ocho personas sin NPC.

| Momento | Pantalla táctil o ratón | Teclado o mando |
| --- | --- | --- |
| Abrir en el patio | Tocar el puesto o usar A cerca | Enter o A |
| Golpear | Tocar la piñata o el botón grande | Espacio, Enter o A |
| Echar una porra | Pulsar ¡Animar! una vez por turno | Espacio, Enter o A |
| Mover la cuerda | Arrastrar en la pista o usar la palanca | Flechas, WASD o palanca |
| Juntar dulces | Tocar un destino o usar la palanca | Flechas, WASD o palanca |
| Responder | Tocar uno de los tres números | 1, 2, 3 o elegir con flechas y confirmar |
| Volver al patio | Tocar × | Escape o B |

Si entra el maestro del grupo elegido con su perfil docente, puede dirigir la cuerda cuando les toca a los demás. En cualquier otro caso la mueve el personaje original del maestro. Cada jugador tiene dos oportunidades por turno. Un golpe bajo, dentro del alcance, vale doble. Los NPC pegan una vez y dan paso al siguiente niño.

La estrella reparte de 49 a 61 dulces. El muñeco reparte de 63 a 80. Hay 12,5 segundos de carrera después del estallido. La ronda termina antes si se acaba el último dulce. Los totales corresponden siempre a bolsas reales y pueden incluir el cero.

## El reto y los puntos

Una vez terminada la carrera se fija la bolsa de cada participante. La sala elige para cada jugador a otra persona o NPC de esa misma ronda. En tercero favorece sumas hasta 20 y en sexto, sumas algo mayores o con llevada. Se mantienen las cantidades reales incluso cuando sean más altas. Las otras opciones se generan a partir de errores de una o dos unidades, cifras cercanas o una decena. Las tres opciones son distintas y cambian de orden.

La pregunta y las dos bolsas se pueden volver a escuchar. Tras un error, se iluminan los dulces de uno en uno. La ayuda y los reintentos son gratuitos. Solo al elegir el resultado correcto se intenta registrar un premio de 10 puntos. El identificador del premio lo emite el servidor. La clave `play:pinata-suma` queda fuera de las recompensas que admite el cliente mediante `action:score`. La sala aplica sus reglas habituales de puntos, ruleta y perfiles docentes. Si se alcanza el límite de premios, se puede terminar la actividad sin generar otro cobro.

## Cómo se sincroniza

- `pinata.js` dibuja el puesto y recibe invitaciones. Solo carga la interfaz, las reglas, la pista y la voz al entrar.
- `servidor/src/pinata-motor.mjs` contiene las reglas y una simulación de paso fijo de 40 ms. La semilla compartida determina trayectorias, rebotes y variedades. La sala decide turnos, daño, posición, dueño único de cada dulce y resultado del cálculo.
- `servidor/src/pinata.mjs` administra filas y rondas temporales del mismo Durable Object. Cada consulta entrega solo la pregunta del perfil autenticado. Los identificadores de las invitaciones son temporales. Un invitado no recibe los nombres del padrón. Al salir, un NPC puede continuar en el lugar del participante para que la ronda siga.
- `pinata-red.js` manda direcciones, destinos, porras y pulsaciones numeradas por un canal WebSocket de la sesión escolar con respaldo HTTPS. Se descartan duplicados y tramas tardías. El navegador interpola los movimientos. El alumno no decide su inventario ni los puntos.
- `pinata-arte.js` reutiliza los personajes y uniformes de la aventura. Limita el papel en pantalla a 176 partículas y a 120 en vertical. Respeta la preferencia de movimiento reducido. El fondo se redimensiona una vez por orientación.
- `pinata-sonido.js` usa directamente la música, los avisos del reloj y el sonido de acierto de la limpieza con Criss. Los sonidos de cuerda, papel y dulces se generan en Web Audio. La voz mexicana está preparada por fragmentos del 0 al 80. Las cifras se reproducen dentro del juego, sin enviar nombres ni operaciones a terceros. Hay un respaldo con voces en español instaladas localmente cuando el dispositivo las ofrece.

Los dibujos nuevos de `assets/pinata/` se generaron con GPT Image usando el patio navideño y los dibujos de la limpieza como referencias. La voz `voz.mp3` se preparó con Itzel de ElevenLabs. El juego no necesita claves de IA. Las rondas expiran a los 12 minutos y se conservan en memoria. Si se reinicia el servidor se puede perder una ronda abierta. Los puntos ya registrados siguen en la base escolar. Una sala anterior que todavía no anuncie `pinata:1` permite practicar sin puntos ni invitaciones.

## Verificar o actualizar

Desde la raíz del juego, con Node.js con SQLite, Python y Playwright instalados, usar los comandos siguientes. En Windows puede usarse `python` en lugar de `python3`. Para un Chrome local se puede indicar su ruta en `CHROMIUM_PATH`.

```sh
python3 preparar_version.py
python3 preparar_version.py --check
node --test tests/*.cjs servidor/test/*.test.mjs
node tools/verificar-pinata.cjs
node tools/verificar-maquinita.cjs
```

La prueba de la piñata abre una partida de dos perfiles con invitación privada y otra individual en paralelo. Comprueba ambos grupos, teclado, controles táctiles, reintento, premios y separación de partidas en SQLite en memoria. Con `WEBKIT=1` usa WebKit. Con `PINATA_DIR` guarda capturas. Con `PINATA_PUBLIC=1` usa los archivos publicados en Pages, manteniendo los perfiles y la sala de prueba en local.

Al publicar hay que integrar primero los cambios de servidor sobre el Worker vigente, conservando la configuración privada y la base. Verificar que sigue anunciando sus capacidades anteriores y ahora ofrece `pinata:1`. Después se actualizan juntos los recursos de GitHub Pages, `index.html` y `version.json`. El cambio no requiere migraciones ni modifica el formato de los guardados.
