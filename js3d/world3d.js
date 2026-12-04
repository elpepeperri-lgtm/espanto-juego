// Mundo 3D por trozos: terreno, agua, vegetación instanciada, pueblo, cielo de día y noche
import * as THREE from 'three';
import { mergeGeometries } from '../lib/three/examples/jsm/utils/BufferGeometryUtils.js';
import { G } from '../js/state.js';
import { FX } from '../js/fx.js';
import { M, ZONES, BRIDGE, fbm2, pathDist } from '../js/vereda.js';
import { Fire } from '../js/fire.js';
import { Sky } from './sky3d.js';
import { S, R3 } from './scene3d.js';
import { detailTextures, barkTextures, leafTexture, softSprite, glowTexture, waterNormal, grassBlade, fbm, woolTexture } from './tex.js';
import { VLight } from './lights3d.js';

const CH = 32; // metros por trozo
const FLOWER_COLS = [0xf4f0e8, 0xffd23a, 0xc070e0, 0xe8462e, 0x5a86e8];
const DETAIL = new Set(['grass', 'bush', 'cafe', 'ft', 'roseta', 'flower', 'puddle', 'roots', 'fern', 'heliL', 'heliF', 'litter', 'mist']);
const V = new THREE.Vector3(), Q = new THREE.Quaternion(), SC = new THREE.Vector3(), MT = new THREE.Matrix4(), CO = new THREE.Color();
let W = null, root = null, mats = null, geos = null;
const chunks = new Map();
let pending = 0;
// trozos que faltan por construir alrededor de la cámara (el precompilado espera a que estén todos)
export function worldPending() { return pending; }
const env = { flies: null, fog: [], rain: null, water: [], lights: [], houseLights: [], t: 0 };

// ---------- geometrías base (se crean una vez y se reutilizan) ----------
function rngf(seed) { let a = seed | 0; return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
function blobGeo(R, radius, n, flat = 0.7, detail = 2) {
  const parts = [];
  for (let i = 0; i < n; i++) {
    const g = new THREE.IcosahedronGeometry(radius * (0.45 + R() * 0.3), detail);
    const p = g.attributes.position;
    for (let k = 0; k < p.count; k++) { const x = p.getX(k), y = p.getY(k), z = p.getZ(k); const d = 0.8 + fbm(x * 2 + i * 3, z * 2 + y, 64, 3, 5) * 0.45; p.setXYZ(k, x * d, y * d * flat, z * d); }
    const a = R() * 6.28, r = radius * R() * 0.55;
    g.translate(Math.cos(a) * r, (R() - 0.3) * radius * 0.35, Math.sin(a) * r);
    parts.push(g);
  }
  const m = mergeGeometries(parts); m.computeVertexNormals(); return m;
}
function rockGeo(R) {
  const g = new THREE.IcosahedronGeometry(1, 2), p = g.attributes.position;
  const sx = 0.7 + R() * 0.7, sz = 0.7 + R() * 0.7, sy = 0.45 + R() * 0.45, seed = R() * 50;
  for (let k = 0; k < p.count; k++) { const x = p.getX(k), y = p.getY(k), z = p.getZ(k); const d = 0.7 + fbm(x * 2.5 + seed, z * 2.5 + y * 2, 64, 3, 9) * 0.6; p.setXYZ(k, x * d * sx, Math.max(-0.2, y * d * sy), z * d * sz); }
  g.computeVertexNormals(); return g;
}
// copa hecha de muchas tarjetas de hojas (en vez de una bola lisa); normales hacia afuera para que se ilumine redondita
function leafCluster(R, radius, n, flat = 0.75, size = 1.1) {
  const pos = [], nor = [], uv = [], idx = [];
  for (let i = 0; i < n; i++) {
    // punto dentro de un elipsoide, más denso hacia afuera
    let x, y, z; do { x = R() * 2 - 1; y = R() * 2 - 1; z = R() * 2 - 1; } while (x * x + y * y + z * z > 1);
    const L = Math.hypot(x, y, z) || 1, k = 0.55 + 0.45 * Math.cbrt(R());
    x = x / L * k * radius; y = y / L * k * radius * flat; z = z / L * k * radius;
    const s = size * (0.7 + R() * 0.6);
    const a = R() * Math.PI, b = R() * Math.PI;
    const ux = Math.cos(a), uz = Math.sin(a), uy = 0; const vx = -Math.sin(a) * Math.cos(b), vy = Math.sin(b), vz = Math.cos(a) * Math.cos(b);
    const base = pos.length / 3;
    for (const [i0, j0] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
      pos.push(x + (ux * i0 + vx * j0) * s * 0.5, y + (uy * i0 + vy * j0) * s * 0.5, z + (uz * i0 + vz * j0) * s * 0.5);
      const nl = Math.hypot(x, y / flat, z) || 1; nor.push(x / nl, (y / flat) / nl * 0.8 + 0.2, z / nl);
      uv.push((i0 + 1) / 2, (j0 + 1) / 2);
    }
    idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx); g.computeBoundingSphere();
  return g;
}
function leafAtlas() {
  const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d');
  const R = rngf(5);
  for (let i = 0; i < 90; i++) {
    const px = 20 + R() * 216, py = 20 + R() * 216, a = R() * 6.28, l = 16 + R() * 18, w = l * 0.42;
    const g = 70 + R() * 70;
    x.save(); x.translate(px, py); x.rotate(a);
    x.fillStyle = `rgb(${g * 0.55 | 0},${g + 40 | 0},${g * 0.4 | 0})`;
    x.beginPath(); x.moveTo(-l / 2, 0); x.quadraticCurveTo(0, -w, l / 2, 0); x.quadraticCurveTo(0, w, -l / 2, 0); x.fill();
    x.strokeStyle = 'rgba(20,40,10,0.5)'; x.lineWidth = 1; x.beginPath(); x.moveTo(-l / 2, 0); x.lineTo(l / 2, 0); x.stroke();
    x.restore();
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return t;
}
// viento: las puntas se mecen según su posición en el mundo
function addWind(sh, amp, rigid) {
  sh.uniforms.uTime = R3.uTime;
  sh.vertexShader = 'uniform float uTime;' + String.fromCharCode(10) + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
    { vec3 ip = vec3(instanceMatrix[3][0], instanceMatrix[3][1], instanceMatrix[3][2]);
      float h = ${rigid ? 'clamp(position.y * 0.35, 0.0, 1.0)' : 'clamp(position.y * 2.2, 0.0, 1.0)'};
      float w = sin(uTime * 1.6 + ip.x * 0.31 + ip.z * 0.23) + 0.5 * sin(uTime * 3.1 + ip.x * 0.7 + position.x * 2.0);
      transformed.x += w * ${amp.toFixed(3)} * h; transformed.z += cos(uTime * 1.3 + ip.z * 0.4) * ${amp.toFixed(3)} * 0.6 * h; }`);
}
// tronco con forma: base ensanchada, curvo, sección irregular; kind 2 con horqueta
function trunkGeo(R, kind) {
  const SEG = 10, RAD = 10, pos = [], uv = [], idx = [];
  const bx = (R() - 0.5) * 0.55, bz = (R() - 0.5) * 0.55, ph = R() * 6.28;
  for (let j = 0; j <= SEG; j++) {
    const y = j / SEG, cx = bx * y * y, cz = bz * y * y;
    const r0 = 0.19 + 0.15 * (1 - y) * (1 - y) + 0.24 * Math.exp(-y * 14);
    for (let i = 0; i <= RAD; i++) {
      const a = i / RAD * Math.PI * 2, rr = r0 * (1 + 0.11 * Math.sin(a * 3 + ph + y * 5) + 0.06 * Math.sin(a * 7 + y * 11));
      pos.push(cx + Math.cos(a) * rr, y, cz + Math.sin(a) * rr); uv.push(i / RAD, y * 3);
    }
  }
  for (let j = 0; j < SEG; j++) for (let i = 0; i < RAD; i++) { const a = j * (RAD + 1) + i, b = a + RAD + 1; idx.push(a, b, a + 1, a + 1, b, b + 1); }
  let g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
  // la costura (primera y última columna) con la misma normal: sin raya clara
  const nr = g.attributes.normal; for (let j = 0; j <= SEG; j++) { const a = j * (RAD + 1), b = a + RAD; const x = (nr.getX(a) + nr.getX(b)) / 2, y = (nr.getY(a) + nr.getY(b)) / 2, z = (nr.getZ(a) + nr.getZ(b)) / 2; nr.setXYZ(a, x, y, z); nr.setXYZ(b, x, y, z); }
  if (kind === 2) {
    const br = [];
    for (const sd of [-1, 1]) { const c = new THREE.CylinderGeometry(0.05, 0.1, 0.4, 7); c.translate(0, 0.2, 0); c.rotateZ(sd * 0.75); c.rotateY(ph); c.translate(bx * 0.5, 0.62, bz * 0.5); br.push(c); }
    g = mergeGeometries([g, ...br]);
  }
  return g;
}
// raíces que salen del tronco y se meten en la tierra (sin estirar con la altura del árbol)
function rootsGeo(R) {
  const parts = [];
  const n = 5;
  for (let i = 0; i < n; i++) {
    const b = new THREE.BoxGeometry(0.13, 0.42, 1.15, 1, 1, 3); b.translate(0, 0.21, 0.57);
    const sh = b.attributes.position;
    for (let k = 0; k < sh.count; k++) { const y = sh.getY(k), z = sh.getZ(k), t = Math.min(1, z / 1.15); sh.setY(k, y * Math.pow(1 - t, 1.4) - t * 0.08); sh.setX(k, sh.getX(k) * (1 - t * 0.6)); }
    b.rotateY(i / n * Math.PI * 2 + R() * 0.6);
    parts.push(b.toNonIndexed());
  }
  const g = mergeGeometries(parts); g.computeVertexNormals(); return g;
}
// bejucos que cuelgan del borde de la copa (planos cruzados)
function vineGeo(R) {
  const parts = [];
  for (let k = 0; k < 6; k++) {
    const a = R() * 6.28, r = 1.1 + R() * 0.9, L = 2 + R() * 1.6;
    for (const ry of [0, Math.PI / 2]) { const p = new THREE.PlaneGeometry(0.24, L, 1, 4); p.translate(0, -L / 2, 0); p.rotateY(ry + a); p.translate(Math.cos(a) * r, 0, Math.sin(a) * r); parts.push(p); }
  }
  return mergeGeometries(parts);
}
// hojas arqueadas alrededor de un centro (helecho, heliconia)
function leafFan(R, n, w, l, arch, tilt, y0 = 0) {
  const parts = [];
  for (let i = 0; i < n; i++) {
    const lf = new THREE.PlaneGeometry(w, l, 1, 6), lp = lf.attributes.position;
    for (let k = 0; k < lp.count; k++) { const yy = lp.getY(k) + l / 2; lp.setY(k, yy); lp.setZ(k, -yy * yy * arch); }
    lf.rotateX(-tilt - R() * 0.35); lf.rotateY(i / n * Math.PI * 2 + R() * 0.4); lf.translate(0, y0, 0); parts.push(lf);
  }
  return mergeGeometries(parts);
}
function grassClump(R) {
  const pos = [], col = [], nor = [], idx = [];
  const NB = 8, SEGS = 2;
  for (let b = 0; b < NB; b++) {
    const a = R() * 6.28, r = Math.sqrt(R()) * 0.22, h = 0.28 + R() * 0.45, w = 0.022 + R() * 0.018, lean = 0.1 + R() * 0.25, fa = a + (R() - 0.5) * 1.2;
    const bx = Math.cos(a) * r, bz = Math.sin(a) * r, dx = Math.cos(fa), dz = Math.sin(fa), px = -dz, pz = dx;
    const base = pos.length / 3;
    for (let k = 0; k <= SEGS; k++) {
      const t = k / SEGS, ww = w * (1 - t * 0.85), off = lean * t * t * h;
      const cx = bx + dx * off, cz = bz + dz * off, cy = h * t;
      pos.push(cx - px * ww, cy, cz - pz * ww, cx + px * ww, cy, cz + pz * ww);
      const dry = b % 4 === 0 ? 1 : 0; for (let q = 0; q < 2; q++) { col.push(0.07 + 0.2 * t + dry * 0.08 * t, 0.11 + 0.27 * t, 0.04 + 0.08 * t); nor.push(dx * 0.3, 1, dz * 0.3); }
    }
    for (let k = 0; k < SEGS; k++) { const i0 = base + k * 2; idx.push(i0, i0 + 1, i0 + 2, i0 + 1, i0 + 3, i0 + 2); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setIndex(idx); g.computeBoundingSphere(); return g;
}
function buildGeos() {
  const R = rngf(99);
  const trunk = new THREE.CylinderGeometry(0.22, 0.38, 1, 9); trunk.translate(0, 0.5, 0);
  // copas de varios lóbulos (no bolas iguales)
  const lobe = (rad, n, fl, sz, ox, oy, oz) => { const g = leafCluster(R, rad, n, fl, sz); g.translate(ox, oy, oz); return g; };
  const canopies = [0, 1, 2].map((i) => mergeGeometries([lobe(1.9 + i * 0.2, 42, 0.62, 1.25, 0.7, 0, 0.2), lobe(1.6 + i * 0.15, 32, 0.7, 1.2, -0.8, 0.45, 0.55), lobe(1.45, 28, 0.6, 1.2, 0.05, 0.8 + i * 0.2, -0.9)]));
  const trunks = [0, 1, 2].map((k) => trunkGeo(R, k));
  const roots = rootsGeo(R), vines = vineGeo(R);
  const fern = leafFan(R, 10, 0.3, 1.05, 0.45, 0.75);
  const heliL = leafFan(R, 5, 0.34, 1.5, 0.09, 0.22);
  // flor de heliconia: brácteas rojas en zigzag sobre un tallo
  const hf = []; const stalk = new THREE.CylinderGeometry(0.015, 0.02, 0.9, 5); stalk.translate(0, 1.05, 0); hf.push(stalk);
  for (let k = 0; k < 6; k++) { const c = new THREE.ConeGeometry(0.045, 0.24, 5); c.rotateZ((k % 2 ? 1 : -1) * 1.2); c.translate((k % 2 ? -1 : 1) * 0.09, 0.7 + k * 0.12, 0); hf.push(c); }
  const heliF = mergeGeometries(hf.map((g) => g.toNonIndexed())); heliF.computeVertexNormals();
  // tronco caído con dos muñones de rama (eje X, largo 1)
  const lg = new THREE.CylinderGeometry(0.27, 0.32, 1, 10); lg.rotateZ(Math.PI / 2); lg.translate(0, 0.2, 0);
  const st1 = new THREE.CylinderGeometry(0.05, 0.08, 0.5, 6); st1.rotateX(-0.6); st1.translate(0.15, 0.35, 0.15);
  const st2 = new THREE.CylinderGeometry(0.04, 0.07, 0.4, 6); st2.rotateZ(0.9); st2.translate(-0.3, 0.38, -0.05);
  const log = mergeGeometries([lg.toNonIndexed(), st1.toNonIndexed(), st2.toNonIndexed()]);
  const litter = new THREE.PlaneGeometry(1.4, 1.4); litter.rotateX(-Math.PI / 2);
  const sh1 = new THREE.PlaneGeometry(1.5, 11); sh1.translate(0, 5.5, 0); const sh2 = sh1.clone(); sh2.rotateY(Math.PI / 2);
  const shaft = mergeGeometries([sh1, sh2]); shaft.rotateZ(0.32); shaft.rotateY(0.6);
  const mist = new THREE.PlaneGeometry(9, 9); mist.rotateX(-Math.PI / 2);
  const bush = leafCluster(R, 0.9, 22, 0.8, 0.75);
  const cafe = leafCluster(R, 0.7, 20, 1.1, 0.6);
  // palma: tronco curvo + hojas
  const pt = new THREE.CylinderGeometry(0.12, 0.18, 6, 7); pt.translate(0, 3, 0);
  const fronds = [];
  for (let i = 0; i < 9; i++) { const f = new THREE.PlaneGeometry(1.1, 2.8, 1, 5); const p = f.attributes.position; for (let k = 0; k < p.count; k++) { const yy = p.getY(k) + 1.3; p.setZ(k, -yy * yy * 0.12); p.setY(k, yy); } f.rotateX(-1.1); f.rotateY((i / 9) * 6.28); f.translate(0, 6, 0); fronds.push(f); }
  const frondG = mergeGeometries(fronds);
  // guadua: varias cañas
  const canes = []; for (let i = 0; i < 7; i++) { const c = new THREE.CylinderGeometry(0.06, 0.07, 7 + R() * 3, 6); c.translate(0, 4, 0); c.rotateZ((R() - 0.5) * 0.35); c.rotateX((R() - 0.5) * 0.35); c.translate((R() - 0.5) * 0.8, 0, (R() - 0.5) * 0.8); canes.push(c); }
  const guadua = mergeGeometries(canes);
  // frailejón: tallo grueso + roseta
  const ft = new THREE.CylinderGeometry(0.12, 0.16, 1.1, 7); ft.translate(0, 0.55, 0);
  const ros = []; for (let i = 0; i < 14; i++) { const l = new THREE.PlaneGeometry(0.16, 0.55); l.translate(0, 0.27, 0); l.rotateX(-0.6 - R() * 0.5); l.rotateY((i / 14) * 6.28); l.translate(0, 1.1, 0); ros.push(l); }
  const roseta = mergeGeometries(ros);
  const rocks = [0, 1, 2, 3, 4].map(() => rockGeo(R));
  const q1 = new THREE.PlaneGeometry(0.7, 0.55); q1.translate(0, 0.27, 0); const q2 = q1.clone(); q2.rotateY(Math.PI / 2);
  const grass = mergeGeometries([q1, q2]); const gn = grass.attributes.normal; for (let i = 0; i < gn.count; i++) gn.setXYZ(i, 0, 1, 0);
  // flor: dos planos cruzados chicos con cabezas de color
  const f1 = new THREE.PlaneGeometry(0.32, 0.36); f1.translate(0, 0.18, 0); const f2 = f1.clone(); f2.rotateY(Math.PI / 2);
  const flower = mergeGeometries([f1, f2]); const fn = flower.attributes.normal; for (let i = 0; i < fn.count; i++) fn.setXYZ(i, 0, 1, 0);
  const puddle = new THREE.CircleGeometry(0.5, 14); puddle.rotateX(-Math.PI / 2);
  // ceiba: tronco grueso con raíces tablares y copa ancha y plana
  const ct = new THREE.CylinderGeometry(0.55, 0.95, 1, 12); ct.translate(0, 0.5, 0);
  const buttress = []; for (let i = 0; i < 6; i++) { const b = new THREE.BoxGeometry(0.14, 1, 1.4); b.translate(0, 0.5, 0.7); const sh = b.attributes.position; for (let k = 0; k < sh.count; k++) { const y = sh.getY(k), z = sh.getZ(k); sh.setY(k, y * (1 - z / 1.6)); } b.rotateY(i / 6 * Math.PI * 2); buttress.push(b); }
  const ceibaT = mergeGeometries([ct.toNonIndexed(), ...buttress.map((b) => b.toNonIndexed())]); ceibaT.computeVertexNormals();
  const ceibaC = leafCluster(R, 5.5, 170, 0.32, 2.1);
  // plátano: tallo verde y hojas largas caídas
  const pS = new THREE.CylinderGeometry(0.12, 0.17, 2.6, 8); pS.translate(0, 1.3, 0);
  const pl = []; for (let i = 0; i < 8; i++) { const lf = new THREE.PlaneGeometry(0.55, 2.1, 1, 6); const lp = lf.attributes.position; for (let k = 0; k < lp.count; k++) { const yy = lp.getY(k) + 1.05; lp.setY(k, yy); lp.setZ(k, -yy * yy * 0.18); } lf.rotateX(-0.9 + (i % 3) * 0.2); lf.rotateY(i / 8 * Math.PI * 2 + (i % 2) * 0.3); lf.translate(0, 2.5, 0); pl.push(lf); }
  const platL = mergeGeometries(pl);
  // yarumo: tronco claro y delgado, copa de hojas plateadas en sombrilla
  const yT = new THREE.CylinderGeometry(0.1, 0.16, 7, 8); yT.translate(0, 3.5, 0);
  const yarC = leafCluster(R, 2.6, 60, 0.35, 1.5);
  // palma de cera: altísima y delgada, con anillos, y un penacho arriba
  const pcT = new THREE.CylinderGeometry(0.14, 0.2, 16, 8, 8); pcT.translate(0, 8, 0);
  const clump = grassClump(R);
  geos = { clump, trunks, roots, vines, fern, heliL, heliF, log, litter, shaft, mist, trunk, canopies, bush, cafe, pt, frondG, guadua, ft, roseta, rocks, grass, flower, puddle, ceibaT, ceibaC, pS, platL, yT, yarC, pcT };
}
// las copas se disuelven con un patrón cuando tapan al jugador (funciona con instancias)
function addCanopyFade(m, amp = 0.12) {
  m.onBeforeCompile = (sh) => {
    addWind(sh, amp, true);
    sh.uniforms.uP = R3.uP;
    sh.vertexShader = 'varying vec3 vWp;\n' + sh.vertexShader.replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvWp = (modelMatrix * instanceMatrix * vec4(transformed,1.0)).xyz;');
    sh.uniforms.uCam = R3.uCam;
    sh.fragmentShader = 'uniform vec3 uP, uCam; varying vec3 vWp;\n' + sh.fragmentShader.replace('void main() {', `void main() {
      // hojas entre la cámara y el campesino: se disuelven para que siempre se le vea
      vec3 seg = uP - uCam; float tt = clamp(dot(vWp - uCam, seg) / max(dot(seg, seg), 0.001), 0.0, 1.0);
      float dd = length(vWp - (uCam + seg * tt));
      if (tt < 0.97 && dd < 2.6) { float dither = fract(sin(dot(floor(gl_FragCoord.xy), vec2(12.9898,78.233))) * 43758.5453); if (dither > (dd - 1.0) / 1.6) discard; }`);
  };
}
// lo que se meta entre la cámara y el campesino se disuelve (troncos, postes, paredes, rocas, matas)
const FADE_FS = `
      vec3 fseg = uP - uCam; float ftt = clamp(dot(vFw - uCam, fseg) / max(dot(fseg, fseg), 0.001), 0.0, 1.0);
      float fdd = length(vFw - (uCam + fseg * ftt));
      float fcam = length(vFw - uCam); if (fcam < 1.0) { float fdc = fract(sin(dot(floor(gl_FragCoord.xy), vec2(39.3468, 11.135))) * 43758.5453); if (fdc > (fcam - 0.35) / 0.65) discard; }
      if (ftt < 0.93 && fdd < FADE_R) { float fdi = fract(sin(dot(floor(gl_FragCoord.xy), vec2(12.9898,78.233))) * 43758.5453); if (fdi > (fdd - FADE_R * 0.45) / (FADE_R * 0.55)) discard; }`;
function occFade(sh, r = 1.1) {
  sh.uniforms.uP = R3.uP; sh.uniforms.uCam = R3.uCam;
  sh.vertexShader = 'varying vec3 vFw;' + String.fromCharCode(10) + sh.vertexShader.replace('#include <worldpos_vertex>', `#include <worldpos_vertex>
    #ifdef USE_INSTANCING
      vFw = (modelMatrix * instanceMatrix * vec4(transformed, 1.0)).xyz;
    #else
      vFw = (modelMatrix * vec4(transformed, 1.0)).xyz;
    #endif`);
  sh.fragmentShader = 'uniform vec3 uP, uCam; varying vec3 vFw;' + String.fromCharCode(10) + '#define FADE_R ' + r.toFixed(2) + String.fromCharCode(10) + sh.fragmentShader.replace('void main() {', 'void main() {' + FADE_FS);
}
// (la clave del programa incluye la del material anterior: si no, dos materiales con distinto viento compartían shader)
export function fadeMat(m, r) { const prev = m.onBeforeCompile, pk = Object.prototype.hasOwnProperty.call(m, 'customProgramCacheKey') ? m.customProgramCacheKey : null; m.onBeforeCompile = (sh, rd) => { if (prev) prev(sh, rd); occFade(sh, r); }; m.customProgramCacheKey = () => 'fade' + r + (prev ? 'p' : '') + (pk ? pk.call(m) : ''); return m; }
function windMat(m, amp = 0.05) { m.onBeforeCompile = (sh) => addWind(sh, amp, true); m.customProgramCacheKey = () => 'wind' + amp; return fadeMat(m, 1.0); }
// musgo en las caras de arriba (piedras y troncos caídos)
const NL = String.fromCharCode(10);
function mossify(m, amt = 0.8) {
  const prev = m.onBeforeCompile;
  m.onBeforeCompile = (sh, r) => {
    if (prev) prev(sh, r);
    sh.vertexShader = 'varying vec3 vMossN;' + NL + sh.vertexShader.replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>' + NL + '#ifdef USE_INSTANCING' + NL + 'vMossN = normalize(mat3(modelMatrix) * mat3(instanceMatrix) * objectNormal);' + NL + '#else' + NL + 'vMossN = normalize(mat3(modelMatrix) * objectNormal);' + NL + '#endif');
    sh.fragmentShader = 'varying vec3 vMossN;' + NL + sh.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>' + NL + '{ float mk = smoothstep(0.3, 0.85, vMossN.y) * ' + amt.toFixed(2) + '; diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.08, 0.14, 0.035), mk); }');
  };
  m.customProgramCacheKey = () => 'moss' + amt;
  return m;
}
// bejucos: se mecen más abajo (cuelgan)
function vineMat(m) {
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uTime = R3.uTime;
    sh.vertexShader = 'uniform float uTime;' + NL + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>' + NL + '{ vec3 ip = vec3(instanceMatrix[3][0], instanceMatrix[3][1], instanceMatrix[3][2]); float h = clamp(-position.y * 0.3, 0.0, 1.0); transformed.x += sin(uTime * 1.3 + ip.x * 0.4 + position.x) * 0.12 * h; transformed.z += cos(uTime * 1.1 + ip.z * 0.3) * 0.08 * h; }');
  };
  m.customProgramCacheKey = () => 'vine';
  return fadeMat(m, 1.0);
}
function canvasTex(w, h, draw) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; }
function buildMats() {
  const dt = detailTextures(), bark = barkTextures(), leaf = leafTexture();
  dt.map.repeat.set(1 / 3, 1 / 3); dt.normal.repeat.set(1 / 3, 1 / 3); dt.map.anisotropy = dt.normal.anisotropy = 8;
  R3.uP = { value: new THREE.Vector3() };
  R3.uCam = { value: new THREE.Vector3() };
  R3.uTime = R3.uTime || { value: 0 };
  const atlas = leafAtlas();
  // la luz atraviesa un poco las hojas (si no, las copas se ven negras desde abajo)
  const canopy = new THREE.MeshStandardMaterial({ map: atlas, alphaTest: 0.45, side: THREE.DoubleSide, roughness: 0.85, emissive: 0x1a2e10, emissiveIntensity: 1 });
  addCanopyFade(canopy);
  // hoja de palma: nervio central con foliolos finos (con transparencia, no una tabla negra)
  const palmTex = (() => { const c = document.createElement('canvas'); c.width = 64; c.height = 256; const x = c.getContext('2d');
    for (let i = 6; i < 250; i += 5) { const t = i / 256, L = 30 * Math.sin(Math.PI * Math.min(1, t * 1.1)) + 3; for (const sd of [-1, 1]) { x.strokeStyle = `hsl(${95 + (i % 3) * 6},45%,${30 + (i % 4) * 4}%)`; x.lineWidth = 3; x.beginPath(); x.moveTo(32, i); x.quadraticCurveTo(32 + sd * L * 0.6, i + 4, 32 + sd * L, i + 14); x.stroke(); } }
    x.strokeStyle = '#8a9a50'; x.lineWidth = 2.5; x.beginPath(); x.moveTo(32, 0); x.lineTo(32, 256); x.stroke();
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; })();
  const frond = new THREE.MeshStandardMaterial({ map: palmTex, alphaTest: 0.4, color: 0xc8e0a8, roughness: 0.8, side: THREE.DoubleSide, emissive: 0x1a2e10 });
  addCanopyFade(frond);
  const guadua = new THREE.MeshStandardMaterial({ color: 0x6f8a3c, roughness: 0.6 });
  addCanopyFade(guadua);
  const grassM = new THREE.MeshStandardMaterial({ map: grassBlade(), alphaTest: 0.5, side: THREE.DoubleSide, roughness: 1, color: 0x7d9a62 });
  grassM.onBeforeCompile = (sh) => { addWind(sh, 0.09, false); sh.fragmentShader = sh.fragmentShader.replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nnormal = normalize(vNormal);'); };
  const flowerTex = (col) => {
    const c = document.createElement('canvas'); c.width = 64; c.height = 64; const x = c.getContext('2d');
    x.strokeStyle = '#3a5a2a'; x.lineWidth = 2;
    for (let i = 0; i < 4; i++) { const px = 10 + i * 14 + (i % 2) * 3, py = 18 + (i % 3) * 8; x.beginPath(); x.moveTo(px, 64); x.lineTo(px + 2, py); x.stroke(); x.fillStyle = col; for (let k = 0; k < 5; k++) { const a = k * 1.256; x.beginPath(); x.arc(px + 2 + Math.cos(a) * 3.5, py + Math.sin(a) * 3.5, 3, 0, 6.28); x.fill(); } x.fillStyle = '#ffd84a'; x.beginPath(); x.arc(px + 2, py, 2, 0, 6.28); x.fill(); }
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
  };
  const fm = (col) => { const m = new THREE.MeshStandardMaterial({ map: flowerTex(col), alphaTest: 0.5, side: THREE.DoubleSide, roughness: 1 }); m.onBeforeCompile = (sh) => { addWind(sh, 0.07, false); sh.fragmentShader = sh.fragmentShader.replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>' + String.fromCharCode(10) + 'normal = normalize(vNormal);'); }; return m; };
  const clumpM = new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.95 });
  clumpM.onBeforeCompile = (sh) => { addWind(sh, 0.1, false); sh.fragmentShader = sh.fragmentShader.replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>' + String.fromCharCode(10) + 'normal = normalize(vNormal);'); };
  clumpM.customProgramCacheKey = () => 'clump';
  mats = {
    clump: clumpM,
    flowers: [fm('#ffffff')],
    platano: (() => { const c = document.createElement('canvas'); c.width = 64; c.height = 256; const x = c.getContext('2d'); const gr = x.createLinearGradient(0, 0, 64, 0); gr.addColorStop(0, '#3a6a24'); gr.addColorStop(0.5, '#5a9a3a'); gr.addColorStop(1, '#3a6a24'); x.fillStyle = gr; x.beginPath(); x.moveTo(32, 0); x.quadraticCurveTo(66, 128, 34, 256); x.lineTo(30, 256); x.quadraticCurveTo(-2, 128, 32, 0); x.fill(); x.strokeStyle = '#c8d890'; x.lineWidth = 2; x.beginPath(); x.moveTo(32, 0); x.lineTo(32, 256); x.stroke(); for (let i = 10; i < 250; i += 9) { x.strokeStyle = 'rgba(30,60,20,0.5)'; x.beginPath(); x.moveTo(32, i); x.lineTo(i % 2 ? 4 : 60, i + 10); x.stroke(); } const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return windMat(new THREE.MeshStandardMaterial({ map: t, alphaTest: 0.5, side: THREE.DoubleSide, roughness: 0.7 }), 0.12); })(),
    stemG: fadeMat(new THREE.MeshStandardMaterial({ color: 0x6a7a3a, roughness: 0.8 }), 1.0),
    barkLight: fadeMat(new THREE.MeshStandardMaterial({ map: bark.map, normalMap: bark.normal, color: 0xe8e0d0, roughness: 0.9 }), 1.0),
    puddle: new THREE.MeshStandardMaterial({ color: 0x2a2620, roughness: 0.04, metalness: 0.6, transparent: true, opacity: 0.85, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }),
    ground: new THREE.MeshStandardMaterial({ map: dt.map, normalMap: dt.normal, normalScale: new THREE.Vector2(1.1, 1.1), vertexColors: true, roughness: 0.92 }),
    trunk: fadeMat(new THREE.MeshStandardMaterial({ map: bark.map, normalMap: bark.normal, color: 0xffffff, roughness: 0.95, emissive: 0x0e0a06 }), 1.0),
    canopy, frond, guadua, grass: grassM,
    bush: windMat(new THREE.MeshStandardMaterial({ map: atlas, alphaTest: 0.45, side: THREE.DoubleSide, color: 0xb0d090, roughness: 0.9, emissive: 0x10200a })),
    cafe: windMat(new THREE.MeshStandardMaterial({ map: atlas, alphaTest: 0.45, side: THREE.DoubleSide, color: 0x80b060, roughness: 0.7, emissive: 0x0c1a08 })),
    frail: new THREE.MeshStandardMaterial({ color: 0x9aa58a, roughness: 1, side: THREE.DoubleSide }),
    frailT: new THREE.MeshStandardMaterial({ color: 0x4a3c2c, roughness: 1 }),
    rock: fadeMat(mossify(new THREE.MeshStandardMaterial({ roughness: 0.88, color: 0xffffff }), 0.85), 1.3),
    log: fadeMat(mossify(new THREE.MeshStandardMaterial({ map: bark.map, normalMap: bark.normal, color: 0xc8b8a0, roughness: 0.95 }), 0.75), 1.0),
    heliF: new THREE.MeshStandardMaterial({ color: 0xd8381c, roughness: 0.55, emissive: 0x3a0a04 }),
    // helecho: raquis con foliolos que se achican hacia la punta
    fern: windMat(new THREE.MeshStandardMaterial({ map: canvasTex(64, 256, (x) => {
      x.strokeStyle = '#4a6a2a'; x.lineWidth = 2; x.beginPath(); x.moveTo(32, 256); x.lineTo(32, 0); x.stroke();
      for (let i = 8; i < 252; i += 7) { const t = 1 - i / 256, L = 4 + 24 * Math.sin(Math.PI * Math.min(1, t * 1.05)); for (const sd of [-1, 1]) { x.fillStyle = `hsl(${92 + (i % 3) * 5},48%,${26 + (i % 4) * 3}%)`; x.beginPath(); x.ellipse(32 + sd * L / 2, i, L / 2, 2.6, sd * 0.25, 0, 6.28); x.fill(); } }
    }), alphaTest: 0.45, side: THREE.DoubleSide, roughness: 0.85, emissive: 0x0c1a06 }), 0.06),
    vine: vineMat(new THREE.MeshStandardMaterial({ map: canvasTex(32, 256, (x) => {
      x.strokeStyle = '#4a4a26'; x.lineWidth = 2; x.beginPath(); for (let i = 0; i <= 256; i += 8) x.lineTo(16 + Math.sin(i * 0.08) * 3, i); x.stroke();
      for (let i = 10; i < 250; i += 13) { const sd = (i / 13) % 2 < 1 ? -1 : 1; x.fillStyle = `hsl(${95 + (i % 4) * 6},42%,${24 + (i % 3) * 5}%)`; x.beginPath(); x.ellipse(16 + sd * 7, i, 6, 3.4, sd * 0.6, 0, 6.28); x.fill(); }
    }), alphaTest: 0.4, side: THREE.DoubleSide, roughness: 0.9, emissive: 0x0a1406 })),
    // hojarasca: hojas secas y ramitas sobre el suelo
    litter: new THREE.MeshStandardMaterial({ map: canvasTex(128, 128, (x) => {
      const Rr = rngf(17);
      for (let i = 0; i < 80; i++) { const px = 10 + Rr() * 108, py = 10 + Rr() * 108; if (Math.hypot(px - 64, py - 64) > 58) continue; x.save(); x.translate(px, py); x.rotate(Rr() * 6.28); const l = 5 + Rr() * 7; x.fillStyle = ['#6a4a26', '#8a5a2a', '#a0782e', '#5a3e22', '#7a6a32'][(Rr() * 5) | 0]; x.beginPath(); x.ellipse(0, 0, l, l * 0.42, 0, 0, 6.28); x.fill(); x.restore(); }
      x.strokeStyle = '#4a3420'; x.lineWidth = 1.5; for (let i = 0; i < 6; i++) { const px = 25 + Rr() * 78, py = 25 + Rr() * 78, a = Rr() * 6.28; x.beginPath(); x.moveTo(px, py); x.lineTo(px + Math.cos(a) * 18, py + Math.sin(a) * 18); x.stroke(); }
    }), alphaTest: 0.5, roughness: 1, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 }),
    // rayos de luz entre las hojas (de día) y niebla baja (de noche)
    shaft: new THREE.MeshBasicMaterial({ map: canvasTex(32, 128, (x) => {
      for (let j = 0; j < 128; j++) { const t = j / 127, a = Math.min(1, Math.pow(Math.sin(Math.PI * t), 1.2) * (0.5 + 0.9 * t)); const g = x.createLinearGradient(0, 0, 32, 0); g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(0.5, `rgba(255,255,255,${a.toFixed(3)})`); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, j, 32, 1); }
    }), color: 0xfff0c8, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }),
    mist: new THREE.MeshBasicMaterial({ map: canvasTex(128, 128, (x) => {
      const Rr = rngf(23);
      for (let i = 0; i < 26; i++) { const px = 30 + Rr() * 68, py = 30 + Rr() * 68, r = 18 + Rr() * 26; const g = x.createRadialGradient(px, py, 0, px, py, r); g.addColorStop(0, 'rgba(255,255,255,0.22)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 128, 128); }
    }), color: 0xa8b8d0, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide }),
  };
}

// ---------- color del suelo según zona ----------
const ZCOL = {
  pueblo: [0.42, 0.34, 0.24], monte: [0.2, 0.3, 0.16], orilla: [0.26, 0.32, 0.18], cafetal: [0.28, 0.3, 0.16],
  niebla: [0.2, 0.3, 0.2], paramo: [0.42, 0.42, 0.3], rio: [0.34, 0.3, 0.22], cueva: [0.3, 0.28, 0.26], cementerio: [0.28, 0.28, 0.24],
};
function groundColor(xm, ym, h, slope, depth) {
  let r = 0, g = 0, b = 0, wsum = 0;
  for (const k in ZONES) {
    const z = ZONES[k]; const d = Math.hypot(xm - z.x, ym - z.y) / z.r;
    const w = Math.exp(-d * d * 2.2) + 1e-4;
    const c = ZCOL[k]; r += c[0] * w; g += c[1] * w; b += c[2] * w; wsum += w;
  }
  r /= wsum; g /= wsum; b /= wsum;
  const n = fbm2(xm / 7, ym / 7, 3, 11);
  r *= 0.8 + n * 0.4; g *= 0.8 + n * 0.4; b *= 0.8 + n * 0.4;
  // manchas: pasto más verde, más seco y tierra suelta
  const lush = fbm2(xm / 23, ym / 23, 2, 31), dry = fbm2(xm / 14 + 40, ym / 14, 2, 17);
  g *= 0.9 + lush * 0.3; r *= 0.92 + dry * 0.22;
  if (dry > 0.68) { const k = (dry - 0.68) * 2.5; r += (0.42 - r) * k; g += (0.36 - g) * k; b += (0.22 - b) * k; }
  // barro oscuro cerca del agua
  const wd = W.water(xm, ym), nearQ = wd.dq - wd.hq, nearR = wd.dr - wd.hr, nw = Math.min(nearQ, nearR);
  if (nw < 4 && nw > -1) { const k = Math.max(0, Math.min(1, (4 - nw) / 4)) * 0.75; r += (0.26 - r) * k; g += (0.2 - g) * k; b += (0.13 - b) * k; }
  // caminos de tierra
  const pd = pathDist(xm, ym);
  if (pd < 2.2) {
    const k = Math.min(1, (2.2 - pd) / 1.1) * (0.85 + n * 0.15); r += (0.44 - r) * k; g += (0.35 - g) * k; b += (0.25 - b) * k;
    const mud = fbm2(xm / 9 + 20, ym / 9, 2, 61); if (mud > 0.6) { const q = Math.min(1, (mud - 0.6) * 4) * k; r += (0.2 - r) * q; g += (0.15 - g) * q; b += (0.1 - b) * q; }
    // huellas de rueda y de mula: dos surcos un poco más oscuros
    if (pd > 0.35 && pd < 0.75) { r *= 0.9; g *= 0.9; b *= 0.9; }
  }
  // barrancos: tierra y roca
  const s = Math.min(1, slope * 0.8); r = r + (0.36 - r) * s; g = g + (0.3 - g) * s; b = b + (0.24 - b) * s;
  // orillas húmedas
  if (depth > 0) { r *= 0.6; g *= 0.6; b *= 0.62; }
  return [r, g, b];
}

function buildChunk(cx, cy) {
  const g = new THREE.Group();
  const N = CH + 1, x0 = cx * CH, y0 = cy * CH;
  const pos = new Float32Array(N * N * 3), col = new Float32Array(N * N * 3), uv = new Float32Array(N * N * 2);
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const xm = Math.min(359, x0 + i), ym = Math.min(259, y0 + j);
    const h = W.hgrid[ym * 361 + xm];
    const hx = W.hgrid[ym * 361 + Math.min(360, xm + 1)], hy = W.hgrid[Math.min(260, ym + 1) * 361 + xm];
    const slope = Math.max(Math.abs(h - hx), Math.abs(h - hy));
    const k = j * N + i;
    pos[k * 3] = (x0 + i); pos[k * 3 + 1] = h; pos[k * 3 + 2] = (y0 + j);
    const c = groundColor(xm, ym, h, slope, W.wdepth[Math.min(259, ym) * 360 + Math.min(359, xm)]);
    // huecos más oscuros, lomas más claras (relieve que se lee)
    const Hg = W.hgrid, xa = Math.max(0, xm - 1), xb = Math.min(360, xm + 1), ya = Math.max(0, ym - 1), yb = Math.min(260, ym + 1);
    const lap = (Hg[ym * 361 + xa] + Hg[ym * 361 + xb] + Hg[ya * 361 + xm] + Hg[yb * 361 + xm]) / 4 - h;
    const sh = 1 - Math.max(-0.12, Math.min(0.3, lap * 0.9));
    c[0] *= sh; c[1] *= sh; c[2] *= sh;
    col[k * 3] = c[0]; col[k * 3 + 1] = c[1]; col[k * 3 + 2] = c[2];
    uv[k * 2] = (x0 + i); uv[k * 2 + 1] = (y0 + j);
  }
  const idx = [];
  for (let j = 0; j < CH; j++) for (let i = 0; i < CH; i++) { const a = j * N + i, b = a + 1, c = a + N, d = c + 1; idx.push(a, c, b, b, c, d); }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  geo.setIndex(idx); geo.computeVertexNormals();
  const mesh = new THREE.Mesh(geo, mats.ground);
  mesh.receiveShadow = true;
  g.add(mesh);
  // objetos de este trozo
  const lists = {};
  const detail = new THREE.Group(), mid = new THREE.Group();
  const push = (k, m) => { (lists[k] || (lists[k] = [])).push(m); };
  const R = rngf(cx * 977 + cy * 131);
  for (const o of W.objs) {
    const xm = o.x / M, ym = o.y / M;
    if (xm < x0 || xm >= x0 + CH || ym < y0 || ym >= y0 + CH) continue;
    const h = W.height(o.x, o.y);
    const s = o.s || 1;
    const mk = (sx, sy, sz, ry = o.rot || 0, yo = 0) => { V.set(xm, h + yo, ym); Q.setFromAxisAngle(V.clone().set(0, 1, 0), ry); SC.set(sx, sy, sz); return new THREE.Matrix4().compose(V.clone(), Q.clone(), SC.clone()); };
    if (o.type === 'arbol') {
      const th = (3 + o.v * 2.2) * (0.75 + 0.3 * s), kv = o.v < 0.6 ? 0 : 2;
      push('trunk' + kv, mk(s, th, s)); push('roots', mk(s, s, s, o.rot, -0.05)); push('canopy' + kv, mk(s * 0.9, s * 0.9, s * 0.9, o.rot, th + 0.3));
      if (R() < 0.35) push('vines', mk(s * 0.9, s * 0.9, s * 0.9, o.rot, th - 0.2));
    }
    else if (o.type === 'tronco') push('log', mk(o.len, o.s, o.s, -o.rot, 0));
    else if (o.type === 'ceiba') { const th = 8 + o.v * 3; push('ceibaT', mk(s * 1.2, th, s * 1.2)); push('ceibaC', mk(s, s, s, o.rot, th)); }
    else if (o.type === 'platano') push('platS', mk(1, 0.8 + o.v * 0.5, 1)), push('platL', mk(1, 0.8 + o.v * 0.5, 1));
    else if (o.type === 'yarumo') { push('yarT', mk(1, 0.8 + o.v * 0.4, 1)); push('yarC', mk(1, 1, 1, o.rot, 7 * (0.8 + o.v * 0.4))); }
    else if (o.type === 'palmacera') { const k = 0.8 + o.v * 0.5; push('pcT', mk(1, k, 1)); push('frond', mk(1.1, 1.1, 1.1, o.rot, 16 * k - 6.2)); }
    else if (o.type === 'palma') { push('pt', mk(1, 0.8 + o.v * 0.5, 1)); push('frond', mk(1, 0.8 + o.v * 0.5, 1)); }
    else if (o.type === 'arbusto') push('bush', mk(s, s, s, o.rot, 0.3));
    else if (o.type === 'cafe') push('cafe', mk(s, s, s, o.rot, 0.55));
    else if (o.type === 'guadua') push('guadua', mk(1, 0.9 + o.v * 0.3, 1));
    else if (o.type === 'frailejon') { push('ft', mk(s, s * (0.8 + o.v * 0.8), s)); push('roseta', mk(s, s * (0.8 + o.v * 0.8), s)); }
    else if (o.type === 'roca') { const z = o.sz || (o.r / M) * 1.1; push('rock' + ((o.v * 3) | 0), mk(z, z, z, o.rot, -0.05)); }
  }
  // pasto
  const gq = Math.round(1100 * (R3.grass ?? 1));
  for (let i = 0; i < gq; i++) {
    const xm = x0 + R() * CH, ym = y0 + R() * CH;
    if (xm >= 360 || ym >= 260) continue;
    const c = W.walk[(ym | 0) * 360 + (xm | 0)];
    if (c !== 0) continue;
    const dp = Math.hypot(xm - ZONES.pueblo.x, ym - ZONES.pueblo.y);
    if (dp < 16 || (dp < 24 && R() < 0.8)) continue;
    const gd = fbm2(xm / 12, ym / 12, 2, 4);
    if (gd < 0.42 && R() < 0.75) continue;
    if (pathDist(xm, ym) < 1.5 + R() * 0.6) continue;
    const s = (0.6 + R() * 0.7) * (0.75 + gd * 0.6);
    V.set(xm, W.height(xm * M, ym * M), ym); Q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), R() * 6.28); SC.set(s, s * (0.7 + R() * 0.6), s);
    push('grass', new THREE.Matrix4().compose(V.clone(), Q.clone(), SC.clone()));
    (lists.grassDry || (lists.grassDry = [])).push(Fire.dry && Fire.isDry(xm * M, ym * M));
  }
  // piedritas (sueltas, más cerca de caminos y agua) y charcos en caminos y orillas
  for (let i = 0; i < 70; i++) {
    const xm = x0 + R() * CH, ym = y0 + R() * CH;
    if (xm >= 360 || ym >= 260 || W.walk[(ym | 0) * 360 + (xm | 0)] !== 0) continue;
    const near = pathDist(xm, ym) < 3 || W.wdepth[(ym | 0) * 360 + (xm | 0)] > 0;
    if (!near && R() < 0.6) continue;
    const z = 0.06 + R() * 0.14;
    V.set(xm, W.height(xm * M, ym * M) - 0.02, ym); Q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), R() * 6.28); SC.set(z, z * 0.7, z);
    push('rock' + ((R() * 3) | 0), new THREE.Matrix4().compose(V.clone(), Q.clone(), SC.clone()));
  }
  for (let i = 0; i < 30; i++) {
    const xm = x0 + R() * CH, ym = y0 + R() * CH;
    if (xm >= 360 || ym >= 260 || W.walk[(ym | 0) * 360 + (xm | 0)] !== 0) continue;
    const wd2 = W.water(xm, ym), bank = Math.min(wd2.dq - wd2.hq, wd2.dr - wd2.hr);
    if (!(pathDist(xm, ym) < 1.6 || (bank > 0.5 && bank < 3.5))) continue;
    if (fbm2(xm / 5, ym / 5, 2, 91) < 0.5 && fbm2(xm / 9 + 20, ym / 9, 2, 61) < 0.6) continue;
    const s = 0.6 + R() * 1.1;
    V.set(xm, W.height(xm * M, ym * M) + 0.03, ym); Q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), R() * 6.28); SC.set(s, 1, s * (0.6 + R() * 0.5));
    push('puddle', new THREE.Matrix4().compose(V.clone(), Q.clone(), SC.clone()));
  }
  // flores silvestres (solo cerca, en el detalle)
  for (let i = 0; i < 170; i++) {
    const xm = x0 + R() * CH, ym = y0 + R() * CH;
    if (xm >= 360 || ym >= 260 || W.walk[(ym | 0) * 360 + (xm | 0)] !== 0) continue;
    const z = W.zoneAt(xm * M, ym * M);
    if (z === 'pueblo' || z === 'cementerio' || pathDist(xm, ym) < 2) continue;
    if (fbm2(xm / 9, ym / 9, 2, 77) < 0.5) continue;
    const s = 0.5 + R() * 0.5;
    V.set(xm, W.height(xm * M, ym * M), ym); Q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), R() * 6.28); SC.set(s, s, s);
    push('flower', new THREE.Matrix4().compose(V.clone(), Q.clone(), SC.clone())); (lists.flowerC || (lists.flowerC = [])).push(((fbm2(xm / 6, ym / 6, 1, 55) * 5) | 0) % 5);
  }
  // orillas de río y quebrada: piedras redondeadas y plantas pegadas al agua
  for (let i = 0; i < 160; i++) {
    const xm = x0 + R() * CH, ym = y0 + R() * CH;
    if (xm >= 359 || ym >= 259 || W.walk[(ym | 0) * 360 + (xm | 0)] !== 0) continue;
    const wd3 = W.water(xm, ym), bank = Math.min(wd3.dq - wd3.hq, wd3.dr - wd3.hr);
    if (bank < -0.4 || bank > 2.2 || Math.hypot(xm - BRIDGE.x, ym - BRIDGE.y) < 8) continue;
    const hg = W.height(xm * M, ym * M), q = R();
    if (q < 0.5) { const z = 0.18 + R() * 0.45 * (bank < 0.8 ? 1.3 : 1); V.set(xm, hg - z * 0.25, ym); Q.setFromAxisAngle(V.clone().set(0, 1, 0), R() * 6.28); SC.set(z * 1.2, z * 0.7, z); push('rock' + ((R() * 3) | 0), new THREE.Matrix4().compose(V.clone(), Q.clone(), SC.clone())); }
    else if (q < 0.78) { const s6 = 0.7 + R() * 0.5; V.set(xm, hg, ym); Q.setFromAxisAngle(V.clone().set(0, 1, 0), R() * 6.28); SC.set(s6, s6, s6); push('fern', new THREE.Matrix4().compose(V.clone(), Q.clone(), SC.clone())); }
    else if (bank > 0.6) { const k = 0.35 + R() * 0.15; V.set(xm, hg - 0.1, ym); Q.setFromAxisAngle(V.clone().set(0, 1, 0), R() * 6.28); SC.set(k, k * 1.1, k); push('platS', new THREE.Matrix4().compose(V.clone(), Q.clone(), SC.clone())); push('platL', new THREE.Matrix4().compose(V.clone(), Q.clone(), SC.clone())); }
  }
  // sotobosque del monte: helechos, heliconias, platanillo y hojarasca según la densidad del bosque
  const UP = new THREE.Vector3(0, 1, 0), NV = new THREE.Vector3(), QT = new THREE.Quaternion();
  const forestZ = (xm, ym) => { const z = W.zoneAt(xm * M, ym * M); return z === 'monte' || z === 'niebla' || z === 'orilla'; };
  for (let i = 0; i < 220; i++) {
    const xm = x0 + R() * CH, ym = y0 + R() * CH;
    if (xm >= 360 || ym >= 260 || W.walk[(ym | 0) * 360 + (xm | 0)] !== 0 || !forestZ(xm, ym) || pathDist(xm, ym) < 2.2) continue;
    if (Math.hypot(xm - ZONES.pueblo.x, ym - ZONES.pueblo.y) < 40) continue;
    const fd = W.forestAt ? W.forestAt(xm, ym) : 0.5, q = R(), hg = W.height(xm * M, ym * M), s2 = 0.7 + R() * 0.6;
    const at = (yo = 0, sx = s2, sy = s2) => { V.set(xm, hg + yo, ym); Q.setFromAxisAngle(UP, R() * 6.28); SC.set(sx, sy, sx); return new THREE.Matrix4().compose(V.clone(), Q.clone(), SC.clone()); };
    if (fd < 0.36) { if (q < 0.3) push('fern', at()); continue; }
    if (q < 0.34) push('fern', at());
    else if (q < 0.34 + fd * 0.22) { const m2 = at(0, s2, s2 * (0.9 + R() * 0.4)); push('heliL', m2); if (R() < 0.7) push('heliF', m2); }
    else if (q < 0.62) { const k = 0.38 + R() * 0.15; push('platS', at(-0.1, k, k)); push('platL', at(-0.1, k * 1.1, k)); }
  }
  for (let i = 0; i < 110; i++) {
    const xm = x0 + R() * CH, ym = y0 + R() * CH;
    if (xm >= 359 || ym >= 259 || W.walk[(ym | 0) * 360 + (xm | 0)] !== 0 || !forestZ(xm, ym) || pathDist(xm, ym) < 1.6) continue;
    if ((W.forestAt ? W.forestAt(xm, ym) : 0.5) < 0.4) continue;
    const hg = W.height(xm * M, ym * M), hx = W.height((xm + 0.5) * M, ym * M), hz = W.height(xm * M, (ym + 0.5) * M);
    NV.set(-(hx - hg) * 2, 1, -(hz - hg) * 2).normalize(); QT.setFromUnitVectors(UP, NV); Q.setFromAxisAngle(UP, R() * 6.28).premultiply(QT);
    const s3 = 0.8 + R() * 0.8; V.set(xm, hg + 0.03, ym); SC.set(s3, 1, s3);
    push('litter', new THREE.Matrix4().compose(V.clone(), Q.clone(), SC.clone()));
  }
  for (let i = 0; i < 7; i++) {
    const xm = x0 + R() * CH, ym = y0 + R() * CH;
    if (xm >= 360 || ym >= 260 || !forestZ(xm, ym)) continue;
    const fd = W.forestAt ? W.forestAt(xm, ym) : 0.5; if (fd < 0.33 || fd > 0.55 || R() < 0.4) continue;
    V.set(xm, W.height(xm * M, ym * M) - 0.5, ym); Q.identity(); const s4 = 0.8 + R() * 0.7; SC.set(s4, 1, s4);
    push('shaft', new THREE.Matrix4().compose(V.clone(), Q.clone(), SC.clone()));
  }
  for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) {
    const xm = x0 + i * 8 + 4 + (R() - 0.5) * 4, ym = y0 + j * 8 + 4 + (R() - 0.5) * 4;
    if (xm >= 356 || ym >= 256 || xm < 4 || ym < 4 || !forestZ(xm, ym) || R() < 0.35) continue;
    // la niebla flota por encima del punto más alto debajo de ella: nunca corta el suelo
    let hm = -1e9; for (let b = -2; b <= 2; b++) for (let a = -2; a <= 2; a++) hm = Math.max(hm, W.height((xm + a * 2.2) * M, (ym + b * 2.2) * M));
    V.set(xm, hm + 0.3 + R() * 0.45, ym); Q.setFromAxisAngle(UP, R() * 6.28); const s5 = 0.9 + R() * 0.5; SC.set(s5, 1, s5);
    push('mist', new THREE.Matrix4().compose(V.clone(), Q.clone(), SC.clone()));
  }
  // manchas de pasto seco (se queman)
  if (Fire.dry) for (let i = 0; i < 120; i++) {
    const xm = x0 + R() * CH, ym = y0 + R() * CH;
    if (xm >= 360 || ym >= 260 || !Fire.isDry(xm * M, ym * M)) continue;
    const s = 0.6 + R() * 0.7;
    V.set(xm, W.height(xm * M, ym * M), ym); Q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), R() * 6.28); SC.set(s, s * (0.8 + R() * 0.5), s);
    push('grass', new THREE.Matrix4().compose(V.clone(), Q.clone(), SC.clone())); lists.grassDry.push(true);
  }
  const defs = {
    trunk: [geos.trunk, mats.trunk, true], trunk0: [geos.trunks[0], mats.trunk, true], trunk1: [geos.trunks[1], mats.trunk, true], trunk2: [geos.trunks[2], mats.trunk, true],
    roots: [geos.roots, mats.trunk, false], vines: [geos.vines, mats.vine, false], fern: [geos.fern, mats.fern, false], heliL: [geos.heliL, mats.platano, false], heliF: [geos.heliF, mats.heliF, false],
    log: [geos.log, mats.log, true], litter: [geos.litter, mats.litter, false], shaft: [geos.shaft, mats.shaft, false], mist: [geos.mist, mats.mist, false],
    canopy0: [geos.canopies[0], mats.canopy, false], canopy1: [geos.canopies[1], mats.canopy, false], canopy2: [geos.canopies[2], mats.canopy, false],
    pt: [geos.pt, mats.trunk, true], frond: [geos.frondG, mats.frond, false], bush: [geos.bush, mats.bush, false], cafe: [geos.cafe, mats.cafe, false],
    puddle: [geos.puddle, mats.puddle, false],
    ceibaT: [geos.ceibaT, mats.trunk, true], ceibaC: [geos.ceibaC, mats.canopy, false], platS: [geos.pS, mats.stemG, true], platL: [geos.platL, mats.platano, false],
    yarT: [geos.yT, mats.barkLight, true], yarC: [geos.yarC, mats.canopy, false], pcT: [geos.pcT, mats.barkLight, true],
    flower: [geos.flower, mats.flowers[0], false],
    guadua: [geos.guadua, mats.guadua, true], ft: [geos.ft, mats.frailT, true], roseta: [geos.roseta, mats.frail, false], grass: [geos.clump, mats.clump, false],
  };
  for (let i = 0; i < 3; i++) defs['rock' + i] = [geos.rocks[i], mats.rock, true];
  for (const k in lists) {
    if (k === 'grassDry' || k === 'flowerC') continue;
    const [geo2, mat, cast] = defs[k];
    const im = new THREE.InstancedMesh(geo2, mat, lists[k].length);
    lists[k].forEach((m, i) => im.setMatrixAt(i, m));
    if (k.startsWith('rock')) {
      // rocas con tonos distintos (gris, musgo, tierra)
      lists[k].forEach((m, i) => { const r = R(); CO.setRGB(0.22 + r * 0.12, 0.23 + r * 0.1 + (R() < 0.4 ? 0.06 : 0), 0.21 + r * 0.08); im.setColorAt(i, CO); });
    }
    if (k === 'grassDry') continue;
    if (k === 'grass' && lists.grassDry) lists[k].forEach((m, i) => { if (lists.grassDry[i]) CO.setRGB(1.5, 1.15, 0.55); else { const r2 = R(); CO.setRGB(0.8 + r2 * 0.45, 0.9 + r2 * 0.3, 0.7 + R() * 0.3); } im.setColorAt(i, CO); });
    if (k === 'flower') lists[k].forEach((m, i) => { CO.set(FLOWER_COLS[lists.flowerC[i]]); im.setColorAt(i, CO); });
    if (k === 'yarC') lists[k].forEach((m, i) => { CO.setRGB(0.75, 0.85, 0.72); im.setColorAt(i, CO); });
    if (k === 'ceibaC') lists[k].forEach((m, i) => { const r = 0.8 + R() * 0.3; CO.setRGB(0.45 * r, 0.7 * r, 0.35 * r); im.setColorAt(i, CO); });
    if (k.startsWith('canopy')) lists[k].forEach((m, i) => { const r = 0.75 + R() * 0.5; CO.setRGB(0.5 * r, 0.72 * r, 0.4 * r); im.setColorAt(i, CO); });
    im.castShadow = cast; im.receiveShadow = true;
    im.computeBoundingSphere();
    // detalle (pasto, matas, rocas pequeñas) solo en los trozos cercanos
    if (DETAIL.has(k) || k.startsWith('rock')) detail.add(im); else mid.add(im);
  }
  g.add(detail, mid); g.userData.detail = detail; g.userData.mid = mid;
  return g;
}

// ---------- paisaje lejano: todo el mapa en baja resolución, debajo de los trozos cercanos ----------
function buildFar() {
  const st = 4, nx = Math.floor(360 / st) + 1, ny = Math.floor(260 / st) + 1;
  const pos = new Float32Array(nx * ny * 3), col = new Float32Array(nx * ny * 3), idx = [];
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
    const xm = Math.min(360, i * st), ym = Math.min(260, j * st), h = W.hgrid[ym * 361 + xm];
    const k = j * nx + i;
    pos[k * 3] = xm; pos[k * 3 + 1] = h - 0.35; pos[k * 3 + 2] = ym;
    const c = groundColor(Math.min(359, xm), Math.min(259, ym), h, 0, W.wdepth[Math.min(259, ym) * 360 + Math.min(359, xm)]);
    // lejos se ve más verde oscuro (copas de árboles)
    const z = W.zoneAt(xm * M, ym * M), forest = z === 'monte' || z === 'niebla' || z === 'cafetal' || z === 'orilla';
    col[k * 3] = forest ? c[0] * 0.55 : c[0]; col[k * 3 + 1] = forest ? c[1] * 0.85 : c[1]; col[k * 3 + 2] = forest ? c[2] * 0.55 : c[2];
  }
  for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) { const a = j * nx + i, b = a + 1, c2 = a + nx, d = c2 + 1; idx.push(a, c2, b, b, c2, d); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.setIndex(idx); g.computeVertexNormals();
  const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 }));
  m.receiveShadow = false; m.renderOrder = -1;
  root.add(m);
}

// ---------- pueblo, puente, fogón ----------
const houseMats = {};
// junta las mallas fijas por material: muchas piezas, pocas llamadas de dibujo
export function mergeStatic(g, keep) {
  g.updateMatrixWorld(true);
  const by = new Map(), out = new THREE.Group(), rest = [];
  g.traverse((o) => {
    if (!o.isMesh) return;
    if (keep(o.material) || o.isInstancedMesh) { rest.push(o); return; }
    let geo = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone();
    for (const k of Object.keys(geo.attributes)) if (k !== 'position' && k !== 'normal' && k !== 'uv') geo.deleteAttribute(k);
    if (!geo.attributes.uv) geo.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(geo.attributes.position.count * 2), 2));
    geo.applyMatrix4(o.matrixWorld);
    const k = o.material.uuid; if (!by.has(k)) by.set(k, { mat: o.material, geos: [], cast: false });
    const e = by.get(k); e.geos.push(geo); e.cast = e.cast || o.castShadow;
  });
  for (const { mat, geos, cast } of by.values()) { const m = new THREE.Mesh(mergeGeometries(geos), mat); m.castShadow = cast; m.receiveShadow = true; out.add(m); }
  // lo que se queda aparte (ventanas que se prenden, luces, fuego): con su posición del mundo
  for (const o of rest) { o.removeFromParent(); o.matrix.copy(o.matrixWorld); o.matrix.decompose(o.position, o.quaternion, o.scale); out.add(o); }
  const lights = []; g.traverse((o) => { if (o.isLight || o.isSprite) lights.push(o); });
  for (const o of lights) { o.updateMatrixWorld(true); const wp = o.getWorldPosition(new THREE.Vector3()); o.removeFromParent(); o.position.copy(wp); out.add(o); }
  return out;
}
// ---------- luz pintada sobre el suelo (círculos de farol, luz de ventanas y puertas) ----------
// Malla que sigue el terreno, aditiva y sin escribir profundidad (polygonOffset: no parpadea con el piso).
export const groundLight = { mats: [] };
function lightTex(kind) {
  const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d');
  if (kind === 'pool') {
    const g = x.createRadialGradient(64, 64, 2, 64, 64, 63); for (let i = 0; i <= 10; i++) { const r = i / 10; g.addColorStop(r, `rgba(255,255,255,${(Math.pow(1 - r, 2.2) * (1 - 0.25 * r)).toFixed(3)})`); }
    x.fillStyle = g; x.fillRect(0, 0, 128, 128);
  } else {
    // frente de casa: dos ventanas y la puerta proyectadas hacia la calle (v=0 pegado a la pared)
    for (const [u, w, a] of [[0.22, 0.2, 0.75], [0.78, 0.2, 0.75], [0.5, 0.16, 0.5]]) {
      for (let r = 0; r < 128; r++) {
        const t = r / 127, spread = w * (1 + t * 0.9), al = a * Math.pow(1 - t, 1.6);
        const g = x.createLinearGradient((u - spread / 2) * 128, 0, (u + spread / 2) * 128, 0);
        g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(0.3, `rgba(255,255,255,${al})`); g.addColorStop(0.7, `rgba(255,255,255,${al})`); g.addColorStop(1, 'rgba(255,255,255,0)');
        x.fillStyle = g; x.fillRect((u - spread / 2) * 128, r, spread * 128, 1);
      }
    }
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
export function groundLightMat(kind, color) {
  const m = new THREE.MeshBasicMaterial({ map: lightTex(kind), color, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 });
  groundLight.mats.push(m); return m;
}
// parche rectangular (en metros) definido por un origen, un eje "ancho" y un eje "largo", siguiendo el terreno
export function groundPatch(ox, oz, ux, uz, vx, vz, nu = 6, nv = 6) {
  const P = [], UV = [], I = [];
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
    const a = i / nu, b = j / nv, x = ox + ux * a + vx * b, z = oz + uz * a + vz * b;
    P.push(x, W.height(x * M, z * M) + 0.04, z); UV.push(a, 1 - b);
  }
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const k = j * (nu + 1) + i; I.push(k, k + nu + 1, k + 1, k + 1, k + nu + 1, k + nu + 2); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(UV, 2)); g.setIndex(I);
  return g;
}
function buildPueblo() {
  const g = new THREE.Group();
  const wall = new THREE.MeshStandardMaterial({ color: 0xf0ebe0, roughness: 0.95 });
  const wall2 = new THREE.MeshStandardMaterial({ color: 0x8a5a3a, roughness: 0.9 });
  // teja de barro: filas de arcos pintadas en un canvas
  const tc = document.createElement('canvas'); tc.width = 128; tc.height = 128; const tx = tc.getContext('2d');
  tx.fillStyle = '#8a3a22'; tx.fillRect(0, 0, 128, 128);
  for (let y = 0; y < 128; y += 16) for (let x = (y / 16) % 2 ? -8 : 0; x < 128; x += 16) { const g = tx.createLinearGradient(x, y, x + 16, y); g.addColorStop(0, '#6a2a16'); g.addColorStop(0.5, '#b0502c'); g.addColorStop(1, '#6a2a16'); tx.fillStyle = g; tx.fillRect(x + 1, y, 14, 15); tx.fillStyle = 'rgba(0,0,0,0.35)'; tx.fillRect(x, y + 14, 16, 2); }
  const tileT = new THREE.CanvasTexture(tc); tileT.colorSpace = THREE.SRGBColorSpace; tileT.wrapS = tileT.wrapT = THREE.RepeatWrapping; tileT.repeat.set(3, 2);
  const roof = new THREE.MeshStandardMaterial({ map: tileT, roughness: 0.75, side: THREE.DoubleSide });
  const BANDS = [0x2a6a9a, 0x2a7a4a, 0xa83a2a, 0xc88a2a, 0x3a4a9a].map((c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.85 }));
  const wood = new THREE.MeshStandardMaterial({ color: 0x3a2618, roughness: 0.9 });
  const winOff = new THREE.MeshStandardMaterial({ color: 0x0a0806, roughness: 0.6 });
  const spill = [];
  for (const o of W.objs) {
    const h = W.height(o.x, o.y), x = o.x / M, z = o.y / M;
    if (o.type === 'casa') {
      const c = new THREE.Group();
      const w = o.w, d = o.d, hh = 2.6;
      // casa de pueblo: pared blanca, zócalo y marcos de color, techo de teja y corredor con postes
      const band = BANDS[o.id % BANDS.length];
      const body = new THREE.Mesh(new THREE.BoxGeometry(w, hh, d), wall); body.position.y = hh / 2; body.castShadow = body.receiveShadow = true;
      const base = new THREE.Mesh(new THREE.BoxGeometry(w + 0.05, 0.7, d + 0.05), band); base.position.y = 0.35;
      const rf = new THREE.Mesh(new THREE.ConeGeometry(Math.hypot(w, d) * 0.66, 1.5, 4, 1, true), roof); rf.position.y = hh + 0.7; rf.rotation.y = Math.PI / 4; rf.scale.set(w / Math.max(w, d) * 1.12, 1, d / Math.max(w, d) * 1.25); rf.castShadow = true;
      const door = new THREE.Mesh(new THREE.BoxGeometry(0.95, 1.9, 0.06), wood); door.position.set(0, 0.95, d / 2 + 0.03);
      const frame = new THREE.Mesh(new THREE.BoxGeometry(1.15, 2.05, 0.04), band); frame.position.set(0, 1.0, d / 2 + 0.01);
      const winM = winOff.clone(); winM.userData.keep = true;
      const win = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.8, 0.06), winM); win.position.set(w * 0.28, 1.5, d / 2 + 0.03);
      const win2 = new THREE.Mesh(win.geometry, winM); win2.position.set(-w * 0.28, 1.5, d / 2 + 0.03);
      const wf = new THREE.Mesh(new THREE.BoxGeometry(1.0, 1.0, 0.04), band); wf.position.set(w * 0.28, 1.5, d / 2 + 0.01);
      const wf2 = wf.clone(); wf2.position.x = -w * 0.28;
      for (const sx of [-1, 1]) for (let k = 0; k < 3; k++) { const bar = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.78, 0.05), wood); bar.position.set(sx * w * 0.28 + (k - 1) * 0.22, 1.5, d / 2 + 0.07); c.add(bar); }
      // corredor
      const eave = new THREE.Mesh(new THREE.BoxGeometry(w + 0.6, 0.08, 1.4), roof); eave.position.set(0, hh + 0.05, d / 2 + 0.65); eave.rotation.x = 0.18; eave.castShadow = true;
      for (const sx of [-0.45, 0.45]) { const post = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.08, hh, 6), wood); post.position.set(sx * w, hh / 2, d / 2 + 1.2); post.castShadow = true; c.add(post); }
      c.add(body, base, rf, door, frame, win, win2, wf, wf2, eave);
      c.position.set(x, h, z);
      c.rotation.y = Math.atan2(ZONES.pueblo.x - x, ZONES.pueblo.y - z) + Math.PI + (o.rot || 0);
      c.rotation.y = Math.atan2(ZONES.pueblo.x - x, ZONES.pueblo.y - z);
      g.add(c);
      houseMats[o.id] = { mat: winM, obj: o, pos: new THREE.Vector3(x, h + 1.5, z), light: null };
      if (o.id !== 0) {
        const ry = c.rotation.y, cs = Math.cos(ry), sn = Math.sin(ry);
        const loc = (lx, lz) => [x + lx * cs + lz * sn, z - lx * sn + lz * cs];
        const [ox, oz] = loc(-w / 2, d / 2 + 0.05), [ax, az] = loc(w / 2, d / 2 + 0.05), [bx, bz] = loc(-w / 2, d / 2 + 3.6);
        spill.push(groundPatch(ox, oz, ax - ox, az - oz, bx - ox, bz - oz, 6, 4));
      }
    } else if (o.type === 'iglesia') {
      const c = new THREE.Group();
      const body = new THREE.Mesh(new THREE.BoxGeometry(8, 5, 12), wall); body.position.y = 2.5; body.castShadow = body.receiveShadow = true;
      const tower = new THREE.Mesh(new THREE.BoxGeometry(3, 9, 3), wall); tower.position.set(0, 4.5, 6); tower.castShadow = true;
      const tr = new THREE.Mesh(new THREE.ConeGeometry(2.4, 2.5, 4), roof); tr.position.set(0, 10.2, 6); tr.rotation.y = Math.PI / 4;
      const rf = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 6.2, 2.4, 4, 1), roof); rf.rotation.y = Math.PI / 4; rf.position.y = 6.2; rf.scale.set(1, 1, 1.45);
      const cross = new THREE.Mesh(new THREE.BoxGeometry(0.15, 1.2, 0.15), wood); cross.position.set(0, 12, 6);
      const cross2 = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.15, 0.15), wood); cross2.position.set(0, 12.2, 6);
      c.add(body, tower, tr, rf, cross, cross2); c.position.set(x, h, z);
      g.add(c);
    } else if (o.type === 'fogon') {
      const c = new THREE.Group();
      const stoneM = new THREE.MeshStandardMaterial({ color: 0x55504a, roughness: 0.9 });
      for (let i = 0; i < 9; i++) { const s = new THREE.Mesh(new THREE.DodecahedronGeometry(0.18, 0), stoneM); const a = (i / 9) * 6.28; s.position.set(Math.cos(a) * 0.55, 0.1, Math.sin(a) * 0.55); c.add(s); }
      for (let i = 0; i < 4; i++) { const l = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.07, 0.9, 6), wood); l.rotation.z = Math.PI / 2; l.rotation.y = i * 0.8; l.position.y = 0.12; c.add(l); }
      const fire = new VLight(0xff8a3a, 26, 14, 2); fire.position.y = 0.6; c.add(fire);
      const fl = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture(), color: 0xffa040, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
      fl.scale.set(1.4, 1.8, 1); fl.position.y = 0.6; c.add(fl);
      c.position.set(x, h, z); g.add(c);
      env.fire = { light: fire, sprite: fl };
    } else if (o.type === 'fuente') {
      const c = new THREE.Group();
      const stoneF = new THREE.MeshStandardMaterial({ color: 0x96948c, roughness: 0.85, side: THREE.DoubleSide });
      const V2 = (a) => a.map(([r, y]) => new THREE.Vector2(r, y));
      const basin = new THREE.Mesh(new THREE.LatheGeometry(V2([[0, 0.06], [1.18, 0.06], [1.2, 0.5], [1.27, 0.6], [1.42, 0.58], [1.46, 0.0]]), 24), stoneF);
      const col = new THREE.Mesh(new THREE.LatheGeometry(V2([[0, 0.05], [0.26, 0.05], [0.2, 0.25], [0.13, 0.4], [0.12, 0.92], [0.17, 1.0], [0, 1.0]]), 14), stoneF);
      const bowl = new THREE.Mesh(new THREE.LatheGeometry(V2([[0, 0.96], [0.4, 1.0], [0.58, 1.12], [0.62, 1.18], [0.55, 1.16], [0.2, 1.1], [0, 1.1]]), 18), stoneF);
      const fin = new THREE.Mesh(new THREE.LatheGeometry(V2([[0, 1.1], [0.07, 1.14], [0.05, 1.3], [0.09, 1.38], [0, 1.48]]), 10), stoneF);
      for (const m of [basin, col, bowl, fin]) { m.castShadow = true; m.receiveShadow = true; c.add(m); }
      // agua del tazón grande y del plato de arriba
      const wM = new THREE.MeshStandardMaterial({ color: 0x1d3c3a, roughness: 0.05, metalness: 0, normalMap: waterNormal(), normalScale: new THREE.Vector2(0.6, 0.6), transparent: true, opacity: 0.88 });
      wM.normalMap = wM.normalMap.clone(); wM.normalMap.repeat.set(0.6, 0.6); wM.normalMap.wrapS = wM.normalMap.wrapT = THREE.RepeatWrapping;
      const w1 = new THREE.Mesh(new THREE.CircleGeometry(1.19, 28), wM); w1.rotation.x = -Math.PI / 2; w1.position.y = 0.44; w1.userData.keep = true; c.add(w1);
      const w2 = new THREE.Mesh(new THREE.CircleGeometry(0.56, 18), wM); w2.rotation.x = -Math.PI / 2; w2.position.y = 1.14; w2.userData.keep = true; c.add(w2);
      // cortina de agua que cae del plato (vetas que bajan)
      const st = document.createElement('canvas'); st.width = 64; st.height = 64; const sx = st.getContext('2d');
      for (let i = 0; i < 64; i += 1) { const k = Math.abs(Math.sin(i * 1.7) * Math.sin(i * 0.43)); if (k < 0.45) continue; for (let j = 0; j < 64; j += 4) { sx.fillStyle = `rgba(255,255,255,${(k * (0.4 + 0.6 * Math.abs(Math.sin(j * 0.3 + i)))).toFixed(2)})`; sx.fillRect(i, j, 1, 3); } }
      const stT = new THREE.CanvasTexture(st); stT.wrapS = stT.wrapT = THREE.RepeatWrapping; stT.repeat.set(4, 1);
      const curM = new THREE.MeshBasicMaterial({ map: stT, color: 0xe4f2f8, transparent: true, opacity: 0.5, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending });
      const cur = new THREE.Mesh(new THREE.CylinderGeometry(0.61, 0.78, 0.72, 24, 1, true), curM); cur.position.y = 0.8; cur.userData.keep = true; c.add(cur);
      const ring = new THREE.Mesh(new THREE.RingGeometry(0.62, 0.95, 28), new THREE.MeshBasicMaterial({ color: 0xe8f4f8, transparent: true, opacity: 0.22, depthWrite: false })); ring.rotation.x = -Math.PI / 2; ring.position.y = 0.455; ring.userData.keep = true; c.add(ring);
      c.position.set(x, h, z); g.add(c);
      env.fountain = { wM, curM, stT };
    } else if (o.type === 'bancaP' || o.type === 'puesto') {
      const c = new THREE.Group(), woodP = new THREE.MeshStandardMaterial({ color: 0x5a3a22, roughness: 0.85 }), ironP = new THREE.MeshStandardMaterial({ color: 0x1c1a18, metalness: 0.6, roughness: 0.5 });
      const add = (geo, mat, px, py, pz, rx = 0, rz = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(px, py, pz); m.rotation.set(rx, 0, rz); m.castShadow = true; m.receiveShadow = true; c.add(m); return m; };
      if (o.type === 'bancaP') {
        // banca de parque: listones de madera sobre patas de hierro
        for (let k = 0; k < 3; k++) add(new THREE.BoxGeometry(1.7, 0.04, 0.12), woodP, 0, 0.45, 0.13 - k * 0.14);
        for (let k = 0; k < 2; k++) add(new THREE.BoxGeometry(1.7, 0.1, 0.035), woodP, 0, 0.66 + k * 0.15, -0.24, -0.15);
        for (const px of [-0.72, 0.72]) { add(new THREE.BoxGeometry(0.05, 0.45, 0.05), ironP, px, 0.22, 0.15); add(new THREE.BoxGeometry(0.05, 0.85, 0.05), ironP, px, 0.42, -0.22, -0.15); add(new THREE.BoxGeometry(0.05, 0.04, 0.5), ironP, px, 0.62, -0.02); }
      } else {
        // puesto de fruta: mesa, toldo de rayas, canastos y frutas
        const stripe = document.createElement('canvas'); stripe.width = 64; stripe.height = 8; const sx2 = stripe.getContext('2d');
        for (let i = 0; i < 8; i++) { sx2.fillStyle = i % 2 ? '#f0e8d8' : (o.v ? '#2a5a9a' : '#b83a2a'); sx2.fillRect(i * 8, 0, 8, 8); }
        const stT2 = new THREE.CanvasTexture(stripe); stT2.colorSpace = THREE.SRGBColorSpace;
        const canvasM = new THREE.MeshStandardMaterial({ map: stT2, roughness: 0.9, side: THREE.DoubleSide });
        for (const px of [-0.95, 0.95]) for (const pz of [-0.5, 0.5]) add(new THREE.CylinderGeometry(0.03, 0.035, pz < 0 ? 2.25 : 1.95, 6), woodP, px, pz < 0 ? 1.12 : 0.97, pz);
        add(new THREE.BoxGeometry(1.9, 0.06, 1.0), woodP, 0, 0.85, 0);
        add(new THREE.BoxGeometry(1.9, 0.55, 0.02), canvasM, 0, 0.56, 0.5);
        const roofP = add(new THREE.PlaneGeometry(2.3, 1.45), canvasM, 0, 2.1, 0, -Math.PI / 2 + 0.2); roofP.castShadow = true;
        const fruitC = [[0xe8862a, 0.055], [0xd8c43a, 0.05], [0x4a7a2a, 0.06], [0xc8342a, 0.045], [0xe8a830, 0.05]];
        const Rf = rngf(o.v * 13 + 5);
        for (let b = 0; b < 4; b++) {
          const bx = -0.66 + b * 0.44, bz = (b % 2 ? 0.1 : -0.15);
          add(new THREE.CylinderGeometry(0.19, 0.15, 0.13, 10, 1, true), new THREE.MeshStandardMaterial({ color: 0x9a7a44, roughness: 1, side: THREE.DoubleSide }), bx, 0.95, bz);
          const [fc, fr] = fruitC[(b + o.v * 2) % fruitC.length], fm2 = new THREE.MeshStandardMaterial({ color: fc, roughness: 0.6 });
          for (let f = 0; f < 9; f++) add(new THREE.SphereGeometry(fr, 7, 5), fm2, bx + (Rf() - 0.5) * 0.24, 0.97 + fr + (f > 5 ? fr * 1.4 : 0), bz + (Rf() - 0.5) * 0.24);
        }
        // racimo de bananos colgado del toldo
        const banM = new THREE.MeshStandardMaterial({ color: 0xe0c040, roughness: 0.7 });
        for (let f = 0; f < 7; f++) add(new THREE.CapsuleGeometry(0.025, 0.14, 3, 6), banM, 0.75 + (f % 3 - 1) * 0.05, 1.7 - Math.floor(f / 3) * 0.08, -0.35, 0.3, (f % 3 - 1) * 0.4);
      }
      c.position.set(x, h, z); c.rotation.y = Math.atan2(-Math.cos(o.rot), -Math.sin(o.rot));
      g.add(c);
    } else if (o.type === 'puente') {
      const c = new THREE.Group();
      const n = 22;
      for (let i = 0; i < n; i++) { const p = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.08, 2.8), wood); p.position.set(-o.len / 2 + (i + 0.5) * (o.len / n), 0.5 + Math.sin((i / (n - 1)) * Math.PI) * 0.6, 0); p.rotation.x = (i % 2 ? 0.02 : -0.02); p.castShadow = p.receiveShadow = true; c.add(p); }
      for (const sz of [-1.4, 1.4]) { const rail = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, o.len, 5), wood); rail.rotation.z = Math.PI / 2; rail.position.set(0, 1.5, sz); c.add(rail); }
      c.position.set(x, W.height(o.x - 9 * M, o.y), z); g.add(c);
    }
  }
  const merged = mergeStatic(g, (m) => m.userData.keep);
  merged.traverse((o) => { if (o.isMesh && o.material && !o.material.userData.faded) { o.material.userData.faded = true; fadeMat(o.material, 1.6); } });
  root.add(merged);
  // empedrado de la plaza: disco que sigue el terreno, con piedras redondeadas y bordillo
  {
    const PZ = ZONES.pueblo, RR = 12.6, NR = 10, NA = 48, P2 = [], UV2 = [], I2 = [];
    for (let j = 0; j <= NR; j++) for (let i = 0; i <= NA; i++) {
      const rr = RR * j / NR, a = i / NA * Math.PI * 2, x = PZ.x + Math.cos(a) * rr, z = PZ.y + Math.sin(a) * rr;
      P2.push(x, W.height(x * M, z * M) + 0.035, z); UV2.push(x / 2.6, z / 2.6);
    }
    for (let j = 0; j < NR; j++) for (let i = 0; i < NA; i++) { const a = j * (NA + 1) + i, b = a + NA + 1; I2.push(a, a + 1, b, a + 1, b + 1, b); }
    const dg = new THREE.BufferGeometry(); dg.setAttribute('position', new THREE.Float32BufferAttribute(P2, 3)); dg.setAttribute('uv', new THREE.Float32BufferAttribute(UV2, 2)); dg.setIndex(I2); dg.computeVertexNormals();
    const cc = document.createElement('canvas'); cc.width = cc.height = 256; const cx2 = cc.getContext('2d');
    const hc = document.createElement('canvas'); hc.width = hc.height = 256; const hx2 = hc.getContext('2d');
    cx2.fillStyle = '#4a3e30'; cx2.fillRect(0, 0, 256, 256); hx2.fillStyle = '#000'; hx2.fillRect(0, 0, 256, 256);
    const Rc = rngf(71);
    // piedras de río de tamaños distintos, puestas a mano (rejilla con temblor, no huevera)
    cx2.fillStyle = '#5a4c3c'; cx2.fillRect(0, 0, 256, 256);
    for (let row = 0; row < 12; row++) for (let k = 0; k < 12; k++) {
      const px = k * 21.3 + (row % 2) * 10 + (Rc() - 0.5) * 8, py = row * 21.3 + (Rc() - 0.5) * 8, rx = 7 + Rc() * 5, ry = 6 + Rc() * 4, rot = Rc() * 3;
      const v = 100 + Rc() * 34, tint = Rc() - 0.5;
      for (const [ox, oy] of [[0, 0], [256, 0], [-256, 0], [0, 256], [0, -256]]) {
        cx2.fillStyle = `rgb(${v + tint * 22 | 0},${v - 6 + tint * 6 | 0},${v - 16 - tint * 10 | 0})`; cx2.beginPath(); cx2.ellipse(px + ox, py + oy, rx, ry, rot, 0, 6.28); cx2.fill();
        cx2.fillStyle = 'rgba(255,245,230,0.08)'; cx2.beginPath(); cx2.ellipse(px + ox - 1.5, py + oy - 1.5, rx * 0.6, ry * 0.5, rot, 0, 6.28); cx2.fill();
        const gr = hx2.createRadialGradient(px + ox, py + oy, 1, px + ox, py + oy, rx); gr.addColorStop(0, '#fff'); gr.addColorStop(0.75, '#aaa'); gr.addColorStop(1, '#000');
        hx2.fillStyle = gr; hx2.beginPath(); hx2.ellipse(px + ox, py + oy, rx, ry, rot, 0, 6.28); hx2.fill();
      }
    }
    // tierra y musgo entre las piedras, desgaste
    for (let i = 0; i < 1500; i++) { cx2.fillStyle = Rc() < 0.5 ? 'rgba(40,30,20,0.25)' : 'rgba(255,240,220,0.06)'; cx2.fillRect(Rc() * 256, Rc() * 256, 2, 2); }
    const ct = new THREE.CanvasTexture(cc); ct.colorSpace = THREE.SRGBColorSpace; ct.wrapS = ct.wrapT = THREE.RepeatWrapping; ct.anisotropy = 8;
    const htx = new THREE.CanvasTexture(hc); htx.wrapS = htx.wrapT = THREE.RepeatWrapping;
    const cm = new THREE.MeshStandardMaterial({ map: ct, bumpMap: htx, bumpScale: 1.4, roughness: 0.85, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 });
    const disc = new THREE.Mesh(dg, cm); disc.receiveShadow = true; root.add(disc);
    // bordillo: piedras más grandes alrededor
    const curbN = 64, curb = new THREE.InstancedMesh(new THREE.BoxGeometry(1.15, 0.16, 0.34), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9 }), curbN);
    const mm = new THREE.Matrix4(), qq = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0);
    for (let i = 0; i < curbN; i++) {
      const a = i / curbN * Math.PI * 2, x = PZ.x + Math.cos(a) * (RR + 0.1), z = PZ.y + Math.sin(a) * (RR + 0.1);
      qq.setFromAxisAngle(up, -a + Math.PI / 2); mm.compose(new THREE.Vector3(x, W.height(x * M, z * M) + 0.04, z), qq, new THREE.Vector3(1, 0.8 + Rc() * 0.4, 1)); curb.setMatrixAt(i, mm);
      CO.setRGB(0.2 + Rc() * 0.06, 0.18 + Rc() * 0.04, 0.15); curb.setColorAt(i, CO);
    }
    curb.receiveShadow = true; root.add(curb);
  }
  if (spill.length) { env.spillMat = groundLightMat('front', 0xffa04a); const sm = new THREE.Mesh(mergeGeometries(spill), env.spillMat); sm.renderOrder = 1; sm.frustumCulled = false; root.add(sm); }
}
export function setHouseLit(id, lit) {
  const h = houseMats[id]; if (!h) return;
  h.mat.emissive = new THREE.Color(lit ? 0xffa850 : 0x000000); h.mat.emissiveIntensity = lit ? 1.6 : 0;
  if (lit && !h.light) { h.light = new VLight(0xffa04a, 6, 9, 1.6); h.light.position.copy(h.pos).add(new THREE.Vector3(0, 0, 0)); root.add(h.light); }
}

// ---------- agua ----------
function ribbon(points, halfFn, yOff) {
  const pos = [], uv = [], idx = []; let acc = 0;
  for (let i = 0; i < points.length; i++) {
    const a = points[Math.max(0, i - 1)], b = points[Math.min(points.length - 1, i + 1)];
    let nx = -(b.y - a.y), nz = b.x - a.x; const l = Math.hypot(nx, nz) || 1; nx /= l; nz /= l;
    const cx = points[i].x / M, cz = points[i].y / M;
    if (i) acc += Math.hypot(points[i].x - points[i - 1].x, points[i].y - points[i - 1].y) / M;
    const hw = halfFn(acc) + 0.6;
    const y = W.heightM(Math.max(0, Math.min(359, cx)), Math.max(0, Math.min(259, cz))) + yOff;
    pos.push(cx + nx * hw, y, cz + nz * hw, cx - nx * hw, y, cz - nz * hw);
    uv.push(0, acc / 4, hw * 2 / 4, acc / 4);
    // caras hacia arriba (antes miraban hacia abajo y el agua no se veía desde arriba)
    if (i) { const k = i * 2; idx.push(k - 2, k, k - 1, k - 1, k, k + 1); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx); g.computeVertexNormals();
  // normales siempre hacia arriba (el trazado gira y no importa hacia dónde miren las caras)
  const nn = g.attributes.normal; for (let i = 0; i < nn.count; i++) nn.setXYZ(i, 0, 1, 0);
  return g;
}
function densify(P, step = 2 * M) {
  const out = [];
  for (let i = 0; i < P.length - 1; i++) { const a = P[i], b = P[i + 1]; const n = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / step)); for (let k = 0; k < n; k++) { const t = k / n; out.push({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t }); } }
  out.push(P[P.length - 1]); return out;
}
function buildWater() {
  const wn = waterNormal();
  // agua de río andino: oscura, transparente en lo bajito; sin metal (el reflejo solo aparece en ángulo rasante)
  const mk = () => new THREE.MeshStandardMaterial({ color: 0x1d3c3a, roughness: 0.07, metalness: 0, normalMap: wn, normalScale: new THREE.Vector2(0.5, 0.5), transparent: true, opacity: 1, side: THREE.DoubleSide, depthWrite: false });
  const qm = mk(), rm = mk();
  // piedras dentro del agua: se ven y además se marcan en el mapa de alturas para que el agua haga espuma alrededor
  const hf = Float32Array.from(W.hgrid);
  const rocksIn = [], Rw = rngf(311);
  const stampRock = (x, z, rad, top) => { for (let j = Math.floor(z - rad - 1); j <= Math.ceil(z + rad + 1); j++) for (let i = Math.floor(x - rad - 1); i <= Math.ceil(x + rad + 1); i++) { if (i < 0 || j < 0 || i > 360 || j > 260) continue; const d = Math.hypot(i - x, j - z); if (d < rad * 1.25) hf[j * 361 + i] = Math.max(hf[j * 361 + i], top - 0.05 - Math.max(0, d - rad * 0.6) * 0.5); } };
  for (const [pts, yOff, hwF] of [[densify(W.quebrada), 0.55, (at) => (at < 120 ? 4 : at < 230 ? 5 : 8)], [densify(W.rio), 0.9, () => 13]]) {
    let acc = 0;
    for (let i = 1; i < pts.length - 1; i++) {
      acc += Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y) / M;
      if (Rw() > 0.3) continue;
      const cx = pts[i].x / M, cz = pts[i].y / M;
      if (Math.hypot(cx - BRIDGE.x, cz - BRIDGE.y) < 12) continue;
      const a = pts[i + 1], b = pts[i - 1]; let nx = -(a.y - b.y), nz = a.x - b.x; const l = Math.hypot(nx, nz) || 1; nx /= l; nz /= l;
      const hw = hwF(acc), off = (Rw() < 0.5 ? -1 : 1) * hw * (0.45 + Rw() * 0.4);
      const x = cx + nx * off, z = cz + nz * off, rad = 0.35 + Rw() * 0.55;
      const surf = W.heightM(Math.max(0, Math.min(359, cx)), Math.max(0, Math.min(259, cz))) + yOff;
      rocksIn.push({ x, z, rad, top: surf + 0.04 }); stampRock(x, z, rad, surf + 0.04);
    }
  }
  for (const s of W.islands) stampRock(s.x + 0.5, s.y + 0.5, 1.6, W.heightM(s.x, s.y) + 0.9);
  // altura del terreno en una textura: el agua sabe qué tan honda es y pone espuma en la orilla
  const hh = new Uint16Array(361 * 261); for (let i = 0; i < hh.length; i++) hh[i] = THREE.DataUtils.toHalfFloat(hf[i]);
  const hTex = new THREE.DataTexture(hh, 361, 261, THREE.RedFormat, THREE.HalfFloatType); hTex.magFilter = hTex.minFilter = THREE.LinearFilter; hTex.needsUpdate = true;
  R3.uTime = R3.uTime || { value: 0 };
  for (const wm of [qm, rm]) wm.onBeforeCompile = (sh) => {
    sh.uniforms.tH = { value: hTex }; sh.uniforms.uTime = R3.uTime;
    sh.vertexShader = 'varying vec3 vWw; varying vec2 vUw;' + String.fromCharCode(10) + sh.vertexShader.replace('#include <worldpos_vertex>', '#include <worldpos_vertex>' + String.fromCharCode(10) + 'vWw = (modelMatrix * vec4(transformed, 1.0)).xyz; vUw = uv;');
    sh.fragmentShader = 'uniform sampler2D tH; uniform float uTime; varying vec3 vWw; varying vec2 vUw;' + String.fromCharCode(10) +
      'float wh(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); } float wn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f); return mix(mix(wh(i), wh(i+vec2(1,0)), f.x), mix(wh(i+vec2(0,1)), wh(i+vec2(1,1)), f.x), f.y); }' + String.fromCharCode(10) +
      sh.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
        float ground = texture2D(tH, (vWw.xz + 0.5) / vec2(361.0, 261.0)).r;
        float depth = vWw.y - ground;
        float n1 = wn(vWw.xz * 1.7 + vec2(0.0, -uTime * 0.6)), n2 = wn(vWw.xz * 4.0 + vec2(uTime * 0.3, -uTime * 1.1));
        // espuma solo donde casi no hay agua (orilla y alrededor de piedras), rota por el ruido
        float foam = smoothstep(0.15, 0.01, depth) * smoothstep(0.5, 0.82, n1 * 0.6 + n2 * 0.5);
        // corriente: vetas finas que bajan con el río
        float streak = smoothstep(0.8, 0.97, wn(vec2(vUw.x * 6.0, vUw.y * 0.45 - uTime * 1.3))) * 0.16 + smoothstep(0.85, 1.0, n2) * 0.06;
        float deep = smoothstep(0.05, 1.5, depth);
        // bajito se ve el fondo (más claro, café verdoso); hondo, oscuro
        diffuseColor.rgb = mix(diffuseColor.rgb * 1.5 + vec3(0.05, 0.04, 0.02), diffuseColor.rgb * 0.55, deep);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.82, 0.87, 0.88), clamp(foam * 0.85 + streak, 0.0, 1.0));
        diffuseColor.a = mix(mix(0.5, 0.94, deep), 1.0, foam * 0.9);`).replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>' + String.fromCharCode(10) + 'roughnessFactor = mix(roughnessFactor, 0.8, clamp(smoothstep(0.55, 0.05, vWw.y - texture2D(tH, (vWw.xz + 0.5) / vec2(361.0, 261.0)).r), 0.0, 1.0) * 0.7);');
  };
  const q = new THREE.Mesh(ribbon(densify(W.quebrada), (at) => (at < 120 ? 4 : at < 230 ? 5 : 8), 0.55), qm);
  const r = new THREE.Mesh(ribbon(densify(W.rio), () => 13, 0.9), rm);
  q.receiveShadow = r.receiveShadow = true; q.renderOrder = r.renderOrder = 2;
  root.add(q, r);
  // piedras del río (asoman apenas)
  if (rocksIn.length) {
    const rg = rockGeo(rngf(77)), im = new THREE.InstancedMesh(rg, mats.rock, rocksIn.length), mm = new THREE.Matrix4(), qq = new THREE.Quaternion();
    rocksIn.forEach((o, i) => { qq.setFromAxisAngle(new THREE.Vector3(0, 1, 0), i * 2.3); const sy = o.rad * 0.9; mm.compose(new THREE.Vector3(o.x, o.top - sy * 0.75, o.z), qq, new THREE.Vector3(o.rad * 1.1, sy, o.rad)); im.setMatrixAt(i, mm); CO.setRGB(0.26 + (i % 5) * 0.02, 0.27, 0.25); im.setColorAt(i, CO); });
    im.castShadow = true; im.receiveShadow = true; root.add(im);
  }
  env.water = [qm, rm];
  if (env.fountain) env.water.push(env.fountain.wM);
  // islotes de salto
  const stone = new THREE.MeshStandardMaterial({ color: 0x4a4c48, roughness: 0.85 });
  for (const s of W.islands) {
    const m = new THREE.Mesh(rockGeo(rngf(s.x)), stone); m.scale.set(1.9, 1.1, 1.9);
    m.position.set(s.x + 0.5, W.heightM(s.x, s.y) + 0.4, s.y + 0.5); m.castShadow = m.receiveShadow = true; root.add(m);
  }
}

// ---------- efectos ambientales ----------
function buildAmbient() {
  const fg = new THREE.BufferGeometry();
  fg.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(W.flies.length * 3), 3));
  env.flies = new THREE.Points(fg, new THREE.PointsMaterial({ size: 0.22, map: glowTexture(), color: 0xc8ff7a, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  env.flies.frustumCulled = false; root.add(env.flies);
  const soft = softSprite();
  for (const f of W.fog) { const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: soft, color: 0xb8c6dc, transparent: true, depthWrite: false, opacity: 0.1 })); sp.scale.set(f.r * S * 2.6, f.r * S * 1.3, 1); root.add(sp); env.fog.push({ f, sp }); }
  const RN = 1400, rp = new Float32Array(RN * 6);
  for (let i = 0; i < RN; i++) { const x = (Math.random() - 0.5) * 30, y = Math.random() * 7, z = (Math.random() - 0.5) * 26; rp.set([x, y, z, x + 0.03, y - 0.28, z + 0.01], i * 6); }
  const rg = new THREE.BufferGeometry(); rg.setAttribute('position', new THREE.BufferAttribute(rp, 3));
  const rmat = new THREE.LineBasicMaterial({ color: 0x9fb4d8, transparent: true, opacity: 0.2, depthWrite: false });
  rmat.onBeforeCompile = (sh) => {
    sh.uniforms.uT = { value: 0 }; sh.uniforms.uC = { value: new THREE.Vector3() }; rmat.userData.sh = sh;
    sh.vertexShader = 'uniform float uT; uniform vec3 uC;\n' + sh.vertexShader.replace('#include <begin_vertex>', `vec3 transformed = position;
      transformed.y = uC.y + mod(position.y - uT * 11.0, 7.0);
      transformed.x = uC.x + mod(position.x - uC.x + 15.0, 30.0) - 15.0;
      transformed.z = uC.z + mod(position.z - uC.z + 13.0, 26.0) - 13.0;`);
  };
  env.rain = new THREE.LineSegments(rg, rmat); env.rain.frustumCulled = false; root.add(env.rain);
  // luna en el cielo (llena en noches especiales)
  env.moonSp = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture(), color: 0xdfe6ff, transparent: true, depthWrite: false, fog: false, blending: THREE.AdditiveBlending }));
  env.moonSp.renderOrder = -1; root.add(env.moonSp);
}

export function initWorld3d(world) {
  W = world;
  if (root) R3.scene.remove(root);
  root = new THREE.Group(); R3.scene.add(root);
  chunks.clear();
  if (!geos) buildGeos();
  if (!mats) buildMats();
  buildPueblo(); buildWater(); buildAmbient();
  buildFar();
  Sky.init(root);
  R3.world = world;
  // obstáculos para la cámara (troncos, casas, rocas grandes)
  const tall = { arbol: 4, palma: 6, guadua: 7, casa: 3.4, iglesia: 9, roca: 1.4, frailejon: 1.4 };
  const near = [];
  R3.env = { blockers: [], trees: [], near(ax, az, bx, bz) {
    near.length = 0;
    const seen = new Set();
    const add = (o) => { if (seen.has(o)) return; seen.add(o); if (o.r) { const h = W.height(o.x, o.y); near.push({ x: o.x / M, z: o.y / M, r: o.type === 'casa' ? 3.9 : o.type === 'iglesia' ? 6.8 : o.r / M + 0.1, y0: h - 1, y1: h + (tall[o.type] || 2) }); } };
    // a lo largo del rayo (cámara lejos del jugador) y no solo en el medio
    W.near(ax * M, az * M, add); W.near(bx * M, bz * M, add);
    return near;
  } };
}

// ---------- cielo de día y noche ----------
const SKY = {
  day: { bg: 0x6f8fae, top: 0x2f62a8, fog: 0xa9c2d6, low: 0x6a7a6a, cloud: 0xf4f6fa, hemiS: 0xcfe2ff, hemiG: 0x5a4a32, hemi: 1.15, sun: 3.2, sunC: 0xfff0d8, dens: 0.0065 },
  dusk: { bg: 0x3a2a3a, top: 0x232a58, fog: 0xd8865a, low: 0x3a2a2a, cloud: 0xe8a07a, hemiS: 0xa07890, hemiG: 0x2a2018, hemi: 0.9, sun: 1.6, sunC: 0xffa060, dens: 0.011 },
  night: { bg: 0x0c1424, top: 0x02040c, fog: 0x121e34, low: 0x070a12, cloud: 0x1e283e, hemiS: 0x3a5088, hemiG: 0x14120f, hemi: 1.6, sun: 1.5, sunC: 0x9ab4ff, dens: 0.018 },
};
const CA = new THREE.Color(), CB = new THREE.Color();
const sunDir = new THREE.Vector3(), moonDir = new THREE.Vector3();
// reflejos del cielo para el agua: un mapa de entorno por momento del día (se genera una vez)
const envMaps = {};
function skyEnv(key) {
  if (envMaps[key]) return envMaps[key];
  const pm = new THREE.PMREMGenerator(R3.renderer);
  const sc = new THREE.Scene(), sk = Sky.mesh.clone(); sk.material = Sky.mesh.material.clone();
  const u = sk.material.uniforms, P = SKY[key];
  u.uTop.value = new THREE.Color(P.top); u.uHor.value = new THREE.Color(P.fog); u.uLow.value = new THREE.Color(P.low); u.uCloudCol.value = new THREE.Color(P.cloud);
  u.uSunCol.value = new THREE.Color(P.sunC); u.uSunDir.value = new THREE.Vector3(0.4, key === 'day' ? 0.7 : 0.12, -0.5).normalize();
  u.uNight.value = key === 'night' ? 1 : key === 'dusk' ? 0.5 : 0; u.uMoonA.value = key === 'night' ? 1 : 0; u.uMoonDir.value = new THREE.Vector3(-0.4, 0.5, -0.6).normalize();
  sk.position.set(0, 0, 0); sc.add(sk);
  envMaps[key] = pm.fromScene(sc, 0, 0.1, 100).texture;
  pm.dispose();
  return envMaps[key];
}
const WATER_DAY = new THREE.Color(0x1d3c3a), WATER_NIGHT = new THREE.Color(0x0a171c);
function lerpSky(a, b, t, k) { CA.set(a[k]); CB.set(b[k]); return CA.lerp(CB, t); }
export function updateWorld3d(dt) {
  if (!W) return;
  env.t += dt;
  const P = G.player;
  // trozos activos alrededor de la cámara
  const cx = Math.floor(G.cam.x / M / CH), cy = Math.floor(G.cam.y / M / CH);
  const need = new Set();
  // radio de trozos: 3 en el PC, 2 en el teléfono (más allá se ve el paisaje lejano de baja resolución)
  const CR = R3.chunkR || 3;
  for (let j = -CR; j <= CR; j++) for (let i = -CR; i <= CR; i++) {
    const x = cx + i, y = cy + j; if (x < 0 || y < 0 || x * CH >= 360 || y * CH >= 260) continue;
    const k = x + ',' + y; need.add(k);
  }
  let built = 0; pending = 0;
  for (const k of need) if (!chunks.has(k)) pending++;
  for (const k of need) if (!chunks.has(k) && built < (G.warm ? 6 : 2)) { const [x, y] = k.split(',').map(Number); const t0 = performance.now(); const c = buildChunk(x, y); root.add(c); chunks.set(k, c); built++; G.onChunk && G.onChunk(performance.now() - t0); }
  for (const [k, c] of chunks) { const [x, y] = k.split(',').map(Number), dd = Math.max(Math.abs(x - cx), Math.abs(y - cy)); c.userData.detail.visible = dd <= 1; c.userData.mid.visible = dd <= (R3.midR ?? 2); }
  for (const [k, c] of chunks) if (!need.has(k)) { root.remove(c); c.traverse((o) => { if (o.isInstancedMesh) o.dispose(); if (o.geometry && o.geometry !== geos.grass && o.isMesh && !o.isInstancedMesh) o.geometry.dispose(); }); chunks.delete(k); }
  if (P) R3.uP.value.set(P.x / M, W.height(P.x, P.y) + 1.3, P.y / M);
  R3.uCam.value.copy(R3.camera.position);
  // cielo según la hora (G.clock: 0 amanecer, 0.57 anochecer)
  const c = G.clock ?? 0.8;
  let a, b, t;
  if (c < 0.05) { a = SKY.dusk; b = SKY.day; t = c / 0.05; }
  else if (c < 0.52) { a = SKY.day; b = SKY.day; t = 0; }
  else if (c < 0.6) { a = SKY.day; b = SKY.dusk; t = (c - 0.52) / 0.08; }
  else if (c < 0.66) { a = SKY.dusk; b = SKY.night; t = (c - 0.6) / 0.06; }
  else if (c < 0.95) { a = SKY.night; b = SKY.night; t = 0; }
  else { a = SKY.night; b = SKY.dusk; t = (c - 0.95) / 0.05; }
  // cielo: degradado, sol y luna siguiendo la hora
  const su = Sky.u, dayK = c > 0.02 && c < 0.6 ? 1 : 0;
  su.uTop.value.copy(lerpSky(a, b, t, 'top')); su.uHor.value.copy(lerpSky(a, b, t, 'fog')); su.uLow.value.copy(lerpSky(a, b, t, 'low'));
  su.uCloudCol.value.copy(lerpSky(a, b, t, 'cloud')).multiplyScalar(1 - W.rainAmt * 0.35);
  su.uSunCol.value.copy(lerpSky(a, b, t, 'sunC'));
  const sp = Math.max(0, Math.min(1, (c - 0.0) / 0.62)), sa = sp * Math.PI;
  sunDir.set(Math.cos(sa) * 0.9, Math.sin(sa) * 0.75 + 0.02, -0.35).normalize();
  const mp = ((c - 0.6 + 1) % 1) / 0.4, ma = Math.min(1, mp) * Math.PI;
  moonDir.set(-Math.cos(ma) * 0.8, Math.sin(ma) * 0.7 + 0.15, -0.5).normalize();
  su.uSunDir.value.copy(sunDir); su.uMoonDir.value.copy(moonDir);
  su.uNight.value = G.isNight ? 1 : c > 0.56 || c < 0.04 ? 0.5 : 0;
  su.uRain.value = Math.min(1, W.rainAmt); su.uFull.value = G.fullMoon ? 1 : 0; su.uMoonA.value = G.isNight ? 1 : 0;
  Sky.update(dt, R3.camera);
  R3.scene.fog.color.copy(lerpSky(a, b, t, 'fog')).lerp(CB.set(0x4a5260), Math.min(0.6, W.rainAmt * 0.45));
  // D8: en el mirador la niebla se abre para ver el valle
  env.clear = (env.clear || 0) + ((G.mirador && G.mirador.shot ? 1 : 0) - (env.clear || 0)) * Math.min(1, dt * 1.2);
  R3.scene.fog.density = (a.dens + (b.dens - a.dens) * t) * (0.8 + W.fogDen * 0.25) * (1 - 0.7 * env.clear);
  R3.hemi.color.copy(lerpSky(a, b, t, 'hemiS')); R3.hemi.groundColor.copy(lerpSky(a, b, t, 'hemiG'));
  R3.hemi.intensity = a.hemi + (b.hemi - a.hemi) * t;
  R3.moon.color.copy(lerpSky(a, b, t, 'sunC'));
  R3.moon.intensity = (a.sun + (b.sun - a.sun) * t) * (G.fullMoon && G.isNight ? 1.7 : 1) + W.darkBoost * 4;
  if (G.animasNight && G.isNight) R3.scene.fog.color.lerp(CB.set(0x0c2a30), 0.6);
  // de noche las ventanas del pueblo se prenden (la casa del niño, solo cuando vuelve)
  const winOn = c > 0.6 || c < 0.03;
  if (mats.shaft) { mats.shaft.opacity = dayK && !G.inCave ? 0.42 * (1 - Math.min(1, W.rainAmt)) : 0; mats.mist.opacity += ((G.isNight ? 0.3 : c > 0.55 && c < 0.66 ? 0.12 : 0) - mats.mist.opacity) * Math.min(1, dt); mats.mist.map.offset.x += dt * 0.004; mats.mist.map.wrapS = THREE.RepeatWrapping; }
  if (env.fountain) { env.fountain.stT.offset.y += dt * 1.6; }
  if (env.spillMat) env.spillMat.opacity += ((winOn ? 0.42 : 0) - env.spillMat.opacity) * Math.min(1, dt * 2);
  for (const id in houseMats) { const h = houseMats[id]; if (h.light) continue; const want = winOn && id !== '0'; if (h.on !== want) { h.on = want; h.mat.emissive = new THREE.Color(want ? 0xffa850 : 0); h.mat.emissiveIntensity = want ? 1.2 : 0; } }
  if (env.moonSp && false) {
    const cp = R3.camera.position, s = G.fullMoon ? 22 : 12;
    env.moonSp.position.set(cp.x - 40, cp.y + 45, cp.z - 60);
    env.moonSp.scale.set(s, s, 1);
    env.moonSp.material.opacity = G.isNight ? (G.fullMoon ? 1 : 0.55) : 0;
    env.moonSp.material.color.set(G.animasNight ? 0x9ff0ff : G.fullMoon ? 0xfff2d0 : 0xdfe6ff);
  }
  // la luz principal viene del sol de día y de la luna de noche; de día da sombras
  const L = dayK ? sunDir : moonDir, cp2 = R3.camera.position;
  const px = P ? P.x / M : cp2.x, pz = P ? P.y / M : cp2.z, py = P ? W.height(P.x, P.y) : 0;
  R3.moon.position.set(px + L.x * 40, py + Math.max(8, L.y * 40), pz + L.z * 40);
  R3.moon.target.position.set(px, py, pz);
  // la sombra nunca se apaga (recompilaría todo): de noche baja a intensidad 0 y deja de dibujarse;
  // en el teléfono se redibuja cada 2 o 3 cuadros (la matriz va con el mapa, así que no tiembla)
  const wantSh = dayK && sunDir.y > 0.12, msh = R3.moon.shadow;
  msh.intensity += ((wantSh ? 1 : 0) - msh.intensity) * Math.min(1, dt * 2);
  env.shF = (env.shF || 0) + 1;
  if (msh.intensity > 0.01 && env.shF % (R3.shadowEvery || 1) === 0) msh.needsUpdate = true;
  // luciérnagas (de noche)
  const night = G.isNight ? 1 : 0;
  const fp = env.flies.geometry.attributes.position;
  W.flies.forEach((f, i) => { fp.setXYZ(i, f.x / M, W.height(f.x, f.y) + 0.6 + Math.sin(f.ph * 1.7) * 0.5 + (i % 3) * 0.4, f.y / M); });
  fp.needsUpdate = true;
  env.flies.material.opacity = night * (0.6 + 0.4 * Math.sin(env.t * 3));
  for (const { f, sp } of env.fog) { sp.position.set(f.x / M, W.height(f.x, f.y) + 0.8 + (f.a - 0.5), f.y / M); sp.material.opacity = Math.min(0.3, 0.07 * f.a * W.fogDen * (0.5 + night * 0.5)); }
  const sh = env.rain.material.userData.sh;
  if (sh) { sh.uniforms.uT.value = env.t; sh.uniforms.uC.value.set(G.cam.x / M, W.height(G.cam.x, G.cam.y), G.cam.y / M); }
  env.rain.visible = W.rainAmt > 0.05 && !G.inCave; env.rain.material.opacity = Math.min(0.26, 0.06 + W.rainAmt * 0.12);
  mats.canopy.emissiveIntensity = dayK ? 1 : 0.06;
  R3.uTime.value += dt;
  const ek = G.isNight ? 'night' : c > 0.52 || c < 0.04 ? 'dusk' : 'day';
  if (env.envKey !== ek) { env.envKey = ek; const tex = skyEnv(ek); for (const m of env.water) { m.envMap = tex; m.envMapIntensity = ek === 'night' ? 0.55 : 0.75; m.needsUpdate = true; }
    // luz del cielo desde todas partes: rellena las caras verticales (personajes, casas, troncos)
    R3.scene.environment = tex;
    // los materiales de personajes compilados antes de tener esta luz se recompilan (si no, la ruana quedaba negra)
    R3.scene.traverse((o) => { if (o.isSkinnedMesh && o.material) o.material.needsUpdate = true; }); env.recompT = 1.5; }
  if (env.recompT > 0) { env.recompT -= dt; if (env.recompT <= 0) R3.scene.traverse((o) => { if (o.isSkinnedMesh && o.material) o.material.needsUpdate = true; }); }
  R3.scene.environmentIntensity = G.isNight ? 0.35 : 0.75;
  R3.hemi.intensity *= G.isNight ? 1 : 0.7;
  for (const m of env.water) { m.normalMap.offset.y -= dt * 0.22; m.normalMap.offset.x += dt * 0.015; m.color.lerpColors(WATER_NIGHT, WATER_DAY, G.daylight ? 1 : 0); }
  if (env.fire) { const f = 0.85 + Math.sin(env.t * 11) * 0.08 + Math.sin(env.t * 7.3) * 0.07; env.fire.light.intensity = 26 * f * (G.state === 'title' ? 0.55 : 1); env.fire.sprite.scale.set(1.3 * f, 1.8 * f, 1); }
}
