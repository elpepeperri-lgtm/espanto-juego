// Enemigos menores: Ánima, Perro del monte, Espanto y Fuego fatuo
import { G } from './state.js';
import { Audio } from './audio.js';
import { FX, drawGlow, rgba } from './fx.js';
import { TAU, rand, angTo, dist, turnToward, clamp, pick } from './util.js';
import { perceive, searchTarget } from './stealth.js';
import { afterMove } from './envweapons.js';
import { Fire } from './fire.js';
import { beginAttack, updateAttack, stunEnemy, arcHit, projectile, drawTelegraph, drawTelegraphAdd, strikePlayer } from './combat.js';

export const KINDS = {};

// moverse hacia una distancia deseada del jugador, rodeándolo
export function steer(e, dt, desired, sp, strafeK = 0.6) {
  const P = G.player;
  const d = dist(e, P), a = angTo(e, P);
  let tx = 0, ty = 0;
  if (d > desired + 18) { tx = Math.cos(a); ty = Math.sin(a); }
  else if (d < desired - 18) { tx = -Math.cos(a) * 0.8; ty = -Math.sin(a) * 0.8; }
  tx += Math.cos(a + (Math.PI / 2) * e.strafe) * strafeK; ty += Math.sin(a + (Math.PI / 2) * e.strafe) * strafeK;
  const l = Math.hypot(tx, ty) || 1;
  const k = 1 - Math.exp(-dt * 6);
  e.vx += ((tx / l) * sp - e.vx) * k; e.vy += ((ty / l) * sp - e.vy) * k;
  e.face = turnToward(e.face, a, dt * 7);
  if (Math.random() < dt * 0.4) e.strafe *= -1;
  return d;
}

export class Enemy {
  constructor(kind, x, y, lv = { hp: 1, dmg: 1, wind: 1 }, opts = {}) {
    const D = KINDS[kind];
    this.kind = kind; this.D = D; this.x = x; this.y = y; this.vx = 0; this.vy = 0;
    this.r = D.r; this.maxHp = this.hp = Math.round(D.hp * lv.hp); this.speed = D.speed; this.mass = D.mass || 1;
    this.dmgMul = lv.dmg; this.windMul = lv.wind * (D.windMul || 1) * (opts.slow ? 1.5 : 1);
    this.score = D.score || 100; this.face = rand(TAU);
    this.state = 'spawn'; this.spawnT = opts.spawnT ?? 0.9; this.spawnMax = this.spawnT; this.t = 0; this.atk = null;
    this.cd = rand(0.8, 1.6) + (opts.slow ? 0.8 : 0); this.cdMin = D.cd[0]; this.cdMax = D.cd[1];
    this.hitFlash = 0; this.ghost = !!D.ghost; this.ghostCol = D.ghostCol; this.fly = !!D.fly;
    this.anim = rand(10); this.dead = false; this.deathT = 0; this.strafe = Math.random() < 0.5 ? 1 : -1;
    this.boss = false; this.armor = false; this.opts = opts;
    D.init && D.init(this);
  }
  onParried() { stunEnemy(this, this.D.parryStun ?? 1.5); }
  onHurt() {
    if (this.boss) return;
    if (this.state === 'attack' && this.atk && (this.atk.phase !== 'wind' || this.D.armorWind)) return;
    this.atk = null; this.state = 'hurt'; this.t = 0;
  }
  update(dt) {
    if (this.dead) { this.deathT += dt; return; }
    if (this.hitFlash > 0) this.hitFlash -= dt;
    this.anim += dt;
    if (this.spawnT > 0) {
      this.spawnT -= dt;
      if (Math.random() < 0.5) FX.p({ type: this.ghost ? 'ecto' : 'dust', col: this.ghostCol || 'pale', x: this.x + rand(-14, 14), y: this.y + rand(-14, 14), vx: rand(-10, 10), vy: rand(-30, -5), life: 0.6, size: this.ghost ? 2.5 : 5, grow: 6, drag: 1 });
      if (this.spawnT <= 0) this.state = 'chase';
      return;
    }
    let fr = 5;
    if (this.state === 'attack') { updateAttack(this, dt); fr = this.atk && this.atk.phase === 'act' ? (this.D.actFriction ?? 3) : 8; }
    else if (this.state === 'stun') { this.t += dt; fr = 6; if (this.t >= this.stunT) { this.state = 'chase'; this.cd = rand(0.3, 0.8); } }
    else if (this.state === 'hurt') { this.t += dt; fr = 7; if (this.t > 0.3) { this.state = 'chase'; this.cd = Math.max(this.cd, 0.35); } }
    else {
      this.cd -= dt;
      perceive(this, dt);
      if (this.seen || !G.player) this.D.ai(this, dt);
      else {
        // te perdió en lo oscuro: va al último sitio donde te vio y busca (no ataca a ciegas)
        const real = G.player;
        G.player = searchTarget(this, dt);
        this.cd = Math.max(this.cd, 0.35);
        try { this.D.ai(this, dt); } finally { G.player = real; }
      }
      fr = 0;
    }
    if (fr) { const f = Math.exp(-fr * dt); this.vx *= f; this.vy *= f; }
    this.x += this.vx * dt; this.y += this.vy * dt;
    const bx = this.x, by = this.y;
    G.world.collide(this, this.fly);
    if (this.flungT > 0) afterMove(this, bx, by, dt);
  }
  alpha() { return this.spawnT > 0 ? 1 - this.spawnT / this.spawnMax : this.dead ? Math.max(0, 1 - this.deathT / 0.5) : 1; }
  drawShadow(c) {
    if (this.fly) return;
    c.globalAlpha = this.alpha() * 0.45;
    c.fillStyle = '#000';
    c.beginPath(); c.ellipse(this.x + 3, this.y + 5, this.r * 1.15, this.r * 0.8, 0, 0, TAU); c.fill();
    c.globalAlpha = 1;
  }
  drawGround(c) { drawTelegraph(c, this); }
  draw(c) {
    const a = this.alpha();
    if (a <= 0) return;
    c.globalAlpha = a;
    this.D.draw(this, c, this.hitFlash > 0);
    c.globalAlpha = 1;
  }
  drawAdd(c) {
    const a = this.alpha();
    if (a <= 0) return;
    drawTelegraphAdd(c, this);
    this.D.drawAdd && this.D.drawAdd(this, c, a);
    if (this.state === 'stun') {
      for (let i = 0; i < 3; i++) {
        const an = this.anim * 4 + (i * TAU) / 3;
        drawGlow(c, this.x + Math.cos(an) * this.r, this.y - this.r * 0.4 + Math.sin(an) * this.r * 0.4, 6, 'gold', 0.9);
      }
    }
  }
  lights(out) { if (this.D.light && !this.dead) out.push({ x: this.x, y: this.y, r: this.D.light, a: 0.32 * this.alpha() }); }
}

// ojos que brillan en la oscuridad
export function eyes(c, e, col, sep = 4, fw = 0.7, size = 3, a = 1) {
  const fx = e.x + Math.cos(e.face) * e.r * fw, fy = e.y + Math.sin(e.face) * e.r * fw;
  const px = -Math.sin(e.face) * sep, py = Math.cos(e.face) * sep;
  drawGlow(c, fx + px, fy + py, size * 4, col, 0.75 * a);
  drawGlow(c, fx - px, fy - py, size * 4, col, 0.75 * a);
  drawGlow(c, fx + px, fy + py, size, 'white', a);
  drawGlow(c, fx - px, fy - py, size, 'white', a);
}

// ================= ÁNIMA =================
const LUNGE = {
  color: 'white', wind: 0.95, act: 0.34, rec: 0.65, dmg: 12, kb: 230, track: 5,
  shape: { type: 'line', len: 130, w: 30 },
  act_(e, a) { e.vx = Math.cos(a.ang) * 430; e.vy = Math.sin(a.ang) * 430; Audio.at('dodge', e); },
  actUp(e, a, dt) { if (Math.random() < 0.8) FX.p({ type: 'ecto', col: 'cyan', x: e.x, y: e.y, life: 0.4, size: 3, drag: 2 }); },
  hits: (e, a, P) => Math.hypot(P.x - e.x, P.y - e.y) < e.r + P.r + 6,
};
KINDS.anima = {
  r: 13, hp: 34, speed: 58, ghost: true, ghostCol: 'cyan', fly: true, score: 100, cd: [1.4, 2.4], light: 70, parryStun: 1.6,
  actFriction: 2.5,
  ai(e, dt) {
    const d = steer(e, dt, 95, e.speed, 0.45);
    if (e.cd <= 0 && d < 160) beginAttack(e, LUNGE);
  },
  draw(e, c, fl) {
    const bob = Math.sin(e.anim * 3) * 2;
    c.save(); c.translate(e.x, e.y + bob); c.rotate(e.face);
    // estela de velo
    for (let i = 3; i >= 1; i--) {
      c.fillStyle = fl ? 'rgba(255,255,255,0.5)' : `rgba(150,210,255,${0.06 * i})`;
      c.beginPath(); c.ellipse(-i * 7, Math.sin(e.anim * 4 + i) * 3, e.r * (1.2 - i * 0.12), e.r * (0.9 - i * 0.1), 0, 0, TAU); c.fill();
    }
    c.fillStyle = fl ? '#fff' : 'rgba(185,225,255,0.35)';
    c.beginPath(); c.ellipse(0, 0, e.r * 1.05, e.r * 0.85, 0, 0, TAU); c.fill();
    // brazos extendidos
    c.strokeStyle = fl ? '#fff' : 'rgba(185,225,255,0.4)'; c.lineWidth = 3; c.lineCap = 'round';
    const reach = e.atk && e.atk.phase !== 'rec' ? 12 : 6;
    c.beginPath(); c.moveTo(2, -8); c.lineTo(e.r + reach, -6); c.moveTo(2, 8); c.lineTo(e.r + reach, 6); c.stroke();
    c.restore();
  },
  drawAdd(e, c, a) {
    const bob = Math.sin(e.anim * 3) * 2;
    drawGlow(c, e.x, e.y + bob, e.r * 3, 'cyan', 0.28 * a);
    const sv = { x: e.x, y: e.y + bob, face: e.face, r: e.r };
    eyes(c, sv, 'cyan', 4, 0.45, 2.5, a);
  },
};

// ================= PERRO DEL MONTE =================
const BITE = {
  color: 'white', wind: 0.5, act: 0.16, rec: 0.45, dmg: 9, kb: 160, track: 8,
  shape: { type: 'arc', range: 36, arc: 1.4 },
  act_(e, a) { e.vx = Math.cos(a.ang) * 230; e.vy = Math.sin(a.ang) * 230; Audio.at('growl', e); },
  hits: (e, a, P) => arcHit(e, a, P, e.r + 30, 1.6),
};
const POUNCE = {
  color: 'red', wind: 0.62, act: 0.36, rec: 0.75, dmg: 16, kb: 260, track: 6,
  shape: { type: 'line', len: 180, w: 34 },
  act_(e, a) { e.vx = Math.cos(a.ang) * 540; e.vy = Math.sin(a.ang) * 540; Audio.at('growl', e); },
  hits: (e, a, P) => Math.hypot(P.x - e.x, P.y - e.y) < e.r + P.r + 4,
};
KINDS.perro = {
  r: 12, hp: 24, speed: 150, mass: 0.8, score: 80, cd: [0.9, 1.7], actFriction: 2.2,
  ai(e, dt) {
    const d = steer(e, dt, e.cd > 0.3 ? 125 : 50, e.speed, 0.9);
    if (e.cd <= 0) {
      if (d < 70) beginAttack(e, BITE);
      else if (d < 210 && Math.random() < 0.5) beginAttack(e, POUNCE);
    }
  },
  draw(e, c, fl) {
    const run = Math.hypot(e.vx, e.vy) > 30;
    const lg = Math.sin(e.anim * 18) * (run ? 5 : 0.5);
    c.save(); c.translate(e.x, e.y); c.rotate(e.face);
    c.fillStyle = fl ? '#fff' : '#120d0a';
    // patas
    c.fillRect(6 + lg, -8, 4, 3); c.fillRect(6 - lg, 5, 4, 3); c.fillRect(-9 - lg, -8, 4, 3); c.fillRect(-9 + lg, 5, 4, 3);
    // cuerpo
    c.beginPath(); c.ellipse(0, 0, 15, 7.5, 0, 0, TAU); c.fill();
    // cabeza y hocico
    c.beginPath(); c.ellipse(14, 0, 7, 5.5, 0, 0, TAU); c.fill();
    c.beginPath(); c.ellipse(20, 0, 4.5, 3, 0, 0, TAU); c.fill();
    // orejas
    c.beginPath(); c.moveTo(11, -4); c.lineTo(9, -10); c.lineTo(15, -5); c.closePath(); c.moveTo(11, 4); c.lineTo(9, 10); c.lineTo(15, 5); c.closePath(); c.fill();
    // cola
    c.strokeStyle = fl ? '#fff' : '#120d0a'; c.lineWidth = 3; c.lineCap = 'round';
    c.beginPath(); c.moveTo(-14, 0); c.quadraticCurveTo(-20, Math.sin(e.anim * 9) * 6, -25, Math.sin(e.anim * 9 + 1) * 4); c.stroke();
    // pelo erizado en el lomo
    if (!fl) { c.strokeStyle = '#2a1f17'; c.lineWidth = 1; c.beginPath(); for (let i = -10; i < 10; i += 3) { c.moveTo(i, 0); c.lineTo(i - 2, -3); } c.stroke(); }
    c.restore();
  },
  drawAdd(e, c, a) { eyes(c, { x: e.x, y: e.y, face: e.face, r: e.r }, 'red', 2.6, 1.45, 1.8, a); },
};

// ================= ESPANTO =================
const GARRA = {
  color: 'white', wind: 0.62, act: 0.16, rec: 0.55, dmg: 13, kb: 220, track: 6,
  shape: { type: 'arc', range: 50, arc: 2.0 },
  act_(e, a) { e.vx = Math.cos(a.ang) * 160; e.vy = Math.sin(a.ang) * 160; Audio.at('swing', e, { heavy: true }); FX.slash(e.x, e.y, a.ang, 2.0, e.r + 46, 1, 'red', 0.2); },
  hits: (e, a, P) => arcHit(e, a, P, e.r + 50, 2.1),
};
const ALARIDO = {
  color: 'gold', wind: 1.0, act: 0.3, rec: 0.85, dmg: 8, kb: 260, stunP: 0.7, track: 4, steal: 'alarido',
  shape: { type: 'arc', range: 150, arc: 1.3 },
  act_(e, a) { Audio.at('scream', e); FX.shake(0.2); for (let i = 0; i < 3; i++) FX.ring(e.x, e.y, e.r, 170, 0.4 + i * 0.1, 'gold', 3); },
  hits: (e, a, P) => arcHit(e, a, P, e.r + 150, 1.4),
};
KINDS.espanto = {
  r: 16, hp: 62, speed: 64, mass: 1.5, score: 220, cd: [1.2, 2.1], light: 0,
  init(e) { e.firstGold = true; },
  ai(e, dt) {
    const d = steer(e, dt, 75, e.speed, 0.35);
    if (e.cd <= 0) {
      if (e.firstGold && d < 175) { e.firstGold = false; beginAttack(e, ALARIDO); }
      else if (d < 85 && Math.random() < 0.65) beginAttack(e, GARRA);
      else if (d < 170) beginAttack(e, ALARIDO);
    }
  },
  draw(e, c, fl) {
    c.save(); c.translate(e.x, e.y); c.rotate(e.face);
    // manto raído
    c.fillStyle = fl ? '#fff' : '#0b0a0e';
    c.beginPath();
    for (let i = 0; i <= 18; i++) {
      const a = (i / 18) * TAU, rr = e.r * (1.05 + (i % 2 ? 0.25 : 0) + Math.sin(e.anim * 5 + i) * 0.06);
      c.lineTo(Math.cos(a) * rr - 2, Math.sin(a) * rr);
    }
    c.closePath(); c.fill();
    // brazos largos con garras
    const reach = e.atk && e.atk.phase === 'act' ? 14 : e.atk ? 2 : 6;
    c.strokeStyle = fl ? '#fff' : '#17141b'; c.lineWidth = 4; c.lineCap = 'round';
    c.beginPath(); c.moveTo(0, -e.r * 0.8); c.lineTo(e.r + reach, -e.r * 0.9); c.moveTo(0, e.r * 0.8); c.lineTo(e.r + reach, e.r * 0.9); c.stroke();
    c.strokeStyle = fl ? '#fff' : '#3a3540'; c.lineWidth = 1.5;
    for (const s of [-1, 1]) for (let k = -1; k <= 1; k++) { c.beginPath(); c.moveTo(e.r + reach, s * e.r * 0.9); c.lineTo(e.r + reach + 6, s * e.r * 0.9 + k * 3); c.stroke(); }
    // capucha
    c.fillStyle = fl ? '#fff' : '#16131a';
    c.beginPath(); c.arc(2, 0, e.r * 0.62, 0, TAU); c.fill();
    c.restore();
  },
  drawAdd(e, c, a) { eyes(c, { x: e.x, y: e.y, face: e.face, r: e.r }, 'gold', 4, 0.35, 2.4, a); },
};

// ================= FUEGO FATUO =================
const BOLA = {
  color: 'white', wind: 0.75, act: 0.1, rec: 0.6, dmg: 10, kb: 160, track: 6,
  shape: { type: 'line', len: 220, w: 12 },
  act_(e, a) {
    Audio.at('fire', e);
    projectile({ x: e.x + Math.cos(a.ang) * 14, y: e.y + Math.sin(a.ang) * 14, vx: Math.cos(a.ang) * 240, vy: Math.sin(a.ang) * 240, r: 7, dmg: 10 * e.dmgMul, owner: e, trail: 'orange', color: 'white' });
  },
};
KINDS.fatuo = {
  r: 11, hp: 26, speed: 72, fly: true, ghost: true, ghostCol: 'orange', score: 120, cd: [1.6, 2.6], light: 110,
  ai(e, dt) {
    const d = steer(e, dt, 230, e.speed, 0.8);
    if (e.cd <= 0 && d < 340) beginAttack(e, BOLA);
  },
  draw(e, c, fl) {
    if (fl) { c.fillStyle = '#fff'; c.beginPath(); c.arc(e.x, e.y, e.r, 0, TAU); c.fill(); }
  },
  drawAdd(e, c, a) {
    const f = 1 + Math.sin(e.anim * 17) * 0.12 + Math.sin(e.anim * 7) * 0.1;
    drawGlow(c, e.x, e.y, e.r * 5 * f, 'orange', 0.5 * a);
    drawGlow(c, e.x, e.y, e.r * 2 * f, 'gold', 0.8 * a);
    drawGlow(c, e.x, e.y, e.r * 0.9, 'white', a);
    if (Math.random() < 0.4) FX.p({ type: 'ember', col: 'orange', x: e.x + rand(-5, 5), y: e.y + rand(-5, 5), vx: rand(-20, 20), vy: rand(-40, -10), life: 0.5, size: 1.5, drag: 1 });
  },
};

// ================= MURCIÉLAGO (cueva) =================
const MORDISCO = {
  color: 'white', wind: 0.38, act: 0.2, rec: 0.4, dmg: 6, kb: 90, track: 9,
  shape: { type: 'line', len: 90, w: 18 },
  act_(e, a) { e.vx = Math.cos(a.ang) * 380; e.vy = Math.sin(a.ang) * 380; Audio.at('dodge', e); },
  hits: (e, a, P) => Math.hypot(P.x - e.x, P.y - e.y) < e.r + P.r + 4,
};
KINDS.murcielago = {
  r: 8, hp: 12, speed: 170, fly: true, mass: 0.4, score: 40, cd: [0.7, 1.4], actFriction: 2.5, parryStun: 1.2,
  init(e) { e.wob = Math.random() * 6; },
  ai(e, dt) {
    e.wob += dt * 6;
    const d = steer(e, dt, e.cd > 0.3 ? 70 + Math.sin(e.wob) * 30 : 30, e.speed, 1.1);
    if (e.cd <= 0 && d < 110) beginAttack(e, MORDISCO);
  },
  draw() {},
  drawAdd(e, c, a) { eyes(c, { x: e.x, y: e.y, face: e.face, r: e.r }, 'red', 2, 0.6, 1.2, a); },
};

// ================= LA CANDILEJA (mito secreto) =================
const EMBESTIDA_FUEGO = {
  color: 'white', wind: 0.75, act: 0.5, rec: 0.95, dmg: 16, kb: 300, track: 4,
  shape: { type: 'line', len: 270, w: 42 },
  act_(e, a) { e.vx = Math.cos(a.ang) * 560; e.vy = Math.sin(a.ang) * 560; Audio.at('ignite', e); },
  actUp(e) { if (Math.random() < 0.5) Fire.igniteAt(e.x, e.y, 0, false); FX.p({ type: 'ember', col: 'orange', x: e.x + rand(-10, 10), y: e.y + rand(-10, 10), vx: rand(-30, 30), vy: rand(-60, -10), life: 0.6, size: 2.5, drag: 1 }); },
  hits: (e, a, P) => Math.hypot(P.x - e.x, P.y - e.y) < e.r + P.r + 8,
};
KINDS.candileja = {
  r: 18, hp: 280, speed: 118, fly: true, mass: 2.2, score: 900, cd: [1.3, 2.1], actFriction: 1.4, parryStun: 2.4, light: 160,
  init(e) { e.secret = true; e.contactT = 0; },
  ai(e, dt) {
    const P = G.player;
    const d = steer(e, dt, 30, e.speed, 0.3);
    e.contactT -= dt;
    if (!P.decoy && d < e.r + P.r + 4 && e.contactT <= 0) { e.contactT = 0.9; strikePlayer(e, { dmg: 7, color: 'red', kb: 180 }); P.burning = 1; }
    if (Math.random() < dt * 2.5) Fire.igniteAt(e.x, e.y, 0, false);
    if (e.cd <= 0 && d < 320) beginAttack(e, EMBESTIDA_FUEGO);
  },
  draw() {},
  drawAdd(e, c, a) { drawGlow(c, e.x, e.y, e.r * 4, 'orange', 0.35 * a); },
};

export function spawnEnemy(kind, x, y, lv, opts) {
  const e = new Enemy(kind, x, y, lv, opts);
  G.enemies.push(e);
  Audio.at('spawn', x);
  return e;
}
