'use strict';

const COLS = 10;
const ROWS = 20;
const BLOCK = 30;

const COLORS = [
  null,
  '#4dd0e1', // I - cyan
  '#ffd54f', // O - yellow
  '#ba68c8', // T - purple
  '#81c784', // S - green
  '#e57373', // Z - red
  '#7986cb', // J - indigo
  '#ffb74d', // L - orange
  '#ffffff', // 8: comodín (se dibuja arcoíris)
  '#f06292', // 9: + - rosa
  '#a1887f', // 10: U - marrón
  '#aed581', // 11: Y - lima
  '#00e676', // 12: 1×1 - verde intenso
  '#ff5252', // 13: 3×3 hueca - rojo intenso
];

const WILD = 8;
const MAX_WILD_GAPS = 2;
const QUEUE_SIZE = 5;
const POWER_EVERY = 2;
const FREEZE_TIME = 5000;
const MAX_DT = 100;

const POWERS = {
  bomb:    { icon: '💣', name: 'BOMBA',    desc: 'Área 3×3 destruida',           color: '#ff7043' },
  ray:     { icon: '⚡', name: 'RAYO',     desc: 'Fila y columna eliminadas',    color: '#40c4ff' },
  dye:     { icon: '🎨', name: 'TINTE',    desc: 'Un color ahora es comodín',    color: '#f06292' },
  gravity: { icon: '🌀', name: 'GRAVEDAD', desc: 'Huecos compactados',           color: '#b388ff' },
  freeze:  { icon: '❄️', name: 'CONGELAR', desc: 'Caída detenida durante 5 s',   color: '#81d4fa' },
};

const PIECES = [
  null,
  [[0,0,0,0],[1,1,1,1],[0,0,0,0],[0,0,0,0]], // I
  [[2,2],[2,2]],                               // O
  [[0,3,0],[3,3,3],[0,0,0]],                  // T
  [[0,4,4],[4,4,0],[0,0,0]],                  // S
  [[5,5,0],[0,5,5],[0,0,0]],                  // Z
  [[6,0,0],[6,6,6],[0,0,0]],                  // J
  [[0,0,7],[7,7,7],[0,0,0]],                  // L
  null,                                        // 8: comodín, no es una pieza
  [[0,9,0],[9,9,9],[0,9,0]],                  // +
  [[10,0,10],[10,10,10],[0,0,0]],             // U
  [[0,0,0,0],[11,11,11,11],[0,11,0,0],[0,0,0,0]], // Y
  [[12]],                                      // 1×1
  [[13,13,13],[13,0,13],[13,13,13]],          // 3×3 hueca
];

const TETROMINOES = [1, 2, 3, 4, 5, 6, 7];
const PENTOMINOES = [9, 10, 11];
const SINGLE = 12;
const HOLLOW = 13;
const PENTOMINO_CHANCE = 0.09;
const HOLLOW_CHANCE = 0.03;

const LINE_SCORES = [0, 100, 300, 500, 800];

const canvas = document.getElementById('board');
const ctx = canvas.getContext('2d');
const nextCanvas = document.getElementById('next-canvas');
const nextCtx = nextCanvas.getContext('2d');
const scoreEl = document.getElementById('score');
const linesEl = document.getElementById('lines');
const levelEl = document.getElementById('level');
const overlay = document.getElementById('overlay');
const overlayTitle = document.getElementById('overlay-title');
const overlayScore = document.getElementById('overlay-score');
const restartBtn = document.getElementById('restart-btn');
const effectNameEl = document.getElementById('effect-name');
const effectInfoEl = document.getElementById('effect-info');

let board, current, queue, score, lines, level, paused, gameOver, lastTime, dropAccum, dropInterval, animId;
let pendingPowers, freezeLeft;

function createBoard() {
  return Array.from({ length: ROWS }, () => new Array(COLS).fill(0));
}

function makePiece(type) {
  const shape = PIECES[type].map(row => [...row]);
  return { type, shape, x: Math.floor(COLS / 2) - Math.floor(shape[0].length / 2), y: 0 };
}

// La 1×1 no sale al azar: solo se entrega como recompensa.
function randomPiece() {
  const pick = list => list[Math.floor(Math.random() * list.length)];
  const roll = Math.random();
  if (roll < HOLLOW_CHANCE) return makePiece(HOLLOW);
  if (roll < HOLLOW_CHANCE + PENTOMINO_CHANCE) return makePiece(pick(PENTOMINOES));
  return makePiece(pick(TETROMINOES));
}

function collide(shape, ox, oy) {
  for (let r = 0; r < shape.length; r++) {
    for (let c = 0; c < shape[r].length; c++) {
      if (!shape[r][c]) continue;
      const nx = ox + c;
      const ny = oy + r;
      if (nx < 0 || nx >= COLS || ny >= ROWS) return true;
      if (ny >= 0 && board[ny][nx]) return true;
    }
  }
  return false;
}

function rotateCW(shape) {
  const rows = shape.length, cols = shape[0].length;
  const result = Array.from({ length: cols }, () => new Array(rows).fill(0));
  for (let r = 0; r < rows; r++)
    for (let c = 0; c < cols; c++)
      result[c][rows - 1 - r] = shape[r][c];
  return result;
}

function tryRotate() {
  const rotated = rotateCW(current.shape);
  const kicks = [0, -1, 1, -2, 2];
  for (const kick of kicks) {
    if (!collide(rotated, current.x + kick, current.y)) {
      current.shape = rotated;
      current.x += kick;
      return;
    }
  }
}

function randomPower() {
  const keys = Object.keys(POWERS);
  return keys[Math.floor(Math.random() * keys.length)];
}

// Celda ocupada más cercana al centro de la pieza: ahí actúa su power-up.
function anchorCell(shape) {
  const midR = (shape.length - 1) / 2;
  const midC = (shape[0].length - 1) / 2;
  let best = null;
  for (let r = 0; r < shape.length; r++)
    for (let c = 0; c < shape[r].length; c++) {
      if (!shape[r][c]) continue;
      const dist = (r - midR) ** 2 + (c - midC) ** 2;
      if (!best || dist < best.dist) best = { r, c, dist };
    }
  return best;
}

// Una fila está completa si sus comodines cubren los huecos que le faltan.
function isFullRow(row) {
  const gaps = row.filter(v => v === 0).length;
  const wilds = row.filter(v => v === WILD).length;
  return gaps <= Math.min(wilds, MAX_WILD_GAPS);
}

function cellColor(value, x, y) {
  if (value !== WILD) return COLORS[value];
  return `hsl(${(performance.now() / 8 + (x + y) * 35) % 360}, 85%, 65%)`;
}

// Vacía celdas (salvo las de filas ya completas, que se cobran como líneas) y puntúa.
function destroyCells(cells) {
  let destroyed = 0;
  const full = board.map(isFullRow);
  for (const [r, c] of cells) {
    if (r < 0 || r >= ROWS || c < 0 || c >= COLS || full[r] || !board[r][c]) continue;
    spawnParticles((c + 0.5) * BLOCK, (r + 0.5) * BLOCK, cellColor(board[r][c], c, r), 6);
    board[r][c] = 0;
    destroyed++;
  }
  score += destroyed * 10 * level;
}

const POWER_EFFECTS = {
  bomb(row, col) {
    const cells = [];
    for (let r = row - 1; r <= row + 1; r++)
      for (let c = col - 1; c <= col + 1; c++) cells.push([r, c]);
    destroyCells(cells);
    addEffect('ring', { x: (col + 0.5) * BLOCK, y: (row + 0.5) * BLOCK, radius: BLOCK * 3 }, 500);
    shake(10, 450);
    flash('#ff7043', 250);
  },
  ray(row, col) {
    const cells = [];
    for (let r = 0; r < ROWS; r++) if (r !== row) cells.push([r, col]);
    const removeRow = !isFullRow(board[row]);
    if (removeRow) for (let c = 0; c < COLS; c++) cells.push([row, c]);
    destroyCells(cells);
    if (removeRow) {
      board.splice(row, 1);
      board.unshift(new Array(COLS).fill(0));
    }
    addEffect('cross', { x: (col + 0.5) * BLOCK, y: (row + 0.5) * BLOCK }, 500);
    flash('#e1f5fe', 300);
  },
  dye(row, col) {
    const count = {};
    for (const v of board.flat())
      if (v && v !== WILD) count[v] = (count[v] || 0) + 1;
    const top = Number(Object.keys(count).sort((a, b) => count[b] - count[a])[0]);
    const cells = [];
    for (let r = 0; r < ROWS; r++)
      for (let c = 0; c < COLS; c++)
        if (board[r][c] === top) {
          board[r][c] = WILD;
          cells.push({ x: c * BLOCK, y: r * BLOCK });
        }
    addEffect('wave', { x: (col + 0.5) * BLOCK, y: (row + 0.5) * BLOCK, cells, size: BLOCK }, 700);
  },
  gravity() {
    const streaks = [];
    for (let c = 0; c < COLS; c++) {
      const column = board.map(row => row[c]);
      const filled = column.filter(v => v);
      const oldTop = column.findIndex(v => v);
      const newTop = ROWS - filled.length;
      for (let r = 0; r < ROWS; r++) board[r][c] = r < newTop ? 0 : filled[r - newTop];
      if (column.some((v, r) => v !== board[r][c]))
        streaks.push({ x: (c + 0.5) * BLOCK, from: oldTop * BLOCK, to: ROWS * BLOCK });
    }
    addEffect('streaks', { lines: streaks }, 600);
    shake(4, 300);
  },
  freeze() {
    freezeLeft = FREEZE_TIME;
    flash('#81d4fa', 350);
  },
};

function applyPower(piece) {
  const power = POWERS[piece.power];
  const anchor = anchorCell(piece.shape);
  POWER_EFFECTS[piece.power](piece.y + anchor.r, piece.x + anchor.c);
  showBanner(power.icon, power.name, power.desc, power.color);
}

function merge() {
  for (let r = 0; r < current.shape.length; r++)
    for (let c = 0; c < current.shape[r].length; c++)
      if (current.shape[r][c])
        board[current.y + r][current.x + c] = current.shape[r][c];
}

function clearLines() {
  let cleared = 0;
  for (let r = ROWS - 1; r >= 0; r--) {
    if (isFullRow(board[r])) {
      board.splice(r, 1);
      board.unshift(new Array(COLS).fill(0));
      cleared++;
      r++;
    }
  }
  if (cleared) {
    const before = lines;
    lines += cleared;
    pendingPowers += Math.floor(lines / POWER_EVERY) - Math.floor(before / POWER_EVERY);
    score += lineScore(cleared) * level;
    if (cleared >= 4) giveReward();
    level = Math.floor(lines / 10) + 1;
    dropInterval = Math.max(100, 1000 - (level - 1) * 90);
    updateHUD();
  }
}

// Coloca la 1×1 al frente de la cola sin alargarla.
function giveReward() {
  queue.unshift(makePiece(SINGLE));
  queue.pop();
  showBanner('🎁', 'RECOMPENSA', 'Pieza 1×1 por tu Tetris', COLORS[SINGLE]);
}

function lineScore(cleared) {
  return cleared < LINE_SCORES.length ? LINE_SCORES[cleared] : 800 + 400 * (cleared - 4);
}

function ghostY() {
  let gy = current.y;
  while (!collide(current.shape, current.x, gy + 1)) gy++;
  return gy;
}

function hardDrop() {
  const gy = ghostY();
  score += (gy - current.y) * 2;
  current.y = gy;
  lockPiece();
}

function softDrop() {
  if (!collide(current.shape, current.x, current.y + 1)) {
    current.y++;
    score += 1;
    updateHUD();
  } else {
    lockPiece();
  }
}

function lockPiece() {
  merge();
  if (current.power) applyPower(current);
  clearLines();
  spawn();
  updateHUD();
}

function spawn() {
  current = queue.shift();
  queue.push(randomPiece());
  if (pendingPowers > 0 && !queue[0].power) {
    queue[0].power = randomPower();
    pendingPowers--;
  }
  if (collide(current.shape, current.x, current.y)) {
    endGame();
  } else if (current.type === HOLLOW) {
    showBanner('🧩', 'RETO', 'Pieza 3×3 hueca', COLORS[HOLLOW]);
  }
  drawNext();
}

function updateHUD() {
  scoreEl.textContent = score.toLocaleString();
  linesEl.textContent = lines;
  levelEl.textContent = level;
}

function drawBlock(context, x, y, colorIndex, size, alpha) {
  if (!colorIndex) return;
  const color = cellColor(colorIndex, x, y);
  context.globalAlpha = alpha ?? 1;
  context.fillStyle = color;
  context.fillRect(x * size + 1, y * size + 1, size - 2, size - 2);
  // highlight
  context.fillStyle = 'rgba(255,255,255,0.12)';
  context.fillRect(x * size + 1, y * size + 1, size - 2, 4);
  context.globalAlpha = 1;
}

function drawGrid() {
  ctx.strokeStyle = getComputedStyle(document.documentElement).getPropertyValue('--grid').trim();
  ctx.lineWidth = 0.5;
  for (let c = 1; c < COLS; c++) {
    ctx.beginPath();
    ctx.moveTo(c * BLOCK, 0);
    ctx.lineTo(c * BLOCK, ROWS * BLOCK);
    ctx.stroke();
  }
  for (let r = 1; r < ROWS; r++) {
    ctx.beginPath();
    ctx.moveTo(0, r * BLOCK);
    ctx.lineTo(COLS * BLOCK, r * BLOCK);
    ctx.stroke();
  }
}

function draw() {
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  drawGrid();

  // board
  for (let r = 0; r < ROWS; r++)
    for (let c = 0; c < COLS; c++)
      drawBlock(ctx, c, r, board[r][c], BLOCK);

  // ghost
  const gy = ghostY();
  for (let r = 0; r < current.shape.length; r++)
    for (let c = 0; c < current.shape[r].length; c++)
      if (current.shape[r][c])
        drawBlock(ctx, current.x + c, gy + r, current.shape[r][c], BLOCK, 0.2);

  // current piece
  for (let r = 0; r < current.shape.length; r++)
    for (let c = 0; c < current.shape[r].length; c++)
      drawBlock(ctx, current.x + c, current.y + r, current.shape[r][c], BLOCK);
  drawPowerMark(ctx, current, current.x, current.y, BLOCK);

  if (freezeLeft > 0) drawFrost(ctx, freezeLeft);
  drawEffects(ctx);

  if (queue[0].power) drawNext(); // el brillo del power-up está animado
  updateEffectPanel();
}

// Brillo pulsante sobre toda la pieza e icono en su celda ancla.
function drawPowerMark(context, piece, px, py, size) {
  if (!piece.power) return;
  const pulse = (Math.sin(performance.now() / 150) + 1) / 2;
  context.save();
  context.strokeStyle = POWERS[piece.power].color;
  context.shadowColor = POWERS[piece.power].color;
  context.shadowBlur = 6 + pulse * 14;
  context.lineWidth = 2;
  context.fillStyle = `rgba(255,255,255,${pulse * 0.35})`;
  for (let r = 0; r < piece.shape.length; r++)
    for (let c = 0; c < piece.shape[r].length; c++) {
      if (!piece.shape[r][c]) continue;
      context.fillRect((px + c) * size + 1, (py + r) * size + 1, size - 2, size - 2);
      context.strokeRect((px + c) * size + 2, (py + r) * size + 2, size - 4, size - 4);
    }
  const anchor = anchorCell(piece.shape);
  context.shadowBlur = 0;
  context.fillStyle = '#000';
  context.font = `${size * 0.65}px system-ui, sans-serif`;
  context.textAlign = 'center';
  context.textBaseline = 'middle';
  context.fillText(POWERS[piece.power].icon, (px + anchor.c + 0.5) * size, (py + anchor.r + 0.55) * size);
  context.restore();
}

function updateEffectPanel() {
  let name = '—';
  const toNext = POWER_EVERY - (lines % POWER_EVERY);
  let info = `Power-up en ${toNext} ${toNext === 1 ? 'línea' : 'líneas'}`;
  if (freezeLeft > 0) {
    name = `${POWERS.freeze.icon} ${POWERS.freeze.name}`;
    info = `${(freezeLeft / 1000).toFixed(1)} s restantes`;
  } else if (current.power) {
    name = `${POWERS[current.power].icon} ${POWERS[current.power].name}`;
    info = 'En juego: colócala';
  } else if (queue[0].power) {
    name = `${POWERS[queue[0].power].icon} ${POWERS[queue[0].power].name}`;
    info = 'Es la siguiente pieza';
  }
  if (effectNameEl.textContent !== name) effectNameEl.textContent = name;
  if (effectInfoEl.textContent !== info) effectInfoEl.textContent = info;
}

function drawNext() {
  const NB = 30;
  nextCtx.clearRect(0, 0, nextCanvas.width, nextCanvas.height);
  const shape = queue[0].shape;
  // Centra según las celdas ocupadas, no según el tamaño de la matriz.
  const rows = shape.map((row, r) => (row.some(v => v) ? r : -1)).filter(r => r >= 0);
  const cols = shape[0].map((_, c) => (shape.some(row => row[c]) ? c : -1)).filter(c => c >= 0);
  const offX = (4 - cols.length) / 2 - cols[0];
  const offY = (4 - rows.length) / 2 - rows[0];
  for (let r = 0; r < shape.length; r++)
    for (let c = 0; c < shape[r].length; c++)
      drawBlock(nextCtx, offX + c, offY + r, shape[r][c], NB);
  drawPowerMark(nextCtx, queue[0], offX, offY, NB);
}

function endGame() {
  gameOver = true;
  cancelAnimationFrame(animId);
  overlayTitle.textContent = 'GAME OVER';
  overlayScore.textContent = `Puntuación: ${score.toLocaleString()}`;
  overlay.classList.remove('hidden');
}

function togglePause() {
  if (gameOver) return;
  paused = !paused;
  if (!paused) {
    overlay.classList.add('hidden');
    lastTime = performance.now();
    animId = requestAnimationFrame(loop);
  } else {
    cancelAnimationFrame(animId);
    overlayTitle.textContent = 'PAUSA';
    overlayScore.textContent = '';
    overlay.classList.remove('hidden');
  }
}

function loop(ts) {
  // Limitado para que volver a una pestaña en segundo plano no produzca saltos.
  const dt = Math.min(MAX_DT, Math.max(0, ts - lastTime));
  lastTime = ts;
  updateEffects(dt);
  if (freezeLeft > 0) {
    freezeLeft = Math.max(0, freezeLeft - dt);
    dropAccum = 0;
  } else {
    dropAccum += dt;
  }
  if (dropAccum >= dropInterval) {
    dropAccum = 0;
    if (!collide(current.shape, current.x, current.y + 1)) {
      current.y++;
    } else {
      lockPiece();
    }
  }
  draw();
  if (!gameOver) animId = requestAnimationFrame(loop);
}

function init() {
  board = createBoard();
  score = 0;
  lines = 0;
  level = 1;
  paused = false;
  gameOver = false;
  dropInterval = 1000;
  dropAccum = 0;
  lastTime = performance.now();
  pendingPowers = 0;
  freezeLeft = 0;
  clearEffects();
  queue = Array.from({ length: QUEUE_SIZE }, randomPiece);
  spawn();
  updateHUD();
  overlay.classList.add('hidden');
  cancelAnimationFrame(animId);
  animId = requestAnimationFrame(loop);
}

document.addEventListener('keydown', e => {
  if (e.code === 'KeyP') { togglePause(); return; }
  if (e.code.startsWith('Arrow')) e.preventDefault(); // evita que la página se desplace
  if (paused || gameOver) return;
  switch (e.code) {
    case 'ArrowLeft':
      if (!collide(current.shape, current.x - 1, current.y)) current.x--;
      break;
    case 'ArrowRight':
      if (!collide(current.shape, current.x + 1, current.y)) current.x++;
      break;
    case 'ArrowDown':
      softDrop();
      break;
    case 'ArrowUp':
    case 'KeyX':
      tryRotate();
      break;
    case 'Space':
      e.preventDefault();
      hardDrop();
      break;
  }
  updateHUD();
});

restartBtn.addEventListener('click', init);

// ---- Tema claro/oscuro ----
const themeBtn = document.getElementById('theme-toggle');

function applyTheme(theme) {
  document.documentElement.dataset.theme = theme;
  localStorage.setItem('theme', theme);
  themeBtn.textContent = theme === 'dark' ? '☀️ Claro' : '🌙 Oscuro';
  if (current) draw();
}

themeBtn.addEventListener('click', () => {
  applyTheme(document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark');
  themeBtn.blur(); // evita que Space/Enter reactiven el botón durante el juego
});

applyTheme(document.documentElement.dataset.theme || 'dark');

init();
