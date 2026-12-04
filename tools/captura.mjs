// Capturas y pruebas del juego sin ventana: abre Edge (o Chrome) en modo invisible, corre JS en la página,
// guarda la imagen y avisa de errores de consola. No descarga nada: usa el navegador que ya está instalado.
//
// Uso:
//   node tools/captura.mjs --out capturas/noche/pueblo-noche.png [--url URL] [--w 874] [--h 402]
//        [--wait 6000] [--js "codigo async"] [--jsfile archivo.js] [--fps]
// Dentro de --js, captura('capturas/noche/x.jpg') toma una foto intermedia (varias por corrida).
// Ejemplo (entra al juego, pone la noche y encuadra la plaza):
//   node tools/captura.mjs --out capturas/noche/plaza.png --js "await jugar(); hora(0.8); foto({x:180*40,y:186*40},10,6,12,1); await espera(3000)"
import { spawn } from 'node:child_process';
import { mkdirSync, writeFileSync, readFileSync, existsSync, rmSync } from 'node:fs';
import { dirname, resolve } from 'node:path';

const args = process.argv.slice(2), opt = {};
for (let i = 0; i < args.length; i++) { const k = args[i].replace(/^--/, ''); const v = args[i + 1] && !args[i + 1].startsWith('--') ? args[++i] : true; opt[k] = v; }
const url = opt.url || 'http://localhost:8080/index.html?god';
const W = +(opt.w || 874), H = +(opt.h || 402), wait = +(opt.wait || 6000);
const out = opt.out || 'capturas/noche/captura.png';
let js = opt.js || '';
if (opt.jsfile) js = readFileSync(opt.jsfile, 'utf8');

const browsers = ['C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', 'C:/Program Files/Microsoft/Edge/Application/msedge.exe', 'C:/Program Files/Google/Chrome/Application/chrome.exe'];
const exe = browsers.find((b) => existsSync(b));
if (!exe) { console.error('No encontré Edge ni Chrome'); process.exit(2); }
const prof = resolve('logs/perfil-navegador');
mkdirSync(prof, { recursive: true });
const port = 9300 + Math.floor(Math.random() * 500);
const br = spawn(exe, [`--headless=new`, `--remote-debugging-port=${port}`, `--user-data-dir=${prof}`, `--window-size=${W},${H}`,
  '--no-first-run', '--no-default-browser-check', '--disable-extensions', '--mute-audio', '--autoplay-policy=no-user-gesture-required',
  '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--enable-webgl', 'about:blank'], { stdio: 'ignore' });

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function target() {
  for (let i = 0; i < 60; i++) {
    try { const l = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json(); const p = l.find((t) => t.type === 'page'); if (p) return p; } catch { }
    await sleep(250);
  }
  throw new Error('el navegador no arrancó');
}

const errors = [];
let ws, id = 0; const pending = new Map();
const send = (method, params = {}) => new Promise((res, rej) => { const i = ++id; pending.set(i, { res, rej }); ws.send(JSON.stringify({ id: i, method, params })); });

// ayudas que quedan disponibles dentro de --js
const HELP = `
window.espera = (ms) => new Promise(r => setTimeout(r, ms));
window.G_ = async () => (await import('/js/state.js')).G;
// cada prueba empieza sin partida guardada y con el inicio ya visto (los scripts pueden cambiarlo)
try { localStorage.setItem('esp_intro', '1'); localStorage.removeItem('espanto-vereda-v1'); } catch (e) { /* */ }
window.jugar = async () => { const G = await G_(); for (let i = 0; i < 40 && G.state === 'title'; i++) { window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', code: 'Enter', bubbles: true })); document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', code: 'Enter', bubbles: true })); await espera(300); window.dispatchEvent(new KeyboardEvent('keyup', { key: 'Enter', code: 'Enter', bubbles: true })); await espera(200); } await espera(1500); return G.state; };
window.hora = async (c) => { const G = await G_(); G.clock = c; };
window.foto = async (at, x, y, z, ly) => { const G = await G_(); G.photo = { at, x, y, z, ly }; };
window.sinFoto = async () => { const G = await G_(); G.photo = null; };
window.captura = async (nombre) => { window.__cap(nombre); await espera(900); };
window.medirFps = (ms = 3000) => new Promise(r => { let n = 0; const t0 = performance.now(); const f = () => { n++; if (performance.now() - t0 < ms) requestAnimationFrame(f); else r(Math.round(n * 1000 / (performance.now() - t0))); }; requestAnimationFrame(f); });
`;

try {
  const t = await target();
  ws = new WebSocket(t.webSocketDebuggerUrl);
  await new Promise((r, j) => { ws.onopen = r; ws.onerror = j; });
  ws.onmessage = (m) => {
    const d = JSON.parse(m.data);
    if (d.id && pending.has(d.id)) { const p = pending.get(d.id); pending.delete(d.id); d.error ? p.rej(new Error(d.error.message)) : p.res(d.result); }
    if (d.method === 'Runtime.bindingCalled' && d.params.name === '__cap') {
      const f = d.params.payload; send('Page.captureScreenshot', { format: f.endsWith('.jpg') ? 'jpeg' : 'png', quality: 85 }).then((sh) => { mkdirSync(dirname(resolve(f)), { recursive: true }); writeFileSync(f, Buffer.from(sh.data, 'base64')); });
    }
    if (d.method === 'Runtime.exceptionThrown') errors.push(d.params.exceptionDetails.exception?.description || d.params.exceptionDetails.text);
    if (d.method === 'Runtime.consoleAPICalled' && d.params.type === 'error') errors.push(d.params.args.map((a) => a.value ?? a.description).join(' '));
  };
  await send('Runtime.enable'); await send('Page.enable'); await send('Runtime.addBinding', { name: '__cap' });
  await send('Emulation.setDeviceMetricsOverride', { width: W, height: H, deviceScaleFactor: 1, mobile: false });
  await send('Page.navigate', { url });
  await sleep(wait);
  await send('Runtime.evaluate', { expression: HELP });
  let result = null;
  if (js) {
    const r = await send('Runtime.evaluate', { expression: `(async () => { ${js}\n })()`, awaitPromise: true, returnByValue: true, timeout: 120000 });
    if (r.exceptionDetails) errors.push('JS de la captura: ' + (r.exceptionDetails.exception?.description || r.exceptionDetails.text)); else result = r.result.value;
  }
  let fps = null;
  if (opt.fps) fps = (await send('Runtime.evaluate', { expression: 'medirFps(3000)', awaitPromise: true, returnByValue: true })).result.value;
  const shot = await send('Page.captureScreenshot', { format: out.endsWith('.jpg') ? 'jpeg' : 'png', quality: 85 });
  mkdirSync(dirname(resolve(out)), { recursive: true });
  writeFileSync(out, Buffer.from(shot.data, 'base64'));
  console.log(JSON.stringify({ ok: true, out, result, fps, errores: [...new Set(errors)].slice(0, 10) }));
} catch (e) {
  console.log(JSON.stringify({ ok: false, error: String(e), errores: errors.slice(0, 10) }));
  process.exitCode = 1;
} finally {
  try { ws && ws.close(); } catch { }
  br.kill();
}
