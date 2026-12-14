# Adaptación web del Pac-Man educativo

Se analizaron las clases Java suministradas y los archivos del proyecto Java,
en particular `Operacion`, `ArcadeCommon_GameModel`, `ArcadePacMan_HUD` y
`ArcadePacMan_GameRenderer`.

Las reglas educativas conservadas son: sumas aleatorias de 0 a 9; cuatro
respuestas distintas asociadas a los cuatro fantasmas; activación con bolita
energizadora; resultado correcto que da 500 puntos y cambia de nivel; tres vidas.

La implementación web usa JavaScript y Canvas, con un laberinto propio de 21 × 23
casillas y sprites dibujados en una cuadrícula de píxeles. No ejecuta las clases
Java ni depende de JavaFX. En la maquinita web, los efectos y la música
proceden de los 17 archivos de sonido del módulo `x.arcade.pacman` del paquete
`Pac-Man_FX_Arcade_Windows.zip` aportado por el maestro.

Para facilitar el uso con primaria, el poder dura 22 segundos, las respuestas
llevan etiquetas grandes y las bolitas grandes se reponen si se agotaron.
Se añade una modalidad opcional con operandos de 0 a 49, pausa y controles táctiles.

El código Java de referencia identifica a Armin Reichert como autor del proyecto
Pac-Man FX (Copyright 2021–2025, MIT). Las modificaciones educativas fueron
proporcionadas por el maestro Ángel. Este minijuego recrea esa idea educativa
con código y gráficos propios para la web.

El récord del minijuego se guarda aparte de la configuración de salones y profes.
Salir del minijuego conserva la posición y el progreso de la aventura principal.

Las pruebas cubren la conectividad del laberinto, movimiento y colisiones, opciones sin
repetir, fantasmas correctos/incorrectos, vidas, niveles, pausa, reposición de
energía, entrada desde el salón, sonido positivo y retorno al salón. Los recorridos
automáticos también alcanzan la respuesta correcta usando los caminos del mapa.

## Sonido de la maquinita

Al abrir la selección de juegos se prepara `pacman-audio.js`. Cuando el sonido
está activo, el reproductor comparte el contexto Web Audio de la escuela y
decodifica una vez `assets/audio/pacman/arcade.mp3`. Este archivo contiene
18 fragmentos en mono a 32 kHz. La tabla `clips` indica inicio y duración
en segundos. Si se reemplaza el MP3, hay que actualizar los tiempos y ejecutar
`python3 preparar_version.py` con el proyecto completo.

- La presentación usa `credit` e `intermission`. Al tocar Jugar suena `game_start`.
- Cada bolita alterna una de las dos partes de `munch.wav`. Cada 30 bolitas
  o dos niveles, la sirena aumenta un grado hasta llegar a la cuarta.
- El poder cambia la sirena por `ghost-turn-to-blue`. El ciclo se acelera al
  quedar menos de cuatro segundos. Si un fantasma regresa, suena `retreating`.
- La captura, fruta y vida extra usan `eat_ghost`, `eat_fruit` y `extend`.
  Un acierto añade `level-complete`. La transición usa `sweep`.
- `pacman_death` suena al perder una vida. `game-over` entra al finalizar la última.
- El altavoz y la tecla M controlan el sonido de la escuela. El audio del
  laberinto se detiene al pausar o salir. Si falla la descarga se conservan
  los tonos de respaldo. La prueba se ejecuta con `node --test tests/pacman-audio.cjs`.

## Aviso de licencia incluido en el proyecto de referencia

```text
MIT License

Copyright (c) 2021-2025 Armin Reichert

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```
