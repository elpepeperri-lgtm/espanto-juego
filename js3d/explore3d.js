// Mundo abierto en 3D: objetos para recoger, huellas de la Patasola, HUD de exploración y mapa con niebla
import * as THREE from 'three';
import { G } from '../js/state.js';
import { Icons } from '../js/icons.js';
import { M, ZONES, PATHS } from '../js/vereda.js';
import { Explore, SPOTS } from '../js/explore.js';
import { S, R3 } from './scene3d.js';
import { CAM, toScreen } from './camera3d.js';
import { glowTexture } from './tex.js';
import { Hen } from './animals3d.js';
import { CUENTO_POS, Cuento } from '../js/cuento.js';
import { TEJO } from '../js/tejo.js';
import { MESA } from '../js/fiesta.js';
import { MIRADORES } from '../js/mirador.js';
import { Viaje } from '../js/viaje.js';
import { Sparks } from './fx3d.js';
import { mergeStatic, groundPatch, groundLightMat } from './world3d.js';
import { mergeGeometries } from '../lib/three/examples/jsm/utils/BufferGeometryUtils.js';

// ---------- objetos en el mundo (una malla instanciada por tipo) ----------
const meshes = {};
const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), v = new THREE.Vector3(), sc = new THREE.Vector3();
export function initItems3d() {
  const defs = {
    oil: [new THREE.CylinderGeometry(0.09, 0.12, 0.34, 8), new THREE.MeshStandardMaterial({ color: 0xffa040, emissive: 0xff7a10, emissiveIntensity: 1.2, roughness: 0.3 })],
    herb: [new THREE.IcosahedronGeometry(0.16, 0), new THREE.MeshStandardMaterial({ color: 0x5fd36a, emissive: 0x2a8a30, emissiveIntensity: 1.0, roughness: 0.6 })],
    coin: [(() => { const b = new THREE.SphereGeometry(0.1, 10, 8); b.scale(0.75, 1, 0.55); return b; })(), new THREE.MeshStandardMaterial({ color: 0xd8442e, emissive: 0x801a10, emissiveIntensity: 0.7, roughness: 0.35 })],
    vela: [new THREE.CylinderGeometry(0.05, 0.05, 0.3, 8), new THREE.MeshStandardMaterial({ color: 0xf4ecd8, emissive: 0xffb050, emissiveIntensity: 0.8 })],
    chest: [new THREE.BoxGeometry(0.9, 0.55, 0.6), new THREE.MeshStandardMaterial({ color: 0x6a4424, emissive: 0x403010, emissiveIntensity: 0.6, roughness: 0.7 })],
  };
  for (const k in defs) {
    const list = Explore.items.filter((i) => i.type === k);
    const im = new THREE.InstancedMesh(defs[k][0], defs[k][1], Math.max(1, list.length));
    im.count = list.length; im.frustumCulled = false;
    R3.scene.add(im);
    meshes[k] = { im, list };
  }
  // halo dorado sobre el cofre para que se vea desde lejos
  const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture(), color: 0xffc860, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true }));
  halo.scale.set(2.2, 2.2, 1); R3.scene.add(halo); meshes.halo = halo;
}
export function updateItems3d() {
  const R = G.run, W = G.world, t = G.realTime;
  for (const k of ['oil', 'herb', 'coin', 'chest', 'vela']) {
    const { im, list } = meshes[k];
    list.forEach((it, i) => {
      const gone = R && R.picked.has(it.id);
      const h = W.height(it.x, it.y);
      v.set(it.x / M, h + (k === 'chest' ? 0.28 : 0.45 + Math.sin(t * 2 + it.id) * 0.08), it.y / M);
      q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), k === 'chest' ? 0.6 : t * 2 + it.id);
      const s = gone ? 0 : 1;

      sc.set(s, s, s); m4.compose(v, q, sc); im.setMatrixAt(i, m4);
    });
    im.instanceMatrix.needsUpdate = true;
  }
  const ch = meshes.chest.list[0];
  meshes.halo.visible = !!ch && !(R && R.picked.has(ch.id));
  if (ch) { meshes.halo.position.set(ch.x / M, W.height(ch.x, ch.y) + 1.2, ch.y / M); meshes.halo.material.opacity = 0.5 + 0.3 * Math.sin(t * 3); }
}

// ---------- piedras del remolino: suben del fondo del río ----------
let stones = null, lastFord = null, fordK = 0;
export function updateFord3d(dt) {
  if (!stones) {
    const g = new THREE.CylinderGeometry(0.55, 0.7, 0.5, 9);
    stones = new THREE.InstancedMesh(g, new THREE.MeshStandardMaterial({ color: 0x5a5c58, roughness: 0.8 }), 100);
    stones.count = 0; stones.frustumCulled = false; stones.receiveShadow = true; R3.scene.add(stones);
  }
  const F = G.ford;
  if (F) lastFord = F;
  fordK = Math.max(0, Math.min(1, fordK + (F ? dt * 2 : -dt * 1.5)));
  const L = lastFord;
  if (!L || fordK <= 0) { stones.count = 0; return; }
  const W = G.world, n = Math.min(100, L.pts.length);
  for (let i = 0; i < n; i++) {
    const p = L.pts[i], j = Math.sin(i * 12.9) * 0.25;
    const wy = L.lift - 0.85;
    const k = Math.max(0, Math.min(1, fordK * 1.6 - (i / n) * 0.6));
    v.set(p.x / M + j, wy + 0.55 * k + 0.3 + Math.sin(G.realTime * 3 + i) * 0.03 - (1 - k) * 0.8, p.y / M - j);
    q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), i);
    sc.set(1, 1, 1); m4.compose(v, q, sc); stones.setMatrixAt(i, m4);
  }
  stones.count = n; stones.instanceMatrix.needsUpdate = true;
}

// ---------- trapiche: losas, puerta y dobles ----------
let trap = null;
export function updateTrapiche3d() {
  const W = G.world, X = Explore;
  if (!trap) {
    trap = { plates: [], doubles: [] };
    for (const p of X.plates || []) {
      const m = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.85, 0.15, 12), new THREE.MeshStandardMaterial({ color: 0x5a5650, emissive: 0x6a2aa0, emissiveIntensity: 0, roughness: 0.8 }));
      m.position.set(p.x / M, W.height(p.x, p.y) + 0.05, p.y / M); m.receiveShadow = true; R3.scene.add(m); trap.plates.push(m);
    }
    const d = X.door;
    if (d) {
      const g = new THREE.Group(), wood = new THREE.MeshStandardMaterial({ color: 0x4a3420, roughness: 0.9 });
      for (let i = 0; i < 5; i++) { const b = new THREE.Mesh(new THREE.BoxGeometry(0.4, 2.2, 0.18), wood); b.position.set(-0.85 + i * 0.42, 1.1, 0); b.castShadow = true; g.add(b); }
      const bar = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.16, 0.22), wood); bar.position.y = 1.5; g.add(bar);
      g.position.set(d.x / M, W.height(d.x, d.y), d.y / M); R3.scene.add(g); trap.door = g;
    }
    for (let i = 0; i < 3; i++) {
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture(), color: 0xb070ff, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true }));
      sp.scale.set(1.2, 2, 1); sp.visible = false; R3.scene.add(sp); trap.doubles.push(sp);
    }
  }
  (X.plates || []).forEach((p, i) => { trap.plates[i].material.emissiveIntensity = p.on ? 1.4 : 0.15 + 0.1 * Math.sin(G.realTime * 2 + i); });
  if (trap.door) { const open = X.door && X.door.open; trap.door.position.y += ((open ? -2.4 : 0) + W.height(X.door.x, X.door.y) - trap.door.position.y) * 0.05; }
  const D = G.doubles;
  trap.doubles.forEach((sp, i) => {
    const d = D && D[i];
    sp.visible = !!d && d.t >= 0;
    if (d) sp.position.set(d.x / M, W.height(d.x, d.y) + 1, d.y / M);
  });
}

// ---------- puertas con ataque robado, cerca y tumbas del cementerio, boca de la cueva ----------
let props = null;
export function updateProps3d() {
  const W = G.world, X = Explore;
  if (!props) {
    props = { gates: [] };
    const wood = new THREE.MeshStandardMaterial({ color: 0x4a3420, roughness: 0.9 }), stone = new THREE.MeshStandardMaterial({ color: 0x5c5a54, roughness: 0.9 });
    const moss = new THREE.MeshStandardMaterial({ color: 0x4a5a3a, roughness: 0.95 });
    for (const g of X.gates2 || []) {
      const grp = new THREE.Group(), o = g.obj;
      if (g.key === 'muro') for (let i = 0; i < 7; i++) { const r = new THREE.Mesh(new THREE.DodecahedronGeometry(0.45 + (i % 3) * 0.12, 0), i % 2 ? moss : stone); r.position.set(-0.9 + (i % 4) * 0.6, 0.4 + Math.floor(i / 4) * 0.7, (i % 2) * 0.2); r.castShadow = true; grp.add(r); }
      else { for (let i = 0; i < 4; i++) { const b = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.22, 0.12), wood); b.position.set(0, 0.4 + i * 0.4, 0); b.rotation.z = (i % 2 ? 0.25 : -0.25); b.castShadow = true; grp.add(b); } }
      grp.position.set(o.x / M, W.height(o.x, o.y), o.y / M); grp.rotation.y = Math.atan2(o.x - (g.key === 'muro' ? SPOTS.santuario.x : SPOTS.cementerio.x), o.y - (g.key === 'muro' ? SPOTS.santuario.y : SPOTS.cementerio.y));
      R3.scene.add(grp); props.gates.push({ g, grp, y0: grp.position.y });
    }
    // cerca del cementerio (postes) y tumbas con cruces
    const fence = W.objs.filter((o) => o.type === 'cerca');
    const post = new THREE.InstancedMesh(new THREE.BoxGeometry(0.14, 1.3, 0.14), wood, Math.max(1, fence.length));
    const m = new THREE.Matrix4();
    fence.forEach((o, i) => { m.makeTranslation(o.x / M, W.height(o.x, o.y) + 0.65, o.y / M); post.setMatrixAt(i, m); });
    post.castShadow = true; R3.scene.add(post);
    const C = SPOTS.cementerio, graves = [];
    for (let i = 0; i < 14; i++) { const a = i * 2.4, r = 2 + (i % 4) * 1.3; graves.push([C.x + Math.cos(a) * r * M, C.y + 2 * M + Math.sin(a) * r * M * 0.7, a]); }
    const vert = new THREE.InstancedMesh(new THREE.BoxGeometry(0.12, 0.9, 0.08), wood, graves.length), hor = new THREE.InstancedMesh(new THREE.BoxGeometry(0.5, 0.1, 0.08), wood, graves.length);
    const mound = new THREE.InstancedMesh(new THREE.SphereGeometry(0.6, 8, 4, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x3a3026, roughness: 1 }), graves.length);
    graves.forEach(([x, y, a], i) => {
      const h = W.height(x, y), q2 = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), a * 0.3 + (i % 3 - 1) * 0.15);
      m.compose(new THREE.Vector3(x / M, h + 0.45, y / M - 0.6), q2, new THREE.Vector3(1, 1, 1)); vert.setMatrixAt(i, m);
      m.compose(new THREE.Vector3(x / M, h + 0.62, y / M - 0.6), q2, new THREE.Vector3(1, 1, 1)); hor.setMatrixAt(i, m);
      m.compose(new THREE.Vector3(x / M, h - 0.05, y / M), q2, new THREE.Vector3(0.9, 0.5, 1.4)); mound.setMatrixAt(i, m);
    });
    vert.castShadow = hor.castShadow = true; R3.scene.add(vert, hor, mound);
    // plaza: banco del abuelo, yunque del herrero, gallinas y el perro del pueblo
    const woodB = new THREE.MeshStandardMaterial({ color: 0x6a4a2a, roughness: 0.9 });
    const bench = new THREE.Group();
    const seat = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.08, 0.4), woodB); seat.position.y = 0.45; bench.add(seat);
    const back = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.4, 0.06), woodB); back.position.set(0, 0.75, -0.2); bench.add(back);
    for (const sx of [-0.7, 0.7]) for (const sz of [-0.15, 0.15]) { const l = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.45, 0.07), woodB); l.position.set(sx, 0.22, sz); bench.add(l); }
    const bS = SPOTS.banco; bench.position.set(bS.x / M, W.height(bS.x, bS.y), bS.y / M); bench.rotation.y = Math.PI / 2 - bS.face;
    bench.position.x -= Math.cos(bS.face) * 0.18; bench.position.z -= Math.sin(bS.face) * 0.18;
    bench.traverse((o) => { if (o.isMesh) o.castShadow = true; }); R3.scene.add(bench);
    const hS = SPOTS.herrero;
    const anvil = new THREE.Group(); const iron = new THREE.MeshStandardMaterial({ color: 0x2a2a2a, metalness: 0.7, roughness: 0.4 });
    const top = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.12, 0.2), iron); top.position.y = 0.55; anvil.add(top);
    const horn = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.25, 8), iron); horn.rotation.z = -Math.PI / 2; horn.position.set(0.37, 0.55, 0); anvil.add(horn);
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.2, 0.5, 8), woodB); base.position.y = 0.25; anvil.add(base);
    anvil.position.set(hS.x / M + Math.cos(hS.face) * 0.8, W.height(hS.x, hS.y), hS.y / M + Math.sin(hS.face) * 0.8); anvil.traverse((o) => { if (o.isMesh) o.castShadow = true; }); R3.scene.add(anvil);
    props.hens = [];
    for (let i = 0; i < 7; i++) props.hens.push({ c: new Hen(i % 3 === 1), x: SPOTS.gallinas.x + (Math.random() - 0.5) * 3 * M, y: SPOTS.gallinas.y + (Math.random() - 0.5) * 3 * M, a: Math.random() * 6, t: Math.random() * 3, mode: 'pica', timer: Math.random() * 2 });
    // cerca de madera del potrero (postes y dos travesaños)
    const PT = SPOTS.potrero, sideL = 8, potF = [];
    for (let k = 0; k < 4; k++) for (let i = 0; i <= 8; i++) { const t = i / 8 * 2 - 1; const [fx, fz] = [[t, -1], [1, t], [-t, 1], [-1, -t]][k]; if (k === 2 && Math.abs(t) < 0.15) continue; potF.push([PT.x / M + fx * sideL, PT.y / M + fz * sideL, k]); }
    const postG = new THREE.CylinderGeometry(0.06, 0.07, 1.2, 6); postG.translate(0, 0.6, 0);
    const posts = new THREE.InstancedMesh(postG, woodB, potF.length), railG = new THREE.BoxGeometry(2.05, 0.07, 0.05), rails = new THREE.InstancedMesh(railG, woodB, potF.length * 2);
    let ri = 0; const mq = new THREE.Quaternion(), mv = new THREE.Vector3(1, 1, 1);
    potF.forEach(([x, z, k], i) => {
      const y = W.height(x * M, z * M); m.compose(new THREE.Vector3(x, y, z), mq.identity(), mv); posts.setMatrixAt(i, m);
      const nxt = potF[i + 1]; if (!nxt || nxt[2] !== k) return;
      const mx = (x + nxt[0]) / 2, mz = (z + nxt[1]) / 2, ang = Math.atan2(nxt[1] - z, nxt[0] - x);
      for (const hy of [0.45, 0.9]) { m.compose(new THREE.Vector3(mx, W.height(mx * M, mz * M) + hy, mz), mq.setFromAxisAngle(new THREE.Vector3(0, 1, 0), -ang), mv); rails.setMatrixAt(ri++, m); }
    });
    rails.count = ri; posts.castShadow = rails.castShadow = true; R3.scene.add(posts, rails);
    // ---- vida del pueblo: matas en ventanas, cántaros, bultos, ropa colgada, la tienda con mesas, cercas y faroles ----
    const life = new THREE.Group(), PZ = ZONES.pueblo;
    const clay = new THREE.MeshStandardMaterial({ color: 0xa8582e, roughness: 0.8 }), sack = new THREE.MeshStandardMaterial({ color: 0xb8a070, roughness: 1 });
    const leafM = new THREE.MeshStandardMaterial({ color: 0x3a7a32, roughness: 0.9 }), flowR = new THREE.MeshStandardMaterial({ color: 0xd8203a, roughness: 0.7 }), flowY = new THREE.MeshStandardMaterial({ color: 0xf0c020, roughness: 0.7 });
    const R = (a) => { const v = Math.sin(a * 91.7) * 43758.5; return v - Math.floor(v); };
    W.houses.forEach((h, hi) => {
      const hx = h.x / M, hz = h.y / M, rot = Math.atan2(PZ.x - hx, PZ.y - hz), hy = W.height(h.x, h.y), w = h.w, d = h.d;
      const g = new THREE.Group(); g.position.set(hx, hy, hz); g.rotation.y = rot;
      for (const sx of [-1, 1]) {
        const box = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.18, 0.24), woodB); box.position.set(sx * w * 0.28, 1.0, d / 2 + 0.14); g.add(box);
        for (let k = 0; k < 4; k++) { const lf = new THREE.Mesh(new THREE.IcosahedronGeometry(0.13, 0), leafM); lf.position.set(sx * w * 0.28 - 0.33 + k * 0.22, 1.18, d / 2 + 0.16); g.add(lf); const fl = new THREE.Mesh(new THREE.IcosahedronGeometry(0.05, 0), k % 2 ? flowR : flowY); fl.position.set(sx * w * 0.28 - 0.3 + k * 0.22, 1.29, d / 2 + 0.22); g.add(fl); }
      }
      // cántaros y bultos junto a la puerta
      for (let k = 0; k < 2 + (hi % 2); k++) {
        const pot = new THREE.Mesh(new THREE.SphereGeometry(0.22, 10, 8), clay); pot.scale.set(1, 1.15, 1); pot.position.set(0.9 + k * 0.45, 0.25, d / 2 + 0.45 + R(hi + k) * 0.3); g.add(pot);
        const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.1, 0.12, 8), clay); neck.position.set(pot.position.x, 0.53, pot.position.z); g.add(neck);
      }
      if (hi % 2 === 0) for (let k = 0; k < 2; k++) { const sk = new THREE.Mesh(new THREE.SphereGeometry(0.3, 8, 6), sack); sk.scale.set(1, 0.75, 0.8); sk.position.set(-1.2 - k * 0.55, 0.22, d / 2 + 0.5); g.add(sk); }
      // cerca de madera a un lado de la casa
      if (hi % 3 !== 1) for (let k = 0; k < 5; k++) { const pst = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 1.0, 5), woodB); pst.position.set(w / 2 + 0.6, 0.5, d / 2 - k * 1.3); g.add(pst); if (k) for (const yy of [0.4, 0.8]) { const rl = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.06, 1.3), woodB); rl.position.set(w / 2 + 0.6, yy, d / 2 - k * 1.3 + 0.65); g.add(rl); } }
      // ropa colgada en la casa 6
      if (hi === 6) {
        for (const zz of [-1.6, 1.6]) { const pp = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.05, 1.9, 5), woodB); pp.position.set(-w / 2 - 1.4, 0.95, zz); g.add(pp); }
        const rope = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 3.2, 3), woodB); rope.rotation.x = Math.PI / 2; rope.position.set(-w / 2 - 1.4, 1.84, 0); g.add(rope);
        const cols = [0xd84a3a, 0xf0ece0, 0x3a6a9a, 0xe0c040, 0x6a3a7a];
        cols.forEach((col, k) => { const cl = new THREE.Mesh(new THREE.PlaneGeometry(0.45, 0.55 + (k % 2) * 0.2), new THREE.MeshStandardMaterial({ color: col, side: THREE.DoubleSide, roughness: 1 })); cl.position.set(-w / 2 - 1.4, 1.55 - (k % 2) * 0.1, -1.2 + k * 0.6); cl.rotation.y = Math.PI / 2; cl.userData.cloth = true; g.add(cl); });
      }
      // la tienda (casa 1): mesas y bancos afuera, cajones con frutas
      if (hi === 1) {
        for (const tx of [-1.6, 1.6]) {
          const top = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.06, 0.8), woodB); top.position.set(tx, 0.75, d / 2 + 2.2); g.add(top);
          for (const lx of [-0.5, 0.5]) for (const lz of [-0.3, 0.3]) { const lg = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.75, 0.06), woodB); lg.position.set(tx + lx, 0.37, d / 2 + 2.2 + lz); g.add(lg); }
          for (const bz of [-0.75, 0.75]) { const bn = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.06, 0.3), woodB); bn.position.set(tx, 0.45, d / 2 + 2.2 + bz); g.add(bn); }
        }
        for (let k = 0; k < 3; k++) { const cr = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.3, 0.4), woodB); cr.position.set(-0.9 + k * 0.6, 0.15, d / 2 + 0.6); g.add(cr); for (let f = 0; f < 4; f++) { const fr = new THREE.Mesh(new THREE.SphereGeometry(0.07, 6, 5), k === 0 ? flowY : k === 1 ? flowR : leafM); fr.position.set(-0.9 + k * 0.6 + (f % 2 - 0.5) * 0.18, 0.33, d / 2 + 0.6 + (f > 1 ? 0.1 : -0.1)); g.add(fr); } }
      }
      life.add(g);
    });
    // faroles de calle alrededor de la plaza: poste de hierro con base, brazo curvo y farol de vidrio con techo
    // de cuatro aguas. De noche: llama que brilla, halo moderado y un círculo de luz cálida en el suelo.
    props.lamps = [];
    const ironL = new THREE.MeshStandardMaterial({ color: 0x1c1a18, metalness: 0.7, roughness: 0.45 });
    const glassL = new THREE.MeshStandardMaterial({ color: 0x3a3428, emissive: 0xffa448, emissiveIntensity: 0, transparent: true, opacity: 0.55, roughness: 0.1, metalness: 0.2, depthWrite: false });
    const flameL = new THREE.MeshBasicMaterial({ color: 0x000000 });
    props.lampGlow = new THREE.SpriteMaterial({ map: glowTexture(), color: 0xffa050, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0 });
    const pools = [];
    for (let k = 0; k < 6; k++) {
      const a = k / 6 * Math.PI * 2 + 0.3, lx = PZ.x + Math.cos(a) * 11, lz = PZ.y + Math.sin(a) * 11, ly = W.height(lx * M, lz * M);
      const L = new THREE.Group(); L.position.set(lx, ly, lz); L.rotation.y = -a + Math.PI; // el brazo apunta hacia la plaza
      const add = (geo, mat, x, y, z, rx = 0, rz = 0) => { const o = new THREE.Mesh(geo, mat); o.position.set(x, y, z); o.rotation.set(rx, 0, rz); L.add(o); return o; };
      add(new THREE.CylinderGeometry(0.16, 0.2, 0.35, 8), ironL, 0, 0.17, 0);          // base
      add(new THREE.CylinderGeometry(0.11, 0.13, 0.12, 8), ironL, 0, 0.4, 0);
      add(new THREE.CylinderGeometry(0.045, 0.065, 3.1, 8), ironL, 0, 1.9, 0);          // poste
      add(new THREE.SphereGeometry(0.07, 8, 6), ironL, 0, 3.47, 0);                     // remate
      // brazo curvo: sale de la punta del poste y baja hasta el gancho del farol
      add(new THREE.TorusGeometry(0.55, 0.024, 5, 12, Math.PI / 2), ironL, 0, 2.9, 0);
      add(new THREE.CylinderGeometry(0.012, 0.012, 0.1, 4), ironL, 0.55, 2.86, 0);    // gancho
      const hx = 0.55, hy = 2.47;
      add(new THREE.ConeGeometry(0.2, 0.16, 4), ironL, hx, hy + 0.27, 0).rotation.y = Math.PI / 4;   // techo
      add(new THREE.BoxGeometry(0.27, 0.025, 0.27), ironL, hx, hy + 0.19, 0);
      add(new THREE.BoxGeometry(0.22, 0.03, 0.22), ironL, hx, hy - 0.17, 0);
      add(new THREE.ConeGeometry(0.06, 0.08, 4), ironL, hx, hy - 0.22, 0, Math.PI);
      for (const [px, pz] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) add(new THREE.BoxGeometry(0.018, 0.36, 0.018), ironL, hx + px * 0.1, hy, pz * 0.1); // marco
      const gl = add(new THREE.BoxGeometry(0.19, 0.34, 0.19), glassL, hx, hy, 0); gl.userData.keep = true;
      const fl = add(new THREE.SphereGeometry(0.035, 6, 5), flameL, hx, hy - 0.04, 0); fl.scale.y = 1.6; fl.userData.keep = true;
      L.updateMatrixWorld(true);
      const head = new THREE.Vector3(hx, hy, 0).applyMatrix4(L.matrixWorld);
      life.add(L);
      props.lamps.push(head.clone());
      const gw = new THREE.Sprite(props.lampGlow); gw.position.copy(head); gw.scale.set(0.9, 0.9, 1); R3.scene.add(gw);
      pools.push(groundPatch(head.x - 4.2, head.z - 4.2, 8.4, 0, 0, 8.4, 8, 8));
    }
    glassL.userData.keep = true; props.lampGlass = glassL; props.lampFlame = flameL;
    props.poolMat = groundLightMat('pool', 0xffb46a);
    const poolMesh = new THREE.Mesh(mergeGeometries(pools), props.poolMat); poolMesh.renderOrder = 1; poolMesh.frustumCulled = false; R3.scene.add(poolMesh);
    props.lampLights = [0, 1, 2].map(() => { const l = new THREE.PointLight(0xffa050, 0, 12, 2); R3.scene.add(l); return l; });
    props.clothes = [];
    life.traverse((o) => { if (o.userData && o.userData.cloth) props.clothes.push(o); if (o.isMesh) o.castShadow = true; });
    const merged = mergeStatic(life, (m) => m.userData.keep || m.side === THREE.DoubleSide);
    R3.scene.add(merged);
    props.clothes = []; merged.traverse((o) => { if (o.isMesh && o.material.side === THREE.DoubleSide && o.geometry.type === 'PlaneGeometry') props.clothes.push(o); });
    // la cueva: bóveda de roca con entrada, cristales que brillan y estalagmitas
    const CV = SPOTS.cueva, ch = W.height(CV.x, CV.y), gap = G.caveGap ?? 2.6;
    const rockT = new THREE.MeshStandardMaterial({ color: 0x3a3632, roughness: 0.95, side: THREE.DoubleSide, flatShading: true });
    const domeG = new THREE.SphereGeometry(9.6, 22, 10, 0.36, Math.PI * 2 - 0.72, 0, Math.PI / 2);
    const dp = domeG.attributes.position;
    for (let i = 0; i < dp.count; i++) { const k = 1 + (Math.sin(i * 12.9898) * 43758.5453 % 1) * 0.12; dp.setXYZ(i, dp.getX(i) * k, dp.getY(i) * k, dp.getZ(i) * k); }
    domeG.computeVertexNormals();
    const dome = new THREE.Mesh(domeG, rockT); dome.scale.set(1, 0.58, 1);
    dome.position.set(CV.x / M, ch - 0.3, CV.y / M);
    dome.rotation.y = Math.atan2(Math.sin(gap), -Math.cos(gap)); dome.castShadow = true; dome.receiveShadow = true;
    R3.scene.add(dome);
    const ring = W.objs.filter((o) => o.type === 'cuevaRoca');
    const boulders = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(1.5, 0), rockT, Math.max(1, ring.length));
    ring.forEach((o, i) => { m.compose(new THREE.Vector3(o.x / M, W.height(o.x, o.y) + 0.5, o.y / M), new THREE.Quaternion().setFromEuler(new THREE.Euler(i, i * 2, 0)), new THREE.Vector3(1.1, 1.3, 1.1)); boulders.setMatrixAt(i, m); });
    boulders.castShadow = true; R3.scene.add(boulders);
    const cry = new THREE.InstancedMesh(new THREE.OctahedronGeometry(0.35, 0), new THREE.MeshStandardMaterial({ color: 0x80d8ff, emissive: 0x3080ff, emissiveIntensity: 1.6, roughness: 0.2 }), 16);
    const stal = new THREE.InstancedMesh(new THREE.ConeGeometry(0.35, 1.6, 6), rockT, 14);
    for (let i = 0; i < 16; i++) { const a = i * 2.39, r = 3 + (i % 5) * 1.1; m.compose(new THREE.Vector3(CV.x / M + Math.cos(a) * r, ch + 0.2, CV.y / M + Math.sin(a) * r), new THREE.Quaternion().setFromEuler(new THREE.Euler(0.3 * (i % 3), a, 0.2)), new THREE.Vector3(0.7, 1.4 + (i % 3) * 0.6, 0.7)); cry.setMatrixAt(i, m); }
    for (let i = 0; i < 14; i++) { const a = i * 1.7 + 0.5, r = 2 + (i % 6) * 1.2; m.compose(new THREE.Vector3(CV.x / M + Math.cos(a) * r, ch + 0.7, CV.y / M + Math.sin(a) * r), new THREE.Quaternion(), new THREE.Vector3(1, 0.7 + (i % 4) * 0.35, 1)); stal.setMatrixAt(i, m); }
    stal.castShadow = true; R3.scene.add(cry, stal);
    for (const [col, k] of [[0x3a90ff, 0], [0xa060ff, 2.5]]) { const l = new THREE.PointLight(col, 8, 9, 1.6); l.position.set(CV.x / M + Math.cos(k) * 3.5, ch + 1.2, CV.y / M + Math.sin(k) * 3.5); R3.scene.add(l); }
  }
  // la iglesia se ilumina con las velas del cura
  if (G.run && G.run.quest.cura && !props.church) {
    const c = SPOTS.cura, l = new THREE.PointLight(0xffb060, 14, 12, 1.5); l.position.set(c.x / M, W.height(c.x, c.y) + 2, c.y / M - 0.5); R3.scene.add(l);
    const g = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture(), color: 0xffc070, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0.6 }));
    g.position.copy(l.position); g.scale.set(3, 3, 1); R3.scene.add(g); props.church = l;
  }
  // ropa que se mece y faroles que se prenden de noche
  for (const [i, c] of props.clothes.entries()) c.rotation.z = Math.sin(G.realTime * 2 + i) * 0.12;
  // G.lampK: el viento del inicio los apaga (parpadean y se van)
  const nightL = G.isNight || (G.clock > 0.55 && G.clock < 0.98), lk = nightL ? (Number.isFinite(G.lampK) ? G.lampK : 1) : 0;
  props.lampGlass.emissiveIntensity = 0.9 * lk; props.lampGlow.opacity = 0.45 * lk;
  props.lampFlame.color.setRGB(Math.max(0.05, 4 * lk), Math.max(0.04, 2.2 * lk), Math.max(0.03, 0.8 * lk));
  props.poolMat.opacity += (0.55 * lk - props.poolMat.opacity) * (lk < 1 ? 0.5 : 0.05);
  if (G.player) {
    const pp = new THREE.Vector3(G.player.x / M, 0, G.player.y / M);
    const near = props.lamps.map((v, i) => [v.distanceTo(pp), i]).sort((a, b) => a[0] - b[0]);
    props.lampLights.forEach((l, k) => { const v = props.lamps[near[k][1]]; l.position.copy(v); l.intensity = 9 * lk; });
  }
  // gallinas: pican, caminan, salen corriendo si te acercas y no se meten en la gente
  const P = G.player, dtH = 0.016;
  for (const h of props.hens) {
    h.t += dtH; h.timer -= dtH;
    const dP = P ? Math.hypot(P.x - h.x, P.y - h.y) : 1e9;
    if (dP < 2.6 * M && h.mode !== 'corre') { h.mode = 'corre'; h.timer = 1.4; h.a = Math.atan2(h.y - P.y, h.x - P.x) + (Math.random() - 0.5) * 0.8; }
    if (h.timer <= 0) { h.mode = Math.random() < 0.55 ? 'pica' : 'camina'; h.timer = 1 + Math.random() * 2.5; h.a += (Math.random() - 0.5) * 2; }
    if (Math.hypot(h.x - SPOTS.gallinas.x, h.y - SPOTS.gallinas.y) > 4 * M && h.mode !== 'corre') { h.a = Math.atan2(SPOTS.gallinas.y - h.y, SPOTS.gallinas.x - h.x); h.mode = 'camina'; }
    const sp = h.mode === 'corre' ? 150 : h.mode === 'camina' ? 22 : 0;
    let nx = h.x + Math.cos(h.a) * sp * dtH, ny = h.y + Math.sin(h.a) * sp * dtH;
    // se apartan de la gente y de las otras gallinas
    for (const n of [...(G.npcs || []), ...(G.walkers || []).filter((w) => !w.hidden)]) { const dx = nx - n.x, dy = ny - n.y, d = Math.hypot(dx, dy); if (d < 22 && d > 0.01) { nx = n.x + dx / d * 22; ny = n.y + dy / d * 22; } }
    for (const o of props.hens) { if (o === h) continue; const dx = nx - o.x, dy = ny - o.y, d = Math.hypot(dx, dy); if (d < 9 && d > 0.01) { nx += dx / d * 0.5; ny += dy / d * 0.5; } }
    if (W.walkable(nx, ny)) { h.x = nx; h.y = ny; } else h.a += Math.PI;
    h.c.sync(h);
  }
  for (const p of props.gates) { const t = p.g.open ? p.y0 - 3 : p.y0; p.grp.position.y += (t - p.grp.position.y) * 0.06; p.grp.visible = p.grp.position.y > p.y0 - 2.8; }
}

// ---------- huellas de una pata (en la capa del suelo, solo con el farol) ----------
export function drawFootprints(c) {
  const P = G.player, F = G.footprints;
  if (!P || !F || (G.run && G.run.quest.kid >= 2)) return;
  const lit = P.lanternOn !== false && !P.lanternLost;
  for (const f of F) {
    const d = Math.hypot(f.x - P.x, f.y - P.y);
    if (d > 520) continue;
    const a = lit ? Math.max(0, 1 - d / 420) * 0.85 : Math.max(0, 1 - d / 90) * 0.35;
    if (a <= 0.02) continue;
    c.save(); c.translate(f.x, f.y); c.rotate(f.a + Math.PI / 2);
    c.fillStyle = `rgba(20,12,8,${a})`;
    c.beginPath(); c.ellipse(0, 0, 4.5, 8, 0, 0, Math.PI * 2); c.fill();
    c.beginPath(); c.ellipse(0, 10, 3.5, 3.5, 0, 0, Math.PI * 2); c.fill();
    c.restore();
  }
}

// ---------- HUD de exploración ----------
function ic(c, name, x, y, s, col, arg) { c.save(); c.translate(x, y); c.fillStyle = c.strokeStyle = col; Icons[name](c, s, arg); c.restore(); }
function bubble(c, x, y, u, draw) {
  c.fillStyle = 'rgba(12,16,26,0.75)'; c.strokeStyle = 'rgba(255,255,255,0.5)'; c.lineWidth = 1.5;
  c.beginPath(); c.arc(x, y, 15 * u, 0, Math.PI * 2); c.fill(); c.stroke();
  c.beginPath(); c.moveTo(x - 4 * u, y + 13 * u); c.lineTo(x, y + 21 * u); c.lineTo(x + 4 * u, y + 13 * u); c.fill();
  draw(x, y);
}
export function drawExploreHUD(c) {
  const L = G.layout, u = L.u, P = G.player, R = G.run;
  if (!P || !R) return;
  // aceite del farol (debajo del aguante)
  const hx = L.hud.x, hy = L.hud.y + 38 * u;
  const ok = P.oil > 20 || Math.sin(G.realTime * 8) > 0;
  ic(c, 'drop', hx + 6 * u, hy + 3 * u, 7 * u, ok ? '#ffa848' : '#ff5030');
  c.fillStyle = 'rgba(0,0,0,0.55)'; c.fillRect(hx + 18 * u, hy, 90 * u, 6 * u);
  c.fillStyle = P.oil > 20 ? '#e8902a' : '#d04020'; c.fillRect(hx + 18 * u, hy, 90 * u * (P.oil / 100), 6 * u);
  // monedas (el número grande de arriba a la derecha)
  const rx = G.W - L.safe.r - 16 * u, ry = L.safe.t + 22 * u;
  const digitsW = String(R.score).length * 14 * u;
  ic(c, 'coin', rx - digitsW - 14 * u, ry, 9 * u, '#e0703a');
  // reloj: sol o luna en un arco
  const cx = G.W / 2, cy = L.safe.t + 20 * u, ang = Math.PI + G.clock * Math.PI * 2;
  c.strokeStyle = 'rgba(255,255,255,0.18)'; c.lineWidth = 2; c.beginPath(); c.arc(cx, cy + 10 * u, 22 * u, Math.PI, 0); c.stroke();
  const night = G.isNight, k = night ? (G.clock - 0.6) / 0.37 : ((G.clock + 0.03) % 1) / 0.63;
  const a2 = Math.PI + Math.max(0, Math.min(1, k)) * Math.PI;
  const mcol = G.fullMoon ? '#fff0b0' : G.animasNight ? '#8ff0ff' : '#cfd8ff';
  const mx2 = cx + Math.cos(a2) * 22 * u, my2 = cy + 10 * u + Math.sin(a2) * 22 * u;
  if (night && G.fullMoon) { c.fillStyle = mcol; c.beginPath(); c.arc(mx2, my2, 6.5 * u, 0, Math.PI * 2); c.fill(); }
  else ic(c, night ? 'moon' : 'sun', mx2, my2, 6 * u, night ? mcol : '#ffd060');
  // persecución: calavera roja y el pueblo late (corre al pueblo o aguanta hasta el sol)
  if (R.hunt && !R.hunt.dead) {
    const k = 0.5 + 0.5 * Math.sin(G.realTime * 7);
    ic(c, 'skull', cx - 34 * u, cy + 10 * u, (6 + k * 2) * u, `rgba(255,70,60,${0.7 + 0.3 * k})`);
    ic(c, 'home', cx + 34 * u, cy + 10 * u, (6 + k * 2) * u, `rgba(255,215,120,${0.6 + 0.4 * k})`);
    c.strokeStyle = `rgba(160,0,10,${0.18 + 0.12 * k})`; c.lineWidth = 26; c.strokeRect(0, 0, G.W, G.H);
  }
  if (G.savedT > 0) { c.globalAlpha = Math.min(1, G.savedT); ic(c, 'home', cx, cy + 34 * u, 6 * u, '#ffd27a'); c.globalAlpha = 1; }
  // gente: burbujas con íconos
  const q = R.quest;
  for (const n of Explore.npcs) {
    const p = toScreen(n.x, n.y, n.kid ? 1.5 : 2.3);
    if (!p || !p.on || Math.hypot(n.x - P.x, n.y - P.y) > 30 * M) continue;
    if (n.id === 'madre' && q.kid < 3) bubble(c, p.x, p.y - 10 * u, u, (x, y) => { ic(c, 'kid', x, y, 8 * u, '#ffe2a8'); });
    if (n.id === 'madre' && q.kid >= 3) bubble(c, p.x, p.y - 10 * u, u, (x, y) => { ic(c, 'heart', x, y, 7 * u, '#ff6070'); });
    if (n.id === 'kid' && q.kid < 2 && Math.hypot(n.x - P.x, n.y - P.y) < 14 * M) bubble(c, p.x, p.y - 10 * u, u, (x, y) => { ic(c, 'skull', x, y, 7 * u, '#ff8070'); });
    if (n.id === 'herrero' && n.offer) bubble(c, p.x, p.y - 10 * u, u, (x, y) => { ic(c, n.offer.which === 'filo' ? 'machete' : 'heart', x - 5 * u, y, 6 * u, n.offer.which === 'filo' ? '#e8eef8' : '#ff6070'); ic(c, 'coin', x + 6 * u, y, 5 * u, R.score >= n.offer.cost ? '#ffd060' : 'rgba(255,208,96,0.35)'); });
    if (n.id === 'curandera' && n.offer) bubble(c, p.x, p.y - 10 * u, u, (x, y) => { ic(c, n.offer.which === 'reflejo' ? 'eye' : 'drop', x - 5 * u, y, 6 * u, n.offer.which === 'reflejo' ? '#8fe8ff' : '#70e080'); ic(c, 'coin', x + 6 * u, y, 5 * u, R.score >= n.offer.cost ? '#ffd060' : 'rgba(255,208,96,0.35)'); });
    if (n.id === 'falsa' && Math.hypot(n.x - P.x, n.y - P.y) < 20 * M) bubble(c, p.x, p.y - 10 * u, u, (x, y) => { ic(c, 'kid', x, y, 8 * u, '#ffe2a8'); });
    if (n.id === 'cabrera') bubble(c, p.x, p.y - 10 * u, u, (x, y) => { ic(c, (q.cabra || 0) >= 2 ? 'heart' : 'goat', x, y, 7 * u, (q.cabra || 0) >= 2 ? '#ff6070' : '#f0e8d8'); });
    if (n.id === 'cura') bubble(c, p.x, p.y - 10 * u, u, (x, y) => {
      if (q.cura) { ic(c, 'heart', x, y, 7 * u, '#ff6070'); return; }
      ic(c, 'candle', x, y - 2 * u, 6 * u, '#ffe2a8');
      for (let k = 0; k < 5; k++) { c.fillStyle = k < (q.velas || 0) ? '#ffd27a' : 'rgba(255,255,255,0.25)'; c.beginPath(); c.arc(x + (k - 2) * 5 * u, y + 9 * u, 1.6 * u, 0, Math.PI * 2); c.fill(); }
    });
    if (n.id === 'tendero') bubble(c, p.x, p.y - 10 * u, u, (x, y) => { ic(c, 'drop', x - 5 * u, y, 6 * u, '#ffa848'); ic(c, 'coin', x + 6 * u, y, 5 * u, '#ffd060'); });
  }
  // enojo de la Madremonte: hoja que se pone roja
  if (!q.madre && (R.anger || 0) > 0.2) {
    const k = Math.min(1, R.anger / 6), pl = k > 0.65 ? 0.5 + 0.5 * Math.sin(G.realTime * 8) : 0;
    ic(c, 'roots', cx + 60 * u, cy + 10 * u, (6 + k * 3 + pl * 2) * u, `rgb(${120 + k * 135},${200 - k * 150},${80 - k * 40})`);
  }
  // compra y descanso: anillo de progreso
  const prog = (t, T, col, name, x, y) => {
    c.strokeStyle = col; c.lineWidth = 4; c.beginPath(); c.arc(x, y, 18 * u, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * Math.min(1, t / T)); c.stroke();
    ic(c, name, x, y, 8 * u, col);
  };
  const pp = toScreen(P.x, P.y, 2.4);
  if (pp && R.restT > 0.15) prog(R.restT, 1.6, '#ffb060', 'home', pp.x, pp.y);
  if (pp && R.healT > 0.15) prog(R.healT, 1.5, '#8fe8ff', 'eye', pp.x, pp.y);
  if (pp && R.smithT > 0.15) prog(R.smithT, 1.5, '#e8eef8', 'machete', pp.x, pp.y);
  if (pp && R.shopT > 0.15) prog(R.shopT, 1.2, '#ffd060', 'coin', pp.x, pp.y);
  // pista del salto: si ya lo tiene, el botón robado muestra el salto en gris
  const B = L.btn.stolen;
  if (G.hintAb) {
    const k = (G.realTime * 1.8) % 1;
    ic(c, G.hintAb, B.x, B.y, B.r * 0.55, '#ffe2a8');
    c.strokeStyle = `rgba(255,215,110,${1 - k})`; c.lineWidth = 3; c.beginPath(); c.arc(B.x, B.y, B.r + k * 22 * u, 0, Math.PI * 2); c.stroke();
  } else if (P.abilities && P.abilities.salto && !(P.charges > 0 && P.stolen)) ic(c, 'leap', B.x, B.y, B.r * 0.45, 'rgba(255,230,160,0.4)');
  // botón del mapa
  const MB = L.tog.map;
  c.fillStyle = 'rgba(12,16,26,0.42)'; c.beginPath(); c.arc(MB.x, MB.y, MB.r, 0, Math.PI * 2); c.fill();
  c.strokeStyle = 'rgba(255,255,255,0.26)'; c.lineWidth = 2; c.stroke();
  ic(c, 'map', MB.x, MB.y, MB.r * 0.5, 'rgba(255,255,255,0.85)');
}

// ---------- mapa ----------
let base = null, fogCv = null;
function buildBase() {
  const W = G.world, cv = document.createElement('canvas'); cv.width = 360; cv.height = 260;
  const x = cv.getContext('2d'), img = x.createImageData(360, 260);
  const ZC = { pueblo: [150, 120, 85], monte: [50, 80, 42], orilla: [70, 95, 50], cafetal: [80, 90, 45], niebla: [60, 85, 70], paramo: [120, 120, 90], rio: [95, 85, 60], cueva: [80, 75, 70], cementerio: [85, 85, 75] };
  for (let j = 0; j < 260; j++) for (let i = 0; i < 360; i++) {
    const c = W.walk[j * 360 + i], z = W.zoneAt(i * M, j * M), h = W.hgrid[j * 361 + i], hx = W.hgrid[j * 361 + i + 1];
    let col = ZC[z] || [60, 70, 50];
    const sh = 1 + (hx - h) * 0.6;
    col = col.map((v2) => v2 * sh);
    if (c === 1) col = [40, 80, 110]; else if (c === 2) col = [25, 55, 90]; else if (c === 3) col = col.map((v2) => v2 * 0.6);
    const o = (j * 360 + i) * 4; img.data[o] = col[0]; img.data[o + 1] = col[1]; img.data[o + 2] = col[2]; img.data[o + 3] = 255;
  }
  x.putImageData(img, 0, 0);
  x.strokeStyle = '#b89a6a'; x.lineWidth = 1.6; x.lineCap = 'round';
  for (const P of PATHS) { x.beginPath(); P.forEach(([px, py], i) => (i ? x.lineTo(px, py) : x.moveTo(px, py))); x.stroke(); }
  for (const o of W.objs) if (o.type === 'casa' || o.type === 'iglesia') { x.fillStyle = '#c9a070'; x.fillRect(o.x / M - 2, o.y / M - 2, 4, 4); }
  base = cv;
}
export function drawMap(c) {
  if (!base) buildBase();
  const W = G.W, H = G.H, u = G.layout.u, R = G.run, P = G.player;
  c.fillStyle = 'rgba(2,4,10,0.85)'; c.fillRect(0, 0, W, H);
  const s = Math.min((W - 60) / 360, (H - 40) / 260), ox = (W - 360 * s) / 2, oy = (H - 260 * s) / 2;
  c.imageSmoothingEnabled = true; c.drawImage(base, ox, oy, 360 * s, 260 * s);
  // niebla de lo no explorado
  // niebla suave: una imagen chica escalada con suavizado
  if (!fogCv) { fogCv = document.createElement('canvas'); fogCv.width = 90; fogCv.height = 65; }
  const fx = fogCv.getContext('2d'), fd = fx.createImageData(90, 65);
  for (let i = 0; i < 90 * 65; i++) { fd.data[i * 4] = 6; fd.data[i * 4 + 1] = 8; fd.data[i * 4 + 2] = 14; fd.data[i * 4 + 3] = R.fog[i] ? 0 : 248; }
  fx.putImageData(fd, 0, 0);
  c.drawImage(fogCv, ox, oy, 360 * s, 260 * s);
  c.strokeStyle = 'rgba(255,230,180,0.4)'; c.lineWidth = 2; c.strokeRect(ox, oy, 360 * s, 260 * s);
  const seen = (x, y) => R.fog[Math.floor(y / M / 4) * 90 + Math.floor(x / M / 4)];
  const at = (x, y) => [ox + x / M * s, oy + y / M * s];
  // pueblo y fogón
  let [x, y] = at(SPOTS.fogon.x, SPOTS.fogon.y); ic(c, 'home', x, y - 10 * u, 7 * u, '#ffd27a');
  // misión del niño
  const q = R.quest;
  if (q.kid >= 1 && q.kid < 2) { [x, y] = at(SPOTS.lair.x, SPOTS.lair.y); ic(c, 'kid', x, y, 7 * u, '#ffe2a8'); if (seen(SPOTS.lair.x, SPOTS.lair.y)) ic(c, 'skull', x + 12 * u, y - 8 * u, 6 * u, '#ff7060'); }
  if (q.kid === 2) { [x, y] = at(SPOTS.madre.x, SPOTS.madre.y); ic(c, 'kid', x, y, 7 * u, '#ffe2a8'); }
  // caminos cerrados: ícono del ataque que falta
  for (const g of G.world.gates) {
    if (!seen(g.x, g.y)) continue;
    const has = P.abilities && P.abilities[g.need];
    [x, y] = at(g.x, g.y);
    c.fillStyle = has ? 'rgba(255,215,110,0.35)' : 'rgba(0,0,0,0.6)'; c.beginPath(); c.arc(x, y, 9 * u, 0, Math.PI * 2); c.fill();
    ic(c, { salto: 'leap', remolino: 'spiral', embestida: 'charge', raices: 'roots', doble: 'twins' }[g.need] || 'star', x, y, 6 * u, has ? '#ffd76a' : 'rgba(255,255,255,0.5)');
  }
  // cofres secretos ya vistos
  if (!q.chest && seen(SPOTS.chest.x, SPOTS.chest.y)) { [x, y] = at(SPOTS.chest.x, SPOTS.chest.y); ic(c, 'star', x, y, 6 * u, '#ffd76a'); }
  if (!q.chest3 && seen(SPOTS.chest3.x, SPOTS.chest3.y)) { [x, y] = at(SPOTS.chest3.x, SPOTS.chest3.y); ic(c, 'star', x, y, 6 * u, '#ffd76a'); }
  if (!q.chest2 && seen(SPOTS.chest2.x, SPOTS.chest2.y)) { [x, y] = at(SPOTS.chest2.x, SPOTS.chest2.y); ic(c, 'star', x, y, 6 * u, '#ffd76a'); }
  if (seen(SPOTS.cueva.x, SPOTS.cueva.y)) { [x, y] = at(SPOTS.cueva.x, SPOTS.cueva.y); ic(c, q.chest5 ? 'eye' : 'star', x, y, 6 * u, q.chest5 ? 'rgba(140,200,255,0.6)' : '#9fd8ff'); }
  if (!q.chest4 && seen(SPOTS.santuario.x, SPOTS.santuario.y)) { [x, y] = at(SPOTS.santuario.x, SPOTS.santuario.y); ic(c, 'star', x, y, 6 * u, '#ffd76a'); }
  if (!q.madre && seen(SPOTS.madremonte.x, SPOTS.madremonte.y)) { [x, y] = at(SPOTS.madremonte.x, SPOTS.madremonte.y); ic(c, 'roots', x, y, 7 * u, '#7aff5a'); }
  if (!q.caiman && seen(SPOTS.caiman.x, SPOTS.caiman.y)) { [x, y] = at(SPOTS.caiman.x, SPOTS.caiman.y); ic(c, 'jaw', x, y, 7 * u, '#d0e060'); }
  if (seen(SPOTS.cementerio.x, SPOTS.cementerio.y)) { [x, y] = at(SPOTS.cementerio.x, SPOTS.cementerio.y); ic(c, 'skull', x, y, 7 * u, q.final ? 'rgba(255,255,255,0.4)' : '#c080ff'); }
  // la cabra (cuando la cabrera ya te la pidió) y velas vistas
  if (q.cabraAsk && (q.cabra || 0) < 2 && G.goat) { [x, y] = at(G.goat.x, G.goat.y); ic(c, 'goat', x, y, 6 * u, '#f0e8d8'); }
  for (const it of Explore.items) if (it.type === 'vela' && !R.picked.has(it.id) && seen(it.x, it.y)) { [x, y] = at(it.x, it.y); ic(c, 'candle', x, y, 5 * u, '#ffd27a'); }
  // recodo del Mohán
  if (!q.mohan && seen(SPOTS.mohan.x, SPOTS.mohan.y)) { [x, y] = at(SPOTS.mohan.x, SPOTS.mohan.y); ic(c, 'wave', x, y, 7 * u, '#7fc8ff'); }
  // D10: fogatas de viaje (las prendidas se tocan para ir allá; las apagadas ya vistas, piedras grises)
  Viaje.rects.length = 0;
  const calm = Viaje.calm(P);
  for (const p of Viaje.points()) {
    const lit = Viaje.lit(p, q);
    if (p.home) continue;
    if (!lit && !seen(p.x, p.y)) continue;
    [x, y] = at(p.x, p.y);
    if (!lit) { c.fillStyle = 'rgba(150,150,150,0.5)'; for (let k = 0; k < 5; k++) { c.beginPath(); c.arc(x + Math.cos(k * 1.26) * 5 * u, y + Math.sin(k * 1.26) * 5 * u, 1.6 * u, 0, Math.PI * 2); c.fill(); } continue; }
    const pu = 0.5 + 0.5 * Math.sin(G.realTime * 4 + p.x), den = G.realTime - (p.denyT || -9) < 0.5, sh = den ? Math.sin(G.realTime * 60) * 3 * u : 0;
    c.fillStyle = 'rgba(14,18,30,0.75)'; c.beginPath(); c.arc(x + sh, y, 11 * u, 0, Math.PI * 2); c.fill();
    c.strokeStyle = den ? 'rgba(255,90,70,0.9)' : `rgba(255,170,80,${calm ? 0.45 + 0.4 * pu : 0.3})`; c.lineWidth = 2; c.stroke();
    ic(c, 'fire', x + sh, y, 7 * u, calm ? '#ffb050' : 'rgba(255,176,80,0.5)');
    Viaje.rects.push({ x, y, r: 12 * u, p });
  }
  // el pueblo también es fogata (siempre prendida)
  { const ph = Viaje.points().find((p) => p.home); if (ph) { [x, y] = at(ph.x, ph.y); Viaje.rects.push({ x, y: y - 6 * u, r: 13 * u, p: ph }); c.strokeStyle = `rgba(255,170,80,${calm ? 0.5 : 0.25})`; c.lineWidth = 2; c.beginPath(); c.arc(x, y - 6 * u, 13 * u, 0, Math.PI * 2); c.stroke(); } }
  // tú (flecha hacia donde mira la cámara)
  [x, y] = at(P.x, P.y);
  c.save(); c.translate(x, y); c.rotate(-(G.camYaw || 0));
  c.fillStyle = '#fff'; c.beginPath(); c.moveTo(0, -9 * u); c.lineTo(6 * u, 6 * u); c.lineTo(0, 3 * u); c.lineTo(-6 * u, 6 * u); c.closePath(); c.fill();
  c.restore();
}

// ---------- final: amanecer y los mitos en paz (sin texto) ----------
export function drawEnding(c) {
  const t = G.endT; if (!(t > 0) || t > 14) return;
  const W = G.W, H = G.H, u = G.layout.u;
  const a = t < 1.5 ? t / 1.5 : t > 11 ? (14 - t) / 3 : 1;
  c.fillStyle = `rgba(255,200,140,${0.35 * a})`; c.fillRect(0, 0, W, H);
  const g = c.createLinearGradient(0, 0, 0, H); g.addColorStop(0, `rgba(10,6,20,${0.6 * a})`); g.addColorStop(1, `rgba(60,30,10,${0.4 * a})`); c.fillStyle = g; c.fillRect(0, 0, W, H);
  c.globalAlpha = a;
  // sol que sale
  const sy = H * 0.3 - Math.min(1, t / 6) * H * 0.18, sx = W * 0.78;
  const sg = c.createRadialGradient(sx, sy, 0, sx, sy, 70 * u); sg.addColorStop(0, 'rgba(255,230,160,0.95)'); sg.addColorStop(0.35, 'rgba(255,200,110,0.5)'); sg.addColorStop(1, 'rgba(255,180,90,0)');
  c.fillStyle = sg; c.beginPath(); c.arc(sx, sy, 70 * u, 0, Math.PI * 2); c.fill();
  // los seis vencidos en fila, cada uno con su ícono
  const icons = ['leap', 'wave', 'twins', 'roots', 'jaw', 'skull'];
  icons.forEach((n, i) => {
    const k = Math.max(0, Math.min(1, (t - 2 - i * 0.5) / 0.6));
    const x = W / 2 + (i - 2.5) * 54 * u, y = H * 0.78;
    c.globalAlpha = a * k;
    c.fillStyle = 'rgba(14,18,30,0.7)'; c.beginPath(); c.arc(x, y, 20 * u, 0, Math.PI * 2); c.fill();
    ic(c, n, x, y, 9 * u, '#ffe2a8');
  });
  c.globalAlpha = a * Math.max(0, Math.min(1, (t - 6) / 1));
  ic(c, 'trophy', W / 2, H * 0.16, 16 * u, '#ffd76a');
  ic(c, 'home', W / 2 - 52 * u, H * 0.16, 9 * u, '#ffe2a8'); ic(c, 'heart', W / 2 + 52 * u, H * 0.16, 9 * u, '#ff7080');
  c.globalAlpha = 1;
}

// ---------- vecinos que pasean por la plaza según la hora ----------
// Salen de su casa en la mañana, dan vueltas por la plaza parando en los puestos y vuelven al atardecer.
// La ruta esquiva la fuente, la fogata, las bancas, los faroles y los puestos; se detienen si el jugador u otro vecino está adelante.
const DEG = Math.PI / 180;
const RUTA = [[0, 6.2], [45, 5.0], [90, 5.6], [135, 5.6], [180, 6.0], [225, 7.0, 1], [270, 6.0], [287, 7.0, 1], [320, 6.0]];
export function updateWalkers(dt) {
  if (!G.run || !G.world || !Explore.doors || G.state === 'title') return;
  const P0 = ZONES.pueblo, D = Explore.doors;
  if (!G.walkers) {
    const homes = [[4, 5], [6, 150], [4, 5], [6, 150]];
    G.walkers = ['vecina', 'vecino', 'muchacha', 'muchacho'].map((dress, i) => ({
      npc: true, walker: true, dress, x: D[homes[i][0]].x, y: D[homes[i][0]].y, vx: 0, vy: 0, face: 0, r: 12, hidden: true, anim: null,
      wp: 0, wait: 0, mode: 'casa', door: D[homes[i][0]], exitA: homes[i][1] * DEG, t0: 0.08 + i * 0.035, t1: 0.5 + i * 0.025, delay: i * 4,
    }));
  }
  const c = G.clock ?? 0.42, P = G.player, sp = 42;
  const IW = G.intro || G.fiesta;
  if (IW && IW.walk) { introWalkers(dt, IW, P0, D); return; }
  const wpPos = (k) => ({ x: (P0.x + Math.cos(RUTA[k][0] * DEG) * RUTA[k][1]) * M, y: (P0.y + Math.sin(RUTA[k][0] * DEG) * RUTA[k][1]) * M });
  const exitPos = (w) => ({ x: (P0.x + Math.cos(w.exitA) * 11.5) * M, y: (P0.y + Math.sin(w.exitA) * 11.5) * M });
  for (const w of G.walkers) {
    const want = c > w.t0 && c < w.t1;
    if (w.mode === 'casa') {
      if (!want) { w.hidden = true; w.delayT = 0; continue; }
      w.delayT = (w.delayT || 0) + dt; if (w.delayT < w.delay) continue;
      w.hidden = false; w.mode = 'sale'; w.x = w.door.x; w.y = w.door.y;
    }
    if (!want && w.mode === 'ruta') { w.mode = 'vuelve'; w.wait = 0; }
    let T;
    if (w.mode === 'sale' || w.mode === 'vuelve') T = exitPos(w);
    else if (w.mode === 'entra') T = w.door;
    else T = wpPos(w.wp);
    w.anim = null;
    if (w.wait > 0) {
      w.wait -= dt; w.vx = w.vy = 0; w.anim = 'Idle_Talking_Loop';
      const a = RUTA[w.wp][0] * DEG; w.face = a; // mira el puesto
      if (w.wait <= 0) w.wp = (w.wp + 1) % RUTA.length;
      continue;
    }
    const dx = T.x - w.x, dy = T.y - w.y, d = Math.hypot(dx, dy);
    if (d < 10) {
      if (w.mode === 'sale') { w.mode = 'ruta'; let best = 0, bd = 1e9; RUTA.forEach((r, k) => { const p = wpPos(k), dd = Math.hypot(p.x - w.x, p.y - w.y); if (dd < bd) { bd = dd; best = k; } }); w.wp = best; }
      else if (w.mode === 'vuelve') w.mode = 'entra';
      else if (w.mode === 'entra') { w.mode = 'casa'; w.hidden = true; w.delayT = 0; continue; }
      else {
        const busy = RUTA[w.wp][2] && G.walkers.some((o) => o !== w && !o.hidden && o.wait > 0 && o.wp === w.wp);
        if (RUTA[w.wp][2] && !busy) w.wait = 4 + Math.random() * 6; else w.wp = (w.wp + 1) % RUTA.length;
      }
      continue;
    }
    const ux = dx / d, uy = dy / d;
    // ¿alguien adelante? (el jugador u otro vecino): esperar en vez de atravesarlo
    let blocked = false;
    const ahead = (o) => { const ox = o.x - w.x, oy = o.y - w.y, od = Math.hypot(ox, oy); return od < 40 && (ox * ux + oy * uy) / (od || 1) > 0.35; };
    if (P && !P.dead && ahead(P)) blocked = true;
    for (const o of G.walkers) if (o !== w && !o.hidden && ahead(o)) blocked = true;
    for (const o of G.npcs || []) if (ahead(o)) blocked = true;
    if (blocked) { w.vx = w.vy = 0; w.blockT = (w.blockT || 0) + dt; if (w.blockT > 0.4 && P) w.face = Math.atan2(P.y - w.y, P.x - w.x); continue; }
    w.blockT = 0;
    w.vx = ux * sp; w.vy = uy * sp; w.x += w.vx * dt; w.y += w.vy * dt;
    const tf = Math.atan2(uy, ux); let df = tf - w.face; while (df > Math.PI) df -= 2 * Math.PI; while (df < -Math.PI) df += 2 * Math.PI; w.face += df * Math.min(1, dt * 6);
  }
  // nadie se atraviesa: si el jugador se mete encima de un vecino, lo corre
  if (P) for (const w of G.walkers) {
    if (w.hidden) continue;
    const dx = P.x - w.x, dy = P.y - w.y, d = Math.hypot(dx, dy);
    if (d < 22 && d > 0.01) { P.x = w.x + dx / d * 22; P.y = w.y + dy / d * 22; }
  }
}

function introWalkers(dt, I, P0, D) {
  G.walkers.forEach((w, i) => {
    if (I.walk === 'baila' || I.walk === 'quieto') {
      if (w.hidden) { w.hidden = false; w.mode = 'baile'; }
      const a = i * Math.PI / 2 + 0.4 + (I.walk === 'baila' ? I.T * 0.18 : I.danceA || 0), tx = (P0.x + Math.cos(a) * 6.2) * M, ty = (P0.y + Math.sin(a) * 6.2) * M;
      if (I.walk === 'baila') I.danceA = I.T * 0.18;
      const k = w.mode === 'baile' && !w.placed ? 1 : Math.min(1, dt * 3);
      w.placed = true; w.x += (tx - w.x) * k; w.y += (ty - w.y) * k; w.vx = w.vy = 0;
      w.face = I.walk === 'baila' ? Math.atan2(P0.y * M - w.y, P0.x * M - w.x) + Math.sin(I.T * 2 + i) * 0.4 : Math.atan2(I.kid.y - w.y, I.kid.x - w.x);
      w.anim = I.walk === 'baila' ? 'Dance_Loop' : 'Idle_Loop';
    } else if (I.walk === 'huye') {
      if (w.hidden) return;
      // corre a la casa
      const T = w.door, dx = T.x - w.x, dy = T.y - w.y, d = Math.hypot(dx, dy);
      if (d < 14) { w.hidden = true; w.mode = 'casa'; w.delayT = 0; w.placed = false; return; }
      const sp = 190; w.anim = null; w.vx = dx / d * sp; w.vy = dy / d * sp; w.x += w.vx * dt; w.y += w.vy * dt; w.face = Math.atan2(dy, dx);
    }
  });
}

// sábana de la abuela: dos cañas, la tela iluminada por la candela y el banquito donde se sienta (solo de noche)
let cuento3d = null;
export function updateCuento3d() {
  const W = G.world; if (!W || !G.run) { if (cuento3d) cuento3d.g.visible = false; return; }
  const on = G.isNight && !G.intro && G.state !== 'title';
  if (!cuento3d) {
    if (!on) return;
    const Sc = CUENTO_POS.screen, A = CUENTO_POS.abuela, h = W.height(Sc.x, Sc.y), g = new THREE.Group();
    const cv = document.createElement('canvas'); cv.width = 512; cv.height = 358;
    const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace;
    const cloth = new THREE.Mesh(new THREE.PlaneGeometry(2.0, 1.4, 8, 4), new THREE.MeshBasicMaterial({ map: tex, side: THREE.DoubleSide }));
    // la tela se comba un poquito
    const p = cloth.geometry.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, Math.sin((p.getX(i) / 2 + 0.5) * Math.PI) * 0.04);
    cloth.position.set(Sc.x / M, h + 1.08, Sc.y / M); g.add(cloth);
    const cane = new THREE.MeshStandardMaterial({ color: 0x8a7a4a, roughness: 0.8 });
    for (const dx of [-1.05, 1.05]) { const c = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.03, 2.0, 6), cane); c.position.set(Sc.x / M + dx, h + 1.0, Sc.y / M); c.castShadow = true; g.add(c); }
    const top = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 2.2, 5), cane); top.rotation.z = Math.PI / 2; top.position.set(Sc.x / M, h + 1.8, Sc.y / M); g.add(top);
    const ha = W.height(A.x, A.y), stool = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.4, 0.36), new THREE.MeshStandardMaterial({ color: 0x5a3a22, roughness: 0.9 }));
    stool.position.set(A.x / M - Math.cos(2.0) * 0.12, ha + 0.2, A.y / M - Math.sin(2.0) * 0.12); stool.rotation.y = Math.PI / 2 - 2.0; stool.castShadow = stool.receiveShadow = true; g.add(stool);
    R3.scene.add(g);
    cuento3d = { g, cv, x: cv.getContext('2d'), tex, n: 0 };
  }
  cuento3d.g.visible = on; if (!on) return;
  // se redibuja seguido solo durante el cuento; si no, de vez en cuando (la candela titila)
  const P = G.player, near = P && Math.hypot(P.x - CUENTO_POS.screen.x, P.y - CUENTO_POS.screen.y) < 30 * M;
  if (G.cuento || (near && (cuento3d.n++ % 6 === 0))) { Cuento.draw(cuento3d.x, 512, 358, G.cuento); cuento3d.tex.needsUpdate = true; }
}

// ---------- cancha de tejo: caja de barro inclinada con bocín de hierro y mechas de papel ----------
let tejo3d = null;
const surf = (lat, lon, out) => { const B = TEJO.B, h = G.world.height(B.x, B.y); return out.set(B.x / M + lon * Math.cos(TEJO.tilt), h + 0.42 + lon * Math.sin(TEJO.tilt), B.y / M + lat); };
function buildTejo3d() {
  const W = G.world, B = TEJO.B, O = TEJO.O, h = W.height(B.x, B.y), g = new THREE.Group();
  const wood = new THREE.MeshStandardMaterial({ color: 0x5a3a22, roughness: 0.9 }), clayM = new THREE.MeshStandardMaterial({ color: 0x7a5a3e, roughness: 1 });
  const box = new THREE.Group(); box.position.set(B.x / M, h + 0.42, B.y / M); box.rotation.z = TEJO.tilt; g.add(box);
  const bed = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.08, 1.3), clayM); bed.position.y = -0.04; bed.receiveShadow = true; box.add(bed);
  for (const [w, d, x, z] of [[1.42, 0.08, 0, 0.69], [1.42, 0.08, 0, -0.69], [0.08, 1.3, 0.69, 0], [0.08, 1.3, -0.69, 0]]) { const p = new THREE.Mesh(new THREE.BoxGeometry(w, 0.16, d), wood); p.position.set(x, 0.0, z); p.castShadow = true; box.add(p); }
  // patas de atrás (la caja queda inclinada hacia el que lanza)
  for (const z of [-0.6, 0.6]) { const lg = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.85, 0.08), wood); lg.position.set(B.x / M + 0.42, h + 0.42, B.y / M + z); g.add(lg); }
  const back = new THREE.Mesh(new THREE.BoxGeometry(0.06, 1.0, 1.5), wood); back.position.set(B.x / M + 0.72, h + 0.8, B.y / M); back.castShadow = true; g.add(back);
  // bocín (aro de hierro) en el centro
  const v = new THREE.Vector3(), bocin = new THREE.Mesh(new THREE.TorusGeometry(TEJO.bocin, 0.014, 6, 20), new THREE.MeshStandardMaterial({ color: 0x2a2826, metalness: 0.8, roughness: 0.4 }));
  surf(0, 0, v); bocin.position.copy(v).y += 0.01; bocin.lookAt(v.x - Math.sin(TEJO.tilt), v.y + Math.cos(TEJO.tilt), v.z); g.add(bocin);
  // mechas: triángulos de papel blanco con pólvora
  const paper = new THREE.MeshStandardMaterial({ color: 0xf2eee4, roughness: 0.9 });
  const mechas = TEJO.mechas.map(([mx, my]) => { const m = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.035, 3), paper); surf(mx, my, v); m.position.copy(v).y += 0.02; m.rotation.z = TEJO.tilt; m.castShadow = true; g.add(m); return m; });
  // raya de lanzar y estaca con un tejo clavado (para saber que ahí se juega)
  const ho = W.height(O.x, O.y);
  const line = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.02, 1.2), new THREE.MeshStandardMaterial({ color: 0xd8d0c0, roughness: 1 })); line.position.set(O.x / M + 0.35, ho + 0.01, O.y / M); g.add(line);
  const post = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 1.3, 6), wood); post.position.set(O.x / M + 0.2, ho + 0.65, O.y / M - 1.0); post.castShadow = true; g.add(post);
  const sign = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.03, 14), new THREE.MeshStandardMaterial({ color: 0x3a3836, metalness: 0.7, roughness: 0.4 })); sign.rotation.x = Math.PI / 2; sign.position.set(O.x / M + 0.2, ho + 1.15, O.y / M - 0.94); g.add(sign);
  const tri = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.02, 3), new THREE.MeshStandardMaterial({ color: 0xc83a2a, roughness: 0.8 })); tri.rotation.x = Math.PI / 2; tri.position.set(O.x / M + 0.2, ho + 0.92, O.y / M - 0.94); g.add(tri);
  // el tejo que vuela
  const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.07, 0.028, 14), new THREE.MeshStandardMaterial({ color: 0x4a4744, metalness: 0.75, roughness: 0.35 })); disc.castShadow = true; disc.visible = false; g.add(disc);
  const flash = new THREE.PointLight(0xffb060, 0, 7, 1.6); g.add(flash);
  R3.scene.add(g);
  tejo3d = { g, mechas, disc, flash, v: new THREE.Vector3(), v2: new THREE.Vector3() };
}
export function updateTejo3d(dt) {
  if (!G.world || !G.run || !G.world.height) return;
  if (!tejo3d) buildTejo3d();
  const T = G.tejo, Q = tejo3d;
  Q.mechas.forEach((m, i) => { m.visible = !T || T.mechas[i]; });
  Q.flash.intensity = Math.max(0, Q.flash.intensity - dt * 40);
  if (!T || !T.disc) { Q.disc.visible = false; return; }
  const D = T.disc, O = TEJO.O, ho = G.world.height(O.x, O.y);
  // landing: en la caja o en el suelo (corto antes, largo pega en la tabla y cae)
  const L = Q.v2;
  if (D.on || (D.lon > -0.9 && D.lon < 0.9 && Math.abs(D.lat) < 0.9)) surf(Math.max(-0.66, Math.min(0.66, D.lat)), Math.max(-0.66, Math.min(0.66, D.lon)), L);
  else { const B = TEJO.B, lx = B.x / M + D.lon * 1.2, lz = B.y / M + D.lat; L.set(lx, G.world.height(lx * M, lz * M) + 0.02, lz); }
  if (!D.on && D.k >= 1 && Math.abs(D.lat) <= 0.9 && D.lon > 0.6) { L.x -= 0.5; L.y = G.world.height(L.x * M, L.z * M) + 0.02; }
  const k = D.k, sx = O.x / M + 0.4, sy = ho + 0.9, sz = O.y / M + 0.28;
  Q.disc.visible = true;
  Q.disc.position.set(sx + (L.x - sx) * k, sy + (L.y - sy) * k + Math.sin(k * Math.PI) * 2.0, sz + (L.z - sz) * k);
  Q.disc.rotation.set(k < 1 ? G.realTime * 14 : TEJO.tilt * 0.8, 0, k < 1 ? 0.3 : TEJO.tilt);
  // mecha que explota
  if (T.boom && T.boom.t === 0) {
    T.boom.t = 1; const [mx, my] = TEJO.mechas[T.boom.i]; surf(mx, my, Q.v);
    const B = TEJO.B; Q.flash.position.copy(Q.v).y += 0.3; Q.flash.intensity = 30;
    Sparks.burst(B.x + (Q.v.x * M - B.x), Q.v.z * M, Q.v.y + 0.05, 60, { col: 'gold', speed: 4.5, up: 2.5, grav: 6, life: 0.7, len: 0.05 });
    Sparks.burst(Q.v.x * M, Q.v.z * M, Q.v.y + 0.05, 30, { col: 'white', speed: 2, up: 1.5, grav: 1, life: 1.2, len: 0.03 });
  }
}
// pantalla del tejo: puntería sobre la caja, fuerza junto al botón, resultados arriba
export function drawTejoHUD(c) {
  const T = G.tejo, L = G.layout, u = L.u, B = L.btn.attack;
  c.save();
  if (T.phase === 'aim') {
    const p = toScreen(TEJO.B.x, TEJO.B.y + T.aim * 0.55 * M, 1.45);
    if (p) { c.fillStyle = '#ffd25a'; c.strokeStyle = 'rgba(0,0,0,0.6)'; c.lineWidth = 2; c.beginPath(); c.moveTo(p.x, p.y + 10 * u); c.lineTo(p.x - 8 * u, p.y - 4 * u); c.lineTo(p.x + 8 * u, p.y - 4 * u); c.closePath(); c.fill(); c.stroke(); }
    // barra de fuerza (la marca dorada es lo justo)
    const bx = B.x - B.r - 30 * u, by = B.y + B.r, bh = 150 * u, bw = 14 * u;
    c.fillStyle = 'rgba(12,16,26,0.6)'; c.fillRect(bx, by - bh, bw, bh);
    const gr = c.createLinearGradient(0, by, 0, by - bh); gr.addColorStop(0, '#5fd36a'); gr.addColorStop(0.6, '#ffd25a'); gr.addColorStop(1, '#e8462e');
    c.fillStyle = gr; c.fillRect(bx, by - bh * T.power, bw, bh * T.power);
    c.fillStyle = '#ffe9a0'; c.fillRect(bx - 4 * u, by - bh * 0.62 - 2 * u, bw + 8 * u, 4 * u);
    c.strokeStyle = 'rgba(255,255,255,0.5)'; c.lineWidth = 1.5; c.strokeRect(bx, by - bh, bw, bh);
  }
  // botón de lanzar (donde está el del machete): un tejo
  const pr = T.held;
  c.fillStyle = pr ? 'rgba(255,210,90,0.35)' : 'rgba(12,16,26,0.5)'; c.beginPath(); c.arc(B.x, B.y, B.r, 0, Math.PI * 2); c.fill();
  c.strokeStyle = 'rgba(255,220,140,0.85)'; c.lineWidth = 2.5; c.stroke();
  if (T.phase === 'aim' && T.power > 0) { c.strokeStyle = '#ffd25a'; c.lineWidth = 5 * u; c.beginPath(); c.arc(B.x, B.y, B.r + 5 * u, -Math.PI / 2, -Math.PI / 2 + T.power * Math.PI * 2); c.stroke(); }
  c.fillStyle = '#7a7672'; c.beginPath(); c.ellipse(B.x, B.y, B.r * 0.5, B.r * 0.3, 0, 0, Math.PI * 2); c.fill(); c.fillStyle = '#a8a49e'; c.beginPath(); c.ellipse(B.x, B.y - B.r * 0.06, B.r * 0.42, B.r * 0.22, 0, 0, Math.PI * 2); c.fill();
  // resultados: tres casillas arriba
  const sx = G.W / 2 - 50 * u, sy = 34 * u;
  for (let i = 0; i < 3; i++) {
    const x = sx + i * 50 * u, r = T.res[i];
    c.fillStyle = 'rgba(12,16,26,0.55)'; c.beginPath(); c.arc(x, sy, 17 * u, 0, Math.PI * 2); c.fill();
    c.strokeStyle = 'rgba(255,255,255,0.3)'; c.lineWidth = 1.5; c.stroke();
    if (!r) continue;
    c.save(); c.translate(x, sy);
    if (r === 'fuera') { c.strokeStyle = 'rgba(255,255,255,0.45)'; c.lineWidth = 3 * u; c.beginPath(); c.moveTo(-6 * u, -6 * u); c.lineTo(6 * u, 6 * u); c.moveTo(6 * u, -6 * u); c.lineTo(-6 * u, 6 * u); c.stroke(); }
    else if (r === 'mano') { c.fillStyle = '#cfc8b8'; c.beginPath(); c.arc(0, 0, 4 * u, 0, Math.PI * 2); c.fill(); }
    else {
      if (r === 'mecha' || r === 'monona') { c.fillStyle = '#ff9a2a'; Icons.star(c, (r === 'monona' ? 14 : 11) * u); }
      if (r === 'bocin' || r === 'monona') { c.strokeStyle = '#ffd25a'; c.lineWidth = 3 * u; c.beginPath(); c.arc(0, 0, 9 * u, 0, Math.PI * 2); c.stroke(); }
    }
    c.restore();
  }
  c.restore();
}

// ---------- susto: una sombra que cruza entre los árboles (silueta negra, ojos que se prenden un momento) ----------
let sombra3d = null;
export function updateSustos3d() {
  const S = G.susto, on = S && S.type === 'sombra' && G.world;
  if (!sombra3d) {
    if (!on) return;
    const g = new THREE.Group(), m = new THREE.MeshBasicMaterial({ color: 0x050507, transparent: true, opacity: 0 });
    const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.24, 1.15, 3, 8), m); body.position.y = 0.95; body.scale.set(1, 1, 0.7); g.add(body);
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.15, 8, 6), m); head.position.y = 1.85; g.add(head);
    const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.03, 14), m); brim.position.y = 1.95; g.add(brim);
    const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.17, 0.2, 10), m); crown.position.y = 2.05; g.add(crown);
    const em = new THREE.SpriteMaterial({ map: glowTexture(), color: 0xffe2a0, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0 });
    for (const sx of [-0.06, 0.06]) { const e = new THREE.Sprite(em); e.scale.set(0.16, 0.16, 1); e.position.set(sx, 1.87, 0.13); g.add(e); }
    R3.scene.add(g); sombra3d = { g, m, em };
  }
  sombra3d.g.visible = !!on; if (!on) return;
  const k = Math.min(1, S.t / 0.35) * Math.min(1, (S.T - S.t) / 0.45), P = G.player;
  sombra3d.m.opacity = 0.92 * k;
  const look = S.t > 0.9 && S.t < 1.7;
  sombra3d.em.opacity = (look ? 1 : 0.45) * k;
  sombra3d.g.position.set(S.x / M, G.world.height(S.x, S.y) + Math.abs(Math.sin(S.t * 9)) * 0.05, S.y / M);
  const face = look ? Math.atan2(P.y - S.y, P.x - S.x) : Math.atan2(S.vy, S.vx);
  sombra3d.g.rotation.y = Math.PI / 2 - face;
}

// ---------- D7 · fiesta: mesa del convite con comida y banderines de colores sobre la plaza ----------
let fiesta3d = null;
function buildFiesta3d() {
  const W = G.world, g = new THREE.Group(), P0 = ZONES.pueblo;
  const mx = MESA.x / M, mz = MESA.y / M, h = W.height(MESA.x, MESA.y), L = MESA.len / M, Wd = MESA.wid / M;
  const t = new THREE.Group(); t.position.set(mx, h, mz); t.rotation.y = -MESA.rot; g.add(t);
  const wood = new THREE.MeshStandardMaterial({ color: 0x6b4426, roughness: 0.85 });
  const top = new THREE.Mesh(new THREE.BoxGeometry(L, 0.06, Wd), wood); top.position.y = 0.78; t.add(top);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) { const l = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.76, 0.07), wood); l.position.set(sx * (L / 2 - 0.1), 0.38, sz * (Wd / 2 - 0.08)); t.add(l); }
  // mantel a cuadros rojo y blanco
  const cv = document.createElement('canvas'); cv.width = cv.height = 64; const x = cv.getContext('2d');
  for (let i = 0; i < 8; i++) for (let j = 0; j < 8; j++) { x.fillStyle = (i + j) % 2 ? '#f2ece0' : '#b8282a'; x.fillRect(i * 8, j * 8, 8, 8); }
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.repeat.set(4, 1.5); tex.magFilter = THREE.NearestFilter;
  const cloth = new THREE.Mesh(new THREE.BoxGeometry(L + 0.12, 0.012, Wd + 0.12), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.9 })); cloth.position.y = 0.815; t.add(cloth);
  for (const sz of [-1, 1]) { const fl = new THREE.Mesh(new THREE.PlaneGeometry(L + 0.12, 0.22), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.9, side: THREE.DoubleSide })); fl.position.set(0, 0.71, sz * (Wd / 2 + 0.06)); t.add(fl); }
  const y0 = 0.83, mat = (c, r = 0.7) => new THREE.MeshStandardMaterial({ color: c, roughness: r });
  // olla de sancocho, arepas en pila, tamales en hoja de plátano, pandebonos, aguapanela y frutas
  const olla = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.17, 0.26, 14), mat(0x2a2a2a, 0.5)); olla.position.set(-0.75, y0 + 0.13, 0); t.add(olla);
  const caldo = new THREE.Mesh(new THREE.CircleGeometry(0.18, 14), mat(0xd9a43a, 0.3)); caldo.rotation.x = -Math.PI / 2; caldo.position.set(-0.75, y0 + 0.24, 0); t.add(caldo);
  const plato = (px, pz) => { const p = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.13, 0.025, 14), mat(0xece6d8, 0.4)); p.position.set(px, y0 + 0.012, pz); t.add(p); return y0 + 0.025; };
  let yy = plato(-0.25, 0.12); for (let i = 0; i < 4; i++) { const a = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.025, 12), mat(0xe8c060, 0.8)); a.position.set(-0.25 + (i % 2) * 0.01, yy + 0.013 + i * 0.026, 0.12); t.add(a); }
  yy = plato(0.2, -0.12); for (let i = 0; i < 3; i++) { const tm = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.06, 0.1), mat(0x3f6a2a, 0.8)); tm.position.set(0.15 + i * 0.05, yy + 0.03 + (i === 1 ? 0.05 : 0), -0.12 + (i - 1) * 0.06); tm.rotation.y = i * 0.5; t.add(tm); }
  yy = plato(0.62, 0.1); for (let i = 0; i < 6; i++) { const b = new THREE.Mesh(new THREE.SphereGeometry(0.045, 8, 6), mat(0xe2b45a, 0.8)); b.position.set(0.62 + Math.cos(i) * 0.07, yy + 0.04 + (i > 4 ? 0.05 : 0), 0.1 + Math.sin(i) * 0.07); t.add(b); }
  for (let i = 0; i < 4; i++) { const v = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.035, 0.11, 8), mat(0x8a4a1a, 0.3)); v.position.set(0.95 - i * 0.12, y0 + 0.055, -0.22); t.add(v); }
  const fr = [0xffcc22, 0xd02a1a, 0x50a030, 0xff8a1a]; for (let i = 0; i < 7; i++) { const f = new THREE.Mesh(new THREE.SphereGeometry(0.05, 8, 6), mat(fr[i % 4], 0.6)); f.position.set(-0.3 + (i % 4) * 0.08, y0 + 0.05 + (i > 3 ? 0.06 : 0), -0.2); t.add(f); }
  t.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  // banderines: cuerdas desde un palo junto a la fuente hasta las casas, con triangulitos de colores (una sola malla)
  const cols = [[0.85, 0.15, 0.15], [1, 0.8, 0.1], [0.1, 0.35, 0.85], [0.1, 0.6, 0.25], [0.95, 0.45, 0.1], [0.7, 0.2, 0.7]];
  const pos = [], col = [], hc = W.height(P0.x * M, P0.y * M), top3 = new THREE.Vector3(P0.x, hc + 5.2, P0.y);
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 5.3, 6), wood); pole.position.set(P0.x + 1.6, hc + 2.65, P0.y - 0.6); g.add(pole); top3.set(P0.x + 1.6, hc + 5.25, P0.y - 0.6);
  const lines = [];
  for (let k = 0; k < 8; k++) {
    const a = k / 8 * Math.PI * 2 + 0.3, ex = P0.x + Math.cos(a) * 12, ez = P0.y + Math.sin(a) * 12, eh = W.height(ex * M, ez * M) + 3.1, end = new THREE.Vector3(ex, eh, ez);
    const pts = []; for (let i = 0; i <= 16; i++) { const s = i / 16, p = top3.clone().lerp(end, s); p.y -= Math.sin(s * Math.PI) * 0.9; pts.push(p); }
    lines.push(...pts.slice(0, -1).flatMap((p, i) => [p, pts[i + 1]]));
    for (let i = 1; i < 16; i++) {
      const p = pts[i], q = pts[i + 1], c = cols[(i + k) % cols.length];
      pos.push(p.x, p.y, p.z, q.x, q.y, q.z, (p.x + q.x) / 2, (p.y + q.y) / 2 - 0.32, (p.z + q.z) / 2);
      for (let v = 0; v < 3; v++) col.push(...c);
    }
  }
  const bg = new THREE.BufferGeometry(); bg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); bg.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); bg.computeVertexNormals();
  const flags = new THREE.Mesh(bg, new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.8, emissive: 0x221808 })); g.add(flags);
  const lg = new THREE.BufferGeometry().setFromPoints(lines); g.add(new THREE.LineSegments(lg, new THREE.LineBasicMaterial({ color: 0x3a2a1a })));
  // farolitos de papel colgando de las cuerdas (se encienden de noche)
  const lamps = new THREE.InstancedMesh(new THREE.SphereGeometry(0.13, 8, 6), new THREE.MeshBasicMaterial({ color: 0xffb050 }), 16);
  const m4 = new THREE.Matrix4(); let n = 0;
  for (let k = 0; k < 8; k++) for (const s of [0.35, 0.7]) { const L2 = lines[k * 32 + Math.round(s * 16) * 2]; m4.makeTranslation(L2.x, L2.y - 0.2, L2.z); lamps.setMatrixAt(n++, m4); }
  g.add(lamps);
  R3.scene.add(g);
  fiesta3d = { g, flags, lamps };
}
export function updateFiesta3d() {
  const on = !!(G.fiesta && G.world && G.state !== 'title');
  if (!fiesta3d) { if (!on) return; buildFiesta3d(); }
  fiesta3d.g.visible = on;
  if (on) fiesta3d.lamps.visible = !G.daylight;
}

// ---------- D8 · miradores: apacheta de piedras arriba y la guaca (montículo con cruz de palitos; de noche, una lucecita) ----------
let mir3d = null;
function buildMir3d() {
  const W = G.world, g = new THREE.Group(), stone = new THREE.MeshStandardMaterial({ color: 0x8a8578, roughness: 0.95 });
  const dirt = new THREE.MeshStandardMaterial({ color: 0x4a3420, roughness: 1 }), stick = new THREE.MeshStandardMaterial({ color: 0x6a5030, roughness: 0.9 });
  const items = MIRADORES.map((m, i) => {
    const h = W.height(m.x * M, m.y * M);
    // apacheta: piedras apiladas que se achican hacia arriba
    let y = h; for (let k = 0; k < 6; k++) { const r = 0.42 - k * 0.06; const s = new THREE.Mesh(new THREE.DodecahedronGeometry(r, 0), stone); s.scale.y = 0.6; s.position.set(m.x + Math.cos(k * 2.3 + i) * 0.04 + Math.cos(m.a + 1.2) * 0.9, y + r * 0.5, m.y + Math.sin(k * 2.3 + i) * 0.04 + Math.sin(m.a + 1.2) * 0.9); s.rotation.set(k, k * 1.7, 0); s.castShadow = true; g.add(s); y += r * 0.95; }
    // guaca
    const gh2 = W.height(m.gx * M, m.gy * M), gg = new THREE.Group(); gg.position.set(m.gx, gh2, m.gy); g.add(gg);
    const mound = new THREE.Mesh(new THREE.SphereGeometry(0.55, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2), dirt); mound.scale.y = 0.45; mound.receiveShadow = true; gg.add(mound);
    const c1 = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.6, 0.05), stick); c1.position.y = 0.45; gg.add(c1);
    const c2 = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.05, 0.05), stick); c2.position.y = 0.58; gg.add(c2);
    // hueco escarbado con el cofre abierto (después)
    const hole = new THREE.Mesh(new THREE.CircleGeometry(0.5, 12), new THREE.MeshBasicMaterial({ color: 0x140c06 })); hole.rotation.x = -Math.PI / 2; hole.position.y = 0.03; gg.add(hole);
    const chest = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.22, 0.28), new THREE.MeshStandardMaterial({ color: 0x5a3818, roughness: 0.7 })); chest.position.set(0.7, 0.11, 0); gg.add(chest);
    const lid = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.04, 0.28), new THREE.MeshStandardMaterial({ color: 0x6a4420, roughness: 0.7 })); lid.position.set(0.7, 0.3, -0.16); lid.rotation.x = -1.1; gg.add(lid);
    // lucecita de la guaca: llama azulada que flota
    const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture(), color: 0x9fd0ff, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, fog: false }));
    glow.scale.set(3, 3, 1); glow.position.y = 1.0; gg.add(glow);
    const flame = new THREE.Mesh(new THREE.SphereGeometry(0.09, 8, 6), new THREE.MeshBasicMaterial({ color: 0xd8f0ff })); flame.scale.y = 1.8; flame.position.y = 1.0; gg.add(flame);
    return { gg, mound, c1, c2, hole, chest, lid, glow, flame };
  });
  R3.scene.add(g);
  mir3d = { g, items, light: null };
}
export function updateMir3d() {
  const R = G.run; if (!R || !G.world || G.state === 'title') { if (mir3d) mir3d.g.visible = false; return; }
  if (!mir3d) buildMir3d();
  mir3d.g.visible = true;
  const q = R.quest, t = G.realTime, night = !G.daylight;
  mir3d.items.forEach((it, i) => {
    const dug = !!(q.guaca && q.guaca[i]);
    it.mound.visible = it.c1.visible = it.c2.visible = !dug;
    it.hole.visible = it.chest.visible = it.lid.visible = dug;
    // la luz solo de noche y mientras no se haya sacado; se ve de lejos
    const on = night && !dug, f = 0.75 + 0.25 * Math.sin(t * 9 + i) * Math.sin(t * 5.3);
    it.glow.visible = it.flame.visible = on;
    if (on) { it.glow.material.opacity = 0.7 * f; const y = 1.0 + Math.sin(t * 1.3 + i) * 0.15; it.glow.position.y = it.flame.position.y = y; const s = 2.6 + f * 1.2; it.glow.scale.set(s, s, 1); }
  });
}

// ---------- D10 · fogatas de viaje prendidas y la lucecita que guía ----------
let fog3d = null;
function buildFog3d() {
  const W = G.world, g = new THREE.Group();
  const stone = new THREE.MeshStandardMaterial({ color: 0x6a665e, roughness: 0.95 }), log = new THREE.MeshStandardMaterial({ color: 0x4a3018, roughness: 0.9 });
  const items = Viaje.points().filter((p) => !p.home).map((p) => {
    const h = W.height(p.x, p.y), f = new THREE.Group(); f.position.set(p.x / M, h, p.y / M); g.add(f);
    for (let k = 0; k < 8; k++) { const s = new THREE.Mesh(new THREE.DodecahedronGeometry(0.13, 0), stone); s.position.set(Math.cos(k / 8 * Math.PI * 2) * 0.45, 0.06, Math.sin(k / 8 * Math.PI * 2) * 0.45); s.scale.y = 0.7; f.add(s); }
    for (const r of [0.5, -0.6, 1.9]) { const l = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 0.7, 6), log); l.rotation.z = Math.PI / 2 - 0.25; l.rotation.y = r; l.position.y = 0.1; f.add(l); }
    const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture(), color: 0xff8a30, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true }));
    glow.scale.set(1.6, 1.6, 1); glow.position.y = 0.45; f.add(glow);
    const flame = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.5, 7), new THREE.MeshBasicMaterial({ color: 0xffb040 })); flame.position.y = 0.38; f.add(flame);
    return { p, f, glow, flame };
  });
  const light = new THREE.PointLight(0xff9040, 0, 9, 1.6); g.add(light);
  const guia = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture(), color: 0xffe08a, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, fog: false }));
  const core = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 8), new THREE.MeshBasicMaterial({ color: 0xfff2b0, fog: false }));
  g.add(guia); g.add(core);
  R3.scene.add(g);
  fog3d = { g, items, light, guia, core };
}
export function updateFog3d() {
  const R = G.run; if (!R || !G.world || G.state === 'title') { if (fog3d) fog3d.g.visible = false; return; }
  if (!fog3d) buildFog3d();
  fog3d.g.visible = true;
  const q = R.quest, t = G.realTime, P = G.player;
  let best = null, bd = 20 * M;
  for (const it of fog3d.items) {
    const on = Viaje.lit(it.p, q); it.f.visible = on || Math.hypot(P.x - it.p.x, P.y - it.p.y) < 60 * M;
    it.glow.visible = it.flame.visible = on;
    if (!on) continue;
    const fl = 0.8 + 0.2 * Math.sin(t * 11 + it.p.x) * Math.sin(t * 7.1);
    it.flame.scale.set(1, fl * 1.1, 1); it.glow.material.opacity = 0.75 * fl;
    const d = Math.hypot(P.x - it.p.x, P.y - it.p.y); if (d < bd) { bd = d; best = it; }
  }
  // una sola luz de verdad, en la fogata prendida más cercana
  const L = fog3d.light, tgt = best ? (G.daylight ? 1.5 : 6) * (0.85 + 0.15 * Math.sin(t * 13)) : 0;
  if (best) L.position.set(best.p.x / M, G.world.height(best.p.x, best.p.y) + 0.8, best.p.y / M);
  L.intensity += (tgt - L.intensity) * 0.1; L.visible = L.intensity > 0.05;
  // la lucecita que guía (dorada; si es un fuego fatuo, un poco verdosa)
  const Gd = G.guia, on = !!Gd;
  fog3d.guia.visible = fog3d.core.visible = on;
  if (on) {
    const h = G.world.height(Gd.x, Gd.y) + 1.3 + Math.sin(t * 2.2) * 0.2, k = Gd.done && (Gd.fade || Gd.trick) ? Math.max(0, Gd.done) : 1;
    fog3d.guia.position.set(Gd.x / M, h, Gd.y / M); fog3d.core.position.copy(fog3d.guia.position);
    const s = (G.daylight ? 1.8 : 1.4) * (0.9 + 0.1 * Math.sin(t * 9));
    fog3d.guia.scale.set(s, s, 1); fog3d.guia.material.opacity = (G.daylight ? 0.95 : 0.8) * k;
    fog3d.guia.material.color.setHex(Gd.trick ? 0xc8ffb0 : 0xffe08a);
    // estela de chispitas para que se vea también de día
    if (Math.random() < 0.7) Sparks.burst(Gd.x, Gd.y, h, 1, { col: Gd.trick ? 'green' : 'gold', speed: 0.5, up: 0.3, grav: -0.4, life: 0.9, len: 0.03 });
    fog3d.core.scale.setScalar(G.daylight ? 1.25 + 0.15 * Math.sin(t * 9) : 1);
  }
}
