# Tetris

Implementación del clásico **Tetris** en JavaScript vanilla, usando HTML5 Canvas y CSS. Sin dependencias externas, sin frameworks, sin proceso de build: solo abrir y jugar.

![Tech](https://img.shields.io/badge/HTML5-Canvas-orange)
![Tech](https://img.shields.io/badge/CSS3-blueviolet)
![Tech](https://img.shields.io/badge/JavaScript-Vanilla-yellow)

---

## Tabla de contenidos

- [Tetris](#tetris)
  - [Tabla de contenidos](#tabla-de-contenidos)
  - [Qué hace el proyecto](#qué-hace-el-proyecto)
  - [Cómo ejecutar el juego](#cómo-ejecutar-el-juego)
    - [Opción 1: abrir el archivo directamente](#opción-1-abrir-el-archivo-directamente)
    - [Opción 2: servidor local (recomendado)](#opción-2-servidor-local-recomendado)
  - [Controles](#controles)
  - [Cómo funciona](#cómo-funciona)
    - [1. `index.html`](#1-indexhtml)
    - [2. `style.css`](#2-stylecss)
    - [3. `game.js`](#3-gamejs)
    - [Flujo del juego](#flujo-del-juego)
  - [Tecnologías](#tecnologías)
  - [Estructura del proyecto](#estructura-del-proyecto)
  - [Personalización](#personalización)
  - [Licencia](#licencia)

---

## Qué hace el proyecto

Es una versión jugable del Tetris clásico con todas las mecánicas que esperarías:

- Tablero de **10 × 20** celdas.
- Las **7 piezas estándar** (I, O, T, S, Z, J, L) con colores diferenciados.
- **Piezas especiales** (ver [Piezas especiales](#piezas-especiales)).
- **Rotación** con _wall kicks_ básicos (pequeños desplazamientos para que la pieza pueda rotar pegada a la pared).
- **Soft drop** (bajada acelerada) y **hard drop** (caída instantánea).
- **Pieza fantasma** (_ghost piece_): muestra dónde aterrizará la pieza actual.
- **Vista previa** de la siguiente pieza.
- **Sistema de puntuación** clásico de Tetris (100 / 300 / 500 / 800 multiplicado por nivel).
- **Niveles** que aceleran la caída: los normales se superan con 10 líneas.
- **Pausa** y **Game Over** con opción de reinicio.
- **Hold** para reservar una pieza (ver [Hold](#hold)).
- **Habilidades cargables** con menú propio (ver [Habilidades](#habilidades)).
- **Desafíos con objetivos** en los niveles pares (ver [Desafíos](#desafíos)).
- **Combos y multiplicadores** con efectos y sonido (ver [Combos](#combos-y-multiplicadores)).
- **Power-ups** aleatorios con efectos en pantalla (ver [Power-ups](#power-ups)).

---

## Cómo ejecutar el juego

No hay nada que instalar ni compilar. Tienes dos opciones:

### Opción 1: abrir el archivo directamente

```bash
open index.html        # macOS
xdg-open index.html    # Linux
start index.html       # Windows
```

### Opción 2: servidor local (recomendado)

Cualquier servidor estático funciona. Algunos ejemplos:

```bash
# Con Python 3
python3 -m http.server 8000

# Con Node.js (npx)
npx serve .

# Con PHP
php -S localhost:8000
```

Después abre `http://localhost:8000` en el navegador.

---

## Controles

| Tecla     | Acción                            |
| --------- | --------------------------------- |
| `←` / `→` | Mover la pieza horizontalmente    |
| `↑` o `X` | Rotar la pieza en sentido horario |
| `↓`       | Soft drop (bajar más rápido)      |
| `Espacio` | Hard drop (caída instantánea)     |
| `C` / `Shift` | Reservar o recuperar pieza (hold) |
| `E`       | Abrir habilidades (energía llena) |
| `P`       | Pausar / reanudar                 |
| `M`       | Activar / silenciar el sonido     |

---

## Power-ups

Cada 2 líneas eliminadas, una pieza de la vista `NEXT` recibe un power-up al azar. Se reconoce por su brillo y su icono, y se activa al asentarse, centrado en la celda del icono.

| Power-up    | Efecto |
| ----------- | ------ |
| 💣 Bomba    | Destruye un área de 3×3 |
| ⚡ Rayo     | Elimina la fila y vacía la columna |
| 🎨 Tinte    | El color más abundante se convierte en comodín. Cada comodín cubre un hueco de su fila (máximo 2) |
| 🌀 Gravedad | Compacta los huecos de cada columna |
| ❄️ Congelar | Detiene la caída automática durante 5 segundos |

Las filas que ya están completas no se destruyen: se cobran como líneas. Bomba y Rayo dan 10 puntos × nivel por celda destruida.

---

## Piezas especiales

| Pieza                   | Cuándo aparece |
| ----------------------- | -------------- |
| Pentominós `+`, `U`, `Y` | 9 % de las veces |
| 3×3 hueca (reto)        | 3 % de las veces |
| 1×1 (recompensa)        | Justo después de limpiar 4 o más líneas de golpe |

---

## Combos y multiplicadores

| Logro         | Condición | Puntos |
| ------------- | --------- | ------ |
| Combo         | Limpiar líneas con piezas consecutivas | ×2, ×3, ×4… hasta ×8 |
| T-spin        | Rotar la T como última acción con 3 de 4 esquinas ocupadas | 400 / 800 / 1200 / 1600 (0 a 3 líneas) |
| Back to Back  | Dos limpiezas difíciles seguidas (Tetris o T-spin con líneas) | ×1,5 |
| Perfect Clear | Dejar el tablero vacío al limpiar | +2000 |

Todos los puntos se multiplican por el nivel.

---

## Desafíos

Los niveles impares son normales. Los pares tienen un objetivo, que se muestra debajo del tablero.

| Nivel | Desafío | Se supera al |
| ----- | ------- | ------------ |
| 2  | Contrarreloj | Limpiar 40 líneas en 2 minutos |
| 4  | Basura que sube cada 10 s | Sobrevivir 60 s |
| 6  | Bloques fijos pre-colocados | Eliminar todos los bloques fijos |
| 8  | Piezas invisibles al asentarse | Limpiar 10 líneas |
| 10 | Rotación inversa | Limpiar 10 líneas |

Desde el nivel 12 el ciclo se repite. Superar un desafío da 1000 × nivel. Si se agota el tiempo del contrarreloj, se pasa de nivel sin bono.

---

## Habilidades

Cada línea eliminada da un 10 % de energía (un Tetris, 10 % extra). Con la barra llena, `E` abre el menú de habilidades. El juego se detiene mientras eliges. Se navega con las flechas, los números o el ratón; `Enter` o `Espacio` confirma y `Esc` cierra sin gastar energía.

| Habilidad      | Efecto |
| -------------- | ------ |
| 🔮 Visión      | Muestra las 5 siguientes piezas durante 10 piezas |
| 🔄 Intercambio | Cambia la pieza actual por cualquier tetrominó |
| 🐢 Ralentizar  | Caída y tiempo de desafío al 40 % durante 10 s |
| ↩️ Deshacer    | Revierte la última colocación (no cruza niveles ni subidas de basura) |

---

## Hold

`C` o `Shift` guarda la pieza actual en el panel `HOLD`. Si ya había una guardada, se intercambian. La pieza guardada vuelve a su orientación inicial y conserva su power-up. Solo se puede usar una vez por pieza: el panel se atenúa hasta que la pieza se asienta.

---

## Cómo funciona

El juego se compone de cuatro archivos que cooperan:

### 1. `index.html`

Define la estructura visual:

- Un `<canvas id="board">` de **300 × 600** píxeles donde se renderiza el tablero.
- Un panel lateral con `SCORE`, `LINES`, `LEVEL`, vista de la siguiente pieza y la lista de controles.
- Un overlay para los estados **PAUSA** y **GAME OVER**.

### 2. `style.css`

Aporta el aspecto visual con estética _dark / retro arcade_: fondo oscuro, tipografía monoespaciada para los marcadores y _backdrop blur_ en los overlays.

### 3. `game.js`

Contiene toda la lógica del juego. A grandes rasgos:

- **Modelo del tablero**: una matriz `ROWS × COLS` donde cada celda guarda `0` (vacía) o un índice de color (1–13) que identifica la pieza (8 es el comodín).
- **Piezas**: definidas como matrices cuadradas. Para rotar se calcula la transposición + reverso de filas (`rotateCW`).
- **Detección de colisiones** (`collide`): comprueba que ninguna celda de la pieza salga del tablero ni se solape con bloques ya fijados.
- **Wall kicks** (`tryRotate`): si la rotación choca, intenta desplazar la pieza ±1 y ±2 columnas antes de descartar el giro.
- **Game loop** (`loop`): basado en `requestAnimationFrame`, acumula el tiempo transcurrido y baja la pieza una fila cuando se supera `dropInterval`.
- **Limpieza de líneas** (`clearLines`): recorre el tablero de abajo hacia arriba; cada fila completa se elimina y se inserta una vacía en la cima.
- **Puntuación**: usa la tabla clásica `[0, 100, 300, 500, 800]` (más 400 por cada línea por encima de 4) multiplicada por el nivel actual; el hard drop suma 2 puntos por celda recorrida y el soft drop 1 punto por fila.
- **Nivel y velocidad**: un nivel normal se supera con 10 líneas y uno de desafío al cumplir su objetivo (`setLevel`); la velocidad de caída se calcula como `max(100, 1000 − (level − 1) × 90)` milisegundos.
- **Ghost piece** (`ghostY`): proyecta la posición final de la pieza actual hacia abajo y la dibuja con `globalAlpha = 0.2`.

### 4. `effects.js`

Carteles, partículas, destellos, sacudida, animaciones y sonidos (Web Audio, sin archivos). Solo dibuja encima del tablero y respeta la preferencia de _movimiento reducido_ del sistema.

### Flujo del juego

```
init()
  ├─ createBoard()                  → matriz vacía
  ├─ queue = 5 × randomPiece()
  ├─ spawn()                        → saca current de la cola y añade una pieza
  └─ requestAnimationFrame(loop)
        ↓
   loop(timestamp)
     ├─ acumula dt
     ├─ si dt ≥ dropInterval → baja la pieza o llama a lockPiece()
     ├─ draw()  (grid + tablero + ghost + pieza actual)
     └─ requestAnimationFrame(loop)

   keydown → mover / rotar / soft-drop / hard-drop / pausa
```

Cuando una pieza recién generada ya colisiona al aparecer (`spawn`), se dispara `endGame()` y se muestra el overlay de **Game Over**.

---

## Tecnologías

- **HTML5** — marcado y dos elementos `<canvas>` (tablero y vista previa).
- **CSS3** — _flexbox_, variables de color, `backdrop-filter` y `box-shadow`.
- **JavaScript (ES6+) vanilla** — `const`/`let`, _arrow functions_, _spread operator_, `Array.from`, _template literals_…
- **Canvas 2D API** — para todo el renderizado del juego.
- **`requestAnimationFrame`** — para el bucle de juego sincronizado con el navegador.

**Sin dependencias.** No hay `package.json`, ni bundler, ni transpilador.

---

## Estructura del proyecto

```
03-tetris/
├── index.html      # Estructura del DOM y canvas
├── style.css       # Estilos del juego (dark theme)
├── game.js         # Lógica del juego
├── effects.js      # Efectos visuales y sonido
└── README.md
```

---

## Personalización

Algunos parámetros fáciles de tunear en `game.js`:

| Constante      | Significado                              | Por defecto           |
| -------------- | ---------------------------------------- | --------------------- |
| `COLS`         | Columnas del tablero                     | `10`                  |
| `ROWS`         | Filas del tablero                        | `20`                  |
| `BLOCK`        | Tamaño en píxeles de cada celda          | `30`                  |
| `COLORS`       | Paleta de colores por tipo de pieza      | 13 colores            |
| `LINE_SCORES`  | Puntos por 1, 2, 3 o 4 líneas eliminadas | `[0,100,300,500,800]` |
| `dropInterval` | Velocidad inicial de caída en ms         | `1000`                |

> Si cambias `COLS`, `ROWS` o `BLOCK`, recuerda ajustar también `width` y `height` del `<canvas id="board">` en `index.html` para que coincida (`COLS × BLOCK` × `ROWS × BLOCK`).

---

## Licencia

Proyecto de uso libre con fines educativos y de práctica.
