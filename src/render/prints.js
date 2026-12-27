// Footprints in sand and snow. They sink in, catch the light on one side, and are smoothed out by
// the wind after a while.
import * as THREE from "three";
import { G, shader } from "./globals.js";

const MAX = 240,
  LIFE = 34,
  tint = new THREE.Color();

export class Prints {
  constructor(scene, ground) {
    this.ground = ground;
    const quad = new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2),
      g = (this.geo = new THREE.InstancedBufferGeometry());
    g.index = quad.index;
    g.setAttribute("position", quad.attributes.position);
    const at = (n) => new THREE.InstancedBufferAttribute(new Float32Array(MAX * 4), 4).setUsage(THREE.DynamicDrawUsage);
    this.a = at(); // place, size
    this.b = at(); // slope x, slope z, direction, born
    this.c = at(); // kind (0 boot, 1 muffin cup), side, strength
    g.setAttribute("aA", this.a);
    g.setAttribute("aB", this.b);
    g.setAttribute("aC", this.c);
    this.i = this.n = 0;
    this.mesh = new THREE.Mesh(
      g,
      new THREE.ShaderMaterial({
        uniforms: { uTime: G.uTime, uSunDir: G.uSunDir, uHillOn: G.uHillOn },
        vertexShader: `attribute vec4 aA, aB, aC; varying vec2 vQ, vL; varying float vA, vKind; uniform float uTime, uHillOn; uniform vec3 uSunDir;
          void main(){
            float age = uTime - aB.w; vA = aC.z * (1.0 - smoothstep(${(LIFE * 0.6).toFixed(1)}, ${LIFE.toFixed(1)}, age)) * (1.0 - uHillOn); vKind = aC.x;
            float c = cos(aB.z), s = sin(aB.z); vec2 f = vec2(s, c), r = vec2(c, -s);
            vec2 o = r * position.x * aC.y + f * position.z; vQ = position.xz * vec2(1.0, -1.0);
            vec2 l = normalize(uSunDir.xz + 1e-4); vL = vec2(dot(l, r) * aC.y, dot(l, -f)) * vec2(1.0, -1.0);
            vec3 p = aA.xyz + vec3(o.x, o.x * aB.x + o.y * aB.y, o.y) * aA.w; p += normalize(cameraPosition - p) * 0.03; p.y += 0.012;
            gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0); if (vA < 0.01) gl_Position = vec4(9.0, 9.0, 9.0, 1.0);
          }`,
        fragmentShader: `varying vec2 vQ, vL; varying float vA, vKind;
          float ell(vec2 p, vec2 c, vec2 r){ return length((p - c) / r) - 1.0; }
          float shape(vec2 p){
            if (vKind > 0.5) { float a = atan(p.y, p.x); return length(p) - 0.62 - 0.05 * cos(a * 11.0); }
            float sole = ell(p, vec2(0.03, 0.27), vec2(0.36, 0.50)), heel = ell(p, vec2(-0.02, -0.52), vec2(0.27, 0.27));
            return min(sole, heel) * 0.36;
          }
          void main(){
            vec2 p = vQ; float d = shape(p), e = shape(p + vL * 0.09);
            float in_ = smoothstep(0.03, -0.07, d), rim = smoothstep(0.16, 0.0, d) * smoothstep(-0.04, 0.03, d);
            float ribs = vKind > 0.5 ? 0.0 : 0.10 * smoothstep(0.2, 0.9, sin(p.y * 26.0)) * in_;
            float relief = clamp((e - d) * 9.0, -1.0, 1.0);
            float m = 1.0 - vA * (in_ * 0.24 + ribs) + vA * relief * (0.24 * rim + 0.20 * in_ * smoothstep(-0.22, 0.0, d));
            gl_FragColor = vec4(mix(vec3(1.0), vec3(m), step(0.001, abs(m - 1.0))) * mix(vec3(1.0), vec3(0.98, 0.99, 1.03), in_ * vA), 0.0);
          }`,
        blending: THREE.CustomBlending, blendSrc: THREE.ZeroFactor, blendDst: THREE.SrcColorFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor, transparent: true, depthWrite: false,
      }),
    );
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 27;
    scene.add(this.mesh);
  }
  /** One step. size: half the length of the print. */
  add(x, z, yaw, side = 1, { kind = 0, size = 0.19, strength = 1.25 } = {}) {
    const g = this.ground,
      y = g.heightAt(x, z),
      e = 0.2,
      k = this.i * 4;
    this.a.array.set([x, y, z, size], k);
    this.b.array.set([(g.heightAt(x + e, z) - g.heightAt(x - e, z)) / (2 * e), (g.heightAt(x, z + e) - g.heightAt(x, z - e)) / (2 * e), yaw, G.uTime.value], k);
    this.c.array.set([kind, side, strength, 0], k);
    this.i = (this.i + 1) % MAX;
    this.n = Math.min(MAX, this.n + 1);
    this.geo.instanceCount = this.n;
    this.a.needsUpdate = this.b.needsUpdate = this.c.needsUpdate = true;
  }
  update(outside) {
    this.mesh.visible = outside && this.n > 0;
  }
}

const BLOTS = 160;
/** Prints that leave something behind: small feet that have been in the icing. They lie on top of whatever they are put on. */
export class Blots {
  constructor(scene) {
    const quad = new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2),
      g = (this.geo = new THREE.InstancedBufferGeometry());
    g.index = quad.index;
    g.setAttribute("position", quad.attributes.position);
    const at = (n) => new THREE.InstancedBufferAttribute(new Float32Array(BLOTS * n), n).setUsage(THREE.DynamicDrawUsage);
    this.a = at(4); // place, size
    this.b = at(4); // slope x, slope z, direction, born
    this.c = at(4); // colour, side
    g.setAttribute("aA", this.a);
    g.setAttribute("aB", this.b);
    g.setAttribute("aC", this.c);
    this.i = this.n = 0;
    this.life = { value: 60 };
    this.mesh = new THREE.Mesh(
      g,
      shader({
        uniforms: { uLife: this.life },
        vlight: true,
        vertex: `attribute vec4 aA, aB, aC; varying vec2 vQ, vL; varying vec3 vC; uniform float uLife;
          void main(){
            float age = uTime - aB.w, k = smoothstep(0.0, 0.10, age) * (1.0 + 0.35 * exp(-age * 9.0) * sin(age * 34.0)) * (1.0 - smoothstep(uLife - 1.5, uLife, age));
            float c = cos(aB.z), s = sin(aB.z); vec2 f = vec2(s, c), r = vec2(c, -s); vC = aC.rgb;
            vec2 o = r * position.x * aC.w + f * position.z; vQ = position.xz;
            vec2 l = normalize(uSunDir.xz + 1e-4); vL = vec2(dot(l, r) * aC.w, dot(l, f));
            vec3 p = aA.xyz + vec3(o.x, o.x * aB.x + o.y * aB.y, o.y) * aA.w * k, n = vec3(0.0, 1.0, 0.0); hillLift(aA.xz, p, n); p += normalize(cameraPosition - p) * 0.035; p.y += 0.014;
            gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0); if (k < 0.01) gl_Position = vec4(9.0, 9.0, 9.0, 1.0);
          }`,
        fragment: `varying vec2 vQ, vL; varying vec3 vC;
          float ell(vec2 p, vec2 c, vec2 r){ return (length((p - c) / r) - 1.0) * min(r.x, r.y); }
          float smin(float a, float b){ float h = clamp(0.5 + 0.5 * (b - a) / 0.10, 0.0, 1.0); return mix(b, a, h) - 0.10 * h * (1.0 - h); }
          // A round heel, and three round toes in front
          float shape(vec2 p){ float d = ell(p, vec2(0.0, -0.20), vec2(0.46, 0.52)); d = smin(d, ell(p, vec2(-0.36, 0.44), vec2(0.17, 0.20))); d = smin(d, ell(p, vec2(0.02, 0.60), vec2(0.18, 0.21))); return smin(d, ell(p, vec2(0.39, 0.42), vec2(0.17, 0.20))); }
          void main(){
            float d = shape(vQ), w = fwidth(d) + 0.01, a = smoothstep(w, -w, d); if (a < 0.01) discard;
            // Icing is thick at the edge and shines where it turns to the light
            float e = shape(vQ + vL * 0.10), up = clamp((e - d) * 7.0, -1.0, 1.0) * smoothstep(-0.26, -0.02, d);
            vec3 c = vC * (uSkyCol * 0.75 + uSunCol * (0.55 + 0.45 * up)); c += (uSunCol * 0.35 + 0.08) * smoothstep(0.10, 0.0, length(vQ - vec2(-0.16, 0.0) - vL * 0.16) - 0.06) * 0.8;
            gl_FragColor = vec4(c, a);
          }`,
        transparent: true,
        depthWrite: false,
      }),
    );
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 28;
    this.mesh.visible = false;
    scene.add(this.mesh);
  }
  /** `y`: the floor of a room; without it the print lies on `ground`. */
  add(x, z, yaw, side, { y = null, ground = null, size = 0.13, color = "#ff8fbf" } = {}) {
    const k = this.i * 4,
      e = 0.2,
      h = (a, b) => ground.heightAt(a, b),
      c = tint.set(color);
    this.a.array.set([x, y ?? h(x, z), z, size], k);
    this.b.array.set([ground ? (h(x + e, z) - h(x - e, z)) / (2 * e) : 0, ground ? (h(x, z + e) - h(x, z - e)) / (2 * e) : 0, yaw, G.uTime.value], k);
    this.c.array.set([c.r, c.g, c.b, side], k);
    this.i = (this.i + 1) % BLOTS;
    this.n = Math.min(BLOTS, this.n + 1);
    this.geo.instanceCount = this.n;
    this.a.needsUpdate = this.b.needsUpdate = this.c.needsUpdate = true;
    this.mesh.visible = true;
  }
  clear() {
    this.i = this.n = 0;
    this.mesh.visible = false;
  }
}
