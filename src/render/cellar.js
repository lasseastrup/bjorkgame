// The look of the monster cellar: living rock with light in its veins, a mosaic that wakes up piece
// by piece, dust that is swept away in a glittering wave, sheets that fly off, water, glow-worms.
import * as THREE from "three";
import { G, GLSL_COMMON, GLSL_LIGHT, DEFINES } from "./globals.js";
import { ADD, BLEND } from "./room.js";

const vecs = (n, T) => Array.from({ length: n }, () => new T());
export const SHEETS = 24;
export const cellarUniforms = (mosaic) => ({
  uSee: { value: new THREE.Vector4(0, 0, 0, 0) }, // what the camera must be able to see (world), and how wide around it
  uHome: { value: vecs(7, THREE.Vector4) }, // x, z, how far the wave has come, how bright its edge is
  uHomeCol: { value: vecs(7, THREE.Vector3) },
  uSeg: { value: new Array(7).fill(0) }, // how awake each part of the mosaic is
  uFlash: { value: new Array(7).fill(0) },
  uMosaic: { value: mosaic },
  uHeart: { value: new THREE.Vector4(0, 1, -12, 0) },
  uPulse: { value: new THREE.Vector4(0.3, 0, 0, 0) }, // steady light in the veins, height of the pulse, how far it has run
  uDull: { value: 0.5 }, // dust everywhere else
  uFly: { value: new Array(SHEETS).fill(0) },
  uSheetAt: { value: vecs(SHEETS, THREE.Vector4) },
});

export const HEAD = /* glsl */ `
  uniform vec4 uHome[7]; uniform vec3 uHomeCol[7]; uniform float uSeg[7], uFlash[7]; uniform sampler2D uMosaic; uniform vec4 uHeart, uPulse, uSee; uniform float uDull;
  // How much dust still lies here, and the glittering edge of the wave that takes it away.
  float dustAt(vec3 p, out vec3 ring){
    ring = vec3(0.0); float own = 0.0, du = 0.0, w = (Nr(p.xz * 0.16 + p.y * 0.05) - 0.5) * 1.6;
    for (int i = 0; i < 7; i++) { vec4 h = uHome[i]; float d = distance(p.xz, h.xy) + w + p.y * 0.12, o = smoothstep(5.4, 3.9, d - w), e = d - h.z; du = max(du, o * smoothstep(-0.9, 0.0, e)); own = max(own, o); if (h.w > 0.001) ring += uHomeCol[i] * h.w * (exp(-e * e * 26.0) + 0.45 * exp(-abs(e) * 2.2) * step(e, 0.0)) * smoothstep(7.0, 4.6, d); }
    return max(du, (1.0 - own) * uDull);
  }
  // Courses of stones in rings: distance to the joint, a random number, the middle of the stone.
  vec4 tiles(float r, float a, float T, float L, float seed){
    float i = floor(r / T), rr = (i + 0.5) * T, n = max(3.0, floor(6.28318 * rr / L + 0.5)), o = hash12(vec2(i, seed)) * 0.9, u = (a / 6.28318 + 0.5 + o) * n, j = floor(u), f = fract(u), g = fract(r / T);
    float ac = ((j + 0.5) / n - 0.5 - o) * 6.28318; return vec4(min(min(g, 1.0 - g) * T, min(f, 1.0 - f) * 6.28318 * rr / n), hash12(vec2(i + seed, mod(j, n))), rr * sin(ac), -rr * cos(ac));
  }
`;
/** Doll's house: whatever stands between the lens and the hero is torn away, and whatever touches the lens. */
export const MELT = /* glsl */ `
  if (id == 66 && vP.z > 0.5) { vec3 lens = cameraPosition - vW + vP; if (dot(lens.xz, lens.xz) > 150.0 && tear(vP, smoothstep(0.52, 0.24, dot(n, v))) > 0.0) discard; } // the rock ends softly where the house is open
  { vec3 a = uSee.xyz - cameraPosition, d = vW - cameraPosition; float t = dot(d, a) / dot(a, a), off = length(d - a * t), k = smoothstep(uSee.w, uSee.w * 0.55, off + 0.001) * smoothstep(0.93, 0.82, t) * step(0.0, t) * step(0.1, uSee.w) * smoothstep(-0.35, 0.05, vW.y - uSee.y) * (1.0 - step(4.4, vP.y) * step(length(vP.xz - vec2(0.0, 0.5)), 1.9)); /* the big lamp stays whole */ k = max(k, smoothstep(1.25, 0.65, length(d))); if (tear(vP, k) > 0.0) discard; }
`;
export const DUST = /* glsl */ `
  vec3 ringC; float dust = dustAt(vP, ringC);
  { float g = dot(alb, vec3(0.35, 0.5, 0.15)), up = smoothstep(0.25, 0.9, n.y); alb = mix(alb, mix(vec3(g) * 0.75, vec3(0.185, 0.17, 0.165), 0.30 + 0.40 * up), dust * 0.85); gloss *= 1.0 - 0.85 * dust; emit *= 1.0 - dust; trans *= 1.0 - dust; }
`;
export const SPARKLE = /* glsl */ `
  { float s = texture2D(uNoise, vP.xz * 1.1 + vP.yy * 0.9).b; c += ringC * (0.10 + 0.25 * dot(alb, vec3(0.6)) + 3.2 * smoothstep(0.93, 0.99, s)); }
`;
export const ROCK = /* glsl */ `
  if (id == 66 || id == 65) { // rock of the hill: soft layers, damp hollows, and light in its veins
    float a = triR(vP * 0.11, n), b = triR(vP * 0.31 + 0.2, n), f = tri(vP * 0.95, n), y = vP.y * 1.5 + a * 5.0 + b * 1.2, s = abs(fract(y) - 0.5) * 2.0;
    alb *= 0.62 + 0.55 * b + 0.22 * f; alb *= mix(vec3(0.90, 0.92, 1.10), vec3(1.12, 1.0, 0.88), smoothstep(0.3, 0.7, a)); alb *= 0.90 + 0.16 * smoothstep(0.1, 0.5, s); float fine = smoothstep(0.015, 0.004, 0.5 * (length(dFdx(vP)) + length(dFdy(vP)))); h = a * 0.10 + b * 0.055 + (f - 0.5) * 0.012 * fine - 0.018 * (0.35 + 0.65 * fine) * smoothstep(0.18, 0.0, s); bump = 1.0; gloss = max(gloss, 0.30 * smoothstep(0.62, 0.35, b));
    float dh = distance(vP, uHeart.xyz), v1 = abs(triR(vP * 0.135 + 0.31, n) - 0.5), v2 = abs(triR(vP * 0.34 + 0.13, n) - 0.5), vein = smoothstep(0.020, 0.002, v1) + 0.55 * smoothstep(0.014, 0.002, v2) * smoothstep(0.16, 0.05, v1), run = exp(-pow((dh - uPulse.z) * 0.55, 2.0));
    emit += mix(vec3(1.0, 0.18, 0.06), vec3(1.0, 0.50, 0.16), smoothstep(0.4, 1.4, vein)) * vein * exp(-dh * 0.36 - max(vP.y - 1.8, 0.0) * 0.45) * (uPulse.x * 0.35 + uPulse.y * run) * 1.7;
    float sp = texture2D(uNoise, vP.xy * 1.9 + vP.zz * 1.3).b; emit += vec3(0.55, 0.75, 1.0) * smoothstep(0.985, 1.0, sp) * irr * 6.0; // specks of crystal
  }
`;
export const FLOOR = /* glsl */ `
  if (id == 14) {
    vec2 m = vP.xz - vec2(0.0, 0.5); float r = length(m), a = atan(m.x, -m.y), px = 0.5 * (length(dFdx(m)) + length(dFdy(m)));
    if (r < 4.42) {
      float far = smoothstep(0.012, 0.030, px); vec4 t = tiles(r, a, 0.082, 0.088, 1.0); vec3 pic = pow(mix(textureLod(uMosaic, t.zw / 8.6 + 0.5, 1.6).rgb, texture2D(uMosaic, m / 8.6 + 0.5).rgb, far * 0.75), vec3(2.2)); pic *= 1.12 - 0.12 * pic;
      int k = int(clamp(floor(a / 6.28318 * 7.0 + 3.5), 0.0, 6.0)); float all = 0.0; for (int i = 0; i < 7; i++) all += uSeg[i] / 7.0; float on = r < 1.12 ? smoothstep(0.0, 0.5, all) * 0.4 + 0.6 * all : uSeg[k], fl = r < 1.12 ? 0.0 : uFlash[k];
      float grout = mix(smoothstep(0.0055 + px * 0.6, 0.0055 - px * 0.6, t.x), 0.16, far), g = dot(pic, vec3(0.3, 0.5, 0.2)), wave = exp(-pow((r - 0.9 - 3.6 * fl) * 3.0, 2.0)) * step(0.001, fl) * (1.0 - fl), jit = mix(t.y, 0.5, far * 0.6);
      alb = mix(mix(vec3(g), pic, 0.22) * 0.55 + 0.02, pic, on) * (0.86 + 0.28 * jit); emit += pic * (on * (0.20 + 0.10 * sin(uTime * 0.9 + t.y * 6.0)) + 2.2 * wave) + pic * on * step(0.95, t.y) * (1.0 - far) * 0.6;
      alb = mix(alb, vec3(0.055, 0.045, 0.05), grout); emit *= 1.0 - grout; h = smoothstep(0.0, 0.02, t.x) * 0.006 + t.y * 0.004; bump = 1.0 - far; gloss = 0.62 * (0.4 + 0.6 * on) * (1.0 - grout);
      if (r > 4.30) { float rim = smoothstep(4.30, 4.32, r); alb = mix(alb, vec3(0.50, 0.33, 0.12), rim); emit *= 1.0 - rim; gloss = 0.7; }
    } else {
      vec2 w = vec2(Nr(vP.xz * 0.21), Nr(vP.zx * 0.21 + 0.4)) - 0.5; float r2 = r + w.x * 0.34, a2 = a + w.y * 0.9 / r; vec4 t = tiles(r2, a2, 0.74, 1.02, 7.0); float f = Na(vP.xz * 0.9), k = smoothstep(11.6, 10.6, r + w.x * 4.0 + 1.6 * step(0.70, t.y) * smoothstep(8.0, 10.5, r)) * step(-0.05, vP.y), e = smoothstep(0.034 + f * 0.022, 0.008, t.x);
      vec3 slab = alb * (0.80 + 0.46 * t.y) * mix(vec3(0.90, 0.95, 1.16), vec3(1.14, 1.0, 0.88), fract(t.y * 7.0)) * (0.86 + 0.28 * smoothstep(0.0, 0.16, t.x)); alb = mix(alb, mix(slab, mix(vec3(0.060, 0.052, 0.055), vec3(0.075, 0.12, 0.030), smoothstep(0.35, 0.55, Nr(vP.xz * 0.5))), e), k);
      h = mix(h, smoothstep(0.0, 0.075, t.x) * 0.022 + t.y * 0.01 + f * 0.007, k); gloss = max(gloss, k * (1.0 - e) * 0.34 * smoothstep(0.62, 0.42, Nr(vP.xz * 0.3)));
    }
  }
`;
/** The swell of the water, and a normal from a slope that is known exactly: what mirrors must not be blocky. */
export const SWELL = /* glsl */ `
  float swell(vec2 q, int w, float t){
    vec2 f = w == 0 ? vec2(q.x - t * 0.62, q.y) : q + 0.10 * vec2(sin(t * 0.31), cos(t * 0.27)); float h = (Nr(f * vec2(0.22, 0.42) + 0.02 * t) + Nr(f.yx * vec2(0.31, 0.19) - 0.017 * t + 0.4)) * 0.05;
    if (w == 1) { float d = length(q - vec2(-0.35, -1.0)); h += 0.012 * sin(d * 22.0 - t * 7.0) * exp(-d * 1.6); }
    return h;
  }
  vec3 slope(vec3 n, vec2 q, vec2 g, float k){
    vec3 px = dFdx(vP), py = dFdy(vP), r1 = cross(py, n), r2 = cross(n, px); float det = dot(px, r1); vec2 qx = dFdx(q), qy = dFdy(q);
    return normalize(abs(det) * n - k * sign(det) * (g.x * (qx.x * r1 + qy.x * r2) + g.y * (qx.y * r1 + qy.y * r2)));
  }
`;
/** Everything wet: par 0 stream (u along, v across), 1 pool, 2 waterfall. */
export const WATER = /* glsl */ `
  float pool = 0.0;
  { int w = int(par * 255.0 + 0.5); float t = uTime; vec3 deep = vec3(0.012, 0.10, 0.13), light = uGlows[9] * 0.10 + uGlows[11] * 0.05; gloss = 0.94; trans = 0.0;
    if (w == 2) {
      float a = Na(vec2(q.y * 0.9, q.x * 0.10 - t * 0.33)) * 0.62 + Na(vec2(q.y * 2.3 + 0.3, q.x * 0.21 - t * 0.62)) * 0.48; float rim = smoothstep(0.0, 0.25, vCol.a); if (a < 0.50 + 0.10 * sin(q.y * 9.0)) discard;
      alb = mix(vec3(0.10, 0.34, 0.42), vec3(0.80, 0.94, 1.0), smoothstep(0.52, 0.80, a)); emit += (light * 1.6 + irr * 0.25) * smoothstep(0.50, 0.85, a); gloss = 0.7; h = a; bump = 0.05;
    } else {
      vec2 f = w == 0 ? vec2(q.x - t * 0.62, q.y) : q + 0.10 * vec2(sin(t * 0.31), cos(t * 0.27)); float n1 = Nr(f * vec2(0.22, 0.42) + 0.02 * t), n2 = Nr(f.yx * vec2(0.31, 0.19) - 0.017 * t + 0.4), n3 = Na(f * vec2(0.6, 1.1) + n1), c0 = pow(1.0 - abs(n1 - n2) * 2.0, 9.0);
      if (w == 0 && (dot(vP.xz, vP.xz) > 189.0 || q.x < 0.24 * n3)) discard; // grows out of the pool and ends in the rock
      float bank = w == 0 ? max(smoothstep(0.30, 0.50, abs(q.y) + 0.10 * (n3 - 0.5)), 1.1 * exp(-pow((q.x - 1.02) / 0.30, 2.0))) : smoothstep(1.62, 1.84, length(q) + 0.12 * (n3 - 0.5)); float px = 0.5 * (length(dFdx(vP)) + length(dFdy(vP))), e = max(0.03, 2.0 * px), s0 = swell(q, w, t); n = slope(n, q, vec2(swell(q + vec2(e, 0.0), w, t) - s0, swell(q + vec2(0.0, e), w, t) - s0) / e, 0.55); h = n3 * 0.008; bump = 0.55 * smoothstep(0.007, 0.002, px);
      if (w == 1) { float d = length(q - vec2(-0.35, -1.0)); bank = max(bank, smoothstep(0.62, 0.30, d + 0.25 * (n3 - 0.5))); }
      alb = mix(deep, deep * 1.8 + vec3(0.0, 0.03, 0.02), n2); emit += light * (0.35 + 2.2 * c0) + irr * c0 * 0.35; alb = mix(alb, vec3(0.72, 0.86, 0.90), bank * smoothstep(0.42, 0.62, n3) * 0.75); pool = 1.0;
    }
  }
`;
/** The wall with the warm heart behind it. */
export const HEART = /* glsl */ `
  { float bt = uPulse.y * (exp(-pow((uPulse.z / 12.0 - 0.10) / 0.045, 2.0)) + 0.7 * exp(-pow((uPulse.z / 12.0 - 0.27) / 0.06, 2.0))), sz = 0.86 + 0.07 * bt; vec2 q = (vP.xy - vec2(0.0, 0.98)) / sz; float w = Nr(vP.xy * 0.20 + 0.3), f = Na(vP.xy * 0.8 - uTime * 0.01); q += (w - 0.5) * 0.12;
    float x = abs(q.x), y = q.y * 1.12 + 0.10 - 0.42 * sqrt(x + 0.02) , d = length(vec2(q.x * 0.92, y)) - 0.62; // the shape of a heart, as soft as a lamp behind skin
    float v1 = abs(Nr(vP.xy * 0.16 + 0.1) - 0.5), v2 = abs(Nr(vP.xy * 0.45 + 0.6) - 0.5), dark = max(smoothstep(0.026, 0.004, v1), 0.6 * smoothstep(0.026, 0.004, v2)); float core = smoothstep(0.16, -0.34, d), glow = exp(-max(d, 0.0) * 1.9), p = uPulse.x + 0.45 * bt;
    alb *= 0.30; emit += (mix(vec3(0.55, 0.03, 0.03), vec3(1.0, 0.22, 0.05), glow) * glow * 0.55 + mix(vec3(1.0, 0.25, 0.06), vec3(1.0, 0.74, 0.34), core) * core * 1.5) * (1.0 - 0.6 * dark) * (0.72 + 0.5 * f) * (0.35 + 1.5 * p); gloss = 0.5; h = -dark * 0.03 + w * 0.05; bump = 1.0; }
`;
/** Sheets on their way out: billow, rise, whirl, gone. */
export const FLY = /* glsl */ `
  uniform float uFly[${SHEETS}]; uniform vec4 uSheetAt[${SHEETS}]; varying vec2 vFly; // how far on its way, how near the hem
  #ifdef DEPTH_ONLY
    uniform vec3 uSunDir;
  #endif
  void move(inout vec3 p, inout vec3 n){
    int i = int(aMat.z + 0.5); float k = uFly[i], rim = aMat.y / 255.0, t = uTime; vec4 c = uSheetAt[i]; vec3 l = p - c.xyz; vFly = vec2(k, rim);
    if (k > 0.995) { p = c.xyz; return; }
    l.y += (1.0 - rim) * 0.012 * sin(t * 1.3 + float(i) * 1.7) * c.w; // something is breathing under there
    float up = max(0.0, k * 1.35 - rim * 0.35), a = up * up; vec2 o = normalize(l.xz + 1e-4);
    float puff = smoothstep(0.0, 0.22, k) * smoothstep(0.62, 0.22, k); l.xz *= 1.0 + 0.22 * puff * rim; l.y += puff * 0.55 * (1.0 - rim * rim);
    float s = mix(1.0, 0.10, smoothstep(0.08, 0.95, up)), w = a * 5.2, cs = cos(w), sn = sin(w); l.xz = mat2(cs, sn, -sn, cs) * l.xz * s; l.y = l.y * mix(1.0, 0.75, a) + a * 6.4;
    float fl = smoothstep(0.02, 0.35, k); l.xz += o * fl * 0.10 * sin(rim * 15.0 - t * 11.0 + l.y); l.y += fl * 0.13 * sin(rim * 11.0 - t * 9.0 + atan(l.x, l.z) * 3.0); l.xz += -normalize(c.xz) * a * 2.6; n = normalize(n + 0.6 * fl * vec3(cos(rim * 15.0 - t * 11.0) * o.x, 0.2, cos(rim * 15.0 - t * 11.0) * o.y)); p = c.xyz + l;
    #ifdef DEPTH_ONLY
      p -= uSunDir * 0.7 * smoothstep(0.0, 0.08, k); // the shadow falls in the same place, but no longer on the folds of the cloth itself
    #endif
  }
`;
/** Old linen. */
export const LINEN = /* glsl */ `
  { n = normalize(vN); float f = Na(q * 2.6), g = Nr(q * 0.35), w = Nr(vec2(q.x * 0.10, q.y * 0.62)) + 0.55 * Nr(vec2(q.x * 0.17 + 0.3, q.y * 1.35)); alb *= 1.12 + 0.14 * f + 0.22 * (g - 0.4); alb *= mix(vec3(1.0), vec3(0.88, 0.85, 0.86), smoothstep(0.45, 0.7, Nr(vP.xz * 0.23 + vP.y * 0.1))) * (0.80 + 0.28 * smoothstep(0.55, 1.0, w)); gloss = 0.0; trans = 0.45; fuzz = 0.7; h = w * 0.055 + f * 0.0015; bump = 1.0 - smoothstep(0.0, 0.25, vFly.x); if (vFly.x > 0.72 && vFly.y + 0.3 * (g - 0.5) > (1.0 - vFly.x) / 0.28 * 1.3 - 0.15) discard; } // it frays away from the hem inwards
`;

// --- In the air ---------------------------------------------------------------------------------
const quad = (n, fill, size = 4) => {
  const p = new THREE.PlaneGeometry(1, 1),
    g = new THREE.InstancedBufferGeometry(),
    a = new Float32Array(n * size);
  g.index = p.index;
  g.setAttribute("position", p.attributes.position);
  for (let i = 0; i < n; i++) a.set(fill(i), i * size);
  g.setAttribute("aK", new THREE.InstancedBufferAttribute(a, size));
  g.instanceCount = n;
  return g;
};
const seeds = (i) => [(i * 0.7548776662) % 1, (i * 0.5698402909) % 1, (i * 0.8191725134) % 1, (i * 0.6180339887) % 1];
const air = (g, uniforms, vs, fs, order, blend = ADD) => {
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms, defines: { ...DEFINES }, vertexShader: GLSL_COMMON + "uniform vec3 uOrigin, uSunDir;\n" + vs, fragmentShader: GLSL_COMMON + GLSL_LIGHT + fs, ...blend }));
  m.frustumCulled = false;
  m.renderOrder = order;
  m.matrixAutoUpdate = false;
  return m;
};
const HIDE = "gl_Position = vec4(0.0, 0.0, 9.0, 1.0);";

/** Glow-worms: silk threads with drops of cold light. list: [x, y, z, length] */
export const makeThreads = (u, list) =>
  air(
    quad(list.length, (i) => list[i]),
    { ...u, uWorm: { value: 1 } },
    /* glsl */ `
    attribute vec4 aK; uniform vec3 uGlows[32]; varying vec2 vQ; varying vec3 vC; varying float vL, vS;
    void main(){
      float t = 0.5 - position.y, l = aK.w, s = fract(aK.x * 7.3 + aK.z * 3.1); vec3 p = aK.xyz + uOrigin; p.y -= t * l; p.x += sin(uTime * 0.6 + s * 40.0 + t * 2.0) * 0.035 * t; p.z += cos(uTime * 0.47 + s * 60.0 + t * 2.0) * 0.035 * t;
      vec4 c = viewMatrix * vec4(p, 1.0); float w = max(0.030, 0.0022 * -c.z); c.x += position.x * w * 2.0; vQ = vec2(position.x * 2.0, t * l / 0.17); vL = l / 0.17; vS = s; vC = uGlows[11] * (0.55 + 0.9 * s); gl_Position = projectionMatrix * c; if (max(vC.g, vC.b) < 0.003) ${HIDE}
    }`,
    /* glsl */ `varying vec2 vQ; varying vec3 vC; varying float vL, vS;
    void main(){ float i = floor(vQ.y), r = hash12(vec2(i, vS * 90.0)); vec2 d = vec2(vQ.x, (fract(vQ.y) - 0.5) * (0.17 / 0.030) ); float last = step(vL - 1.0, i), b = smoothstep(1.0, 0.0, length(d) / (0.55 + 0.45 * last)); b *= b * (0.55 + 0.45 * sin(uTime * (0.5 + r) + r * 50.0)) * step(0.25, r + last); gl_FragColor = vec4(vC * (b * (1.0 + 1.6 * last) + 0.035 * smoothstep(0.35, 0.0, abs(vQ.x))), 0.0); }`,
    67,
  );

/** Fireflies between the ribs; uFlies 0..1 says how many are awake. */
export const makeFlies = (u, own, n = 90) =>
  air(
    quad(n, seeds),
    { ...u, ...own },
    /* glsl */ `
    attribute vec4 aK; uniform vec4 uFlies; varying vec2 vQ; varying vec3 vC;
    void main(){
      float a = (aK.x - 0.5) * 5.2, r = mix(4.6, 11.2, sqrt(aK.y)), t = uTime * (0.10 + 0.08 * aK.w); a += 0.22 * sin(t * 1.7 + aK.z * 40.0) + 0.08 * sin(t * 4.1 + aK.x * 70.0); r += 0.9 * sin(t * 1.3 + aK.w * 50.0); float y = 0.5 + 2.9 * aK.z * aK.z + 0.35 * sin(t * 3.1 + aK.y * 60.0) + 0.12 * sin(t * 7.7 + aK.w * 90.0);
      vec3 p = vec3(sin(a) * r, y, -cos(a) * r) + uOrigin; float on = step(aK.w, uFlies.x) * pow(max(0.0, sin(uTime * (0.6 + 0.7 * aK.y) + aK.x * 80.0)), 1.6); vC = mix(vec3(0.85, 1.0, 0.25), vec3(1.0, 0.75, 0.25), aK.y) * on;
      vec4 c = viewMatrix * vec4(p, 1.0); float s = 0.085 + 0.004 * -c.z; c.xy += position.xy * s; vQ = position.xy * 2.0; gl_Position = projectionMatrix * c; if (on < 0.004) ${HIDE}
    }`,
    /* glsl */ `varying vec2 vQ; varying vec3 vC; void main(){ float d = length(vQ); if (d > 1.0) discard; float k = 1.0 - d; gl_FragColor = vec4(vC * (k * k * 0.45 + smoothstep(0.22, 0.10, d) * 1.6), 0.0); }`,
    68,
  );

/** Snow that falls gently inside one home. uSnowAt: x, y, z, half width; uSnowK: height, how much. */
export const makeSnow = (u, own, n = 150) =>
  air(
    quad(n, seeds),
    { ...u, ...own },
    /* glsl */ `
    attribute vec4 aK; uniform vec4 uSnowAt; uniform vec2 uSnowK; varying vec2 vQ; varying float vA;
    void main(){
      float t = fract(aK.y + uTime * (0.035 + 0.03 * aK.w)), w = uSnowAt.w; vec2 o = (aK.xz * 2.0 - 1.0) * w; float far = length(o) / w; vec3 p = uSnowAt.xyz + vec3(o.x + 0.22 * sin(uTime * 0.7 + aK.w * 60.0), (1.0 - t) * uSnowK.x, o.y + 0.22 * cos(uTime * 0.6 + aK.x * 60.0)) + uOrigin;
      vA = smoothstep(0.0, 0.08, t) * smoothstep(1.0, 0.95, t) * smoothstep(1.05, 0.9, far) * step(aK.w, uSnowK.y); vec4 c = viewMatrix * vec4(p, 1.0); c.xy += position.xy * (0.030 + 0.030 * aK.z); vQ = position.xy * 2.0; gl_Position = projectionMatrix * c; if (vA < 0.01) ${HIDE}
    }`,
    /* glsl */ `varying vec2 vQ; varying float vA; void main(){ float d = length(vQ); if (d > 1.0) discard; gl_FragColor = vec4(vec3(0.92, 0.97, 1.05), smoothstep(1.0, 0.35, d) * vA * 0.92); }`,
    69,
    BLEND,
  );

/** What happens around a home while it wakes: old dust puffs away, sparks of its colour fly up. uWake: x, z, moment 0..1, on. */
export const makeWake = (u, own, n = 130) =>
  air(
    quad(n, seeds),
    { ...u, ...own },
    /* glsl */ `
    attribute vec4 aK; uniform vec4 uWakeAt; uniform vec3 uWakeCol; varying vec2 vQ; varying vec4 vC;
    void main(){
      bool old = aK.w < 0.34; float a = aK.x * 6.2831, t = (uWakeAt.z - (old ? 0.02 + 0.16 * aK.y : 0.22 + 0.42 * aK.y)) / (old ? 0.42 : 0.36); vec3 p = vec3(uWakeAt.x, uWakeAt.w - 0.7, uWakeAt.y);
      float r = old ? 0.6 + 1.5 * aK.z + t * 0.9 : 0.5 + 1.9 * aK.z; p += vec3(cos(a) * r, old ? 0.4 + 1.6 * aK.z + t * 0.9 : aK.y * 1.4 + t * (1.4 + 2.2 * aK.z), sin(a) * r); if (!old) p.xz += 0.25 * vec2(sin(t * 7.0 + aK.x * 40.0), cos(t * 6.0 + aK.z * 40.0));
      float k = smoothstep(0.0, 0.18, t) * smoothstep(1.0, 0.45, t); vC = old ? vec4(vec3(0.42, 0.38, 0.34), 0.20 * k) : vec4(mix(uWakeCol, vec3(1.0, 0.9, 0.6), aK.z * 0.6) * 2.2, k * (0.6 + 0.4 * sin(uTime * 14.0 + aK.x * 90.0))); vec4 c = viewMatrix * vec4(p + uOrigin, 1.0); c.xy += position.xy * (old ? 0.9 + 1.3 * t : 0.10 + 0.08 * aK.z); vQ = position.xy * 2.0; gl_Position = projectionMatrix * c; if (uWakeAt.w < 0.5 || k < 0.004) ${HIDE}
    }`,
    /* glsl */ `varying vec2 vQ; varying vec4 vC; void main(){ float d = length(vQ); if (d > 1.0) discard; float s = vC.a < 0.25 && max(vC.r, vC.b) < 0.5 ? (1.0 - d) * (0.4 + 0.8 * texture2D(uNoise, vQ * 0.2 + vC.a).r) : pow(1.0 - d, 2.0) + smoothstep(0.10, 0.0, abs(vQ.x)) * smoothstep(1.0, 0.0, abs(vQ.y)) * 0.6 + smoothstep(0.10, 0.0, abs(vQ.y)) * smoothstep(1.0, 0.0, abs(vQ.x)) * 0.6; gl_FragColor = vec4(vC.rgb, sat(s * vC.a)); }`,
    70,
    BLEND,
  );

/** Dust and grit from the ceiling. uShake: x, z of the middle, seconds since the last shake, strength. */
export const makeFall = (u, own, n = 120) =>
  air(
    quad(n, seeds),
    { ...u, ...own },
    /* glsl */ `
    attribute vec4 aK; uniform vec4 uShake; varying vec2 vQ; varying vec4 vC;
    void main(){
      bool grit = aK.w > 0.45; float t = uShake.z - aK.y * 1.3, r = 7.5 * sqrt(aK.z), a = aK.x * 6.2831, h = 7.4 - 0.02 * r * r; float y = grit ? h - 4.4 * t * t : h - 0.9 * t - 0.35 * t * t; vec3 p = vec3(uShake.x + cos(a) * r, max(y, 0.03), uShake.y + sin(a) * r) + uOrigin;
      float k = grit ? step(0.0, t) * smoothstep(2.6, 2.0, t) : smoothstep(0.0, 0.3, t) * smoothstep(3.4, 1.2, t); vC = vec4(grit ? vec3(0.20, 0.15, 0.12) : vec3(0.46, 0.40, 0.34), k * (grit ? 1.0 : 0.19) * uShake.w); vec4 c = viewMatrix * vec4(p, 1.0); c.xy += position.xy * (grit ? 0.04 + 0.08 * aK.y : 0.7 + t * 1.2); vQ = position.xy * 2.0; gl_Position = projectionMatrix * c; if (k * uShake.w < 0.004 || t < 0.0) ${HIDE}
    }`,
    /* glsl */ `varying vec2 vQ; varying vec4 vC; void main(){ float d = length(vQ); if (d > 1.0) discard; gl_FragColor = vec4(vC.rgb, vC.a * (vC.a > 0.3 ? 1.0 : (1.0 - d) * (0.35 + 0.9 * texture2D(uNoise, vQ * 0.17 + vC.b).r))); }`,
    70,
    BLEND,
  );

/** The night that always hangs in the round window over the balcony: "stars, even by day". */
export function makeNight(u, at, r) {
  const m = new THREE.Mesh(
    new THREE.PlaneGeometry(r * 3.4, r * 3.4),
    new THREE.ShaderMaterial({
      uniforms: { ...u, uSkyAt: { value: new THREE.Vector3(at[0], at[1], r) } },
      defines: { ...DEFINES },
      vertexShader: GLSL_COMMON + `varying vec3 vW; void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
      fragmentShader:
        GLSL_COMMON +
        GLSL_LIGHT +
        /* glsl */ `uniform vec3 uOrigin, uSkyAt; varying vec3 vW;
      float star(vec2 p, float n, float s){ vec2 q = p * n, f = fract(q) - 0.5; float r = hash12(floor(q) + s); vec2 o = (vec2(r, fract(r * 17.0)) - 0.5) * 0.7; float d = length(f - o), px = max(length(dFdx(q)), length(dFdy(q))); return step(0.62, r) * spark(d, 0.10 * r, px) * (0.6 + 0.4 * sin(uTime * (0.6 + r * 1.8) + r * 90.0)); }
      void main(){
        vec3 d = normalize(vW - cameraPosition); vec2 p = d.xy / -d.z; p.y -= 0.12; float m = texture2D(uNoise, vec2(p.x * 0.5 + p.y * 0.35, p.y * 0.8 - p.x * 0.2)).r, band = exp(-pow((p.y - p.x * 0.55 - 0.06) * 5.5, 2.0));
        vec3 c = mix(vec3(0.030, 0.035, 0.13), vec3(0.10, 0.06, 0.24), smoothstep(-0.2, 0.3, p.y + p.x * 0.3)); c += vec3(0.32, 0.22, 0.55) * band * smoothstep(0.35, 0.8, m); c += vec3(0.05, 0.16, 0.24) * smoothstep(0.55, 0.85, texture2D(uNoise, p * 0.7 + 0.3).r);
        c += vec3(1.0, 0.97, 0.88) * (star(p, 26.0, 1.0) * 1.3 + star(p + 0.37, 46.0, 5.0) * 0.8 + star(p + 0.11, 80.0, 9.0) * 0.5 * (0.4 + band));
        vec2 q = ((vW - uOrigin).xy - uSkyAt.xy) / uSkyAt.z - vec2(0.40, 0.36); float l = length(q), disc = smoothstep(0.305, 0.290, l), cr = disc * smoothstep(0.235, 0.265, length(q - vec2(0.115, 0.075))), f = 0.85 + 0.3 * texture2D(uNoise, q * 0.8).r; c = mix(c, vec3(0.09, 0.09, 0.22), disc * 0.8); c += vec3(1.0, 0.93, 0.74) * (cr * 1.7 * f + 0.20 * exp(-l * 3.0));
        gl_FragColor = vec4(c, 1.0);
      }`,
    }),
  );
  m.position.set(...at);
  m.renderOrder = 20;
  return m;
}

/** The light that falls through the hatch: a soft column seen from any side, a pool on the floor, and the dust that dances in it. */
export function makeShaft(u, own, [x, z], top, n = 36) {
  const p = new THREE.PlaneGeometry(1, 1),
    g = new THREE.InstancedBufferGeometry(),
    k = new Float32Array((n + 2) * 4); // the first is the column, the second the pool
  g.index = p.index;
  g.setAttribute("position", p.attributes.position);
  k[7] = 1;
  for (let i = 2; i < n + 2; i++) k.set([(i * 0.618) % 1, (i * 0.755) % 1, (i * 0.57) % 1, 2], i * 4);
  g.setAttribute("aK", new THREE.InstancedBufferAttribute(k, 4));
  g.instanceCount = n + 2;
  const m = new THREE.Mesh(
    g,
    new THREE.ShaderMaterial({
      uniforms: { ...u, ...own, uShaft: { value: new THREE.Vector3(x, z, top) } },
      defines: { ...DEFINES },
      vertexShader:
        GLSL_COMMON +
        /* glsl */ `uniform vec3 uOrigin, uShaft; uniform float uOpen; attribute vec4 aK; varying vec2 vQ; varying vec3 vK; varying float vA;
      void main(){
        vec3 o = uOrigin + vec3(uShaft.x, 0.0, uShaft.y), f = cameraPosition - o, r = normalize(vec3(f.z, 0.0, -f.x)), p; vQ = position.xy * 2.0;
        vA = (1.0 - uOpen) * smoothstep(1.2, 3.6, length(f.xz)); // not when the lens stands in it, nor when the roof is off
        if (aK.w < 0.5) { float y = position.y + 0.5; vK = vec3(y, 0.0, 0.0); p = o + r * position.x * mix(2.2, 1.0, y); p.y += y * uShaft.z; }
        else if (aK.w < 1.5) { vK = vec3(0.0, 1.0, 0.0); p = o + vec3(position.x, 0.0, -position.y) * 3.4; p.y += 0.05; }
        else {
          float t = fract(aK.y - uTime * (0.005 + 0.008 * aK.z)), a = aK.x * 6.2831 + uTime * 0.13 * (aK.z - 0.5), q = 0.66 * sqrt(aK.z);
          vK = vec3(t, 2.0, (0.35 + 0.65 * sin(uTime * (0.7 + aK.x) + aK.y * 40.0)) * smoothstep(0.0, 0.1, t) * smoothstep(1.0, 0.8, t));
          vec4 c = viewMatrix * vec4(o + vec3(cos(a) * q, t * 4.4, sin(a) * q), 1.0); c.xy += position.xy * (0.022 + 0.026 * aK.x); gl_Position = projectionMatrix * c; return;
        }
        gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
      }`,
      fragmentShader:
        GLSL_COMMON +
        GLSL_LIGHT +
        /* glsl */ `varying vec2 vQ; varying vec3 vK; varying float vA;
      void main(){
        vec3 c = vec3(1.0, 0.66, 0.27) * vA; float d = 1.0 - min(1.0, length(vQ));
        if (vK.y > 1.5) c *= d * d * max(0.0, vK.z) * 1.7;
        else if (vK.y > 0.5) c *= d * d * 0.6;
        else {
          float s = 1.0 - vQ.x * vQ.x, n = texture2D(uNoise, vec2(vQ.x * 0.35 + uTime * 0.004, vK.x * 0.10 - uTime * 0.003)).r;
          c *= s * s * (0.35 + 0.9 * smoothstep(0.25, 0.8, n)) * smoothstep(0.0, 0.1, vK.x) * smoothstep(1.0, 0.94, vK.x) * mix(0.17, 0.48, vK.x);
        }
        gl_FragColor = vec4(c, 0.0);
      }`,
      ...ADD,
    }),
  );
  m.frustumCulled = false;
  m.matrixAutoUpdate = false;
  m.renderOrder = 66;
  return m;
}

/** The sky over the hill, for the moment when the roof opens. Until then only darkness lies out there. */
export function makeDome(u, own) {
  const m = new THREE.Mesh(
    new THREE.SphereGeometry(60, 24, 14),
    new THREE.ShaderMaterial({
      uniforms: { ...u, ...own },
      defines: { ...DEFINES },
      vertexShader: GLSL_COMMON + `varying vec3 vD; void main(){ vD = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader:
        GLSL_COMMON +
        GLSL_LIGHT +
        /* glsl */ `uniform float uOpen; varying vec3 vD;
      float star(vec2 p, float n, float s){ vec2 q = p * n, f = fract(q) - 0.5; float r = hash12(floor(q) + s); vec2 o = (vec2(r, fract(r * 17.0)) - 0.5) * 0.7; return step(0.66, r) * spark(length(f - o), 0.09 * r, max(length(dFdx(q)), length(dFdy(q)))) * (0.6 + 0.4 * sin(uTime * (0.6 + r * 1.8) + r * 90.0)); }
      void main(){
        vec3 d = normalize(vD); float up = smoothstep(0.0, 0.35, d.y); vec2 p = d.xz / (0.35 + abs(d.y)); vec3 dark = mix(vec3(0.006, 0.007, 0.016), vec3(0.010, 0.007, 0.014), smoothstep(0.15, -0.55, d.y));
        float n = texture2D(uNoise, p * 0.35 + 0.1).r, band = exp(-pow((p.y - p.x * 0.6 + 0.2 * (n - 0.5)) * 2.2, 2.0)); vec3 sky = mix(vec3(0.05, 0.06, 0.17), vec3(0.018, 0.020, 0.085), smoothstep(0.1, 0.9, d.y)); sky += vec3(0.22, 0.17, 0.42) * band * smoothstep(0.3, 0.75, n) + vec3(1.0, 0.96, 0.88) * (star(p, 14.0, 1.0) * 1.3 + star(p + 0.4, 27.0, 5.0) * 0.8 + star(p + 0.2, 46.0, 9.0) * (0.25 + 0.6 * band));
        vec3 c = mix(dark, sky, up * smoothstep(0.0, 0.25, uOpen)); gl_FragColor = vec4(max(c, 0.0), 1.0);
      }`,
      side: THREE.BackSide,
    }),
  );
  m.frustumCulled = false;
  m.renderOrder = 48;
  return m;
}
