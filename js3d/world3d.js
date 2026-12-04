// Mundo 3D por trozos: terreno, agua, vegetación instanciada, pueblo, cielo de día y noche
import * as THREE from 'three';
import { mergeGeometries } from '../lib/three/examples/jsm/utils/BufferGeometryUtils.js';
import { G } from '../js/state.js';
import { FX } from '../js/fx.js';
import { M, ZONES, BRIDGE, fbm2 } from '../js/vereda.js';
import { Fire } from '../js/fire.js';
import { S, R3 } from './scene3d.js';
import { detailTextures, barkTextures, leafTexture, softSprite, glowTexture, waterNormal, grassBlade, fbm, woolTexture } from './tex.js';

const CH = 32; // metros por trozo
const DETAIL = new Set(['grass', 'bush', 'cafe', 'ft', 'roseta']);
const V = new THREE.Vector3(), Q = new THREE.Quaternion(), SC = new THREE.Vector3(), MT = new THREE.Matrix4(), CO = new THREE.Color();
let W = null, root = null, mats = null, geos = null;
const chunks = new Map();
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
function buildGeos() {
  const R = rngf(99);
  const trunk = new THREE.CylinderGeometry(0.22, 0.38, 1, 9); trunk.translate(0, 0.5, 0);
  const canopies = [0, 1, 2].map(() => blobGeo(R, 2.4, 6, 0.7, 1));
  const bush = blobGeo(R, 0.9, 4, 0.8, 1);
  const cafe = blobGeo(R, 0.65, 4, 1.1, 1);
  // palma: tronco curvo + hojas
  const pt = new THREE.CylinderGeometry(0.12, 0.18, 6, 7); pt.translate(0, 3, 0);
  const fronds = [];
  for (let i = 0; i < 9; i++) { const f = new THREE.PlaneGeometry(0.5, 2.6, 1, 4); const p = f.attributes.position; for (let k = 0; k < p.count; k++) { const yy = p.getY(k) + 1.3; p.setZ(k, -yy * yy * 0.12); p.setY(k, yy); } f.rotateX(-1.1); f.rotateY((i / 9) * 6.28); f.translate(0, 6, 0); fronds.push(f); }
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
  geos = { trunk, canopies, bush, cafe, pt, frondG, guadua, ft, roseta, rocks, grass };
}
// las copas se disuelven con un patrón cuando tapan al jugador (funciona con instancias)
function addCanopyFade(m) {
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uP = R3.uP;
    sh.vertexShader = 'varying vec3 vWp;\n' + sh.vertexShader.replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvWp = (modelMatrix * instanceMatrix * vec4(transformed,1.0)).xyz;');
    sh.fragmentShader = 'uniform vec3 uP; varying vec3 vWp;\n' + sh.fragmentShader.replace('void main() {', `void main() {
      vec2 d = vWp.xz - (uP.xz + vec2(0.0, 1.6));
      float k = length(d * vec2(1.0, 0.75));
      if (vWp.y > uP.y + 1.4 && k < 4.2) { float dither = fract(sin(dot(floor(gl_FragCoord.xy), vec2(12.9898,78.233))) * 43758.5453); if (dither > (k - 2.2) / 2.0) discard; }`);
  };
}
function buildMats() {
  const dt = detailTextures(), bark = barkTextures(), leaf = leafTexture();
  dt.map.repeat.set(1 / 4, 1 / 4); dt.normal.repeat.set(1 / 4, 1 / 4);
  R3.uP = { value: new THREE.Vector3() };
  const canopy = new THREE.MeshStandardMaterial({ map: leaf, roughness: 0.9, vertexColors: false });
  addCanopyFade(canopy);
  const frond = new THREE.MeshStandardMaterial({ map: leaf, color: 0x5d8a4a, roughness: 0.85, side: THREE.DoubleSide });
  addCanopyFade(frond);
  const guadua = new THREE.MeshStandardMaterial({ color: 0x6f8a3c, roughness: 0.6 });
  addCanopyFade(guadua);
  const grassM = new THREE.MeshStandardMaterial({ map: grassBlade(), alphaTest: 0.5, side: THREE.DoubleSide, roughness: 1, color: 0x7d9a62 });
  grassM.onBeforeCompile = (sh) => { sh.fragmentShader = sh.fragmentShader.replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nnormal = normalize(vNormal);'); };
  mats = {
    ground: new THREE.MeshStandardMaterial({ map: dt.map, normalMap: dt.normal, normalScale: new THREE.Vector2(0.4, 0.4), vertexColors: true, roughness: 0.95 }),
    trunk: new THREE.MeshStandardMaterial({ map: bark.map, normalMap: bark.normal, roughness: 0.95 }),
    canopy, frond, guadua, grass: grassM,
    bush: new THREE.MeshStandardMaterial({ map: leaf, color: 0x7aa067, roughness: 0.9 }),
    cafe: new THREE.MeshStandardMaterial({ map: leaf, color: 0x4f7a3a, roughness: 0.7 }),
    frail: new THREE.MeshStandardMaterial({ color: 0x9aa58a, roughness: 1, side: THREE.DoubleSide }),
    frailT: new THREE.MeshStandardMaterial({ color: 0x4a3c2c, roughness: 1 }),
    rock: new THREE.MeshStandardMaterial({ roughness: 0.88, color: 0xffffff }),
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
  const detail = new THREE.Group();
  const push = (k, m) => { (lists[k] || (lists[k] = [])).push(m); };
  const R = rngf(cx * 977 + cy * 131);
  for (const o of W.objs) {
    const xm = o.x / M, ym = o.y / M;
    if (xm < x0 || xm >= x0 + CH || ym < y0 || ym >= y0 + CH) continue;
    const h = W.height(o.x, o.y);
    const s = o.s || 1;
    const mk = (sx, sy, sz, ry = o.rot || 0, yo = 0) => { V.set(xm, h + yo, ym); Q.setFromAxisAngle(V.clone().set(0, 1, 0), ry); SC.set(sx, sy, sz); return new THREE.Matrix4().compose(V.clone(), Q.clone(), SC.clone()); };
    if (o.type === 'arbol') { const th = 3 + o.v * 2; push('trunk', mk(s, th, s)); push('canopy' + ((o.v * 3) | 0), mk(s * 0.9, s * 0.9, s * 0.9, o.rot, th + 0.3)); }
    else if (o.type === 'palma') { push('pt', mk(1, 0.8 + o.v * 0.5, 1)); push('frond', mk(1, 0.8 + o.v * 0.5, 1)); }
    else if (o.type === 'arbusto') push('bush', mk(s, s, s, o.rot, 0.3));
    else if (o.type === 'cafe') push('cafe', mk(s, s, s, o.rot, 0.55));
    else if (o.type === 'guadua') push('guadua', mk(1, 0.9 + o.v * 0.3, 1));
    else if (o.type === 'frailejon') { push('ft', mk(s, s * (0.8 + o.v * 0.8), s)); push('roseta', mk(s, s * (0.8 + o.v * 0.8), s)); }
    else if (o.type === 'roca') { const z = o.sz || (o.r / M) * 1.1; push('rock' + ((o.v * 5) | 0), mk(z, z, z, o.rot, -0.05)); }
  }
  // pasto
  for (let i = 0; i < 260; i++) {
    const xm = x0 + R() * CH, ym = y0 + R() * CH;
    if (xm >= 360 || ym >= 260) continue;
    const c = W.walk[(ym | 0) * 360 + (xm | 0)];
    if (c !== 0) continue;
    if (Math.hypot(xm - ZONES.pueblo.x, ym - ZONES.pueblo.y) < 20) continue;
    if (fbm2(xm / 12, ym / 12, 2, 4) < 0.42 && R() < 0.7) continue;
    const s = 0.5 + R() * 0.9;
    V.set(xm, W.height(xm * M, ym * M), ym); Q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), R() * 6.28); SC.set(s, s * (0.7 + R() * 0.6), s);
    push('grass', new THREE.Matrix4().compose(V.clone(), Q.clone(), SC.clone()));
    (lists.grassDry || (lists.grassDry = [])).push(Fire.dry && Fire.isDry(xm * M, ym * M));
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
    trunk: [geos.trunk, mats.trunk, true], canopy0: [geos.canopies[0], mats.canopy, false], canopy1: [geos.canopies[1], mats.canopy, false], canopy2: [geos.canopies[2], mats.canopy, false],
    pt: [geos.pt, mats.trunk, true], frond: [geos.frondG, mats.frond, false], bush: [geos.bush, mats.bush, false], cafe: [geos.cafe, mats.cafe, false],
    guadua: [geos.guadua, mats.guadua, true], ft: [geos.ft, mats.frailT, true], roseta: [geos.roseta, mats.frail, false], grass: [geos.grass, mats.grass, false],
  };
  for (let i = 0; i < 5; i++) defs['rock' + i] = [geos.rocks[i], mats.rock, true];
  for (const k in lists) {
    if (k === 'grassDry') continue;
    const [geo2, mat, cast] = defs[k];
    const im = new THREE.InstancedMesh(geo2, mat, lists[k].length);
    lists[k].forEach((m, i) => im.setMatrixAt(i, m));
    if (k.startsWith('rock')) {
      // rocas con tonos distintos (gris, musgo, tierra)
      lists[k].forEach((m, i) => { const r = R(); CO.setRGB(0.22 + r * 0.12, 0.23 + r * 0.1 + (R() < 0.4 ? 0.06 : 0), 0.21 + r * 0.08); im.setColorAt(i, CO); });
    }
    if (k === 'grassDry') continue;
    if (k === 'grass' && lists.grassDry) lists[k].forEach((m, i) => { if (lists.grassDry[i]) CO.setRGB(1.5, 1.15, 0.55); else CO.setRGB(1, 1, 1); im.setColorAt(i, CO); });
    if (k.startsWith('canopy')) lists[k].forEach((m, i) => { const r = 0.75 + R() * 0.5; CO.setRGB(0.36 * r, 0.55 * r, 0.32 * r); im.setColorAt(i, CO); });
    im.castShadow = cast; im.receiveShadow = true;
    im.computeBoundingSphere();
    // detalle (pasto, matas, rocas pequeñas) solo en los trozos cercanos
    if (DETAIL.has(k) || k.startsWith('rock')) detail.add(im); else g.add(im);
  }
  g.add(detail); g.userData.detail = detail;
  return g;
}

// ---------- pueblo, puente, fogón ----------
const houseMats = {};
function buildPueblo() {
  const g = new THREE.Group();
  const wall = new THREE.MeshStandardMaterial({ color: 0xcdbfa4, roughness: 0.95 });
  const wall2 = new THREE.MeshStandardMaterial({ color: 0x8a5a3a, roughness: 0.9 });
  const roof = new THREE.MeshStandardMaterial({ color: 0x7a3a22, roughness: 0.8 });
  const wood = new THREE.MeshStandardMaterial({ color: 0x3a2618, roughness: 0.9 });
  const winOff = new THREE.MeshStandardMaterial({ color: 0x0a0806, roughness: 0.6 });
  for (const o of W.objs) {
    const h = W.height(o.x, o.y), x = o.x / M, z = o.y / M;
    if (o.type === 'casa') {
      const c = new THREE.Group();
      const w = o.w, d = o.d, hh = 2.6;
      const body = new THREE.Mesh(new THREE.BoxGeometry(w, hh, d), wall); body.position.y = hh / 2; body.castShadow = body.receiveShadow = true;
      const base = new THREE.Mesh(new THREE.BoxGeometry(w + 0.05, 0.5, d + 0.05), wall2); base.position.y = 0.25;
      const rf = new THREE.Mesh(new THREE.ConeGeometry(Math.hypot(w, d) * 0.62, 1.5, 4), roof); rf.position.y = hh + 0.7; rf.rotation.y = Math.PI / 4; rf.scale.set(w / Math.max(w, d) * 1.05, 1, d / Math.max(w, d) * 1.05); rf.castShadow = true;
      const door = new THREE.Mesh(new THREE.BoxGeometry(0.9, 1.8, 0.06), wood); door.position.set(0, 0.9, d / 2 + 0.02);
      const winM = winOff.clone();
      const win = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.7, 0.06), winM); win.position.set(w * 0.28, 1.5, d / 2 + 0.02);
      const win2 = new THREE.Mesh(win.geometry, winM); win2.position.set(-w * 0.28, 1.5, d / 2 + 0.02);
      c.add(body, base, rf, door, win, win2);
      c.position.set(x, h, z);
      c.rotation.y = Math.atan2(ZONES.pueblo.x - x, ZONES.pueblo.y - z) + Math.PI + (o.rot || 0);
      c.rotation.y = Math.atan2(ZONES.pueblo.x - x, ZONES.pueblo.y - z);
      g.add(c);
      houseMats[o.id] = { mat: winM, obj: o, pos: new THREE.Vector3(x, h + 1.5, z), light: null };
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
      const fire = new THREE.PointLight(0xff8a3a, 30, 14, 1.4); fire.position.y = 0.6; c.add(fire);
      const fl = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture(), color: 0xffa040, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
      fl.scale.set(1.4, 1.8, 1); fl.position.y = 0.6; c.add(fl);
      c.position.set(x, h, z); g.add(c);
      env.fire = { light: fire, sprite: fl };
    } else if (o.type === 'puente') {
      const c = new THREE.Group();
      const n = 22;
      for (let i = 0; i < n; i++) { const p = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.08, 2.8), wood); p.position.set(-o.len / 2 + (i + 0.5) * (o.len / n), 0.5 + Math.sin((i / (n - 1)) * Math.PI) * 0.6, 0); p.rotation.x = (i % 2 ? 0.02 : -0.02); p.castShadow = p.receiveShadow = true; c.add(p); }
      for (const sz of [-1.4, 1.4]) { const rail = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, o.len, 5), wood); rail.rotation.z = Math.PI / 2; rail.position.set(0, 1.5, sz); c.add(rail); }
      c.position.set(x, W.height(o.x - 9 * M, o.y), z); g.add(c);
    }
  }
  root.add(g);
}
export function setHouseLit(id, lit) {
  const h = houseMats[id]; if (!h) return;
  h.mat.emissive = new THREE.Color(lit ? 0xffa850 : 0x000000); h.mat.emissiveIntensity = lit ? 1.6 : 0;
  if (lit && !h.light) { h.light = new THREE.PointLight(0xffa04a, 6, 9, 1.6); h.light.position.copy(h.pos).add(new THREE.Vector3(0, 0, 0)); root.add(h.light); }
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
    if (i) { const k = i * 2; idx.push(k - 2, k - 1, k, k - 1, k + 1, k); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx); g.computeVertexNormals();
  return g;
}
function densify(P, step = 2 * M) {
  const out = [];
  for (let i = 0; i < P.length - 1; i++) { const a = P[i], b = P[i + 1]; const n = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / step)); for (let k = 0; k < n; k++) { const t = k / n; out.push({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t }); } }
  out.push(P[P.length - 1]); return out;
}
function buildWater() {
  const wn = waterNormal();
  const mk = () => new THREE.MeshStandardMaterial({ color: 0x0c1f2a, roughness: 0.06, metalness: 0.15, normalMap: wn, normalScale: new THREE.Vector2(0.55, 0.55), transparent: true, opacity: 0.86 });
  const qm = mk(), rm = mk();
  const q = new THREE.Mesh(ribbon(densify(W.quebrada), (at) => (at < 120 ? 4 : at < 230 ? 5 : 8), 0.55), qm);
  const r = new THREE.Mesh(ribbon(densify(W.rio), () => 13, 0.9), rm);
  q.receiveShadow = r.receiveShadow = true;
  root.add(q, r);
  env.water = [qm, rm];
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
  R3.world = world;
  // obstáculos para la cámara (troncos, casas, rocas grandes)
  const tall = { arbol: 4, palma: 6, guadua: 7, casa: 3.4, iglesia: 9, roca: 1.4, frailejon: 1.4 };
  const near = [];
  R3.env = { blockers: [], trees: [], near(ax, az, bx, bz) {
    near.length = 0;
    W.near(((ax + bx) / 2) * M, ((az + bz) / 2) * M, (o) => { if (o.r) { const h = W.height(o.x, o.y); near.push({ x: o.x / M, z: o.y / M, r: o.r / M + 0.1, y0: h - 1, y1: h + (tall[o.type] || 2) }); } });
    return near;
  } };
}

// ---------- cielo de día y noche ----------
const SKY = {
  day: { bg: 0x6f8fae, fog: 0x8aa2b8, hemiS: 0xbfd8ff, hemiG: 0x4a4030, hemi: 1.4, sun: 2.6, sunC: 0xfff0d8, dens: 0.012 },
  dusk: { bg: 0x3a2a3a, fog: 0x4a3a48, hemiS: 0x8a7090, hemiG: 0x2a2018, hemi: 1.0, sun: 1.2, sunC: 0xff9a5a, dens: 0.018 },
  night: { bg: 0x05080e, fog: 0x070b13, hemiS: 0x2a3a60, hemiG: 0x0b0a08, hemi: 1.5, sun: 0.9, sunC: 0x8aa0ff, dens: 0.03 },
};
const CA = new THREE.Color(), CB = new THREE.Color();
const WATER_DAY = new THREE.Color(0x2f6a84), WATER_NIGHT = new THREE.Color(0x0c1f2a);
function lerpSky(a, b, t, k) { CA.set(a[k]); CB.set(b[k]); return CA.lerp(CB, t); }
export function updateWorld3d(dt) {
  if (!W) return;
  env.t += dt;
  const P = G.player;
  // trozos activos alrededor de la cámara
  const cx = Math.floor(G.cam.x / M / CH), cy = Math.floor(G.cam.y / M / CH);
  const need = new Set();
  for (let j = -2; j <= 2; j++) for (let i = -2; i <= 2; i++) {
    const x = cx + i, y = cy + j; if (x < 0 || y < 0 || x * CH >= 360 || y * CH >= 260) continue;
    const k = x + ',' + y; need.add(k);
  }
  let built = 0;
  for (const k of need) if (!chunks.has(k) && built < 2) { const [x, y] = k.split(',').map(Number); const c = buildChunk(x, y); root.add(c); chunks.set(k, c); built++; }
  for (const [k, c] of chunks) { const [x, y] = k.split(',').map(Number); c.userData.detail.visible = Math.abs(x - cx) <= 1 && Math.abs(y - cy) <= 1; }
  for (const [k, c] of chunks) if (!need.has(k)) { root.remove(c); c.traverse((o) => { if (o.isInstancedMesh) o.dispose(); if (o.geometry && o.geometry !== geos.grass && o.isMesh && !o.isInstancedMesh) o.geometry.dispose(); }); chunks.delete(k); }
  if (P) R3.uP.value.set(P.x / M, W.height(P.x, P.y), P.y / M);
  // cielo según la hora (G.clock: 0 amanecer, 0.57 anochecer)
  const c = G.clock ?? 0.8;
  let a, b, t;
  if (c < 0.05) { a = SKY.dusk; b = SKY.day; t = c / 0.05; }
  else if (c < 0.52) { a = SKY.day; b = SKY.day; t = 0; }
  else if (c < 0.6) { a = SKY.day; b = SKY.dusk; t = (c - 0.52) / 0.08; }
  else if (c < 0.66) { a = SKY.dusk; b = SKY.night; t = (c - 0.6) / 0.06; }
  else if (c < 0.95) { a = SKY.night; b = SKY.night; t = 0; }
  else { a = SKY.night; b = SKY.dusk; t = (c - 0.95) / 0.05; }
  R3.scene.background.copy(lerpSky(a, b, t, 'bg'));
  R3.scene.fog.color.copy(lerpSky(a, b, t, 'fog'));
  R3.scene.fog.density = (a.dens + (b.dens - a.dens) * t) * (0.8 + W.fogDen * 0.25);
  R3.hemi.color.copy(lerpSky(a, b, t, 'hemiS')); R3.hemi.groundColor.copy(lerpSky(a, b, t, 'hemiG'));
  R3.hemi.intensity = a.hemi + (b.hemi - a.hemi) * t;
  R3.moon.color.copy(lerpSky(a, b, t, 'sunC'));
  R3.moon.intensity = (a.sun + (b.sun - a.sun) * t) * (G.fullMoon && G.isNight ? 1.7 : 1) + W.darkBoost * 4;
  if (G.animasNight && G.isNight) R3.scene.fog.color.lerp(CB.set(0x0c2a30), 0.6);
  if (env.moonSp) {
    const cp = R3.camera.position, s = G.fullMoon ? 22 : 12;
    env.moonSp.position.set(cp.x - 40, cp.y + 45, cp.z - 60);
    env.moonSp.scale.set(s, s, 1);
    env.moonSp.material.opacity = G.isNight ? (G.fullMoon ? 1 : 0.55) : 0;
    env.moonSp.material.color.set(G.animasNight ? 0x9ff0ff : G.fullMoon ? 0xfff2d0 : 0xdfe6ff);
  }
  const ang = c * Math.PI * 2;
  R3.moon.position.set(G.cam.x / M - Math.cos(ang) * 20, 25, G.cam.y / M - 12);
  // luciérnagas (de noche)
  const night = G.isNight ? 1 : 0;
  const fp = env.flies.geometry.attributes.position;
  W.flies.forEach((f, i) => { fp.setXYZ(i, f.x / M, W.height(f.x, f.y) + 0.6 + Math.sin(f.ph * 1.7) * 0.5 + (i % 3) * 0.4, f.y / M); });
  fp.needsUpdate = true;
  env.flies.material.opacity = night * (0.6 + 0.4 * Math.sin(env.t * 3));
  for (const { f, sp } of env.fog) { sp.position.set(f.x / M, W.height(f.x, f.y) + 0.8 + (f.a - 0.5), f.y / M); sp.material.opacity = Math.min(0.3, 0.07 * f.a * W.fogDen * (0.5 + night * 0.5)); }
  const sh = env.rain.material.userData.sh;
  if (sh) { sh.uniforms.uT.value = env.t; sh.uniforms.uC.value.set(G.cam.x / M, W.height(G.cam.x, G.cam.y), G.cam.y / M); }
  env.rain.visible = W.rainAmt > 0.05; env.rain.material.opacity = Math.min(0.26, 0.06 + W.rainAmt * 0.12);
  for (const m of env.water) { m.normalMap.offset.y -= dt * 0.12; m.normalMap.offset.x += dt * 0.02; m.color.lerpColors(WATER_NIGHT, WATER_DAY, G.daylight ? 1 : 0); }
  if (env.fire) { const f = 0.85 + Math.sin(env.t * 11) * 0.08 + Math.sin(env.t * 7.3) * 0.07; env.fire.light.intensity = 30 * f; env.fire.sprite.scale.set(1.3 * f, 1.8 * f, 1); }
}
