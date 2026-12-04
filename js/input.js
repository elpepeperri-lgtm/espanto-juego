// Controles táctiles multitouch + teclado/mouse (solo para pruebas en PC)
import { G } from './state.js';
import { Audio } from './audio.js';

export const BTNS = ['attack', 'block', 'dodge', 'run', 'stolen'];
const KEYMAP = {
  KeyJ: 'attack', Space: 'attack', KeyK: 'block', KeyL: 'dodge', ShiftLeft: 'run', ShiftRight: 'run', KeyI: 'stolen', KeyU: 'stolen',
};
export const Input = {
  mx: 0, my: 0,
  held: { attack: 0, block: 0, dodge: 0, run: 0, stolen: 0 },
  pressT: { attack: -9, block: -9, dodge: -9, run: -9, stolen: -9 },
  stick: { active: false, id: null, bx: 0, by: 0, kx: 0, ky: 0 },
  camDX: 0, camDY: 0, camTouch: false, toggles: [], rawX: 0, rawY: 0,
  keys: new Set(),
  pointers: new Map(),
  taps: [],
  lastUse: 0,
  buffered(name, win = 0.18) {
    if (G.time - this.pressT[name] <= win) { this.pressT[name] = -9; return true; }
    return false;
  },
  peek(name, win = 0.18) { return G.time - this.pressT[name] <= win; },
  isHeld(name) {
    if (this.held[name] > 0) return true;
    for (const k in KEYMAP) if (KEYMAP[k] === name && this.keys.has(k)) return true;
    return false;
  },
  clearAll() {
    for (const b of BTNS) { this.held[b] = 0; this.pressT[b] = -9; }
    this.camDX = this.camDY = 0; this.camTouch = false;
    this.pointers.clear(); this.stick.active = false; this.stick.id = null; this.mx = this.my = 0; this.keys.clear();
  },
  update() {
    let kx = 0, ky = 0;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) kx -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) kx += 1;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) ky -= 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) ky += 1;
    if (kx || ky) { const l = Math.hypot(kx, ky); this.mx = kx / l; this.my = ky / l; this.kbMove = true; }
    else if (this.kbMove) { this.mx = this.my = 0; this.kbMove = false; }
    if (this.stick.active) {
      const L = G.layout, R = L.stickR, s = this.stick;
      const dx = s.kx - s.bx, dy = s.ky - s.by, d = Math.hypot(dx, dy);
      const m = Math.min(1, d / R);
      const dz = 0.12;
      const mm = m < dz ? 0 : (m - dz) / (1 - dz);
      this.mx = d > 0 ? (dx / d) * mm : 0; this.my = d > 0 ? (dy / d) * mm : 0;
    } else if (!this.kbMove) { this.mx = this.my = 0; }
    // en 3D el joystick es relativo a la cámara: arriba = hacia donde se mira
    this.rawX = this.mx; this.rawY = this.my;
    if (typeof G.camYaw === 'number') {
      const c = Math.cos(G.camYaw), s = Math.sin(G.camYaw), x = this.mx, y = this.my;
      this.mx = c * x + s * y; this.my = -s * x + c * y;
    }
    if (this.keys.has('KeyQ')) this.camDX -= 9;
    if (this.keys.has('KeyE')) this.camDX += 9;
  },
};

function hitC(b, x, y, k = 1) { return b && Math.hypot(x - b.x, y - b.y) <= b.r * k; }

function down(id, x, y) {
  Input.lastUse = G.realTime;
  if (G.state !== 'play') { Input.taps.push({ x, y }); return; }
  const L = G.layout;
  // saltar el inicio (botón de dos flechas arriba a la derecha)
  const SK = G.intro || G.cuento || G.tejo || (G.fiesta && G.fiesta.shot ? G.fiesta : null) || (G.mirador && G.mirador.shot ? G.mirador : null);
  if (SK && SK.skipBtn && hitC(SK.skipBtn, x, y, 1.4)) { SK.skipReq = true; return; }
  if (hitC(L.pause, x, y, 1.5)) { Input.taps.push({ x, y, pause: true }); return; }
  // botón más cercano dentro de su radio ampliado
  let best = null, bd = 1e9;
  for (const b of BTNS) {
    const B = L.btn[b];
    const d = Math.hypot(x - B.x, y - B.y);
    if (d <= B.r * 1.28 && d < bd) { bd = d; best = b; }
  }
  // botones de alternar (fijar objetivo, farol...): solo existen en 3D
  if (!best && L.tog) for (const k in L.tog) { const B = L.tog[k]; if (Math.hypot(x - B.x, y - B.y) <= B.r * 1.3) { B.pt = G.realTime; if (k !== 'lantern') Input.toggles.push(k); Input.pointers.set(id, { type: 'tog', k, t0: G.realTime }); return; } }
  if (best) {
    Input.pointers.set(id, { type: 'btn', b: best });
    Input.held[best]++;
    Input.pressT[best] = G.time;
    L.btn[best].pt = G.realTime;
    return;
  }
  if (x < G.W * 0.5 && !Input.stick.active) {
    const s = Input.stick;
    s.active = true; s.id = id;
    s.bx = Math.max(x, L.safe.l + L.stickR * 0.6); s.by = Math.min(Math.max(y, L.safe.t + L.stickR), G.H - L.safe.b - L.stickR * 0.6);
    s.kx = x; s.ky = y;
    Input.pointers.set(id, { type: 'stick' });
  } else if (x >= G.W * 0.5 && L.camDrag) {
    // dedo libre en la mitad derecha: gira la cámara
    Input.pointers.set(id, { type: 'cam', lx: x, ly: y });
  }
}
function move(id, x, y) {
  const p = Input.pointers.get(id);
  if (p && p.type === 'cam') { Input.camDX += x - p.lx; Input.camDY += y - p.ly; p.lx = x; p.ly = y; Input.camTouch = true; return; }
  if (!p || p.type !== 'stick') return;
  const s = Input.stick, R = G.layout.stickR;
  s.kx = x; s.ky = y;
  const dx = x - s.bx, dy = y - s.by, d = Math.hypot(dx, dy);
  if (d > R * 1.3) { s.bx = x - (dx / d) * R * 1.3; s.by = y - (dy / d) * R * 1.3; }
}
function up(id) {
  const p = Input.pointers.get(id);
  if (!p) return;
  if (p.type === 'btn') Input.held[p.b] = Math.max(0, Input.held[p.b] - 1);
  if (p.type === 'stick') { Input.stick.active = false; Input.stick.id = null; }
  // farol: toque = prender/apagar, mantener = lanzarlo
  if (p.type === 'tog' && p.k === 'lantern') Input.toggles.push(G.realTime - p.t0 > 0.32 ? 'throw' : 'lantern');
  if (p.type === 'cam') Input.camTouch = [...Input.pointers.values()].filter((q) => q.type === 'cam').length > 1;
  Input.pointers.delete(id);
}

export function initInput(canvas) {
  const opt = { passive: false };
  canvas.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    Audio.unlock();
    try { canvas.setPointerCapture(e.pointerId); } catch (er) { /* */ }
    down(e.pointerId, e.clientX, e.clientY);
  }, opt);
  canvas.addEventListener('pointermove', (e) => { e.preventDefault(); move(e.pointerId, e.clientX, e.clientY); }, opt);
  const end = (e) => { e.preventDefault(); Audio.unlock(); up(e.pointerId); };
  document.addEventListener('touchend', () => Audio.unlock(), { passive: true });
  canvas.addEventListener('pointerup', end, opt);
  canvas.addEventListener('pointercancel', end, opt);
  canvas.addEventListener('lostpointercapture', (e) => up(e.pointerId));
  // bloquear gestos del navegador (zoom, scroll, menú)
  for (const ev of ['touchstart', 'touchmove', 'touchend', 'gesturestart', 'gesturechange', 'contextmenu', 'dblclick', 'selectstart']) {
    document.addEventListener(ev, (e) => { if (e.cancelable) e.preventDefault(); }, opt);
  }
  window.addEventListener('keydown', (e) => {
    Audio.unlock();
    if (e.code === 'Escape' || e.code === 'KeyP') { Input.taps.push({ key: 'pause' }); return; }
    if (e.code === 'Enter') { Input.taps.push({ key: 'enter' }); }
    if (['Digit1', 'Digit2', 'Digit3'].includes(e.code)) Input.taps.push({ key: e.code });
    if (G.state === 'album' && (e.code === 'ArrowLeft' || e.code === 'ArrowRight')) Input.taps.push({ key: e.code });
    if (!e.repeat && e.code === 'KeyF') Input.toggles.push('lantern');
    if (!e.repeat && e.code === 'KeyT') Input.toggles.push('lock');
    if (!e.repeat && e.code === 'KeyG') Input.toggles.push('throw');
    if (!e.repeat && e.code === 'KeyM') { if (G.state === 'map') Input.taps.push({ key: 'map' }); else Input.toggles.push('map'); }
    if (!e.repeat && KEYMAP[e.code]) Input.pressT[KEYMAP[e.code]] = G.time;
    Input.keys.add(e.code);
    if (e.code === 'Space' || e.code.startsWith('Arrow')) e.preventDefault();
  });
  window.addEventListener('keyup', (e) => Input.keys.delete(e.code));
  window.addEventListener('blur', () => Input.clearAll());
}
