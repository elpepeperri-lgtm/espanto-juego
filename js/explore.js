// Mundo abierto (fase A): la vereda con día y noche, aceite del farol, clima, objetos, gente, fogón y la Patasola
import { G } from './state.js';
import { Audio } from './audio.js';
import { FX } from './fx.js';
import { Input } from './input.js';
import { Player } from './player.js';
import { spawnEnemy } from './enemies.js';
import { BOSSES } from './bosses.js';
import { Game } from './game.js';
import { Vereda, M, ZONES, BRIDGE } from './vereda.js';
import { Fire } from './fire.js';
import { Nights } from './nights.js';
import { Intro, introDone } from './intro.js';
import { Cuento, CUENTO_POS } from './cuento.js';
import { Tejo } from './tejo.js';
import { Sustos } from './sustos.js';
import { Album } from './album.js';
import { Fiesta } from './fiesta.js';
import { Mirador } from './mirador.js';
import { Viaje } from './viaje.js';
import { Ritmo } from './ritmo.js';
import { rand, clamp, mulberry32 } from './util.js';

const DAY_LEN = 840;            // 14 min por día
const SAVE_KEY = 'espanto-vereda-v1';
const P0 = ZONES.pueblo;
export const SPOTS = {
  fogon: { x: (P0.x + 2) * M, y: (P0.y + 2) * M },
  spawn: { x: (P0.x + 2) * M, y: (P0.y + 6) * M },
  madre: { x: (P0.x - 15) * M, y: (P0.y - 8) * M, face: 0.49 },
  tendero: { x: (P0.x - 3) * M, y: (P0.y - 15) * M },
  lair: { x: 50 * M, y: 200 * M },
  kid: { x: 44 * M, y: 206 * M },
  chest: { x: ZONES.orilla.x * M, y: ZONES.orilla.y * M },
  chest2: { x: 334 * M, y: 150 * M },
  mohan: { x: 288 * M, y: 128 * M },
  herrero: { x: (P0.x + 8) * M, y: (P0.y - 15) * M },
  curandera: { x: (P0.x + 17) * M, y: (P0.y + 10) * M },
  lure: { x: 188 * M, y: 146 * M },
  tunda: { x: 205 * M, y: 95 * M },
  plates: { x: 228 * M, y: 104 * M },
  chest3: { x: 228 * M, y: 113 * M },
  madremonte: { x: 105 * M, y: 22 * M },
  santuario: { x: 240 * M, y: 25 * M },
  caiman: { x: 322 * M, y: 62 * M },
  minero: { x: 340 * M, y: 62 * M },
  cementerio: { x: 200 * M, y: 250 * M },
  establo: { x: (P0.x - 12) * M, y: (P0.y + 12) * M },
  cabrera: { x: (P0.x - 20) * M, y: (P0.y + 7) * M },
  cura: { x: P0.x * M, y: (P0.y - 19.5) * M },
  cabra: { x: 72 * M, y: 150 * M },
  cueva: { x: 350 * M, y: 56 * M },
  puente: { x: BRIDGE.x * M, y: BRIDGE.y * M },
};
const CLIMB = 6.2, LEAP_MAX = 9.5;

function walkFree(W, x, y) { return W.cell(x, y) === 0; }

export const Explore = {
  world: null, items: [], npcs: [], save: null,

  init() {
    try { G.muted = localStorage.getItem('esp_mute') === '1'; } catch (e) { /* */ }
    try { G.tut = JSON.parse(localStorage.getItem('esp_tut') || '{}'); } catch (e) { G.tut = {}; }
    this.world = new Vereda(7);
    this.buildTrapiche();
    this.buildDoors();
    Viaje.init(this.world, SPOTS);
    this.buildGates();
    this.buildCave();
    this.makeItems();
    this.makeFootprints();
    this.toTitle();
  },
  stageDef() { return null; },
  lv() { const n = G.run ? G.run.nights : 0, k = G.run ? Nights.lvMul(G.run) : 1; return { hp: (1 + n * 0.12) * k, dmg: (1 + n * 0.08) * k, wind: Math.max(0.75, 1 - n * 0.03) }; },

  // ---------- objetos del mundo (siempre los mismos, por semilla) ----------
  makeItems() {
    const W = this.world, R = mulberry32(4242), out = [];
    const put = (type, n, zoneFilter) => {
      let tries = 0;
      while (n > 0 && tries++ < n * 60) {
        const x = (6 + R() * 348) * M, y = (6 + R() * 248) * M;
        if (!walkFree(W, x, y)) continue;
        const z = W.zoneAt(x, y);
        if (zoneFilter && !zoneFilter(z)) continue;
        if (Math.hypot(x / M - P0.x, y / M - P0.y) < 26) continue;
        out.push({ id: out.length, type, x, y });
        n--;
      }
    };
    put('oil', 26); put('herb', 34); put('coin', 50);
    out.push({ id: out.length, type: 'chest', x: SPOTS.chest.x, y: SPOTS.chest.y });
    out.push({ id: out.length, type: 'chest', x: SPOTS.chest2.x, y: SPOTS.chest2.y, n: 2 });
    out.push({ id: out.length, type: 'chest', x: SPOTS.chest3.x, y: SPOTS.chest3.y, n: 3 });
    out.push({ id: out.length, type: 'chest', x: SPOTS.santuario.x, y: SPOTS.santuario.y, n: 4 });
    out.push({ id: out.length, type: 'chest', x: SPOTS.cueva.x, y: SPOTS.cueva.y, n: 5 });
    // velas para el cura: repartidas por la vereda
    const snap = (xm, ym) => { for (let r = 0; r < 12; r++) for (let a = 0; a < 8; a++) { const x = (xm + Math.cos(a * 0.785) * r) * M, y = (ym + Math.sin(a * 0.785) * r) * M; if (walkFree(W, x, y)) return { x, y }; } return { x: xm * M, y: ym * M }; };
    for (const [xm, ym] of [[75, 178], [90, 74], [215, 122], [283, 160], [205, 244]]) { const s = snap(xm, ym); out.push({ id: out.length, type: 'vela', x: s.x, y: s.y }); }
    this.items = out;
  },
  // huellas de una sola pata: del puente hasta la guarida (se ven con el farol)
  // frente de cada puerta (la gente se para ahí, bien en el suelo) y lugares de la plaza
  buildDoors() {
    const W = this.world;
    this.doors = W.houses.map((h) => { const dx = P0.x * M - h.x, dy = P0.y * M - h.y, L = Math.hypot(dx, dy) || 1; const k = ((h.d || 5) / 2 + 1.5) * M; return { x: h.x + dx / L * k, y: h.y + dy / L * k, face: Math.atan2(dy, dx) }; });
    const D = this.doors;
    Object.assign(SPOTS, {
      madre: D[0], tendero: D[1], herrero: D[2], barrendera: D[3], curandera: D[5], cabrera: D[7],
      banco: { x: (P0.x - 5) * M, y: (P0.y + 6) * M, face: -Math.PI / 2 },
      arriero: { x: SPOTS.establo.x + 2.2 * M, y: SPOTS.establo.y + 0.5 * M, face: Math.PI },
      nino: { x: (P0.x + 6) * M, y: (P0.y + 4) * M, face: Math.PI },
      gallinas: { x: D[3].x + 2 * M, y: D[3].y + 1.5 * M },
      potrero: { x: (P0.x + 30) * M, y: (P0.y + 8) * M },
      perroCasa: { x: (P0.x + 4.5) * M, y: (P0.y + 0.5) * M },
    });
  },
  // trapiche del cafetal: cerco de piedras con una puerta que solo abren tres pisadas a la vez
  buildTrapiche() {
    const W = this.world, c = SPOTS.chest3, n = 14;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      if (Math.abs(Math.atan2(Math.sin(a + Math.PI / 2), Math.cos(a + Math.PI / 2))) < 0.3) continue; // hueco al norte para la puerta
      W.add({ type: 'roca', x: c.x + Math.cos(a) * 3.6 * M, y: c.y + Math.sin(a) * 3.6 * M, r: 0.9 * M, sz: 1.2, rot: i, v: (i * 0.37) % 1 });
    }
    this.door = W.add({ type: 'puerta', x: c.x, y: c.y - 3.6 * M, r: 1.1 * M });
    W.gates.push({ x: SPOTS.plates.x, y: SPOTS.plates.y, need: 'doble' });
    this.plates = [0, 1, 2].map((i) => ({ x: SPOTS.plates.x + Math.cos(i * 2.094 - Math.PI / 2) * 3 * M, y: SPOTS.plates.y + Math.sin(i * 2.094 - Math.PI / 2) * 3 * M, on: 0 }));
    G.plates = this.plates;
  },
  // cercos con puerta que se abre con un ataque robado: muro del santuario (raíces) y barricada del cementerio (embestida)
  buildGates() {
    const W = this.world;
    const ring = (c, rad, n, type, sz, gapA) => {
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2;
        const da = Math.atan2(Math.sin(a - gapA), Math.cos(a - gapA));
        if (Math.abs(da) < Math.PI / n + 0.05) continue;
        W.add({ type, x: c.x + Math.cos(a) * rad * M, y: c.y + Math.sin(a) * rad * M, r: (type === 'roca' ? 1 : 0.5) * M, sz, rot: i, v: (i * 0.37) % 1 });
      }
      return { x: c.x + Math.cos(gapA) * rad * M, y: c.y + Math.sin(gapA) * rad * M };
    };
    const g1 = ring(SPOTS.santuario, 4, 16, 'roca', 1.4, Math.PI / 2);
    const g2 = ring(SPOTS.cementerio, 8, 30, 'cerca', 1, -Math.PI / 2);
    this.gates2 = [
      { need: 'raices', key: 'muro', obj: W.add({ type: 'muro', x: g1.x, y: g1.y, r: 1.4 * M }), q: 'muro' },
      { need: 'embestida', key: 'barricada', obj: W.add({ type: 'barricada', x: g2.x, y: g2.y, r: 1.2 * M }), q: 'barricada' },
    ];
    W.gates.push({ x: g1.x, y: g1.y, need: 'raices' });
    G.gates2 = this.gates2;
  },
  // la cueva: bóveda de piedra con entrada hacia el río
  buildCave() {
    const W = this.world, c = SPOTS.cueva, n = 22, gap = 2.6;
    // adentro no crecen árboles
    const inside = (o) => Math.hypot(o.x - c.x, o.y - c.y) < 10.5 * M;
    W.objs = W.objs.filter((o) => !inside(o));
    for (const [k, arr] of W.grid) W.grid.set(k, arr.filter((o) => !inside(o)));
    W.trees = W.trees.filter((o) => !inside(o));
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2, da = Math.atan2(Math.sin(a - gap), Math.cos(a - gap));
      if (Math.abs(da) < 0.32) continue;
      W.add({ type: 'cuevaRoca', x: c.x + Math.cos(a) * 9 * M, y: c.y + Math.sin(a) * 9 * M, r: 1.4 * M });
    }
    G.caveGap = gap;
  },
  openGate(g, silent) {
    if (g.open) return;
    const W = this.world, d = g.obj;
    g.open = true; d.r = 0;
    const a = W.grid.get(W.key(d.x, d.y)); if (a && a.indexOf(d) >= 0) a.splice(a.indexOf(d), 1);
    if (G.run) G.run.quest[g.q] = 1;
    if (!silent) {
      Audio.play(g.need === 'raices' ? 'roots' : 'crack'); Audio.play('boom'); FX.shake(0.5);
      FX.burst(d.x, d.y, 30, { type: 'chunk', col: g.need === 'raices' ? '#3a2a18' : '#5a4028', smin: 80, smax: 260, lmin: 0.4, lmax: 0.9 });
      this.write();
    }
  },
  tryGate(P) {
    for (const g of this.gates2) {
      if (g.open || !P.abilities[g.need]) continue;
      if (Math.hypot(P.x - g.obj.x, P.y - g.obj.y) > 7 * M) continue;
      P.state = 'stolen'; P.stolenUse = g.need; P.dodgeT0 = G.time; P.t = 0;
      P.face = Math.atan2(g.obj.y - P.y, g.obj.x - P.x);
      if (g.need === 'embestida') { P.vx = Math.cos(P.face) * 420; P.vy = Math.sin(P.face) * 420; }
      Audio.play('stolenUse');
      setTimeout(() => this.openGate(g), 350);
      return true;
    }
    return false;
  },
  openDoor(silent) {
    const W = this.world, d = this.door; if (!d || d.open) return;
    d.open = true; d.r = 0;
    const a = W.grid.get(W.key(d.x, d.y)); if (a) a.splice(a.indexOf(d), 1);
    for (const p of this.plates) p.on = 1;
    if (!silent) { Audio.play('crack'); Audio.play('steal'); FX.shake(0.4); }
  },
  makeFootprints() {
    const pts = [], R = mulberry32(77);
    const path = [[BRIDGE.x - 10, BRIDGE.y + 2], [105, 178], [86, 188], [68, 192], [SPOTS.lair.x / M + 3, SPOTS.lair.y / M]];
    for (let i = 0; i < path.length - 1; i++) {
      const [ax, ay] = path[i], [bx, by] = path[i + 1], L = Math.hypot(bx - ax, by - ay), n = Math.floor(L / 1.6);
      const a = Math.atan2(by - ay, bx - ax);
      for (let k = 0; k < n; k++) { const t = k / n; pts.push({ x: (ax + (bx - ax) * t + (R() - 0.5) * 0.6) * M, y: (ay + (by - ay) * t + (R() - 0.5) * 0.6) * M, a: a + (R() - 0.5) * 0.4 }); }
    }
    G.footprints = pts;
  },

  // ---------- guardado ----------
  load() { try { return JSON.parse(localStorage.getItem(SAVE_KEY) || 'null'); } catch (e) { return null; } },
  write() {
    const R = G.run, P = G.player; if (!R || !P) return;
    const s = {
      clock: G.clock, day: R.day, nights: R.nights, coins: R.score, oil: P.oil, maxHp: P.maxHp, abil: P.abilities,
      quest: R.quest, picked: [...R.picked], fog: btoa(String.fromCharCode(...R.fog)), dmgMul: P.dmgMul, parryWin: P.parryWin, maxCharges: P.maxCharges, heal: P.healOnParry,
    };
    try { localStorage.setItem(SAVE_KEY, JSON.stringify(s)); localStorage.setItem('esp_tut', JSON.stringify(G.tut)); } catch (e) { /* */ }
    G.savedT = 2;
  },

  toTitle() {
    G.state = 'title'; G.run = null; G.boss = null;
    G.world = this.world;
    G.player = new Player(SPOTS.spawn.x, SPOTS.spawn.y);
    G.player.oil = 100;
    G.enemies.length = 0; G.hazards.length = 0; G.pickups.length = 0;
    this.npcs = []; G.npcs = this.npcs;
    FX.reset();
    G.cam.x = G.player.x; G.cam.y = G.player.y;
    G.clock = 0.7; G.isNight = true;
    G.timeScale = 1; G.slowT = 0; G.hitstop = 0; G.fade = 1;
    Audio.setMode('title'); Audio.setRain(this.world.rainAmt);
  },

  newRun(fresh = false) {
    const s = fresh ? null : this.load();
    const W = this.world;
    const P = new Player(SPOTS.spawn.x, SPOTS.spawn.y);
    P.oil = s ? s.oil : 100; P.abilities = s ? s.abil || {} : {};
    if (s) { P.maxHp = s.maxHp || 100; P.hp = P.maxHp; P.dmgMul = s.dmgMul || 1; P.parryWin = s.parryWin || 0.2; P.maxCharges = s.maxCharges || 1; P.healOnParry = s.heal || 0; }
    G.player = P;
    const fog = new Uint8Array(90 * 65);
    if (s && s.fog) { const b = atob(s.fog); for (let i = 0; i < Math.min(b.length, fog.length); i++) fog[i] = b.charCodeAt(i); }
    G.run = {
      explore: true, phase: 'fight', score: s ? s.coins : 0, day: s ? s.day : 1, nights: s ? s.nights : 0,
      quest: s ? s.quest : { kid: 0, chest: 0 }, picked: new Set(s ? s.picked : []), fog,
      spawnT: 8, weatherT: rand(90, 160), thunderT: rand(8, 14), hopT: 10, restT: 0, shopT: 0, deadT: 0, wasNight: false,
      kills: 0, parries: 0, hitsTaken: 0, noHit: 0, stolenUses: 0, bossesBeaten: s && s.quest && s.quest.kid >= 2 ? 1 : 0, herbBonus: 0,
      timer: 0, upT: 0,
    };
    G.clock = s ? s.clock : 0.535; // empieza al atardecer: luz dorada y llega la noche
    G.enemies.length = 0; G.hazards.length = 0; G.pickups.length = 0; G.boss = null;
    this.makeNpcs();
    if (G.run.quest.trapiche) this.openDoor(true);
    for (const g of this.gates2) { if (G.run.quest[g.q]) this.openGate(g, true); }
    G.goldMachete = !!G.run.quest.chest3;
    const qq = G.run.quest;
    G.goat = { x: qq.cabra === 2 ? SPOTS.cabrera.x + 50 : qq.cabra === 1 ? P.x + 40 : SPOTS.cabra.x, y: qq.cabra === 2 ? SPOTS.cabrera.y + 20 : qq.cabra === 1 ? P.y + 40 : SPOTS.cabra.y, vx: 0, vy: 0, face: 0, r: 10, goat: true };
    G.holyWater = !!qq.cura; G.crystalLantern = !!qq.chest5;
    // animales del pueblo: vacas en el potrero y el perro que te acompaña un rato
    G.cows = [0, 1, 2].map((i) => ({ x: SPOTS.potrero.x + (i - 1) * 3 * M, y: SPOTS.potrero.y + (i % 2) * 2 * M, face: i * 2, vx: 0, vy: 0, graze: 1, t: i * 3, r: 34 }));
    G.vdog = { x: SPOTS.perroCasa.x, y: SPOTS.perroCasa.y, face: 2.4, vx: 0, vy: 0, state: 'echado', t: 0, cool: 0, r: 10 };
    G.mule = { x: SPOTS.establo.x, y: SPOTS.establo.y, face: 0, vx: 0, vy: 0, state: 'idle', r: 20 };
    if (G.run.quest.sombreron) P.armorMul = 0.85;
    if (G.run.quest.silbon) P.speedMul = 1.15;
    FX.reset();
    G.cam.x = P.x; G.cam.y = P.y;
    W.rainAmt = 0.15; W.fogTarget = 1;
    Fire.init(W);
    G.onChop = () => { if (G.run && !G.run.quest.madre) { G.run.anger = (G.run.anger || 0) + 1; Audio.play('creak'); } };
    G.endT = G.run.quest.final ? 99 : 0;
    G.state = 'play'; G.fade = 1; G.timeScale = 1; G.slowT = 0;
    Input.clearAll();
    Audio.setMode('explore'); Audio.setRain(W.rainAmt); Audio.setIntensity(0);
    if (G.fiesta) Fiesta.end(this); G.intro = null; G.mirador = null; G.guia = null; G.lastEvent = undefined; G.lampK = 1;
    // partida nueva por primera vez: el inicio con la fiesta y la Patasola
    if (!s && !introDone() && !G.noIntro) { G.run.weatherT = 240; Intro.start(this, { lair: SPOTS.lair, kid: SPOTS.kid }); }
  },

  makeNpcs() {
    const q = G.run.quest;
    const mk = (o) => ({ npc: true, vx: 0, vy: 0, face: Math.PI / 2, r: 12, ...o });
    this.npcs = [
      mk({ id: 'cabrera', dress: 'cabrera', female: true, x: SPOTS.cabrera.x, y: SPOTS.cabrera.y, face: SPOTS.cabrera.face, anim: q.cabra >= 2 ? 'Idle_Talking_Loop' : 'Idle_Loop' }),
      mk({ id: 'cura', dress: 'cura', x: SPOTS.cura.x, y: SPOTS.cura.y, face: Math.PI / 2, anim: 'Idle_Loop', priest: true }),
      mk({ id: 'madre', dress: 'madre', female: true, x: SPOTS.madre.x, y: SPOTS.madre.y, face: SPOTS.madre.face, anim: q.kid >= 3 ? 'Idle_Talking_Loop' : 'Idle_Loop' }),
      mk({ id: 'tendero', dress: 'tendero', x: SPOTS.tendero.x, y: SPOTS.tendero.y, face: SPOTS.tendero.face, anim: 'Idle_Loop' }),
      // gente que le da vida al pueblo
      mk({ id: 'abuelo', dress: 'abuelo', x: SPOTS.banco.x, y: SPOTS.banco.y, face: SPOTS.banco.face, anim: 'Sitting_Idle_Loop', calm: true }),
      mk({ id: 'barrendera', dress: 'senora', female: true, x: SPOTS.barrendera.x, y: SPOTS.barrendera.y, face: SPOTS.barrendera.face + 1.2, anim: 'Idle_Loop', calm: true, broom: true }),
      mk({ id: 'arriero', dress: 'arriero', x: SPOTS.arriero.x, y: SPOTS.arriero.y, face: SPOTS.arriero.face, anim: 'Idle_Talking_Loop' }),
      // la abuela: de noche se sienta junto al fogón a contar con sombras en la sábana
      mk({ id: 'abuela', dress: 'abuela', female: true, x: CUENTO_POS.abuela.x, y: CUENTO_POS.abuela.y, face: 2.0, anim: 'Sitting_Idle_Loop', calm: true, hidden: true }),
      mk({ id: 'ninoplaza', dress: 'nino', kid: true, x: SPOTS.nino.x, y: SPOTS.nino.y, face: SPOTS.nino.face, anim: 'Dance_Loop' }),
    ];
    // el niño: perdido en la guarida, siguiéndote, o ya en casa
    if (q.caiman) this.npcs.push(mk({ id: 'minero', dress: 'minero', x: SPOTS.minero.x, y: SPOTS.minero.y, anim: q.minero ? 'Sitting_Idle_Loop' : 'Idle_Torch_Loop' }));
    if (q.tunda) this.npcs.push(mk({ id: 'curandera', dress: 'curandera', female: true, x: SPOTS.curandera.x, y: SPOTS.curandera.y, face: SPOTS.curandera.face, anim: 'Idle_Torch_Loop' }));
    if (q.kid >= 3) this.npcs.push(mk({ id: 'herrero', dress: 'herrero', x: SPOTS.herrero.x, y: SPOTS.herrero.y, face: SPOTS.herrero.face, anim: 'Fixing_Kneeling', calm: true }));
    if (q.kid < 3) this.npcs.push(mk({ id: 'kid', dress: 'nino', kid: true, x: q.kid >= 2 ? G.player.x + 30 : SPOTS.kid.x, y: q.kid >= 2 ? G.player.y + 30 : SPOTS.kid.y, anim: q.kid >= 2 ? null : 'Crouch_Idle_Loop' }));
    else this.npcs.push(mk({ id: 'kid', dress: 'nino', kid: true, x: SPOTS.madre.x + 40, y: SPOTS.madre.y + 10, anim: 'Dance_Loop' }));
    G.npcs = this.npcs;
  },
  npc(id) { return this.npcs.find((n) => n.id === id); },

  pause() { if (G.state === 'play') { G.state = 'pause'; Input.clearAll(); } },
  resume() { if (G.state === 'pause' || G.state === 'map') { G.state = 'play'; Input.clearAll(); } },
  chooseUpgrade() {},

  // ---------- salto de exploración (aprendido de la Patasola) ----------
  tryLeap(P) {
    const W = this.world;
    let ax, ay;
    const mag = Math.hypot(Input.mx, Input.my);
    if (mag > 0.2) { ax = Input.mx / mag; ay = Input.my / mag; } else { ax = -Math.sin(G.camYaw || 0); ay = -Math.cos(G.camYaw || 0); }
    const h0 = W.height(P.x, P.y);
    let tx = P.x + ax * 2.5 * M, ty = P.y + ay * 2.5 * M;
    for (let d = LEAP_MAX; d >= 2.5; d -= 0.5) {
      const x = P.x + ax * d * M, y = P.y + ay * d * M;
      if (!walkFree(W, x, y)) continue;
      if (W.height(x, y) - h0 > CLIMB) continue;
      let blocked = false;
      W.near(x, y, (o) => { if (o.r && Math.hypot(o.x - x, o.y - y) < o.r + P.r) blocked = true; });
      if (blocked) continue;
      tx = x; ty = y; break;
    }
    const dh = W.height(tx, ty) - h0;
    P.xleap = { sx: P.x, sy: P.y, tx, ty, t: 0, T: 0.7 + Math.hypot(tx - P.x, ty - P.y) / M * 0.03, top: 2.2 + Math.max(0, dh), h0, dh };
    P.state = 'stolen'; P.stolenUse = 'salto'; P.dodgeT0 = G.time; P.invuln = 0.5;
    P.face = Math.atan2(ty - P.y, tx - P.x);
    Audio.play('stolenUse'); FX.ring(P.x, P.y, 8, 50, 0.35, 'gold', 3);
    G.tut.leapUsed = true;
  },
  updateLeap(P, dt) {
    const L = P.xleap; L.t += dt;
    const k = Math.min(1, L.t / L.T);
    P.x = L.sx + (L.tx - L.sx) * k; P.y = L.sy + (L.ty - L.sy) * k; P.vx = P.vy = 0;
    // altura relativa al suelo debajo (el render suma la altura del terreno)
    const ground = this.world.height(P.x, P.y), abs = L.h0 + L.dh * k + Math.sin(k * Math.PI) * L.top;
    P.leap = { h: Math.max(0, abs - ground) * M };
    if (k >= 1) {
      P.xleap = null; P.leap = null; P.state = 'move'; P.px = P.x; P.py = P.y;
      Audio.play('thump', { g: 0.5 }); FX.shake(0.2);
      FX.burst(P.x, P.y, 10, { type: 'dust', smin: 30, smax: 90, lmin: 0.3, lmax: 0.6, zmin: 2, zmax: 4, grow: 10, drag: 3 });
    }
  },

  // ---------- bucle ----------
  update(dt) {
    const W = this.world, P = G.player, R = G.run;
    W.update(dt);
    if (G.state === 'title') {
      G.clock = 0.72; G.isNight = true;
      P.face += dt * 0.15;
      FX.update(dt);
      return;
    }
    if (!R || G.state !== 'play') return;
    // reloj
    G.clock = (G.clock + dt / DAY_LEN) % 1;
    const night = G.clock > 0.6 && G.clock < 0.97;
    if (night && !R.wasNight) { Audio.play('creak'); Nights.start(R); }
    if (!night && R.wasNight) { Nights.end(R); R.nights++; R.day++; Audio.play('victory'); for (const e of G.enemies) if (!e.dead && !e.boss) { e.dead = true; e.deathT = 0; } }
    R.wasNight = night; G.isNight = night; G.daylight = G.clock > 0.03 && G.clock < 0.58;
    // el inicio de cine manda sobre el reloj y a ratos sobre el jugador
    let locked = G.intro ? Intro.update(dt, P, R) : false;
    // cuento de la abuela: al terminar se descansa como siempre
    const ab = this.npc('abuela'); if (ab) ab.hidden = !night || !!G.intro;
    if (G.cuento) { locked = true; if (Cuento.update(dt)) this.doRest(P, night); }
    // tejo: quedarse quieto en la raya de lanzar empieza el juego
    if (G.tejo) { if (Tejo.update(dt, P, R)) locked = true; }
    else if (!G.intro && !G.cuento && !G.boss && !P.dead && P.state === 'move' && Tejo.near(P) && Math.hypot(P.vx, P.vy) < 15) { R.tejoT = (R.tejoT || 0) + dt; if (R.tejoT > 1.0) { R.tejoT = -99; Tejo.start(P); } }
    else if (!Tejo.near(P)) R.tejoT = 0;

    // clima: llovizna, aguacero con rayos o despejado
    R.weatherT -= dt;
    if (R.weatherT <= 0) { R.weatherT = rand(100, 200); const r = Math.random(); W.rainTarget = r < 0.35 ? 0 : r < 0.75 ? 0.45 : 1.25; }
    if (W.rainTarget !== undefined) { const old = W.rainAmt; W.rainAmt += (W.rainTarget - W.rainAmt) * Math.min(1, dt * 0.15); if (Math.abs(old - W.rainAmt) > 0.002) Audio.setRain(W.rainAmt); }
    if (W.rainAmt > 0.8) {
      R.thunderT -= dt;
      if (R.thunderT <= 0) { R.thunderT = rand(10, 22); FX.flash('190,205,255', 0.3); W.darkBoost = 0.55; Audio.play('thunder', { delay: 0.6 }); }
    }
    // barro: con aguacero se resbala fuera del pueblo
    const inPueblo = Math.hypot(P.x / M - P0.x, P.y / M - P0.y) < P0.r;
    P.grip = W.rainAmt > 0.8 && !inPueblo ? 0.3 : 1;
    // D7: fiesta en el pueblo cuando vuelves después de vencer a un mito
    if (!G.intro && !G.cuento && !G.tejo && Fiesta.update(dt, P, R, this, inPueblo)) locked = true;
    if (G.fiesta) W.rainTarget = 0;
    // D8: miradores secretos con guaca
    if (!G.intro && !G.cuento && !G.tejo && Mirador.update(dt, P, R)) locked = true;

    // farol: gasta aceite (más con lluvia)
    if (P.lanternOn !== false && !P.lanternLost) {
      P.oil = Math.max(0, P.oil - dt * (night ? 0.3 : 0.12) * (1 + W.rainAmt * 0.6) * (R.quest.minero ? 0.65 : 1) * (G.crystalLantern ? 0.8 : 1));
      if (P.oil <= 0) { P.lanternOn = false; Audio.play('lanternOff'); }
    }
    if (P.oil <= 0 && P.lanternOn) P.lanternOn = false;

    // salto de exploración
    if (locked) { P.vx = P.vy = 0; }
    else if (P.xleap) this.updateLeap(P, dt);
    else {
      const free = !P.riding && P.state === 'move' && !(P.charges > 0 && P.stolen) && Input.peek('stolen', 0.15);
      if (free && P.abilities.remolino && this.tryFord(P)) { Input.buffered('stolen'); P.update(dt); }
      else if (free && P.abilities.doble && this.tryPlates(P)) { Input.buffered('stolen'); P.update(dt); }
      else if (free && this.tryGate(P)) { Input.buffered('stolen'); P.update(dt); }
      else if (free && P.abilities.salto) { Input.buffered('stolen'); this.tryLeap(P); this.updateLeap(P, dt); }
      else P.update(dt);
    }
    Game.updateWorld(dt);
    if (G.tut.hint) G.tut.hint.t -= dt;

    this.updateItems(P);
    this.updateNpcs(P, dt);
    this.updateSpawns(P, dt, night, inPueblo);
    this.updateBoss(P, dt);
    Nights.update(dt, R, P, W, inPueblo, night, this.lv());
    Sustos.update(dt, P, R, W, inPueblo, night);
    Ritmo.update(dt, P, R, W, inPueblo, night, this.lv());
    // D5: la música sigue la luz del día y al mito más cercano
    { let dn = 1e9; for (const e of G.enemies) if (!e.dead && !e.untouchable) { const d = Math.hypot(e.x - P.x, e.y - P.y); if (d < dn) dn = d; if (d < 14 * M && e.spawnT <= 0 && !Album.d.seen[e.kind]) Album.seen(e.kind); }
      const day = Math.max(0, Math.min(1, Math.min((G.clock - 0.02) / 0.08, (0.6 - G.clock) / 0.07)));
      Audio.setScene(G.inCave ? 0 : day, Math.max(0, Math.min(1, (28 * M - dn) / (20 * M))), dt); }
    if (!R.quest.madre) {
      const burned = Fire.ashCount - (R.ashSeen ?? Fire.ashCount); R.ashSeen = Fire.ashCount;
      R.anger = Math.max(0, (R.anger || 0) + burned * 0.08 - dt * 0.01);
    }
    if (G.endT > 0) G.endT += dt;
    this.updateRest(P, dt, night);
    this.updateMule(P, dt);
    this.updateQuests(P, dt);
    this.updateAnimals(P, dt);
    // nadie se atraviesa: el jugador se aparta de la gente y los animales
    if (!P.leap && !P.riding) {
      const ppl = this.npcs.concat(G.goat ? [G.goat] : [], G.mule && G.mule.state !== 'flee' ? [G.mule] : [], G.cows || []);
      for (const n of ppl) { if (n.hidden) continue; const dx = P.x - n.x, dy = P.y - n.y, d = Math.hypot(dx, dy), m = (n.kid ? 13 : n === G.mule || n.graze !== undefined ? 32 : 18) + P.r; if (d < m && d > 0.01) { P.x = n.x + dx / d * m; P.y = n.y + dy / d * m; } }
    }
    // dentro de la cueva: oscuro y con murciélagos
    G.inCave = Math.hypot(P.x - SPOTS.cueva.x, P.y - SPOTS.cueva.y) < 8.6 * M;
    if (G.inCave && !G.boss) {
      R.batT = (R.batT ?? 2) - dt;
      if (R.batT <= 0 && G.enemies.filter((e) => !e.dead && e.kind === 'murcielago').length < 5) {
        R.batT = rand(3, 6);
        for (let i = 0; i < 2; i++) { const a = rand(0, 6.28); spawnEnemy('murcielago', SPOTS.cueva.x + Math.cos(a) * 5 * M, SPOTS.cueva.y + Math.sin(a) * 5 * M, this.lv(), { spawnT: 0.4 }); }
        Audio.play('creak');
      }
    }
    this.updateHint(P);
    this.updateFord(P, dt);
    this.updateSmith(P, dt);
    this.updateTunda(P, dt);
    this.updateDoubles(dt);
    this.reveal(P);
    if (G.savedT > 0) G.savedT -= dt;

    // muerte: vuelves al fogón (pierdes la mitad de las monedas)
    if (P.dead) {
      R.deadT += dt;
      if (R.deadT > 2.2) this.respawn();
    }
  },

  respawn() {
    const R = G.run, old = G.player;
    const P = new Player(SPOTS.spawn.x, SPOTS.spawn.y);
    P.oil = Math.max(40, old.oil); P.abilities = old.abilities; P.maxHp = old.maxHp; P.hp = P.maxHp; P.dmgMul = old.dmgMul; P.parryWin = old.parryWin; P.maxCharges = old.maxCharges; P.healOnParry = old.healOnParry;
    if (this.ford) this.closeFord(true);
    G.player = P; R.deadT = 0; R.score = Math.floor(R.score / 2);
    R.candi = null; R.hunt = null; if (G.isNight) Audio.setMode('explore');
    if (G.fiesta) Fiesta.end(this);
    for (const e of G.enemies) if (!e.boss) { e.dead = true; e.deathT = 9; }
    if (G.boss) { G.enemies.splice(G.enemies.indexOf(G.boss), 1); G.boss = null; Audio.setMode('explore'); }
    const kid = this.npc('kid'); if (kid && R.quest.kid === 2) { kid.x = P.x + 30; kid.y = P.y + 30; }
    Fire.lantern = null; G.thrownLantern = null;
    G.cam.x = P.x; G.cam.y = P.y; G.fade = 1;
    Audio.play('spawn');
  },

  updateItems(P) {
    const R = G.run;
    for (const it of this.items) {
      if (R.picked.has(it.id)) continue;
      if (Math.abs(it.x - P.x) > 40 || Math.abs(it.y - P.y) > 40) continue;
      if (Math.hypot(it.x - P.x, it.y - P.y) > 34 || P.dead) continue;
      R.picked.add(it.id);
      if (it.type === 'oil') { P.oil = Math.min(100, P.oil + 35); Audio.play('pickup'); FX.ring(P.x, P.y, 6, 40, 0.4, 'orange', 3); }
      else if (it.type === 'herb') { P.hp = Math.min(P.maxHp, P.hp + 25); Audio.play('pickup'); FX.ring(P.x, P.y, 6, 40, 0.4, 'green', 3); }
      else if (it.type === 'coin') { R.score += 5; Audio.play('pickup'); FX.ring(P.x, P.y, 6, 30, 0.3, 'gold', 2); }
      else if (it.type === 'vela') { R.quest.velas = (R.quest.velas || 0) + 1; Audio.play('pickup'); FX.ring(P.x, P.y, 6, 40, 0.4, 'gold', 3); this.write(); }
      else if (it.type === 'chest') {
        // secreto de la orilla alta: más vida y monedas
        if (it.n === 2) { R.quest.chest2 = 1; P.maxCharges += 1; R.score += 80; }
        else if (it.n === 5) { R.quest.chest5 = 1; G.crystalLantern = true; R.score += 80; }
        else if (it.n === 4) { R.quest.chest4 = 1; P.maxSt += 30; P.stRegen += 10; P.st = P.maxSt; R.score += 100; }
        else if (it.n === 3) { R.quest.chest3 = 1; P.dmgMul += 0.3; R.score += 100; G.goldMachete = true; }
        else { R.quest.chest = 1; P.maxHp += 25; P.hp = P.maxHp; R.score += 60; }
        Audio.play('steal'); FX.ring(P.x, P.y, 10, 120, 0.8, 'gold', 6); FX.flash('255,220,140', 0.3);
        this.write();
      }
      G.onPick && G.onPick(it);
    }
    // hierbas que sueltan los enemigos
    for (let i = G.pickups.length - 1; i >= 0; i--) {
      const h = G.pickups[i]; h.t += 0.016;
      if (Math.hypot(h.x - P.x, h.y - P.y) < 30 && !P.dead) { P.hp = Math.min(P.maxHp, P.hp + 18); R.score += 3; G.pickups.splice(i, 1); Audio.play('pickup'); }
      else if (h.t > 30) G.pickups.splice(i, 1);
    }
  },

  updateNpcs(P, dt) {
    const R = G.run, q = R.quest;
    for (const n of this.npcs) {
      const d = Math.hypot(n.x - P.x, n.y - P.y);
      n.near = d < 4 * M;
      // voltean a mirarte cuando te acercas (los que están sentados o trabajando no)
      if (n.id !== 'kid' && !n.calm && n.near) { const want = Math.atan2(P.y - n.y, P.x - n.x); let d = want - n.face; d = Math.atan2(Math.sin(d), Math.cos(d)); n.face += d * Math.min(1, dt * 4); }
    }
    const kid = this.npc('kid'), madre = this.npc('madre');
    if (!madre) { this.makeNpcs(); return; }
    if (q.kid === 0 && madre.near) { q.kid = 1; Audio.play('ui'); }
    // el niño te sigue cuando la Patasola cae
    if (kid && q.kid === 2) {
      const d = Math.hypot(P.x - kid.x, P.y - kid.y);
      const sp = d > 3 * M ? (d > 9 * M ? 220 : 150) : 0;
      if (d > 30 * M) { kid.x = P.x + 30; kid.y = P.y + 30; }
      const a = Math.atan2(P.y - kid.y, P.x - kid.x);
      kid.vx += (Math.cos(a) * sp - kid.vx) * Math.min(1, dt * 6); kid.vy += (Math.sin(a) * sp - kid.vy) * Math.min(1, dt * 6);
      kid.x += kid.vx * dt; kid.y += kid.vy * dt; if (sp) kid.face = a;
      const W = this.world;
      if (!W.walkable(kid.x, kid.y)) { kid.x -= kid.vx * dt; kid.y -= kid.vy * dt; }
      kid.anim = null;
      if (Math.hypot(kid.x - madre.x, kid.y - madre.y) < 5 * M || (madre.near && d < 8 * M)) {
        q.kid = 3; kid.vx = kid.vy = 0; kid.anim = 'Dance_Loop'; madre.anim = 'Idle_Talking_Loop';
        R.score += 50; P.maxHp += 15; P.hp = P.maxHp;
        Audio.play('victory'); FX.ring(madre.x, madre.y, 10, 120, 0.8, 'gold', 5);
        G.onRescue && G.onRescue();
        this.write();
      }
    }
    // tienda: quedarse junto al tendero compra aceite (10 monedas)
    const t = this.npc('tendero');
    if (t.near && Math.hypot(P.vx, P.vy) < 20 && P.oil < 95 && R.score >= 10) {
      R.shopT += dt;
      if (R.shopT > 1.2) { R.shopT = 0; R.score -= 10; P.oil = Math.min(100, P.oil + 50); Audio.play('pickup'); FX.ring(P.x, P.y, 6, 40, 0.4, 'orange', 3); }
    } else R.shopT = 0;
  },

  // de noche salen espantos, ánimas y perros (nunca en el pueblo); lejos se borran
  updateSpawns(P, dt, night, inPueblo) {
    const R = G.run, W = this.world;
    for (const e of G.enemies) if (!e.dead && !e.boss && !e.hunter && !e.secret && Math.hypot(e.x - P.x, e.y - P.y) > 55 * M) { e.dead = true; e.deathT = 9; }
    if (!night || G.boss || G.intro) return;
    R.spawnT -= dt;
    // pasos de la Patasola a lo lejos: guían hacia su guarida
    R.hopT -= dt;
    if (R.hopT <= 0 && R.quest.kid < 2) {
      R.hopT = rand(12, 22);
      const L = SPOTS.lair, d = Math.hypot(L.x - P.x, L.y - P.y);
      if (d < 120 * M) { const a = Math.atan2(L.y - P.y, L.x - P.x); Audio.at('thump', { x: P.x + Math.cos(a) * 15 * M, y: P.y + Math.sin(a) * 15 * M }, { g: 0.45 }); }
    }
    const alive = G.enemies.filter((e) => !e.dead).length;
    if (R.spawnT > 0 || inPueblo || alive >= 3 + Math.min(2, R.nights) + Nights.extra(R)) return;
    R.spawnT = rand(10, 20) * Nights.rate(R);
    const z = W.zoneAt(P.x, P.y);
    const pool = z === 'monte' ? ['anima', 'perro', 'perro', 'espanto'] : z === 'cafetal' ? ['anima', 'espanto', 'fatuo'] : ['anima', 'perro', 'fatuo', 'espanto'];
    // encuentros variados: nunca el mismo dos veces seguidas
    const T = [
      { id: 'manada', k: ['perro', 'perro', 'perro', 'perro'] },
      { id: 'procesion', k: ['anima', 'anima', 'anima'], line: true },
      { id: 'espanto', k: ['espanto', 'fatuo'] },
      { id: 'mixto', k: ['anima', 'perro', 'fatuo'] },
      { id: 'fatuos', k: ['fatuo', 'fatuo', 'fatuo'] },
      { id: 'elite', k: ['espanto'], elite: true },
      { id: 'par', k: [pool[(Math.random() * pool.length) | 0], pool[(Math.random() * pool.length) | 0]] },
    ];
    let t = T[(Math.random() * T.length) | 0];
    if (t.id === R.lastEnc) t = T[(T.indexOf(t) + 1) % T.length];
    if (R.special === 'animas') t = { id: 'animas', k: Math.hypot(P.x - SPOTS.cementerio.x, P.y - SPOTS.cementerio.y) < 40 * M ? ['espanto', 'anima', 'espanto', 'anima'] : ['anima', 'anima', 'anima', 'fatuo'], line: true };
    R.lastEnc = t.id;
    let base = null;
    for (let tries = 0; tries < 25 && !base; tries++) {
      const a = rand(0, Math.PI * 2), d = rand(18, 26) * M;
      const x = P.x + Math.cos(a) * d, y = P.y + Math.sin(a) * d;
      if (walkFree(W, x, y) && Math.hypot(x / M - P0.x, y / M - P0.y) > P0.r + 8) base = { x, y, a };
    }
    if (!base) return;
    t.k.forEach((kind, i) => {
      const off = t.line ? { x: Math.cos(base.a + 1.57) * (i - 1.5) * 1.8 * M, y: Math.sin(base.a + 1.57) * (i - 1.5) * 1.8 * M } : { x: rand(-2, 2) * M, y: rand(-2, 2) * M };
      const x = base.x + off.x, y = base.y + off.y;
      if (!walkFree(W, x, y)) return;
      const lv = this.lv();
      const e = spawnEnemy(kind, x, y, t.elite ? { hp: lv.hp * 1.9, dmg: lv.dmg * 1.25, wind: lv.wind * 0.9 } : lv, { spawnT: 0.9 + i * 0.25 });
      if (t.elite) { e.elite = true; e.score *= 3; }
    });
    if (t.id === 'manada') Audio.at('growl', base); else if (t.id === 'procesion' || t.id === 'animas') Audio.at('spawn', base);
  },

  // la Patasola cuida al niño en su guarida
  updateBoss(P, dt) {
    const R = G.run, q = R.quest;
    if (q.kid < 2 && !G.boss && !G.intro && Math.hypot(P.x - SPOTS.lair.x, P.y - SPOTS.lair.y) < 22 * M) {
      const b = BOSSES.patasola.create(SPOTS.lair.x - 6 * M, SPOTS.lair.y - 4 * M, this.lv());
      G.enemies.push(b); G.boss = b; b.introT = 3;
      Audio.setMode('boss'); R.phase = 'bossIntro'; R.timer = 3;
      G.world.fogTarget = 1.6;
    }
    // el Mohán sale de noche cerca de su recodo del río
    if (!q.mohan && G.isNight && !G.boss && Math.hypot(P.x - SPOTS.mohan.x, P.y - SPOTS.mohan.y) < 20 * M) {
      const b = BOSSES.mohan.create(SPOTS.mohan.x + 10 * M, SPOTS.mohan.y, this.lv());
      G.enemies.push(b); G.boss = b; b.introT = 3;
      Audio.setMode('boss'); R.phase = 'bossIntro'; R.timer = 3;
      G.world.rainTarget = 1; G.world.fogTarget = 1.4;
    }
    // la Madremonte: se enoja si cortas y quemas el monte; con mucho enojo aparece donde estés (o en la niebla de noche)
    const zone = this.world.zoneAt(P.x, P.y);
    const forest = zone === 'monte' || zone === 'niebla' || zone === 'cafetal' || zone === 'orilla';
    if (!q.madre && !G.boss && forest && ((R.anger || 0) >= 6 || (G.isNight && Math.hypot(P.x - SPOTS.madremonte.x, P.y - SPOTS.madremonte.y) < 16 * M))) {
      const a = Math.random() * 6.28, x = P.x + Math.cos(a) * 9 * M, y = P.y + Math.sin(a) * 9 * M;
      this.spawnBossAt('madremonte', this.world.walkable(x, y) ? x : P.x + 6 * M, this.world.walkable(x, y) ? y : P.y);
    }
    // el Hombre Caimán acecha en el río junto a la cueva
    if (!q.caiman && G.isNight && !G.boss && Math.hypot(P.x - SPOTS.caiman.x, P.y - SPOTS.caiman.y) < 18 * M) this.spawnBossAt('caiman', SPOTS.caiman.x - 12 * M, SPOTS.caiman.y);
    // El Espanto: de noche en el cementerio, cuando ya cayeron los cinco mitos
    const five = q.kid >= 2 && q.mohan && q.tunda && q.madre && q.caiman;
    if (five && !q.final && G.isNight && !G.boss && Math.hypot(P.x - SPOTS.cementerio.x, P.y - SPOTS.cementerio.y) < 7 * M) this.spawnBossAt('elespanto', SPOTS.cementerio.x, SPOTS.cementerio.y + 3 * M);
    // mitos secretos
    // el Sombrerón: de noche en el puente, si llevas muchas monedas
    if (!q.sombreron && G.isNight && !G.boss && R.score >= 120 && Math.hypot(P.x - SPOTS.puente.x, P.y - SPOTS.puente.y) < 10 * M) {
      this.spawnBossAt('sombreron', P.x + 10 * M, P.y);
      for (let i = 0; i < 2; i++) spawnEnemy('perro', P.x + 12 * M, P.y + (i ? 2 : -2) * M, this.lv(), { spawnT: 1.2 });
    }
    // el Silbón: su silbido suena fuerte cuando está lejos y bajito cuando está cerca
    this.updateSilbon(P, dt, q);
    if (G.boss && !G.arena) G.arena = { x: G.boss.x, y: G.boss.y };
    if (!G.boss) G.arena = null;
    if (R.phase === 'bossIntro') { R.timer -= dt; if (R.timer <= 0) { R.phase = 'fight'; if (G.boss) G.boss.introT = 0; } }
    const B = G.boss;
    if (B && B.dead && B.deathT > 0.1 && !B.rewarded) this.rewardBoss(B, P);
    this.updateRival(P, dt);
    if (B && B.dead && B.deathT > 3) { G.enemies.splice(G.enemies.indexOf(B), 1); G.boss = null; }
  },

  rewardBoss(B, P) {
    const R = G.run, q = R.quest;
    B.rewarded = true;
    const main = B === G.boss;
    if (main) { for (const e of G.enemies) if (!e.dead && e !== B) { e.dead = true; e.deathT = 0; } G.hazards.length = 0; Audio.setMode('explore'); }
    FX.slow(0.2, 1.4); FX.flash('255,230,180', 0.6);
    Audio.play('victory');
    const ab = { mohan: 'remolino', tunda: 'doble', patasola: 'salto', madremonte: 'raices', caiman: 'embestida' }[B.kind];
    if (B.kind === 'patasola') q.kid = 2; else if (B.kind === 'mohan') q.mohan = 1; else if (B.kind === 'tunda') q.tunda = 1;
    else if (B.kind === 'madremonte') { q.madre = 1; R.anger = 0; } else if (B.kind === 'caiman') q.caiman = 1;
    else if (B.kind === 'elespanto') { q.final = 1; this.ending(); }
    else if (B.kind === 'sombreron') { q.sombreron = 1; P.armorMul = 0.85; R.score += 80; }
    else if (B.kind === 'silbon') { q.silbon = 1; P.speedMul = 1.15; R.score += 80; }
    Album.beat(B.kind); Fiesta.pend(R, B.kind);
    if (B.kind !== 'elespanto') this.makeNpcs();
    R.bossesBeaten = (q.kid >= 2 ? 1 : 0) + (q.mohan ? 1 : 0) + (q.tunda ? 1 : 0) + (q.madre ? 1 : 0) + (q.caiman ? 1 : 0) + (q.final ? 1 : 0); R.score += 120;
    if (!ab) { P.hp = P.maxHp; this.write(); }
    else {
    P.abilities[ab] = true; P.steal(ab);
    P.hp = P.maxHp; G.world.fogTarget = 1;
    G.onBossReward && G.onBossReward(ab);
    this.write();
    }
  },

  // mitos que se pelean: lleva a un jefe al territorio de otro mito vivo y se atacan entre ellos
  updateRival(P, dt) {
    const R = G.run, q = R.quest, B = G.boss;
    const lairs = { patasola: [SPOTS.lair, q.kid >= 2], mohan: [SPOTS.mohan, q.mohan], tunda: [SPOTS.tunda, q.tunda], madremonte: [SPOTS.madremonte, q.madre], caiman: [SPOTS.caiman, q.caiman] };
    R.rivalDone = R.rivalDone || {};
    if (B && !B.dead && B.introT <= 0 && !R.rival && lairs[B.kind]) {
      for (const k in lairs) {
        const [L, done] = lairs[k];
        if (k === B.kind || done || R.rivalDone[k]) continue;
        if (Math.hypot(B.x - L.x, B.y - L.y) < 22 * M) {
          const r = BOSSES[k].create(L.x, L.y, this.lv());
          r.introT = 1.2; r.rival = true; G.enemies.push(r); R.rival = r; R.rivalDone[k] = 1; R.duelT = 1.5;
          Audio.play('roar', { f: 70 }); FX.shake(0.5); FX.flash('255,120,60', 0.2);
          G.tut.rivals = true;
          break;
        }
      }
    }
    const r = R.rival; if (!r) return;
    if (r.dead) {
      // si tú lo rematas, cuenta como vencido
      if (!r.fled && !r.rewarded) { r.rewarded = true; this.rewardBoss(r, P); }
      if (r.deathT > 3) { const i = G.enemies.indexOf(r); if (i >= 0) G.enemies.splice(i, 1); R.rival = null; }
      return;
    }
    const foe = B && !B.dead ? B : null;
    if (!foe) { this.fleeRival(r); return; }
    const d = Math.hypot(foe.x - r.x, foe.y - r.y);
    if (d < 18 * M) {
      // se encaran y se dan duro; mientras, te atacan menos
      r.face = Math.atan2(foe.y - r.y, foe.x - r.x);
      r.cd = Math.max(r.cd, 0.4); if (Math.random() < 0.6) foe.cd = Math.max(foe.cd, 0.3);
      if (d > 4 * M) { r.vx += Math.cos(r.face) * 200 * dt; r.vy += Math.sin(r.face) * 200 * dt; }
      R.duelT -= dt;
      if (R.duelT <= 0 && d < 7 * M) {
        R.duelT = 1.1;
        const [a, v] = Math.random() < 0.5 ? [r, foe] : [foe, r];
        v.hp -= v.maxHp * 0.045; v.hitFlash = 0.15;
        const ang = Math.atan2(v.y - a.y, v.x - a.x);
        v.vx += Math.cos(ang) * 260; v.vy += Math.sin(ang) * 260;
        FX.slash(v.x, v.y, ang, 2.2, v.r + 40, 1, 'red', 0.25, 1.6); FX.shake(0.3); Audio.at('hit', v, { heavy: true }); Audio.at('roar', a, { f: 90 });
        FX.burst(v.x, v.y, 14, { type: 'spark', col: 'gold', smin: 80, smax: 260, lmin: 0.2, lmax: 0.5 });
        if (foe.hp <= 1) { foe.hp = 1; }
      }
    }
    if (r.hp < r.maxHp * 0.35) this.fleeRival(r);
  },
  fleeRival(r) {
    if (r.dead) return;
    r.dead = true; r.fled = true; r.deathT = 0;
    Audio.at('scream', r); FX.burst(r.x, r.y, 30, { type: 'ecto', col: 'purple', smin: 60, smax: 220, lmin: 0.4, lmax: 0.9 });
  },

  // remolino de exploración: levanta piedras del fondo y abre paso por el río un rato
  tryFord(P) {
    const W = this.world;
    let ax, ay;
    const mag = Math.hypot(Input.mx, Input.my);
    if (mag > 0.2) { ax = Input.mx / mag; ay = Input.my / mag; } else { ax = -Math.sin(G.camYaw || 0); ay = -Math.cos(G.camYaw || 0); }
    // ¿hay agua honda al frente y tierra al otro lado?
    let start = -1, end = -1, water = false;
    for (let d = 1; d <= 42; d += 0.5) {
      const c = W.cell(P.x + ax * d * M, P.y + ay * d * M);
      if ((c === 2 || c === 3) && start < 0) start = d;
      if (c === 2) water = true;
      if (start >= 0 && water && (c === 0 || c === 1)) { end = d; break; }
      if (start < 0 && d > 6) return false;
      if (start >= 0 && !water && d - start > 6) return false; // un barranco sin río
    }
    if (start < 0 || end < 0) return false;
    const hA = W.height(P.x + ax * (start - 0.5) * M, P.y + ay * (start - 0.5) * M), hB = W.height(P.x + ax * (end + 0.5) * M, P.y + ay * (end + 0.5) * M);
    const lift = Math.max(hA, hB) - 0.15;
    if (this.ford) this.closeFord(true);
    const cells = [], pts = [];
    for (let d = Math.max(0.5, start - 1); d <= end + 0.5; d += 0.5) {
      const x = P.x + ax * d * M, y = P.y + ay * d * M;
      pts.push({ x, y });
      for (let w = -1.5; w <= 1.5; w += 0.5) {
        const cx = Math.floor((x - ay * w * M) / M), cy = Math.floor((y + ax * w * M) / M);
        if (cx < 0 || cy < 0 || cx >= 360 || cy >= 260) continue;
        const k = cy * 360 + cx;
        if ((W.walk[k] === 2 || W.walk[k] === 3) && !cells.some((c) => c.k === k)) { cells.push({ k, v: W.walk[k] }); W.walk[k] = 0; W.lift.set(k, lift); }
      }
    }
    this.ford = { cells, pts, t: 0, T: 14, lift };
    G.ford = this.ford;
    Audio.play('whirl'); Audio.play('stolenUse'); FX.shake(0.3);
    G.tut.fordUsed = true;
    return true;
  },
  closeFord(force) {
    const F = this.ford; if (!F) return;
    const W = this.world, P = G.player;
    if (!force && P && F.cells.some((c) => c.k === Math.floor(P.y / M) * 360 + Math.floor(P.x / M))) return false;
    for (const c of F.cells) { W.walk[c.k] = c.v; W.lift.delete(c.k); }
    this.ford = null; G.ford = null;
    Audio.play('splash');
    return true;
  },
  updateFord(P, dt) {
    const F = this.ford; if (!F) return;
    F.t += dt;
    if (F.t > F.T) this.closeFord(false);
  },

  // herrero (llega al pueblo cuando rescatas al niño): quedarse a su lado mejora el machete o la ruana
  updateSmith(P, dt) {
    this.updateHealer(P, dt);
    const R = G.run, h = this.npc('herrero');
    if (!h) return;
    const s = R.quest.smith || (R.quest.smith = { filo: 0, ruana: 0 });
    const cost = (lv) => [30, 50, 80][lv] ?? Infinity;
    const which = s.filo <= s.ruana ? 'filo' : 'ruana';
    h.offer = cost(s[which]) < Infinity ? { which, cost: cost(s[which]) } : null;
    if (h.near && h.offer && R.score >= h.offer.cost && Math.hypot(P.vx, P.vy) < 20) {
      R.smithT = (R.smithT || 0) + dt;
      if (R.smithT > 1.5) {
        R.smithT = -2.5; R.score -= h.offer.cost; s[which]++;
        if (which === 'filo') P.dmgMul += 0.2; else { P.maxHp += 20; P.hp = P.maxHp; }
        Audio.play('crit'); Audio.play('select'); FX.ring(P.x, P.y, 8, 70, 0.5, which === 'filo' ? 'white' : 'red', 4);
        FX.burst(h.x, h.y, 14, { type: 'spark', col: 'gold', smin: 60, smax: 200, lmin: 0.2, lmax: 0.5 });
        this.write();
      }
    } else if (!h.near) R.smithT = 0;
  },

  // curandera (llega tras vencer a la Tunda): reflejos más rápidos o vida al hacer parry
  // minero (tras el Caimán): farol de minero que gasta menos aceite
  updateMiner(P) {
    const h = this.npc('minero'), R = G.run;
    if (!h || R.quest.minero || !h.near) return;
    R.quest.minero = 1; P.oilEff = 0.65; h.anim = 'Sitting_Idle_Loop';
    Audio.play('steal'); FX.ring(P.x, P.y, 8, 80, 0.6, 'orange', 4); this.write();
  },
  updateHealer(P, dt) {
    this.updateMiner(P);
    const R = G.run, h = this.npc('curandera');
    if (!h) return;
    const s = R.quest.healer || (R.quest.healer = { reflejo: 0, sangre: 0 });
    const cost = (lv) => [40, 70][lv] ?? Infinity;
    const which = s.reflejo <= s.sangre ? 'reflejo' : 'sangre';
    h.offer = cost(s[which]) < Infinity ? { which, cost: cost(s[which]) } : null;
    if (h.near && h.offer && R.score >= h.offer.cost && Math.hypot(P.vx, P.vy) < 20) {
      R.healT = (R.healT || 0) + dt;
      if (R.healT > 1.5) {
        R.healT = -2.5; R.score -= h.offer.cost; s[which]++;
        if (which === 'reflejo') P.parryWin += 0.04; else P.healOnParry += 6;
        Audio.play('steal'); FX.ring(P.x, P.y, 8, 70, 0.5, which === 'reflejo' ? 'cyan' : 'green', 4);
        this.write();
      }
    } else if (!h.near) R.healT = 0;
  },

  // la Tunda: de noche se disfraza de la madre al borde del cafetal y te llama; si la sigues, emboscada
  updateTunda(P, dt) {
    const R = G.run, q = R.quest;
    if (q.tunda || G.boss) { this.removeFake(); return; }
    let f = this.npc('falsa');
    if (!G.isNight) { this.removeFake(); return; }
    if (!f) { f = { npc: true, id: 'falsa', female: true, look: 0, x: SPOTS.lure.x, y: SPOTS.lure.y, vx: 0, vy: 0, face: Math.PI / 2, r: 12, noShadow: true, anim: 'Idle_Talking_Loop', stepT: 0 }; this.npcs.push(f); G.npcs = this.npcs; }
    const d = Math.hypot(P.x - f.x, P.y - f.y), L = SPOTS.tunda;
    // si la golpeas, se descubre ahí mismo (y queda aturdida)
    if (d < 2.2 * M && P.state === 'attack') { this.spawnTunda(f.x, f.y, true); return; }
    const toL = Math.hypot(L.x - f.x, L.y - f.y);
    if (d < 12 * M && toL > 2 * M) {
      // camina hacia su guarida cuando la sigues; toc, toc (pata de palo)
      const a = Math.atan2(L.y - f.y, L.x - f.x), sp = d < 8 * M ? 140 : 0;
      f.vx = Math.cos(a) * sp; f.vy = Math.sin(a) * sp; f.face = sp ? a : Math.atan2(P.y - f.y, P.x - f.x);
      const nx = f.x + f.vx * dt, ny = f.y + f.vy * dt;
      if (this.world.walkable(nx, ny)) { f.x = nx; f.y = ny; } else { f.x += Math.cos(a) * 3 * M; f.y += Math.sin(a) * 3 * M; } // salta las terrazas
      f.anim = sp ? null : 'Idle_Talking_Loop';
      f.stepT -= dt * (sp ? 1 : 0);
      if (f.stepT <= 0 && sp) { f.stepT = 0.45; Audio.at('thump', f, { g: 0.25 }); Audio.at('creak', f); }
    } else { f.vx = f.vy = 0; f.anim = 'Idle_Talking_Loop'; }
    if (toL < 3 * M && d < 16 * M) this.spawnTunda(f.x, f.y, false);
  },
  updateSilbon(P, dt, q) {
    const R = G.run, z = this.world.zoneAt(P.x, P.y);
    const open = z === 'paramo' || z === 'rio' || z === 'cementerio' || z === 'cafetal' || z === 'cueva';
    if (q.silbon || G.boss || !G.isNight || R.nights < 2) { R.silb = null; return; }
    if (!R.silb) {
      if (open && Math.random() < dt / 40) { R.silb = { n: 0, t: 0, a: Math.random() * 6.28 }; }
      return;
    }
    const S = R.silb;
    if (Math.hypot(P.x / M - P0.x, P.y / M - P0.y) < P0.r) { R.silb = null; return; }
    S.t -= dt;
    if (S.t <= 0) {
      const vol = [1, 0.7, 0.45, 0.22][S.n];
      if (vol === undefined) {
        // apareció: detrás de ti
        const a = -(G.camYaw || 0) + Math.PI / 2;
        this.spawnBossAt('silbon', P.x + Math.cos(a) * 6 * M, P.y + Math.sin(a) * 6 * M);
        R.silb = null; return;
      }
      const d = (1 - vol) * 8 + 5; // la dirección se acerca, pero el sonido baja
      Audio.at('silbido', { x: P.x + Math.cos(S.a) * d * M, y: P.y + Math.sin(S.a) * d * M }, { g: vol });
      S.n++; S.t = 6;
    }
  },
  // la mula: viaje rápido que se asusta si hay un mito cerca
  updateMule(P, dt) {
    const m = G.mule, W = this.world;
    if (!m) return;
    if (P.riding) {
      m.x = P.x; m.y = P.y; m.face = P.face; m.vx = P.vx; m.vy = P.vy;
      // se asusta: te tumba y vuelve al establo
      const scare = G.enemies.some((e) => !e.dead && e.spawnT <= 0 && Math.hypot(e.x - P.x, e.y - P.y) < (e.boss ? 16 : 9) * M);
      if (scare || P.dead) {
        P.riding = false; m.state = 'flee'; m.t = 0;
        if (!P.dead) { P.stun(0.9); P.vx = -Math.cos(P.face) * 260; P.vy = -Math.sin(P.face) * 260; P.hp -= 5; }
        Audio.play('growl'); Audio.play('thump'); FX.shake(0.4);
      } else if (Input.peek('block', 0.15) || Input.peek('attack', 0.15) || Input.peek('dodge', 0.15)) {
        Input.buffered('block'); Input.buffered('attack'); Input.buffered('dodge');
        P.riding = false; m.state = 'idle'; Audio.play('ui');
      }
      return;
    }
    const d = Math.hypot(P.x - m.x, P.y - m.y);
    if (m.state === 'flee' || (m.state === 'idle' && Math.hypot(m.x - SPOTS.establo.x, m.y - SPOTS.establo.y) > 60 * M)) {
      m.state = 'flee';
      const H = SPOTS.establo, a = Math.atan2(H.y - m.y, H.x - m.x);
      m.vx = Math.cos(a) * 230; m.vy = Math.sin(a) * 230; m.face = a;
      const nx = m.x + m.vx * dt, ny = m.y + m.vy * dt;
      if (W.walkable(nx, ny)) { m.x = nx; m.y = ny; } else { m.x = H.x; m.y = H.y; }
      if (Math.hypot(H.x - m.x, H.y - m.y) < 2 * M) { m.state = 'idle'; m.vx = m.vy = 0; }
      return;
    }
    m.vx = m.vy = 0;
    // subirse: quedarse quieto al lado de la mula
    if (d < 2.4 * M && Math.hypot(P.vx, P.vy) < 15 && P.state === 'move' && !G.boss) {
      m.mountT = (m.mountT || 0) + dt;
      if (m.mountT > 1) { m.mountT = 0; P.riding = true; P.x = m.x; P.y = m.y; Audio.play('select'); G.tut.mule = true; }
    } else m.mountT = 0;
  },
  // pista sin texto: qué poder de exploración sirve aquí (se ilumina el botón)
  updateHint(P) {
    const W = this.world, A = P.abilities || {};
    let h = null;
    if (!P.riding && !(P.charges > 0 && P.stolen)) {
      if (A.remolino) for (let i = 0; i < 8 && !h; i++) { const a = i * 0.785; if (W.cell(P.x + Math.cos(a) * 5 * M, P.y + Math.sin(a) * 5 * M) === 2 && W.depthAt(P.x + Math.cos(a) * 5 * M, P.y + Math.sin(a) * 5 * M) > 0.35 && !this.world.inWater(P.x, P.y)) h = 'spiral'; }
      if (!h && A.doble && this.door && !this.door.open && Math.hypot(P.x - SPOTS.plates.x, P.y - SPOTS.plates.y) < 9 * M) h = 'twins';
      if (!h) for (const g of this.gates2) if (!g.open && A[g.need] && Math.hypot(P.x - g.obj.x, P.y - g.obj.y) < 7 * M) h = g.need === 'raices' ? 'roots' : 'charge';
      if (!h && A.salto) { const fx = Math.cos(P.face), fy = Math.sin(P.face); for (let d = 1; d <= 3 && !h; d++) if (W.cell(P.x + fx * d * M, P.y + fy * d * M) === 3 || W.cell(P.x + fx * d * M, P.y + fy * d * M) === 2) h = 'leap'; }
    }
    G.hintAb = h;
  },
  // misiones del pueblo: la cabra perdida y las velas del cura
  updateQuests(P, dt) {
    const R = G.run, q = R.quest, W = this.world;
    const cab = this.npc('cabrera'), cura = this.npc('cura');
    if (cab && cab.near && !q.cabraAsk) { q.cabraAsk = 1; Audio.play('ui'); }
    const g = G.goat;
    if (g && q.cabra === 1) {
      // te sigue de cerca
      const d = Math.hypot(P.x - g.x, P.y - g.y), a = Math.atan2(P.y - g.y, P.x - g.x), sp = d > 2.5 * M ? (d > 8 * M ? 230 : 150) : 0;
      g.vx += (Math.cos(a) * sp - g.vx) * Math.min(1, dt * 6); g.vy += (Math.sin(a) * sp - g.vy) * Math.min(1, dt * 6);
      const nx = g.x + g.vx * dt, ny = g.y + g.vy * dt; if (W.walkable(nx, ny)) { g.x = nx; g.y = ny; }
      if (sp) g.face = a;
      if (d > 30 * M) { g.x = P.x + 30; g.y = P.y + 30; }
      if (Math.random() < dt * 0.3) Audio.at('growl', g, { g: 0.1 });
      if (cab && Math.hypot(g.x - cab.x, g.y - cab.y) < 5 * M) {
        q.cabra = 2; g.vx = g.vy = 0; cab.anim = 'Idle_Talking_Loop';
        R.score += 30; P.maxHp += 10; P.hp = P.maxHp;
        Audio.play('victory'); FX.ring(cab.x, cab.y, 10, 110, 0.7, 'gold', 5); this.write();
      }
    } else if (g && !q.cabra && q.cabraAsk && Math.hypot(P.x - g.x, P.y - g.y) < 3 * M) { q.cabra = 1; Audio.play('select'); }
    else if (g && q.cabra === 2) { g.vx = g.vy = 0; }
    // el cura: 5 velas iluminan la iglesia y bendicen el agua (ánimas con doble daño)
    if (cura && cura.near && (q.velas || 0) >= 5 && !q.cura) {
      q.cura = 1; G.holyWater = true; R.score += 40;
      Audio.play('steal'); Audio.play('victory'); FX.ring(cura.x, cura.y, 10, 130, 0.8, 'white', 6); FX.flash('255,240,200', 0.25); this.write();
    }
  },
  // vacas que pastan y caminan despacio dentro del potrero; el perro te sigue un rato y vuelve
  updateAnimals(P, dt) {
    const W = this.world, C = SPOTS.potrero;
    for (const c of G.cows || []) {
      c.t -= dt;
      if (c.t <= 0) { c.t = 4 + Math.random() * 6; c.walk = Math.random() < 0.4; c.face += (Math.random() - 0.5) * 1.6; }
      if (Math.hypot(c.x - C.x, c.y - C.y) > 7 * M) { c.face = Math.atan2(C.y - c.y, C.x - c.x); c.walk = true; }
      const sp = c.walk ? 22 : 0;
      c.vx = Math.cos(c.face) * sp; c.vy = Math.sin(c.face) * sp; c.graze = c.walk ? 0 : 1;
      const nx = c.x + c.vx * dt, ny = c.y + c.vy * dt; if (W.walkable(nx, ny)) { c.x = nx; c.y = ny; }
    }
    const d = G.vdog; if (!d) return;
    const H = SPOTS.perroCasa, dp = Math.hypot(P.x - d.x, P.y - d.y);
    d.cool -= dt;
    if (d.state === 'echado' && dp < 6 * M && d.cool <= 0 && !P.dead) { d.state = 'sigue'; d.t = 25; }
    if (d.state === 'sigue') { d.t -= dt; if (d.t <= 0 || G.isNight && G.enemies.some((e) => !e.dead && Math.hypot(e.x - d.x, e.y - d.y) < 10 * M)) { d.state = 'vuelve'; d.cool = 40; } }
    let tx = d.x, ty = d.y, sp = 0;
    if (d.state === 'sigue') { tx = P.x; ty = P.y; sp = dp > 2.2 * M ? (dp > 6 * M ? 260 : 170) : 0; if (dp > 30 * M) { d.x = P.x - 40; d.y = P.y - 40; } }
    else if (d.state === 'vuelve') { tx = H.x; ty = H.y; sp = 150; if (Math.hypot(H.x - d.x, H.y - d.y) < 20) { d.state = 'echado'; sp = 0; } }
    const a = Math.atan2(ty - d.y, tx - d.x);
    d.vx += (Math.cos(a) * sp - d.vx) * Math.min(1, dt * 6); d.vy += (Math.sin(a) * sp - d.vy) * Math.min(1, dt * 6);
    if (sp) d.face = a;
    const nx = d.x + d.vx * dt, ny = d.y + d.vy * dt; if (W.walkable(nx, ny)) { d.x = nx; d.y = ny; }
  },
  spawnBossAt(kind, x, y) {
    const R = G.run;
    const b = BOSSES[kind].create(x, y, this.lv());
    G.enemies.push(b); G.boss = b; b.introT = 3; G.arena = { x, y };
    Audio.setMode('boss'); R.phase = 'bossIntro'; R.timer = 3;
    G.world.fogTarget = 1.5;
  },
  // final: amanece, los mitos quedan en paz y el pueblo celebra
  ending() {
    const R = G.run;
    G.endT = 0.01; G.clock = 0.0; R.special = null;
    for (const e of G.enemies) if (!e.dead) { e.dead = true; e.deathT = 0; }
    Audio.play('victory'); FX.flash('255,240,200', 0.9); FX.slow(0.15, 2);
    G.world.rainTarget = 0; G.world.fogTarget = 0.6;
    // fiesta: todos a la plaza a bailar, y tú en el medio
    this.makeNpcs();
    const ring = this.npcs.filter((n) => !n.falsa);
    ring.forEach((n, i) => { const a = (i / ring.length) * Math.PI * 2; n.x = SPOTS.fogon.x + Math.cos(a) * 5 * M; n.y = SPOTS.fogon.y + Math.sin(a) * 5 * M; n.anim = 'Dance_Loop'; n.face = a + Math.PI; });
    const P = G.player; P.x = SPOTS.fogon.x; P.y = SPOTS.fogon.y + 2 * M; P.px = P.x; P.py = P.y; P.riding = false;
    if (G.goat) { G.goat.x = SPOTS.fogon.x + 3 * M; G.goat.y = SPOTS.fogon.y - 3 * M; }
    G.fade = 1.2;
  },
  removeFake() { const i = this.npcs.findIndex((n) => n.id === 'falsa'); if (i >= 0) { this.npcs.splice(i, 1); G.npcs = this.npcs; } },
  spawnTunda(x, y, early) {
    const R = G.run;
    this.removeFake();
    const b = BOSSES.tunda.create(x, y, this.lv());
    G.enemies.push(b); G.boss = b; b.introT = early ? 0.5 : 3;
    if (early) { b.hp *= 0.9; b.state = 'stun'; b.stunT = 1.5; b.t = 0; }
    Audio.play('scream'); Audio.setMode('boss'); R.phase = early ? 'fight' : 'bossIntro'; R.timer = 3;
    G.world.fogTarget = 1.6;
  },

  // dobles de exploración: tres copias pisan las tres losas del trapiche a la vez
  tryPlates(P) {
    if (!this.door || this.door.open) return false;
    if (Math.hypot(P.x - SPOTS.plates.x, P.y - SPOTS.plates.y) > 9 * M) return false;
    G.doubles = this.plates.map((p, i) => ({ sx: P.x, sy: P.y, x: P.x, y: P.y, tx: p.x, ty: p.y, t: -i * 0.15 }));
    P.state = 'stolen'; P.stolenUse = 'doble'; P.dodgeT0 = G.time; P.t = 0;
    Audio.play('stolenUse'); Audio.play('spawn');
    return true;
  },
  updateDoubles(dt) {
    const D = G.doubles; if (!D) return;
    let all = true;
    D.forEach((d, i) => {
      d.t += dt; const k = Math.max(0, Math.min(1, d.t / 0.9));
      d.x = d.sx + (d.tx - d.sx) * k; d.y = d.sy + (d.ty - d.sy) * k;
      if (k >= 1 && !this.plates[i].on) { this.plates[i].on = 1; Audio.play('thump', { g: 0.5 }); }
      if (k < 1) all = false;
    });
    if (all && D.every((d) => d.t > 1.4)) {
      G.doubles = null;
      if (this.plates.every((p) => p.on)) { this.openDoor(); G.run.quest.trapiche = 1; this.write(); }
    }
  },

  // fogón: quedarse quieto al lado descansa, guarda, llena el aceite y pasa la noche
  updateRest(P, dt, night) {
    const R = G.run, F = SPOTS.fogon;
    const near = Math.hypot(P.x - F.x, P.y - F.y) < 2.8 * M && Math.hypot(P.vx, P.vy) < 15 && !G.boss && P.state === 'move' && !P.blocking;
    R.restT = near ? R.restT + dt : 0;
    if (R.restT > 1.6) {
      R.restT = -9; // una vez por visita
      // de noche, la primera vez antes de cada mito, la abuela cuenta la historia en la sábana
      const myth = night && !G.intro && Cuento.wants(R);
      if (myth) { Cuento.start(R, myth); if (G.vdog) { G.vdog.x = CUENTO_POS.dog.x; G.vdog.y = CUENTO_POS.dog.y; G.vdog.vx = G.vdog.vy = 0; G.vdog.state = 'echado'; G.vdog.cool = 30; G.vdog.face = -1.3; } P.x = CUENTO_POS.viewer.x; P.y = CUENTO_POS.viewer.y; P.face = Math.atan2(CUENTO_POS.screen.y - P.y, CUENTO_POS.screen.x - P.x); P.vx = P.vy = 0; return; }
      this.doRest(P, night);
    }
    if (!near && R.restT < 0) R.restT = 0;
    // la sábana no se atraviesa (solo está de noche)
    if (night && !G.intro) { const S = CUENTO_POS.screen, dx = P.x - S.x; if (Math.abs(dx) < 1.15 * M && Math.abs(P.y - S.y) < 14) P.y = S.y + (P.y >= S.y ? 14 : -14); }
  },
  doRest(P, night) {
    const R = G.run, F = SPOTS.fogon;
    P.hp = P.maxHp; P.oil = 100;
    if (night) { G.clock = 0.02; R.nights++; R.day++; G.fade = 1.2; for (const e of G.enemies) if (!e.dead) { e.dead = true; e.deathT = 9; } }
    Audio.play('select'); FX.ring(F.x, F.y, 10, 90, 0.7, 'orange', 4);
    this.write();
  },

  // mapa con niebla: celdas de 4 m que se descubren alrededor
  reveal(P) {
    const f = G.run.fog, cx = Math.floor(P.x / M / 4), cy = Math.floor(P.y / M / 4), r = 4;
    for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) {
      if (i * i + j * j > r * r) continue;
      const x = cx + i, y = cy + j; if (x < 0 || y < 0 || x >= 90 || y >= 65) continue;
      f[y * 90 + x] = 1;
    }
  },
};
