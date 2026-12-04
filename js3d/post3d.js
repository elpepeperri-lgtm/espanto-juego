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
const COMP = `uniform sampler2D tScene, tB1, tB2; uniform float uBloom, uExp, uSat, uCon, uWarm, uVig, uT, uGrain; uniform vec2 uRes; varying vec2 vUv;
vec3 aces(vec3 x) { x *= 0.75; return clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0); }
float h(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
void main() {
  vec3 c = texture2D(tScene, vUv).rgb;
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
  c += (h(vUv * uRes + uT) - 0.5) * uGrain;
  c = clamp(c, 0.0, 1.0);
  // a sRGB
  c = mix(c * 12.92, 1.055 * pow(c, vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c));
  gl_FragColor = vec4(c, 1.0);
}`;

export const Post = {
  on: true,
  init(renderer) {
    this.r = renderer;
    const gl2 = renderer.capabilities.isWebGL2;
    const opt = { type: THREE.HalfFloatType, depthBuffer: true };
    this.rt = new THREE.WebGLRenderTarget(4, 4, { ...opt, samples: gl2 ? 4 : 0 });
    const lo = { type: THREE.HalfFloatType, depthBuffer: false };
    this.a1 = new THREE.WebGLRenderTarget(4, 4, lo); this.b1 = new THREE.WebGLRenderTarget(4, 4, lo);
    this.a2 = new THREE.WebGLRenderTarget(4, 4, lo); this.b2 = new THREE.WebGLRenderTarget(4, 4, lo);
    const mk = (fs, u) => new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: fs, uniforms: u, depthTest: false, depthWrite: false });
    this.mBright = mk(BRIGHT, { tSrc: { value: null }, uThr: { value: 1.25 } });
    this.mBlur = mk(BLUR, { tSrc: { value: null }, uDir: { value: new THREE.Vector2() } });
    this.mComp = mk(COMP, {
      tScene: { value: null }, tB1: { value: null }, tB2: { value: null },
      uBloom: { value: 0.9 }, uExp: { value: 1.15 }, uSat: { value: 1.2 }, uCon: { value: 1.12 }, uWarm: { value: 0.6 },
      uVig: { value: 0.55 }, uT: { value: 0 }, uGrain: { value: 0.025 }, uRes: { value: new THREE.Vector2(1, 1) },
    });
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
    this.quad = new THREE.Mesh(g, this.mBright); this.quad.frustumCulled = false;
    this.qs = new THREE.Scene(); this.qs.add(this.quad); this.qc = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  },
  setSize(w, h) {
    if (!this.r) return;
    this.rt.setSize(w, h);
    this.a1.setSize(w >> 1, h >> 1); this.b1.setSize(w >> 1, h >> 1);
    this.a2.setSize(w >> 2, h >> 2); this.b2.setSize(w >> 2, h >> 2);
    this.mComp.uniforms.uRes.value.set(w, h);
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
    this.mBright.uniforms.tSrc.value = this.rt.texture; this.pass(this.mBright, this.a1);
    this.blur(this.a1, this.b1, this.a1, this.a1.width, this.a1.height);
    this.mBlur.uniforms.tSrc.value = this.a1.texture; this.mBlur.uniforms.uDir.value.set(0, 0); this.pass(this.mBlur, this.a2);
    this.blur(this.a2, this.b2, this.a2, this.a2.width, this.a2.height);
    const u = this.mComp.uniforms;
    u.tScene.value = this.rt.texture; u.tB1.value = this.a1.texture; u.tB2.value = this.a2.texture; u.uT.value = (u.uT.value + dt * 60) % 1000;
    this.pass(this.mComp, null);
    r.toneMapping = tm;
  },
};
