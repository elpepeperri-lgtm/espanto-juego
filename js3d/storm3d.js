// Tormenta eléctrica: cada rayo ilumina el monte un segundo y deja ver siluetas de mitos escondidos
import * as THREE from 'three';
import { G } from '../js/state.js';
import { Audio } from '../js/audio.js';
import { FX } from '../js/fx.js';
import { spawnEnemy } from '../js/enemies.js';
import { S, R3 } from './scene3d.js';
import { CAM } from './camera3d.js';
import { Espanto, Patasola } from './chars3d.js';
import { glowTexture } from './tex.js';

const FLASH_SKY = new THREE.Color(0x8a9ac8);
const silMat = new THREE.MeshBasicMaterial({ color: 0x000000, fog: false });
let lurkers = [], bolt = null, flash = 0, lastBoost = 0, flashT = 0, pulses = [];

function makeLurker(kind) {
  const c = kind === 'patasola' ? new Patasola() : new Espanto();
  if (c.hair) { c.hair.dispose(); c.hair = null; }
  c.root.traverse((o) => { if (o.isMesh || o.isSkinnedMesh) { o.material = silMat; o.castShadow = false; } if (o.isLight) o.intensity = 0; if (o.isSprite) o.visible = false; });
  // ojos rojos que brillan un instante
  const eyeMat = new THREE.SpriteMaterial({ map: glowTexture(), color: 0xff3020, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, transparent: true });
  for (const sx of [-0.06, 0.06]) { const s = new THREE.Sprite(eyeMat); s.scale.set(0.16, 0.16, 1); s.position.set(sx, kind === 'patasola' ? 1.62 : 1.9, 0.12); c.root.add(s); }
  c.play('Idle_Loop');
  c.root.visible = false;
  return { c, kind, x: 0, y: 0, face: 0, eyeMat };
}

function makeBolt() {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(40 * 3), 3));
  const m = new THREE.LineBasicMaterial({ color: 0xdde6ff, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false });
  const l = new THREE.Line(g, m); l.frustumCulled = false; l.visible = false;
  R3.scene.add(l);
  return l;
}
function shapeBolt(cx, cz) {
  const p = bolt.geometry.attributes.position;
  let x = cx, y = 38, z = cz;
  for (let i = 0; i < 40; i++) { p.setXYZ(i, x, y, z); x += (Math.random() - 0.5) * 2.4; z += (Math.random() - 0.5) * 2.4; y -= 1; }
  p.needsUpdate = true;
}

// coloca las siluetas en la oscuridad, varias delante de la cámara
function placeLurkers() {
  const P = G.player; if (!P) return;
  for (const L of lurkers) {
    const front = Math.random() < 0.65;
    const base = front ? -CAM.yaw - Math.PI / 2 : Math.random() * Math.PI * 2;
    const a = base + (Math.random() - 0.5) * (front ? 1.4 : 3);
    const d = (9 + Math.random() * 8) / S;
    let x = P.x + Math.cos(a) * d, y = P.y + Math.sin(a) * d;
    const W = G.world;
    if (W) { x = Math.max(40, Math.min(W.w - 40, x)); y = Math.max(40, Math.min(W.h - 40, y)); }
    L.x = x; L.y = y; L.face = Math.atan2(P.y - y, P.x - x);
    L.c.place(x, y, L.face);
  }
}

export function initStorm() {
  lurkers = [makeLurker('espanto'), makeLurker('patasola'), makeLurker('espanto')];
  bolt = makeBolt();
  placeLurkers();
}

// rayo (puede llamarse desde fuera: tormenta forzada)
export function strike(ang, at) {
  const P = G.player; if (!P) return;
  flashT = 1.1; pulses = [0, 0.16, 0.42 + Math.random() * 0.2];
  const a = ang ?? Math.random() * Math.PI * 2;
  // D9: rayo en un punto exacto (los que tira El Espanto)
  if (at) { shapeBolt(at.x * S, at.y * S); return; }
  shapeBolt(P.x * S + Math.cos(a) * 30, P.y * S + Math.sin(a) * 30);
  // ¿alguna silueta cercana se vuelve real? (emboscada)
  const run = G.run;
  if (run && run.phase === 'fight' && G.state === 'play' && !G.boss && !G.intro && G.enemies.filter((e) => !e.dead).length < 4) {
    const near = lurkers.filter((L) => Math.hypot(L.x - P.x, L.y - P.y) < 12 / S);
    if (near.length && Math.random() < 0.45) {
      const L = near[0];
      setTimeout(() => { if (G.state === 'play' && G.player) { spawnEnemy('espanto', L.x, L.y, { hp: 1, dmg: 1, wind: 1 }, { spawnT: 0.3 }); } }, 900);
    }
  }
}

export function updateStorm(dt) {
  const W = G.world; if (!W || !G.player) return;
  // el juego marca el rayo con darkBoost: aquí se vuelve un destello largo con parpadeos
  if (W.darkBoost > lastBoost + 0.2) strike();
  lastBoost = W.darkBoost;
  if (flashT > 0) {
    flashT -= dt;
    const t = 1.1 - flashT;
    let f = 0;
    for (const p of pulses) { const q = t - p; if (q >= 0) f = Math.max(f, Math.exp(-q * 7)); }
    flash = Math.max(f, flashT > 0 ? 0.18 * (flashT / 1.1) : 0);
    W.darkBoost = Math.max(W.darkBoost, flash * 0.6); lastBoost = W.darkBoost;
    if (flashT <= 0) { flash = 0; placeLurkers(); }
  } else flash = 0;
  // luz del rayo
  R3.moon.intensity += flash * 7;
  R3.hemi.intensity += flash * 2.2;
  R3.scene.fog.density *= 1 - flash * 0.75;
  // el cielo se aclara con el rayo (sin pisar el color del día o la noche)
  if (R3.sky) R3.sky.u.uFlash.value = flash * 0.6;
  if (R3.scene.background && !R3.skyBase) R3.skyBase = R3.scene.background.clone();
  if (!R3.scene.background) { /* cielo en shader */ } else {
  if (!R3.skyOwned) R3.skyBase.copy(R3.scene.background);
  if (flash > 0) { R3.scene.background.copy(R3.skyBase).lerp(FLASH_SKY, flash * 0.45); R3.skyOwned = true; }
  else if (R3.skyOwned) { R3.scene.background.copy(R3.skyBase); R3.skyOwned = false; }
  }
  bolt.visible = flash > 0.5 && flashT > 0.75;
  bolt.material.opacity = flash;
  for (const L of lurkers) {
    L.c.root.visible = flash > 0.12;
    L.eyeMat.opacity = Math.min(1, flash * 2);
    if (L.c.root.visible) L.c.mixer.update(dt);
  }
}
export const stormFlash = () => flash;
