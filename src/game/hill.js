// Holgers Høj stands up. One matrix (G.uHill) lifts the whole top of the hill, with the shop, the
// trees and everybody standing there; the giant's head hangs underneath and follows the same matrix.
import * as THREE from "three";
import { G, HILL_R, shader } from "../render/globals.js";
import { damp, noise2, smooth, TAU } from "../core/math.js";

const A = new THREE.Matrix4(),
  B = new THREE.Matrix4();
export const PIVOT_Y = -30;
export const FULL = 40; // metres he rises when he is all the way up

/** rise in metres, nod forwards (he faces +x) and tilt sideways in radians. */
export function hillMatrix(rise, nod = 0, tilt = 0, out = new THREE.Matrix4()) {
  out.makeTranslation(0, rise + PIVOT_Y, 0);
  out.multiply(A.makeRotationZ(-nod));
  out.multiply(B.makeRotationX(tilt));
  return out.multiply(A.makeTranslation(0, -PIVOT_Y, 0));
}

export class Hill {
  constructor(game, giant = null) {
    this.game = game;
    this.giant = giant; // Body
    this.rise = 0;
    this.nod = 0;
    this.tilt = 0;
    this.quake = 0;
    this.m = new THREE.Matrix4();
    this.riders = [];
    this.t = 0;
    this.crumble = 0;
  }
  begin() {
    if (this.on) return this;
    this.on = true;
    const g = this.game;
    this.earth ??= this.build();
    g.world.scene.add(this.earth.pit, this.earth.rim);
    G.uHillOn.value = 1;
    g.props.add(this);
    if (this.giant) {
      const b = this.giant;
      b.space = "island";
      b.held = true;
      b.solid = false;
      b.always = true;
      b.actor.shown = true;
    }
    this.update(0);
    return this;
  }
  end() {
    if (!this.on) return;
    this.on = false;
    const g = this.game;
    this.dropRiders();
    G.uHillOn.value = 0;
    G.uHill.value.identity();
    this.earth.pit.removeFromParent();
    this.earth.rim.removeFromParent();
    g.props.delete(this);
    if (this.giant) {
      this.giant.always = false;
      this.giant.actor.shown = false;
      this.giant.space = "none";
    }
    g.engine.farDirty = true;
  }
  /** These people stand on the hill and go wherever it goes. */
  carry(...bodies) {
    for (const b of bodies) {
      if (!b) continue;
      if (b === this.game.player) {
        const p = b,
          base = p.pos.clone();
        const c = {
          base,
          yaw: p.yaw,
          step: () => {
            p.pos.copy(base).applyMatrix4(this.m);
            p.vel.set(0, 0, 0);
            p.yaw = c.yaw;
          },
          seat: () => {
            p.pos.copy(base).applyMatrix4(this.m);
            p.actor.yaw = c.yaw;
          },
        };
        p.setBush(false);
        p.ride = c;
        this.me = c;
      } else {
        b.stop?.();
        this.riders.push({ b, base: b.pos.clone(), held: b.held, brain: b.brain });
        b.held = true;
        b.brain = null;
      }
    }
    return this;
  }
  /** One of them gets off (to fly, or because the hill is down again). */
  drop(b) {
    const p = this.game.player;
    if (b === p) {
      if (p.ride === this.me) p.ride = null;
      this.me = null;
      return;
    }
    const i = this.riders.findIndex((r) => r.b === b);
    if (i < 0) return;
    const [r] = this.riders.splice(i, 1);
    r.b.held = false;
  }
  dropRiders() {
    for (const r of [...this.riders]) {
      r.b.pos.copy(r.base);
      this.drop(r.b);
    }
    if (this.me) {
      this.game.player.pos.copy(this.me.base);
      this.drop(this.game.player);
    }
  }
  /** Where a point of the resting hill is now. */
  point(x, y, z, out = new THREE.Vector3()) {
    return out.set(x, y, z).applyMatrix4(this.m);
  }
  matrix() {
    const a = this.giant?.actor,
      q = this.quake,
      n = this.nod + (q ? noise2(this.t * 9, 3) * 0.006 * q : 0),
      s = this.tilt + (q ? noise2(this.t * 8, 7) * 0.006 * q : 0);
    if (a?.matrixFor) this.m.copy(a.matrixFor(this.rise, n, s));
    else hillMatrix(this.rise, n, s, this.m);
    return this.m;
  }
  update(dt) {
    const g = this.game;
    this.t += dt;
    G.uHill.value.copy(this.matrix());
    for (const r of this.riders) {
      const a = r.b.actor;
      a.pos.copy(r.base).applyMatrix4(this.m);
      a.fresh = true; // riding is not walking
      a.grounded = true;
    }
    this.earth.rim.matrix.copy(this.m);
    this.earth.rim.matrixWorldNeedsUpdate = true;
    // Shadows of something this big change all the time while it moves
    const moved = Math.abs(this.rise - (this.lastRise ?? -9)) + Math.abs(this.nod - (this.lastNod ?? 0)) * 60;
    if (moved > 1.2) {
      this.lastRise = this.rise;
      this.lastNod = this.nod;
      g.engine.farDirty = true;
    }
    // Earth and stones trickle from the edge while he moves
    this.crumble = damp(this.crumble, this.quake, 3, dt);
    if (this.crumble > 0.05 && dt > 0)
      for (let i = 0; i < 5; i++) {
        if (Math.random() > this.crumble) continue;
        const a = Math.random() * TAU,
          r = 25.5 + Math.random() * 3,
          p = this.point(Math.cos(a) * r, g.world.ground.heightAt(Math.cos(a) * HILL_R, Math.sin(a) * HILL_R) - 1.5, Math.sin(a) * r, (this._p ||= new THREE.Vector3()));
        const big = Math.random() < 0.25;
        g.fx.add({ x: p.x, y: p.y, z: p.z, vx: Math.cos(a) * 1.5, vy: 0, vz: Math.sin(a) * 1.5, g: 12, life: 2.6, size: big ? 1.1 : 0.45, tile: big ? 13 : 0, color: ["#6b4a30", "#8a6a48", "#57402c", "#7c8a4a"][(Math.random() * 4) | 0], add: 0, spin: 3 });
        if (Math.random() < 0.4) g.fx.add({ x: p.x, y: p.y - 1, z: p.z, vx: Math.cos(a), vy: -1, vz: Math.sin(a), life: 3, size: 3.5, grow: 2, tile: 5, color: "#b9a184", a: 0.32, add: 0 });
      }
  }
  /** The torn edge of the ground: a pit that he comes out of, and a hanging rim of turf under the lawn. */
  build() {
    const gr = this.game.world.ground,
      N = 220,
      rimY = (a, r) => gr.heightAt(Math.cos(a) * r, Math.sin(a) * r);
    const ring = (profile, wob) => {
      const M = profile.length,
        pos = new Float32Array((N + 1) * M * 3),
        uv = new Float32Array((N + 1) * M * 2),
        idx = [];
      for (let i = 0; i <= N; i++) {
        const a = (i / N) * TAU,
          s = i % N;
        for (let k = 0; k < M; k++) {
          const [r0, dy, base, w] = profile[k],
            n = 0.9 * noise2(Math.cos(a) * 9 + k * 0.7, Math.sin(a) * 9) + 0.5 * noise2(s * 0.9, k * 1.7);
          const r = r0 + n * w * wob;
          let y = base > 0 ? rimY(a, base) + dy : dy;
          // Roots and clods hang down at the lower edge
          if (k === M - 1 && base > 0) y -= 1.6 * Math.pow(noise2(s * 0.55, 5), 2) * 2 + (s % 7 === 0 ? 1.4 : 0);
          pos.set([Math.cos(a) * r, y, Math.sin(a) * r], (i * M + k) * 3);
          uv.set([a * 8, k / (M - 1)], (i * M + k) * 2);
        }
      }
      for (let i = 0; i < N; i++)
        for (let k = 0; k < M - 1; k++) {
          const p = i * M + k,
            q = p + M;
          idx.push(p, p + 1, q, q, p + 1, q + 1);
        }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
      geo.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
      geo.setIndex(idx);
      geo.computeVertexNormals();
      return geo;
    };
    // [radius, height offset, radius where the ground height is taken (0: absolute), wobble]
    const pit = ring(
      [[33.2, -0.25, 33.2, 0.2], [31.4, 0.35, 31.4, 0.5], [29.6, 0.75, 29.8, 0.7], [28.0, 0.35, 28.6, 0.8], [27.2, -1.4, 28, 0.9], [26.6, -5, 28, 1.1], [26, -11, 28, 1.2], [25.4, -26, 28, 1.2], [24.6, -60, 28, 0.8]],
      1,
    );
    const rim = ring([[23.4, 0.1, 23.4, 0.1], [25.4, 0.3, 25.4, 0.3], [27.2, 0.32, 27, 0.4], [28.3, -0.3, 27.4, 0.7], [28.4, -1.2, 27.4, 0.9], [27.4, -2.5, 27.4, 1.1], [25.6, -3.4, 27.4, 1.0], [24.2, -4.4, 27.4, 0.8]], 1);
    const mat = (grass) =>
      shader({
        side: THREE.DoubleSide,
        uniforms: {},
        vertex: `varying vec3 vN, vW, vO; varying vec2 vU; void main(){ vO = position; vU = uv; vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; vN = normalize(mat3(modelMatrix) * normal); gl_Position = projectionMatrix * viewMatrix * w; }`,
        fragment: `varying vec3 vN, vW, vO; varying vec2 vU;
          void main(){
            vec3 n = normalize(vN); vec3 v = normalize(cameraPosition - vW); if (dot(n, v) < 0.0) n = -n;
            float a = atan(vO.z, vO.x), nz = texture2D(uNoise, vec2(a * 2.6, vO.y * 0.045)).r, nf = texture2D(uNoise, vec2(a * 11.0, vO.y * 0.21)).a;
            float y = vO.y + (nz - 0.5) * 3.2;
            // Layers: turf, topsoil, clay, stones, blue clay
            float band = fract(y * 0.19); float id = floor(y * 0.19);
            vec3 soil = mix(vec3(0.20, 0.115, 0.062), vec3(0.42, 0.255, 0.135), 0.5 + 0.5 * sin(id * 2.4)); soil = mix(soil, vec3(0.36, 0.33, 0.30), step(0.72, fract(id * 0.37)));
            soil *= 0.72 + 0.55 * nf; soil *= 0.82 + 0.18 * smoothstep(0.0, 0.12, band);
            float st = smoothstep(0.62, 0.7, texture2D(uNoise, vec2(a * 7.0, vO.y * 0.13) + 0.3).g); soil = mix(soil, vec3(0.45, 0.43, 0.40) * (0.7 + 0.5 * nf), st * 0.7);
            float top = ${grass ? "smoothstep(0.52, 0.30, vU.y + (nf - 0.5) * 0.25)" : "smoothstep(0.42, 0.26, vU.y + (nf - 0.5) * 0.2)"};
            vec3 turf = vec3(0.16, 0.30, 0.06) * (0.7 + 0.7 * nf);
            vec3 c = mix(soil, turf, top);
            float ao = ${grass ? "mix(1.0, 0.55, smoothstep(0.5, 1.0, vU.y))" : "mix(1.0, 0.12, smoothstep(0.35, 1.0, vU.y))"};
            vec3 o = storyLight(c, n, v, vW, ao, sunShadow(vW, n) * ${grass ? "1.0" : "mix(1.0, 0.25, smoothstep(0.4, 0.8, vU.y))"}, 0.12, vec3(0.0), 0.0);
            gl_FragColor = vec4(applyFog(o, vW), 0.0);
          }`,
      });
    const mesh = (geo, grass) => {
      const m = new THREE.Mesh(geo, mat(grass));
      m.renderOrder = 9;
      m.frustumCulled = false;
      m.matrixAutoUpdate = false;
      return m;
    };
    return { pit: mesh(pit, false), rim: mesh(rim, true) };
  }
}
export { smooth };
