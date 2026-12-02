// Flujo del juego: etapas, oleadas, jefes, mejoras y récord
import { G } from './state.js';
import { Audio } from './audio.js';
import { FX } from './fx.js';
import { World } from './world.js';
import { Player } from './player.js';
import { Input } from './input.js';
import { spawnEnemy } from './enemies.js';
import { BOSSES } from './bosses.js';
import { rand, clamp, shuffle, dist, pick } from './util.js';

export const STAGES = [
  { theme: 'monte', boss: 'patasola', waves: [[['anima', 1, { slow: true }]], [['anima', 2]], [['perro', 3]], [['espanto', 1], ['anima', 1]]] },
  { theme: 'rio', boss: 'mohan', waves: [[['perro', 2], ['fatuo', 2]], [['espanto', 1], ['fatuo', 2], ['anima', 1]], [['perro', 3], ['anima', 2], ['espanto', 1]]] },
  { theme: 'bosque', boss: 'madremonte', waves: [[['perro', 4], ['espanto', 1]], [['fatuo', 3], ['anima', 3]], [['espanto', 2], ['perro', 3], ['fatuo', 2]]] },
  { theme: 'pueblo', boss: 'tunda', waves: [[['anima', 3], ['fatuo', 1]], [['perro', 3], ['espanto', 1]], [['fatuo', 2], ['espanto', 2], ['anima', 2]]] },
  { theme: 'cienaga', boss: 'caiman', waves: [[['perro', 4], ['fatuo', 1]], [['anima', 2], ['fatuo', 3], ['espanto', 1]], [['espanto', 2], ['perro', 3], ['anima', 2]]] },
];

export const UPGRADES = {
  vida: { icon: 'heart', col: 'red', max: 3, apply(p) { p.maxHp += 25; p.hp = p.maxHp; } },
  filo: { icon: 'machete', col: 'white', max: 3, apply(p) { p.dmgMul += 0.22; } },
  aguante: { icon: 'bolt', col: 'gold', max: 3, apply(p) { p.maxSt += 25; p.stRegen += 10; p.st = p.maxSt; } },
  reflejo: { icon: 'eye', col: 'cyan', max: 2, apply(p) { p.parryWin += 0.05; } },
  morral: { icon: 'bag', col: 'orange', max: 2, apply(p) { p.maxCharges += 1; if (p.stolen) p.charges = p.maxCharges; } },
  sangre: { icon: 'drop', col: 'red', max: 2, apply(p) { p.healOnParry += 7; } },
  pluma: { icon: 'feather', col: 'pale', max: 2, apply(p) { p.speedMul += 0.1; } },
  remedio: { icon: 'herb', col: 'green', max: 9, apply(p) { p.hp = p.maxHp; G.run.herbBonus += 0.06; } },
};

function loadRecord() {
  try { const r = JSON.parse(localStorage.getItem('esp_record') || 'null'); if (r) G.record = r; } catch (e) { /* */ }
  try { G.muted = localStorage.getItem('esp_mute') === '1'; } catch (e) { /* */ }
  try { G.tut = JSON.parse(localStorage.getItem('esp_tut') || '{}'); } catch (e) { G.tut = {}; }
}
function saveRecord() {
  try { localStorage.setItem('esp_record', JSON.stringify(G.record)); localStorage.setItem('esp_tut', JSON.stringify({ parried: G.tut.parried, dodged: G.tut.dodged, stole: G.tut.stole, usedStolen: G.tut.usedStolen })); } catch (e) { /* */ }
}

export const Game = {
  init() {
    loadRecord();
    this.toTitle();
  },
  toTitle() {
    G.state = 'title';
    G.run = null; G.boss = null;
    G.world = new World('monte', Math.floor(rand(1000)));
    G.player = new Player(G.world.w / 2, G.world.h / 2);
    G.enemies.length = 0; G.hazards.length = 0; G.pickups.length = 0;
    FX.reset();
    G.cam.x = G.player.x; G.cam.y = G.player.y;
    G.timeScale = 1; G.slowT = 0; G.hitstop = 0; G.fade = 1;
    Audio.setMode('title'); Audio.setRain(G.world.rainAmt);
  },
  newRun() {
    G.run = {
      stage: 0, loop: 0, wave: 0, phase: 'intro', timer: 1.2, score: 0, kills: 0, parries: 0, hitsTaken: 0, noHit: 0,
      stolenUses: 0, bossesBeaten: 0, ups: {}, choices: null, upT: 0, deadT: 0, newRecord: false, herbBonus: 0, thunderT: rand(8, 14),
    };
    G.player = new Player(750, 500);
    if (G.debug && G.debugStage != null) { G.run.stage = G.debugStage % STAGES.length; G.run.loop = Math.floor(G.debugStage / STAGES.length); }
    Input.clearAll();
    this.startStage();
  },
  stageDef() { return G.run ? STAGES[G.run.stage] : null; },
  lv() {
    const R = G.run;
    const k = R.loop, s = R.stage;
    return { hp: 1 + 0.5 * k + 0.1 * s, dmg: 1 + 0.3 * k + 0.07 * s, wind: Math.max(0.62, 1 - 0.11 * k - 0.02 * s) };
  },
  startStage() {
    const R = G.run, st = this.stageDef();
    G.world = new World(st.theme, Math.floor(rand(100000)));
    const P = G.player;
    P.x = G.world.w / 2; P.y = G.world.h / 2; P.vx = P.vy = 0; P.state = 'move'; P.leap = null;
    P.st = P.maxSt;
    G.enemies.length = 0; G.hazards.length = 0; G.pickups.length = 0; G.boss = null;
    FX.reset();
    G.cam.x = P.x; G.cam.y = P.y;
    R.wave = 0; R.phase = 'intro'; R.timer = 1.4;
    G.state = 'play'; G.fade = 1; G.timeScale = 1; G.slowT = 0;
    Audio.setMode('explore'); Audio.setRain(G.world.rainAmt); Audio.setIntensity(0);
  },
  spawnWave(i) {
    const st = this.stageDef(), lv = this.lv();
    let delay = 0;
    const extra = G.run.loop > 0 ? 1 : 0;
    for (const [kind, n0, opts] of st.waves[i]) {
      const n = n0 + (extra && kind !== 'espanto' ? 1 : 0);
      for (let k = 0; k < n; k++) {
        const pos = this.spawnPos();
        spawnEnemy(kind, pos.x, pos.y, lv, { ...(opts || {}), spawnT: 0.9 + delay });
        delay += 0.35;
      }
    }
    Audio.play('wave');
    Audio.setIntensity(i / st.waves.length);
  },
  spawnPos() {
    const P = G.player, b = G.world.bounds;
    for (let tries = 0; tries < 40; tries++) {
      const a = rand(Math.PI * 2), d = rand(230, 380);
      const x = clamp(P.x + Math.cos(a) * d, b.x0 + 30, b.x1 - 30), y = clamp(P.y + Math.sin(a) * d, b.y0 + 30, b.y1 - 30);
      if (Math.hypot(x - P.x, y - P.y) < 180) continue;
      if (G.world.trees.some((t) => t.r && Math.hypot(t.x - x, t.y - y) < t.r + 24)) continue;
      return { x, y };
    }
    return { x: b.x0 + 60, y: b.y0 + 60 };
  },
  pause() { if (G.state === 'play') { G.state = 'pause'; Input.clearAll(); } },
  resume() { if (G.state === 'pause') { G.state = 'play'; Input.clearAll(); } },
  chooseUpgrade(id) {
    const R = G.run;
    UPGRADES[id].apply(G.player);
    R.ups[id] = (R.ups[id] || 0) + 1;
    Audio.play('select');
    R.stage++;
    if (R.stage >= STAGES.length) { R.stage = 0; R.loop++; }
    this.startStage();
  },
  offerUpgrades() {
    const R = G.run;
    const pool = Object.keys(UPGRADES).filter((k) => (R.ups[k] || 0) < UPGRADES[k].max);
    R.choices = shuffle(pool).slice(0, 3);
    R.upT = G.realTime;
    G.state = 'upgrade';
    Input.clearAll();
  },
  onBossDead(b) {
    const R = G.run;
    R.phase = 'bossDead'; R.timer = 3;
    R.bossesBeaten++;
    R.score += 2500 * (R.loop + 1);
    FX.slow(0.2, 1.4); FX.flash('255,230,180', 0.6);
    G.world.darkBoost = 0.6;
    Audio.play('victory'); Audio.setMode('none');
    G.player.hp = Math.min(G.player.maxHp, G.player.hp + G.player.maxHp * 0.35);
  },
  gameOver() {
    const R = G.run;
    G.state = 'dead'; R.deadT = 0;
    if (R.score > G.record.score) { G.record.score = R.score; G.record.stage = R.bossesBeaten; R.newRecord = true; }
    saveRecord();
    Audio.setMode('none');
  },

  update(dt) {
    const R = G.run, P = G.player, W = G.world;
    W.update(dt);
    if (G.state === 'title') {
      G.cam.x = W.w / 2 + Math.sin(G.realTime * 0.07) * 160; G.cam.y = W.h / 2 + Math.cos(G.realTime * 0.05) * 90;
      P.face += dt * 0.15;
      FX.update(dt);
      return;
    }
    if (!R) return;
    if (G.state === 'dead') { R.deadT += dt; FX.update(dt); this.updateWorld(dt); return; }
    if (G.state !== 'play') return;

    P.update(dt);
    this.updateWorld(dt);
    if (G.tut.hint) G.tut.hint.t -= dt;

    // recoger hierbas
    for (let i = G.pickups.length - 1; i >= 0; i--) {
      const h = G.pickups[i];
      h.t += dt;
      if (Math.hypot(h.x - P.x, h.y - P.y) < 26 && !P.dead) {
        P.hp = Math.min(P.maxHp, P.hp + 18); G.pickups.splice(i, 1);
        Audio.play('pickup'); FX.ring(P.x, P.y, 6, 40, 0.4, 'green', 3); FX.burst(P.x, P.y, 10, { type: 'glow', col: 'green', smin: 30, smax: 90, lmin: 0.3, lmax: 0.6, zmin: 2, zmax: 3 });
      } else if (h.t > 14) G.pickups.splice(i, 1);
    }

    if (P.dead) R.phase = 'dying';
    R.timer -= dt;
    const alive = G.enemies.filter((e) => !e.dead).length;
    switch (R.phase) {
      case 'intro':
        if (R.timer <= 0) { this.spawnWave(R.wave); R.phase = 'fight'; }
        break;
      case 'fight':
        if (alive === 0) { R.phase = 'clear'; R.timer = 1.3; }
        break;
      case 'clear':
        if (R.timer <= 0) {
          R.wave++;
          if (R.wave < this.stageDef().waves.length) { this.spawnWave(R.wave); R.phase = 'fight'; }
          else { R.phase = 'bossIntro'; R.timer = 3.0; this.spawnBoss(); }
        }
        break;
      case 'bossIntro':
        if (R.timer <= 0) { R.phase = 'boss'; if (G.boss) G.boss.introT = 0; }
        break;
      case 'boss':
        if (G.boss && G.boss.dead) {
          for (const e of G.enemies) if (!e.dead) { e.dead = true; e.deathT = 0; }
          G.hazards.length = 0;
          W.fogTarget = W.T.fog;
          this.onBossDead(G.boss);
          break;
        }
        R.thunderT -= dt;
        if (R.thunderT <= 0 && W.rainAmt > 0.3) {
          R.thunderT = rand(9, 16);
          FX.flash('190,205,255', 0.32); W.darkBoost = 0.55;
          Audio.play('thunder', { delay: 0.5 });
        }
        break;
      case 'bossDead':
        if (R.timer <= 0) this.offerUpgrades();
        break;
      case 'dying':
        break;
    }
    if (P.dead && P.t > 1.6 && G.state === 'play') this.gameOver();
  },
  spawnBoss() {
    const st = this.stageDef();
    const B = BOSSES[st.boss];
    if (!B) { R_skip(); return; }
    const P = G.player;
    const pos = { x: clamp(P.x + (P.x < G.world.w / 2 ? 260 : -260), 200, G.world.w - 200), y: clamp(P.y - 40, 200, G.world.h - 200) };
    const b = B.create(pos.x, pos.y, this.lv());
    G.enemies.push(b);
    G.boss = b;
    b.introT = 3.0;
    Audio.setMode('boss');
  },
  updateWorld(dt) {
    const P = G.player;
    for (const e of G.enemies) e.update(dt);
    // separación entre enemigos y con el jugador
    const E = G.enemies;
    for (let i = 0; i < E.length; i++) {
      const a = E[i];
      if (a.dead || a.spawnT > 0) continue;
      for (let j = i + 1; j < E.length; j++) {
        const b = E[j];
        if (b.dead || b.spawnT > 0) continue;
        const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy), m = a.r + b.r + 2;
        if (d < m && d > 0.01) { const k = (m - d) / 2 / d; a.x -= dx * k; a.y -= dy * k; b.x += dx * k; b.y += dy * k; }
      }
      if (!P.dead && !P.leap && !a.untouchable) {
        const dx = P.x - a.x, dy = P.y - a.y, d = Math.hypot(dx, dy), m = a.r + P.r;
        if (d < m && d > 0.01) { const k = (m - d) / d; const wa = a.boss ? 0.15 : 0.5; a.x -= dx * k * wa; a.y -= dy * k * wa; P.x += dx * k * (1 - wa); P.y += dy * k * (1 - wa); }
      }
    }
    for (let i = E.length - 1; i >= 0; i--) {
      const e = E[i];
      if (e.dead && e.deathT > 0.6 && !e.boss) {
        if (!e.dropped && Math.random() < 0.16 + (G.run ? G.run.herbBonus : 0)) G.pickups.push({ x: e.x, y: e.y, t: 0 });
        E.splice(i, 1);
      }
    }
    for (let i = G.hazards.length - 1; i >= 0; i--) if (!G.hazards[i].update(dt)) G.hazards.splice(i, 1);
    FX.update(dt);
    // cámara
    let tx = P.x + Math.cos(P.face) * 30, ty = P.y + Math.sin(P.face) * 30;
    const B = G.boss;
    if (B && !B.dead) {
      if (G.run && G.run.phase === 'bossIntro') { tx = B.x; ty = B.y; }
      else if (dist(B, P) < 520 && !B.hidden) { tx = tx * 0.72 + B.x * 0.28; ty = ty * 0.72 + B.y * 0.28; }
    }
    const k = 1 - Math.exp(-dt * 5);
    G.cam.x += (tx - G.cam.x) * k; G.cam.y += (ty - G.cam.y) * k;
    const vw = G.W / G.zoom / 2, vh = G.H / G.zoom / 2, W = G.world;
    G.cam.x = vw * 2 >= W.w ? W.w / 2 : clamp(G.cam.x, vw, W.w - vw);
    G.cam.y = vh * 2 >= W.h ? W.h / 2 : clamp(G.cam.y, vh, W.h - vh);
  },
};
function R_skip() {
  // si un jefe aún no existe, se pasa directo a las mejoras
  Game.offerUpgrades();
}
