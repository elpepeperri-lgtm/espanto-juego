// Interfaz solo con íconos: HUD, botones táctiles, joystick y pantallas
import { G } from './state.js';
import { Input, BTNS } from './input.js';
import { Icons } from './icons.js';
import { Audio } from './audio.js';
import { STOLEN } from './combat.js';
import { drawGlow, rgba } from './fx.js';
import { clamp, TAU, lerp } from './util.js';
import { Game as Game2D, UPGRADES } from './game.js';
import { Album } from './album.js';
// el modo de juego activo (arena 2D/3D o mundo abierto)
const Game = new Proxy({}, { get: (_, k) => { const t = G.Game || Game2D, v = t[k]; return typeof v === 'function' ? v.bind(t) : v; } });

export function computeLayout() {
  const s = getComputedStyle(document.getElementById('safe'));
  const ins = { t: parseFloat(s.paddingTop) || 0, r: parseFloat(s.paddingRight) || 0, b: parseFloat(s.paddingBottom) || 0, l: parseFloat(s.paddingLeft) || 0 };
  const W = G.W, H = G.H;
  const u = clamp(Math.min(W / 2, H) / 400, 0.78, 1.5);
  const ax = W - ins.r - 70 * u, ay = H - Math.max(ins.b, 8) - 64 * u;
  G.layout = {
    u, safe: ins,
    btn: {
      attack: { x: ax, y: ay, r: 44 * u, pt: -9 },
      block: { x: ax - 104 * u, y: ay + 12 * u, r: 35 * u, pt: -9 },
      dodge: { x: ax - 4 * u, y: ay - 100 * u, r: 33 * u, pt: -9 },
      stolen: { x: ax - 98 * u, y: ay - 86 * u, r: 33 * u, pt: -9 },
      run: { x: ax - 190 * u, y: ay + 22 * u, r: 29 * u, pt: -9 },
    },
    pause: { x: ins.l + 26 * u, y: ins.t + 26 * u, r: 19 * u },
    stickR: 54 * u,
    hud: { x: ins.l + 58 * u, y: ins.t + 14 * u },
  };
}

// ---------- utilidades de dibujo ----------
function circleBtn(c, x, y, r, alpha = 1, pressed = false, fill = 'rgba(12,16,26,0.42)') {
  c.globalAlpha = alpha;
  c.fillStyle = pressed ? 'rgba(255,255,255,0.18)' : fill;
  c.beginPath(); c.arc(x, y, r * (pressed ? 0.93 : 1), 0, TAU); c.fill();
  c.strokeStyle = pressed ? 'rgba(255,255,255,0.7)' : 'rgba(255,255,255,0.26)';
  c.lineWidth = 2;
  c.stroke();
  c.globalAlpha = 1;
}
function icon(c, name, x, y, s, col = 'rgba(255,255,255,0.88)', arg) {
  c.save(); c.translate(x, y); c.fillStyle = col; c.strokeStyle = col;
  Icons[name](c, s, arg);
  c.restore();
}
function digits(c, n, x, y, size, align = 'right', col = '#fff') {
  c.font = `800 ${size}px ui-rounded, system-ui, -apple-system, sans-serif`;
  c.textAlign = align; c.textBaseline = 'middle';
  c.fillStyle = 'rgba(0,0,0,0.6)'; c.fillText(String(n), x + 1.5, y + 1.5);
  c.fillStyle = col; c.fillText(String(n), x, y);
}
function bar(c, x, y, w, h, k, col, ghost) {
  c.fillStyle = 'rgba(0,0,0,0.55)';
  roundRect(c, x - 2, y - 2, w + 4, h + 4, (h + 4) / 2); c.fill();
  if (ghost != null && ghost > k) { c.fillStyle = 'rgba(255,240,220,0.55)'; roundRect(c, x, y, w * clamp(ghost, 0, 1), h, h / 2); c.fill(); }
  if (k > 0) { c.fillStyle = col; roundRect(c, x, y, Math.max(h, w * clamp(k, 0, 1)), h, h / 2); c.fill(); }
}
export function roundRect(c, x, y, w, h, r) {
  r = Math.min(r, w / 2, h / 2);
  c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r);
  c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath();
}

// ---------- HUD + controles ----------
const shown = { hp: 1, ghost: 1, boss: 1, bossGhost: 1 };
export function drawHUD(c) {
  const L = G.layout, u = L.u, P = G.player, R = G.run;
  if (!P || !R) return;
  // vida y aguante
  const hx = L.hud.x, hy = L.hud.y;
  const hpk = P.hp / P.maxHp;
  shown.hp = lerp(shown.hp, hpk, 0.3);
  if (shown.ghost < hpk) shown.ghost = hpk; else shown.ghost = lerp(shown.ghost, hpk, 0.04);
  const low = hpk < 0.3 ? 0.5 + 0.5 * Math.sin(G.realTime * 8) : 0;
  icon(c, 'heart', hx + 6 * u, hy + 7 * u, 9 * u, low ? `rgba(255,${80 + low * 100},${90 + low * 100},1)` : '#e2384a');
  const bw = (130 + (P.maxHp - 100) * 0.8) * u;
  bar(c, hx + 20 * u, hy + 2 * u, bw, 10 * u, shown.hp, '#c9243a', shown.ghost);
  const stk = P.st / P.maxSt;
  icon(c, 'bolt', hx + 6 * u, hy + 25 * u, 7 * u, P.state === 'stun' ? '#ff5050' : '#e7d36a');
  bar(c, hx + 20 * u, hy + 22 * u, (110 + (P.maxSt - 100) * 0.8) * u, 6 * u, stk, stk < 0.25 ? '#c98a3a' : '#d9c75e');
  // puntaje y récord
  const rx = G.W - L.safe.r - 16 * u, ry = L.safe.t + 22 * u;
  digits(c, R.score, rx, ry, 24 * u);
  if (!R.explore) {
    icon(c, 'trophy', rx - 60 * u, ry + 26 * u, 7 * u, 'rgba(255,210,110,0.75)');
    digits(c, Math.max(G.record.score, 0), rx, ry + 26 * u, 13 * u, 'right', 'rgba(255,225,160,0.75)');
  }
  // progreso de la etapa: oleadas + jefe
  const st = Game.stageDef();
  if (st) {
    const n = st.waves.length + 1, gap = 18 * u;
    let x0 = G.W / 2 - ((n - 1) * gap) / 2;
    const y0 = L.safe.t + 14 * u;
    if (!G.boss) {
      for (let i = 0; i < n; i++) {
        const done = i < R.wave || (i === R.wave && R.phase === 'clear');
        const cur = i === R.wave;
        if (i === n - 1) icon(c, 'skull', x0 + i * gap, y0, 7 * u, done ? 'rgba(255,90,90,0.9)' : cur ? 'rgba(255,255,255,0.9)' : 'rgba(255,255,255,0.3)');
        else {
          c.fillStyle = done ? 'rgba(255,255,255,0.85)' : cur ? 'rgba(255,255,255,0.55)' : 'rgba(255,255,255,0.2)';
          c.beginPath(); c.arc(x0 + i * gap, y0, (cur ? 5 : 4) * u, 0, TAU); c.fill();
        }
      }
    }
  }
  // barra del jefe
  if (G.boss && !G.boss.dead) {
    const B = G.boss;
    const k = Math.max(0, B.hp / B.maxHp);
    shown.boss = lerp(shown.boss, k, 0.3);
    if (shown.bossGhost < k) shown.bossGhost = k; else shown.bossGhost = lerp(shown.bossGhost, k, 0.03);
    const w = Math.min(G.W * 0.42, 380 * u), x = G.W / 2 - w / 2, y = L.safe.t + 12 * u;
    bar(c, x, y, w, 9 * u, shown.boss, '#b01e32', shown.bossGhost);
    for (const th of B.phases || []) { c.fillStyle = 'rgba(255,220,150,0.8)'; c.fillRect(x + w * th - 1, y - 2, 2, 9 * u + 4); }
    c.save(); c.translate(x - 16 * u, y + 4.5 * u);
    c.fillStyle = 'rgba(0,0,0,0.6)'; c.beginPath(); c.arc(0, 0, 11 * u, 0, TAU); c.fill();
    c.strokeStyle = 'rgba(255,200,120,0.7)'; c.lineWidth = 1.5; c.stroke();
    icon(c, B.icon || 'skull', 0, 0, 7 * u, '#ffcf8a');
    c.restore();
    // postura (se rompe con parries)
    if (B.maxPoise) {
      const pk = 1 - B.poise / B.maxPoise;
      if (pk > 0.02) bar(c, x + w * 0.25, y + 14 * u, w * 0.5, 3 * u, pk, '#ffd35a');
    }
  }
  drawControls(c);
}

function drawControls(c) {
  const L = G.layout, u = L.u, P = G.player;
  // botón de pausa
  circleBtn(c, L.pause.x, L.pause.y, L.pause.r, 0.85);
  icon(c, 'pause', L.pause.x, L.pause.y, 8 * u);
  Album.drawNote(c, L);
  // joystick
  const s = Input.stick;
  if (s.active) {
    c.fillStyle = 'rgba(255,255,255,0.07)'; c.strokeStyle = 'rgba(255,255,255,0.28)'; c.lineWidth = 2;
    c.beginPath(); c.arc(s.bx, s.by, L.stickR, 0, TAU); c.fill(); c.stroke();
    const dx = s.kx - s.bx, dy = s.ky - s.by, d = Math.hypot(dx, dy), m = Math.min(d, L.stickR);
    const kx = s.bx + (d ? (dx / d) * m : 0), ky = s.by + (d ? (dy / d) * m : 0);
    c.fillStyle = 'rgba(255,255,255,0.32)';
    c.beginPath(); c.arc(kx, ky, L.stickR * 0.45, 0, TAU); c.fill();
  } else if (G.realTime - Input.lastUse > 0 || true) {
    const gx = L.safe.l + 110 * u, gy = G.H - L.safe.b - 100 * u;
    c.globalAlpha = 0.13;
    c.strokeStyle = '#fff'; c.lineWidth = 2;
    c.beginPath(); c.arc(gx, gy, L.stickR, 0, TAU); c.stroke();
    c.fillStyle = '#fff'; c.beginPath(); c.arc(gx, gy, L.stickR * 0.42, 0, TAU); c.fill();
    c.globalAlpha = 1;
  }
  // botones
  const hint = G.tut.hint && G.tut.hint.t > 0 ? G.tut.hint : null;
  for (const b of BTNS) {
    const B = L.btn[b];
    const held = Input.isHeld(b);
    const sinceP = G.realTime - B.pt;
    const pressed = held || sinceP < 0.1;
    let alpha = 0.92;
    if (b === 'dodge' && P && P.st < 11) alpha = 0.45;
    circleBtn(c, B.x, B.y, B.r, alpha, pressed);
    const ic = { attack: 'machete', block: 'shield', dodge: 'dodge', run: 'run' }[b];
    const s = B.r * 0.5;
    if (b === 'stolen') {
      const has = P && P.stolen;
      const ready = has && P.charges > 0;
      if (ready) {
        const p = 0.5 + 0.5 * Math.sin(G.realTime * 6);
        c.save(); c.globalCompositeOperation = 'lighter';
        drawGlow(c, B.x, B.y, B.r * (1.8 + p * 0.4), 'gold', 0.45 + 0.25 * p);
        c.restore();
        c.strokeStyle = `rgba(255,205,80,${0.7 + 0.3 * p})`; c.lineWidth = 3;
        c.beginPath(); c.arc(B.x, B.y, B.r, 0, TAU); c.stroke();
        if (P.fusion) {
          c.strokeStyle = `rgba(190,120,255,${0.6 + 0.4 * p})`; c.lineWidth = 3; c.beginPath(); c.arc(B.x, B.y, B.r + 4, 0, TAU); c.stroke();
          icon(c, STOLEN[P.fusion[0]].icon, B.x - s * 0.5, B.y, s * 0.7, '#e0b0ff');
          icon(c, STOLEN[P.fusion[1]].icon, B.x + s * 0.5, B.y, s * 0.7, '#ffd76a');
        } else icon(c, STOLEN[P.stolen].icon, B.x, B.y, s * 1.05, '#ffd76a');
        for (let i = 0; i < P.maxCharges; i++) {
          const a = -Math.PI / 2 + (i - (P.maxCharges - 1) / 2) * 0.42;
          c.fillStyle = i < P.charges ? '#ffd76a' : 'rgba(255,255,255,0.2)';
          c.beginPath(); c.arc(B.x + Math.cos(a) * (B.r + 7 * L.u), B.y + Math.sin(a) * (B.r + 7 * L.u), 3 * L.u, 0, TAU); c.fill();
        }
        if (P.stolenReady > 0) { c.strokeStyle = `rgba(255,220,120,${P.stolenReady})`; c.lineWidth = 4; c.beginPath(); c.arc(B.x, B.y, B.r + (1 - P.stolenReady) * 40, 0, TAU); c.stroke(); }
      } else if (has) {
        icon(c, STOLEN[P.stolen].icon, B.x, B.y, s, 'rgba(255,255,255,0.22)');
      } else {
        c.setLineDash([4, 5]); c.strokeStyle = 'rgba(255,215,110,0.35)'; c.lineWidth = 2;
        c.beginPath(); c.arc(B.x, B.y, B.r * 0.55, 0, TAU); c.stroke(); c.setLineDash([]);
        icon(c, 'star', B.x, B.y, s * 0.45, 'rgba(255,215,110,0.3)');
      }
    } else {
      icon(c, ic, B.x, B.y, s, b === 'block' && P && P.blocking ? '#fff' : 'rgba(255,255,255,0.86)');
    }
    if (hint && hint.b === b) {
      const p = (G.realTime * 2.2) % 1;
      c.strokeStyle = rgba(hint.col, 1 - p); c.lineWidth = 4;
      c.beginPath(); c.arc(B.x, B.y, B.r + p * 26 * L.u, 0, TAU); c.stroke();
    }
  }
  if (P && P.stolen && P.charges > 0 && !G.tut.usedStolen) {
    const B = L.btn.stolen, p = (G.realTime * 2.2) % 1;
    c.strokeStyle = rgba('gold', 1 - p); c.lineWidth = 4;
    c.beginPath(); c.arc(B.x, B.y, B.r + p * 26 * L.u, 0, TAU); c.stroke();
  }
}

// ---------- pantallas ----------
const btnRects = [];
function screenBtn(c, id, x, y, r, iconName, col = 'rgba(255,255,255,0.9)', arg) {
  const p = 0.5 + 0.5 * Math.sin(G.realTime * 3 + x);
  circleBtn(c, x, y, r, 1, false, 'rgba(14,18,30,0.7)');
  icon(c, iconName, x, y, r * 0.48, col, arg);
  btnRects.push({ id, x, y, r });
  return p;
}
// logo del título: ESPANTO en letras de hueso, con brasas rojas detrás y un temblor leve
export function drawLogo(c, x, y, u) {
  const t = G.realTime, fs = Math.round(58 * u);
  c.save(); c.textAlign = 'center'; c.textBaseline = 'middle';
  c.font = `900 ${fs}px Georgia, 'Times New Roman', serif`;
  if (c.letterSpacing !== undefined) c.letterSpacing = `${Math.round(10 * u)}px`;
  const fl = 0.75 + 0.25 * Math.sin(t * 3.1) * Math.sin(t * 1.7);
  c.shadowColor = `rgba(220,40,20,${0.7 * fl})`; c.shadowBlur = 28 * u;
  c.fillStyle = 'rgba(40,6,4,0.9)'; c.fillText('ESPANTO', x, y + 3 * u);
  const g = c.createLinearGradient(0, y - fs / 2, 0, y + fs / 2);
  g.addColorStop(0, '#f4ead2'); g.addColorStop(0.55, '#c8b48a'); g.addColorStop(1, '#6a3020');
  c.shadowBlur = 14 * u; c.fillStyle = g; c.fillText('ESPANTO', x + Math.sin(t * 13) * 0.4 * u, y);
  c.shadowBlur = 0; c.lineWidth = 1.2 * u; c.strokeStyle = 'rgba(20,4,2,0.8)'; c.strokeText('ESPANTO', x, y);
  // raya de machete bajo el nombre
  const w = fs * 3.4; const lg = c.createLinearGradient(x - w / 2, 0, x + w / 2, 0);
  lg.addColorStop(0, 'rgba(200,210,220,0)'); lg.addColorStop(0.5, 'rgba(220,228,236,0.85)'); lg.addColorStop(1, 'rgba(200,210,220,0)');
  c.fillStyle = lg; c.fillRect(x - w / 2, y + fs * 0.62, w, 2 * u);
  c.restore();
}
export function drawScreens(c) {
  btnRects.length = 0;
  const W = G.W, H = G.H, L = G.layout, u = L.u;
  if (G.state === 'title') {
    const g = c.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, 'rgba(2,4,10,0.55)'); g.addColorStop(0.6, 'rgba(2,4,10,0.25)'); g.addColorStop(1, 'rgba(2,4,10,0.8)');
    c.fillStyle = g; c.fillRect(0, 0, W, H);
    const cx = W / 2, cy = H * 0.36, s = 64 * u;
    if (G.is3d) drawLogo(c, cx, H * 0.2, u);
    else {
    // emblema: ojos en la oscuridad sobre el sombrero y el machete
    const blink = (G.realTime % 4.5) > 4.35 ? 0.1 : 1;
    c.save(); c.globalCompositeOperation = 'lighter';
    drawGlow(c, cx - s * 0.55, cy - s * 0.5, s * 0.9, 'red', 0.5 * blink);
    drawGlow(c, cx + s * 0.55, cy - s * 0.5, s * 0.9, 'red', 0.5 * blink);
    c.restore();
    c.fillStyle = `rgba(255,70,70,${blink})`;
    for (const sx of [-1, 1]) { c.beginPath(); c.ellipse(cx + sx * s * 0.55, cy - s * 0.5, s * 0.16, s * 0.07 * blink + 0.5, sx * 0.25, 0, TAU); c.fill(); }
    c.save(); c.translate(cx, cy + s * 0.55);
    c.fillStyle = '#0a0806';
    c.beginPath(); c.ellipse(0, 0, s * 1.25, s * 0.32, 0, 0, TAU); c.fill();
    c.beginPath(); c.ellipse(0, -s * 0.22, s * 0.5, s * 0.38, 0, Math.PI, TAU); c.fill();
    c.strokeStyle = 'rgba(205,187,143,0.55)'; c.lineWidth = 2;
    c.beginPath(); c.ellipse(0, 0, s * 1.25, s * 0.32, 0, 0, TAU); c.stroke();
    c.beginPath(); c.ellipse(0, 0, s * 0.95, s * 0.22, 0, 0, Math.PI); c.stroke();
    c.restore();
    c.save(); c.translate(cx, cy + s * 0.55);
    c.fillStyle = 'rgba(190,200,210,0.85)';
    c.rotate(0.12);
    Icons.machete(c, s * 0.9);
    c.restore();
    }
    const bp = screenBtn(c, 'play', cx, H * 0.78, 38 * u, 'play', '#ffe2a8');
    c.strokeStyle = `rgba(255,220,150,${0.25 + 0.3 * bp})`; c.lineWidth = 2;
    c.beginPath(); c.arc(cx, H * 0.78, 38 * u + 6 + bp * 6, 0, TAU); c.stroke();
    if (G.record.score > 0) {
      icon(c, 'trophy', W - L.safe.r - 110 * u, L.safe.t + 28 * u, 12 * u, '#ffd27a');
      digits(c, G.record.score, W - L.safe.r - 20 * u, L.safe.t + 28 * u, 22 * u, 'right', '#ffe2a8');
    }
    screenBtn(c, 'mute', L.safe.l + 34 * u, H - L.safe.b - 34 * u, 22 * u, 'sound', undefined, !G.muted);
  } else if (G.state === 'pause') {
    c.fillStyle = 'rgba(2,4,10,0.72)'; c.fillRect(0, 0, W, H);
    const y = H / 2, g = 92 * u;
    screenBtn(c, 'resume', W / 2 - g * 1.5, y, 34 * u, 'play', '#ffe2a8');
    screenBtn(c, 'restart', W / 2 - g * 0.5, y, 30 * u, 'replay');
    screenBtn(c, 'home', W / 2 + g * 0.5, y, 30 * u, 'home');
    screenBtn(c, 'mute', W / 2 + g * 1.5, y, 30 * u, 'sound', undefined, !G.muted);
    // D6: el álbum de espantos (brilla si hay algo nuevo)
    if (G.run && G.run.explore) {
      const ay = y - 86 * u, nw = G.realTime - Album.newT < 30;
      screenBtn(c, 'album', W / 2, ay, 26 * u, 'book', nw ? '#ffd27a' : '#ffe2a8');
      if (nw) { c.strokeStyle = `rgba(255,210,120,${0.4 + 0.4 * Math.sin(G.realTime * 5)})`; c.lineWidth = 2; c.beginPath(); c.arc(W / 2, ay, 32 * u, 0, TAU); c.stroke(); }
    }
    // sensibilidad de la cámara (3D): ícono de giro + puntos de nivel
    if (G.camCfg) {
      const sy = y + 86 * u;
      screenBtn(c, 'sens', W / 2, sy, 24 * u, 'orbit');
      for (let k = 1; k <= 5; k++) { c.fillStyle = k <= G.camCfg.sens ? '#ffe2a8' : 'rgba(255,255,255,0.2)'; c.beginPath(); c.arc(W / 2 + 40 * u + k * 13 * u, sy, (3 + k * 0.6) * u, 0, TAU); c.fill(); }
    }
  } else if (G.state === 'album') {
    Album.draw(c, W, H, u);
  } else if (G.state === 'upgrade') {
    c.fillStyle = 'rgba(2,4,10,0.7)'; c.fillRect(0, 0, W, H);
    const ch = G.run.choices || [];
    const cw = Math.min(150 * u, W * 0.24), chh = cw * 1.25, gap = cw * 0.25;
    const x0 = W / 2 - (ch.length * cw + (ch.length - 1) * gap) / 2;
    const appear = clamp((G.realTime - G.run.upT) / 0.5, 0, 1);
    ch.forEach((id, i) => {
      const U = UPGRADES[id];
      const x = x0 + i * (cw + gap), y = H / 2 - chh / 2 + (1 - appear) * 40;
      const p = 0.5 + 0.5 * Math.sin(G.realTime * 3 + i);
      c.globalAlpha = appear;
      c.fillStyle = 'rgba(16,20,32,0.9)'; roundRect(c, x, y, cw, chh, 14 * u); c.fill();
      c.strokeStyle = rgba(U.col, 0.45 + 0.35 * p); c.lineWidth = 2.5; c.stroke();
      c.save(); c.globalCompositeOperation = 'lighter';
      drawGlow(c, x + cw / 2, y + chh * 0.42, cw * 0.55, U.col, 0.25 + 0.1 * p);
      c.restore();
      icon(c, U.icon, x + cw / 2, y + chh * 0.42, cw * 0.24, rgba(U.col, 1));
      icon(c, 'plus', x + cw / 2 + cw * 0.27, y + chh * 0.42 - cw * 0.22, cw * 0.07, '#fff');
      // nivel actual de la mejora (puntos)
      const lv = G.run.ups[id] || 0, mx = U.max > 4 ? 0 : U.max;
      for (let k = 0; k < mx; k++) {
        c.fillStyle = k < lv ? rgba(U.col, 1) : 'rgba(255,255,255,0.18)';
        c.beginPath(); c.arc(x + cw / 2 + (k - (mx - 1) / 2) * 12 * u, y + chh * 0.82, 3.5 * u, 0, TAU); c.fill();
      }
      c.globalAlpha = 1;
      btnRects.push({ id: 'up' + i, rect: [x, y, cw, chh] });
    });
  } else if (G.state === 'dead') {
    const k = clamp(G.run.deadT / 1.2, 0, 1);
    c.fillStyle = `rgba(20,0,4,${0.75 * k})`; c.fillRect(0, 0, W, H);
    if (k >= 1) {
      const nr = G.run.newRecord;
      icon(c, 'skull', W / 2, H * 0.2, 20 * u, 'rgba(255,220,220,0.85)');
      digits(c, G.run.score, W / 2, H * 0.4, 44 * u, 'center', nr ? '#ffd76a' : '#fff');
      if (nr) {
        const p = 0.5 + 0.5 * Math.sin(G.realTime * 5);
        c.save(); c.globalCompositeOperation = 'lighter'; drawGlow(c, W / 2, H * 0.55, 60 * u, 'gold', 0.5 + 0.3 * p); c.restore();
        icon(c, 'trophy', W / 2, H * 0.55, 16 * u, '#ffd76a');
        icon(c, 'star', W / 2 - 34 * u, H * 0.52, 6 * u, '#ffd76a'); icon(c, 'star', W / 2 + 34 * u, H * 0.52, 6 * u, '#ffd76a');
      } else {
        icon(c, 'trophy', W / 2 - 44 * u, H * 0.55, 10 * u, 'rgba(255,210,120,0.8)');
        digits(c, G.record.score, W / 2 - 26 * u, H * 0.55, 20 * u, 'left', 'rgba(255,225,160,0.85)');
      }
      // etapas alcanzadas
      const reached = G.run.bossesBeaten;
      for (let i = 0; i < Math.min(reached, 12); i++) icon(c, 'skull', W / 2 + (i - (Math.min(reached, 12) - 1) / 2) * 18 * u, H * 0.66, 6 * u, '#ff7070');
      screenBtn(c, 'restart', W / 2 - 50 * u, H * 0.82, 30 * u, 'replay', '#ffe2a8');
      screenBtn(c, 'home', W / 2 + 50 * u, H * 0.82, 26 * u, 'home');
    }
  }
  // transición
  if (G.fade > 0) { c.fillStyle = `rgba(0,0,0,${clamp(G.fade, 0, 1)})`; c.fillRect(0, 0, W, H); }
  // gira el teléfono
  if (H > W * 1.05) {
    c.fillStyle = '#05070d'; c.fillRect(0, 0, W, H);
    icon(c, 'rotate', W / 2, H / 2, Math.min(W, H) * 0.18, 'rgba(255,255,255,0.85)', G.realTime);
  }
}

export function handleTaps() {
  const taps = Input.taps.splice(0);
  for (const t of taps) {
    // cargando: nada responde (salvo los 5 toques del diagnóstico)
    if (G.warm) { if (G.state === 'title' && t.x !== undefined && G.diagTap) G.diagTap(t); continue; }
    if (G.state === 'album') { Album.tap(t); continue; }
    if (G.state === 'title' && t.x !== undefined && G.diagTap && G.diagTap(t)) continue;
    if (t.key === 'pause' || t.pause) {
      if (G.state === 'play') { Game.pause(); Audio.play('ui'); }
      else if (G.state === 'pause') { Game.resume(); Audio.play('ui'); }
      continue;
    }
    let id = null;
    if (t.key === 'enter') id = G.state === 'title' ? 'play' : G.state === 'dead' ? 'restart' : G.state === 'pause' ? 'resume' : null;
    else if (t.key && t.key.startsWith('Digit')) id = 'up' + (Number(t.key.slice(5)) - 1);
    else {
      for (const b of btnRects) {
        if (b.rect) { const [x, y, w, h] = b.rect; if (t.x >= x && t.x <= x + w && t.y >= y && t.y <= y + h) { id = b.id; break; } }
        else if (Math.hypot(t.x - b.x, t.y - b.y) <= b.r * 1.3) { id = b.id; break; }
      }
    }
    if (!id) continue;
    if (id === 'mute') { Audio.setMuted(!G.muted); Audio.play('ui'); continue; }
    if (id === 'sens' && G.camCfg) { G.camCfg.cycle(); Audio.play('ui'); continue; }
    if (G.state === 'title' && id === 'play') { Audio.play('select'); Game.newRun(); }
    else if (G.state === 'pause') {
      Audio.play('ui');
      if (id === 'resume') Game.resume();
      else if (id === 'restart') Game.newRun();
      else if (id === 'home') Game.toTitle();
      else if (id === 'album') { Album.open(); }
    } else if (G.state === 'dead' && G.run.deadT > 1.2) {
      Audio.play('ui');
      if (id === 'restart') Game.newRun();
      else if (id === 'home') Game.toTitle();
    } else if (G.state === 'upgrade' && id.startsWith('up') && G.realTime - G.run.upT > 0.5) {
      const i = Number(id.slice(2));
      if (G.run.choices && G.run.choices[i]) Game.chooseUpgrade(G.run.choices[i]);
    }
  }
}
