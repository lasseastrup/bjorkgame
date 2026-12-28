// A soap film in a hoop as big as a gate, a quarter of it down in the ground. One can see oneself in it, or somebody who thinks they are oneself. It swims in all
// colours, a finger makes rings in it, and then it does what soap films do.
import * as THREE from "three";
import { G, shader } from "./globals.js";
import { FX_BLEND } from "./fx.js";
import { toyMaterial, paintGeo } from "../game/brush.js";
import { clamp } from "../core/math.js";

const VERT = /* glsl */ `
  uniform vec4 uTouch; uniform float uR;
  varying vec2 vP; varying vec3 vW, vN;
  void main(){
    vec3 p = position; vP = p.xy; float rim = 1.0 - smoothstep(0.55, 1.0, length(p.xy));
    float d = length(p.xy - uTouch.xy) * uR;
    p.z += rim * (0.016 * sin(uTime * 1.7 + p.x * 3.0) + 0.012 * sin(uTime * 2.3 + p.y * 4.0) + 0.09 * uTouch.z * sin(d * 9.0 - uTouch.w * 13.0) * exp(-d * 1.3) * exp(-uTouch.w * 2.2));
    vec4 w = modelMatrix * vec4(p, 1.0); vW = w.xyz; vN = normalize(mat3(modelMatrix) * vec3(0.0, 0.0, 1.0));
    gl_Position = projectionMatrix * viewMatrix * w;
  }`;
const FRAG = /* glsl */ `
  uniform vec4 uTouch, uHole; uniform vec3 uZenith, uHorizon; uniform float uA, uR;
  varying vec2 vP; varying vec3 vW, vN;
  void main(){
    float r = length(vP), gone = length(vP - uHole.xy) * uR - uHole.z; if (r > 1.0 || gone < 0.0) discard;
    vec3 v = normalize(cameraPosition - vW); float f = 1.0 - abs(dot(vN, v));
    // Soap runs down: thin at the top, thick below, and it never stands still
    vec2 q = vP * 0.55 + vec2(0.03 * uTime, -0.02 * uTime);
    float w = texture2D(uNoise, q * 0.42).r * 0.9 + 0.35 * texture2D(uNoise, q * 0.9 + 0.1 * vP.yx).r;
    float ring = uTouch.z * sin(length(vP - uTouch.xy) * uR * 9.0 - uTouch.w * 13.0) * exp(-length(vP - uTouch.xy) * uR) * exp(-uTouch.w * 2.0);
    float t = 0.75 * vP.y - 0.9 * w + 0.9 * f + 0.25 * ring;
    vec3 c = 0.56 + 0.44 * cos(6.2831 * (t * 1.5 + vec3(0.0, 0.33, 0.67)));
    vec3 sky = mix(uHorizon, uZenith, 0.5 + 0.5 * vP.y);
    float streak = smoothstep(0.10, 0.0, abs(vP.x + 0.55 * vP.y - 0.42 + 0.05 * w)) + 0.6 * smoothstep(0.045, 0.0, abs(vP.x + 0.55 * vP.y - 0.66 + 0.05 * w));
    float edge = smoothstep(0.78, 1.0, r), lip = uHole.z > 0.0 ? smoothstep(0.10, 0.0, gone) : 0.0;
    float a = (0.13 + 0.15 * f + 0.22 * edge + 0.05 * w) * uA;
    vec3 o = c * (0.30 + 0.5 * f + 0.45 * edge + 0.25 * abs(ring)) * (uSkyCol + uSunCol * 0.4) * 0.62 + sky * 0.10 + streak * 0.20 * (1.0 - edge) + lip * vec3(1.6, 1.5, 1.7);
    gl_FragColor = vec4(o * uA, clamp(a + lip * 0.5, 0.0, 0.8));
  }`;

export class Film {
  /** `yaw`: where its front looks; it stands on the ground. */
  constructor(g, { x, z, yaw = 0, r = 1.3 }) {
    this.g = g;
    this.r = r;
    this.group = new THREE.Group();
    const y = g.world.ground.heightAt(x, z);
    this.group.position.set(x, y + r * 0.72, z);
    this.group.rotation.y = yaw;
    // The hoop: a stick of rock in all colours, bent round
    const N = 128,
      M = 12,
      t = paintGeo(new THREE.TorusGeometry(r, 0.052, M, N), "#ffffff"),
      col = t.attributes.aCol,
      C = ["#ff4d5e", "#ff9a2e", "#ffd93b", "#5fcf55", "#2fc3d6", "#4f7bff", "#9a5cff", "#ff62b0"].map((h) => new THREE.Color(h));
    for (let j = 0, k = 0; j <= M; j++) for (let i = 0; i <= N; i++, k++) {
      const c = C[Math.floor(((i / N) * 24 + (j / M) * 2) % 8)],
        w = Math.floor((i / N) * 48 + (j / M) * 2) % 2;
      col.setXYZ(k, w ? 1 : c.r, w ? 0.97 : c.g, w ? 0.92 : c.b);
    }
    this.hoop = new THREE.Mesh(t, toyMaterial());
    const shade = new THREE.Mesh(t, this.hoop.material);
    shade.layers.set(2);
    shade.castShadow = true;
    this.hoop.add(shade);
    this.hoop.renderOrder = 30;
    this.group.add(this.hoop);
    const plane = new THREE.RingGeometry(0, 1, 56, 14);
    this.skin = new THREE.Mesh(
      plane,
      shader({
        uniforms: { uTouch: { value: new THREE.Vector4(0, 0, 0, 9) }, uHole: { value: new THREE.Vector4() }, uA: { value: 1 }, uR: { value: r }, uZenith: G.uZenith, uHorizon: G.uHorizon },
        vertex: VERT,
        fragment: FRAG,
        ...FX_BLEND,
        side: THREE.DoubleSide,
      }),
    );
    this.skin.scale.set(r, r, 1);
    this.skin.renderOrder = 64;
    this.group.add(this.skin);
    this.u = this.skin.material.uniforms;
    g.root.add(this.group);
    g.props.add(this);
  }
  get whole() {
    return this.skin.visible && !this.going;
  }
  /** Where on the film a point of the world is, -1 .. 1. */
  local(p) {
    this.group.updateMatrixWorld();
    const q = this.group.worldToLocal(new THREE.Vector3(p.x, p.y, p.z));
    return [clamp(q.x / this.r, -0.9, 0.9), clamp(q.y / this.r, -0.9, 0.9)];
  }
  touch(p, k = 1) {
    const [x, y] = this.local(p);
    this.u.uTouch.value.set(x, y, k, 0);
  }
  burst(p) {
    if (!this.whole) return;
    const [x, y] = this.local(p);
    this.u.uHole.value.set(x, y, 0.01, 0);
    this.going = true;
  }
  /** Without its film the hoop is not worth much: it winds itself up and is gone. */
  fold() {
    this.folding = 0;
  }
  update(dt) {
    const T = this.u.uTouch.value,
      H = this.u.uHole.value;
    T.w += dt;
    if (this.folding !== undefined && this.hoop.visible) {
      const k = (this.folding += dt / 0.55);
      this.group.rotation.z = k * k * 5;
      this.group.scale.setScalar(Math.max(0.001, 1 + 0.35 * k - 1.35 * k * k));
      if (k >= 1) this.hoop.visible = false;
    }
    if (!this.going || !this.skin.visible) return;
    H.z += dt * 9.5;
    if (H.z > this.r * 2.1) this.skin.visible = false;
  }
  remove() {
    this.g.props.delete(this);
    this.group.removeFromParent();
    this.skin.material.dispose();
    this.skin.geometry.dispose();
  }
}
