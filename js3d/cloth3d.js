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

// ---------- ruana colgada en la pose de reposo ----------
// pose: función que deja el esqueleto en reposo (brazos abajo) antes de medir
export function ruana(B, mat, o = {}) {
  const body = B.body, skel = body.skeleton, n = body.geometry.attributes.position.count;
  const half = o.half ?? 0.6, len = o.len ?? 0.55, G = 30, hole = 0.125;
  B.model.updateMatrixWorld(true); skel.update();
  // superficie de apoyo (hombros, pecho, espalda y brazos) en pose de reposo
  const cell = 0.02, W = Math.ceil(1.8 / cell), H = Math.ceil(1.0 / cell), hm = new Float32Array(W * H).fill(-9);
  const v = new THREE.Vector3();
  const posed = new Float32Array(n * 3);
  const neck0 = B.bones.neck_01.getWorldPosition(new THREE.Vector3()); body.worldToLocal(neck0);
  const topY = neck0.y + 0.02; // nada por encima del cuello (la cabeza no sostiene la ruana)
  for (let i = 0; i < n; i++) {
    body.getVertexPosition(i, v); posed[i * 3] = v.x; posed[i * 3 + 1] = v.y; posed[i * 3 + 2] = v.z;
    if (v.y < 0.95 || v.y > topY) continue;
    const cx = Math.floor((v.x + 0.9) / cell), cz = Math.floor((v.z + 0.5) / cell);
    if (cx < 0 || cz < 0 || cx >= W || cz >= H) continue;
    if (v.y > hm[cz * W + cx]) hm[cz * W + cx] = v.y;
  }
  const sup = (x, z) => { const cx = Math.floor((x + 0.9) / cell), cz = Math.floor((z + 0.5) / cell); let m = -9; for (let j = -2; j <= 2; j++) for (let i = -2; i <= 2; i++) { const a = cx + i, b = cz + j; if (a >= 0 && b >= 0 && a < W && b < H) m = Math.max(m, hm[b * W + a]); } return m; };
  const neck = B.bones.neck_01.getWorldPosition(new THREE.Vector3()); body.worldToLocal(neck);
  const cz0 = neck.z;
  const pos = [], uv = [], hang = [], idx = [], keep = [];
  for (let j = 0; j <= G; j++) for (let i = 0; i <= G; i++) {
    const x = -half + (i / G) * half * 2, z = cz0 - half + (j / G) * half * 2;
    let h = sup(x, z), px = x, pz = z, py, hg = 0;
    if (h > 0.9) py = h + 0.03;
    else {
      // cuelga desde el borde del cuerpo, hacia abajo
      const dx = x, dz = z - cz0, L0 = Math.hypot(dx, dz) || 1; let t = 1, eh = -9;
      for (; t > 0; t -= 0.01) { eh = sup(dx * t, cz0 + dz * t); if (eh > 0.9) break; }
      const ex = dx * t, ez = cz0 + dz * t, L = L0 * (1 - t);
      px = ex + (dx / L0) * 0.035; pz = ez + (dz / L0) * 0.035; py = eh + 0.03 - L * 1.05; hg = Math.min(1, L / len);
    }
    pos.push(px, py, pz); uv.push(i / G * 2, j / G * 2); hang.push(hg);
    keep.push(Math.hypot(x, z - cz0) > hole);
  }
  for (let j = 0; j < G; j++) for (let i = 0; i < G; i++) {
    const a = j * (G + 1) + i, b = a + 1, c = a + G + 1, d = c + 1;
    if (keep[a] && keep[b] && keep[c] && keep[d]) idx.push(a, c, b, b, c, d);
  }
  // pesos: la parte de arriba sigue al pecho y los hombros, lo que cuelga sigue a la columna
  const bi = (nm) => Math.max(0, skel.bones.indexOf(B.bones[nm]));
  const s3 = bi('spine_03'), s2 = bi('spine_02'), s1 = bi('spine_01'), pv = bi('pelvis'), ua = [bi('upperarm_l'), bi('upperarm_r')];
  const si = [], sw = [], cnt = pos.length / 3;
  for (let k = 0; k < cnt; k++) {
    const x = pos[k * 3], y = pos[k * 3 + 1], hg = hang[k];
    const side = Math.min(1, Math.max(0, (Math.abs(x) - 0.14) / 0.16)) * (1 - hg) * 0.5;
    const arm = x > 0 ? ua[0] : ua[1];
    if (hg < 0.05) { si.push(s3, arm, s2, 0); sw.push(1 - side - 0.1, side, 0.1, 0); }
    else { const lo = Math.min(1, (1.2 - y) / 0.5); si.push(s3, s2, s1, pv); sw.push((1 - lo) * 0.6, (1 - lo) * 0.4, lo * 0.6, lo * 0.4); }
  }
  // pasar de la pose de reposo a la pose de enlace (invirtiendo el piel-hueso de cada vértice)
  const bm = body.bindMatrix, bmi = body.bindMatrixInverse, M = new THREE.Matrix4(), T = new THREE.Matrix4(), out = [];
  for (let k = 0; k < cnt; k++) {
    M.set(0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0);
    for (let c = 0; c < 4; c++) { const w = sw[k * 4 + c]; if (!w) continue; T.multiplyMatrices(skel.bones[si[k * 4 + c]].matrixWorld, skel.boneInverses[si[k * 4 + c]]); for (let e = 0; e < 16; e++) M.elements[e] += T.elements[e] * w; }
    T.multiplyMatrices(bmi, M).multiply(bm).invert();
    v.set(pos[k * 3], pos[k * 3 + 1], pos[k * 3 + 2]);
    // los vértices están en el espacio local del modelo; el cuerpo vive en el mismo espacio
    v.applyMatrix4(T); out.push(v.x, v.y, v.z);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(out, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setAttribute('hang', new THREE.Float32BufferAttribute(hang, 1));
  geo.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(si, 4)); geo.setAttribute('skinWeight', new THREE.Float32BufferAttribute(sw, 4));
  geo.setIndex(idx); geo.computeVertexNormals();
  // vaivén del borde: viento y movimiento (lo que cuelga se queda atrás al correr)
  const U = { uTime: R3.uTime || (R3.uTime = { value: 0 }), uSwing: { value: new THREE.Vector3() } };
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, U);
    sh.vertexShader = 'attribute float hang; uniform float uTime; uniform vec3 uSwing;' + String.fromCharCode(10) + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      float hh = hang * hang;
      transformed.x += sin(uTime * 2.3 + position.x * 9.0) * 0.012 * hh + uSwing.x * hh;
      transformed.z += cos(uTime * 1.9 + position.z * 7.0) * 0.012 * hh + uSwing.z * hh;
      transformed.y += uSwing.y * hh;`);
  };
  const m = new THREE.SkinnedMesh(geo, mat);
  m.bind(skel, bm); m.castShadow = true; m.receiveShadow = true; m.frustumCulled = false;
  body.parent.add(m); B.meshes.push(m);
  m.userData.swing = U.uSwing.value;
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
