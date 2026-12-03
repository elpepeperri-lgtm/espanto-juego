// Sigilo: con el farol apagado los mitos solo te notan de cerca, si corres, si atacas o con un relámpago
import { G } from './state.js';
import { Audio } from './audio.js';
import { FX } from './fx.js';
import { rand, angTo, angDiff } from './util.js';

// de día no hay oscuridad aunque el farol esté apagado
export const dark = () => !!(G.player && G.player.lanternOn === false && !G.daylight);

// radio (px) en que el enemigo nota al jugador
function senseRadius(e, P) {
  if (P.lanternOn !== false || G.daylight || e.hunter) return 1100;
  const spd = Math.hypot(P.vx, P.vy);
  let r = e.ghost ? 150 : 120;
  if (spd > 160) r = 330;          // correr hace ruido
  else if (spd > 60) r = Math.max(r, 165);
  else if (spd < 12) r *= 0.75;    // quieto en lo oscuro
  if (P.state === 'attack' || P.state === 'stolen') r = Math.max(r, 240);
  if (P.burning > 0) r = Math.max(r, 400);
  if (e.boss) r *= 1.35;
  // de espaldas ve menos
  if (Math.cos(angDiff(e.face, angTo(e, P))) < 0.2) r *= 0.65;
  if (e.seen) r *= 1.5;
  // el relámpago te delata
  if (G.world && G.world.darkBoost > 0.35) r = Math.max(r, 560);
  if (G.flareT > 0 && G.flare && Math.hypot(G.flare.x - e.x, G.flare.y - e.y) < 260) r = Math.max(r, 140);
  return r;
}

export function perceive(e, dt) {
  const P = G.player;
  if (e.seen === undefined) { e.seen = true; e.lkx = P ? P.x : e.x; e.lky = P ? P.y : e.y; e.lostT = 0; e.alertT = 0; }
  if (e.alertT > 0) e.alertT -= dt;
  if (!P || P.dead) { e.seen = true; return; }
  const d = Math.hypot(P.x - e.x, P.y - e.y);
  if (d < senseRadius(e, P)) {
    if (!e.seen) { e.alertT = 1; Audio.at('alert', e); }
    e.seen = true; e.lkx = P.x; e.lky = P.y; e.lostT = 0;
  } else {
    if (e.seen) { e.seen = false; e.lostT = 0; e.sx = e.lkx; e.sy = e.lky; e.searchT = 0; Audio.at('lost', e); }
    e.lostT += dt;
  }
}

// a dónde va el enemigo que te perdió: al último sitio donde te vio y luego busca alrededor
const decoy = { x: 0, y: 0, vx: 0, vy: 0, r: 13, face: 0, state: 'move', dead: false, hp: 1, maxHp: 1, blocking: false, leap: null, invuln: 9, decoy: true, hurt() {}, stun() {}, stopBlock() {} };
export function searchTarget(e, dt) {
  e.searchT = (e.searchT || 0) - dt;
  if (e.searchT <= 0 || Math.hypot(e.sx - e.x, e.sy - e.y) < 50) {
    e.searchT = rand(1.6, 3.2);
    const a = rand(0, Math.PI * 2), r = e.lostT > 1 ? rand(60, 200) : 0;
    e.sx = e.lkx + Math.cos(a) * r; e.sy = e.lky + Math.sin(a) * r;
  }
  decoy.x = e.sx; decoy.y = e.sy; decoy.r = G.player.r;
  return decoy;
}

// golpe a un enemigo que no te ha visto: daño extra
export function sneakBonus(e) {
  if (e.seen !== false || e.dead) return 1;
  e.seen = true; e.alertT = 1;
  if (G.player) { e.lkx = G.player.x; e.lky = G.player.y; }
  Audio.at('sneak', e);
  FX.ring(e.x, e.y, e.r, e.r + 70, 0.45, 'purple', 5);
  FX.flash('170,120,255', 0.12);
  G.tut.sneak = true;
  return e.boss ? 1.6 : 3;
}

export function toggleLantern(P, on = !(P.lanternOn !== false)) {
  if (on && P.lanternLost) return false; // el farol está tirado en el piso
  P.lanternOn = on;
  Audio.play(on ? 'lanternOn' : 'lanternOff');
  if (on) for (const e of G.enemies) if (!e.dead && Math.hypot(e.x - P.x, e.y - P.y) < 1100) e.seen = true;
  return true;
}
