// Wind one can see: white strokes with a curl at the end, the way one draws it in the corner of a map. Every stroke is a
// ribbon that always shows its broad side and is never thinner than a pixel. It runs along its curve once, and is gone.
import * as THREE from "three";
import { G, shader } from "./globals.js";
import { FX_BLEND } from "./fx.js";
import { clamp, smooth, TAU } from "../core/math.js";

const V = THREE.Vector3,
  N = 44, // points along a stroke
  MANY = 28;
const mat = () =>
  shader({
    vlight: true,
    uniforms: { uResolution: G.uResolution, uK: { value: 0 }, uWide: { value: 0.04 }, uCol: { value: new THREE.Color("#ffffff") }, uA: { value: 1 } },
    vertex: /* glsl */ `
      attribute vec3 aDir; attribute vec2 aAt; uniform vec2 uResolution; uniform float uK, uWide; uniform vec3 uCol; varying vec2 vAt; varying vec3 vCol; varying float vThin;
      void main(){
        vec3 eye = position - cameraPosition; float dist = length(eye);
        vec3 side = cross(aDir, eye / max(dist, 1e-3)); side /= max(length(side), 1e-3);
        float px = 2.0 * dist / (projectionMatrix[1][1] * uResolution.y), full = uWide * (0.35 + 0.65 * sin(3.14159 * min(aAt.x * 1.15, 1.0))), w = max(full, px);
        vThin = full / w; vAt = aAt; vCol = uCol * (uSkyCol * 0.95 + uSunCol * 0.42);
        gl_Position = projectionMatrix * viewMatrix * vec4(position + side * aAt.y * w, 1.0);
      }`,
    fragment: /* glsl */ `
      uniform float uK, uA; varying vec2 vAt; varying vec3 vCol; varying float vThin;
      void main(){
        float head = uK * 1.5, a = smoothstep(head, head - 0.05, vAt.x) * smoothstep(head - 0.72, head - 0.30, vAt.x) * (1.0 - vAt.y * vAt.y * 0.75);
        a *= uA * vThin * smoothstep(0.0, 0.05, vAt.x) * smoothstep(1.0, 0.97, vAt.x); if (a < 0.004) discard;
        gl_FragColor = vec4(vCol * a, a);
      }`,
    side: THREE.DoubleSide,
    ...FX_BLEND,
  });

export class Gusts {
  constructor(g) {
    this.g = g;
    this.free = [];
    this.on = [];
    g.props.add(this);
  }
  make() {
    const geo = new THREE.BufferGeometry(),
      at = new Float32Array(N * 4),
      idx = [];
    for (let i = 0; i < N; i++) at.set([i / (N - 1), -1, i / (N - 1), 1], i * 4);
    for (let i = 0; i < N - 1; i++) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
    geo.setAttribute("position", new THREE.BufferAttribute(new Float32Array(N * 6), 3).setUsage(THREE.DynamicDrawUsage));
    geo.setAttribute("aDir", new THREE.BufferAttribute(new Float32Array(N * 6), 3).setUsage(THREE.DynamicDrawUsage));
    geo.setAttribute("aAt", new THREE.BufferAttribute(at, 2));
    geo.setIndex(idx);
    const m = new THREE.Mesh(geo, mat());
    m.frustumCulled = false;
    m.renderOrder = 70;
    this.g.world.scene.add(m);
    return { m, t: 0, T: 1 };
  }
  /**
   * From somebody's mouth towards something. n: how many strokes; wide: how far they spread; curl: how big the curl is at
   * the end (metres); past: how far they go on; spin: they wind round the way they go, like a corkscrew.
   */
  blow(from, to, { n = 4, wide = 0.35, curl = 0.34, time = 0.95, w = 0.034, past = 0.9, spin = 0, color = "#ffffff", a = 0.9, gap = 0.05 } = {}) {
    const dir = new V().subVectors(to, from),
      L = dir.length() + past,
      side = new V(),
      up = new V();
    dir.normalize();
    side.crossVectors(Math.abs(dir.y) > 0.9 ? new V(1, 0, 0) : new V(0, 1, 0), dir).normalize();
    up.crossVectors(dir, side);
    for (let k = 0; k < n; k++) {
      if (this.on.length >= MANY) return;
      const s = this.free.pop() ?? this.make(),
        th = (k / n) * TAU + Math.random() * 0.7,
        cx = Math.cos(th),
        cy = Math.sin(th),
        far = L * (0.72 + 0.28 * Math.random()),
        big = curl * (0.7 + 0.6 * Math.random()),
        turn = k % 2 ? 1 : -1,
        P = [];
      // Straight on with a soft wave in it, and in the last third a curl that winds itself up
      for (let i = 0; i < N; i++) {
        const u = i / (N - 1),
          t = Math.min(1, u / 0.62),
          f = clamp((u - 0.62) / 0.38),
          r = wide * (0.18 + 0.82 * smooth(0, 1, t)),
          q = th + spin * TAU * t,
          ox = (spin ? Math.cos(q) : cx) * r + cx * Math.sin(t * 5 + k) * 0.05 * wide,
          oy = (spin ? Math.sin(q) : cy) * r + cy * Math.sin(t * 5 + k) * 0.05 * wide,
          ang = f * 4.9,
          R = big * (1 - 0.62 * f),
          // a circle that begins in the direction of the stroke
          along = far * t + Math.sin(ang) * R,
          out = (big - Math.cos(ang) * R) * (f > 0 ? 1 : 0) * turn;
        P.push(new V().copy(from).addScaledVector(dir, along).addScaledVector(side, ox + cx * out * 0.35).addScaledVector(up, oy + Math.abs(cy) * out * 0.4 + out * 0.6));
      }
      const pos = s.m.geometry.attributes.position,
        d = s.m.geometry.attributes.aDir;
      for (let i = 0; i < N; i++) {
        const p = P[i],
          e = side.clone().subVectors(P[Math.min(N - 1, i + 1)], P[Math.max(0, i - 1)]).normalize();
        pos.array.set([p.x, p.y, p.z, p.x, p.y, p.z], i * 6);
        d.array.set([e.x, e.y, e.z, e.x, e.y, e.z], i * 6);
      }
      pos.needsUpdate = d.needsUpdate = true;
      const u = s.m.material.uniforms;
      u.uWide.value = w * (0.75 + 0.5 * Math.random());
      u.uCol.value.set(color);
      u.uA.value = a;
      u.uK.value = 0;
      s.t = -k * gap;
      s.T = time * (0.85 + 0.3 * Math.random());
      s.m.visible = false;
      this.on.push(s);
    }
  }
  update(dt) {
    if (!this.on.length) return;
    this.on = this.on.filter((s) => {
      s.t += dt;
      const k = s.t / s.T;
      s.m.visible = k > 0 && k < 1;
      // Quick at first, as breath is
      s.m.material.uniforms.uK.value = 1 - (1 - clamp(k)) ** 1.7;
      if (k < 1) return true;
      this.free.push(s);
      return false;
    });
  }
  clear() {
    for (const s of this.on.splice(0)) (s.m.visible = false), this.free.push(s);
  }
}
