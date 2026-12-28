// A yawn that one can see: a low wave of night with stars in it, which rolls along the ground in a ring.
import * as THREE from "three";
import { shader } from "./globals.js";
import { FX_BLEND } from "./fx.js";

const N = 112, // corners round the ring
  ROWS = [-1.7, -1.15, -0.72, -0.42, -0.2, -0.04, 0.1, 0.2, 0.3, 0.38]; // metres from the crest, the long tail first

let geo = null;
function band() {
  if (geo) return geo;
  const a = [],
    s = [],
    index = [],
    R = ROWS.length;
  for (let i = 0; i <= N; i++)
    for (let j = 0; j < R; j++) {
      const w = (i / N) * Math.PI * 2;
      a.push(Math.sin(w), Math.cos(w), i / N);
      s.push(ROWS[j]);
      if (i < N && j < R - 1) {
        const k = i * R + j;
        index.push(k, k + 1, k + R, k + 1, k + R + 1, k + R);
      }
    }
  geo = { a: new THREE.Float32BufferAttribute(a, 3), s: new THREE.Float32BufferAttribute(s, 1), index };
  return geo;
}

export class YawnWave extends THREE.Mesh {
  constructor() {
    const b = band(),
      g = new THREE.BufferGeometry();
    g.setAttribute("position", b.a);
    g.setAttribute("aS", b.s);
    g.setAttribute("aY", new THREE.BufferAttribute(new Float32Array(b.s.count), 1).setUsage(THREE.DynamicDrawUsage));
    g.setIndex(b.index);
    super(
      g,
      shader({
        uniforms: { uC: { value: new THREE.Vector4() }, uK: { value: 0 }, uBox: { value: new THREE.Vector4(-1e6, 1e6, -1e6, 1e6) }, uTall: { value: 0.42 } },
        vertex: `attribute float aS, aY; uniform vec4 uC, uBox; uniform float uK, uTall; varying vec3 vW, vQ; varying float vH;
          void main(){
            float r = max(uC.w + aS, 0.0), an = position.z * 6.2831853, wob = 0.5 + 0.5 * sin(an * 9.0 + uTime * 1.3) * sin(an * 14.0 - uTime * 0.9);
            float h = exp(-aS * aS / (aS < 0.0 ? 0.11 : 0.028)) * (0.80 + 0.35 * wob) + 0.16 * smoothstep(-1.7, -0.5, aS) * smoothstep(0.38, 0.1, aS);
            vec3 p = vec3(uC.x + position.x * r, aY + 0.03 + h * uTall * uK, uC.z + position.y * r);
            vW = p; vH = h; vQ = vec3(aS, position.z, r); gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0); }`,
        fragment: `uniform vec4 uC, uBox; uniform float uK; varying vec3 vW, vQ; varying float vH;
          void main(){
            float s = vQ.x, px = length(fwidth(vW)), n = texture2D(uNoise, vW.xz * 0.16 + uTime * 0.03).r, m = texture2D(uNoise, vW.xz * 0.47 - uTime * 0.05).r;
            float a = smoothstep(-1.7, -0.25, s + 0.9 * (n - 0.5)) * smoothstep(0.38, 0.22, s); a *= mix(0.86, 1.0, smoothstep(0.1, 0.6, vH));
            vec3 c = mix(vec3(0.022, 0.030, 0.20), vec3(0.16, 0.085, 0.50), smoothstep(0.35, 0.70, n)); c = mix(c, vec3(0.05, 0.25, 0.60), smoothstep(0.55, 0.85, m) * 0.6);
            float crest = smoothstep(0.55, 1.05, vH) + 0.55 * smoothstep(0.06, 0.26, s); c += vec3(0.42, 0.50, 1.25) * crest * (0.45 + 0.7 * m); c += vec3(0.30, 0.10, 0.55) * smoothstep(-0.8, -0.1, s) * 0.35;
            vec2 q = vW.xz * 4.2 + vW.y * 2.0, id = floor(q); float h = hash12(id + 3.0); c += vec3(1.0, 0.86, 0.50) * spark(length(fract(q) - 0.25 - 0.5 * vec2(h, hash12(id + 17.0))), 0.085, px * 4.2) * step(0.45, h) * (0.6 + 0.4 * sin(uTime * 5.0 + h * 50.0)) * 3.0;
            vec4 e = vec4(smoothstep(uBox.x, uBox.x + 0.3, vW.x), smoothstep(uBox.y, uBox.y - 0.3, vW.x), smoothstep(uBox.z, uBox.z + 0.3, vW.z), smoothstep(uBox.w, uBox.w - 0.3, vW.z)); a *= e.x * e.y * e.z * e.w;
            a *= smoothstep(0.0, 0.25, uK) * 0.93; if (a < 0.004) discard; gl_FragColor = vec4(c * a, a); }`,
        side: THREE.DoubleSide,
        ...FX_BLEND,
      }),
    );
    this.frustumCulled = false;
    this.renderOrder = 58;
    this.visible = false;
  }
  /** `floor(x, z)`: how high the ground is. */
  lay(x, y, z, r, k, floor = null) {
    const u = this.material.uniforms,
      A = this.geometry.attributes.aY,
      R = ROWS.length;
    u.uC.value.set(x, y, z, r);
    u.uK.value = k;
    this.visible = k > 0.01;
    for (let i = 0; i <= N; i++) {
      const w = ((i % N) / N) * Math.PI * 2,
        s = Math.sin(w),
        c = Math.cos(w),
        a = floor ? floor(x + s * (r + 0.2), z + c * (r + 0.2)) : y,
        q = Math.max(0, r - 1.2),
        b = floor ? floor(x + s * q, z + c * q) : y;
      for (let j = 0; j < R; j++) {
        const t = Math.min(1, Math.max(0, (0.2 - ROWS[j]) / 1.4));
        A.array[i * R + j] = a + (b - a) * t;
      }
    }
    A.needsUpdate = true;
  }
}
