// El entorno como arma: empujones contra rocas y árboles, enemigos que se lleva la quebrada, ramas que caen, y remates
import { G } from './state.js';
import { Audio } from './audio.js';
import { FX, rgba } from './fx.js';
import { hitEnemy, killEnemy, stunEnemy, addHazard } from './combat.js';
import { angDiff, angTo, rand, TAU } from './util.js';

// ¿se puede rematar? (casi muerto o aturdido)
export function finishable(e) {
  if (!e || e.dead || e.spawnT > 0 || e.untouchable) return false;
  const k = e.hp / e.maxHp;
  if (e.boss) return e.state === 'stun' && k < 0.12;
  if (e.secret || e.hunter) return e.state === 'stun' && k < 0.35;
  return k < 0.28 || e.state === 'stun';
}

export function doFinisher(P, e) {
  hitEnemy(e, 9999, angTo(P, e), 380, { heavy: true, melee: true });
  FX.slow(0.22, 0.75); FX.shake(0.6); FX.flash('255,215,120', 0.3);
  FX.ring(e.x, e.y, e.r, e.r + 120, 0.6, 'gold', 7);
  FX.burst(e.x, e.y, 30, { type: 'spark', col: 'gold', smin: 120, smax: 420, lmin: 0.2, lmax: 0.6, zmin: 1.5, zmax: 3.5, drag: 4 });
  Audio.play('finisher');
  P.hp = Math.min(P.maxHp, P.hp + 6);
  P.st = P.maxSt;
  if (G.run) G.run.score += G.run.explore ? (e.boss ? 0 : 3) : e.boss ? 1000 : 200;
  G.tut.finisher = true;
  G.onFinisher && G.onFinisher(e);
}

// después de moverse: ¿lo lanzaron contra algo o al agua?
export function afterMove(e, bx, by, dt) {
  if (!(e.flungT > 0)) return;
  e.flungT -= dt;
  const W = G.world;
  const spd = Math.hypot(e.vx, e.vy);
  // al agua honda: se lo lleva la corriente
  const deep = W.depthAt ? W.depthAt(e.x, e.y) > 0.35 : W.inWater && W.inWater(e.x, e.y, -12);
  if (!e.fly && !e.boss && deep) {
    e.flungT = 0;
    Audio.at('splash', e); Audio.at('death', e, { ghost: e.ghost });
    FX.burst(e.x, e.y, 34, { type: 'water', smin: 80, smax: 300, lmin: 0.4, lmax: 0.9, zmin: 2, zmax: 4 });
    FX.ring(e.x, e.y, e.r, e.r + 70, 0.5, 'blue', 5);
    e.swept = true;
    killEnemy(e, Math.atan2(e.vy, e.vx));
    if (G.run) G.run.score += G.run.explore ? 3 : 150;
    G.onSwept && G.onSwept(e);
    return;
  }
  // contra un árbol, una roca o una casa
  const corr = Math.hypot(e.x - bx, e.y - by);
  if (corr > 2 && spd > 120) {
    e.flungT = 0;
    const a = Math.atan2(e.vy, e.vx);
    e.vx *= -0.2; e.vy *= -0.2;
    hitEnemy(e, e.boss ? 10 : 20, a + Math.PI, 0, { heavy: true, melee: false, stop: 0.09 });
    if (!e.boss && !e.dead) stunEnemy(e, 1.5);
    Audio.at('crack', e); FX.shake(0.35);
    FX.burst(e.x + Math.cos(a) * e.r, e.y + Math.sin(a) * e.r, 16, { type: 'chunk', col: '#3a3026', smin: 60, smax: 220, lmin: 0.3, lmax: 0.7 });
    G.onSlam && G.onSlam(e.x + Math.cos(a) * e.r, e.y + Math.sin(a) * e.r);
  }
}

// cortar un árbol con el machete: cae una rama donde está el enemigo más cercano bajo la copa
const treeCD = new Map();
export function tryBranch(P, range) {
  const W = G.world; if (!W || !W.trees) return;
  let best = null, bd = 1e9;
  for (const t of W.trees) {
    if (t.house || !t.r || (t.type && t.type !== 'arbol' && t.type !== 'palma')) continue;
    const d = Math.hypot(t.x - P.x, t.y - P.y) - t.r;
    if (d > range + 12 || d > bd) continue;
    if (Math.abs(angDiff(P.face, angTo(P, t))) > 0.9) continue;
    best = t; bd = d;
  }
  if (!best || (treeCD.get(best) || -99) > G.time) return;
  treeCD.set(best, G.time + 6);
  const t = best, reach = (t.cr || 60) * 0.9 + 30;
  let tx = t.x + Math.cos(P.face) * reach * 0.6, ty = t.y + Math.sin(P.face) * reach * 0.6;
  let tgt = null, td = 1e9;
  for (const e of G.enemies) {
    if (e.dead || e.spawnT > 0 || e.fly) continue;
    const d = Math.hypot(e.x - t.x, e.y - t.y);
    if (d < reach + 60 && d < td) { td = d; tgt = e; }
  }
  if (tgt) { tx = tgt.x; ty = tgt.y; }
  Audio.at('crack', t); FX.shake(0.15);
  FX.burst(t.x, t.y, 12, { type: 'leaf', smin: 30, smax: 120, lmin: 0.6, lmax: 1.2 });
  addBranch(tx, ty, t);
  G.onChop && G.onChop();
  G.tut.branch = true;
}

function addBranch(x, y, tree) {
  const R = 52, FALL = 0.85;
  const h = addHazard({
    kind: 'branch', x, y, t: 0, tree, done: false,
    update(dt) {
      this.t += dt;
      if (!this.done && this.t >= FALL) {
        this.done = true;
        Audio.at('boom', this, {}); FX.shake(0.4);
        FX.burst(x, y, 24, { type: 'leaf', smin: 60, smax: 220, lmin: 0.5, lmax: 1.1 });
        FX.burst(x, y, 12, { type: 'chunk', col: '#4a3624', smin: 60, smax: 200, lmin: 0.3, lmax: 0.6 });
        FX.decal(x, y, R * 0.8, 'rgba(30,22,14,0.35)', 8);
        for (const e of G.enemies) {
          if (e.dead || e.spawnT > 0 || e.fly) continue;
          if (Math.hypot(e.x - x, e.y - y) < R + e.r) {
            hitEnemy(e, e.boss ? 26 : 45, Math.atan2(e.y - y, e.x - x), 200, { heavy: true, melee: false, stop: 0.1 });
            if (!e.boss && !e.dead) stunEnemy(e, 1.8);
          }
        }
        const P = G.player;
        if (P && !P.dead && Math.hypot(P.x - x, P.y - y) < R + P.r && P.state !== 'dodge' && P.invuln <= 0 && !G.god) P.hurt(14, Math.atan2(P.y - y, P.x - x), 220);
      }
      return this.t < FALL + 0.1;
    },
    drawGround(c) {
      if (this.done) return;
      const k = Math.min(1, this.t / FALL);
      c.fillStyle = rgba('red', 0.12 + k * 0.2);
      c.beginPath(); c.arc(x, y, R * (0.4 + k * 0.6), 0, TAU); c.fill();
      c.strokeStyle = rgba('red', 0.7); c.lineWidth = 2;
      c.beginPath(); c.arc(x, y, R, 0, TAU); c.stroke();
    },
  });
  G.onBranch && G.onBranch(h, FALL);
}

// empujón corriendo: lanza lejos al enemigo
export const KICK = { wind: 0.07, act: 0.12, rec: 0.34, range: 58, arc: 1.7, dmg: 7, kb: 640, lunge: 240, stop: 0.08, heavy: true, kick: true };
