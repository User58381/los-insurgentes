# Música en el teatro y la posada

## Dónde tocar

- Abre **Mapa** para ver los dos accesos musicales juntos desde cualquier salón.
- El regalo rojo **Posada · Usos Múltiples** abre «¿Quieres tocar en la posada?». También puedes tocar el regalo sobre la rampa o acercarte y pulsar **A**.
- La nota azul **Teatro** permite elegir entre **Ensayo con Ángel** y **Feliz Navidad**. Tócala en el escenario al oeste de la explanada. Para usar las opciones de grupo acércate a las escaleras y pulsa **A**.
- En **Feliz Navidad**, Vannia toca el ukelele y el maestro Ángel toca la guitarra. En Usos Múltiples el coro se coloca en dos filas. Si eres Vannia o Ángel, tomas tu lugar en la banda. El resto de los jugadores se incorpora al coro. El juego reconoce al personaje por la clave del perfil, sin comparar nombres entre grupos.
- Las ilustraciones y los personajes se dibujan por separado. El fondo de Usos Múltiples se carga al entrar. El video y las fotos de referencia quedan fuera de la distribución.

## Controles

Pulsa al coincidir el centro de la flecha en movimiento con el de su silueta de arriba. Toca una vez por flecha. Fallar permite seguir con la canción.

- **Celular**. Toca el botón de color o cualquier punto de su columna. El símbolo de música controla el sonido.
- **Teclado**. Usa las flechas o A, S, W y D para izquierda, abajo, arriba y derecha. Enter confirma. E o P pausa y continúa. Espacio o Esc regresa.
- **Mando**. Usa la cruceta o la palanca para tocar, A para confirmar, START para pausar y B para volver.
- **Ajuste del ritmo**. Si oyes la nota después de ver coincidir las flechas, prueba «Después» en pasos de 50 ms. Si la oyes antes, elige «Antes». El límite es 250 ms en cada dirección. Puedes cambiarlo desde la pausa. La velocidad y afinación de los MP3 se mantienen.

## Dos melodías, un solo reloj

| Canción | Duración de audio | Notas de la guía | Primer toque | Último toque |
| --- | --- | --- | --- | --- |
| Ensayo con el maestro Ángel | 2 min 36 s | 609 | 2.730 s | 153.504 s |
| Feliz Navidad · Gameboy | 2 min 49.6 s | 649 | 2.614 s | 168.014 s |

Los dos archivos son instrumentales. La transcripción sigue al instrumento principal y sus respuestas. En el ensayo se estimó una base cercana a 99 pulsos por minuto con tiempos locales. En Feliz Navidad la referencia es de unos 148. Se revisaron las alturas, las entradas y las duraciones en cada mezcla. La separación de adornos y octavas superpuestas es una interpretación musical.

`theater-song.js` comparte la línea de notas con los MIDI. Cada fila de `lead` contiene inicio en milisegundos, altura MIDI, duración en milisegundos y los carriles de Tranquilo y Reto. El cero deja esa nota a la banda. Los valores del 1 al 4 activan las columnas de izquierda a derecha. Se seleccionaron ataques reales de la melodía para que el juego resulte tocable. Las rutas de las dos dificultades pueden variar.

El MP3 de ensayo conserva su archivo original. El MP3 navideño conserva los datos de audio de la grabación y omite la carátula y etiquetas ajenas al juego. No se reproduce un sintetizador encima de los MP3.

`theater-engine.js` usa tiempos absolutos para dibujar y calificar. `theater-ui.js` lee `audio.currentTime`. El avance se detiene durante pausas y esperas de red. Al salir del juego se reanuda el sonido del patio. La canción termina con el evento `ended`. Las poses de la banda se actualizan hasta 30 veces por segundo y los controles siguen el reloj de audio por separado.

## Puntuación y pruebas

Se conservan el registro `insurgentes-theater-record-v1`, el ajuste personal y el récord por dificultad compartido entre canciones.

| Nivel | Flechas por canción | Margen | Tiempo de viaje |
| --- | --- | --- | --- |
| Ensayo tranquilo | 168 | ±250 ms | 2.40 s |
| Reto del ritmo | 335 | ±190 ms | 1.94 s |

Cada acierto se juzga una vez. Se conserva el sistema de puntos y bonos de la escuela. En cuentas con premios repetibles, cada diez aciertos dan 5 puntos de juego y al final se obtiene un solo bono de 10, 20 o 30 puntos al alcanzar el 50 %, 75 % o 90 % de precisión.

`node --test tests/posada.cjs tests/integracion.cjs tests/acciones-puntos.cjs` verifica la huella de cada audio, los ataques, el recorrido, los cambios de canción, los controles, los premios y el reparto.

## Arte

El salón de la posada se generó con la herramienta de imágenes integrada de ChatGPT a partir de una descripción del espacio y del montaje navideño. La escena utiliza `assets/posada-usos-multiples.webp`. La silla de Vannia, su ukelele, el suéter, los adornos, el vestuario del coro y el movimiento se dibujan en Canvas sobre los personajes del juego.

### Material original del teatro

Se usó la herramienta integrada **imagegen**, con referencias locales del
maestro Ángel y del mapa. Se conservaron los archivos de fondo y guitarra,
conservando el alfa de la hoja de guitarra. El juego recorta cada pose con sus
coordenadas y la alinea por los pies. Los alumnos y profesores se dibujan usando
sus atlas existentes. Las notas musicales, flechas y efectos son gráficos de
Canvas que pueden animarse con el reloj del audio.

### Maestro Ángel con guitarra

Referencia: `assets/maestro-angel.png`. Fondo transparente. Prompt:

Use case: identity-preserve. Asset type: a transparent 2 by 2 animation sprite sheet for a pixel-art school RPG. Edit the supplied Maestro Ángel character sheet: replace the four directional poses with FOUR FRONT-FACING GUITAR-PLAYING ANIMATION POSES, keeping the SAME recognizable teacher identity: warm tan skin, swept-up brown hair, brown full beard, large friendly dark eyes, red polo shirt, khaki trousers, brown and cream sneakers. Each complete character holds the same warm honey-brown acoustic guitar across his torso, neck pointing toward his left (image right); his left hand holds the fretboard and right hand changes only between a low strum, a high strum, a mid strum, and a small smiling singing pose. Same body scale, face, guitar, feet placement and baseline in all four frames. Arrange exactly four fully separate sprites in a regular TWO ROWS BY TWO COLUMNS grid with large transparent gutters; no overlap or clipping; each sprite centered in its equal cell. Match the crisp detailed chunky square pixels, dark outlines and colorful shading of the reference, like a beautiful handheld RPG. Truly transparent alpha background, no black or white matte, no text, no labels, no floor, no musical notes baked into the sprite, no cast shadows. This is game animation art, not a presentation.

### Fondo del teatro

Referencia: `assets/mapa.png`. Fondo opaco. Prompt:

Use case: stylized-concept. Asset type: pixel-art backdrop for a playable school music rehearsal. Reimagine ONLY the little outdoor theater visible on the LEFT side of the reference school map as a closer, beautifully detailed landscape scene seen from a moderately elevated front view, as in a polished colorful handheld 2000s RPG. Match the actual school architecture: a simple orange freestanding BACK WALL framed with BLUE trim, a broad low raised rectangular stage with pale cream concrete tiled floor, small steps at the RIGHT, NO roof or canopy. Tall lush green school trees at the outer edges, orange classrooms with blue doors and cream roofs visible behind the stage, warm sunny sky at the very top. The backdrop must have EMPTY SPACE for game characters: stage occupies the central upper half, front wall around y=15 to 31 percent, a broad clear stage floor y=31 to 56 percent. The lower 44 percent is the wide gray square-tiled EXPLANADA, flat and empty for rows of spectators. The whole stage is visible from x=14 to x=87 percent; trees may frame its edges but must not obscure the middle. Level front of stage and broad audience area. Crisp individual pixel blocks, rich painterly pixel shading, warm peach and cream stone, deep emerald foliage, blue and orange accents; magical, inviting school-day atmosphere, careful pixel texture. LANDSCAPE 3:2 composition. NO people, NO teacher, NO students, NO chairs, NO instruments, NO arrows, NO game HUD, NO text, NO letters, NO signage, NO watermark. Leave the entire stage and central plaza uncluttered so the game can animate teachers and children there. Preserve the recognizable simple blue-orange school theater, not a grand concert hall.
