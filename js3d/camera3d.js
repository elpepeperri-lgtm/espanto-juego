// Cámara libre en tercera persona: detrás del hombro, se gira arrastrando el dedo en la mitad derecha
import * as THREE from 'three';
import { G } from '../js/state.js';
import { Input } from '../js/input.js';
import { FX } from '../js/fx.js';
import { angDiff, clamp } from '../js/util.js';
import { S, R3 } from './scene3d.js';
import { CUENTO_POS } from '../js/cuento.js';
import { TEJO } from '../js/tejo.js';
import { MIRADORES } from '../js/mirador.js';

const PITCH_MIN = 0.06, PITCH_MAX = 1.2;
export const CAM = {
  yaw: 0, pitch: 0.26, tyaw: 0, tpitch: 0.26,
  dist: 5.4, cur: 5.4, kick: 0, idle: 9, lock: null, lockT: 0,
  pv: new THREE.Vector3(), look: new THREE.Vector3(), ready: false,
  sens: 3, // 1..5 (ajustes)
};
try { const s = JSON.parse(localStorage.getItem('espanto-cfg') || '{}'); if (s.sens) CAM.sens = s.sens; } catch (e) { /* */ }
export function saveCamCfg() { try { localStorage.setItem('espanto-cfg', JSON.stringify({ sens: CAM.sens })); } catch (e) { /* */ } }

const gh = (x, y) => (R3.world && R3.world.height ? R3.world.height(x, y) : 0);
// yaw para que "adelante" apunte en la dirección (dx, dy) del mapa
export const yawFor = (dx, dy) => Math.atan2(-dx, -dy);

// objetivo fijado: el más cercano y más al centro de lo que se ve
export function pickLock() {
  const P = G.player; if (!P) return null;
  const fx = -Math.sin(CAM.yaw), fy = -Math.cos(CAM.yaw);
  let best = null, bs = 1e9;
  for (const e of G.enemies) {
    if (e.dead || e.spawnT > 0 || e.untouchable) continue;
    const dx = e.x - P.x, dy = e.y - P.y, d = Math.hypot(dx, dy) * S;
    if (d > 20) continue;
    const dot = (dx * fx + dy * fy) / (Math.hypot(dx, dy) || 1);
    const sc = d * (1.6 - dot) + (e === G.boss ? -3 : 0);
    if (sc < bs) { bs = sc; best = e; }
  }
  return best;
}
export function toggleLock() {
  if (CAM.lock) { CAM.lock = null; return false; }
  CAM.lock = pickLock();
  return !!CAM.lock;
}

// ---- choques: la cámara se acerca si algo la tapa ----
function hitDist(ax, ay, az, bx, by, bz) {
  const env = R3.env; let best = 1;
  if (!env) return 1;
  const dx = bx - ax, dz = bz - az, L2 = dx * dx + dz * dz || 1e-6;
  const test = (cx, cz, r, h0, h1) => {
    // segmento contra cilindro vertical (en planta), luego se mira la altura
    const fx = ax - cx, fz = az - cz;
    const b = fx * dx + fz * dz, c = fx * fx + fz * fz - r * r;
    if (c < 0) return; // si el jugador está dentro del círculo (junto a una casa) no cuenta
    const disc = b * b - L2 * c; if (disc < 0) return;
    const t = (-b - Math.sqrt(disc)) / L2;
    if (t < 0 || t > best) return;
    const y = ay + (by - ay) * t;
    if (y < h0 || y > h1) return;
    best = t;
  };
  for (const o of env.blockers || []) test(o.x, o.z, o.r, o.y0, o.y1);
  if (env.near) for (const o of env.near(ax, az, bx, bz)) test(o.x, o.z, o.r, o.y0, o.y1);
  // gente y animales: la cámara nunca se mete dentro de nadie
  const ppl = (G.npcs || []).concat(G.mule ? [G.mule] : [], G.goat ? [G.goat] : []);
  for (const p of ppl) { const px = p.x * S, pz = p.y * S; if (Math.abs(px - ax) > 9 || Math.abs(pz - az) > 9) continue; const gy = gh(p.x, p.y); test(px, pz, p.kid ? 0.32 : 0.48, gy - 0.5, gy + (p.kid ? 1.25 : 1.95)); }
  return best;
}

const _v = new THREE.Vector3();
export function updateCamera3p(dt) {
  const c = R3.camera, P = G.player;
  if (!P) return;
  // modo foto (solo desde la consola, para revisar desde cualquier ángulo)
  if (G.photo) { const S2 = 1 / 40, T = G.photo.at || P, h0 = gh(T.x, T.y); c.position.set(T.x * S2 + G.photo.x, h0 + G.photo.y, T.y * S2 + G.photo.z); c.lookAt(T.x * S2, h0 + (G.photo.ly ?? 1.1), T.y * S2); G.camYaw = CAM.yaw; return; }
  dt = Math.min(dt, 0.05);
  // inicio de cine: tomas fijas mientras el jugador no se mueve
  const IN = G.intro || G.fiesta;
  if (IN && IN.shot) { cineShot(c, IN, dt); G.camYaw = CAM.yaw; return; }
  if (G.cuento) { cuentoShot(c, dt); G.camYaw = CAM.yaw; return; }
  if (G.mirador && G.mirador.shot) { valleShot(c, G.mirador, dt); G.camYaw = CAM.yaw; return; }
  if (G.tejo) { tejoShot(c, dt); G.camYaw = CAM.yaw; return; }
  if (CAM.lastShot === 'cuento' || (CAM.lastShot && CAM.lastShot.startsWith && CAM.lastShot.startsWith('tejo'))) { CAM.lastShot = null; CAM.ready = false; }
  if (CAM.lastShot) { CAM.lastShot = null; const pt = IN && IN.pat; if (pt) CAM.tyaw = CAM.yaw = yawFor(pt.x - P.x, pt.y - P.y); else CAM.tyaw = CAM.yaw = yawFor(Math.cos(P.face), Math.sin(P.face)); CAM.tpitch = CAM.pitch = 0.26; CAM.ready = false; }
  // giro con el dedo (multitouch: no frena el joystick ni los botones)
  const k = 0.0016 + CAM.sens * 0.0011;
  const dx = Input.camDX, dy = Input.camDY; Input.camDX = Input.camDY = 0;
  const playing = G.state === 'play';
  if (playing && (dx || dy)) {
    if (!CAM.lock) CAM.tyaw -= dx * k;
    CAM.tpitch = clamp(CAM.tpitch + dy * k * 0.8, PITCH_MIN, PITCH_MAX);
    CAM.idle = 0;
  } else CAM.idle += dt;
  if (Input.camTouch) CAM.idle = 0;

  // objetivo fijado: la cámara gira sola hacia el enemigo
  const L = CAM.lock;
  if (L && (L.dead || !G.enemies.includes(L) || Math.hypot(L.x - P.x, L.y - P.y) * S > 26)) CAM.lock = null;
  // al empezar, la cámara arranca detrás del campesino
  if (G.state === 'play' && CAM.lastState === 'title') { CAM.tyaw = CAM.yaw = yawFor(Math.cos(P.face), Math.sin(P.face)); CAM.tpitch = CAM.pitch = 0.26; }
  CAM.lastState = G.state;
  // final: la cámara gira alrededor de la fiesta
  if (G.endT > 0.8 && G.endT < 15) { CAM.tyaw += dt * 0.22; CAM.tpitch = 0.28; CAM.idle = 0; }
  if (G.state === 'title') {
    CAM.tyaw += dt * 0.12; CAM.tpitch = 0.3;
  } else if (IN && IN.phase === 'caza' && IN.pat && CAM.idle > 1) {
    // persecución: la cámara busca sola a la Patasola
    const want = yawFor(IN.pat.x - P.x, IN.pat.y - P.y);
    CAM.tyaw += angDiff(CAM.tyaw, want) * Math.min(1, dt * 1.2);
  } else if (CAM.lock) {
    const want = yawFor(CAM.lock.x - P.x, CAM.lock.y - P.y);
    CAM.tyaw += angDiff(CAM.tyaw, want) * Math.min(1, dt * 5);
    CAM.lockT = Math.min(1, CAM.lockT + dt * 3);
  } else {
    CAM.lockT = Math.max(0, CAM.lockT - dt * 3);
    // al correr se acomoda sola detrás si no la estoy moviendo
    const spd = Math.hypot(P.vx, P.vy);
    if (playing && CAM.idle > 0.7 && spd > 150 && P.state === 'move') {
      const want = yawFor(P.vx, P.vy), d = angDiff(CAM.tyaw, want);
      if (Math.abs(d) < 2.2) CAM.tyaw += d * Math.min(1, dt * 1.6 * Math.min(1, (CAM.idle - 0.7) * 2));
    }
  }
  // suavizado (sin mareo: sigue al dedo casi al instante pero sin saltos)
  const sm = 1 - Math.exp(-dt * 22);
  CAM.yaw += angDiff(CAM.yaw, CAM.tyaw) * sm;
  CAM.pitch += (CAM.tpitch - CAM.pitch) * sm;
  G.camYaw = CAM.yaw;

  // punto de giro: la cabeza del campesino (sigue suave)
  const lh = P.leap ? P.leap.h * S * (P.xleap ? 0.9 : 0.6) : 0;
  _v.set(P.x * S, gh(P.x, P.y) + 1.45 + lh, P.y * S);
  if (!CAM.ready) { CAM.pv.copy(_v); CAM.ready = true; }
  CAM.pv.lerp(_v, 1 - Math.exp(-dt * 14));
  // pantalla de título: la cámara gira despacio alrededor del campesino, baja, para que se vea la lluvia y su farol
  if (G.state === 'title') {
    const r = 4.6, ty = CAM.yaw;
    c.position.set(CAM.pv.x + Math.sin(ty) * r, CAM.pv.y - 0.25, CAM.pv.z + Math.cos(ty) * r);
    const fl0 = gh(c.position.x / S, c.position.z / S) + 0.5; if (c.position.y < fl0) c.position.y = fl0;
    c.lookAt(CAM.pv.x + Math.cos(ty) * 1.5, CAM.pv.y + 0.45, CAM.pv.z - Math.sin(ty) * 1.5);
    R3.moon.target.position.set(CAM.pv.x, 0, CAM.pv.z);
    G.camRightX = Math.cos(ty); G.camRightY = -Math.sin(ty);
    return;
  }
  const sy = Math.sin(CAM.yaw), cy = Math.cos(CAM.yaw), sp = Math.sin(CAM.pitch), cp = Math.cos(CAM.pitch);
  // por encima del hombro derecho
  const sh = 0.85 + CAM.lockT * 0.1; // más al hombro derecho: el campesino no tapa el centro
  const ax = CAM.pv.x + cy * sh, ay = CAM.pv.y, az = CAM.pv.z - sy * sh;
  const zoom = R3.camZoom || 1;
  let want = CAM.dist * zoom * (1 + CAM.lockT * 0.15) * (1 + Math.max(0, CAM.pitch - 0.6) * 0.5);
  if (G.inCave) want = Math.min(want, 3.4);
  let bx = ax + sy * cp * want, by = ay + sp * want, bz = az + cy * cp * want;
  // dos rayos: desde el hombro y desde la cabeza (que nada quede entre la cámara y el cuerpo)
  const t = Math.min(hitDist(ax, ay, az, bx, by, bz), hitDist(CAM.pv.x, ay, CAM.pv.z, bx - cy * sh, by, bz + sy * sh));
  const d = Math.max(0.6, want * t - 0.3);
  CAM.cur += (d - CAM.cur) * (d < CAM.cur ? 1 - Math.exp(-dt * 30) : 1 - Math.exp(-dt * 3));
  bx = ax + sy * cp * CAM.cur; by = ay + sp * CAM.cur; bz = az + cy * cp * CAM.cur;
  // muy pegada (árboles o rocas detrás): sube para mirar por encima del hombro
  by += Math.max(0, 1.7 - CAM.cur) * 0.9;
  // en la cueva no se sale por el techo
  if (G.inCave) by = Math.min(by, gh(bx / S, bz / S) + 3.6);
  // nunca debajo del suelo
  const fl = gh(bx / S, bz / S) + 0.35;
  if (by < fl) by = fl;
  // sacudida
  const sx = FX.sx * 0.006, syy = FX.sy * 0.006;
  c.position.set(bx + cy * sx, by - syy, bz - sy * sx);
  // mirada: un poco adelante; con objetivo fijado, entre los dos
  CAM.look.set(ax - sy * 1.2, ay - 0.15, az - cy * 1.2);
  if (CAM.lock) {
    const e = CAM.lock;
    _v.set(e.x * S, gh(e.x, e.y) + (e === G.boss ? 1.6 : 1.0), e.y * S);
    CAM.look.lerp(_v, 0.3 * CAM.lockT);
  }
  c.lookAt(CAM.look);
  // golpe de cámara (parry, remate): se cierra el ángulo un instante
  if (CAM.kick > 0 || c.fov !== R3.baseFov) {
    CAM.kick = Math.max(0, CAM.kick - dt * 2.2);
    c.fov = R3.baseFov - CAM.kick * CAM.kick * 9;
    c.updateProjectionMatrix();
  }
  R3.moon.target.position.set(CAM.pv.x, 0, CAM.pv.z);
  R3.camRight = { x: cy, y: -sy };
  // para el sonido y la capa del suelo: centro en el jugador, un poco adelante
  G.camRightX = cy; G.camRightY = -sy;
}

// pasa un punto del mundo (px del juego) a la pantalla; null si está detrás
export function toScreen(x, y, h = 1) {
  _v.set(x * S, gh(x, y) + h, y * S).project(R3.camera);
  if (_v.z > 1) return null;
  return { x: (_v.x * 0.5 + 0.5) * G.W, y: (-_v.y * 0.5 + 0.5) * G.H, on: Math.abs(_v.x) < 1 && Math.abs(_v.y) < 1 };
}

// tomas del inicio: vuelta alta por la fiesta, el niño cuando se apagan los faroles y la llegada de la Patasola
const _cp = new THREE.Vector3(), _cl = new THREE.Vector3();
function cineShot(c, I, dt) {
  const S2 = 1 / 40, kid = I.kid, pat = I.pat;
  if (I.shot === 'orbita') {
    const cx = 180, cz = 186, a = 0.9 + I.T * 0.11, h = gh(cx * 40, cz * 40);
    _cp.set(cx + Math.cos(a) * 15, h + 6.2 - I.T * 0.25, cz + Math.sin(a) * 15); _cl.set(cx, h + 1.0, cz);
  } else if (I.shot === 'nino') {
    // desde el oeste: el niño con la fuente, la fogata, los faroles y las casas detrás
    const kx = kid.x * S2, kz = kid.y * S2, h = gh(kid.x, kid.y), d = 5.4 - Math.min(1, I.t / 8) * 1.6;
    _cp.set(kx - 0.98 * d, h + 1.5, kz - 0.2 * d); _cl.set(kx, h + 1.0, kz);
  } else {
    const kx = kid.x * S2, kz = kid.y * S2, h = gh(kid.x, kid.y), px = pat ? pat.x * S2 : kx - 10, pz = pat ? pat.y * S2 : kz;
    // detrás del niño (lado del pueblo, lejos del humo), mirando al monte por donde llega ella
    _cp.set(kx + 0.8 * 3.4, h + 1.6, kz + 0.6 * 3.4); _cl.set((kx * 3 + px) / 4, h + 1.0, (kz * 3 + pz) / 4);
  }
  if (CAM.lastShot !== I.shot) { CAM.lastShot = I.shot; c.position.copy(_cp); CAM.cl = _cl.clone(); }
  else { const k = 1 - Math.exp(-dt * 2.5); c.position.lerp(_cp, k); CAM.cl.lerp(_cl, k); }
  c.lookAt(CAM.cl);
}

// D8 · mirador: desde atrás del campesino, la cámara sube y se abre despacio sobre el valle
function valleShot(c, V, dt) {
  const m = MIRADORES[V.i], S2 = 1 / 40, h = gh(m.x * 40, m.y * 40), k = Math.min(1, V.t / 6), e = k * k * (3 - 2 * k);
  const a = m.a + Math.sin(V.t * 0.35) * 0.18, back = 3.5 + e * 3, up = 1.8 + e * 4.5;
  _cp.set(m.x - Math.cos(a) * back, h + up, m.y - Math.sin(a) * back);
  const lh = gh(m.look.x * 40, m.look.y * 40);
  _cl.set(m.x + Math.cos(a) * 60, h + (lh - h) * 0.35 + 1.5 - e * 1.5, m.y + Math.sin(a) * 60);
  if (CAM.lastShot !== 'valle' || V.t < 0.04) { CAM.lastShot = 'valle'; c.position.copy(_cp); CAM.cl = _cl.clone(); }
  else { const kk = 1 - Math.exp(-dt * 3); c.position.lerp(_cp, kk); CAM.cl.lerp(_cl, kk); }
  c.lookAt(CAM.cl);
}
// la abuela cuenta: la cámara mira la sábana desde donde está la gente (el campesino a la izquierda, la abuela a la derecha)
function cuentoShot(c, dt) {
  const S2 = 1 / 40, A = CUENTO_POS.cam, B = CUENTO_POS.screen, h = gh(B.x, B.y);
  _cp.set(A.x * S2, h + 1.3, A.y * S2); _cl.set(B.x * S2 + 0.15, h + 1.0, B.y * S2);
  if (CAM.lastShot !== 'cuento') { CAM.lastShot = 'cuento'; c.position.copy(_cp); CAM.cl = _cl.clone(); }
  else { const k = 1 - Math.exp(-dt * 2); c.position.lerp(_cp, k); CAM.cl.lerp(_cl, k); }
  c.lookAt(CAM.cl);
}

// tejo: detrás del que lanza mirando la cancha; al caer, de cerca a la caja
function tejoShot(c, dt) {
  const T = G.tejo, S2 = 1 / 40, O = TEJO.O, B = TEJO.B, h = gh(B.x, B.y), close = T.phase === 'result' || T.phase === 'fin';
  const key = close ? 'tejoB' : 'tejoA';
  if (close) { const D = T.disc, lat = D ? D.lat : 0; _cp.set(B.x * S2 - 2.4, h + 1.25, B.y * S2 + 0.9); _cl.set(B.x * S2, h + 0.35, B.y * S2 + lat * 0.5); }
  else { const ho = gh(O.x, O.y); _cp.set(O.x * S2 - 1.9, ho + 1.75, O.y * S2 + 1.3); _cl.set(B.x * S2, h + 0.5, B.y * S2); }
  if (CAM.lastShot !== key) { CAM.lastShot = key; c.position.copy(_cp); CAM.cl = _cl.clone(); }
  else { const k = 1 - Math.exp(-dt * 4); c.position.lerp(_cp, k); CAM.cl.lerp(_cl, k); }
  c.lookAt(CAM.cl);
}
