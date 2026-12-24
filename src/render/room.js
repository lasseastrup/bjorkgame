// How the rooms look: surfaces drawn by the shader (wood, plaster, tiles, wool, brass, stone ...)
// lit by baked groups of lamps that can be turned up and down, plus one real light with shadows.
//
// The models come from tools/rooms/*.py. Every vertex knows how much each light group reaches it
// after a few bounces, so a whole home in the cellar can wake up by raising one uniform.
import * as THREE from "three";
import { unzlibSync } from "three/addons/libs/fflate.module.js";
import { G, GLSL_COMMON, GLSL_LIGHT, DEFINES } from "./globals.js";
import { SURFACE_GLSL } from "./prop.js";

const TYPES = { u1: Uint8Array, uint8: Uint8Array, i1: Int8Array, int8: Int8Array, u2: Uint16Array, i2: Int16Array, uint16: Uint16Array, int16: Int16Array, u4: Uint32Array, uint32: Uint32Array, f4: Float32Array, float32: Float32Array };
export const GROUPS = 16; // light groups
export const GLOWS = 32; // things that shine by themselves

/** Reads a room file and puts all its pieces in place. Returns { head, chunks: [{ name, geometry, ranges }] }. */
export function parseRoom(buffer) {
  const raw = unzlibSync(new Uint8Array(buffer)),
    n = new DataView(raw.buffer, raw.byteOffset).getUint32(0, true),
    head = JSON.parse(new TextDecoder().decode(raw.subarray(4, 4 + n))),
    base = 4 + n;
  const read = (key) => {
    const [off, stride, rows, type, steps] = head.sections[key],
      T = TYPES[type],
      out = new Uint8Array(stride * rows);
    for (let s = 0; s < stride; s++) {
      const o = base + off + s * rows;
      for (let i = 0; i < rows; i++) out[i * stride + s] = raw[o + i];
    }
    const a = new T(out.buffer),
      w = a.length / Math.max(1, rows);
    if (steps) for (let i = w; i < a.length; i++) a[i] += a[i - w];
    return a;
  };
  const P = read("position"),
    N = read("normal"),
    C = read("color"),
    U = read("uv"),
    M = read("mat"),
    I = read("index"),
    L = read("light"),
    X = read("inst"),
    xs = X.length / Math.max(1, head.sections.inst[2]);
  // Normals are stored as the difference to what the triangles suggest
  const E = new Float64Array(N.length);
  for (const [v0, , f0, ...cnt] of head.parts)
    for (let f = f0 * 3, end = f + cnt.reduce((a, b) => a + b, 0) * 3; f < end; f += 3) {
      const a = (v0 + I[f]) * 3,
        b = (v0 + I[f + 1]) * 3,
        c = (v0 + I[f + 2]) * 3,
        ux = P[b] - P[a],
        uy = P[b + 1] - P[a + 1],
        uz = P[b + 2] - P[a + 2],
        vx = P[c] - P[a],
        vy = P[c + 1] - P[a + 1],
        vz = P[c + 2] - P[a + 2];
      for (const k of [a, b, c]) {
        E[k] += uy * vz - uz * vy;
        E[k + 1] += uz * vx - ux * vz;
        E[k + 2] += ux * vy - uy * vx;
      }
    }
  for (let i = 0; i < E.length; i += 3) {
    const l = Math.sqrt(E[i] * E[i] + E[i + 1] * E[i + 1] + E[i + 2] * E[i + 2]) || 1;
    for (let k = i; k < i + 3; k++) N[k] += Math.floor((E[k] / l) * 31 + 0.5);
  }
  const unit = head.scale / head.steps,
    SIX = 255 / 63,
    LIT = 255 / head.levels;
  let lit = 0; // running position in the light table, which follows the finished room
  const chunks = head.chunks.map((ch) => {
    const list = [];
    if (ch.own >= 0) list.push([ch.own, -1]);
    for (let i = 0; i < ch.inst[1]; i++) list.push([X[(ch.inst[0] + i) * xs], (ch.inst[0] + i) * xs]);
    let nv = 0;
    const layers = [0, 0, 0, 0, 0, 0];
    for (const [p] of list) {
      nv += head.parts[p][1];
      for (let l = 0; l < 6; l++) layers[l] += head.parts[p][3 + l];
    }
    const pos = new Float32Array(nv * 3),
      nor = new Int8Array(nv * 4),
      col = new Uint8Array(nv * 4),
      mat = new Uint8Array(nv * 4),
      uv = new Int16Array(nv * 2),
      la = new Uint8Array(nv * 4),
      lb = new Uint8Array(nv * 4),
      idx = new (nv > 65535 ? Uint32Array : Uint16Array)(layers.reduce((a, b) => a + b, 0) * 3),
      at = [];
    layers.reduce((a, b, l) => ((at[l] = a * 3), a + b), 0);
    const start = [...at];
    let v = 0;
    for (const [p, x] of list) {
      const [vo, vc, io, ...cnt] = head.parts[p];
      const m = x < 0 ? null : X.subarray(x + 1, x + 20); // 9 matrix, 3 place, 3 tint, joint, 3 bounce
      let nm = null;
      if (m) {
        const e = new THREE.Matrix3().set(m[0], m[1], m[2], m[3], m[4], m[5], m[6], m[7], m[8]).invert().transpose().elements;
        nm = e;
      }
      for (let i = 0; i < vc; i++) {
        const s = vo + i,
          d = v + i;
        let a = head.lo[0] + P[s * 3] * unit,
          b = head.lo[1] + P[s * 3 + 1] * unit,
          c = head.lo[2] + P[s * 3 + 2] * unit,
          na = N[s * 3] * 4.05, // stored in six bits
          nb = N[s * 3 + 1] * 4.05,
          nc = N[s * 3 + 2] * 4.05,
          r = C[s * 4] * SIX,
          g = C[s * 4 + 1] * SIX,
          bl = C[s * 4 + 2] * SIX,
          bone = M[s * 4 + 3];
        if (m) {
          const qa = m[0] * a + m[1] * b + m[2] * c + m[9],
            qb = m[3] * a + m[4] * b + m[5] * c + m[10],
            qc = m[6] * a + m[7] * b + m[8] * c + m[11];
          a = qa;
          b = qb;
          c = qc;
          const ma = nm[0] * na + nm[3] * nb + nm[6] * nc,
            mb = nm[1] * na + nm[4] * nb + nm[7] * nc,
            mc = nm[2] * na + nm[5] * nb + nm[8] * nc,
            k = 127 / (Math.hypot(ma, mb, mc) + 1e-9);
          na = ma * k;
          nb = mb * k;
          nc = mc * k;
          const t = C[s * 4 + 3] / 63;
          r *= (1 - t + t * m[12]) * m[16];
          g *= (1 - t + t * m[13]) * m[17];
          bl *= (1 - t + t * m[14]) * m[18];
          if (m[15]) bone = m[15];
        }
        pos[d * 3] = a;
        pos[d * 3 + 1] = b;
        pos[d * 3 + 2] = c;
        nor[d * 4] = Math.round(na);
        nor[d * 4 + 1] = Math.round(nb);
        nor[d * 4 + 2] = Math.round(nc);
        col[d * 4] = Math.min(255, r);
        col[d * 4 + 1] = Math.min(255, g);
        col[d * 4 + 2] = Math.min(255, bl);
        mat[d * 4] = M[s * 4];
        mat[d * 4 + 1] = M[s * 4 + 1];
        mat[d * 4 + 2] = M[s * 4 + 2];
        mat[d * 4 + 3] = bone;
        uv[d * 2] = U[s * 2];
        uv[d * 2 + 1] = U[s * 2 + 1];
        const q = (lit + i) * 10;
        for (let k = 0; k < 4; k++) {
          la[d * 4 + k] = L[q + k] * LIT;
          lb[d * 4 + k] = L[q + 4 + k] * LIT;
        }
        col[d * 4 + 3] = L[q + 8] * LIT;
        nor[d * 4 + 3] = L[q + 9]; // which two local groups the last two slots stand for
      }
      let f = io;
      for (let l = 0; l < 6; l++) {
        for (let i = 0; i < cnt[l] * 3; i++) idx[at[l] + i] = I[f * 3 + i] + v;
        at[l] += cnt[l] * 3;
        f += cnt[l];
      }
      v += vc;
      lit += vc;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    geo.setAttribute("aN", new THREE.BufferAttribute(nor, 4, false));
    geo.setAttribute("color", new THREE.BufferAttribute(col, 4, true));
    geo.setAttribute("aMat", new THREE.BufferAttribute(mat, 4, false));
    geo.setAttribute("aUv", new THREE.BufferAttribute(uv, 2, false));
    geo.setAttribute("aLA", new THREE.BufferAttribute(la, 4, true));
    geo.setAttribute("aLB", new THREE.BufferAttribute(lb, 4, true));
    geo.setIndex(new THREE.BufferAttribute(idx, 1));
    geo.computeBoundingSphere();
    geo.boundingSphere.radius += 0.6;
    const c3 = layers.map((k) => k * 3);
    return {
      name: ch.name,
      balls: ch.balls,
      geometry: geo,
      tris: idx.length / 3,
      // Solid things first, those with a shadow last among them, then the two-sided ones that also have one.
      solid: [start[0], c3[0] + c3[1]],
      leaf: [start[2], c3[2] + c3[3]],
      cast: [start[1], c3[1] + c3[2]],
      glass: [start[4], c3[4]],
      sheet: [start[5], c3[5]],
    };
  });
  return { head, chunks };
}

/** Joints live in a small float texture: three texels (rows of a 3x4 matrix) each. */
export class Joints {
  constructor(list) {
    this.data = new Float32Array(list.length * 12);
    this.tex = new THREE.DataTexture(this.data, 3, list.length, THREE.RGBAFormat, THREE.FloatType);
    this.root = new THREE.Object3D();
    this.j = {};
    this.list = list.map(([name, parent, at], i) => {
      const o = new THREE.Object3D(),
        p = parent ? list.find((k) => k[0] === parent)[2] : [0, 0, 0];
      o.position.set(at[0] - p[0], at[1] - p[1], at[2] - p[2]);
      o.userData = { rest: o.position.clone(), bind: new THREE.Vector3(...at), i };
      this.j[name] = o;
      return o;
    });
    list.forEach(([name, parent]) => name && (parent ? this.j[parent] : this.root).add(this.j[name]));
    this.dirty = true;
    this.update();
  }
  update() {
    if (!this.dirty) return;
    this.dirty = false;
    this.root.updateMatrixWorld(true);
    const a = this.data;
    for (const o of this.list) {
      const e = o.matrixWorld.elements,
        b = o.userData.bind,
        k = o.userData.i * 12;
      for (let r = 0; r < 3; r++) {
        a[k + r * 4] = e[r];
        a[k + r * 4 + 1] = e[4 + r];
        a[k + r * 4 + 2] = e[8 + r];
        a[k + r * 4 + 3] = e[12 + r] - (e[r] * b.x + e[4 + r] * b.y + e[8 + r] * b.z);
      }
    }
    this.tex.needsUpdate = true;
  }
}

const VERT = /* glsl */ `
  attribute vec4 color, aN, aMat, aLA, aLB; attribute vec2 aUv;
  uniform highp sampler2D uJoints; uniform vec3 uOrigin; uniform vec3 uLit[${GROUPS}]; uniform float uFixed;
  uniform vec4 uFrom[${GROUPS}];
  varying vec3 vP, vW, vN, vIrr, vFrom; varying vec4 vCol; varying vec2 vUv; flat varying vec3 vMat;
  void joint(int b, inout vec3 p, inout vec3 n){
    if (b == 0) return;
    vec4 r0 = texelFetch(uJoints, ivec2(0, b), 0), r1 = texelFetch(uJoints, ivec2(1, b), 0), r2 = texelFetch(uJoints, ivec2(2, b), 0);
    vec4 q = vec4(p, 1.0); p = vec3(dot(r0, q), dot(r1, q), dot(r2, q)); n = vec3(dot(r0.xyz, n), dot(r1.xyz, n), dot(r2.xyz, n));
  }
  #ifdef MOVE
    MOVE
  #endif
  void main(){
    vec3 p = position, n = aN.xyz / 127.0;
    joint(int(aMat.w + 0.5), p, n);
    #ifdef MOVE
      move(p, n);
    #endif
    vP = p; vW = uOrigin + p; vN = n; vCol = color; vMat = vec3(aMat.x, aMat.y / 255.0, aMat.z / 255.0); vUv = aUv / 2048.0;
    #ifndef DEPTH_ONLY
      vec4 a = aLA * aLA, b = aLB * aLB; float pack = aN.w < 0.0 ? aN.w + 256.0 : aN.w; int hi = 6 + int(pack / 16.0), lo = 6 + int(mod(pack, 16.0));
      vec3 l0 = uLit[0] * a.x, l1 = uLit[1] * a.y, l2 = uLit[2] * a.z, l3 = uLit[3] * a.w, l4 = uLit[4] * b.x, l5 = uLit[5] * b.y, l6 = uLit[hi] * b.z, l7 = uLit[lo] * b.w;
      vIrr = l0 + l1 + l2 + l3 + l4 + l5 + l6 + l7;
      // Roughly where the light comes from, for relief and highlights
      const vec3 Y = vec3(0.3, 0.6, 0.1); vec3 f = vec3(0.0); float w;
      #define FROM(l, g) w = dot(l, Y) * uFrom[g].w; { vec3 d = uFrom[g].xyz - p; f += w * d / (length(d) + 0.2); }
      FROM(l0, 0) FROM(l1, 1) FROM(l2, 2) FROM(l3, 3) FROM(l4, 4) FROM(l5, 5) FROM(l6, hi) FROM(l7, lo)
      vFrom = f / (dot(vIrr, Y) + 1e-4);
    #endif
    gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
  }`;

export const SURFACE = /* glsl */ `
  uniform vec3 uGlows[${GLOWS}]; uniform sampler2D uArt; uniform vec3 uEnvUp, uEnvMid, uEnvDown, uWinCol; uniform vec4 uWin, uWinIn; uniform vec4 uX[3]; uniform vec3 uXCol[3]; uniform float uWake, uTwinkle; uniform sampler2D tGlass; uniform vec4 uGlassO; uniform vec3 uGlassX;
  varying vec3 vP, vW, vN, vIrr, vFrom; varying vec4 vCol; varying vec2 vUv; flat varying vec3 vMat;
  float tri(vec3 p, vec3 n){ vec3 w = pow(abs(n), vec3(4.0)); w /= w.x + w.y + w.z; return texture2D(uNoise, p.zy).a * w.x + texture2D(uNoise, p.xz).a * w.y + texture2D(uNoise, p.xy).a * w.z; }
  float triR(vec3 p, vec3 n){ vec3 w = pow(abs(n), vec3(4.0)); w /= w.x + w.y + w.z; return texture2D(uNoise, p.zy).r * w.x + texture2D(uNoise, p.xz).r * w.y + texture2D(uNoise, p.xy).r * w.z; }
  // Relief from a height known only on screen.
  vec3 relief(vec3 n, float h, float k){
    vec3 px = dFdx(vP), py = dFdy(vP); float hx = dFdx(h), hy = dFdy(h);
    vec3 r1 = cross(py, n), r2 = cross(n, px); float det = dot(px, r1);
    vec3 g = sign(det) * (hx * r1 + hy * r2); return normalize(abs(det) * n - k * g);
  }
  // Lamps that were not there when the light was baked.
  vec3 extra(vec3 p, vec3 n){ vec3 c = vec3(0.0); for (int i = 0; i < 3; i++) { vec3 d = uX[i].xyz - p; float l = length(d), a = sat(1.0 - l / max(uX[i].w, 0.01)); c += uXCol[i] * a * a / (1.0 + 1.5 * l * l) * (0.25 + 0.75 * sat(dot(n, d / l) * 0.75 + 0.25)); } return c; }
  // What a shiny thing sees: the window (or the skylight) and the glow of the room.
  vec3 roomEnv(vec3 r, float rough){
    vec3 c = mix(uEnvMid, r.y > 0.0 ? uEnvUp : uEnvDown, smoothstep(0.05, 0.85, abs(r.y)));
    float t = (uWin.w - vP.z) / (r.z < -1e-3 ? r.z : -1e-3); vec2 q = abs(vP.xy + r.xy * t - uWin.xy) - uWinIn.xy; float s = 0.03 + rough * (0.25 + 0.12 * t);
    float d = mix(max(q.x, q.y), length(max(q + min(uWinIn.x, uWinIn.y), 0.0)) - min(uWinIn.x, uWinIn.y), uWinIn.z);
    c += uWinCol * smoothstep(s, -s, d) * step(r.z, -1e-3);
    return c;
  }
`;

// What a looking glass shows from afar: the shop, softly. From nearby it is a real picture (see mirror.js).
const GLASS_IN = /* glsl */ `
  vec3 lookingGlass(vec3 r){
    vec3 lo = vec3(-4.95, 0.0, -4.35), hi = vec3(4.75, 2.75, 3.85), k = (mix(lo, hi, step(0.0, r)) - vP) / (r + sign(r + 1e-6) * 1e-4), h = vP + r * min(k.x, min(k.y, k.z));
    vec3 l = uEnvMid * 2.6, c = vec3(0.62, 0.50, 0.34) * (0.72 + 0.28 * smoothstep(0.0, 1.6, h.y)); // limewashed walls
    c = mix(c, vec3(0.04, 0.12, 0.20), smoothstep(0.09, 0.06, abs(abs(h.z) - 2.0)) + smoothstep(0.14, 0.04, h.y)); // posts and skirting
    vec2 q = abs(vec2(h.z + 0.4, h.y - 1.55)); c = mix(c, vec3(0.36, 0.10, 0.05), step(4.7, h.x) * smoothstep(1.2, 1.1, q.x) * smoothstep(0.10, 0.04, q.y)); // a shelf with bowls
    c = mix(c, vec3(0.34, 0.15, 0.06), smoothstep(0.03, 0.01, h.y)); c = mix(c, vec3(0.30, 0.18, 0.09) * (0.6 + 0.5 * smoothstep(0.25, 0.32, abs(fract(h.x * 0.8) - 0.5))), smoothstep(2.70, 2.73, h.y)); // floor and beams
    if (h.z < -4.3) { vec2 w = abs(h.xy - uWin.xy) / uWinIn.xy; c = mix(c, vec3(0.62, 0.40, 0.08), smoothstep(1.5, 1.4, w.x) * step(w.y, 1.25)); c = mix(c * l, uWinCol, smoothstep(1.06, 0.98, max(w.x, w.y))); } else c *= l;
    if (uGlassO.w > 0.0) { vec2 g = vec2(dot(vP - uGlassO.xyz, vec3(uGlassX.x, 0.0, uGlassX.z)), (vP.y - uGlassO.y) / uGlassX.y); c = mix(c, texture2D(tGlass, g).rgb, uGlassO.w); }
    float s = vP.y * 0.62 + (vP.z + vP.x) * 0.78; s = fract(s * 0.75 + dot(cameraPosition.xz, vec2(0.04))); // a glint that wanders when we do
    float glint = smoothstep(0.10, 0.12, s) * smoothstep(0.30, 0.28, s) + 0.7 * smoothstep(0.34, 0.355, s) * smoothstep(0.40, 0.385, s);
    return c * vec3(0.92, 0.97, 0.96) + (uEnvMid * 0.6 + vIrr * 0.10) * (0.10 + 0.55 * glint * (1.0 - 0.75 * uGlassO.w));
  }
`;
const FRAG = /* glsl */ `
  void main(){
    int id = int(vMat.x + 0.5); float gloss = vMat.y, par = vMat.z;
    vec3 n = normalize(vN), v = normalize(cameraPosition - vW);
    #ifdef TWO
      if (!gl_FrontFacing) n = -n;
    #endif
    vec3 alb = pow(vCol.rgb, vec3(2.2)), emit = vec3(0.0), irr = vIrr; float ao = vCol.a, h = 0.0, bump = 0.0, fuzz = 0.0, metal = 0.0, trans = 0.0; vec2 q = vUv;
    // Edges of boards and stones catch the light: found by how fast the normal turns.
    // (From so far away that an edge is thinner than a pixel, it would only be a row of glittering dots.)
    float size = length(fwidth(vP)), curl = length(fwidth(vN)) / max(size, 1e-4), edge = smoothstep(14.0, 60.0, curl) * smoothstep(0.014, 0.006, size);
    // And where a surface turns a long way within one pixel, its highlight is wider and weaker.
    vec3 nx = dFdx(vN), ny = dFdy(vN); float bend = min(dot(nx, nx) + dot(ny, ny), 1.0);
    if (id == 16) { vec4 g = grainAt(q, 0.0); alb *= mix(g.rgb, vec3(0.94), par) * (1.0 + edge * 0.30); h = g.a; bump = 1.0; gloss *= 0.4 + 0.8 * Na(q * vec2(0.1, 0.6)); // bare wood; par: how quiet its grain is
    } else if (id == 17) { vec4 g = planksAt(q, 0.0); alb *= g.rgb; h = g.a; bump = 1.0;
    } else if (id == 22) { // painted wood: brush marks, and bare wood where hands have been
      vec4 g = grainAt(q, 0.0); float br = Na(q * vec2(0.10, 1.3)); alb *= mix(vec3(1.0), g.rgb, 0.20) * (0.91 + 0.16 * br); h = g.a; bump = 0.5;
      float worn = edge * smoothstep(0.42, 0.62, Nr(q * vec2(0.55, 1.4) + 0.3)) * par; alb *= 1.0 + edge * 0.22; alb = mix(alb, vec3(0.42, 0.27, 0.15), worn * 0.62);
    } else if (id == 18) { // whitewash over a crooked wall
      float a = triR(vP * 0.33, n), b = tri(vP * vec3(0.9, 0.75, 0.9), n), c = Na(turn(q, 0.35) * vec2(0.09, 0.55)) + Na(turn(q, -0.5) * vec2(0.10, 0.62) + 0.4); h = a * 0.022 + b * 0.007 + c * 0.0022; bump = 1.0;
      alb *= 0.90 + 0.13 * a + 0.05 * c; alb *= mix(vec3(1.02, 0.985, 0.93), vec3(0.98, 1.0, 1.02), smoothstep(0.3, 0.62, b));
    } else if (id == 20) { // glazed tiles, one per unit of uv
      vec2 t = fract(q), g = floor(q); float e = min(min(t.x, 1.0 - t.x), min(t.y, 1.0 - t.y)), px = fwidth(q.x) + fwidth(q.y), r = hash12(g + 3.7); alb *= 0.90 + 0.16 * r;
      vec2 c = t - 0.5; float a = atan(c.y, c.x), l = length(c); vec3 ink = vec3(0.035, 0.11, 0.33); float k = floor(r * 4.0), s = 0.0;
      if (k < 1.0) s = smoothstep(px, 0.0, l - 0.20 - 0.085 * cos(a * 6.0)) - smoothstep(px, 0.0, l - 0.07);
      else if (k < 2.0) s = smoothstep(px, 0.0, abs(l - 0.24) - 0.022) + smoothstep(px, 0.0, l - 0.12 - 0.04 * cos(a * 4.0));
      else if (k < 3.0) s = smoothstep(px, 0.0, min(abs(c.x), abs(c.y)) - 0.028) * step(l, 0.33) + smoothstep(px, 0.0, abs(l - 0.33) - 0.02);
      else s = smoothstep(px, 0.0, l - 0.17 - 0.10 * abs(cos(a * 2.5)));
      float cr = smoothstep(px, 0.0, length(abs(c) - 0.5) - 0.13) - smoothstep(px, 0.0, length(abs(c) - 0.5) - 0.085); s = sat(s + cr) * (1.0 - smoothstep(0.15, 0.5, px)); alb = mix(alb, ink, s * (0.62 + 0.3 * texture2D(uNoise, q * 0.7).a) * par);
      float grout = smoothstep(0.015 + px, 0.015, e); alb = mix(alb, vec3(0.20, 0.17, 0.14), grout * 0.85); gloss *= 1.0 - grout; h = smoothstep(0.0, 0.07, e) + texture2D(uNoise, q * 0.31).r * 0.8; bump = 0.012;
    } else if (id == 12 || id == 63) { // cloth, with a printed pattern; velvet
      float w = texture2D(uNoise, q * 5.0).a; fuzz = id == 63 ? 1.1 : 0.45; vec3 white = vec3(0.80, 0.76, 0.66); int k = int(par * 255.0 + 0.5); vec2 px = fwidth(q) + 1e-5;
      if (k == 1) { vec2 s = q * 14.0; vec2 c = smoothstep(vec2(0.0), px * 14.0, abs(fract(s) - 0.5) - 0.25); alb = mix(alb, white, 0.5 * (c.x + c.y)); }
      else if (k == 2) { float s = abs(fract(q.y * 11.0) - 0.5); alb = mix(alb, white, smoothstep(-px.y * 11.0, px.y * 11.0, s - 0.27)); }
      else if (k == 3) { vec2 s = q * 13.0; s.x += 0.5 * mod(floor(s.y), 2.0); alb = mix(alb, white, smoothstep(0.19 + px.x * 13.0, 0.19 - px.x * 13.0, length(fract(s) - 0.5))); }
      else if (k == 4) { vec2 s = q * 6.5; s.x += 0.5 * mod(floor(s.y), 2.0); vec2 c = fract(s) - 0.5; float a = atan(c.y, c.x) + hash12(floor(s)) * 6.0, l = length(c), e = px.x * 6.5; alb = mix(alb, white, smoothstep(e, -e, l - 0.17 - 0.07 * cos(a * 5.0))); alb = mix(alb, vec3(0.75, 0.40, 0.06), smoothstep(e, -e, l - 0.075)); }
      else if (k == 5) { vec2 s = q * 5.0, g = floor(s), f = fract(s); vec3 hue = 0.5 + 0.5 * cos(6.2831 * (hash12(g) + vec3(0.0, 0.36, 0.62))); alb = mix(alb, hue * hue * 0.75 + 0.04, 0.82); float st = min(min(f.x, 1.0 - f.x), min(f.y, 1.0 - f.y)); alb *= 0.78 + 0.22 * smoothstep(0.0, 0.10, st); h = smoothstep(0.0, 0.25, st); bump = 0.02; vec2 c = f - 0.5; float kk = hash12(g + 9.0); if (kk > 0.45) alb = mix(alb, white, 0.75 * (kk > 0.72 ? smoothstep(0.02, -0.02, length(c) - 0.17 - 0.06 * cos(atan(c.y, c.x) * 5.0)) : step(0.5, fract((c.x + c.y) * 4.0)))); }
      alb *= 0.88 + 0.22 * w; if (bump == 0.0) { h = w; bump = 0.0015; } trans = gloss; gloss = 0.0; // thin cloth glows against the light
    } else if (id == 5) { // knitting
      vec2 s = q * vec2(26.0, 34.0); float z = abs(fract(s.x) - 0.5), k = abs(fract(s.y + z * 1.1) - 0.5) * 2.0, far = smoothstep(0.9, 0.25, fwidth(s.y)); float st = smoothstep(0.05, 0.75, k) * smoothstep(0.02, 0.16, z); alb *= mix(0.94, 0.66 + 0.46 * st, far); h = st; bump = 0.006 * far; fuzz = 0.7;
    } else if (id == 67) { float a = q.x * 17.0, b = fract(q.y) - 0.5, s = abs(fract(a + abs(b) * 1.1) - 0.5) * 2.0; h = (1.0 - 4.0 * b * b) * 0.006 + s * 0.005; bump = 1.0; alb *= 0.60 + 0.42 * smoothstep(0.0, 0.8, s) + 0.16 * tri(vP * 3.0, n); fuzz = 0.55; // braided rug
    } else if (id == 23) { float s = 0.5 + 0.5 * sin(6.2831 * (q.x * 21.0 + q.y * 3.0)); alb *= 0.46 + 0.66 * s; h = s * 0.004; bump = 1.0; fuzz = 0.3; // rope
    } else if (id == 24) { vec4 g = strawAt(q, 0.0); alb *= g.rgb; h = g.a; bump = 1.0; trans = 0.2; // straw
    } else if (id == 33) { vec4 g = wickerAt(q); alb *= g.rgb; h = g.a; bump = 1.0; // basket
    } else if (id == 14 || id == 65) { // stone
      float a = triR(vP * 0.42, n), b = tri(vP * 1.3, n); alb *= 0.66 + 0.50 * a + 0.30 * (b - 0.4); alb *= mix(vec3(0.92, 0.96, 1.05), vec3(1.05, 1.0, 0.93), smoothstep(0.35, 0.65, b)) * (1.0 + edge * 0.2); h = a * 0.03 + b * 0.012; bump = 1.0;
    } else if (id == 6) { metal = 1.0; float f = tri(vP * 3.0, n); alb *= 0.86 + 0.24 * f; h = tri(vP * 0.8, n); bump = gloss > 0.985 ? 0.0 : 0.003;
    } else if (id == 60) { vec4 t = texture2D(uArt, q); alb *= pow(t.rgb, vec3(2.2)); // painted pictures
    } else if (id == 36) { alb *= 0.92 + 0.13 * tri(vP * 2.0, n); trans = 0.3; // paper
    } else if (id == 27 || id == 70 || id == 35 || id == 13) { float f = tri(vP * 1.7, n); alb *= 0.74 + 0.5 * f; trans = 0.55; fuzz = id == 13 || id == 35 ? 0.8 : 0.0; if (fuzz > 0.0) { h = tri(vP * 2.6, n); bump = 0.02; } // leaves, moss
    } else if (id == 37) { vec4 g = barkAt(q, 0.0); alb *= g.rgb; h = g.a; bump = 1.0; // bark
    } else if (id == 68) { float f = triR(vP * 0.5, n), g = tri(vP * 1.9, n); alb *= 0.6 + 0.5 * f + 0.3 * g; h = f + g * 0.4; bump = 0.03; // earth
    } else if (id == 31) { float f = tri(vP * 1.1, n); alb *= 0.95 + 0.08 * f; h = f; bump = 0.02; trans = 0.5; fuzz = 0.25; float s = texture2D(uNoise, vP.xz * 3.1 + vP.y * 1.7).b; emit += irr * step(0.965, s) * 1.2; // snow
    } else if (id == 38) { float f = tri(vP * 1.2, n), s = texture2D(uNoise, vP.xz * 4.0).b; alb *= 0.84 + 0.18 * f + 0.14 * s; h = f; bump = 0.012; // sand
    } else if (id == 64) { h = tri(vP * 0.6, n); bump = 0.004; trans = 0.6; fuzz = 0.25; // icing
    } else if (id == 71) { float e = fwidth(q.x) + 1e-4, s = abs(fract(q.x) - 0.5) * 2.0; alb = mix(alb, vec3(0.86, 0.82, 0.76), smoothstep(0.5 - e, 0.5 + e, s)); trans = 0.35; // candy cane
    } else if (id == 61) { // crystal: light caught inside
      float f = triR(vP * 0.9 + n * 0.3, n), g = pow(1.0 - sat(dot(n, v)), 2.0); vec3 k = par > 0.5 ? vec3(0.5, 0.8, 1.0) * dot(irr, vec3(0.5)) : uGlows[12]; emit += alb * k * (0.18 + 0.9 * smoothstep(0.35, 0.75, f) + 0.9 * g); alb *= 0.45 + 0.55 * f; trans = 0.7; h = f; bump = 0.01;
    } else if (id == 8 || id == 28) { int k = int(par * 255.0 + 0.5); float tw = 1.0; if (k >= 24) { float s = vUv.x; tw = mix(1.0, 0.45 + 0.75 * smoothstep(-0.4, 0.8, sin(uTime * (0.8 + s * 1.7) + s * 40.0)), uTwinkle); } emit += alb * uGlows[k] * tw; alb *= 0.75;
    } else { float f = tri(vP * 1.6, n); alb *= 0.93 + 0.14 * f; if (id == 4 || id == 39 || id == 69) trans = 0.6; }
    #ifdef DETAIL
      DETAIL
    #endif
    vec3 nb = bump > 0.0 ? relief(n, h, bump) : n;
    // Baked light, bent by the relief
    vec3 L = vFrom; float ll = length(L); L /= ll + 1e-4; ll = min(ll, 1.0);
    irr *= max(0.25, 1.0 + ll * 1.5 * (dot(nb, L) - dot(n, L)));
    // The real light
    float sh = sunShadow(vW, n), ndl = dot(nb, uSunDir), lit = smoothstep(-0.08, 0.62, ndl) * sh;
    vec3 key = uSunCol * lit; vec3 light = irr + key + extra(vP, nb) * (0.4 + 0.6 * ao);
    float ndv = sat(dot(nb, v)); vec3 c;
    vec3 r = reflect(-v, nb);
    if (metal > 0.5 && gloss > 0.985) c = lookingGlass(r);
    else if (metal > 0.5) { vec3 env = roomEnv(r, 0.25) + irr * 0.35; float a = 1.0 / (1.0 + 18.0 * bend), b = 1.0 / (1.0 + 40.0 * bend); c = alb * (env * (0.35 + 0.65 * ao) + key * 0.4) + alb * irr * 2.6 * a * pow(sat(dot(r, L)), 18.0 * a) * ll + uSunCol * b * pow(sat(dot(r, uSunDir)), 40.0 * b) * 1.6 * sh; }
    else {
      c = alb * light;
      c += alb * trans * (irr * 0.55 + uSunCol * sh * (0.30 + 0.70 * pow(sat(dot(v, -uSunDir)), 2.0)));
      if (fuzz > 0.0) c += (alb * 0.75 + 0.06) * fuzz * pow(1.0 - ndv, 2.6) * (irr * 1.2 + key * 0.7);
      if (gloss > 0.01) {
        float rough = 1.0 - gloss, fr = 0.035 + 0.965 * pow(1.0 - ndv, 5.0), p = mix(6.0, 260.0, gloss * gloss), w = 1.0 / (1.0 + p * bend); p *= w;
        c += roomEnv(r, rough) * fr * (0.25 + 0.75 * gloss) * (0.3 + 0.7 * ao);
        c += irr * w * pow(sat(dot(r, L)), p) * gloss * (0.25 + 1.1 * gloss) * ll * 1.3;
        c += uSunCol * w * pow(sat(dot(r, uSunDir)), p) * gloss * (0.4 + gloss * 1.6) * sh;
      }
    }
    c += emit;
    #ifdef AFTER
      AFTER
    #endif
    gl_FragColor = vec4(applyFog(c, vW), 1.0);
  }`;

const GLASS = /* glsl */ `
  uniform vec2 uLens;
  void main(){
    vec3 n = normalize(vN), v = normalize(cameraPosition - vW); if (!gl_FrontFacing) n = -n; vec3 r = reflect(-v, n); float ndv = sat(dot(n, v)), fr = 0.04 + 0.96 * pow(1.0 - ndv, 4.0);
    vec3 alb = pow(vCol.rgb, vec3(2.2)), L = vFrom / (length(vFrom) + 1e-4); float tint = vMat.z;
    vec3 c = roomEnv(r, 0.06) * (fr * 1.3 + 0.02) + vIrr * pow(sat(dot(r, L)), 90.0) * 2.4 + uSunCol * sunShadow(vW, n) * pow(sat(dot(r, uSunDir)), 160.0) * 3.0;
    float a = tint * (0.35 + 0.65 * (1.0 - ndv)) + fr * 0.55; c += alb * (vIrr + uSunCol * 0.25 * sunShadow(vW, n)) * tint * (0.5 + 0.9 * pow(1.0 - ndv, 1.5));
    float near = smoothstep(uLens.x, uLens.y, distance(cameraPosition, vW)); gl_FragColor = vec4(applyFog(c, vW), sat(a)) * near;
  }`;

const NOTHING = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1);
NOTHING.needsUpdate = true;
/** Uniforms shared by everything in one room. */
export function roomUniforms(origin, joints, art) {
  const vec = (n, T) => Array.from({ length: n }, () => new T());
  return {
    ...G,
    uJoints: { value: joints.tex },
    uOrigin: { value: origin },
    uLit: { value: vec(GROUPS, THREE.Vector3) }, // colour times strength of every light group (already times its gain)
    uFrom: { value: vec(GROUPS, THREE.Vector4) }, // where it comes from (room space), w: how directional
    uGlows: { value: vec(GLOWS, THREE.Vector3) },
    uArt: { value: art },
    uEnvUp: { value: new THREE.Vector3(0.2, 0.18, 0.15) },
    uEnvMid: { value: new THREE.Vector3(0.3, 0.27, 0.22) },
    uEnvDown: { value: new THREE.Vector3(0.12, 0.08, 0.05) },
    uWin: { value: new THREE.Vector4(0, 1.5, 0, -4) }, // the bright opening things reflect: centre x, y, -, z of its wall
    uWinIn: { value: new THREE.Vector4(1, 0.8, 0, 0) }, // half size, roundness
    uWinCol: { value: new THREE.Vector3() },
    uX: { value: vec(3, THREE.Vector4) }, // lamps that were not baked: place (room space), reach
    uXCol: { value: vec(3, THREE.Vector3) },
    tGlass: { value: NOTHING }, // the picture in the looking glass
    uGlassO: { value: new THREE.Vector4() }, // its lower corner, and how much of the picture is to be seen
    uGlassX: { value: new THREE.Vector3(1, 1, 0) }, // along it (x, z), one over its width; its height
    uLens: { value: new THREE.Vector2(0.4, 1.4) }, // glass and glow this close to the camera fade away
    uWake: { value: 1 },
    uTwinkle: { value: 1 },
  };
}

/** One material for a layer of a chunk. Options: two (both sides), move, detail, after (GLSL), own (uniforms). */
export function roomMaterial(u, { two = false, move = "", head = "", detail = "", after = "", own = {}, glass = false, depth = false, shadow, key, order, culled, ...rest } = {}) {
  const defines = { ...DEFINES };
  if (two) defines.TWO = 1;
  if (depth) defines.DEPTH_ONLY = 1;
  let vs = VERT,
    fs = depth ? `void main(){ gl_FragColor = vec4(1.0); }` : SURFACE_GLSL + SURFACE + head + (glass ? GLASS : GLASS_IN + FRAG);
  if (move) {
    defines.MOVE = "";
    vs = vs.replace(/#ifdef MOVE\s+MOVE\s+#endif/, move);
  }
  if (detail) {
    defines.DETAIL = "";
    fs = fs.replace(/#ifdef DETAIL\s+DETAIL\s+#endif/, detail);
  }
  if (after) {
    defines.AFTER = "";
    fs = fs.replace(/#ifdef AFTER\s+AFTER\s+#endif/, after);
  }
  return new THREE.ShaderMaterial({
    uniforms: { ...u, ...own },
    defines,
    vertexShader: GLSL_COMMON + vs,
    fragmentShader: GLSL_COMMON + GLSL_LIGHT + fs,
    side: two || depth || glass ? THREE.DoubleSide : THREE.FrontSide,
    ...(glass ? { transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor } : {}),
    ...rest,
  });
}
/** Light that is only added on top: beams, sparks, mist. Keeps the colour flag in alpha. */
export const ADD = { transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor };
export const BLEND = { transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor };
