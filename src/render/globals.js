// Uniforms shared by reference between every material, plus the GLSL that uses them.
// Changing G.<name>.value once per frame relights the entire world.
import * as THREE from "three";

const v2 = (x = 0, y = 0) => new THREE.Vector2(x, y);
const v3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const v4 = (x = 0, y = 0, z = 0, w = 0) => new THREE.Vector4(x, y, z, w);
const col = (c) => new THREE.Color(c);

export const POINT_LIGHTS = 4;
export const PUSHERS = 5;

export const G = {
  uTime: { value: 0 },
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
  uPointPos: { value: Array.from({ length: POINT_LIGHTS }, () => v4(0, -999, 0, 1)) },
  uPointCol: { value: Array.from({ length: POINT_LIGHTS }, () => col(0)) },
  uHill: { value: new THREE.Matrix4() },
  uHillOn: { value: 0 },
  uResolution: { value: v2(1, 1) },
  uCamRight: { value: v3(1, 0, 0) },
  uWet: { value: 0 },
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
#define SIZE 512.0
#define HILL_R ${HILL_R.toFixed(1)}
uniform float uTime; uniform vec4 uWind; uniform sampler2D uNoise;
uniform sampler2D uRestore; uniform vec4 uWave; uniform vec4 uPlayer;
uniform mat4 uHill; uniform float uHillOn; uniform float uNight; uniform vec4 uPush[${PUSHERS}];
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
vec2 hash22(vec2 p){ vec3 p3 = fract(vec3(p.xyx) * vec3(.1031,.1030,.0973)); p3 += dot(p3, p3.yzx+33.33); return fract((p3.xx+p3.yz)*p3.zy); }
// Rides the top of the hill along with the giant.
void hillLift(vec2 anchor, inout vec3 p, inout vec3 n){
  if (uHillOn > 0.5 && dot(anchor, anchor) < HILL_R * HILL_R) { p = (uHill * vec4(p, 1.0)).xyz; n = mat3(uHill) * n; }
}
// Large rolling gusts that travel over the landscape, plus a small flutter.
float gustAt(vec2 xz){
  vec2 q = xz * 0.0125 - uWind.xy * uTime * 0.085;
  float g = texture2D(uNoise, q).r * 0.65 + texture2D(uNoise, q * 2.7 + 0.37).r * 0.35;
  return smoothstep(0.32, 0.78, g);
}
`;

/** What stands between the camera and the one it is looking at dissolves. For fragments of solid things, after GLSL_LIGHT. */
export const GLSL_ASIDE = /* glsl */ `
uniform vec4 uPeek; uniform float uThrough;
void stepAside(vec3 p){
  if (uThrough < 0.01) return;
  vec3 a = uPeek.xyz - cameraPosition, d = p - cameraPosition; float t = dot(d, a) / max(dot(a, a), 0.01), off = length(d - a * t), r = uPeek.w * 0.85;
  float k = smoothstep(r, r * 0.5, off + 0.001) * smoothstep(0.90, 0.78, t) * step(0.0, t) * smoothstep(-0.75, -0.35, p.y - uPeek.y);
  k = max(k, smoothstep(1.0, 0.5, length(d))) * uThrough; if (k > 0.02 && ign(gl_FragCoord.xy) < k) discard;
}
`;

export const GLSL_LIGHT = /* glsl */ `
uniform vec3 uSunDir, uSunCol, uSkyCol, uGroundCol, uFogCol, uFogSunCol, uPortrait, uPortraitDir; uniform vec4 uFog;
uniform highp sampler2DShadow uShadowN; uniform highp sampler2DShadow uShadowF;
uniform mat4 uShadowMatN, uShadowMatF; uniform vec4 uShadowInfo; uniform float uCloudShade;
uniform vec4 uPointPos[${POINT_LIGHTS}]; uniform vec3 uPointCol[${POINT_LIGHTS}];
#ifndef IN_VERTEX
float ign(vec2 p){ return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))); }
float shadowTap(highp sampler2DShadow m, vec3 c, float r, float phi){
  float s = 0.0;
  for (int i = 0; i < SHADOW_TAPS; i++) {
    float a = float(i) * 2.399963 + phi, d = sqrt((float(i) + 0.5) / float(SHADOW_TAPS));
    s += texture(m, vec3(c.xy + vec2(cos(a), sin(a)) * d * r, c.z));
  }
  return s / float(SHADOW_TAPS);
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
  float phi = ign(gl_FragCoord.xy) * 6.2831;
  float s = 1.0;
  vec3 off = n * (0.02 + 0.05 * (1.0 - sat(ndl)));
  vec4 c = uShadowMatN * vec4(wp + off, 1.0);
  vec2 e = abs(c.xy - 0.5) * 2.0; float edge = max(e.x, e.y);
  if (edge < 1.0 && c.z < 1.0) {
    s = shadowTap(uShadowN, vec3(c.xy, c.z - 0.00022), uShadowInfo.x * 2.2, phi);
  }
  if (edge > 0.86) {
    vec4 f = uShadowMatF * vec4(wp + off * 5.0, 1.0);
    vec2 e2 = abs(f.xy - 0.5) * 2.0; float edge2 = max(e2.x, e2.y);
    float sf = 1.0;
    if (edge2 < 1.0 && f.z < 1.0) sf = mix(shadowTap(uShadowF, vec3(f.xy, f.z - 0.0009), uShadowInfo.y * 1.6, phi), 1.0, smoothstep(0.8, 1.0, edge2));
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
