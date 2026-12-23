// How things that stand still look: timber with knots, thatch, limewash, tiles, rope, glass and
// lamps. One shader for every building, prop and room; the kind of surface is stored per vertex.
//
// It reads the same models as the characters (src/actors/rig.js). Models built with
// tools/props/build.py also carry `aUv`: metres along the grain, metres across it, a random
// number per piece and how much the accent colour tints it. Models without it (sculpt.py) get
// their grain from the bind position.
//
// Outside, props belong to the drawing: they leave alpha alone (KEEP_ALPHA) and turn to pencil
// with the ground. With `inside` they write alpha 1 and are always in colour.
import * as THREE from "three";
import { G, GLSL_COMMON, GLSL_LIGHT, DEFINES } from "./globals.js";
import { KEEP_ALPHA } from "./flora.js";

export const LAMPS = 8;
/** Shared by every prop: snow lying on whatever faces the sky (0..1), for December. */
export const PROP_SHARED = { uSnow: { value: 0 } };

const VERT = /* glsl */ `
  attribute vec4 color, aBone, aWeight, aMat;
  #ifdef HAS_UV
    attribute vec4 aUv;
  #endif
  #ifdef INST
    attribute vec4 aI0, aI1, aI2; // position, scale | cos, sin, seed, lit | tint, slope along x
    varying vec4 vInst;
  #endif
  uniform vec4 uBones[BONES * 3]; uniform vec3 uLo; uniform float uScale, uFlex; uniform vec3 uUvMap; uniform vec2 uAnchor;
  varying vec3 vBind, vBindN, vW, vN; varying vec4 vCol, vMat, vUv;
  #ifdef VERTEX_HOOK
    VERTEX_HOOK_CODE
  #endif
  void main(){
    vec3 bp = uLo + position.xyz * uScale, bn = normal.xyz;
    int id = int(aMat.w * 255.0 + 0.5); float flex = aMat.x * uFlex;
    vBind = bp; vBindN = bn; vCol = color; vMat = aMat;
    #ifdef HAS_UV
      vUv = vec4(uUvMap.xy + aUv.xy * uUvMap.z, aUv.zw);
    #else
      vUv = vec4(0.0);
    #endif
    vec2 anchor = uAnchor;
    #ifdef INST
      anchor = aI0.xz; vInst = vec4(aI2.rgb, aI1.w);
    #endif
    float g = gustAt(anchor);
    if (flex > 0.0 && id != 27) { // cloth and paper hang in their own xy plane and wave along it
      float w = uTime * (5.5 + 2.0 * g) + anchor.x * 1.7 + vUv.z * 6.0; vec2 k = vec2(4.6, 1.7) / max(0.35, uFlex * 2.2);
      float a = flex * (0.35 + 0.65 * g) * uWind.z, s = bp.x * k.x + bp.y * k.y - w, s2 = bp.x * k.x * 1.9 - bp.y * k.y * 1.3 - w * 1.37;
      bp.z += a * (sin(s) + 0.38 * sin(s2)); bp.y -= a * 0.18 * (1.0 + sin(s * 0.5));
      float slope = a * k.x * (cos(s) + 0.72 * cos(s2));
      bn = normalize(vec3(-slope * sign(bn.z + 1e-4), bn.y - a * k.y * cos(s) * 0.6, bn.z));
    }
    #ifdef VERTEX_HOOK
      vertexHook(bp, bn, id);
    #endif
    vec3 p, n; vec4 q = vec4(bp, 1.0);
    #if BONES == 1
      p = vec3(dot(uBones[0], q), dot(uBones[1], q), dot(uBones[2], q)); n = vec3(dot(uBones[0].xyz, bn), dot(uBones[1].xyz, bn), dot(uBones[2].xyz, bn));
    #else
      ivec4 b = ivec4(aBone + 0.5) * 3; vec4 w = aWeight;
      vec4 r0 = uBones[b.x] * w.x, r1 = uBones[b.x + 1] * w.x, r2 = uBones[b.x + 2] * w.x;
      if (w.x < 0.995) {
        r0 += uBones[b.y] * w.y + uBones[b.z] * w.z + uBones[b.w] * w.w;
        r1 += uBones[b.y + 1] * w.y + uBones[b.z + 1] * w.z + uBones[b.w + 1] * w.w;
        r2 += uBones[b.y + 2] * w.y + uBones[b.z + 2] * w.z + uBones[b.w + 2] * w.w;
      }
      p = vec3(dot(r0, q), dot(r1, q), dot(r2, q)); n = vec3(dot(r0.xyz, bn), dot(r1.xyz, bn), dot(r2.xyz, bn));
    #endif
    #ifdef INST
      mat3 R = mat3(aI1.x, 0.0, -aI1.y, 0.0, 1.0, 0.0, aI1.y, 0.0, aI1.x);
      p.y += p.x * aI2.w; p = aI0.xyz + R * p * aI0.w; n = R * n;
    #endif
    if (id == 27 && flex > 0.0) { // leaves and tall flowers nod and flutter
      float t = uTime * 1.7 + vUv.z * 30.0; vec3 f = p * 1.3;
      p.xz += uWind.xy * flex * (0.25 + 0.75 * g + 0.25 * sin(t + f.x)) * uWind.z;
      p += vec3(sin(t * 1.9 + f.x + f.y), 0.6 * sin(t * 2.3 + f.z), cos(t * 1.7 + f.z + f.y)) * flex * (0.12 + 0.25 * g) * uWind.z;
    }
    #ifndef INSIDE
      hillLift(anchor, p, n);
    #endif
    vW = p; vN = normalize(n);
    gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
    #ifdef DEPTH_ONLY
      if (id == 29 || id == 7) gl_Position = vec4(0.0, 0.0, 9.0, 1.0); // fire and glass cast no shadow
    #endif
  }`;

/** Surfaces. Exported so that rooms and special props can build on them. */
export const SURFACE_GLSL = /* glsl */ `
  uniform vec3 uZenith, uHorizon;
  float Nr(vec2 p){ return texture2D(uNoise, p).r; }
  float Na(vec2 p){ return texture2D(uNoise, p).a; }
  float Nc(vec2 p){ return texture2D(uNoise, p).g; }
  vec2 turn(vec2 p, float a){ float c = cos(a), s = sin(a); return vec2(c * p.x - s * p.y, s * p.x + c * p.y); }
  // A thin line at d = 0 that never gets thinner than a pixel, only fainter.
  float lineAt(float d, float w){ float px = fwidth(d) + 1e-5, k = max(w, px * 0.9); return (1.0 - smoothstep(k * 0.45, k, abs(d))) * min(1.0, w * 1.5 / px); }
  vec3 bump(vec3 n, vec3 wp, float h){
    vec3 dx = dFdx(wp), dy = dFdy(wp), r1 = cross(dy, n), r2 = cross(n, dx); float det = dot(dx, r1);
    vec3 g = sign(det) * (dFdx(h) * r1 + dFdy(h) * r2); return normalize(abs(det) * n - g * step(1e-12, abs(det)));
  }
  // Fibres along x, a few dark ones, and knots that the fibres flow around. rgb: tone, a: height
  vec4 grainAt(vec2 uv, float seed){
    vec2 p = uv + vec2(seed * 31.7, seed * 17.3);
    vec2 cell = vec2(0.90, 0.19), g = p / cell, c = floor(g), o = hash22(c + 3.0);
    vec2 d = (fract(g) - 0.3 - 0.4 * o) * cell; float has = step(0.70, hash12(c + 11.0));
    float r = length(d * vec2(0.42, 1.0)), k = has * exp(-r * r * 1500.0);
    p.y -= d.y * k * 0.85;
    float a = Na(vec2(p.x * 0.050, p.y * 1.05)), b = Na(vec2(p.x * 0.17 + 0.37, p.y * 3.1)), m = Nr(p * vec2(0.10, 0.45));
    float f = (0.70 + 0.44 * a + 0.16 * b) * (0.90 + 0.20 * m) * (1.0 - 0.40 * smoothstep(0.43, 0.30, a));
    float ring = has * smoothstep(0.026, 0.017, r);
    vec3 t = mix(vec3(f), vec3(0.42, 0.33, 0.28) * (0.8 + 0.4 * sin(r * 800.0)), ring * 0.85);
    return vec4(t, (a * 0.6 + b * 0.4) * 0.0045);
  }
  vec4 planksAt(vec2 uv, float seed){
    const float W = 0.16, L = 2.7; float i = floor(uv.y / W), s = hash12(vec2(i, floor(seed * 97.0) + 5.0));
    float x = uv.x + s * L, j = floor(x / L), e = x - (j + 0.5) * L, f = uv.y - (i + 0.5) * W;
    float own = fract(s * 5.7 + j * 0.37); vec4 g = grainAt(uv, own);
    float seam = max(lineAt(W * 0.5 - abs(f), 0.011), lineAt(L * 0.5 - abs(e), 0.009));
    float nail = smoothstep(0.009, 0.005, length(vec2(L * 0.5 - 0.05 - abs(e), abs(f) - W * 0.28)));
    g.rgb *= mix(1.0, 0.24, seam) * (0.84 + 0.32 * fract(own * 7.3)) * mix(1.0, 0.35, nail);
    g.a -= seam * 0.004; return g;
  }
  // Limewash: brushed on by hand, year after year.
  vec4 plasterAt(vec2 uv, vec3 bp, float seed){
    float big = Nr(uv * 0.13 + seed), mid = Nr(uv * 0.55 + seed * 3.0), br = Na(turn(uv, 0.35) * vec2(0.09, 0.55)), br2 = Na(turn(uv, -0.5) * vec2(0.10, 0.62) + 0.4);
    float f = 0.90 + 0.11 * big + 0.05 * mid + 0.055 * (br + br2 - 1.0);
    vec3 t = vec3(f) * mix(vec3(0.96, 0.985, 1.02), vec3(1.025, 1.0, 0.95), smoothstep(0.35, 0.65, mid));
    float low = smoothstep(0.75, 0.05, bp.y + (Nr(uv * vec2(0.5, 0.2)) - 0.5) * 0.7); // splashes of rain and green
    t *= mix(vec3(1.0), vec3(0.74, 0.76, 0.62), low * 0.55);
    return vec4(t, (big * 0.030 + mid * 0.012 + br * 0.0012));
  }
  // Straw combed down the slope (x across, y down).
  vec4 thatchAt(vec2 uv, float seed){
    vec2 p = uv + vec2(seed * 3.1, seed * 7.0); p.x += (Nr(p * vec2(0.30, 0.17)) - 0.5) * 0.16;
    float a = Na(vec2(p.x * 0.80, p.y * 0.060)), b = Na(vec2(p.x * 2.3 + 0.3, p.y * 0.15)), w = Nr(uv * vec2(0.17, 0.11));
    float f = (0.36 + 0.70 * a + 0.58 * b) * (1.0 - 0.42 * smoothstep(0.42, 0.27, b)) * (1.0 - 0.25 * smoothstep(0.44, 0.30, a));
    vec3 t = f * mix(vec3(0.80, 0.90, 0.98), vec3(1.14, 1.02, 0.84), smoothstep(0.3, 0.7, w));
    return vec4(t, (a * 0.6 + b * 0.4) * 0.018);
  }
  vec4 tileAt(vec2 uv, float seed){
    const float W = 0.23, H = 0.33; float c = floor(uv.x / W), r = floor(uv.y / H); vec2 f = vec2(uv.x / W - c, uv.y / H - r);
    float own = hash12(vec2(c, r) + floor(seed * 57.0)); float s = sin(f.x * 6.2831 + 0.6);
    float lip = smoothstep(0.80, 0.97, f.y + s * 0.035), t = (0.80 + 0.36 * own) * (0.90 + 0.12 * s) * mix(1.0, 0.45, lip) * (0.88 + 0.24 * Na(uv * vec2(0.9, 0.5)));
    vec3 col = vec3(t) * mix(vec3(1.05, 0.95, 0.9), vec3(0.92, 1.02, 1.08), fract(own * 9.1));
    return vec4(col, s * 0.018 + (1.0 - lip) * 0.012 + f.y * 0.012);
  }
  vec4 brickAt(vec2 uv, float seed, inout vec3 alb){
    const float H = 0.078, W = 0.236; float r = floor(uv.y / H), x = uv.x / W + mod(r, 2.0) * 0.5, c = floor(x); vec2 f = vec2(x - c - 0.5, uv.y / H - r - 0.5) * vec2(W, H);
    float own = hash12(vec2(c, r) + floor(seed * 91.0)), n = Na(uv * 1.7);
    vec2 e = vec2(W, H) * 0.5 - abs(f); float m = min(e.x, e.y) + (n - 0.5) * 0.006, px = max(fwidth(uv.y), fwidth(uv.x));
    float mort = (1.0 - smoothstep(0.004, 0.0085 + px, m)) * min(1.0, 0.02 / px);
    vec3 t = vec3(0.70 + 0.55 * own) * (0.82 + 0.36 * n) * mix(vec3(1.08, 0.94, 0.88), vec3(0.95, 1.0, 1.06), fract(own * 5.3));
    float hi = max(alb.r, max(alb.g, alb.b)), hue = (hi - min(alb.r, min(alb.g, alb.b))) / max(hi, 1e-3); // sooty walls have sooty joints
    alb = mix(alb * t, mix(alb * 1.45 + 0.03, vec3(0.60, 0.53, 0.44), smoothstep(0.35, 0.6, hue)) * (0.8 + 0.4 * n), mort * 0.85);
    return vec4(vec3(1.0), (1.0 - mort) * 0.006 + n * 0.002);
  }
  vec4 strawAt(vec2 uv, float seed){
    vec2 p = uv + seed * 9.0; float a = Na(turn(p, 0.28) * vec2(0.13, 1.7)), b = Na(turn(p, -0.42) * vec2(0.15, 2.1) + 0.31), c = Na(turn(p, 1.15) * vec2(0.17, 2.0) + 0.67);
    float top = max(a, max(b * 0.97, c * 0.93)); float f = 0.30 + 1.05 * top * smoothstep(0.36, 0.66, top);
    return vec4(vec3(f) * mix(vec3(0.92, 0.94, 0.9), vec3(1.1, 1.0, 0.85), Nr(p * 0.3)), top * 0.012);
  }
  vec4 stoneAt(vec2 uv, vec3 bp, float seed){
    float big = Nr(uv * 0.21 + seed * 3.7), mid = Na(uv * 0.34 + seed), sp = texture2D(uNoise, uv * 1.3 + seed).b;
    float f = 0.60 + 0.50 * big + 0.26 * mid; f *= 1.0 - 0.10 * smoothstep(0.44, 0.30, mid);
    vec3 t = vec3(f) * mix(vec3(0.94, 0.98, 1.06), vec3(1.06, 1.0, 0.92), smoothstep(0.35, 0.65, Nr(uv * 0.4 + 0.3)));
    return vec4(t * (0.94 + 0.12 * sp), big * 0.03 + mid * 0.010);
  }
  vec4 wickerAt(vec2 uv){
    vec2 g = uv * vec2(26.0, 44.0); float row = floor(g.y), k = fract(g.x * 0.5 + 0.5 * mod(row, 2.0)); float over = sin(k * 6.2831), across = sin(fract(g.y) * 3.1416);
    float f = 0.36 + 0.50 * sqrt(max(across, 0.0)) * (0.62 + 0.38 * over) + 0.30 * Na(uv * vec2(1.5, 6.0)); return vec4(vec3(f), across * (0.004 + 0.003 * over));
  }
  vec4 barkAt(vec2 uv, float seed){
    vec2 p = uv + seed * 5.0; float a = Na(vec2(p.x * 0.10, p.y * 0.55)), b = Nr(vec2(p.x * 0.35, p.y * 1.5)); float f = 0.42 + 0.75 * a + 0.28 * b; f *= 1.0 - 0.45 * smoothstep(0.45, 0.33, a);
    return vec4(vec3(f), a * 0.02);
  }
  vec3 skyIn(vec3 r){
    vec3 c = mix(uHorizon, uZenith, pow(sat(r.y * 1.15), 0.7)); float cl = smoothstep(0.50, 0.70, Nr(r.xz / (abs(r.y) + 0.35) * 0.17 + 0.2));
    c = mix(c, uSunCol * 0.36 + uFogCol * 0.42, cl * 0.6 * smoothstep(0.0, 0.25, r.y)); return mix(uGroundCol * 0.9, c, smoothstep(-0.10, 0.08, r.y));
  }
`;

const FRAG = /* glsl */ `
  uniform sampler2D uWorldCol; uniform vec3 uAccent, uGlow; uniform vec2 uLit, uResolution; uniform vec4 uLamps[${LAMPS}]; uniform float uFill, uHint, uPale, uSnow;
  varying vec3 vBind, vBindN, vW, vN; varying vec4 vCol, vMat, vUv;
  #ifdef INST
    varying vec4 vInst;
  #endif
  // PATTERN
  uniform vec4 uPeek; uniform float uThrough;
  void main(){
    int id = int(vMat.w * 255.0 + 0.5);
    if (uThrough > 0.01) { // What stands between the camera and the one it is looking at dissolves
      vec3 a = uPeek.xyz - cameraPosition, d = vW - cameraPosition; float t = dot(d, a) / max(dot(a, a), 0.01), off = length(d - a * t), r = uPeek.w * 0.85;
      float k = smoothstep(r, r * 0.5, off + 0.001) * smoothstep(0.90, 0.78, t) * step(0.0, t) * smoothstep(-0.75, -0.35, vW.y - uPeek.y);
      k = max(k, smoothstep(1.0, 0.5, length(d))) * uThrough; if (k > 0.02 && ign(gl_FragCoord.xy) < k) discard;
    }
    vec3 n = normalize(vN), v = normalize(cameraPosition - vW);
    if (!gl_FrontFacing && (id == 26 || id == 34 || id == 36 || id == 12)) n = -n;
    vec3 alb = pow(vCol.rgb, vec3(2.2)); float ao = vCol.a, gloss = vMat.y, rim = 0.30, shine = 0.0; vec3 trans = vec3(vMat.z), emit = vec3(0.0);
    vec2 uv = vUv.xy; float seed = vUv.z, aux = vUv.w;
    #ifndef HAS_UV
      vec3 an = abs(vBindN); uv = an.y > max(an.x, an.z) ? vBind.xz : an.x > an.z ? vBind.yz : vBind.yx; aux = 0.0;
      if (id == 18 || id == 21 || id == 20 || id == 19) uv = an.y > max(an.x, an.z) ? vBind.xz : an.x > an.z ? vBind.zy : vBind.xy;
    #endif
    vec3 accent = uAccent; float lit = max(uLit.x * uNight, uLit.y);
    #ifdef INST
      accent *= vInst.rgb; if (vInst.a >= 0.0) lit = vInst.a;
    #endif
    if (id == 45) { float px = fwidth(uv.x) + 1e-4, k = abs(fract(uv.x * 0.5) - 0.5) * 2.0; alb *= mix(vec3(1.0), accent, smoothstep(0.5 - px, 0.5 + px, k)); aux = 0.0; id = vMat.x > 0.0 ? 26 : 22; }
    if (id == 15) { alb *= accent; id = 22; } else if (id != 25 && id != 28) alb *= mix(vec3(1.0), accent, aux);
    vec4 s = vec4(1.0, 1.0, 1.0, 0.0); float relief = 1.0;
    // Edges of boards and stones catch the light: found by how fast the normal turns.
    float curl = length(fwidth(vN)) / max(length(fwidth(vW)), 1e-4), edge = smoothstep(14.0, 55.0, curl);
    vec3 env = vec3(0.0);

    if (id == 16) { s = grainAt(uv, seed); alb *= 1.0 + edge * 0.34; }
    else if (id == 17) s = planksAt(uv, seed);
    else if (id == 18) { s = plasterAt(uv, vBind, seed); alb *= 1.0 + edge * 0.06; }
    else if (id == 19) {
      s = thatchAt(uv, seed); trans *= s.r; float m = smoothstep(0.56, 0.74, Nr(vBind.xz * 0.12 + vBind.y * 0.07) + 0.10 * smoothstep(0.2, -0.6, vBindN.z));
      alb = mix(alb, vec3(0.16, 0.22, 0.045), m * 0.55 * smoothstep(0.1, 0.6, vBindN.y));
    }
    else if (id == 20) { s = tileAt(uv, seed); relief = 1.4; }
    else if (id == 21) s = brickAt(uv, seed, alb);
    else if (id == 22) { // painted wood: brush marks, and bare wood where hands and weather have been
      vec4 g = grainAt(uv, seed); float br = Na(uv * vec2(0.10, 1.3) + seed); s = vec4(mix(vec3(1.0), g.rgb, 0.16) * (0.93 + 0.14 * br), g.a * 0.5);
      float worn = edge * smoothstep(0.42, 0.62, Nr(uv * vec2(0.55, 1.4) + seed * 5.0)); alb *= 1.0 + edge * 0.24; alb = mix(alb, vec3(0.42, 0.27, 0.15), worn * 0.62);
    }
    else if (id == 23) { float t = 0.5 + 0.5 * sin(6.2831 * (uv.x * 21.0 + uv.y * 3.0)); s = vec4(vec3(0.44 + 0.66 * t) * (0.84 + 0.32 * Na(uv * vec2(2.0, 1.0))), t * 0.004); }
    else if (id == 24) s = strawAt(uv, seed);
    else if (id == 14 || id == 35 || id == 40) {
      s = stoneAt(uv, vBind, seed); alb *= 1.0 + edge * 0.20;
      if (id == 40) { float c = Nc(uv * 0.32); float st = smoothstep(0.62, 0.40, c); s.rgb *= mix(0.42, 1.12, st) * (0.9 + 0.2 * Nr(uv * 0.9)); s.a = st * 0.02; }
      if (id == 35) { float m = smoothstep(0.40, 0.70, vBindN.y * 0.36 + Nr(uv * 0.33 + seed) * 0.62 + (1.0 - ao) * 0.30); alb = mix(alb * s.rgb, mix(vec3(0.07, 0.13, 0.018), vec3(0.24, 0.34, 0.05), Na(uv * 1.1)), m); s.rgb = vec3(1.0); s.a += m * 0.012 * Na(uv * 0.9); rim += m * 0.4; }
    }
    else if (id == 43) { // a piece of ground: what is painted green is the meadow of this very place, the rest is earth and rock
      float gr = smoothstep(0.0, 0.08, alb.g - alb.r * 1.04), a = Na(uv * 1.7), b = Nr(uv * 0.30); vec4 st = stoneAt(uv, vBind, seed);
      vec3 mw = texture2D(uWorldCol, worldUV(vW.xz)).rgb; if (mw.g > 0.02) alb = mix(alb, grassAlbedo(mw) * (0.70 + 0.5 * Nr(uv * 0.11 + 0.3)), gr);
      s = vec4(mix(st.rgb, vec3(0.62 + 0.40 * a + 0.30 * b), gr), mix(st.a * 0.8, a * 0.0025, gr)); rim += gr * 0.2; trans += gr * vec3(0.10, 0.14, 0.03);
    }
    else if (id == 13) { float a = Na(uv * 0.95), b = Nr(uv * 0.45); alb *= (0.55 + 0.55 * a + 0.40 * b) * mix(vec3(0.85, 0.95, 1.0), vec3(1.35, 1.15, 0.75), smoothstep(0.42, 0.75, b)); s.a = a * 0.016; rim = 0.75; }
    else if (id == 33) s = wickerAt(uv);
    else if (id == 37) s = barkAt(uv, seed);
    else if (id == 12 || id == 26 || id == 36) { float w = Na(uv * vec2(1.6, 1.6)); s.rgb = vec3(0.92 + 0.16 * w); }
    else if (id == 5) { vec2 k = uv * vec2(26.0, 34.0); float z = abs(fract(k.x) - 0.5), q = abs(fract(k.y + z * 1.1) - 0.5) * 2.0; s.rgb = vec3(0.68 + 0.44 * smoothstep(0.05, 0.75, q) * smoothstep(0.02, 0.16, z)); }
    else if (id == 34) { // Dannebrog: x 0..1 from the pole, y 0..1 from the top
      vec2 q = uv * vec2(37.0, 28.0), px = fwidth(q) + 1e-4; vec2 c = smoothstep(px, -px, abs(q - vec2(14.0, 14.0)) - 2.0); float w = Na(uv * vec2(1.3, 1.0));
      alb = mix(vec3(0.62, 0.010, 0.022), vec3(0.86, 0.83, 0.76), max(c.x, c.y)) * (0.92 + 0.16 * w);
    }
    else if (id == 27) { float mid = lineAt(uv.y, 0.006); s.rgb = vec3(0.86 + 0.30 * Na(uv * 1.5 + seed)) * mix(vec3(1.0), vec3(1.28, 1.2, 0.95), mid * 0.7) * mix(vec3(1.10, 1.0, 0.8), vec3(0.88, 1.0, 1.05), seed); rim = 0.4;
      if (gloss > 0.0) { vec4 L = uLamps[1]; emit += (alb * vec3(1.7, 1.0, 0.8) + vec3(0.016, 0.007, 0.002)) * L.rgb * gloss * 1.35 * (L.w < 0.0 ? lit : L.w); gloss = 0.0; } // how close the candles are (the Christmas tree)
    }
    else if (id == 31) { float a = Nr(uv * 0.4 + seed), sp = step(0.93, texture2D(uNoise, uv * 1.4 + floor(cameraPosition.xz) * 0.13).b); s.rgb = mix(vec3(0.86, 0.93, 1.04), vec3(1.04, 1.02, 1.0), a); emit += uSunCol * sp * 0.35 * smoothstep(12.0, 2.0, distance(vW, cameraPosition)) * ao; s.a = a * 0.02; rim = 0.6; }
    else if (id == 38) { float a = Na(uv * 2.4), b = Nr(uv * 0.6); s = vec4(vec3(0.82 + 0.24 * a + 0.14 * b), a * 0.004); }
    else if (id == 39) { float a = Nr(uv * vec2(0.6, 0.25) + seed), f = Na(uv * vec2(0.25, 1.6)); s = vec4(vec3(0.86 + 0.20 * a + 0.10 * f) * mix(vec3(1.05, 0.97, 0.95), vec3(0.97, 1.02, 1.05), a), 0.0); rim = 0.6; }
    else if (id == 41) { // Storsugeren's bag. uv: once round, bottom to top. uGlow: how full, how restless
      float t = uTime * (0.016 + 0.034 * uGlow.g); vec2 p = vec2(uv.x, uv.y * 0.9);
      vec2 q = vec2(Nr(p * vec2(1.0, 0.8) + vec2(t, -t * 1.7)), Nr(p * vec2(1.0, 0.8) + vec2(0.37 - t * 0.8, 0.51 + t)));
      vec2 r = vec2(Nr(p * vec2(1.0, 0.9) + 0.35 * q + vec2(t * 1.3, -t)), Nr(p * vec2(1.0, 0.9) + 0.35 * q + vec2(0.71, 0.19 - t * 1.6)));
      float h = Nr(p * vec2(1.0, 0.7) + 0.55 * (r - 0.5) + vec2(-t, t * 0.6)), hue = h * 2.1 + q.x * 1.5 + uv.y * 0.35 + t * 3.0;
      vec3 all = pow(0.5 + 0.5 * cos(6.2831 * (hue + vec3(0.0, 0.34, 0.67))), vec3(2.1)) * 0.95 + 0.012; float vein = smoothstep(0.055, 0.0, abs(fract(h * 4.0 + r.x * 1.6) - 0.5));
      all = mix(all, vec3(1.0, 0.94, 0.80), vein * 0.75); float k = smoothstep(-0.02, 0.07, uGlow.r * 1.12 - uv.y + (q.y - 0.5) * 0.22);
      float seam = smoothstep(0.035, 0.0, abs(fract(uv.x * 10.0 + 0.5) - 0.5)); alb = mix(vec3(0.20, 0.20, 0.23) * (0.85 + 0.3 * r.y), all, k) * (1.0 - 0.45 * seam); trans = alb * 0.7; emit = alb * k * (0.10 + 0.45 * uNight); rim = 0.8;
    }
    #ifdef PATTERN
      alb = pattern(alb, vBind, vBindN, id, uv, seed);
    #endif
    alb *= s.rgb;
    if (s.a != 0.0) n = bump(n, vW, s.a * relief);
    float under = 1.0;
    #ifndef INSIDE
      float fallen = max(uSnow, winterAt(vW.xz));
      if (fallen > 0.001 && id != 29 && id != 28 && id != 30) {
        float k = smoothstep(0.42, 0.62, n.y + (Nr(vW.xz * 0.31) - 0.5) * 0.5) * fallen * smoothstep(0.35, 0.75, ao);
        alb = mix(alb, vec3(0.86, 0.90, 0.97), k); n = normalize(mix(n, vec3(0.0, 1.0, 0.0), k * 0.5)); rim += k * 0.3; gloss *= 1.0 - k;
      }
      under = cloudShadow(vW.xz);
    #endif
    float sh = sunShadow(vW + n * (id == 19 ? 0.12 : 0.02), n) * under, ndv = sat(dot(n, v));
    vec3 c;
    if (id == 6) {
      vec3 r = reflect(-v, n); env = skyIn(r); float br = Na(uv * vec2(0.3, 2.2)); alb *= 0.86 + 0.28 * br;
      c = alb * (env * 1.15 + uSunCol * 0.38 * sh * sat(dot(n, uSunDir)) + uSkyCol * 0.22) + uSunCol * pow(sat(dot(r, uSunDir)), 40.0) * 1.5 * sh * (0.3 + 0.7 * gloss) + pointLights(vW, n) * alb;
      c *= 0.35 + 0.65 * ao;
    } else if (id == 25) { // x -1..1 across the window, y 0..1 up, aux: how far the curtains are drawn
      vec3 r = reflect(-v, n), T = normalize(cross(vec3(0.0, 1.0, 0.0), n) + 1e-5); vec2 par = vec2(dot(v, T), v.y) / max(ndv, 0.3);
      vec2 q = uv, b = q - par * vec2(0.42, 0.30); float on = lit * (0.82 + 0.36 * seed);
      float bulb = smoothstep(1.25, 0.0, length((b - vec2(0.12, 0.58)) * vec2(0.75, 1.15)));
      vec3 room = mix(vec3(0.020, 0.024, 0.036), vec3(0.085, 0.060, 0.040), bulb) + vec3(0.05, 0.035, 0.02) * lineAt(b.y - 0.52, 0.03) * step(abs(b.x), 0.8);
      vec3 warm = mix(vec3(0.95, 0.34, 0.07), vec3(1.35, 0.82, 0.36), bulb);
      float hem = 1.02 - aux * (0.62 - 0.30 * (1.0 - q.y) * (1.0 - q.y)), fold = 0.5 + 0.5 * sin(q.x * 31.0 + seed * 40.0 + q.y * 1.2), cur = aux > 0.01 ? smoothstep(hem - 0.03, hem, abs(q.x)) : 0.0;
      vec3 cloth = vec3(0.66, 0.61, 0.54) * (0.62 + 0.38 * fold);
      vec3 day = mix(room, cloth * 0.40, cur) * (uSkyCol * 0.85 + uSunCol * 0.42 * sh + 0.10), night = mix(warm * (0.75 + 0.35 * bulb), cloth * vec3(1.35, 0.85, 0.45) * (0.75 + 0.5 * bulb), cur);
      env = skyIn(r); float fr = 0.20 + 0.72 * pow(1.0 - ndv, 3.0), g = q.x * 0.55 + q.y + par.x * 0.10 - 0.62 - seed * 0.2;
      float glint = (smoothstep(0.10, 0.085, abs(g)) + 0.8 * smoothstep(0.035, 0.022, abs(g - 0.20))) * (1.0 - 0.7 * on);
      c = mix(day, env * (0.55 + 0.45 * under), fr * (1.0 - 0.6 * on)) + (uSkyCol * 0.16 + uSunCol * 0.07) * glint + night * on * 1.25; c *= 0.55 + 0.45 * ao;
      c += uSunCol * pow(sat(dot(r, uSunDir)), 180.0) * 2.0 * sh;
    } else if (id == 42) { // things behind a window: dim by day, lamplit when it is lit
      float up = 0.55 + 0.45 * n.y; alb *= 0.94 + 0.12 * Na(uv * 0.8);
      c = alb * (0.45 + 0.55 * ao) * (uSkyCol * (0.62 + 0.45 * up) + uSunCol * (0.20 + 0.34 * sh * sat(dot(n, uSunDir)))) * (1.0 - 0.6 * lit) + alb * (0.35 + 0.65 * ao) * vec3(2.3, 1.25, 0.48) * (0.55 + 0.6 * up) * lit;
    } else if (id == 30) {
      vec2 w = vW.xz; float t = uTime * 0.03, a = Nr(w * 0.55 + t), a2 = Nr(w * 0.8 - t * 1.3); n = normalize(vec3((a - 0.5) * 0.22, 1.0, (a2 - 0.5) * 0.22)); vec3 r = reflect(-v, n); r.y = abs(r.y);
      float fr = 0.04 + 0.90 * pow(1.0 - sat(dot(n, v)), 4.0); c = mix(alb * (uSunCol * 0.6 * sh + uSkyCol * 0.8), skyIn(r), fr) + uSunCol * pow(sat(dot(r, uSunDir)), 240.0) * 3.0 * sh + pointLights(vW, n) * 0.3;
    } else if (id == 29) { // x -1..1, y 0..1: a flame
      float t = uTime * 1.5 + seed * 9.0, w = (Nr(vec2(uv.x * 0.10 + seed, uv.y * 0.16 - t * 0.35)) - 0.5) * 1.5 * uv.y; float r = abs(uv.x + w * 0.8) / max(1e-3, (1.0 - pow(uv.y, 1.35)) * smoothstep(-0.05, 0.22, uv.y));
      float on = 1.0; if (aux > 0.02) { float w4 = uLamps[min(int(aux * 15.0 + 0.5), ${LAMPS - 1})].w; on = w4 < 0.0 ? smoothstep(0.05, 0.5, lit) : sat(w4); } // a candle that belongs to a lamp
      if (r > 1.0 || uv.y > on) discard; float heat = (1.0 - r * r) * (1.0 - uv.y * 0.75); c = mix(vec3(1.9, 0.22, 0.02), vec3(2.6, 1.25, 0.18), smoothstep(0.10, 0.45, heat)); c = mix(c, vec3(3.0, 2.5, 1.3), smoothstep(0.45, 0.85, heat)); c *= alb * 1.1;
    } else {
      if (id == 32) { env = skyIn(reflect(-v, n)); float cr = smoothstep(0.05, 0.0, abs(Nr(uv * 0.35 + seed) - 0.5)); alb = mix(alb, vec3(0.9, 0.97, 1.0), cr * 0.5); gloss = max(gloss, 0.6); rim = 0.9; trans = vec3(0.5, 0.75, 0.9); }
      c = storyLight(alb, n, v, vW, ao, sh, gloss, trans, rim) + alb * uFill * ao;
      if (id == 32) c += (env * 0.35 + uSkyCol * 0.25) * pow(1.0 - ndv, 2.0) + alb * uSkyCol * 0.25;
      if (id == 28) {
        int k = int(aux * 15.0 + 0.5); vec4 L = uLamps[min(k, ${LAMPS - 1})]; float a = L.w < 0.0 ? lit : L.w; float core = 0.55 + 0.75 * pow(ndv, 1.5);
        c = mix(c, L.rgb * core * (0.35 + alb), sat(a)) + L.rgb * alb * max(0.0, a - 1.0); shine = sat(a);
      }
      if (id == 8) c = mix(c, alb * uGlow, sat(max(uGlow.r, max(uGlow.g, uGlow.b))));
    }
    c += id == 27 || id == 41 ? emit : emit * (0.3 + 0.7 * sh);
    if (id == 41) c += skyIn(reflect(-v, n)) * (0.05 + 0.7 * pow(1.0 - ndv, 3.0));
    if (uPale > 0.001 && id != 28 && id != 41) c = mix(c, pow(max(c, vec3(0.0)), vec3(0.62)) * 1.05, uPale);
    if (uHint > 0.001) c += vec3(1.0, 0.72, 0.28) * uHint * (0.10 + 0.9 * pow(1.0 - ndv, 2.0)) * (0.65 + 0.35 * sin(uTime * 4.0));
    #ifdef INSIDE
      gl_FragColor = vec4(c, 1.0);
    #else
      vec3 seen = applyFog(c, vW); if (id == 28) seen = mix(seen, c, 0.6 * shine); // lamps are seen through mist
      gl_FragColor = vec4(seen, 1.0);
    #endif
  }`;

// Clear glass: only what it reflects. Drawn last, leaves the drawing's alpha and depth alone.
const GLASS_F = /* glsl */ `
  uniform vec3 uAccent, uGlow; uniform vec2 uLit; uniform vec4 uLamps[${LAMPS}]; varying vec3 vBind, vBindN, vW, vN; varying vec4 vCol, vMat, vUv;
  void main(){
    vec3 n = normalize(vN), v = normalize(cameraPosition - vW); if (dot(n, v) < 0.0) n = -n;
    if (int(vMat.w * 255.0 + 0.5) == 44) { // a beam of light in the evening air: x -1..1 across, y 0..1 away from the lamp
      float on = uGlow.r, w = pow(sat(1.0 - abs(vUv.x)), 1.6) * pow(1.0 - vUv.y, 1.4) * smoothstep(0.0, 0.04, vUv.y); w *= 0.75 + 0.5 * texture2D(uNoise, vW.xz * 0.02 + vec2(uTime * 0.01, vW.y * 0.03)).r;
      gl_FragColor = vec4(vec3(2.2, 1.75, 1.0), w * on * vMat.z); return;
    }
    if (int(vMat.w * 255.0 + 0.5) == 47) { // the glow round lamp aux*15, stronger the more air there is in between: x and y -1..1
      vec4 L = uLamps[min(int(vUv.w * 15.0 + 0.5), ${LAMPS - 1})]; float far = smoothstep(90.0, 300.0, length(vW - cameraPosition)), w = pow(sat(1.0 - length(vUv.xy)), 2.2);
      gl_FragColor = vec4(L.rgb * 1.25 + vec3(0.2, 0.1, 0.0), w * min(1.0, 0.03 + 0.30 * uNight + 0.9 * far) * sat(L.w < 0.0 ? max(uLit.x * uNight, uLit.y) : L.w)); return;
    }
    if (int(vMat.w * 255.0 + 0.5) == 46) { // air on its way in: x 0..1 round, y 0..1 outwards, strength uGlow.b
      float a = Na(vec2(vUv.x * 5.0 + vUv.z, vUv.y * 0.22 + uTime * 0.9)), b = Na(vec2(vUv.x * 9.0 - vUv.z, vUv.y * 0.30 + uTime * 1.35)), k = smoothstep(0.56, 0.74, a) + 0.7 * smoothstep(0.60, 0.76, b);
      gl_FragColor = vec4(uSkyCol * 0.5 + uSunCol * 0.35, sat(k) * uGlow.b * 0.55 * smoothstep(0.0, 0.10, vUv.y) * pow(1.0 - vUv.y, 0.8)); return;
    }
    float ndv = sat(dot(n, v)), fr = 0.05 + 0.85 * pow(1.0 - ndv, 3.0); vec3 r = reflect(-v, n); vec3 tint = pow(vCol.rgb, vec3(2.2)) * mix(vec3(1.0), uAccent, vUv.w);
    float sh = sunShadow(vW + n * 0.02, n); float g = vUv.x * 0.7 + vUv.y * 1.2 + dot(v, vec3(0.3, 0.2, -0.3)) + vUv.z; float gl = smoothstep(0.16, 0.13, abs(fract(g * 0.8) - 0.5)) * 0.10;
    float hot = pow(sat(dot(r, uSunDir)), 140.0) * sh; vec3 c = skyIn(r) * tint; c = c * (fr + gl) + uSunCol * hot * 2.5; float a = sat(fr + gl + hot);
    vec3 body = tint * (uSkyCol * 0.5 + uSunCol * 0.4 * sh); c += body * vMat.z; a = sat(a + vMat.z);
    gl_FragColor = vec4(applyFog(c / max(a, 1e-3), vW), a);
  }`;
const GLASS_BLEND = { transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor };

const col = (c) => (c?.isColor ? c.clone() : new THREE.Color(c));
/** The smallest of a few array sizes, so that all props share a handful of compiled programs. */
const bones = (n) => [1, 8, 24, 48, 80].find((k) => k >= n) ?? n;

/**
 * Materials for one prop (or one instanced set). Uniforms are its own; programs are shared.
 * opts: inside, instanced, accent, lit, glow, fill, pattern (GLSL: vec3 pattern(vec3 alb, vec3 bindPos,
 *       vec3 bindNormal, int id, vec2 uv, float seed)), vertexHook (GLSL: void vertexHook(inout vec3 p, inout vec3 n, int id)),
 *       uniforms (for those), side
 */
export function propMaterials(data, { inside = false, instanced = false, accent = "#ffffff", lit = null, glow = null, fill = 0.03, pattern = "", vertexHook = "", uniforms = {}, side = THREE.DoubleSide } = {}) {
  const B = bones(data.joints.length || 1);
  const u = {
    ...G,
    ...PROP_SHARED,
    uBones: { value: new Float32Array(B * 12) },
    uLo: { value: new THREE.Vector3(...data.lo) },
    uScale: { value: data.scale },
    uFlex: { value: data.fur || 0 },
    uUvMap: { value: new THREE.Vector3(...(data.uv ?? [0, 0, 1])) },
    uAnchor: { value: new THREE.Vector2(1e5, 1e5) },
    uAccent: { value: col(accent) },
    uGlow: { value: glow ? col(glow) : new THREE.Color(1.6, 1.5, 1.2) },
    uLit: { value: new THREE.Vector2(lit === null ? 1 : 0, lit ?? 0) },
    uLamps: { value: Array.from({ length: LAMPS }, () => new THREE.Vector4(2.4, 1.5, 0.62, -1)) },
    uFill: { value: fill },
    uPale: { value: 0 }, // 1 = greys lifted so that something dark still reads as a pencil drawing
    uHint: { value: 0 },
    ...uniforms,
  };
  for (let i = 0; i < B; i++) u.uBones.value.set([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0], i * 12);
  const defines = { ...DEFINES, BONES: B };
  if (data.geometry.attributes.aUv) defines.HAS_UV = 1;
  if (instanced) defines.INST = 1;
  if (inside) defines.INSIDE = 1;
  if (pattern) defines.PATTERN = 1;
  if (vertexHook) defines.VERTEX_HOOK = 1;
  const vert = GLSL_COMMON + VERT.replace("VERTEX_HOOK_CODE", vertexHook);
  const blend = inside ? { blending: THREE.NoBlending } : KEEP_ALPHA;
  const main = new THREE.ShaderMaterial({ uniforms: u, defines, vertexShader: vert, fragmentShader: GLSL_COMMON + GLSL_LIGHT + SURFACE_GLSL + FRAG.replace("// PATTERN", pattern), side, ...blend });
  const depth = new THREE.ShaderMaterial({ uniforms: u, defines: { ...defines, DEPTH_ONLY: 1 }, vertexShader: vert, fragmentShader: `void main(){ gl_FragColor = vec4(1.0); }`, side });
  const glass = () => new THREE.ShaderMaterial({ uniforms: u, defines, vertexShader: vert, fragmentShader: GLSL_COMMON + GLSL_LIGHT + SURFACE_GLSL + GLASS_F, side, ...GLASS_BLEND });
  /** The same surface, but never turned into pencil. */
  const bright = () => new THREE.ShaderMaterial({ uniforms: u, defines, vertexShader: vert, fragmentShader: main.fragmentShader, side, blending: THREE.NoBlending });
  return { u, main, depth, glass, bright };
}
