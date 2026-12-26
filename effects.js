'use strict';

// Efectos visuales y sonido. Solo dibujan encima del tablero: nunca cambian el estado del juego.

const fxCanvas = document.getElementById('board');
const fxReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

const BANNER_TIME = 1800;
const MAX_BANNERS = 5;
const COMBO_TIME = 1500;
const COMBO_COLORS = ['#81c784', '#ffd54f', '#ffb74d', '#e57373', '#f06292', '#ba68c8', '#7aa2f7'];

// Cada sonido: forma de onda, notas en Hz y duración de cada nota en segundos.
const SOUNDS = {
  line:    { wave: 'square',   notes: [523, 659],                  step: 0.07 },
  tetris:  { wave: 'square',   notes: [523, 659, 784, 1047],       step: 0.09 },
  tspin:   { wave: 'triangle', notes: [440, 880, 660, 1320],       step: 0.07 },
  perfect: { wave: 'triangle', notes: [523, 784, 1047, 1319, 1568], step: 0.12 },
  bomb:    { wave: 'sawtooth', notes: [160, 110, 70],              step: 0.09 },
  ray:     { wave: 'square',   notes: [1760, 880, 1760, 440],      step: 0.04 },
  dye:     { wave: 'sine',     notes: [660, 830, 990, 1320],       step: 0.08 },
  gravity: { wave: 'triangle', notes: [600, 450, 300, 200],        step: 0.06 },
  freeze:  { wave: 'sine',     notes: [1568, 2093, 1568],          step: 0.11 },
  start:   { wave: 'square',   notes: [392, 392, 587],             step: 0.11 },
  win:     { wave: 'triangle', notes: [523, 659, 784, 1047, 1319], step: 0.1 },
  fail:    { wave: 'sawtooth', notes: [330, 262, 196],             step: 0.16 },
  garbage: { wave: 'sawtooth', notes: [90, 120],                   step: 0.08 },
  ready:   { wave: 'sine',     notes: [880, 1175, 1760],           step: 0.08 },
  ability: { wave: 'triangle', notes: [392, 587, 988],             step: 0.08 },
  hold:    { wave: 'sine',     notes: [587, 784],                  step: 0.05 },
  reject:  { wave: 'square',   notes: [150, 120],                  step: 0.07 },
};

let fxAudio = null;
let fxMuted = localStorage.getItem('muted') === '1';

let fxItems = [];
let fxParticles = [];
let fxBanners = [];
let fxFlash = null;
let fxShake = null;
let fxCombo = null;

function isMuted() {
  return fxMuted;
}

function toggleMute() {
  fxMuted = !fxMuted;
  localStorage.setItem('muted', fxMuted ? '1' : '0');
}

// semitones sube el tono (se usa para que el combo suene cada vez más agudo).
function playSound(name, semitones = 0) {
  if (fxMuted || !window.AudioContext) return;
  fxAudio ??= new window.AudioContext();
  if (fxAudio.state === 'suspended') fxAudio.resume();

  const { wave, notes, step } = SOUNDS[name];
  const ratio = 2 ** (semitones / 12);
  notes.forEach((freq, i) => {
    const start = fxAudio.currentTime + i * step;
    const osc = fxAudio.createOscillator();
    const gain = fxAudio.createGain();
    osc.type = wave;
    osc.frequency.value = freq * ratio;
    gain.gain.setValueAtTime(0.06, start);
    gain.gain.exponentialRampToValueAtTime(0.001, start + step * 1.6);
    osc.connect(gain).connect(fxAudio.destination);
    osc.start(start);
    osc.stop(start + step * 1.6);
  });
}

function showCombo(count, points) {
  fxCombo = { count, points, t: 0 };
}

// Lluvia de partículas desde arriba (Perfect Clear).
function rain(count) {
  if (fxReducedMotion.matches) return;
  for (let i = 0; i < count; i++) {
    fxParticles.push({
      x: Math.random() * fxCanvas.width,
      y: -Math.random() * 200,
      color: COMBO_COLORS[i % COMBO_COLORS.length],
      vx: (Math.random() - 0.5) * 0.05,
      vy: 0,
      size: 3 + Math.random() * 5,
      t: 0,
      dur: 900 + Math.random() * 600,
    });
  }
}

function clearEffects() {
  fxItems = [];
  fxParticles = [];
  fxBanners = [];
  fxFlash = null;
  fxShake = null;
  fxCombo = null;
  fxCanvas.style.transform = '';
}

function showBanner(icon, title, subtitle, color) {
  fxBanners.push({ icon, title, subtitle, color, t: 0 });
  if (fxBanners.length > MAX_BANNERS) fxBanners.shift();
}

function spawnParticles(x, y, color, count) {
  if (fxReducedMotion.matches) return;
  for (let i = 0; i < count; i++) {
    const angle = Math.random() * Math.PI * 2;
    const speed = 0.05 + Math.random() * 0.25;
    fxParticles.push({
      x, y, color,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed - 0.1,
      size: 2 + Math.random() * 4,
      t: 0,
      dur: 400 + Math.random() * 400,
    });
  }
}

function flash(color, duration) {
  fxFlash = { color, dur: duration, t: 0 };
}

function shake(intensity, duration) {
  if (fxReducedMotion.matches) return;
  fxShake = { intensity, dur: duration, t: 0 };
}

// type: 'ring' | 'cross' | 'wave' | 'streaks' | 'rows' | 'fade'
function addEffect(type, data, duration) {
  fxItems.push({ type, ...data, t: 0, dur: duration });
}

function updateEffects(dt) {
  for (const item of fxItems) item.t += dt;
  fxItems = fxItems.filter(item => item.t < item.dur);

  for (const p of fxParticles) {
    p.t += dt;
    p.vy += 0.0008 * dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
  }
  fxParticles = fxParticles.filter(p => p.t < p.dur);

  for (const b of fxBanners) b.t += dt;
  fxBanners = fxBanners.filter(b => b.t < BANNER_TIME);

  if (fxFlash && (fxFlash.t += dt) >= fxFlash.dur) fxFlash = null;
  if (fxCombo && (fxCombo.t += dt) >= COMBO_TIME) fxCombo = null;

  if (fxShake) {
    fxShake.t += dt;
    if (fxShake.t >= fxShake.dur) {
      fxShake = null;
      fxCanvas.style.transform = '';
    } else {
      const amp = fxShake.intensity * (1 - fxShake.t / fxShake.dur);
      const dx = (Math.random() * 2 - 1) * amp;
      const dy = (Math.random() * 2 - 1) * amp;
      fxCanvas.style.transform = `translate(${dx}px, ${dy}px)`;
    }
  }
}

function drawBolt(context, x1, y1, x2, y2) {
  const steps = 14;
  context.beginPath();
  context.moveTo(x1, y1);
  for (let i = 1; i < steps; i++) {
    const k = i / steps;
    const jitter = () => (Math.random() - 0.5) * 16;
    context.lineTo(x1 + (x2 - x1) * k + jitter(), y1 + (y2 - y1) * k + jitter());
  }
  context.lineTo(x2, y2);
  context.stroke();
}

const FX_DRAWERS = {
  fade(context, item, k) {
    context.globalAlpha = 1 - k;
    for (const cell of item.cells) {
      context.fillStyle = cell.color;
      context.fillRect(cell.x + 1, cell.y + 1, item.size - 2, item.size - 2);
    }
  },
  rows(context, item, k) {
    const width = context.canvas.width * (1 - k);
    context.globalAlpha = 1 - k;
    context.fillStyle = '#ffffff';
    for (const y of item.ys)
      context.fillRect((context.canvas.width - width) / 2, y + item.size * k / 2, width, item.size * (1 - k));
  },
  ring(context, item, k) {
    context.globalAlpha = 1 - k;
    context.fillStyle = 'rgba(255, 180, 60, 0.45)';
    context.strokeStyle = '#ff7043';
    context.lineWidth = 6;
    context.beginPath();
    context.arc(item.x, item.y, 10 + k * item.radius, 0, Math.PI * 2);
    context.fill();
    context.stroke();
  },
  cross(context, item, k) {
    const { width, height } = context.canvas;
    context.globalAlpha = 1 - k;
    context.shadowColor = '#40c4ff';
    context.shadowBlur = 18;
    for (const [color, lineWidth] of [['#40c4ff', 8], ['#ffffff', 3]]) {
      context.strokeStyle = color;
      context.lineWidth = lineWidth;
      drawBolt(context, 0, item.y, width, item.y);
      drawBolt(context, item.x, 0, item.x, height);
    }
  },
  wave(context, item, k) {
    context.globalAlpha = 1 - k;
    context.fillStyle = '#ffffff';
    for (const cell of item.cells) context.fillRect(cell.x, cell.y, item.size, item.size);
    context.lineWidth = 10;
    context.strokeStyle = `hsl(${k * 720}, 90%, 65%)`;
    context.beginPath();
    context.arc(item.x, item.y, k * context.canvas.height, 0, Math.PI * 2);
    context.stroke();
  },
  streaks(context, item, k) {
    context.globalAlpha = 0.7 * (1 - k);
    context.fillStyle = '#b388ff';
    for (const s of item.lines) {
      const top = s.from + (s.to - s.from) * k;
      context.fillRect(s.x - 2, top, 4, s.to - top);
      context.fillRect(s.x - 7, top + 12, 2, (s.to - top) * 0.6);
      context.fillRect(s.x + 5, top + 20, 2, (s.to - top) * 0.4);
    }
  },
};

function drawBanner(context, banner, index) {
  const fadeOut = Math.min(1, (BANNER_TIME - banner.t) / 300);
  const pop = fxReducedMotion.matches ? 1 : Math.min(1, 0.6 + banner.t / 350);
  context.save();
  context.translate(context.canvas.width / 2, 170 + index * 84);
  context.scale(pop, pop);
  context.globalAlpha = fadeOut;
  context.fillStyle = 'rgba(10, 10, 20, 0.88)';
  context.strokeStyle = banner.color;
  context.lineWidth = 3;
  context.beginPath();
  context.roundRect(-138, -36, 276, 72, 10);
  context.fill();
  context.stroke();
  context.textAlign = 'center';
  context.textBaseline = 'middle';
  context.fillStyle = banner.color;
  context.font = '800 22px system-ui, sans-serif';
  context.fillText(`${banner.icon} ${banner.title}`, 0, -11, 264);
  context.fillStyle = '#ffffff';
  context.font = '13px system-ui, sans-serif';
  context.fillText(banner.subtitle, 0, 17, 264);
  context.restore();
}

// Texto "COMBO xN": más grande y de otro color cuanto más largo es el combo.
function drawCombo(context) {
  const { count, points, t } = fxCombo;
  const size = Math.min(24 + count * 4, 52);
  const color = COMBO_COLORS[(count - 2) % COMBO_COLORS.length];
  const pop = fxReducedMotion.matches ? 1 : 1 + Math.max(0, 1 - t / 250) * 0.6;
  context.save();
  context.translate(context.canvas.width / 2, context.canvas.height - 100);
  context.scale(pop, pop);
  context.globalAlpha = Math.min(1, (COMBO_TIME - t) / 300);
  context.textAlign = 'center';
  context.textBaseline = 'middle';
  context.lineWidth = 5;
  context.strokeStyle = 'rgba(10, 10, 20, 0.9)';
  context.fillStyle = color;
  context.font = `900 ${size}px system-ui, sans-serif`;
  context.strokeText(`COMBO x${count}`, 0, 0, 280);
  context.fillText(`COMBO x${count}`, 0, 0, 280);
  context.font = '800 16px system-ui, sans-serif';
  context.strokeText(`+${points.toLocaleString()}`, 0, size * 0.75);
  context.fillText(`+${points.toLocaleString()}`, 0, size * 0.75);
  context.restore();
}

// Borde de hielo y cuenta atrás mientras la caída está congelada.
function drawFrost(context, msLeft) {
  const { width, height } = context.canvas;
  context.save();
  context.fillStyle = 'rgba(129, 212, 250, 0.10)';
  context.fillRect(0, 0, width, height);
  context.strokeStyle = 'rgba(129, 212, 250, 0.9)';
  context.shadowColor = '#81d4fa';
  context.shadowBlur = 20;
  context.lineWidth = 8;
  context.strokeRect(4, 4, width - 8, height - 8);
  context.textAlign = 'center';
  context.textBaseline = 'middle';
  context.font = '800 30px system-ui, sans-serif';
  context.fillStyle = '#81d4fa';
  context.fillText(`❄️ ${Math.ceil(msLeft / 1000)}`, width / 2, 40);
  context.restore();
}

// Tinte verde y cuenta atrás mientras el tiempo está ralentizado.
function drawSlow(context, msLeft) {
  const { width, height } = context.canvas;
  context.save();
  context.fillStyle = 'rgba(129, 199, 132, 0.10)';
  context.fillRect(0, 0, width, height);
  context.strokeStyle = 'rgba(129, 199, 132, 0.8)';
  context.lineWidth = 4;
  context.setLineDash([14, 10]);
  context.strokeRect(10, 10, width - 20, height - 20);
  context.textAlign = 'right';
  context.textBaseline = 'middle';
  context.font = '800 20px system-ui, sans-serif';
  context.fillStyle = '#81c784';
  context.fillText(`🐢 ${Math.ceil(msLeft / 1000)}`, width - 18, 30);
  context.restore();
}

function drawEffects(context) {
  for (const item of fxItems) {
    context.save();
    FX_DRAWERS[item.type](context, item, item.t / item.dur);
    context.restore();
  }

  context.save();
  for (const p of fxParticles) {
    context.globalAlpha = 1 - p.t / p.dur;
    context.fillStyle = p.color;
    context.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
  }
  context.restore();

  if (fxFlash) {
    context.save();
    context.globalAlpha = (fxReducedMotion.matches ? 0.15 : 0.55) * (1 - fxFlash.t / fxFlash.dur);
    context.fillStyle = fxFlash.color;
    context.fillRect(0, 0, context.canvas.width, context.canvas.height);
    context.restore();
  }

  fxBanners.forEach((banner, i) => drawBanner(context, banner, i));
  if (fxCombo) drawCombo(context);
}
