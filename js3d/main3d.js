import * as THREE from 'three';
// Arranque 3D: misma lógica de juego, dibujo con Three.js + HUD 2D encima
import { G } from '../js/state.js';
import { Input, initInput } from '../js/input.js';
import { Audio } from '../js/audio.js';
import { FX } from '../js/fx.js';
import { Game } from '../js/game.js';
import { computeLayout, drawHUD, drawScreens, handleTaps, drawLogo } from '../js/ui.js';
import { clamp } from '../js/util.js';
import { R3, initRenderer, resize3d, updateCamera, buildEnv, updateEnv } from './scene3d.js';
import { loadCharAssets, Campesino, Patasola, Placeholder, Anima, Espanto, Perro } from './chars3d.js';
import { GroundOverlay, FlashLights } from './overlay3d.js';
import { Post } from './post3d.js';
import { CAM, updateCamera3p, toggleLock, toScreen, saveCamCfg } from './camera3d.js';
import { Icons } from '../js/icons.js';
import { toggleLantern, dark } from '../js/stealth.js';
import { initRadar, drawRadar } from './radar3d.js';
import { Sparks, addBranch3d, updateBranches, Flame3D, Bat } from './fx3d.js';
import { Quad } from './animals3d.js';
import { finishable } from '../js/envweapons.js';
import { initStorm, updateStorm, strike } from './storm3d.js';
import { Fire } from '../js/fire.js';
import { initFire3d, updateFire3d } from './fire3d.js';
import { Explore } from '../js/explore.js';
import { initWorld3d, updateWorld3d, setHouseLit, worldPending } from './world3d.js';
import { Villager, Mohan, Tunda, Madremonte, Caiman, Sombreron, Silbon, Mula, Cabra, RIM, FILL, CAP, DRESS } from './chars3d.js';
import { updateCuento3d, updateTejo3d, drawTejoHUD, updateSustos3d, updateFiesta3d, updateMir3d, updateFog3d } from './explore3d.js';
import { initItems3d, updateItems3d, drawFootprints, drawExploreHUD, drawMap, updateFord3d, updateTrapiche3d, updateProps3d, updateWalkers, drawEnding } from './explore3d.js';
import { Viaje } from '../js/viaje.js';
import { VLight, initLightPool, updateLightPool } from './lights3d.js';
import { Diag } from './diag.js';
window.__ver = 'v24';
Diag.boot('mod');
const _lf = new THREE.Vector3(), _cm = new THREE.Matrix4(), _fr = new THREE.Frustum(), _sp = new THREE.Sphere();

const glc = document.getElementById('gl');
const hud = document.getElementById('hud');
const hx = hud.getContext('2d');
const params = new URLSearchParams(location.search);
G.debug = params.has('debug');
if (params.has('stage')) G.debugStage = Number(params.get('stage'));
G.god = params.has('god');
// modo: mundo abierto (por defecto) o la arena de oleadas (?arena)
const VEREDA = !params.has('arena');
G.is3d = true;
// ojos rojos de la Patasola en la niebla, detrás del campesino (solo en la pantalla de título)
let tEyes = null;
function titleEyes(dt) {
  const on = G.state === 'title' && G.player;
  if (!tEyes) {
    if (!on) return;
    const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d');
    const g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.25, 'rgba(255,60,40,0.9)'); g.addColorStop(1, 'rgba(255,0,0,0)');
    x.fillStyle = g; x.fillRect(0, 0, 64, 64);
    const tex = new THREE.CanvasTexture(c);
    const m = new THREE.SpriteMaterial({ map: tex, color: 0xff3020, blending: THREE.AdditiveBlending, depthWrite: false, depthTest: false, transparent: true, fog: false });
    const halo = new THREE.SpriteMaterial({ map: tex, color: 0x801008, blending: THREE.AdditiveBlending, depthWrite: false, depthTest: false, transparent: true, fog: false, opacity: 0.5 });
    m.color.setRGB(4, 0.5, 0.3); halo.color.setRGB(1.2, 0.08, 0.04);
    tEyes = new THREE.Group(); tEyes.t = 0;
    for (const sx of [-0.2, 0.2]) { const e = new THREE.Sprite(m); e.position.x = sx; e.scale.set(0.42, 0.24, 1); tEyes.add(e); }
    const h = new THREE.Sprite(halo); h.scale.set(2.4, 1.4, 1); tEyes.add(h); tEyes.mats = [m, halo];
    R3.scene.add(tEyes);
  }
  tEyes.visible = !!on; if (!on) return;
  tEyes.t += dt;
  const cam = R3.camera, P = G.player, px = P.x / 40, pz = P.y / 40;
  let dx = px - cam.position.x, dz = pz - cam.position.z; const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l;
  const d = 11 + Math.sin(tEyes.t * 0.3) * 2, side = 5 + Math.sin(tEyes.t * 0.17) * 1.5;
  const ex = px + dx * d - dz * side, ez = pz + dz * d + dx * side; // a la derecha del cuadro, entre la niebla
  const gy = G.world && G.world.height ? G.world.height(ex * 40, ez * 40) : 0;
  tEyes.position.set(ex, gy + 1.75, ez); tEyes.quaternion.copy(cam.quaternion);
  // parpadea y a ratos se apaga, como si se escondiera entre la niebla
  const blink = (tEyes.t % 5.3) > 5.15 ? 0.05 : 1, hide = 0.6 + 0.4 * Math.sin(tEyes.t * 0.45);
  tEyes.mats[0].opacity = blink * (0.35 + hide * 0.65); tEyes.mats[1].opacity = blink * hide * 0.45;
}
const GameX = VEREDA ? Explore : Game;
G.Game = GameX;
const DPR0 = Math.min(window.devicePixelRatio || 1, 2);
let dprCap = DPR0, cap30 = false;
// calidad automática por niveles. Solo toca cosas que NO recompilan shaders: resolución, cada cuántos cuadros se
// redibuja la sombra y su tamaño, densidad del pasto, brillo, distancia a la que se dibuja la gente y, al final,
// un tope fijo de 30 cuadros por segundo (estable en vez de saltar entre 60 y 20). setQ(L) deja todo como en el nivel L.
const QMAX = 6;
function setQ(L) {
  Diag.quality(L);
  const mob = R3.mobile;
  const d = mob ? (L < 2 ? Math.min(DPR0, 1.25) : 1) : (L < 1 ? DPR0 : L < 3 ? Math.min(DPR0, 1.5) : L < 5 ? Math.min(DPR0, 1.25) : 1);
  if (d !== dprCap) { dprCap = d; resize(); }
  R3.shadowEvery = L >= 1 ? (mob ? 3 : 2) : (mob ? 2 : 1);
  const ms = L >= 3 ? 512 : 1024, sh = R3.moon.shadow;
  if (sh.mapSize.x !== ms) { sh.mapSize.set(ms, ms); if (sh.map) { sh.map.dispose(); sh.map = null; } sh.needsUpdate = true; }
  R3.grass = L >= 2 ? 0.45 : 1;
  R3.midR = L >= 3 ? 1 : 2;
  Post.bloomOn = L < 4;
  R3.charDist = L >= 5 ? 35 : mob ? 50 : 80;
  cap30 = L >= 6;
  G.qLevel = L;
}

initRenderer(glc);
initLightPool(R3.scene);
Diag.init(R3.renderer, R3, () => ({ level: G.qLevel || 0, dpr: +R3.renderer.getPixelRatio().toFixed(2), lanternShadow: R3.lanternShadow === true, ao: Post.aoOn !== false, bloom: Post.bloomOn !== false, moonMap: R3.moon.shadow.mapSize.x, cap30, mobile: R3.mobile, shadowEvery: R3.shadowEvery }));
Diag.wrapAudio(Audio);
G.diagTap = (t) => Diag.tap(t);
G.onChunk = (ms) => Diag.chunk(ms);
Post.init(R3.renderer, { mobile: R3.mobile });
if (params.has('nopost')) Post.on = false;
// el teléfono recuerda el nivel de calidad que le funcionó (arranca un nivel más arriba para volver a probar)
// el teléfono arranca en el nivel de calidad que le funcionó la última vez
let q0 = 0; try { q0 = params.has('god') ? 0 : Math.max(0, Math.min(QMAX, +localStorage.getItem('esp_q2') || 0)); if (params.has('q')) q0 = +params.get('q') || 0; } catch (e) { /* */ }
const saveQ = () => { try { localStorage.setItem('esp_q2', String(G.qLevel)); } catch (e) { /* */ } };
// cámara libre en tercera persona (?top = vista vieja desde arriba)
R3.thirdPerson = !params.has('top');
if (R3.thirdPerson) G.camCfg = { get sens() { return CAM.sens; }, cycle() { CAM.sens = CAM.sens % 5 + 1; saveCamCfg(); } };
if (params.has('near')) R3.camZoom = Number(params.get('near')) || 0.45;
function resize() {
  G.W = window.innerWidth; G.H = window.innerHeight;
  G.dpr = Math.min(window.devicePixelRatio || 1, 2);
  hud.width = Math.round(G.W * G.dpr); hud.height = Math.round(G.H * G.dpr);
  G.zoom = Math.min(G.H / 375, G.W / 700);
  resize3d(G.W, G.H, dprCap);
  Post.setSize(Math.round(G.W * dprCap), Math.round(G.H * dprCap));
  computeLayout();
  if (R3.thirdPerson) {
    const L = G.layout, u = L.u, A = L.btn.attack;
    L.camDrag = true;
    // fijar objetivo: arriba del grupo de botones
    L.tog = {
      lock: { x: A.x + 6 * u, y: A.y - 178 * u, r: 25 * u, pt: -9 },
      lantern: { x: A.x - 62 * u, y: A.y - 168 * u, r: 25 * u, pt: -9 },
    };
    if (VEREDA) L.tog.map = { x: L.pause.x, y: L.pause.y + 50 * u, r: L.pause.r, pt: -9 };
  }
}
window.addEventListener('resize', resize);
window.addEventListener('orientationchange', () => setTimeout(resize, 200));
document.addEventListener('visibilitychange', () => { if (document.hidden) { GameX.pause(); Input.clearAll(); } });

// personajes ligados a las entidades del juego
const chars = new Map();
function charFor(e) {
  let c = chars.get(e);
  if (c) return c;
  if (e === G.player) c = new Campesino();
  else if (e.npc) c = new Villager(e);
  else if (e.kind === 'patasola') c = new Patasola();
  else if (e.kind === 'mohan') c = new Mohan();
  else if (e.kind === 'tunda') c = new Tunda();
  else if (e.kind === 'madremonte') c = new Madremonte();
  else if (e.kind === 'sombreron') c = new Sombreron();
  else if (e.kind === 'silbon') c = new Silbon();
  else if (e === G.mule) c = new Quad('mula');
  else if (e.graze !== undefined) c = new Quad('vaca');
  else if (e === G.vdog) c = new Quad('perro');
  else if (e.goat) c = new Cabra();
  else if (e.kind === 'murcielago') c = new Bat();
  else if (e.kind === 'caiman') c = new Caiman();
  else if (e.kind === 'elespanto') { c = new Espanto(); c.root.scale.setScalar(1.75); }
  else if (e.kind === 'anima') c = new Anima({ female: Math.random() < 0.5 });
  else if (e.kind === 'espanto') c = new Espanto();
  else if (e.kind === 'perro') c = new Perro();
  else if (e.kind === 'fatuo' || e.kind === 'candileja') c = new Flame3D(e, e.kind === 'candileja');
  else c = new Placeholder(e);
  // capa 2 = personajes (para la máscara de oclusión)
  if (c.root) c.root.traverse((o) => o.layers.enable(2));
  // el material final (con luz de borde) desde el primer cuadro: si no, se compilaban dos versiones de cada personaje
  if (c.fixMats) { c._fx = 1; c.fixMats(0); }
  chars.set(e, c);
  return c;
}
function syncChars(dt) {
  const alive = new Set();
  if (G.player && G.state !== 'title') alive.add(G.player);
  else if (G.player) alive.add(G.player);
  for (const e of G.enemies) alive.add(e);
  if (VEREDA && G.npcs && G.state !== 'title') for (const n of G.npcs) if (!n.hidden) alive.add(n);
  if (VEREDA && G.walkers && G.state !== 'title') for (const n of G.walkers) if (!n.hidden) alive.add(n);
  if (VEREDA && G.mule && G.state !== 'title') alive.add(G.mule);
  if (VEREDA && G.goat && G.state !== 'title') alive.add(G.goat);
  if (VEREDA && G.state !== 'title') { for (const c of G.cows || []) alive.add(c); if (G.vdog) alive.add(G.vdog); }
  for (const [e, c] of chars) if (!alive.has(e)) { c.dispose(); chars.delete(e); }
  // la gente y los animales del pueblo solo se dibujan (y se animan) si están cerca y dentro del cuadro
  const cam = R3.camera; cam.updateMatrixWorld(); _cm.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse); _fr.setFromProjectionMatrix(_cm);
  const cx = cam.position.x, cz = cam.position.z, far = (R3.charDist || 80) ** 2;
  for (const e of alive) {
    const c = charFor(e);
    if (e !== G.player && !e.kind && c.root && G.state !== 'title') {
      const x = e.x / 40, z = e.y / 40, d2 = (x - cx) ** 2 + (z - cz) ** 2;
      _sp.center.set(x, c.root.position.y + 1, z); _sp.radius = 2.5;
      const vis = d2 < far && (d2 < 9 || _fr.intersectsSphere(_sp));
      if (c.root.visible !== vis) { c.root.visible = vis; if (c.cane) c.cane.visible = vis; if (c.broom) c.broom.g.visible = vis; if (c.hair) c.hair.mesh.visible = vis; }
      if (!vis) { if (c.place) c.place(e.x, e.y, e.face || 0, e.h || 0); continue; }
    }
    c.sync(e, dt);
  }
}

let overlay, flashes;
let last = performance.now(), fpsAcc = 0, fpsN = 0, slow = 0, playT = 0, nSlow = 0, good = 0, probeT = 0, probe = 0, probeAcc = 0, probeN = 0;
function frame(now) {
  requestAnimationFrame(frame);
  // tope de 30: se salta un cuadro de cada dos (cuadros parejos de 33 ms en vez de saltar entre 16 y 50)
  if (cap30 && !probe && now - last < 1000 / 30 - 5) return;
  Diag.begin(now);
  let rdt = (now - last) / 1000; last = now;
  if (rdt > 0.25) rdt = 0.016;
  const dt = Math.min(rdt, 1 / 30);
  G.realTime += rdt;
  fpsAcc += rdt; fpsN++;
  // cuadro lento = se pasó del ritmo buscado (60, o 30 con el tope); un tirón suelto no cuenta como lentitud
  if (rdt > (cap30 && !probe ? 0.042 : 0.021)) nSlow++;
  playT = G.state === 'play' ? playT + rdt : 0;   // los primeros segundos (cargando y compilando) no cuentan
  if (probe) { probe -= rdt; probeAcc += rdt; probeN++; if (probe <= 0) { probe = 0; if (probeAcc / probeN < 0.0185) { setQ(QMAX - 1); saveQ(); } probeAcc = probeN = 0; } }
  if (fpsAcc > 0.5) {
    G.fps = fpsN / fpsAcc;
    const ratio = nSlow / fpsN; fpsAcc = 0; fpsN = 0; nSlow = 0;
    const can = G.state === 'play' && !G.fixedQ && playT > 5 && !probe;
    if (can && ratio > 0.4) {
      good = 0;
      if (++slow >= 2) { slow = 0; if (G.qLevel < QMAX) { setQ(G.qLevel + 1); saveQ(); } }
    } else {
      slow = 0;
      // si va sobrado un buen rato, sube un nivel de calidad
      if (can && ratio < 0.03 && G.qLevel > 0 && !cap30) { if (++good >= 40) { good = 0; setQ(G.qLevel - 1); saveQ(); } } else good = 0;
    }
    // con el tope de 30, cada 45 s prueba 2 s sin tope por si el teléfono ya da 60
    if (cap30 && can) { probeT += 0.5; if (probeT >= 45) { probeT = 0; probe = 2; } }
  }
  Audio.update();
  // mapa abierto: cualquier toque lo cierra
  // D10: tocar una fogata prendida viaja allá; tocar en otro lado cierra
  if (G.state === 'map' && Input.taps.length) { const ts = Input.taps.splice(0); if (!ts.some((t) => t.x !== undefined && Viaje.mapTap(t))) { G.state = 'play'; Input.clearAll(); Audio.play('ui'); } else Input.clearAll(); }
  const st0 = G.state;
  handleTaps();
  // al dar play: antes de mostrar nada se compila en paralelo lo que traiga la partida (pantalla de carga)
  if (st0 === 'title' && G.state === 'play') G.warm = { step: 0, t: 0, p: 0, kind: 'play' };
  Input.update();
  for (const t of Input.toggles.splice(0)) {
    if (G.state !== 'play') continue;
    if (t === 'lock') { const on = toggleLock(); Audio.play(on ? 'select' : 'ui'); }
    if (t === 'lantern' && G.player) toggleLantern(G.player);
    if (t === 'map') { G.state = 'map'; Input.clearAll(); Audio.play('ui'); continue; }
    if (t === 'throw' && G.player) { const T = throwTarget(); Fire.throwLantern(G.player, T.x, T.y); }
  }
  if (G.fade > 0) G.fade = Math.max(0, G.fade - rdt * 1.6);
  let simDt = 0;
  if (G.warm) { /* precompilando: el juego espera */ }
  else if (G.state === 'play') {
    if (G.slowT > 0) { G.slowT -= rdt; if (G.slowT <= 0) G.timeScale = 1; }
    if (G.hitstop > 0) { G.hitstop -= rdt; FX.update(dt * 0.25); }
    else {
      // con menos de 30 cuadros por segundo se simula en pasos de 1/30 (hasta 3) para que el juego no vaya en cámara lenta
      const tot = Math.min(rdt, 0.1), n = Math.max(1, Math.ceil(tot / (1 / 30 + 1e-4))), st = tot / n;
      const ts0 = performance.now();
      for (let k = 0; k < n && G.state === 'play'; k++) { const sd = st * G.timeScale; simDt += sd; G.time += sd; if (G.god && G.player) G.player.hp = G.player.maxHp; GameX.update(sd); Fire.update(sd); }
      Diag.t('sim', performance.now() - ts0);
    }
  } else if (G.state === 'title' || G.state === 'dead') {
    if (G.slowT > 0) { G.slowT -= rdt; if (G.slowT <= 0) G.timeScale = 1; }
    const ts0 = performance.now(); simDt = dt * G.timeScale; G.time += simDt; GameX.update(simDt); Diag.t('sim', performance.now() - ts0);
  } else { simDt = 0; }
  render(simDt, rdt);
  Diag.end();
}

// ---------- precompilado: ningún shader se compila en pleno juego ----------
// En el iPhone cada programa nuevo se traduce a Metal y traba el juego de 0,1 a 2,7 s. Mientras se ve la pantalla de
// carga del título se crea un ejemplar de cada personaje, mito y animal, y se compila todo en paralelo
// (KHR_parallel_shader_compile, sin trabar) en sus dos versiones: opaco y transparente (al aparecer y morir se
// desvanecen). Después un cuadro de verdad, tapado, compila sombras y lo que faltara. Al dar play se repite con lo que
// trae la partida (casi todo ya está compilado).
const protos = [];
function protoList() {
  const L = [];
  for (const k of Object.keys(DRESS)) L.push(() => new Villager({ dress: k, x: 0, y: 0, face: 0 }));
  L.push(() => new Villager({ priest: true }), () => new Villager({ kid: true }), () => new Villager({ female: true }), () => new Villager({}));
  L.push(() => new Patasola(), () => new Mohan(), () => new Tunda(), () => new Madremonte(), () => new Caiman(), () => new Sombreron(), () => new Silbon());
  L.push(() => new Anima({ female: true }), () => new Anima({ female: false }), () => new Espanto(), () => new Perro(), () => new Bat());
  L.push(() => new Quad('mula'), () => new Quad('vaca'), () => new Quad('perro'), () => new Cabra());
  L.push(() => new Flame3D({}, false), () => new Flame3D({}, true));
  return L;
}
function placeProto(c, i) {
  const P = G.player, W = R3.world;
  const bx = P ? P.x : 180 * 40, by = P ? P.y : 186 * 40, a = i * 0.9, r = (2.2 + (i % 4) * 0.9) * 40;
  const x = bx + Math.cos(a) * r, y = by + Math.sin(a) * r, h = W && W.height ? W.height(x, y) : 0;
  if (c.root) { c.root.position.set(x / 40, h, y / 40); c.root.traverse((o) => o.layers.enable(2)); }
  if (c.fixMats) { c._fx = 1; c.fixMats(0); }
}
function warmStep(rdt) {
  const Wm = G.warm; Wm.t += rdt; Wm.st = (Wm.st || 0) + rdt; Wm.t0 = Wm.t0 || performance.now();
  const next = (s) => { Wm.step = s; Wm.st = 0; Diag.note('precompilado paso ' + s); if (Diag.on) console.log('warm', Wm.kind, s, Math.round(performance.now() - Wm.t0)); };
  if (Wm.step === 0) {
    // que el mundo alrededor de la cámara ya esté construido
    Wm.p = 0.15 * Math.min(1, Wm.t / 1.5);
    if ((R3.world && worldPending() === 0 && Wm.t > 0.15) || Wm.t > 10) { Wm.list = Wm.kind === 'titulo' ? protoList() : []; Wm.n = Wm.list.length; next(1); }
    return;
  }
  if (Wm.step === 1) {
    for (let k = 0; k < 2 && Wm.list.length; k++) { const c = Wm.list.shift()(); placeProto(c, protos.length); protos.push(c); }
    Wm.p = 0.15 + 0.35 * (1 - Wm.list.length / Math.max(1, Wm.n));
    if (!Wm.list.length) { next(2); Post.compileAsync(R3.scene, R3.camera).then(() => { if (G.warm === Wm) next(protos.length ? 3 : 5); }); }
    return;
  }
  if (Wm.step === 2 || Wm.step === 4) {
    Wm.p = Math.min(Wm.step === 2 ? 0.8 : 0.92, Wm.p + rdt * 0.06);
    if (Wm.st > 25) next(Wm.step + 1);   // por si el navegador nunca avisa
    return;
  }
  if (Wm.step === 3) {
    for (const c of protos) if (c.setOpacity) c.setOpacity(0.5);
    next(4); Post.compileAsync(R3.scene, R3.camera).then(() => { if (G.warm === Wm) next(5); });
    return;
  }
  if (Wm.step === 5) {
    for (const c of protos) if (c.setOpacity) c.setOpacity(1);
    R3.moon.shadow.needsUpdate = true;
    Post.render(R3.scene, R3.camera, rdt);
    for (const c of protos) c.dispose();
    protos.length = 0;
    Diag.warmDone(Wm.kind, Math.round(performance.now() - Wm.t0));
    if (Wm.kind === 'play') G.fade = 1;
    G.warm = null;
  }
}
function drawWarm(c) {
  const W = G.W, H = G.H, u = G.layout ? G.layout.u : 1, Wm = G.warm;
  c.fillStyle = '#05070d'; c.fillRect(0, 0, W, H);
  if (Wm.kind === 'titulo') drawLogo(c, W / 2, H * 0.2, u);
  const bw = Math.min(W * 0.36, 240 * u), x = W / 2 - bw / 2, y = H * 0.78, bh = Math.max(3, 4 * u);
  c.fillStyle = 'rgba(255,226,168,0.14)'; c.fillRect(x, y, bw, bh);
  c.fillStyle = '#ffe2a8'; c.fillRect(x, y, bw * Math.min(1, Wm.p), bh);
  if (H > W * 1.05) { c.fillStyle = '#05070d'; c.fillRect(0, 0, W, H); }
}

let lastP = null, houseLit = false, vig = null, titleBolt = 3.5;
const CAVE_FOG = new (R3.hemi.color.constructor)(0x05060a);
function makeVignette(w, h) {
  const c = document.createElement('canvas'); c.width = Math.max(2, w >> 1); c.height = Math.max(2, h >> 1);
  const x = c.getContext('2d'), g = x.createRadialGradient(c.width / 2, c.height / 2, Math.min(c.width, c.height) * 0.35, c.width / 2, c.height / 2, Math.hypot(c.width, c.height) * 0.6);
  g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,0.75)'); x.fillStyle = g; x.fillRect(0, 0, c.width, c.height);
  return { c, w, h };
}
function render(simDt, rdt) {
  if (G.player !== lastP) { lastP = G.player; Fire.lantern = null; G.thrownLantern = null; }
  if (G.world && G.world !== R3.world) { if (Fire.world !== G.world) Fire.init(G.world); if (VEREDA) { initWorld3d(G.world); houseLit = false; } else buildEnv(G.world); }
  if (VEREDA && G.run && G.run.quest.kid >= 3 && !houseLit) { houseLit = true; setHouseLit(0, true); }
  if (G.state === 'title' && G.player) { G.cam.x = G.player.x; G.cam.y = G.player.y + 20; }
  if (R3.thirdPerson) { updateCamera3p(rdt); G.lockTarget = CAM.lock; } else updateCamera();
  titleEyes(rdt);
  // pantalla de inicio: de vez en cuando un relámpago ilumina el pueblo (y deja ver siluetas en el monte)
  if (G.state === 'title' && G.player) {
    titleBolt -= rdt;
    if (titleBolt <= 0) { titleBolt = 7 + Math.random() * 8; strike(-CAM.yaw - Math.PI / 2 + (Math.random() - 0.5) * 0.9); Audio.play('thunder', { delay: 0.5 + Math.random() * 0.6 }); }
  } else titleBolt = 3.5;
  let tq = performance.now();
  if (VEREDA) { updateWorld3d(rdt); updateItems3d(); updateFord3d(rdt); updateTrapiche3d(); updateProps3d(); updateWalkers(simDt); } else { updateEnv(rdt); R3.hemi.intensity = 1.5; }
  // farol apagado: casi no se ve nada (pero los ojos de los mitos sí)
  const dk = dark() && G.state !== 'title';
  R3.darkK = (R3.darkK || 0) + ((dk ? 1 : 0) - (R3.darkK || 0)) * Math.min(1, rdt * 4);
  R3.hemi.intensity *= 1 - R3.darkK * 0.72;
  R3.moon.intensity *= 1 - R3.darkK * 0.6;
  // dentro de la cueva casi no entra luz de afuera
  R3.caveK = (R3.caveK || 0) + ((G.inCave ? 1 : 0) - (R3.caveK || 0)) * Math.min(1, rdt * 3);
  if (R3.caveK > 0.01) { R3.hemi.intensity *= 1 - R3.caveK * 0.82; R3.moon.intensity *= 1 - R3.caveK * 0.92; R3.scene.fog.color.lerp(CAVE_FOG, R3.caveK * 0.8); }
  Diag.t('mundo', performance.now() - tq); tq = performance.now();
  updateStorm(rdt);
  syncChars(simDt);
  Diag.t('personajes', performance.now() - tq); tq = performance.now();
  overlay.update();
  flashes.update();
  Sparks.update(rdt * (G.timeScale || 1));
  updateFire3d(simDt);
  updateBranches(simDt);
  if (VEREDA) { voladores(rdt); introLight(rdt); }
  if (G.boltReq !== undefined) { strike(G.boltReq); Audio.play('thunder', { delay: 0.35 }); G.boltReq = undefined; }
  if (G.boltAt) { strike(undefined, G.boltAt); G.boltAt = null; }
  // voladores del final: estallidos de colores sobre la plaza
  if (VEREDA && G.endT > 1 && G.endT < 16 && Math.random() < rdt * 2.2) {
    const P = G.player, cols = ['gold', 'red', 'cyan', 'purple', 'white', 'orange'];
    const x = P.x + (Math.random() - 0.5) * 30 * 40, y = P.y + (Math.random() - 0.5) * 30 * 40, h = (R3.world && R3.world.height ? R3.world.height(P.x, P.y) : 0) + 16 + Math.random() * 10;
    Sparks.burst(x, y, h, 70, { col: cols[(Math.random() * cols.length) | 0], speed: 8, up: 0, grav: 3, life: 1.8, len: 0.06 });
    Audio.play('boom', { delay: 0.3 }); Audio.play('crackle', { delay: 0.5 });
  }
  // color de cine según la hora: cálido de día y al atardecer, frío de noche
  const cu = Post.mComp.uniforms, ck = G.clock ?? 0.8, dusk = (ck > 0.5 && ck < 0.64) || ck < 0.05;
  cu.uWarm.value += ((G.isNight ? 0.15 : dusk ? 1 : 0.6) - cu.uWarm.value) * Math.min(1, rdt * 2);
  cu.uExp.value += ((G.isNight ? 1.45 : 1.0) - cu.uExp.value) * Math.min(1, rdt * 2);
  cu.uBloom.value = G.isNight || G.inCave ? 0.65 : 0.5;
  // borde: azul luna de noche, dorado al atardecer, suave de día
  if (G.isNight || G.inCave) RIM.value.set(0.45, 0.6, 1.0, 0.35); else if (dusk) RIM.value.set(1.0, 0.65, 0.35, 0.25); else RIM.value.set(1.0, 0.95, 0.85, 0.12);
  // personajes: relleno del cielo (de día la cara a contraluz no queda negra) y tope de brillo de noche (el farol no quema)
  if (G.isNight || G.inCave) { FILL.value.set(0.55, 0.65, 1.0, 0.05); CAP.value.set(0.13, 0.13); } else if (dusk) { FILL.value.set(1.0, 0.8, 0.65, 0.12); CAP.value.set(0.8, 0.8); } else { FILL.value.set(0.75, 0.85, 1.0, 0.22); CAP.value.set(1.6, 1.5); }
  // las 6 luces reales toman las fuentes de luz más cercanas a la cámara (número fijo: no se recompila nada)
  _lf.copy(R3.camera.position).lerp(CAM.cl || R3.camera.position, 0.6); updateLightPool(R3.scene, _lf, rdt);
  Diag.t('efectos', performance.now() - tq); tq = performance.now();
  if (G.warm) warmStep(rdt); else Post.render(R3.scene, R3.camera, rdt);
  Diag.t('dibujo', performance.now() - tq); tq = performance.now();
  // HUD 2D
  hx.setTransform(G.dpr, 0, 0, G.dpr, 0, 0);
  hx.clearRect(0, 0, G.W, G.H);
  if (G.warm) { drawWarm(hx); return; }
  if (G.run && G.player && G.player.hp / G.player.maxHp < 0.3 && !G.player.dead) {
    const p = 0.5 + 0.5 * Math.sin(G.realTime * 6);
    hx.globalAlpha = 0.25 + 0.2 * p; hx.strokeStyle = '#a00010'; hx.lineWidth = 40; hx.strokeRect(0, 0, G.W, G.H); hx.globalAlpha = 1;
  }
  // viñeta de cine (se dibuja una vez por tamaño de pantalla)
  if (!vig || vig.w !== G.W || vig.h !== G.H) vig = makeVignette(G.W, G.H);
  if (!Post.on) { hx.globalAlpha = G.state === 'title' ? 1 : 0.55 + (R3.darkK || 0) * 0.35; hx.drawImage(vig.c, 0, 0, G.W, G.H); hx.globalAlpha = 1; }
  FX.drawScreen(hx, G.W, G.H);
  if (G.run && G.run.phase === 'bossIntro' && G.state === 'play') {
    const k = clamp((3 - G.run.timer) / 0.5, 0, 1) * clamp(G.run.timer / 0.4, 0, 1);
    hx.fillStyle = '#000'; hx.fillRect(0, 0, G.W, G.H * 0.12 * k); hx.fillRect(0, G.H - G.H * 0.12 * k, G.W, G.H * 0.12 * k);
  }
  // inicio: franjas de cine y botón para saltarlo
  const IN = G.intro || G.cuento || G.tejo || G.fiesta || G.mirador;
  if (IN && IN.bars > 0.01) { const bh = G.H * 0.11 * IN.bars; hx.fillStyle = '#000'; hx.fillRect(0, 0, G.W, bh); hx.fillRect(0, G.H - bh, G.W, bh); }
  const cine = (VEREDA && G.endT > 0 && G.endT < 14) || !!G.photo || !!(G.intro && G.intro.shot) || !!G.cuento || !!G.tejo || !!(G.fiesta && G.fiesta.shot) || !!(G.mirador && G.mirador.shot);
  if (IN && IN.phase !== 'guarida' && !((IN === G.fiesta || IN === G.mirador) && !IN.shot) && G.state === 'play') drawSkip(hx, IN);
  if (VEREDA) { updateCuento3d(); updateTejo3d(rdt); updateSustos3d(); updateFiesta3d(); updateMir3d(); updateFog3d(); if (G.tejo && G.state === 'play') drawTejoHUD(hx); }
  if (!cine && G.run && (G.state === 'play' || G.state === 'pause' || G.state === 'upgrade') && G.run.phase !== 'bossIntro') drawHUD(hx);
  if (!cine && R3.thirdPerson && G.run && G.state === 'play' && G.run.phase !== 'bossIntro') { drawRadar(hx, rdt); drawCamHUD(hx); if (VEREDA) drawExploreHUD(hx); }
  if (G.state === 'map' && G.run) drawMap(hx);
  if (VEREDA && G.run && G.state === 'play') drawEnding(hx);
  drawScreens(hx);
  Diag.t('hud', performance.now() - tq);
  if (G.debug) { hx.font = '12px monospace'; hx.fillStyle = '#0f0'; hx.textAlign = 'left'; hx.textBaseline = 'top'; hx.fillText(`${G.fps.toFixed(0)} fps  dpr ${dprCap}  calls ${R3.renderer.info.render.calls} tris ${R3.renderer.info.render.triangles}`, 60, G.H - 18); }
}

// voladores de la fiesta del inicio: suben silbando con estela y estallan en colores
const rockets = [];
function voladores(rdt) {
  const IN = G.intro || G.fiesta, W = R3.world;
  if (IN && IN.fireworks && Math.random() < rdt * 0.75 && W && W.height) {
    const a = Math.random() * 6.28, r = 9 + Math.random() * 6, x = (180 + Math.cos(a) * r) * 40, y = (186 + Math.sin(a) * r) * 40;
    rockets.push({ x, y, h: W.height(x, y) + 0.5, t: 0, T: 0.8 + Math.random() * 0.35, dx: (Math.random() - 0.5) * 40, col: ['gold', 'red', 'cyan', 'purple', 'white', 'orange'][(Math.random() * 6) | 0] });
    Audio.at('volador', { x, y });
  }
  for (let i = rockets.length - 1; i >= 0; i--) {
    const k = rockets[i]; k.t += rdt; k.x += k.dx * rdt;
    const h = k.h + k.t * 24 - k.t * k.t * 3;
    Sparks.burst(k.x, k.y, h, 1, { col: 'orange', speed: 0.5, up: -1, grav: 2, life: 0.4, len: 0.03 });
    if (k.t >= k.T) {
      Sparks.burst(k.x, k.y, h, 60, { col: k.col, speed: 7, up: 0, grav: 2.5, life: 1.6, len: 0.06 });
      Audio.at('boom', k, { delay: 0.25 }); Audio.at('crackle', k, { delay: 0.45 });
      rockets.splice(i, 1);
    }
  }
}
// resplandor de la fogata sobre el niño cuando se apagan los faroles (para que el rapto se lea en lo oscuro)
let introL = null;
function introLight(rdt) {
  const IN = G.intro, on = !!(IN && (IN.phase === 'apagon' || IN.phase === 'grito') && IN.kid), W = R3.world;
  if (!introL) { if (!on) return; introL = new VLight(0xff9a55, 0, 11, 1.6); R3.scene.add(introL); }
  const t = G.realTime, tgt = on ? 7 * (0.85 + 0.15 * Math.sin(t * 13) * Math.sin(t * 7.3)) : 0;
  introL.intensity += (tgt - introL.intensity) * Math.min(1, rdt * 3);
  introL.visible = introL.intensity > 0.02;
  if (on && W && W.height) { const k = IN.kid, fx = 182 * 40, fy = 188 * 40, x = k.x + (fx - k.x) * 0.4, y = k.y + (fy - k.y) * 0.4; introL.position.set(x / 40, W.height(x, y) + 1.4, y / 40); }
}
function drawSkip(c, IN) {
  const L = G.layout, u = L.u, s = L.safe || { r: 0, t: 0 };
  const B = IN.skipBtn = { x: G.W - (s.r || 0) - 30 * u, y: (s.t || 0) + 30 * u, r: 18 * u };
  c.save(); c.globalAlpha = 0.55; c.fillStyle = 'rgba(12,16,26,0.5)'; c.beginPath(); c.arc(B.x, B.y, B.r, 0, Math.PI * 2); c.fill();
  c.fillStyle = '#fff'; const w = B.r * 0.42;
  for (const ox of [-w * 0.95, 0.05 * w]) { c.beginPath(); c.moveTo(B.x + ox, B.y - w); c.lineTo(B.x + ox + w, B.y); c.lineTo(B.x + ox, B.y + w); c.closePath(); c.fill(); }
  c.restore();
}

// botón de fijar objetivo y la mira sobre el enemigo fijado
function togBtn(c, B, active, col, draw) {
  const pr = G.realTime - B.pt < 0.12;
  c.fillStyle = pr ? 'rgba(255,255,255,0.2)' : active ? col[0] : 'rgba(12,16,26,0.42)';
  c.beginPath(); c.arc(B.x, B.y, B.r, 0, Math.PI * 2); c.fill();
  c.strokeStyle = active ? col[1] : 'rgba(255,255,255,0.26)'; c.lineWidth = 2; c.stroke();
  c.save(); c.translate(B.x, B.y); c.fillStyle = c.strokeStyle = active ? col[2] : 'rgba(255,255,255,0.85)'; draw(c, B.r * 0.5); c.restore();
}
function drawCamHUD(c) {
  const L = G.layout, u = L.u, P = G.player;
  const lit = P && P.lanternOn !== false;
  togBtn(c, L.tog.lantern, lit, ['rgba(120,80,10,0.45)', 'rgba(255,200,90,0.85)', '#ffd27a'], (cc, s) => Icons.lantern(cc, s, lit));
  // ojos sobre los enemigos: rojo = te ve, amarillo = te busca
  if (P) for (const e of G.enemies) {
    if (e.dead || e.spawnT > 0 || e.seen === undefined) continue;
    const show = dark() || e.alertT > 0;
    if (!show) continue;
    const p = toScreen(e.x, e.y, e === G.boss ? 2.6 : 2.0);
    if (!p || !p.on) continue;
    const pop = e.alertT > 0 ? 1 + e.alertT * 0.6 : 1;
    c.save(); c.translate(p.x, p.y); c.globalAlpha = e.seen ? 0.95 : 0.7;
    c.fillStyle = e.seen ? '#ff4a3a' : '#ffd25a';
    Icons.eye(c, 7 * u * pop);
    c.restore();
  }
  // machete dorado sobre los que se pueden rematar
  if (P) for (const e of G.enemies) {
    if (!finishable(e) || Math.hypot(e.x - P.x, e.y - P.y) > 240) continue;
    const p = toScreen(e.x, e.y, e.boss ? 2.9 : 2.3);
    if (!p || !p.on) continue;
    const k = 0.5 + 0.5 * Math.sin(G.realTime * 8);
    c.save(); c.translate(p.x, p.y - 12 * u); c.rotate(-0.6); c.fillStyle = `rgba(255,${200 + k * 40},90,${0.75 + 0.25 * k})`; Icons.machete(c, (8 + k * 2) * u); c.restore();
  }
  // mira del lanzamiento mientras se mantiene el botón del farol
  for (const q of Input.pointers.values()) if (q.type === 'tog' && q.k === 'lantern' && G.realTime - q.t0 > 0.32 && P && !P.lanternLost) {
    const T = throwTarget(), s = toScreen(T.x, T.y, 0.05);
    if (s && s.on) { const k = 0.5 + 0.5 * Math.sin(G.realTime * 10); c.strokeStyle = `rgba(255,150,60,${0.6 + 0.4 * k})`; c.lineWidth = 3; c.beginPath(); c.ellipse(s.x, s.y, 26 * u, 11 * u, 0, 0, Math.PI * 2); c.stroke(); c.fillStyle = 'rgba(255,150,60,0.25)'; c.fill(); }
  }
  const B = L.tog.lock, on = !!CAM.lock;
  const pr = G.realTime - B.pt < 0.12;
  c.fillStyle = pr ? 'rgba(255,255,255,0.2)' : on ? 'rgba(120,20,20,0.5)' : 'rgba(12,16,26,0.42)';
  c.beginPath(); c.arc(B.x, B.y, B.r, 0, Math.PI * 2); c.fill();
  c.strokeStyle = on ? 'rgba(255,120,100,0.9)' : 'rgba(255,255,255,0.26)'; c.lineWidth = 2; c.stroke();
  c.save(); c.translate(B.x, B.y); c.fillStyle = c.strokeStyle = on ? '#ff8a70' : 'rgba(255,255,255,0.85)'; Icons.target(c, B.r * 0.5); c.restore();
  if (on) {
    const e = CAM.lock, p = toScreen(e.x, e.y, e === G.boss ? 1.3 : 0.9);
    if (p && p.on) {
      const s = (14 + Math.sin(G.realTime * 6) * 2) * u;
      c.strokeStyle = 'rgba(255,90,70,0.9)'; c.lineWidth = 2.5;
      c.beginPath(); c.moveTo(p.x, p.y - s); c.lineTo(p.x + s, p.y); c.lineTo(p.x, p.y + s); c.lineTo(p.x - s, p.y); c.closePath(); c.stroke();
      c.fillStyle = 'rgba(255,90,70,0.9)'; c.beginPath(); c.arc(p.x, p.y, 2.5 * u, 0, Math.PI * 2); c.fill();
    }
  }
}

// a dónde cae el farol: al objetivo fijado o 6,5 m hacia donde mira la cámara
function throwTarget() {
  const P = G.player, L = CAM.lock;
  if (L && Math.hypot(L.x - P.x, L.y - P.y) < 320) return { x: L.x, y: L.y };
  return { x: P.x - Math.sin(CAM.yaw) * 260, y: P.y - Math.cos(CAM.yaw) * 260 };
}

async function start() {
  initInput(hud);
  resize();
  setQ(q0);
  await loadCharAssets();
  Diag.boot('assets');
  GameX.init();
  Diag.boot('init');
  // vibración de verdad en la app del iPhone (Capacitor); en la web no hace nada
  const Hap = window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.Haptics;
  if (Hap) {
    let lastH = 0;
    const buzz = (style) => { const t = performance.now(); if (t - lastH < 70) return; lastH = t; try { Hap.impact({ style }); } catch (e) { /* */ } };
    const sh = FX.shake.bind(FX);
    FX.shake = (a) => { sh(a); if (a >= 0.4) buzz('HEAVY'); else if (a >= 0.2) buzz('MEDIUM'); else if (a >= 0.12) buzz('LIGHT'); };
  }
  if (VEREDA) { initItems3d(); G.drawGroundExtra = drawFootprints; G.onRescue = () => { houseLit = true; setHouseLit(0, true); }; }
  initRadar();
  Sparks.init();
  initStorm();
  initFire3d();
  G.onBranch = (h, fall) => addBranch3d(h, fall);
  G.onFinisher = (e) => { Sparks.burst(e.x, e.y, 1.1, 90, { col: 'gold', speed: 10, life: 0.8 }); CAM.kick = 1.25; };
  G.onSlam = (x, y) => { Sparks.burst(x, y, 0.8, 30, { col: 'white', speed: 6 }); CAM.kick = Math.max(CAM.kick, 0.4); };
  G.onBlast = (x, y) => { Sparks.burst(x, y, 0.4, 60, { col: 'orange', speed: 8, life: 0.8 }); CAM.kick = Math.max(CAM.kick, 0.5); };
  window.__strike = strike;
  // impacto: chispas en el aire y golpe de cámara
  G.onParry = (x, y, gold, ang) => {
    Sparks.burst(x, y, 1.25, gold ? 70 : 45, { col: gold ? 'gold' : 'white', speed: 9, life: 0.6 });
    CAM.kick = gold ? 1 : 0.7;
    Audio.play('slowmo');
  };
  G.onHit = (x, y, heavy, crit, ang, e) => {
    Sparks.burst(x, y, 1.0, crit ? 34 : heavy ? 20 : 10, { col: crit ? 'gold' : e.ghost ? 'cyan' : 'white', ang: ang, spread: 1.4, speed: crit ? 8 : 6 });
    if (crit) CAM.kick = Math.max(CAM.kick, 0.45);
  };
  overlay = new GroundOverlay();
  flashes = new FlashLights();
  window.__G = G; window.__Game = GameX; window.__Input = Input; window.__R3 = R3; window.__chars = chars; window.__CAM = CAM;
  document.getElementById('loading').remove();
  G.warm = { step: 0, t: 0, p: 0, kind: 'titulo' };
  requestAnimationFrame(frame);
}
start();

if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
