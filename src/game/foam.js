// Soap foam: what the wash tub is full of, and the hats one can build with it.
// White all the way through: light goes in on one side and comes out on the other, and up close it is thousands of bubbles.
import * as THREE from "three";
import { shader } from "../render/globals.js";

const TAU = Math.PI * 2;
let mat = null;
const geos = {};

export const foamMaterial = () =>
  shader({
    side: THREE.DoubleSide,
    uniforms: { uWob: { value: 0 } },
    vertex: /* glsl */ `attribute float aS; uniform float uWob; varying float vS; varying vec3 vN, vM, vW, vO;
      void main(){ vS = aS; vO = position; vM = normal;
        vec3 p = position + normal * uWob * 0.011 * sin(dot(position, vec3(31.0, 47.0, 37.0)) - uTime * 15.0);
        vec4 w = modelMatrix * vec4(p, 1.0); vW = w.xyz; vN = normalize(mat3(modelMatrix) * normal); gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragment: /* glsl */ `varying float vS; varying vec3 vN, vM, vW, vO;
      /** One size of bubbles: x dark where three of them meet, y the small window in each. */
      vec2 bubbles(vec2 q){ return vec2(smoothstep(0.30, 0.66, texture2D(uNoise, q).g), smoothstep(0.20, 0.06, texture2D(uNoise, q + vec2(0.011, -0.013)).g)); }
      void main(){ vec3 n = normalize(vN), v = normalize(cameraPosition - vW), a = abs(vM); if (!gl_FrontFacing) n = -n;
        vec2 q = a.y > max(a.x, a.z) ? vO.xz : a.z > a.x ? vO.xy : vO.zy;
        vec2 big = bubbles(q * 2.9 + 0.13), mid = bubbles(q * 6.1 + 0.57), fine = bubbles(q * 12.7);
        float ndv = sat(dot(n, v)), sh = sunShadow(vW, n), patchy = smoothstep(0.42, 0.58, texture2D(uNoise, q * 1.3).r);
        vec3 A = mix(vec3(0.62, 0.72, 0.90), vec3(0.99, 0.985, 0.975), smoothstep(0.0, 0.70, vS));
        A *= 1.0 - 0.09 * big.x * patchy - 0.06 * mid.x - 0.035 * fine.x;
        vec3 o = storyLight(A, n, v, vW, mix(0.6, 1.0, vS), sh, 0.12, vec3(0.5), 0.5) + 0.42 * storyLight(A, -n, v, vW, 1.0, sh, 0.0, vec3(0.0), 0.0) + A * (1.2 * kindShade(n) + shadeFill(n, sh));
        float l = dot(o, vec3(0.3, 0.5, 0.2)); o = mix(o, vec3(l) * vec3(1.04, 1.0, 0.97), 0.4) * (1.0 + 0.20 * big.y * patchy + 0.12 * mid.y + 0.06 * fine.y);
        o *= 1.0 + 0.055 * cos(6.2831 * (ndv * 1.7 + big.x * 0.4 + vec3(0.0, 0.33, 0.67))); // soap
        o = o / (1.0 + 0.16 * dot(o, vec3(0.33))); // never a white hole in the picture
        gl_FragColor = vec4(applyFog(o, vW), 1.0); }`,
  });

/** A surface that is closed in u: f(u, v) gives [x, y, z, how light it is there]. */
function surface(nu, nv, f) {
  const w = nu + 1,
    n = w * (nv + 1),
    pos = new Float32Array(n * 3),
    nor = new Float32Array(n * 3),
    s = new Float32Array(n),
    idx = [],
    [a, b, c] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()],
    P = (o, i, j) => o.fromArray(pos, (((i + nu) % nu) + Math.max(0, Math.min(nv, j)) * w) * 3);
  for (let j = 0, k = 0; j <= nv; j++)
    for (let i = 0; i <= nu; i++, k++) {
      const p = f(i / nu, j / nv);
      pos.set(p.slice(0, 3), k * 3);
      s[k] = Math.max(0, Math.min(1, p[3]));
      if (i < nu && j < nv) idx.push(k, k + 1, k + w + 1, k, k + w + 1, k + w);
    }
  for (let j = 0, k = 0; j <= nv; j++)
    for (let i = 0; i <= nu; i++, k++) {
      P(a, i + 1, j).sub(P(b, i - 1, j));
      P(b, i, j + 1).sub(P(c, i, j - 1));
      a.cross(b);
      if (a.lengthSq() < 1e-16) a.set(0, 1, 0);
      a.normalize().toArray(nor, k * 3);
    }
  return { pos, nor, s, idx };
}
function join(list) {
  const g = new THREE.BufferGeometry(),
    idx = [];
  let at = 0;
  for (const m of list) {
    for (const i of m.idx) idx.push(i + at);
    at += m.s.length;
  }
  const cat = (k) => Float32Array.from(list.flatMap((m) => [...m[k]]));
  g.setAttribute("position", new THREE.BufferAttribute(cat("pos"), 3));
  g.setAttribute("normal", new THREE.BufferAttribute(cat("nor"), 3));
  g.setAttribute("aS", new THREE.BufferAttribute(cat("s"), 1));
  g.setIndex(idx);
  g.computeBoundingSphere();
  return g;
}
/** Whipped round a line: `at(v)` is the line, `r(v)` how thick, `turns` how often the whisk went round. */
const whip = (nu, nv, at, r, turns, deep = 0.3) =>
  surface(nu, nv, (u, v) => {
    const [x, y, z, tx = 0] = at(v),
      a = u * TAU,
      fold = Math.abs(Math.sin(Math.PI * (v * turns + u))) ** 0.6,
      R = r(v) * (1 - deep + deep * fold),
      ca = Math.cos(tx),
      sa = Math.sin(tx);
    return [x + Math.sin(a) * R * ca, y + Math.sin(a) * R * -sa, z + Math.cos(a) * R, 0.15 + 0.85 * fold];
  });
const tip = (v) => Math.max(0.0005, (1 - v) ** 0.72);

const SHAPES = {
  /** One round and a point, like the first of a soft ice. */
  dab: () => [whip(20, 14, (v) => [0.006 * v * v, v * 0.05, 0], (v) => 0.044 * tip(v), 1.6)],
  swirl: () => [whip(26, 46, (v) => [0.02 * v ** 3, v * 0.155, 0], (v) => 0.062 * tip(v), 4.2)],
  crown: () => [
    surface(60, 10, (u, v) => {
      const a = u * TAU,
        up = 0.03 + 0.062 * (0.5 + 0.5 * Math.cos(a * 5)) ** 1.6,
        w = Math.sin(v * Math.PI),
        side = -Math.cos(v * Math.PI),
        R = 0.05 + side * 0.017 * (1.15 - 0.6 * w) + w * up * 0.16;
      return [Math.sin(a) * R, w ** 0.8 * up - 0.004, Math.cos(a) * R, 0.35 + 0.65 * w];
    }),
    ...[0, 1, 2, 3, 4].map((i) => whip(8, 6, (v) => [Math.sin((i / 5) * TAU) * 0.062, 0.084 + 0.02 * v, Math.cos((i / 5) * TAU) * 0.062], (v) => 0.0125 * Math.sin(Math.PI * Math.min(0.97, 0.12 + v * 0.85)), 0, 0)),
  ],
  horns: () => [
    whip(22, 10, (v) => [0, v * 0.034, 0], (v) => 0.05 * tip(v * 0.98), 1.2),
    ...[-1, 1].map((s) => whip(12, 26, (v) => [s * (0.022 + 0.05 * Math.sin(v * 1.9)), 0.012 + v * 0.115, 0, s * (0.9 - 1.6 * v)], (v) => 0.023 * tip(v), 3.4)),
  ],
  /** For somebody who leans over the tub. */
  beard: () => [-1, 1].map((s) => whip(12, 22, (v) => [s * (0.004 + v * 0.085), -0.012 * Math.sin(v * 3.4) + 0.034 * v * v, -0.022 * v * v, 0], (v) => 0.02 * Math.sin(Math.PI * Math.min(0.985, 0.3 + v * 0.7)) ** 0.8, 1.6)),
  /** The whole tub full, with room for two. */
  bath: () => {
    const R = 0.408,
      lumps = [];
    const strew = (n, lo, hi, edge) => {
      for (let i = 0; i < n; i++) {
        const e = Math.sqrt((i + 0.5) / n) * (R - edge),
          a = i * 2.39996 + n,
          k = (i * 0.618 + n * 0.3) % 1;
        lumps.push([Math.sin(a) * e, Math.cos(a) * e, lo + (hi - lo) * k * k]);
      }
    };
    strew(38, 0.045, 0.115, 0.05);
    strew(110, 0.018, 0.05, 0.015);
    return [
      surface(132, 44, (u, v) => {
        const r = v * R,
          x = Math.sin(u * TAU) * r,
          z = Math.cos(u * TAU) * r;
        let sum = 0;
        for (const [lx, lz, q] of lumps) {
          const h = q * q - (x - lx) ** 2 - (z - lz) ** 2;
          if (h > 0) sum += Math.exp(170 * (Math.sqrt(h) * 0.9 - (q > 0.035 ? 0.02 : 0)));
        }
        const lump = Math.log(1 + sum) / 170;
        let y = 0.03 + 0.05 * (1 - v * v) + lump * (1 - 0.3 * v);
        for (const s of [-1, 1]) y -= 0.055 * Math.exp(-((x - s * 0.17) ** 2 + (z + 0.1) ** 2) / 0.009); // where the two of them sit
        return [x, y - 0.9 * Math.max(0, v - 0.9), z, 0.05 + lump * 14];
      }),
    ];
  },
};
/** A piece of foam. All pieces share one material, except those that wobble by themselves. */
export function foam(shape, scale = 1, own = false) {
  const m = new THREE.Mesh((geos[shape] ||= join(SHAPES[shape]())), own ? foamMaterial() : (mat ||= foamMaterial()));
  m.renderOrder = 30;
  m.scale.setScalar(scale);
  return m;
}
