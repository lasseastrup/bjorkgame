// The dream one falls into when Gab yawns and one stands too near. In the middle hangs the moon, asleep, and round about it the
// clouds go up like a winding staircase. They are as soft as they look: whoever lands on one is thrown into the air again.
import * as THREE from "three";
import { G, shader } from "../render/globals.js";
import { FX_BLEND } from "../render/fx.js";
import { Room } from "./rooms.js";
import { Spring, clamp, damp, smooth, rng, TAU } from "../core/math.js";

const V = THREE.Vector3,
  ALONG = 4.6, // how far from the middle the clouds hang
  TURN = 0.66, // from the one to the next, in radians
  RISE = 1.28, // … and in metres
  SEA = 0.35;
export const STEPS = 10;

/** The waves of the sea of clouds. The same sum stands in the shader. */
const swell = (x, z, t) => 0.34 * Math.sin(x * 0.42 + t * 0.35) * Math.cos(z * 0.37 - t * 0.28) + 0.2 * Math.sin(x * 0.81 - z * 0.66 + t * 0.5);

/** The points of a ball, each of them once, and which three belong together. */
function ball(detail) {
  const P = new THREE.IcosahedronGeometry(1, detail).attributes.position,
    seen = new Map(),
    at = [],
    index = new Uint16Array(P.count),
    grid = (v) => Math.round((v + 1) * 20000);
  for (let i = 0; i < P.count; i++) {
    const x = P.getX(i),
      y = P.getY(i),
      z = P.getZ(i),
      key = (grid(x) * 40001 + grid(y)) * 40001 + grid(z);
    let n = seen.get(key);
    if (n === undefined) seen.set(key, (n = at.length / 3)), at.push(x, y, z);
    index[i] = n;
  }
  return { at, index: new THREE.BufferAttribute(index, 1) };
}
/** A cloud: a number of balls grown together. Every point of a ball round it all is moved in until it touches. */
function* puff(seed, { at, index }, chunk) {
  const r = rng(seed),
    balls = [[0, 0.02, 0, 0.5], [0.2, -0.12, 0.1, 0.45], [-0.22, -0.1, -0.12, 0.45]],
    // Large ones round the edge, small ones between them, and a few that hang down
    round = (n, d, y, R, dR, up) => {
      const a0 = r() * TAU;
      for (let i = 0; i < n; i++) {
        const a = a0 + ((i + (r() - 0.5) * 0.5) / n) * TAU,
          q = d * (0.93 + r() * 0.14);
        balls.push([Math.sin(a) * q, y + r() * up, Math.cos(a) * q, R + r() * dR]);
      }
    };
  round(8, 0.62, -0.06, 0.27, 0.1, 0.1);
  round(11, 0.79, -0.08, 0.14, 0.08, 0.14);
  round(6, 0.42, -0.36, 0.25, 0.1, 0.08);
  round(4, 0.16, -0.5, 0.2, 0.08, 0.06);
  // Which way is out: every ball says so, and the nearest ones say it loudest
  const out = [0, 0, 0],
    grown = (x, y, z) => {
      let s = 0;
      out[0] = out[1] = out[2] = 0;
      for (const [a, b, c, R] of balls) {
        const X = x - a,
          Y = y - b,
          Z = z - c,
          l = Math.sqrt(X * X + Y * Y + Z * Z) + 1e-6,
          e = l - R > 0.5 ? 0 : Math.exp(-30 * (l - R)),
          k = e / l;
        s += e;
        out[0] += X * k;
        out[1] += Y * k;
        out[2] += Z * k;
      }
      return s > 0 ? -Math.log(s) / 30 : 0.4;
    },
    // Flat on top, or one could not stand there
    lid = (x, y, z) => y - 0.3 - 0.05 * smooth(0.55, 0.95, Math.sqrt(x * x + z * z)),
    n = at.length / 3,
    P = new Float32Array(at.length),
    N = new Float32Array(at.length);
  for (let i = 0; i < n; i++) {
    if (i % chunk === chunk - 1) yield;
    const x = at[i * 3],
      y = at[i * 3 + 1],
      z = at[i * 3 + 2];
    let t = 1.3,
      d = 0,
      top = 0;
    for (let k = 0; k < 40; k++) {
      d = grown(x * t, y * t, z * t);
      top = lid(x * t, y * t, z * t);
      const q = Math.max(d, top) + 0.02 * Math.exp(-Math.abs(d - top) * 20);
      if (q < 0.0015) break;
      t -= q * 0.85;
      if (t < 0.05) break;
    }
    const l = Math.hypot(...out) || 1,
      w = smooth(-0.05, 0.05, d - top),
      X = (out[0] / l) * w,
      Y = (out[1] / l) * w + 1 - w,
      Z = (out[2] / l) * w,
      L = Math.hypot(X, Y, Z) || 1;
    P.set([x * t, y * t, z * t], i * 3);
    N.set([X / L, Y / L, Z / L], i * 3);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.BufferAttribute(P, 3));
  g.setAttribute("normal", new THREE.BufferAttribute(N, 3));
  g.setIndex(index);
  g.computeBoundingSphere();
  return g;
}
/** The three shapes there are, a few points at a time: nobody has to wait for a cloud. */
export function* weave(chunk = 350) {
  const round = ball(34),
    list = [];
  for (const n of [17, 34, 51]) list.push(yield* puff(n, round, chunk));
  return list;
}
const atOnce = (gen) => {
  let r = gen.next();
  while (!r.done) r = gen.next();
  return r.value;
};

/** How soft white things look by moonlight: blue in the folds, pink where the light comes through, gold where it falls. */
const COTTON = /* glsl */ `
  uniform vec3 uMoon; uniform float uWarmth;
  float wool(vec3 p, vec3 w, float z){ return texture2D(uNoise, p.zy * z).r * w.x + texture2D(uNoise, p.xz * z + 0.37).r * w.y + texture2D(uNoise, p.xy * z + 0.71).r * w.z; }
  vec3 cotton(vec3 p, vec3 n, vec3 v, float low, float sh, out float soft){
    vec3 w = pow(abs(n), vec3(3.0)); w /= w.x + w.y + w.z; float a = wool(p, w, 0.17), b = wool(p + 5.0, w, 0.55), c = wool(p, w, 1.7), curl = abs(b * 2.0 - 1.0);
    n = normalize(n + 0.70 * (vec3(b, a, c) - 0.5) + 0.40 * (vec3(c, b, a) - 0.5));
    vec3 l = uMoon - p; float far = length(l); l /= far; float d = dot(n, l), wrap = sat((d + 0.40) / 1.40), up = 0.5 + 0.5 * n.y;
    vec3 k = mix(vec3(0.060, 0.062, 0.285), vec3(0.290, 0.250, 0.660), up) * (0.62 + 0.55 * a + 0.35 * curl); k = mix(k, vec3(0.62, 0.20, 0.55), 0.34 * smoothstep(0.35, -0.1, low) * (1.0 - up));
    k += vec3(1.30, 0.90, 0.46) * wrap * wrap * (0.55 + 0.45 * sh) * (0.30 + 9.0 / (9.0 + far * far * 0.30)) * 0.72;
    float rim = pow(1.0 - sat(dot(n, v)), 2.4); k += (vec3(0.30, 0.32, 0.95) + vec3(1.0, 0.62, 0.36) * pow(sat(dot(-v, l) * 0.5 + 0.5), 3.0)) * rim * 0.60; soft = 0.55 * c + 0.45 * b;
    return k * mix(vec3(1.0), vec3(1.30, 0.98, 0.80), uWarmth);
  }`;

export class DreamRoom {
  name = "dream";
  origin = new V(5000, 0, -5000);
  group = new THREE.Group();
  local = new V();
  solids = [];
  spots = {};
  half = 7;
  camera = { yaw: 0, pitch: 0.13, dist: 6.4, height: 0.95, fov: 52, round: true, at: new V(), follow: 0.62 };
  saved = null;
  time = 0;
  moonY = 3;
  warmth = 0; // 0: night, 1: soon morning
  constructor(engine, shapes = atOnce(weave(1e9))) {
    this.engine = engine;
    this.group.name = "room:dream";
    this.group.position.copy(this.origin);
    this.u = { uMoon: { value: new V() }, uWarmth: { value: 0 }, uAt: { value: new V() }, uO: { value: this.origin } };
    this.clouds = [];
    this.mat = shader({
      uniforms: { ...this.u, uLit: { value: 0 } },
      vertex: `varying vec3 vW, vN; varying float vY; void main(){ float t = uTime * 0.8; vec3 p = position + normal * (0.018 * sin(t * 1.3 + position.x * 5.0 + modelMatrix[3][0]) + 0.018 * sin(t + position.z * 6.0 + modelMatrix[3][2])); vY = position.y; vec4 w = modelMatrix * vec4(p, 1.0); vW = w.xyz; vN = normalize(mat3(modelMatrix) * normal); gl_Position = projectionMatrix * viewMatrix * w; }`,
      fragment: `varying vec3 vW, vN; varying float vY; ${COTTON}
        void main(){ vec3 n = normalize(vN), v = normalize(cameraPosition - vW); float s; vec3 c = cotton(vW, n, v, vY + 0.6, sunShadow(vW, n), s);
          c *= 0.90 + 0.22 * s; float px = length(fwidth(vW)); vec2 q = vW.xz * 5.0 + vW.y * 3.0, id = floor(q); float h = hash12(id); c += vec3(1.0, 0.9, 0.7) * spark(length(fract(q) - 0.3 - 0.4 * vec2(h, hash12(id + 7.0))), 0.07, px * 5.0) * step(0.72, h) * (0.5 + 0.5 * sin(uTime * 3.0 + h * 60.0)) * 1.6;
          gl_FragColor = vec4(c, 1.0); }`,
    });
    // A veil round it, thin where one looks through its edge: that is what makes it soft
    this.veil = shader({
      uniforms: { ...this.u, uGrow: { value: 0.075 } },
      vertex: `uniform float uGrow; varying vec3 vW, vN; void main(){ vec3 p = position + normal * uGrow; vec4 w = modelMatrix * vec4(p, 1.0); vW = w.xyz; vN = normalize(mat3(modelMatrix) * normal); gl_Position = projectionMatrix * viewMatrix * w; }`,
      fragment: `varying vec3 vW, vN; ${COTTON}
        void main(){ vec3 n = normalize(vN), v = normalize(cameraPosition - vW); float s, f = sat(dot(n, v)); vec3 c = cotton(vW, n, v, 0.6, 1.0, s);
          float a = smoothstep(0.0, 0.55, f + (s - 0.5) * 0.45) * 0.85; if (a < 0.01) discard; gl_FragColor = vec4(c * a, a); }`,
      ...FX_BLEND,
    });
    for (let i = 0; i < STEPS; i++) {
      const R = i === STEPS - 1 ? 2.7 : [1.72, 1.5, 1.58][i % 3];
      this.cloud(shapes[i % 3], { i, a: i * TURN, r: i === STEPS - 1 ? ALONG + 0.5 : ALONG, y: 1.2 + i * RISE, R });
    }
    this.sky();
    this.sea(shapes);
    this.group.updateMatrixWorld(true);
  }
  cloud(shape, c) {
    const o = this.origin,
      core = new THREE.Mesh(shape, this.mat),
      veil = new THREE.Mesh(shape, this.veil),
      cast = new THREE.Mesh(shape, this.mat);
    cast.layers.set(2);
    cast.castShadow = true;
    core.renderOrder = 4;
    veil.renderOrder = 33;
    c.mesh = new THREE.Group();
    c.mesh.add(core, veil, cast);
    c.mesh.rotation.y = c.i * 2.1;
    c.pos = new V(o.x + Math.sin(c.a) * c.r, o.y + c.y, o.z + Math.cos(c.a) * c.r); // the middle of its top, now
    c.home = c.pos.clone();
    c.dip = new Spring(0, 60, 5); // pressed down
    c.off = new THREE.Vector2(); // how far it has drifted to be where somebody comes down
    c.want = new THREE.Vector2();
    c.shown = 1;
    this.group.add(c.mesh);
    this.clouds.push(c);
    return c;
  }
  /** Stars all round, and curtains of light. */
  sky() {
    const m = new THREE.Mesh(
      new THREE.IcosahedronGeometry(90, 5),
      (this.dome = shader({
        uniforms: { ...this.u, uStars: { value: 1 } },
        side: THREE.BackSide,
        depthWrite: false,
        vertex: `varying vec3 vD; void main(){ vD = position; vec4 w = modelMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * viewMatrix * w; }`,
        fragment: `varying vec3 vD; uniform float uStars, uWarmth;
          vec2 cube(vec3 d, out float face){ vec3 a = abs(d); if (a.y >= a.x && a.y >= a.z) { face = d.y > 0.0 ? 0.0 : 1.0; return d.xz / a.y; } if (a.x >= a.z) { face = d.x > 0.0 ? 2.0 : 3.0; return d.zy / a.x; } face = d.z > 0.0 ? 4.0 : 5.0; return d.xy / a.z; }
          float cloudy(vec3 d, float z){ vec3 w = pow(abs(d), vec3(4.0)); w /= w.x + w.y + w.z; return texture2D(uNoise, d.yz * z).r * w.x + texture2D(uNoise, d.xz * z + 0.3).r * w.y + texture2D(uNoise, d.xy * z + 0.6).r * w.z; }
          void main(){ vec3 d = normalize(vD); float h = d.y, px = length(fwidth(d));
            vec3 c = mix(vec3(0.150, 0.070, 0.40), vec3(0.016, 0.020, 0.135), smoothstep(-0.05, 0.75, h)); c = mix(c, vec3(0.62, 0.22, 0.56), 0.62 * exp(-max(h + 0.02, 0.0) * 7.0)); c = mix(c, vec3(1.0, 0.52, 0.34), (0.16 + 0.75 * uWarmth) * exp(-max(h + 0.02, 0.0) * mix(13.0, 5.0, uWarmth)));
            float a = cloudy(d + 0.02 * sin(uTime * 0.05), 0.42), b = cloudy(d, 0.95); float band = exp(-pow(dot(d, normalize(vec3(0.55, 0.45, -0.35))) * 2.4, 2.0));
            c += vec3(0.24, 0.10, 0.62) * smoothstep(0.42, 0.74, a) * 0.55; c += vec3(0.05, 0.34, 0.56) * smoothstep(0.50, 0.80, b) * 0.42 * (0.4 + band); c += vec3(0.85, 0.42, 0.62) * band * smoothstep(0.38, 0.72, a * 0.6 + b * 0.4) * 0.26;
            float f; vec2 q = cube(d, f); vec3 s = vec3(0.0);
            for (int i = 0; i < 3; i++) { float z = i == 0 ? 9.0 : i == 1 ? 19.0 : 37.0; vec2 u = q * z + f * 13.7, id = floor(u), w = u - id - 0.5; float r = hash12(id + float(i) * 41.0), r2 = hash12(id + 17.0 + float(i) * 9.0);
              float l = length(w - (vec2(r2, hash12(id + 29.0)) - 0.5) * 0.6), t = 0.6 + 0.4 * sin(uTime * (1.0 + 2.0 * r) + r2 * 50.0); vec3 k = mix(vec3(1.0, 0.80, 0.50), vec3(0.66, 0.82, 1.0), r2);
              s += k * spark(l, i == 0 ? 0.085 : 0.11, px * z * 1.2) * step(i == 0 ? 0.62 : 0.55, r) * t * (i == 0 ? 6.0 : 3.0 - float(i)); if (i == 0) s += k * 0.10 * smoothstep(0.42, 0.0, l) * step(0.62, r) * t; }
            c += s * uStars * smoothstep(-0.02, 0.14, h) * (1.0 - 0.8 * uWarmth); gl_FragColor = vec4(c, 1.0); }`,
      })),
    );
    m.frustumCulled = false;
    m.renderOrder = 0;
    m.layers.set(0);
    this.domeMesh = m;
    this.group.add(m);
  }
  /** Far below there is nothing but clouds. */
  sea(shapes) {
    const g = new THREE.PlaneGeometry(1, 1, 120, 120).rotateX(-Math.PI / 2),
      P = g.attributes.position;
    // Fine near the middle, wide at the edge
    for (let i = 0; i < P.count; i++) {
      const x = P.getX(i) * 2,
        z = P.getZ(i) * 2;
      P.setXYZ(i, Math.sign(x) * (Math.abs(x) * 9 + Math.abs(x) ** 3.2 * 72), 0, Math.sign(z) * (Math.abs(z) * 9 + Math.abs(z) ** 3.2 * 72));
    }
    const m = new THREE.Mesh(
      g,
      shader({
        uniforms: this.u,
        vertex: `uniform vec3 uO; varying vec3 vW, vN; varying float vL;
          float sea(vec2 p){ float t = uTime; float w = 0.34 * sin(p.x * 0.42 + t * 0.35) * cos(p.y * 0.37 - t * 0.28) + 0.20 * sin(p.x * 0.81 - p.y * 0.66 + t * 0.5);
            float a = textureLod(uNoise, p * 0.021 + t * 0.0012, 0.0).r, b = textureLod(uNoise, p * 0.055 - t * 0.0018, 0.0).r, far = smoothstep(6.0, 26.0, length(p)); a = abs(a * 2.0 - 1.0); b = abs(b * 2.0 - 1.0); return w * (1.0 - 0.6 * far) + (sqrt(a + 0.004) * 2.1 + sqrt(b + 0.004) * 0.8 - 1.5) * mix(0.34, 1.9, far); }
          void main(){ vec3 p = position; vec2 q = p.xz; float e = 0.22 + length(q) * 0.012, h = sea(q); p.y = h; vN = normalize(vec3(h - sea(q + vec2(e, 0.0)), e, h - sea(q + vec2(0.0, e)))); vL = h; vec4 w = modelMatrix * vec4(p, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
        fragment: `varying vec3 vW, vN; varying float vL; ${COTTON} uniform vec3 uO;
          void main(){ vec3 n = normalize(vN), v = normalize(cameraPosition - vW); float s; vec3 c = cotton(vW * 0.7 + uMoon * 0.3, n, v, vL + 0.4, sunShadow(vW, n), s); vec3 l = normalize(uMoon - vW); c = mix(vec3(0.085, 0.080, 0.33), c, 0.35 + 0.65 * smoothstep(-0.8, 1.0, vL)); c *= 0.92 + 0.2 * s;
            float r = length(vW.xz - uO.xz), far = smoothstep(16.0, 70.0, r); c = mix(c, mix(vec3(0.42, 0.17, 0.50), vec3(1.0, 0.55, 0.38), 0.2 + 0.7 * uWarmth), far); gl_FragColor = vec4(c, 1.0); }`,
      }),
    );
    m.frustumCulled = false;
    m.renderOrder = 3;
    this.group.add(m);
    // … and a few heaps that rise from it, to see how fast one goes by them
    const r = rng(5);
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * TAU + r() * 0.5,
        d = 13 + r() * 14,
        k = 2.4 + r() * 3.4,
        h = new THREE.Mesh(shapes[i % 3], this.mat);
      h.position.set(Math.sin(a) * d, r() * 9 - 0.5, Math.cos(a) * d);
      h.scale.set(k * 1.25, k * 0.8, k);
      h.rotation.y = r() * TAU;
      h.renderOrder = 4;
      h.userData = { y: h.position.y, a, d, v: 0.008 + r() * 0.012 };
      (this.heaps ||= []).push(h);
      this.group.add(h);
    }
  }
  /** How high it is here: the uppermost cloud one can stand on from height y, or the sea. */
  heightAt(x, z, y = 99) {
    const o = this.origin;
    let best = o.y + SEA + swell(x - o.x, z - o.z, G.uTime.value);
    for (const c of this.clouds) {
      if (c.shown < 0.5) continue;
      const d = Math.hypot(x - c.pos.x, z - c.pos.z) / (c.R * 0.9);
      if (d > 1) continue;
      const top = c.pos.y + 0.05 - 0.05 * d * d * c.R;
      if (top <= y + 0.3 && top > best) best = top;
    }
    return best;
  }
  /** Which cloud somebody stands on, or null. */
  under(p, near = 0.35) {
    let best = null;
    for (const c of this.clouds) if (c.shown > 0.5 && Math.hypot(p.x - c.pos.x, p.z - c.pos.z) < c.R * 0.92 && Math.abs(p.y - c.pos.y) < near && (!best || c.pos.y > best.pos.y)) best = c;
    return best;
  }
  surfaceAt() {
    return "snow";
  }
  spot() {
    return this.origin;
  }
  enter() {
    Room.prototype.enter.call(this);
    G.uFog.value.w = 0;
    return this;
  }
  leave() {
    Room.prototype.leave.call(this);
  }
  shadowArea(h) {
    Room.prototype.shadowArea.call(this, h);
  }
  clampCamera(p) {
    p.y = Math.max(p.y, this.origin.y + SEA + 0.9 + swell(p.x - this.origin.x, p.z - this.origin.z, G.uTime.value));
  }
  light(dt) {
    const w = (this.u.uWarmth.value = this.warmth),
      m = this.u.uMoon.value.set(this.origin.x, this.origin.y + this.moonY, this.origin.z),
      f = this.focus ?? this.origin,
      d = this.dir ?? (this.dir = new V(0, 1, 0));
    // The moon is the lamp in here, and it stands behind whoever is climbing
    d.set(m.x - f.x, Math.max(1.6, m.y + 1.2 - f.y), m.z - f.z).normalize();
    d.y = Math.max(d.y, 0.5);
    G.uSunDir.value.lerp(d.normalize(), dt ? 1 - Math.exp(-3 * dt) : 1).normalize();
    G.uSunCol.value.setRGB(1.5 + 0.7 * w, 1.18 + 0.35 * w, 0.78 + 0.1 * w);
    G.uSkyCol.value.setRGB(0.36 + 0.3 * w, 0.33 + 0.16 * w, 0.72);
    G.uGroundCol.value.setRGB(0.36 + 0.2 * w, 0.22 + 0.08 * w, 0.52);
    G.uFogCol.value.setRGB(0.2, 0.1, 0.36);
    const p = this.engine.post;
    p.exposure = 1;
    p.u.uBloom.value = 0.7;
    p.u.uVignette.value = 0.5;
  }
  update(dt, t, focus) {
    this.time += dt;
    this.focus = focus;
    const o = this.origin;
    for (const c of this.clouds) {
      c.dip.step(dt, 0);
      c.off.x = damp(c.off.x, c.want.x, 6, dt);
      c.off.y = damp(c.off.y, c.want.y, 6, dt);
      c.pos.set(c.home.x + c.off.x + 0.05 * Math.sin(t * 0.6 + c.i), c.home.y + 0.07 * Math.sin(t * 0.8 + c.i * 1.7) - clamp(c.dip.x, -0.25, 0.5) * 0.5, c.home.z + c.off.y + 0.05 * Math.cos(t * 0.5 + c.i * 2));
      const k = Math.max(0.001, c.shown),
        s = clamp(c.dip.x, -0.3, 0.6);
      c.mesh.visible = c.shown > 0.02;
      c.mesh.scale.set(c.R * k * (1 + 0.16 * s), c.R * k * 0.92 * (1 - 0.42 * s), c.R * k * (1 + 0.16 * s));
      c.mesh.position.set(c.pos.x - o.x, c.pos.y - o.y - 0.3 * c.mesh.scale.y, c.pos.z - o.z);
      // It goes back to its place once nobody needs it
      c.want.multiplyScalar(Math.exp(-0.8 * dt));
    }
    for (const h of this.heaps) {
      const q = h.userData,
        a = q.a + this.time * q.v;
      h.position.set(Math.sin(a) * q.d, q.y + 0.3 * Math.sin(this.time * 0.3 + q.a * 5), Math.cos(a) * q.d);
    }
    this.domeMesh.position.set(focus.x - o.x, 0, focus.z - o.z);
    this.group.updateMatrixWorld(true);
  }
}
