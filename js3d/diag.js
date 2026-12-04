// Modo diagnóstico (para medir en el iPhone sin Mac): fps, ms por cuadro, draw calls, programas, memoria,
// cuadros largos con lo que pasó en ellos y tiempos de arranque. Se prende tocando 5 veces la esquina
// superior izquierda del título (o con ?diag). Siempre registra (es barato); solo dibuja si está prendido.
import * as THREE from 'three';
import { G } from '../js/state.js';

const B = (window.__boot = window.__boot || {});
const LONG = 50;
let R = null, R3 = null, getQ = () => ({});
let on = false, panel = null, txt = null, full = true;
let lastNow = 0, t0 = 0, prevWork = 0, prevEv = null, prevSeg = null;
let cur = null, seg = null, lastProg = 0, lastTex = 0, lastGeo = 0, lastSig = '', lastState = '';
let frames = 0, sum = 0, worst = 0, over33 = 0, over50 = 0, over100 = 0, worstAt = '';
const byScene = {};
const longs = [], events = [];
let winSum = 0, winN = 0, winWorst = 0, fps = 0, avg = 0, winT = 0, ctxLost = 0, uiT = 0;
let tapN = 0, tapT = 0, lastDown = 0;

function fresh() { return { prog: 0, progN: [], tex: 0, geo: 0, add: 0, play: 0, playMs: 0, buf: 0, ls: [], chunk: [], q: [], sig: '', note: [] }; }
cur = fresh(); seg = {};

function scene() {
  const s = [G.state];
  if (G.intro) s.push('trailer:' + (G.intro.phase || '?'));
  if (G.boss) s.push('jefe:' + G.boss.kind);
  if (G.fiesta) s.push('fiesta'); if (G.mirador) s.push('mirador'); if (G.cuento) s.push('cuento'); if (G.tejo) s.push('tejo');
  if (G.inCave) s.push('cueva');
  if (G.run && G.state !== 'title') s.push(G.isNight ? 'noche' : 'dia');
  if (G.world && G.world.rain > 0.2) s.push('lluvia');
  try { if (G.player && G.world && G.world.zoneAt && G.state !== 'title') s.push(G.world.zoneAt(G.player.x, G.player.y)); } catch (e) { /* */ }
  return s.join(' ');
}
function group(a) { const m = {}; for (const x of a) m[x] = (m[x] || 0) + 1; return Object.entries(m).map(([k, n]) => (n > 1 ? k + ' x' + n : k)).join(', '); }
function stamp(ms) { return (ms / 1000).toFixed(1) + 's'; }
function ev(s) { events.push(stamp(performance.now()) + ' ' + s); if (events.length > 80) events.shift(); }

export const Diag = {
  get on() { return on; },
  init(renderer, r3, qInfo) {
    R = renderer; R3 = r3; getQ = qInfo || getQ;
    R.info.autoReset = false;
    try { on = new URLSearchParams(location.search).has('diag') || localStorage.getItem('esp_diag') === '1'; } catch (e) { /* */ }
    // ganchos: objetos agregados a la escena, buffers de audio, guardados en localStorage
    const add0 = THREE.Object3D.prototype.add;
    THREE.Object3D.prototype.add = function (...o) { cur.add += o.length; return add0.apply(this, o); };
    const AC = window.AudioContext || window.webkitAudioContext;
    if (AC && AC.prototype.createBuffer) { const cb = AC.prototype.createBuffer; AC.prototype.createBuffer = function (...a) { cur.buf++; return cb.apply(this, a); }; }
    try {
      const si = Storage.prototype.setItem;
      Storage.prototype.setItem = function (k, v) { const t = performance.now(); const r = si.call(this, k, v); cur.ls.push(k + ':' + (String(v).length) + 'b/' + (performance.now() - t).toFixed(1) + 'ms'); return r; };
    } catch (e) { /* */ }
    const c = R.domElement;
    const dn = () => { lastDown = performance.now(); };
    window.addEventListener('pointerdown', dn, true); window.addEventListener('touchstart', dn, { capture: true, passive: true }); window.addEventListener('keydown', dn, true);
    c.addEventListener('webglcontextlost', (e) => { e.preventDefault(); ctxLost++; ev('CONTEXTO WEBGL PERDIDO'); cur.note.push('contexto perdido'); });
    c.addEventListener('webglcontextrestored', () => { ev('contexto webgl recuperado'); });
    lastProg = R.info.programs ? R.info.programs.length : 0;
    if (on) this.show();
  },
  // tiempos por parte del cuadro
  t(name, ms) { seg[name] = (seg[name] || 0) + ms; },
  wrapAudio(A) {
    const p0 = A.play.bind(A);
    A.play = (n, o) => { const t = performance.now(); p0(n, o); cur.play++; cur.playMs += performance.now() - t; };
  },
  chunk(ms) { cur.chunk.push(Math.round(ms)); },
  quality(L) { cur.q.push(L); ev('calidad -> nivel ' + L); },
  note(s) { cur.note.push(s); },
  warmDone(kind, ms) {
    const n = R.info.programs ? R.info.programs.length : 0;
    if (kind === 'titulo') { B.precompT = ms; B.prog0 = n; } else { B.precompP = ms; B.prog1 = n; }
    ev('precompilado ' + kind + ' ' + ms + 'ms, programas ' + n);
  },
  boot(k) { if (B[k] === undefined) B[k] = Math.round(performance.now()); },
  begin(now) {
    const iv = lastNow ? now - lastNow : 0; lastNow = now; t0 = performance.now();
    R.info.reset();
    if (iv > 0 && iv < 5000) {
      frames++; sum += iv; winSum += iv; winN++; winWorst = Math.max(winWorst, iv);
      const sc = (G.intro ? 'trailer' : G.state === 'play' ? (G.boss ? 'jefe' : 'juego') : G.state);
      const S = byScene[sc] || (byScene[sc] = { n: 0, sum: 0, worst: 0, o33: 0, o100: 0 });
      S.n++; S.sum += iv; S.worst = Math.max(S.worst, iv); if (iv > 33.4) S.o33++; if (iv > 100) S.o100++;
      if (iv > 33.4) over33++; if (iv > LONG) over50++; if (iv > 100) over100++;
      if (iv > worst) { worst = iv; worstAt = stamp(now) + ' ' + scene(); }
      if (iv > LONG && prevEv) {
        const E = prevEv, parts = [];
        if (E.prog) parts.push('PROGRAMAS +' + E.prog + ' (' + group(E.progN) + ')');
        if (E.tex) parts.push('texturas +' + E.tex);
        if (E.geo) parts.push('geometrias ' + (E.geo > 0 ? '+' : '') + E.geo);
        if (E.add > 2) parts.push('objetos agregados ' + E.add);
        if (E.chunk.length) parts.push('trozos ' + E.chunk.join('/') + 'ms');
        if (E.play) parts.push('sonidos ' + E.play + ' (' + E.playMs.toFixed(1) + 'ms)');
        if (E.buf) parts.push('buffers audio ' + E.buf);
        if (E.ls.length) parts.push('guardado ' + E.ls.join(' '));
        if (E.q.length) parts.push('calidad ' + E.q.join(','));
        if (E.sig) parts.push('cambio luz/sombra ' + E.sig);
        if (E.note.length) parts.push(E.note.join(' '));
        const sg = Object.entries(prevSeg || {}).filter(([, v]) => v >= 2).map(([k, v]) => k + ' ' + v.toFixed(0)).join(' ');
        longs.push(stamp(now) + ' ' + Math.round(iv) + 'ms (js ' + Math.round(prevWork) + 'ms' + (sg ? ': ' + sg : '') + ') [' + scene() + '] ' + (parts.join(' | ') || 'sin causa visible (GPU, recolector o el sistema)'));
        if (longs.length > 150) longs.splice(0, 1);
      }
    }
    if (G.state !== lastState) {
      if (lastState === 'title' && G.state === 'play') { if (B.play === undefined) B.play = Math.round(lastDown || now); ev('play (toque en ' + stamp(lastDown || now) + ')'); }
      lastState = G.state;
    }
    if (G.state === 'title' && !G.warm) this.boot('titulo');
    if (G.state === 'play' && !G.warm && B.play !== undefined) this.boot(G.intro ? 'trailer' : 'juego');
    cur = fresh(); seg = {};
  },
  end() {
    const work = performance.now() - t0;
    const info = R.info, P = info.programs || [];
    if (P.length !== lastProg) {
      cur.prog = P.length - lastProg;
      if (cur.prog > 0) for (let i = Math.max(0, P.length - cur.prog); i < P.length; i++) cur.progN.push(P[i].name || (String(P[i].cacheKey || '').split(',').find((x) => /^(basic|lambert|phong|standard|physical|toon|sprite|points|depth|distance|dashed|shadow|matcap|normal)$/.test(x)) || 'shader'));
      if (cur.prog > 0 && B.play !== undefined) ev('programas +' + cur.prog + ' [' + scene() + '] ' + group(cur.progN));
      lastProg = P.length;
    }
    cur.tex = info.memory.textures - lastTex; lastTex = info.memory.textures;
    cur.geo = info.memory.geometries - lastGeo; lastGeo = info.memory.geometries;
    const q = getQ();
    const sig = [q.level, q.dpr, q.lanternShadow ? 'F' : 'f', q.ao ? 'A' : 'a', q.bloom ? 'B' : 'b', q.moonMap].join(' ');
    if (sig !== lastSig) { if (lastSig) { cur.sig = lastSig + ' -> ' + sig; ev('ajuste ' + cur.sig); } lastSig = sig; }
    prevEv = cur; prevWork = work; prevSeg = seg;
    winT += work;
    // ventana de medio segundo para el panel
    if (winN && (lastNow - uiT > 500)) {
      uiT = lastNow; fps = 1000 / (winSum / winN); avg = winSum / winN;
      if (on && panel) this.draw(winWorst, winT / winN);
      winSum = 0; winN = 0; winWorst = 0; winT = 0;
    }
  },
  tap(t) {
    // 5 toques en la esquina superior izquierda del título en menos de 3 s
    if (!(t.x < G.W * 0.18 && t.y < G.H * 0.22)) return false;
    const n = performance.now();
    if (n - tapT > 3000) tapN = 0;
    tapT = n; tapN++;
    if (tapN >= 5) { tapN = 0; this.toggle(); }
    return true;
  },
  toggle() {
    on = !on;
    try { localStorage.setItem('esp_diag', on ? '1' : '0'); } catch (e) { /* */ }
    if (on) this.show(); else this.hide();
  },
  show() {
    on = true;
    if (panel) { panel.style.display = 'block'; return; }
    panel = document.createElement('div');
    panel.style.cssText = 'position:fixed;left:calc(env(safe-area-inset-left) + 70px);top:4px;z-index:50;font:10px/1.25 ui-monospace,Menlo,monospace;color:#9f9;background:rgba(0,0,0,.62);padding:4px 6px;border-radius:6px;pointer-events:none;white-space:pre;max-width:60vw';
    txt = document.createElement('div'); panel.appendChild(txt);
    const row = document.createElement('div'); row.style.cssText = 'margin-top:4px;display:flex;gap:6px;pointer-events:auto';
    const mk = (label, fn) => { const b = document.createElement('button'); b.textContent = label; b.style.cssText = 'font:11px ui-monospace,Menlo,monospace;padding:5px 8px;border-radius:5px;border:1px solid #6c6;background:#132;color:#cfc'; let tt = 0; b.addEventListener('touchend', (e) => { e.stopPropagation(); tt = performance.now(); fn(b); }, { passive: true }); b.addEventListener('click', (e) => { e.stopPropagation(); if (performance.now() - tt > 800) fn(b); }); for (const k of ['pointerdown', 'touchstart', 'touchmove']) b.addEventListener(k, (e) => e.stopPropagation(), { passive: true }); row.appendChild(b); return b; };
    mk('copiar informe', (b) => this.copy(b));
    mk('borrar', () => this.reset());
    mk('-', (b) => { full = !full; b.textContent = full ? '-' : '+'; });
    mk('x', () => this.toggle());
    panel.appendChild(row);
    document.body.appendChild(panel);
  },
  hide() { if (panel) panel.style.display = 'none'; },
  reset() { frames = sum = worst = over33 = over50 = over100 = 0; worstAt = ''; longs.length = 0; events.length = 0; for (const k in byScene) delete byScene[k]; ev('borrado'); },
  draw(wWorst, wWork) {
    const i = R.info, q = getQ();
    let s = fps.toFixed(0) + ' fps  ' + avg.toFixed(1) + 'ms (peor ' + wWorst.toFixed(0) + ' js ' + wWork.toFixed(1) + ')';
    if (full) {
      s += '\ncalls ' + i.render.calls + '  tris ' + (i.render.triangles / 1000).toFixed(0) + 'k  prog ' + (i.programs ? i.programs.length : 0);
      s += '\ntex ' + i.memory.textures + '  geo ' + i.memory.geometries + '  q ' + (q.level || 0) + '  dpr ' + q.dpr;
      s += '\n>33ms ' + (frames ? (100 * over33 / frames).toFixed(1) : 0) + '%  >100ms ' + over100 + '  peor ' + worst.toFixed(0);
      if (longs.length) s += '\n' + longs[longs.length - 1].slice(0, 120);
    }
    txt.textContent = s;
  },
  report() {
    const i = R.info, q = getQ(), L = [];
    const gl = R.getContext();
    let gpu = '?';
    try { const ext = gl.getExtension('WEBGL_debug_renderer_info'); gpu = ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER); } catch (e) { /* */ }
    L.push('ESPANTO informe de rendimiento  ' + new Date().toISOString());
    L.push('version ' + (window.__ver || '?') + '  app ' + (window.Capacitor ? 'ipa' : 'web'));
    L.push('equipo ' + navigator.userAgent);
    L.push('pantalla ' + G.W + 'x' + G.H + ' dpr nativo ' + (window.devicePixelRatio || 1) + '  dpr usado ' + q.dpr + '  gpu ' + gpu);
    L.push('webgl2 ' + (R.capabilities.isWebGL2 ? 'si' : 'no') + '  parallel_shader_compile ' + (gl.getExtension('KHR_parallel_shader_compile') ? 'si' : 'no') + '  maxTex ' + R.capabilities.maxTextureSize);
    L.push('calidad nivel ' + (q.level || 0) + '  sombra farol ' + (q.lanternShadow ? 'si' : 'no') + '  AO ' + (q.ao ? 'si' : 'no') + '  bloom ' + (q.bloom ? 'si' : 'no') + '  sombra luna ' + q.moonMap);
    L.push('');
    L.push('ARRANQUE (ms desde que abre la pagina)');
    L.push('  html ' + (B.html ?? '?') + '  modulos ' + (B.mod ?? '?') + '  modelos ' + (B.assets ?? '?') + '  init ' + (B.init ?? '?') + '  titulo listo ' + (B.titulo ?? '?'));
    L.push('  precompilado titulo ' + (B.precompT ?? '?') + 'ms (' + (B.prog0 ?? '?') + ' programas)  precompilado play ' + (B.precompP ?? '?') + 'ms (' + (B.prog1 ?? '?') + ')');
    const fst = B.trailer ?? B.juego;
    L.push('  play ' + (B.play ?? '?') + '  primer cuadro ' + (B.trailer !== undefined ? 'trailer ' : 'juego ') + (fst ?? '?') + (B.play !== undefined && fst !== undefined ? '  (play->primer cuadro ' + (fst - B.play) + ' ms)' : ''));
    L.push('PROGRAMAS COMPILADOS DESPUES DEL PRECOMPILADO: ' + (B.prog1 !== undefined ? (i.programs.length - B.prog1) + ' (desde el play)' : B.prog0 !== undefined ? (i.programs.length - B.prog0) + ' (desde el titulo)' : '?'));
    L.push('');
    L.push('CUADROS ' + frames + '  promedio ' + (frames ? (sum / frames).toFixed(1) : 0) + 'ms  >33ms ' + over33 + ' (' + (frames ? (100 * over33 / frames).toFixed(2) : 0) + '%)  >50ms ' + over50 + '  >100ms ' + over100);
    L.push('  peor ' + worst.toFixed(0) + 'ms en ' + worstAt);
    for (const [k, S] of Object.entries(byScene)) L.push('  ' + k + ': ' + S.n + ' cuadros, ' + (S.sum / S.n).toFixed(1) + 'ms prom, peor ' + S.worst.toFixed(0) + ', >33 ' + (100 * S.o33 / S.n).toFixed(1) + '%, >100 ' + S.o100);
    L.push('ahora: calls ' + i.render.calls + '  tris ' + i.render.triangles + '  programas ' + (i.programs ? i.programs.length : 0) + '  texturas ' + i.memory.textures + '  geometrias ' + i.memory.geometries + '  contexto perdido ' + ctxLost);
    L.push('');
    L.push('CUADROS LARGOS (>' + LONG + 'ms), ultimos ' + longs.length + ':');
    for (const l of longs) L.push('  ' + l);
    L.push('');
    L.push('EVENTOS:');
    for (const e of events) L.push('  ' + e);
    return L.join('\n');
  },
  async copy(b) {
    const s = this.report();
    let ok = false;
    try { await navigator.clipboard.writeText(s); ok = true; } catch (e) { /* */ }
    if (!ok) {
      const ta = document.createElement('textarea'); ta.value = s; ta.style.cssText = 'position:fixed;left:0;top:0;opacity:0'; document.body.appendChild(ta);
      ta.focus(); ta.select(); ta.setSelectionRange(0, s.length);
      try { ok = document.execCommand('copy'); } catch (e) { /* */ }
      ta.remove();
    }
    if (b) { b.textContent = ok ? 'copiado' : 'no se pudo'; setTimeout(() => { b.textContent = 'copiar informe'; }, 1500); }
    window.__report = s;
    return ok;
  },
};
