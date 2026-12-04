// Ropa con volumen hecha por código: capas sacadas del mismo cuerpo (camisa, pantalón, alpargatas, pelo)
// y una ruana de verdad: un cuadrado de lana colgado sobre los hombros en la pose de reposo.
import * as THREE from 'three';
import { R3 } from './scene3d.js';

// ---------- texturas de tela ----------
const texCache = {};
export function clothTex(key, base, thread, stripes) {
  if (texCache[key]) return texCache[key];
  const S = 256, c = document.createElement('canvas'); c.width = c.height = S; const x = c.getContext('2d');
  x.fillStyle = base; x.fillRect(0, 0, S, S);
  // trama: hilos finos en dos direcciones y algo de ruido
  for (let i = 0; i < S; i += 2) { x.fillStyle = thread; x.globalAlpha = 0.12 + (i % 6 === 0 ? 0.08 : 0); x.fillRect(i, 0, 1, S); x.fillRect(0, i, S, 1); }
  x.globalAlpha = 1;
  for (let i = 0; i < 1800; i++) { x.fillStyle = Math.random() < 0.5 ? 'rgba(0,0,0,0.07)' : 'rgba(255,255,255,0.05)'; x.fillRect(Math.random() * S, Math.random() * S, 2, 1); }
  for (const [p, w, col] of stripes || []) { x.fillStyle = col; x.fillRect(0, p * S, S, w); }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  texCache[key] = t;
  return t;
}

// ---------- capa sobre el cuerpo ----------
// test(x,y,z) elige la zona en la pose de enlace; push(x,y,z) cuánto se infla (m); uvScale para la trama
export function shell(B, test, push, mat, uvScale = 3) {
  const body = B.body, g = body.geometry, P = g.attributes.position, N = g.attributes.normal, SI = g.attributes.skinIndex, SW = g.attributes.skinWeight, I = g.index.array;
  const map = new Map(), pos = [], nor = [], uv = [], si = [], sw = [], idx = [];
  const ok = new Uint8Array(P.count);
  for (let v = 0; v < P.count; v++) ok[v] = test(P.getX(v), P.getY(v), P.getZ(v)) ? 1 : 0;
  const take = (v) => {
    let k = map.get(v); if (k !== undefined) return k;
    const x = P.getX(v), y = P.getY(v), z = P.getZ(v), nx = N.getX(v), ny = N.getY(v), nz = N.getZ(v), d = push(x, y, z);
    k = pos.length / 3; map.set(v, k);
    pos.push(x + nx * d, y + ny * d, z + nz * d); nor.push(nx, ny, nz);
    uv.push((Math.atan2(x, z) / (Math.PI * 2) + 0.5) * uvScale * 2, y * uvScale);
    si.push(SI.getX(v), SI.getY(v), SI.getZ(v), SI.getW(v)); sw.push(SW.getX(v), SW.getY(v), SW.getZ(v), SW.getW(v));
    return k;
  };
  for (let t = 0; t < I.length; t += 3) { const a = I[t], b = I[t + 1], c = I[t + 2]; if (ok[a] && ok[b] && ok[c]) idx.push(take(a), take(b), take(c)); }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(si, 4)); geo.setAttribute('skinWeight', new THREE.Float32BufferAttribute(sw, 4));
  geo.setIndex(idx);
  const m = new THREE.SkinnedMesh(geo, mat);
  m.bind(body.skeleton, body.bindMatrix); m.castShadow = true; m.receiveShadow = true; m.frustumCulled = false;
  body.parent.add(m); B.meshes.push(m);
  return m;
}

// ---------- lana tejida para la ruana: trama uniforme y franjas limpias ----------
export function woolWeave(key, base, band, line, accent) {
  if (texCache[key]) return texCache[key];
  const S = 512, c = document.createElement('canvas'); c.width = c.height = S; const x = c.getContext('2d');
  x.fillStyle = base; x.fillRect(0, 0, S, S);
  // sarga: diagonales finas
  for (let i = -S; i < S; i += 4) { x.strokeStyle = 'rgba(0,0,0,0.10)'; x.lineWidth = 1.5; x.beginPath(); x.moveTo(i, 0); x.lineTo(i + S, S); x.stroke(); }
  for (let i = 0; i < 2500; i++) { x.fillStyle = Math.random() < 0.5 ? 'rgba(0,0,0,0.06)' : 'rgba(255,255,255,0.04)'; x.fillRect(Math.random() * S, Math.random() * S, 3, 1); }
  // franjas paralelas a dos bordes (y una delgada en el centro)
  const bandAt = (u0, w, col) => { x.fillStyle = col; x.fillRect(u0 * S, 0, w * S, S); };
  if (accent) {
    // ruana del campesino: grupos de franjas tejidas cerca de los bordes (oscura, crema, terracota) y una fina al centro
    for (const m of [1, -1]) {
      const at = (u, w, col) => bandAt(m > 0 ? u : 1 - u - w, w, col);
      at(0.05, 0.05, band); at(0.105, 0.012, line); at(0.122, 0.028, accent); at(0.155, 0.012, line); at(0.172, 0.018, band);
      at(0.24, 0.006, line);
    }
    bandAt(0.485, 0.03, band); bandAt(0.495, 0.01, line);
    // hilos de la trama encima de las franjas (que se vea lana, no pintura)
    for (let i = 0; i < S; i += 3) { x.fillStyle = 'rgba(0,0,0,0.07)'; x.fillRect(0, i, S, 1); }
    for (let i = 0; i < 4000; i++) { x.fillStyle = Math.random() < 0.5 ? 'rgba(0,0,0,0.08)' : 'rgba(255,240,210,0.05)'; x.fillRect(Math.random() * S, Math.random() * S, 1, 4); }
  } else { bandAt(0.07, 0.035, band); bandAt(0.115, 0.012, line); bandAt(0.873, 0.012, line); bandAt(0.895, 0.035, band); bandAt(0.495, 0.01, line); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  texCache[key] = t; return t;
}
function fringeTex() {
  if (texCache.fringe) return texCache.fringe;
  const c = document.createElement('canvas'); c.width = 128; c.height = 32; const x = c.getContext('2d');
  for (let i = 0; i < 128; i += 3) { const l = 20 + Math.random() * 12; x.fillStyle = '#fff'; x.fillRect(i, 0, 2, l); }
  const t = new THREE.CanvasTexture(c); t.wrapS = THREE.RepeatWrapping; texCache.fringe = t; return t;
}

// ---------- ruana: una sola pieza continua y lisa ----------
// En la pose de reposo: plana sobre los hombros, se redondea en el borde del cuerpo y cae derecha.
// Se mide el cuerpo para que no atraviese hombros ni brazos; luego se pasa a la pose de enlace.
export function ruana(B, mat, o = {}) {
  const body = B.body, skel = body.skeleton, n = body.geometry.attributes.position.count;
  const half = o.half ?? 0.84, r0 = 0.115, SEG = 72, ROW = 22, rho = 0.06, slope = 0.32;
  B.model.updateMatrixWorld(true); skel.update();
  const N = B.bones.neck_01.getWorldPosition(new THREE.Vector3()); body.worldToLocal(N);
  // medidas del torso y brazos en reposo
  let a = 0.2, bF = 0.12, bB = 0.12, top = N.y - 0.06;
  const v = new THREE.Vector3();
  for (let i = 0; i < n; i++) {
    body.getVertexPosition(i, v);
    if (v.y < N.y - 0.32 || v.y > N.y + 0.01) continue;
    const dx = v.x - N.x, dz = v.z - N.z;
    a = Math.max(a, Math.abs(dx)); if (dz > 0) bF = Math.max(bF, dz); else bB = Math.max(bB, -dz);
    if (Math.abs(dx) > 0.06 && Math.abs(dx) < 0.2) top = Math.max(top, v.y);
  }
  a += 0.025; bF += 0.045; bB += 0.045;
  const Y0 = Math.min(top, N.y) + 0.035;
  const pos = [], uv = [], hangA = [], si = [], sw = [], idx = [];
  const bi = (nm) => Math.max(0, skel.bones.indexOf(B.bones[nm]));
  const s3 = bi('spine_03'), s2 = bi('spine_02'), s1 = bi('spine_01'), pv = bi('pelvis'), ual = bi('upperarm_l'), uar = bi('upperarm_r');
  const hemRow = [];
  for (let j = 0; j <= SEG; j++) {
    const th = (j / SEG) * Math.PI * 2, c = Math.cos(th), sn = Math.sin(th);
    const bb = sn > 0 ? bF : bB, e = 1 / Math.sqrt((c * c) / (a * a) + (sn * sn) / (bb * bb));
    const R = half / Math.max(Math.abs(c), Math.abs(sn)), L = R - r0, h = Math.max(0.02, e - r0), Ye = Y0 - h * slope;
    for (let k = 0; k <= ROW; k++) {
      const s = L * (k / ROW) ** 1.15; let r, y;
      if (s < h) { r = r0 + s; y = Y0 - s * slope; }
      else { const u = s - h, cl = rho * Math.PI / 2; if (u < cl) { const ph = u / rho; r = e + rho * Math.sin(ph); y = Ye - rho * (1 - Math.cos(ph)); } else { r = e + rho - Math.min(0.045, (u - cl) * 0.09); y = Ye - rho - (u - cl); } }
      pos.push(N.x + c * r, y, N.z + sn * r);
      const d = r0 + s; uv.push((d * c) / (2 * half) + 0.5, (d * sn) / (2 * half) + 0.5);
      const hg = Math.max(0, Math.min(1, (s - h) / 0.6)); hangA.push(hg);
      // pesos: hombros siguen pecho y algo del brazo; lo que cuelga sigue la columna
      if (s < h + 0.03) { const side = Math.min(0.45, Math.max(0, (Math.abs(c) - 0.5) * 0.9)); si.push(s3, c > 0 ? ual : uar, s2, 0); sw.push(0.9 - side, side, 0.1, 0); }
      else {
        // los lados cuelgan del brazo: al levantarlo (atacar) la tela se levanta y el brazo sale
        const sideH = Math.max(0, Math.min(0.75, (Math.abs(c) - 0.55) * 2.2)), lo = Math.max(0, Math.min(1, (N.y - 0.2 - y) / 0.55)), rest = 1 - sideH;
        si.push(c > 0 ? ual : uar, s3, s2, lo > 0.5 ? s1 : s2); sw.push(sideH, rest * (1 - lo) * 0.6, rest * (1 - lo) * 0.4 + rest * lo * 0.5, rest * lo * 0.5);
      }
    }
    hemRow.push(j * (ROW + 1) + ROW);
  }
  for (let j = 0; j < SEG; j++) for (let k = 0; k < ROW; k++) { const A = j * (ROW + 1) + k, Bq = A + 1, C = A + ROW + 1, D = C + 1; idx.push(A, C, Bq, Bq, C, D); }
  // flecos: una tira corta colgando del borde de abajo
  const fpos = [], fuv = [], fsi = [], fsw = [], fidx = [], fh = [];
  hemRow.forEach((hv, j) => {
    for (const dy of [0, 0.07]) { fpos.push(pos[hv * 3], pos[hv * 3 + 1] - dy, pos[hv * 3 + 2]); fuv.push(j / SEG * 24, dy ? 1 : 0); for (let q = 0; q < 4; q++) { fsi.push(si[hv * 4 + q]); fsw.push(sw[hv * 4 + q]); } fh.push(1); }
  });
  for (let j = 0; j < SEG; j++) { const A = j * 2, Bq = A + 1, C = A + 2, D = A + 3; fidx.push(A, Bq, C, Bq, D, C); }
  // pasar de reposo a enlace (invirtiendo el piel-hueso de cada vértice)
  const toBind = (P, SI, SW) => {
    const bm = body.bindMatrix, bmi = body.bindMatrixInverse, M = new THREE.Matrix4(), T = new THREE.Matrix4(), out = [];
    for (let k = 0; k < P.length / 3; k++) {
      M.set(0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0);
      for (let c = 0; c < 4; c++) { const w = SW[k * 4 + c]; if (!w) continue; T.multiplyMatrices(skel.bones[SI[k * 4 + c]].matrixWorld, skel.boneInverses[SI[k * 4 + c]]); for (let q = 0; q < 16; q++) M.elements[q] += T.elements[q] * w; }
      T.multiplyMatrices(bmi, M).multiply(bm).invert();
      v.set(P[k * 3], P[k * 3 + 1], P[k * 3 + 2]).applyMatrix4(T); out.push(v.x, v.y, v.z);
    }
    return out;
  };
  // vaivén del borde: viento y movimiento
  const U = { uTime: R3.uTime || (R3.uTime = { value: 0 }), uSwing: { value: new THREE.Vector3() } };
  const swayMat = (m) => { m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, U);
    sh.vertexShader = 'attribute float hang; uniform float uTime; uniform vec3 uSwing;' + String.fromCharCode(10) + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      float hh = hang * hang;
      transformed.x += sin(uTime * 2.1 + position.y * 4.0) * 0.008 * hh + uSwing.x * hh;
      transformed.z += uSwing.z * hh + cos(uTime * 1.7 + position.x * 5.0) * 0.008 * hh;
      transformed.y += uSwing.y * hh;`);
  }; };
  const build = (P, UV, H, SI, SW, I, m) => {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(toBind(P, SI, SW), 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(UV, 2));
    geo.setAttribute('hang', new THREE.Float32BufferAttribute(H, 1));
    geo.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(SI, 4)); geo.setAttribute('skinWeight', new THREE.Float32BufferAttribute(SW, 4));
    geo.setIndex(I); geo.computeVertexNormals();
    swayMat(m);
    const mesh = new THREE.SkinnedMesh(geo, m);
    // sin recibir la sombra del sol: la tela doble cara se manchaba de negro
    mesh.bind(skel, body.bindMatrix); mesh.castShadow = true; mesh.receiveShadow = false; mesh.frustumCulled = false;
    body.parent.add(mesh); B.meshes.push(mesh);
    return mesh;
  };
  mat.side = THREE.DoubleSide;
  const m = build(pos, uv, hangA, si, sw, idx, mat);
  const fm = new THREE.MeshStandardMaterial({ color: mat.userData.fringe || 0x8a7050, alphaMap: fringeTex(), alphaTest: 0.5, side: THREE.DoubleSide, roughness: 1 });
  const fr = build(fpos, fuv, fh, fsi, fsw, fidx, fm);
  m.userData.swing = U.uSwing.value; m.userData.fringe = fr;
  return m;
}

// ---------- falda: un tubo de tela de la cintura al ruedo, pegado a la cadera y a las piernas ----------
export function skirt(B, mat, o = {}) {
  const body = B.body, skel = body.skeleton, P = body.geometry.attributes.position;
  const top = o.top ?? 1.0, hem = o.hem ?? 0.3, flare = o.flare ?? 0.12, arc = o.arc ?? 1, front = o.front ?? 0;
  // medir la cadera en la pose de enlace
  let rx = 0.12, zf = 0.1, zb = -0.1;
  for (let i = 0; i < P.count; i++) { const y = P.getY(i); if (Math.abs(y - top + 0.06) < 0.05) { rx = Math.max(rx, Math.abs(P.getX(i))); zf = Math.max(zf, P.getZ(i)); zb = Math.min(zb, P.getZ(i)); } }
  const cz = (zf + zb) / 2, rz = (zf - zb) / 2;
  const SEG = 28, ROW = 9, pos = [], uv = [], si = [], sw = [], idx = [];
  const bi = (n) => Math.max(0, skel.bones.indexOf(B.bones[n]));
  const pv = bi('pelvis'), tl = bi('thigh_l'), tr = bi('thigh_r');
  const a0 = -Math.PI / 2 - Math.PI * arc, a1 = -Math.PI / 2 + Math.PI * arc; // arco (1 = vuelta completa; menos = solo el frente)
  for (let r = 0; r <= ROW; r++) {
    const t = r / ROW, y = top - (top - hem) * t, k = 1 + t * flare / Math.max(rx, 0.1) * 1.6, pad = 0.025 + front;
    for (let sgm = 0; sgm <= SEG; sgm++) {
      const a = a0 + (a1 - a0) * (sgm / SEG), ca = Math.cos(a), sa = -Math.sin(a);
      const x = ca * (rx + pad) * k, z = cz + sa * (rz + pad) * k + (front ? 0.01 : 0);
      pos.push(x, y + Math.sin(sgm * 1.7 + r) * 0.006 * t, z); uv.push(sgm / SEG * 3, t * 2);
      const leg = x > 0 ? tl : tr, wl = Math.min(0.7, t * 0.9) * Math.min(1, Math.abs(x) / 0.06);
      si.push(pv, leg, 0, 0); sw.push(1 - wl, wl, 0, 0);
    }
  }
  for (let r = 0; r < ROW; r++) for (let sgm = 0; sgm < SEG; sgm++) { const a = r * (SEG + 1) + sgm, b = a + 1, c = a + SEG + 1, d = c + 1; idx.push(a, b, c, b, d, c); }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(si, 4)); geo.setAttribute('skinWeight', new THREE.Float32BufferAttribute(sw, 4));
  geo.setIndex(idx); geo.computeVertexNormals();
  mat.side = THREE.DoubleSide;
  const m = new THREE.SkinnedMesh(geo, mat);
  m.bind(skel, body.bindMatrix); m.castShadow = true; m.receiveShadow = true; m.frustumCulled = false;
  body.parent.add(m); B.meshes.push(m);
  return m;
}
