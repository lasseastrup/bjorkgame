// Uniforms shared by reference between every material, plus the GLSL that uses them.
// Changing G.<name>.value once per frame relights the entire world.
import * as THREE from "three";

const v2 = (x = 0, y = 0) => new THREE.Vector2(x, y);
const v3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const v4 = (x = 0, y = 0, z = 0, w = 0) => new THREE.Vector4(x, y, z, w);
const col = (c) => new THREE.Color(c);

export const POINT_LIGHTS = 4;
export const PUSHERS = 5;
export const HOLES = 10;
export const BOOMS = 3;

export const G = {
  uTime: { value: 0 },
  uStill: { value: new THREE.Vector4(0, 0, 0, 0) }, // where time stands still: centre x and z, how far out, how golden (see game/flow.js)
  uStillEdge: { value: 0 },
  uAlive: { value: Array.from({ length: 14 }, () => new THREE.Vector4(0, 0, 0, 0)) }, // those whom it does not concern: middle, how far they reach
  uSunDir: { value: v3(0.4, 0.7, 0.3).normalize() },
  uSunCol: { value: col("#ffe2b0") },
  uSkyCol: { value: col("#9cc7e8") },
  uGroundCol: { value: col("#6f7a4a") },
  uFogCol: { value: col("#bcd9e6") },
  uFogSunCol: { value: col("#ffe9c4") },
  uFog: { value: v4(0.0035, 0.035, 0, 0.94) }, // density, height falloff, base height, max
  uZenith: { value: col("#3f8fd8") },
  uHorizon: { value: col("#bfe0ee") },
  uWind: { value: v4(0.8, 0.6, 1, 0.5) }, // dir xz, strength, gust
  uNoise: { value: null }, // R fbm, G cells, B white, A fine fbm (tiles)
  uHeightTex: { value: null },
  uNormalTex: { value: null },
  uWorldCol: { value: null },
  uSplatA: { value: null },
  uSplatB: { value: null },
  uRestore: { value: null },
  uWave: { value: v4(0, 0, -100, 0) }, // x, z, radius, strength
  uCloudShade: { value: 0.45 },
  uShadowN: { value: null },
  uShadowF: { value: null },
  uShadowMatN: { value: new THREE.Matrix4() },
  uShadowMatF: { value: new THREE.Matrix4() },
  uShadowInfo: { value: v4(1 / 1024, 1 / 1024, 1, 0) }, // texel near, texel far, strength, unused
  uPlayer: { value: v4(0, 0, 0, 7) }, // position, radius of the circle of colour
  uPush: { value: Array.from({ length: PUSHERS }, () => v4(0, -999, 0, 0)) },
  uHoles: { value: Array.from({ length: HOLES }, () => v4(0, -999, 0, 0)) }, // holes somebody has dropped (see game/holes.js): x, y, z, how far out
  uHoleN: { value: 0 },
  uBeat: { value: v4(0, 0, 1, 0) }, // everything dances (see game/dance.js): how much, where in the music (beats), and which way is sideways: x, z
  uBoom: { value: Array.from({ length: BOOMS }, () => v4(0, 0, 0, 0)) }, // a stroke on a large drum runs out over the land in a ring: x, z, how far it has come, how hard
  uShake: { value: v4(0, 0, 0, 0) }, // x, z, how hard: the tree somebody is shaking
  uPointPos: { value: Array.from({ length: POINT_LIGHTS }, () => v4(0, -999, 0, 1)) },
  uPointCol: { value: Array.from({ length: POINT_LIGHTS }, () => col(0)) },
  uHill: { value: new THREE.Matrix4() },
  uHillOn: { value: 0 },
  uResolution: { value: v2(1, 1) },
  uCamRight: { value: v3(1, 0, 0) },
  uClouded: { value: 0 }, // 1 = nothing but rain clouds above
  uRain: { value: v4(0, 0, 0, 0) }, // how hard it rains, how wet the ground is, how much of it falls as snow, how much of a rainbow lies in the puddles
  uPortrait: { value: col(0) }, // a soft lamp beside the camera that only falls on faces
  uPortraitDir: { value: v3(0, 0, 1) },
  uPeek: { value: v4(0, 0, 0, 0) }, // what the camera is looking at, and how much air it needs: leaves give way
  uThrough: { value: 0 }, // 1: walls and posts in between dissolve as well (while it looks at somebody)
  uNight: { value: 0 },
  uWinter: { value: v4(0, 0, 0, 0) }, // x, z, radius, how deep: the snow of Christmas Eve
};

export const WORLD_SIZE = 512;
export const HILL_R = 27.5; // the piece of ground that rides on the giant's head

export const GLSL_COMMON = /* glsl */ `
// A triangle that only just touches a pixel is asked for its colour in the middle of that pixel, outside
// itself, and answers with a guess: whiter than white, or darker than nothing. Seen from a moving camera
// that is glitter. So everything that is handed from corner to corner is read inside the triangle.
#undef varying
#ifdef attribute
  #define varying centroid out
#else
  #define varying centroid in
#endif
#define SIZE 512.0
#define HILL_R ${HILL_R.toFixed(1)}
uniform float uTime; uniform vec4 uWind; uniform sampler2D uNoise;
uniform sampler2D uRestore; uniform vec4 uWave; uniform vec4 uPlayer;
uniform mat4 uHill; uniform float uHillOn; uniform float uNight; uniform vec4 uPush[${PUSHERS}];
uniform vec4 uHoles[${HOLES}]; uniform float uHoleN;
// 0 in a hole that somebody has dropped .. 1 well clear of it. a, b: from where to where, 1 = the edge
float offHoles(vec3 p, float a, float b){
  float k = 1.0; if (uHoleN < 0.5) return k;
  for (int i = 0; i < ${HOLES}; i++) { vec3 d = p - uHoles[i].xyz; if (abs(d.y) < 2.0) k = min(k, smoothstep(uHoles[i].w * a, uHoles[i].w * b, length(d.xz))); }
  return k;
}
uniform vec4 uWinter;
float winterAt(vec2 xz){ return uWinter.w * smoothstep(uWinter.z, uWinter.z - 9.0, distance(xz, uWinter.xy)); }
float sat(float x){ return clamp(x, 0.0, 1.0); }
vec3 sat(vec3 x){ return clamp(x, 0.0, 1.0); }
vec2 worldUV(vec2 xz){ return xz / SIZE + 0.5; }
// Beyond the edge of the map the sea takes the colour of the coast it lies in front of
float restoreAt(vec2 xz){ xz *= min(1.0, 250.0 / max(max(abs(xz.x), abs(xz.y)), 1.0)); return texture2D(uRestore, worldUV(xz)).r; }
vec3 grassAlbedo(vec3 c){ c = pow(c, vec3(2.1)); float l = dot(c, vec3(0.3, 0.6, 0.1)); return mix(vec3(l), c, 0.86) * vec3(0.98, 0.86, 1.0); }
// How awake the ground is here: painted for good, or inside the hero's circle of colour.
float aliveAt(vec2 xz){ return max(restoreAt(xz), smoothstep(uPlayer.w * 1.02, uPlayer.w * 0.62, distance(xz, uPlayer.xz)) * step(0.01, uPlayer.w)); }
float hash12(vec2 p){ vec3 p3 = fract(vec3(p.xyx) * 0.1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
// A point of light, never smaller than the picture can show: it would jump from pixel to pixel as soon as the camera
// turns. It gets dimmer instead. px: how big a pixel is, in the same measure as r and size.
float spark(float r, float size, float px){ float w = max(size, 1.7 * px); return smoothstep(w, 0.0, r) * pow(size / w, 1.4); }
vec2 hash22(vec2 p){ vec3 p3 = fract(vec3(p.xyx) * vec3(.1031,.1030,.0973)); p3 += dot(p3, p3.yzx+33.33); return fract((p3.xx+p3.yz)*p3.zy); }
// Rides the top of the hill along with the giant.
void hillLift(vec2 anchor, inout vec3 p, inout vec3 n){
  if (uHillOn > 0.5 && dot(anchor, anchor) < HILL_R * HILL_R) { p = (uHill * vec4(p, 1.0)).xyz; n = mat3(uHill) * n; }
}
uniform vec4 uBeat; uniform vec4 uBoom[${BOOMS}];
// The rings of a drum, where they pass. xy: which way they push, z: how hard
vec3 boomAt(vec2 xz){
  vec3 o = vec3(0.0);
  for (int i = 0; i < ${BOOMS}; i++) if (uBoom[i].w > 0.002) {
    vec2 d = xz - uBoom[i].xy; float l = length(d), e = (l - uBoom[i].z) / 2.8, w = uBoom[i].w * exp(-e * e);
    o += vec3(d / max(l, 0.1) * e * 1.6, 1.0) * w;
  }
  return o;
}
// From side to side in time with the music. Whoever stands further away is a little behind, and so is whoever is tall, further up
float beatAt(vec2 xz, float up){ return sin(3.14159 * (uBeat.y - 0.012 * distance(xz, uPlayer.xz)) - up); }
// Whatever stands on the ground at a foot dances: hips to one side, knees bent on the beat, as if it had a hose for a spine
void danceAt(vec3 foot, inout vec3 p, inout vec3 n, float hop){
  vec3 o = boomAt(foot.xz); float h = max(p.y - foot.y, 0.0);
  if (uBeat.x > 0.002) {
    float s = beatAt(foot.xz, min(h, 10.0) * 0.21), b = beatAt(foot.xz, 0.0); b *= b;
    p.xz += uBeat.zw * s * uBeat.x * 1.45 * (1.0 - exp(-0.15 * h));
    p.y += uBeat.x * ((b - 0.4) * min(h, 9.0) * 0.12 + b * hop);
    n.xz -= uBeat.zw * s * uBeat.x * 0.14 * n.y;
  }
  p.xz += o.xy * min(h, 5.0) * 0.10; p.y += o.z * (0.10 * min(h, 7.0) + 1.6 * hop);
}
// Large rolling gusts that travel over the landscape, plus a small flutter.
float gustAt(vec2 xz){
  vec2 q = xz * 0.0125 - uWind.xy * uTime * 0.085;
  float g = texture2D(uNoise, q).r * 0.65 + texture2D(uNoise, q * 2.7 + 0.37).r * 0.35;
  return smoothstep(0.32, 0.78, g);
}
`;

// Rain on still water and in puddles. xy: slope, z: the bright edge of the rings. px: how big a pixel is, in metres.
export const GLSL_RAIN = /* glsl */ `
uniform vec4 uRain;
vec3 rainRings(vec2 p, float px){
  vec3 o = vec3(0.0); float seen = smoothstep(0.035, 0.012, px) * uRain.x * (1.0 - uRain.z); if (seen < 0.01) return o;
  for (int i = 0; i < 2; i++) {
    vec2 q = p * (i == 0 ? 1.7 : 2.6) + float(i) * 17.3, c = floor(q), f = q - c;
    float h = hash12(c + float(i) * 7.0), t = uTime * (1.1 + 0.6 * h) + h * 9.0, k = floor(t), a = t - k;
    if (hash12(c * 1.7 + k * 0.73) > 0.25 + 0.55 * uRain.x) continue;
    vec2 d = f - 0.3 - 0.4 * hash22(c + k * 3.1); float l = length(d), w = (l - 0.03 - a * 0.26) / 0.05, e = exp(-w * w) * (1.0 - a) * (1.0 - a);
    o.xy += d / max(l, 1e-3) * e * sin(w * 2.0 + 1.0); o.z += e;
  }
  return o * seen;
}
`;

/**
 * What stands between the camera and the one it is looking at is torn away. For fragments of solid things,
 * after GLSL_LIGHT. What is left goes into alpha, for materials with alphaToCoverage; the others cut in the middle.
 */
export const GLSL_ASIDE = /* glsl */ `
uniform vec4 uPeek; uniform float uThrough;
float stepAside(vec3 p){
  if (uThrough < 0.01) return 1.0;
  vec3 a = uPeek.xyz - cameraPosition, d = p - cameraPosition; float t = dot(d, a) / max(dot(a, a), 0.01), off = length(d - a * t), r = uPeek.w * 0.85;
  float inside = min(min(r * 0.75 - off, (0.84 - t) * length(a)), p.y - uPeek.y + 0.55); if (t < 0.0) inside = -1.0;
  float e = hole(p, max(inside, 0.75 - length(d))); return sat(0.5 - e / max(fwidth(e), 1e-4));
}
`;

export const GLSL_LIGHT = /* glsl */ `
uniform vec3 uSunDir, uSunCol, uSkyCol, uGroundCol, uFogCol, uFogSunCol, uPortrait, uPortraitDir; uniform vec4 uFog;
uniform highp sampler2DShadow uShadowN; uniform highp sampler2DShadow uShadowF;
uniform mat4 uShadowMatN, uShadowMatF; uniform vec4 uShadowInfo; uniform float uCloudShade;
uniform vec4 uPointPos[${POINT_LIGHTS}]; uniform vec3 uPointCol[${POINT_LIGHTS}];
#ifndef IN_VERTEX
// A soft, even edge from a few taps placed between the texels, after Ignacio Castaño. There is no noise in
// it, so a shadow lies still on the ground when the camera moves instead of crawling with grain.
float shadowTap(highp sampler2DShadow m, vec3 c, float texel){
  vec2 uv = c.xy / texel, b = floor(uv + 0.5), s = uv + 0.5 - b; b = (b - 0.5) * texel;
  #define TAP(x, y) texture(m, vec3(x, y, c.z))
  #if SHADOW_TAPS > 9
    vec2 w0 = 6.0 - 5.0 * s, w1 = 28.0 - 11.0 * s, w2 = 17.0 + 11.0 * s, w3 = 1.0 + 5.0 * s;
    vec2 a0 = b + ((5.0 - 4.0 * s) / w0 - 3.0) * texel, a1 = b + ((16.0 - 4.0 * s) / w1 - 1.0) * texel, a2 = b + ((5.0 + 7.0 * s) / w2 + 1.0) * texel, a3 = b + (s / w3 + 3.0) * texel;
    #define ROW(y) (w0.x * TAP(a0.x, y) + w1.x * TAP(a1.x, y) + w2.x * TAP(a2.x, y) + w3.x * TAP(a3.x, y))
    return (w0.y * ROW(a0.y) + w1.y * ROW(a1.y) + w2.y * ROW(a2.y) + w3.y * ROW(a3.y)) / 2704.0;
  #elif SHADOW_TAPS > 4
    vec2 w0 = 4.0 - 3.0 * s, w2 = 1.0 + 3.0 * s, a0 = b + ((3.0 - 2.0 * s) / w0 - 2.0) * texel, a1 = b + (3.0 + s) / 7.0 * texel, a2 = b + (s / w2 + 2.0) * texel;
    #define ROW(y) (w0.x * TAP(a0.x, y) + 7.0 * TAP(a1.x, y) + w2.x * TAP(a2.x, y))
    return (w0.y * ROW(a0.y) + 7.0 * ROW(a1.y) + w2.y * ROW(a2.y)) / 144.0;
  #else
    vec2 w0 = 3.0 - 2.0 * s, w1 = 1.0 + 2.0 * s, a0 = b + ((2.0 - s) / w0 - 1.0) * texel, a1 = b + (s / w1 + 1.0) * texel;
    #define ROW(y) (w0.x * TAP(a0.x, y) + w1.x * TAP(a1.x, y))
    return (w0.y * ROW(a0.y) + w1.y * ROW(a1.y)) / 16.0;
  #endif
  #undef ROW
  #undef TAP
}
// Whatever has to give way is torn off like paper, along one clean and wavy edge that belongs to the thing
// itself. Dots that belong to the screen would glitter as soon as anybody moves.
// k: 0 whole .. 1 gone. Above zero is torn away.
float tear(vec3 p, float k){
  float w = 0.5; if (k > 0.05 && k < 0.95) { vec3 q = p * 0.42; w = 0.5 * (textureLod(uNoise, q.xy + q.z * 0.63, 1.0).r + textureLod(uNoise, q.zy + q.x * 0.57 + 0.4, 1.0).r); }
  return k - 0.5 + (w - 0.5) * 0.9;
}
// The same for something smooth that gets a hole. inside: metres from the edge of the hole, above zero is gone. The
// waves are never steeper than the hole itself, so there is one edge and no loose scraps in the air.
float hole(vec3 p, float inside){
  if (abs(inside) > 0.45) return inside;
  vec3 q = p * 0.14; vec2 a = q.xy + q.z * 0.63, b = q.zy + q.x * 0.57 + 0.4;
  return inside + (textureLod(uNoise, a, 0.0).r + textureLod(uNoise, b, 0.0).r - 1.0) * 0.30 + (textureLod(uNoise, (a + b) * 3.0, 0.0).r - 0.5) * 0.05;
}
#endif
float cloudShadow(vec2 xz){
  vec2 q = xz * 0.0032 - uWind.xy * uTime * 0.0065;
  float n = texture2D(uNoise, q).r;
  return 1.0 - uCloudShade * smoothstep(0.5, 0.68, n);
}
#ifdef IN_VERTEX
float tap4(highp sampler2DShadow m, vec3 c, float r){
  return 0.25 * (textureLod(m, vec3(c.xy + vec2(r, 0.4 * r), c.z), 0.0) + textureLod(m, vec3(c.xy + vec2(-0.4 * r, r), c.z), 0.0) + textureLod(m, vec3(c.xy + vec2(-r, -0.4 * r), c.z), 0.0) + textureLod(m, vec3(c.xy + vec2(0.4 * r, -r), c.z), 0.0));
}
float sunShadowV(vec3 wp){
  float s = 1.0;
  vec4 c = uShadowMatN * vec4(wp, 1.0); vec2 e = abs(c.xy - 0.5) * 2.0; float edge = max(e.x, e.y);
  if (edge < 1.0 && c.z < 1.0) s = tap4(uShadowN, vec3(c.xy, c.z - 0.0007), uShadowInfo.x * 5.0);
  if (edge > 0.86) {
    vec4 f = uShadowMatF * vec4(wp, 1.0); vec2 e2 = abs(f.xy - 0.5) * 2.0; float edge2 = max(e2.x, e2.y);
    float sf = 1.0;
    if (edge2 < 1.0 && f.z < 1.0) sf = mix(tap4(uShadowF, vec3(f.xy, f.z - 0.002), uShadowInfo.y * 2.0), 1.0, smoothstep(0.8, 1.0, edge2));
    s = mix(s, sf, smoothstep(0.86, 1.0, edge));
  }
  return mix(1.0, s, uShadowInfo.z);
}
#else
float sunShadow(vec3 wp, vec3 n){
  float ndl = dot(n, uSunDir);
  float s = 1.0;
  vec3 off = n * (0.02 + 0.05 * (1.0 - sat(ndl)));
  vec4 c = uShadowMatN * vec4(wp + off, 1.0);
  vec2 e = abs(c.xy - 0.5) * 2.0; float edge = max(e.x, e.y);
  if (edge < 1.0 && c.z < 1.0) {
    s = shadowTap(uShadowN, vec3(c.xy, c.z - 0.00022), uShadowInfo.x);
  }
  if (edge > 0.86) {
    vec4 f = uShadowMatF * vec4(wp + off * 5.0, 1.0);
    vec2 e2 = abs(f.xy - 0.5) * 2.0; float edge2 = max(e2.x, e2.y);
    float sf = 1.0;
    if (edge2 < 1.0 && f.z < 1.0) sf = mix(shadowTap(uShadowF, vec3(f.xy, f.z - 0.0009), uShadowInfo.y), 1.0, smoothstep(0.8, 1.0, edge2));
    s = mix(s, sf, smoothstep(0.86, 1.0, edge));
  }
  return mix(1.0, s, uShadowInfo.z);
}
#endif
vec3 fogColour(vec3 dir){
  float s = max(dot(dir, uSunDir), 0.0);
  return mix(uFogCol, uFogSunCol, 0.75 * pow(s, 5.0) + 0.25 * s * s);
}
vec3 applyFog(vec3 c, vec3 wp){
  vec3 d = wp - cameraPosition; float dist = length(d); vec3 dir = d / max(dist, 1e-3);
  float b = uFog.y, dy = abs(dir.y) < 1e-3 ? 1e-3 : dir.y;
  float amt = uFog.x * exp(-(cameraPosition.y - uFog.z) * b) * (1.0 - exp(-dist * dy * b)) / (dy * b);
  float f = min(1.0 - exp(-max(amt, 0.0)), uFog.w);
  return mix(c, fogColour(dir), f);
}
vec3 pointLights(vec3 wp, vec3 n){
  vec3 s = vec3(0.0);
  for (int i = 0; i < ${POINT_LIGHTS}; i++) {
    vec3 d = uPointPos[i].xyz - wp; float r = uPointPos[i].w, l = length(d);
    float a = sat(1.0 - l / r); a *= a;
    s += uPointCol[i] * a * (0.35 + 0.65 * sat(dot(n, d / max(l, 1e-3)) * 0.6 + 0.4));
  }
  return s;
}
// Blue daylight makes warm colours muddy in the shade, so characters get a more neutral shade.
vec3 kindShade(vec3 n){
  vec3 a = mix(uGroundCol, uSkyCol, n.y * 0.5 + 0.5);
  return (vec3(dot(a, vec3(0.30, 0.46, 0.24))) * vec3(1.42, 1.22, 1.08) - a) * (0.72 - 0.45 * uNight) + uPortrait * pow(sat(dot(n, uPortraitDir) * 0.62 + 0.38), 1.7);
}
// Out of the sun a face still catches light from the bright ground and sky around it.
vec3 shadeFill(vec3 n, float sh){ return uSunCol * (1.0 - sh) * (1.0 - uNight) * (0.13 + 0.09 * n.y); }
// The one light model. ao: baked occlusion, gloss: 0 matte .. 1 wet, trans: light through leaves and ears.
vec3 storyLight(vec3 albedo, vec3 n, vec3 v, vec3 wp, float ao, float shadow, float gloss, vec3 trans, float rim){
  float ndl = dot(n, uSunDir), ndv = sat(dot(n, v));
  float lit = smoothstep(-0.12, 0.62, ndl) * shadow;
  vec3 amb = mix(uGroundCol, uSkyCol, n.y * 0.5 + 0.5);
  vec3 c = albedo * (uSunCol * lit + amb * ao + pointLights(wp, n));
  float back = pow(sat(dot(v, -uSunDir) * 0.6 + 0.4), 3.0);
  c += albedo * trans * uSunCol * back * shadow * (0.35 + 0.65 * ao);
  if (gloss > 0.01) {
    vec3 h = normalize(uSunDir + v);
    float p = mix(12.0, 420.0, gloss * gloss);
    c += uSunCol * pow(sat(dot(n, h)), p) * gloss * (0.4 + gloss * 1.6) * shadow;
    float fr = 0.04 + 0.96 * pow(1.0 - ndv, 5.0);
    vec3 r = reflect(-v, n);
    c += mix(uGroundCol, mix(uFogCol, uSkyCol, sat(r.y)), smoothstep(-0.2, 0.3, r.y)) * fr * gloss * ao;
  }
  float fres = pow(1.0 - ndv, 3.2);
  c += rim * fres * ao * (uSkyCol * 0.55 * sat(n.y * 0.6 + 0.55) + uSunCol * 0.5 * sat(dot(-v, uSunDir) * 0.7 + 0.3) * mix(0.4, 1.0, shadow)) * (0.35 + 0.65 * albedo + 0.1);
  return c;
}
`;

/** Tileable noise, built once on the CPU (about 60 ms). */
export function makeNoiseTexture(size = 256) {
  const data = new Uint8Array(size * size * 4);
  const R = mulberry(991);
  const grid = (n) => {
    const g = new Float32Array(n * n * 2);
    for (let i = 0; i < n * n; i++) {
      const a = R() * Math.PI * 2;
      g[i * 2] = Math.cos(a);
      g[i * 2 + 1] = Math.sin(a);
    }
    return g;
  };
  const octave = (n) => {
    const g = grid(n);
    return (u, v) => {
      const x = u * n,
        y = v * n,
        xi = Math.floor(x),
        yi = Math.floor(y),
        fx = x - xi,
        fy = y - yi,
        sx = fx * fx * fx * (fx * (fx * 6 - 15) + 10),
        sy = fy * fy * fy * (fy * (fy * 6 - 15) + 10);
      const d = (i, j) => {
        const k = (((yi + j) % n) * n + ((xi + i) % n)) * 2;
        return g[k] * (fx - i) + g[k + 1] * (fy - j);
      };
      const a = d(0, 0),
        b = d(1, 0),
        c = d(0, 1),
        e = d(1, 1);
      return a + (b - a) * sx + (c - a) * sy + (a - b - c + e) * sx * sy;
    };
  };
  const o = [4, 8, 16, 32, 64].map(octave),
    f = [24, 48, 96].map(octave);
  const cn = 14,
    cells = Array.from({ length: cn * cn }, () => [R(), R()]);
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const u = x / size,
        v = y / size,
        k = (y * size + x) * 4;
      let a = 0,
        w = 1;
      for (const n of o) {
        a += n(u, v) * w;
        w *= 0.5;
      }
      let b = 0;
      w = 1;
      for (const n of f) {
        b += n(u, v) * w;
        w *= 0.55;
      }
      let best = 9;
      const cx = Math.floor(u * cn),
        cy = Math.floor(v * cn);
      for (let i = -1; i <= 1; i++)
        for (let j = -1; j <= 1; j++) {
          const c = cells[((cy + j + cn) % cn) * cn + ((cx + i + cn) % cn)];
          best = Math.min(best, Math.hypot(cx + i + c[0] - u * cn, cy + j + c[1] - v * cn));
        }
      data[k] = 255 * Math.min(1, Math.max(0, 0.5 + a * 0.62));
      data[k + 1] = 255 * Math.min(1, best);
      data[k + 2] = 255 * R();
      data[k + 3] = 255 * Math.min(1, Math.max(0, 0.5 + b * 0.7));
    }
  const t = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.magFilter = THREE.LinearFilter;
  t.generateMipmaps = true;
  t.needsUpdate = true;
  return t;
}
function mulberry(a) {
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Values every shader is compiled with; set once when quality is chosen. */
export const DEFINES = { SHADOW_TAPS: 8 };

/** A plain shader material wired to the shared uniforms. */
export function shader({ vertex, fragment, uniforms = {}, defines = {}, light = true, vlight = false, ...rest }) {
  return new THREE.ShaderMaterial({
    uniforms: { ...G, ...uniforms },
    defines: { ...DEFINES, ...defines },
    vertexShader: GLSL_COMMON + (vlight ? "#define IN_VERTEX\n" + GLSL_LIGHT : "") + vertex,
    fragmentShader: GLSL_COMMON + (light ? GLSL_LIGHT : "") + fragment,
    ...rest,
  });
}
