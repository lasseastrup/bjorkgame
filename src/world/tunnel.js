// The way between two holes. First it is earth, then crystals, then it is not under the ground any longer, and at the far
// end there is daylight in the colour of the place one comes to. Things that others have lost in there float about.
import * as THREE from "three";
import { G, shader } from "../render/globals.js";
import { Room } from "./rooms.js";
import { clamp, damp, smooth } from "../core/math.js";

const R = 2.7, // how wide it is
  UP = 9,
  DOWN = 52;
export const WIDE = 1.45; // how far to the side whoever falls can get

export class Tunnel {
  name = "tunnel";
  origin = new THREE.Vector3(5000, 0, 5000);
  group = new THREE.Group();
  local = new THREE.Vector3();
  solids = [];
  spots = {};
  half = 5;
  camera = { yaw: 0, pitch: 0.9, dist: 4, height: 0.5, fov: 60 };
  saved = null;
  time = 0;
  fallen = 0; // metres
  speed = 0;
  want = 13;
  far = new THREE.Color("#8fd0ff");
  end = 60; // how many metres there are in all
  constructor(engine) {
    this.engine = engine;
    this.group.name = "room:tunnel";
    this.group.position.copy(this.origin);
    const g = new THREE.CylinderGeometry(R, R, UP + DOWN, 48, 40, true).translate(0, (UP - DOWN) / 2, 0);
    this.u = { uFall: { value: 0 }, uFar: { value: this.far }, uEnd: { value: 60 }, uRush: { value: 0 } };
    this.wall = new THREE.Mesh(
      g,
      (this.mat = shader({
        uniforms: this.u,
        side: THREE.BackSide,
        vertex: `varying vec3 vP, vW; void main(){ vP = position; vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
        fragment: `
          uniform float uFall, uEnd, uRush; uniform vec3 uFar; varying vec3 vP, vW;
          float nz(vec2 q, float px, float s){ return textureLod(uNoise, q, max(0.0, log2(px * s))).r; }
          void main(){
            float an = atan(vP.x, vP.z) / 6.2831853 + 0.5, d = uFall - vP.y, l = distance(cameraPosition, vW), px = l * 0.0016 * (1.0 + l * 0.06), T = uTime;
            float bend = 0.06 * sin(d * 0.13), a = fract(an + bend);
            float n = nz(vec2(a, d * 0.050), px, 40.0), m = nz(vec2(a * 3.0, d * 0.19 + 0.4), px, 130.0), e = d + (n - 0.5) * 5.0;
            // Earth in layers, with stones in it
            float band = 0.5 + 0.5 * sin(e * 1.9), fine = 1.0 - smoothstep(0.02, 0.10, px);
            vec3 c = mix(vec3(0.27, 0.135, 0.062), vec3(0.50, 0.29, 0.125), smoothstep(0.3, 0.7, band)); c = mix(c, vec3(0.43, 0.185, 0.13), smoothstep(0.55, 0.9, sin(e * 0.73 + 1.0))); c *= 0.55 + 0.9 * m;
            vec2 q = vec2(a * 13.0, d * 0.72), id = floor(q), f = q - id - 0.5; id.x = mod(id.x, 13.0); float h1 = hash12(id + 3.7), h2 = hash12(id + 11.3);
            f = (f - (vec2(h2, h1) - 0.5) * 0.45) * vec2(1.25, 1.75); float s = smoothstep(0.30 + px, 0.24 - px, length(f) + 0.10 * (m - 0.5)) * step(0.45, h1);
            c = mix(c, mix(vec3(0.44, 0.40, 0.40), vec3(0.72, 0.58, 0.47), h2) * (0.85 + 1.0 * f.y), s * fine);
            vec3 col = c * (uSkyCol * 1.05 + 0.03);
            // Crystals: light comes out of them
            float k = smoothstep(15.0, 21.0, e); vec2 u = vec2(a * 16.0, d * 0.62 + 0.5 * floor(a * 16.0)), ui = floor(u), uf = u - ui - 0.5; ui.x = mod(ui.x, 16.0); float t1 = hash12(ui + 51.0), t2 = hash12(ui + 77.0);
            float w = abs(uf.x) * 2.0 + abs(uf.y) * 1.15, g = smoothstep(0.98 + px * 3.0, 0.94 - px * 3.0, w), face = uf.x > 0.0 ? 0.62 : 1.0; face *= uf.y > 0.0 ? 1.0 : 0.78;
            vec3 jewel = t1 < 0.30 ? vec3(0.40, 0.09, 1.0) : t1 < 0.54 ? vec3(0.98, 0.07, 0.50) : t1 < 0.76 ? vec3(0.02, 0.66, 0.78) : t1 < 0.92 ? vec3(0.06, 0.25, 1.0) : vec3(1.0, 0.50, 0.05);
            vec3 cr = mix(vec3(0.045, 0.022, 0.13), jewel * face * (0.36 + 1.35 * t2 * t2 * (0.6 + 0.4 * sin(T * (1.0 + 2.0 * t1) + t2 * 30.0))), g * mix(0.55, 1.0, fine)); cr += (0.25 + jewel) * smoothstep(0.10 + px * 2.0, 0.02, abs(w - 0.62)) * g * 0.30 * fine;
            col = mix(col, cr, k);
            // And then there are stars all round
            float k2 = smoothstep(33.0, 41.0, e); float neb = nz(vec2(a * 2.0, d * 0.035 + 0.2), px, 80.0), nb2 = nz(vec2(a * 4.0 + 0.3, d * 0.07), px, 160.0);
            vec3 sky = mix(vec3(0.022, 0.026, 0.115), vec3(0.32, 0.10, 0.52), smoothstep(0.42, 0.75, neb)); sky += vec3(0.05, 0.32, 0.46) * smoothstep(0.52, 0.8, nb2);
            for (int i = 0; i < 2; i++) { float z = i == 0 ? 1.0 : 1.9; vec2 v = vec2(a * 18.0 * z, d * 1.05 * z) + float(i) * 7.3, vi = floor(v), vf = v - vi - 0.5; vi.x = mod(vi.x, 18.0 * z); float r = hash12(vi + 5.0 + float(i) * 31.0);
              vec2 o = vf - (vec2(r, hash12(vi + 23.0)) - 0.5) * 0.7; o.y /= 1.0 + uRush * 2.2; sky += mix(vec3(1.0, 0.82, 0.48), vec3(0.65, 0.85, 1.0), hash12(vi + 7.0)) * spark(length(o), 0.085 / z, px * 1.4 * z) * step(0.40, r) * (0.65 + 0.35 * sin(T * 3.0 + r * 40.0)) * 3.2; }
            col = mix(col, sky, k2);
            // Speed: long threads of light
            float str = nz(vec2(a * 9.0, d * 0.012 + T * 0.05), px, 40.0); col += (vec3(0.42, 0.34, 0.72) + uFar * 0.4) * smoothstep(0.66, 0.86, str) * uRush * 0.24;
            // The daylight at the end
            float to = max(0.0, uEnd - d), near = smoothstep(26.0, 0.0, to), fog = 1.0 - exp(-max(0.0, -vP.y) * mix(0.011, 0.055, near) * (1.0 + near)); fog = max(fog, smoothstep(9.0, 0.0, to) * near);
            col = mix(col, uFar * (0.62 + 1.1 * near), clamp(fog * mix(0.75, 1.0, near), 0.0, 1.0));
            gl_FragColor = vec4(col, 1.0); }`,
      })),
    );
    this.wall.frustumCulled = false;
    this.wall.renderOrder = 1;
    const cap = new THREE.Mesh(
      new THREE.CircleGeometry(R, 40).rotateX(-Math.PI / 2).translate(0, -DOWN + 0.1, 0),
      shader({
        uniforms: this.u,
        vertex: `varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix * viewMatrix * modelMatrix * vec4(position, 1.0); }`,
        fragment: `uniform vec3 uFar; uniform float uFall, uEnd; varying vec3 vP; void main(){ float r = length(vP.xz) / ${R.toFixed(2)}, near = smoothstep(26.0, 0.0, uEnd - uFall); gl_FragColor = vec4(uFar * (0.62 + 1.1 * near) + uFar * smoothstep(0.9, 0.0, r) * 0.9, 1.0); }`,
      }),
    );
    cap.frustumCulled = false;
    this.group.add(this.wall, cap);
    this.group.updateMatrixWorld(true);
  }
  heightAt() {
    return this.origin.y - 500;
  }
  spot() {
    return this.origin;
  }
  enter() {
    Room.prototype.enter.call(this);
    G.uFog.value.w = 0;
    return this;
  }
  leave() {
    Room.prototype.leave.call(this);
  }
  shadowArea(h) {
    Room.prototype.shadowArea.call(this, h);
  }
  clampCamera() {}
  /** Begin at the top. `far`: the daylight at the other end; `length`: metres; `speed`: metres a second. */
  start({ far = "#8fd0ff", length = 60, speed = 13 } = {}) {
    this.far.set(far);
    this.end = length;
    this.fallen = 0;
    this.speed = speed * 0.55;
    this.want = speed;
    return this;
  }
  light() {
    const f = this.fallen,
      near = smooth(26, 0, this.end - f),
      up = Math.exp(-f * 0.11),
      cr = smooth(12, 20, f) * (1 - 0.35 * smooth(33, 41, f)),
      F = this.far;
    // From above the day one has left, from the walls the crystals, from below the day one comes to
    G.uSunDir.value.set(0.25, 0.94, 0.22).normalize();
    G.uSunCol.value.setRGB(1.5 * up, 1.3 * up, 1.0 * up);
    G.uSkyCol.value.setRGB(0.40 + 0.5 * up + 0.26 * cr, 0.36 + 0.5 * up + 0.10 * cr, 0.52 + 0.45 * up + 0.42 * cr);
    G.uGroundCol.value.setRGB(0.26 + 0.22 * cr + F.r * 0.9 * near, 0.18 + 0.06 * cr + F.g * 0.9 * near, 0.34 + 0.34 * cr + F.b * 0.9 * near);
    G.uFogCol.value.copy(F);
    const p = this.engine.post;
    p.exposure = 1;
    p.u.uBloom.value = 0.65;
    p.u.uVignette.value = 0.55;
  }
  update(dt) {
    this.time += dt;
    this.speed = damp(this.speed, this.want, 1.6, dt);
    this.fallen = Math.min(this.end + 3, this.fallen + this.speed * dt);
    this.u.uFall.value = this.fallen;
    this.u.uEnd.value = this.end;
    this.u.uRush.value = clamp((this.speed - 5) / 14);
  }
}

/** Where something lies that whoever falls comes past: how far down, which way, how far out. */
export const at = (o, room, depth, a, r) => o.set(room.origin.x + Math.sin(a) * r, room.origin.y + room.fallen - depth, room.origin.z + Math.cos(a) * r);
export { R };
