'use strict';

// Efectos visuales. Solo dibujan encima del tablero: nunca cambian el estado del juego.

const fxCanvas = document.getElementById('board');
const fxReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

const BANNER_TIME = 1800;

let fxItems = [];
let fxParticles = [];
let fxBanners = [];
let fxFlash = null;
let fxShake = null;

function clearEffects() {
  fxItems = [];
  fxParticles = [];
  fxBanners = [];
  fxFlash = null;
  fxShake = null;
  fxCanvas.style.transform = '';
}

function showBanner(icon, title, subtitle, color) {
  fxBanners.push({ icon, title, subtitle, color, t: 0 });
  if (fxBanners.length > 3) fxBanners.shift();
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

// type: 'ring' | 'cross' | 'wave' | 'streaks'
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
}
