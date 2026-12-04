// Sonido 100% sintetizado con Web Audio
import { G } from './state.js';
import { clamp, rand, randi, pick } from './util.js';

let ac = null, master, sfx, mus, amb, noise, rainG, windG, droneG;
let nextAmb = 0, nextStep = 0, step = 0, mode = 'none', bpm = 84;
const droneLevel = (m) => (m === 'none' ? 0.0001 : m === 'boss' ? 0.09 : m === 'title' ? 0.06 : 0.045);
let phrase = 0, rest = 8, noteIdx = 4, intensity = 0;
// D5: escena musical (día 0..1, amenaza 0..1), suavizada paso a paso
let sDay = 1, sThreat = 0, mDay = 1, mThreat = 0, lastDrone = 0;

function init() {
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch (e) { /* opcional */ }
  ac = new AC();
  const comp = ac.createDynamicsCompressor();
  comp.threshold.value = -16; comp.knee.value = 10; comp.ratio.value = 4; comp.attack.value = 0.003; comp.release.value = 0.2;
  comp.connect(ac.destination);
  master = ac.createGain(); master.gain.value = G.muted ? 0 : 0.9; master.connect(comp);
  sfx = gain(0.85, master); mus = gain(0.5, master); amb = gain(0.55, master);
  // ruido blanco compartido
  const len = ac.sampleRate * 2;
  noise = ac.createBuffer(1, len, ac.sampleRate);
  const d = noise.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
  // lluvia continua
  const rs = ac.createBufferSource(); rs.buffer = noise; rs.loop = true;
  const hp = ac.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 700;
  const lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 6500;
  rainG = gain(0.0001, amb);
  rs.connect(hp); hp.connect(lp); lp.connect(rainG); rs.start();
  // viento
  const ws = ac.createBufferSource(); ws.buffer = noise; ws.loop = true; ws.playbackRate.value = 0.5;
  const bp = ac.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 380; bp.Q.value = 0.6;
  windG = gain(0.05, amb);
  const lfo = ac.createOscillator(); lfo.frequency.value = 0.07;
  const lg = ac.createGain(); lg.gain.value = 0.04; lfo.connect(lg); lg.connect(windG.gain); lfo.start();
  ws.connect(bp); bp.connect(windG); ws.start();
  // dron grave (tipo gaita macho sostenida)
  droneG = gain(0.0001, mus);
  const dl = ac.createBiquadFilter(); dl.type = 'lowpass'; dl.frequency.value = 340; dl.connect(droneG);
  for (const f of [55, 82.4, 110.2]) {
    const o = ac.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f; o.detune.value = rand(-6, 6);
    const og = ac.createGain(); og.gain.value = f === 55 ? 0.5 : 0.25; o.connect(og); og.connect(dl); o.start();
  }
  droneG.gain.value = droneLevel(mode);
}
function gain(v, dest) { const g = ac.createGain(); g.gain.value = v; g.connect(dest); return g; }
function dst(pan, bus) {
  bus = bus || sfx;
  if (pan && ac.createStereoPanner) { const p = ac.createStereoPanner(); p.pan.value = clamp(pan, -1, 1); p.connect(bus); return p; }
  return bus;
}
function envG(t, dur, peak, att, dest) {
  const g = ac.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(Math.max(peak, 0.0002), t + att);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  g.connect(dest);
  return g;
}
function nz(t, dur, o = {}) {
  const s = ac.createBufferSource(); s.buffer = noise; s.loop = true;
  if (o.rate) s.playbackRate.value = o.rate;
  const f = ac.createBiquadFilter(); f.type = o.ft || 'bandpass';
  f.frequency.setValueAtTime(o.f || 1000, t);
  if (o.f2) f.frequency.exponentialRampToValueAtTime(o.f2, t + dur);
  f.Q.value = o.q ?? 1;
  const g = envG(t, dur, o.g ?? 0.4, o.a ?? 0.004, dst(o.pan, o.bus));
  s.connect(f); f.connect(g);
  s.start(t, Math.random() * 1.5); s.stop(t + dur + 0.05);
}
function tn(t, dur, o = {}) {
  const s = ac.createOscillator(); s.type = o.type || 'sine';
  s.frequency.setValueAtTime(o.f || 440, t);
  if (o.f2) s.frequency.exponentialRampToValueAtTime(o.f2, t + dur * (o.glide || 1));
  if (o.det) s.detune.value = o.det;
  let node = s;
  if (o.lp) { const f = ac.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = o.lp; s.connect(f); node = f; }
  const g = envG(t, dur, o.g ?? 0.3, o.a ?? 0.004, dst(o.pan, o.bus));
  node.connect(g);
  s.start(t); s.stop(t + dur + 0.05);
}

const SFX = {
  swing(t, p, o) {
    const h = o.heavy;
    nz(t, h ? 0.26 : 0.17, { f: h ? 420 : 700, f2: h ? 2400 : 3400, q: 1.3, g: h ? 0.42 : 0.3, a: 0.025, pan: p });
    nz(t + 0.02, 0.1, { f: 5000, q: 3, g: 0.05, pan: p });
  },
  hit(t, p, o) {
    const h = o.heavy;
    tn(t, h ? 0.22 : 0.15, { f: h ? 170 : 200, f2: 38, g: h ? 1 : 0.75, pan: p });
    nz(t, 0.06, { ft: 'lowpass', f: 3500, g: 0.6, pan: p });
    nz(t, 0.16, { f: 480, q: 2.2, g: 0.4, pan: p });
    if (h) nz(t, 0.35, { ft: 'lowpass', f: 1000, f2: 160, g: 0.5, pan: p });
    if (o.ghost) tn(t, 0.3, { f: 1100, f2: 300, g: 0.12, type: 'triangle', pan: p });
  },
  crit(t, p) {
    tn(t, 0.4, { f: 120, f2: 30, g: 1, pan: p });
    nz(t, 0.08, { ft: 'highpass', f: 3000, g: 0.6, pan: p });
    [1600, 2400].forEach((f) => tn(t, 0.5, { f, g: 0.1, pan: p }));
  },
  parry(t, p, o) {
    [1250, 1880, 2630, 3420, 4700].forEach((f, i) => tn(t, 0.7 - i * 0.1, { f: f * rand(0.985, 1.015), g: 0.15 - i * 0.015, pan: p }));
    nz(t, 0.07, { ft: 'highpass', f: 3500, g: 0.6, pan: p });
    tn(t, 0.15, { f: 220, f2: 55, g: 0.8, pan: p });
    if (o.gold) {
      [880, 1318, 1760, 2637].forEach((f, i) => tn(t + 0.04 * i, 1.6, { f, g: 0.12, a: 0.01 }));
      tn(t + 0.06, 0.8, { f: 1760, f2: 3520, g: 0.06, type: 'triangle' });
    }
  },
  block(t, p) { tn(t, 0.11, { f: 240, f2: 85, g: 0.65, pan: p }); nz(t, 0.08, { f: 1500, q: 3, g: 0.45, pan: p }); },
  guardBreak(t, p) { nz(t, 0.35, { f: 900, f2: 180, q: 1, g: 0.55, pan: p }); tn(t, 0.35, { f: 320, f2: 70, type: 'sawtooth', lp: 900, g: 0.32, pan: p }); },
  dodge(t, p) { nz(t, 0.22, { f: 280, f2: 1500, q: 0.9, g: 0.28, a: 0.03, pan: p }); },
  perfectDodge(t) { tn(t, 0.6, { f: 500, f2: 1400, type: 'triangle', g: 0.1 }); nz(t, 0.5, { f: 3500, f2: 700, q: 5, g: 0.12 }); },
  hurt(t) { tn(t, 0.24, { f: 230, f2: 70, type: 'sawtooth', lp: 800, g: 0.38 }); tn(t, 0.16, { f: 120, f2: 40, g: 0.8 }); },
  teleWhite(t, p) { tn(t, 0.32, { f: 2650, g: 0.1, pan: p }); tn(t, 0.26, { f: 3975, g: 0.05, pan: p }); },
  teleGold(t, p) { [659, 988, 1319].forEach((f, i) => tn(t + i * 0.045, 1.0, { f, g: 0.11, a: 0.01, pan: p })); },
  teleRed(t, p) {
    tn(t, 0.42, { f: 115, f2: 44, g: 1, pan: p });
    nz(t, 0.26, { ft: 'lowpass', f: 520, g: 0.5, pan: p });
    tn(t, 0.5, { f: 72, f2: 55, type: 'sawtooth', lp: 320, g: 0.28, pan: p });
  },
  shine(t, p) { tn(t, 0.12, { f: 4300, f2: 5600, g: 0.035, pan: p }); },
  thump(t, p, o) { const g = o.g ?? 0.6; tn(t, 0.2, { f: 95, f2: 38, g, pan: p }); nz(t, 0.1, { ft: 'lowpass', f: 380, g: g * 0.6, pan: p }); },
  step(t, p) { nz(t, 0.05, { ft: 'lowpass', f: 600, g: 0.06, pan: p }); },
  steal(t) {
    [523, 659, 784, 1047, 1319].forEach((f, i) => tn(t + i * 0.06, 0.4, { f, type: 'triangle', g: 0.13 }));
    nz(t, 0.6, { f: 6000, f2: 2000, q: 3, g: 0.06 });
  },
  stolenUse(t, p) { nz(t, 0.5, { f: 200, f2: 2000, q: 1, g: 0.42, pan: p }); tn(t, 0.45, { f: 300, f2: 950, type: 'triangle', g: 0.16, pan: p }); },
  boom(t, p) { tn(t, 0.6, { f: 130, f2: 28, g: 1, pan: p }); nz(t, 0.7, { ft: 'lowpass', f: 1400, f2: 90, g: 0.75, pan: p }); },
  scream(t, p) {
    for (let i = 0; i < 3; i++) tn(t, 0.85, { f: 520 + i * 41, f2: 280, type: 'sawtooth', lp: 2600, g: 0.08, pan: p, det: rand(-25, 25), a: 0.04 });
    nz(t, 0.85, { f: 2600, f2: 800, q: 2, g: 0.16, pan: p, a: 0.04 });
  },
  splash(t, p) { nz(t, 0.5, { f: 1900, f2: 280, q: 0.8, g: 0.42, pan: p }); nz(t, 0.2, { ft: 'lowpass', f: 400, g: 0.3, pan: p }); },
  whirl(t, p) { nz(t, 1.6, { f: 300, f2: 1400, q: 1.5, g: 0.3, a: 0.3, pan: p }); tn(t, 1.4, { f: 90, f2: 160, type: 'triangle', g: 0.15, a: 0.3, pan: p }); },
  roots(t, p) {
    nz(t, 0.38, { ft: 'lowpass', f: 750, f2: 140, g: 0.6, pan: p });
    tn(t, 0.32, { f: 72, f2: 38, g: 0.6, pan: p });
    for (let i = 0; i < 4; i++) nz(t + i * 0.05, 0.04, { f: 2600, q: 6, g: 0.12, pan: p });
  },
  creak(t, p) { tn(t, 0.6, { f: 140, f2: 90, type: 'sawtooth', lp: 600, g: 0.12, pan: p, a: 0.1 }); },
  death(t, p, o) {
    nz(t, 0.7, { f: 900, f2: 140, q: 1.5, g: 0.36, pan: p });
    tn(t, 0.6, { f: o.ghost ? 600 : 320, f2: 70, g: 0.2, type: o.ghost ? 'triangle' : 'sine', pan: p });
  },
  spawn(t, p) { nz(t, 0.7, { f: 200, f2: 900, q: 2, g: 0.15, a: 0.3, pan: p }); tn(t, 0.7, { f: 160, f2: 240, type: 'triangle', g: 0.05, a: 0.3, pan: p }); },
  growl(t, p) { tn(t, 0.5, { f: 85, f2: 70, type: 'sawtooth', lp: 500, g: 0.25, a: 0.05, pan: p }); nz(t, 0.4, { f: 300, q: 2, g: 0.15, pan: p }); },
  fire(t, p) { nz(t, 0.35, { f: 900, f2: 280, q: 0.7, g: 0.25, pan: p }); },
  pickup(t) { tn(t, 0.15, { f: 880, f2: 1320, g: 0.15 }); tn(t + 0.08, 0.28, { f: 1320, f2: 1760, g: 0.1 }); },
  ui(t) { tn(t, 0.07, { f: 700, g: 0.14 }); nz(t, 0.03, { ft: 'highpass', f: 4000, g: 0.05 }); },
  select(t) { [523, 784, 1047].forEach((f, i) => tn(t + i * 0.05, 0.3, { f, type: 'triangle', g: 0.12 })); },
  wave(t) { tn(t, 0.32, { f: 100, f2: 48, g: 0.85 }); tn(t + 0.2, 0.32, { f: 100, f2: 48, g: 0.85 }); nz(t + 0.2, 0.15, { f: 1500, q: 2, g: 0.15 }); },
  roar(t, p, o) {
    const b = o.f || 80;
    for (let i = 0; i < 4; i++) tn(t, 1.7, { f: b * (1 + i * 0.5) * rand(0.98, 1.02), f2: b * 0.65 * (1 + i * 0.5), type: 'sawtooth', lp: 1300, g: 0.12, a: 0.1, pan: p });
    nz(t, 1.6, { f: 650, f2: 240, q: 1, g: 0.32, a: 0.12, pan: p });
  },
  thunder(t) { nz(t, 3, { ft: 'lowpass', f: 420, f2: 55, g: 0.85, a: 0.04 }); nz(t + 0.05, 0.45, { ft: 'lowpass', f: 1600, f2: 300, g: 0.5 }); },
  lanternOff(t) { nz(t, 0.25, { f: 2400, f2: 300, q: 1.2, g: 0.22, a: 0.01 }); tn(t + 0.05, 0.2, { f: 160, f2: 60, g: 0.25 }); },
  lanternOn(t) { for (let i = 0; i < 5; i++) nz(t + i * 0.025, 0.03, { f: 3500, q: 4, g: 0.12 }); nz(t + 0.08, 0.5, { f: 500, f2: 1400, q: 0.8, g: 0.22, a: 0.08 }); },
  alert(t, p) { tn(t, 0.35, { f: 740, f2: 700, type: 'sawtooth', lp: 2200, g: 0.1, pan: p }); tn(t, 0.35, { f: 1046, f2: 990, type: 'sawtooth', lp: 2200, g: 0.08, pan: p }); tn(t, 0.25, { f: 90, f2: 50, g: 0.5, pan: p }); },
  lost(t, p) { tn(t, 0.5, { f: 600, f2: 380, type: 'triangle', g: 0.06, pan: p, a: 0.05 }); },
  sneak(t, p) { tn(t, 0.5, { f: 90, f2: 25, g: 1, pan: p }); nz(t, 0.3, { f: 5000, f2: 900, q: 2, g: 0.35, pan: p }); [2093, 2637, 3136].forEach((f, i) => tn(t + i * 0.03, 0.6, { f, g: 0.07, pan: p })); },
  ignite(t, p) { nz(t, 0.9, { f: 300, f2: 1600, q: 0.6, g: 0.4, a: 0.05, pan: p }); tn(t, 0.4, { f: 70, f2: 40, g: 0.6, pan: p }); },
  crackle(t, p) { for (let i = 0; i < 3; i++) nz(t + Math.random() * 0.2, 0.025, { f: 2500 + Math.random() * 2500, q: 5, g: 0.08, pan: p }); },
  slowmo(t) { tn(t, 0.9, { f: 180, f2: 60, type: 'triangle', g: 0.25, a: 0.02 }); nz(t, 0.9, { f: 1200, f2: 200, q: 3, g: 0.12, a: 0.05 }); },
  kick(t, p) { tn(t, 0.18, { f: 140, f2: 45, g: 0.9, pan: p }); nz(t, 0.12, { ft: 'lowpass', f: 900, g: 0.5, pan: p }); },
  crack(t, p) { for (let i = 0; i < 6; i++) nz(t + i * 0.04, 0.05, { f: 1200 + i * 300, q: 3, g: 0.2, pan: p }); nz(t + 0.2, 0.5, { ft: 'lowpass', f: 700, f2: 150, g: 0.5, pan: p }); },
  finisher(t) { tn(t, 0.8, { f: 70, f2: 30, g: 1 }); nz(t, 0.12, { ft: 'highpass', f: 2500, g: 0.7 }); [523, 659, 784, 1047].forEach((f, i) => tn(t + 0.1 + i * 0.05, 1.0, { f, type: 'triangle', g: 0.08 })); },
  silbido(t, p, o) {
    // la escala del Silbón: do re mi fa sol la si
    const g = (o.g ?? 0.5) * 0.18;
    [523, 587, 659, 698, 784, 880, 988].forEach((f, i) => tn(t + i * 0.16, 0.2, { f, f2: f * 1.02, type: 'sine', g, pan: p, a: 0.03 }));
  },
  volador(t, p) { tn(t, 0.85, { f: 900, f2: 2900, g: 0.045, pan: p, a: 0.05 }); nz(t, 0.8, { f: 3500, f2: 6000, q: 3, g: 0.05, pan: p, a: 0.05 }); },
  gust(t) { nz(t, 3.2, { f: 180, f2: 900, q: 0.6, g: 0.5, a: 1.2 }); nz(t + 0.4, 2.6, { f: 1400, f2: 500, q: 1.5, g: 0.12, a: 0.8 }); },
  grito(t, p) {
    // grito de la mamá: sube, se quiebra y baja
    for (let i = 0; i < 2; i++) { tn(t, 0.32, { f: 620 + i * 37, f2: 1250 + i * 50, type: 'sawtooth', lp: 3400, g: 0.06, pan: p, a: 0.03, det: rand(-20, 20) }); tn(t + 0.3, 1.0, { f: 1250 + i * 50, f2: 700, type: 'sawtooth', lp: 3000, g: 0.06, pan: p, a: 0.02, det: rand(-20, 20) }); }
    nz(t, 1.2, { f: 2400, f2: 1300, q: 3, g: 0.08, pan: p, a: 0.05 });
  },
  murmullo(t, p) { const n = 3 + ((Math.random() * 3) | 0); for (let i = 0; i < n; i++) { const f = 190 + Math.random() * 60; tn(t + i * 0.17, 0.15, { f, f2: f * (0.85 + Math.random() * 0.3), type: 'triangle', lp: 900, g: 0.05, pan: p, a: 0.03 }); } },
  latido(t, p) { for (let i = 0; i < 2; i++) { tn(t + i * 0.9, 0.16, { f: 62, f2: 40, g: 0.7, pan: p }); tn(t + i * 0.9 + 0.22, 0.14, { f: 55, f2: 38, g: 0.5, pan: p }); } },
  rustle(t, p) { for (let i = 0; i < 4; i++) nz(t + i * 0.12 + Math.random() * 0.05, 0.14, { f: 2200 + Math.random() * 1500, q: 0.8, g: 0.09, pan: p }); },
  silbo(t, p, o) { const g = (o.g ?? 0.5) * 0.14; tn(t, 0.42, { f: 1480, f2: 1420, g, pan: p, a: 0.05 }); tn(t + 0.5, 0.75, { f: 1180, f2: 980, g, pan: p, a: 0.05 }); },
  llanto(t, p) { for (let i = 0; i < 3; i++) tn(t + i * 0.42, 0.34, { f: 640 - i * 20, f2: 470, type: 'triangle', lp: 2500, g: 0.05, pan: p, a: 0.04 }); },
  victory(t) { [440, 523, 659, 880, 1047].forEach((f, i) => tn(t + i * 0.13, 1.4, { f, type: 'triangle', g: 0.12, a: 0.02 })); },
  gameover(t) { [330, 262, 220, 165].forEach((f, i) => tn(t + i * 0.28, 1.1, { f, type: 'triangle', g: 0.13, a: 0.02 })); },
};

// ---------- Música: cumbia nocturna (tambor alegre, llamador, bombo, maracas, gaita) ----------
const SCALE = [164.8, 196, 220, 246.9, 261.6, 293.7, 329.6, 392, 440, 523.3];
function drum(t, kind, v) {
  const B = mus;
  if (kind === 'bombo') { tn(t, 0.32, { f: 88, f2: 40, g: v, bus: B }); nz(t, 0.06, { ft: 'lowpass', f: 250, g: v * 0.35, bus: B }); }
  else if (kind === 'llamador') { tn(t, 0.09, { f: 310, f2: 205, g: v * 0.5, bus: B }); nz(t, 0.05, { f: 1300, q: 2, g: v * 0.25, bus: B }); }
  else if (kind === 'alegre') { tn(t, 0.2, { f: 215, f2: 150, g: v * 0.55, bus: B }); }
  else if (kind === 'slap') { nz(t, 0.06, { f: 2500, q: 3, g: v * 0.42, bus: B }); tn(t, 0.05, { f: 420, f2: 240, g: v * 0.28, bus: B }); }
  else if (kind === 'maraca') { nz(t, 0.04, { ft: 'highpass', f: 6500, g: v * 0.11, bus: B }); }
}
function gaita(t, f, dur, v) {
  const o = ac.createOscillator(); o.type = 'triangle';
  o.frequency.setValueAtTime(f * 0.96, t); o.frequency.exponentialRampToValueAtTime(f, t + 0.06);
  const l = ac.createOscillator(); l.frequency.value = 5.6;
  const lg = ac.createGain(); lg.gain.value = f * 0.012; l.connect(lg); lg.connect(o.frequency);
  const flt = ac.createBiquadFilter(); flt.type = 'lowpass'; flt.frequency.value = f * 4.5;
  const g = ac.createGain();
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(v, t + 0.05);
  g.gain.setValueAtTime(v, t + dur * 0.7); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(flt); flt.connect(g); g.connect(mus);
  o.start(t); l.start(t); o.stop(t + dur + 0.05); l.stop(t + dur + 0.05);
  nz(t, dur * 0.85, { f: f * 2, q: 9, g: v * 0.22, a: 0.05, bus: mus });
}
function schedStep(s, t) {
  const i = s % 16;
  const sd = 60 / bpm / 4;
  if (mode === 'none') return;
  if (mode === 'fiesta') {
    // fiesta del pueblo: bombo, llamador, maracas, tiple rasgueado y gaita alegre
    if (i === 0 || i === 6 || i === 8 || i === 14) drum(t, 'bombo', 0.75);
    if (i === 4 || i === 12) drum(t, 'llamador', 0.75);
    drum(t, 'maraca', i % 2 === 0 ? 0.9 : 0.45);
    if ((i === 3 || i === 11 || i === 15) && Math.random() < 0.7) drum(t, 'alegre', 0.6);
    if (i % 4 === 0 || i === 10) tiple(t, ((s >> 4) % 4), sd * 1.8, i % 8 === 0 ? 0.05 : 0.035);
    melody(s, t, sd, 0.85, 0.1);
    return;
  }
  if (mode === 'title') {
    if (i === 0) drum(t, 'bombo', 0.45);
    if (i === 10 && s % 32 === 10) drum(t, 'llamador', 0.35);
    if (i % 4 === 2) drum(t, 'maraca', 0.25);
    melody(s, t, sd, 0.12, 0.05);
    return;
  }
  if (mode !== 'boss') { explore(s, t, sd); return; }
  // jefe: tambores a todo, repiques y gaita agitada
  if (i === 0 || i === 8 || i === 11 || i === 14) drum(t, 'bombo', 0.8);
  if (i === 2 || i === 6 || i === 10 || i === 14) drum(t, 'llamador', 0.6);
  drum(t, 'maraca', i % 4 === 2 ? 0.9 : 0.5);
  if ([3, 5, 7, 12, 13].includes(i) && Math.random() < 0.7) drum(t, Math.random() < 0.4 ? 'slap' : 'alegre', 0.8);
  if (s % 64 > 56 && Math.random() < 0.8) drum(t, Math.random() < 0.5 ? 'slap' : 'alegre', 0.9);
  melody(s, t, sd, 0.5, 0.11);
}
// D5 · explorar: bambuco de tiple y bandola de día, casi nada de noche, tambores tensos con un mito cerca
const PROG = [0, 4, 1, 2];                        // Sol, Mi menor, Do, Re
const BASS = [98, 82.4, 65.4, 73.4];
function bandola(t, f, dur, v) { tn(t, dur, { f, type: 'triangle', lp: 3400, g: v, bus: mus, a: 0.003 }); tn(t, dur * 0.5, { f: f * 2, g: v * 0.25, bus: mus, a: 0.002 }); }
function explore(s, t, sd) {
  const day = mDay, th = mThreat, calm = 1 - th;
  // de día: bambuco en 3/4 (12 pasos por compás) con rasgueo  x . x x . x
  const wd = day * Math.max(0, calm - 0.15) / 0.85;
  if (wd > 0.04) {
    const j = s % 12, bar = Math.floor(s / 12), k = PROG[bar % 4];
    if (j === 0 || j === 4 || j === 6 || j === 10) tiple(t, k, sd * (j === 0 ? 2.6 : 1.6), (j === 0 || j === 6 ? 0.042 : 0.03) * wd);
    if (j === 0 || j === 7) tn(t, sd * 3, { f: BASS[bar % 4] * (j === 7 ? 1.5 : 1), type: 'triangle', lp: 500, g: 0.13 * wd, bus: mus, a: 0.006 });
    if (j === 0 || j === 6) drum(t, 'maraca', 0.35 * wd);
    // bandola: frases de notas del acorde, con silencios
    if (s % 2 === 0) {
      const ph = bar % 8;
      if (ph < 6 && Math.random() < (j === 0 ? 0.9 : 0.42)) {
        const ch = CHORDS[k], f = ch[randi(1, 3)] * (Math.random() < 0.3 ? 2 : 1);
        bandola(t, f, sd * pick([2, 2, 3, 4]), 0.05 * wd);
      }
    }
  }
  // de noche en calma: el dron, una cuerda suelta y la gaita lejana
  const wn = (1 - day) * calm;
  if (wn > 0.05) {
    const i = s % 16;
    if (i === 0 && (s >> 4) % 2 === 0) tn(t, sd * 10, { f: [98, 82.4, 110, 73.4][(s >> 5) % 4], type: 'triangle', lp: 900, g: 0.05 * wn, bus: mus, a: 0.01 });
    melody(s, t, sd, 0.1, 0.06 * wn);
  }
  // amenaza: latido de bombo, llamador seco, repiques de tambor alegre y acordes menores graves
  if (th > 0.05) {
    const i = s % 16;
    if (i === 0 || i === 3 || (th > 0.5 && (i === 8 || i === 11))) drum(t, 'bombo', (0.45 + th * 0.5) * (i % 8 ? 0.7 : 1));
    if (th > 0.25 && (i === 4 || i === 12)) drum(t, 'llamador', 0.35 + th * 0.4);
    if (th > 0.35 && i % 2 === 0) drum(t, 'maraca', 0.3 * th);
    if (th > 0.55 && [6, 7, 14, 15].includes(i) && Math.random() < th * 0.8) drum(t, Math.random() < 0.35 ? 'slap' : 'alegre', 0.4 + th * 0.4);
    if (i === 0 && (s >> 4) % 2 === 0) [82.4, 98, 123.5].forEach((f, n) => tn(t + n * 0.02, sd * 12, { f, type: 'sawtooth', lp: 380 + th * 500, g: 0.035 * th, bus: mus, a: 0.25 }));
    if (th > 0.4) melody(s, t, sd, 0.2 + th * 0.3, 0.07 * th);
  }
  intensity = th;
}
// tiple: acorde rasgueado (I, IV, V, I) con las cuerdas una tras otra
const CHORDS = [[196, 246.9, 293.7, 392], [261.6, 329.6, 392, 523.3], [293.7, 370, 440, 587.3], [196, 246.9, 293.7, 392], [164.8, 196, 246.9, 329.6]];
function tiple(t, k, dur, v) { CHORDS[k].forEach((f, j) => tn(t + j * 0.012, dur, { f, type: 'triangle', lp: 2600, g: v, bus: mus, a: 0.005 })); }
function melody(s, t, sd, density, vol) {
  if (s % 2) return;
  if (rest > 0) { rest -= 2; if (rest <= 0) phrase = randi(12, 28); return; }
  if (phrase <= 0) { rest = randi(14, 34); return; }
  phrase -= 2;
  if (Math.random() > density + 0.25) return;
  noteIdx = clamp(noteIdx + pick([-2, -1, -1, 0, 1, 1, 2]), 1, SCALE.length - 1);
  const len = pick([2, 2, 4, 4, 6]) * sd;
  gaita(t, SCALE[noteIdx] * (mode === 'boss' ? 1 : 1), len * 1.1, vol);
}

function ambient() {
  const t = ac.currentTime;
  if (t > nextAmb) {
    nextAmb = t + rand(0.12, 0.8);
    if (Math.random() < 0.72) {
      const f = rand(4000, 5400), p = rand(-0.9, 0.9), n = randi(2, 4), g = rand(0.008, 0.024);
      for (let i = 0; i < n; i++) tn(t + i * 0.055, 0.03, { f, g, pan: p, bus: amb });
    } else if (Math.random() < 0.6) {
      const f = rand(170, 320), p = rand(-0.8, 0.8);
      for (let i = 0; i < 2; i++) tn(t + i * 0.13, 0.1, { f, f2: f * 0.8, type: 'square', lp: 650, g: 0.022, pan: p, bus: amb });
    } else {
      // pájaro nocturno lejano
      const f = rand(700, 1000), p = rand(-1, 1);
      tn(t, 0.35, { f, f2: f * 0.7, g: 0.018, pan: p, bus: amb, a: 0.05 });
      tn(t + 0.5, 0.45, { f: f * 0.9, f2: f * 0.6, g: 0.015, pan: p, bus: amb, a: 0.05 });
    }
  }
}

export const Audio = {
  unlock() {
    if (!ac) init();
    if (!ac) return;
    if (ac.state !== 'running') ac.resume();
    if (!this._primed) {
      // iOS: reproducir un buffer vacío dentro del gesto termina de desbloquear el audio
      this._primed = true;
      const b = ac.createBuffer(1, 1, 22050), s = ac.createBufferSource();
      s.buffer = b; s.connect(ac.destination); s.start(0);
    }
  },
  ok() { return ac && ac.state === 'running'; },
  play(name, o = {}) {
    if (!this.ok()) return;
    const f = SFX[name];
    if (f) f(ac.currentTime + (o.delay || 0), o.pan || 0, o);
  },
  // paneo según posición en pantalla
  panX(x, y) {
    // en 3D la cámara gira: se usa su eje derecho
    if (G.camRightX !== undefined && y !== undefined && G.player) return clamp(((x - G.player.x) * G.camRightX + (y - G.player.y) * G.camRightY) / 320, -1, 1) * 0.85;
    return clamp((x - G.cam.x) * G.zoom / (G.W * 0.5), -1, 1) * 0.85;
  },
  at(name, p, o = {}) {
    const x = typeof p === 'object' ? p.x : p, y = typeof p === 'object' ? p.y : undefined;
    this.play(name, { ...o, pan: this.panX(x, y) });
    G.onSound && G.onSound(name, x, y);
  },
  setMuted(m) {
    G.muted = m;
    if (master) master.gain.setTargetAtTime(m ? 0 : 0.9, ac.currentTime, 0.05);
    try { localStorage.setItem('esp_mute', m ? '1' : '0'); } catch (e) { /* */ }
  },
  setMode(m) {
    if (m === mode) return;
    mode = m;
    bpm = m === 'boss' ? 118 : m === 'title' ? 84 : m === 'fiesta' ? 124 : 96;
    lastDrone = droneLevel(m);
    if (droneG) droneG.gain.setTargetAtTime(lastDrone, ac.currentTime, 0.8);
  },
  setIntensity(v) { intensity = clamp(v, 0, 1); },
  // D5: el juego dice cuánta luz hay y qué tan cerca anda un mito; la música se acomoda sola
  setScene(day, threat, dt = 0.016) {
    sDay = clamp(day, 0, 1); sThreat = clamp(threat, 0, 1);
    mDay += (sDay - mDay) * Math.min(1, dt / 4); mThreat += (sThreat - mThreat) * Math.min(1, dt / (sThreat > mThreat ? 1.2 : 5));
    if (mode === 'explore') {
      const b = Math.round(92 + mThreat * 22);
      if (Math.abs(b - bpm) >= 1) bpm = b;
      const dl = 0.012 + (1 - mDay) * 0.035 + mThreat * 0.05;
      if (droneG && Math.abs(dl - lastDrone) > 0.003) { lastDrone = dl; droneG.gain.setTargetAtTime(dl, ac.currentTime, 1.2); }
    }
  },
  dbg() { return { mode, bpm, day: +mDay.toFixed(2), threat: +mThreat.toFixed(2), ok: this.ok() }; },
  setRain(v) { if (rainG) rainG.gain.setTargetAtTime(Math.max(0.0001, v * 0.17), ac.currentTime, 0.8); },
  update() {
    if (!this.ok()) return;
    ambient();
    const t = ac.currentTime;
    if (nextStep < t) nextStep = t + 0.05;
    while (nextStep < t + 0.15) {
      schedStep(step, nextStep);
      nextStep += 60 / bpm / 4;
      step++;
    }
  },
};
