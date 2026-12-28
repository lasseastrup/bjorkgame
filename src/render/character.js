// How everybody looks: soft toy-like light, fur, knitted wool, jelly, galaxies, faces that are
// drawn by the shader (so expressions cost nothing) and big wet eyes.
import * as THREE from "three";
import { G, GLSL_COMMON, GLSL_LIGHT, DEFINES } from "./globals.js";

const SKIN = /* glsl */ `
  attribute vec4 color, aBone, aWeight, aMat;
  uniform vec4 uBones[BONES * 3]; uniform vec3 uLo; uniform float uScale; uniform float uJelly;
  varying vec3 vBind, vBindN, vW, vN; varying vec4 vCol, vMat;
  void skin(vec3 bp, vec3 bn, out vec3 p, out vec3 n){
    ivec4 b = ivec4(aBone + 0.5) * 3; vec4 w = aWeight;
    vec4 r0 = uBones[b.x] * w.x + uBones[b.y] * w.y + uBones[b.z] * w.z + uBones[b.w] * w.w;
    vec4 r1 = uBones[b.x + 1] * w.x + uBones[b.y + 1] * w.y + uBones[b.z + 1] * w.z + uBones[b.w + 1] * w.w;
    vec4 r2 = uBones[b.x + 2] * w.x + uBones[b.y + 2] * w.y + uBones[b.z + 2] * w.z + uBones[b.w + 2] * w.w;
    vec4 q = vec4(bp, 1.0); p = vec3(dot(r0, q), dot(r1, q), dot(r2, q));
    n = normalize(vec3(dot(r0.xyz, bn), dot(r1.xyz, bn), dot(r2.xyz, bn)));
  }
  vec3 bindPos(){ return uLo + position.xyz * uScale; }
`;

const BODY_V = /* glsl */ `
  uniform float uInflate;
  void main(){
    vec3 bp = bindPos(), bn = normal.xyz;
    if (uJelly > 0.0) bp += bn * uJelly * (sin(uTime * 3.1 + bp.y * 9.0) + sin(uTime * 2.3 + bp.x * 11.0 + bp.z * 7.0)) * 0.006;
    bp += bn * uInflate;
    skin(bp, bn, vW, vN);
    vBind = bp; vBindN = bn; vCol = color; vMat = aMat;
    gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.0);
  }`;

export const FACE_GLSL = /* glsl */ `
  uniform vec4 uFace;   // centre x, y, scale, which way is front (min normal z)
  uniform vec4 uEyeP;   // half distance, half width, half height, lashes (0 = no drawn eyes)
  uniform vec4 uEyeS;   // open left, open right, happy, pupil
  uniform vec4 uLook;   // x, y, sparkle, tears
  uniform vec4 uBrow;   // height, tilt, thickness, half length
  uniform vec4 uMouth;  // open, half width, smile, y
  uniform vec4 uMouth2; // teeth, tongue, skew, line thickness (0 = no mouth)
  uniform vec4 uBlush;  // rgb, amount
  uniform vec3 uIris, uBrowCol, uLip;
  float aa(float d){ return smoothstep(0.75, -0.75, d / max(fwidth(d), 1e-5)); }
  float ell(vec2 p, vec2 r){ float k = length(p / r); return (k - 1.0) * min(r.x, r.y); }
  float seg(vec2 p, vec2 a, vec2 b, float ra, float rb){ vec2 d = b - a; float t = clamp(dot(p - a, d) / dot(d, d), 0.0, 1.0); return length(p - a - d * t) - mix(ra, rb, t); }
  vec3 drawEye(vec3 c, vec2 p, float open, float side){
    vec2 r = uEyeP.yz; vec3 ink = vec3(0.045, 0.022, 0.02);
    float o = clamp(open, 0.0, 1.35);
    if (o > 0.09) {
      vec2 q = p + vec2(0.0, r.y * (1.0 - min(o, 1.0)) * 0.45); vec2 e = vec2(r.x * mix(1.12, 1.0, min(o, 1.0)), r.y * o);
      float d = ell(q, e); float in_ = aa(d);
      vec3 w = mix(vec3(0.80, 0.84, 0.92), vec3(1.0), smoothstep(e.y, -e.y * 0.4, q.y));
      vec2 ic = uLook.xy * vec2(0.42 * r.x, 0.34 * r.y); vec2 ip = q - ic; ip.y *= mix(1.0, 0.92, 1.0);
      float ri = r.x * 0.96; float id = length(ip) - ri;
      float iy = ip.y / ri;
      vec3 ir = mix(uIris * 1.55 + 0.05, uIris * 0.42, smoothstep(-0.8, 0.75, iy)); ir = mix(ir, ink, smoothstep(-0.30, 0.02, id / ri) * 0.8);
      ir = mix(ir, ink * 0.55, aa(length(ip * vec2(1.0, 0.94)) - ri * 0.56 * uEyeS.w));
      w = mix(w, ir, aa(id));
      float sp = 1.0 + 0.35 * uLook.z;
      w = mix(w, vec3(1.0), aa(length(ip - vec2(-0.30, 0.42) * ri) - ri * 0.27 * sp));
      w = mix(w, vec3(1.0), aa(length(ip - vec2(0.34, -0.38) * ri) - ri * 0.13 * sp) * 0.9);
      w = mix(w, vec3(1.0), aa(length(ip - vec2(0.02, -0.62) * ri) - ri * 0.08) * uLook.z);
      c = mix(c, w, in_);
      // Lid line, heavier on top
      float up = smoothstep(-0.55, 0.75, q.y / max(e.y, 1e-3));
      float th = r.x * mix(0.05, 0.27, up); c = mix(c, ink, aa(abs(d + th * 0.35) - th * 0.5) * mix(0.35, 1.0, up));
      if (uEyeP.w > 0.0) for (int i = 0; i < 3; i++) {
        float a = 0.55 + float(i) * 0.34; vec2 a0 = vec2(side * cos(a) * e.x, sin(a) * e.y), a1 = a0 + vec2(side * cos(a * 0.8), sin(a)) * r.x * 0.42 * uEyeP.w;
        c = mix(c, ink, aa(seg(q, a0, a1, r.x * 0.075, r.x * 0.02)));
      }
    } else {
      float k = mix(-1.0, 1.0, uEyeS.z); float y = p.y - k * r.y * (0.32 - 0.62 * (p.x * p.x) / (r.x * r.x)) + (1.0 - uEyeS.z) * r.y * 0.12;
      float d = max(abs(y) - r.x * 0.13, abs(p.x) - r.x * 1.12); c = mix(c, ink, aa(d));
    }
    return c;
  }
  vec3 drawFace(vec3 c, vec3 bp, vec3 bn){
    if (bn.z < uFace.w) return c;
    vec2 p = (bp.xy - uFace.xy) / uFace.z;
    float side = p.x > 0.0 ? 1.0 : -1.0;
    c = mix(c, uBlush.rgb, uBlush.a * smoothstep(0.24, 0.02, length((p - vec2(side * uEyeP.x * 1.38, -uEyeP.z * 1.42)) * vec2(1.0, 1.35))));
    if (uEyeP.y > 0.0) {
      c = drawEye(c, p - vec2(side * uEyeP.x, 0.0), side > 0.0 ? uEyeS.x : uEyeS.y, side);
      if (uBrow.z > 0.0) {
        vec2 q = p - vec2(side * uEyeP.x, uEyeP.z + 0.10 + uBrow.x); q.x *= side; float a = uBrow.y; q = mat2(cos(a), sin(a), -sin(a), cos(a)) * q;
        q.y += q.x * q.x * 1.3; c = mix(c, uBrowCol, aa(seg(q, vec2(-uBrow.w, 0.0), vec2(uBrow.w, 0.0), uBrow.z, uBrow.z * 0.55)) * 0.92);
      }
    }
    if (uMouth2.w > 0.0) {
      vec2 q = p - vec2(uMouth2.z * 0.12, uMouth.w); float w = uMouth.y, o = uMouth.x, t = clamp(q.x / w, -1.0, 1.0), u = 1.0 - t * t;
      float mid = uMouth.z * w * 0.62 * (t * t - 0.42) + uMouth2.z * t * 0.05;
      float hi = mid + o * w * 0.18 * u, lo = mid - o * w * 1.25 * pow(u, 0.62);
      float inside = max(max(q.y - hi, lo - q.y), abs(q.x) - w); vec3 ink = vec3(0.10, 0.022, 0.03);
      if (o > 0.04) {
        vec3 m = mix(vec3(0.17, 0.018, 0.03), vec3(0.36, 0.05, 0.06), smoothstep(hi, lo, q.y));
        float ty = lo + o * w * 0.34 * uMouth2.y; m = mix(m, vec3(0.78, 0.20, 0.22), aa(ell(q - vec2(0.0, ty - w * 0.22), vec2(w * 0.62, w * 0.42))) * uMouth2.y);
        if (uMouth2.x > 0.0) m = mix(m, vec3(0.98, 0.96, 0.90), aa(max(hi - w * 0.30 * uMouth2.x - q.y, abs(q.x) - w * 0.80)));
        c = mix(c, m, aa(inside));
      }
      float ln = max(min(abs(q.y - hi), abs(q.y - lo)) - uMouth2.w, abs(q.x) - w); if (o <= 0.04) ln = max(abs(q.y - mid) - uMouth2.w, abs(q.x) - w);
      c = mix(c, mix(ink, uLip, 0.25), aa(ln) * 0.92);
      vec2 cn = vec2(abs(q.x) - w, q.y - (uMouth.z * w * 0.62 * 0.58)); c = mix(c, mix(ink, uLip, 0.25), aa(length(cn) - uMouth2.w * 1.25) * 0.9);
    }
    return c;
  }
`;

const BODY_F = /* glsl */ `
  uniform vec3 uOutfit, uHair, uSkin, uAccent, uShoes, uShoesR, uGlow; uniform float uGrey, uDrawn, uFill, uHurt, uScale, uScalp;
  uniform vec3 uZenith, uHorizon;
  varying vec3 vBind, vBindN, vW, vN; varying vec4 vCol, vMat;
  float tri(sampler2D t, vec3 p, vec3 n){ vec3 w = pow(abs(n), vec3(4.0)); w /= w.x + w.y + w.z; return texture2D(t, p.zy).a * w.x + texture2D(t, p.xz).a * w.y + texture2D(t, p.xy).a * w.z; }
  vec3 stars(vec3 v, vec3 n){
    vec3 c = mix(vec3(0.030, 0.010, 0.085), vec3(0.09, 0.02, 0.20), vCol.r);
    vec2 s = gl_FragCoord.xy / uResolution.y; vec2 off = vBind.xy * 0.35;
    float neb = texture2D(uNoise, s * 0.9 + off + uTime * 0.004).r, neb2 = texture2D(uNoise, s * 1.7 - off - uTime * 0.006).r;
    c += vec3(0.55, 0.12, 0.75) * smoothstep(0.45, 0.8, neb) * 0.55 + vec3(0.10, 0.35, 0.85) * smoothstep(0.5, 0.8, neb2) * 0.5;
    for (int i = 0; i < 3; i++) {
      float f = 26.0 + float(i) * 24.0; vec2 q = (s + off * (0.4 + float(i) * 0.25)) * f; vec2 g = floor(q), h = hash22(g + float(i) * 17.0);
      float d = length(fract(q) - 0.2 - h * 0.6); float tw = 0.55 + 0.45 * sin(uTime * (2.0 + h.x * 4.0) + h.y * 40.0);
      c += mix(vec3(1.0, 0.85, 0.6), vec3(0.7, 0.85, 1.0), h.x) * spark(d, 0.13, f / uResolution.y) * step(0.62, hash12(g + 3.1)) * tw * (2.4 - float(i) * 0.5);
    }
    return c;
  }
  void main(){
    int id = int(vMat.w * 255.0 + 0.5);
    #ifdef SEEN
      float see = seen(vBind, id); if (see < 0.0) discard;
    #endif
    vec3 n = normalize(vN), v = normalize(cameraPosition - vW);
    vec3 alb = pow(vCol.rgb, vec3(2.2)); float ao = vCol.a, gloss = vMat.y; vec3 trans = vec3(vMat.z); float rim = 0.55; vec3 emit = vec3(0.0);
    if (id == 2) alb *= uOutfit; else if (id == 3) alb *= uHair; else if (id == 4 || id == 1) alb *= uSkin; else if (id == 15) alb *= uAccent;
    else if (id == 48) { // rubber boots with a pale edge and a pale sole; brighter than one: there is a lamp in it
      vec3 b = vBind.x > 0.0 ? uShoes : uShoesR; float e = smoothstep(0.60, 0.82, vCol.r);
      alb = mix(min(b, vec3(1.0)), vec3(1.0, 0.89, 0.62), e); emit = max(b - 1.0, vec3(0.0)) * (1.0 - 0.35 * e);
    }
    float d = tri(uNoise, vBind * 1.6 / max(uScale, 0.3) , vBindN) - 0.5;
    alb *= 1.0 + d * 0.16;
    if (id == 3) { float a = atan(vBind.x, vBind.z); float s = texture2D(uNoise, vec2(a * 2.3 + vBind.y * 0.6, vBind.y * 0.35)).a; alb *= 0.74 + 0.52 * s; }
    if (id == 5) { // knitting
      float a = atan(vBind.x, vBind.z) * 9.5; vec2 s = vec2(a, vBind.y * 62.0); float z = abs(fract(s.x) - 0.5); float k = abs(fract(s.y + z * 1.1) - 0.5) * 2.0;
      alb *= 0.70 + 0.42 * smoothstep(0.05, 0.75, k) * smoothstep(0.02, 0.16, z) ; n = normalize(n + v * (k - 0.5) * 0.25);
    }
    if (id == 12) { float w = sin(vBind.x * 420.0) * sin(vBind.y * 420.0); alb *= 1.0 + w * 0.05; }
    if (id == 13) alb = mix(alb, alb * vec3(1.5, 1.35, 0.7), smoothstep(-0.05, 0.25, d));
    if (id == 14) alb *= 0.8 + 0.9 * (d + 0.25);
    if (id == 1) alb = drawFace(alb, vBind, vBindN);
    // Under the hero's hair the head has the colour of the hair: a seam lets a pixel through now and then, and skin in there would glitter
    if (id == 1) alb = mix(alb, uHair * 0.9, uScalp * smoothstep(0.645, 0.665, vBind.y * 0.772 - vBind.z * 0.637) * smoothstep(0.785, 0.80, vBind.y));
    #ifdef PATTERN
      gV = v; gN = n; alb = pattern(alb, vBind, vBindN, id);
    #endif
    float sh = sunShadow(vW + n * 0.02, n) * cloudShadow(vW.xz);
    vec3 c;
    if (id == 6) {
      vec3 r = reflect(-v, n); vec3 env = mix(uGroundCol * 1.2, mix(uHorizon, uZenith, sat(r.y)), smoothstep(-0.15, 0.2, r.y));
      c = alb * (env * 1.1 + uSunCol * 0.30 * sh * sat(dot(n, uSunDir))) + uSunCol * pow(sat(dot(r, uSunDir)), 48.0) * 1.6 * sh + pointLights(vW, n) * alb;
      c *= 0.4 + 0.6 * ao;
    } else if (id == 9) {
      c = stars(v, n) + (uSkyCol * 0.5 + 0.1) * pow(1.0 - abs(dot(n, v)), 3.0) * vec3(0.55, 0.35, 1.0);
      float coat = smoothstep(0.02, 0.13, vMat.x); // where fur grows on it, the sky is covered
      if (coat > 0.0) c = mix(c, storyLight(alb, n, v, vW, ao, sh, gloss, trans, rim) + alb * (uSkyCol * 0.18 + uFill + kindShade(n)) * ao, coat);
    }
    else {
      vec3 amb = uSkyCol * 0.18 * alb * ao; // characters get a little more light than the world, so they always read
      c = storyLight(alb, n, v, vW, ao, sh, gloss, trans, rim) + amb + alb * ((uFill + kindShade(n)) * ao + shadeFill(n, sh) * mix(ao, 1.0, 0.4));
      if (id == 4 || id == 1) { float t = dot(n, uSunDir); c += uSkin * uSunCol * vec3(0.55, 0.14, 0.07) * smoothstep(-0.25, 0.12, t) * smoothstep(0.5, 0.12, t) * 0.17 * (0.4 + 0.6 * sh); }
      if (id == 11) { // jelly: light gathers inside and at the rim
        float f = pow(1.0 - sat(dot(n, v)), 2.0); c = mix(c * 0.78, alb * (uSkyCol * 1.1 + uSunCol * 0.55 * sh), 0.45) + alb * (0.25 + f * 1.1) * (uSkyCol * 0.7 + uSunCol * 0.35);
      }
    }
    if (id == 48) c += emit;
    if (id == 8) { emit = alb * uGlow; c = mix(c, emit, sat(max(uGlow.r, max(uGlow.g, uGlow.b)))); }
    float gl = dot(c, vec3(0.3, 0.6, 0.1)); c = mix(c, vec3(gl) * vec3(0.96, 0.98, 1.04), uGrey);
    c = mix(c, vec3(1.4, 1.3, 1.1), uHurt);
    #ifdef SEEN
      c = mix(c, uWet, smoothstep(0.016, 0.004, see));
    #endif
    gl_FragColor = vec4(applyFog(c, vW), 1.0 - uDrawn);
  }`;

const FUR_V = /* glsl */ `
  uniform float uFurLen, uShells; uniform vec3 uFurBend; varying float vH, vFur;
  void main(){
    vH = (float(gl_InstanceID) + 1.0) / uShells;
    vec3 bp = bindPos(), bn = normal.xyz; vFur = aMat.x;
    skin(bp, bn, vW, vN);
    float L = uFurLen * aMat.x;
    vec3 wave = vec3(sin(uTime * 2.1 + bp.y * 7.0), 0.0, cos(uTime * 1.7 + bp.x * 8.0)) * 0.10;
    vec3 dir = normalize(vN + (uFurBend + wave + vec3(0.0, -0.45, 0.0)) * vH * vH * 0.9);
    vW += dir * L * vH; vN = normalize(mix(vN, dir, 0.35));
    vBind = bp; vBindN = bn; vCol = color; vMat = aMat;
    gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.0);
  }`;
const FUR_F = /* glsl */ `
  uniform float uFurDense, uFurClump, uFurRoot, uGrey, uDrawn, uFill; uniform vec3 uOutfit, uHair, uSkin, uAccent;
  varying vec3 vBind, vBindN, vW, vN; varying vec4 vCol, vMat; varying float vH, vFur;
  vec2 strand(vec2 p){ return vec2(texture2D(uNoise, p * uFurDense).b, texture2D(uNoise, p * uFurClump).g); }
  void main(){
    if (vFur < 0.03) discard;
    #ifdef SEEN
      if (seen(vBind, int(vMat.w * 255.0 + 0.5)) < 0.006) discard;
    #endif
    vec3 w = pow(abs(vBindN), vec3(6.0)); w /= w.x + w.y + w.z;
    vec2 s = strand(vBind.zy + 0.31) * w.x + strand(vBind.xz) * w.y + strand(vBind.xy + 0.17) * w.z;
    // Hairs thinner than a pixel melt together; one by one they would glitter with every step the camera takes
    float px = max(length(dFdx(vBind)), length(dFdy(vBind))) * uFurDense * 256.0; s.x = mix(s.x, 0.5, smoothstep(0.40, 1.30, px));
    float clump = 1.0 - s.y; float len = mix(0.45, 1.05, clump) ;
    float h = vH / len; if (h > 1.0) discard;
    if (s.x < 0.16 + 0.62 * h * h) discard;
    vec3 alb = pow(vCol.rgb, vec3(2.2)); int id = int(vMat.w * 255.0 + 0.5);
    if (id == 2) alb *= uOutfit; else if (id == 3) alb *= uHair; else if (id == 15) alb *= uAccent;
    #ifdef PATTERN
      gV = normalize(cameraPosition - vW); gN = normalize(vN); alb = pattern(alb, vBind, vBindN, id);
    #endif
    alb *= mix(uFurRoot, 1.02, smoothstep(0.0, 0.95, h)) * (0.84 + 0.26 * clump);
    vec3 n = normalize(vN), v = normalize(cameraPosition - vW);
    float ao = mix(0.35, 1.0, vCol.a) * mix(0.62, 1.0, h);
    float sh = sunShadowV2(vW + n * 0.05) * cloudShadow(vW.xz);
    vec3 c = storyLight(alb, n, v, vW, ao, sh, 0.0, vec3(0.45 * h), 0.75 * h) + alb * ((uSkyCol * 0.18 + uFill + kindShade(n)) * ao + shadeFill(n, sh) * mix(ao, 1.0, 0.5));
    float gl = dot(c, vec3(0.3, 0.6, 0.1)); c = mix(c, vec3(gl), uGrey);
    gl_FragColor = vec4(applyFog(c, vW), 1.0 - uDrawn);
  }`;

const EYE_V = /* glsl */ `
  uniform mat4 uM; varying vec3 vL, vW, vN; 
  void main(){ vL = normalize(position); vec4 w = uM * vec4(position, 1.0); vW = w.xyz; vN = normalize(mat3(uM) * normal); gl_Position = projectionMatrix * viewMatrix * w; }`;
const EYE_F = /* glsl */ `
  uniform vec3 uIris, uIris2, uRing, uWhite, uLid; uniform vec4 uEye; // iris angle, pupil, open, tilt
  uniform vec4 uGaze; // yaw, pitch, sparkle, lower lid
  uniform float uGrey, uDrawn, uSlit, uFill, uEmit, uJoy; uniform vec3 uZenith, uHorizon;
  varying vec3 vL, vW, vN;
  void main(){
    vec3 l = normalize(vL), n = normalize(vN), v = normalize(cameraPosition - vW);
    float cy = cos(uGaze.x), sy = sin(uGaze.x), cp = cos(uGaze.y), sp = sin(uGaze.y);
    vec3 g = vec3(sy * cp, sp, cy * cp); vec3 rx = normalize(cross(vec3(0.0, 1.0, 0.0), g)), ry = cross(g, rx);
    float ang = acos(clamp(dot(l, g), -1.0, 1.0)); vec2 q = vec2(dot(l, rx), dot(l, ry)); float a = atan(q.y, q.x); q = normalize(q + 1e-5) * ang;
    float ri = uEye.x, px = fwidth(ang) * 1.2 + 1e-4;
    vec3 c = uWhite * mix(0.80, 1.0, smoothstep(-0.7, 0.6, l.y)); c = mix(c, uWhite * vec3(1.0, 0.72, 0.70), smoothstep(ri * 1.4, 2.0, ang) * 0.35);
    float k = ang / ri;
    float fib = texture2D(uNoise, vec2(a * 0.95, k * 0.12)).a;
    vec3 ir = mix(uIris2, uIris, smoothstep(0.35, 0.95, k + (fib - 0.5) * 0.5)); ir *= 0.72 + 0.56 * fib;
    ir += uIris2 * smoothstep(0.55, -0.95, q.y / ri) * smoothstep(1.0, 0.55, k) * 0.75; // light pooling at the bottom
    ir = mix(ir, uRing, smoothstep(0.80, 0.99, k)); ir *= 1.0 - 0.45 * smoothstep(0.1, 1.0, q.y / ri);
    vec2 pp = q * vec2(mix(1.0, 2.7, uSlit), mix(1.0, 0.86, uSlit)); float pr = ri * uEye.y;
    ir = mix(ir, vec3(0.012, 0.008, 0.016), smoothstep(pr + px * 1.5, pr - px * 1.5, length(pp)));
    c = mix(c, ir, smoothstep(ri + px, ri - px, ang));
    float sh = sunShadow(vW + n * 0.03, n) * cloudShadow(vW.xz);
    vec3 lit = uSunCol * smoothstep(-0.3, 0.7, dot(n, uSunDir)) * sh * 0.75 + mix(uGroundCol, uSkyCol, n.y * 0.5 + 0.5) * 0.95 + kindShade(n) + shadeFill(n, sh) + pointLights(vW, n) + uFill + 0.05;
    // The lids shade the ball beneath them.
    float edge = uEye.z * 1.16 - 0.16; float curve = edge + uEye.w * l.x - 0.10 * l.x * l.x; float low = -1.02 + uGaze.w * 1.0 + 0.12 * l.x * l.x;
    low = mix(low, curve + 0.02, smoothstep(0.22, 0.0, uEye.z)); // shut: the lower lid comes up to meet the upper
    float lid = max(l.y - curve, low - l.y);
    vec3 col = c * lit * mix(1.0, 0.55, smoothstep(-0.42, 0.0, l.y - curve)) + c * uEmit;
    // Reflections: fixed to the viewer so the eyes always look alive.
    vec3 vr = normalize(vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0])), vu = normalize(vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]));
    vec2 hn = vec2(dot(n, vr), dot(n, vu));
    float h1 = smoothstep(0.215, 0.165, length((hn - vec2(-0.27, 0.36)) * vec2(1.0, 0.85))), h2 = smoothstep(0.085, 0.055, length(hn - vec2(0.30, -0.24)));
    col = mix(col, vec3(1.25), h1 * 0.96); col = mix(col, vec3(1.1), h2 * 0.75);
    float h3 = smoothstep(0.06, 0.03, length(hn - vec2(-0.02, 0.10))) + smoothstep(0.05, 0.03, length(hn - vec2(-0.40, 0.02))); col = mix(col, vec3(1.2), h3 * uGaze.z);
    vec3 r = reflect(-v, n); float fr = 0.03 + 0.6 * pow(1.0 - sat(dot(n, v)), 4.0); col = mix(col, mix(uHorizon, uZenith, sat(r.y)), fr * 0.7);
    vec3 lc = uLid * lit * mix(1.0, 0.82, smoothstep(0.0, 0.5, lid)); lc += uLid * uSkyCol * 0.25 * pow(1.0 - sat(dot(n, v)), 3.0);
    float m = smoothstep(-0.012, 0.012, lid); m = max(m, smoothstep(0.45, 0.8, uJoy)); col = mix(col, lc, m);
    float arch = l.y - (0.30 - 0.85 * l.x * l.x); // the closed, laughing eye
    float line = mix(smoothstep(0.05, 0.02, abs(lid - 0.012)), smoothstep(0.075, 0.045, abs(arch)) * smoothstep(0.86, 0.80, abs(l.x)), smoothstep(0.45, 0.8, uJoy));
    col = mix(col, uLid * 0.10, line * 0.88); // lash line
    float gl = dot(col, vec3(0.3, 0.6, 0.1)); col = mix(col, vec3(gl), uGrey);
    gl_FragColor = vec4(applyFog(col, vW), 1.0 - uDrawn);
  }`;

const lin = (c) => new THREE.Color(c);
/** One cheap shadow tap for the many layers of fur. */
const FUR_SHADOW = /* glsl */ `
  float sunShadowV2(vec3 wp){
    vec4 c = uShadowMatN * vec4(wp, 1.0); vec2 e = abs(c.xy - 0.5) * 2.0; if (max(e.x, e.y) > 0.98 || c.z > 1.0) return 1.0;
    float r = uShadowInfo.x * 2.5; vec3 q = vec3(c.xy, c.z - 0.0005);
    return mix(1.0, 0.5 * (textureLod(uShadowN, q + vec3(r, r * 0.5, 0.0), 0.0) + textureLod(uShadowN, q - vec3(r, r * 0.5, 0.0), 0.0)), uShadowInfo.z);
  }`;

/**
 * `seen`: GLSL for somebody who can be invisible, or partly. It declares `uniform vec3 uWet` (the colour of the edge) and
 * `float seen(vec3 bind, int kind)`: metres to the edge of what can be seen, below 0 it cannot.
 */
export function characterMaterials(data, { pattern = "", seen = "", colours = {}, shells = 0, furLen = data.fur, furDense = 0.62, furClump = 1.1, furRoot = 0.46 } = {}) {
  const n = data.joints.length;
  const u = {
    ...G,
    uBones: { value: new Float32Array(n * 12) },
    uLo: { value: new THREE.Vector3(...data.lo) },
    uScale: { value: data.scale },
    uJelly: { value: 0 },
    uInflate: { value: 0 },
    uOutfit: { value: lin(colours.outfit ?? "#ffffff") },
    uHair: { value: lin(colours.hair ?? "#ffffff") },
    uSkin: { value: lin(colours.skin ?? "#ffffff") },
    uAccent: { value: lin(colours.accent ?? "#ffffff") },
    uShoes: { value: lin(colours.shoes ?? "#ffffff") }, // left
    uShoesR: { value: lin(colours.shoes ?? "#ffffff") },
    uGlow: { value: new THREE.Color(1.6, 1.5, 1.2) },
    uGrey: { value: 0 },
    uDrawn: { value: 0 },
    uScalp: { value: 0 }, // 1 = a head with hair on it: under the hair it has the colour of the hair
    uFill: { value: 0.03 },
    uHurt: { value: 0 },
    uFace: { value: new THREE.Vector4(0, 0, 1, 0.1) },
    uEyeP: { value: new THREE.Vector4(0.4, 0, 0.2, 0) },
    uEyeS: { value: new THREE.Vector4(1, 1, 0, 1) },
    uLook: { value: new THREE.Vector4() },
    uBrow: { value: new THREE.Vector4(0, 0, 0.022, 0.1) },
    uMouth: { value: new THREE.Vector4(0, 0.16, 0.5, -0.4) },
    uMouth2: { value: new THREE.Vector4(1, 1, 0, 0) },
    uBlush: { value: new THREE.Vector4(1, 0.3, 0.25, 0) },
    uIris: { value: lin("#5a3a22") },
    uBrowCol: { value: lin("#3a2418") },
    uLip: { value: lin("#b0504a") },
    uFurLen: { value: furLen },
    uShells: { value: Math.max(1, shells) },
    uFurBend: { value: new THREE.Vector3() },
    uFurDense: { value: furDense },
    uFurClump: { value: furClump },
    uFurRoot: { value: furRoot }, // how dark the fur is at the skin; raise it for short coats
    uSelf: { value: new THREE.Vector4() }, // four numbers that belong to whoever has a pattern of their own
  };
  // Figures share their shaders: room for 38 bones is enough for all but the biggest (what is not used is not sent)
  const defines = { ...DEFINES, BONES: n <= 38 ? 38 : n };
  if (pattern) defines.PATTERN = 1;
  if (seen) defines.SEEN = 1;
  const make = (vs, fs, extra = {}) => new THREE.ShaderMaterial({ uniforms: u, defines, vertexShader: GLSL_COMMON + SKIN + vs, fragmentShader: GLSL_COMMON + GLSL_LIGHT + fs, ...extra });
  const pre = "uniform vec2 uResolution;\n",
    view = pattern ? "vec3 gV, gN; uniform vec4 uSelf; // a pattern may want to know from where it is seen, and how somebody feels\n" : "";
  const body = make(BODY_V, pre + FACE_GLSL + view + pattern + seen + BODY_F);
  const fur = shells > 0 ? make(FUR_V, FUR_SHADOW + view + pattern + seen + FUR_F) : null;
  const depth = new THREE.ShaderMaterial({
    uniforms: u,
    defines,
    vertexShader: GLSL_COMMON + SKIN + `uniform float uFurLen; void main(){ vec3 p, n; skin(bindPos(), normal.xyz, p, n); vBind = p; vBindN = n; vW = p; vN = n; vCol = color; vMat = aMat; gl_Position = projectionMatrix * viewMatrix * vec4(p + n * 0.45 * uFurLen * aMat.x, 1.0); }`,
    fragmentShader: `void main(){ gl_FragColor = vec4(1.0); }`,
  });
  return { u, body, fur, depth };
}

export function eyeMaterial(o, shared) {
  const u = {
    ...G,
    uM: { value: new THREE.Matrix4() },
    uIris: { value: lin(o.iris ?? "#7a4a9c") },
    uIris2: { value: lin(o.iris2 ?? "#d9a0ff") },
    uRing: { value: lin(o.ring ?? "#2a1238") },
    uWhite: { value: lin(o.white ?? "#ffffff") },
    uLid: { value: lin(o.lid ?? "#f0a0c0") },
    uEye: { value: new THREE.Vector4(o.size ?? 0.75, o.pupil ?? 0.52, 1, 0) },
    uGaze: { value: new THREE.Vector4(0, 0, 0, 0) },
    uSlit: { value: o.slit ?? 0 },
    uEmit: { value: o.emit ?? 0 },
    uJoy: { value: 0 },
    uGrey: shared.uGrey,
    uDrawn: shared.uDrawn,
    uFill: shared.uFill,
  };
  return new THREE.ShaderMaterial({ uniforms: u, defines: { ...DEFINES }, vertexShader: GLSL_COMMON + EYE_V, fragmentShader: GLSL_COMMON + GLSL_LIGHT + EYE_F });
}
