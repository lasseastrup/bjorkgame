// Everything that grows (and a good deal that just stands there): one material, one vertex
// format, instanced by kind and level of detail.
//
// Vertex format
//   position  object space, or the centre of a card that turns towards the viewer
//   normal    surface normal, or the soft "ball" normal of a leaf clump
//   color     RGB albedo, A baked occlusion
//   aCard     corner x, corner y, half size (0 = position is final), tile (0-7 leaf atlas,
//             -1 smooth, -2 bark, -3 birch bark, -4 stone, -5 the seeds of a sunflower)
//   aMisc     flex in the wind, random, gloss, translucency
import * as THREE from "three";
import { G, GLSL_COMMON, GLSL_LIGHT, DEFINES } from "./globals.js";

const VERT = /* glsl */ `
  attribute vec4 color; attribute vec4 aCard; attribute vec4 aMisc;
  attribute vec4 aI0; attribute vec4 aI1; // xyz scale | cos, sin, seed, tint
  varying vec3 vCol; varying vec4 vUvK; varying vec3 vW; varying vec3 vN; varying vec4 vM; varying vec3 vP;
  uniform float uPop; uniform vec4 uPeek, uShake;
  void main(){
    vec3 base = aI0.xyz; float sc = aI0.w, seed = aI1.z;
    mat3 R = mat3(aI1.x, 0.0, -aI1.y, 0.0, 1.0, 0.0, aI1.y, 0.0, aI1.x);
    float alive = aliveAt(base.xz);
    float wd = distance(base.xz, uWave.xy) - uWave.z;
    float pop = uWave.w * exp(-wd * wd * 0.05);
    vec3 op = position;
    float flex = aMisc.x;
    vec3 n = R * normal;
    #ifdef SPROUT
      float up = mix(SPROUT, 1.0, smoothstep(0.1, 0.9, alive + (seed - 0.5) * 0.3)) * (1.0 + pop * 0.45);
      op *= vec3(up, up, up);
      #if !defined(DEPTH_ONLY)
      { // Tall flowers duck when they stand between the camera and the one it is looking at
        vec2 a = uPeek.xz - cameraPosition.xz, d = base.xz - cameraPosition.xz; float t = dot(d, a) / max(dot(a, a), 0.01), off = length(d - a * t), l = length(d);
        float duck = (1.0 - smoothstep(uPeek.w * 0.55 + 0.1, uPeek.w * 1.25 + 0.2, off)) * smoothstep(-0.1, 0.06, t) * smoothstep(0.98, 0.84, t);
        duck = max(duck, smoothstep(1.7, 0.8, l)) * step(0.01, uPeek.w) * smoothstep(3.4, 2.2, cameraPosition.y - base.y);
        op.y *= 1.0 - 0.90 * duck; op.xz *= 1.0 - 0.45 * duck;
      }
      #endif
    #endif
    #ifdef PUSHED
      op *= step(0.5, offHoles(base, 1.0, 1.7)); // nothing grows on a hole
    #endif
    vec3 p = base + R * op * sc;
    // Trunk bends slowly, twigs flutter.
    float g = gustAt(base.xz);
    float t = uTime * (1.1 + seed * 0.5) + seed * 40.0;
    float hh = max(op.y, 0.0) * sc;
    vec2 sway = uWind.xy * (g * 0.9 + 0.15 + 0.22 * sin(t)) * uWind.z;
    p.xz += sway * hh * hh * BEND;
    float shook = uShake.z * smoothstep(0.7, 0.4, distance(base.xz, uShake.xy)); // somebody has hold of the trunk
    if (shook > 0.001) p += vec3(sin(uTime * 31.0 + hh * 0.9), 0.35 * sin(uTime * 47.0 + position.x * 2.0), cos(uTime * 27.0 + hh * 1.1)) * shook * (0.020 * hh + 0.06 * flex);
    vec3 ph = p * 0.7 + seed * 9.0;
    p += vec3(sin(t * 1.9 + ph.x + ph.y), 0.55 * sin(t * 2.3 + ph.z * 1.3), cos(t * 1.7 + ph.z + ph.y)) * flex * (0.05 + 0.13 * g) * sc * uWind.z;
    #ifdef PUSHED
      for (int i = 0; i < ${G.uPush.value.length}; i++) {
        vec3 d = base - uPush[i].xyz; float r = uPush[i].w; float l = length(d.xz);
        float k = sat(1.0 - l / max(r, 0.01)) * step(abs(d.y), 1.6);
        p.xz += (d.xz / max(l, 0.05)) * k * 0.55 * sat(hh * 1.4); p.y -= k * hh * 0.35;
      }
    #endif
    vec3 anchor = p;
    #ifndef DEPTH_ONLY
      if (aCard.z < 0.0) { // Fruit: hangs where the leaves are, so it gives way like they do
        vec3 q = p + n * aCard.z * sc, a = uPeek.xyz - cameraPosition, d = q - cameraPosition; float t = dot(d, a) / max(dot(a, a), 0.01), off = length(d - a * t);
        p = mix(p, q, max(1.0 - smoothstep(1.2, 3.0, length(d)), (1.0 - smoothstep(uPeek.w * 0.9, uPeek.w * 1.7, off)) * step(0.0, t) * smoothstep(1.02, 0.82, t)));
      }
    #endif
    if (aCard.z > 0.0) {
      float a = aMisc.y * 6.2831 + 0.10 * sin(t * 1.3 + aMisc.y * 30.0) * (0.4 + g);
      float ca = cos(a), sa = sin(a);
      vec2 q = mat2(ca, -sa, sa, ca) * aCard.xy;
      float s = aCard.z * sc * (0.86 + 0.14 * smoothstep(0.2, 0.8, alive)) * (1.0 + pop * uPop);
      #ifndef DEPTH_ONLY
        s *= smoothstep(0.5, 2.6, distance(p, cameraPosition)); // never a leaf in the lens
        { // ... nor in front of the one we are looking at
          vec3 a = uPeek.xyz - cameraPosition, d = p - cameraPosition; float t = dot(d, a) / max(dot(a, a), 0.01), off = max(0.0, length(d - a * t) - min(s * 0.75, 1.6));
          s *= 1.0 - (1.0 - smoothstep(uPeek.w * 0.75, uPeek.w * 1.5, off)) * step(0.0, t) * smoothstep(1.02, 0.82, t);
        }
      #endif
      vec3 rt = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]), u = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
      p += (rt * q.x + u * q.y) * s;
      // Push each card a little towards the viewer according to its corner so clumps look rounded.
    }
    #ifdef SPROUT
      danceAt(base, p, n, 0.10);
    #else
      danceAt(base, p, n, 0.0);
    #endif
    hillLift(base.xz, p, n);
    vW = p; vN = n; vP = op;
    float tile = aCard.w;
    vec2 cuv = aCard.xy * 0.5 + 0.5;
    if (tile >= 0.0) cuv = (vec2(mod(tile + 0.5, 4.0) - 0.5, tile > 3.5 ? 0.0 : 1.0) + mix(vec2(0.012), vec2(0.988), cuv)) / vec2(4.0, 2.0);
    vUvK = vec4(cuv, tile, seed);
    vec3 c = pow(color.rgb, vec3(2.2));
    float tint = aI1.w - 0.5;
    c *= vec3(1.0 + tint * 0.42, 1.0 + tint * 0.06, 1.0 - tint * 0.3);
    #ifndef DEPTH_ONLY
      if (tile >= 0.0) c = mix(c, vec3(0.66, 0.74, 0.86), winterAt(base.xz) * smoothstep(-0.05, 0.6, normalize(n).y + tint * 0.5) * 0.92);
    #endif
    float inWay = 0.0, gone = aMisc.y;
    #ifndef DEPTH_ONLY
      if (aCard.z == 0.0 && tile > -3.5 && (tile < -1.5 || tile >= 0.0)) { // Does this tree stand between the camera and the one it is looking at?
        vec2 a = uPeek.xz - cameraPosition.xz, d = base.xz - cameraPosition.xz; float t = dot(d, a) / max(dot(a, a), 0.01), on = step(0.01, uPeek.w), r = 0.4 * sc;
        if (tile >= 0.0) inWay = 2.0 * on * step(length(d - a * sat(t)), 2.2 + 3.4 * sc); // of its branches every bit decides for itself (below),
        else gone = on * step(0.0, aMisc.y) * max(smoothstep(r + 0.75, r + 0.35, length(d - a * t)) * step(0.0, t) * smoothstep(0.97, 0.88, t), smoothstep(r + 0.75, r + 0.35, length(d))); // its trunk goes as a whole. Logs and stumps (below zero) stay
      }
    #endif
    vCol = c; vM = vec4(color.a, gone, aMisc.z + inWay, aMisc.w);
    #ifndef DEPTH_ONLY
      if (tile >= 0.0) {
        vec3 v = normalize(cameraPosition - p); n = normalize(n);
        float sh = mix(LEAF_SHADE, 1.0, sunShadowV(anchor + n * 0.6)) * cloudShadow(base.xz);
        // Leaves scatter light, so the shaded side of a crown stays green instead of going black.
        float ao = 0.42 + 0.58 * color.a;
        vec3 amb = mix(uGroundCol * 1.15 + uSkyCol * 0.30, uSkyCol * 1.12, n.y * 0.5 + 0.5);
        float wrap = smoothstep(-0.55, 0.95, dot(n, uSunDir));
        float back = pow(sat(dot(v, -uSunDir) * 0.6 + 0.4), 3.0) * aMisc.w;
        vCol = c * (uSunCol * wrap * sh * 0.74 + amb * ao + pointLights(p, n)) + c * vec3(0.8, 1.0, 0.35) * uSunCol * back * sh * 0.65;
      }
    #endif
    gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
  }`;

const FRAG = /* glsl */ `
  uniform sampler2D uLeaves, uDetB; varying vec3 vCol; varying vec4 vUvK; varying vec3 vW; varying vec3 vN; varying vec4 vM; varying vec3 vP;
  uniform vec4 uPeek;
  // How much a branch is in the way here (it is torn off, see tear)
  float inTheWay(){
    vec3 a = uPeek.xyz - cameraPosition, d = vW - cameraPosition; float aa = max(dot(a, a), 0.01), hh = dot(a.xz, a.xz), t = hh > aa * 0.3 ? dot(d.xz, a.xz) / hh : dot(d, a) / aa; // how far along the way, over the ground
    vec3 o = d - a * t; o.y = max(o.y, 0.0); // what hangs over the line of sight stays
    float k = smoothstep(uPeek.w * 1.55, uPeek.w * 0.75, length(o)) * step(0.0, t) * smoothstep(0.995, 0.92, t);
    return max(k, smoothstep(2.6, 1.1, length(d)));
  }
  #ifndef DEPTH_ONLY
  // A trunk goes as a whole (gone: 0 .. 1). The hole opens where one looks through it, and runs up and down until nothing is left.
  float trunkHole(float gone){
    vec2 a = uPeek.xz - cameraPosition.xz; float t = sat(dot(vW.xz - cameraPosition.xz, a) / max(dot(a, a), 0.01));
    return hole(vP, 1.2 * gone / max(1.0 - gone, 0.01) - 0.4 - abs(vW.y - mix(cameraPosition.y, uPeek.y, t)));
  }
  #endif
  void main(){
    float tile = vUvK.z;
    #ifdef DEPTH_ONLY
      if (tile > -0.5 && texture2D(uLeaves, vUvK.xy).g < 0.42) discard;
      gl_FragColor = vec4(1.0);
    #else
    float a = 1.0, gloss = vM.z; vec3 c; bool close = gloss > 1.5; if (close) gloss -= 2.0;
    float e = tile > -0.5 ? tear(vP + vUvK.w * 7.0, close ? inTheWay() : 0.0) : tile < -1.5 && tile > -3.5 ? trunkHole(vM.y) : -1.0, left = sat(0.5 - e / max(fwidth(e), 1e-4));
    if (tile > -0.5) {
      vec4 t = texture2D(uLeaves, vUvK.xy);
      a = t.g;
      // Keep coverage constant as the texture shrinks in the distance.
      vec2 tx = vUvK.xy * vec2(2048.0, 1024.0); float lod = max(0.0, 0.5 * log2(max(dot(dFdx(tx), dFdx(tx)), dot(dFdy(tx), dFdy(tx)))));
      a *= 1.0 + lod * 0.28;
      #ifdef A2C
        a = sat((a - 0.42) / max(fwidth(a), 0.02) + 0.5);
      #else
        a = step(0.45, a);
      #endif
      float hue = (t.b - 0.5) + (vM.y - 0.5) * 0.5;
      c = vCol * mix(0.42, 1.42, t.r * t.r * 0.45 + t.r * 0.62) * vec3(1.0 + hue * 0.42, 1.0 + hue * 0.05, 1.0 - hue * 0.45);
    } else {
      vec3 n = normalize(vN), alb = vCol;
      if (tile < -4.5) { // Seeds sit in spirals, thirteen one way and twenty-one the other
        vec2 q = vUvK.xy * 2.0 - 1.0; float r = length(q), an = atan(q.y, q.x), s = sqrt(r), px = max(length(dFdx(q)), length(dFdy(q)));
        float seeds = sin(an * 13.0 + s * 25.0) * sin(an * 21.0 - s * 31.0), clear = smoothstep(1.9, 0.8, px * length(vec2(21.0 / max(r, 0.01), 15.5 / max(s, 0.1)))); // seeds that are smaller than a pixel would only flicker
        seeds = mix(0.45, smoothstep(-0.35, 0.55, seeds), clear);
        vec3 dark = vec3(0.030, 0.013, 0.006), seed = mix(vec3(0.19, 0.17, 0.035), alb * 1.25, smoothstep(0.12, 0.42, r));
        seed = mix(seed, vec3(0.78, 0.36, 0.035), smoothstep(0.66, 0.92, r));
        alb = mix(dark, seed, seeds); n = normalize(n + vec3(dFdx(seeds), dFdy(seeds), 0.0) * -0.6 * clear);
      } else if (tile < -1.5) {
        float an = atan(vP.z, vP.x);
        vec2 q = vec2(an * 0.32, vP.y * 0.16) + vUvK.w;
        float d = texture2D(uDetB, tile < -3.5 ? vW.xz * 0.21 + vW.y * 0.17 : q * vec2(2.0, 0.8)).g;
        if (tile > -2.5) alb *= 0.55 + 0.85 * d;
        else if (tile > -3.5) {
          float m = texture2D(uNoise, vec2(an * 0.10, vP.y * 0.9) + vUvK.w).r, m2 = texture2D(uNoise, vec2(an * 0.3, vP.y * 0.22) + vUvK.w * 3.0).a;
          float mark = smoothstep(0.60, 0.68, m) + smoothstep(0.62, 0.72, m2) * smoothstep(3.0, 0.2, vP.y);
          alb = mix(alb * (0.86 + 0.25 * d), vec3(0.035, 0.03, 0.03), sat(mark) * 0.9);
        } else alb *= 0.6 + 0.8 * d;
        // Moss grows on the lower, shaded side.
        float moss = smoothstep(1.5, 0.0, vP.y) * smoothstep(0.35, 0.75, d + 0.25 * n.y - 0.2 * n.z);
        if (tile > -3.5) alb = mix(alb, vec3(0.10, 0.17, 0.035), moss * 0.75);
        n = normalize(n + vec3(dFdx(d), 0.0, dFdy(d)) * -1.5);
      }
      alb = mix(alb, vec3(0.82, 0.88, 0.97), winterAt(vW.xz) * smoothstep(0.35, 0.7, n.y));
      vec3 v = normalize(cameraPosition - vW);
      float sh = sunShadow(vW, n) * cloudShadow(vW.xz);
      if (vM.w > 0.9) { // Petals are thin: lit from both sides, glowing against the sun, and warm in the shade instead of muddy
        float d = dot(n, uSunDir), back = pow(sat(dot(v, -uSunDir) * 0.6 + 0.4), 2.0);
        vec3 amb = mix(uGroundCol, uSkyCol, n.y * 0.5 + 0.5); amb = mix(amb, dot(amb, vec3(0.3, 0.5, 0.2)) * vec3(1.18, 1.0, 0.8), 0.7);
        c = alb * (uSunCol * sh * (0.34 + 0.66 * smoothstep(-0.05, 0.7, abs(d)) + 0.45 * back) + amb * (0.45 + 0.75 * vM.x) + pointLights(vW, n));
      } else c = storyLight(alb, n, v, vW, vM.x, sh, gloss, vec3(vM.w), 0.3);
    }
    #ifdef A2C
      a *= left; if (a < 0.02) discard;
    #else
      if (a * left < 0.5) discard;
    #endif
    gl_FragColor = vec4(applyFog(c, vW), a);
    #endif
  }`;

/** Colour writes, but leaves the "always in colour" flag in alpha alone. */
export const KEEP_ALPHA = {
  blending: THREE.CustomBlending,
  blendSrc: THREE.OneFactor,
  blendDst: THREE.ZeroFactor,
  blendSrcAlpha: THREE.ZeroFactor,
  blendDstAlpha: THREE.OneFactor,
};
/** For small things that move by themselves (birds, butterflies): no colour flag either, but a minus, and the steady picture leaves them alone. */
export const FLUTTERS = { ...KEEP_ALPHA, blendEquationAlpha: THREE.ReverseSubtractEquation, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.ZeroFactor };

export function floraMaterial(tex, { bend = 0.0012, pushed = false, sprout = null, a2c = false, pop = 0.35 } = {}) {
  const defines = { ...DEFINES, BEND: bend.toFixed(5), LEAF_SHADE: "0.30" };
  if (pushed) defines.PUSHED = 1;
  if (sprout !== null) defines.SPROUT = sprout.toFixed(3);
  if (a2c) defines.A2C = 1;
  const uniforms = { ...G, uLeaves: { value: tex.leaves }, uDetB: { value: tex.groundB }, uPop: { value: pop } };
  const main = new THREE.ShaderMaterial({
    uniforms,
    defines,
    vertexShader: GLSL_COMMON + "#define IN_VERTEX\n" + GLSL_LIGHT + VERT,
    fragmentShader: GLSL_COMMON + GLSL_LIGHT + FRAG,
    side: THREE.DoubleSide,
    alphaToCoverage: a2c,
    ...KEEP_ALPHA,
  });
  const depth = new THREE.ShaderMaterial({
    uniforms,
    defines: { ...defines, DEPTH_ONLY: 1 },
    vertexShader: GLSL_COMMON + VERT,
    fragmentShader: GLSL_COMMON + FRAG,
    side: THREE.DoubleSide,
  });
  return { main, depth };
}

/** Collects vertices in the flora format. */
export class Builder {
  constructor() {
    this.pos = [];
    this.nor = [];
    this.col = [];
    this.card = [];
    this.misc = [];
    this.idx = [];
  }
  get count() {
    return this.pos.length / 3;
  }
  vert(p, n, c, ao = 1, { flex = 0, rnd = 0, gloss = 0, trans = 0, card = [0, 0, 0, -1] } = {}) {
    this.pos.push(...p);
    this.nor.push(...n);
    this.col.push(c[0], c[1], c[2], ao);
    this.card.push(...card);
    this.misc.push(flex, rnd, gloss, trans);
    return this.count - 1;
  }
  /** A clump that always faces the viewer. */
  leaf(p, n, half, tile, c, ao, rnd, flex = 1, trans = 0.7) {
    const o = { flex, rnd, trans };
    const v = [
      [-1, -1],
      [1, -1],
      [1, 1],
      [-1, 1],
    ].map((k) => this.vert(p, n, c, ao, { ...o, card: [k[0], k[1], half, tile] }));
    this.idx.push(v[0], v[1], v[2], v[0], v[2], v[3]);
  }
  /** A flat textured sheet with fixed corners a (bottom left), b, c, d, all in object space. */
  sheet(a, b, c, d, n, tile, colr, ao, rnd, { flexLow = 0, flexHigh = 1, trans = 0.6, aoLow = ao } = {}) {
    const v = [
      this.vert(a, n, colr, aoLow, { flex: flexLow, rnd, trans, card: [-1, -1, 0, tile] }),
      this.vert(b, n, colr, aoLow, { flex: flexLow, rnd, trans, card: [1, -1, 0, tile] }),
      this.vert(c, n, colr, ao, { flex: flexHigh, rnd, trans, card: [1, 1, 0, tile] }),
      this.vert(d, n, colr, ao, { flex: flexHigh, rnd, trans, card: [-1, 1, 0, tile] }),
    ];
    this.idx.push(v[0], v[1], v[2], v[0], v[2], v[3]);
  }
  /** Tube along points [x,y,z,radius]. colour can be a function of t (0..1). */
  tube(pts, sides, colour, { tile = -2, flex = 0, flexEnd = flex, ao = [1, 1], gloss = 0, cap = false, rnd = 0, wob = 0, trans = 0 } = {}) {
    const start = this.count,
      n = pts.length;
    const V = THREE.Vector3;
    const P = pts.map((p) => new V(p[0], p[1], p[2]));
    let ref = new V(1, 0, 0);
    for (let i = 0; i < n; i++) {
      const dir = P[Math.min(n - 1, i + 1)].clone().sub(P[Math.max(0, i - 1)]).normalize();
      if (Math.abs(dir.dot(ref)) > 0.95) ref = new V(0, 0, 1);
      const s = new V().crossVectors(dir, ref).normalize(),
        q = new V().crossVectors(s, dir).normalize();
      ref = q;
      const t = i / (n - 1),
        c = typeof colour === "function" ? colour(t) : colour;
      for (let k = 0; k <= sides; k++) {
        const a = (k / sides) * Math.PI * 2,
          m = s.clone().multiplyScalar(Math.cos(a)).addScaledVector(q, Math.sin(a));
        const r = pts[i][3] * (1 + wob * Math.sin(a * 5 + 0.7) * (1 - t) ** 3 + wob * 0.5 * Math.sin(a * 3 + 2) * (1 - t) ** 3);
        const w = P[i].clone().addScaledVector(m, r);
        this.vert(w.toArray(), m.toArray(), c, ao[0] + (ao[1] - ao[0]) * t, { flex: flex + (flexEnd - flex) * t, gloss, rnd, trans, card: [0, 0, 0, tile] });
      }
    }
    for (let i = 0; i < n - 1; i++)
      for (let k = 0; k < sides; k++) {
        const a = start + i * (sides + 1) + k,
          b = a + sides + 1;
        this.idx.push(a, a + 1, b, a + 1, b + 1, b);
      }
    if (cap) {
      const c = typeof colour === "function" ? colour(1) : colour,
        d = P[n - 1].clone().sub(P[n - 2]).normalize(),
        m = this.vert(P[n - 1].toArray(), d.toArray(), c, ao[1], { flex: flexEnd, gloss, rnd, card: [0, 0, 0, tile] });
      for (let k = 0; k < sides; k++) this.idx.push(start + (n - 1) * (sides + 1) + k, start + (n - 1) * (sides + 1) + k + 1, m);
    }
  }
  /** Squashed ball or dome. f(theta, phi) may push the radius. */
  blob(c, r, colour, { seg = 8, rings = 6, from = 0, to = Math.PI, tile = -1, flex = 0, ao = [0.7, 1], gloss = 0, trans = 0, rnd = 0, push = null, fruit = false } = {}) {
    const start = this.count,
      R = Array.isArray(r) ? r : [r, r, r];
    for (let i = 0; i <= rings; i++) {
      const p = from + ((to - from) * i) / rings;
      for (let k = 0; k <= seg; k++) {
        const a = (k / seg) * Math.PI * 2;
        const n = [Math.sin(p) * Math.cos(a), Math.cos(p), Math.sin(p) * Math.sin(a)];
        const w = push ? push(n, p, a) : 1;
        const q = [c[0] + n[0] * R[0] * w, c[1] + n[1] * R[1] * w, c[2] + n[2] * R[2] * w];
        const m = [n[0] / R[0], n[1] / R[1], n[2] / R[2]],
          l = Math.hypot(...m);
        const col = typeof colour === "function" ? colour(n, q) : colour;
        this.vert(q, [m[0] / l, m[1] / l, m[2] / l], col, ao[0] + (ao[1] - ao[0]) * (n[1] * 0.5 + 0.5), { flex, gloss, trans, rnd, card: [0, 0, fruit ? -R[0] : 0, tile] });
      }
    }
    for (let i = 0; i < rings; i++)
      for (let k = 0; k < seg; k++) {
        const a = start + i * (seg + 1) + k,
          b = a + seg + 1;
        this.idx.push(a, a + 1, b, a + 1, b + 1, b);
      }
  }
  /** A thin leaf or petal: a fan along a curve, two sided. */
  blade(p0, p1, width, n, colour, { mid = null, seg = 3, flex = 0.3, ao = [0.8, 1], gloss = 0.1, trans = 0.5, rnd = 0, round = 0.8 } = {}) {
    const V = THREE.Vector3,
      a = new V(...p0),
      b = new V(...p1),
      m = mid ? new V(...mid) : a.clone().lerp(b, 0.5);
    const side = new V().crossVectors(b.clone().sub(a), new V(...n)).normalize();
    const start = this.count;
    for (let i = 0; i <= seg; i++) {
      const t = i / seg,
        q = a.clone().multiplyScalar((1 - t) ** 2).addScaledVector(m, 2 * t * (1 - t)).addScaledVector(b, t * t);
      const w = width * Math.sin(Math.PI * Math.min(0.97, 0.1 + t * 0.87)) ** round;
      const c = typeof colour === "function" ? colour(t) : colour;
      for (const s of [-1, 1]) {
        const e = q.clone().addScaledVector(side, (s * w) / 2);
        this.vert(e.toArray(), n, c, ao[0] + (ao[1] - ao[0]) * t, { flex: flex * t, gloss, trans, rnd, card: [0, 0, 0, -1] });
      }
    }
    for (let i = 0; i < seg; i++) {
      const k = start + i * 2;
      this.idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2);
    }
  }
  build() {
    const g = new THREE.BufferGeometry();
    const u8 = (a, s = 255, o = 0) => Uint8Array.from(a, (v) => Math.max(0, Math.min(255, Math.round(v * s + o))));
    g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(this.pos), 3));
    g.setAttribute("normal", new THREE.BufferAttribute(Int8Array.from(this.nor, (v) => Math.max(-127, Math.min(127, Math.round(v * 127)))), 3, true));
    g.setAttribute("color", new THREE.BufferAttribute(u8(this.col), 4, true));
    g.setAttribute("aCard", new THREE.BufferAttribute(new Float32Array(this.card), 4));
    g.setAttribute("aMisc", new THREE.BufferAttribute(u8(this.misc), 4, true));
    g.setIndex(this.count > 65535 ? new THREE.BufferAttribute(new Uint32Array(this.idx), 1) : new THREE.BufferAttribute(new Uint16Array(this.idx), 1));
    return g;
  }
}

const CELL = 24;
/** Shared visibility: which 24 m cells can be seen, and how far away they are. */
export class CellGrid {
  constructor(ground) {
    this.cells = new Map();
    this.ground = ground;
    this.frustum = new THREE.Frustum();
    this.m = new THREE.Matrix4();
    this.scale = 1;
  }
  cell(x, z) {
    const i = Math.floor(x / CELL),
      j = Math.floor(z / CELL),
      k = i * 1000 + j;
    let c = this.cells.get(k);
    if (!c) {
      const cx = (i + 0.5) * CELL,
        cz = (j + 0.5) * CELL,
        y = this.ground.heightAt(cx, cz);
      c = { k, x: cx, z: cz, y, sphere: new THREE.Sphere(new THREE.Vector3(cx, y + 5, cz), CELL * 0.72 + 12), dist: 0, seen: false };
      this.cells.set(k, c);
    }
    return c;
  }
  update(camera) {
    this.m.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    this.frustum.setFromProjectionMatrix(this.m);
    const p = camera.position;
    for (const c of this.cells.values()) {
      c.dist = Math.max(0, Math.hypot(c.x - p.x, c.z - p.z) - CELL * 0.72);
      c.seen = !!G.uHillOn.value || this.frustum.intersectsSphere(c.sphere);
    }
    this.eye = p;
  }
}

/** Many copies of one plant, in several levels of detail. */
export class Kind {
  /**
   * lods: [{ geo, until }] ordered near to far; `until` is the distance where it hands over.
   * items: Float32Array-like list of [x, y, z, scale, cos, sin, seed, tint]
   */
  constructor(scene, grid, mat, lods, items, { shadow = true, farShadow = false, order = 4, shadowLod = 1, name = "" } = {}) {
    this.grid = grid;
    this.lods = lods;
    this.shadowOn = shadow;
    this.name = name;
    const by = new Map();
    for (const it of items) {
      const c = grid.cell(it[0], it[2]);
      if (!by.has(c)) by.set(c, []);
      by.get(c).push(it);
    }
    this.cells = [...by].map(([cell, list]) => ({ cell, n: list.length, data: new Float32Array(list.flat()) }));
    this.total = items.length;
    const max = this.total;
    const make = (geo, material, layer) => {
      const g = new THREE.InstancedBufferGeometry();
      g.index = geo.index;
      for (const k in geo.attributes) g.setAttribute(k, geo.attributes[k]);
      const buf = new THREE.InstancedInterleavedBuffer(new Float32Array(Math.max(1, max) * 8), 8).setUsage(THREE.DynamicDrawUsage);
      g.setAttribute("aI0", new THREE.InterleavedBufferAttribute(buf, 4, 0));
      g.setAttribute("aI1", new THREE.InterleavedBufferAttribute(buf, 4, 4));
      g.instanceCount = 0;
      const mesh = new THREE.Mesh(g, material);
      mesh.frustumCulled = false;
      mesh.renderOrder = order;
      mesh.visible = false;
      mesh.name = name;
      if (layer !== undefined) {
        mesh.layers.set(layer);
        mesh.castShadow = true;
        mesh.customDepthMaterial = mat.depth;
      }
      scene.add(mesh);
      return { mesh, g, buf, n: 0 };
    };
    this.draw = lods.map((l) => make(l.geo, mat.main));
    if (shadow) this.sh = make(lods[Math.min(shadowLod, lods.length - 1)].geo, mat.main, 2);
    if (farShadow) {
      const f = make(lods.at(-1).geo, mat.main, 1);
      let k = 0;
      for (const c of this.cells) {
        f.buf.array.set(c.data, k * 8);
        k += c.n;
      }
      f.g.instanceCount = k;
      f.mesh.visible = k > 0;
      f.buf.needsUpdate = true;
    }
  }
  update(focus, reach, scale) {
    for (const d of this.draw) d.n = 0;
    const lods = this.lods,
      last = lods.length - 1,
      e = this.grid.eye;
    const sh = this.sh;
    if (sh) sh.n = 0;
    for (const { cell, n, data } of this.cells) {
      if (sh) {
        const dx = Math.abs(cell.x - focus.x),
          dz = Math.abs(cell.z - focus.z);
        if (dx < reach + 12 && dz < reach + 12) {
          sh.buf.array.set(data, sh.n * 8);
          sh.n += n;
        }
      }
      if (!cell.seen || cell.dist * scale > lods[last].until) continue;
      for (let i = 0; i < n; i++) {
        const o = i * 8,
          d = Math.hypot(data[o] - e.x, data[o + 1] - e.y, data[o + 2] - e.z) * scale * (0.92 + data[o + 6] * 0.16);
        let l = 0;
        while (l <= last && d > lods[l].until) l++;
        if (l > last) continue;
        const t = this.draw[l],
          a = t.buf.array,
          q = t.n * 8;
        for (let k = 0; k < 8; k++) a[q + k] = data[o + k];
        t.n++;
      }
    }
    for (const t of sh ? [...this.draw, sh] : this.draw) {
      t.g.instanceCount = t.n;
      t.mesh.visible = t.n > 0;
      if (t.n) {
        t.buf.clearUpdateRanges();
        t.buf.addUpdateRange(0, t.n * 8);
        t.buf.needsUpdate = true;
      }
    }
  }
}
