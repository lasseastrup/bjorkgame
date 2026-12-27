// Small birds you can walk up to: one draw call for all of them. Where they are and what they do is decided
// in game/birds.js; here is what they look like, and how a wing opens.
//
//   kinds: 0 gråspurv 1 solsort 2 musvit 3 bogfinke 4 rødhals 5 sanglærke 6 nattergal 7 dompap 8 sandløber
//          9 snespurv 10 svale
import * as THREE from "three";
import { G, GLSL_COMMON, GLSL_LIGHT, DEFINES } from "./globals.js";
import { FLUTTERS } from "./flora.js";
import { TAU } from "../core/math.js";

const BODY = 0.44; // the middle of the body above its feet; a bird of size 1 is about one unit tall

/** Corners: position (sitting, wings folded), normal, part = [side, which, along, across]. */
function model() {
  const p = [],
    n = [],
    k = [],
    ix = [];
  const vert = (a, b, c) => {
    const l = Math.hypot(...b) || 1;
    p.push(...a);
    n.push(b[0] / l, b[1] / l, b[2] / l);
    k.push(...c);
    return p.length / 3 - 1;
  };
  /** A round thing along z: rings of [z, half width, half height, y]. */
  const lathe = (rings, seg, x0, y0, z0, part) => {
    const at = rings.map(([z, rx, ry, y = 0], r) => {
      const a = rings[Math.max(0, r - 1)],
        b = rings[Math.min(rings.length - 1, r + 1)],
        slope = (b[1] - a[1]) / (b[0] - a[0] || 1e-3);
      return Array.from({ length: seg }, (_, s) => {
        const c = Math.cos((s / seg) * TAU),
          d = Math.sin((s / seg) * TAU);
        return vert([x0 + c * rx, y0 + y + d * ry, z0 + z], [c * ry, d * rx, -slope * Math.max(rx, ry)], part);
      });
    });
    for (let r = 0; r < at.length - 1; r++)
      for (let s = 0; s < seg; s++) {
        const q = (s + 1) % seg;
        ix.push(at[r][s], at[r + 1][q], at[r][q], at[r][s], at[r + 1][s], at[r + 1][q]);
      }
  };
  // Body, head, beak
  const egg = [[-0.47, 0.02, 0.02, 0.05], [-0.39, 0.1, 0.085, 0.035], [-0.25, 0.195, 0.175, 0.01], [-0.06, 0.268, 0.255], [0.13, 0.275, 0.27], [0.29, 0.215, 0.22, 0.03], [0.39, 0.12, 0.13, 0.06], [0.43, 0.01, 0.01, 0.08]];
  lathe(egg, 16, 0, BODY, 0, [0, 0, 0, 0]);
  const ball = Array.from({ length: 10 }, (_, i) => {
    const a = (i / 9) * Math.PI;
    return [-Math.cos(a) * 0.225, Math.max(0.004, Math.sin(a) * 0.225), Math.max(0.004, Math.sin(a) * 0.215)];
  });
  lathe(ball, 16, 0, BODY + 0.3, 0.24, [0, 3, 0, 0]);
  for (const s of [1, -1]) lathe([[0.17, 0.052, 0.036], [0.24, 0.036, 0.026], [0.35, 0.003, 0.003]], 6, 0, BODY + 0.285 + s * 0.016, 0.24, [s, 4, 0, 0]);
  // Wings. Sitting they lie along the side; the shader opens them from how far out (z) and across (w) a corner is.
  const span = [0, 0.16, 0.34, 0.54, 0.74, 0.92, 1.04],
    fore = [0.13, 0.17, 0.17, 0.13, 0.05, -0.06, -0.17],
    aft = [-0.2, -0.23, -0.22, -0.21, -0.2, -0.2, -0.2];
  for (const g of [1, -1]) {
    const rows = span.map((s, i) =>
      [0, 0.5, 1].map((c) => {
        const z = 0.2 - s * 0.7, // folded: the span points backwards along the flank
          y = 0.1 - c * (0.27 - 0.17 * s) + 0.02 * s,
          t = Math.max(0, Math.min(1, (z + 0.47) / 0.9)),
          wide = 0.285 * Math.sin(Math.PI * Math.min(1, t * 1.02)) ** 0.62,
          x = Math.max(0.012, wide * Math.sqrt(Math.max(0.03, 1 - (y / 0.3) ** 2)) + 0.014);
        return vert([g * x, BODY + y, z], [g, 0.5 * (y / 0.2) + 0.2, 0], [g, 1, s, fore[i] + (aft[i] - fore[i]) * c]);
      }),
    );
    for (let i = 0; i < rows.length - 1; i++)
      for (let c = 0; c < 2; c++) {
        const [a, b, d, e] = [rows[i][c], rows[i + 1][c], rows[i + 1][c + 1], rows[i][c + 1]];
        g > 0 ? ix.push(a, b, d, a, d, e) : ix.push(a, d, b, a, e, d);
      }
  }
  // Tail: three feathers wide
  const tail = [[0, 0.045], [0.5, 0.075], [1, 0.1]].map(([t, w]) => [-1, -0.33, 0.33, 1].map((x) => vert([x * w, BODY + 0.055 - t * 0.01, -0.4 - t * 0.44 + 0.03 * Math.abs(x) * t], [0, 1, 0], [x, 2, t, 0])));
  for (let i = 0; i < 2; i++) for (let j = 0; j < 3; j++) ix.push(tail[i][j], tail[i][j + 1], tail[i + 1][j + 1], tail[i][j], tail[i + 1][j + 1], tail[i + 1][j]);
  // Legs and toes
  const stick = (a, b, w, g) => {
    for (const [x, z] of [[w, 0], [0, w]]) {
      const q = [vert([a[0] - x, a[1], a[2] - z], [z, 0.3, x], [g, 6, 0, 0]), vert([a[0] + x, a[1], a[2] + z], [z, 0.3, x], [g, 6, 0, 0]), vert([b[0] + x, b[1], b[2] + z], [z, 0.3, x], [g, 6, 1, 0]), vert([b[0] - x, b[1], b[2] - z], [z, 0.3, x], [g, 6, 1, 0])];
      ix.push(q[0], q[1], q[2], q[0], q[2], q[3]);
    }
  };
  for (const g of [1, -1]) {
    stick([g * 0.1, BODY - 0.17, -0.01], [g * 0.1, 0.02, 0.03], 0.021, g);
    for (const a of [-0.5, 0, 0.5, Math.PI]) {
      const d = [Math.sin(a), Math.cos(a)],
        l = a > 1 ? 0.07 : 0.12,
        q = [vert([g * 0.1 - d[1] * 0.014, 0.022, 0.03 + d[0] * 0.014], [0, 1, 0], [g, 6, 1, 0]), vert([g * 0.1 + d[1] * 0.014, 0.022, 0.03 - d[0] * 0.014], [0, 1, 0], [g, 6, 1, 0]), vert([g * 0.1 + d[0] * l, 0.012, 0.03 + d[1] * l], [0, 1, 0], [g, 6, 1, 0])];
      ix.push(...q);
    }
  }
  return { p, n, k, ix };
}

const POSE = /* glsl */ `
  attribute vec4 aPart; // side, which, along, across
  attribute vec4 aHome; // feet (or the middle, flying) and heading
  attribute vec4 aKind; // kind, size, seed, legs (running)
  attribute vec4 aPose; // flying 0..1, pitch, roll, strength of the wing beats
  attribute vec4 aLook; // head turned, head down, beak open, tail
  mat2 turn(float a){ float c = cos(a), s = sin(a); return mat2(c, -s, s, c); }
  void perch(out vec3 p, out vec3 n){
    float kind = aKind.x, fly = aPose.x, seed = aKind.z, which = aPart.y, g = aPart.x; vec3 q = position, nn = normal;
    float hz = kind > 9.5 ? 34.0 : 46.0, ph = uTime * hz + seed * 60.0, beat = aPose.w;
    if (which > 5.5) { // legs: they run, and are pulled up in the air
      float run = aKind.w, swing = sin(uTime * 34.0 + seed * 9.0 + (g > 0.0 ? 3.14159 : 0.0)) * 0.75 * run; vec2 hip = vec2(${(BODY - 0.17).toFixed(3)}, -0.01), r = turn(swing) * (q.yz - hip); q.yz = hip + r; q.y += max(0.0, -swing) * 0.05;
      if (kind > 7.5 && kind < 8.5) q.y -= 0.12 * aPart.z; // a wader stands a little taller
      q = mix(q, vec3(q.x * 0.6, hip.x + 0.04, hip.y - 0.12), smoothstep(0.1, 0.7, fly));
    } else if (which > 2.5 && which < 5.5) { // the head turns on its neck
      vec3 neck = vec3(0.0, ${(BODY + 0.17).toFixed(3)}, 0.15); q -= neck;
      if (which > 3.5) { // beak
        float lng = kind > 7.5 && kind < 8.5 ? 2.0 : kind > 6.5 && kind < 7.5 ? 0.78 : kind > 0.5 && kind < 1.5 ? 1.25 : 1.0, thick = kind > 6.5 && kind < 7.5 ? 1.7 : kind < 0.5 ? 1.35 : 1.0, z0 = 0.26;
        q.z = z0 + (q.z - z0) * lng; q.y = 0.115 + (q.y - 0.115) * thick; q.x *= thick; q.y += g * aLook.z * 0.30 * max(0.0, q.z - z0); nn.y += g * 0.2;
      } else if (kind > 4.5 && kind < 5.5) q.y += 0.07 * smoothstep(0.24, 0.34, q.y) * smoothstep(0.12, -0.02, q.z); // the skylark's little crest
      float down = aLook.y + 0.30 * fly; q.yz = turn(down) * q.yz; nn.yz = turn(down) * nn.yz; q.xz = turn(-aLook.x) * q.xz; nn.xz = turn(-aLook.x) * nn.xz;
      q += neck; q.z += 0.06 * fly; q.y -= 0.07 * fly;
    } else if (which > 0.5 && which < 1.5) { // wings
      float x = aPart.z * (kind > 9.5 ? 1.32 : 1.0), wr = 0.40, up = sin(ph), in_ = 0.10 + 0.80 * up * beat, out_ = in_ + (-0.35 * cos(ph) + 0.12) * beat, xi = min(x, wr), xo = max(0.0, x - wr);
      float shut = (1.0 - beat) * 0.55 * smoothstep(0.75, 1.0, fly); // between the beats they are half closed: small birds fly in waves
      vec3 w = vec3(g * (0.16 + (cos(in_) * xi + cos(out_) * xo) * (1.0 - 0.5 * shut)), ${BODY.toFixed(2)} + 0.12 + sin(in_) * xi + sin(out_) * xo, 0.10 + aPart.w * (1.0 - 0.35 * shut) - (0.30 * xo + 0.10 * xi) * (1.0 + shut * 1.6) - 0.10 * xo * beat * (0.5 + 0.5 * up));
      float an = x < wr ? in_ : out_, open = smoothstep(0.0, 0.45, fly); q = mix(q, w, open); nn = normalize(mix(nn, vec3(-g * sin(an), cos(an), 0.0), open)); q.x += g * 0.012 * beat * (1.0 - open) * up;
    } else if (which > 1.5) { // tail
      float a = aLook.w; vec2 root = vec2(${(BODY + 0.05).toFixed(3)}, -0.38); q.yz = root + turn(a) * (q.yz - root); q.x *= 1.0 + 1.1 * fly * aPart.z; if (kind > 9.5) q.z -= 0.42 * aPart.z * abs(aPart.x) * abs(aPart.x) - 0.10 * aPart.z; // the fork of the swallow
    }
    // The body leans forward in the air, upright on the ground
    float pitch = mix(0.36, 0.0, fly) + aPose.y; vec2 mid = vec2(${BODY.toFixed(2)}, 0.0);
    if (which < 5.5) { q.yz = mid + turn(-pitch) * (q.yz - mid); nn.yz = turn(-pitch) * nn.yz; }
    float rl = aPose.z; vec2 rr = turn(rl) * vec2(q.x, q.y - mid.x); q.x = rr.x; q.y = rr.y + mid.x; nn.xy = turn(rl) * nn.xy;
    float c = cos(aHome.w), s = sin(aHome.w); q *= aKind.y;
    p = aHome.xyz + vec3(q.x * c + q.z * s, q.y, -q.x * s + q.z * c); n = normalize(vec3(nn.x * c + nn.z * s, nn.y, -nn.x * s + nn.z * c));
    hillLift(aHome.xz, p, n);
  }`;
const VERT = /* glsl */ `
  varying vec3 vW, vL, vN, vP; varying vec4 vK; varying float vS;
  void main(){
    vec3 p, n; perch(p, n);
    if (aPart.y > 0.5 && aPart.y < 2.5 && dot(n, cameraPosition - p) < 0.0) n = -n;
    float d = dot(n, uSunDir); vec3 v = normalize(cameraPosition - p);
    vL = uSunCol * smoothstep(-0.35, 0.8, d) * sunShadowV(p) * cloudShadow(p.xz) + mix(uGroundCol, uSkyCol, n.y * 0.5 + 0.5) + pointLights(p, n);
    vL += (0.35 * uSkyCol + 0.18 * uSunCol) * pow(1.0 - max(0.0, dot(n, v)), 3.0) * max(0.0, 0.4 + n.y); // down feathers catch the light
    vW = p; vN = n; vP = position; vK = vec4(aPart.y, aPart.z, aPart.w, aKind.x); vS = aKind.z;
    gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
  }`;
const FRAG = /* glsl */ `
  varying vec3 vW, vL, vN, vP; varying vec4 vK; varying float vS;
  float is(float k, float n){ return step(abs(k - n), 0.5); }
  void main(){
    float part = floor(vK.x + 0.5), k = floor(vK.w + 0.5), y = vP.y - ${BODY.toFixed(2)}, z = vP.z, x = abs(vP.x);
    vec3 back = vec3(0.34, 0.19, 0.085), belly = vec3(0.60, 0.55, 0.47), cap = vec3(0.33, 0.33, 0.33), cheek = vec3(0.60, 0.56, 0.49), wing = vec3(0.30, 0.13, 0.05), tip = vec3(0.09, 0.055, 0.035), tail = vec3(0.16, 0.10, 0.06), beak = vec3(0.10, 0.09, 0.085), leg = vec3(0.42, 0.24, 0.16), bib = vec3(0.02);
    float bar = 1.0, streak = 1.0, bibOn = 1.0, eyeRing = 0.0, line = -0.02;
    if (k == 1.0) { back = belly = cap = cheek = wing = tail = vec3(0.030, 0.031, 0.044); tip = vec3(0.020); beak = vec3(0.95, 0.40, 0.02); leg = vec3(0.12, 0.08, 0.06); bar = streak = bibOn = 0.0; eyeRing = 1.0; }
    else if (k == 2.0) { back = vec3(0.32, 0.40, 0.13); belly = vec3(0.90, 0.68, 0.05); cap = vec3(0.016, 0.018, 0.030); cheek = vec3(0.88); wing = vec3(0.20, 0.29, 0.40); tip = vec3(0.06, 0.08, 0.12); tail = vec3(0.14, 0.20, 0.30); leg = vec3(0.20, 0.23, 0.28); streak = 0.0; }
    else if (k == 3.0) { back = vec3(0.36, 0.19, 0.10); belly = vec3(0.80, 0.36, 0.23); cap = vec3(0.24, 0.32, 0.42); cheek = vec3(0.80, 0.36, 0.23); wing = vec3(0.055, 0.050, 0.055); tip = vec3(0.03); tail = vec3(0.04); streak = bibOn = 0.0; }
    else if (k == 4.0) { back = vec3(0.32, 0.25, 0.14); belly = vec3(0.80, 0.77, 0.70); cap = vec3(0.32, 0.25, 0.14); cheek = vec3(0.92, 0.29, 0.035); wing = vec3(0.30, 0.23, 0.13); tip = vec3(0.17, 0.12, 0.07); tail = vec3(0.26, 0.19, 0.11); bar = streak = bibOn = 0.0; }
    else if (k == 5.0) { back = vec3(0.54, 0.39, 0.22); belly = vec3(0.84, 0.76, 0.60); cap = vec3(0.50, 0.35, 0.19); cheek = vec3(0.78, 0.66, 0.48); wing = vec3(0.44, 0.30, 0.16); tip = vec3(0.17, 0.11, 0.06); tail = vec3(0.20, 0.13, 0.08); bar = bibOn = 0.0; streak = 1.6; }
    else if (k == 6.0) { back = vec3(0.38, 0.21, 0.095); belly = vec3(0.64, 0.57, 0.46); cap = vec3(0.38, 0.21, 0.095); cheek = vec3(0.52, 0.40, 0.28); wing = vec3(0.34, 0.18, 0.08); tip = vec3(0.20, 0.10, 0.05); tail = vec3(0.50, 0.19, 0.055); bar = streak = bibOn = 0.0; }
    else if (k == 7.0) { back = vec3(0.38, 0.43, 0.50); belly = vec3(0.90, 0.13, 0.085); cap = vec3(0.016, 0.018, 0.030); cheek = vec3(0.90, 0.13, 0.085); wing = vec3(0.028, 0.032, 0.050); tip = vec3(0.02); tail = vec3(0.025, 0.030, 0.045); beak = vec3(0.03); streak = bibOn = 0.0; }
    else if (k == 8.0) { back = vec3(0.58, 0.58, 0.58); belly = vec3(0.92); cap = vec3(0.62, 0.62, 0.61); cheek = vec3(0.90); wing = vec3(0.45, 0.45, 0.46); tip = vec3(0.09); tail = vec3(0.35); beak = leg = vec3(0.022); streak = 0.5; bibOn = 0.0; }
    else if (k == 9.0) { back = vec3(0.62, 0.40, 0.22); belly = vec3(0.93); cap = vec3(0.80, 0.50, 0.26); cheek = vec3(0.92, 0.86, 0.78); wing = vec3(0.90); tip = vec3(0.04); tail = vec3(0.10); beak = vec3(0.90, 0.55, 0.10); leg = vec3(0.05); bar = bibOn = 0.0; streak = 0.6; }
    else if (k == 10.0) { back = cap = wing = vec3(0.030, 0.052, 0.150); belly = vec3(0.90, 0.84, 0.74); cheek = vec3(0.50, 0.085, 0.030); tip = vec3(0.016, 0.022, 0.050); tail = vec3(0.020, 0.030, 0.080); beak = vec3(0.02); leg = vec3(0.05); bar = streak = bibOn = 0.0; }
    vec3 c = vec3(0.5);
    if (part < 0.5) {
      float up = smoothstep(-0.03, 0.07, y + 0.10 * z); c = mix(belly, back, up); c *= 1.0 - 0.35 * streak * up * smoothstep(0.1, 0.8, sin(vP.x * 62.0 + sin(z * 21.0)));
      if (k == 2.0) c = mix(c, vec3(0.018), smoothstep(0.055, 0.035, x) * smoothstep(0.02, -0.06, y) * step(-0.3, z)); // the tie of the great tit
      if (k == 4.0) c = mix(c, vec3(0.92, 0.29, 0.035), smoothstep(0.02, 0.14, z + 0.10 * y) * smoothstep(-0.20, -0.08, y) * (1.0 - smoothstep(0.10, 0.17, y)));
      if (k == 5.0) c *= 1.0 - 0.45 * (1.0 - up) * smoothstep(0.02, 0.2, z) * step(-0.1, y) * smoothstep(0.35, 0.8, sin(x * 60.0) * sin(z * 48.0)); // drops on the breast
      if (k == 7.0 || k == 9.0 || k == 3.0) c = mix(c, vec3(0.90), smoothstep(-0.24, -0.32, z)); // white rump
      if (bibOn > 0.5 && k != 2.0) c = mix(c, bib, smoothstep(0.26, 0.31, z) * smoothstep(0.09, 0.04, x));
      c *= 0.74 + 0.26 * smoothstep(-0.26, -0.02, y);
    } else if (part < 1.5) { // wing: dark tips, a pale bar, and the edges of the feathers
      float s = vK.y, w = vK.z; c = mix(wing, tip, smoothstep(0.46, 0.62, s)); float f = fract(s * 9.0 + w * 1.5); c *= 0.78 + 0.30 * smoothstep(0.0, 0.25, f) * smoothstep(1.0, 0.7, f);
      c = mix(c, vec3(0.88, 0.86, 0.80), bar * smoothstep(0.045, 0.025, abs(s - 0.28)) * step(-0.17, w)); if (k == 3.0) c = mix(c, vec3(0.88), smoothstep(0.05, 0.03, abs(s - 0.13)));
      if (k == 2.0 || k == 7.0) c = mix(c, vec3(0.80, 0.84, 0.88), smoothstep(0.03, 0.015, abs(s - 0.36)));
    } else if (part < 2.5) { c = tail; if (k == 3.0 || k == 2.0 || k == 9.0) c = mix(c, vec3(0.88), smoothstep(0.075, 0.09, x)); c *= 0.85 + 0.15 * smoothstep(0.0, 0.012, abs(x - 0.033)); }
    else if (part < 3.5) { // head: cap, cheek, and a big bright eye
      vec3 h = vec3(x, vP.y - ${(BODY + 0.3).toFixed(2)}, z - 0.24) / 0.225; float cp = smoothstep(line, line + 0.12, h.y - 0.42 * max(0.0, h.z) + 0.02); c = mix(cheek, cap, cp);
      if (k == 0.0) { c = mix(c, vec3(0.30, 0.13, 0.05), smoothstep(0.30, 0.55, x / 0.225) * smoothstep(0.0, 0.2, h.y) * smoothstep(0.75, 0.55, h.y)); }
      if (k == 2.0) { c = mix(cap, vec3(0.88), smoothstep(0.52, 0.44, length((h - vec3(0.86, -0.18, 0.18)) * vec3(0.6, 1.25, 0.9)))); }
      if (k == 4.0) { c = mix(cap, cheek, smoothstep(-0.02, 0.22, h.z + 0.25 * (0.4 - h.y)) * smoothstep(0.56, 0.40, h.y)); }
      if (k == 7.0) { c = mix(cheek, cap, max(smoothstep(0.22, 0.32, h.y), smoothstep(0.70, 0.80, h.z))); }
      if (bibOn > 0.5 && k == 0.0) c = mix(c, bib, smoothstep(0.42, 0.62, h.z) * smoothstep(-0.12, -0.26, h.y));
      vec3 e = normalize(vec3(0.80, 0.16, 0.56)); float d = acos(clamp(dot(normalize(h), e), -1.0, 1.0));
      c = mix(c, k == 1.0 ? vec3(0.95, 0.50, 0.04) : mix(cheek, vec3(0.92), 0.55), smoothstep(0.36, 0.32, d) * (eyeRing > 0.5 || k == 4.0 || k == 6.0 || k == 5.0 ? 1.0 : 0.55)); c = mix(c, vec3(0.010, 0.008, 0.010), smoothstep(0.27, 0.235, d));
      c += vec3(2.2) * smoothstep(0.085, 0.05, acos(clamp(dot(normalize(h), normalize(e + vec3(-0.02, 0.17, 0.10))), -1.0, 1.0)));
    } else if (part < 5.5) c = beak * (0.8 + 0.4 * smoothstep(0.40, 0.55, z));
    else c = leg;
    // A song cannot be sucked up: whoever sings has colours while it lasts, also in the drawing (FLUTTERS turns the sign round)
    float song = clamp((vK.w - floor(vK.w + 0.05)) * 2.5, 0.0, 1.0);
    gl_FragColor = vec4(applyFog(c * vL, vW), song > 0.01 ? -song : 1.0);
  }`;

export class Songbirds {
  /** room: how many there can be at once. */
  constructor(scene, room = 48) {
    const { p, n, k, ix } = model(),
      g = (this.geometry = new THREE.InstancedBufferGeometry());
    g.setAttribute("position", new THREE.Float32BufferAttribute(p, 3));
    g.setAttribute("normal", new THREE.Float32BufferAttribute(n, 3));
    g.setAttribute("aPart", new THREE.Float32BufferAttribute(k, 4));
    g.setIndex(ix);
    for (const name of ["aHome", "aKind", "aPose", "aLook"]) {
      const a = (this[name] = new THREE.InstancedBufferAttribute(new Float32Array(room * 4), 4));
      a.setUsage(THREE.DynamicDrawUsage);
      g.setAttribute(name, a);
    }
    g.instanceCount = 0;
    this.room = room;
    const base = { uniforms: { ...G }, side: THREE.DoubleSide };
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ ...base, defines: { ...DEFINES }, vertexShader: GLSL_COMMON + "#define IN_VERTEX\n" + GLSL_LIGHT + POSE + VERT, fragmentShader: GLSL_COMMON + GLSL_LIGHT + FRAG, ...FLUTTERS }));
    this.mesh.customDepthMaterial = new THREE.ShaderMaterial({ ...base, defines: { ...DEFINES }, vertexShader: GLSL_COMMON + POSE + `void main(){ vec3 p, n; perch(p, n); gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0); }`, fragmentShader: "void main(){ gl_FragColor = vec4(1.0); }" });
    this.mesh.castShadow = true;
    this.mesh.layers.enable(2); // the shadows near the child
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 20;
    this.mesh.visible = false;
    scene.add(this.mesh);
  }
  /** Draw this list of birds: { pos, yaw, kind, size, seed, run, fly, pitch, roll, beat, look, down, beak, tail, tint }. */
  show(list) {
    const n = Math.min(this.room, list.length);
    for (let i = 0; i < n; i++) {
      const b = list[i];
      this.aHome.setXYZW(i, b.pos.x, b.pos.y, b.pos.z, b.yaw);
      this.aKind.setXYZW(i, b.kind + 0.4 * (b.tint ?? 0), b.size, b.seed, b.run ?? 0);
      this.aPose.setXYZW(i, b.fly, b.pitch, b.roll, b.beat);
      this.aLook.setXYZW(i, b.look, b.down, b.beak, b.tail);
    }
    this.geometry.instanceCount = n;
    this.mesh.visible = n > 0;
    if (n) for (const name of ["aHome", "aKind", "aPose", "aLook"]) this[name].needsUpdate = true;
  }
}
