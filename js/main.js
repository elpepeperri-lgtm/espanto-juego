// Arranque, bucle principal y orden de dibujo
import { G } from './state.js';
import { Input, initInput } from './input.js';
import { Audio } from './audio.js';
import { FX, drawGlow } from './fx.js';
import { Game } from './game.js';
import { computeLayout, drawHUD, drawScreens, handleTaps } from './ui.js';
import { Icons } from './icons.js';
import { clamp, TAU } from './util.js';

const canvas = document.getElementById('c');
const ctx = canvas.getContext('2d', { alpha: false, desynchronized: true });
const params = new URLSearchParams(location.search);
G.debug = params.has('debug');
if (params.has('stage')) G.debugStage = Number(params.get('stage'));
G.god = params.has('god');
let dprCap = 2, vignette = null;

function resize() {
  G.W = window.innerWidth; G.H = window.innerHeight;
  G.dpr = Math.min(window.devicePixelRatio || 1, dprCap);
  canvas.width = Math.round(G.W * G.dpr); canvas.height = Math.round(G.H * G.dpr);
  G.zoom = Math.min(G.H / 375, G.W / 700);
  computeLayout();
  vignette = document.createElement('canvas');
  vignette.width = 256; vignette.height = 256;
  const v = vignette.getContext('2d');
  const g = v.createRadialGradient(128, 128, 60, 128, 128, 182);
  g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,0.62)');
  v.fillStyle = g; v.fillRect(0, 0, 256, 256);
}
window.addEventListener('resize', resize);
window.addEventListener('orientationchange', () => setTimeout(resize, 200));
document.addEventListener('visibilitychange', () => { if (document.hidden) { Game.pause(); Input.clearAll(); } });

const lights = [];
function render() {
  const c = ctx, W = G.W, H = G.H, dpr = G.dpr, z = G.zoom;
  if (W < 2 || H < 2) { if (window.innerWidth > 1) resize(); return; }
  c.setTransform(dpr, 0, 0, dpr, 0, 0);
  c.globalCompositeOperation = 'source-over'; c.globalAlpha = 1;
  c.fillStyle = '#05070d'; c.fillRect(0, 0, W, H);
  const Wd = G.world;
  if (!Wd) return;
  const ox = W / 2 - G.cam.x * z + FX.sx, oy = H / 2 - G.cam.y * z + FX.sy;
  const worldT = () => c.setTransform(dpr * z, 0, 0, dpr * z, dpr * ox, dpr * oy);
  worldT();
  Wd.drawGround(c);
  Wd.drawWater(c);
  FX.drawDecals(c);
  for (const h of G.hazards) h.drawGround && h.drawGround(c);
  for (const e of G.enemies) e.drawGround && e.drawGround(c);
  // hierbas curativas
  for (const h of G.pickups) {
    c.save(); c.translate(h.x, h.y + Math.sin(h.t * 3) * 2); c.fillStyle = '#5fd36a'; c.strokeStyle = '#5fd36a';
    Icons.herb(c, 9); c.restore();
  }
  // sombras y entidades ordenadas por altura en pantalla
  const P = G.player;
  if (P && G.state !== 'title') P.drawShadow(c);
  for (const e of G.enemies) e.drawShadow && e.drawShadow(c);
  const ents = G.enemies.slice();
  if (P && G.state !== 'title') ents.push(P);
  ents.sort((a, b) => a.y - b.y);
  for (const e of ents) e.draw(c);
  FX.drawNormal(c);
  for (const h of G.hazards) h.drawTop && h.drawTop(c);
  Wd.drawCanopy(c);
  Wd.drawFog(c);
  // oscuridad con luces
  lights.length = 0;
  if (P && G.state !== 'title') {
    const L = P.lantern;
    lights.push({ x: L.x, y: L.y, r: 255 * P.lanternFlick, a: 1 });
    lights.push({ x: P.x, y: P.y, r: 70, a: 0.8 });
  } else {
    lights.push({ x: G.cam.x, y: G.cam.y + 30, r: 380, a: 0.8 });
  }
  Wd.lights(lights);
  for (const e of G.enemies) e.lights && e.lights(lights);
  for (const h of G.hazards) h.light && h.light(lights);
  for (const h of G.pickups) lights.push({ x: h.x, y: h.y, r: 40, a: 0.4 });
  FX.lightList(lights);
  c.setTransform(dpr, 0, 0, dpr, 0, 0);
  Wd.drawDarkness(c, lights);
  // pasada aditiva: brillos, ojos, telegrafiados, chispas
  worldT();
  c.globalCompositeOperation = 'lighter';
  Wd.drawAdd(c);
  for (const h of G.pickups) drawGlow(c, h.x, h.y, 22, 'green', 0.45 + 0.2 * Math.sin(h.t * 4));
  for (const e of G.enemies) e.drawAdd && e.drawAdd(c);
  for (const h of G.hazards) h.drawAdd && h.drawAdd(c);
  if (P && G.state !== 'title') P.drawAdd(c);
  FX.drawAdd(c);
  c.globalCompositeOperation = 'source-over';
  Wd.drawFog(c, 0.22);
  // espacio de pantalla
  c.setTransform(dpr, 0, 0, dpr, 0, 0);
  Wd.drawRain(c);
  c.drawImage(vignette, -W * 0.08, -H * 0.15, W * 1.16, H * 1.3);
  if (P && G.run && P.hp / P.maxHp < 0.3 && !P.dead) {
    const p = 0.5 + 0.5 * Math.sin(G.realTime * 6);
    c.globalAlpha = 0.25 + 0.2 * p; c.globalCompositeOperation = 'source-over';
    c.strokeStyle = '#a00010'; c.lineWidth = 40; c.strokeRect(0, 0, W, H); c.globalAlpha = 1;
  }
  FX.drawScreen(c, W, H);
  // presentación del jefe: franjas de cine
  if (G.run && G.run.phase === 'bossIntro' && G.state === 'play') {
    const k = clamp((3 - G.run.timer) / 0.5, 0, 1) * clamp(G.run.timer / 0.4, 0, 1);
    c.fillStyle = '#000';
    c.fillRect(0, 0, W, H * 0.12 * k); c.fillRect(0, H - H * 0.12 * k, W, H * 0.12 * k);
  }
  if (G.run && (G.state === 'play' || G.state === 'pause' || G.state === 'upgrade') && !(G.run.phase === 'bossIntro')) drawHUD(c);
  drawScreens(c);
  if (G.debug) {
    c.font = '12px monospace'; c.fillStyle = '#0f0'; c.textAlign = 'left'; c.textBaseline = 'top';
    c.fillText(`${G.fps.toFixed(0)} fps  dpr ${G.dpr}  e ${G.enemies.length}  p ${FX.parts.length}`, 60, G.H - 18);
  }
}

let last = performance.now(), fpsAcc = 0, fpsN = 0, slowFrames = 0;
function frame(now) {
  requestAnimationFrame(frame);
  let rdt = (now - last) / 1000; last = now;
  if (rdt > 0.25) rdt = 0.016;
  const dt = Math.min(rdt, 1 / 30);
  G.realTime += rdt;
  fpsAcc += rdt; fpsN++;
  if (fpsAcc > 0.5) {
    G.fps = fpsN / fpsAcc; fpsAcc = 0; fpsN = 0;
    // si va lento, baja la resolución interna
    if (G.fps < 50 && G.state === 'play') { if (++slowFrames >= 4 && dprCap > 1.25) { dprCap -= 0.25; resize(); slowFrames = 0; } }
    else slowFrames = 0;
  }
  Audio.update();
  handleTaps();
  Input.update();
  if (G.fade > 0) G.fade = Math.max(0, G.fade - rdt * 1.6);
  if (G.state === 'play') {
    if (G.slowT > 0) { G.slowT -= rdt; if (G.slowT <= 0) G.timeScale = 1; }
    if (G.hitstop > 0) { G.hitstop -= rdt; FX.update(dt * 0.25); }
    else {
      const sdt = dt * G.timeScale;
      G.time += sdt;
      if (G.god && G.player) G.player.hp = G.player.maxHp;
      Game.update(sdt);
    }
  } else if (G.state === 'title' || G.state === 'dead') {
    if (G.slowT > 0) { G.slowT -= rdt; if (G.slowT <= 0) G.timeScale = 1; }
    G.time += dt * G.timeScale;
    Game.update(dt * G.timeScale);
  }
  render();
}

initInput(canvas);
resize();
Game.init();
window.__G = G; window.__Game = Game; window.__Input = Input;
requestAnimationFrame(frame);

if ('serviceWorker' in navigator && location.protocol === 'https:') {
  navigator.serviceWorker.register('sw.js').catch(() => {});
}
