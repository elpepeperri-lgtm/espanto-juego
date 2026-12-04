// D2 · La abuela junto al fogón: sombras chinescas en una sábana con la pista del siguiente mito (sin texto)
import { G } from './state.js';
import { Audio } from './audio.js';
import { M, ZONES } from './vereda.js';

const P0 = ZONES.pueblo;
export const CUENTO_POS = {
  screen: { x: (P0.x + 2) * M, y: (P0.y + 3.6) * M },        // sábana al sur del fogón (la candela queda detrás)
  abuela: { x: (P0.x + 3.35) * M, y: (P0.y + 3.25) * M },
  cam: { x: (P0.x + 1.2) * M, y: (P0.y + 7.6) * M },
  viewer: { x: (P0.x + 0.3) * M, y: (P0.y + 4.5) * M },      // el campesino mira de lado, a la izquierda de la sábana
  dog: { x: (P0.x + 0.75) * M, y: (P0.y + 5.1) * M },
};
const LEN = 15;

export function nextMyth(q) {
  if (q.kid < 2) return 'patasola';
  if (!q.mohan) return 'mohan';
  if (!q.tunda) return 'tunda';
  if (!q.madre) return 'madremonte';
  if (!q.caiman) return 'caiman';
  if (!q.final) return 'elespanto';
  return null;
}

export const Cuento = {
  // ¿hay cuento nuevo esta noche? (uno por mito)
  wants(R) { const m = nextMyth(R.quest); return m && R.quest.cuento !== m ? m : null; },
  start(R, myth) { G.cuento = { t: 0, myth, skipBtn: null, bars: 0, done: false }; R.quest.cuento = myth; Audio.setMode('title'); },
  // devuelve true cuando terminó (o se saltó)
  update(dt) {
    const C = G.cuento; if (!C) return true;
    C.t += dt; C.bars = Math.min(1, C.t * 2) * Math.min(1, (LEN - C.t) * 2 + 0.001);
    if (C.skipReq || C.t >= LEN) { G.cuento = null; Audio.setMode('explore'); return true; }
    // la abuela murmura mientras cuenta
    C.mT = (C.mT ?? 0.5) - dt;
    if (C.mT <= 0 && C.t < LEN - 2) { C.mT = 1.2 + Math.random() * 1.4; Audio.play('murmullo'); }
    if (!C.hit && C.t > 9.2) { C.hit = true; Audio.play('swing', { heavy: true }); Audio.play('scream', { delay: 0.1 }); }
    return false;
  },
  // dibujo en la sábana (lienzo 2D que se usa como textura)
  draw(c, w, h, C) {
    const t = C ? C.t : 0, fl = 0.85 + 0.15 * Math.sin(G.realTime * 11) * Math.sin(G.realTime * 6.3);
    // tela iluminada por la candela de atrás
    const g = c.createRadialGradient(w * 0.5, h * 0.75, 10, w * 0.5, h * 0.6, w * 0.7);
    g.addColorStop(0, `rgba(255,${(196 * fl) | 0},${(120 * fl) | 0},1)`); g.addColorStop(0.6, `rgba(${(214 * fl) | 0},${(120 * fl) | 0},54,1)`); g.addColorStop(1, 'rgba(90,40,18,1)');
    c.fillStyle = g; c.fillRect(0, 0, w, h);
    // trama de la tela
    c.globalAlpha = 0.06; c.fillStyle = '#000'; for (let y = 0; y < h; y += 4) c.fillRect(0, y, w, 1); c.globalAlpha = 1;
    if (!C) return;
    const fade = Math.min(1, t / 0.8) * Math.min(1, (LEN - t) / 1.2);
    c.save(); c.globalAlpha = 0.92 * fade; c.fillStyle = c.strokeStyle = '#120a06';
    const gy = h * 0.86;
    // suelo y lugar del mito
    c.beginPath(); c.moveTo(0, h); c.lineTo(0, gy); for (let x = 0; x <= w; x += 16) c.lineTo(x, gy + Math.sin(x * 0.05) * 3); c.lineTo(w, h); c.fill();
    // el lugar va más tenue (fondo) para que las figuras se lean encima
    c.globalAlpha = 0.42 * fade; land(c, w, h, gy, C.myth, t); c.globalAlpha = 0.92 * fade;
    // el campesino entra caminando por la izquierda
    const walk = Math.min(1, Math.max(0, (t - 0.8) / 4));
    const cx = w * (0.02 + walk * 0.3), bob = walk < 1 ? Math.abs(Math.sin(t * 7)) * 3 : 0;
    const guard = t > 8.4 ? 1 : 0;
    campesino(c, cx, gy - bob, h * 0.36, t, guard, walk < 1);
    // el mito aparece por la derecha
    const app = Math.min(1, Math.max(0, (t - 4.6) / 2.4));
    if (app > 0) {
      const lunge = t > 8.6 && t < 10 ? Math.sin((t - 8.6) / 1.4 * Math.PI) * w * 0.12 : 0;
      const mx = w * (0.98 - app * 0.24) - lunge;
      c.globalAlpha = 0.92 * fade * app;
      myth(c, mx, gy, h, C.myth, t);
      // ojos que brillan con el color del mito (lo único que no es sombra)
      if (t > 7) { c.globalAlpha = fade * Math.min(1, (t - 7) * 2); eyes(c, mx, gy, h, C.myth); }
    }
    c.restore();
    // golpe: destello de la candela
    if (t > 9.2 && t < 9.7) { c.fillStyle = `rgba(255,240,200,${(0.5 - (t - 9.2)) * 0.9})`; c.fillRect(0, 0, w, h); }
    // varitas de los títeres
    c.globalAlpha = 0.35 * fade; c.strokeStyle = '#120a06'; c.lineWidth = 2;
    c.beginPath(); c.moveTo(cx + 6, gy - h * 0.2); c.lineTo(cx + 20, h); if (app > 0) { const mx = w * (0.98 - app * 0.24); c.moveTo(mx, gy - h * 0.25); c.lineTo(mx - 14, h); } c.stroke();
    c.globalAlpha = 1;
  },
};

// ----- siluetas -----
function campesino(c, x, gy, H, t, guard, walking) {
  const s = H / 100;
  c.save(); c.translate(x, gy); c.scale(s, s);
  const sw = walking ? Math.sin(t * 7) * 10 : 0;
  // piernas
  c.lineWidth = 7; c.lineCap = 'round';
  c.beginPath(); c.moveTo(0, -42); c.lineTo(-6 + sw, 0); c.moveTo(0, -42); c.lineTo(6 - sw, 0); c.stroke();
  // ruana (triángulo con flecos)
  c.beginPath(); c.moveTo(0, -84); c.lineTo(-24, -38); for (let k = -24; k <= 24; k += 4) c.lineTo(k, -38 + (k / 4 % 2 ? 4 : 0)); c.lineTo(24, -38); c.closePath(); c.fill();
  // cabeza y sombrero aguadeño
  c.beginPath(); c.arc(0, -90, 8, 0, Math.PI * 2); c.fill();
  c.beginPath(); c.ellipse(0, -96, 20, 4, 0, 0, Math.PI * 2); c.fill(); c.fillRect(-9, -108, 18, 12);
  // brazo con machete (en guardia al final) y farol
  c.lineWidth = 5;
  if (guard) { c.beginPath(); c.moveTo(10, -70); c.lineTo(26, -86); c.stroke(); c.beginPath(); c.moveTo(24, -86); c.lineTo(36, -128); c.lineTo(42, -126); c.lineTo(30, -84); c.fill(); }
  else { c.beginPath(); c.moveTo(10, -70); c.lineTo(20, -50); c.stroke(); c.beginPath(); c.moveTo(19, -50); c.lineTo(46, -36); c.lineTo(47, -31); c.lineTo(19, -45); c.fill(); }
  c.beginPath(); c.moveTo(-10, -70); c.lineTo(-20, -52); c.stroke(); c.fillRect(-26, -52, 12, 14);
  c.restore();
}
export function myth(c, x, gy, h, k, t) {
  const s = h * 0.36 / 100;
  c.save(); c.translate(x, gy); c.scale(s, s);
  if (k === 'patasola') {
    const hop = Math.abs(Math.sin(t * 4)) * 10; c.translate(0, -hop);
    c.lineWidth = 8; c.lineCap = 'round'; c.beginPath(); c.moveTo(0, -46); c.lineTo(2, 0); c.stroke();
    c.beginPath(); c.moveTo(-14, -90); c.quadraticCurveTo(-20, -60, -12, -44); c.lineTo(14, -44); c.quadraticCurveTo(18, -64, 12, -90); c.fill();
    c.beginPath(); c.arc(0, -98, 9, 0, Math.PI * 2); c.fill();
    // pelo largo que vuela y brazos con garras
    for (let i = 0; i < 7; i++) { c.lineWidth = 3; c.beginPath(); c.moveTo(-4 + i, -104); c.quadraticCurveTo(14 + i * 3, -80 + Math.sin(t * 3 + i) * 8, 20 + i * 4, -40 + i * 3); c.stroke(); }
    c.lineWidth = 4; c.beginPath(); c.moveTo(-12, -82); c.lineTo(-40, -96); c.lineTo(-48, -100); c.moveTo(-40, -96); c.lineTo(-46, -90); c.stroke();
  } else if (k === 'mohan') {
    c.beginPath(); c.ellipse(0, -55, 30, 46, 0, 0, Math.PI * 2); c.fill();
    c.beginPath(); c.arc(0, -108, 13, 0, Math.PI * 2); c.fill();
    c.beginPath(); c.moveTo(-12, -104); c.quadraticCurveTo(-30, -70, -6, -64); c.lineTo(10, -100); c.fill();     // barba
    c.beginPath(); c.ellipse(0, -118, 34, 6, 0, 0, Math.PI * 2); c.fill(); c.fillRect(-14, -140, 28, 22);   // sombrerón
    c.lineWidth = 3; c.beginPath(); c.moveTo(-10, -104); c.lineTo(-28, -100); c.stroke(); c.fillRect(-34, -106, 8, 7); // tabaco
    for (let i = 0; i < 4; i++) { c.globalAlpha *= 0.8; c.beginPath(); c.arc(-34 - i * 4 + Math.sin(t * 2 + i) * 3, -114 - i * 9, 3 + i, 0, Math.PI * 2); c.fill(); }
  } else if (k === 'tunda') {
    c.beginPath(); c.moveTo(-18, -86); c.lineTo(-30, -10); c.lineTo(28, -10); c.lineTo(16, -86); c.fill();
    c.beginPath(); c.arc(0, -96, 10, 0, Math.PI * 2); c.fill();
    c.lineWidth = 7; c.beginPath(); c.moveTo(-6, -10); c.lineTo(-6, 0); c.stroke();
    c.lineWidth = 5; c.beginPath(); c.moveTo(10, -10); c.lineTo(12, 0); c.stroke(); c.beginPath(); c.arc(12, -4, 6, 0, Math.PI * 2); c.fill(); // pata de molinillo
    c.lineWidth = 4; c.beginPath(); c.moveTo(-14, -78); c.lineTo(-38, -60 + Math.sin(t * 2) * 6); c.stroke();   // llama con la mano
  } else if (k === 'madremonte') {
    const S2 = 1.5; c.scale(S2, S2);
    c.beginPath(); c.moveTo(-22, -90); c.lineTo(-30, 0); c.lineTo(30, 0); c.lineTo(22, -90); c.fill();
    c.beginPath(); c.arc(0, -100, 13, 0, Math.PI * 2); c.fill();
    c.lineWidth = 3; for (let i = 0; i < 6; i++) { const a = -Math.PI / 2 + (i - 2.5) * 0.35; c.beginPath(); c.moveTo(0, -108); c.lineTo(Math.cos(a) * 34, -108 + Math.sin(a) * 34); c.lineTo(Math.cos(a + 0.2) * 44, -108 + Math.sin(a + 0.2) * 44); c.stroke(); }
    for (let i = 0; i < 9; i++) { c.beginPath(); c.arc(-24 + i * 6, -40 + (i % 3) * 14, 5, 0, Math.PI * 2); c.fill(); } // musgo
  } else if (k === 'caiman') {
    c.lineWidth = 7; c.lineCap = 'round'; c.beginPath(); c.moveTo(-6, -44); c.lineTo(-10, 0); c.moveTo(6, -44); c.lineTo(10, 0); c.stroke();
    c.beginPath(); c.ellipse(0, -66, 20, 26, 0, 0, Math.PI * 2); c.fill();
    const jaw = 0.15 + Math.abs(Math.sin(t * 2.5)) * 0.25;
    c.beginPath(); c.moveTo(-8, -96); c.lineTo(-52, -96 - jaw * 30); c.lineTo(-50, -90); c.lineTo(-8, -88); c.fill();   // hocico de arriba
    c.beginPath(); c.moveTo(-8, -88); c.lineTo(-48, -84 + jaw * 12); c.lineTo(-8, -80); c.fill();
    c.beginPath(); c.arc(0, -94, 11, 0, Math.PI * 2); c.fill();
    c.beginPath(); c.moveTo(14, -50); c.quadraticCurveTo(46, -30, 60, -6 + Math.sin(t * 3) * 4); c.lineTo(54, -2); c.quadraticCurveTo(36, -24, 10, -36); c.fill(); // cola
  } else if (k === 'sombreron') {
    // el Sombrerón: jinete con sombrero enorme sobre un caballo negro
    c.beginPath(); c.ellipse(0, -46, 40, 16, 0, 0, Math.PI * 2); c.fill();
    c.lineWidth = 6; c.lineCap = 'round'; for (const lx of [-30, -20, 22, 32]) { c.beginPath(); c.moveTo(lx, -38); c.lineTo(lx + Math.sin(t * 5 + lx) * 4, 0); c.stroke(); }
    c.beginPath(); c.moveTo(-34, -54); c.lineTo(-56, -82); c.lineTo(-48, -86); c.lineTo(-26, -60); c.fill(); c.beginPath(); c.ellipse(-56, -82, 10, 6, -0.5, 0, Math.PI * 2); c.fill();
    c.beginPath(); c.moveTo(-8, -60); c.lineTo(-12, -98); c.lineTo(12, -98); c.lineTo(8, -60); c.fill();
    c.beginPath(); c.arc(0, -104, 8, 0, Math.PI * 2); c.fill();
    c.beginPath(); c.ellipse(0, -110, 46, 9, 0, 0, Math.PI * 2); c.fill(); c.beginPath(); c.ellipse(0, -122, 18, 16, 0, Math.PI, 0); c.fill();
  } else if (k === 'silbon') {
    // el Silbón: flaco, altísimo, con el costal de huesos al hombro
    c.lineWidth = 5; c.lineCap = 'round'; c.beginPath(); c.moveTo(-4, -70); c.lineTo(-8, 0); c.moveTo(4, -70); c.lineTo(8, 0); c.stroke();
    c.beginPath(); c.moveTo(-10, -128); c.lineTo(-8, -70); c.lineTo(8, -70); c.lineTo(10, -128); c.fill();
    c.beginPath(); c.arc(0, -136, 8, 0, Math.PI * 2); c.fill(); c.beginPath(); c.ellipse(0, -140, 18, 4, 0, 0, Math.PI * 2); c.fill();
    c.beginPath(); c.ellipse(20, -120, 16, 20, 0.3, 0, Math.PI * 2); c.fill(); c.lineWidth = 3; c.beginPath(); c.moveTo(8, -126); c.lineTo(20, -140); c.stroke();
    c.lineWidth = 3; c.beginPath(); c.moveTo(-10, -122); c.lineTo(-22, -96); c.lineTo(-20, -80); c.stroke();
  } else if (k === 'candileja') {
    // la Candileja: cabeza de vieja envuelta en llamas
    for (let i = 0; i < 9; i++) { const a = -Math.PI / 2 + (i - 4) * 0.33, L2 = 44 + Math.sin(t * 9 + i * 1.7) * 10; c.beginPath(); c.moveTo(Math.cos(a - 0.2) * 22, -60 + Math.sin(a - 0.2) * 22); c.quadraticCurveTo(Math.cos(a) * L2 * 0.8, -60 + Math.sin(a) * L2 * 0.8, Math.cos(a) * L2, -60 + Math.sin(a) * L2); c.lineTo(Math.cos(a + 0.2) * 22, -60 + Math.sin(a + 0.2) * 22); c.fill(); }
    c.beginPath(); c.arc(0, -60, 24, 0, Math.PI * 2); c.fill();
  } else {
    // El Espanto: gigante con sombrerón
    const S2 = 1.7; c.scale(S2, S2);
    c.beginPath(); c.moveTo(-26, -86); c.lineTo(-34, 0); c.lineTo(34, 0); c.lineTo(26, -86); c.fill();
    c.beginPath(); c.arc(0, -96, 11, 0, Math.PI * 2); c.fill();
    c.beginPath(); c.ellipse(0, -104, 42, 7, 0, 0, Math.PI * 2); c.fill(); c.fillRect(-16, -126, 32, 22);
    c.lineWidth = 5; c.beginPath(); c.moveTo(-24, -80); c.lineTo(-54, -110 + Math.sin(t * 2) * 8); c.moveTo(24, -80); c.lineTo(54, -108 - Math.sin(t * 2) * 8); c.stroke();
  }
  c.restore();
}
export function eyes(c, x, gy, h, k) {
  const s = h * 0.36 / 100, col = { patasola: '#ff4a1a', mohan: '#ffd040', tunda: '#c070ff', madremonte: '#6aff4a', caiman: '#ffd040', elespanto: '#ffcc33', sombreron: '#ff3030', silbon: '#a0e0ff', candileja: '#fff0a0' }[k] || '#ff4a1a';
  const yk = { patasola: -100, mohan: -110, tunda: -98, madremonte: -150, caiman: -97, elespanto: -168, sombreron: -105, silbon: -137, candileja: -64 }[k] ?? -100;
  const xk = { madremonte: -6, elespanto: -8, caiman: -6, candileja: -6 }[k] ?? -4;
  c.save(); c.fillStyle = col; c.shadowColor = col; c.shadowBlur = 10;
  for (const dx of [0, 7]) { c.beginPath(); c.arc(x + (xk + dx) * s * (k === 'madremonte' ? 1.5 : k === 'elespanto' ? 1.7 : 1), gy + yk * s, 2.2, 0, Math.PI * 2); c.fill(); }
  c.restore();
}
// el lugar donde vive el mito (la pista)
export function land(c, w, h, gy, k, t) {
  const tree = (x, H, wd) => { c.fillRect(x - wd * 0.08, gy - H * 0.55, wd * 0.16, H * 0.55); c.beginPath(); c.ellipse(x, gy - H * 0.7, wd * 0.5, H * 0.32, 0, 0, Math.PI * 2); c.fill(); };
  if (k === 'patasola' || k === 'madremonte') {
    for (let i = 0; i < 7; i++) tree(w * (0.42 + i * 0.1), h * (0.5 + (i % 3) * 0.12) * (k === 'madremonte' ? 1.3 : 1), w * 0.1);
    if (k === 'madremonte') { c.lineWidth = 2; for (let i = 0; i < 6; i++) { c.beginPath(); c.moveTo(w * (0.45 + i * 0.09), gy - h * 0.6); c.quadraticCurveTo(w * (0.47 + i * 0.09), gy - h * 0.3, w * (0.46 + i * 0.09), gy - h * 0.15); c.stroke(); } }
  } else if (k === 'mohan' || k === 'caiman') {
    // río con olas y piedras
    c.save(); c.globalAlpha *= 0.6; c.lineWidth = 3;
    for (let r = 0; r < 3; r++) { c.beginPath(); for (let x = w * 0.4; x <= w; x += 6) c.lineTo(x, gy - 6 - r * 9 + Math.sin(x * 0.08 + t * 3 + r) * 3); c.stroke(); }
    c.restore();
    c.beginPath(); c.ellipse(w * 0.52, gy - 4, 16, 9, 0, 0, Math.PI * 2); c.ellipse(w * 0.66, gy - 2, 10, 6, 0, 0, Math.PI * 2); c.fill();
    if (k === 'caiman') { c.beginPath(); c.moveTo(w * 0.72, gy); c.lineTo(w * 0.72, gy - h * 0.45); c.quadraticCurveTo(w * 0.86, gy - h * 0.7, w, gy - h * 0.5); c.lineTo(w, gy); c.lineTo(w * 0.94, gy); c.quadraticCurveTo(w * 0.9, gy - h * 0.4, w * 0.8, gy); c.fill(); } // cueva
  } else if (k === 'tunda') {
    // cafetal en hileras con niebla
    for (let r = 0; r < 2; r++) for (let i = 0; i < 6; i++) { c.beginPath(); c.ellipse(w * (0.44 + i * 0.1 + r * 0.05), gy - 18 - r * 22, 18, 16, 0, 0, Math.PI * 2); c.fill(); }
  } else {
    // cementerio: cruces y la iglesia
    for (let i = 0; i < 5; i++) { const x = w * (0.42 + i * 0.11), H = 30 + (i % 2) * 12; c.fillRect(x - 3, gy - H, 6, H); c.fillRect(x - 11, gy - H * 0.75, 22, 5); }
    c.fillRect(w * 0.9, gy - h * 0.55, w * 0.1, h * 0.55); c.beginPath(); c.moveTo(w * 0.88, gy - h * 0.55); c.lineTo(w * 0.95, gy - h * 0.72); c.lineTo(w, gy - h * 0.55); c.fill();
  }
}
