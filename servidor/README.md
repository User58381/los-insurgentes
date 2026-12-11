# La sala de Los Insurgentes

El navegador carga el juego desde GitHub Pages. El Worker recibe el ID en un POST y comprueba en el servidor si aparece en exactamente uno de los dos grupos. Un único Durable Object con SQLite gestiona la escuela. Las posiciones se actualizan en memoria. Las recompensas y los saldos se guardan en SQLite. La lista de conectados requiere una sesión válida. De los alumnos desconectados de 6.º B se envían únicamente códigos de personaje y modelos de uniforme.

Las hojas se consultan para comprobar la pertenencia al grupo. Se vuelve a consultar como máximo cada cinco minutos por grupo al iniciar sesión. Si una consulta falla, se admite una copia verificada durante un máximo de 72 horas. Una sesión dura hasta ocho horas. La presencia caduca tras 35 segundos de inactividad. Al volver a entrar con el mismo ID se reemplaza la sesión anterior.

## Configuración privada

Conservar fuera del repositorio las dos listas de fuentes y perfiles. La primera contiene objetos con `classId`, `spreadsheetId` y `gid`. La segunda incluye un objeto por grupo con `classId` y `rows`. Cada fila contiene `id`, `displayName` (nombre de pila), `avatar` (`boy` o `girl`) y `characterId` (la clave del personaje existente en 3.º A o una clave estable como `s6b-01` en 6.º B). No reasignar claves entre alumnos al reordenar las hojas. El servidor no determina el personaje por el nombre de pila.

El programa `servidor/armar-config.mjs` recibe tres rutas en orden, las fuentes, los perfiles y la salida privada. Genera una configuración con referencias HMAC en lugar de ID escolares. Guardar el resultado como secreto `SCHOOL_CONFIG` de Workers, sin añadirlo a los archivos públicos ni al código de la web. Conserva en privado la misma clave en futuras revisiones del padrón y pásala por la variable de entorno `SALA_SECRET` al regenerarlo. Cambiarla separaría los perfiles de sus avances y puntos.

## Publicación

Usar una cuenta con Workers Free. En el directorio raíz, `wrangler.jsonc` declara la clase SQLite y su migración inicial. No se requiere una base D1 aparte. Configurar el secreto antes de habilitar el acceso. El despliegue del Worker debe usar el mismo nombre y espacio de almacenamiento en las siguientes versiones para conservar el marcador.

Comprobar el origen permitido, que un ID de prueba inválido falle y que los perfiles autorizados entren con su grupo y su personaje. Configurar el endpoint HTTPS verificado de la escuela terminado en `/api/sala` en `bootstrap.js`, ejecutar `python3 preparar_version.py` y publicar juntos los archivos de la versión en GitHub Pages. Si la dirección está vacía, la sala queda inactiva y no envía el ID a ningún sitio. Nunca introducir credenciales en esa dirección.

El juego usa un WebSocket por sesión y vuelve a HTTPS temporalmente si la red bloquea el canal. Los movimientos llevan la lista completa solo cuando cambia. El plan gratuito tiene cuotas de solicitudes, duración, filas y almacenamiento. Consultar los [límites de Cloudflare](https://developers.cloudflare.com/durable-objects/platform/pricing/) antes de ampliar el número de grupos. Si se agota una cuota, algunas operaciones pueden fallar. El código no activa planes de pago.

## Pruebas

Con Node 22 o superior, ejecutar `node --test servidor/test/*.test.mjs` y `node --test tests/*.cjs`. Los casos de prueba usan datos ficticios. La comprobación opcional `node tools/verificar-pantallas.cjs` usa Playwright con Chromium y acepta `CHROMIUM_PATH`.
