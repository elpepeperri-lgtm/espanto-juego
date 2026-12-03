// Efectos 3D: chispas en el aire (parry, golpes), brasas y destellos
import * as THREE from 'three';
import { S, R3 } from './scene3d.js';

const N = 420;
const COLS = { white: [1, 0.97, 0.9], gold: [1, 0.78, 0.3], red: [1, 0.3, 0.15], orange: [1, 0.55, 0.15], purple: [0.75, 0.5, 1], cyan: [0.5, 0.9, 1] };
export const Sparks = {
  init() {
    this.p = [];
    this.pos = new Float32Array(N * 6); this.col = new Float32Array(N * 6);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('color', new THREE.BufferAttribute(this.col, 3).setUsage(THREE.DynamicDrawUsage));
    this.geo = g;
    this.mesh = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
    this.mesh.frustumCulled = false; this.mesh.renderOrder = 5;
    R3.scene.add(this.mesh);
  },
  // x, y en px del juego; h en metros
  burst(x, y, h, n, o = {}) {
    if (!this.p) return;
    const c = COLS[o.col] || COLS.white, sp = o.speed ?? 7;
    for (let i = 0; i < n; i++) {
      if (this.p.length >= N) this.p.shift();
      const a = Math.random() * Math.PI * 2, u = Math.random() * 1.6 - 0.4, v = sp * (0.4 + Math.random() * 0.8);
      let dx = Math.cos(a), dz = Math.sin(a);
      if (o.ang !== undefined) { const b = o.ang + (Math.random() - 0.5) * (o.spread ?? 1.6); dx = Math.cos(b); dz = Math.sin(b); }
      this.p.push({ x: x * S, y: h, z: y * S, vx: dx * v, vy: u * v * 0.8 + (o.up ?? 1.5), vz: dz * v, life: (o.life ?? 0.45) * (0.5 + Math.random()), t: 0, c, g: o.grav ?? 14, len: o.len ?? 0.035 });
    }
  },
  update(dt) {
    if (!this.p) return;
    const P = this.p; let n = 0;
    for (let i = P.length - 1; i >= 0; i--) {
      const s = P[i]; s.t += dt;
      if (s.t >= s.life) { P.splice(i, 1); continue; }
      s.vy -= s.g * dt; s.x += s.vx * dt; s.y += s.vy * dt; s.z += s.vz * dt;
      if (s.y < 0.02) { s.y = 0.02; s.vy *= -0.35; s.vx *= 0.6; s.vz *= 0.6; }
    }
    for (const s of P) {
      const k = 1 - s.t / s.life, o = n * 6;
      this.pos[o] = s.x; this.pos[o + 1] = s.y; this.pos[o + 2] = s.z;
      this.pos[o + 3] = s.x - s.vx * s.len; this.pos[o + 4] = s.y - s.vy * s.len; this.pos[o + 5] = s.z - s.vz * s.len;
      for (let j = 0; j < 2; j++) { this.col[o + j * 3] = s.c[0] * k * 1.6; this.col[o + j * 3 + 1] = s.c[1] * k * 1.6; this.col[o + j * 3 + 2] = s.c[2] * k * 1.6; }
      n++;
    }
    this.geo.setDrawRange(0, n * 2);
    this.geo.attributes.position.needsUpdate = true; this.geo.attributes.color.needsUpdate = true;
  },
};

// ramas que caen de los árboles (cortadas con el machete)
const branches = [];
let barkMat = null, leafMat = null;
export function addBranch3d(h, fall) {
  if (!barkMat) { barkMat = new THREE.MeshStandardMaterial({ color: 0x4a3828, roughness: 0.95 }); leafMat = new THREE.MeshStandardMaterial({ color: 0x2c4a26, roughness: 0.9 }); }
  const g = new THREE.Group();
  const log = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.16, 2.2, 7), barkMat); log.rotation.z = Math.PI / 2; g.add(log);
  for (let i = 0; i < 4; i++) { const l = new THREE.Mesh(new THREE.IcosahedronGeometry(0.45 + Math.random() * 0.25, 1), leafMat); l.position.set(-0.4 + i * 0.4, 0.15, (Math.random() - 0.5) * 0.4); g.add(l); }
  g.position.set(h.x * S, 5.5, h.y * S); g.rotation.y = Math.random() * 6;
  g.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  R3.scene.add(g);
  branches.push({ g, h, fall, t: 0 });
}
export function updateBranches(dt) {
  for (let i = branches.length - 1; i >= 0; i--) {
    const b = branches[i]; b.t += dt;
    const k = Math.min(1, b.t / b.fall);
    b.g.position.y = 0.2 + 5.3 * (1 - k * k);
    b.g.rotation.x = k * 0.5; b.g.rotation.z = Math.sin(b.t * 9) * 0.1 * (1 - k);
    if (b.t > b.fall + 4) { b.g.position.y -= (b.t - b.fall - 4) * 0.3; }
    if (b.t > b.fall + 6) { R3.scene.remove(b.g); b.g.traverse((o) => o.geometry && o.geometry.dispose()); branches.splice(i, 1); }
  }
}
