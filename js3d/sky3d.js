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
void main() {
  vec3 d = normalize(vDir);
  float h = d.y;
  vec3 col = mix(uHor, uTop, smoothstep(-0.02, 0.55, h));
  col = mix(col, uLow, smoothstep(0.0, -0.25, h));
  // sol: disco + resplandor
  float sd = max(dot(d, uSunDir), 0.0);
  col += uSunCol * (pow(sd, 8.0) * 0.25 + pow(sd, 90.0) * 0.6) * (1.0 - uNight);
  col += uSunCol * smoothstep(0.9993, 0.9997, sd) * 2.0 * (1.0 - uNight);
  // estrellas (titilan; las tapan las nubes)
  vec3 sc = floor(d * 260.0);
  float st = step(0.9975, h31(sc)) * smoothstep(0.02, 0.25, h) * uNight;
  st *= 0.6 + 0.4 * sin(uT * 3.0 + h31(sc + 7.0) * 40.0);
  // luna
  float md = dot(d, uMoonDir);
  float moon = smoothstep(0.9975 - uFull * 0.0015, 0.9985 - uFull * 0.0015, md);
  float crater = 0.85 + 0.15 * n2(d.xz * 300.0);
  vec3 moonC = vec3(0.95, 0.93, 0.85) * moon * crater * uMoonA;
  float halo = pow(max(md, 0.0), 120.0) * 0.35 * uMoonA * (0.6 + uFull);
  // nubes proyectadas en un techo
  vec2 uv = d.xz / (h + 0.18) * 1.4 + vec2(uT * 0.008, uT * 0.003);
  float cov = 0.58 - uRain * 0.22;
  float cn = fbm(uv);
  float cl = smoothstep(cov, cov + 0.22, cn) * smoothstep(0.0, 0.18, h);
  float shade = 0.75 + 0.25 * fbm(uv * 1.8 + 3.0);
  vec3 cc = uCloudCol * shade + uSunCol * pow(sd, 4.0) * 0.25 * (1.0 - uNight);
  col += vec3(st) * (1.0 - cl) + (moonC + vec3(halo * 0.8, halo * 0.85, halo)) * (1.0 - cl * 0.8);
  col = mix(col, cc, cl * 0.92);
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
