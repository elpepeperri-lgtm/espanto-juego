// Jefes: La Patasola, El Mohán y La Madremonte
import { G } from './state.js';
import { Audio } from './audio.js';
import { FX, drawGlow, rgba } from './fx.js';
import { TAU, rand, angTo, dist, turnToward, clamp, pick, distSeg, lerp } from './util.js';
import { Enemy, KINDS, steer, eyes, spawnEnemy } from './enemies.js';
import { beginAttack, stunEnemy, arcHit, circleHit, projectile, addHazard, strikePlayer, rootSpike, drawSpiral } from './combat.js';

class Boss extends Enemy {
  constructor(kind, x, y, lv) {
    super(kind, x, y, lv, { spawnT: 0.01 });
    const D = this.D;
    this.boss = true; this.armor = true;
    this.maxPoise = this.poise = D.poise;
    this.phase = 0; this.phases = D.phases; this.icon = D.icon;
    this.introT = 3; this.score = 0; this.cd = 1.2; this.hidden = false; this.untouchable = false;
    this.baseWind = this.windMul;
  }
  onParried() {
    this.poise -= this.maxPoise * 0.36;
    if (this.poise <= 0) { this.poise = this.maxPoise; this.stagger(); }
    else { stunEnemy(this, 0.55); }
  }
  stagger() {
    stunEnemy(this, 2.1);
    this.hidden = false; this.untouchable = false;
    FX.ring(this.x, this.y, this.r, this.r + 80, 0.6, 'gold', 6);
    Audio.at('crit', this); FX.shake(0.4);
    this.D.onStagger && this.D.onStagger(this);
  }
  update(dt) {
    if (this.dead) { this.deathT += dt; return; }
    // la mueve el inicio de cine (no ataca ni recibe golpes)
    if (this.scripted) { this.anim += dt; return; }
    if (this.introT > 0) {
      this.introT -= dt; this.anim += dt;
      if (this.D.intro) this.D.intro(this, dt);
      return;
    }
    const k = this.hp / this.maxHp;
    if (this.phase < this.phases.length && k < this.phases[this.phase]) {
      this.phase++;
      this.D.onPhase && this.D.onPhase(this, this.phase);
    }
    if (this.D.tick) this.D.tick(this, dt);
    super.update(dt);
  }
  lights(out) { this.D.lights && this.D.lights(this, out); }
}
function bossFactory(kind) { return { create: (x, y, lv) => new Boss(kind, x, y, lv) }; }
const P_ = () => G.player;

// ======================= LA PATASOLA =======================
function hop(e, dt, tx, ty, sp) {
  e.hopT -= dt;
  if (e.hopT <= 0) {
    e.hopT = e.hopDur;
    const a = Math.atan2(ty - e.y, tx - e.x), d = Math.min(Math.hypot(tx - e.x, ty - e.y), sp * e.hopDur * 1.6);
    e.vx = (Math.cos(a) * d) / e.hopDur; e.vy = (Math.sin(a) * d) / e.hopDur;
    e.landed = false;
  }
  const q = 1 - e.hopT / e.hopDur;
  e.h = Math.sin(q * Math.PI) * 12;
  if (q > 0.92 && !e.landed) {
    e.landed = true;
    const pd = dist(e, P_());
    Audio.at('thump', e, { g: clamp(0.9 - pd / 700, 0.12, 0.9) });
    FX.burst(e.x, e.y + 4, e.hidden ? 5 : 3, { type: 'dust', smin: 10, smax: 50, lmin: 0.4, lmax: 0.8, zmin: 3, zmax: 6, grow: 10, drag: 3 });
    if (e.hidden) FX.decal(e.x, e.y + 3, 4, 'rgba(10,8,5,0.6)', 4);
  }
}
const PS = {};
PS.zarpazo2 = {
  color: 'white', wind: 0.36, act: 0.14, rec: 0.55, dmg: 13, kb: 230, track: 9,
  shape: { type: 'arc', range: 54, arc: 2.0 },
  act_(e, a) { e.vx = Math.cos(a.ang) * 260; e.vy = Math.sin(a.ang) * 260; Audio.at('swing', e, { heavy: true }); FX.slash(e.x, e.y, a.ang, 2.0, e.r + 50, -1, 'red', 0.2); },
  hits: (e, a, P) => arcHit(e, a, P, e.r + 54, 2.1),
  next: (e) => (e.phase >= 2 && Math.random() < 0.5 ? PS.salto : null),
};
PS.zarpazo = { ...PS.zarpazo2, wind: 0.55, rec: 0.12, act_(e, a) { e.vx = Math.cos(a.ang) * 260; e.vy = Math.sin(a.ang) * 260; Audio.at('swing', e, { heavy: true }); FX.slash(e.x, e.y, a.ang, 2.0, e.r + 50, 1, 'red', 0.2); }, next: () => PS.zarpazo2 };
PS.salto = {
  color: 'gold', wind: 0.75, act: 0.62, rec: 0.6, dmg: 24, kb: 320, track: 10, contact: 0.5, ringAt: 'target', steal: 'salto',
  shape: { type: 'circle', r: 88, at: 'target' },
  start(e) { Audio.at('growl', e); },
  act_(e, a) { a.sx = e.x; a.sy = e.y; e.untouchable = true; Audio.at('dodge', e); },
  actUp(e, a, dt) {
    const k = Math.min(1, a.t / 0.5);
    e.x = a.sx + (a.tx - a.sx) * k; e.y = a.sy + (a.ty - a.sy) * k; e.vx = e.vy = 0;
    e.h = Math.sin(k * Math.PI) * 85;
    if (k >= 1 && !a.landed) {
      a.landed = true; e.h = 0; e.untouchable = false;
      Audio.at('boom', e); FX.shake(0.5);
      FX.ring(e.x, e.y, 10, 95, 0.45, 'gold', 5); FX.ring(e.x, e.y, 10, 80, 0.4, 'rgba(190,170,130,0.6)', 8, false);
      FX.burst(e.x, e.y, 24, { type: 'dust', smin: 60, smax: 200, lmin: 0.4, lmax: 0.9, zmin: 5, zmax: 10, grow: 20, drag: 3 });
    }
  },
  hits: (e, a, P) => a.landed && a.t < 0.6 && circleHit(a.tx, a.ty, 88, P),
};
PS.patada = {
  color: 'red', wind: 0.72, act: 0.38, rec: 0.6, dmg: 20, kb: 330,
  shape: { type: 'circle', r: 98, at: 'self' },
  act_(e) { Audio.at('swing', e, { heavy: true }); FX.slash(e.x, e.y, 0, TAU * 0.98, 96, 1, 'red', 0.35, 1.6); e.spin = 1; },
  hits: (e, a, P) => circleHit(e.x, e.y, 98, P),
};
PS.emboscada = {
  color: 'white', wind: 0.6, act: 0.4, rec: 0.75, dmg: 16, kb: 280, track: 10,
  shape: { type: 'line', len: 300, w: 34 },
  start(e) { e.hidden = false; e.untouchable = false; G.world.fogTarget = e.phase >= 2 ? 1.8 : 2.2; Audio.at('scream', e); },
  act_(e, a) { e.vx = Math.cos(a.ang) * 600; e.vy = Math.sin(a.ang) * 600; },
  hits: (e, a, P) => Math.hypot(P.x - e.x, P.y - e.y) < e.r + P.r + 8,
};
KINDS.patasola = {
  r: 18, hp: 760, speed: 130, mass: 3, poise: 130, cd: [0.5, 1.1], phases: [0.6, 0.3], icon: 'leap', actFriction: 2.5,
  init(e) { e.hopT = 0; e.hopDur = 0.34; e.h = 0; e.hideT = 0; e.mode = 'duel'; e.modeT = 0; },
  intro(e, dt) {
    if (!e.roared && e.introT < 2.2) { e.roared = true; Audio.at('scream', e); FX.shake(0.4); }
    hop(e, dt, e.x + Math.cos(e.anim) * 40, e.y + Math.sin(e.anim) * 40, 80);
    e.x += e.vx * dt; e.y += e.vy * dt; G.world.collide(e);
    e.face = angTo(e, P_());
  },
  onPhase(e, ph) {
    Audio.at('scream', e); FX.shake(0.5);
    if (ph === 1) { e.mode = 'hide'; e.modeT = 0; startHide(e); }
    if (ph === 2) { e.windMul = e.baseWind * 0.82; e.hopDur = 0.28; e.speed = 160; G.world.fogTarget = 1.8; }
  },
  onStagger(e) { e.mode = 'duel'; e.modeT = 0; G.world.fogTarget = e.phase >= 1 ? 1.6 : 1; },
  ai(e, dt) {
    const P = P_();
    const d = dist(e, P), a = angTo(e, P);
    e.modeT += dt;
    if (e.hidden) {
      // rodea al jugador oculta en la niebla; se oyen sus saltos
      const orb = 260, ang = a + Math.PI + e.strafe * 0.9;
      hop(e, dt, P.x + Math.cos(ang) * orb, P.y + Math.sin(ang) * orb, e.speed * 1.2);
      e.face = turnToward(e.face, a, dt * 5);
      e.hideT -= dt;
      if (e.hideT <= 0) {
        if (e.phase >= 2 && Math.random() < 0.4) { e.hidden = false; e.untouchable = false; beginAttack(e, PS.salto); }
        else beginAttack(e, PS.emboscada);
        e.mode = 'duel'; e.modeT = 0;
      }
      return;
    }
    if (e.phase >= 1 && e.mode === 'duel' && e.modeT > (e.phase >= 2 ? 3.5 : 4.5) && e.cd <= 0) { startHide(e); return; }
    // duelo: saltitos alrededor
    const want = e.cd > 0.2 ? 115 : 60;
    const side = a + Math.PI + e.strafe * 0.7;
    hop(e, dt, P.x + Math.cos(side) * want, P.y + Math.sin(side) * want, e.speed);
    e.face = turnToward(e.face, a, dt * 8);
    if (Math.random() < dt * 0.3) e.strafe *= -1;
    if (e.cd <= 0) {
      const r = Math.random();
      if (d < 100) beginAttack(e, r < 0.55 ? PS.zarpazo : r < 0.8 ? PS.patada : PS.salto);
      else if (d < 330 && r < 0.6) beginAttack(e, PS.salto);
    }
  },
  draw(e, c, fl) {
    const h = e.h || 0;
    c.save();
    c.translate(e.x, e.y - h);
    const sc = 1 + h / 140;
    c.scale(sc, sc);
    if (e.hidden) c.globalAlpha *= 0.05;
    c.rotate(e.face + (e.spin ? (e.atk && e.atk.phase === 'act' ? e.atk.t * 30 : 0) : 0));
    if (e.atk == null) e.spin = 0;
    const r = e.r;
    // cabellera larga que flota detrás
    c.strokeStyle = fl ? '#fff' : '#030304'; c.lineCap = 'round';
    for (let i = 0; i < 14; i++) {
      const off = (i - 6.5) * 2.3, w = Math.sin(e.anim * 5 + i) * 6;
      c.lineWidth = 3.2;
      c.beginPath(); c.moveTo(-2, off * 0.6); c.quadraticCurveTo(-r * 1.4, off + w, -r * 2.6 - (i % 3) * 5, off * 1.6 + w * 1.5); c.stroke();
    }
    if (!fl) {
      c.strokeStyle = 'rgba(80,95,130,0.25)'; c.lineWidth = 1;
      for (let i = 0; i < 6; i++) { const off = (i - 2.5) * 4; c.beginPath(); c.moveTo(-4, off * 0.5); c.quadraticCurveTo(-r * 1.3, off + Math.sin(e.anim * 5 + i) * 6, -r * 2.3, off * 1.5); c.stroke(); }
    }
    // la única pierna (atrás, recogida o estirada)
    const legOut = e.h > 2 ? 0.4 : 1;
    c.fillStyle = fl ? '#fff' : '#2b1f18';
    c.beginPath(); c.ellipse(-r * 0.6 * legOut, r * 0.15, r * 0.55, r * 0.22, 0.2, 0, TAU); c.fill();
    c.fillStyle = fl ? '#fff' : '#120c09';
    c.beginPath(); c.ellipse(-r * 1.05 * legOut, r * 0.25, r * 0.22, r * 0.16, 0, 0, TAU); c.fill();
    // cuerpo con harapos de hojas
    c.fillStyle = fl ? '#fff' : '#1f2a18';
    c.beginPath();
    for (let i = 0; i <= 14; i++) { const an = (i / 14) * TAU, rr = r * (0.82 + (i % 2) * 0.2); c.lineTo(Math.cos(an) * rr * 0.9, Math.sin(an) * rr * 0.75); }
    c.closePath(); c.fill();
    // brazos larguísimos con garras
    const reach = e.atk && e.atk.phase === 'act' ? 16 : e.atk ? -2 : 6;
    c.strokeStyle = fl ? '#fff' : '#2b1f18'; c.lineWidth = 3.5;
    c.beginPath(); c.moveTo(0, -r * 0.6); c.quadraticCurveTo(r * 0.8, -r * 1.1, r + reach, -r * 0.75); c.moveTo(0, r * 0.6); c.quadraticCurveTo(r * 0.8, r * 1.1, r + reach, r * 0.75); c.stroke();
    c.strokeStyle = fl ? '#fff' : '#cfc7b0'; c.lineWidth = 1.2;
    for (const s of [-1, 1]) for (let k = -1; k <= 1; k++) { c.beginPath(); c.moveTo(r + reach, s * r * 0.75); c.lineTo(r + reach + 8, s * r * 0.75 + k * 3.5); c.stroke(); }
    // cabeza
    c.fillStyle = fl ? '#fff' : '#0a0806';
    c.beginPath(); c.arc(r * 0.25, 0, r * 0.5, 0, TAU); c.fill();
    c.restore();
  },
  drawShadowCustom: true,
  drawAdd(e, c, a) {
    const P = P_();
    const visible = !e.hidden || dist(e, P) < 120;
    const ea = e.hidden ? (0.35 + 0.35 * Math.sin(e.anim * 2.3)) * (dist(e, P) < 320 ? 1 : 0.4) : 1;
    if (e.hidden && !visible && Math.sin(e.anim * 1.7) < -0.3) return; // parpadea
    eyes(c, { x: e.x, y: e.y - (e.h || 0), face: e.face, r: e.r }, e.phase >= 2 ? 'red' : 'orange', 4.5, 0.55, 2.6, ea * a);
  },
  lights(e, out) { if (!e.hidden) out.push({ x: e.x, y: e.y, r: 60, a: 0.25 }); },
};
function startHide(e) {
  e.hidden = true; e.untouchable = true; e.atk = null; e.state = 'chase';
  e.hideT = e.phase >= 2 ? rand(1.8, 2.8) : rand(2.6, 3.8);
  G.world.fogTarget = e.phase >= 2 ? 2.6 : 3.0;
  Audio.at('scream', e, {});
  FX.burst(e.x, e.y, 20, { type: 'leaf', smin: 40, smax: 160, lmin: 0.5, lmax: 1, zmin: 2, zmax: 3.5, drag: 2 });
}
// sombra propia (con altura del salto)
const _ps = Enemy.prototype.drawShadow;
Enemy.prototype.drawShadow = function (c) {
  if (this.kind === 'patasola' || this.kind === 'mohan' || this.kind === 'madremonte' || this.kind === 'caiman') {
    if (this.hidden && this.kind !== 'patasola') return;
    const h = this.h || 0, a = this.alpha() * (this.hidden ? 0.25 : 0.5);
    c.globalAlpha = a; c.fillStyle = '#000';
    c.beginPath(); c.ellipse(this.x + 4 + h * 0.2, this.y + 6, this.r * 1.2 * (1 - h / 220), this.r * 0.85 * (1 - h / 220), 0, 0, TAU); c.fill();
    c.globalAlpha = 1;
    return;
  }
  _ps.call(this, c);
};

// ======================= EL MOHÁN =======================
const MO = {};
MO.lanza = {
  color: 'white', wind: 0.7, act: 0.1, rec: 0.65, dmg: 10, kb: 180, track: 6,
  shape: { type: 'line', len: 260, w: 16 },
  act_(e, a) {
    Audio.at('splash', e);
    const n = e.phase >= 1 ? 5 : 3;
    for (let i = 0; i < n; i++) {
      const an = a.ang + (i - (n - 1) / 2) * 0.24;
      projectile({ x: e.x + Math.cos(an) * 26, y: e.y + Math.sin(an) * 26, vx: Math.cos(an) * 270, vy: Math.sin(an) * 270, r: 8, dmg: 10 * e.dmgMul, owner: e, trail: 'blue', color: 'white' });
    }
  },
};
MO.remolino = {
  color: 'gold', wind: 0.95, act: 0.12, rec: 0.7, dmg: 12, kb: 120, track: 12, ringAt: 'target', steal: 'remolino',
  shape: { type: 'circle', r: 72, at: 'target' },
  start(e) { Audio.at('water', e); },
  windUp(e, a, dt) { if (Math.random() < 0.5) FX.p({ type: 'water', x: a.tx + rand(-50, 50), y: a.ty + rand(-50, 50), vx: rand(-20, 20), vy: rand(-20, 20), life: 0.4, size: 1.5 }); },
  hits: (e, a, P) => a.t < 0.05 && circleHit(a.tx, a.ty, 72, P),
  act_(e, a) { a.pending = true; },
  actUp(e, a) {
    if (a.pending && a.t > 0.04) {
      a.pending = false;
      if (!a.parried) whirlHazard(a.tx, a.ty, e);
      if (e.phase >= 1 && !a.second) {
        const P = P_();
        whirlHazard(P.x + P.vx * 0.6 + rand(-40, 40), P.y + P.vy * 0.6 + rand(-40, 40), e, 0.9);
      }
    }
  },
  onRes(e, a, res) { if (res === 'parry') a.parried = true; },
};
function whirlHazard(x, y, owner, delay = 0) {
  Audio.at('whirl', x);
  addHazard({
    x, y, t: -delay, life: 2.4, tick: 0,
    update(dt) {
      this.t += dt;
      if (this.t < 0) return true;
      const P = P_();
      const d = Math.hypot(P.x - this.x, P.y - this.y);
      if (d < 150 && P.state !== 'dodge' && !P.leap) {
        const a = Math.atan2(this.y - P.y, this.x - P.x);
        P.vx += Math.cos(a) * 340 * dt; P.vy += Math.sin(a) * 340 * dt;
      }
      this.tick -= dt;
      if (this.tick <= 0 && d < 60) { this.tick = 0.45; if (P.invuln <= 0 && P.state !== 'dodge') { P.hp -= 4 * owner.dmgMul; P.hitFlash = 0.1; FX.burst(P.x, P.y, 4, { type: 'water' }); if (P.hp <= 0) { P.hp = 0; P.die(); } } }
      if (Math.random() < 0.7) FX.p({ type: 'water', x: this.x + rand(-70, 70), y: this.y + rand(-60, 60), vx: rand(-40, 40), vy: rand(-40, 40), life: 0.4, size: 2 });
      return this.t < this.life;
    },
    drawGround(c) {
      if (this.t < 0) { c.strokeStyle = 'rgba(120,190,255,0.3)'; c.lineWidth = 2; c.beginPath(); c.arc(this.x, this.y, 60, 0, TAU); c.stroke(); return; }
      drawSpiral(c, this.x, this.y, 95 * Math.min(1, this.t * 4) * (this.t > this.life - 0.4 ? (this.life - this.t) / 0.4 : 1), this.t, 'rgba(110,170,240,');
    },
    light(out) { if (this.t > 0) out.push({ x: this.x, y: this.y, r: 120, a: 0.3 }); },
  });
}
MO.ola = {
  color: 'red', wind: 0.95, act: 0.2, rec: 0.9, dmg: 18, kb: 320, track: 5,
  shape: { type: 'line', len: 340, w: 230 },
  start(e) { Audio.at('water', e); },
  act_(e, a) {
    waveHazard(e, a.ang, 0);
    if (e.phase >= 1) waveHazard(e, a.ang, 0.65);
  },
};
function waveHazard(e, ang, delay) {
  const ox = e.x, oy = e.y, dmg = 18 * e.dmgMul;
  addHazard({
    t: -delay, hit: false, ang, ox, oy, len: 260,
    pos() { const d = Math.max(0, this.t) * 330 + 30; return { x: this.ox + Math.cos(this.ang) * d, y: this.oy + Math.sin(this.ang) * d }; },
    update(dt) {
      this.t += dt;
      if (this.t < 0) return true;
      if (this.t < 0.05 && !this.snd) { this.snd = true; Audio.at('splash', this.ox); FX.shake(0.25); }
      const p = this.pos(), nx = -Math.sin(this.ang), ny = Math.cos(this.ang);
      const ax = p.x + nx * this.len / 2, ay = p.y + ny * this.len / 2, bx = p.x - nx * this.len / 2, by = p.y - ny * this.len / 2;
      const P = P_();
      if (!this.hit && distSeg(P.x, P.y, ax, ay, bx, by) < 20 + P.r) {
        const r = strikePlayer({ x: p.x, y: p.y }, { dmg, color: 'red', ang: this.ang, kb: 340 });
        if (r !== 'dodge' && r !== 'none') this.hit = true;
      }
      for (let i = 0; i < 3; i++) { const q = rand(-0.5, 0.5); FX.p({ type: 'water', x: p.x + nx * this.len * q, y: p.y + ny * this.len * q, vx: Math.cos(this.ang) * 200 + rand(-40, 40), vy: Math.sin(this.ang) * 200 + rand(-40, 40), life: 0.35, size: 2 }); }
      return this.t < 2.2;
    },
    drawGround(c) {
      if (this.t < 0) return;
      const p = this.pos();
      c.save(); c.translate(p.x, p.y); c.rotate(this.ang);
      const g = c.createLinearGradient(-30, 0, 16, 0);
      g.addColorStop(0, 'rgba(60,120,190,0)'); g.addColorStop(0.7, 'rgba(110,170,230,0.55)'); g.addColorStop(1, 'rgba(220,240,255,0.85)');
      c.fillStyle = g;
      c.beginPath(); c.moveTo(-30, -this.len / 2); c.quadraticCurveTo(22, 0, -30, this.len / 2); c.lineTo(16, this.len / 2 - 10); c.quadraticCurveTo(30, 0, 16, -this.len / 2 + 10); c.closePath(); c.fill();
      c.restore();
    },
    light(out) { if (this.t > 0) { const p = this.pos(); out.push({ x: p.x, y: p.y, r: 120, a: 0.3 }); } },
  });
}
MO.emerge = {
  color: 'white', wind: 0.6, act: 0.18, rec: 0.7, dmg: 17, kb: 300, ringAt: 'target',
  shape: { type: 'circle', r: 62, at: 'target' },
  start(e, a) { a.tx = e.diveX; a.ty = e.diveY; },
  act_(e, a) { e.x = a.tx; e.y = a.ty; e.hidden = false; e.untouchable = false; Audio.at('splash', e); FX.shake(0.35); FX.burst(e.x, e.y, 30, { type: 'water', smin: 80, smax: 260, lmin: 0.3, lmax: 0.7, zmin: 2, zmax: 4 }); FX.ring(e.x, e.y, 10, 80, 0.4, 'blue', 5); },
  hits: (e, a, P) => a.t < 0.1 && circleHit(a.tx, a.ty, 62, P),
};
KINDS.mohan = {
  r: 26, hp: 950, speed: 80, mass: 5, poise: 170, cd: [0.8, 1.5], phases: [0.5], icon: 'wave', light: 0,
  init(e) { e.diveT = 0; e.lastDive = 0; },
  intro(e, dt) {
    if (!e.roared && e.introT < 2.3) { e.roared = true; Audio.at('roar', e, { f: 65 }); FX.shake(0.5); FX.burst(e.x, e.y, 30, { type: 'water', smin: 80, smax: 240 }); }
    e.face = angTo(e, P_());
  },
  onPhase(e) { Audio.at('roar', e, { f: 60 }); FX.shake(0.5); G.world.rainAmt = 1.4; Audio.setRain(1.4); e.windMul = e.baseWind * 0.88; },
  tick(e, dt) {
    if (G.world.inWater(e.x, e.y, 0) && Math.random() < dt * 6 && !e.hidden) FX.ring(e.x + rand(-20, 20), e.y + rand(-20, 20), 4, 30, 0.8, 'rgba(150,200,240,0.35)', 1.5, false);
  },
  ai(e, dt) {
    const P = P_();
    if (e.hidden) {
      // nada bajo el agua hacia el jugador: solo se ven burbujas
      e.vx = e.vy = 0;
      const a = Math.atan2(P.y - e.diveY, P.x - e.diveX);
      e.diveX += Math.cos(a) * 170 * dt; e.diveY += Math.sin(a) * 170 * dt;
      e.x = e.diveX; e.y = e.diveY;
      e.diveT -= dt;
      if (Math.random() < dt * 14) FX.ring(e.diveX + rand(-10, 10), e.diveY + rand(-10, 10), 2, rand(8, 16), 0.6, 'rgba(170,215,255,0.6)', 1.5, false);
      if (Math.random() < dt * 3) Audio.at('step', e.diveX);
      if (e.diveT <= 0 || Math.hypot(P.x - e.diveX, P.y - e.diveY) < 30) { e.diveX = P.x; e.diveY = P.y; beginAttack(e, MO.emerge); }
      return;
    }
    const d = steer(e, dt, 170, e.speed * (G.world.inWater(e.x, e.y, 0) ? 1.5 : 1), 0.5);
    e.lastDive += dt;
    if (e.cd <= 0) {
      const r = Math.random();
      if (e.lastDive > 7 && r < 0.3) {
        e.lastDive = 0; e.hidden = true; e.untouchable = true; e.diveX = e.x; e.diveY = e.y; e.diveT = 1.8;
        Audio.at('splash', e); FX.burst(e.x, e.y, 26, { type: 'water', smin: 60, smax: 200 });
        return;
      }
      if (r < 0.38) beginAttack(e, MO.lanza);
      else if (r < 0.72) beginAttack(e, MO.remolino);
      else beginAttack(e, MO.ola);
    }
  },
  draw(e, c, fl) {
    if (e.hidden) return;
    c.save(); c.translate(e.x, e.y); c.rotate(e.face);
    const r = e.r;
    const inW = G.world.inWater(e.x, e.y, 0);
    if (inW) { c.fillStyle = 'rgba(140,190,230,0.15)'; c.beginPath(); c.ellipse(0, 0, r * 1.6, r * 1.4, 0, 0, TAU); c.fill(); }
    // melena enorme
    c.strokeStyle = fl ? '#fff' : '#1b231e'; c.lineCap = 'round'; c.lineWidth = 4;
    for (let i = 0; i < 22; i++) {
      const an = Math.PI * 0.55 + (i / 21) * Math.PI * 0.9, w = Math.sin(e.anim * 2 + i) * 4;
      c.beginPath(); c.moveTo(Math.cos(an) * r * 0.4, Math.sin(an) * r * 0.4); c.quadraticCurveTo(Math.cos(an) * r * 1.1 + w, Math.sin(an) * r * 1.1, Math.cos(an) * r * 1.55, Math.sin(an) * r * 1.55 + w); c.stroke();
    }
    // hombros y cuerpo
    c.fillStyle = fl ? '#fff' : '#2a2018';
    c.beginPath(); c.ellipse(0, 0, r * 0.85, r * 1.05, 0, 0, TAU); c.fill();
    // brazos
    const raise = e.atk && e.atk.phase === 'wind' ? 1 : 0;
    c.fillStyle = fl ? '#fff' : '#3a2c20';
    c.beginPath(); c.ellipse(r * (0.5 + raise * 0.3), -r * 0.95, r * 0.45, r * 0.22, 0.4, 0, TAU); c.ellipse(r * (0.5 + raise * 0.3), r * 0.95, r * 0.45, r * 0.22, -0.4, 0, TAU); c.fill();
    // cabeza y barba larga hacia adelante
    c.fillStyle = fl ? '#fff' : '#211912';
    c.beginPath(); c.arc(r * 0.2, 0, r * 0.45, 0, TAU); c.fill();
    c.strokeStyle = fl ? '#fff' : '#58625a'; c.lineWidth = 2.5;
    for (let i = -3; i <= 3; i++) { c.beginPath(); c.moveTo(r * 0.5, i * 2.5); c.quadraticCurveTo(r * 0.9, i * 3 + Math.sin(e.anim * 3 + i) * 2, r * 1.25, i * 2); c.stroke(); }
    // gotas y oro
    if (!fl) { c.fillStyle = '#d6a940'; c.beginPath(); c.arc(r * 0.05, -r * 0.42, 2.2, 0, TAU); c.arc(r * 0.05, r * 0.42, 2.2, 0, TAU); c.fill(); }
    c.restore();
  },
  drawAdd(e, c, a) {
    if (e.hidden) return;
    eyes(c, { x: e.x, y: e.y, face: e.face, r: e.r }, 'gold', 5, 0.35, 3, a);
  },
};

// ======================= LA MADREMONTE =======================
const MM = {};
MM.raices = {
  color: 'gold', wind: 0.85, act: 0.5, rec: 0.8, dmg: 22, kb: 240, track: 6,
  shape: { type: 'line', len: 420, w: 40 },
  start(e) { Audio.at('creak', e); },
  act_(e, a) {
    const lines = e.phase >= 1 ? [-0.22, 0.22] : [0];
    for (const off of lines) {
      const an = a.ang + off;
      for (let i = 1; i <= 13; i++) {
        const s = rootSpike(e.x + Math.cos(an) * (e.r + i * 32), e.y + Math.sin(an) * (e.r + i * 32), 0.15 + i * 0.05, 'enemy', { color: 'gold', steal: 'raices', dmg: 22 * e.dmgMul, r: 28 });
        s.onParried = () => e.onParried();
        addHazard(s);
      }
    }
  },
};
MM.barrido = {
  color: 'white', wind: 0.85, act: 0.2, rec: 0.75, dmg: 17, kb: 320, track: 5,
  shape: { type: 'arc', range: 150, arc: 2.4 },
  act_(e, a) { Audio.at('swing', e, { heavy: true }); Audio.at('creak', e); FX.slash(e.x, e.y, a.ang, 2.4, e.r + 150, 1, 'moss', 0.32, 2.2); FX.burst(e.x + Math.cos(a.ang) * 90, e.y + Math.sin(a.ang) * 90, 20, { type: 'leaf', smin: 80, smax: 240, lmin: 0.5, lmax: 1 }); FX.shake(0.25); },
  hits: (e, a, P) => arcHit(e, a, P, e.r + 150, 2.5),
};
MM.enredaderas = {
  color: 'red', wind: 0.35, act: 0.1, rec: 1.1, dmg: 0,
  start(e) { Audio.at('creak', e); },
  act_(e) {
    const P = P_();
    const n = e.phase >= 1 ? 7 : 5;
    for (let i = 0; i < n; i++) {
      const an = (i / n) * TAU + rand(0.5), d = i === 0 ? 0 : rand(40, 110);
      addHazard(rootSpike(P.x + Math.cos(an) * d, P.y + Math.sin(an) * d, 0.95 + rand(0, 0.2), 'enemy', { color: 'red', dmg: 16 * e.dmgMul, r: 34 }));
    }
  },
};
MM.llamado = {
  color: 'white', wind: 0.8, act: 0.1, rec: 0.8, dmg: 0,
  start(e) { Audio.at('roar', e, { f: 110 }); },
  act_(e) {
    const lv = { hp: e.dmgMul, dmg: e.dmgMul, wind: 1 };
    for (let i = 0; i < 2; i++) { const an = rand(TAU); spawnEnemy(pick(['anima', 'perro']), clamp(e.x + Math.cos(an) * 90, 120, G.world.w - 120), clamp(e.y + Math.sin(an) * 90, 120, G.world.h - 120), lv, { spawnT: 0.8 }); }
  },
};
KINDS.madremonte = {
  r: 30, hp: 1150, speed: 42, mass: 8, poise: 200, cd: [0.9, 1.6], phases: [0.5], icon: 'roots', light: 0,
  init(e) { e.lastCall = 6; e.lastTp = 0; e.sinkT = 0; e.thorn = null; },
  intro(e, dt) {
    if (!e.roared && e.introT < 2.3) { e.roared = true; Audio.at('roar', e, { f: 100 }); FX.shake(0.5); FX.burst(e.x, e.y, 40, { type: 'leaf', smin: 80, smax: 260, lmin: 0.6, lmax: 1.2 }); }
    e.face = angTo(e, P_());
  },
  onPhase(e) {
    Audio.at('roar', e, { f: 90 }); FX.shake(0.6); e.windMul = e.baseWind * 0.88;
    // anillo de espinas que encierra la pelea
    const W = G.world;
    const ring = addHazard({
      // centro de la pelea (en el mundo abierto, donde empezó; en la arena, el medio)
      cx: G.arena ? G.arena.x : W.w / 2, cy: G.arena ? G.arena.y : W.h / 2, r: 700, t: 0, tick: 0,
      update(dt) {
        this.t += dt; this.r = Math.max(330, this.r - dt * 40);
        const P = P_(), d = Math.hypot(P.x - this.cx, P.y - this.cy);
        this.tick -= dt;
        if (d > this.r - 10) {
          const a = Math.atan2(this.cy - P.y, this.cx - P.x);
          P.vx += Math.cos(a) * 600 * dt; P.vy += Math.sin(a) * 600 * dt;
          if (this.tick <= 0) { this.tick = 0.5; strikePlayer({ x: P.x - Math.cos(a) * 20, y: P.y - Math.sin(a) * 20 }, { dmg: 5, color: 'red', kb: 120, ang: a }); }
        }
        return !e.dead;
      },
      drawTop(c) {
        c.save();
        c.lineWidth = 16; c.strokeStyle = 'rgba(25,18,10,0.95)';
        c.beginPath(); c.arc(this.cx, this.cy, this.r + 8, 0, TAU); c.stroke();
        c.strokeStyle = '#3a2814'; c.lineWidth = 2;
        for (let i = 0; i < 120; i++) {
          const an = (i / 120) * TAU, x = this.cx + Math.cos(an) * this.r, y = this.cy + Math.sin(an) * this.r;
          c.beginPath(); c.moveTo(x, y); c.lineTo(x - Math.cos(an + 0.4) * 12, y - Math.sin(an + 0.4) * 12); c.stroke();
        }
        c.restore();
      },
    });
    e.thorn = ring;
  },
  ai(e, dt) {
    const P = P_();
    if (e.sinkT > 0) {
      e.sinkT -= dt;
      if (e.sinkT <= 0) {
        // reaparece lejos del jugador
        const W = G.world; let best = null, bd = 0;
        for (let i = 0; i < 12; i++) {
          const x = G.arena ? P.x + rand(-420, 420) : rand(220, W.w - 220), y = G.arena ? P.y + rand(-420, 420) : rand(200, W.h - 200), d = Math.hypot(x - P.x, y - P.y);
          if (W.walkable && !W.walkable(x, y)) continue;
          if (d > bd && d < 420 && (!e.thorn || Math.hypot(x - e.thorn.cx, y - e.thorn.cy) < e.thorn.r - 60)) { bd = d; best = { x, y }; }
        }
        if (best) { e.x = best.x; e.y = best.y; }
        e.hidden = false; e.untouchable = false;
        Audio.at('roots', e); FX.burst(e.x, e.y, 30, { type: 'chunk', col: '#3a2a18', smin: 60, smax: 200, lmin: 0.4, lmax: 0.8 });
        e.cd = 0.4;
      }
      return;
    }
    const d = steer(e, dt, 140, e.speed, 0.3);
    e.lastCall += dt; e.lastTp += dt;
    if (e.cd <= 0) {
      const r = Math.random();
      const adds = G.enemies.filter((x) => !x.dead && !x.boss).length;
      if (e.lastCall > 14 && adds < 2 && r < 0.3) { e.lastCall = 0; beginAttack(e, MM.llamado); return; }
      if (d < 70 && e.lastTp > 6) {
        e.lastTp = 0; e.hidden = true; e.untouchable = true; e.sinkT = 1.2; e.atk = null;
        Audio.at('roots', e); FX.burst(e.x, e.y, 24, { type: 'leaf', smin: 40, smax: 160 });
        return;
      }
      if (d < 170 && r < 0.4) beginAttack(e, MM.barrido);
      else if (r < 0.7) beginAttack(e, MM.raices);
      else beginAttack(e, MM.enredaderas);
    }
  },
  draw(e, c, fl) {
    if (e.hidden) return;
    c.save(); c.translate(e.x, e.y);
    const r = e.r, sw = Math.sin(e.anim * 1.4) * 0.05;
    c.rotate(e.face + sw);
    // ramas como cornamenta
    c.strokeStyle = fl ? '#fff' : '#2a1d11'; c.lineCap = 'round';
    for (const s of [-1, 1]) {
      c.lineWidth = 4;
      c.beginPath(); c.moveTo(r * 0.2, s * r * 0.3); c.quadraticCurveTo(r * 0.6, s * r * 1.2, r * 0.1, s * r * 1.8); c.stroke();
      c.lineWidth = 2;
      c.beginPath(); c.moveTo(r * 0.45, s * r * 0.95); c.lineTo(r * 0.95, s * r * 1.25); c.moveTo(r * 0.3, s * r * 1.4); c.lineTo(-r * 0.2, s * r * 1.7); c.stroke();
    }
    // manto de hojas y musgo
    const cols = fl ? ['#fff', '#fff', '#fff'] : ['#10200f', '#1a3317', '#284a20'];
    for (let i = 0; i < 46; i++) {
      const an = i * 2.4, rr = r * Math.sqrt((i + 1) / 46) * 1.05;
      c.fillStyle = cols[i % 3];
      c.beginPath(); c.ellipse(Math.cos(an) * rr - r * 0.1, Math.sin(an) * rr, 7, 4, an, 0, TAU); c.fill();
    }
    // lianas colgantes
    c.strokeStyle = fl ? '#fff' : '#1f3a18'; c.lineWidth = 2;
    for (let i = 0; i < 8; i++) { const an = Math.PI * 0.6 + (i / 7) * Math.PI * 0.8; c.beginPath(); c.moveTo(Math.cos(an) * r * 0.8, Math.sin(an) * r * 0.8); c.quadraticCurveTo(Math.cos(an) * r * 1.3, Math.sin(an) * r * 1.3 + Math.sin(e.anim * 2 + i) * 4, Math.cos(an) * r * 1.6, Math.sin(an) * r * 1.6); c.stroke(); }
    // rostro de corteza
    c.fillStyle = fl ? '#fff' : '#22180e';
    c.beginPath(); c.ellipse(r * 0.35, 0, r * 0.38, r * 0.32, 0, 0, TAU); c.fill();
    c.restore();
  },
  drawAdd(e, c, a) {
    if (e.hidden) return;
    eyes(c, { x: e.x, y: e.y, face: e.face, r: e.r }, 'green', 6, 0.45, 3.2, a);
    drawGlow(c, e.x, e.y, e.r * 2.5, 'moss', 0.12);
  },
  lights(e, out) { if (!e.hidden) out.push({ x: e.x, y: e.y, r: 90, a: 0.3 }); },
};

// ======================= LA TUNDA =======================
const TU = {};
TU.garra2 = {
  color: 'white', wind: 0.34, act: 0.14, rec: 0.55, dmg: 14, kb: 230, track: 9,
  shape: { type: 'arc', range: 52, arc: 2.0 },
  act_(e, a) { e.vx = Math.cos(a.ang) * 240; e.vy = Math.sin(a.ang) * 240; Audio.at('swing', e, { heavy: true }); FX.slash(e.x, e.y, a.ang, 2.0, e.r + 48, -1, 'purple', 0.2); },
  hits: (e, a, P) => arcHit(e, a, P, e.r + 52, 2.1),
};
TU.garra = { ...TU.garra2, wind: 0.6, rec: 0.12, act_(e, a) { e.vx = Math.cos(a.ang) * 240; e.vy = Math.sin(a.ang) * 240; Audio.at('swing', e, { heavy: true }); FX.slash(e.x, e.y, a.ang, 2.0, e.r + 48, 1, 'purple', 0.2); }, next: () => TU.garra2 };
TU.molinillo = {
  color: 'red', wind: 0.7, act: 0.4, rec: 0.6, dmg: 20, kb: 330,
  shape: { type: 'circle', r: 92, at: 'self' },
  act_(e) { Audio.at('swing', e, { heavy: true }); FX.slash(e.x, e.y, 0, TAU * 0.98, 90, 1, 'red', 0.35, 1.6); },
  hits: (e, a, P) => circleHit(e.x, e.y, 92, P),
};
TU.ilusiones = {
  color: 'gold', wind: 0.95, act: 0.42, rec: 0.7, dmg: 18, kb: 280, steal: 'doble', noShine: true,
  start(e, a) {
    // la Tunda y dos copias rodean al jugador; solo la real (con sombra y pasos) hace daño
    const P = P_(), base = rand(TAU), real = Math.floor(rand(3));
    Audio.at('spawn', P); FX.burst(e.x, e.y, 20, { type: 'ecto', col: 'purple', smin: 40, smax: 160 });
    e.illus = [];
    for (let i = 0; i < 3; i++) {
      const an = base + (i * TAU) / 3, x = clamp(P.x + Math.cos(an) * 175, 100, G.world.w - 100), y = clamp(P.y + Math.sin(an) * 175, 100, G.world.h - 100);
      if (i === real) { e.x = x; e.y = y; e.vx = e.vy = 0; }
      else e.illus.push(addHazard(illusion(e, x, y)));
    }
    a.ang = angTo(e, P);
  },
  windUp(e) { const P = P_(); e.face = angTo(e, P); if (e.atk) e.atk.ang = e.face; },
  act_(e, a) { e.vx = Math.cos(a.ang) * 470; e.vy = Math.sin(a.ang) * 470; Audio.at('thump', e, { g: 0.8 }); },
  hits: (e, a, P) => Math.hypot(P.x - e.x, P.y - e.y) < e.r + P.r + 6,
};
function illusion(boss, x, y) {
  return {
    x, y, vx: 0, vy: 0, face: 0, t: 0, boss,
    update(dt) {
      this.t += dt;
      const a = boss.atk;
      const P = P_();
      if (!a || a.def !== TU.ilusiones || boss.dead || boss.state === 'stun') { FX.burst(this.x, this.y, 10, { type: 'ecto', col: 'purple', smin: 30, smax: 120 }); return false; }
      if (a.phase === 'wind') { this.face = Math.atan2(P.y - this.y, P.x - this.x); this.ang = this.face; }
      else if (a.phase === 'act') { if (!this.dash) { this.dash = true; this.vx = Math.cos(this.ang) * 470; this.vy = Math.sin(this.ang) * 470; } this.x += this.vx * dt; this.y += this.vy * dt; this.vx *= Math.exp(-3 * dt); this.vy *= Math.exp(-3 * dt); if (Math.hypot(P.x - this.x, P.y - this.y) < 24) { FX.burst(this.x, this.y, 12, { type: 'ecto', col: 'purple' }); return false; } }
      else return false;
      return true;
    },
    drawTop(c) {
      c.save(); c.globalAlpha = 0.92;
      drawTunda({ x: this.x, y: this.y, face: this.face, r: boss.r, anim: boss.anim + 1, atk: boss.atk }, c, false);
      c.restore();
    },
    drawAdd(c) {
      const a = boss.atk;
      if (a && a.phase === 'wind') {
        const W = a.def.wind * boss.windMul, k = clamp(a.t / W, 0, 1), rem = W - a.t;
        drawGlow(c, this.x, this.y, boss.r * 2.6, 'gold', 0.1 + 0.28 * k);
        if (rem < 0.55) { const q = rem / 0.55; c.strokeStyle = rgba('gold', 0.95 * (1 - q * 0.6)); c.lineWidth = 3 + (1 - q) * 2; c.beginPath(); c.arc(this.x, this.y, boss.r + 4 + q * boss.r * 3, 0, TAU); c.stroke(); }
      }
      eyes(c, { x: this.x, y: this.y, face: this.face, r: boss.r }, 'red', 3.5, 0.5, 2.2, 1);
    },
  };
}
function drawTunda(e, c, fl) {
  c.save(); c.translate(e.x, e.y); c.rotate(e.face);
  const r = e.r;
  // cabello enmarañado
  c.strokeStyle = fl ? '#fff' : '#050404'; c.lineWidth = 2.5; c.lineCap = 'round';
  for (let i = 0; i < 16; i++) { const an = Math.PI * 0.5 + (i / 15) * Math.PI, w = Math.sin(e.anim * 4 + i * 1.7) * 3; c.beginPath(); c.moveTo(Math.cos(an) * r * 0.3, Math.sin(an) * r * 0.3); c.lineTo(Math.cos(an) * r * 1.35 + w, Math.sin(an) * r * 1.35 - w); c.stroke(); }
  // vestido rojo oscuro y raído
  c.fillStyle = fl ? '#fff' : '#3a0d14';
  c.beginPath();
  for (let i = 0; i <= 16; i++) { const an = (i / 16) * TAU, rr = r * (0.95 + (i % 2) * 0.18); c.lineTo(Math.cos(an) * rr * 0.85, Math.sin(an) * rr * 0.8); }
  c.closePath(); c.fill();
  // pata de molinillo (palo de madera)
  c.strokeStyle = fl ? '#fff' : '#6b4a2a'; c.lineWidth = 3;
  c.beginPath(); c.moveTo(-r * 0.3, r * 0.3); c.lineTo(-r * 1.1, r * 0.45); c.stroke();
  c.fillStyle = fl ? '#fff' : '#6b4a2a'; c.beginPath(); c.arc(-r * 1.15, r * 0.46, 3, 0, TAU); c.fill();
  // brazos
  const reach = e.atk && e.atk.phase === 'act' ? 14 : 4;
  c.strokeStyle = fl ? '#fff' : '#24160f'; c.lineWidth = 3.5;
  c.beginPath(); c.moveTo(0, -r * 0.6); c.lineTo(r + reach, -r * 0.7); c.moveTo(0, r * 0.6); c.lineTo(r + reach, r * 0.7); c.stroke();
  c.fillStyle = fl ? '#fff' : '#120b08'; c.beginPath(); c.arc(r * 0.2, 0, r * 0.45, 0, TAU); c.fill();
  c.restore();
}
KINDS.tunda = {
  r: 15, hp: 950, speed: 105, mass: 3, poise: 150, cd: [0.6, 1.2], phases: [0.66, 0.33], icon: 'eye', actFriction: 2.5,
  init(e) { e.disguised = false; e.disguiseT = 0; e.illus = []; },
  intro(e, dt) {
    if (!e.roared && e.introT < 2.3) { e.roared = true; Audio.at('scream', e); FX.shake(0.4); FX.burst(e.x, e.y, 30, { type: 'ecto', col: 'purple', smin: 60, smax: 200 }); }
    e.face = angTo(e, P_());
  },
  onPhase(e, ph) {
    // se disfraza de ánima entre otras ánimas: la verdadera tiene sombra y ojos rojizos
    Audio.at('scream', e); FX.burst(e.x, e.y, 40, { type: 'ecto', col: 'purple', smin: 60, smax: 240, lmin: 0.5, lmax: 1 });
    e.atk = null; e.state = 'chase'; e.disguised = true; e.disguiseT = 14; e.armor = false;
    const lv = { hp: 1, dmg: e.dmgMul, wind: 1 };
    const pos = [[e.x, e.y]];
    for (let i = 0; i < 3 + ph; i++) { const an = rand(TAU), d = rand(120, 240); pos.push([clamp(e.x + Math.cos(an) * d, 120, G.world.w - 120), clamp(e.y + Math.sin(an) * d, 120, G.world.h - 120)]); }
    const me = Math.floor(rand(pos.length));
    pos.forEach(([x, y], i) => { if (i === me) { e.x = x; e.y = y; } else spawnEnemy('anima', x, y, lv, { spawnT: 0.5 }); });
    G.world.fogTarget = 2;
  },
  onDamaged(e) {
    if (!e.disguised) return;
    e.disguised = false; e.armor = true;
    Audio.at('scream', e); FX.burst(e.x, e.y, 30, { type: 'ecto', col: 'purple', smin: 60, smax: 220 });
    for (const o of G.enemies) if (!o.boss && !o.dead && o.kind === 'anima') { o.dead = true; o.deathT = 0; FX.burst(o.x, o.y, 12, { type: 'ecto', col: 'cyan' }); }
    G.world.fogTarget = G.world.T.fog;
    e.stagger();
  },
  ai(e, dt) {
    const P = P_();
    if (e.disguised) {
      steer(e, dt, 95, 58, 0.45);
      e.disguiseT -= dt;
      if (e.disguiseT <= 0) KINDS.tunda.onDamaged(e);
      return;
    }
    const d = steer(e, dt, e.cd > 0.2 ? 100 : 45, e.speed, 0.7);
    if (e.cd <= 0) {
      const r = Math.random();
      if (d < 90) beginAttack(e, r < 0.6 ? TU.garra : TU.molinillo);
      else if (r < 0.55) beginAttack(e, TU.ilusiones);
    }
  },
  draw(e, c, fl) {
    if (e.disguised) { KINDS.anima.draw(e, c, fl); return; }
    drawTunda(e, c, fl);
  },
  drawAdd(e, c, a) {
    if (e.disguised) {
      const bob = Math.sin(e.anim * 3) * 2;
      drawGlow(c, e.x, e.y + bob, e.r * 3, 'cyan', 0.24 * a);
      eyes(c, { x: e.x, y: e.y + bob, face: e.face, r: e.r }, 'orange', 4, 0.45, 2.5, a * 0.9);
      return;
    }
    eyes(c, { x: e.x, y: e.y, face: e.face, r: e.r }, 'red', 3.5, 0.5, 2.4, a);
  },
};

// ======================= EL HOMBRE CAIMÁN =======================
const CA = {};
CA.mordida = {
  color: 'white', wind: 0.62, act: 0.16, rec: 0.55, dmg: 18, kb: 260, track: 7,
  shape: { type: 'arc', range: 62, arc: 1.3 },
  act_(e, a) { e.vx = Math.cos(a.ang) * 260; e.vy = Math.sin(a.ang) * 260; Audio.at('crit', e); FX.shake(0.2); },
  hits: (e, a, P) => arcHit(e, a, P, e.r + 62, 1.4),
};
CA.embestida = {
  color: 'gold', wind: 0.82, act: 0.55, rec: 0.8, dmg: 22, kb: 360, track: 8, steal: 'embestida',
  shape: { type: 'line', len: 340, w: 46 },
  start(e) { Audio.at('growl', e); },
  act_(e, a) { e.vx = Math.cos(a.ang) * 640; e.vy = Math.sin(a.ang) * 640; Audio.at('splash', e); },
  actUp(e, a) { if (Math.random() < 0.6) FX.p({ type: G.world.inWater(e.x, e.y, 0) ? 'water' : 'dust', x: e.x, y: e.y, vx: rand(-40, 40), vy: rand(-40, 40), life: 0.4, size: 3, grow: 8, drag: 3 }); },
  hits: (e, a, P) => Math.hypot(P.x - e.x, P.y - e.y) < e.r + P.r + 4,
  next: (e) => (e.phase >= 1 && Math.random() < 0.5 ? CA.embestida2 : null),
};
CA.embestida2 = { ...CA.embestida, wind: 0.55, next: null };
CA.coletazo = {
  color: 'red', wind: 0.65, act: 0.3, rec: 0.6, dmg: 20, kb: 340,
  shape: { type: 'circle', r: 105, at: 'self' },
  act_(e) { Audio.at('swing', e, { heavy: true }); FX.slash(e.x, e.y, e.face + Math.PI, TAU * 0.98, 100, -1, 'red', 0.35, 1.8); e.spinT = 0.3; },
  hits: (e, a, P) => circleHit(e.x, e.y, 105, P),
};
CA.emerge = { ...MO.emerge, color: 'red', dmg: 20, shape: { type: 'circle', r: 66, at: 'target' }, hits: (e, a, P) => a.t < 0.1 && circleHit(a.tx, a.ty, 66, P) };
KINDS.caiman = {
  r: 22, hp: 1050, speed: 95, mass: 6, poise: 180, cd: [0.7, 1.3], phases: [0.5], icon: 'jaw', actFriction: 2.2,
  init(e) { e.lastDive = 3; },
  intro(e, dt) {
    if (!e.roared && e.introT < 2.3) { e.roared = true; Audio.at('roar', e, { f: 55 }); FX.shake(0.5); FX.burst(e.x, e.y, 30, { type: 'water', smin: 80, smax: 240 }); }
    e.face = angTo(e, P_());
  },
  onPhase(e) { Audio.at('roar', e, { f: 50 }); FX.shake(0.5); e.windMul = e.baseWind * 0.85; e.speed = 120; },
  tick(e, dt) { if (e.spinT > 0) e.spinT -= dt; },
  ai(e, dt) {
    const P = P_();
    if (e.hidden) {
      e.vx = e.vy = 0;
      const a = Math.atan2(P.y - e.diveY, P.x - e.diveX);
      e.diveX += Math.cos(a) * 190 * dt; e.diveY += Math.sin(a) * 190 * dt;
      e.x = e.diveX; e.y = e.diveY; e.face = a;
      e.diveT -= dt;
      // estela en V sobre el agua
      if (Math.random() < dt * 16) { const s = Math.random() < 0.5 ? 1 : -1; FX.ring(e.diveX - Math.cos(a) * 14 + Math.cos(a + s * 1.9) * 10, e.diveY - Math.sin(a) * 14 + Math.sin(a + s * 1.9) * 10, 2, 14, 0.7, 'rgba(170,215,255,0.5)', 1.5, false); }
      if (e.diveT <= 0 || Math.hypot(P.x - e.diveX, P.y - e.diveY) < 28) { e.diveX = P.x; e.diveY = P.y; beginAttack(e, CA.emerge); }
      return;
    }
    const inW = G.world.inWater(e.x, e.y, 0);
    const d = steer(e, dt, e.cd > 0.2 ? 130 : 55, e.speed * (inW ? 1.5 : 1), 0.5);
    e.lastDive += dt;
    if (e.cd <= 0) {
      const r = Math.random();
      if (inW && e.lastDive > 6 && r < 0.35) {
        e.lastDive = 0; e.hidden = true; e.untouchable = true; e.diveX = e.x; e.diveY = e.y; e.diveT = 1.6;
        Audio.at('splash', e); FX.burst(e.x, e.y, 26, { type: 'water', smin: 60, smax: 200 });
        return;
      }
      if (d < 125) beginAttack(e, r < 0.55 ? CA.mordida : CA.coletazo);
      else if (d < 360 && r < 0.45) beginAttack(e, CA.embestida);
    }
  },
  draw(e, c, fl) {
    if (e.hidden) return;
    c.save(); c.translate(e.x, e.y); c.rotate(e.face);
    const r = e.r;
    if (G.world.inWater(e.x, e.y, 0)) { c.fillStyle = 'rgba(140,190,230,0.13)'; c.beginPath(); c.ellipse(0, 0, r * 2.4, r * 1.2, 0, 0, TAU); c.fill(); }
    const sw = Math.sin(e.anim * 6) * (Math.hypot(e.vx, e.vy) > 30 ? 0.35 : 0.1) + (e.spinT > 0 ? Math.sin(e.spinT * 30) * 0.8 : 0);
    // cola
    c.fillStyle = fl ? '#fff' : '#1c2416';
    c.save(); c.translate(-r * 0.9, 0); c.rotate(sw);
    c.beginPath(); c.moveTo(0, -r * 0.4); c.quadraticCurveTo(-r * 1.4, -r * 0.2, -r * 2.3, 0); c.quadraticCurveTo(-r * 1.4, r * 0.2, 0, r * 0.4); c.closePath(); c.fill();
    if (!fl) { c.fillStyle = '#2e3a22'; for (let i = 0; i < 6; i++) { c.beginPath(); c.moveTo(-r * 0.3 - i * r * 0.32, -3); c.lineTo(-r * 0.45 - i * r * 0.32, 0); c.lineTo(-r * 0.3 - i * r * 0.32, 3); c.fill(); } }
    c.restore();
    // patas
    c.fillStyle = fl ? '#fff' : '#161c11';
    const lg = Math.sin(e.anim * 10) * 4;
    for (const [x, s] of [[r * 0.5, 1], [-r * 0.6, 1], [r * 0.5, -1], [-r * 0.6, -1]]) { c.beginPath(); c.ellipse(x + lg * s, s * r * 0.75, 6, 4, s * 0.6, 0, TAU); c.fill(); }
    // cuerpo con escamas
    c.fillStyle = fl ? '#fff' : '#222c19';
    c.beginPath(); c.ellipse(0, 0, r * 1.15, r * 0.62, 0, 0, TAU); c.fill();
    if (!fl) {
      c.fillStyle = '#34432a';
      for (let i = -3; i <= 3; i++) for (const s of [-1, 1]) { c.beginPath(); c.arc(i * r * 0.28, s * r * 0.2, 2.6, 0, TAU); c.fill(); }
    }
    // hocico largo
    const open = e.atk && e.atk.def === CA.mordida && e.atk.phase === 'wind' ? Math.min(1, e.atk.t * 3) : 0;
    c.fillStyle = fl ? '#fff' : '#1e2716';
    c.beginPath(); c.moveTo(r * 0.9, -r * 0.4); c.lineTo(r * 2.0, -r * 0.18 - open * 6); c.lineTo(r * 2.05, 0); c.lineTo(r * 2.0, r * 0.18 + open * 6); c.lineTo(r * 0.9, r * 0.4); c.closePath(); c.fill();
    if (!fl) { c.strokeStyle = '#d8d2b8'; c.lineWidth = 1; c.beginPath(); for (let i = 0; i < 6; i++) { const x = r * 1.05 + i * r * 0.15; c.moveTo(x, -r * 0.2 - open * 4); c.lineTo(x + 2, -r * 0.12); c.moveTo(x, r * 0.2 + open * 4); c.lineTo(x + 2, r * 0.12); } c.stroke(); }
    // cabeza de hombre con sombrero de pescador
    c.fillStyle = fl ? '#fff' : '#b9a271';
    c.beginPath(); c.arc(r * 0.55, 0, r * 0.42, 0, TAU); c.fill();
    if (!fl) { c.strokeStyle = '#3a2f1c'; c.lineWidth = 1.2; c.beginPath(); c.arc(r * 0.55, 0, r * 0.28, 0, TAU); c.stroke(); }
    c.restore();
  },
  drawAdd(e, c, a) {
    if (e.hidden) return;
    eyes(c, { x: e.x, y: e.y, face: e.face, r: e.r }, 'gold', 5, 1.2, 2.4, a);
  },
};

// ======================= EL ESPANTO (jefe final) =======================
// D9 · el examen del Robagolpes, en tres fases con los ataques de los cinco mitos:
//  1) tierra: zarpazos, salto de la Patasola, embestida y coletazo del Caimán, perros y ánimas
//  2) niebla y agua: se deshace en humo, sube la niebla y lloviznea; remolino y ola del Mohán, copias de la Tunda
//  3) tormenta: aguacero con rayos que caen donde estás (círculo rojo: esquivar), raíces de la Madremonte y combos
//     (salto→raíces, embestida→remolino). En esta fase los ataques robados le quiebran la guardia el doble.
//  Al final, desesperado, encadena alarido→salto→raíces→ola una sola vez.
const ES = {};
ES.alarido = { ...SB_SILBIDO(), act_(e) { Audio.at('scream', e); FX.shake(0.35); for (let i = 0; i < 3; i++) FX.ring(e.x, e.y, e.r, 200, 0.4 + i * 0.1, 'gold', 4); } };
ES.raicesOla = { ...MM.raices, next: () => MO.ola };
ES.saltoRaices = { ...PS.salto, next: () => MM.raices };
ES.saltoRaicesOla = { ...PS.salto, next: () => ES.raicesOla };
ES.embRemolino = { ...CA.embestida, next: () => MO.remolino };
ES.final = { ...ES.alarido, next: () => ES.saltoRaicesOla };
function SB_SILBIDO() {
  return {
    color: 'gold', wind: 1.0, act: 0.3, rec: 0.6, dmg: 9, kb: 260, stunP: 0.6, track: 4, steal: 'alarido',
    shape: { type: 'arc', range: 190, arc: 1.4 },
    hits: (e, a, P) => arcHit(e, a, P, e.r + 190, 1.5),
  };
}
// rayo: se marca un círculo rojo donde estás y al rato cae
function boltHazard(x, y, delay, dmg) {
  return {
    x, y, t: -delay, delay, hit: false, r: 66,
    update(dt) {
      this.t += dt;
      if (this.t >= 0 && !this.hit) {
        this.hit = true; G.boltAt = { x: this.x, y: this.y };
        Audio.play('thunder'); Audio.at('boom', this); FX.shake(0.45); FX.flash('210,220,255', 0.25);
        FX.decal(this.x, this.y, 46, 'rgba(12,10,8,0.7)', 12);
        FX.burst(this.x, this.y, 26, { type: 'spark', col: 'white', smin: 120, smax: 380, lmin: 0.2, lmax: 0.5, zmin: 2, zmax: 5 });
        if (circleHit(this.x, this.y, this.r, G.player)) strikePlayer(this, { dmg, color: 'red', kb: 260, stunP: 0.7 });
      }
      return this.t < 0.35;
    },
    drawGround(c) {
      if (this.t >= 0) return;
      const k = clamp(1 + this.t / this.delay, 0, 1);
      c.fillStyle = rgba('red', 0.1 + 0.22 * k); c.beginPath(); c.arc(this.x, this.y, this.r, 0, TAU); c.fill();
      c.strokeStyle = rgba('red', 0.45 + 0.45 * k); c.lineWidth = 3; c.beginPath(); c.arc(this.x, this.y, this.r, 0, TAU); c.stroke();
      c.beginPath(); c.arc(this.x, this.y, this.r * (1 - k * 0.85), 0, TAU); c.stroke();
    },
  };
}
const MYTH_COLS = ['red', 'gold', 'purple', 'green', 'orange'];
KINDS.elespanto = {
  r: 24, hp: 1900, speed: 90, mass: 7, poise: 230, cd: [0.6, 1.15], phases: [0.66, 0.33], icon: 'skull', actFriction: 2.4,
  init(e) { e.callT = 8; e.boltT = 4; e.transT = 0; },
  intro(e, dt) {
    if (!e.roared && e.introT < 2.4) { e.roared = true; Audio.at('roar', e, { f: 50 }); Audio.at('scream', e); FX.shake(0.7); FX.burst(e.x, e.y, 50, { type: 'ecto', col: 'purple', smin: 60, smax: 260, lmin: 0.5, lmax: 1.2 }); }
    e.face = angTo(e, P_());
  },
  onPhase(e, ph) {
    // se deshace en humo de los colores de los cinco mitos y vuelve más fuerte
    Audio.at('roar', e, { f: 45 }); Audio.play('gust'); FX.shake(0.8); FX.flash(ph === 1 ? '120,40,160' : '200,40,30', 0.4); FX.slow(0.35, 0.9);
    MYTH_COLS.forEach((col, i) => FX.burst(e.x + Math.cos(i * 1.26) * 30, e.y + Math.sin(i * 1.26) * 30, 18, { type: 'ecto', col, smin: 60, smax: 240, lmin: 0.6, lmax: 1.3 }));
    e.windMul = e.baseWind * (ph === 1 ? 0.9 : 0.8); e.speed *= 1.12;
    e.atk = null; e.state = 'chase'; e.transT = 2.2; e.untouchable = true; e.cd = 2.4;
    for (const h of G.hazards) if (h.boss === e) h.life = 0;
    const W = G.world;
    if (ph === 1) { W.fogTarget = 1.9; W.rainTarget = 0.5; W.darkBoost = 0.5; }
    else { W.fogTarget = 1.3; W.rainTarget = 1.3; W.darkBoost = 0.9; e.boltT = 2.6; G.boltAt = { x: e.x, y: e.y }; Audio.play('thunder'); }
  },
  tick(e, dt) {
    const P = P_();
    if (e.transT > 0) {
      e.transT -= dt; e.vx *= 0.85; e.vy *= 0.85;
      if (Math.random() < dt * 20) FX.p({ type: 'ecto', col: pick(MYTH_COLS), x: e.x + rand(-30, 30), y: e.y + rand(-30, 30), vx: rand(-20, 20), vy: rand(-40, -10), life: 0.8, size: 6, grow: 10, drag: 1 });
      if (e.transT <= 0) {
        // reaparece de un lado del jugador
        const an = rand(TAU); e.x = clamp(P.x + Math.cos(an) * 170, 100, G.world.w - 100); e.y = clamp(P.y + Math.sin(an) * 170, 100, G.world.h - 100);
        e.untouchable = false; e.face = angTo(e, P); Audio.at('roar', e, { f: 55 }); FX.shake(0.5);
        FX.burst(e.x, e.y, 40, { type: 'ecto', col: 'purple', smin: 60, smax: 260, lmin: 0.5, lmax: 1.1 });
        if (e.phase === 1) for (let i = 0; i < 2; i++) { const a2 = rand(TAU); spawnEnemy('anima', e.x + Math.cos(a2) * 120, e.y + Math.sin(a2) * 120, { hp: 1, dmg: e.dmgMul, wind: 1 }, { spawnT: 0.8 }); }
      }
      return;
    }
    // tormenta: rayos donde estás (y a veces donde vas a estar)
    if (e.phase >= 2 && P && !P.dead) {
      e.boltT -= dt;
      if (e.boltT <= 0) {
        e.boltT = rand(3.4, 5.2);
        const b = addHazard(boltHazard(P.x, P.y, 1.15, 20 * e.dmgMul)); b.boss = e;
        if (Math.random() < 0.55) { const b2 = addHazard(boltHazard(P.x + P.vx * 0.9, P.y + P.vy * 0.9, 1.4, 20 * e.dmgMul)); b2.boss = e; }
        Audio.play('teleRed');
      }
    }
    // desesperado: una sola vez, el combo de los mitos
    if (!e.desp && e.hp / e.maxHp < 0.12 && e.state === 'chase') {
      e.desp = true; FX.slow(0.3, 0.8); FX.flash('170,30,30', 0.4); Audio.at('roar', e, { f: 40 });
      beginAttack(e, ES.final);
    }
  },
  // en la tormenta, los ataques robados le quiebran la guardia el doble
  poiseMul(e) { return e.phase >= 2 && G.player && G.player.state === 'stolen' ? 2.4 : 1; },
  ai(e, dt) {
    if (e.transT > 0) return;
    const P = P_();
    const d = steer(e, dt, e.cd > 0.3 ? 140 : 70, e.speed, 0.55);
    e.callT -= dt;
    if (e.callT <= 0 && G.enemies.filter((o) => !o.dead && !o.boss).length < 2 + e.phase) {
      e.callT = 12 - e.phase * 2;
      const kinds = e.phase === 0 ? ['perro', 'anima'] : e.phase === 1 ? ['anima', 'espanto'] : ['espanto', 'perro'];
      for (let i = 0; i < 1 + (e.phase > 0 ? 1 : 0); i++) { const an = rand(TAU); spawnEnemy(pick(kinds), e.x + Math.cos(an) * 110, e.y + Math.sin(an) * 110, { hp: 1, dmg: e.dmgMul, wind: 1 }, { spawnT: 0.8 }); }
      Audio.at('scream', e);
    }
    if (e.cd > 0) return;
    const r = Math.random(), ph = e.phase;
    if (ph === 0) {
      if (d < 95) beginAttack(e, r < 0.55 ? PS.zarpazo : CA.coletazo);
      else if (d < 260) beginAttack(e, r < 0.5 ? PS.salto : CA.embestida);
      else beginAttack(e, PS.salto);
    } else if (ph === 1) {
      if (d < 95) beginAttack(e, r < 0.5 ? TU.molinillo : PS.zarpazo);
      else if (d < 260) beginAttack(e, r < 0.4 ? MO.remolino : r < 0.75 ? TU.ilusiones : ES.alarido);
      else beginAttack(e, r < 0.6 ? MO.ola : TU.ilusiones);
    } else {
      if (d < 95) beginAttack(e, r < 0.5 ? PS.zarpazo : TU.molinillo);
      else if (d < 260) beginAttack(e, r < 0.35 ? ES.saltoRaices : r < 0.7 ? ES.embRemolino : MM.raices);
      else beginAttack(e, r < 0.5 ? MO.ola : ES.saltoRaices);
    }
  },
  draw(e, c, fl) {},
  drawAdd(e, c, a) { if (e.transT > 0.3) return; eyes(c, { x: e.x, y: e.y, face: e.face, r: e.r }, e.phase >= 2 ? 'red' : 'gold', 5, 0.45, 3, a); },
};

// ======================= MITOS SECRETOS =======================
const SB = {};
SB.latigo = {
  color: 'red', wind: 0.55, act: 0.14, rec: 0.55, dmg: 15, kb: 240, track: 7,
  shape: { type: 'line', len: 300, w: 26 },
  act_(e, a) { Audio.at('swing', e, { heavy: true }); FX.slash(e.x + Math.cos(a.ang) * 150, e.y + Math.sin(a.ang) * 150, a.ang, 0.4, 160, 1, 'red', 0.18, 1); },
  hits: (e, a, P) => distSeg(P.x, P.y, e.x, e.y, e.x + Math.cos(a.ang) * 300, e.y + Math.sin(a.ang) * 300) < 13 + P.r,
};
SB.sombrerazo = {
  color: 'white', wind: 0.7, act: 0.1, rec: 0.6, dmg: 14, kb: 200, track: 6,
  shape: { type: 'line', len: 260, w: 30 },
  act_(e, a) { Audio.at('whirl', e); projectile({ x: e.x + Math.cos(a.ang) * 20, y: e.y + Math.sin(a.ang) * 20, vx: Math.cos(a.ang) * 330, vy: Math.sin(a.ang) * 330, r: 16, dmg: 14 * e.dmgMul, owner: e, trail: 'pale', color: 'white', life: 1.6 }); },
};
KINDS.sombreron = {
  r: 18, hp: 900, speed: 120, mass: 4, poise: 150, cd: [0.6, 1.2], phases: [0.5], icon: 'skull', actFriction: 2.5,
  init(e) {},
  intro(e) { if (!e.roared && e.introT < 2.2) { e.roared = true; Audio.at('roar', e, { f: 70 }); FX.shake(0.4); } e.face = angTo(e, P_()); },
  onPhase(e) { Audio.at('roar', e, { f: 60 }); for (let i = 0; i < 2; i++) spawnEnemy('perro', e.x + rand(-60, 60), e.y + rand(-60, 60), { hp: 1, dmg: e.dmgMul, wind: 1 }, { spawnT: 0.6 }); e.speed *= 1.15; },
  ai(e, dt) {
    const d = steer(e, dt, e.cd > 0.3 ? 170 : 90, e.speed, 0.6);
    if (e.cd > 0) return;
    if (d < 85) beginAttack(e, PS.zarpazo);
    else if (d < 300) beginAttack(e, Math.random() < 0.6 ? SB.latigo : CA.embestida);
    else beginAttack(e, SB.sombrerazo);
  },
  draw() {}, drawAdd(e, c, a) { eyes(c, { x: e.x, y: e.y, face: e.face, r: e.r }, 'red', 4, 0.4, 2.5, a); },
};
SB.costal = {
  color: 'red', wind: 0.8, act: 0.15, rec: 0.7, dmg: 22, kb: 320, track: 10, ringAt: 'target',
  shape: { type: 'circle', r: 80, at: 'target' },
  act_(e, a) { Audio.at('thump', e, { g: 0.9 }); FX.shake(0.4); FX.burst(a.tx, a.ty, 20, { type: 'dust', smin: 40, smax: 160, lmin: 0.3, lmax: 0.7, zmin: 2, zmax: 4, grow: 10 }); },
  hits: (e, a, P) => a.t < 0.1 && circleHit(a.tx, a.ty, 80, P),
};
SB.silbido = {
  color: 'gold', wind: 1.0, act: 0.3, rec: 0.8, dmg: 9, kb: 260, stunP: 0.6, track: 4, steal: 'alarido',
  shape: { type: 'arc', range: 170, arc: 1.4 },
  act_(e) { Audio.at('silbido', e, { g: 0.6 }); FX.shake(0.2); for (let i = 0; i < 3; i++) FX.ring(e.x, e.y, e.r, 190, 0.4 + i * 0.1, 'gold', 3); },
  hits: (e, a, P) => arcHit(e, a, P, e.r + 170, 1.5),
};
KINDS.silbon = {
  r: 17, hp: 950, speed: 100, mass: 4, poise: 160, cd: [0.7, 1.3], phases: [0.5], icon: 'skull', actFriction: 2.5,
  init(e) {},
  intro(e) { if (!e.roared && e.introT < 2.2) { e.roared = true; Audio.at('silbido', e, { g: 0.2 }); FX.shake(0.3); } e.face = angTo(e, P_()); },
  onPhase(e) { Audio.at('silbido', e, { g: 0.9 }); e.windMul = e.baseWind * 0.85; },
  ai(e, dt) {
    const d = steer(e, dt, e.cd > 0.3 ? 150 : 70, e.speed, 0.5);
    if (e.cd > 0) return;
    if (d < 90) beginAttack(e, Math.random() < 0.5 ? TU.molinillo : PS.zarpazo);
    else if (d < 200) beginAttack(e, Math.random() < 0.5 ? SB.silbido : SB.costal);
    else beginAttack(e, SB.costal);
  },
  draw() {}, drawAdd(e, c, a) { eyes(c, { x: e.x, y: e.y, face: e.face, r: e.r }, 'pale', 3, 0.4, 2, a); },
};

export const BOSSES = {
  elespanto: bossFactory('elespanto'),
  sombreron: bossFactory('sombreron'),
  silbon: bossFactory('silbon'),
  patasola: bossFactory('patasola'),
  mohan: bossFactory('mohan'),
  madremonte: bossFactory('madremonte'),
  tunda: bossFactory('tunda'),
  caiman: bossFactory('caiman'),
};
