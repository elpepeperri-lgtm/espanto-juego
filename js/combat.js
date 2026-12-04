// Núcleo del combate: golpes, parry/bloqueo, robo de movimientos, telegrafiado y peligros de área
import { G } from './state.js';
import { Audio } from './audio.js';
import { FX, drawGlow, rgba } from './fx.js';
import { TAU, clamp, angDiff, angTo, dist, rand, turnToward } from './util.js';
import { sneakBonus } from './stealth.js';
import { Album } from './album.js';

// ---------- utilidades ----------
export function nearestEnemy(p, range, prefAng = 0, cone = Math.PI) {
  let best = null, bs = 1e9;
  for (const e of G.enemies) {
    if (e.dead || e.spawnT > 0 || e.untouchable) continue;
    const d = Math.hypot(e.x - p.x, e.y - p.y) - e.r;
    if (d > range) continue;
    const ad = Math.abs(angDiff(prefAng, angTo(p, e)));
    if (ad > cone) continue;
    const s = d + ad * 60;
    if (s < bs) { bs = s; best = e; }
  }
  return best;
}
export const arcHit = (e, a, P, range, arc) =>
  Math.hypot(P.x - e.x, P.y - e.y) - P.r <= range && Math.abs(angDiff(a.ang, angTo(e, P))) <= arc / 2;
export const circleHit = (x, y, r, P) => Math.hypot(P.x - x, P.y - y) <= r + P.r;

// ---------- el enemigo golpea al jugador ----------
export function strikePlayer(src, o) {
  const P = G.player;
  if (!P || P.dead) return 'none';
  const sx = src.x ?? P.x, sy = src.y ?? P.y;
  const pan = Audio.panX(sx, sy);
  if (P.state === 'dodge' || (P.leap && P.invuln > 0)) {
    if (P.state === 'dodge' && G.time - P.dodgeT0 < 0.22) {
      FX.slow(0.35, 0.3); Audio.play('perfectDodge');
      FX.ring(P.x, P.y, 8, 60, 0.4, 'cyan', 3);
      P.st = Math.min(P.maxSt, P.st + 18);
      if (G.run) G.run.score += 25;
      G.tut.dodged = true;
    }
    return 'dodge';
  }
  if (P.invuln > 0) return 'none';
  const ang = o.ang ?? Math.atan2(P.y - sy, P.x - sx);
  const px = P.x + Math.cos(ang + Math.PI) * P.r, py = P.y + Math.sin(ang + Math.PI) * P.r;
  if (P.blocking && o.color !== 'red') {
    const perfect = G.time - P.blockStart <= P.parryWin;
    if (perfect) {
      const gold = o.color === 'gold';
      FX.hitstop(gold ? 0.17 : 0.11); FX.slow(0.3, gold ? 0.5 : 0.28); FX.shake(0.32);
      FX.flash(gold ? '255,205,90' : '225,235,255', gold ? 0.35 : 0.22);
      FX.burst(px, py, 26, { type: 'spark', col: gold ? 'gold' : 'white', smin: 140, smax: 460, lmin: 0.15, lmax: 0.45, zmin: 1.5, zmax: 3.2, drag: 5 });
      FX.ring(px, py, 6, 80, 0.35, gold ? 'gold' : 'white', 5);
      FX.light(px, py, 170, 1, 0.45, gold ? 'gold' : 'white');
      Audio.play('parry', { pan, gold });
      G.onParry && G.onParry(px, py, gold, ang);
      P.blockStart = -99;
      src.onParried && src.onParried(src);
      if (gold && o.steal) {
        P.steal(o.steal);
        for (let i = 0; i < 14; i++) {
          const t = i / 14;
          FX.p({ type: 'glow', col: 'gold', x: sx + (P.x - sx) * t + rand(-8, 8), y: sy + (P.y - sy) * t + rand(-8, 8), vx: rand(-30, 30), vy: rand(-30, 30), life: 0.3 + t * 0.5, size: 3, drag: 2 });
        }
      }
      if (P.healOnParry) P.hp = Math.min(P.maxHp, P.hp + P.healOnParry);
      P.riposte = 1.3;
      if (G.run) { G.run.parries++; G.run.score += gold ? 150 : 60; }
      G.tut.parried = true;
      return 'parry';
    }
    // bloqueo normal: gasta aguante, algo de daño
    P.st -= o.dmg * 2.3; P.stDelay = 0.7;
    P.hp -= o.dmg * 0.12;
    P.vx += Math.cos(ang) * (o.kb ?? 200) * 0.45; P.vy += Math.sin(ang) * (o.kb ?? 200) * 0.45;
    FX.burst(px, py, 8, { type: 'spark', col: 'pale', smin: 80, smax: 220, lmin: 0.1, lmax: 0.25, zmin: 1, zmax: 2 });
    FX.shake(0.14); FX.hitstop(0.045);
    Audio.play('block', { pan });
    if (P.st <= 0) {
      P.st = 0; P.stun(0.85);
      Audio.play('guardBreak', { pan }); FX.ring(P.x, P.y, 10, 50, 0.4, 'red', 3); FX.shake(0.3);
    }
    if (P.hp <= 0) { P.hp = 0; P.die(); }
    return 'block';
  }
  P.hurt(o.dmg, ang, o.kb ?? 200);
  if (o.stunP && !P.dead) P.stun(o.stunP);
  return 'hit';
}

// ---------- el jugador golpea a un enemigo ----------
export function hitEnemy(e, dmg, ang, kb, o = {}) {
  if (e.dead) return;
  const P = G.player;
  const crit = e.state === 'stun' || e.state === 'stagger';
  if (crit) dmg *= 1.7;
  else if (P.riposte > 0 && o.melee !== false) dmg *= 1.25;
  dmg *= sneakBonus(e);
  if (e.ghost && G.holyWater) dmg *= 2; // agua bendita del cura
  e.hp -= dmg; e.hitFlash = 0.12;
  const heavy = o.heavy || crit;
  const mass = e.mass || 1;
  const push = e.armor && !crit ? 0.25 : 1;
  e.vx += (Math.cos(ang) * kb * push) / mass; e.vy += (Math.sin(ang) * kb * push) / mass;
  if (!e.armor && !crit && e.onHurt) e.onHurt(e);
  if (e.D && e.D.onDamaged) e.D.onDamaged(e);
  if (e.boss) {
    e.poise -= dmg * (e.D.poiseMul ? e.D.poiseMul(e) : 1);
    if (e.poise <= 0 && e.state !== 'stagger' && e.state !== 'stun') { e.poise = e.maxPoise; e.stagger && e.stagger(e); }
  }
  const hx = e.x - Math.cos(ang) * e.r * 0.6, hy = e.y - Math.sin(ang) * e.r * 0.6;
  FX.burst(hx, hy, heavy ? 16 : 9, { type: 'spark', col: crit ? 'gold' : 'white', ang, spread: 0.8, smin: 120, smax: 380, lmin: 0.1, lmax: 0.3, zmin: 1.2, zmax: 2.6, drag: 6 });
  if (e.ghost) FX.burst(hx, hy, heavy ? 12 : 7, { type: 'ecto', col: e.ghostCol || 'cyan', ang, spread: 1, smin: 40, smax: 160, lmin: 0.3, lmax: 0.6, zmin: 2, zmax: 4, drag: 4 });
  else FX.burst(hx, hy, heavy ? 10 : 6, { type: 'blood', ang, spread: 0.8, smin: 60, smax: 220, lmin: 0.2, lmax: 0.5, zmin: 1.3, zmax: 2.8, drag: 6 });
  FX.shake(heavy ? 0.26 : 0.12);
  FX.hitstop(crit ? 0.13 : (o.stop ?? 0.05));
  FX.light(hx, hy, 70, 0.6, 0.15, crit ? 'gold' : 'white');
  Audio.at('hit', e, { heavy, ghost: e.ghost });
  if (crit) { Audio.at('crit', e); FX.ring(e.x, e.y, e.r, e.r + 50, 0.35, 'gold', 4); }
  G.onHit && G.onHit(hx, hy, heavy, crit, ang, e);
  if (G.run && !G.run.explore) G.run.score += Math.round(Math.min(dmg, 80));
  if (e.hp <= 0) killEnemy(e, ang);
}

export function killEnemy(e, ang = 0) {
  if (e.dead) return;
  e.dead = true; e.deathT = 0; e.atk = null;
  Audio.at('death', e, { ghost: e.ghost });
  FX.burst(e.x, e.y, e.boss ? 60 : 22, { type: e.ghost ? 'ecto' : 'blood', col: e.ghostCol || 'cyan', smin: 40, smax: e.boss ? 380 : 220, lmin: 0.3, lmax: 0.9, zmin: 2, zmax: 4.5, drag: 3 });
  FX.burst(e.x, e.y, 10, { type: 'spark', col: e.boss ? 'gold' : 'white', smin: 100, smax: 300, lmin: 0.2, lmax: 0.5 });
  if (!e.ghost) FX.decal(e.x, e.y, e.r * 1.4, 'rgba(60,5,10,0.5)', 16);
  FX.shake(e.boss ? 0.8 : 0.2);
  if (G.run && G.run.explore && !e.boss) Album.kill(e.kind);
  if (G.run) { G.run.kills++; G.run.score += G.run.explore ? Math.ceil((e.score || 100) / 45) * (G.run.coinMul || 1) : e.score || 100; }
  e.onDeath && e.onDeath(e);
}

// ---------- ataques de enemigos (telegrafiados) ----------
export function windTime(e, d) { return d.wind * (e.windMul || 1); }
export function beginAttack(e, def, extra = {}) {
  const P = G.player;
  e.atk = { def, t: 0, phase: 'wind', hit: false, ang: angTo(e, P), tx: P.x, ty: P.y, shined: false, ...extra };
  e.state = 'attack';
  const pan = Audio.panX(e.x, e.y);
  Audio.play(def.color === 'gold' ? 'teleGold' : def.color === 'red' ? 'teleRed' : 'teleWhite', { pan });
  def.start && def.start(e, e.atk);
  if (G.run && G.run.stage === 0 && G.run.loop === 0) {
    if (def.color === 'red' && !G.tut.dodged) G.tut.hint = { b: 'dodge', t: windTime(e, def) + 0.4, col: 'red' };
    else if (def.color === 'gold' && !G.tut.stole) G.tut.hint = { b: 'block', t: windTime(e, def) + 0.4, col: 'gold' };
    else if (def.color === 'white' && !G.tut.parried) G.tut.hint = { b: 'block', t: windTime(e, def) + 0.4, col: 'white' };
  }
}
export function updateAttack(e, dt) {
  const a = e.atk, d = a.def, P = G.player;
  a.t += dt;
  if (a.phase === 'wind') {
    const W = windTime(e, d);
    if (d.track && a.t < W - 0.28) { a.ang = turnToward(a.ang, angTo(e, P), dt * d.track); a.tx = P.x; a.ty = P.y; }
    e.face = a.ang;
    d.windUp && d.windUp(e, a, dt);
    if (!a.shined && a.t >= W - 0.3) { a.shined = true; Audio.at('shine', e); }
    if (a.t >= W) { a.phase = 'act'; a.t = 0; d.act_ && d.act_(e, a); }
  } else if (a.phase === 'act') {
    d.actUp && d.actUp(e, a, dt);
    if (!e.atk) return;
    if (!a.hit && d.hits && d.hits(e, a, P)) {
      a.hit = true;
      const res = strikePlayer(e, { dmg: d.dmg * (e.dmgMul || 1), color: d.color, ang: angTo(e, P), kb: d.kb ?? 200, steal: d.steal, stunP: d.stunP });
      d.onRes && d.onRes(e, a, res);
      if (!e.atk) return;
    }
    if (a.t >= d.act) { a.phase = 'rec'; a.t = 0; d.rec_ && d.rec_(e, a); }
  } else {
    d.recUp && d.recUp(e, a, dt);
    if (a.t >= d.rec * (e.recMul || 1)) {
      e.atk = null; e.state = 'chase';
      const nx = d.next ? (typeof d.next === 'function' ? d.next(e) : d.next) : null;
      if (nx) { beginAttack(e, nx); return; }
      e.cd = rand(e.cdMin ?? 1, e.cdMax ?? 2);
    }
  }
}
// interrumpir y aturdir (tras un parry)
export function stunEnemy(e, t) {
  e.atk = null; e.state = 'stun'; e.stunT = t; e.t = 0;
  FX.ring(e.x, e.y, e.r, e.r + 30, 0.4, 'white', 2);
}

// zona telegrafiada en el suelo
export function drawTelegraph(c, e) {
  const a = e.atk;
  if (!a || a.phase !== 'wind') return;
  const d = a.def, sh = d.shape;
  if (!sh) return;
  const W = windTime(e, d), k = clamp(a.t / W, 0, 1);
  const col = d.color;
  c.save();
  c.fillStyle = rgba(col, 0.07 + 0.12 * k);
  c.strokeStyle = rgba(col, 0.25 + 0.45 * k);
  c.lineWidth = 2;
  if (sh.type === 'arc') {
    const R = sh.range + e.r;
    c.beginPath(); c.moveTo(e.x, e.y); c.arc(e.x, e.y, R, a.ang - sh.arc / 2, a.ang + sh.arc / 2); c.closePath(); c.fill(); c.stroke();
    c.fillStyle = rgba(col, 0.16 * k);
    c.beginPath(); c.moveTo(e.x, e.y); c.arc(e.x, e.y, R * k, a.ang - sh.arc / 2, a.ang + sh.arc / 2); c.closePath(); c.fill();
  } else if (sh.type === 'circle') {
    const x = sh.at === 'target' ? a.tx : e.x, y = sh.at === 'target' ? a.ty : e.y;
    c.beginPath(); c.arc(x, y, sh.r, 0, TAU); c.fill(); c.stroke();
    c.fillStyle = rgba(col, 0.18 * k);
    c.beginPath(); c.arc(x, y, sh.r * k, 0, TAU); c.fill();
  } else if (sh.type === 'line') {
    c.translate(e.x, e.y); c.rotate(a.ang);
    c.fillRect(0, -sh.w / 2, sh.len, sh.w); c.strokeRect(0, -sh.w / 2, sh.len, sh.w);
    c.fillStyle = rgba(col, 0.18 * k); c.fillRect(0, -sh.w / 2, sh.len * k, sh.w);
  }
  c.restore();
}
// brillo del enemigo + anillo que se cierra justo al momento del golpe
export function drawTelegraphAdd(c, e) {
  const a = e.atk;
  if (!a) return;
  const d = a.def, W = windTime(e, d), contact = d.contact || 0;
  let rem;
  if (a.phase === 'wind') rem = W - a.t + contact;
  else if (a.phase === 'act' && a.t < contact) rem = contact - a.t;
  else return;
  const k = a.phase === 'wind' ? clamp(a.t / W, 0, 1) : 1;
  const atT = d.ringAt === 'target';
  const cx = atT ? a.tx : e.x, cy = atT ? a.ty : e.y, base = atT ? 18 : e.r + 4;
  if (a.phase === 'wind') drawGlow(c, e.x, e.y, e.r * 2.6, d.color, 0.1 + 0.28 * k);
  if (rem < 0.55) {
    const q = Math.max(0, rem / 0.55);
    c.strokeStyle = rgba(d.color, 0.95 * (1 - q * 0.6));
    c.lineWidth = 3 + (1 - q) * 2;
    c.beginPath(); c.arc(cx, cy, base + q * Math.max(e.r, 20) * 3, 0, TAU); c.stroke();
  }
  if (rem < 0.32 && rem > 0.05 && !d.noShine) {
    const wx = atT ? cx : e.x + Math.cos(a.ang) * e.r * 1.1, wy = atT ? cy : e.y + Math.sin(a.ang) * e.r * 1.1;
    const s = 10 + Math.sin((rem / 0.3) * Math.PI) * 14;
    c.fillStyle = rgba(d.color, 1);
    c.beginPath();
    c.moveTo(wx, wy - s); c.lineTo(wx + s * 0.18, wy - s * 0.18); c.lineTo(wx + s, wy); c.lineTo(wx + s * 0.18, wy + s * 0.18);
    c.lineTo(wx, wy + s); c.lineTo(wx - s * 0.18, wy + s * 0.18); c.lineTo(wx - s, wy); c.lineTo(wx - s * 0.18, wy - s * 0.18); c.closePath(); c.fill();
    drawGlow(c, wx, wy, s * 2, d.color, 0.8);
  }
}

// ---------- peligros (áreas, proyectiles) ----------
export function addHazard(h) { G.hazards.push(h); return h; }

// proyectil que se puede bloquear o devolver con parry
export function projectile(o) {
  return addHazard({
    kind: 'proj', x: o.x, y: o.y, vx: o.vx, vy: o.vy, r: o.r ?? 8, col: o.col ?? 'cyan', color: o.color ?? 'white',
    dmg: o.dmg ?? 10, life: o.life ?? 3, team: 'enemy', owner: o.owner, steal: o.steal, trail: o.trail ?? 'cyan',
    update(dt) {
      this.life -= dt;
      this.x += this.vx * dt; this.y += this.vy * dt;
      if (Math.random() < 0.7) FX.p({ type: 'glow', col: this.trail, x: this.x, y: this.y, vx: rand(-15, 15), vy: rand(-15, 15), life: 0.3, size: this.r * 0.35, drag: 3 });
      const b = G.world.bounds;
      if (this.x < b.x0 - 40 || this.x > b.x1 + 40 || this.y < b.y0 - 40 || this.y > b.y1 + 40) this.life = 0;
      if (this.team === 'enemy') {
        const P = G.player;
        if (circleHit(this.x, this.y, this.r, P)) {
          const res = strikePlayer(this, { dmg: this.dmg, color: this.color, ang: Math.atan2(this.vy, this.vx), kb: 160, steal: this.steal });
          if (res === 'parry') {
            const tg = this.owner && !this.owner.dead ? this.owner : null;
            const sp = Math.hypot(this.vx, this.vy) * 1.5;
            const an = tg ? angTo(this, tg) : Math.atan2(-this.vy, -this.vx);
            this.vx = Math.cos(an) * sp; this.vy = Math.sin(an) * sp; this.team = 'player'; this.trail = 'gold'; this.life = 2; this.dmg *= 3;
          } else if (res !== 'dodge' && res !== 'none') { this.life = 0; FX.burst(this.x, this.y, 10, { type: 'spark', col: this.trail }); }
        }
      } else {
        for (const e of G.enemies) {
          if (e.dead || e.spawnT > 0 || e.untouchable) continue;
          if (Math.hypot(e.x - this.x, e.y - this.y) < e.r + this.r) {
            hitEnemy(e, this.dmg, Math.atan2(this.vy, this.vx), 220, { heavy: true, melee: false });
            this.life = 0; FX.burst(this.x, this.y, 16, { type: 'spark', col: 'gold' }); break;
          }
        }
      }
      return this.life > 0;
    },
    drawAdd(c) {
      drawGlow(c, this.x, this.y, this.r * 4, this.trail, 0.7);
      drawGlow(c, this.x, this.y, this.r * 1.4, 'white', 0.9);
    },
    light(out) { out.push({ x: this.x, y: this.y, r: 70, a: 0.5 }); },
  });
}

// ---------- movimientos robados (versión del jugador) ----------
function enemiesNear(x, y, r) { return G.enemies.filter((e) => !e.dead && e.spawnT <= 0 && !e.untouchable && Math.hypot(e.x - x, e.y - y) < r + e.r); }
export const STOLEN = {
  alarido: {
    icon: 'scream', dur: 0.5,
    start(p) {
      Audio.play('scream'); FX.shake(0.3);
      for (let i = 0; i < 3; i++) FX.ring(p.x, p.y, 10 + i * 10, 190, 0.45 + i * 0.1, 'pale', 4);
      FX.burst(p.x, p.y, 30, { type: 'spark', col: 'pale', ang: p.face, spread: 0.7, smin: 200, smax: 480, lmin: 0.2, lmax: 0.45 });
      for (const e of enemiesNear(p.x, p.y, 190)) {
        if (Math.abs(angDiff(p.face, angTo(p, e))) > 0.9 && Math.hypot(e.x - p.x, e.y - p.y) > 50) continue;
        hitEnemy(e, 14 * p.dmgMul, angTo(p, e), 260, { heavy: true, melee: false });
        if (!e.dead) stunEnemy(e, e.boss ? 1.0 : 2.0);
      }
    },
  },
  salto: {
    icon: 'leap', dur: 0.62,
    start(p) {
      const tg = nearestEnemy(p, 330, p.face, Math.PI);
      const tx = tg ? tg.x : p.x + Math.cos(p.face) * 190, ty = tg ? tg.y : p.y + Math.sin(p.face) * 190;
      p.leap = { sx: p.x, sy: p.y, tx, ty, h: 0, landed: false };
      p.invuln = 0.62;
      Audio.play('dodge'); Audio.play('stolenUse');
    },
    update(p, dt) {
      const L = p.leap; if (!L) return;
      const k = Math.min(1, p.t / 0.46);
      p.x = L.sx + (L.tx - L.sx) * k; p.y = L.sy + (L.ty - L.sy) * k; p.vx = p.vy = 0;
      L.h = Math.sin(k * Math.PI) * 70;
      if (k >= 1 && !L.landed) {
        L.landed = true; L.h = 0; p.leap = null;
        Audio.play('boom'); FX.shake(0.6); FX.hitstop(0.08);
        FX.ring(p.x, p.y, 10, 110, 0.5, 'gold', 6); FX.ring(p.x, p.y, 10, 80, 0.4, 'rgba(200,180,140,0.6)', 8, false);
        FX.burst(p.x, p.y, 26, { type: 'dust', smin: 60, smax: 200, lmin: 0.4, lmax: 0.8, zmin: 5, zmax: 10, grow: 20, drag: 3 });
        FX.burst(p.x, p.y, 20, { type: 'spark', col: 'gold', smin: 150, smax: 400 });
        for (const e of enemiesNear(p.x, p.y, 100)) { hitEnemy(e, 42 * p.dmgMul, angTo(p, e), 380, { heavy: true, melee: false }); if (!e.dead && !e.boss) stunEnemy(e, 0.8); }
      }
    },
  },
  remolino: {
    icon: 'spiral', dur: 0.4,
    start(p) {
      const tg = nearestEnemy(p, 360, p.face, Math.PI);
      const x = tg ? tg.x : p.x + Math.cos(p.face) * 150, y = tg ? tg.y : p.y + Math.sin(p.face) * 150;
      Audio.at('whirl', x); Audio.play('stolenUse');
      addHazard({
        x, y, t: 0, life: 3.2, tick: 0,
        update(dt) {
          this.t += dt; this.tick -= dt;
          for (const e of enemiesNear(this.x, this.y, 170)) {
            const a = angTo(e, this), m = e.boss ? 0.35 : 1;
            e.vx += Math.cos(a) * 520 * m * dt; e.vy += Math.sin(a) * 520 * m * dt;
          }
          if (this.tick <= 0) { this.tick = 0.3; for (const e of enemiesNear(this.x, this.y, 70)) hitEnemy(e, 8 * G.player.dmgMul, rand(TAU), 30, { melee: false, stop: 0.02 }); }
          if (Math.random() < 0.8) FX.p({ type: 'water', x: this.x + rand(-70, 70), y: this.y + rand(-70, 70), vx: rand(-60, 60), vy: rand(-60, 60), life: 0.4, size: 2 });
          return this.t < this.life;
        },
        drawGround(c) { drawSpiral(c, this.x, this.y, 85 * Math.min(1, this.t * 3) * (this.t > this.life - 0.4 ? (this.life - this.t) / 0.4 : 1), this.t, 'rgba(120,190,255,') },
        light(out) { out.push({ x: this.x, y: this.y, r: 130, a: 0.35 }); },
      });
    },
  },
  embestida: {
    icon: 'charge', dur: 0.48,
    start(p) {
      const tg = nearestEnemy(p, 320, p.face, Math.PI);
      p.dashAng = tg ? angTo(p, tg) : p.face; p.face = p.dashAng;
      p.invuln = 0.5; p.dashHit = new Set();
      Audio.play('stolenUse'); Audio.play('growl'); FX.shake(0.2);
    },
    update(p, dt) {
      const k = p.t / 0.42;
      if (k < 1) {
        const sp = 640 * (1 - k * 0.5);
        p.vx = Math.cos(p.dashAng) * sp; p.vy = Math.sin(p.dashAng) * sp;
        FX.ghost(p.x, p.y, p.face, 'gold', 0.25, 13);
        for (const e of enemiesNear(p.x, p.y, 26)) {
          if (p.dashHit.has(e)) continue;
          p.dashHit.add(e);
          hitEnemy(e, 32 * p.dmgMul, p.dashAng, 380, { heavy: true, melee: false });
          if (!e.dead && !e.boss) stunEnemy(e, 0.7);
        }
      }
    },
  },
  doble: {
    icon: 'twins', dur: 0.35,
    start(p) {
      Audio.play('stolenUse'); Audio.play('spawn');
      const targets = G.enemies.filter((e) => !e.dead && e.spawnT <= 0 && !e.untouchable).sort((a, b) => dist(a, p) - dist(b, p));
      for (let i = 0; i < 3; i++) {
        const an = p.face + (i - 1) * 2.1;
        const sx = p.x + Math.cos(an) * 30, sy = p.y + Math.sin(an) * 30;
        const tg = targets.length ? targets[i % targets.length] : null;
        addHazard({
          x: sx, y: sy, sx, sy, tg, t: -i * 0.08, done: false,
          update(dt) {
            this.t += dt;
            if (this.t < 0) return true;
            const tx = this.tg && !this.tg.dead ? this.tg.x : this.sx + Math.cos(an) * 120, ty = this.tg && !this.tg.dead ? this.tg.y : this.sy + Math.sin(an) * 120;
            const k = Math.min(1, this.t / 0.25);
            this.x = this.sx + (tx - this.sx) * k; this.y = this.sy + (ty - this.sy) * k;
            if (k >= 1 && !this.done) {
              this.done = true;
              FX.slash(this.x, this.y, rand(TAU), 2.4, 40, 1, 'purple', 0.2);
              for (const e of enemiesNear(this.x, this.y, 40)) hitEnemy(e, 20 * G.player.dmgMul, angTo(this, e), 200, { melee: false, stop: 0.03 });
            }
            return this.t < 0.55;
          },
          drawAdd(c) {
            if (this.t < 0) return;
            const a = this.t > 0.35 ? (0.55 - this.t) / 0.2 : 1;
            drawGlow(c, this.x, this.y, 30, 'purple', 0.55 * a);
            drawGlow(c, this.x, this.y, 12, 'white', 0.5 * a);
          },
        });
      }
    },
  },
  raices: {
    icon: 'roots', dur: 0.45,
    start(p) {
      Audio.play('stolenUse');
      const a = p.face;
      for (let i = 1; i <= 12; i++) {
        const x = p.x + Math.cos(a) * i * 32, y = p.y + Math.sin(a) * i * 32;
        addHazard(rootSpike(x, y, i * 0.035, 'player'));
      }
    },
  },
};
export function useStolen(p) {
  // con fusión sale primero el ataque viejo y al terminar, el nuevo
  const first = p.fusion ? p.fusion[0] : p.stolen;
  const S = STOLEN[first];
  if (!S) return;
  if (p.fusion) { p.fusionNext = p.fusion[1]; p.fusion = null; Audio.play('slowmo'); }
  p.charges--; p.stolenUse = first; p.state = 'stolen'; p.t = 0;
  p.stopBlock && p.stopBlock();
  S.start(p);
  if (p.charges <= 0) p.stolen = p.stolen; // se conserva el ícono apagado
  G.tut.usedStolen = true;
  if (G.run) G.run.stolenUses++;
}

// raíz que brota del suelo (la usan la Madremonte y el jugador)
export function rootSpike(x, y, delay, team, o = {}) {
  return {
    x, y, t: -delay, team, hit: false, life: o.life ?? 0.9, dmg: o.dmg ?? 26, r: o.r ?? 30, color: o.color ?? 'gold', steal: o.steal,
    update(dt) {
      this.t += dt;
      if (this.t >= 0 && !this.hit) {
        this.hit = true;
        Audio.at('roots', this, {});
        FX.burst(this.x, this.y, 8, { type: 'chunk', col: '#3a2a18', smin: 60, smax: 160, lmin: 0.3, lmax: 0.6, zmin: 2, zmax: 4, drag: 4 });
        if (this.team === 'player') {
          for (const e of enemiesNear(this.x, this.y, this.r)) { hitEnemy(e, this.dmg * G.player.dmgMul, angTo(this, e), 120, { melee: false, stop: 0.03 }); if (!e.dead) stunEnemy(e, e.boss ? 0.7 : 1.6); }
        } else if (circleHit(this.x, this.y, this.r, G.player)) {
          const res = strikePlayer(this, { dmg: this.dmg, color: this.color, kb: 220, steal: this.steal, stunP: this.color === 'red' ? 0.9 : 0 });
          this.onRes && this.onRes(res);
        }
      }
      return this.t < this.life;
    },
    drawAdd(c) {
      if (this.t >= 0 || this.team === 'player') return;
      const rem = -this.t, P = G.player;
      // el anillo de tiempo solo aparece en las raíces cercanas al jugador
      if (rem < 0.5 && Math.hypot(P.x - this.x, P.y - this.y) < this.r + 60) {
        const q = rem / 0.5;
        c.strokeStyle = rgba(this.color, 0.9 * (1 - q * 0.6)); c.lineWidth = 3;
        c.beginPath(); c.arc(this.x, this.y, this.r * (0.8 + q * 1.1), 0, TAU); c.stroke();
      }
    },
    drawGround(c) {
      if (this.t < 0) {
        const k = clamp(1 + this.t / 0.9, 0, 1);
        if (k > 0) {
          c.fillStyle = rgba(this.team === 'player' ? 'gold' : this.color, 0.12 * k); c.beginPath(); c.arc(this.x, this.y, this.r, 0, TAU); c.fill();
          c.strokeStyle = rgba(this.team === 'player' ? 'gold' : this.color, 0.4 * k); c.lineWidth = 2; c.beginPath(); c.arc(this.x, this.y, this.r, 0, TAU); c.stroke();
        }
        return;
      }
      const k = this.t / this.life;
      const h = k < 0.15 ? k / 0.15 : k > 0.7 ? (1 - k) / 0.3 : 1;
      drawRoots(c, this.x, this.y, this.r * h, this.team === 'player');
    },
  };
}
export function drawRoots(c, x, y, s, lit) {
  c.save(); c.translate(x, y);
  c.fillStyle = 'rgba(0,0,0,0.4)';
  c.beginPath(); c.ellipse(4, 5, s * 0.9, s * 0.6, 0, 0, TAU); c.fill();
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * TAU + x * 0.01;
    c.save(); c.rotate(a);
    c.fillStyle = i % 2 ? '#3b2a17' : '#4d3920';
    c.beginPath(); c.moveTo(-s * 0.18, 0); c.quadraticCurveTo(s * 0.3, -s * 0.25, s * 0.95, -s * 0.05); c.lineTo(s * 0.2, s * 0.2); c.closePath(); c.fill();
    c.restore();
  }
  c.fillStyle = lit ? '#7a6a2a' : '#2e2112';
  c.beginPath(); c.arc(0, 0, s * 0.3, 0, TAU); c.fill();
  c.restore();
}
export function drawSpiral(c, x, y, r, t, colPrefix) {
  if (r <= 1) return;
  c.save(); c.translate(x, y);
  c.fillStyle = colPrefix + '0.18)';
  c.beginPath(); c.ellipse(0, 0, r, r * 0.8, 0, 0, TAU); c.fill();
  c.lineCap = 'round';
  for (let k = 0; k < 3; k++) {
    c.strokeStyle = colPrefix + (0.5 - k * 0.12) + ')';
    c.lineWidth = 3 - k * 0.7;
    c.beginPath();
    for (let i = 0; i <= 40; i++) {
      const q = i / 40, a = q * TAU * 1.6 - t * 5 + k * 2.1, rr = r * (1 - q);
      const px = Math.cos(a) * rr, py = Math.sin(a) * rr * 0.8;
      i ? c.lineTo(px, py) : c.moveTo(px, py);
    }
    c.stroke();
  }
  c.restore();
}
