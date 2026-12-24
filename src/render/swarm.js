// Small life by the dozen: butterflies, bees, fish, distant birds and fireflies. Every swarm is one
// draw call and lives entirely in its vertex shader, as a function of uTime and a seed per animal.
//
//   new Butterflies(scene, ground, points, { flowers, size, kinds })   sit on flowers, flutter up when the child comes
//   new Fireflies(scene, points, { color, size, day })                 glow at night, always in colour
//   new Fish(scene, points, { level, size, jump })                     circle just below the surface, now and then one leaps
//   new Birds(scene, centre, { kind: "gull" | "swallow", count, radius, height, size, speed })
//   new Bees(scene, points, { range, size })
//
// All of them: update(dt, focus), amount 0..1 (eased), remove(). They belong to the drawing: where the ground
// has no colour yet butterflies and bees sit still, and they wake when the colours arrive.
import * as THREE from "three";
import { G, GLSL_COMMON, GLSL_LIGHT, DEFINES } from "./globals.js";
import { KEEP_ALPHA } from "./flora.js";
import { FX_BLEND } from "./fx.js";
import { damp, rng, TAU } from "../core/math.js";

/** A tiny mesh: position, normal and four free numbers (aPart) per corner. */
class Shape {
  constructor() {
    this.p = [];
    this.n = [];
    this.k = [];
    this.i = [];
  }
  vert(p, n, k) {
    this.p.push(...p);
    const l = Math.hypot(...n) || 1;
    this.n.push(n[0] / l, n[1] / l, n[2] / l);
    this.k.push(...k);
    return this.p.length / 3 - 1;
  }
  /** Round body along z: rings of [z, half width, half height, y]. */
  body(rings, seg, k) {
    const at = rings.map(([z, rx, ry, y = 0], r) => {
      const a = rings[Math.max(0, r - 1)],
        b = rings[Math.min(rings.length - 1, r + 1)],
        slope = (b[1] - a[1]) / (b[0] - a[0] || 1e-3);
      return Array.from({ length: seg }, (_, s) => {
        const c = Math.cos((s / seg) * TAU),
          d = Math.sin((s / seg) * TAU);
        return this.vert([c * rx, y + d * ry, z], [c * ry, d * rx, -slope * Math.max(rx, ry)], k(r / (rings.length - 1), z));
      });
    });
    for (let r = 0; r < at.length - 1; r++)
      for (let s = 0; s < seg; s++) {
        const q = (s + 1) % seg;
        this.i.push(at[r][s], at[r][q], at[r + 1][q], at[r][s], at[r + 1][q], at[r + 1][s]);
      }
    return this;
  }
  /** A flat sheet from a root to an outline, with one ring in between so that it can bend. */
  leaf(root, outline, k, n = [0, 1, 0]) {
    const c = this.vert(root, n, k(0, 0));
    const ring = [0.55, 1].map((r) => outline.map((o, i) => this.vert([0, 1, 2].map((x) => root[x] + (o[x] - root[x]) * r), n, k(r, i / (outline.length - 1)))));
    for (let i = 0; i < outline.length - 1; i++) this.i.push(c, ring[0][i], ring[0][i + 1], ring[0][i], ring[1][i], ring[1][i + 1], ring[0][i], ring[1][i + 1], ring[0][i + 1]);
    return this;
  }
  geometry(inst, count) {
    const g = new THREE.InstancedBufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute("normal", new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute("aPart", new THREE.Float32BufferAttribute(this.k, 4));
    g.setIndex(this.i);
    for (const name in inst) g.setAttribute(name, new THREE.InstancedBufferAttribute(new Float32Array(inst[name]), 4));
    g.instanceCount = count;
    return g;
  }
}

/** What they all share: one mesh, one clock, a number of animals that comes and goes softly. */
class Swarm {
  constructor(scene, shape, count, inst, { vertex, fragment, uniforms = {}, order = 20, ...rest }) {
    this.count = count;
    this.amount = 1; // 0..1 how many of them are about
    this.now = 0;
    this.u = { ...G, uAmount: { value: 0 }, ...uniforms };
    this.mesh = new THREE.Mesh(
      shape.geometry(inst, count),
      new THREE.ShaderMaterial({
        uniforms: this.u,
        defines: { ...DEFINES },
        vertexShader: GLSL_COMMON + "#define IN_VERTEX\n" + GLSL_LIGHT + VERT + vertex,
        fragmentShader: GLSL_COMMON + GLSL_LIGHT + fragment,
        side: THREE.DoubleSide,
        ...rest,
      }),
    );
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = order;
    this.mesh.visible = false;
    scene.add(this.mesh);
  }
  update(dt) {
    this.now = damp(this.now, this.amount, 1.8, dt);
    if (Math.abs(this.now - this.amount) < 0.004) this.now = this.amount;
    this.u.uAmount.value = this.now;
    this.mesh.visible = this.now > 0.002;
  }
  remove() {
    this.mesh.removeFromParent();
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
  }
}

const VERT = /* glsl */ `
  attribute vec4 aPart; attribute vec4 aHome; attribute vec4 aKind;
  uniform float uAmount;
  varying vec3 vW; varying vec3 vL; varying vec3 vN; varying vec4 vK; varying vec2 vQ; varying float vS;
  // Fewer animals when uAmount sinks: each has its own turn.
  float about(float s){ float r = fract(s * 13.7); return smoothstep(r, r + 0.10, uAmount * 1.10); }
  // Thin things are lit from both sides.
  vec3 lightThin(vec3 p, vec3 n, float thin){
    float d = dot(n, uSunDir), sun = mix(smoothstep(-0.12, 0.7, d), 0.30 + 0.70 * abs(d), thin);
    return uSunCol * sun * sunShadowV(p) * cloudShadow(p.xz) + mix(uGroundCol, uSkyCol, n.y * 0.5 + 0.5) + pointLights(p, n);
  }
  float waveAt(vec2 xz){ float d = distance(xz, uWave.xy) - uWave.z; return uWave.w * exp(-d * d * 0.05); }
`;

const home = (p, seed) => [p.x, p.y, p.z, seed];
const ringOf = (count, fn) => Array.from({ length: count }, (_, i) => fn(i)).flat();

// ==============================================================================================
// Butterflies
// ==============================================================================================
/** How high the first blossom of each kind stands on a plant of size 1 (see plants.flower). */
const BLOSSOM = { daisy: 0.34, poppy: 0.46, cornflower: 0.45, buttercup: 0.31, clover: 0.23, bluebell: 0.29, alpine: 0.13, thrift: 0.21, anemone: 0.18, sunflower: 0 };

function butterfly() {
  const s = new Shape(),
    fore = [[0.0, 0.13], [0.3, 0.43], [0.62, 0.68], [0.88, 0.74], [1.0, 0.66], [0.99, 0.48], [0.86, 0.26], [0.7, 0.09], [0.42, 0.01], [0.0, -0.02]],
    hind = [[0.0, 0.05], [0.4, 0.08], [0.68, 0.0], [0.78, -0.18], [0.7, -0.4], [0.52, -0.56], [0.41, -0.6], [0.36, -0.72], [0.28, -0.56], [0.1, -0.36], [0.0, -0.16]];
  for (const g of [1, -1]) {
    s.leaf([0, 0, -0.02], hind.map(([x, z]) => [x, -0.012, z]), (r, a) => [g, 2, r, a]);
    s.leaf([0, 0, 0.05], fore.map(([x, z]) => [x, 0, z]), (r, a) => [g, 1, r, a]);
  }
  s.body([[-0.42, 0.004, 0.004], [-0.3, 0.032, 0.034], [-0.08, 0.036, 0.04], [0.06, 0.055, 0.06], [0.17, 0.05, 0.052], [0.24, 0.042, 0.044], [0.31, 0.006, 0.006]], 6, (r) => [0, 0, r, 0]);
  // Feelers
  for (const g of [1, -1]) {
    const a = s.vert([g * 0.018, 0.03, 0.28], [0, 1, 0], [0, 0, 1, 0]),
      b = s.vert([g * 0.034, 0.03, 0.28], [0, 1, 0], [0, 0, 1, 0]),
      c = s.vert([g * 0.17, 0.13, 0.56], [0, 1, 0], [0, 0, 1, 0]),
      d = s.vert([g * 0.2, 0.15, 0.55], [0, 1, 0], [0, 0, 1, 0]);
    s.i.push(a, b, c, b, d, c);
  }
  return s;
}

const BUTTERFLY_VERT = /* glsl */ `
  // Off for a while, then a rest on the flower
  float flying(float t, float s){ float T = 15.0 + 11.0 * fract(s * 7.31), c = fract(t / T + s * 3.7); return smoothstep(0.0, 1.7 / T, c) * smoothstep(0.74, 0.74 - 2.4 / T, c); }
  vec3 way(float t, float s){
    float a = t * (0.52 + 0.30 * fract(s * 2.9)) + s * 40.0;
    vec3 p = vec3(sin(a) + 0.55 * sin(a * 2.3 + s * 9.0), 0.0, cos(a * 0.83 + 1.3) + 0.5 * cos(a * 1.9 + s * 17.0)) * (0.9 + 0.8 * fract(s * 4.7));
    p.y = 0.62 + 0.40 * sin(a * 1.7 + s * 5.0) + 0.15 * sin(t * 4.1 + s * 30.0) + 0.06 * sin(t * 9.7 + s * 50.0);
    p.xz += 0.17 * vec2(sin(t * 3.7 + s * 11.0), cos(t * 4.4 + s * 23.0));
    return p;
  }
  void main(){
    float s = aHome.w, t = uTime, alive = smoothstep(0.25, 0.75, aliveAt(aHome.xz)), pop = waveAt(aHome.xz);
    vec3 at = aHome.xyz; at.y += aKind.z * mix(0.12, 1.0, smoothstep(0.1, 0.9, alive));
    float fear = smoothstep(2.0, 0.85, distance(at.xz, uPlayer.xz)) * step(abs(at.y - uPlayer.y), 2.6), day = alive * (1.0 - 0.97 * uNight);
    float w = max(max(flying(t, s), fear), pop) * day, w2 = max(max(flying(t + 0.07, s), fear), pop) * day;
    vec3 p = at + way(t, s) * w, d = (at + way(t + 0.07, s) * w2 - p) / 0.07; p.y += 0.45 * fear * w;
    vec3 sit = vec3(sin(aKind.w), 0.0, cos(aKind.w)), f = normalize(mix(sit, vec3(d.x, d.y * 0.3, d.z) / max(length(d.xz), 0.2), smoothstep(0.02, 0.3, w)) + vec3(0.0, 0.34 * w, 0.0) + 1e-4);
    vec3 r = normalize(cross(vec3(0.0, 1.0, 0.0), f)), u = cross(f, r);
    // Wings: bursts of beats, short glides, and slow breathing while sitting
    float ph = t * 37.0 + s * 90.0, burst = smoothstep(-0.65, -0.15, sin(t * 1.9 + s * 33.0) + 0.6 * sin(t * 1.13 + s * 71.0));
    float beat = mix(0.30, 0.28 + 1.05 * sin(ph), burst), rest = 1.34 - 1.16 * pow(0.5 + 0.5 * sin(t * 0.85 + s * 50.0), 2.0) * alive;
    float g = aPart.x; vec3 q = position; vec3 nn = normal;
    if (abs(g) > 0.5) {
      float an = mix(rest, beat, w) * (aPart.y > 1.5 ? 0.90 : 1.0) - 0.45 * cos(ph) * burst * w * q.x;
      q = vec3(g * (cos(an) * q.x + 0.03), sin(an) * q.x + q.y, q.z + 0.10 * abs(sin(an)) * q.x * w); nn = vec3(-g * sin(an), cos(an), 0.0);
    } else q.y += 0.02 * q.z * sin(ph) * burst * w;
    p.y -= 0.03 * sin(ph) * burst * w; p.y += 0.05 * aKind.y * (1.0 - w);
    float dist = distance(p, cameraPosition);
    float sc = aKind.y * about(s) * (1.0 + 0.9 * smoothstep(9.0, 45.0, dist)) * smoothstep(0.2, 0.6, dist) * (1.0 + 0.5 * pop);
    p += (r * q.x + u * q.y + f * q.z) * sc; vec3 n = normalize(r * nn.x + u * nn.y + f * nn.z);
    hillLift(aHome.xz, p, n);
    vW = p; vN = n; vK = vec4(aPart.yzw, aKind.x); vQ = position.xz; vS = s;
    vL = lightThin(p, n, abs(g));
    gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
  }`;
const BUTTERFLY_FRAG = /* glsl */ `
  varying vec3 vW; varying vec3 vL; varying vec3 vN; varying vec4 vK; varying vec2 vQ; varying float vS;
  float ring(float d, float r, float w){ return smoothstep(w, w * 0.4, abs(d - r)); }
  void main(){
    float wing = vK.x, r = vK.y, a = vK.z, kind = vK.w; vec2 q = vQ; vec3 dark = vec3(0.020, 0.014, 0.022), white = vec3(0.86, 0.84, 0.78), c = vec3(0.060, 0.038, 0.030);
    if (wing > 0.5) {
      bool fore = wing < 1.5; float rim = smoothstep(0.76, 0.82, r + 0.025 * sin(a * 44.0)), dots = smoothstep(0.34, 0.20, length(vec2((fract(a * 9.0) - 0.5) * 0.9, (r - 0.90) * 6.5)));
      if (kind < 0.5) { // small tortoiseshell: orange, black bars along the front, blue pearls
        c = mix(vec3(0.42, 0.095, 0.012), vec3(0.84, 0.21, 0.016), smoothstep(0.1, 0.5, r));
        if (fore) { float l = q.y - q.x * 0.72; float b = step(0.0, l - 0.10) * step(0.5, fract(q.x * 3.9 + 0.12)); c = mix(c, mix(vec3(0.86, 0.55, 0.13), dark, b), smoothstep(0.02, 0.05, l - 0.055)); c = mix(c, dark, smoothstep(0.055, 0.04, length(q - vec2(0.55, 0.22)))); }
        c = mix(c, dark, rim); c = mix(c, vec3(0.05, 0.27, 0.80), dots);
      } else if (kind < 1.5) { // brimstone, the first one of the year
        c = vec3(0.86, 0.74, 0.045) * (0.80 + 0.28 * r); c = mix(c, vec3(0.80, 0.26, 0.02), smoothstep(0.055, 0.035, length(q - (fore ? vec2(0.52, 0.34) : vec2(0.40, -0.16)))));
      } else if (kind < 2.5) { // common blue
        c = mix(vec3(0.20, 0.44, 0.95), vec3(0.075, 0.15, 0.66), r * r); c *= 0.9 + 0.2 * smoothstep(0.2, 0.0, abs(fract(a * 10.0) - 0.5)); c = mix(c, dark, smoothstep(0.86, 0.89, r)); c = mix(c, white, smoothstep(0.945, 0.96, r));
      } else if (kind < 3.5) { // peacock with its four eyes
        c = mix(vec3(0.30, 0.035, 0.022), vec3(0.56, 0.055, 0.030), r); c = mix(c, vec3(0.11, 0.070, 0.055), rim);
        float d = length((q - (fore ? vec2(0.80, 0.52) : vec2(0.55, -0.20))) * vec2(1.0, 1.15)) / 0.19; c = mix(c, vec3(0.86, 0.60, 0.20), smoothstep(1.06, 0.98, d)); c = mix(c, dark, smoothstep(0.80, 0.72, d)); c = mix(c, vec3(0.10, 0.28, 0.86), smoothstep(0.56, 0.46, d)); c = mix(c, white, smoothstep(0.17, 0.10, length(q - (fore ? vec2(0.83, 0.56) : vec2(0.58, -0.17))) / 0.19));
      } else if (kind < 4.5) { // large white
        c = white * vec3(1.0, 0.99, 0.93); if (fore) { c = mix(c, dark, smoothstep(0.90, 0.98, q.x * 0.75 + q.y * 0.52)); c = mix(c, dark, smoothstep(0.062, 0.045, min(length(q - vec2(0.62, 0.38)), length(q - vec2(0.60, 0.16))))); }
      } else { // one that only exists here
        c = mix(vec3(0.90, 0.24, 0.50), vec3(0.34, 0.12, 0.74), smoothstep(0.15, 0.85, r)); c = mix(c, vec3(0.055, 0.020, 0.16), rim); c = mix(c, vec3(0.95, 0.72, 0.30), dots);
      }
      c = mix(c, c * 0.55, 0.6 * smoothstep(0.035, 0.0, abs(fract(a * 6.0 + 0.5) - 0.5)) * smoothstep(0.9, 0.3, r)); // veins
      if (!gl_FrontFacing) c = mix(c, vec3(dot(c, vec3(0.3, 0.6, 0.1))) * vec3(1.05, 0.95, 0.80), 0.22);
    }
    gl_FragColor = vec4(applyFog(c * vL, vW), 1.0);
  }`;

export class Butterflies extends Swarm {
  /**
   * points: where they live (y is ignored when `ground` is given). opts.flowers: `world.items`; then every butterfly
   * moves to the nearest real blossom within 6 m. opts.kinds: species 0 tortoiseshell, 1 brimstone, 2 blue,
   * 3 peacock, 4 white, 5 pink. opts.size: half a wingspan in metres.
   */
  constructor(scene, ground, points, { flowers = null, kinds = [0, 1, 2, 3, 4, 5, 1, 0, 2, 5], size = 0.088, seed = 5 } = {}) {
    const R = rng(seed + points.length * 7),
      n = points.length,
      taken = new Set();
    const spots = points.map((p) => {
      let best = null,
        bd = 36;
      if (flowers)
        for (const k in BLOSSOM) {
          if (!BLOSSOM[k]) continue;
          for (const f of flowers[k] ?? []) {
            const d = (f[0] - p.x) ** 2 + (f[2] - p.z) ** 2;
            if (d < bd && !taken.has(f)) (bd = d), (best = [f, BLOSSOM[k]]);
          }
        }
      if (best) {
        taken.add(best[0]);
        return { x: best[0][0], y: best[0][1], z: best[0][2], h: best[1] * best[0][3] };
      }
      return ground ? { x: p.x, y: ground.heightAt(p.x, p.z), z: p.z, h: 0.36 } : { x: p.x, y: p.y, z: p.z, h: 0 };
    });
    super(scene, butterfly(), n, { aHome: spots.flatMap((p) => home(p, R())), aKind: ringOf(n, (i) => [kinds[i % kinds.length], size * (0.82 + 0.4 * R()), spots[i].h, R() * TAU]) }, { vertex: BUTTERFLY_VERT, fragment: BUTTERFLY_FRAG, ...KEEP_ALPHA });
    this.spots = spots;
  }
}

// ==============================================================================================
// Bees
// ==============================================================================================
function bee() {
  const s = new Shape();
  s.body([[-0.5, 0.01, 0.01], [-0.42, 0.13, 0.13, -0.01], [-0.24, 0.23, 0.22, -0.01], [-0.04, 0.24, 0.24], [0.13, 0.19, 0.2, 0.01], [0.2, 0.17, 0.18, 0.01], [0.3, 0.17, 0.17], [0.42, 0.11, 0.11, -0.01], [0.48, 0.01, 0.01, -0.01]], 8, (r, z) => [0, 0, z, 0]);
  const w = [[0, 0.02], [0.2, 0.13], [0.45, 0.14], [0.6, 0.03], [0.52, -0.1], [0.25, -0.13], [0, -0.05]];
  for (const g of [1, -1]) s.leaf([0, 0, 0], w.map(([x, z]) => [x, 0, z]), (r) => [g, 1, r, 0]);
  return s;
}
const BEE_VERT = /* glsl */ `
  uniform float uRange;
  vec3 spot(float k, float s){ vec2 h = hash22(vec2(k * 1.7 + s * 91.0, k * 0.37 + s * 17.0)), g = hash22(vec2(k * 0.9 + s * 33.0, 5.0 + k)); return vec3((h.x - 0.5) * 2.0, (g.x - 0.65) * 1.2, (h.y - 0.5) * 2.0) * uRange; }
  // Hang in the air, think, dart to the next place
  vec3 way(float t, float s){
    float q = t / (1.2 + 0.8 * fract(s * 3.3)) + s * 40.0, k = floor(q), f = q - k;
    return mix(spot(k, s), spot(k + 1.0, s), smoothstep(0.34, 0.98, f)) + vec3(sin(t * 5.1 + s * 60.0), 0.8 * sin(t * 7.3 + s * 20.0), cos(t * 4.6 + s * 80.0)) * 0.035;
  }
  void main(){
    float s = aHome.w, t = uTime, alive = smoothstep(0.25, 0.75, aliveAt(aHome.xz)); vec3 p = aHome.xyz + way(t, s), d = (aHome.xyz + way(t + 0.05, s) - p) / 0.05;
    vec3 f = normalize(vec3(d.x, 0.0, d.z) + 0.25 * vec3(sin(s * 60.0 + t * 0.6), 0.0, cos(s * 60.0 + t * 0.6))); f = normalize(f + vec3(0.0, 0.22 - 0.10 * length(d.xz), 0.0));
    vec3 r = normalize(cross(vec3(0.0, 1.0, 0.0), f)), u = cross(f, r), q = position, nn = normal; float g = aPart.x;
    if (abs(g) > 0.5) { float an = 0.45 + 0.75 * sin(t * 171.0 + s * 50.0); q = vec3(g * (cos(an) * q.x + 0.09), 0.18 + sin(an) * q.x, q.z + 0.04 - 0.12 * q.x); nn = vec3(-g * sin(an), cos(an), 0.0); }
    float dist = distance(p, cameraPosition), sc = aKind.y * about(s) * alive * (1.0 - uNight) * (1.0 + 1.1 * smoothstep(5.0, 25.0, dist)) * smoothstep(0.2, 0.6, dist);
    p += (r * q.x + u * q.y + f * q.z) * sc; vec3 n = normalize(r * nn.x + u * nn.y + f * nn.z); hillLift(aHome.xz, p, n);
    vW = p; vN = n; vK = vec4(aPart.y, aPart.z, position.y, 0.0); vQ = position.xy; vS = s; vL = lightThin(p, n, abs(g));
    gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
  }`;
const BEE_FRAG = /* glsl */ `
  varying vec3 vW; varying vec3 vL; varying vec3 vN; varying vec4 vK; varying vec2 vQ; varying float vS;
  void main(){
    float z = vK.y; vec3 c;
    if (vK.x > 0.5) c = vec3(0.72, 0.80, 0.86) * (0.8 + 0.3 * z);
    else {
      c = mix(vec3(0.030, 0.019, 0.015), vec3(0.86, 0.46, 0.028), smoothstep(-0.06, 0.06, sin((z + 0.02) * 38.0)) * step(z, 0.02)); // stripes
      c = mix(c, vec3(0.66, 0.36, 0.075), smoothstep(0.02, 0.05, z) * step(z, 0.215)); if (z > 0.215) c = vec3(0.050, 0.032, 0.026);
      if (z > 0.27 && z < 0.40) { float e = length(vec2(z - 0.335, vQ.y - 0.035)); if (abs(vQ.x) > 0.085) { c = mix(c, vec3(0.012), smoothstep(0.075, 0.06, e)); c = mix(c, vec3(1.6), smoothstep(0.024, 0.012, length(vec2(z - 0.35, vQ.y - 0.065)))); } }
      vec3 v = normalize(cameraPosition - vW); c += vec3(0.25, 0.17, 0.07) * pow(1.0 - abs(dot(normalize(vN), v)), 2.0) * step(z, 0.215); // fluff
    }
    gl_FragColor = vec4(applyFog(c * vL, vW), 1.0);
  }`;
export class Bees extends Swarm {
  /** points: hives and flowers. opts.range: how far they stray, metres. */
  constructor(scene, points, { range = 1.1, size = 0.075, seed = 3 } = {}) {
    const R = rng(seed + points.length),
      n = points.length;
    super(scene, bee(), n, { aHome: points.flatMap((p) => home(p, R())), aKind: ringOf(n, () => [0, size * (0.85 + 0.35 * R()), 0, 0]) }, { vertex: BEE_VERT, fragment: BEE_FRAG, uniforms: { uRange: { value: range } }, ...KEEP_ALPHA });
  }
}

// ==============================================================================================
// Fish
// ==============================================================================================
function fish() {
  const s = new Shape();
  s.body([[0.5, 0.006, 0.01, -0.005], [0.44, 0.055, 0.07], [0.3, 0.1, 0.145, 0.005], [0.1, 0.118, 0.185, 0.008], [-0.1, 0.09, 0.15, 0.006], [-0.28, 0.045, 0.075, 0.002], [-0.38, 0.018, 0.045]], 8, (r, z) => [0, 0, z, 0]);
  const fin = (pts, k) => s.leaf([0, pts[0][0], pts[0][1]], pts.slice(1).map(([y, z]) => [0, y, z]), (r) => [0, k, r, 0], [1, 0, 0]);
  fin([[0.0, -0.36], [0.03, -0.4], [0.2, -0.6], [0.17, -0.68], [0.02, -0.55], [-0.15, -0.68], [-0.19, -0.6], [-0.03, -0.4]], 1);
  fin([[0.17, 0.02], [0.17, 0.18], [0.3, 0.08], [0.26, -0.1], [0.12, -0.14]], 1);
  fin([[-0.15, -0.02], [-0.16, 0.04], [-0.27, -0.08], [-0.2, -0.16], [-0.1, -0.12]], 1);
  for (const g of [1, -1]) s.leaf([g * 0.095, -0.05, 0.22], [[g * 0.1, -0.02, 0.2], [g * 0.24, -0.09, 0.05], [g * 0.2, -0.14, 0.03], [g * 0.09, -0.09, 0.19]], (r) => [g, 2, r, 0]);
  // What a leap leaves behind: a ring on the water and a handful of drops, once going up (3, 4) and once coming down (5, 6)
  for (const out of [0, 1]) {
    const at = Array.from({ length: 19 }, (_, i) => [0.72, 0.86, 1].map((r, k) => s.vert([Math.cos((i / 18) * TAU) * r, 0, Math.sin((i / 18) * TAU) * r], [0, 1, 0], [0, 3 + out * 2, k - 1, i / 18])));
    for (let i = 0; i < 18; i++) for (let k = 0; k < 2; k++) s.i.push(at[i][k], at[i + 1][k], at[i + 1][k + 1], at[i][k], at[i + 1][k + 1], at[i][k + 1]);
    for (let d = 0; d < 9; d++) {
      const q = [[-1, -1], [1, -1], [1, 1.4], [-1, 1.4]].map(([x, y]) => s.vert([x, y, 0], [0, 1, 0], [0, 4 + out * 2, x, d / 9]));
      s.i.push(q[0], q[1], q[2], q[0], q[2], q[3]);
    }
  }
  return s;
}
/** The clock of a leap: how often, when the nose leaves the water (0.047 s) and when it is back (1.103 s). */
const LEAP = [0.047, 1.103];
const FISH_VERT = /* glsl */ `
  uniform float uJump; varying float vUnder;
  // Seconds since this one last leaped
  float leap(float t, float s){ float T = 38.0 + 34.0 * fract(s * 11.0); return fract(t / T + s * 6.0) * T - 0.7; }
  // y relative to the surface
  vec3 way(float t, float s){
    float R = 1.3 + 2.8 * fract(s * 7.7), d = fract(s * 3.1) < 0.5 ? -1.0 : 1.0, v = 0.34 + 0.42 * fract(s * 5.3), a = d * t * v / R + s * 40.0;
    vec3 p = vec3(cos(a) * R, -0.13 - 0.24 * (0.5 + 0.5 * sin(t * 0.4 + s * 30.0)), sin(a) * R * 0.8); p.xz += 0.4 * vec2(sin(t * 0.31 + s * 9.0), cos(t * 0.27 + s * 23.0));
    float c = leap(t, s), w = smoothstep(-0.7, -0.05, c) * smoothstep(1.85, 1.2, c) * uJump; return vec3(p.x, mix(p.y, -0.16 + 3.1 * c * (1.15 - c), w), p.z);
  }
  void splash(float s, float t, float level){
    bool down = aPart.y > 4.5; float at = down ? 1.103 : 0.047, age = leap(t, s) - at; vec3 o = way(t - age, s); vec3 p = vec3(aHome.x + o.x, level + 0.02, aHome.z + o.z);
    float k = aPart.y - (down ? 2.0 : 0.0), on = step(0.0, age) * uJump * step(0.5, about(s)), sz = aKind.y * (down ? 1.25 : 0.8); vK = vec4(aPart.y, aPart.z, 0.0, 0.0); vec3 n = vec3(0.0, 1.0, 0.0);
    if (k < 3.5) { float r = sz * (0.35 + 1.9 * sqrt(max(age, 0.0))); p += position * r * step(age, 1.6); vK.z = smoothstep(1.6, 0.2, age) * on; }
    else {
      float a = aPart.w * 6.283 + s * 50.0, e = 0.5 + 0.5 * fract(aPart.w * 7.3 + s * 9.0); vec3 v = vec3(cos(a) * 0.75 * e, 1.6 + 1.7 * e, sin(a) * 0.75 * e) * (down ? 1.1 : 0.75);
      vec3 q = vec3(v.x * age, v.y * age - 4.9 * age * age, v.z * age); float up_ = step(-0.02, q.y) * on; vec3 rt = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]);
      p += vec3(cos(a), 0.0, sin(a)) * sz * 0.2 + q + (rt * position.x + vec3(0.0, 1.0, 0.0) * position.y) * 0.023 * (0.6 + e) * up_; vK.z = up_;
    }
    if (vK.z < 0.01) p = vec3(0.0, -900.0, 0.0);
    vUnder = 0.0; vW = p; vN = n; vQ = k < 3.5 ? position.xz : position.xy; vS = s; vL = lightThin(p, n, 0.6); gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0); gl_Position.z -= 0.0004 * gl_Position.w;
  }
  void main(){
    float s = aHome.w, t = uTime, level = aHome.y; if (aPart.y > 2.5) { splash(s, t, level); return; }
    vec3 p = vec3(aHome.x, level, aHome.z) + way(t, s), d = (way(t + 0.05, s) - way(t, s)) / 0.05;
    vec3 f = normalize(d + 1e-4), r = normalize(cross(vec3(0.0, 1.0, 0.0), f)), u = cross(f, r), q = position, nn = normal; float sp = length(d), ph = t * (7.0 + 3.0 * sp) + s * 70.0;
    float bend = 0.13 * (0.45 - q.z) * (0.45 - q.z) * 1.6; q.x += bend * sin(ph + q.z * 5.0); nn.z -= nn.x * bend * 3.0 * cos(ph + q.z * 5.0);
    if (aPart.y > 1.5) q.y += 0.05 * sin(t * 6.0 + s * 20.0) * aPart.z;
    float sc = aKind.y * about(s); p += (r * q.x + u * q.y + f * q.z) * sc; vec3 n = normalize(r * nn.x + u * nn.y + f * nn.z);
    vUnder = smoothstep(0.03, -0.03, p.y - level);
    // Seen through the surface the fish must win against the water in front of it, but not against stones or legs:
    // it takes the depth of the point where the line of sight dips into the lake.
    vec3 wob = vec3(texture2D(uNoise, p.xz * 0.35 + t * 0.05).a - 0.5, 0.0, texture2D(uNoise, p.zx * 0.35 - t * 0.04).a - 0.5) * 0.10 * vUnder; p += wob;
    vec3 S = p; if (p.y < level && cameraPosition.y > level) S = cameraPosition + (p - cameraPosition) * (level - cameraPosition.y) / (p.y - cameraPosition.y);
    S = mix(S, cameraPosition, 0.003);
    vW = p; vN = n; vK = vec4(aPart.y, aPart.z, position.y, aKind.x); vQ = position.xz; vS = s; vL = lightThin(vec3(p.x, max(p.y, level + 0.05), p.z), n, 0.35);
    gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0); vec4 z = projectionMatrix * viewMatrix * vec4(S, 1.0); gl_Position.z = z.z / z.w * gl_Position.w;
  }`;
const FISH_FRAG = /* glsl */ `
  varying vec3 vW; varying vec3 vL; varying vec3 vN; varying vec4 vK; varying vec2 vQ; varying float vS; varying float vUnder; uniform vec3 uTint;
  void main(){
    if (vK.x > 2.5) { // ring or drop
      bool ring = vK.x < 3.5 || (vK.x > 4.5 && vK.x < 5.5); float broken = texture2D(uNoise, vW.xz * 0.55 + uTime * 0.03).a, a;
      if (ring) a = (smoothstep(0.55, 0.0, abs(vK.y - 0.3)) + 0.45 * smoothstep(0.35, 0.0, abs(vK.y + 0.6))) * vK.z * smoothstep(0.30, 0.62, broken + 0.35 * vK.z) * 0.8;
      else { float d = length(vec2(vQ.x * (1.0 + 0.55 * max(vQ.y, 0.0)), vQ.y)); if (d > 1.0) discard; a = vK.z * mix(0.62, 0.95, smoothstep(0.45, 0.85, d)); } // a tear with a bright rim
      vec3 wet = ring ? vec3(0.73, 0.80, 0.81) : mix(vec3(0.34, 0.70, 0.72), vec3(0.86, 0.95, 0.96), smoothstep(0.35, 0.9, length(vQ))) + 0.9 * smoothstep(0.42, 0.15, length(vQ + vec2(0.32, -0.25)));
      gl_FragColor = vec4(applyFog(wet * vL, vW), a); return;
    }
    float fin = vK.x, y = vK.z, z = vQ.y, kind = vK.w; vec3 c, back, belly, fins; float n = texture2D(uNoise, vec2(z * 0.9 + vS * 7.0, y * 0.9 + vQ.x)).a;
    if (kind < 0.5) { back = vec3(0.90, 0.22, 0.020); belly = vec3(0.95, 0.52, 0.12); fins = vec3(0.95, 0.42, 0.10); } // gold
    else if (kind < 1.5) { back = vec3(0.10, 0.22, 0.30); belly = vec3(0.72, 0.80, 0.80); fins = vec3(0.75, 0.16, 0.05); } // roach with red fins
    else if (kind < 2.5) { back = vec3(0.14, 0.22, 0.045); belly = vec3(0.70, 0.62, 0.26); fins = vec3(0.86, 0.22, 0.03); } // perch
    else { back = vec3(0.86, 0.80, 0.70); belly = vec3(0.92, 0.88, 0.80); fins = vec3(0.95, 0.60, 0.40); } // koi
    c = mix(belly, back, smoothstep(-0.07, 0.06, y));
    if (kind > 1.5 && kind < 2.5) c = mix(c, vec3(0.035, 0.055, 0.02), smoothstep(0.10, 0.2, abs(fract(z * 6.5) - 0.5) - 0.12) * smoothstep(-0.10, 0.0, y));
    if (kind > 2.5) c = mix(c, vec3(0.86, 0.16, 0.02), smoothstep(0.53, 0.56, n) * smoothstep(-0.08, 0.0, y));
    vec2 g = vec2(z, y) * 26.0; g.x += 0.5 * mod(floor(g.y), 2.0); c *= 0.86 + 0.24 * smoothstep(0.55, 0.2, length(fract(g) - 0.5)) * step(z, 0.27);
    if (fin > 0.5) c = fins * (0.75 + 0.5 * vK.y);
    else { float e = length(vec2(z - 0.375, y - 0.025)); c = mix(c, vec3(0.95, 0.85, 0.6), smoothstep(0.042, 0.034, e)); c = mix(c, vec3(0.01), smoothstep(0.028, 0.021, e)); }
    vec3 v = normalize(cameraPosition - vW), N = normalize(vN); if (dot(N, v) < 0.0) N = -N; c *= vL; c += uSunCol * pow(sat(dot(N, normalize(uSunDir + v))), 60.0) * 0.8 * (1.0 - 0.6 * vUnder);
    // Water between us
    float deep = 0.34; vec3 wc = uTint * (uSunCol * 0.6 + uSkyCol * 0.6); float glint = texture2D(uNoise, vW.xz * 0.6 + uTime * 0.05).a;
    c = mix(c, mix(c, wc, deep) * (0.85 + 0.45 * smoothstep(0.5, 0.75, glint)), vUnder);
    gl_FragColor = vec4(applyFog(c, vW), mix(1.0, 0.82, vUnder));
  }`;
export class Fish extends Swarm {
  /**
   * points: middles of their circles, 0.4 m under water (or give opts.level, the height of the surface). opts.jump: 0 = never leap.
   * onSplash(x, y, z, down) is called when a nose breaks the surface (down = false) and when the fish falls back.
   */
  constructor(scene, points, { level = null, size = 0.5, jump = 1, seed = 9, onSplash = null } = {}) {
    const R = rng(seed + points.length),
      n = points.length;
    super(
      scene,
      fish(),
      n,
      { aHome: points.flatMap((p) => [p.x, level ?? p.y + 0.4, p.z, R()]), aKind: ringOf(n, (i) => [[0, 3, 1, 0, 2, 3][i % 6], size * (0.65 + 0.6 * R()), 0, 0]) },
      {
        vertex: FISH_VERT,
        fragment: FISH_FRAG,
        uniforms: { uJump: { value: jump }, uTint: { value: new THREE.Color(0.05, 0.27, 0.3) } },
        order: 41, // just after the water
        transparent: true,
        blending: THREE.CustomBlending,
        blendSrc: THREE.SrcAlphaFactor,
        blendDst: THREE.OneMinusSrcAlphaFactor,
        blendSrcAlpha: THREE.ZeroFactor,
        blendDstAlpha: THREE.OneFactor,
      },
    );
    this.onSplash = onSplash;
    this.last = G.uTime.value;
  }
  /** Fish number i at time t: { x, y, z, since }: where it swims and the seconds since its last leap began. */
  at(i, t = G.uTime.value) {
    const a = this.mesh.geometry.attributes.aHome,
      s = a.getW(i),
      f = (x) => x - Math.floor(x),
      R = 1.3 + 2.8 * f(s * 7.7),
      T = 38 + 34 * f(s * 11),
      q = ((f(s * 3.1) < 0.5 ? -1 : 1) * t * (0.34 + 0.42 * f(s * 5.3))) / R + s * 40;
    return { x: a.getX(i) + Math.cos(q) * R + 0.4 * Math.sin(t * 0.31 + s * 9), y: a.getY(i), z: a.getZ(i) + Math.sin(q) * R * 0.8 + 0.4 * Math.cos(t * 0.27 + s * 23), since: f(t / T + s * 6) * T - 0.7 };
  }
  update(dt) {
    super.update(dt);
    const t = G.uTime.value,
      d = t - this.last;
    this.last = t;
    if (!this.onSplash || !this.u.uJump.value || d <= 0 || d > 0.5) return;
    for (let i = 0; i < this.count; i++) {
      const p = this.at(i, t);
      LEAP.forEach((c, k) => p.since >= c && p.since - d < c && this.onSplash(p.x, p.y, p.z, k === 1));
    }
  }
}

// ==============================================================================================
// Birds, far away
// ==============================================================================================
function bird(swallow) {
  const s = new Shape();
  if (swallow) s.body([[0.3, 0.005, 0.005], [0.26, 0.03, 0.032], [0.18, 0.055, 0.058], [0.02, 0.062, 0.062], [-0.14, 0.036, 0.034], [-0.24, 0.012, 0.01]], 7, (r, z) => [0, 0, z, 0]);
  else s.body([[0.42, 0.006, 0.008, -0.012], [0.33, 0.018, 0.022, -0.004], [0.3, 0.05, 0.052], [0.22, 0.056, 0.058], [0.1, 0.085, 0.085, -0.01], [-0.08, 0.088, 0.08, -0.012], [-0.24, 0.045, 0.04], [-0.3, 0.02, 0.016]], 7, (r, z) => [0, 0, z, 0]);
  // Wings: strips across the span; aPart.w = where along it
  const rows = swallow
    ? [[0.03, 0.12, -0.06], [0.22, 0.13, -0.05], [0.45, 0.05, -0.1], [0.68, -0.09, -0.19], [0.9, -0.28, -0.3]]
    : [[0.05, 0.16, -0.1], [0.28, 0.2, -0.07], [0.5, 0.19, -0.05], [0.72, 0.11, -0.08], [0.9, 0.0, -0.13], [1.04, -0.13, -0.16]];
  for (const g of [1, -1]) {
    const at = rows.map(([x, a, b]) => [a, (a + b) / 2, b].map((z, i) => s.vert([x, i === 1 ? 0.012 : 0, z], [0, 1, 0], [g, 1, x, i / 2])));
    for (let i = 0; i < at.length - 1; i++) for (let k = 0; k < 2; k++) s.i.push(at[i][k], at[i + 1][k], at[i + 1][k + 1], at[i][k], at[i + 1][k + 1], at[i][k + 1]);
    s.leaf([0, 0, -0.18], swallow ? [[0, 0, -0.26], [g * 0.03, 0, -0.32], [g * 0.1, 0, -0.52], [g * 0.055, 0, -0.24]] : [[0, 0, -0.42], [g * 0.07, 0, -0.41], [g * 0.115, 0, -0.38], [g * 0.04, 0, -0.2]], (r) => [0, 2, r, 0]);
  }
  return s;
}
const BIRD_VERT = /* glsl */ `
  uniform vec4 uPath; uniform float uSwallow; // radius, height, speed, 1 = the other way round
  vec3 way(float t, float s){
    float R = uPath.x * (0.42 + 0.75 * fract(s * 7.7)), a = uPath.w * t * uPath.z * (0.85 + 0.3 * fract(s * 2.3)) / R + s * 40.0;
    vec3 p = vec3(cos(a) * R, (fract(s * 3.9) - 0.5) * uPath.y + uPath.y * 0.14 * sin(t * 0.21 + s * 20.0), sin(a) * R * (0.75 + 0.3 * fract(s * 9.1)));
    p.xz += uPath.x * 0.35 * vec2(sin(t * 0.05 + s * 2.0), cos(t * 0.041 + s * 2.0));
    if (uSwallow > 0.5) p += vec3(sin(t * 0.9 + s * 31.0) * 5.0, sin(t * 0.7 + s * 12.0) * 0.32 * uPath.y, cos(t * 0.8 + s * 47.0) * 5.0);
    return p;
  }
  void main(){
    float s = aHome.w, t = uTime; vec3 a = way(t - 0.12, s), b = way(t, s), c = way(t + 0.12, s), p = aHome.xyz + b, acc = (a + c - 2.0 * b) / 0.0144;
    vec3 f = normalize(c - a), up = normalize(vec3(0.0, 9.8, 0.0) + acc * 1.7), r = normalize(cross(up, f)), u = cross(f, r), q = position, nn = normal; float g = aPart.x;
    // A few strokes, then a long glide with the tips held low
    float hz = mix(15.0, 38.0, uSwallow), ph = t * hz * (0.9 + 0.2 * fract(s * 6.1)) + s * 60.0;
    float burst = smoothstep(0.15, 0.55, sin(t * mix(0.55, 1.7, uSwallow) + s * 40.0) + 0.45 * sin(t * mix(0.93, 2.6, uSwallow) + s * 11.0) + 0.25 * clamp(f.y * 4.0, -1.0, 1.0));
    if (abs(g) > 0.5) {
      float x = q.x, wr = 0.46, in_ = 0.16 + (0.02 + 0.52 * sin(ph)) * burst, out_ = in_ - 0.34 + (0.10 - 0.50 * cos(ph)) * burst; float xi = min(x, wr), xo = max(0.0, x - wr);
      q = vec3(g * (cos(in_) * xi + cos(out_) * xo), sin(in_) * xi + sin(out_) * xo + q.y, q.z - 0.10 * xo * burst * (0.5 + 0.5 * sin(ph))); float an = x < wr ? in_ : out_; nn = vec3(-g * sin(an), cos(an), 0.0);
    }
    p.y -= 0.05 * sin(ph) * burst * aKind.y; p += (r * q.x + u * q.y + f * q.z) * aKind.y * about(s); vec3 n = normalize(r * nn.x + u * nn.y + f * nn.z);
    vW = p; vN = n; vK = vec4(aPart.yzw, position.y); vQ = position.xz; vS = s;
    vec3 up2 = dot(n, cameraPosition - p) < 0.0 && aPart.y > 0.5 ? -n : n; vL = uSunCol * smoothstep(-0.2, 0.7, dot(up2, uSunDir)) + mix(uGroundCol, uSkyCol, up2.y * 0.5 + 0.5) + uSunCol * 0.22 * step(0.5, aPart.y); // light shines through the wings
    gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
  }`;
const BIRD_FRAG = /* glsl */ `
  varying vec3 vW; varying vec3 vL; varying vec3 vN; varying vec4 vK; varying vec2 vQ; varying float vS; uniform float uSwallow;
  void main(){
    float part = vK.x, x = vK.y, z = vQ.y; vec3 c = vec3(0.84, 0.83, 0.79); bool top = gl_FrontFacing;
    if (uSwallow > 0.5) {
      c = vec3(0.022, 0.035, 0.095); if (part < 0.5) { if (vK.w < -0.012) c = vec3(0.80, 0.72, 0.60); if (z > 0.17 && vK.w < 0.02) c = vec3(0.45, 0.07, 0.03); }
    } else if (part < 0.5) { if (z > 0.315) c = vec3(0.90, 0.52, 0.03); float e = length(vec2(z - 0.285, vK.w - 0.016)); c = mix(c, vec3(0.015), smoothstep(0.016, 0.010, e)); }
    else if (part < 1.5) { vec3 grey = vec3(0.34, 0.39, 0.45); c = mix(grey, c, smoothstep(0.78, 0.92, vK.z)); c = mix(c, vec3(0.020, 0.020, 0.028), smoothstep(0.80, 0.86, x)); c = mix(c, vec3(0.85), smoothstep(0.05, 0.03, length(vec2(x - 0.95, z + 0.09)))); }
    gl_FragColor = vec4(applyFog(c * vL, vW), 1.0);
  }`;
export class Birds extends Swarm {
  /** centre: the middle of their circles, up in the air. */
  constructor(scene, centre, { kind = "gull", count = kind === "swallow" ? 16 : 11, radius = kind === "swallow" ? 26 : 34, height = 12, size = kind === "swallow" ? 0.62 : 0.95, speed = kind === "swallow" ? 9 : 6.5, seed = 4 } = {}) {
    const R = rng(seed + Math.round(Math.abs(centre.x))),
      sw = kind === "swallow";
    super(
      scene,
      bird(sw),
      count,
      { aHome: ringOf(count, () => home(centre, R())), aKind: ringOf(count, () => [0, size * (0.88 + 0.24 * R()), 0, 0]) },
      { vertex: BIRD_VERT, fragment: BIRD_FRAG, uniforms: { uPath: { value: new THREE.Vector4(radius, height, speed, R() < 0.5 ? 1 : -1) }, uSwallow: { value: sw ? 1 : 0 } }, ...KEEP_ALPHA },
    );
    this.centre = centre;
  }
}

// ==============================================================================================
// Fireflies
// ==============================================================================================
const FLY_VERT = /* glsl */ `
  uniform float uSize, uDay; varying float vB;
  void main(){
    float s = aHome.w, t = uTime; vec3 p = aHome.xyz;
    p += vec3(sin(t * (0.23 + 0.2 * fract(s * 3.3)) + s * 60.0) * 1.5 + 0.35 * sin(t * 0.9 + s * 21.0), 0.55 * sin(t * 0.41 + s * 33.0) + 0.12 * sin(t * 1.7 + s * 70.0), cos(t * (0.19 + 0.2 * fract(s * 7.1)) + s * 44.0) * 1.5 + 0.35 * cos(t * 0.8 + s * 9.0));
    float dist = distance(p, cameraPosition), pulse = pow(0.5 + 0.5 * sin(t * (1.0 + 0.9 * fract(s * 2.7)) + s * 80.0), 2.2);
    vB = (0.10 + 0.90 * pulse) * about(s) * mix(uDay, 1.0, smoothstep(0.15, 0.8, uNight)) * smoothstep(70.0, 30.0, dist) * smoothstep(0.3, 1.0, dist);
    float sc = max(uSize * aKind.y, dist * 0.009) * step(0.003, vB); vec3 rt = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]), u = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
    vec3 n = vec3(0.0, 1.0, 0.0); hillLift(aHome.xz, p, n); p += (rt * position.x + u * position.y) * sc;
    vW = p; vN = n; vK = aPart; vQ = position.xy; vS = s; vL = vec3(1.0);
    gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
  }`;
const FLY_FRAG = /* glsl */ `
  varying vec3 vW; varying vec3 vL; varying vec3 vN; varying vec4 vK; varying vec2 vQ; varying float vS; varying float vB; uniform vec3 uColor;
  void main(){
    float d = length(vQ); if (d > 1.0 || vB < 0.003) discard;
    float core = smoothstep(0.17, 0.06, d), glow = exp(-d * d * 6.5) * smoothstep(1.0, 0.65, d); vec3 c = mix(uColor, vec3(1.0, 0.72, 0.22), 0.45 * fract(vS * 5.7));
    float a = (core * 0.9 + glow * 0.34) * vB; gl_FragColor = vec4((mix(c, vec3(1.0, 1.0, 0.82), 0.7) * core * 2.6 + c * glow * 1.05) * vB, a);
  }`;
export class Fireflies extends Swarm {
  /** opts.day: how much of them is left in daylight, 0..1. */
  constructor(scene, points, { color = "#d6ff5a", size = 0.34, day = 0.06, seed = 2 } = {}) {
    const R = rng(seed + points.length),
      n = points.length,
      s = new Shape();
    for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) s.vert([x, y, 0], [0, 0, 1], [0, 0, 0, 0]);
    s.i.push(0, 1, 2, 0, 2, 3);
    super(scene, s, n, { aHome: points.flatMap((p) => home(p, R())), aKind: ringOf(n, () => [0, 0.75 + 0.5 * R(), 0, 0]) }, { vertex: FLY_VERT, fragment: FLY_FRAG, uniforms: { uColor: { value: new THREE.Color(color) }, uSize: { value: size }, uDay: { value: day } }, order: 70, ...FX_BLEND });
  }
}
