// Cielo: degradado, sol, nubes que se mueven, estrellas y luna (todo en un shader, sin texturas)
import * as THREE from 'three';
import { R3 } from './scene3d.js';

const VS = `varying vec3 vDir;
void main() {
  vDir = normalize(position);
  vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  gl_Position = p; gl_Position.z = p.w * 0.99999;
}`;
const FS = `varying vec3 vDir;
uniform vec3 uTop, uHor, uLow, uSunDir, uSunCol, uMoonDir, uCloudCol;
uniform float uNight, uT, uRain, uFlash, uFull, uMoonA;
float h31(vec3 p) { p = fract(p * 0.1031); p += dot(p, p.yzx + 33.33); return fract((p.x + p.y) * p.z); }
float h21(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float n2(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(h21(i), h21(i + vec2(1, 0)), f.x), mix(h21(i + vec2(0, 1)), h21(i + vec2(1, 1)), f.x), f.y); }
float fbm(vec2 p) { float s = 0.0, a = 0.5; for (int i = 0; i < 5; i++) { s += n2(p) * a; p = p * 2.03 + 7.1; a *= 0.5; } return s; }
// cresta de montañas alrededor del horizonte (ruido sobre el círculo: no tiene costura)
float ridge(vec2 c, float fr, float sd) { float r = 0.0, a = 0.5; for (int i = 0; i < 5; i++) { r += (1.0 - abs(n2(c * fr + sd) * 2.0 - 1.0)) * a; fr *= 2.15; a *= 0.5; } return r; }
void main() {
  vec3 d = normalize(vDir);
  float h = d.y;
  vec3 col = mix(uHor, uTop, smoothstep(-0.02, 0.55, h));
  col = mix(col, uLow, smoothstep(0.0, -0.25, h));
  // cordillera: tres filas, la más lejana alta, azulada y con nieve; las cercanas más oscuras (perspectiva del aire)
  vec2 cdir = normalize(d.xz + 1e-5);
  float Hf = 0.07 + 0.2 * pow(ridge(cdir, 2.2, 3.0), 2.0), Hm = 0.05 + 0.1 * pow(ridge(cdir, 3.5, 11.0), 1.6), Hn = 0.035 + 0.05 * ridge(cdir, 6.0, 27.0);
  float mf = smoothstep(Hf, Hf - 0.003, h), mm = smoothstep(Hm, Hm - 0.003, h), mn = smoothstep(Hn, Hn - 0.003, h);
  vec3 farC = mix(uHor, uTop, 0.28) * 0.92;
  float snow = smoothstep(0.15, 0.2, Hf) * smoothstep(Hf - 0.03, Hf - 0.008, h) * (1.0 - uNight * 0.75);
  farC = mix(farC, mix(vec3(0.92, 0.94, 0.98), uHor, 0.25), snow * 0.85);
  farC = mix(farC, uHor, smoothstep(Hf, 0.0, h) * 0.4);
  vec3 midC = mix(mix(uHor, uLow, 0.42), uHor, smoothstep(Hm, 0.0, h) * 0.3);
  vec3 nearC = mix(mix(uHor, uLow, 0.7), uHor, smoothstep(Hn, 0.0, h) * 0.25);
  float mtn = max(mf, max(mm, mn)) * step(-0.06, h);
  col = mix(col, farC, mf * step(-0.06, h)); col = mix(col, midC, mm * step(-0.06, h)); col = mix(col, nearC, mn * step(-0.06, h));
  // sol: disco + resplandor
  float sd = max(dot(d, uSunDir), 0.0);
  col += uSunCol * (pow(sd, 8.0) * 0.25 + pow(sd, 90.0) * 0.6) * (1.0 - uNight);
  col += uSunCol * smoothstep(0.9993, 0.9997, sd) * 2.0 * (1.0 - uNight);
  // estrellas (titilan; las tapan las nubes)
  vec3 sc = floor(d * 260.0);
  float st = step(0.9975, h31(sc)) * smoothstep(0.02, 0.25, h) * uNight * (1.0 - mtn);
  st *= 0.6 + 0.4 * sin(uT * 3.0 + h31(sc + 7.0) * 40.0);
  // luna
  float md = dot(d, uMoonDir);
  float moon = smoothstep(0.9975 - uFull * 0.0015, 0.9985 - uFull * 0.0015, md);
  float crater = 0.85 + 0.15 * n2(d.xz * 300.0);
  vec3 moonC = vec3(0.95, 0.93, 0.85) * moon * crater * uMoonA;
  float halo = pow(max(md, 0.0), 120.0) * 0.35 * uMoonA * (0.6 + uFull);
  // nubes proyectadas en un techo
  vec2 uv = d.xz / (h + 0.18) * 1.4 + vec2(uT * 0.008, uT * 0.003);
  float cov = 0.58 - uRain * 0.4;
  float cn = fbm(uv);
  float cl = smoothstep(cov, cov + 0.22, cn) * smoothstep(0.0, 0.18, h) * (1.0 - mtn);
  // nubes con volumen: se aclaran del lado de la luz (sol o luna) y se oscurecen por debajo donde son densas
  vec3 Ld = uNight > 0.5 ? uMoonDir : uSunDir;
  float cnL = fbm(uv + normalize(Ld.xz + 1e-5) * 0.12);
  float lit = clamp(0.62 + (cn - cnL) * 4.0, 0.3, 1.25);
  float thick = smoothstep(cov + 0.12, cov + 0.42, cn);
  float shade = (0.8 + 0.2 * fbm(uv * 1.8 + 3.0)) * lit * mix(1.0, 0.62, thick);
  float edge = smoothstep(cov + 0.1, cov, cn) * cl;
  vec3 cc = uCloudCol * shade * (1.0 - uRain * 0.35) + uSunCol * (pow(sd, 4.0) * 0.25 + edge * pow(sd, 2.0) * 0.5) * (1.0 - uNight);
  col += vec3(st) * (1.0 - cl) + (moonC + vec3(halo * 0.8, halo * 0.85, halo)) * (1.0 - cl);
  col = mix(col, cc, cl * 0.94);
  col += vec3(0.55, 0.6, 0.8) * uFlash;
  gl_FragColor = vec4(col, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

export const Sky = {
  mesh: null, u: null,
  init(parent) {
    const u = {
      uTop: { value: new THREE.Color() }, uHor: { value: new THREE.Color() }, uLow: { value: new THREE.Color() },
      uSunDir: { value: new THREE.Vector3(0, 1, 0) }, uSunCol: { value: new THREE.Color(1, 0.9, 0.7) },
      uMoonDir: { value: new THREE.Vector3(0, 1, 0) }, uCloudCol: { value: new THREE.Color(1, 1, 1) },
      uNight: { value: 0 }, uT: { value: 0 }, uRain: { value: 0 }, uFlash: { value: 0 }, uFull: { value: 0 }, uMoonA: { value: 1 },
    };
    const mat = new THREE.ShaderMaterial({ uniforms: u, vertexShader: VS, fragmentShader: FS, side: THREE.BackSide, depthWrite: false, depthTest: true, fog: false });
    this.mesh = new THREE.Mesh(new THREE.SphereGeometry(200, 32, 16), mat);
    this.mesh.frustumCulled = false; this.mesh.renderOrder = -10;
    parent.add(this.mesh);
    this.u = u; R3.sky = this;
    R3.scene.background = null;
  },
  update(dt, cam) {
    if (!this.mesh) return;
    this.mesh.position.copy(cam.position);
    this.u.uT.value += dt;
  },
};
