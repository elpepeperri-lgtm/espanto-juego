// Posproceso propio (sin descargas): antialias, brillo de luces (bloom), color de cine, viñeta y grano
import * as THREE from 'three';

const VS = `varying vec2 vUv; void main() { vUv = position.xy * 0.5 + 0.5; gl_Position = vec4(position.xy, 0.0, 1.0); }`;
const BRIGHT = `uniform sampler2D tSrc; uniform float uThr; varying vec2 vUv;
void main() { vec3 c = texture2D(tSrc, vUv).rgb; float l = max(c.r, max(c.g, c.b));
  float k = clamp((l - uThr) / (l + 0.0001), 0.0, 1.0); gl_FragColor = vec4(c * k * k, 1.0); }`;
const BLUR = `uniform sampler2D tSrc; uniform vec2 uDir; varying vec2 vUv;
void main() { vec3 s = texture2D(tSrc, vUv).rgb * 0.227;
  s += texture2D(tSrc, vUv + uDir * 1.385).rgb * 0.316; s += texture2D(tSrc, vUv - uDir * 1.385).rgb * 0.316;
  s += texture2D(tSrc, vUv + uDir * 3.231).rgb * 0.070; s += texture2D(tSrc, vUv - uDir * 3.231).rgb * 0.070;
  gl_FragColor = vec4(s, 1.0); }`;
// oclusión ambiental en pantalla: oscurece rincones, bases y contactos (da volumen)
const AO = `uniform sampler2D tDepth; uniform mat4 uProj, uProjInv; uniform vec3 uK[12]; uniform float uR, uStr; varying vec2 vUv;
vec3 vpos(vec2 uv) { float d = texture2D(tDepth, uv).x; vec4 p = uProjInv * vec4(uv * 2.0 - 1.0, d * 2.0 - 1.0, 1.0); return p.xyz / p.w; }
float h(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
void main() {
  float d0 = texture2D(tDepth, vUv).x;
  if (d0 >= 0.99999) { gl_FragColor = vec4(1.0); return; }
  vec3 P = vpos(vUv);
  vec3 N = normalize(cross(dFdx(P), dFdy(P)));
  vec3 rnd = normalize(vec3(h(vUv * 917.0), h(vUv * 613.0 + 3.1), h(vUv * 311.0 + 7.7)) * 2.0 - 1.0);
  float occ = 0.0;
  for (int i = 0; i < 12; i++) {
    vec3 sd = reflect(uK[i], rnd); if (dot(sd, N) < 0.0) sd = -sd;
    vec3 S = P + sd * uR;
    vec4 o = uProj * vec4(S, 1.0); vec2 suv = o.xy / o.w * 0.5 + 0.5;
    if (suv.x < 0.0 || suv.y < 0.0 || suv.x > 1.0 || suv.y > 1.0) continue;
    vec3 Q = vpos(suv);
    float rc = smoothstep(0.0, 1.0, uR / max(abs(P.z - Q.z), 0.001));
    occ += step(S.z + 0.04 + 0.006 * -P.z, Q.z) * rc;
  }
  float ao = 1.0 - occ / 12.0 * uStr;
  ao = mix(ao, 1.0, smoothstep(28.0, 45.0, -P.z));
  gl_FragColor = vec4(vec3(clamp(ao, 0.0, 1.0)), 1.0);
}`;
const COMP = `uniform sampler2D tAO, tMask; uniform float uAO;
uniform sampler2D tScene, tB1, tB2; uniform float uBloom, uExp, uSat, uCon, uWarm, uVig, uT, uGrain; uniform vec2 uRes; varying vec2 vUv;
vec3 aces(vec3 x) { x *= 0.75; return clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0); }
float h(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
void main() {
  vec3 c = texture2D(tScene, vUv).rgb;
  // los personajes no reciben oclusión (su ropa contra el cuerpo los oscurecía)
  c *= mix(1.0, texture2D(tAO, vUv).r, uAO * (1.0 - texture2D(tMask, vUv).r));
  vec3 b = texture2D(tB1, vUv).rgb * 0.6 + texture2D(tB2, vUv).rgb * 0.9;
  c += b * uBloom;
  c = aces(c * uExp);
  // color de cine: sombras frías, luces cálidas (según la hora)
  float l = dot(c, vec3(0.299, 0.587, 0.114));
  c = mix(vec3(l), c, uSat);
  c = max((c - 0.22) * uCon + 0.22, 0.0);
  vec3 warm = vec3(1.06, 1.0, 0.9), cool = vec3(0.9, 0.98, 1.08);
  c *= mix(cool, warm, smoothstep(0.15, 0.85, l) * uWarm + (1.0 - uWarm) * 0.5);
  // viñeta y grano fino
  vec2 q = vUv - 0.5; c *= 1.0 - uVig * dot(q, q) * 1.6;
  c = clamp(c, 0.0, 1.0);
  // a sRGB; el grano va después (antes se amplificaba en lo oscuro y la noche se veía con ruido azul)
  c = mix(c * 12.92, 1.055 * pow(c, vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c));
  c = clamp(c + (h(vUv * uRes + uT) - 0.5) * uGrain, 0.0, 1.0);
  gl_FragColor = vec4(c, 1.0);
}`;

export const Post = {
  on: true,
  init(renderer, opts = {}) {
    this.r = renderer;
    const gl2 = renderer.capabilities.isWebGL2;
    const opt = { type: THREE.HalfFloatType, depthBuffer: true };
    // en el teléfono: sin MSAA (con posproceso cuesta el doble) y sin oclusión (no hace falta la profundidad)
    const mob = !!opts.mobile;
    this.rt = new THREE.WebGLRenderTarget(4, 4, { ...opt, samples: gl2 && !mob ? 4 : 0 });
    if (!mob) { this.rt.depthTexture = new THREE.DepthTexture(4, 4); this.rt.depthTexture.type = THREE.UnsignedIntType; }
    this.ao1 = new THREE.WebGLRenderTarget(4, 4, { depthBuffer: false });
    this.mask = new THREE.WebGLRenderTarget(4, 4, { depthBuffer: true }); this.white = new THREE.MeshBasicMaterial({ color: 0xffffff }); this.ao2 = new THREE.WebGLRenderTarget(4, 4, { depthBuffer: false });
    const lo = { type: THREE.HalfFloatType, depthBuffer: false };
    this.a1 = new THREE.WebGLRenderTarget(4, 4, lo); this.b1 = new THREE.WebGLRenderTarget(4, 4, lo);
    this.a2 = new THREE.WebGLRenderTarget(4, 4, lo); this.b2 = new THREE.WebGLRenderTarget(4, 4, lo);
    const mk = (fs, u) => new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: fs, uniforms: u, depthTest: false, depthWrite: false });
    this.mBright = mk(BRIGHT, { tSrc: { value: null }, uThr: { value: 1.25 } });
    this.mBlur = mk(BLUR, { tSrc: { value: null }, uDir: { value: new THREE.Vector2() } });
    const K = [];
    for (let i = 0; i < 12; i++) { let x, y, z; do { x = Math.random() * 2 - 1; y = Math.random() * 2 - 1; z = Math.random(); } while (x * x + y * y + z * z > 1 || x * x + y * y + z * z < 0.05); const k = 0.25 + 0.75 * ((i + 1) / 12) ** 2, l = Math.hypot(x, y, z); K.push(new THREE.Vector3(x / l * k, y / l * k, z / l * k)); }
    this.mAO = mk(AO, { tDepth: { value: null }, uProj: { value: new THREE.Matrix4() }, uProjInv: { value: new THREE.Matrix4() }, uK: { value: K }, uR: { value: 0.6 }, uStr: { value: 1.1 } });
    this.aoOn = !opts.mobile;
    this.mComp = mk(COMP, {
      tAO: { value: null }, tMask: { value: null }, uAO: { value: 0.9 },
      tScene: { value: null }, tB1: { value: null }, tB2: { value: null },
      uBloom: { value: 0.9 }, uExp: { value: 1.15 }, uSat: { value: 1.2 }, uCon: { value: 1.12 }, uWarm: { value: 0.6 },
      uVig: { value: 0.55 }, uT: { value: 0 }, uGrain: { value: 0.025 }, uRes: { value: new THREE.Vector2(1, 1) },
    });
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
    this.quad = new THREE.Mesh(g, this.mBright); this.quad.frustumCulled = false;
    this.qs = new THREE.Scene(); this.qs.add(this.quad); this.qc = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  },
  setSize(w, h) {
    this.bloomCleared = false;
    if (!this.r) return;
    this.rt.setSize(w, h);
    this.a1.setSize(w >> 1, h >> 1); this.b1.setSize(w >> 1, h >> 1);
    this.a2.setSize(w >> 2, h >> 2); this.b2.setSize(w >> 2, h >> 2);
    if (this.rt.depthTexture) { this.rt.depthTexture.image.width = w; this.rt.depthTexture.image.height = h; }
    this.ao1.setSize(w >> 1, h >> 1); this.ao2.setSize(w >> 1, h >> 1); this.mask.setSize(w >> 1, h >> 1);
    this.mComp.uniforms.uRes.value.set(w, h);
  },
  // compila en paralelo (sin trabar) los programas de todo lo que hay en la escena, con el mismo estado con que se
  // dibuja de verdad (hacia la textura del posproceso: sin tone mapping y en espacio lineal)
  compileAsync(scene, camera) {
    const r = this.r, prev = r.getRenderTarget();
    r.setRenderTarget(this.on ? this.rt : null);
    const p = r.compileAsync(scene, camera);
    r.setRenderTarget(prev);
    return p;
  },
  pass(mat, target) { this.quad.material = mat; this.r.setRenderTarget(target); this.r.render(this.qs, this.qc); },
  blur(src, tmp, dst, w, h) {
    this.mBlur.uniforms.tSrc.value = src.texture; this.mBlur.uniforms.uDir.value.set(1 / w, 0); this.pass(this.mBlur, tmp);
    this.mBlur.uniforms.tSrc.value = tmp.texture; this.mBlur.uniforms.uDir.value.set(0, 1 / h); this.pass(this.mBlur, dst);
  },
  render(scene, camera, dt) {
    const r = this.r;
    if (!this.on) { r.setRenderTarget(null); r.render(scene, camera); return; }
    const tm = r.toneMapping; r.toneMapping = THREE.NoToneMapping;
    r.setRenderTarget(this.rt); r.render(scene, camera);
    // brillo: lo más claro, a media y cuarta resolución, difuminado
    if (this.bloomOn !== false) {
      this.mBright.uniforms.tSrc.value = this.rt.texture; this.pass(this.mBright, this.a1);
      this.blur(this.a1, this.b1, this.a1, this.a1.width, this.a1.height);
      this.mBlur.uniforms.tSrc.value = this.a1.texture; this.mBlur.uniforms.uDir.value.set(0, 0); this.pass(this.mBlur, this.a2);
      this.blur(this.a2, this.b2, this.a2, this.a2.width, this.a2.height);
    } else if (!this.bloomCleared) {
      // sin brillo: se vacían una vez sus texturas y ya no se calculan
      this.bloomCleared = true; const cc = r.getClearColor(new THREE.Color()), ca = r.getClearAlpha(); r.setClearColor(0x000000, 1);
      for (const t of [this.a1, this.a2]) { r.setRenderTarget(t); r.clear(); }
      r.setClearColor(cc, ca);
    }
    // oclusión a media resolución, suavizada
    if (this.aoOn) {
      const a = this.mAO.uniforms; a.tDepth.value = this.rt.depthTexture; a.uProj.value.copy(camera.projectionMatrix); a.uProjInv.value.copy(camera.projectionMatrixInverse);
      this.pass(this.mAO, this.ao1);
      // máscara de personajes (capa 2) a media resolución
      const bg = scene.background, ov = scene.overrideMaterial, cc = r.getClearColor(new THREE.Color()), ca = r.getClearAlpha();
      scene.background = null; scene.overrideMaterial = this.white; camera.layers.set(2);
      r.setRenderTarget(this.mask); r.setClearColor(0x000000, 1); r.clear(); r.render(scene, camera);
      camera.layers.set(0); scene.overrideMaterial = ov; scene.background = bg; r.setClearColor(cc, ca);
      this.blur(this.ao1, this.ao2, this.ao1, this.ao1.width, this.ao1.height);
    }
    const u = this.mComp.uniforms;
    u.tAO.value = this.ao1.texture; u.tMask.value = this.mask.texture; u.uAO.value = this.aoOn ? 0.9 : 0;
    u.tScene.value = this.rt.texture; u.tB1.value = this.a1.texture; u.tB2.value = this.a2.texture; u.uT.value = (u.uT.value + dt * 60) % 1000;
    this.pass(this.mComp, null);
    r.toneMapping = tm;
  },
};
