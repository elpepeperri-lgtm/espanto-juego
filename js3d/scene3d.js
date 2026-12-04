// Escena 3D: renderizador, cámara inclinada, luz de luna, niebla y escenario generado del mundo 2D
import * as THREE from 'three';
import { mergeGeometries } from '../lib/three/examples/jsm/utils/BufferGeometryUtils.js';
import { G } from '../js/state.js';
import { FX } from '../js/fx.js';
import { Fire } from '../js/fire.js';
import { groundTextures, barkTextures, leafTexture, softSprite, glowTexture, waterNormal, grassBlade, fbm } from './tex.js';

export const S = 1 / 40; // 1 px del juego 2D = 2,5 cm
// teléfono o tableta (o la app del iPhone): perfil liviano fijo desde el arranque (nada que recompile después)
const MOBILE = !!window.Capacitor || /iPhone|iPad|iPod|Android/i.test(navigator.userAgent) || (navigator.maxTouchPoints > 1 && /Macintosh/.test(navigator.userAgent)) || new URLSearchParams(location.search).has('movil');
export const R3 = { renderer: null, scene: null, camera: null, env: null, world: null, quality: 1, mobile: MOBILE, grass: 1, lanternShadow: !MOBILE, shadowEvery: 1, chunkR: MOBILE ? 2 : 3 };
const CAM_OFF = new THREE.Vector3(0, 8.0, 5.9);

export function initRenderer(canvas) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: !MOBILE, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.15;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.shadowMap.enabled = true;
  // PCF directo: three cambia PCFSoft por PCF al dibujar la primera sombra, y eso recompilaba todos los materiales
  renderer.shadowMap.type = THREE.PCFShadowMap;
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x05080e);
  scene.fog = new THREE.FogExp2(0x070b13, 0.034);
  const camera = new THREE.PerspectiveCamera(50, 16 / 9, 0.2, 260);
  const hemi = new THREE.HemisphereLight(0x2a3a60, 0x0b0a08, 1.5);
  scene.add(hemi); R3.hemi = hemi;
  const moon = new THREE.DirectionalLight(0x8aa0ff, 0.9);
  moon.position.set(-8, 14, -6);
  scene.add(moon); scene.add(moon.target);
  R3.moon = moon;
  // la sombra del sol queda siempre activa (prenderla o apagarla recompila todos los materiales); de noche
  // se pone en intensidad 0 y no se vuelve a dibujar
  moon.castShadow = true;
  const sc = moon.shadow.camera; sc.left = -22; sc.right = 22; sc.top = 22; sc.bottom = -22; sc.near = 1; sc.far = 90; sc.updateProjectionMatrix();
  moon.shadow.mapSize.set(1024, 1024); moon.shadow.bias = -0.0008; moon.shadow.normalBias = 0.04; moon.shadow.intensity = 0;
  moon.shadow.autoUpdate = false; moon.shadow.needsUpdate = true;
  Object.assign(R3, { renderer, scene, camera });
  return R3;
}

export function resize3d(w, h, dpr) {
  R3.renderer.setPixelRatio(dpr);
  R3.renderer.setSize(w, h, false);
  R3.camera.aspect = w / h;
  // en pantallas angostas se aleja un poco para no perder el campo de visión
  R3.baseFov = R3.camera.fov = R3.thirdPerson ? (w / h < 1.6 ? 60 : 52) : (w / h < 1.6 ? 46 : 40);
  R3.camera.updateProjectionMatrix();
}

export function updateCamera() {
  const c = R3.camera;
  const tx = G.cam.x * S + FX.sx * S * 1.6, tz = G.cam.y * S + FX.sy * S * 1.6;
  const z = R3.camZoom || 1;
  c.position.set(tx + CAM_OFF.x * z, CAM_OFF.y * z, tz + CAM_OFF.z * z);
  c.lookAt(tx, 0.6, tz);
  R3.moon.target.position.set(tx, 0, tz);
}

// ---------- escenario ----------
function rng(seed) { let a = seed | 0; return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

function canopyGeometry(R, radius) {
  const parts = [];
  const n = 5 + Math.floor(R() * 3);
  for (let i = 0; i < n; i++) {
    const g = new THREE.IcosahedronGeometry(radius * (0.45 + R() * 0.3), 2);
    const p = g.attributes.position;
    for (let k = 0; k < p.count; k++) {
      const x = p.getX(k), y = p.getY(k), z = p.getZ(k);
      const d = 0.8 + fbm(x * 2 + i * 3, z * 2 + y, 64, 3, 5) * 0.45;
      p.setXYZ(k, x * d, y * d * 0.7, z * d);
    }
    const a = R() * Math.PI * 2, r = radius * R() * 0.55;
    g.translate(Math.cos(a) * r, (R() - 0.3) * radius * 0.35, Math.sin(a) * r);
    parts.push(g);
  }
  const m = mergeGeometries(parts);
  m.computeVertexNormals();
  return m;
}
function rockGeometry(R, s) {
  const g = new THREE.IcosahedronGeometry(s, 2);
  const p = g.attributes.position;
  const sx = 0.8 + R() * 0.6, sz = 0.8 + R() * 0.6;
  for (let k = 0; k < p.count; k++) {
    const x = p.getX(k), y = p.getY(k), z = p.getZ(k);
    const d = 0.75 + fbm(x * 3 + 10, z * 3 + y * 2, 64, 3, 9) * 0.5;
    p.setXYZ(k, x * d * sx, Math.max(-s * 0.2, y * d * 0.6), z * d * sz);
  }
  g.computeVertexNormals();
  return g;
}

export function buildEnv(world) {
  if (R3.env) { R3.scene.remove(R3.env.group); R3.env.group.traverse((o) => { if (o.geometry) o.geometry.dispose(); }); }
  const R = rng(world.w * 7 + world.trees.length);
  const group = new THREE.Group();
  const env = { group, blockers: [], trees: [], flies: null, rain: null, fog: [], water: null, world, t: 0, lights: [] };
  const W = world.w * S, H = world.h * S;
  // suelo (más grande que la arena para que no se vea el vacío)
  const gt = groundTextures(world.theme);
  const gmat = new THREE.MeshStandardMaterial({ map: gt.map, normalMap: gt.normal, normalScale: new THREE.Vector2(0.35, 0.35), roughness: 0.96, metalness: 0 });
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(W + 40, H + 40), gmat);
  ground.rotation.x = -Math.PI / 2; ground.position.set(W / 2, 0, H / 2);
  gt.map.repeat.set((W + 40) / 5, (H + 40) / 5); gt.normal.repeat.copy(gt.map.repeat);
  ground.receiveShadow = true;
  group.add(ground);
  // quebrada / río
  if (world.river) {
    const P = world.river.pts, hw = world.river.hw * S;
    const pos = [], uv = [], idx = [];
    let acc = 0;
    for (let i = 0; i < P.length; i++) {
      const a = P[Math.max(0, i - 1)], b = P[Math.min(P.length - 1, i + 1)];
      let nx = -(b.y - a.y), nz = b.x - a.x; const l = Math.hypot(nx, nz) || 1; nx /= l; nz /= l;
      const cx = P[i].x * S, cz = P[i].y * S;
      if (i) acc += Math.hypot(P[i].x - P[i - 1].x, P[i].y - P[i - 1].y) * S;
      pos.push(cx + nx * hw, 0.04, cz + nz * hw, cx - nx * hw, 0.04, cz - nz * hw);
      uv.push(0, acc / 3, hw * 2 / 3, acc / 3);
      if (i) { const k = i * 2; idx.push(k - 2, k - 1, k, k - 1, k + 1, k); }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(idx); g.computeVertexNormals();
    const wn = waterNormal();
    const wmat = new THREE.MeshStandardMaterial({ color: 0x0b1b26, roughness: 0.08, metalness: 0.1, normalMap: wn, normalScale: new THREE.Vector2(0.6, 0.6), transparent: true, opacity: 0.88 });
    const water = new THREE.Mesh(g, wmat);
    water.receiveShadow = true;
    group.add(water);
    env.water = wmat;
    // orillas: piedras
    const rockMat = new THREE.MeshStandardMaterial({ color: 0x2c302e, roughness: 0.85 });
    for (let i = 0; i < 70; i++) {
      const k = Math.floor(R() * (P.length - 1)), t = R();
      const a = P[k], b = P[k + 1];
      let nx = -(b.y - a.y), nz = b.x - a.x; const l = Math.hypot(nx, nz) || 1; nx /= l; nz /= l;
      const side = R() < 0.5 ? 1 : -1, off = hw + (R() * 0.5 - 0.1);
      const x = (a.x + (b.x - a.x) * t) * S + nx * off * side, z = (a.y + (b.y - a.y) * t) * S + nz * off * side;
      const rk = new THREE.Mesh(rockGeometry(R, 0.12 + R() * 0.3), rockMat);
      rk.position.set(x, 0.02, z); rk.rotation.y = R() * 6;
      rk.castShadow = true; rk.receiveShadow = true;
      group.add(rk);
    }
  }
  // árboles
  const bark = barkTextures();
  const trunkMat = new THREE.MeshStandardMaterial({ map: bark.map, normalMap: bark.normal, roughness: 0.95 });
  const leafMap = leafTexture();
  const palette = { monte: 0x2a4a2a, rio: 0x2a463a, bosque: 0x2d5a2f, pueblo: 0x2b4b2d, cienaga: 0x284636 }[world.theme] || 0x2a4a2a;
  for (const t of world.trees) {
    const x = t.x * S, z = t.y * S, cr = t.cr * S;
    if (t.house) { group.add(houseMesh(R, t, x, z)); env.blockers.push({ x, z, r: cr * 0.75, y0: -1, y1: 3.6 }); continue; }
    const th = 2.6 + R() * 1.6;
    const tr = Math.max(0.18, (t.r || 14) * S * 0.75);
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(tr * 0.6, tr, th, 9), trunkMat);
    trunk.position.set(x, th / 2, z); trunk.rotation.y = R() * 6;
    trunk.castShadow = true; trunk.receiveShadow = true;
    group.add(trunk);
    const cmat = new THREE.MeshStandardMaterial({ map: leafMap, color: new THREE.Color(palette).multiplyScalar(0.8 + R() * 0.5), roughness: 0.9, transparent: true, opacity: 1 });
    const can = new THREE.Mesh(canopyGeometry(R, Math.max(1.2, cr * 0.85)), cmat);
    can.position.set(x, th + 0.6, z);
    group.add(can);
    const crr = Math.max(1.2, cr * 0.85);
    env.trees.push({ x: t.x, y: t.y, cr: t.cr, mat: cmat, mx: x, mz: z, cy0: th - 0.2, cy1: th + 0.6 + crr * 0.8, cR: crr * 1.1 });
    env.blockers.push({ x, z, r: tr + 0.12, y0: -1, y1: th + 0.3 });
  }
  // rocas sueltas con musgo
  const rockMat2 = new THREE.MeshStandardMaterial({ color: 0x343834, roughness: 0.9 });
  for (let i = 0; i < 26; i++) {
    const x = (90 + R() * (world.w - 180)) * S, z = (90 + R() * (world.h - 180)) * S;
    if (Math.hypot(x - W / 2, z - H / 2) < 4) continue;
    if (world.inWater(x / S, z / S, -10)) continue;
    const rk = new THREE.Mesh(rockGeometry(R, 0.2 + R() * 0.45), rockMat2);
    rk.position.set(x, 0, z); rk.rotation.y = R() * 6;
    rk.castShadow = true; rk.receiveShadow = true;
    group.add(rk);
  }
  // pasto y helechos instanciados
  const blade = grassBlade();
  const gmat2 = new THREE.MeshStandardMaterial({ map: blade, alphaTest: 0.5, side: THREE.DoubleSide, roughness: 1, color: 0x6f8a58 });
  // sin invertir la normal por la cara de atrás (si no, la mitad del pasto queda negro)
  gmat2.onBeforeCompile = (sh) => { sh.fragmentShader = sh.fragmentShader.replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nnormal = normalize(vNormal);'); };
  const q1 = new THREE.PlaneGeometry(0.7, 0.55); q1.translate(0, 0.27, 0);
  const q2 = q1.clone(); q2.rotateY(Math.PI / 2);
  const clump = mergeGeometries([q1, q2]);
  // normales hacia arriba: el pasto se ilumina como el suelo y no se ve negro a contraluz
  const nrm = clump.attributes.normal;
  for (let i = 0; i < nrm.count; i++) nrm.setXYZ(i, 0, 1, 0);
  // pasto seco (se quema): manchas amarillas extra
  const dryCells = [];
  if (Fire.dry && Fire.world === world) for (let k = 0; k < Fire.dry.length; k++) if (Fire.dry[k]) dryCells.push(k);
  const N = 1100 + Math.min(1400, dryCells.length * 2);
  const grass = new THREE.InstancedMesh(clump, gmat2, N);
  env.grass = grass; env.grassCells = new Map();
  const gcol = new THREE.Color(), cell = (x, y) => Fire.dry && Fire.world === world ? Fire.idx(x, y) : -1;
  const addCell = (k, i) => { if (k < 0) return; let a = env.grassCells.get(k); if (!a) env.grassCells.set(k, a = []); a.push(i); };
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), sc = new THREE.Vector3(), p3 = new THREE.Vector3();
  let n = 0;
  for (let i = 0; i < 2200 && n < 1100; i++) {
    const x = R() * world.w, y = R() * world.h;
    if (world.inWater(x, y, -6)) continue;
    const cl = fbm(x / 160, y / 160, 64, 2, 4);
    if (cl < 0.45 && R() < 0.7) continue;
    p3.set(x * S, 0, y * S); q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), R() * 6.28);
    const s = 0.5 + R() * 0.9; sc.set(s, s * (0.7 + R() * 0.6), s);
    m4.compose(p3, q, sc); grass.setMatrixAt(n, m4);
    const k = cell(x, y), dry = k >= 0 && Fire.dry[k];
    grass.setColorAt(n, dry ? gcol.setRGB(1.5, 1.15, 0.55) : gcol.setRGB(1, 1, 1));
    if (dry) addCell(k, n);
    n++;
  }
  for (const k of dryCells) {
    for (let r = 0; r < 2 && n < N; r++) {
      const c = Fire.cellXY(k), x = c.x + (R() - 0.5) * 40, y = c.y + (R() - 0.5) * 40;
      p3.set(x * S, 0, y * S); q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), R() * 6.28);
      const s = 0.6 + R() * 0.7; sc.set(s, s * (0.8 + R() * 0.5), s);
      m4.compose(p3, q, sc); grass.setMatrixAt(n, m4);
      grass.setColorAt(n, gcol.setRGB(1.45 + R() * 0.2, 1.1, 0.5)); addCell(k, n); n++;
    }
  }
  grass.count = n;
  grass.receiveShadow = true;
  group.add(grass);
  // luciérnagas
  const fg = new THREE.BufferGeometry();
  fg.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(world.flies.length * 3), 3));
  const fmat = new THREE.PointsMaterial({ size: 0.22, map: glowTexture(), color: 0xc8ff7a, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, sizeAttenuation: true });
  env.flies = new THREE.Points(fg, fmat);
  env.flies.frustumCulled = false;
  group.add(env.flies);
  // niebla baja (billboards)
  const soft = softSprite();
  for (const f of world.fog) {
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: soft, color: 0xb8c6dc, transparent: true, depthWrite: false, opacity: 0.1, fog: true }));
    sp.scale.set(f.r * S * 2.6, f.r * S * 1.3, 1);
    group.add(sp);
    env.fog.push({ f, sp });
  }
  // lluvia
  const RN = 1400, rp = new Float32Array(RN * 6);
  for (let i = 0; i < RN; i++) { const x = (Math.random() - 0.5) * 30, y = Math.random() * 7, z = (Math.random() - 0.5) * 26; rp.set([x, y, z, x + 0.03, y - 0.28, z + 0.01], i * 6); }
  const rg = new THREE.BufferGeometry(); rg.setAttribute('position', new THREE.BufferAttribute(rp, 3));
  const rmat = new THREE.LineBasicMaterial({ color: 0x9fb4d8, transparent: true, opacity: 0.28, depthWrite: false });
  rmat.onBeforeCompile = (sh) => {
    sh.uniforms.uT = { value: 0 }; sh.uniforms.uC = { value: new THREE.Vector3() };
    rmat.userData.sh = sh;
    sh.vertexShader = 'uniform float uT; uniform vec3 uC;\n' + sh.vertexShader.replace('#include <begin_vertex>', `
      vec3 transformed = position;
      transformed.y = mod(position.y - uT * 11.0, 7.0);
      transformed.x = uC.x + mod(position.x - uC.x + 15.0, 30.0) - 15.0 + (transformed.y - position.y) * -0.02;
      transformed.z = uC.z + mod(position.z - uC.z + 13.0, 26.0) - 13.0;`);
  };
  env.rain = new THREE.LineSegments(rg, rmat);
  env.rain.frustumCulled = false;
  group.add(env.rain);
  // hongos luminosos y velas
  const glow = glowTexture();
  for (const m of world.mush) {
    const col = m.c === 'warm' ? 0xffb060 : m.c === 'cyan' ? 0x60e0ff : 0x70ff90;
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: glow, color: col, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
    sp.position.set(m.x * S, m.candle ? 0.25 : 0.12, m.y * S); sp.scale.set(m.candle ? 0.7 : 0.9, m.candle ? 0.7 : 0.9, 1);
    group.add(sp);
  }
  R3.scene.add(group);
  R3.env = env; R3.world = world;
  return env;
}

function houseMesh(R, t, x, z) {
  const g = new THREE.Group();
  const w = t.cr * S * 1.4, d = t.cr * S * 1.05, h = 2.2;
  const wall = new THREE.MeshStandardMaterial({ color: 0x6b5a48, roughness: 0.95 });
  const roof = new THREE.MeshStandardMaterial({ color: 0x5a2c1c, roughness: 0.8 });
  const box = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), wall); box.position.y = h / 2; box.castShadow = box.receiveShadow = true; g.add(box);
  const rf = new THREE.Mesh(new THREE.ConeGeometry(Math.max(w, d) * 0.8, 1.3, 4), roof); rf.position.y = h + 0.6; rf.rotation.y = Math.PI / 4; rf.scale.set(w / Math.max(w, d), 1, d / Math.max(w, d)); rf.castShadow = true; g.add(rf);
  g.position.set(x, 0, z); g.rotation.y = (R() - 0.5) * 0.5;
  return g;
}

export function updateEnv(dt) {
  const env = R3.env; if (!env) return;
  env.t += dt;
  const W = env.world, P = G.player;
  // copas que se aclaran si el jugador queda debajo
  const cam = R3.camera.position;
  for (const t of env.trees) {
    let target = 1;
    if (P && R3.thirdPerson) {
      // copa entre la cámara y el jugador (o la cámara metida en ella): se vuelve transparente
      const px = P.x * S, pz = P.y * S;
      const dx = px - cam.x, dz = pz - cam.z, L2 = dx * dx + dz * dz || 1e-6;
      const u = Math.max(0, Math.min(1, ((t.mx - cam.x) * dx + (t.mz - cam.z) * dz) / L2));
      const qx = cam.x + dx * u, qz = cam.z + dz * u, qy = cam.y + (1.4 - cam.y) * u;
      if (Math.hypot(t.mx - qx, t.mz - qz) < t.cR && qy > t.cy0 - 0.5 && qy < t.cy1) target = 0.15;
    } else if (P) {
      const dx = Math.abs(P.x - t.x), dy = t.y - P.y;
      // debajo del jugador o entre la cámara y el jugador (la cámara mira desde el sur)
      if (dx < t.cr * 1.15 && dy > -t.cr * 0.9 && dy < 230) target = 0.18;
      const B = G.boss;
      if (B && !B.dead && Math.abs(B.x - t.x) < t.cr * 1.1 && t.y - B.y > -t.cr * 0.8 && t.y - B.y < 200) target = Math.min(target, 0.3);
    }
    t.mat.opacity += (target - t.mat.opacity) * Math.min(1, dt * 8);
    t.mat.depthWrite = t.mat.opacity > 0.95;
  }
  // luciérnagas
  const fp = env.flies.geometry.attributes.position;
  W.flies.forEach((f, i) => { fp.setXYZ(i, f.x * S, 0.6 + Math.sin(f.ph * 1.7) * 0.5 + (i % 3) * 0.4, f.y * S); });
  fp.needsUpdate = true;
  env.flies.material.opacity = 0.6 + 0.4 * Math.sin(env.t * 3);
  // niebla
  for (const { f, sp } of env.fog) {
    sp.position.set(f.x * S, 0.7 + (f.a - 0.5), f.y * S);
    sp.material.opacity = Math.min(0.32, 0.09 * f.a * W.fogDen);
  }
  R3.scene.fog.density = 0.026 + W.fogDen * 0.008;
  // lluvia
  const sh = env.rain.material.userData.sh;
  if (sh) { sh.uniforms.uT.value = env.t; sh.uniforms.uC.value.set(G.cam.x * S, 0, G.cam.y * S); }
  env.rain.visible = W.rainAmt > 0.05;
  env.rain.material.opacity = Math.min(0.26, 0.08 + W.rainAmt * 0.12);
  if (env.water) { const n = env.water.normalMap; n.offset.y -= dt * 0.12; n.offset.x += dt * 0.02; }
  // relámpagos (el juego 2D los marca con darkBoost)
  R3.moon.intensity = 0.9 + W.darkBoost * 4;
}
