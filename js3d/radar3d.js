// Sonido que se ve: ondas en el borde de la pantalla del lado de donde viene un ruido (como los pasos en los shooters)
import { G } from '../js/state.js';
import { Audio } from '../js/audio.js';
import { toScreen } from './camera3d.js';

const DANGER = new Set(['scream', 'roar', 'growl', 'teleRed', 'thump', 'boom', 'swing', 'splash', 'roots', 'creak', 'whirl', 'alert']);
const GOLD = new Set(['teleGold']);
const pings = [];
const stepT = new Map();

export function initRadar() {
  G.onSound = (name, x, y) => {
    if (y === undefined || !G.player || G.state !== 'play') return;
    if (name === 'hit' || name === 'death' || name === 'crit' || name === 'sneak') return;
    add(x, y, GOLD.has(name) ? 'gold' : DANGER.has(name) ? 'red' : 'white', DANGER.has(name) ? 1 : 0.6);
  };
}
function add(x, y, col, k) {
  if (pings.length > 24) pings.shift();
  pings.push({ x, y, col, k, t: 0 });
}

const COL = { red: '255,80,60', gold: '255,205,80', white: '220,230,255', cyan: '140,220,255' };

export function drawRadar(c, dt) {
  const P = G.player; if (!P) return;
  // pasos de enemigos que se mueven fuera de la vista
  for (const e of G.enemies) {
    if (e.dead || e.spawnT > 0) continue;
    const d = Math.hypot(e.x - P.x, e.y - P.y);
    if (d > 800) continue;
    const spd = Math.hypot(e.vx, e.vy);
    let t = (stepT.get(e) ?? Math.random()) - dt * (spd > 25 ? 1 : 0.25);
    if (t <= 0) {
      t = e.boss ? 0.7 : 1.1;
      const s = toScreen(e.x, e.y, 1);
      if (!s || !s.on) { add(e.x, e.y, e.ghost ? 'cyan' : 'white', 0.45); if (!e.fly && d < 600) Audio.at('step', e.x); }
    }
    stepT.set(e, t);
  }
  for (const [e] of stepT) if (e.dead || !G.enemies.includes(e)) stepT.delete(e);

  const W = G.W, H = G.H, cx = W / 2, cy = H / 2;
  const rx = G.camRightX ?? 1, ry = G.camRightY ?? 0;
  for (let i = pings.length - 1; i >= 0; i--) {
    const p = pings[i];
    p.t += dt;
    const life = 1.1;
    if (p.t > life) { pings.splice(i, 1); continue; }
    const dx = p.x - P.x, dy = p.y - P.y, d = Math.hypot(dx, dy);
    if (d > 1000) continue;
    // si se ve en pantalla y está cerca no hace falta la onda
    const s = toScreen(p.x, p.y, 1);
    if (s && s.on && d < 520) continue;
    // dirección relativa a la cámara: arriba = adelante
    const lx = dx * rx + dy * ry, lf = dx * ry - dy * rx;
    const a = Math.atan2(-lf, lx);
    const ex = cx + Math.cos(a) * (W * 0.47), ey = cy + Math.sin(a) * (H * 0.44);
    const q = p.t / life, near = Math.max(0.35, 1 - d / 1000);
    const al = (1 - q) * near * p.k;
    c.save();
    c.translate(ex, ey); c.rotate(a);
    c.strokeStyle = `rgba(${COL[p.col]},${al})`;
    c.lineCap = 'round';
    for (let k = 0; k < 3; k++) {
      const r = 10 + (q * 30) + k * 9;
      c.lineWidth = (4 - k) * (0.6 + near);
      c.globalAlpha = Math.max(0, 1 - k * 0.3);
      c.beginPath(); c.arc(-r * 0.6, 0, r, -0.55, 0.55); c.stroke();
    }
    c.restore();
  }
}
