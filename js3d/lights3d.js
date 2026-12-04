// Luces con número fijo: en iPhone cada vez que cambia cuántas luces hay prendidas, todos los materiales se
// recompilan (segundos de traba). Por eso el juego no usa PointLight directo: crea luces "virtuales" (VLight, que se
// mueven, prenden y apagan igual) y cada cuadro las POOL luces reales, siempre presentes, toman las más cercanas.
import * as THREE from 'three';

const ALL = new Set();
const POOL = [];
const K = 6;
export class VLight extends THREE.Object3D {
  constructor(color = 0xffffff, intensity = 1, distance = 0, decay = 2) {
    super();
    this.isVLight = true; this.color = new THREE.Color(color); this.intensity = intensity; this.distance = distance; this.decay = decay;
    this.castShadow = false; this._detT = 0;
    ALL.add(this);
  }
  dispose() { ALL.delete(this); }
}
export function initLightPool(scene) {
  for (let i = 0; i < K; i++) { const l = new THREE.PointLight(0xffffff, 0, 10, 2); l.castShadow = false; scene.add(l); POOL.push(l); }
}
const _v = new THREE.Vector3(), cands = [];
function attached(o, scene) { let p = o, vis = true; while (p.parent) { if (!p.visible) vis = false; p = p.parent; } return p === scene ? (vis && o.visible ? 2 : 1) : 0; }
export function updateLightPool(scene, focus, dt) {
  cands.length = 0;
  for (const L of ALL) {
    const a = attached(L, scene);
    if (a === 0) { L._detT += dt; if (L._detT > 3) ALL.delete(L); continue; }
    L._detT = 0;
    if (a === 1 || !(L.intensity > 0.01)) continue;
    L.getWorldPosition(_v);
    const d = _v.distanceTo(focus), reach = L.distance || 20;
    if (d > reach + 30) continue;
    cands.push({ L, x: _v.x, y: _v.y, z: _v.z, s: L.intensity * reach / (1 + (d / (reach * 0.6)) ** 2) });
  }
  cands.sort((a, b) => b.s - a.s);
  for (let i = 0; i < K; i++) {
    const P = POOL[i], c = cands[i];
    if (!c) { P.intensity = 0; continue; }
    P.position.set(c.x, c.y, c.z); P.color.copy(c.L.color); P.intensity = c.L.intensity; P.distance = c.L.distance; P.decay = c.L.decay;
  }
}
