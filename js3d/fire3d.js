// Dibujo del fuego: llamas instanciadas, luz que tiembla, brasas y pasto que se vuelve ceniza
import * as THREE from 'three';
import { G } from '../js/state.js';
import { FX } from '../js/fx.js';
import { Fire } from '../js/fire.js';
import { S, R3 } from './scene3d.js';
import { Sparks } from './fx3d.js';
import { VLight } from './lights3d.js';

const MAX = 500;
let flames, lights = [], t = 0;
const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), p3 = new THREE.Vector3(), sc = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);

function flameTexture() {
  const c = document.createElement('canvas'); c.width = 64; c.height = 128;
  const x = c.getContext('2d');
  const g = x.createRadialGradient(32, 96, 2, 32, 80, 60);
  g.addColorStop(0, 'rgba(255,250,210,1)'); g.addColorStop(0.25, 'rgba(255,190,70,0.95)'); g.addColorStop(0.55, 'rgba(240,90,20,0.6)'); g.addColorStop(1, 'rgba(120,20,0,0)');
  x.fillStyle = g;
  x.beginPath(); x.moveTo(32, 4); x.bezierCurveTo(52, 50, 62, 80, 52, 110); x.quadraticCurveTo(32, 128, 12, 110); x.bezierCurveTo(2, 80, 12, 50, 32, 4); x.fill();
  const tx = new THREE.CanvasTexture(c); tx.colorSpace = THREE.SRGBColorSpace;
  return tx;
}

export function initFire3d() {
  const a = new THREE.PlaneGeometry(0.9, 1.3); a.translate(0, 0.6, 0);
  const b = a.clone(); b.rotateY(Math.PI / 2);
  const geo = new THREE.BufferGeometry();
  // dos planos cruzados
  const pa = [...a.attributes.position.array, ...b.attributes.position.array], ua = [...a.attributes.uv.array, ...b.attributes.uv.array];
  const ia = [...a.index.array, ...Array.from(b.index.array, (v) => v + 4)];
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pa, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(ua, 2)); geo.setIndex(ia);
  const mat = new THREE.MeshBasicMaterial({ map: flameTexture(), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false });
  flames = new THREE.InstancedMesh(geo, mat, MAX);
  flames.count = 0; flames.frustumCulled = false; flames.renderOrder = 4;
  R3.scene.add(flames);
  for (let i = 0; i < 2; i++) { const l = new VLight(0xff8a30, 0, 12, 1.6); R3.scene.add(l); lights.push(l); }
  G.onAsh = (k) => {
    const c = Fire.cellXY(k);
    FX.decal(c.x, c.y, 26, 'rgba(10,8,6,0.55)', 10);
    const env = R3.env; if (!env || !env.grassCells) return;
    const ids = env.grassCells.get(k); if (!ids) return;
    m4.makeScale(0, 0, 0);
    for (const i of ids) env.grass.setMatrixAt(i, m4);
    env.grass.instanceMatrix.needsUpdate = true;
  };
}

export function updateFire3d(dt) {
  if (!flames) return;
  t += dt;
  const list = Fire.list, n = Math.min(MAX, list.length);
  const gh = (x, y) => (R3.world && R3.world.height ? R3.world.height(x, y) : 0);
  let cx = 0, cy = 0;
  const camYaw = Math.atan2(R3.camera.position.x, R3.camera.position.z);
  for (let i = 0; i < n; i++) {
    const k = list[i], c = Fire.cellXY(k), life = Fire.burn[k];
    const h = Math.min(1, life / 1.2) * (Fire.dry[k] ? 1 : 0.6);
    const f = 0.75 + Math.sin(t * 13 + k) * 0.15 + Math.sin(t * 7.7 + k * 3) * 0.1;
    const jx = Math.sin(k * 12.9) * 12, jy = Math.cos(k * 7.3) * 12;
    p3.set((c.x + jx) * S, gh(c.x, c.y), (c.y + jy) * S);
    q.setFromAxisAngle(up, camYaw + k);
    sc.set(h * (0.8 + f * 0.3), h * f * 1.25, h * (0.8 + f * 0.3));
    m4.compose(p3, q, sc); flames.setMatrixAt(i, m4);
    cx += c.x; cy += c.y;
    if (Math.random() < dt * 1.2) Sparks.burst(c.x, c.y, 0.5 + Math.random() * 0.6, 1, { col: 'orange', speed: 1.2, up: 2.5, grav: -0.5, life: 1.2, len: 0.08 });
  }
  flames.count = n;
  flames.instanceMatrix.needsUpdate = true;
  // luces: centro del incendio y una celda al azar
  if (n) {
    cx /= n; cy /= n;
    const fl = 0.8 + Math.sin(t * 17) * 0.12 + Math.random() * 0.1;
    lights[0].position.set(cx * S, 1.6, cy * S); lights[0].intensity = Math.min(40, 10 + n * 0.8) * fl;
    const r = Fire.cellXY(list[(t * 3 | 0) % n]);
    lights[1].position.set(r.x * S, 1.0, r.y * S); lights[1].intensity = 14 * fl;
  } else { lights[0].intensity *= 0.85; lights[1].intensity *= 0.85; }
}
