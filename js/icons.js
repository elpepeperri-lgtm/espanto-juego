// Íconos dibujados por código. Centrados en (0,0), tamaño ~s de radio.
// El color lo pone quien llama (fillStyle / strokeStyle).
const TAU = Math.PI * 2;
function line(c, pts, w) {
  c.lineWidth = w; c.lineCap = 'round'; c.lineJoin = 'round';
  c.beginPath(); c.moveTo(pts[0], pts[1]);
  for (let i = 2; i < pts.length; i += 2) c.lineTo(pts[i], pts[i + 1]);
  c.stroke();
}
export const Icons = {
  machete(c, s) {
    c.save(); c.rotate(-Math.PI / 4);
    c.beginPath();
    c.moveTo(-s * 0.38, -s * 0.13);
    c.lineTo(s * 0.62, -s * 0.2);
    c.quadraticCurveTo(s * 1.02, -s * 0.2, s * 0.98, s * 0.06);
    c.quadraticCurveTo(s * 0.8, s * 0.2, s * 0.5, s * 0.17);
    c.lineTo(-s * 0.38, s * 0.12);
    c.closePath(); c.fill();
    c.fillRect(-s * 0.95, -s * 0.11, s * 0.5, s * 0.22);
    c.fillRect(-s * 0.46, -s * 0.22, s * 0.1, s * 0.44);
    c.restore();
  },
  shield(c, s) {
    c.beginPath();
    c.moveTo(0, -s * 0.88);
    c.quadraticCurveTo(s * 0.4, -s * 0.62, s * 0.78, -s * 0.66);
    c.quadraticCurveTo(s * 0.86, s * 0.32, 0, s * 0.92);
    c.quadraticCurveTo(-s * 0.86, s * 0.32, -s * 0.78, -s * 0.66);
    c.quadraticCurveTo(-s * 0.4, -s * 0.62, 0, -s * 0.88);
    c.fill();
  },
  dodge(c, s) {
    const w = s * 0.2;
    c.lineWidth = w; c.lineCap = 'round';
    c.beginPath(); c.arc(0, s * 0.25, s * 0.62, Math.PI * 1.05, Math.PI * 1.8); c.stroke();
    const a = Math.PI * 1.8, ex = Math.cos(a) * s * 0.62, ey = s * 0.25 + Math.sin(a) * s * 0.62;
    c.save(); c.translate(ex, ey); c.rotate(a + Math.PI / 2);
    c.beginPath(); c.moveTo(s * 0.42, 0); c.lineTo(-s * 0.12, -s * 0.34); c.lineTo(-s * 0.12, s * 0.34); c.closePath(); c.fill();
    c.restore();
    c.globalAlpha *= 0.5;
    line(c, [-s * 0.75, s * 0.62, -s * 0.2, s * 0.62], w * 0.7);
    line(c, [-s * 0.55, s * 0.85, s * 0.05, s * 0.85], w * 0.7);
    c.globalAlpha /= 0.5;
  },
  run(c, s) {
    const w = s * 0.17;
    c.beginPath(); c.arc(s * 0.22, -s * 0.66, s * 0.17, 0, TAU); c.fill();
    line(c, [s * 0.1, -s * 0.38, -s * 0.12, s * 0.12], w);
    line(c, [s * 0.02, -s * 0.28, s * 0.38, -s * 0.06, s * 0.58, -s * 0.28], w);
    line(c, [s * 0.02, -s * 0.28, -s * 0.3, -s * 0.18, -s * 0.5, -s * 0.38], w);
    line(c, [-s * 0.12, s * 0.12, s * 0.22, s * 0.38, s * 0.12, s * 0.82], w);
    line(c, [-s * 0.12, s * 0.12, -s * 0.38, s * 0.42, -s * 0.72, s * 0.5], w);
  },
  pause(c, s) { c.fillRect(-s * 0.45, -s * 0.55, s * 0.3, s * 1.1); c.fillRect(s * 0.15, -s * 0.55, s * 0.3, s * 1.1); },
  play(c, s) { c.beginPath(); c.moveTo(-s * 0.4, -s * 0.62); c.lineTo(s * 0.62, 0); c.lineTo(-s * 0.4, s * 0.62); c.closePath(); c.fill(); },
  replay(c, s) {
    c.lineWidth = s * 0.2; c.lineCap = 'round';
    c.beginPath(); c.arc(0, 0, s * 0.6, -Math.PI * 0.35, Math.PI * 1.4); c.stroke();
    const a = -Math.PI * 0.35;
    c.save(); c.translate(Math.cos(a) * s * 0.6, Math.sin(a) * s * 0.6); c.rotate(a + Math.PI / 2);
    c.beginPath(); c.moveTo(s * 0.36, 0); c.lineTo(-s * 0.1, -s * 0.3); c.lineTo(-s * 0.1, s * 0.3); c.closePath(); c.fill();
    c.restore();
  },
  home(c, s) {
    c.beginPath(); c.moveTo(0, -s * 0.75); c.lineTo(s * 0.8, 0); c.lineTo(s * 0.55, 0); c.lineTo(s * 0.55, s * 0.7);
    c.lineTo(s * 0.15, s * 0.7); c.lineTo(s * 0.15, s * 0.25); c.lineTo(-s * 0.15, s * 0.25); c.lineTo(-s * 0.15, s * 0.7);
    c.lineTo(-s * 0.55, s * 0.7); c.lineTo(-s * 0.55, 0); c.lineTo(-s * 0.8, 0); c.closePath(); c.fill();
  },
  sound(c, s, on = true) {
    c.beginPath(); c.moveTo(-s * 0.7, -s * 0.25); c.lineTo(-s * 0.35, -s * 0.25); c.lineTo(s * 0.05, -s * 0.62);
    c.lineTo(s * 0.05, s * 0.62); c.lineTo(-s * 0.35, s * 0.25); c.lineTo(-s * 0.7, s * 0.25); c.closePath(); c.fill();
    c.lineWidth = s * 0.13; c.lineCap = 'round';
    if (on) {
      c.beginPath(); c.arc(s * 0.1, 0, s * 0.35, -0.8, 0.8); c.stroke();
      c.beginPath(); c.arc(s * 0.1, 0, s * 0.65, -0.8, 0.8); c.stroke();
    } else {
      line(c, [s * 0.3, -s * 0.3, s * 0.8, s * 0.3], s * 0.15);
      line(c, [s * 0.8, -s * 0.3, s * 0.3, s * 0.3], s * 0.15);
    }
  },
  heart(c, s) {
    c.beginPath(); c.moveTo(0, s * 0.85);
    c.bezierCurveTo(-s * 1.1, 0, -s * 0.7, -s * 0.95, 0, -s * 0.4);
    c.bezierCurveTo(s * 0.7, -s * 0.95, s * 1.1, 0, 0, s * 0.85); c.fill();
  },
  bolt(c, s) {
    c.beginPath(); c.moveTo(s * 0.2, -s * 0.95); c.lineTo(-s * 0.55, s * 0.12); c.lineTo(-s * 0.02, s * 0.12);
    c.lineTo(-s * 0.25, s * 0.95); c.lineTo(s * 0.55, -s * 0.15); c.lineTo(s * 0.03, -s * 0.15); c.closePath(); c.fill();
  },
  trophy(c, s) {
    c.beginPath(); c.moveTo(-s * 0.55, -s * 0.75); c.lineTo(s * 0.55, -s * 0.75); c.lineTo(s * 0.45, -s * 0.1);
    c.quadraticCurveTo(s * 0.3, s * 0.25, 0, s * 0.28); c.quadraticCurveTo(-s * 0.3, s * 0.25, -s * 0.45, -s * 0.1); c.closePath(); c.fill();
    c.fillRect(-s * 0.1, s * 0.25, s * 0.2, s * 0.35); c.fillRect(-s * 0.4, s * 0.58, s * 0.8, s * 0.18);
    c.lineWidth = s * 0.12; c.beginPath(); c.arc(-s * 0.55, -s * 0.42, s * 0.25, Math.PI * 0.5, Math.PI * 1.5); c.stroke();
    c.beginPath(); c.arc(s * 0.55, -s * 0.42, s * 0.25, -Math.PI * 0.5, Math.PI * 0.5); c.stroke();
  },
  skull(c, s) {
    c.beginPath(); c.arc(0, -s * 0.15, s * 0.62, Math.PI * 0.85, Math.PI * 2.15); c.lineTo(s * 0.32, s * 0.7); c.lineTo(-s * 0.32, s * 0.7); c.closePath(); c.fill();
    c.save(); c.globalCompositeOperation = 'destination-out';
    c.beginPath(); c.arc(-s * 0.24, -s * 0.12, s * 0.17, 0, TAU); c.arc(s * 0.24, -s * 0.12, s * 0.17, 0, TAU); c.fill();
    c.restore();
  },
  star(c, s) {
    c.beginPath();
    for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? s * 0.4 : s * 0.95; c.lineTo(Math.cos(a) * r, Math.sin(a) * r); }
    c.closePath(); c.fill();
  },
  target(c, s) {
    c.lineWidth = s * 0.16; c.beginPath(); c.arc(0, 0, s * 0.6, 0, TAU); c.stroke();
    for (let i = 0; i < 4; i++) { c.save(); c.rotate(i * Math.PI / 2); c.fillRect(-s * 0.08, -s * 1.0, s * 0.16, s * 0.42); c.restore(); }
    c.beginPath(); c.arc(0, 0, s * 0.14, 0, TAU); c.fill();
  },
  orbit(c, s) {
    // flechas curvas alrededor de un punto: girar la cámara
    c.lineWidth = s * 0.15;
    for (const k of [0, Math.PI]) {
      c.beginPath(); c.arc(0, 0, s * 0.75, k + 0.35, k + 2.5); c.stroke();
      const a = k + 2.5, x = Math.cos(a) * s * 0.75, y = Math.sin(a) * s * 0.75;
      c.save(); c.translate(x, y); c.rotate(a + Math.PI / 2);
      c.beginPath(); c.moveTo(s * 0.3, 0); c.lineTo(-s * 0.12, -s * 0.24); c.lineTo(-s * 0.12, s * 0.24); c.closePath(); c.fill(); c.restore();
    }
    c.beginPath(); c.arc(0, 0, s * 0.22, 0, TAU); c.fill();
  },
  lantern(c, s, on = true) {
    c.lineWidth = s * 0.12;
    c.beginPath(); c.arc(0, -s * 0.78, s * 0.2, Math.PI, 0); c.stroke();
    c.fillRect(-s * 0.42, -s * 0.62, s * 0.84, s * 0.14); c.fillRect(-s * 0.42, s * 0.62, s * 0.84, s * 0.16);
    c.strokeRect(-s * 0.32, -s * 0.48, s * 0.64, s * 1.1);
    if (on) { c.beginPath(); c.moveTo(0, -s * 0.3); c.quadraticCurveTo(s * 0.26, s * 0.1, 0, s * 0.45); c.quadraticCurveTo(-s * 0.26, s * 0.1, 0, -s * 0.3); c.fill(); }
    else { c.beginPath(); c.moveTo(-s * 0.7, -s * 0.7); c.lineTo(s * 0.7, s * 0.8); c.stroke(); }
  },
  kid(c, s) {
    c.beginPath(); c.arc(0, -s * 0.55, s * 0.3, 0, TAU); c.fill();
    c.beginPath(); c.moveTo(-s * 0.35, -s * 0.15); c.lineTo(s * 0.35, -s * 0.15); c.lineTo(s * 0.45, s * 0.45); c.lineTo(-s * 0.45, s * 0.45); c.closePath(); c.fill();
    c.fillRect(-s * 0.3, s * 0.45, s * 0.2, s * 0.45); c.fillRect(s * 0.1, s * 0.45, s * 0.2, s * 0.45);
  },
  coin(c, s) {
    // dos granos de café (lo que se gana y se cambia en la tienda)
    for (const [dx, dy, r] of [[-s * 0.32, s * 0.1, -0.5], [s * 0.36, -s * 0.12, 0.45]]) {
      c.save(); c.translate(dx, dy); c.rotate(r);
      c.beginPath(); c.ellipse(0, 0, s * 0.38, s * 0.56, 0, 0, TAU); c.fill();
      c.globalCompositeOperation = 'destination-out'; c.lineWidth = s * 0.11; c.lineCap = 'round';
      c.beginPath(); c.moveTo(0, -s * 0.42); c.bezierCurveTo(s * 0.18, -s * 0.14, -s * 0.18, s * 0.14, 0, s * 0.42); c.stroke();
      c.restore();
    }
  },
  sun(c, s) {
    c.beginPath(); c.arc(0, 0, s * 0.45, 0, TAU); c.fill();
    c.lineWidth = s * 0.14; c.lineCap = 'round';
    for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; c.beginPath(); c.moveTo(Math.cos(a) * s * 0.65, Math.sin(a) * s * 0.65); c.lineTo(Math.cos(a) * s * 0.95, Math.sin(a) * s * 0.95); c.stroke(); }
  },
  moon(c, s) {
    c.beginPath(); c.arc(0, 0, s * 0.75, 0, TAU); c.fill();
    c.save(); c.globalCompositeOperation = 'destination-out'; c.beginPath(); c.arc(s * 0.38, -s * 0.22, s * 0.62, 0, TAU); c.fill(); c.restore();
  },
  map(c, s) {
    c.beginPath(); c.moveTo(-s * 0.9, -s * 0.6); c.lineTo(-s * 0.3, -s * 0.8); c.lineTo(s * 0.3, -s * 0.6); c.lineTo(s * 0.9, -s * 0.8); c.lineTo(s * 0.9, s * 0.6); c.lineTo(s * 0.3, s * 0.8); c.lineTo(-s * 0.3, s * 0.6); c.lineTo(-s * 0.9, s * 0.8); c.closePath(); c.fill();
    c.save(); c.globalCompositeOperation = 'destination-out'; c.lineWidth = s * 0.1;
    c.beginPath(); c.moveTo(-s * 0.3, -s * 0.8); c.lineTo(-s * 0.3, s * 0.6); c.moveTo(s * 0.3, -s * 0.6); c.lineTo(s * 0.3, s * 0.8); c.stroke(); c.restore();
  },
  goat(c, s) {
    c.beginPath(); c.ellipse(-s * 0.05, s * 0.1, s * 0.55, s * 0.32, 0, 0, TAU); c.fill();
    c.beginPath(); c.ellipse(s * 0.55, -s * 0.2, s * 0.22, s * 0.18, -0.4, 0, TAU); c.fill();
    c.fillRect(-s * 0.45, s * 0.3, s * 0.1, s * 0.5); c.fillRect(-s * 0.15, s * 0.3, s * 0.1, s * 0.5); c.fillRect(s * 0.2, s * 0.3, s * 0.1, s * 0.5);
    c.lineWidth = s * 0.1; c.beginPath(); c.moveTo(s * 0.5, -s * 0.35); c.quadraticCurveTo(s * 0.35, -s * 0.8, s * 0.1, -s * 0.7); c.stroke();
  },
  candle(c, s) {
    c.fillRect(-s * 0.2, -s * 0.2, s * 0.4, s * 1.0);
    c.beginPath(); c.moveTo(0, -s * 0.85); c.quadraticCurveTo(s * 0.22, -s * 0.45, 0, -s * 0.28); c.quadraticCurveTo(-s * 0.22, -s * 0.45, 0, -s * 0.85); c.fill();
  },
  plus(c, s) { c.fillRect(-s * 0.18, -s * 0.7, s * 0.36, s * 1.4); c.fillRect(-s * 0.7, -s * 0.18, s * 1.4, s * 0.36); },
  eye(c, s) {
    c.beginPath(); c.moveTo(-s * 0.95, 0); c.quadraticCurveTo(0, -s * 0.85, s * 0.95, 0); c.quadraticCurveTo(0, s * 0.85, -s * 0.95, 0); c.fill();
    c.save(); c.globalCompositeOperation = 'destination-out'; c.beginPath(); c.arc(0, 0, s * 0.32, 0, TAU); c.fill(); c.restore();
    c.beginPath(); c.arc(0, 0, s * 0.16, 0, TAU); c.fill();
  },
  drop(c, s) {
    c.beginPath(); c.moveTo(0, -s * 0.9); c.bezierCurveTo(s * 0.4, -s * 0.3, s * 0.65, 0, s * 0.62, s * 0.3);
    c.arc(0, s * 0.3, s * 0.62, 0, Math.PI); c.bezierCurveTo(-s * 0.65, 0, -s * 0.4, -s * 0.3, 0, -s * 0.9); c.fill();
  },
  bag(c, s) {
    c.beginPath(); c.moveTo(-s * 0.6, -s * 0.2); c.quadraticCurveTo(-s * 0.75, s * 0.8, 0, s * 0.82); c.quadraticCurveTo(s * 0.75, s * 0.8, s * 0.6, -s * 0.2); c.closePath(); c.fill();
    c.lineWidth = s * 0.14; c.beginPath(); c.arc(0, -s * 0.25, s * 0.42, Math.PI, 0); c.stroke();
    c.fillRect(-s * 0.68, -s * 0.3, s * 1.36, s * 0.18);
  },
  feather(c, s) {
    c.save(); c.rotate(-0.6);
    c.beginPath(); c.moveTo(0, -s * 0.95); c.quadraticCurveTo(s * 0.5, -s * 0.2, 0, s * 0.7); c.quadraticCurveTo(-s * 0.5, -s * 0.2, 0, -s * 0.95); c.fill();
    c.lineWidth = s * 0.1; c.beginPath(); c.moveTo(0, -s * 0.5); c.lineTo(0, s * 0.95); c.stroke();
    c.restore();
  },
  herb(c, s) {
    c.lineWidth = s * 0.12; c.beginPath(); c.moveTo(0, s * 0.9); c.quadraticCurveTo(-s * 0.1, 0, 0, -s * 0.5); c.stroke();
    for (const [x, y, a] of [[-0.3, -0.45, -0.7], [0.3, -0.2, 0.7], [-0.3, 0.15, -0.6], [0.28, 0.45, 0.6]]) {
      c.save(); c.translate(x * s, y * s); c.rotate(a);
      c.beginPath(); c.ellipse(0, 0, s * 0.32, s * 0.14, 0, 0, TAU); c.fill(); c.restore();
    }
  },
  rotate(c, s, t = 0) {
    c.save(); c.rotate(-Math.min(1, (t % 2.4) / 1.2) * Math.PI / 2);
    c.lineWidth = s * 0.1;
    c.strokeRect(-s * 0.32, -s * 0.6, s * 0.64, s * 1.2);
    c.fillRect(-s * 0.08, s * 0.44, s * 0.16, s * 0.06);
    c.restore();
    c.lineWidth = s * 0.08; c.beginPath(); c.arc(0, 0, s * 0.95, -Math.PI * 0.9, -Math.PI * 0.6); c.stroke();
  },
  // --- movimientos robados ---
  scream(c, s) {
    c.beginPath(); c.ellipse(-s * 0.35, 0, s * 0.28, s * 0.42, 0, 0, TAU); c.fill();
    c.lineWidth = s * 0.13; c.lineCap = 'round';
    for (let i = 0; i < 3; i++) { c.beginPath(); c.arc(-s * 0.35, 0, s * (0.55 + i * 0.25), -0.6, 0.6); c.stroke(); }
  },
  leap(c, s) {
    c.lineWidth = s * 0.14; c.lineCap = 'round';
    c.setLineDash([s * 0.18, s * 0.16]);
    c.beginPath(); c.moveTo(-s * 0.85, s * 0.4); c.quadraticCurveTo(-s * 0.2, -s * 1.15, s * 0.45, s * 0.2); c.stroke();
    c.setLineDash([]);
    c.beginPath(); c.moveTo(s * 0.62, s * 0.5); c.lineTo(s * 0.2, s * 0.05); c.lineTo(s * 0.75, s * 0.02); c.closePath(); c.fill();
    c.globalAlpha *= 0.6; c.beginPath(); c.ellipse(s * 0.5, s * 0.72, s * 0.45, s * 0.12, 0, 0, TAU); c.fill(); c.globalAlpha /= 0.6;
  },
  spiral(c, s) {
    c.lineWidth = s * 0.14; c.lineCap = 'round'; c.beginPath();
    for (let i = 0; i <= 60; i++) { const t = i / 60, a = t * TAU * 2.4, r = s * 0.9 * t; i ? c.lineTo(Math.cos(a) * r, Math.sin(a) * r * 0.8) : c.moveTo(0, 0); }
    c.stroke();
  },
  roots(c, s) {
    c.lineWidth = s * 0.15; c.lineCap = 'round';
    for (const [x, h, b] of [[-0.55, 0.9, -0.3], [0, 1.15, 0.2], [0.55, 0.85, 0.35]]) {
      c.beginPath(); c.moveTo(x * s, s * 0.85); c.quadraticCurveTo((x + b) * s, s * (0.85 - h * 0.6), x * s * 0.8, s * (0.85 - h * 1.4)); c.stroke();
    }
    c.fillRect(-s * 0.95, s * 0.78, s * 1.9, s * 0.16);
  },
  claw(c, s) {
    c.lineWidth = s * 0.14; c.lineCap = 'round';
    for (let i = -1; i <= 1; i++) { c.beginPath(); c.moveTo(-s * 0.55 + i * s * 0.12, -s * 0.7 + i * s * 0.3); c.quadraticCurveTo(s * 0.2, -s * 0.1 + i * s * 0.3, s * 0.6 + i * s * 0.1, s * 0.6 + i * s * 0.25); c.stroke(); }
  },
  jaw(c, s) {
    c.beginPath(); c.moveTo(-s * 0.9, -s * 0.1); c.lineTo(s * 0.9, -s * 0.45); c.lineTo(s * 0.85, -s * 0.2); c.lineTo(-s * 0.6, s * 0.1); c.closePath(); c.fill();
    c.beginPath(); c.moveTo(-s * 0.9, s * 0.15); c.lineTo(s * 0.85, s * 0.5); c.lineTo(s * 0.8, s * 0.25); c.lineTo(-s * 0.6, s * 0.3); c.closePath(); c.fill();
    for (let i = 0; i < 5; i++) {
      const x = -s * 0.4 + i * s * 0.28;
      c.beginPath(); c.moveTo(x, -s * 0.05 - i * s * 0.07); c.lineTo(x + s * 0.08, s * 0.12 - i * s * 0.03); c.lineTo(x + s * 0.16, -s * 0.08 - i * s * 0.07); c.fill();
    }
  },
  twins(c, s) {
    for (const [x, a] of [[-s * 0.42, 0.45], [s * 0.42, 0.45], [0, 1]]) {
      c.globalAlpha *= a;
      c.beginPath(); c.arc(x, -s * 0.38, s * 0.22, 0, TAU); c.fill();
      c.beginPath(); c.moveTo(x - s * 0.3, s * 0.75); c.quadraticCurveTo(x - s * 0.32, -s * 0.12, x, -s * 0.12); c.quadraticCurveTo(x + s * 0.32, -s * 0.12, x + s * 0.3, s * 0.75); c.closePath(); c.fill();
      c.globalAlpha /= a;
    }
  },
  charge(c, s) {
    c.beginPath(); c.moveTo(s * 0.95, 0); c.lineTo(s * 0.2, -s * 0.55); c.lineTo(s * 0.2, -s * 0.22); c.lineTo(-s * 0.3, -s * 0.22); c.lineTo(-s * 0.3, s * 0.22); c.lineTo(s * 0.2, s * 0.22); c.lineTo(s * 0.2, s * 0.55); c.closePath(); c.fill();
    c.globalAlpha *= 0.55;
    for (let i = 0; i < 3; i++) c.fillRect(-s * 0.95 + i * s * 0.05, -s * 0.5 + i * s * 0.38, s * 0.45, s * 0.12);
    c.globalAlpha /= 0.55;
  },
  wave(c, s) {
    c.lineWidth = s * 0.15; c.lineCap = 'round';
    for (let k = 0; k < 2; k++) {
      c.beginPath();
      for (let i = 0; i <= 20; i++) { const x = -s * 0.9 + i / 20 * s * 1.8, y = (k ? s * 0.35 : -s * 0.15) + Math.sin(i / 20 * TAU * 1.5) * s * 0.2; i ? c.lineTo(x, y) : c.moveTo(x, y); }
      c.stroke();
    }
  },
  // D6 · álbum: libro abierto, flecha y cerrar
  book(c, s) {
    c.lineWidth = s * 0.1; c.lineJoin = 'round';
    for (const k of [-1, 1]) {
      c.beginPath(); c.moveTo(0, -s * 0.5); c.quadraticCurveTo(k * s * 0.45, -s * 0.72, k * s * 0.95, -s * 0.55);
      c.lineTo(k * s * 0.95, s * 0.55); c.quadraticCurveTo(k * s * 0.45, s * 0.38, 0, s * 0.62); c.closePath(); c.globalAlpha *= 0.35; c.fill(); c.globalAlpha /= 0.35; c.stroke();
    }
    c.beginPath(); c.arc(-s * 0.48, -s * 0.05, s * 0.16, 0, TAU); c.fill();
    c.beginPath(); c.moveTo(-s * 0.62, s * 0.3); c.lineTo(-s * 0.48, s * 0.08); c.lineTo(-s * 0.34, s * 0.3); c.fill();
    for (let i = 0; i < 3; i++) c.fillRect(s * 0.22, -s * 0.28 + i * s * 0.24, s * 0.5, s * 0.07);
  },
  arrow(c, s) { c.beginPath(); c.moveTo(s * 0.55, 0); c.lineTo(-s * 0.35, -s * 0.62); c.lineTo(-s * 0.15, 0); c.lineTo(-s * 0.35, s * 0.62); c.closePath(); c.fill(); },
  close(c, s) { c.save(); c.rotate(Math.PI / 4); c.fillRect(-s * 0.13, -s * 0.7, s * 0.26, s * 1.4); c.fillRect(-s * 0.7, -s * 0.13, s * 1.4, s * 0.26); c.restore(); },
  // D10 · fogata: llama sobre dos leños cruzados
  fire(c, s) {
    c.beginPath(); c.moveTo(0, -s * 0.85); c.quadraticCurveTo(s * 0.55, -s * 0.2, s * 0.32, s * 0.25); c.quadraticCurveTo(s * 0.12, s * 0.42, 0, s * 0.42);
    c.quadraticCurveTo(-s * 0.12, s * 0.42, -s * 0.32, s * 0.25); c.quadraticCurveTo(-s * 0.55, -s * 0.2, 0, -s * 0.85); c.fill();
    c.save(); c.rotate(0.35); c.fillRect(-s * 0.7, s * 0.5, s * 1.4, s * 0.16); c.restore();
    c.save(); c.rotate(-0.35); c.fillRect(-s * 0.7, s * 0.5, s * 1.4, s * 0.16); c.restore();
  },
};
