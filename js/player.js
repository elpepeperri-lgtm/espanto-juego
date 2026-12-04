// El campesino: movimiento, combo de machete, bloqueo/parry, esquiva y ataque robado
import { G } from './state.js';
import { Input } from './input.js';
import { Audio } from './audio.js';
import { FX, drawGlow, rgba } from './fx.js';
import { TAU, clamp, angDiff, turnToward, rand, angTo } from './util.js';
import { nearestEnemy, hitEnemy, useStolen, STOLEN } from './combat.js';
import { KICK, tryBranch, finishable, doFinisher } from './envweapons.js';
import { Album } from './album.js';

const WALK = 128, RUN = 205, BLOCK_SPEED = 52;
const DODGE_COST = 22, DODGE_T = 0.3;
export const COMBO = [
  { wind: 0.07, act: 0.09, rec: 0.17, range: 60, arc: 2.0, dmg: 10, kb: 140, lunge: 120, stop: 0.04 },
  { wind: 0.07, act: 0.09, rec: 0.17, range: 62, arc: 2.0, dmg: 11, kb: 150, lunge: 130, stop: 0.045 },
  { wind: 0.13, act: 0.11, rec: 0.32, range: 70, arc: 2.6, dmg: 22, kb: 300, lunge: 170, stop: 0.09, heavy: true },
  KICK, // 3: empujón corriendo
];

export class Player {
  constructor(x, y) {
    this.x = x; this.y = y; this.vx = 0; this.vy = 0; this.r = 13;
    this.face = 0; this.maxHp = 100; this.hp = 100; this.maxSt = 100; this.st = 100; this.stDelay = 0;
    this.state = 'move'; this.t = 0; this.combo = 0; this.hitSet = new Set(); this.lunged = false;
    this.blocking = false; this.blockStart = -99; this.lastBlockPress = -99; this.blockAnim = 0;
    this.invuln = 0; this.hitFlash = 0; this.stride = 0; this.dodgeDir = 0; this.dodgeT0 = -9;
    this.stolen = null; this.charges = 0; this.maxCharges = 1; this.stolenReady = 0;
    this.dmgMul = 1; this.speedMul = 1; this.parryWin = 0.2; this.healOnParry = 0; this.stRegen = 44;
    this.dead = false; this.swingDir = 1; this.lanternFlick = 1; this.stepT = 0; this.trail = [];
    this.leap = null; this.parryGlow = 0; this.riposte = 0;
  }
  get lantern() {
    const a = this.face - 1.15;
    return { x: this.x + Math.cos(a) * 15, y: this.y + Math.sin(a) * 15 };
  }

  startBlock() {
    this.blocking = true;
    const fresh = G.time - this.lastBlockPress > 0.38;
    this.blockStart = fresh ? G.time : -99;
    this.lastBlockPress = G.time;
    if (fresh) this.parryGlow = 1;
  }
  stopBlock() { this.blocking = false; }

  startAttack(i) {
    this.state = 'attack'; this.combo = i; this.t = 0; this.hitSet.clear(); this.lunged = false;
    this.stopBlock();
    const mag = Math.hypot(Input.mx, Input.my);
    const pref = mag > 0.2 ? Math.atan2(Input.my, Input.mx) : this.face;
    // con objetivo fijado (3D) se ataca a ese enemigo si está a tiro
    const lk = G.lockTarget && !G.lockTarget.dead && Math.hypot(G.lockTarget.x - this.x, G.lockTarget.y - this.y) < 230 ? G.lockTarget : null;
    const tgt = lk || nearestEnemy(this, 170, pref, mag > 0.2 ? 1.6 : Math.PI);
    if (tgt) this.face = angTo(this, tgt);
    // remate: enemigo casi muerto o aturdido y a tiro
    this.finisher = i !== 3 && tgt && finishable(tgt) && Math.hypot(tgt.x - this.x, tgt.y - this.y) - tgt.r < 85 ? tgt : null;
    if (this.finisher) { this.combo = i = 2; G.onFinisherStart && G.onFinisherStart(this.finisher); }
    else if (mag > 0.2) this.face = pref;
    this.swingDir = i === 1 ? -1 : 1;
    Audio.play(i === 3 ? 'dodge' : 'swing', { heavy: !!COMBO[i].heavy });
  }

  startDodge() {
    const mag = Math.hypot(Input.mx, Input.my);
    this.dodgeDir = mag > 0.15 ? Math.atan2(Input.my, Input.mx) : this.face + Math.PI;
    this.state = 'dodge'; this.t = 0; this.invuln = 0.26; this.dodgeT0 = G.time;
    this.st -= DODGE_COST; this.stDelay = 0.5;
    this.stopBlock();
    Audio.play('dodge');
    FX.burst(this.x, this.y, 6, { type: 'dust', smin: 20, smax: 60, lmin: 0.3, lmax: 0.6, zmin: 4, zmax: 8, grow: 14, drag: 3 });
  }

  hurt(dmg, ang, kb) {
    if (this.dead) return;
    dmg *= this.armorMul ?? 1;
    this.hp -= dmg;
    this.state = 'hurt'; this.t = 0; this.invuln = 0.6; this.hitFlash = 0.18;
    this.vx = Math.cos(ang) * kb; this.vy = Math.sin(ang) * kb;
    this.stopBlock();
    FX.shake(0.42); FX.flash('255,30,40', 0.28); FX.hitstop(0.08);
    FX.burst(this.x, this.y, 10, { type: 'blood', ang, spread: 0.9, smin: 60, smax: 200, lmin: 0.25, lmax: 0.5, zmin: 1.5, zmax: 3, drag: 6 });
    Audio.play('hurt');
    G.run && (G.run.hitsTaken++, G.run.noHit = 0);
    if (this.hp <= 0) { this.hp = 0; this.die(); }
  }
  stun(t) { if (this.dead) return; this.state = 'stun'; this.t = 0; this.stunT = t; this.stopBlock(); }
  die() {
    this.dead = true; this.state = 'dead'; this.t = 0;
    FX.slow(0.25, 1.2); FX.shake(0.6);
    Audio.play('gameover');
  }

  steal(id) {
    if (this.stolen === id) this.charges = Math.min(this.maxCharges, this.charges + 1);
    else {
      // fusión: si ya tenías otro ataque cargado, los dos se combinan en uno
      this.fusion = this.stolen && this.charges > 0 ? [this.stolen, id] : null;
      if (this.fusion) { G.run && G.run.explore && Album.fusion(this.fusion[0], this.fusion[1]); FX.ring(this.x, this.y, 10, 130, 0.8, 'purple', 6); Audio.play('steal', { delay: 0.12 }); G.tut.fusion = true; }
      this.stolen = id; this.charges = 1;
    }
    this.stolenReady = 1;
    G.run && G.run.explore && Album.attack(id);
    G.layout && (G.layout.btn.stolen.pt = G.realTime);
    Audio.play('steal');
    FX.ring(this.x, this.y, 10, 90, 0.6, 'gold', 5);
    G.tut.stole = true;
  }

  // segunda mitad de la fusión: el otro ataque sale donde terminó el primero, con una explosión
  fireFusion() {
    const F = this.fusionNext;
    this.fusionNext = null;
    if (!F || !STOLEN[F]) return;
    this.state = 'stolen'; this.stolenUse = F; this.t = 0;
    STOLEN[F].start(this);
    for (const e of G.enemies) if (!e.dead && e.spawnT <= 0 && Math.hypot(e.x - this.x, e.y - this.y) < 115 + e.r) hitEnemy(e, 30 * this.dmgMul, angTo(this, e), 320, { heavy: true, melee: false });
    FX.ring(this.x, this.y, 10, 120, 0.5, 'purple', 7); FX.ring(this.x, this.y, 10, 90, 0.4, 'gold', 5); FX.shake(0.5); FX.flash('190,120,255', 0.25);
    Audio.play('boom'); G.onBlast && G.onBlast(this.x, this.y);
  }

  update(dt) {
    if (this.fusionNext && this.state === 'move' && !this.dead) this.fireFusion();
    if (this.invuln > 0) this.invuln -= dt;
    if (this.hitFlash > 0) this.hitFlash -= dt;
    if (this.parryGlow > 0) this.parryGlow -= dt * 3;
    if (this.riposte > 0) this.riposte -= dt;
    if (this.stolenReady > 0) this.stolenReady = Math.max(0, this.stolenReady - dt);
    this.lanternFlick = 0.92 + Math.sin(G.time * 13) * 0.03 + Math.sin(G.time * 7.3) * 0.04 + rand(0, 0.02);
    if (this.stDelay > 0) this.stDelay -= dt;
    else this.st = Math.min(this.maxSt, this.st + (this.blocking ? 14 : this.stRegen) * dt);

    const mx = Input.mx, my = Input.my, mag = Math.hypot(mx, my);
    const inWater = G.world && G.world.inWater(this.x, this.y, 6);
    const wMul = inWater ? 0.62 : 1;
    let friction = 12;

    switch (this.state) {
      case 'move': {
        const wantBlock = !this.riding && Input.isHeld('block');
        if (wantBlock && !this.blocking) this.startBlock();
        else if (!wantBlock && this.blocking) this.stopBlock();
        if (!this.riding && Input.peek('dodge', 0.15) && this.st >= DODGE_COST * 0.5) { Input.buffered('dodge'); this.startDodge(); break; }
        if (!this.riding && Input.buffered('stolen', 0.15)) {
          if (this.charges > 0 && this.stolen) { useStolen(this); break; }
        }
        if (!this.riding && Input.buffered('attack', 0.2)) { this.startAttack(Input.isHeld('run') && Math.hypot(this.vx, this.vy) > 165 ? 3 : 0); break; }
        let sp = WALK;
        const running = Input.isHeld('run') && mag > 0.2 && !this.blocking && this.st > 1;
        if (running) { sp = RUN; this.st -= 16 * dt; this.stDelay = 0.35; }
        if (this.blocking) sp = BLOCK_SPEED;
        if (this.riding) { sp = (running ? RUN : WALK) * 2.1; if (this.blocking) this.stopBlock(); }
        sp *= this.speedMul * wMul;
        const tvx = mx * sp, tvy = my * sp;
        // barro: con poco agarre se resbala
        const k = 1 - Math.exp(-dt * (mag > 0.05 ? 16 : 13) * (this.grip ?? 1));
        this.vx += (tvx - this.vx) * k; this.vy += (tvy - this.vy) * k;
        if (this.blocking) {
          const tg = (G.lockTarget && !G.lockTarget.dead) ? G.lockTarget : nearestEnemy(this, 260, this.face, Math.PI);
          if (tg) this.face = turnToward(this.face, angTo(this, tg), dt * 10);
          else if (mag > 0.1) this.face = turnToward(this.face, Math.atan2(my, mx), dt * 8);
        } else if (mag > 0.1) this.face = turnToward(this.face, Math.atan2(my, mx), dt * 16);
        const spd = Math.hypot(this.vx, this.vy);
        this.stride += spd * dt * 0.09;
        this.stepT -= spd * dt;
        if (this.stepT <= 0 && spd > 40) {
          this.stepT = running ? 42 : 52;
          if (inWater) { FX.burst(this.x, this.y, 3, { type: 'water', smin: 20, smax: 70, lmin: 0.2, lmax: 0.4, zmin: 1, zmax: 2 }); if (Math.random() < 0.4) Audio.play('splash', { pan: 0 }); }
          else if (running) FX.burst(this.x - Math.cos(this.face) * 6, this.y - Math.sin(this.face) * 6, 2, { type: 'dust', smin: 5, smax: 25, lmin: 0.3, lmax: 0.5, zmin: 2, zmax: 4, grow: 8, drag: 3 });
        }
        friction = 0;
        break;
      }
      case 'attack': {
        const A = COMBO[this.combo];
        const as = this.speedMul;
        this.t += dt * as;
        const t = this.t;
        if (t < A.wind) {
          friction = 14;
        } else if (t < A.wind + A.act) {
          if (!this.lunged) {
            this.lunged = true;
            this.vx += Math.cos(this.face) * A.lunge * wMul; this.vy += Math.sin(this.face) * A.lunge * wMul;
            if (!A.kick) FX.slash(this.x, this.y, this.face, A.arc, A.range + 6, this.swingDir, this.riposte > 0 || this.finisher ? 'gold' : 'white', 0.18, A.heavy ? 1.4 : 1);
            else FX.ring(this.x + Math.cos(this.face) * 30, this.y + Math.sin(this.face) * 30, 6, 40, 0.25, 'pale', 3);
            if (!A.kick) tryBranch(this, A.range);
          }
          let hits = 0;
          for (const e of G.enemies) {
            if (e.dead || e.spawnT > 0 || this.hitSet.has(e) || e.untouchable) continue;
            const d = Math.hypot(e.x - this.x, e.y - this.y) - e.r;
            if (d > A.range) continue;
            const ad = Math.abs(angDiff(this.face, angTo(this, e)));
            if (ad > A.arc / 2 && d > this.r + 4) continue;
            this.hitSet.add(e);
            if (e === this.finisher) { doFinisher(this, e); this.finisher = null; }
            else {
              hitEnemy(e, A.dmg * this.dmgMul, angTo(this, e), A.kb, { heavy: A.heavy, stop: A.stop });
              if (A.kick) { e.flungT = 0.7; Audio.at('kick', e); }
              else if (A.heavy) e.flungT = 0.35;
            }
            hits++;
          }
          friction = 9;
        } else if (t < A.wind + A.act + A.rec) {
          const rt = t - A.wind - A.act;
          if (this.combo < 2 && rt > A.rec * 0.15 && Input.buffered('attack', 0.32)) { this.startAttack(this.combo + 1); break; }
          if (Input.peek('dodge', 0.2) && this.st >= DODGE_COST * 0.5) { Input.buffered('dodge'); this.startDodge(); break; }
          if (rt > A.rec * 0.4 && Input.isHeld('block')) { this.state = 'move'; this.startBlock(); break; }
          if (Input.buffered('stolen', 0.15) && this.charges > 0 && this.stolen) { useStolen(this); break; }
          friction = 12;
        } else {
          this.state = 'move';
        }
        break;
      }
      case 'dodge': {
        this.t += dt;
        const k = this.t / DODGE_T;
        const sp = (460 * Math.pow(1 - Math.min(1, k), 1.6) + 50) * wMul;
        this.vx = Math.cos(this.dodgeDir) * sp; this.vy = Math.sin(this.dodgeDir) * sp;
        if (Math.random() < 0.6) FX.ghost(this.x, this.y, this.face, 'pale', 0.2, 12);
        this.trail.push({ x: this.x, y: this.y, t: 0.18 });
        if (this.t >= DODGE_T) { this.state = 'move'; }
        friction = 0;
        break;
      }
      case 'hurt': {
        this.t += dt;
        friction = 7;
        if (this.t > 0.3) this.state = 'move';
        break;
      }
      case 'stun': {
        this.t += dt;
        friction = 8;
        if (this.t > this.stunT) this.state = 'move';
        break;
      }
      case 'stolen': {
        // animación de un movimiento robado (lo maneja combat.js)
        const S = STOLEN[this.stolenUse];
        this.t += dt;
        S.update && S.update(this, dt);
        friction = this.leap ? 0 : 10;
        if (this.t >= S.dur) {
          this.state = 'move'; this.leap = null;
        }
        break;
      }
      case 'dead': {
        this.t += dt;
        friction = 6;
        break;
      }
    }
    if (friction) { const f = Math.exp(-friction * dt); this.vx *= f; this.vy *= f; }
    this.x += this.vx * dt; this.y += this.vy * dt;
    if (!this.leap) G.world.collide(this);
    else { const b = G.world.bounds; this.x = clamp(this.x, b.x0, b.x1); this.y = clamp(this.y, b.y0, b.y1); }
    for (let i = this.trail.length - 1; i >= 0; i--) { this.trail[i].t -= dt; if (this.trail[i].t <= 0) this.trail.splice(i, 1); }
  }

  // ---------- Dibujo ----------
  drawShadow(c) {
    const h = this.leap ? this.leap.h : 0;
    c.fillStyle = 'rgba(0,0,0,0.42)';
    c.beginPath(); c.ellipse(this.x + 3 + h * 0.3, this.y + 5 + h * 0.4, this.r * 1.15 * (1 - h / 200), this.r * 0.85 * (1 - h / 200), 0, 0, TAU); c.fill();
  }
  draw(c) {
    if (this.invuln > 0 && this.state === 'hurt' && Math.floor(G.time * 30) % 2) return;
    const h = this.leap ? this.leap.h : 0;
    for (const tr of this.trail) {
      c.globalAlpha = tr.t * 1.6;
      c.fillStyle = '#7d8aa8';
      c.beginPath(); c.arc(tr.x, tr.y, this.r * 0.9, 0, TAU); c.fill();
    }
    c.globalAlpha = 1;
    const fl = this.hitFlash > 0;
    c.save();
    c.translate(this.x, this.y - h);
    const sc = 1 + h / 120;
    c.scale(sc, sc);
    c.rotate(this.face);
    const r = this.r;
    const moving = this.state === 'move' && Math.hypot(this.vx, this.vy) > 30;
    // pies
    const st = Math.sin(this.stride * 2) * (moving ? 6 : 0);
    c.fillStyle = fl ? '#fff' : '#1b130d';
    c.beginPath(); c.ellipse(st, -5, 4.5, 3, 0, 0, TAU); c.ellipse(-st, 5, 4.5, 3, 0, 0, TAU); c.fill();
    // brazo con machete (lado derecho = +y local)
    let ma = 0.9; // ángulo del machete relativo al frente
    if (this.state === 'attack') {
      const A = COMBO[this.combo];
      const t = this.t, sd = this.swingDir;
      if (t < A.wind) ma = sd * (-1.25 - 0.3 * (t / A.wind));
      else if (t < A.wind + A.act) ma = sd * (-1.25 + 2.6 * ((t - A.wind) / A.act));
      else ma = sd * 1.35;
    } else if (this.blocking) ma = -1.45;
    else if (this.state === 'dodge') ma = 1.6;
    const hx = this.blocking ? 9 : 4, hy = this.blocking ? 2 : 11;
    c.save();
    c.translate(hx, hy);
    c.rotate(ma);
    // mano
    c.fillStyle = fl ? '#fff' : '#6b4a33';
    c.beginPath(); c.arc(0, 0, 3.2, 0, TAU); c.fill();
    // cacha
    c.fillStyle = '#2a1a10'; c.fillRect(-6, -1.8, 7, 3.6);
    // hoja
    c.fillStyle = fl ? '#fff' : '#9aa3ab';
    c.beginPath(); c.moveTo(1, -2.2); c.lineTo(26, -3.2); c.quadraticCurveTo(31, -2.5, 30, 1.5); c.lineTo(24, 2.6); c.lineTo(1, 2); c.closePath(); c.fill();
    c.fillStyle = 'rgba(255,255,255,0.35)'; c.fillRect(3, -2.2, 22, 1);
    c.restore();
    // ruana (poncho de lana con rayas)
    c.fillStyle = fl ? '#fff' : '#4a3122';
    c.beginPath();
    c.moveTo(r * 0.75, -r * 0.95); c.quadraticCurveTo(r * 1.05, 0, r * 0.75, r * 0.95);
    c.lineTo(-r * 0.95, r * 1.05); c.quadraticCurveTo(-r * 1.25, 0, -r * 0.95, -r * 1.05); c.closePath(); c.fill();
    if (!fl) {
      c.strokeStyle = '#6e4a2e'; c.lineWidth = 2;
      c.beginPath(); c.moveTo(-r * 0.3, -r * 1.0); c.lineTo(-r * 0.3, r * 1.0); c.stroke();
      c.strokeStyle = '#2c1c13'; c.lineWidth = 1.5;
      c.beginPath(); c.moveTo(-r * 0.6, -r * 1.02); c.lineTo(-r * 0.6, r * 1.02); c.stroke();
      // flecos
      c.strokeStyle = '#3a271b'; c.lineWidth = 1;
      c.beginPath();
      for (let i = -4; i <= 4; i++) { c.moveTo(-r * 1.08, i * 2.6); c.lineTo(-r * 1.35, i * 2.6 + Math.sin(G.time * 6 + i) * 1.2); }
      c.stroke();
    }
    // farol (mano izquierda)
    c.fillStyle = '#2a2016'; c.fillRect(3, -r - 3, 6, 6);
    c.fillStyle = '#ffcf7a'; c.fillRect(4.2, -r - 1.8, 3.6, 3.6);
    // sombrero vueltiao (visto desde arriba)
    c.fillStyle = fl ? '#fff' : '#cdbb8f';
    c.beginPath(); c.arc(1, 0, r * 0.98, 0, TAU); c.fill();
    if (!fl) {
      c.strokeStyle = '#1c1610'; c.lineWidth = 1.6;
      for (const rr of [0.82, 0.62]) { c.beginPath(); c.arc(1, 0, r * rr, 0, TAU); c.stroke(); }
      c.fillStyle = '#e2d2a6'; c.beginPath(); c.arc(1, 0, r * 0.45, 0, TAU); c.fill();
      c.strokeStyle = '#1c1610'; c.lineWidth = 1.2;
      c.beginPath(); c.arc(1, 0, r * 0.3, 0, TAU); c.stroke();
      // trenzado
      c.strokeStyle = 'rgba(30,22,14,0.55)'; c.lineWidth = 0.8;
      c.beginPath();
      for (let i = 0; i < 16; i++) { const a = (i / 16) * TAU; c.moveTo(1 + Math.cos(a) * r * 0.62, Math.sin(a) * r * 0.62); c.lineTo(1 + Math.cos(a + 0.2) * r * 0.82, Math.sin(a + 0.2) * r * 0.82); }
      c.stroke();
    }
    c.restore();
  }
  drawAdd(c) {
    const L = this.lantern;
    drawGlow(c, L.x, L.y, 120 * this.lanternFlick, 'warm', 0.16);
    drawGlow(c, L.x, L.y, 14, 'warm', 0.8);
    if (this.blocking) {
      const inWin = G.time - this.blockStart <= this.parryWin;
      c.strokeStyle = inWin ? rgba('white', 0.9) : rgba('pale', 0.35);
      c.lineWidth = inWin ? 4 : 2.5;
      c.beginPath(); c.arc(this.x, this.y, this.r + 9, this.face - 1.1, this.face + 1.1); c.stroke();
      if (inWin) drawGlow(c, this.x + Math.cos(this.face) * 14, this.y + Math.sin(this.face) * 14, 30, 'white', 0.35);
    }
    if (this.charges > 0) {
      const p = 0.5 + 0.5 * Math.sin(G.time * 5);
      drawGlow(c, this.x, this.y, 30, 'gold', 0.08 + 0.1 * p);
    }
  }
}
