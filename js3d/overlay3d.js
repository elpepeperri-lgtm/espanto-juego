// Capa en el suelo: reutiliza el dibujo 2D de telegrafiados, peligros, cortes y chispas
import * as THREE from 'three';
import { G } from '../js/state.js';
import { FX, rgba } from '../js/fx.js';
import { drawTelegraphAdd } from '../js/combat.js';
import { Icons } from '../js/icons.js';
import { S, R3 } from './scene3d.js';
import { VLight } from './lights3d.js';

const SIZE = 512, SPAN_M = 24;
export class GroundOverlay {
  constructor() {
    this.cN = document.createElement('canvas'); this.cN.width = this.cN.height = SIZE;
    this.cA = document.createElement('canvas'); this.cA.width = this.cA.height = SIZE;
    this.xN = this.cN.getContext('2d'); this.xA = this.cA.getContext('2d');
    this.tN = new THREE.CanvasTexture(this.cN); this.tA = new THREE.CanvasTexture(this.cA);
    this.tN.colorSpace = this.tA.colorSpace = THREE.SRGBColorSpace;
    // malla subdividida: en la vereda se pega al terreno
    const geo = new THREE.PlaneGeometry(SPAN_M, SPAN_M, 32, 32); geo.rotateX(-Math.PI / 2);
    this.geo = geo; this.lastC = '';
    this.mN = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: this.tN, transparent: true, depthWrite: false, fog: false }));
    this.mA = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: this.tA, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
    this.mN.position.y = 0.05; this.mA.position.y = 0.07;
    this.mN.renderOrder = 1; this.mA.renderOrder = 2;
    R3.scene.add(this.mN, this.mA);
  }
  update() {
    const span = SPAN_M / S, k = SIZE / span;
    // en tercera persona se centra un poco por delante del jugador (lo que se ve)
    let cx = G.cam.x, cy = G.cam.y;
    if (R3.thirdPerson && G.player) { const f = 5 / S; cx = G.player.x + (G.camRightY ?? 0) * f; cy = G.player.y + (G.camRightX ?? 1) * -f; }
    cx = Math.round(cx); cy = Math.round(cy);
    for (const x of [this.xN, this.xA]) { x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, SIZE, SIZE); x.setTransform(k, 0, 0, k, SIZE / 2 - cx * k, SIZE / 2 - cy * k); }
    const n = this.xN, a = this.xA;
    FX.drawDecals(n);
    G.drawGroundExtra && G.drawGroundExtra(n);
    for (const h of G.hazards) { h.drawGround && h.drawGround(n); h.drawTop && h.drawTop(n); }
    for (const e of G.enemies) e.drawGround && e.drawGround(n);
    for (const h of G.pickups) { n.save(); n.translate(h.x, h.y); n.fillStyle = n.strokeStyle = '#5fd36a'; Icons.herb(n, 9); n.restore(); }
    // capa aditiva
    a.globalCompositeOperation = 'lighter';
    for (const e of G.enemies) drawTelegraphAdd(a, e);
    for (const h of G.hazards) h.drawAdd && h.drawAdd(a);
    FX.drawAdd(a);
    const P = G.player;
    if (P && P.blocking && G.state !== 'title') {
      const inWin = G.time - P.blockStart <= P.parryWin;
      a.strokeStyle = inWin ? rgba('white', 0.95) : rgba('pale', 0.4); a.lineWidth = inWin ? 5 : 3;
      a.beginPath(); a.arc(P.x, P.y, P.r + 12, P.face - 1.1, P.face + 1.1); a.stroke();
    }
    a.globalCompositeOperation = 'source-over';
    this.tN.needsUpdate = true; this.tA.needsUpdate = true;
    this.mN.position.x = this.mA.position.x = cx * S;
    this.mN.position.z = this.mA.position.z = cy * S;
    const Wd = R3.world;
    if (Wd && Wd.height && Wd.hgrid) {
      const key = cx + ',' + cy;
      if (key !== this.lastC) {
        this.lastC = key;
        const p = this.geo.attributes.position;
        for (let i = 0; i < p.count; i++) { const x = cx + p.getX(i) / S, y = cy + p.getZ(i) / S; p.setY(i, Wd.height(x, y) + 0.06); }
        p.needsUpdate = true; this.geo.computeBoundingSphere();
        this.mN.position.y = 0; this.mA.position.y = 0.02;
      }
    }
  }
}

// luces temporales para golpes y parries (pool sin sombras)
export class FlashLights {
  constructor(n = 3) {
    this.pool = [];
    for (let i = 0; i < n; i++) { const l = new VLight(0xffffff, 0, 6, 2); R3.scene.add(l); this.pool.push(l); }
  }
  update() {
    const L = FX.lights.slice(-this.pool.length);
    this.pool.forEach((l, i) => {
      const f = L[i];
      if (!f) { l.intensity = 0; return; }
      const k = 1 - f.t / f.dur;
      l.position.set(f.x * S, 1.0, f.y * S);
      l.color.setRGB(...({ gold: [1, 0.78, 0.3], white: [0.9, 0.95, 1], red: [1, 0.25, 0.2] }[f.col] || [1, 0.7, 0.4]));
      l.intensity = 14 * f.a * k;
    });
  }
}
