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
  '#757575', // 14: basura - gris
  '#b0bec5', // 15: bloque fijo - acero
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
const TSPIN_SCORES = [400, 800, 1200, 1600];
const TSPIN_NAMES = ['T-SPIN', 'T-SPIN SINGLE', 'T-SPIN DOUBLE', 'T-SPIN TRIPLE'];
const T_PIECE = 3;
const MAX_COMBO_MULT = 8;
const B2B_MULT = 1.5;
const PERFECT_BONUS = 2000;

const GARBAGE = 14;
const FIXED = 15;
const LINES_PER_LEVEL = 10;
const CHALLENGE_BONUS = 1000;
const REVEAL_START = 3000;
const REVEAL_ON_CLEAR = 1000;

// Desafíos de los niveles pares, en orden; desde el nivel 12 se repiten.
// lines: líneas a limpiar. time: duración en ms. every: cada cuánto sube basura.
const CHALLENGES = [
  { id: 'sprint',    icon: '⏱️', name: 'CONTRARRELOJ',     goal: 'Limpia 40 líneas',          lines: 40, time: 120000 },
  { id: 'garbage',   icon: '🧱', name: 'BASURA',           goal: 'Sobrevive 60 s',            time: 60000, every: 10000 },
  { id: 'fixed',     icon: '🔒', name: 'BLOQUES FIJOS',    goal: 'Elimina los bloques fijos' },
  { id: 'invisible', icon: '👻', name: 'INVISIBLES',       goal: 'Limpia 10 líneas',          lines: 10 },
  { id: 'reverse',   icon: '↩️', name: 'ROTACIÓN INVERSA', goal: 'Limpia 10 líneas',          lines: 10 },
];

const FIXED_PATTERN = [
  '#........#',
  '..#....#..',
  '....##....',
  '##......##',
];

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
const comboValueEl = document.getElementById('combo-value');
const comboInfoEl = document.getElementById('combo-info');
const soundStateEl = document.getElementById('sound-state');
const objectiveNameEl = document.getElementById('objective-name');
const objectiveProgressEl = document.getElementById('objective-progress');
const objectiveEl = document.getElementById('objective');

let board, current, queue, score, lines, level, paused, gameOver, lastTime, dropAccum, dropInterval, animId;
let pendingPowers, freezeLeft;
let combo, b2b, lastActionRotate;
let levelLines, challenge;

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
  let rotated = rotateCW(current.shape);
  // En el desafío de rotación inversa se gira en sentido antihorario (3 giros horarios).
  if (challenge?.id === 'reverse') rotated = rotateCW(rotateCW(rotated));
  const kicks = [0, -1, 1, -2, 2];
  for (const kick of kicks) {
    if (!collide(rotated, current.x + kick, current.y)) {
      current.shape = rotated;
      current.x += kick;
      lastActionRotate = true;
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
      if (v && v !== WILD && v !== GARBAGE && v !== FIXED) count[v] = (count[v] || 0) + 1;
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
      const oldTop = column.findIndex(v => v);
      // Los bloques fijos no se mueven: lo de arriba se apoya sobre ellos.
      const result = column.map(v => (v === FIXED ? v : 0));
      let slot = ROWS - 1;
      for (let r = ROWS - 1; r >= 0; r--) {
        if (column[r] === FIXED) slot = r - 1;
        else if (column[r]) result[slot--] = column[r];
      }
      for (let r = 0; r < ROWS; r++) board[r][c] = result[r];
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
  playSound(piece.power);
}

function merge() {
  for (let r = 0; r < current.shape.length; r++)
    for (let c = 0; c < current.shape[r].length; c++)
      if (current.shape[r][c] && current.y + r >= 0)
        board[current.y + r][current.x + c] = current.shape[r][c];
}

// Quita las filas completas y devuelve cuántas eran. La puntuación va en scoreLock().
function clearLines() {
  let cleared = 0;
  const ys = [];
  for (let r = ROWS - 1; r >= 0; r--) {
    if (isFullRow(board[r])) {
      const y = (r - cleared) * BLOCK; // posición de la fila antes de quitar las de abajo
      ys.push(y);
      board[r].forEach((v, c) => {
        if (v) spawnParticles((c + 0.5) * BLOCK, y + BLOCK / 2, cellColor(v, c, r), 4);
      });
      board.splice(r, 1);
      board.unshift(new Array(COLS).fill(0));
      cleared++;
      r++;
    }
  }
  if (cleared) {
    const before = lines;
    lines += cleared;
    if (challenge) challenge.reveal = REVEAL_ON_CLEAR;
    pendingPowers += Math.floor(lines / POWER_EVERY) - Math.floor(before / POWER_EVERY);
    addEffect('rows', { ys, size: BLOCK }, 350);
    if (cleared >= 4) giveReward();
    updateHUD();
  }
  return cleared;
}

// Los niveles impares son normales y los pares tienen desafío.
function setLevel(newLevel) {
  level = newLevel;
  levelLines = 0;
  dropInterval = Math.max(100, 1000 - (level - 1) * 90);
  challenge = null;
  if (level % 2 === 0) startChallenge(CHALLENGES[(level / 2 - 1) % CHALLENGES.length]);
  updateHUD();
}

function startChallenge(def) {
  challenge = { ...def, done: 0, timeLeft: def.time, nextGarbage: def.every, reveal: REVEAL_START };
  if (def.id === 'fixed') {
    board = createBoard();
    FIXED_PATTERN.forEach((row, i) => {
      board[ROWS - FIXED_PATTERN.length + i] = [...row].map(ch => (ch === '#' ? FIXED : 0));
    });
  }
  showBanner(def.icon, def.name, def.goal, '#ffd54f');
  playSound('start');
}

function finishChallenge(success) {
  if (success) {
    const bonus = CHALLENGE_BONUS * level;
    score += bonus;
    showBanner('🏆', 'DESAFÍO SUPERADO', `+${bonus.toLocaleString()} puntos`, '#81c784');
    rain(80);
    playSound('win');
  } else {
    showBanner('⌛', 'TIEMPO AGOTADO', 'Pasas de nivel sin bono', '#e57373');
    playSound('fail');
  }
  setLevel(level + 1);
}

function fixedLeft() {
  return board.flat().filter(v => v === FIXED).length;
}

// Se llama tras cada asentamiento.
function progressLevel(cleared) {
  if (!challenge) {
    levelLines += cleared;
    if (levelLines >= LINES_PER_LEVEL) setLevel(level + 1);
    return;
  }
  challenge.done += cleared;
  const goalLines = challenge.lines && challenge.done >= challenge.lines;
  if (goalLines || (challenge.id === 'fixed' && !fixedLeft())) finishChallenge(true);
}

// Relojes del desafío: avanzan con dt, así que la pausa los detiene.
function updateChallenge(dt) {
  if (!challenge) return;
  challenge.reveal = Math.max(0, challenge.reveal - dt);
  if (!challenge.time) return;
  challenge.timeLeft = Math.max(0, challenge.timeLeft - dt);
  if (challenge.id === 'garbage') {
    challenge.nextGarbage -= dt;
    // La subida que coincidiría con el final no se aplica.
    if (challenge.nextGarbage <= 0 && challenge.timeLeft > 0) {
      challenge.nextGarbage += challenge.every;
      addGarbage();
    }
  }
  if (!gameOver && challenge.timeLeft === 0) finishChallenge(challenge.id === 'garbage');
}

function addGarbage() {
  if (board[0].some(v => v)) { endGame(); return; }
  const gap = Math.floor(Math.random() * COLS);
  board.shift();
  board.push(Array.from({ length: COLS }, (_, c) => (c === gap ? 0 : GARBAGE)));
  if (collide(current.shape, current.x, current.y)) current.y--;
  shake(5, 250);
  playSound('garbage');
}

function formatTime(ms) {
  const total = Math.ceil(ms / 1000);
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, '0')}`;
}

function updateObjective() {
  let name = '';
  let progress = '';
  if (challenge) {
    name = `${challenge.icon} ${challenge.name}`;
    progress = challenge.goal;
    if (challenge.lines) progress += `: ${Math.min(challenge.done, challenge.lines)}/${challenge.lines}`;
    if (challenge.id === 'fixed') progress += `: quedan ${fixedLeft()}`;
    if (challenge.time) progress += ` · ${formatTime(challenge.timeLeft)}`;
    if (challenge.id === 'garbage') progress += ` · basura en ${Math.ceil(challenge.nextGarbage / 1000)} s`;
  }
  setText(objectiveNameEl, name);
  setText(objectiveProgressEl, progress);
  objectiveEl.classList.toggle('active', Boolean(challenge));
}

// T-spin: la última acción fue rotar la T y 3 de sus 4 esquinas están ocupadas.
function isTSpin() {
  if (current.type !== T_PIECE || !lastActionRotate) return false;
  const corners = [[0, 0], [0, 2], [2, 0], [2, 2]];
  const filled = corners.filter(([r, c]) => {
    const x = current.x + c;
    const y = current.y + r;
    return x < 0 || x >= COLS || y >= ROWS || (y >= 0 && board[y][x]);
  });
  return filled.length >= 3;
}

// Puntúa el asentamiento (combo, T-spin, B2B, Perfect Clear) y avisa al jugador.
function scoreLock(cleared, tspin, atLevel) {
  combo = cleared ? combo + 1 : 0;
  const difficult = cleared >= 4 || (tspin && cleared > 0);
  const isB2B = difficult && b2b;
  if (cleared) b2b = difficult;

  let base = lineScore(cleared);
  if (tspin) base = cleared < TSPIN_SCORES.length ? TSPIN_SCORES[cleared] : base;
  const multiplier = (isB2B ? B2B_MULT : 1) * Math.min(Math.max(combo, 1), MAX_COMBO_MULT);
  let points = Math.round(base * atLevel * multiplier);

  const perfect = cleared > 0 && board.every(row => row.every(v => !v));
  const bonus = perfect ? PERFECT_BONUS * atLevel : 0;
  points += bonus;
  score += points;

  const gained = `+${points.toLocaleString()} puntos`;
  if (tspin) {
    showBanner('🌪️', TSPIN_NAMES[Math.min(cleared, 3)], gained, '#ba68c8');
    flash('#ba68c8', 250);
    playSound('tspin');
  } else if (cleared >= 4) {
    showBanner('🔥', 'TETRIS', gained, '#4dd0e1');
    flash('#4dd0e1', 300);
    shake(8, 400);
    playSound('tetris');
  } else if (cleared) {
    playSound('line', (combo - 1) * 2);
  }
  if (isB2B) showBanner('🔁', 'BACK TO BACK', `Puntos ×${B2B_MULT}`, '#ffd54f');
  if (combo >= 2) showCombo(combo, points);
  if (perfect) {
    showBanner('✨', 'PERFECT CLEAR', `Bono +${bonus.toLocaleString()}`, '#81c784');
    rain(120);
    playSound('perfect');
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
  if (gy > current.y) lastActionRotate = false;
  score += (gy - current.y) * 2;
  current.y = gy;
  lockPiece();
}

function softDrop() {
  if (!collide(current.shape, current.x, current.y + 1)) {
    current.y++;
    lastActionRotate = false;
    score += 1;
    updateHUD();
  } else {
    lockPiece();
  }
}

function fadeLockedPiece() {
  const cells = [];
  current.shape.forEach((row, r) => row.forEach((v, c) => {
    if (v) cells.push({ x: (current.x + c) * BLOCK, y: (current.y + r) * BLOCK, color: COLORS[v] });
  }));
  addEffect('fade', { cells, size: BLOCK }, 700);
}

function lockPiece() {
  const tspin = isTSpin();
  const atLevel = level;
  // Con basura, una pieza puede asentarse asomando por arriba del tablero.
  const overflow = current.shape.some((row, r) => current.y + r < 0 && row.some(v => v));
  merge();
  if (overflow) { endGame(); return; }
  if (challenge?.id === 'invisible') fadeLockedPiece();
  if (current.power) applyPower(current);
  const cleared = clearLines();
  scoreLock(cleared, tspin, atLevel);
  progressLevel(cleared);
  spawn();
  updateHUD();
}

function spawn() {
  current = queue.shift();
  lastActionRotate = false;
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
  if (colorIndex === FIXED) {
    context.fillStyle = 'rgba(0,0,0,0.45)';
    context.fillRect(x * size + size * 0.32, y * size + size * 0.32, size * 0.36, size * 0.36);
  }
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

  // board (oculto en el desafío de invisibles, salvo mientras dura la revelación)
  const hidden = challenge?.id === 'invisible' && challenge.reveal === 0 && !gameOver;
  for (let r = 0; r < ROWS && !hidden; r++)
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
  updateObjective();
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
  setText(effectNameEl, name);
  setText(effectInfoEl, info);
  setText(comboValueEl, combo >= 2 ? `x${Math.min(combo, MAX_COMBO_MULT)}` : '—');
  setText(comboInfoEl, b2b ? 'B2B preparado' : '');
}

function setText(el, text) {
  if (el.textContent !== text) el.textContent = text;
}

function updateSoundState() {
  soundStateEl.textContent = isMuted() ? 'sonido: no' : 'sonido: sí';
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
  updateChallenge(dt);
  if (gameOver) { draw(); return; }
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
      lastActionRotate = false;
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
  levelLines = 0;
  challenge = null;
  paused = false;
  gameOver = false;
  dropInterval = 1000;
  dropAccum = 0;
  lastTime = performance.now();
  pendingPowers = 0;
  freezeLeft = 0;
  combo = 0;
  b2b = false;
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
  if (e.code === 'KeyM') { toggleMute(); updateSoundState(); return; }
  if (e.code.startsWith('Arrow')) e.preventDefault(); // evita que la página se desplace
  if (paused || gameOver) return;
  switch (e.code) {
    case 'ArrowLeft':
      if (!collide(current.shape, current.x - 1, current.y)) {
        current.x--;
        lastActionRotate = false;
      }
      break;
    case 'ArrowRight':
      if (!collide(current.shape, current.x + 1, current.y)) {
        current.x++;
        lastActionRotate = false;
      }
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
updateSoundState();

init();
