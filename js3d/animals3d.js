// Animales hechos por código, con forma de verdad y movimientos: vaca cebú, mula, perro del pueblo y gallinas
import * as THREE from 'three';
import { S, R3 } from './scene3d.js';

const gh = (x, y) => (R3.world && R3.world.height ? R3.world.height(x, y) : 0);
const M = (col, r = 0.85) => new THREE.MeshStandardMaterial({ color: col, roughness: r });
function sph(r, mat, sx = 1, sy = 1, sz = 1) { const m = new THREE.Mesh(new THREE.SphereGeometry(r, 12, 9), mat); m.scale.set(sx, sy, sz); return m; }
function cyl(r1, r2, h, mat) { const g = new THREE.CylinderGeometry(r1, r2, h, 8); g.translate(0, -h / 2, 0); return new THREE.Mesh(g, mat); }

// ---------- cuadrúpedo genérico (mira hacia +z) ----------
const KIND = {
  vaca: { body: [0.42, 0.36, 0.85], leg: 0.62, legR: 0.07, neck: 0.32, head: [0.17, 0.17, 0.3], col: 0xe8e2d8, col2: 0x8a8278, hump: true, horns: true, ears: 'caidas', tail: 0.7, scale: 1 },
  mula: { body: [0.3, 0.3, 0.72], leg: 0.7, legR: 0.055, neck: 0.42, head: [0.12, 0.14, 0.32], col: 0x5a4430, col2: 0x2a1e14, ears: 'largas', tail: 0.55, mane: true, saddle: true, scale: 1 },
  perro: { body: [0.14, 0.15, 0.36], leg: 0.32, legR: 0.03, neck: 0.12, head: [0.09, 0.09, 0.14], col: 0x9a6a3a, col2: 0x5a3a1a, ears: 'paradas', tail: 0.3, snout: true, scale: 1 },
};
export class Quad {
  constructor(kind) {
    const K = this.K = KIND[kind]; this.kind = kind;
    const c1 = M(K.col), c2 = M(K.col2), dark = M(0x1a1410, 0.6);
    this.root = new THREE.Group(); const body = new THREE.Group(); this.body = body; this.root.add(body);
    const [bw, bh, bl] = K.body, top = K.leg + bh * 0.9;
    body.position.y = top;
    const torso = sph(1, c1, bw, bh, bl); body.add(torso);
    const belly = sph(1, c1, bw * 0.9, bh * 0.8, bl * 0.7); belly.position.y = -bh * 0.2; body.add(belly);
    if (K.hump) { const hp = sph(1, c1, bw * 0.5, bh * 0.45, bl * 0.25); hp.position.set(0, bh * 0.75, bl * 0.45); body.add(hp); }
    if (K.saddle) { const sd = sph(1, M(0x8a2a1a, 0.7), bw * 1.04, bh * 0.35, bl * 0.35); sd.position.y = bh * 0.7; body.add(sd); }
    // cuello y cabeza
    this.neck = new THREE.Group(); this.neck.position.set(0, bh * 0.35, bl * 0.85); body.add(this.neck);
    const nk = sph(1, c1, bw * 0.45, bh * 0.5, K.neck * 0.7); nk.position.set(0, K.neck * 0.25, K.neck * 0.35); nk.rotation.x = -0.5; this.neck.add(nk);
    if (K.mane) { const mn = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.08, K.neck * 1.1), c2); mn.position.set(0, K.neck * 0.55, K.neck * 0.3); mn.rotation.x = -0.6; this.neck.add(mn); }
    this.head = new THREE.Group(); this.head.position.set(0, K.neck * 0.5, K.neck * 0.8); this.neck.add(this.head);
    const [hw, hh, hl] = K.head;
    const skull = sph(1, c1, hw, hh, hl * 0.6); this.head.add(skull);
    const snout = sph(1, K.snout ? c1 : c2, hw * 0.8, hh * 0.75, hl * 0.5); snout.position.set(0, -hh * 0.25, hl * 0.55); this.head.add(snout);
    const nose = sph(1, dark, hw * 0.35, hh * 0.25, hl * 0.12); nose.position.set(0, -hh * 0.15, hl * 1.0); this.head.add(nose);
    for (const sx of [-1, 1]) {
      const eye = sph(0.018 * (K.scale || 1) + hw * 0.08, dark); eye.position.set(sx * hw * 0.75, hh * 0.25, hl * 0.25); this.head.add(eye);
      let ear;
      if (K.ears === 'caidas') { ear = sph(1, c2, 0.05, 0.13, 0.025); ear.position.set(sx * hw * 1.1, 0, -hl * 0.1); ear.rotation.z = sx * 0.4; }
      else if (K.ears === 'largas') { ear = new THREE.Mesh(new THREE.ConeGeometry(0.035, 0.24, 6), c1); ear.position.set(sx * hw * 0.6, hh * 1.2, -hl * 0.1); ear.rotation.z = -sx * 0.25; }
      else { ear = new THREE.Mesh(new THREE.ConeGeometry(0.03, 0.08, 4), c2); ear.position.set(sx * hw * 0.6, hh * 1.0, -hl * 0.1); }
      this.head.add(ear);
      if (K.horns) { const hn = new THREE.Mesh(new THREE.ConeGeometry(0.025, 0.16, 6), M(0xd8d0b8, 0.5)); hn.position.set(sx * hw * 0.7, hh * 0.85, -hl * 0.15); hn.rotation.z = -sx * 0.7; this.head.add(hn); }
    }
    // patas con rodilla
    this.legs = [];
    for (const [lx, lz] of [[-1, 1], [1, 1], [-1, -1], [1, -1]]) {
      const hip = new THREE.Group(); hip.position.set(lx * bw * 0.6, top - bh * 0.25, lz * bl * 0.62); this.root.add(hip);
      const up = cyl(K.legR * 1.4, K.legR, K.leg * 0.55, c1); hip.add(up);
      const knee = new THREE.Group(); knee.position.y = -K.leg * 0.55; hip.add(knee);
      const lo = cyl(K.legR, K.legR * 0.8, K.leg * 0.45, c1); knee.add(lo);
      const hoof = cyl(K.legR * 0.95, K.legR, 0.05, dark); hoof.position.y = -K.leg * 0.45 + 0.05; knee.add(hoof);
      this.legs.push({ hip, knee, ph: lz > 0 ? (lx > 0 ? 0 : Math.PI) : (lx > 0 ? Math.PI : 0) });
    }
    // cola con mechón
    this.tail = new THREE.Group(); this.tail.position.set(0, bh * 0.5, -bl * 0.95); body.add(this.tail);
    const tl = cyl(0.015, 0.01, K.tail, c1); this.tail.add(tl);
    const tuft = sph(1, c2, 0.04, 0.08, 0.04); tuft.position.y = -K.tail; this.tail.add(tuft);
    this.tail.rotation.x = 0.25;
    if (kind === 'vaca') { const ud = sph(1, M(0xe8b8a8), bw * 0.35, bh * 0.25, bl * 0.2); ud.position.set(0, -bh * 0.75, -bl * 0.35); body.add(ud); }
    this.root.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
    this.root.scale.setScalar(K.scale || 1);
    R3.scene.add(this.root);
    this.t = Math.random() * 10; this.graze = 0;
  }
  // e: {x, y, face, vx, vy, graze (0..1)}
  sync(e, dt) {
    this.t += dt;
    const spd = Math.hypot(e.vx || 0, e.vy || 0) * S, k = Math.min(1, spd / 0.8);
    this.root.position.set(e.x * S, gh(e.x, e.y), e.y * S);
    this.root.rotation.y = Math.PI / 2 - e.face;
    const f = this.t * (4 + spd * 4);
    for (const L of this.legs) { const s = Math.sin(f + L.ph); L.hip.rotation.x = s * 0.45 * k; L.knee.rotation.x = Math.max(0, -Math.cos(f + L.ph)) * 0.6 * k; }
    this.body.position.y = this.K.leg + this.K.body[1] * 0.9 + Math.abs(Math.sin(f)) * 0.02 * k;
    this.graze += ((e.graze || 0) - this.graze) * Math.min(1, dt * 2);
    this.neck.rotation.x = this.graze * 0.95 + Math.sin(this.t * 1.3) * 0.04;
    this.head.rotation.x = this.graze * 0.3 + (e.graze ? Math.sin(this.t * 6) * 0.08 : 0);
    this.tail.rotation.z = Math.sin(this.t * 2.2) * 0.35; this.tail.rotation.x = 0.25 + Math.sin(this.t * 1.1) * 0.1;
  }
  dispose() { R3.scene.remove(this.root); }
}

// ---------- gallina ----------
export class Hen {
  constructor(brown) {
    const c = M(brown ? 0x8a4a22 : 0xf2ece0, 0.9), red = M(0xc8201a, 0.6), yel = M(0xe0a020, 0.6), dark = M(0x101010, 0.4);
    const g = this.root = new THREE.Group();
    this.body = new THREE.Group(); this.body.position.y = 0.2; g.add(this.body);
    this.body.add(sph(1, c, 0.12, 0.11, 0.16));
    for (let i = 0; i < 5; i++) { const f = sph(1, c, 0.025, 0.09, 0.03); f.position.set((i - 2) * 0.025, 0.09, -0.15); f.rotation.x = -0.6 - Math.abs(i - 2) * 0.1; f.rotation.z = (i - 2) * 0.25; this.body.add(f); }
    this.wings = [-1, 1].map((sx) => { const w = sph(1, c, 0.025, 0.07, 0.11); w.position.set(sx * 0.11, 0.01, -0.01); this.body.add(w); return w; });
    this.neck = new THREE.Group(); this.neck.position.set(0, 0.06, 0.12); this.body.add(this.neck);
    const nk = sph(1, c, 0.05, 0.07, 0.05); nk.position.y = 0.05; this.neck.add(nk);
    this.headG = new THREE.Group(); this.headG.position.set(0, 0.12, 0.02); this.neck.add(this.headG);
    this.headG.add(sph(0.05, c));
    for (let i = 0; i < 3; i++) { const cm = sph(0.018, red); cm.position.set(0, 0.05, -0.02 + i * 0.02); this.headG.add(cm); }
    const wat = sph(1, red, 0.012, 0.025, 0.012); wat.position.set(0, -0.035, 0.04); this.headG.add(wat);
    const bk = new THREE.Mesh(new THREE.ConeGeometry(0.015, 0.045, 5), yel); bk.rotation.x = Math.PI / 2; bk.position.set(0, -0.005, 0.06); this.headG.add(bk);
    for (const sx of [-1, 1]) { const ey = sph(0.008, dark); ey.position.set(sx * 0.035, 0.012, 0.025); this.headG.add(ey); }
    this.legs = [-1, 1].map((sx) => { const l = new THREE.Group(); l.position.set(sx * 0.04, 0.12, 0.0); const sh = cyl(0.009, 0.007, 0.12, yel); l.add(sh); const ft = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.008, 0.05), yel); ft.position.set(0, -0.12, 0.015); l.add(ft); g.add(l); return l; });
    g.traverse((o) => { if (o.isMesh) o.castShadow = true; });
    R3.scene.add(g);
  }
  // h: {x, y, a (dirección), mode: 'pica'|'camina'|'corre', t}
  sync(h) {
    this.root.position.set(h.x / 40, gh(h.x, h.y), h.y / 40); this.root.rotation.y = Math.PI / 2 - h.a;
    const run = h.mode === 'corre', walk = h.mode === 'camina' || run, f = h.t * (run ? 24 : 14);
    this.legs[0].rotation.x = walk ? Math.sin(f) * 0.6 : 0; this.legs[1].rotation.x = walk ? -Math.sin(f) * 0.6 : 0;
    this.body.position.y = 0.2 + (walk ? Math.abs(Math.sin(f)) * 0.02 : 0);
    this.neck.rotation.x = h.mode === 'pica' ? Math.max(0, Math.sin(h.t * 7)) * 1.1 : walk ? Math.sin(f) * 0.15 : 0;
    const flap = run ? Math.sin(h.t * 40) * 0.9 : 0;
    this.wings[0].rotation.z = -flap; this.wings[1].rotation.z = flap;
  }
}
