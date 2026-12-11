# Los Insurgentes · La aventura del saber — v22

## Sala en línea de 3.º A y 6.º B

Para jugar, escribe tu ID de Aula Digital QR. La sala te asigna tu grupo y tu personaje. Al conectarte, tomas el lugar de tu personaje automático y al salir este vuelve a caminar. Los retos de un compañero conectado siguen disponibles mediante los iconos de actividad. El panel lateral indica quién está conectado y en qué lugar de la escuela está. En el patio y los salones, los jugadores en línea caminan con su nombre de pila y un distintivo de color. Pueden saludarse y encontrarse en el mismo lugar. Los maestros y alumnos que forman parte de la aventura siguen ofreciendo sus actividades.

El cartel de la explanada y el pizarrón de Emilio muestran los puntos que los alumnos han ganado **jugando**. Todos ven los mismos totales por grupo. El servicio guarda las recompensas en la base compartida y reconoce los reintentos. Las hojas de reportes se utilizan para validar la identidad. Cada alumno tiene su propio guardado de aventura en el dispositivo.

La puerta entre 1.º B y 5.º A lleva al salón de Emilio. El menú de clima permite probar la lluvia, la tormenta y la neblina del patio.

En **Mapa → Clima y uniforme de invierno**, el martes de 3.º A y el jueves de 6.º B ofrecen dos opciones. El juego muestra Educación Física al inicio. Se puede elegir blanco y cuadros de manera independiente para cada grupo en ese dispositivo. La función `configureUniforms` de `weather.js` aplica ambos horarios sobre la semana de `engine.js`. El reto de uniformes acepta las dos respuestas en el día correspondiente. En automático, los dos grupos pasan a invierno a 18 °C o menos, salvo que se ajuste el umbral.

## Cómo se conserva la partida

- El servidor guarda los puntos confirmados y qué premios recibió cada alumno. Al volver con el mismo ID, incluso desde otro celular, se recuperan el puntaje personal y el marcador de los grupos. Los premios de una sola ocasión se acreditan una vez por perfil. Las victorias del trompo y los goles pueden repetirse.
- El navegador separa la aventura por perfil. Guarda la ubicación, las estrellas, las preguntas de las estaciones, los retos y los récords. Para cambiar de equipo, en **Mapa → Tu partida** usa **Guardar copia completa**. En el destino, entra con el mismo ID y usa **Restaurar copia**. Conserva la copia en privado. Restaurar no suma premios otra vez.
- Si falla el envío de un premio, se reintenta con el mismo identificador. Cuando se permite el almacenamiento local, la cola persiste en IndexedDB. Antes de borrar los datos o cambiar de navegador conviene recuperar la conexión en el equipo original y comprobar los puntos. La copia de la aventura no incluye los envíos pendientes.
- La pestaña recuerda qué hitos de una sola ocasión confirmó durante la sesión de cada alumno. Si se repiten, evita nuevas solicitudes. El servidor sigue comprobando la identidad y las reglas de los premios.

## Novedades de v16

- **Pintura:** 3 minutos y 30 segundos para completar las 12 zonas.
- **Guía del director:** imagen actualizada con uniforme de invierno y explicación accesible junto al cartel.

## También incluido

- **Escondidas con Romina:** habla con ella junto al teatro. Cuenta inicial de
  cinco segundos, cinco compañeros entre ocho escondites posibles, dos minutos,
  pistas, pausa y reintento. Si juegas como Romina se esconden otros compañeros.
  El logro suma 80 puntos la primera vez; las repeticiones mejoran el récord.
- **Clima de Nuevo Laredo:** temperatura en °C con un decimal, consulta al abrir
  y cada 15 minutos, lluvia/nubes/niebla/nieve en exteriores, indicador de último
  dato si no hay conexión. Las demostraciones son temporales y están rotuladas.
- **Invierno:** umbral inicial de 18 °C (incluido), configurable. Chamarra y
  pantalón rojos para niñas; azul marino para niños; polo roja y tenis blancos.
  Aplicado a alumnos, jugador, selector, trompo, teatro y retos. El personal
  conserva su ropa. Las tarjetas didácticas muestran el uniforme del día que
  preguntan, aunque el clima actual sea frío.
- Ambos grupos llevan gala el lunes y polo roja con mezclilla el miércoles y viernes. El martes de 6.º B y el jueves de 3.º A corresponden a blanco y cuadros.
- **Personajes:** 44 disponibles, búsqueda por nombre, filtros, vista previa,
  selección táctil con botón claro y confirmación directa con Enter/A.
- **Controles:** presets habitual/J-K-P, teclas configurables para acción,
  correr/volver y pausa, correr siempre y tres tamaños táctiles. Se mantienen
  flechas/WASD, teclado, móvil y mandos Xbox ya soportados.

## Publicar una actualización

Ejecuta `python3 preparar_version.py` desde la raíz del juego. Publica los cambios junto con `index.html` y `version.json` en la rama `main` de GitHub Pages. El enlace para las familias es siempre [el mismo](https://user58381.github.io/los-insurgentes/).

El juego abierto consulta la publicación cada 15 segundos y cuando recupera el foco o la conexión. Comprueba que el HTML y el manifiesto pertenecen a la misma publicación. En GitHub Pages también comprueba la fecha de publicación para detectar cambios directos. Durante un reto, una pregunta, un menú o un envío de puntos, espera a que termine la actividad. Después guarda la aventura y recupera la sesión en la misma pestaña. Si el navegador impide el guardado, la actualización queda en espera.

La sala usa WebSockets y un Durable Object de Cloudflare Workers con SQLite para guardar las sesiones, los puntos por alumno y grupo y el balón compartido. Consulta [la configuración del servidor](servidor/README.md) antes de activar una instalación nueva. El progreso de la aventura y los cambios hechos en el editor de escuela se guardan en el dispositivo. Al abrir una pestaña nueva o recargar manualmente, se requiere el ID del alumno.

### Actividades nuevas para el mismo enlace

1. Añadir la actividad al juego y conservar los identificadores de los retos anteriores. Si se guarda su progreso, revisar también la validación en `adventure-save.js`. El editor de un dispositivo solo cambia su copia.
2. Si hay una recompensa nueva, definir su clave, sus puntos y si se gana una o varias veces en `servidor/src/sala.mjs`. Probar y publicar en Cloudflare primero. Los cambios de texto o ilustraciones sin recompensas nuevas solo necesitan la publicación web.
3. Ejecutar `python3 preparar_version.py` y `node --test tests/*.cjs servidor/test/*.test.mjs`. Publicar en GitHub Pages el paquete web actualizado, con su manifiesto y la portada. Verificar en una pestaña abierta y otra nueva. Mantener las listas y la configuración privada fuera de GitHub.

La recarga automática intenta retomar la sesión en la misma pestaña durante 90 segundos. Una recarga manual o una sesión caducada pueden pedir el ID. Los puntos confirmados se recuperan desde el servidor. Para cambiar de navegador o celular, la copia de la aventura se puede exportar desde el mapa.

## Controles de escondidas

| Acción | Teclado | Mando | Pantalla |
| --- | --- | --- | --- |
| Caminar | Flechas / WASD | Palanca / cruceta | Cruceta |
| Buscar cerca | Enter | A | Buscar aquí / A |
| Correr | Espacio / Shift | B | Ajuste Correr siempre |
| Pista | H | X | Pista |
| Pausa | E / Escape | START | Pausa |
| Salir | Pausa → Volver al patio | Pausa → B | Volver al patio |

## Clima

Datos: [Open-Meteo](https://open-meteo.com/) y
[documentación](https://open-meteo.com/en/docs). Coordenadas de referencia de la
ciudad: 27.4763, -99.5164; zona horaria America/Matamoros. No solicita ubicación
al jugador ni envía nombres de alumnos. El servicio necesita internet.

Un dato guardado se identifica cuando falla la consulta o tiene más de 45 minutos.
El uniforme sigue ese último dato hasta recibir uno nuevo, o puedes fijarlo en
Clima. Si no hay datos, se usa el uniforme del día. La ropa se conserva dentro
del salón, pero allí no llueve. No se atribuye a la escuela el umbral de 18 °C:
es un valor inicial ajustable del juego.

## Música y efectos

Escondidas reutiliza exactamente `assets/audio/limpieza-criss.mp3` y los efectos
`contador-criss.wav` y `start-106.wav`, ya usados por el dibujo con el maestro Ángel.
Respeta silencio global, pausas y regreso a la música del patio.

## Verificación

`node --test tests/*.cjs` ejecuta pruebas de lógica, integración, guardados,
controles, clima, audio y escondidas. `python3 preparar_version.py` regenera los
hashes de recursos y el identificador v19 después de cualquier edición.
