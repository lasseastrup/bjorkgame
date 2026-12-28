// Holes one can see down into.
//
// Out on the island the ground itself gives way (offHoles() in globals.js): behind the edge there is a real shaft, and
// whoever falls in can be seen all the way down. On a floor, on a wall or in somebody's hand a hole is a flat, round
// thing, and the depth is worked out for every pixel from where the eye is. Both show the same: first earth, with
// stones in it, then something that is not earth any more, then stars, and at the far end the daylight of another place.
import * as THREE from "three";
import { shader } from "./globals.js";
import { mergeToys, paintGeo, toyMaterial } from "../game/brush.js";
import { rng, TAU } from "../core/math.js";

export const DEEP = 3.4; // metres to the other end

const INSIDE = /* glsl */ `
  uniform vec3 uFar; uniform float uRad, uSunny, uSoil;
  float nz(vec2 q, float px, float s){ return textureLod(uNoise, q, max(0.0, log2(px * s))).r; }
  float nf(vec2 q, float px, float s){ return textureLod(uNoise, q, max(0.0, log2(px * s))).a; }
  // The wall. a: once round is 1. d: metres down. px: how big a pixel is there. nw: the way the wall faces
  vec3 wallAt(float a, float d, float px, vec3 nw){
    float n1 = nz(vec2(a, d * 0.17), px, 44.0), n2 = nf(vec2(a * 3.0, d * 0.55 + 0.3), px, 140.0), e = d * uSoil + (n1 - 0.5) * 0.8;
    vec3 c = mix(vec3(0.075, 0.040, 0.020), vec3(0.34, 0.180, 0.078), smoothstep(0.05, 0.24, e));
    c = mix(c, vec3(0.56, 0.34, 0.145), smoothstep(0.40, 0.44 + px, e)); c = mix(c, vec3(0.29, 0.125, 0.095), smoothstep(0.66, 0.71 + px, e));
    c = mix(c, vec3(0.50, 0.23, 0.17), smoothstep(0.93, 0.96 + px, e) * smoothstep(1.13 + px, 1.09, e)); c *= 0.66 + 0.74 * n2;
    vec2 q = vec2(a * 9.0, d * 2.1), id = floor(q), f = q - id - 0.5; id.x = mod(id.x, 9.0); float h = hash12(id + 3.7), g = hash12(id + 11.3);
    f = (f - (vec2(h, g) - 0.5) * 0.4) * vec2(1.0, 1.25); float r = 0.15 + 0.17 * g, w = 0.02 + px * 2.0, s = smoothstep(r + w, r - w, length(f)) * step(0.52, h);
    c = mix(c, mix(vec3(0.42, 0.39, 0.38), vec3(0.66, 0.55, 0.46), g) * (0.75 - 1.5 * f.y), s);
    // Down here it stops being earth
    float k = smoothstep(1.15, 1.95, e); vec3 night = mix(vec3(0.30, 0.13, 0.56), vec3(0.045, 0.035, 0.20), smoothstep(1.5, 3.2, d)) * (0.45 + 1.1 * n1);
    vec2 u = vec2(a * 14.0, d * 2.6), ui = floor(u), uf = u - ui - 0.5; ui.x = mod(ui.x, 14.0); float t = hash12(ui + 51.0);
    float tw = 0.6 + 0.4 * sin(uTime * (1.5 + 3.0 * t) + t * 40.0);
    vec3 star = mix(vec3(1.0, 0.80, 0.42), vec3(0.62, 0.80, 1.0), hash12(ui + 7.0)) * spark(length(uf - (vec2(t, hash12(ui + 23.0)) - 0.5) * 0.7), 0.060, px * 2.8) * tw * step(0.42, t) * k * 3.0;
    vec2 sd = uSunDir.xz; float l2 = max(dot(sd, sd), 1e-3), side = max(0.0, dot(nw.xz, sd)), sun = smoothstep(-0.05, 0.07, 2.0 * uRad * side / l2 * uSunDir.y - d) * smoothstep(0.0, 0.25, side) * uSunny;
    vec3 lit = (uSkyCol * 1.0 + uGroundCol * 0.25 + 0.05) * exp(-d * 0.95) + uSunCol * sun * (0.35 + 0.65 * side / sqrt(l2));
    return mix(c * lit, night, k) + star;
  }
  // The other end
  vec3 farAt(vec2 p){
    float r = length(p), a = atan(p.x, p.y) / 6.2831853; vec2 sw = vec2(cos(a * 6.2831853 + r * 3.0 - uTime * 0.7), sin(a * 6.2831853 + r * 3.0 - uTime * 0.7)) * r;
    float n = textureLod(uNoise, sw * 0.24 + 0.4, 1.0).r - 0.5; vec3 c = mix(vec3(0.045, 0.035, 0.20), uFar * 0.85, smoothstep(0.98, 0.50, r + n * 0.5));
    return c + uFar * 0.75 * smoothstep(0.55, 0.05, r + n * 0.25);
  }`;

let edge = null;
const inner = (far, sunny, extra) =>
  shader({
    ...extra,
    uniforms: { uFar: { value: new THREE.Color(far) }, uRad: { value: 1 }, uSunny: { value: sunny ? 1 : 0 }, uSoil: { value: 1 }, ...extra.uniforms },
    fragment: INSIDE + extra.fragment,
  });

/** The shaft under a hole in the ground, with a crumbling edge and a little light that comes up out of it. */
export class Pit {
  constructor(scene, { x, y, z, r, floor, far = "#8fd0ff", glow = "#a58bff", earth = "#6b4426", tuft = "#5f9a34", seed = 1 }) {
    this.r = r;
    this.group = new THREE.Group();
    this.group.position.set(x, y, z);
    const N = 44,
      rows = [0, 0.03, 0.08, 0.2, 0.45, 1],
      pos = [],
      aa = [],
      idx = [],
      rim = [];
    for (let i = 0; i <= N; i++) {
      const a = (i / N) * TAU;
      rim.push(floor(x + Math.sin(a) * r, z + Math.cos(a) * r) - y);
    }
    rows.forEach((t, j) => {
      for (let i = 0; i <= N; i++) {
        const a = ((i % N) / N) * TAU; // the last one is the first one, or there is a crack between them
        pos.push(Math.sin(a) * r, rim[i % N] * (1 - t) - t * DEEP + (j ? 0 : 0.05), Math.cos(a) * r);
        aa.push(i / N, t * DEEP - rim[i % N] * t);
      }
    });
    for (let j = 0; j < rows.length - 1; j++)
      for (let i = 0; i < N; i++) {
        const a = j * (N + 1) + i;
        idx.push(a, a + 1, a + N + 1, a + 1, a + N + 2, a + N + 1);
      }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute("aA", new THREE.Float32BufferAttribute(aa, 2));
    g.setIndex(idx);
    const shaft = new THREE.Mesh(
      g,
      (this.mat = inner(far, true, {
        side: THREE.DoubleSide,
        vertex: `attribute vec2 aA; varying vec2 vA; varying vec3 vW; void main(){ vA = aA; vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
        fragment: `varying vec2 vA; varying vec3 vW; void main(){
          float a = vA.x * 6.2831853, px = distance(cameraPosition, vW) * 0.0014; gl_FragColor = vec4(applyFog(wallAt(vA.x, max(vA.y, 0.0), px, -vec3(sin(a), 0.0, cos(a))), vW), 1.0); }`,
      })),
    );
    this.mat.uniforms.uRad.value = r;
    const end = new THREE.Mesh(
      new THREE.CircleGeometry(1, 36).rotateX(-Math.PI / 2).scale(r * 1.02, 1, r * 1.02).translate(0, -DEEP + 0.01, 0),
      inner(far, false, {
        uniforms: { uFar: this.mat.uniforms.uFar },
        vertex: `varying vec2 vQ; varying vec3 vW; void main(){ vQ = position.xz / ${(r * 1.02).toFixed(4)}; vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
        fragment: `varying vec2 vQ; varying vec3 vW; void main(){ gl_FragColor = vec4(farAt(vQ), 1.0); }`,
      }),
    );
    // The edge: earth that has been pushed aside, crumbs, and tufts that lean in to have a look
    const lip = new THREE.Mesh(crust(x, y, z, r, floor, earth, tuft, seed), (edge ??= toyMaterial()));
    lip.castShadow = false;
    const depth = new THREE.Mesh(lip.geometry, edge);
    depth.layers.set(2);
    depth.castShadow = true;
    // Light from the other place
    const up = new THREE.CylinderGeometry(1.16, 0.94, 1, 40, 1, true).translate(0, 0.5, 0).scale(r, 1.05, r),
      ray = new THREE.Mesh(
        up,
        (this.ray = shader({
          light: false,
          uniforms: { uCol: { value: new THREE.Color(glow) }, uOn: { value: 1 } },
          vertex: `varying vec2 vQ; varying vec3 vN, vW; void main(){ vQ = uv; vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; vN = normalize(mat3(modelMatrix) * normal); gl_Position = projectionMatrix * viewMatrix * w; }`,
          fragment: `uniform vec3 uCol; uniform float uOn; varying vec2 vQ; varying vec3 vN, vW; void main(){
            float s = 0.62 + 0.38 * sin(vQ.x * 37.7 + uTime * 0.9) * sin(vQ.x * 88.0 - uTime * 1.3), f = abs(dot(normalize(vN), normalize(cameraPosition - vW)));
            float h = (1.0 - vQ.y) * smoothstep(0.04, 0.34, vQ.y); gl_FragColor = vec4(uCol * h * (1.0 - vQ.y) * s * (0.25 + 0.75 * f) * 0.5 * uOn, 0.0); }`,
          transparent: true,
          depthWrite: false,
          side: THREE.DoubleSide,
          blending: THREE.CustomBlending,
          blendSrc: THREE.OneFactor,
          blendDst: THREE.OneFactor,
          blendSrcAlpha: THREE.ZeroFactor,
          blendDstAlpha: THREE.OneFactor,
        })),
      );
    ray.renderOrder = 40;
    shaft.renderOrder = end.renderOrder = 11;
    this.group.add(shaft, end, lip, depth, ray);
    for (const m of this.group.children) m.frustumCulled = m !== depth;
    scene.add(this.group);
    this.size(0);
  }
  /** How far it has opened, 0 .. 1. */
  size(k) {
    this.group.visible = k > 0.01;
    this.group.scale.set(Math.max(k, 0.001), Math.min(1, 0.25 + 0.75 * k), Math.max(k, 0.001));
  }
  set far(c) {
    this.mat.uniforms.uFar.value.set(c);
  }
  remove() {
    this.group.removeFromParent();
    for (const m of this.group.children) {
      m.geometry.dispose();
      if (m.material !== edge) m.material.dispose();
    }
  }
}

function crust(x, y, z, r, floor, earth, tuft, seed) {
  const R = rng(seed * 77 + 5),
    N = 60,
    // Across the edge, from the inside and out: how far from the middle, how high
    prof = [[0.965, -0.16], [0.95, -0.02], [0.985, 0.055], [1.07, 0.09], [1.2, 0.06], [1.36, -0.03]],
    ph = [R() * 6, R() * 6, R() * 6],
    lump = (a, j) => 0.5 + 0.5 * Math.sin(a * 3 + ph[0] + j) * Math.sin(a * 5 + ph[1]) + 0.3 * Math.sin(a * 11 + ph[2] + j * 2),
    pos = [],
    idx = [],
    col = [],
    dark = new THREE.Color(earth).multiplyScalar(0.55),
    c0 = new THREE.Color(earth),
    c = new THREE.Color();
  for (let i = 0; i <= N; i++) {
    const a = ((i % N) / N) * TAU;
    prof.forEach(([k, h], j) => {
      const l = lump(a, j),
        q = r * (1 + (k - 1) * (0.8 + 0.4 * l)),
        px = Math.sin(a) * q,
        pz = Math.cos(a) * q;
      pos.push(px, floor(x + px, z + pz) - y + h * (0.62 + 0.75 * l) * Math.min(1, r / 0.7), pz);
      c.copy(dark).lerp(c0, j < 2 ? 0.25 * j : 0.65 + 0.35 * l);
      col.push(c.r, c.g, c.b, 0);
    });
  }
  const W = prof.length;
  for (let i = 0; i < N; i++)
    for (let j = 0; j < W - 1; j++) {
      const a = i * W + j;
      idx.push(a, a + 1, a + W, a + 1, a + W + 1, a + W);
    }
  let g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  g.setAttribute("aCol", new THREE.Float32BufferAttribute(col, 4));
  const list = [g];
  for (let i = 0; i < 22; i++) {
    const a = R() * TAU,
      q = r * (1.05 + 0.42 * R()),
      s = (0.02 + 0.035 * R()) * Math.min(1.2, r / 0.7),
      px = Math.sin(a) * q,
      pz = Math.cos(a) * q;
    const b = new THREE.IcosahedronGeometry(s, 0).scale(1, 0.8, 1).rotateY(R() * 6).rotateX(R()).translate(px, floor(x + px, z + pz) - y + (q < r * 1.25 ? 0.075 : 0.012), pz);
    list.push(paintGeo(b, "#" + c.copy(c0).multiplyScalar(0.6 + 0.6 * R()).getHexString()));
  }
  const few = Math.min(1, r / 0.6), // a small hole has small tufts, and not so many of them
    tufts = Math.ceil(26 * Math.max(0.35, few));
  if (tuft)
    for (let i = 0; i < tufts; i++) {
      const a = ((i + R() * 0.7) / tufts) * TAU,
        q = r * (1.16 + 0.24 * R()),
        s = (0.13 + 0.15 * R()) * Math.max(0.4, few),
        px = Math.sin(a) * q,
        pz = Math.cos(a) * q;
      for (let b = 0; b < 3; b++) {
        const h = s * (0.7 + 0.5 * R()),
          k = new THREE.ConeGeometry(0.017 * Math.max(0.5, few), h, 4, 2).translate(0, h / 2, 0),
          p = k.attributes.position;
        for (let v = 0; v < p.count; v++) p.setZ(v, p.getZ(v) - 1.6 * p.getY(v) ** 2 / s * (0.3 + 0.35 * b)); // over the edge
        k.computeVertexNormals();
        k.rotateY(a + (R() - 0.5) * 1.2).translate(px + (R() - 0.5) * 0.05, floor(x + px, z + pz) - y - 0.01, pz + (R() - 0.5) * 0.05);
        list.push(paintGeo(k, "#" + c.set(tuft).multiplyScalar(0.7 + 0.55 * R()).getHexString()));
      }
    }
  g = mergeToys(list);
  return g;
}

/** A hole as a thing: thin as a pancake, and one can carry it. It looks towards its own +z; `flop` 0..1 = how much it flutters. */
export class Patch {
  constructor(scene, { r = 0.8, far = "#8fd0ff", rim = "#2a1546", glow = "#a58bff" } = {}) {
    this.mesh = new THREE.Mesh(
      new THREE.RingGeometry(0.001, 1, 44, 6),
      (this.mat = inner(far, false, {
        side: THREE.DoubleSide,
        uniforms: { uFlop: { value: 0 }, uRim: { value: new THREE.Color(rim) }, uGlow: { value: new THREE.Color(glow) } },
        vertex: `uniform float uFlop, uRad; varying vec2 vQ; varying vec3 vW, vX, vY, vZ; void main(){
          vQ = position.xy; vec3 p = vec3(position.xy, 0.0); float a = atan(p.y, p.x), l = length(p.xy);
          p.z += uFlop * l * l * (0.20 * sin(a * 3.0 + uTime * 11.0) + 0.13 * sin(a * 2.0 - uTime * 7.0)); p.xy *= 1.0 + 0.012 * sin(a * 9.0) * l;
          vec4 w = modelMatrix * vec4(p * uRad, 1.0); vW = w.xyz; vX = normalize(modelMatrix[0].xyz); vY = normalize(modelMatrix[1].xyz); vZ = normalize(modelMatrix[2].xyz);
          gl_Position = projectionMatrix * viewMatrix * w; }`,
        fragment: `uniform vec3 uRim, uGlow; varying vec2 vQ; varying vec3 vW, vX, vY, vZ; void main(){
          vec3 v = normalize(vW - cameraPosition), l = vec3(dot(v, vX), dot(v, vY), dot(v, vZ)); if (l.z > 0.0) l.z = -l.z; l.z = min(l.z, -0.02);
          float big = max(uRad, 0.8); vec2 q = vQ * 1.035; float a = max(dot(l.xy, l.xy), 1e-5), b = dot(q, l.xy), t = (-b + sqrt(max(b * b - a * (min(dot(q, q), 0.999) - 1.0), 0.0))) / a, d = -t * l.z * big, px = distance(cameraPosition, vW) * 0.0014 * big / uRad;
          vec3 c; if (d > ${DEEP.toFixed(1)}) c = farAt(q + l.xy * ${DEEP.toFixed(1)} / (big * -l.z)); else { vec2 p = q + l.xy * t; float an = atan(p.x, p.y); c = wallAt(an / 6.2831853 + 0.5, d, px, -vec3(p.x, 0.0, p.y)); }
          // Thicker at the edge, like something cut out of rubber
          float r = length(vQ), w = fwidth(r) + 0.004, e = smoothstep(0.915 - w, 0.915 + w, r); c = mix(c, uRim * (0.6 + 1.2 * uSkyCol) + uGlow * 0.20 * smoothstep(0.99, 0.94, r), e);
          gl_FragColor = vec4(c, 1.0); }`,
      })),
    );
    this.mat.uniforms.uRad.value = r;
    this.mat.uniforms.uSoil.value = 2.6; // there is only a little earth in a floor, and small ones are small in every way
    this.mesh.renderOrder = 12;
    this.mesh.frustumCulled = false;
    scene?.add(this.mesh);
  }
  set r(v) {
    this.mat.uniforms.uRad.value = Math.max(0.001, v);
  }
  get r() {
    return this.mat.uniforms.uRad.value;
  }
  set flop(v) {
    this.mat.uniforms.uFlop.value = v;
  }
  set far(c) {
    this.mat.uniforms.uFar.value.set(c);
  }
  remove() {
    this.mesh.removeFromParent();
    this.mesh.geometry.dispose();
    this.mat.dispose();
  }
}
