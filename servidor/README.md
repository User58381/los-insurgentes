# La sala de Los Insurgentes

El navegador carga el juego desde GitHub Pages. El Worker recibe el ID en un POST y comprueba en el servidor si aparece en exactamente uno de los dos grupos. Un único Durable Object con SQLite gestiona la escuela. Las posiciones se actualizan en memoria. Las partidas, recompensas y saldos se guardan en SQLite. La lista de conectados requiere una sesión válida.

Al entrar o reanudar una sesión válida, cada personaje de 6.º B incluye su código de juego, el modelo de uniforme y el nombre de pila validado del perfil privado. El navegador mantiene estos rótulos en memoria hasta que termina la sesión. Un cliente que reciba solo los dos primeros campos conserva el rótulo de grupo.

Las hojas se consultan para comprobar la pertenencia al grupo. Se vuelve a consultar como máximo cada cinco minutos por grupo al iniciar sesión. Si una consulta falla, se admite una copia verificada durante un máximo de 72 horas. Una sesión dura hasta ocho horas. La presencia caduca tras 35 segundos de inactividad. Al volver a entrar con el mismo ID se reemplaza la sesión anterior.

## Apariencia de la misión navideña

La sala indica `goldOutfit: 1` en la portada de estado y en el inicio y la reanudación de sesión. El estudiante que lleva el traje de oro añade `gold: true` a su actualización normal de presencia. Al volver al uniforme se omite el campo. La sala reenvía la elección a los demás en la misma zona. El WebSocket compacto añade un séptimo valor opcional de 1 a la posición. Se conservan el avatar, los saludos, el intervalo de sincronización y la protección de los nombres frente a invitados.

La capacidad `staffGold: 1` habilita el oro de cortesía para las sesiones docentes verificadas de Ángel y Emilio y el pase de apoyo de Alex. Los tres entran con oro de forma predeterminada. El botón de Sala envía `gold: false` al elegir ropa normal y `gold: true` al volver al oro. Solo cambia la presencia de la sesión. Estos trajes quedan fuera del registro de premios de los alumnos.

El aspecto es cosmético. No otorga puntos ni permisos. La presencia de un traje por sí sola tampoco desbloquea el premio. La preferencia del alumno y las estrellas se guardan por separado de la presencia.

## Registro navideño de oro

La capacidad `goldRegistry: 1` anuncia que la sala acepta el aviso `goldClaim` de un estudiante con sesión válida. Se envía al completar las doce estrellas y al entrar con ese logro desde un navegador anterior, incluso si el personaje lleva el uniforme. La primera fecha registrada es la del aviso del cliente. Esta información orienta al docente y no valida respuestas ni sirve para asignar calificaciones.

La tabla independiente `sala_gold_2026` guarda la referencia privada del perfil, el grupo, el modelo del personaje y la fecha del primer aviso. Se crea al abrir la base sin alterar las partidas ni los puntos. Un registro previo permite recuperar el premio completo desde cualquier dispositivo. Para importar estrellas antiguas que nunca llegaron a la sala se necesita el navegador que aún las conserve.

La consulta de solo lectura `POST /api/oro` requiere el origen exacto del visor y la credencial docente vigente. La vista de Ángel abarca ambos grupos y la de Emilio, 6.º B. No inicia partidas. La lista incluye solo los premios registrados y los trajes que se ven en la sala en ese momento. Si el cliente aún no reportó el premio, la fecha queda vacía. Se excluyen IDs de entrada, claves, identificadores internos y ubicaciones. La señal de presencia caduca a los 35 segundos.

## Estrellas y oro por perfil

La capacidad `goldCloud:1` se anuncia en el estado de la sala, el ingreso y la reanudación. Solo un alumno autenticado de 3A o 6B recibe su propia copia `holiday` con `stars` (máscara de doce bits), `gold` (ropa elegida), `rev` (revisión de la preferencia) y `seq` (secuencia de ropa de la sesión). La clave de propietario se obtiene del servidor, sin ID adicional. No se incluye la copia en la presencia ni en la consulta docente.

`save` y `leave` en el origen del juego admiten una propiedad opcional `holiday`. Se envía `{stars}` tras una estrella nueva o una importación, y `{stars:4095,gold,seq}` para cambiar de ropa. El cliente reintenta con la misma secuencia. El servidor une por bits todas las estrellas, ignora preferencias de secuencias antiguas y limita las escrituras a cambios reales. El envío de una partida general puede viajar en el mismo mensaje. Cuando hay cambios, se verifica la sesión, se guarda y, si corresponde, se cierra la sesión en una transacción. Cada cliente conserva una copia en la clave habitual del perfil para reconciliar cambios sin conexión.

La tabla adicional `sala_holiday_2026` se crea si falta. Nunca se vacía el registro de ganadores. Un recibo anterior en `sala_gold_2026` equivale a las doce estrellas, incluso si solo quedó parte del mapa local. Se mantiene el primer aviso al cambiar de ropa o recuperar una copia. La máscara se basa en el avance declarado por el juego y no sirve para calificar. Los clientes antiguos conservan `goldClaim`. Los movimientos ordinarios no leen ni escriben la tabla del evento.

Durante la transición, una sesión de alumno que todavía solo cuenta con el registro tradicional puede pedir su propia copia con `wantHoliday:1` en un movimiento normal de `sync`, tanto por HTTPS como por WebSocket. El cliente incluye la petición como máximo una vez cada 30 segundos hasta que recibe el estado. El resto de movimientos no consulta el registro. No hace falta volver a enviar la credencial de entrada. Los códigos breves se resuelven en la sala y la respuesta verificada distingue al alumno del personal de apoyo.

Al publicar, mantener la instancia de la escuela y su clave de identidad. Aplicar el cambio a la versión de producción preservando sus extensiones. Verificar `goldCloud:1`, `goldRegistry:1`, `goldOutfit:1` y `staffGold:1`. Comparar con `node --test servidor/test/*.test.mjs tests/navidad.cjs tests/sala-actualizacion.cjs` usando solo datos ficticios.

## Recuperación de la aventura

Al entrar o reanudar una sesión, el servidor devuelve la última copia del perfil con su revisión y secuencia. La tabla `sala_progress` mantiene una fila por alumno, identificada con una clave HMAC. Las credenciales, los nombres y los puntos se mantienen fuera de la copia. Solo la sesión vigente puede modificarla. El registro de premios determina el saldo personal y los totales por grupo.

Los envíos ordinarios de la sala llevan la partida únicamente si hay cambios pendientes. Se agrupan los avances importantes desde los 4 segundos, los récords desde los 30 y el movimiento desde los 90. El envío efectivo depende de la siguiente sincronización y de la conexión. Al ocultar la pestaña o pulsar guardar se intenta enviar el cambio de inmediato. Al salir se adjunta la última copia pendiente. El cierre abrupto de un navegador puede interrumpir ese envío.

Cada cambio lleva una secuencia por sesión. La misma secuencia y el mismo contenido se confirman sin otra escritura. La comprobación de la sesión y la escritura se hacen dentro de la misma transacción. Si dos dispositivos tienen cambios pendientes para el mismo alumno, se conserva el lugar de la revisión del servidor más reciente y se combinan logros y mejores marcas compatibles.

## Claves docentes

El secreto independiente `TEACHER_ACCESS` contiene un objeto JSON. Cada clave de grupo (`3A` o `6B`) tiene como valor el resumen SHA-256 hexadecimal del ID docente completo en mayúsculas y sin espacios. El ID lleva el prefijo `DOC` y 24 caracteres hexadecimales obtenidos con un generador criptográfico. Guardar las claves fuera de Git y entregar cada una por separado. Para revocar una clave, retirar el campo correspondiente o reemplazar el resumen, conservando el del otro docente. La próxima validación de las sesiones afectadas caducará. Sin este secreto solo se admiten alumnos.

El servidor asigna el rol al entrar y vuelve a verificar la sesión al solicitar la acción `editor`. Los maestros quedan fuera de los premios y del marcador. Los ajustes de escuela son locales al navegador. El servidor no publica modificaciones del mapa.

## Configuración privada

Conservar fuera del repositorio las dos listas de fuentes y perfiles. La primera contiene objetos con `classId`, `spreadsheetId` y `gid`. La segunda incluye un objeto por grupo con `classId` y `rows`. Cada fila contiene `id`, `displayName` (nombre de pila), `avatar` (`boy` o `girl`) y `characterId` (la clave del personaje existente en 3.º A o una clave estable como `s6b-01` en 6.º B). No reasignar claves entre alumnos al reordenar las hojas. El servidor no determina el personaje por el nombre de pila.

El programa `servidor/armar-config.mjs` recibe tres rutas en orden, las fuentes, los perfiles y la salida privada. Genera una configuración con referencias HMAC en lugar de ID escolares. Guardar el resultado como secreto `SCHOOL_CONFIG` de Workers, sin añadirlo a los archivos públicos ni al código de la web. Conserva en privado la misma clave en futuras revisiones del padrón y pásala por la variable de entorno `SALA_SECRET` al regenerarlo. Cambiarla separaría los perfiles de sus avances y puntos.

## Publicación

Usar una cuenta con Workers Free. En el directorio raíz, `wrangler.jsonc` declara la clase SQLite y su migración inicial. No se requiere una base D1 aparte. Configurar el secreto antes de habilitar el acceso. El despliegue del Worker debe usar el mismo nombre y espacio de almacenamiento en las siguientes versiones para conservar el marcador.

Comprobar el origen permitido, que un ID de prueba inválido falle y que los perfiles autorizados entren con su grupo y su personaje. Configurar el endpoint HTTPS verificado de la escuela terminado en `/api/sala` en `bootstrap.js`, ejecutar `python3 preparar_version.py` y publicar juntos los archivos de la versión en GitHub Pages. Si la dirección está vacía, la sala queda inactiva y no envía el ID a ningún sitio. Nunca introducir credenciales en esa dirección.

El juego usa un WebSocket por sesión y vuelve a HTTPS temporalmente si la red bloquea el canal. Los movimientos llevan la lista completa solo cuando cambia. El plan gratuito tiene cuotas de solicitudes, duración, filas y almacenamiento. Consultar los [límites de Cloudflare](https://developers.cloudflare.com/durable-objects/platform/pricing/) antes de ampliar el número de grupos. Si se agota una cuota, algunas operaciones pueden fallar. El código no activa planes de pago.

## Estimar el consumo de la sala

Se usa el total conectado en toda la escuela, aunque se repartan entre el patio y los salones. Con compañeros en escena, el límite normal de envío va de 330 ms en grupos pequeños a 800 ms con 58 jugadores. El cliente espera la respuesta antes de iniciar la siguiente pausa. Un saludo o una patada pueden adelantar un envío. Durante las actividades individuales se espacia a 4.5 s y se pausa al ocultar la pestaña. Si la red bloquea el WebSocket, el respaldo HTTPS pasa de 2.5 s a 14.5 s con 58 alumnos y los reintentos del canal se espacian hasta cinco minutos.

Con 58 alumnos activos, sin latencia ni reconexiones, se proyectan 58 × 3,600 ÷ 0.8 = 261,000 mensajes entrantes por hora. La [tarifa de Durable Objects](https://developers.cloudflare.com/durable-objects/platform/pricing/) computa 20 mensajes entrantes como una solicitud. El panel de métricas puede mostrar los mensajes sin dividir. La estimación es de 13,050 solicitudes equivalentes por hora de movimiento. Con respaldo HTTPS general serían 14,400 solicitudes de sincronización por hora. Hay que añadir ingresos, aperturas del canal, reintentos, premios y salidas.

En el ensayo local, 464 sincronizaciones normales de 58 jugadores ficticios leyeron 928 filas y escribieron cero. Las lecturas del tablero, del clima y de los premios se suman aparte. El límite de filas es independiente del de solicitudes. Los controles de versión van a GitHub Pages. Las cuotas de Cloudflare se comparten con el resto de la cuenta y se reinician a las 00:00 UTC.

En la simulación local de v23, una ronda de 58 jugadores con cambios en su partida agregó 58 lecturas y 58 escrituras. Repetir los mismos paquetes agregó 58 lecturas y cero escrituras. Para cinco horas de movimiento continuo se estiman hasta 11,600 guardados periódicos de posición en total. Los logros, cambios de sala, partidas nuevas, guardados manuales y salidas se cuentan aparte. El marcador se actualiza al recibir puntos o goles y comprueba la caché cada minuto si sigue sin cambios.

El navegador comprueba la cabecera de versión de GitHub Pages cada 15 segundos mientras está visible y conectado, si el servidor proporciona la fecha. Descarga el manifiesto al detectar otra fecha, en la comprobación manual, como respaldo cada cinco minutos o si el servidor no admite la consulta de cabeceras.

## Pruebas

Con Node 22 o superior y Python 3, ejecutar `node --test servidor/test/*.test.mjs` y `node --test tests/*.cjs`. Los casos de prueba usan datos ficticios. La comprobación opcional `node tools/verificar-pantallas.cjs` usa Playwright con Chromium y acepta `CHROMIUM_PATH`.
