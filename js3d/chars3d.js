// Personajes 3D con los cuerpos CC0 de Quaternius (Universal Base Characters) y la Universal Animation Library.
// Ropa pintada sobre el cuerpo, ruana con esqueleto, sombrero, machete y farol. Todo reutiliza 2 cuerpos.
import * as THREE from 'three';
import { shell, ruana, clothTex, skirt, woolWeave } from './cloth3d.js';
import { GLTFLoader } from '../lib/three/examples/jsm/loaders/GLTFLoader.js';
import { clone as skClone } from '../lib/three/examples/jsm/utils/SkeletonUtils.js';
import { G } from '../js/state.js';
import { S, R3 } from './scene3d.js';
import { woolTexture, hatTexture, glowTexture } from './tex.js';
import { VLight } from './lights3d.js';

const A = {}; const clips = {};
export async function loadCharAssets() {
  const L = new GLTFLoader();
  const names = ['anims', 'hombre', 'mujer', 'pelo_largo', 'barba', 'cejas'];
  const res = await Promise.all(names.map((n) => L.loadAsync('assets/' + n + '.glb')));
  names.forEach((n, i) => (A[n] = res[i]));
  for (const c of A.anims.animations) clips[c.name] = c;
}
const v3 = new THREE.Vector3(), v4 = new THREE.Vector3();
const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const groundH = (x, y) => (R3.world && R3.world.height ? R3.world.height(x, y) : 0);

// ---------- material: textura del cuerpo + ropa pintada por zonas (pose de enlace) ----------
const NOISE = `
float h3(vec3 p){p=fract(p*0.3183099+0.1);p*=17.0;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float n3(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.0-2.0*f);
return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),
mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z);}`;
// luz de borde compartida (la cambia la hora del día): separa a los personajes del fondo
export const RIM = { value: new THREE.Vector4(0.5, 0.6, 0.9, 0.35) };
// relleno suave (que la cara a contraluz no quede negra) y tope de brillo (que el farol o la fogata no quemen la ropa)
export const FILL = { value: new THREE.Vector4(0.6, 0.7, 0.9, 0.1) };
export const CAP = { value: new THREE.Vector2(0.55, 0.5) };
const LOOK = 'outgoingLight += diffuseColor.rgb * FILLu.rgb * FILLu.a;' + String.fromCharCode(10) +
  '{ float l = dot(outgoingLight, vec3(0.2126, 0.7152, 0.0722)); if (l > CAPu.x) { float e = l - CAPu.x; float l2 = CAPu.x + e / (1.0 + e / CAPu.y); outgoingLight = mix(vec3(l2), outgoingLight * (l2 / l), 0.8); } }' + String.fromCharCode(10) + '#include <opaque_fragment>';
function addLook(sh) {
  sh.uniforms.FILLu = FILL; sh.uniforms.CAPu = CAP;
  sh.fragmentShader = 'uniform vec4 FILLu; uniform vec2 CAPu;' + String.fromCharCode(10) + sh.fragmentShader.replace('#include <opaque_fragment>', LOOK);
}
// agrega la misma luz de borde a ropa, ruana y sombrero (antes solo la tenía la piel)
export function rimify(m) {
  if (!m || m.userData.rim || !m.isMeshStandardMaterial) return m;
  m.userData.rim = true;
  const prev = m.onBeforeCompile, pk = m.customProgramCacheKey;
  m.onBeforeCompile = (sh, r) => {
    if (prev) prev(sh, r);
    sh.uniforms.uRim = RIM; addLook(sh);
    sh.fragmentShader = 'uniform vec4 uRim;' + String.fromCharCode(10) + sh.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>' + String.fromCharCode(10) + '{ float rim = pow(1.0 - clamp(dot(normal, normalize(vViewPosition)), 0.0, 1.0), 4.0); totalEmissiveRadiance += uRim.rgb * rim * uRim.a * diffuseColor.a; }');
  };
  m.customProgramCacheKey = () => (pk ? pk.call(m) : '') + 'rim';
  m.needsUpdate = true;
  return m;
}
function clothedMaterial(src, pal) {
  const m = src.clone();
  m.roughness = 0.78; m.metalness = 0;
  if (pal.ghost) { m.transparent = true; m.opacity = 0.42; m.depthWrite = false; m.emissive = new THREE.Color(pal.ghost); m.emissiveIntensity = 0.9; m.color = new THREE.Color(0xbfe6ff); }
  const U = {
    uShirt: { value: new THREE.Color(pal.shirt ?? 0xcfc6b0) }, uPants: { value: new THREE.Color(pal.pants ?? 0x4a3e2e) },
    uBelt: { value: new THREE.Color(pal.belt ?? 0x22170e) }, uShoes: { value: new THREE.Color(pal.shoes ?? 0x1a130d) },
    uSleeve: { value: pal.sleeve ?? 0.5 }, uMode: { value: pal.mode ?? 0 }, uTint: { value: new THREE.Color(pal.tint ?? 0xffffff) },
    uFlash: { value: 0 }, uTintN: { value: pal.tint != null ? 1 : 0 }, uY: { value: pal.Y || [0.1, 0.93, 0.99, 1.47] },
  };
  m.userData.U = U;
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, U); sh.uniforms.uRim = RIM; addLook(sh);
    sh.vertexShader = 'varying vec3 vBind;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvBind = position;');
    sh.fragmentShader = 'varying vec3 vBind;\nuniform vec4 uRim;\nuniform vec3 uShirt,uPants,uBelt,uShoes,uTint; uniform float uSleeve,uMode,uFlash,uTintN; uniform float uY[4];\n' + NOISE + '\n' +
      sh.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
        vec3 bp = vBind; float ax = abs(bp.x);
        float n = n3(bp*26.0)*0.6 + n3(bp*80.0)*0.4;
        // la textura ya trae color de piel: se usa solo su luz y sombra para no duplicar el tono (caras rojas)
        if (uTintN > 0.5) { float Lt = dot(diffuseColor.rgb, vec3(0.2126, 0.7152, 0.0722)); diffuseColor.rgb = uTint * clamp(Lt / 0.2, 0.0, 1.5); }
        else diffuseColor.rgb *= uTint;
        if (uMode > 0.5 && uMode < 1.5) {
          // camisa, correa, pantalón, alpargatas
          vec3 cc = vec3(0.0); float k = 0.0;
          if (bp.y < uY[3] && ax < uSleeve) {
            if (bp.y > uY[2]) { cc = uShirt; k = 1.0; }
            else if (bp.y > uY[1]) { cc = uBelt; k = 1.0; }
            else if (bp.y > uY[0]) { cc = uPants * (0.92 + 0.16*step(0.5, fract(bp.y*16.0 + n*0.4))); k = 1.0; }
            else { cc = uShoes; k = 1.0; }
          }
          diffuseColor.rgb = mix(diffuseColor.rgb, cc * (0.78 + n*0.44), k);
        } else if (uMode > 1.5 && uMode < 2.5) {
          // vestido o falda raída hasta la rodilla (hem irregular)
          float hem = uY[0] + (n3(bp*9.0)-0.5)*0.2;
          float k = (bp.y < uY[3] && bp.y > hem && ax < uSleeve) ? 1.0 : 0.0;
          float holes = step(0.78, n3(bp*14.0));
          diffuseColor.rgb = mix(diffuseColor.rgb, uShirt * (0.6 + n*0.8), k * (1.0 - holes*0.8));
        } else if (uMode > 2.5) {
          // capa oscura de pies a cabeza (espanto)
          diffuseColor.rgb = mix(diffuseColor.rgb, uShirt * (0.5 + n*0.6), bp.y < uY[3] ? 1.0 : 0.6);
        }
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(1.0), uFlash);`)
        .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += vec3(uFlash*0.6);\n{ float rim = pow(1.0 - clamp(dot(normal, normalize(vViewPosition)), 0.0, 1.0), 5.0); totalEmissiveRadiance += uRim.rgb * rim * uRim.a; }');
  };
  return m;
}

// ---------- cuerpo base con pelo/barba enlazados al mismo esqueleto ----------
function makeBody(kind, extras = []) {
  const model = skClone(A[kind].scene);
  const bones = {}, meshes = [];
  model.traverse((o) => { if (o.isBone) bones[o.name] = o; if (o.isSkinnedMesh) { meshes.push(o); o.castShadow = true; o.receiveShadow = true; o.frustumCulled = false; } });
  const body = meshes.reduce((a, b) => (b.geometry.attributes.position.count > a.geometry.attributes.position.count ? b : a));
  for (const ex of extras) {
    const e = skClone(A[ex].scene);
    e.traverse((o) => {
      if (!o.isSkinnedMesh) return;
      const bs = o.skeleton.bones.map((b) => bones[b.name] || b);
      const sk = new THREE.Skeleton(bs, o.skeleton.boneInverses);
      const mesh = new THREE.SkinnedMesh(o.geometry, o.material);
      mesh.bind(sk, o.bindMatrix);
      mesh.castShadow = true; mesh.frustumCulled = false; mesh.userData.part = ex;
      body.parent.add(mesh); meshes.push(mesh);
    });
  }
  // medidas del cuerpo en pose de enlace (para ajustar ropa)
  const p = body.geometry.attributes.position;
  let minY = 1e9, maxY = -1e9, zf = -1e9, zb = 1e9, xw = 0;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    minY = Math.min(minY, y); maxY = Math.max(maxY, y);
    if (y > 1.15 && y < 1.4 && Math.abs(x) < 0.25) { zf = Math.max(zf, z); zb = Math.min(zb, z); xw = Math.max(xw, Math.abs(x)); }
  }
  return { model, bones, meshes, body, dims: { minY, maxY, zf, zb, xw } };
}

// ---------- ruana ----------
function ruanaMesh(B, tex) {
  const body = B.body, skel = body.skeleton, bones = B.bones, D = B.dims;
  const bi = (n) => Math.max(0, skel.bones.indexOf(bones[n]));
  const chest = bi('spine_03'), hips = bi('spine_01'), armL = bi('upperarm_l'), armR = bi('upperarm_r');
  // altura de hombros en el espacio de la malla
  B.model.updateMatrixWorld(true);
  const inv = new THREE.Matrix4().copy(body.matrixWorld).invert();
  const sh = bones['upperarm_l'].getWorldPosition(new THREE.Vector3()).applyMatrix4(inv);
  const top = sh.y + 0.06, bot = top - 0.82, zF = D.zf + 0.035, zB = D.zb - 0.035, armSide = Math.sign(sh.x) || 1;
  const pos = [], uv = [], si = [], sw = [], ind = [];
  const wt = (x, y) => {
    const arm = smooth(0.18, 0.52, Math.abs(x)) * 0.92 * smooth(top - 0.36, top - 0.04, y);
    const rest = 1 - arm, low = smooth(top - 0.28, top - 0.72, y);
    si.push(chest, hips, (x * armSide > 0) ? armL : armR, 0); sw.push(rest * (1 - low), rest * low, arm, 0);
  };
  const panel = (zs, zv) => {
    const nx = 18, ny = 12, b0 = pos.length / 3;
    for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) {
      const u = i / nx, v = j / ny, y = top - (top - bot) * v;
      const hw = D.xw + 0.1 + 0.26 * smooth(top - 0.34, top - 0.04, y);
      const x = (u * 2 - 1) * hw;
      const bulge = 0.04 * (1 - (x / hw) ** 2), fold = Math.sin(u * 38 + zs) * 0.006 * v;
      pos.push(x, y, zv + zs * (bulge + v * 0.05 + fold)); uv.push(u, zs > 0 ? 1 - v : v); wt(x, y);
    }
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const a = b0 + j * (nx + 1) + i, b = a + 1, c = a + nx + 1, d = c + 1; if (zs > 0) ind.push(a, c, b, b, c, d); else ind.push(a, b, c, b, d, c); }
  };
  panel(1, zF); panel(-1, zB);
  const nx = 18, nz = 6, b0 = pos.length / 3, hwT = D.xw + 0.36;
  for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) { const x = -hwT + 2 * hwT * (i / nx), z = zB + (zF - zB) * (j / nz); pos.push(x, top + 0.03 * (1 - Math.abs(x) / hwT), z); uv.push(i / nx, j / nz * 0.2); wt(x, top); }
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    const x = -hwT + 2 * hwT * ((i + 0.5) / nx), z = zB + (zF - zB) * ((j + 0.5) / nz);
    if (Math.abs(x) < 0.12 && Math.abs(z - (zF + zB) / 2) < 0.1) continue;
    const a = b0 + j * (nx + 1) + i, b = a + 1, c = a + nx + 1, d = c + 1; ind.push(a, c, b, b, c, d);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(si, 4)); g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(sw, 4));
  g.setIndex(ind); g.computeVertexNormals();
  const mesh = new THREE.SkinnedMesh(g, new THREE.MeshStandardMaterial({ map: tex, roughness: 1, side: THREE.DoubleSide }));
  mesh.position.copy(body.position); mesh.quaternion.copy(body.quaternion); mesh.scale.copy(body.scale);
  mesh.bind(skel, body.bindMatrix);
  mesh.castShadow = true; mesh.receiveShadow = true; mesh.frustumCulled = false;
  body.parent.add(mesh);
  return mesh;
}
// pegar un objeto a un hueso, con posición/rotación dadas en espacio del modelo (pose de enlace)
function attachAt(model, bone, obj, p, r = [0, 0, 0]) {
  model.updateMatrixWorld(true);
  const want = new THREE.Matrix4().compose(new THREE.Vector3(...p), new THREE.Quaternion().setFromEuler(new THREE.Euler(...r)), new THREE.Vector3(1, 1, 1));
  const modelInv = new THREE.Matrix4().copy(model.matrixWorld).invert();
  const boneInModel = new THREE.Matrix4().multiplyMatrices(modelInv, bone.matrixWorld);
  new THREE.Matrix4().copy(boneInModel).invert().multiply(want).decompose(obj.position, obj.quaternion, obj.scale);
  bone.add(obj);
}
const bonePosM = (B, n) => { B.model.updateMatrixWorld(true); const inv = new THREE.Matrix4().copy(B.model.matrixWorld).invert(); return B.bones[n].getWorldPosition(new THREE.Vector3()).applyMatrix4(inv); };

function sombrero(kind = 'vueltiao') {
  const pts = (kind === 'vueltiao'
    ? [[0.3, 0.0], [0.295, 0.012], [0.25, 0.018], [0.13, 0.03], [0.118, 0.06], [0.112, 0.125], [0.08, 0.14], [0.0, 0.142]]
    : [[0.24, 0.0], [0.235, 0.012], [0.2, 0.02], [0.115, 0.03], [0.11, 0.1], [0.09, 0.13], [0.0, 0.13]]).map(([r, y]) => new THREE.Vector2(r, y));
  const m = kind === 'vueltiao' ? new THREE.MeshStandardMaterial({ map: hatTexture(), roughness: 0.85, side: THREE.DoubleSide }) : new THREE.MeshStandardMaterial({ color: kind === 'negro' ? 0x0a0908 : 0xe8e0c8, roughness: 0.8, side: THREE.DoubleSide });
  const mesh = new THREE.Mesh(new THREE.LatheGeometry(pts, 28), m); mesh.castShadow = true;
  if (kind === 'negro') mesh.scale.set(1.6, 1.2, 1.6);
  return mesh;
}
function machete() {
  const grp = new THREE.Group();
  const steel = new THREE.MeshStandardMaterial({ color: 0xb8bec4, metalness: 0.85, roughness: 0.32 });
  const wood = new THREE.MeshStandardMaterial({ color: 0x3a2414, roughness: 0.8 });
  const shp = new THREE.Shape();
  shp.moveTo(0, -0.018); shp.lineTo(0.42, -0.026); shp.quadraticCurveTo(0.53, -0.024, 0.52, 0.012); shp.quadraticCurveTo(0.46, 0.034, 0.36, 0.03); shp.lineTo(0, 0.018);
  const blade = new THREE.Mesh(new THREE.ExtrudeGeometry(shp, { depth: 0.004, bevelEnabled: false }), steel); blade.position.set(0.05, 0, -0.002);
  const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.018, 0.13, 8), wood); handle.rotation.z = Math.PI / 2; handle.position.x = -0.01;
  grp.add(blade, handle); grp.userData.steel = steel;
  return grp;
}
function farol() {
  const grp = new THREE.Group();
  const metal = new THREE.MeshStandardMaterial({ color: 0x2b2620, metalness: 0.6, roughness: 0.5 });
  const glass = new THREE.MeshStandardMaterial({ color: 0xffd08a, emissive: 0xffa040, emissiveIntensity: 2.2, transparent: true, opacity: 0.9 });
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.055, 0.12, 8), glass);
  const top = new THREE.Mesh(new THREE.ConeGeometry(0.065, 0.05, 8), metal); top.position.y = 0.085;
  const bot = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.015, 8), metal); bot.position.y = -0.066;
  grp.add(body, top, bot);
  const light = new THREE.PointLight(0xffc48a, 15, 16, 1.0);
  light.castShadow = R3.lanternShadow === true; light.shadow.mapSize.set(512, 512); light.shadow.bias = -0.006; light.shadow.normalBias = 0.02; light.shadow.camera.near = 0.12; light.shadow.camera.far = 9;
  grp.add(light);
  const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture(), color: 0xffb060, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0.6 }));
  halo.scale.set(0.7, 0.7, 1); grp.add(halo);
  grp.userData = { light, glass, halo };
  return grp;
}
function glowEyes(B, color, scale = 0.14) {
  const head = bonePosM(B, 'Head');
  const out = [];
  for (const sx of [-1, 1]) {
    const g = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture(), color, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0.95 }));
    g.scale.set(scale, scale, 1);
    const holder = new THREE.Object3D(); holder.add(g);
    attachAt(B.model, B.bones.Head, holder, [head.x + sx * 0.035, head.y + 0.08, head.z + 0.1]);
    out.push(g);
  }
  return out;
}

// ---------- pelo extra con física (Patasola) ----------
class Hair {
  constructor(head, count = 16, segs = 9, len = 0.1, color = 0x16181d) {
    this.head = head; this.segs = segs; this.strands = [];
    for (let i = 0; i < count; i++) {
      const a = Math.PI * 0.15 + (i / (count - 1)) * Math.PI * 1.7;
      this.strands.push({ off: new THREE.Vector3(Math.cos(a + Math.PI / 2) * 0.1, 0.09 + Math.random() * 0.05, Math.sin(a + Math.PI / 2) * -0.1), pts: Array.from({ length: segs }, () => ({ p: new THREE.Vector3(), o: new THREE.Vector3() })), l: len * (0.85 + Math.random() * 0.4), init: false });
    }
    const n = count * segs * 2;
    this.geo = new THREE.BufferGeometry(); this.geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
    const idx = []; for (let s = 0; s < count; s++) for (let k = 0; k < segs - 1; k++) { const a = (s * segs + k) * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    this.geo.setIndex(idx);
    this.mat = new THREE.MeshStandardMaterial({ color, roughness: 0.38, metalness: 0.1, side: THREE.DoubleSide, transparent: true });
    this.mesh = new THREE.Mesh(this.geo, this.mat); this.mesh.frustumCulled = false;
    R3.scene.add(this.mesh);
  }
  update(dt, wind = 0) {
    const cam = R3.camera.position, hp = new THREE.Vector3().setFromMatrixPosition(this.head.matrixWorld);
    const hc = hp.clone().add(new THREE.Vector3(0, 0.08, 0)), pa = this.geo.attributes.position.array;
    dt = Math.max(dt, 1 / 240); const grav = -9.8 * dt * dt * 0.8; let w = 0;
    for (const s of this.strands) {
      const anchor = s.off.clone().applyMatrix4(this.head.matrixWorld);
      if (!s.init) { s.pts.forEach((pt, k) => { pt.p.copy(anchor).y -= k * s.l; pt.o.copy(pt.p); }); s.init = true; }
      s.pts[0].p.copy(anchor); s.pts[0].o.copy(anchor);
      for (let k = 1; k < this.segs; k++) { const pt = s.pts[k]; const vx = (pt.p.x - pt.o.x) * 0.9, vy = (pt.p.y - pt.o.y) * 0.9, vz = (pt.p.z - pt.o.z) * 0.9; pt.o.copy(pt.p); pt.p.x += vx + Math.sin(G.realTime * 2 + k + s.off.x * 40) * wind * dt * dt * 30; pt.p.y += vy + grav; pt.p.z += vz; }
      for (let it = 0; it < 2; it++) for (let k = 1; k < this.segs; k++) { const a = s.pts[k - 1].p, b = s.pts[k].p; v3.subVectors(b, a); const d = v3.length() || 1e-4; b.copy(a).addScaledVector(v3, s.l / d); v3.subVectors(b, hc); const dh = v3.length(); if (dh < 0.11) b.copy(hc).addScaledVector(v3, 0.11 / (dh || 1e-4)); }
      for (let k = 0; k < this.segs; k++) {
        const p = s.pts[k].p, nx = s.pts[Math.min(k + 1, this.segs - 1)].p, pv = s.pts[Math.max(k - 1, 0)].p;
        const dir = v3.subVectors(nx, pv).normalize(), toCam = v4.subVectors(cam, p).normalize();
        const side = new THREE.Vector3().crossVectors(dir, toCam).normalize().multiplyScalar(0.022 * (1 - k / this.segs * 0.7));
        pa.set([p.x + side.x, p.y + side.y, p.z + side.z, p.x - side.x, p.y - side.y, p.z - side.z], w); w += 6;
      }
    }
    this.geo.attributes.position.needsUpdate = true; this.geo.computeVertexNormals();
  }
  dispose() { R3.scene.remove(this.mesh); this.geo.dispose(); }
}

// ---------- personaje base ----------
class Char {
  constructor(kind, pal, extras = [], scale = 1) {
    this.root = new THREE.Group();
    this.B = makeBody(kind, extras);
    this.model = this.B.model; this.bones = this.B.bones; this.meshes = this.B.meshes;
    this.model.scale.setScalar(scale);
    this.mat = clothedMaterial(this.B.body.material, pal);
    this.B.body.material = this.mat;
    this.root.add(this.model);
    this.mixer = new THREE.AnimationMixer(this.model);
    this.actions = {}; this.cur = null; this.curKey = ''; this.extras = [];
    R3.scene.add(this.root);
  }
  act(name) { return this.actions[name] || (this.actions[name] = this.mixer.clipAction(clips[name])); }
  play(name, o = {}) {
    const key = o.key || name;
    if (this.curKey === key) { if (this.cur && o.ts) this.cur.timeScale = o.ts; return; }
    const a = this.act(name), prev = this.cur;
    a.reset(); a.enabled = true; a.setEffectiveWeight(1);
    if (prev !== a) { a.play(); if (prev) prev.crossFadeTo(a, o.fade ?? 0.18, false); }
    a.setLoop(o.once ? THREE.LoopOnce : THREE.LoopRepeat, Infinity); a.clampWhenFinished = !!o.once;
    a.timeScale = o.ts ?? 1; a.time = o.offset || 0;
    this.cur = a; this.curKey = key;
  }
  // una vez, poco después de nacer: recompilar materiales (la tela compilada al inicio salía negra)
  fixMats(dt) { if (this._fx === true) return; this._fx = (this._fx || 0) + dt; if (this._fx > 0.25) { this.root.traverse((o) => { if (o.isMesh && o.material && o.material !== this.mat) rimify(o.material); if (o.isMesh && o.material) o.material.needsUpdate = true; }); this._fx = true; } }
  place(x, y, face, h = 0) { this.fixMats(0.016); this.root.position.set(x * S, groundH(x, y) + h, y * S); this.root.rotation.y = Math.PI / 2 - face; }
  setOpacity(a) {
    const tr = a < 0.99;
    for (const mesh of this.meshes) { const m = mesh.material; if (!m.userData.ghost) { m.transparent = tr || !!m.userData.U?.ghost; m.opacity = a; m.depthWrite = !tr; } }
    for (const m of this.extras) { m.transparent = tr; m.opacity = a; m.depthWrite = !tr; }
  }
  locomotion(e, walkRef = 60, jogRef = 128, runRef = 205, idle = 'Idle_Loop') {
    const spd = Math.hypot(e.vx, e.vy);
    if (spd > 165) this.play('Sprint_Loop', { fade: 0.2, ts: spd / runRef * 1.05 });
    else if (spd > 70) this.play('Jog_Fwd_Loop', { fade: 0.2, ts: spd / jogRef * 0.95 });
    else if (spd > 14) this.play('Walk_Loop', { fade: 0.2, ts: spd / walkRef });
    else this.play(idle, { fade: 0.25 });
  }
  dispose() { R3.scene.remove(this.root); if (this.hair) this.hair.dispose(); this.mixer.stopAllAction(); if (this.cane) R3.scene.remove(this.cane); if (this.broom) R3.scene.remove(this.broom.g); }
}

// ---------- El campesino ----------
export class Campesino extends Char {
  constructor() {
    super('hombre', { mode: 0, tint: 0xc08c66 }, ['cejas']);
    const B = this.B;
    // ropa con volumen: camisa blanca, pantalón de dril, alpargatas y pelo corto
    const shirtM = new THREE.MeshStandardMaterial({ map: clothTex('camisa', '#e8e2d2', '#9a9080', [[0.3, 1, 'rgba(90,110,150,0.25)'], [0.7, 1, 'rgba(90,110,150,0.25)']]), roughness: 0.9 });
    const pantsM = new THREE.MeshStandardMaterial({ map: clothTex('dril2', '#6e604a', '#3a3024'), roughness: 0.95 });
    const shoeM = new THREE.MeshStandardMaterial({ map: clothTex('fique', '#d8c8a0', '#6a5030', [[0.85, 30, '#3a2a1a']]), roughness: 1 });
    const hairM = new THREE.MeshStandardMaterial({ color: 0x1a120c, roughness: 0.8 });
    this.shirt = shell(B, (x, y) => (y > 0.9 && y < 1.53 && Math.abs(x) < 0.21) || (y > 1.34 && y < 1.6 && Math.abs(x) >= 0.15 && Math.abs(x) < 0.56), (x, y) => 0.016 + (y < 1.1 && Math.abs(x) < 0.2 ? 0.01 : 0), shirtM, 4);
    this.pants = shell(B, (x, y) => y > 0.1 && y < 1.0 && Math.abs(x) < 0.3, (x, y) => 0.018 + Math.max(0, 0.75 - y) * 0.04, pantsM, 4);
    this.shoes = shell(B, (x, y) => y < 0.13, () => 0.012, shoeM, 6);
    this.hairS = shell(B, (x, y, z) => y > 1.67 && (z < 0.02 || y > 1.78), () => 0.011, hairM, 8);
    // la ruana: lana de rayas colgada en la pose de reposo
    this.play('Idle_Loop'); this.mixer.update(0.01); this.model.updateMatrixWorld(true);
    const ruM = new THREE.MeshStandardMaterial({ map: woolWeave('ruanaCampesino3', '#6a5038', '#33251a', '#c9b08a', '#8a4a2c'), roughness: 1, side: THREE.DoubleSide });
    ruM.userData.fringe = 0x6a5238;
    this.ruana = ruana(B, ruM, { half: 0.84 });
    this.extras.push(shirtM, pantsM, shoeM, hairM);
    const head = bonePosM(B, 'Head');
    this.hat = sombrero('vueltiao');
    attachAt(B.model, B.bones.Head, this.hat, [head.x, B.dims.maxY - 0.07, head.z + 0.01], [-0.06, 0, 0]);
    this.machete = machete();
    const hr = bonePosM(B, 'hand_r');
    attachAt(B.model, B.bones.hand_r, this.machete, [hr.x + Math.sign(hr.x) * 0.05, hr.y - 0.01, hr.z + 0.02], [0.15, -Math.PI / 2, 0]);
    this.lantern = farol(); R3.scene.add(this.lantern);
    this.light = this.lantern.userData.light;
    for (const m of this.meshes) m.castShadow = false;
    this.ruana.castShadow = false; this.hat.castShadow = false;
    this.extras.push(this.ruana.material, this.hat.material);
    this.attackKey = 0;
  }
  sync(p, dt) {
    this.place(p.x, p.y, p.face, p.leap ? p.leap.h * S : p.riding ? 0.62 : 0);
    this.mat.userData.U.uFlash.value = p.hitFlash > 0 ? 0.7 : 0;
    if (p.riding && !p.dead) this.play('Sitting_Idle_Loop', { fade: 0.2 });
    else if (p.dead) this.play('Death01', { once: true, fade: 0.25 });
    else if (p.state === 'hurt') this.play('Hit_Chest', { once: true, fade: 0.08, ts: 1.2 });
    else if (p.state === 'stun') this.play('Hit_Head', { once: true, fade: 0.1, ts: 0.6 });
    else if (p.state === 'dodge') this.play('Roll', { once: true, fade: 0.08, ts: 3.6, offset: 0.12, key: 'roll' + p.dodgeT0 });
    else if (p.state === 'attack' && p.combo === 3) this.play('Punch_Cross', { once: true, fade: 0.06, ts: 1.9, key: 'kick' + this.attackKey });
    else if (p.state === 'attack') this.play('Sword_Attack', { once: true, fade: 0.06, ts: p.combo === 2 ? 2.4 : 3.1, offset: p.combo === 1 ? 0.35 : 0.2, key: 'atk' + p.combo + '_' + this.attackKey });
    else if (p.state === 'stolen') { const n = p.stolenUse === 'salto' ? 'Jump_Start' : p.stolenUse === 'alarido' ? 'Spell_Simple_Shoot' : p.stolenUse === 'embestida' ? 'Sprint_Loop' : 'Punch_Cross'; this.play(n, { once: n !== 'Sprint_Loop', fade: 0.08, ts: 1.6, key: 'st' + p.stolenUse + p.dodgeT0 }); }
    else if (p.blocking) this.play('Sword_Idle', { fade: 0.1 });
    else if (p.state === 'interact') this.play('PickUp_Table', { once: true, fade: 0.15, ts: 1.4 });
    else if (p.animOverride) this.play(p.animOverride.n, { once: true, fade: 0.08, ts: p.animOverride.ts || 1.5, key: p.animOverride.key });
    else this.locomotion(p);
    if (p.state !== 'attack') this.attackKey++;
    this.mixer.update(dt);
    // la ruana se queda atrás y se levanta al correr
    const spd = Math.hypot(p.vx, p.vy) * S, swv = this.ruana.userData.swing;
    if (swv) { swv.z += (-Math.min(0.1, spd * 0.018) - swv.z) * Math.min(1, dt * 5); swv.y += (Math.min(0.03, spd * 0.005) - swv.y) * Math.min(1, dt * 5); }
    this.root.updateMatrixWorld(true);
    // machete de oro (cofre del trapiche)
    if (G.goldMachete && !this.gold) { this.gold = true; const st = this.machete.userData.steel; st.color.set(0xffc84a); st.emissive = new THREE.Color(0x6a4000); st.emissiveIntensity = 0.5; }
    const TL = p.lanternLost && G.thrownLantern;
    if (TL) {
      // el farol lanzado: vuela dando vueltas y queda ardiendo en el piso
      this.lantern.position.set(TL.x * S, groundH(TL.x, TL.y) + TL.h * S + 0.12, TL.y * S);
      this.lantern.rotation.set(TL.spin, TL.spin * 0.7, TL.state === 'ground' ? 1.35 : 0);
      this.light.position.set(0, 0.3, 0);
    } else {
      this.bones.hand_l.getWorldPosition(v3);
      this.lantern.position.set(v3.x, v3.y - 0.13, v3.z);
      this.lantern.rotation.set(Math.sin(G.realTime * 3.1) * 0.12, 0, Math.cos(G.realTime * 2.3) * 0.1);
      // la luz sale adelante y arriba del farol: alumbra el camino sin quemar la ropa de cerca
      this.light.position.set(Math.cos(p.face) * 0.75, 0.35, Math.sin(p.face) * 0.75);
    }
    // farol: se apaga sin aceite o de día (tirado sigue prendido salvo si cayó al agua)
    const on = TL ? !TL.out : p.lanternOn !== false;
    // de día el farol casi no se nota
    const target = on ? 15 * p.lanternFlick * (G.daylight && !G.inCave ? 0 : 1) * (G.crystalLantern ? 1.35 : 1) * (G.state === 'title' ? 0.3 : 1) : 0;
    this.light.distance = G.crystalLantern ? 24 : 16;
    this.light.intensity += (target - this.light.intensity) * Math.min(1, dt * 10 + 0.05);
    // la sombra del farol no se prende y apaga (eso recompila todo en el iPhone): queda fija según la calidad,
    // y de día o con el farol apagado simplemente no se vuelve a dibujar
    this.light.castShadow = R3.lanternShadow === true;
    this.light.shadow.autoUpdate = on && (!G.daylight || G.inCave);
    this.lantern.userData.glass.emissiveIntensity = on ? 2.2 : 0.05;
    this.lantern.userData.halo.visible = on && (!G.daylight || G.inCave);
  }
  dispose() { super.dispose(); R3.scene.remove(this.lantern); }
}

// ---------- La Patasola ----------
export class Patasola extends Char {
  constructor() {
    super('mujer', { mode: 2, shirt: 0x1d2b14, sleeve: 0.4, tint: 0x6a5a48, Y: [0.55, 0, 0, 1.43] }, ['pelo_largo']);
    this.hair = new Hair(this.bones.Head, 16, 10, 0.1);
    this.extras.push(this.hair.mat);
    for (const m of this.meshes) if (m !== this.B.body) { m.material = m.material.clone(); m.material.color = new THREE.Color(0x0e0d0f); this.extras.push(m.material); }
    const clawMat = new THREE.MeshStandardMaterial({ color: 0xcfc6ae, roughness: 0.4 });
    for (const side of ['r', 'l']) {
      const hp = bonePosM(this.B, 'hand_' + side), sx = Math.sign(hp.x);
      for (let k = -1; k <= 1; k++) { const c = new THREE.Mesh(new THREE.ConeGeometry(0.008, 0.11, 5), clawMat); attachAt(this.model, this.bones['hand_' + side], c, [hp.x + sx * 0.12, hp.y - 0.01, hp.z + k * 0.025], [0, 0, -sx * Math.PI / 2]); }
    }
    this.eyes = glowEyes(this.B, 0xff4a1a);
  }
  sync(e, dt) {
    this.place(e.x, e.y, e.face, (e.h || 0) * S * 2.2);
    this.mat.userData.U.uFlash.value = e.hitFlash > 0 ? 0.6 : 0;
    const a = e.atk, d = a && a.def;
    if (e.dead) this.play('Death01', { once: true, fade: 0.2 });
    else if (e.state === 'stun') this.play('Hit_Head', { once: true, fade: 0.1, ts: 0.7, key: 'stun' + e.stunT });
    else if (e.scriptAnim) this.play(e.scriptAnim, { once: true, fade: 0.1, ts: 1.6 });
    else if (e.introT > 0) this.play('Spell_Simple_Shoot', { once: true, ts: 0.6 });
    else if (d) {
      const tag = d.color + d.wind + a.phase;
      if (d.steal === 'salto') this.play(a.phase === 'wind' ? 'Jump_Start' : a.phase === 'act' ? 'Jump_Loop' : 'Jump_Land', { once: a.phase !== 'act', fade: 0.1, ts: a.phase === 'wind' ? 1.4 : 1.5, key: tag });
      else if (d.color === 'red') this.play(a.phase === 'wind' ? 'Crouch_Idle_Loop' : 'Roll', { once: a.phase !== 'wind', fade: 0.1, ts: 2.6, key: tag });
      else if (d.shape && d.shape.type === 'line') this.play(a.phase === 'wind' ? 'Crouch_Idle_Loop' : 'Sprint_Loop', { fade: 0.1, ts: 1.5, key: tag });
      else this.play(a.phase === 'wind' ? 'Sword_Idle' : 'Punch_Cross', { once: true, fade: 0.08, ts: a.phase === 'wind' ? 1.2 : 2.6, key: tag + (d.rec < 0.2 ? 'a' : 'b') });
    }
    else if (Math.hypot(e.vx, e.vy) > 25) this.play('Jump_Loop', { fade: 0.2, ts: 1.8 });
    else this.play('Crouch_Idle_Loop', { fade: 0.3 });
    this.mixer.update(dt);
    const B = this.bones;
    B.thigh_l.scale.setScalar(0.001);
    B.spine_02.rotation.x += 0.28; B.neck_01.rotation.x -= 0.2;
    B.lowerarm_l.scale.set(1, 1.3, 1); B.lowerarm_r.scale.set(1, 1.3, 1);
    this.root.updateMatrixWorld(true);
    const op = e.hidden ? 0.04 : 1;
    this.setOpacity(op);
    const ea = e.hidden ? 0.25 + 0.25 * Math.sin(G.realTime * 2.3) : 1;
    for (const g of this.eyes) g.material.opacity = ea;
    this.hair.update(dt, Math.min(4, 1 + Math.hypot(e.vx, e.vy) * 0.02));
  }
}

// ---------- Gente del pueblo y niño ----------
const VILLAGER_PALS = [
  { mode: 1, shirt: 0x7a8aa0, pants: 0x2e2a24, shoes: 0x1a130d, tint: 0xb8896a },
  { mode: 1, shirt: 0xa04a3a, pants: 0x3a3a3a, shoes: 0xd8ccb0, tint: 0x9a6e52 },
  { mode: 2, shirt: 0x9a7a3a, sleeve: 0.45, tint: 0xb08060, Y: [0.48, 0, 0, 1.44] },
  { mode: 2, shirt: 0x3a6a8a, sleeve: 0.45, tint: 0xc09070, Y: [0.48, 0, 0, 1.44] },
];
// ---------- ropa de la gente del pueblo (capas con volumen, como el campesino) ----------
const matCache = {};
function cloth(key, base, thread, stripes) { return matCache[key] || (matCache[key] = new THREE.MeshStandardMaterial({ map: clothTex(key, base, thread, stripes), roughness: 0.92 })); }
function plain(col, r = 0.85) { const k = 'p' + col; return matCache[k] || (matCache[k] = new THREE.MeshStandardMaterial({ color: col, roughness: r })); }
export const DRESS = {
  // señora con delantal (ya mayor: canas)
  senora: { female: true, skin: 0xb88a68, hairC: 0x9a948a, shirt: ['blusa1', '#c86a5a', '#7a3a30'], skirt: ['falda1', '#3a4a6a', '#20283a'], hem: 0.2, apron: true },
  cabrera: { female: true, skin: 0xd2a482, hairC: 0x0e0a08, shirt: ['blusa2', '#e8d8a8', '#9a8a60'], skirt: ['falda2', '#6a3a2a', '#3a2016'], hem: 0.25, hat: 'aguadeño' },
  curandera: { female: true, skin: 0x5e3c2a, hairC: 0x161210, shirt: ['blusa3', '#5a3a6a', '#2a1a34'], skirt: ['falda3', '#2a2a2a', '#111111'], hem: 0.14, shawl: true },
  madre: { female: true, skin: 0xc89a78, hairC: 0x4a2a16, shirt: ['blusa4', '#e8e0d0', '#a09888', [[0.4, 2, 'rgba(60,120,80,0.4)']]], skirt: ['falda4', '#7a5a3a', '#4a3424'], hem: 0.22, apron: true },
  abuelo: { skin: 0xb48868, hairC: 0xd8d4cc, hair: 'calvo', mustache: 0xd8d4cc, shirt: ['camisaA', '#f0ece0', '#a0a090'], pants: ['pantA', '#3a3a3a', '#1a1a1a'], hat: 'aguadeño', beard: true, cane: true, scale: 0.97 },
  arriero: { skin: 0xa07050, hairC: 0x1a120c, mustache: 0x1a120c, shirt: ['camisaB', '#e8e0cc', '#988f7c'], pants: ['pantB', '#6a5a40', '#3a3024'], hat: 'aguadeño', carriel: true, mulera: true },
  tendero: { skin: 0xd4a684, hairC: 0x5a4a3a, hair: 'calvo', mustache: 0x6a5a4a, shirt: ['camisaC', '#7a9ab8', '#4a6a88'], pants: ['pantC', '#4a4032', '#2a2418'], apron: true },
  herrero: { skin: 0x4e3020, hairC: 0x0c0a08, hair: 'crespo', mustache: 0x0c0a08, shirt: ['camisaD', '#5a5048', '#2a2620'], pants: ['pantD', '#3a3028', '#1a1612'], leather: true, sleeveless: true },
  minero: { skin: 0x7a5038, hairC: 0x1a120c, shirt: ['camisaE', '#7a6a58', '#4a4034'], pants: ['pantE', '#4a3a2a', '#2a2018'], hat: 'negro' },
  cura: { skin: 0xc09070, hairC: 0x6a6660, hair: 'calvo', robe: true },
  vecina: { female: true, skin: 0xa8785a, hairC: 0x1a120c, shirt: ['blusaV1', '#e0b040', '#8a6820'], skirt: ['faldaV1', '#3a6a4a', '#20402a'], hem: 0.18 },
  muchacha: { female: true, skin: 0xd8aa88, hairC: 0x3a2214, shirt: ['blusaV2', '#f2ece0', '#b0a898', [[0.35, 2, 'rgba(200,60,60,0.5)']]], skirt: ['faldaV2', '#a83a2e', '#601e18'], hem: 0.24 },
  vecino: { skin: 0x8a5e40, hairC: 0x2a2018, mustache: 0x2a2018, shirt: ['camisaV1', '#8a3a2a', '#4a1e16', [[0.25, 6, 'rgba(240,220,180,0.35)'], [0.75, 6, 'rgba(240,220,180,0.35)']]], pants: ['pantV1', '#2e3440', '#161a22'], hat: 'aguadeño' },
  muchacho: { skin: 0xc49470, hairC: 0x120e0a, hair: 'crespo', shirt: ['camisaV2', '#3a7a5a', '#1e4a34'], pants: ['pantV2', '#5a4a36', '#30281c'] },
  abuela: { female: true, skin: 0x9a6a4c, hairC: 0xd0cbc2, shirt: ['blusaAb', '#4a3a5a', '#2a2034'], skirt: ['faldaAb', '#2a2420', '#141210'], hem: 0.1, shawl: true, scale: 0.93 },
  nino: { kid: true, skin: 0x8a5a3e, hairC: 0x120e0a, hair: 'crespo', shirt: ['camisaN', '#c84a3a', '#7a2a20'], pants: ['pantN', '#4a5a7a', '#2a3448'], short: true },
};
const _hv = new THREE.Vector3(), _gv = new THREE.Vector3(), _dv = new THREE.Vector3(), _up = new THREE.Vector3(0, 1, 0);
export class Villager extends Char {
  constructor(e) {
    const D = DRESS[e.dress] || (e.priest ? DRESS.cura : e.kid ? DRESS.nino : e.female ? DRESS.senora : DRESS.arriero);
    const female = !!D.female;
    super(female ? 'mujer' : 'hombre', { mode: 0, tint: D.skin }, female ? ['pelo_largo'] : D.beard ? ['cejas', 'barba'] : ['cejas'], (D.kid || e.kid ? 0.62 : 1) * (D.scale || 1));
    const B = this.B;
    const torso = (x, y) => y > 0.9 && y < (female ? 1.45 : 1.53) && Math.abs(x) < 0.21;
    const arms = (x, y) => y > 1.34 && y < 1.6 && Math.abs(x) >= 0.15 && Math.abs(x) < (D.sleeveless ? 0.17 : 0.5);
    if (D.robe) {
      // sotana negra hasta los pies con cuello blanco
      shell(B, (x, y) => (torso(x, y) || arms(x, y) || (y > 0.08 && y <= 0.95 && Math.abs(x) < 0.32)), (x, y) => (y < 0.95 ? 0.03 + (0.95 - y) * 0.18 : 0.02), cloth('sotana', '#121212', '#2a2a2a'), 4);
      shell(B, (x, y, z) => y > 1.5 && y < 1.56 && Math.abs(x) < 0.08, () => 0.026, plain(0xf2f2f2), 6);
    } else {
      if (D.shirt) shell(B, (x, y) => torso(x, y) || arms(x, y), (x, y) => 0.016, cloth(...D.shirt), 4);
      if (D.pants) shell(B, (x, y) => y > (D.short ? 0.58 : 0.1) && y < 1.0 && Math.abs(x) < 0.3, (x, y) => 0.018 + Math.max(0, 0.75 - y) * 0.035, cloth(...D.pants), 4);
      if (D.skirt) {
        // falda que se abre: las dos piernas se inflan hasta juntarse
        // las piernas por dentro con algo de color (por si se asoman) y la falda como tubo de tela
        shell(B, (x, y) => y > 0.1 && y < 1.0 && Math.abs(x) < 0.3, () => 0.01, plain(0x2a2018), 4);
        skirt(B, cloth(...D.skirt).clone(), { top: 1.0, hem: D.hem, flare: 0.14 });
        if (D.apron) skirt(B, plain(0xf0ece2, 0.95).clone(), { top: 0.98, hem: D.hem + 0.1, flare: 0.14, arc: 0.32, front: 0.012 });
      } else if (D.apron) shell(B, (x, y, z) => y > 0.4 && y < 1.3 && Math.abs(x) < 0.19 && z > 0.02, (x, y) => 0.034 + Math.max(0, 1.0 - y) * 0.05, plain(0xf0ece2, 0.95), 4);
      if (D.leather) shell(B, (x, y, z) => y > 0.45 && y < 1.4 && Math.abs(x) < 0.19 && z > 0.02, (x, y) => 0.036 + Math.max(0, 1.0 - y) * 0.05, plain(0x4a2e1a, 0.6), 4);
      if (!D.kid) shell(B, (x, y) => y < 0.12, () => 0.012, cloth('fique', '#d8c8a0', '#6a5030', [[0.85, 30, '#3a2a1a']]), 6);
    }
    // pelo: color propio (negro, castaño, canas) y estilo (corto, calvo arriba, crespo)
    const hc = D.hairC ?? 0x1a120c;
    for (const m of this.meshes) if (m.userData.part === 'pelo_largo' || m.userData.part === 'cejas') { m.material = m.material.clone(); m.material.color = new THREE.Color(hc); if (m.material.map && m.userData.part === 'pelo_largo') m.material.color.multiplyScalar(2.2); this.extras.push(m.material); }
    if (!female) {
      const hm = new THREE.MeshStandardMaterial({ color: hc, roughness: D.hair === 'crespo' ? 1 : 0.8 });
      const style = D.hair || 'corto';
      const test = style === 'calvo' ? (x, y, z) => y > 1.62 && y < 1.75 && z < 0.035 : (x, y, z) => y > 1.67 && (z < 0.02 || y > 1.78);
      shell(B, test, () => (style === 'crespo' ? 0.026 : 0.011), hm, 8); this.extras.push(hm);
    }
    if (D.mustache) {
      // bigote: arco bajo la nariz
      const bp = B.body.geometry.attributes.position; let nz = -1, ny = 1.66;
      for (let i = 0; i < bp.count; i++) { const y = bp.getY(i); if (y > 1.58 && y < 1.74 && Math.abs(bp.getX(i)) < 0.015 && bp.getZ(i) > nz) { nz = bp.getZ(i); ny = y; } }
      const mg = new THREE.CapsuleGeometry(0.009, 0.06, 3, 6); mg.rotateZ(Math.PI / 2);
      const mp = mg.attributes.position; for (let i = 0; i < mp.count; i++) { const x = mp.getX(i); mp.setY(i, mp.getY(i) - x * x * 9); mp.setZ(i, mp.getZ(i) - x * x * 4); }
      mg.computeVertexNormals();
      const mu = new THREE.Mesh(mg, new THREE.MeshStandardMaterial({ color: D.mustache, roughness: 0.9 }));
      attachAt(this.model, this.bones.Head, mu, [0, ny - 0.03, nz - 0.012]); this.extras.push(mu.material);
    }
    const head = bonePosM(B, 'Head');
    if (D.hat) { const h = sombrero(D.hat); attachAt(this.model, this.bones.Head, h, [head.x, B.dims.maxY - 0.06, head.z], [-0.05, 0, 0]); this.extras.push(h.material); }
    if (D.shawl) { const sh = new THREE.MeshStandardMaterial({ map: woolWeave('chal', '#5a2a4a', '#2a1020', '#a06a8a'), roughness: 1, side: THREE.DoubleSide }); sh.userData.fringe = 0x4a2038; this.play('Idle_Loop'); this.mixer.update(0.01); this.model.updateMatrixWorld(true); ruana(B, sh, { half: 0.52 }); }
    // objetos en la mano: a lo largo del brazo en pose T, así apuntan al suelo cuando el brazo cuelga
    const inHand = (obj, len) => { const hr = bonePosM(B, 'hand_r'), sx = Math.sign(hr.x) || -1; attachAt(this.model, this.bones.hand_r, obj, [hr.x + sx * (len / 2 + 0.03), hr.y, hr.z + 0.03], [0, 0, Math.PI / 2]); return obj; };
    // bastón y escoba: van de la mano al suelo (se acomodan cada cuadro, no atraviesan el cuerpo)
    if (D.cane) { const g = new THREE.CylinderGeometry(0.012, 0.016, 1, 6); g.translate(0, -0.5, 0); this.cane = new THREE.Mesh(g, plain(0x5a3a20)); this.cane.castShadow = true; R3.scene.add(this.cane); }
    if (D.carriel) {
      const bag = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.17, 0.07), plain(0x6a3a1a, 0.5));
      const sp = bonePosM(B, 'pelvis'); attachAt(this.model, this.bones.pelvis, bag, [sp.x + 0.2, sp.y - 0.06, sp.z + 0.02]);
      const strap = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.75, 0.012), plain(0x4a2a12)); const s3 = bonePosM(B, 'spine_03'); attachAt(this.model, this.bones.spine_03, strap, [s3.x, s3.y - 0.15, s3.z + 0.14], [0, 0, 0.55]);
    }
    if (D.mulera) { const mu = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.5, 0.01), plain(0xf0ece0, 0.95)); const ul = bonePosM(B, 'clavicle_l'); attachAt(this.model, this.bones.spine_03, mu, [ul.x + 0.12, ul.y - 0.18, ul.z + 0.02], [0.1, 0, 0.1]); }
    if (D.beard) for (const m of this.meshes) if (m.name && /beard|barba/i.test(m.name) && m.material) { m.material = m.material.clone(); m.material.color = new THREE.Color(0xd8d4cc); }
    for (const m of this.meshes) if (m.material) { m.castShadow = true; }
    if (e.broom) {
      const g = new THREE.Group(); const sg = new THREE.CylinderGeometry(0.012, 0.012, 1, 6); sg.translate(0, -0.5, 0);
      const st = new THREE.Mesh(sg, plain(0x8a6a3a)); g.add(st);
      const bg = new THREE.ConeGeometry(0.11, 0.3, 10, 1, true); bg.translate(0, -0.15, 0); const br = new THREE.Mesh(bg, plain(0xc8a860, 1)); g.add(br);
      g.traverse((o) => { if (o.isMesh) o.castShadow = true; }); R3.scene.add(g); this.broom = { g, st, br };
    }
    this.eyesOn = false;
    this.calm = /Sitting|Fixing|Push|Kneel/.test(e.anim || '');
  }
  sync(e, dt) {
    this.place(e.x, e.y, e.face, e.h || 0);
    if (e.anim) this.play(e.anim, { fade: 0.3 }); else this.locomotion(e, 50, 110, 200);

    this.mixer.update(dt);
    if (this.cane || this.broom) {
      this.root.updateMatrixWorld(true);
      const hand = this.bones.hand_r.getWorldPosition(_hv), gy = groundH(e.x, e.y);
      if (this.cane) { this.cane.position.copy(hand); this.cane.scale.set(1, Math.max(0.3, hand.y - gy), 1); this.cane.rotation.set(0, 0, 0); }
      if (this.broom) {
        // la punta barre el suelo de lado a lado delante de ella
        this.bt = (this.bt || 0) + dt;
        const fx = Math.cos(e.face), fz = Math.sin(e.face), sw = Math.sin(this.bt * 3) * 0.32;
        _gv.set(hand.x + fx * 0.45 - fz * sw, gy + 0.02, hand.z + fz * 0.45 + fx * sw);
        const L = hand.distanceTo(_gv), b = this.broom;
        b.g.position.copy(hand); b.g.quaternion.setFromUnitVectors(_up, _dv.subVectors(hand, _gv).normalize());
        b.st.scale.set(1, L - 0.28, 1); b.br.position.y = -(L - 0.28);
      }
    }
    // la Tunda disfrazada no tiene sombra
    for (const m of this.meshes) m.castShadow = !e.noShadow;
  }
}

// ---------- El Mohán: viejo barbudo y grande del río ----------
export class Mohan extends Char {
  constructor() {
    super('hombre', { mode: 1, shirt: 0x3a4a2a, pants: 0x2a2418, shoes: 0x1a130d, sleeve: 0.3, tint: 0x6a4a34 }, ['barba', 'cejas'], 1.35);
    const head = bonePosM(this.B, 'Head');
    const h = sombrero('negro'); h.scale.multiplyScalar(1.3);
    attachAt(this.model, this.bones.Head, h, [head.x, this.B.dims.maxY - 0.05, head.z], [-0.08, 0, 0]);
    this.extras.push(h.material);
    this.eyes = glowEyes(this.B, 0xffd040, 0.12);
    this.sink = 0;
  }
  sync(e, dt) {
    const W = R3.world, inW = W && W.inWater && W.inWater(e.x, e.y, 0);
    // se hunde al zambullirse y asoma en el agua
    const target = e.hidden ? -2.6 : inW ? -0.55 : 0;
    this.sink += (target - this.sink) * Math.min(1, dt * 6);
    this.place(e.x, e.y, e.face, this.sink);
    this.mat.userData.U.uFlash.value = e.hitFlash > 0 ? 0.6 : 0;
    const a = e.atk;
    if (e.dead) this.play('Death01', { once: true, fade: 0.2 });
    else if (e.state === 'stun') this.play('Hit_Head', { once: true, ts: 0.6, key: 'st' + e.stunT });
    else if (a) this.play(a.phase === 'wind' ? 'Spell_Simple_Shoot' : 'Punch_Cross', { once: true, ts: a.phase === 'wind' ? 0.8 : 1.8, key: a.def.wind + a.phase });
    else if (inW) this.play('Swim_Fwd_Loop', { fade: 0.3 });
    else this.locomotion(e, 40, 100, 200, 'Idle_Loop');
    this.mixer.update(dt);
    this.root.visible = this.sink > -2.4 && (!e.dead || e.deathT < 2);
  }
}

// ---------- La Tunda: mujer con pata de palo; se disfraza de ánima ----------
export class Tunda extends Char {
  constructor() {
    super('mujer', { mode: 2, shirt: 0x3a2030, sleeve: 0.35, tint: 0x5a3a2a, Y: [0.5, 0, 0, 1.43] }, ['pelo_largo'], 1.05);
    for (const m of this.meshes) if (m !== this.B.body) { m.material = m.material.clone(); m.material.color = new THREE.Color(0x120a08); this.extras.push(m.material); }
    // pierna izquierda de palo
    const knee = bonePosM(this.B, 'calf_l');
    if (this.bones.calf_l) {
      this.bones.calf_l.scale.setScalar(0.001);
      const peg = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.04, knee.y - 0.02, 7), new THREE.MeshStandardMaterial({ color: 0x5a3e24, roughness: 0.9 }));
      attachAt(this.model, this.bones.thigh_l, peg, [knee.x, knee.y / 2, knee.z]);
    }
    this.eyes = glowEyes(this.B, 0xff2a1a, 0.12);
    this.mask = new Anima({ female: true });
    this.mask.root.visible = false;
    for (const m of this.mask.meshes) m.castShadow = true; // la verdadera sí tiene sombra
  }
  sync(e, dt) {
    const dis = !!e.disguised;
    this.root.visible = !dis && (!e.dead || e.deathT < 2.5);
    this.mask.root.visible = dis;
    if (dis) { this.mask.sync(e, dt); return; }
    this.place(e.x, e.y, e.face);
    this.mat.userData.U.uFlash.value = e.hitFlash > 0 ? 0.6 : 0;
    const a = e.atk;
    if (e.dead) this.play('Death01', { once: true, fade: 0.2 });
    else if (e.state === 'stun') this.play('Hit_Head', { once: true, ts: 0.6, key: 'st' + e.stunT });
    else if (a) this.play(a.def.steal ? 'Spell_Simple_Shoot' : a.phase === 'wind' ? 'Sword_Idle' : 'Punch_Cross', { once: true, ts: a.phase === 'wind' ? 0.9 : 2, key: a.def.wind + a.phase });
    else this.locomotion(e, 40, 100, 200, 'Idle_Loop');
    this.mixer.update(dt);
  }
  dispose() { super.dispose(); this.mask.dispose(); }
}

// ---------- La Madremonte: mujer enorme cubierta de musgo y ramas ----------
export class Madremonte extends Char {
  constructor() {
    super('mujer', { mode: 2, shirt: 0x1e3a18, sleeve: 0.5, tint: 0x4a5a34, Y: [0.3, 0, 0, 1.45] }, ['pelo_largo'], 1.7);
    for (const m of this.meshes) if (m !== this.B.body) { m.material = m.material.clone(); m.material.color = new THREE.Color(0x2a4a1a); this.extras.push(m.material); }
    const leaf = new THREE.MeshStandardMaterial({ color: 0x2f5a24, roughness: 0.9 }), bark = new THREE.MeshStandardMaterial({ color: 0x3a2a18, roughness: 0.95 });
    const head = bonePosM(this.B, 'Head');
    for (const side of [-1, 1]) {
      const sh = bonePosM(this.B, side < 0 ? 'upperarm_l' : 'upperarm_r');
      const blob = new THREE.Mesh(new THREE.IcosahedronGeometry(0.13, 1), leaf); attachAt(this.model, this.bones.spine_03, blob, [sh.x * 0.9, sh.y + 0.04, sh.z]);
      const horn = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.02, 0.32, 5), bark); attachAt(this.model, this.bones.Head, horn, [head.x + side * 0.06, this.B.dims.maxY + 0.08, head.z - 0.02], [0, 0, -side * 0.5]);
      const twig = new THREE.Mesh(new THREE.CylinderGeometry(0.005, 0.012, 0.16, 5), bark); attachAt(this.model, this.bones.Head, twig, [head.x + side * 0.12, this.B.dims.maxY + 0.02, head.z], [0, 0, -side * 1.1]);
    }
    const crown = new THREE.Mesh(new THREE.IcosahedronGeometry(0.11, 1), leaf); attachAt(this.model, this.bones.Head, crown, [head.x, this.B.dims.maxY - 0.02, head.z - 0.05]);
    this.eyes = glowEyes(this.B, 0x7aff5a, 0.12);
    this.sink = 0;
  }
  sync(e, dt) {
    this.sink += ((e.hidden || e.sinkT > 0 ? -3.2 : 0) - this.sink) * Math.min(1, dt * 5);
    this.place(e.x, e.y, e.face, this.sink);
    this.mat.userData.U.uFlash.value = e.hitFlash > 0 ? 0.6 : 0;
    const a = e.atk;
    if (e.dead) this.play('Death01', { once: true, fade: 0.2 });
    else if (e.state === 'stun') this.play('Hit_Head', { once: true, ts: 0.5, key: 'st' + e.stunT });
    else if (a) this.play(a.phase === 'wind' ? 'Spell_Simple_Shoot' : 'Punch_Cross', { once: true, ts: a.phase === 'wind' ? 0.7 : 1.5, key: a.def.wind + a.phase });
    else this.locomotion(e, 30, 80, 200, 'Idle_Loop');
    this.mixer.update(dt);
    this.root.visible = this.sink > -3 && (!e.dead || e.deathT < 2.5);
  }
}

// ---------- El Hombre Caimán: hombre con cabeza y cola de caimán ----------
export class Caiman extends Char {
  constructor() {
    super('hombre', { mode: 1, shirt: 0x3a3a24, pants: 0x2a2a1a, shoes: 0x2a3a20, sleeve: 0.2, tint: 0x4a5a30 }, [], 1.3);
    const scale = new THREE.MeshStandardMaterial({ color: 0x3a4a24, roughness: 0.7 }), tooth = new THREE.MeshStandardMaterial({ color: 0xe8e0c8 });
    const head = bonePosM(this.B, 'Head');
    const snout = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.07, 0.32), scale); attachAt(this.model, this.bones.Head, snout, [head.x, head.y + 0.05, head.z + 0.2]);
    const jaw = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.035, 0.28), scale); attachAt(this.model, this.bones.Head, jaw, [head.x, head.y - 0.01, head.z + 0.18]);
    for (let i = 0; i < 6; i++) for (const sx of [-1, 1]) { const t = new THREE.Mesh(new THREE.ConeGeometry(0.008, 0.025, 4), tooth); attachAt(this.model, this.bones.Head, t, [head.x + sx * 0.05, head.y + 0.01, head.z + 0.1 + i * 0.045], [Math.PI, 0, 0]); }
    const pel = bonePosM(this.B, 'pelvis');
    const tail = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.9, 7), scale); attachAt(this.model, this.bones.pelvis, tail, [pel.x, pel.y - 0.12, pel.z - 0.45], [-Math.PI / 2 - 0.25, 0, 0]);
    for (let i = 0; i < 5; i++) { const ridge = new THREE.Mesh(new THREE.ConeGeometry(0.02, 0.06, 4), scale); attachAt(this.model, this.bones.spine_03, ridge, [0, pel.y + 0.35 + i * 0.07, -0.12]); }
    this.eyes = glowEyes(this.B, 0xffe040, 0.1);
    this.sink = 0;
  }
  sync(e, dt) {
    const W = R3.world, inW = W && W.inWater && W.inWater(e.x, e.y, 0);
    this.sink += ((e.hidden ? -2.4 : inW ? -0.7 : 0) - this.sink) * Math.min(1, dt * 6);
    this.place(e.x, e.y, e.face, this.sink);
    this.mat.userData.U.uFlash.value = e.hitFlash > 0 ? 0.6 : 0;
    const a = e.atk;
    if (e.dead) this.play('Death01', { once: true, fade: 0.2 });
    else if (e.state === 'stun') this.play('Hit_Head', { once: true, ts: 0.6, key: 'st' + e.stunT });
    else if (a) this.play(a.phase === 'wind' ? 'Crouch_Idle_Loop' : 'Sprint_Loop', { ts: 1.4, key: a.def.wind + a.phase });
    else if (inW) this.play('Swim_Fwd_Loop', { fade: 0.3 });
    else this.locomotion(e, 40, 100, 200, 'Crouch_Idle_Loop');
    this.mixer.update(dt);
    this.root.visible = this.sink > -2.2 && (!e.dead || e.deathT < 2.5);
  }
}

// ---------- mitos secretos ----------
export class Sombreron extends Char {
  constructor() {
    super('hombre', { mode: 1, shirt: 0x141018, pants: 0x0c0a0e, shoes: 0x0a0806, sleeve: 0.55, tint: 0x3a2a24 }, ['barba'], 1.2);
    const head = bonePosM(this.B, 'Head');
    const h = sombrero('negro'); h.scale.set(2.6, 1.6, 2.6);
    attachAt(this.model, this.bones.Head, h, [head.x, this.B.dims.maxY - 0.02, head.z], [-0.12, 0, 0]);
    this.extras.push(h.material);
    const whip = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.012, 0.9, 5), new THREE.MeshStandardMaterial({ color: 0x2a1a10 }));
    const hr = bonePosM(this.B, 'hand_r'); attachAt(this.model, this.bones.hand_r, whip, [hr.x, hr.y - 0.45, hr.z]);
    this.eyes = glowEyes(this.B, 0xff3020, 0.1);
  }
  sync(e, dt) { Espanto.prototype.sync.call(this, e, dt); }
}
export class Silbon extends Char {
  constructor() {
    super('hombre', { mode: 1, shirt: 0x3a3428, pants: 0x2a2620, shoes: 0x1a1612, sleeve: 0.3, tint: 0x8a7a6a }, [], 1.25);
    this.model.scale.set(1.0, 1.55, 1.0);
    const sack = new THREE.Mesh(new THREE.SphereGeometry(0.22, 10, 8), new THREE.MeshStandardMaterial({ color: 0x6a5a40, roughness: 1 }));
    const sp = bonePosM(this.B, 'spine_03'); attachAt(this.model, this.bones.spine_03, sack, [sp.x, sp.y + 0.05, sp.z - 0.25]);
    sack.scale.set(1, 1.3, 0.9);
    const head = bonePosM(this.B, 'Head');
    const h = sombrero('aguadeño'); attachAt(this.model, this.bones.Head, h, [head.x, this.B.dims.maxY - 0.04, head.z], [-0.15, 0, 0]);
    this.extras.push(h.material);
    this.eyes = glowEyes(this.B, 0xd8e8ff, 0.09);
  }
  sync(e, dt) { Espanto.prototype.sync.call(this, e, dt); }
}

// ---------- Ánima: el mismo cuerpo, translúcido ----------
export class Anima extends Char {
  constructor(e) {
    super(e.female ? 'mujer' : 'hombre', { ghost: 0x2a8ab0, tint: 0xa8d8ff }, e.female ? ['pelo_largo'] : []);
    for (const m of this.meshes) { if (m !== this.B.body) { m.material = m.material.clone(); m.material.transparent = true; m.material.opacity = 0.35; m.material.depthWrite = false; } m.castShadow = false; }
    this.eyes = glowEyes(this.B, 0x8fe8ff, 0.12);
    this.glow = new VLight(0x6fd0ff, 4, 5, 2); this.glow.position.y = 1.2; this.root.add(this.glow);
  }
  sync(e, dt) {
    this.place(e.x, e.y, e.face, 0.25 + Math.sin(G.realTime * 2 + e.x) * 0.08);
    this.mat.userData.U.uFlash.value = e.hitFlash > 0 ? 0.6 : 0;
    const a = e.atk;
    if (e.dead) this.play('Death01', { once: true, fade: 0.2 });
    else if (a && a.phase === 'wind') this.play('Spell_Simple_Shoot', { once: true, ts: 0.8, key: 'w' + a.def.wind });
    else if (a) this.play('Sprint_Loop', { ts: 1.3 });
    else this.play('Walk_Formal_Loop', { ts: 0.6, fade: 0.3 });
    this.mixer.update(dt);
    const al = e.alpha ? e.alpha() : 1;
    this.mat.opacity = 0.42 * al; this.glow.intensity = 4 * al;
    this.root.visible = al > 0.02;
  }
}

// ---------- Espanto: alto, capa negra y sombrerón ----------
export class Espanto extends Char {
  constructor() {
    super('hombre', { mode: 3, shirt: 0x0a090c, tint: 0x5a5050, Y: [0, 0, 0, 1.42] }, [], 1.2);
    this.cape = ruanaMesh(this.B, woolTexture(['#0b0a0d', '#141218', '#060507', '#1a1820']));
    this.cape.scale.set(1.08, 1.0, 1.1);
    const head = bonePosM(this.B, 'Head');
    const h = sombrero('negro'); attachAt(this.model, this.bones.Head, h, [head.x, this.B.dims.maxY - 0.04, head.z], [-0.1, 0, 0]);
    this.eyes = glowEyes(this.B, 0xffc23a, 0.13);
  }
  sync(e, dt) {
    this.place(e.x, e.y, e.face);
    this.mat.userData.U.uFlash.value = e.hitFlash > 0 ? 0.6 : 0;
    const a = e.atk;
    if (e.dead) this.play('Death01', { once: true, fade: 0.2 });
    else if (e.state === 'stun') this.play('Hit_Head', { once: true, ts: 0.6, key: 'st' + e.stunT });
    else if (a) this.play(a.def.steal ? 'Spell_Simple_Shoot' : a.phase === 'wind' ? 'Sword_Idle' : 'Punch_Cross', { once: true, ts: a.phase === 'wind' ? 0.9 : 2, key: a.def.wind + a.phase });
    else this.locomotion(e, 40, 100, 200, 'Idle_Loop');
    this.mixer.update(dt);
    const al = e.alpha ? e.alpha() : 1; this.root.visible = al > 0.02 && !(e.transT > 0.3 && e.transT < 1.9);
  }
}

// ---------- Perro del monte: hecho con piezas y animado por código ----------
export class Perro {
  constructor() {
    this.root = new THREE.Group();
    const fur = new THREE.MeshStandardMaterial({ color: 0x15100c, roughness: 0.95 });
    this.mat = fur;
    const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.17, 0.55, 4, 8), fur); body.rotation.z = Math.PI / 2; body.position.y = 0.55;
    const chest = new THREE.Mesh(new THREE.SphereGeometry(0.21, 8, 6), fur); chest.position.set(0.25, 0.58, 0); chest.scale.set(1, 1.1, 0.95);
    this.head = new THREE.Group(); this.head.position.set(0.48, 0.72, 0);
    const skull = new THREE.Mesh(new THREE.SphereGeometry(0.13, 8, 6), fur);
    const snout = new THREE.Mesh(new THREE.ConeGeometry(0.075, 0.24, 6), fur); snout.rotation.z = -Math.PI / 2; snout.position.x = 0.17;
    const e1 = new THREE.Mesh(new THREE.ConeGeometry(0.04, 0.13, 4), fur); e1.position.set(-0.02, 0.13, 0.07); const e2 = e1.clone(); e2.position.z = -0.07;
    this.head.add(skull, snout, e1, e2);
    this.eyes = [];
    for (const z of [0.05, -0.05]) { const g = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture(), color: 0xff2a1a, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); g.scale.set(0.09, 0.09, 1); g.position.set(0.1, 0.04, z); this.head.add(g); this.eyes.push(g); }
    this.legs = [];
    for (const [x, z] of [[0.28, 0.1], [0.28, -0.1], [-0.25, 0.1], [-0.25, -0.1]]) { const piv = new THREE.Group(); piv.position.set(x, 0.55, z); const l = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.03, 0.52, 5), fur); l.position.y = -0.26; piv.add(l); this.legs.push(piv); }
    this.tail = new THREE.Group(); this.tail.position.set(-0.42, 0.62, 0);
    const t = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.015, 0.4, 5), fur); t.rotation.z = Math.PI / 2 + 0.6; t.position.x = -0.16; this.tail.add(t);
    this.root.add(body, chest, this.head, this.tail, ...this.legs);
    this.root.traverse((o) => { if (o.isMesh) o.castShadow = true; });
    this.ph = 0;
    R3.scene.add(this.root);
  }
  sync(e, dt) {
    const spd = Math.hypot(e.vx, e.vy);
    this.ph += dt * (4 + spd * 0.06);
    this.root.position.set(e.x * S, groundH(e.x, e.y) + (e.atk && e.atk.phase === 'act' ? 0.15 : 0), e.y * S);
    this.root.rotation.y = -e.face;
    const k = Math.min(1, spd / 120);
    this.legs.forEach((l, i) => { l.rotation.z = Math.sin(this.ph + (i % 2 ? Math.PI : 0) + (i > 1 ? Math.PI / 2 : 0)) * 0.7 * k; });
    this.tail.rotation.y = Math.sin(this.ph * 1.5) * 0.4;
    this.head.rotation.z = e.atk && e.atk.phase === 'wind' ? -0.25 : Math.sin(this.ph * 0.5) * 0.05;
    this.mat.emissive = new THREE.Color(e.hitFlash > 0 ? 0x777777 : 0);
    const al = e.alpha ? e.alpha() : 1; this.root.visible = al > 0.05; this.root.scale.setScalar(e.dead ? Math.max(0.01, 1 - e.deathT * 2) : 1);
  }
  dispose() { R3.scene.remove(this.root); }
}

// ---------- marcador simple para lo que aún no tiene modelo ----------
export class Placeholder {
  constructor(e) {
    const col = e.ghost ? 0x9fdcff : 0x302020;
    this.root = new THREE.Mesh(new THREE.CapsuleGeometry(e.r * S, e.r * S * 2.2, 4, 8), new THREE.MeshStandardMaterial({ color: col, emissive: e.ghost ? 0x2a6a8a : 0, transparent: !!e.ghost, opacity: e.ghost ? 0.5 : 1 }));
    this.root.castShadow = true; R3.scene.add(this.root);
  }
  sync(e) { this.root.position.set(e.x * S, groundH(e.x, e.y) + e.r * S * 2.1, e.y * S); this.root.visible = !e.dead || e.deathT < 0.5; }
  dispose() { R3.scene.remove(this.root); }
}

// ---------- la mula (hecha con primitivas, como el perro) ----------
export class Mula extends Perro {
  constructor() {
    super();
    const hide = new THREE.MeshStandardMaterial({ color: 0x5a4430, roughness: 0.95 });
    this.root.traverse((o) => { if (o.isMesh) o.material = hide; });
    this.mat = hide;
    for (const g of this.eyes) g.visible = false;
    for (const z of [0.06, -0.06]) { const ear = new THREE.Mesh(new THREE.ConeGeometry(0.035, 0.26, 4), hide); ear.position.set(-0.04, 0.2, z); ear.rotation.x = z > 0 ? 0.25 : -0.25; this.head.add(ear); }
    const saddle = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.08, 0.36), new THREE.MeshStandardMaterial({ color: 0x8a2a1a, roughness: 0.8 })); saddle.position.set(0, 0.74, 0); this.root.add(saddle);
    const mane = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.06, 0.04), new THREE.MeshStandardMaterial({ color: 0x1a120c })); mane.position.set(0.36, 0.8, 0); mane.rotation.z = -0.6; this.root.add(mane);
  }
  sync(e, dt) {
    super.sync(e, dt);
    this.root.scale.setScalar(1.9);
    this.root.visible = true;
  }
}

// ---------- la cabra perdida ----------
export class Cabra extends Perro {
  constructor() {
    super();
    const fur = new THREE.MeshStandardMaterial({ color: 0xe8e2d4, roughness: 0.95 }), horn = new THREE.MeshStandardMaterial({ color: 0x5a4a3a, roughness: 0.6 });
    this.root.traverse((o) => { if (o.isMesh) o.material = fur; });
    this.mat = fur;
    for (const g of this.eyes) g.visible = false;
    for (const z of [0.05, -0.05]) { const h = new THREE.Mesh(new THREE.ConeGeometry(0.025, 0.2, 5), horn); h.position.set(-0.05, 0.16, z); h.rotation.z = 0.7; this.head.add(h); }
    const beard = new THREE.Mesh(new THREE.ConeGeometry(0.03, 0.1, 4), fur); beard.position.set(0.15, -0.1, 0); beard.rotation.z = Math.PI; this.head.add(beard);
  }
  sync(e, dt) { super.sync(e, dt); this.root.scale.setScalar(0.85); this.root.visible = true; }
}
