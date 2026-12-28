// The house over the pet shop: a doll's house of two storeys, open towards the one who looks.
//
// Below: kitchen, living room, bathroom. Above: Mormor's bedroom, the landing and the child's own room. Walls, stairs and
// furniture come from tools/rooms/house.py; wallpapers, floors and rugs are drawn here, and so is the island outside.
import * as THREE from "three";
import { G, GLSL_COMMON, GLSL_LIGHT, DEFINES } from "../render/globals.js";
import { makeBeams, makeDust, makeFire, makeHalos } from "../render/roomair.js";
import { Mirror } from "../render/mirror.js";
import { Room, DAY, LAMP, FIRE, FLAME, FAIRY } from "./rooms.js";
import { clamp, damp, lerp, smooth, Spring } from "../core/math.js";

const V3 = THREE.Vector3,
  V4 = THREE.Vector4,
  C = (h, k = 1) => {
    const c = new THREE.Color(h);
    return new V3(c.r * k, c.g * k, c.b * k);
  };
/** The rooms, and which lamp lights each of them. */
export const ROOMS = ["kitchen", "living", "bath", "mormor", "landing", "mine"];

// --- What is drawn on the walls and floors ------------------------------------------------------------------------------
const HEAD = /* glsl */ `
  uniform vec3 uMine; uniform vec4 uStars; uniform vec4 uLava; uniform float uGlowNight;
  vec3 ink(float r, float g, float b){ return pow(vec3(r, g, b), vec3(2.2)); }
  float in_(float d, float e){ return smoothstep(e, -e, d); } // inside a shape, by its distance
  float ell(vec2 p, vec2 r){ float k = length(p / r); return (k - 1.0) * min(r.x, r.y); }
  float leafAt(vec2 p, float a, float l, float w){ p = turn(p, -a); p.x -= l * 0.5; float x = clamp(p.x / (l * 0.5), -1.0, 1.0); return max(abs(p.y) - w * (1.0 - x * x), abs(p.x) - l * 0.5); }
  float starAt(vec2 p, float r){ float a = atan(p.x, p.y), k = 6.2831 / 5.0; a = abs(mod(a + 0.5 * k, k) - 0.5 * k); return length(p) * cos(a * 0.35 + 0.18 * cos(a * 5.0)) - r * mix(1.0, 0.52, smoothstep(0.0, 0.5 * k, a)); }
  // Vertical boards up to a height, with a rail over them
  float boards(vec2 q, float top, float w, float e, inout vec3 c, vec3 board, vec3 rail, inout float hh){
    float in1 = in_(q.y - top, e); if (in1 < 0.001) return 0.0;
    float s = abs(fract(q.x / w) - 0.5) * w, g = lineAt(w * 0.5 - s, 0.010), br = Na(q.yx * vec2(0.12, 1.5)); vec3 b = board * (0.92 + 0.12 * br) * (0.96 + 0.08 * hash12(vec2(floor(q.x / w), 3.0))) * (1.0 - 0.42 * g);
    float r = in_(abs(q.y - top + 0.03) - 0.03, e); b = mix(b, rail * (0.92 + 0.12 * br), r); b *= 1.0 - 0.35 * lineAt(q.y - top + 0.062, 0.010);
    c = mix(c, b, in1); hh = mix(hh, -g * 0.004 + r * 0.006, in1); return in1;
  }
  vec3 kitchenPaper(vec2 q, float e){
    vec3 c = ink(0.965, 0.855, 0.560); vec2 k = abs(fract(q * 7.7) - 0.5); c *= 1.0 - 0.075 * (smoothstep(0.25 + e * 8.0, 0.25 - e * 8.0, k.x) + smoothstep(0.25 + e * 8.0, 0.25 - e * 8.0, k.y));
    vec2 s = q / 0.26; s.x += 0.5 * mod(floor(s.y), 2.0); vec2 g = floor(s), p = (fract(s) - 0.5) * 0.26; float f = hash12(g + 5.0) < 0.5 ? -1.0 : 1.0; p.x *= f; p = turn(p, 0.3 * (hash12(g + 9.0) - 0.5));
    vec3 red = ink(0.80, 0.17, 0.16), green = ink(0.36, 0.56, 0.24);
    vec2 a = p - vec2(-0.030, -0.030), b = p - vec2(0.030, -0.044); float st = min(abs(length(p - vec2(0.055, -0.020)) - 0.088) + step(0.055, p.y) + step(p.y, -0.018) + step(0.0, p.x), abs(length(p - vec2(-0.075, -0.010)) - 0.098) + step(0.055, p.y) + step(p.y, -0.030) + step(p.x, 0.0));
    c = mix(c, green, in_(st - 0.0035, e)); c = mix(c, green, in_(leafAt(p - vec2(0.004, 0.052), 0.25, 0.055, 0.014), e)); c = mix(c, red, max(in_(length(a) - 0.024, e), in_(length(b) - 0.024, e))); c = mix(c, vec3(1.0, 0.75, 0.7), 0.7 * max(in_(length(a - vec2(-0.008, 0.009)) - 0.005, e), in_(length(b - vec2(-0.008, 0.009)) - 0.005, e))); return c;
  }
  vec3 livingPaper(vec2 q, float e){
    vec3 lo = ink(0.52, 0.65, 0.52), hi = ink(0.60, 0.72, 0.57), c = mix(lo, hi, smoothstep(-e, e, abs(fract(q.x / 0.36) - 0.5) * 0.36 - 0.09)); float x = (fract(q.x / 0.36) - 0.5) * 0.36, col = floor(q.x / 0.36), y = q.y + 0.23 * mod(col, 2.0), row = floor(y / 0.46); vec2 p = vec2(x, (fract(y / 0.46) - 0.5) * 0.46);
    vec3 cream = ink(0.93, 0.90, 0.76), dark = ink(0.28, 0.44, 0.36), rust = ink(0.82, 0.45, 0.28); float h = hash12(vec2(col, row) + 2.0), w = p.x - 0.016 * sin(p.y * 13.0), s = 0.0;
    s = in_(abs(w) - 0.003, e) * step(abs(p.y), 0.215); for (int i = 0; i < 5; i++) { float t = -0.17 + 0.085 * float(i), sd = mod(float(i), 2.0) < 0.5 ? 1.0 : -1.0; vec2 o = p - vec2(0.016 * sin(t * 13.0), t); s = max(s, in_(leafAt(o, sd > 0.0 ? 0.6 : 2.54, 0.062, 0.013), e)); } c = mix(c, cream, 0.72 * s);
    if (h > 0.62) { vec2 b = p - vec2(0.066, 0.052); if (h > 0.81) b.x = -b.x + 0.012; float bd = min(ell(turn(b, 0.35), vec2(0.036, 0.021)), length(b - vec2(0.031, 0.021)) - 0.015), tl = leafAt(b - vec2(-0.028, -0.010), 3.45, 0.050, 0.008), wg = ell(turn(b - vec2(-0.006, 0.002), 0.75), vec2(0.022, 0.011)); c = mix(c, h > 0.81 ? rust : dark, max(in_(bd, e), in_(tl, e))); c = mix(c, cream, 0.75 * in_(wg, e)); c = mix(c, ink(0.92, 0.70, 0.25), in_(leafAt(b - vec2(0.044, 0.021), 0.0, 0.016, 0.004), e)); }
    return c;
  }
  vec3 bathPaper(vec2 q, float e, out float tile){
    float top = 1.35; tile = in_(q.y - top, e);
    vec3 c = mix(ink(0.66, 0.86, 0.88), ink(0.80, 0.93, 0.92), smoothstep(1.3, 2.7, q.y)); vec2 w = vec2(q.x / 0.42, q.y / 0.21); float row = floor(w.y), x = q.x + 0.21 * mod(row, 2.0), cell = floor(x / 0.42); vec2 p = vec2((fract(x / 0.42) - 0.5) * 0.42, (fract(w.y) - 0.5) * 0.21);
    float wave = abs(p.y + 0.055 - 0.018 * cos(p.x * 15.0) * cos(p.x * 7.48)) - 0.0045; c = mix(c, vec3(0.90, 0.95, 0.94), 0.8 * in_(wave, e)); float h = hash12(vec2(cell, row) + 4.0);
    if (h > 0.45) { vec2 f = p - vec2(0.0, 0.030); if (h > 0.72) f.x = -f.x; vec3 k = h > 0.9 ? ink(0.90, 0.45, 0.30) : h > 0.72 ? ink(0.93, 0.70, 0.28) : h > 0.58 ? ink(0.28, 0.55, 0.70) : ink(0.88, 0.50, 0.60); float d = min(ell(f, vec2(0.042, 0.022)), max(abs(f.y) - (-(f.x + 0.030)) * 0.75, max(f.x + 0.030, -0.062 - f.x))); c = mix(c, k, in_(d, e)); c = mix(c, vec3(0.9), in_(length(f - vec2(0.024, 0.005)) - 0.0055, e)); c = mix(c, vec3(0.02), in_(length(f - vec2(0.0255, 0.005)) - 0.0028, e)); c = mix(c, k * 0.55, in_(abs(length(f - vec2(-0.016, 0.0)) - 0.024) - 0.0022, e) * step(0.0, f.x) * step(abs(f.y), 0.015)); }
    if (tile > 0.001) { vec2 t = q / 0.135, g = floor(t), f = fract(t); float px = e / 0.135, m = min(min(f.x, 1.0 - f.x), min(f.y, 1.0 - f.y)), r = hash12(g + 3.7), band = step(8.5, g.y + 0.5) * step(g.y, 8.5); vec3 a = mix(ink(0.93, 0.94, 0.91), ink(0.86, 0.90, 0.90), r); a = mix(a, ink(0.30, 0.56, 0.68), band); vec2 z = f - 0.5; float l = length(z), an = atan(z.y, z.x), s = 0.0; vec3 bl = ink(0.22, 0.42, 0.62);
      if (band > 0.5) s = max(in_(starAt(z, 0.27), px), in_(length(abs(z) - 0.5) - 0.12, px)); else if (r > 0.80) s = r > 0.93 ? in_(l - 0.20 - 0.085 * cos(an * 6.0), px) - in_(l - 0.07, px) : r > 0.87 ? max(in_(ell(z + vec2(0.05, 0.0), vec2(0.21, 0.12)), px), in_(max(abs(z.y) - (z.x - 0.10) * 0.8, z.x - 0.30), px)) - in_(length(z + vec2(0.15, -0.03)) - 0.025, px) : in_(starAt(z, 0.24), px);
      a = mix(a, band > 0.5 ? ink(0.94, 0.94, 0.88) : bl, s * 0.86 * (1.0 - smoothstep(0.15, 0.5, px))); a = mix(a, ink(0.62, 0.66, 0.66), smoothstep(0.022 + px, 0.022, m)); c = mix(c, a, tile); }
    return c;
  }
  float rose(vec2 p, float r, float e, inout vec3 c, vec3 a, vec3 b){
    float l = length(p), an = atan(p.y, p.x), o = in_(l - r * (0.90 + 0.10 * cos(an * 5.0)), e); if (o < 0.001) return 0.0; float sp = sin(l / r * 13.0 - an * 1.0 + 0.6 * sin(an * 3.0)); vec3 k = mix(a, b, smoothstep(-0.25, 0.25, sp) * smoothstep(e * 9.0 / r, 0.0, 0.0) * 0.75); k = mix(k, b * 0.72, in_(l - r * 0.16, e)); c = mix(c, k, o); return o;
  }
  vec3 mormorPaper(vec2 q, float e){
    vec3 c = ink(0.955, 0.850, 0.800); float st = smoothstep(-e, e, abs(fract(q.x / 0.40) - 0.5) * 0.40 - 0.155); c = mix(c, ink(0.985, 0.925, 0.870), st); c = mix(c, ink(0.88, 0.66, 0.64), 0.6 * in_(abs(abs(fract(q.x / 0.40) - 0.5) * 0.40 - 0.150) - 0.0022, e));
    float col = floor(q.x / 0.40), y = q.y + 0.19 * mod(col, 2.0), row = floor(y / 0.38); vec2 p = vec2((fract(q.x / 0.40) - 0.5) * 0.40, (fract(y / 0.38) - 0.5) * 0.38); float h = hash12(vec2(col, row) + 6.0); if (h > 0.5) p.x = -p.x; vec3 green = ink(0.50, 0.62, 0.42);
    float s = in_(abs(p.x + 0.030 * sin(p.y * 9.0)) - 0.0032, e) * step(p.y, 0.06) * step(-0.16, p.y); for (int i = 0; i < 4; i++) { float t = -0.135 + 0.047 * float(i); s = max(s, in_(leafAt(p - vec2(-0.030 * sin(t * 9.0), t), mod(float(i), 2.0) < 0.5 ? 0.45 : 2.7, 0.056, 0.014), e)); } c = mix(c, green, s);
    vec3 a = ink(0.86, 0.45, 0.50), b = ink(0.95, 0.68, 0.68); rose(p - vec2(0.0, 0.075), 0.056, e, c, a, b); rose(p - vec2(-0.062, -0.010), 0.027, e, c, ink(0.94, 0.72, 0.52), ink(0.98, 0.86, 0.70)); rose(p - vec2(0.056, 0.004), 0.022, e, c, a, b); return c;
  }
  vec3 landingPaper(vec2 q, float e){
    float x = fract(q.x / 0.30) - 0.5; vec3 c = mix(ink(0.955, 0.80, 0.50), ink(0.985, 0.905, 0.70), smoothstep(-e, e, abs(x) * 0.30 - 0.075)); vec2 p = vec2(x * 0.30, (fract(q.y / 0.24 + 0.5 * mod(floor(q.x / 0.30), 2.0)) - 0.5) * 0.24); float h = hash12(vec2(floor(q.x / 0.30), floor(q.y / 0.24 + 0.5 * mod(floor(q.x / 0.30), 2.0))));
    return mix(c, h > 0.5 ? ink(0.80, 0.38, 0.26) : ink(0.36, 0.55, 0.62), in_(starAt(p, 0.026), e));
  }
  float hillA(float x){ return 0.62 + 0.75 * (Nr(vec2(x * 0.085, 0.31)) - 0.35) + 0.05 * sin(x * 3.1); }
  float hillB(float x){ return 0.36 + 0.55 * (Nr(vec2(x * 0.11, 0.77)) - 0.35) + 0.04 * sin(x * 4.7 + 1.0); }
  // My own wall: a hill country in my own colour, painted by hand, with the sky over it getting darker the higher it is. At night its stars shine.
  vec3 minePaper(vec2 q, float y, float e, out float shine){
    float br = Na(turn(q, 0.5) * vec2(0.25, 2.2)), wob = 0.02 * (Nr(q * 0.7) - 0.5); vec3 day = mix(uMine, vec3(0.92, 0.90, 0.80), 0.62), top = mix(uMine * 0.55, ink(0.10, 0.13, 0.34), 0.72); vec3 c = mix(day, uMine * 1.05, smoothstep(0.75, 1.5, y)); c = mix(c, top, smoothstep(1.35, 2.7, y));
    float a = hillA(q.x) + wob, b = hillB(q.x) + wob; vec3 g1 = mix(ink(0.56, 0.74, 0.44), uMine, 0.18), g2 = mix(ink(0.38, 0.60, 0.34), uMine, 0.12); c = mix(c, g1 * (0.92 + 0.16 * smoothstep(a - 0.5, a, y)), in_(y - a, e * 1.5));
    { float s = floor(q.x / 0.52), h = hash12(vec2(s, 8.0)), mx = (s + 0.5) * 0.52 + 0.12 * (h - 0.5); vec2 p = vec2(q.x - mx, y - hillA(mx) + 0.012); if (h > 0.42) { c = mix(c, ink(0.45, 0.30, 0.20), in_(max(abs(p.x) - 0.008, abs(p.y - 0.035) - 0.05), e)); float cr = min(min(length(p - vec2(0.0, 0.140)) - 0.055, length(p - vec2(-0.036, 0.108)) - 0.040), length(p - vec2(0.038, 0.112)) - 0.038); c = mix(c, mix(g2 * 0.92, ink(0.85, 0.50, 0.28), step(0.8, h)) * (0.86 + 2.2 * (p.y - 0.06)), in_(cr, e)); }
      else if (h < 0.13) { c = mix(c, ink(0.93, 0.72, 0.36), in_(max(abs(p.x) - 0.045, abs(p.y - 0.04) - 0.045), e)); c = mix(c, ink(0.78, 0.27, 0.22), in_(max(abs(p.x) * 0.9 + p.y - 0.135, 0.083 - p.y), e)); c = mix(c, ink(0.30, 0.42, 0.55), in_(max(abs(p.x) - 0.012, abs(p.y - 0.04) - 0.014), e)); } }
    c = mix(c, g2 * (0.90 + 0.20 * smoothstep(b - 0.5, b, y)), in_(y - b, e * 1.5)); { vec2 s = vec2(q.x, y) / 0.17, g = floor(s); vec2 p = (fract(s) - 0.5) * 0.17 + 0.05 * (hash22(g) - 0.5); float h = hash12(g + 1.0); if (g.y * 0.17 + 0.12 < b && h > 0.35) { c = mix(c, h > 0.78 ? ink(0.95, 0.80, 0.32) : h > 0.55 ? ink(0.93, 0.93, 0.88) : ink(0.90, 0.48, 0.45), in_(length(p) - 0.020 - 0.006 * cos(atan(p.y, p.x) * 5.0), e)); c = mix(c, ink(0.90, 0.62, 0.20), in_(length(p) - 0.007, e)); } }
    vec2 cs = vec2(q.x / 0.95, (y - 1.12) / 0.5); float ci = floor(cs.x), ch = hash12(vec2(ci, 2.0)); vec2 cp = vec2((fract(cs.x) - 0.5) * 0.95 + 0.2 * (ch - 0.5), y - 1.12 - 0.25 * hash12(vec2(ci, 5.0))); float cd = min(min(ell(cp, vec2(0.17, 0.045)), length(cp - vec2(-0.05, 0.030)) - 0.055), length(cp - vec2(0.045, 0.040)) - 0.066); c = mix(c, vec3(0.90, 0.92, 0.92), 0.9 * in_(cd, e * 1.5) * step(0.25, ch));
    vec2 s = q / 0.27, g = floor(s); vec2 p = (fract(s) - 0.5) * 0.27 + 0.13 * (hash22(g + 3.0) - 0.5); float h = hash12(g + 7.0), k = in_(starAt(turn(p, h * 6.0), 0.013 + 0.017 * h), e) * smoothstep(1.45, 1.95, y); c = mix(c, ink(0.98, 0.90, 0.58), k); shine = k * (0.65 + 0.35 * sin(uTime * (0.6 + h) + h * 40.0)); return c * (0.93 + 0.13 * br);
  }
  // Rugs. p in metres from the middle of the rug
  vec3 carpet(vec2 p, float e){
    vec2 h = vec2(1.35, 0.81), a = abs(p); float b = min(h.x - a.x, h.y - a.y); vec3 red = ink(0.67, 0.22, 0.20), cream = ink(0.93, 0.85, 0.68), blue = ink(0.17, 0.33, 0.44), gold = ink(0.88, 0.64, 0.26), c = red;
    c = mix(c, blue, in_(b - 0.20, e)); c = mix(c, gold, in_(abs(b - 0.20) - 0.012, e)); c = mix(c, cream, in_(abs(b - 0.035) - 0.012, e)); float run = h.x - a.x < h.y - a.y ? p.y : p.x; vec2 t = vec2((fract(run / 0.20 + 0.5) - 0.5) * 0.20, b - 0.115); c = mix(c, cream, in_(length(t) - 0.036 - 0.014 * cos(atan(t.y, t.x) * 5.0), e)); c = mix(c, gold, in_(length(t) - 0.014, e)); t.x = (fract(run / 0.20) - 0.5) * 0.20; c = mix(c, ink(0.55, 0.70, 0.55), in_(ell(t, vec2(0.012, 0.045)), e));
    if (b > 0.21) { float l = length(p / vec2(1.45, 1.0)), an = atan(p.y, p.x / 1.45); c = mix(c, cream, in_(l - 0.40 - 0.045 * cos(an * 10.0), e)); c = mix(c, blue, in_(l - 0.355 - 0.040 * cos(an * 10.0), e)); c = mix(c, gold, in_(l - 0.22 - 0.05 * cos(an * 8.0), e)); c = mix(c, red, in_(l - 0.165 - 0.04 * cos(an * 8.0), e)); c = mix(c, cream, in_(l - 0.055 - 0.018 * cos(an * 6.0), e)); vec2 o = vec2(a.x - 0.92, a.y - 0.36); c = mix(c, cream, in_(length(o) - 0.10 - 0.03 * cos(atan(o.y, o.x) * 6.0), e)); c = mix(c, blue, in_(length(o) - 0.035, e)); }
    return c;
  }`;
const DETAIL = /* glsl */ `
  { int code = int(par * 255.0 + 0.5); float e = max(length(dFdx(q)), length(dFdy(q))) * 0.75 + 1e-5, hh = 0.0, tile = 0.0, shine = 0.0;
    if (id == 36 && code > 0) { trans = 0.0; float y = vP.y > 2.9 ? vP.y - 2.95 : vP.y, a = texture2D(uNoise, q * 0.6).r;
      if (code == 1) { alb = kitchenPaper(q, e); boards(q, 0.96, 0.115, e, alb, ink(0.94, 0.90, 0.79), ink(0.29, 0.50, 0.62), hh); }
      else if (code == 2) { alb = livingPaper(q, e); boards(q, 0.78, 0.15, e, alb, ink(0.33, 0.47, 0.41), ink(0.93, 0.88, 0.75), hh); }
      else if (code == 3) alb = bathPaper(q, e, tile);
      else if (code == 4) { alb = mormorPaper(q, e); boards(vec2(q.x, y), 0.62, 0.105, e, alb, ink(0.93, 0.88, 0.80), ink(0.78, 0.45, 0.46), hh); }
      else if (code == 5) { alb = landingPaper(q, e); boards(vec2(q.x, y), 0.62, 0.105, e, alb, ink(0.93, 0.88, 0.76), ink(0.38, 0.55, 0.42), hh); }
      else if (code == 6) alb = minePaper(q, y, e, shine);
      alb *= 0.93 + 0.12 * a; h = hh + 0.0012 * texture2D(uNoise, q * 2.3).a; bump = 1.0; if (tile > 0.0) gloss = 0.72 * tile; emit += vec3(1.0, 0.86, 0.45) * shine * uGlowNight;
    } else if (id == 20 && (code == 12 || code == 13)) { // checkered tiles in the kitchen, small ones in the bathroom
      float w = code == 12 ? 0.34 : 0.155, px = e / w, wide = code == 12 ? 0.014 : 0.034; vec2 s = q / w, g = floor(s), f = fract(s); float m = min(min(f.x, 1.0 - f.x), min(f.y, 1.0 - f.y)), r = hash12(g + 2.0), line = smoothstep(wide + px, wide, m) * (1.0 - 0.7 * smoothstep(0.2, 0.6, px)); vec3 a;
      if (code == 12) a = (mod(g.x + g.y, 2.0) < 0.5 ? ink(0.93, 0.88, 0.76) : ink(0.42, 0.61, 0.62)) * (0.92 + 0.14 * r); else a = (r > 0.90 ? ink(0.36, 0.60, 0.72) : r > 0.78 ? ink(0.62, 0.82, 0.84) : r > 0.74 ? ink(0.93, 0.76, 0.42) : ink(0.91, 0.92, 0.88)) * (0.93 + 0.12 * hash12(g + 9.0));
      a *= 0.93 + 0.12 * texture2D(uNoise, s * 0.4 + r).r; alb = mix(a, code == 12 ? ink(0.55, 0.48, 0.38) : ink(0.60, 0.63, 0.62), line); h = smoothstep(0.0, 0.07, m) + 0.6 * texture2D(uNoise, q).r; bump = 0.010 * (1.0 - smoothstep(0.1, 0.4, px)); gloss = (code == 12 ? 0.55 : 0.66) * (1.0 - line);
    } else if (id == 16 && code >= 14 && code <= 17) { vec4 g = planksAt(code == 17 ? q.yx : q, float(code)); vec3 w = code == 14 ? ink(0.80, 0.56, 0.34) : code == 15 ? ink(0.87, 0.80, 0.70) : code == 16 ? ink(0.88, 0.67, 0.42) : ink(0.95, 0.91, 0.82); float k = code == 15 ? 0.55 : code == 17 ? 0.30 : 1.0; alb = w * mix(vec3(1.0), g.rgb, k) * 1.12; h = g.a; bump = 1.0; gloss = code == 17 ? 0.0 : 0.30;
    } else if (code == 18 && id == 12) { alb = carpet(q, e) * (0.80 + 0.28 * texture2D(uNoise, q * 7.0).a); fuzz = 0.8; trans = 0.0;
    } else if (id == 5 && (code == 19 || code == 20)) { vec2 hz = code == 19 ? vec2(0.85, 0.43) : vec2(0.50, 0.31); float b = min(hz.x - abs(q.x), hz.y - abs(q.y)), k = dot(alb, vec3(0.33)); vec3 c = code == 19 ? ink(0.93, 0.86, 0.76) : ink(0.93, 0.94, 0.90), d = code == 19 ? ink(0.80, 0.47, 0.50) : ink(0.30, 0.58, 0.68); vec3 o = c; if (code == 19) { vec2 p = vec2((fract(q.x / 0.34 + 0.5) - 0.5) * 0.34, q.y); rose(p, 0.105, e, o, d, ink(0.94, 0.70, 0.68)); o = mix(o, ink(0.52, 0.64, 0.44), max(in_(leafAt(p - vec2(0.09, 0.0), 0.7, 0.085, 0.022), e), in_(leafAt(p - vec2(-0.09, 0.0), 3.84, 0.085, 0.022), e))); } else { float w = abs(q.y - 0.05 * sin(q.x * 18.0)) - 0.020; o = mix(o, d, max(in_(w, e), max(in_(w + 0.0 + abs(q.y) * 0.0 - 0.0, e), in_(abs(abs(q.y - 0.05 * sin(q.x * 18.0)) - 0.12) - 0.014, e)))); } o = mix(o, d, in_(abs(b - 0.055) - 0.016, e)); alb = o * (0.55 + 0.6 * h);
    }
    // A lamp that throws stars: they wander over whatever is in the room
    if (uStars.w > 0.005 && vP.x > 1.9 && vP.y > 2.9) { vec3 d = vP - uStars.xyz; float l = length(d), a = uTime * 0.09; d /= l; vec2 s = vec2((atan(d.x, d.z) + a) * 2.55, asin(clamp(d.y, -1.0, 1.0)) * 2.7), g = floor(s), f = fract(s) - 0.5; float hs = hash12(g + 11.0), px = max(length(dFdx(d)), length(dFdy(d))) * 2.7; f = turn(f + 0.26 * (hash22(g) - 0.5), hs * 6.0); f.x *= max(0.35, cos(asin(clamp(d.y, -1.0, 1.0))));
      float st = smoothstep(px + 0.05, -px - 0.02, starAt(f, 0.12 + 0.12 * hs)) * step(0.22, hs) * smoothstep(0.35, 0.9, l) * smoothstep(0.90, 0.72, abs(d.y)); emit += alb * mix(vec3(1.0, 0.80, 0.36), vec3(1.0, 0.55, 0.50), step(0.72, hs)) * st * uStars.w * 5.0 / (1.0 + 0.10 * l * l) * (0.3 + 0.7 * sat(-dot(n, d) + 0.15)); } }`;
// The floor is lava! It spreads from the middle (uLava: x, z, how far, how hot); near furniture it is dark and crusty.
const LAVA = /* glsl */ `
  if (uLava.w > 0.002) { vec2 p = vP.xz; float n = Nr(p * 0.21 + 0.1) - 0.45, r = uLava.z - distance(p, uLava.xy) - 0.9 * n, k = smoothstep(0.0, 0.10, r) * uLava.w, rim = smoothstep(0.26, 0.02, abs(r - 0.04)) * uLava.w;
    if (k > 0.001 || rim > 0.001) { float t = uTime * 0.045; vec2 w = vec2(Nr(p * 0.16 + vec2(t, 0.0)), Nr(p * 0.16 + vec2(3.7, -t))) - 0.5, s = p * 0.62 + w * 1.5; float a = Nr(s * 0.42 + vec2(t * 0.6, t * 0.35)), b = Nr(s * 1.15 - vec2(t * 0.9, 0.0) + 0.4), f = a * 0.62 + b * 0.38, crack = smoothstep(0.17, 0.0, abs(f - 0.46)), hot = smoothstep(0.40, 0.70, f), pulse = 0.85 + 0.15 * sin(uTime * 1.9 + f * 9.0);
      vec3 l = mix(vec3(0.46, 0.035, 0.004), vec3(1.0, 0.20, 0.012), hot); l = mix(l, vec3(1.0, 0.62, 0.10), crack * 0.95); vec2 bs = p * 1.35, bg = floor(bs); float bh = hash12(bg + 5.0), bt = fract(uTime * (0.22 + 0.2 * bh) + bh * 7.0), bd = length(fract(bs) - 0.3 - 0.4 * hash22(bg)) - 0.17 * sqrt(bt) * step(0.45, bh); l = mix(l, vec3(1.0, 0.74, 0.22), smoothstep(0.028, 0.0, abs(bd)) * (1.0 - bt) * step(0.45, bh));
      alb = mix(alb, l * 0.35, k); emit += l * k * 1.65 * pulse + vec3(1.0, 0.42, 0.06) * rim * (1.0 - k) * 0.8; h = mix(h, f * 0.05, k); bump = 1.0; gloss = mix(gloss, 0.25, k); } }`;

// --- The island outside -----------------------------------------------------------------------------------------------------
const OUTSIDE = /* glsl */ `
  uniform vec3 uOrigin, uSunC; uniform vec4 uDay, uWinA[3], uWinB[3]; uniform vec2 uRound; uniform float uAwake, uSnow, uWet; varying vec3 vW;
  float N(vec2 p){ return texture2D(uNoise, p).r; }
  float hatch(vec2 p, float px){ return smoothstep(0.35, 0.65, texture2D(uNoise, vec2(p.x * 0.8 + p.y * 0.5, p.y * 0.05)).a) * (1.0 - smoothstep(0.02, 0.10, px)); }
  void main(){
    vec3 e = cameraPosition - uOrigin, r = normalize(vW - cameraPosition); float day = uDay.w; vec3 light = uDay.rgb * (0.25 + 0.75 * day) + uSunC * 0.35;
    if (r.z > -0.02) { gl_FragColor = vec4(vec3(0.60, 0.50, 0.36) * light * 0.42, 1.0); return; } // in the mirror: the wall that was taken away
    vec2 q = e.xy + r.xy * ((-2.6 - e.z) / r.z); float in1 = 0.0, hor = 1.15;
    for (int i = 0; i < 3; i++) { vec4 w = uWinA[i]; if (q.x > w.x && q.x < w.y && q.y > w.z && q.y < w.w) { in1 = 1.0; hor = 1.42; } w = uWinB[i]; if (q.x > w.x && q.x < w.y && q.y > w.z && q.y < w.w) { in1 = 1.0; hor = 4.32; } }
    vec3 ey = vec3(e.x * 0.75, hor + (e.y - hor) * 0.25, e.z), d = vec3(q, -2.6) - ey; float h = d.y / -d.z, sx = d.x / -d.z, px = max(length(dFdx(vec2(sx, h))), length(dFdy(vec2(sx, h)))); if (in1 < 0.5) { h *= 0.8; }
    vec3 top = uDay.rgb * vec3(0.50, 0.70, 1.0), low = uDay.rgb * 1.22, c = mix(low, top, smoothstep(-0.02, 0.42, h)); c = mix(c, uDay.rgb * vec3(0.72, 0.76, 0.80), uWet * 0.8);
    float cl = smoothstep(0.44, 0.70, N(vec2(sx * 0.30 + uTime * 0.0012, h * 0.85)) * 0.75 + N(vec2(sx * 0.85 - uTime * 0.002, h * 2.3)) * 0.3); c = mix(c, mix(uDay.rgb * 1.15, vec3(1.05), 0.35 * day) * (0.35 + 0.72 * day), cl * (0.55 + 0.35 * uWet));
    float sd = sat(dot(normalize(vec3(sx, h, -1.0)), uSunDir)); c += uSunC * (0.10 * pow(sd, 6.0) + 0.45 * pow(sd, 60.0)); if (day < 0.5) c = mix(c, vec3(0.95, 0.96, 0.88), smoothstep(0.9990, 0.9992, sd) * (1.0 - day));
    if (day < 0.75) { vec2 s = vec2(sx, h) * 30.0, f = fract(s) - 0.5; float k = hash12(floor(s) + 8.0); c += vec3(0.9, 0.95, 1.0) * (1.0 - day) * step(0.76, k) * spark(length(f - (k - 0.88) * 2.2), 0.13, px * 30.0) * (0.55 + 0.45 * sin(uTime * (1.0 + k) + k * 60.0)) * (1.0 - cl) * step(0.0, h) * (1.0 - uWet); }
    vec3 grass = mix(vec3(0.20, 0.36, 0.09), vec3(0.75, 0.82, 0.92), uSnow), grey = vec3(0.42, 0.41, 0.38);
    // The sea, far islands, the lighthouse, the hills of the others, and the garden
    float sea = smoothstep(px, -px, h + 0.012), sp = smoothstep(0.62, 0.80, texture2D(uNoise, vec2(sx * 1.4 / (0.05 + abs(h)) * 0.10, log(0.02 + abs(h)) * 1.7 + uTime * 0.006)).a); vec3 sc = mix(mix(uDay.rgb * 1.1, vec3(0.10, 0.34, 0.46) * light, 0.75), grey * light * 1.25, 1.0 - uAwake) + uSunC * sp * 0.35 * pow(sat(dot(normalize(vec2(sx, -1.0)), normalize(uSunDir.xz))), 20.0); c = mix(c, sc, sea);
    float il = 0.020 + 0.055 * smoothstep(0.45, 0.8, N(vec2(sx * 0.33, 0.21))) + 0.010 * N(vec2(sx * 1.7, 0.6)) - 0.034; float ik = smoothstep(px, -px, h - il); c = mix(c, mix(mix(grass * vec3(0.7, 0.95, 1.2), grey, 1.0 - uAwake) * light, uDay.rgb, 0.55), ik * step(-0.03, h));
    { vec2 p = vec2(sx - 0.36, h + 0.012); float tw = max(abs(p.x) - 0.011 + p.y * 0.035, max(-p.y, p.y - 0.120)), top_ = max(abs(p.x) - 0.012, abs(p.y - 0.131) - 0.011); vec3 k = mix(vec3(0.74, 0.75, 0.78), mix(grey, vec3(0.62, 0.07, 0.05), uAwake), step(0.5, fract(p.y * 24.0))) * light * mix(0.62, 1.06, smoothstep(-0.008, 0.008, p.x)); c = mix(c, k, smoothstep(px, -px, tw)); c = mix(c, mix(vec3(1.0, 0.82, 0.4) * 2.2, k, day), smoothstep(px, -px, top_)); float a = uTime * 0.6; c += vec3(1.0, 0.85, 0.5) * (1.0 - day) * 0.35 * smoothstep(0.05, 0.0, abs(p.y - 0.131 - p.x * 0.08 * sin(a))) * smoothstep(0.9, 0.0, abs(p.x)) * step(0.0, p.x * cos(a)) * abs(cos(a)); }
    float hl = -0.075 + 0.11 * (N(vec2(sx * 0.42 + 0.13, 0.33)) - 0.38) + 0.012 * N(vec2(sx * 2.6, 0.9)); float hk = smoothstep(px, -px, h - hl); vec3 gc = grass * (0.75 + 0.7 * N(vec2(sx, h * 3.0) * 1.1)); gc = mix(vec3(dot(gc, vec3(0.5))) + 0.30 - 0.16 * hatch(vec2(sx, h) * 9.0, px * 9.0), gc, uAwake); c = mix(c, mix(gc * light, uDay.rgb, 0.18), hk);
    { float s = floor(sx / 0.085), k = hash12(vec2(s, 4.0)); vec2 p = vec2((fract(sx / 0.085) - 0.5) * 0.085 + 0.02 * (k - 0.5), h - (-0.075 + 0.11 * (N(vec2((s + 0.5) * 0.085 * 0.42 + 0.13, 0.33)) - 0.38)) - 0.010 + 0.035 * k); float R = 0.013 + 0.013 * k, tr = min(min(length(p - vec2(0.0, 0.35 * R)) - R, length(p + vec2(0.80 * R, 0.25 * R)) - 0.72 * R), length(p - vec2(0.82 * R, -0.22 * R)) - 0.68 * R); tr = min(tr, max(abs(p.x) - 0.12 * R, abs(p.y + 1.2 * R) - 0.9 * R)); vec3 tc = mix(grey * 1.2, mix(grass * vec3(0.62, 0.80, 0.75), vec3(0.55, 0.22, 0.05), step(0.86, k)), uAwake) * light; if (k > 0.35) c = mix(c, tc * (0.8 + 16.0 * p.y), smoothstep(px, -px, tr)); }
    float g0 = -0.20 + 0.02 * sin(sx * 3.0); c = mix(c, mix(vec3(0.5) + 0.12 * hatch(vec2(sx, h) * 6.0, px * 6.0), grass * vec3(1.05, 1.1, 0.9), uAwake) * light * (0.8 + 0.5 * N(vec2(sx, h * 2.0) * 1.7)), smoothstep(px, -px, h - g0));
    if (uSnow > 0.01) for (int i = 0; i < 3; i++) { float z = 7.0 + float(i) * 6.0; vec2 s = vec2(sx, h) * z + vec2(sin(uTime * 0.3 + float(i)) * 0.3, uTime * (0.45 + 0.1 * float(i))), f = fract(s) - 0.5; float k = hash12(floor(s) + float(i) * 7.0); c = mix(c, vec3(1.0) * (0.35 + 0.75 * day), 0.8 * uSnow * step(0.45, k) * smoothstep(0.09 + px * z, 0.02, length(f - 0.5 * (hash22(floor(s)) - 0.5)))); }
    if (uWet > 0.01) { vec2 s = vec2(sx * 26.0 + h * 2.0, h * 2.2 + uTime * 2.6); float k = hash12(floor(s)), f = abs(fract(s.x) - 0.5); c += uDay.rgb * 0.10 * uWet * step(0.72, k) * smoothstep(0.16 + px * 26.0, 0.02, f) * smoothstep(0.0, 0.3, fract(s.y)); }
    // Round about the house it is quieter than in it, and the edge of the picture is quieter still
    float out_ = mix(0.50 + 0.10 * day, 1.0, in1); gl_FragColor = vec4(max(c * out_ * mix(1.0, 0.80, day * in1), 0.0), 1.0);
  }`;
function makeOutside(u, own) {
  const m = new THREE.Mesh(
    new THREE.SphereGeometry(60, 24, 14),
    new THREE.ShaderMaterial({
      uniforms: { ...u, ...own },
      defines: { ...DEFINES },
      vertexShader: GLSL_COMMON + `varying vec3 vW; void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
      fragmentShader: GLSL_COMMON + GLSL_LIGHT + OUTSIDE,
      side: THREE.BackSide,
    }),
  );
  m.frustumCulled = false;
  m.renderOrder = 48;
  return m;
}

const LAMPS_AT = {
  kitchen: new V3(-4.25, 2.4, 0.1),
  living: new V3(0.6, 2.3, -0.2),
  bath: new V3(5.1, 2.4, 0.2),
  mormor: new V3(-4.4, 5.3, -0.2),
  landing: new V3(-0.2, 5.6, 0),
  mine: new V3(4.6, 5.6, 0.2),
};
const FRONT = new V3(0, 3.6, 7),
  BELOW = new V3(0.2, -1.6, -2.1),
  WALLS = new V3(0, 3.0, -4.6),
  SHINE = new V3(0, 0.6, -0.4),
  STAR = C("#ffd27a"),
  ICE = C("#dff2ff"),
  UP = C("#ffdca8"),
  BATH = C("#fff0d8"),
  LAVA_C = C("#ff5a1c");

export class HouseRoom extends Room {
  static files = ["room_house"];
  constructor(engine, files, art) {
    super(engine, "house", new V3(6000, 0, 0), files, art);
    const { u, meta, origin } = this,
      w = meta.windows;
    this.half = 8.4;
    this.camera = { yaw: 0, pitch: 0.2, dist: 7.2, height: 1.3, fov: 42, stage: true };
    this.bounds = { minX: origin.x - 6.6, maxX: origin.x + 6.6, minZ: -2.4, maxZ: 13, maxY: 11 };
    this.walls = [];
    this.lamp = null; // 0..1: how dark it is outside; null = by the clock
    this.on = Object.fromEntries(ROOMS.map((r) => [r, 1])); // lamps that are switched on
    this.hush = 0;
    this.awake = 1; // how much of the island is in colour
    this.day = { sky: new V3(), sun: new V3() };
    this.warm = new V3();
    this.want = { bed: 0, star: 0, cook: 0.25, fridge: 0, lid: 0, trunk: 0, lava: 0, snow: 0, record: 0 };
    this.now = {
      fridge: new Spring(0, 70, 11),
      lid: new Spring(0, 90, 9),
      trunk: new Spring(0, 60, 10),
      chain: new Spring(0, 120, 7),
      rocker: new Spring(0, 14, 0.5),
      swing: ROOMS.map(() => new Spring(0, 9, 0.4)),
      pads: [0, 1, 2].map(() => new Spring(0, 260, 13)),
      up: Array.from({ length: meta.stairs.n }, () => new Spring(0, 420, 24)),
      low: Array.from({ length: meta.stairs.n }, () => new Spring(0, 420, 24)),
      star: 0, cook: 0.25, lava: 0, record: 0, spin: 0, lamps: ROOMS.map(() => 1),
    };
    this.gifts = new Array(7).fill(0); // one thing from every friend on the window sill
    this.own.uMine.value.copy(C("#5aa7c8"));
    u.uWin.value.set((w.living[0] + w.living[1]) / 2, 1.6, 0, -2.6);
    u.uWinIn.value.set(0.5, 0.65, 0, 0);
    const rect = ([a, b, c, d]) => new V4(a, b, c, d),
      round = ([x, y, r]) => new V4(x - r, x + r, y - r, y + r);
    this.uOut = {
      uDay: { value: new V4(0.6, 0.8, 1, 1) }, uSunC: { value: new V3() }, uAwake: { value: 1 }, uSnow: { value: 0 }, uWet: { value: 0 }, uRound: { value: new THREE.Vector2() },
      uWinA: { value: [rect(w.kitchen), rect(w.living), round(w.bath)] }, uWinB: { value: [rect(w.mormor), rect(w.landing), round(w.mine)] },
    };
    this.wins = { low: this.uOut.uWinA.value, high: this.uOut.uWinB.value };
    const s = meta.spots,
      star = s.star,
      lampsAt = [[-4.25, 1.86, 0.06, 0, 0, 0.7], [1.66, 1.46, -0.76, 2, 0, 0.6], [-1.55, 2.18, 1.05, 2, 0, 0.42], [5.08, 2.02, 0.16, 6, 0, 0.55], [-3.3, 5.15, -0.45, 7, 0, 0.6], [-6.58, 3.76, 0.1, 7, 0, 0.34], [-0.2, 5.45, -0.1, 8, 0, 0.6], [4.6, 5.47, 0.2, 10, 0, 0.8]];
    this.halos = makeHalos(u, [...meta.fairy.map((f) => [...f, 0.12]), ...lampsAt, [star[0], star[1], star[2] + 0.06, 15, 0, 0.5]], 0.13);
    this.group.add(this.halos, makeFire(u, [[...meta.fire, 0.42, 0.62], [meta.fire[0] - 0.06, meta.fire[1], meta.fire[2] + 0.05, 0.26, 0.40]]), makeBeams(u, [13, 13]), makeDust(u, engine.q.shafts ? 170 : 80, [-6.6, 6.6, 0.1, 6, -2.5, 2]), makeOutside(u, this.uOut));
    this.group.updateMatrixWorld(true);
    // The mirror over the basin hangs on the back wall, and looks at us
    const [mx, my, mz, mw, mh] = meta.mirror,
      at = new V3(mx, my, mz);
    this.walls = ["front"]; // only in the looking glass the house is closed
    this.show("front", false);
    this.mirror = new Mirror(this, { at: [mx, my, mz], w: mw * 2, h: mh * 2, door: { userData: { bind: at }, matrixWorld: new THREE.Matrix4().makeRotationY(-Math.PI / 2).setPosition(at) } });
    const L = this.lamps,
      F = meta.up;
    L.add("kitchen", -4.25, 1.9, 0.3, 4.6, "#ffb45e", 1.1);
    L.add("living", 1.3, 1.6, -0.2, 3.8, "#ffbf6e", 1);
    L.add("living2", -1.5, 2.1, 1.0, 3.6, "#ffbf6e", 0.8);
    L.add("bath", 5.1, 2.0, 0.3, 4.2, "#ffe6c0", 1.1);
    L.add("mormor", -3.5, F + 2.1, -0.2, 4.2, "#ffb888", 1);
    L.add("landing", -0.2, F + 2.3, 0.1, 4.2, "#ffc98a", 1);
    L.add("mine", 4.6, F + 2.3, 0.4, 4.6, "#ffc68a", 1.1);
    L.add("star", star[0], star[1], star[2] + 0.3, 3.6, "#ffd27a", 1.2);
    L.add("fire", meta.fire[0] - 0.2, 0.5, meta.fire[2] + 0.4, 3.2, "#ff7a30", 1.1);
    L.add("cook", s.cook[0], 0.7, s.cook[2], 1.8, "#ff8a40", 0.7);
    L.add("fridge", s.fridge[0] - 0.2, 1.2, s.fridge[2] - 0.4, 2.2, "#dff2ff", 1.6);
    L.add("shop", 0.2, -0.6, -2.0, 2.8, "#ffdca6", 0.8);
    L.add("windows", 0, 1.8, -2.0, 5, "#cfe2f6", 0.6);
    L.add("lava", 0.4, 0.2, 0.4, 5.5, "#ff5a1c", 2.5);
    for (const k of [0, 1]) L.add(`disco${k}`, 1.5 + 1.8 * k, 1.9, 1.2, 3.2, "#ffffff", 0);
    this.disco = null; // two colours while somebody dances
    for (let i = 0; i < 7; i++) this.j[`gift${i}`].scale.setScalar(0.0001);
  }
  /** A doll's house has no front, and round about it there is not night but a garden: a lens is welcome out there. */
  there(name) {
    return name === "front" || super.there(name);
  }
  /** … as long as it looks in: the wall that was taken away is nothing to look at. `pos`: a place in the world. */
  outward(pos, at) {
    return clamp((at.z - pos[2] + 0.5) * 2.5, 0, 4);
  }
  look(name) {
    this.own ??= { uMine: { value: new V3() }, uStars: { value: new V4() }, uLava: { value: new V4(0.4, 0.6, 0, 0) }, uGlowNight: { value: 0 } };
    const shadow = ["_blind", "kitchen", "living", "bath", "mormor", "landing", "mine", "stairs", "leaves"].includes(name);
    return name === "lava" ? { head: HEAD, own: this.own, detail: DETAIL + LAVA, key: "lava", shadow } : { head: HEAD, own: this.own, detail: DETAIL, key: "house", shadow };
  }
  // --- The two floors, and the stairs between them and down to the shop -----------------------------------------------------------
  /** In the stairwell there are two flights of stairs over each other: which one is it, for feet at this height? */
  heightAt(x, z, y = this.local.y) {
    const { x0, x1, z0, z1, up } = this.meta,
      X = x - this.origin.x,
      Z = z - this.origin.z,
      hi = y > up - 0.62;
    if (X < x0 - 0.5 || X > x1 + 0.5 || Z < z0 - 0.5 || Z > z1 + 1) return hi ? up : 0;
    const s = this.climb(X, Z);
    if (s <= 0) return hi ? up : 0;
    return y > s - 0.65 || X < this.meta.stairs.well[0] ? s : s - up;
  }
  /** How high the upper flight is here, over the floor below; the one to the shop lies a storey deeper. A foot finds the next step a little early. */
  climb(X, Z) {
    const { n, x, run, rise, z1, post, low, top } = this.meta.stairs,
      up = (d) => smooth(-0.1, 0, d);
    if (X > top || Z > z1 + 0.6) return 0;
    let h = 0;
    for (const [a, b, zf] of low) h += Z <= z1 ? up(X - a) : up((1 - Math.hypot(X < post ? (post - X) / (post - a) : (X - post) / (b - post), (Z - z1) / (zf - z1))) * 0.45);
    if (Z <= z1) for (let k = 2; k < n; k++) h += up(X - x - k * run);
    return h * rise;
  }
  /** The step somebody stands on: 0..13 on the way to the loft, 14..27 on the way up from the shop; -1: on a floor. */
  stepAt(p) {
    const X = p.x - this.origin.x,
      Z = p.z - this.origin.z,
      { n, rise } = this.meta.stairs,
      s = this.climb(X, Z);
    if (s <= 0.01) return -1;
    const k = Math.round(s / rise) - 1,
      y = this.heightAt(p.x, p.z, p.y);
    if (p.y > y + 0.35) return -1;
    return y < s - 1 ? n + k : k;
  }
  paceAt(x, z, y) {
    const X = x - this.origin.x,
      Z = z - this.origin.z;
    return this.climb(X, Z) > 0.1 && Z < this.meta.stairs.z1 + 0.05 ? 0.62 : 1;
  }
  press(k) {
    const { n } = this.meta.stairs;
    (k < n ? this.now.up[k] : this.now.low[k - n])?.kick(-9);
  }
  /** Which room is this (world place)? */
  roomAt(p) {
    const m = this.meta,
      X = p.x - this.origin.x;
    return p.y > m.up - 0.7 ? (X < m.cx ? "mormor" : X < m.dx ? "landing" : "mine") : X < m.ax ? "kitchen" : X < m.bx ? "living" : "bath";
  }
  surfaceAt(x, z, y = this.local.y) {
    const X = x - this.origin.x;
    return y < this.meta.up - 0.7 && (X < this.meta.ax || X > this.meta.bx) ? "stone" : "wood";
  }
  // --- Things the story can do ----------------------------------------------------------------------------------------------------
  /** A sofa cushion gives way, and throws you back. */
  spring(k, v = 6) {
    this.now.pads[k]?.kick(-v);
  }
  rock(v = 1.4) {
    this.now.rocker.kick(v);
  }
  pull() {
    this.now.chain.kick(-3.4);
  }
  colour(hex) {
    this.own.uMine.value.copy(C(hex));
  }
  // --- Light -------------------------------------------------------------------------------------------------------------------------
  light(dt, hour, night) {
    this.cull();
    this.hourNow = hour;
    let i = 0;
    while (i < DAY.length - 2 && DAY[i + 1][0] <= hour) i++;
    const a = DAY[i],
      b = DAY[i + 1],
      t = smooth(0, 1, (hour - a[0]) / (b[0] - a[0])),
      mix = (n) => lerp(a[n], b[n], t),
      { sky, sun } = this.day,
      { u, now, want, meta } = this;
    sky.copy(a[1]).lerp(b[1], t);
    sun.copy(a[3]).lerp(b[3], t);
    // hush 0..1: as dark as it ever gets, only the stars on the wallpaper shine
    const hush = (now.hush = damp(now.hush ?? 0, this.hush, 4, dt)),
      dusk = 1 - 0.9 * hush;
    const skyK = mix(2) * dusk,
      sunK = mix(4) * (1 - 0.85 * this.uOut.uWet.value),
      az = (mix(5) * Math.PI) / 180,
      el = (mix(6) * Math.PI) / 180,
      day = mix(10),
      T = this.time,
      f = 0.62 + 0.2 * Math.sin(T * 7.3) + 0.12 * Math.sin(T * 13.7 + 1.3) + 0.08 * Math.sin(T * 23.1 + 4),
      l = (this.lampNow = damp(this.lampNow ?? this.lamp ?? mix(7), this.lamp ?? mix(7), 5, dt)) * (1 - 0.8 * hush);
    now.star = damp(now.star, want.star, 6, dt);
    now.cook = damp(now.cook, want.cook, 4, dt);
    now.lava = damp(now.lava, want.lava, 2.4, dt);
    G.uSunDir.value.set(-Math.sin(az) * Math.cos(el), Math.sin(el), -Math.cos(az) * Math.cos(el));
    G.uSunCol.value.setRGB(sun.x * sunK, sun.y * sunK, sun.z * sunK);
    const w = this.warm.copy(sky).multiplyScalar(0.72 * skyK).addScaledVector(LAMP, 0.45 * l + 0.12 * day);
    this.lit("sky", sky, skyK * 2.3, WALLS, 0.9);
    this.lit("sun", sun, sunK * 1.4 * (0.25 + 0.75 * smooth(8, 24, mix(6))), SHINE, 0.3);
    const own = 1 - now.lamps[ROOMS.indexOf(this.roomAt(this.focus))]; // the lamp in here is out: then it shall be dark
    this.lit("fill", w, 0.34 * (1 - 0.62 * own * (1 - day)), FRONT, 0.8);
    const flame = (0.45 + 0.55 * l) * (0.55 + 0.6 * f);
    this.lit("fire", FIRE, flame * 0.8, this.at_fire ?? (this.at_fire = new V3(...meta.fire)), 1);
    this.lit("stairs", UP, (1.3 + 0.7 * l) * dusk, BELOW, 1);
    this.lit("fairy", LAMP, (0.35 + 0.9 * l) * dusk, LAMPS_AT.landing, 0.4);
    // Every room has a lamp of its own
    const on = ROOMS.map((r, k) => (now.lamps[k] = damp(now.lamps[k], this.on[r], 9, dt)) * (0.12 + 0.88 * l)),
      [kit, liv, bath, mor, lan, mine] = on;
    this.lit("kitchen", LAMP, 1.25 * kit, LAMPS_AT.kitchen, 1);
    this.lit("living", LAMP, 1.15 * liv, LAMPS_AT.living, 1);
    this.lit("bath", BATH, 1.05 * bath, LAMPS_AT.bath, 1);
    this.lit("mormor", LAMP, 1.1 * mor, LAMPS_AT.mormor, 1);
    this.lit("landing", LAMP, 1.1 * lan, LAMPS_AT.landing, 1);
    this.lit("mine", LAMP, 1.15 * mine, LAMPS_AT.mine, 1);
    this.lit("star", STAR, 1.3 * now.star, this.at_star ?? (this.at_star = new V3(...meta.spots.star)), 1);
    this.lit("cook", FIRE, now.cook * (0.5 + 0.7 * f) * 1.5, this.at_cook ?? (this.at_cook = new V3(-6.0, 0.6, -0.7)), 1);
    const fr = clamp(now.fridge.x);
    this.lit("fridge", ICE, fr * 1.6, this.at_fridge ?? (this.at_fridge = new V3(...meta.spots.fridgeIn).add(new V3(0, 1.2, 0))), 1);
    this.ambient(this.local.x, this.local.z, 0.85, 0.75, this.local.y);
    G.uSkyCol.value.r += 0.05 * w.x + 0.2 * now.lava;
    G.uSkyCol.value.g += 0.05 * w.y + 0.05 * now.lava;
    G.uSkyCol.value.b += 0.05 * w.z;
    G.uCloudShade.value = 0;
    G.uFog.value.set(0.0015, 0.0001, 0, 0.3);
    G.uFogCol.value.setRGB(w.x * 0.22, w.y * 0.22, w.z * 0.24);
    G.uFogSunCol.value.copy(G.uFogCol.value);
    G.uNight.value = night ?? 0;
    u.uEnvMid.value.copy(w).multiplyScalar(0.24);
    u.uEnvUp.value.copy(w).multiplyScalar(0.18);
    u.uEnvDown.value.set(0.09, 0.05, 0.026).multiplyScalar((0.4 + 0.6 * day + 0.4 * l) * dusk);
    u.uWinCol.value.copy(sky).multiplyScalar(skyK * (0.35 + 0.9 * day));
    // Sunbeams through two windows of the storey one is on
    const up = this.local.y > meta.up - 0.9,
      [g0, g1] = up ? [this.wins.high[0], this.wins.high[2]] : [this.wins.low[0], this.wins.low[1]];
    u.uGate.value[0].copy(g0);
    u.uGate.value[1].copy(g1);
    u.uGateZ.value[0].set(-2.68, 2, 2, 0);
    u.uGateZ.value[1].set(-2.68, 2, up ? 2 : 3, up ? 1 : 0);
    for (const g of u.uGateCol.value) g.set(sun.x * sunK, sun.y * sunK, sun.z * sunK, up ? 0.026 : 0.05);
    this.uOut.uDay.value.set(sky.x * (0.25 + 0.95 * day), sky.y * (0.25 + 0.95 * day), sky.z * (0.25 + 0.95 * day), day);
    this.uOut.uSunC.value.copy(sun).multiplyScalar(sunK * 0.45);
    this.uOut.uAwake.value = this.awake;
    this.uOut.uSnow.value = want.snow;
    this.own.uStars.value.set(...meta.spots.star.slice(0, 3), now.star);
    this.own.uGlowNight.value = lerp(0.9, 0.05, day) * (1 - 0.6 * mine);
    this.own.uLava.value.w = now.lava;
    this.own.uLava.value.z = lerp(0, 9, now.lava ** 1.4);
    const glow = u.uGlows.value,
      bulb = (k, c, v) => (glow[k].copy(c).multiplyScalar(3.3 * v + 0.05), k < 14 && glow[k + 16].copy(c).multiplyScalar(1.15 * v + 0.1));
    bulb(0, LAMP, kit);
    bulb(2, LAMP, liv);
    bulb(6, BATH, bath * 0.4);
    bulb(7, LAMP, mor);
    bulb(8, LAMP, lan);
    bulb(10, LAMP, mine * 0.42);
    glow[1].copy(FIRE).multiplyScalar(1.1 + 1.7 * f);
    glow[3].copy(FLAME).multiplyScalar((1.6 + 1.2 * f) * (0.4 + 0.6 * l));
    glow[4].copy(LAMP).multiplyScalar(0.55 + 0.75 * l);
    glow[5].copy(STAR).multiplyScalar(0.12 + 3.2 * now.star);
    glow[15].copy(STAR).multiplyScalar(3.2 * now.star);
    glow[9].copy(ICE).multiplyScalar(0.1 + 2.6 * fr);
    glow[11].copy(FIRE).multiplyScalar(now.cook * (1.0 + 1.6 * f));
    for (let n = 0; n < 5; n++) glow[24 + n].copy(FAIRY[n]).multiplyScalar(3.0 * (0.25 * dusk + 0.75 * l));
    // Lamps for people
    const L = this.lamps;
    L.kitchen.power = kit;
    L.living.power = 0.9 * liv;
    L.living2.power = 0.7 * liv;
    L.bath.power = 0.9 * bath;
    L.mormor.power = 0.9 * mor;
    L.landing.power = 0.9 * lan;
    L.mine.power = 0.95 * mine;
    L.star.power = 0.8 * now.star;
    L.fire.power = flame;
    L.cook.power = 0.6 * now.cook * (0.5 + 0.7 * f);
    L.fridge.power = 1.4 * fr;
    L.shop.power = 0.8 + 0.3 * l;
    L.windows.power = 0.6 * skyK * day;
    L.windows.col.copy(sky);
    L.lava.power = 1.9 * now.lava * (0.85 + 0.15 * Math.sin(T * 2.1));
    L.lava.pos.x = clamp(this.local.x, -2, 3);
    this.party = damp(this.party ?? 0, this.disco ? 1 : 0, 5, dt);
    for (const k of [0, 1]) {
      const D = L[`disco${k}`],
        beat = Math.floor(T * 2) + k;
      if (this.disco) D.col.set(this.disco[beat % 2]);
      D.power = this.party * (1.1 + 0.9 * (1 - ((T * 2) % 1)));
      D.pos.x = 1.5 + 1.8 * k + 0.5 * Math.sin(T * 1.7 + k * 2);
    }
    this.engine.focus.set(this.origin.x, 3, this.origin.z);
    const p = this.engine.post;
    p.exposure = 1;
    p.u.uBloom.value = 0.4;
    p.u.uVignette.value = 0.34;
  }
  update(dt, time, focus) {
    this.time = time;
    if (focus) this.focus.copy(focus);
    const l = this.local.copy(this.focus).sub(this.origin),
      { want, now, j } = this,
      turn = (n, axis, v) => (j[n].rotation[axis] = v);
    turn("fridge", "y", 2.7 * Math.max(0, now.fridge.step(dt, want.fridge)));
    turn("lid", "x", -1.55 * Math.max(0, now.lid.step(dt, want.lid)));
    turn("trunk", "z", 1.75 * Math.max(0, now.trunk.step(dt, want.trunk)));
    j.chain.position.y = j.chain.userData.rest.y + Math.min(0, now.chain.step(dt, 0)) * 0.6;
    turn("chain", "z", 0.05 * Math.sin(time * 3.1) * (0.2 + Math.abs(now.chain.x) * 6));
    now.rocker.step(dt, 0);
    const yaw = (-34 * Math.PI) / 180,
      a = 0.2 * now.rocker.x + 0.012 * Math.sin(time * 1.1);
    j.rocker.rotation.set(a * Math.cos(yaw), 0, -a * Math.sin(yaw));
    this.rocking = a;
    now.pads.forEach((s, k) => {
      const v = clamp(s.step(dt, 0), -1, 0.4);
      j[`pad${k}`].scale.set(1 - 0.1 * v, 1 + 0.55 * v, 1 - 0.1 * v);
    });
    const { n } = this.meta.stairs;
    for (let k = 0; k < n; k++) {
      j[`up${k}`].position.y = j[`up${k}`].userData.rest.y + clamp(now.up[k].step(dt, 0), -1, 0.3) * 0.03;
      j[`low${k}`].position.y = j[`low${k}`].userData.rest.y + clamp(now.low[k].step(dt, 0), -1, 0.3) * 0.03;
    }
    // The clocks tell the time of the island
    const h = this.hourNow ?? 10,
      big = (-h / 12) * Math.PI * 2,
      small = -(h % 1) * Math.PI * 2,
      cy = (16 * Math.PI) / 180;
    j.khour.rotation.z = big;
    j.kmin.rotation.z = small;
    AX.set(Math.sin(cy), 0, Math.cos(cy));
    j.hour.quaternion.setFromAxisAngle(AX, big);
    j.minute.quaternion.setFromAxisAngle(AX, small);
    j.pendulum.quaternion.setFromAxisAngle(AX, 0.12 * Math.sin(time * 3.14));
    for (const [k, name] of [[0, "lampK"], [3, "lampM"], [5, "lampO"]]) {
      turn(name, "z", 0.018 * Math.sin(time * 0.9 + k) + now.swing[k].step(dt, 0) * 0.1);
      turn(name, "x", 0.013 * Math.sin(time * 0.73 + 1 + k));
    }
    turn("planets", "y", time * 0.12);
    now.record = damp(now.record, want.record, 2, dt);
    now.spin += dt * 4.2 * now.record;
    turn("starlamp", "y", 0.35 * Math.sin(time * 0.5) * now.star);
    // Two quilts, and somebody small and not so small that breathes below them
    const asleep = (now.asleep = damp(now.asleep ?? 0, this.sleeping ?? 0, 4, dt));
    j.quiltM.scale.y = 1 + asleep * (1.45 + 0.14 * Math.sin(time * 1.25));
    j.quiltK.scale.setScalar(want.bed ? 0.0001 : 1); // somebody lies there, under one that moves (story/loft.js)
    j.teeth.position.y = j.teeth.userData.rest.y + 0.018 * Math.max(0, Math.sin(time * 7)) * (this.chatter ?? 0);
    this.gifts.forEach((v, k) => {
      const o = j[`gift${k}`],
        s = (o.userData.s ??= new Spring(0, 160, 10));
      o.scale.setScalar(Math.max(0.0001, s.step(dt, v)));
    });
    this.joints.dirty = true;
    this.lamps.update(dt, l.x, l.y + 0.7, l.z);
    this.joints.update();
  }
}
const AX = new V3();
