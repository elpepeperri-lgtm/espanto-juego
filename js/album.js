// D6 · Álbum de espantos: libro de dibujos a tinta que se llena solo (mitos vistos y vencidos, espantos menores,
// ataques robados y fusiones descubiertas). Se guarda aparte de la partida: sobrevive a partidas nuevas. Sin texto.
import { G } from './state.js';
import { Audio } from './audio.js';
import { Icons } from './icons.js';
import { myth, eyes, land } from './cuento.js';

const KEY = 'esp_album';
const MYTHS = ['patasola', 'mohan', 'tunda', 'madremonte', 'caiman', 'sombreron', 'silbon', 'candileja', 'elespanto'];
const MINOR = ['anima', 'perro', 'espanto', 'fatuo', 'murcielago'];
const ATTACKS = ['alarido', 'salto', 'remolino', 'embestida', 'doble', 'raices'];
const ICON = { alarido: 'scream', salto: 'leap', remolino: 'spiral', embestida: 'charge', doble: 'twins', raices: 'roots' };
// lo que deja cada mito al caer (ícono) y dónde vive (paisaje del dibujo)
const REWARD = { patasola: 'salto', mohan: 'remolino', tunda: 'doble', madremonte: 'raices', caiman: 'embestida', elespanto: 'alarido', sombreron: '#shield', silbon: '#run', candileja: '#drop' };
const LAND = { patasola: 'patasola', mohan: 'mohan', tunda: 'tunda', madremonte: 'madremonte', caiman: 'caiman', sombreron: 'mohan', silbon: 'patasola', candileja: 'madremonte', elespanto: 'elespanto' };
const PAGES = MYTHS.length + 2;
const INK = '#3b2a18', PAPER = '#e8d9b2';

function load() { try { return Object.assign({ seen: {}, beat: {}, kills: {}, att: {}, fus: {} }, JSON.parse(localStorage.getItem(KEY) || '{}')); } catch (e) { return { seen: {}, beat: {}, kills: {}, att: {}, fus: {} }; } }

export const Album = {
  d: load(), i: 0, newT: -99, rects: [], openT: 0,
  save() { try { localStorage.setItem(KEY, JSON.stringify(this.d)); } catch (e) { /* */ } },
  // algo nuevo entra al álbum: brilla el librito junto a la pausa
  note() { this.newT = G.realTime; },
  seen(k) { if (!k || this.d.seen[k]) return; this.d.seen[k] = 1; this.save(); this.note(); },
  beat(k) { this.d.seen[k] = 1; this.d.beat[k] = (this.d.beat[k] || 0) + 1; this.save(); this.note(); },
  kill(k) { if (!MINOR.includes(k)) return; const first = !this.d.kills[k]; this.d.kills[k] = (this.d.kills[k] || 0) + 1; this.d.seen[k] = 1; this.save(); if (first) this.note(); },
  attack(a) { if (!ICON[a] || this.d.att[a]) return; this.d.att[a] = 1; this.save(); this.note(); },
  fusion(a, b) { if (!ICON[a] || !ICON[b] || a === b) return; const k = [a, b].sort().join('+'); if (this.d.fus[k]) return; this.d.fus[k] = 1; this.save(); this.note(); },

  open() {
    G.state = 'album'; this.openT = G.realTime; Audio.play('ui');
    // abre en la página del último mito que se vio
    if (G.boss && MYTHS.includes(G.boss.kind)) this.i = MYTHS.indexOf(G.boss.kind);
  },
  close() { G.state = 'pause'; Audio.play('ui'); },
  turn(k) { const n = (this.i + k + PAGES) % PAGES; if (n !== this.i) { this.i = n; this.flipT = G.realTime; this.flipK = k; Audio.play('rustle', { g: 0.5 }); } },
  tap(t) {
    if (t.key === 'pause') { this.close(); return; }
    if (t.key === 'ArrowLeft') return this.turn(-1);
    if (t.key === 'ArrowRight' || t.key === 'enter') return this.turn(1);
    for (const r of this.rects) if (Math.hypot(t.x - r.x, t.y - r.y) < r.r * 1.4) { if (r.id === 'close') this.close(); else this.turn(r.id === 'prev' ? -1 : 1); return; }
    // tocar la mitad izquierda o derecha del libro también pasa la hoja
    const B = this.book; if (!B) return;
    if (t.y > B.y && t.y < B.y + B.h) { if (t.x > B.x && t.x < B.cx) this.turn(-1); else if (t.x > B.cx && t.x < B.x + B.w) this.turn(1); }
  },

  // librito que brilla unos segundos junto al botón de pausa cuando entra algo nuevo
  drawNote(c, L) {
    const k = (G.realTime - this.newT) / 4; if (k < 0 || k > 1) return;
    const u = L.u, a = k < 0.1 ? k / 0.1 : k > 0.75 ? (1 - k) / 0.25 : 1, x = L.pause.x + 40 * u, y = L.pause.y, p = 0.5 + 0.5 * Math.sin(G.realTime * 8);
    c.save(); c.globalAlpha = a;
    c.fillStyle = 'rgba(14,18,30,0.7)'; c.beginPath(); c.arc(x, y, 15 * u, 0, Math.PI * 2); c.fill();
    c.strokeStyle = `rgba(255,214,120,${0.5 + 0.5 * p})`; c.lineWidth = 2; c.stroke();
    c.translate(x, y - (1 - Math.min(1, k * 6)) * 12 * u); c.fillStyle = '#ffe2a8'; c.strokeStyle = '#ffe2a8'; Icons.book(c, 9 * u);
    c.restore();
  },

  draw(c, W, H, u) {
    this.rects.length = 0;
    const t = G.realTime, op = Math.min(1, (t - this.openT) / 0.35);
    c.fillStyle = `rgba(2,4,10,${0.8 * op})`; c.fillRect(0, 0, W, H);
    const bw = Math.min(W * 0.84, H * 1.75), bh = Math.min(H * 0.8, bw * 0.6), bx = (W - bw) / 2, by = (H - bh) / 2 + (1 - op) * 30 * u, cx = W / 2;
    this.book = { x: bx, y: by, w: bw, h: bh, cx };
    c.save(); c.globalAlpha = op;
    // tapas de cuero y hojas de papel viejo
    c.fillStyle = '#4a2414'; rr(c, bx - 10 * u, by - 8 * u, bw + 20 * u, bh + 16 * u, 10 * u); c.fill();
    for (const s of [-1, 1]) {
      const px = s < 0 ? bx : cx, g = c.createLinearGradient(px, 0, px + bw / 2, 0);
      if (s < 0) { g.addColorStop(0, '#d9c79c'); g.addColorStop(0.85, PAPER); g.addColorStop(1, '#bfa978'); }
      else { g.addColorStop(0, '#bfa978'); g.addColorStop(0.15, PAPER); g.addColorStop(1, '#d9c79c'); }
      c.fillStyle = g; c.fillRect(px, by, bw / 2, bh);
    }
    // manchas del papel (fijas por página)
    let sd = 7 + this.i * 13; const rnd = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
    c.fillStyle = 'rgba(120,80,30,0.045)'; for (let k = 0; k < 6; k++) { c.beginPath(); c.arc(bx + rnd() * bw, by + rnd() * bh, (8 + rnd() * 26) * u, 0, Math.PI * 2); c.fill(); }
    c.strokeStyle = 'rgba(60,35,15,0.35)'; c.lineWidth = 1.5; c.beginPath(); c.moveTo(cx, by); c.lineTo(cx, by + bh); c.stroke();
    const pw = bw / 2, ph = bh;
    if (this.i < MYTHS.length) this.mythPage(c, MYTHS[this.i], bx, by, pw, ph, u, t);
    else if (this.i === MYTHS.length) this.minorPage(c, bx, by, pw, ph, u, t);
    else this.fusionPage(c, bx, by, pw, ph, u, t);
    // hoja que se voltea
    const fk = (t - (this.flipT || -9)) / 0.3;
    if (fk >= 0 && fk < 1) {
      const s = this.flipK > 0 ? 1 : -1, w = pw * Math.cos(fk * Math.PI);
      c.fillStyle = `rgba(232,217,178,${1 - fk * 0.4})`; c.fillRect(s > 0 ? cx : cx - Math.abs(w), by, Math.abs(w), bh);
      c.fillStyle = `rgba(60,35,15,${0.25 * (1 - fk)})`; c.fillRect(s > 0 ? cx : cx - Math.abs(w), by, Math.abs(w), bh);
    }
    // puntos de página
    for (let k = 0; k < PAGES; k++) { c.fillStyle = k === this.i ? '#ffe2a8' : 'rgba(255,255,255,0.25)'; c.beginPath(); c.arc(cx + (k - (PAGES - 1) / 2) * 12 * u, by + bh + 22 * u, (k === this.i ? 3.6 : 2.6) * u, 0, Math.PI * 2); c.fill(); }
    c.restore();
    // flechas y cerrar
    const ar = 20 * u;
    this.btn(c, 'prev', Math.max(ar + 6 * u, bx - 36 * u), by + bh / 2, ar, (cc, s) => { cc.rotate(Math.PI); Icons.arrow(cc, s); });
    this.btn(c, 'next', Math.min(W - ar - 6 * u, bx + bw + 36 * u), by + bh / 2, ar, (cc, s) => Icons.arrow(cc, s));
    this.btn(c, 'close', Math.min(W - ar - 8 * u, bx + bw + 6 * u), Math.max(ar + 6 * u, by - 18 * u), ar * 0.85, (cc, s) => Icons.close(cc, s));
  },
  btn(c, id, x, y, r, f) {
    c.fillStyle = 'rgba(14,18,30,0.8)'; c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fill();
    c.strokeStyle = 'rgba(255,255,255,0.3)'; c.lineWidth = 2; c.stroke();
    c.save(); c.translate(x, y); c.fillStyle = '#ffe2a8'; c.strokeStyle = '#ffe2a8'; f(c, r * 0.5); c.restore();
    this.rects.push({ id, x, y, r });
  },

  // página de un mito: dibujo a tinta en su paisaje a la izquierda; a la derecha lo que dejó y cuántas veces cayó
  mythPage(c, k, x, y, w, h, u, t) {
    const D = this.d, seen = !!D.seen[k], n = D.beat[k] || 0, gy = y + h * 0.86;
    c.save(); c.beginPath(); c.rect(x + 10 * u, y + 10 * u, w - 20 * u, h - 20 * u); c.clip();
    c.fillStyle = INK; c.strokeStyle = INK;
    // el paisaje, tenue; la luna arriba
    c.globalAlpha = seen ? 0.22 : 0.1; c.translate(x, 0); land(c, w, h * 0.8, gy, LAND[k], t); c.translate(-x, 0);
    c.beginPath(); c.arc(x + w * 0.2, y + h * 0.2, 14 * u, 0, Math.PI * 2); c.fill();
    c.fillRect(x + 14 * u, gy, w - 28 * u, 2 * u);
    // la figura: vencido en tinta llena; visto, en tinta con los ojos encendidos; sin ver, una mancha de tinta
    c.globalAlpha = seen ? 0.9 : 0.75;
    const mx = x + w * 0.36, mh = h * 1.6 * (k === 'madremonte' ? 0.62 : k === 'elespanto' ? 0.5 : k === 'silbon' ? 0.78 : 1);
    if (!seen) { c.filter = `blur(${3 * u}px)`; myth(c, mx, gy, mh, k, 0); c.filter = 'none'; }
    else { myth(c, mx, gy, mh, k, n ? t * 0.6 : t); c.globalAlpha = 1; eyes(c, mx, gy, mh, k); }
    c.restore();
    // derecha: lo que deja al caer, en un círculo
    const rx = x + w, cx = rx + w / 2, r = Math.min(w, h) * 0.17, iy = y + h * 0.32;
    c.save();
    c.strokeStyle = INK; c.lineWidth = 2.5 * u; c.globalAlpha = n ? 0.9 : 0.35;
    if (!n) c.setLineDash([6 * u, 6 * u]);
    c.beginPath(); c.arc(cx, iy, r, 0, Math.PI * 2); c.stroke(); c.setLineDash([]);
    if (n) {
      const R = REWARD[k], ic = R[0] === '#' ? R.slice(1) : ICON[R];
      c.fillStyle = R[0] === '#' ? '#7a3a14' : '#5a2a6a'; c.strokeStyle = c.fillStyle;
      c.save(); c.translate(cx, iy); Icons[ic](c, r * 0.58); c.restore();
    } else if (seen) { c.fillStyle = INK; c.globalAlpha = 0.3; c.save(); c.translate(cx, iy); Icons.eye(c, r * 0.45); c.restore(); }
    // rayitas: cada vez que cayó (de a cinco)
    c.globalAlpha = 0.85; c.strokeStyle = INK; c.lineWidth = 3.2 * u; c.lineCap = 'round';
    const ty = y + h * 0.66, sx = cx - Math.min(n, 15) * 4.2 * u;
    for (let j = 0; j < Math.min(n, 15); j++) {
      const g = Math.floor(j / 5), m = j % 5, xx = sx + g * 34 * u + m * 6 * u;
      c.beginPath(); if (m < 4) { c.moveTo(xx, ty - 15 * u); c.lineTo(xx + 1 * u, ty + 15 * u); } else { c.moveTo(xx - 26 * u, ty + 10 * u); c.lineTo(xx + 2 * u, ty - 10 * u); } c.stroke();
    }
    // sello de cera roja con calavera cuando ya cayó
    if (n) {
      const sx2 = rx + w * 0.78, sy2 = y + h * 0.84, sr = 18 * u;
      c.globalAlpha = 0.92; c.fillStyle = '#8e1b14'; c.beginPath();
      for (let a = 0; a <= 24; a++) { const ang = a / 24 * Math.PI * 2, rr2 = sr * (1 + (a % 2 ? 0.08 : -0.04)); c.lineTo(sx2 + Math.cos(ang) * rr2, sy2 + Math.sin(ang) * rr2); }
      c.fill(); c.fillStyle = '#c4473a'; c.save(); c.translate(sx2, sy2); c.rotate(-0.2); Icons.skull(c, sr * 0.55); c.restore();
    }
    c.restore();
  },

  // espantos menores: cinco dibujos con cuántos has despachado
  minorPage(c, x, y, w, h, u, t) {
    const D = this.d, cells = [[0, 0], [1, 0], [0, 1], [1, 1], [2, 0.5]];
    MINOR.forEach((k, i) => {
      const [gx, gy] = cells[i], px = gx < 2 ? x + w * (0.28 + gx * 0.44) : x + w * 1.5, py = y + h * (0.32 + gy * 0.42), n = D.kills[k] || 0;
      c.save(); c.fillStyle = INK; c.strokeStyle = INK; c.globalAlpha = n ? 0.88 : 0.55;
      if (!n) c.filter = `blur(${2.5 * u}px)`;
      minor(c, px, py, Math.min(w, h) * (i === 4 ? 0.26 : 0.17), k, t);
      c.filter = 'none';
      if (n) { c.globalAlpha = 1; c.font = `800 ${Math.round(14 * u)}px Georgia, serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = '#5a2a10'; c.fillText(String(n), px, py + Math.min(w, h) * (i === 4 ? 0.3 : 0.2)); }
      c.restore();
    });
  },

  // fusiones: los seis ataques en rueda (izquierda) con hilos morados entre los que ya se fusionaron; a la derecha, las parejas
  fusionPage(c, x, y, w, h, u, t) {
    const D = this.d, cx = x + w / 2, cy = y + h / 2, R = Math.min(w, h) * 0.32, pos = {};
    ATTACKS.forEach((a, i) => { const ang = -Math.PI / 2 + i / ATTACKS.length * Math.PI * 2; pos[a] = [cx + Math.cos(ang) * R, cy + Math.sin(ang) * R]; });
    c.save(); c.lineCap = 'round';
    for (const k in D.fus) { const [a, b] = k.split('+'); if (!pos[a] || !pos[b]) continue; c.strokeStyle = `rgba(120,40,160,${0.55 + 0.25 * Math.sin(t * 2 + a.length)})`; c.lineWidth = 3 * u; c.beginPath(); c.moveTo(...pos[a]); c.lineTo(...pos[b]); c.stroke(); }
    ATTACKS.forEach((a) => {
      const [px, py] = pos[a], has = D.att[a];
      c.fillStyle = PAPER; c.beginPath(); c.arc(px, py, 17 * u, 0, Math.PI * 2); c.fill();
      c.strokeStyle = INK; c.globalAlpha = has ? 0.9 : 0.3; c.lineWidth = 2 * u; c.stroke();
      c.fillStyle = has ? '#5a2a6a' : INK; c.strokeStyle = c.fillStyle; c.save(); c.translate(px, py); Icons[ICON[a]](c, 10 * u); c.restore(); c.globalAlpha = 1;
    });
    // parejas: 15 casillas
    const pairs = []; for (let i = 0; i < ATTACKS.length; i++) for (let j = i + 1; j < ATTACKS.length; j++) pairs.push([ATTACKS[i], ATTACKS[j]].sort());
    const cols = 3, rows = 5, gw = w * 0.86 / cols, gh = h * 0.84 / rows, ox = x + w + w * 0.07, oy = y + h * 0.08;
    pairs.forEach(([a, b], i) => {
      const px = ox + (i % cols) * gw + gw / 2, py = oy + Math.floor(i / cols) * gh + gh / 2, has = D.fus[a + '+' + b];
      const s = Math.min(gw, gh) * 0.2;
      if (has) { c.fillStyle = 'rgba(150,70,190,0.18)'; c.beginPath(); c.ellipse(px, py, gw * 0.44, gh * 0.4, 0, 0, Math.PI * 2); c.fill(); }
      c.globalAlpha = has ? 0.95 : 0.16; c.fillStyle = has ? '#5a2a6a' : INK; c.strokeStyle = c.fillStyle;
      c.save(); c.translate(px - s * 1.5, py); Icons[ICON[a]](c, s); c.restore();
      c.save(); c.translate(px, py); Icons.plus(c, s * 0.4); c.restore();
      c.save(); c.translate(px + s * 1.5, py); Icons[ICON[b]](c, s); c.restore();
      c.globalAlpha = 1;
    });
    c.restore();
  },
};

// dibujos de los espantos menores (a tinta)
function minor(c, x, y, s, k, t) {
  c.save(); c.translate(x, y); c.scale(s / 50, s / 50);
  if (k === 'anima') {
    // ánima: sábana flotante con la cola que ondea
    c.beginPath(); c.moveTo(-22, 10); c.quadraticCurveTo(-26, -40, 0, -44); c.quadraticCurveTo(26, -40, 22, 10);
    for (let i = 0; i <= 4; i++) c.lineTo(22 - i * 11, 20 + Math.sin(t * 4 + i) * 6 + (i % 2) * 6);
    c.fill();
  } else if (k === 'perro') {
    c.beginPath(); c.ellipse(0, 0, 30, 13, 0, 0, Math.PI * 2); c.fill();
    c.beginPath(); c.moveTo(22, -6); c.lineTo(40, -20); c.lineTo(50, -12); c.lineTo(40, -4); c.fill(); c.beginPath(); c.moveTo(34, -18); c.lineTo(36, -30); c.lineTo(42, -18); c.fill();
    c.lineWidth = 5; c.lineCap = 'round'; for (const lx of [-22, -12, 14, 24]) { c.beginPath(); c.moveTo(lx, 8); c.lineTo(lx, 30); c.stroke(); }
    c.beginPath(); c.moveTo(-28, -4); c.quadraticCurveTo(-44, -16, -46, -30); c.stroke();
  } else if (k === 'espanto') {
    // encorvado con capucha y brazos largos
    c.beginPath(); c.moveTo(-14, -40); c.quadraticCurveTo(10, -50, 18, -30); c.lineTo(22, 30); c.lineTo(-20, 30); c.closePath(); c.fill();
    c.beginPath(); c.arc(8, -38, 11, 0, Math.PI * 2); c.fill();
    c.lineWidth = 4; c.lineCap = 'round'; c.beginPath(); c.moveTo(16, -20); c.lineTo(34, 8); c.lineTo(40, 14); c.moveTo(34, 8); c.lineTo(38, 18); c.stroke();
  } else if (k === 'fatuo') {
    // fuego fatuo: llama flotante
    c.beginPath(); c.moveTo(0, -40 + Math.sin(t * 6) * 4); c.quadraticCurveTo(22, -6, 12, 14); c.quadraticCurveTo(0, 26, -12, 14); c.quadraticCurveTo(-22, -6, 0, -40 + Math.sin(t * 6) * 4); c.fill();
    c.globalAlpha *= 0.4; c.beginPath(); c.arc(0, 4, 26, 0, Math.PI * 2); c.fill();
  } else {
    // murciélago
    const f = Math.sin(t * 9) * 8;
    c.beginPath(); c.ellipse(0, 0, 8, 12, 0, 0, Math.PI * 2); c.fill();
    for (const sd of [-1, 1]) { c.beginPath(); c.moveTo(0, -4); c.lineTo(sd * 22, -16 - f); c.lineTo(sd * 44, -8 - f); c.lineTo(sd * 36, 2); c.lineTo(sd * 28, -2); c.lineTo(sd * 20, 6); c.lineTo(sd * 12, 2); c.lineTo(0, 6); c.fill(); }
    c.beginPath(); c.moveTo(-6, -10); c.lineTo(-4, -20); c.lineTo(-1, -10); c.moveTo(6, -10); c.lineTo(4, -20); c.lineTo(1, -10); c.fill();
  }
  c.restore();
}
function rr(c, x, y, w, h, r) { c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); }
