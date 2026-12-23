// The way there, in muffin crumbs: a glowing trail that is always laid out in front of you.
import * as THREE from "three";
import { G, GLSL_COMMON } from "../render/globals.js";
import { FX_BLEND } from "../render/fx.js";
import { Field } from "./field.js";

const MAX = 26;

export class Crumbs {
  constructor(game) {
    this.game = game;
    const quad = new THREE.PlaneGeometry(1, 1),
      g = new THREE.InstancedBufferGeometry();
    g.index = quad.index;
    g.setAttribute("position", quad.attributes.position);
    this.a = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 4), 4).setUsage(THREE.DynamicDrawUsage);
    g.setAttribute("aA", this.a);
    g.instanceCount = 0;
    this.geo = g;
    this.mesh = new THREE.Mesh(
      g,
      new THREE.ShaderMaterial({
        uniforms: G,
        vertexShader:
          GLSL_COMMON +
          /* glsl */ `
          attribute vec4 aA; varying vec2 vQ; varying float vA; varying float vS;
          void main(){
            vec3 rt = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]), up = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
            float i = aA.w, ph = uTime * 3.2 - i * 0.55; float pulse = pow(0.5 + 0.5 * cos(ph), 6.0);
            float age = smoothstep(0.0, 1.0, fract(aA.w) * 1.0); vS = pulse;
            float s = (0.32 + 0.2 * pulse); vec3 p = aA.xyz + vec3(0.0, 0.16 + 0.05 * sin(uTime * 2.0 + i) + 0.12 * pulse, 0.0);
            p += (rt * position.x + up * position.y) * s * 2.0; vQ = position.xy * 2.0; vA = smoothstep(2.4, 4.6, distance(aA.xyz, cameraPosition));
            gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
          }`,
        fragmentShader:
          GLSL_COMMON +
          /* glsl */ `
          varying vec2 vQ; varying float vA; varying float vS; uniform float uOn;
          void main(){
            float d = length(vQ); float an = atan(vQ.y, vQ.x);
            float body = smoothstep(0.30, 0.24, d + 0.03 * sin(an * 5.0 + 1.0) + 0.02 * sin(an * 3.0));
            float glow = exp(-d * d * 7.0) * (0.55 + 0.9 * vS) * smoothstep(1.0, 0.6, d);
            vec3 crumb = mix(vec3(0.62, 0.30, 0.10), vec3(1.0, 0.72, 0.30), clamp(0.5 + vQ.y * 2.0, 0.0, 1.0));
            vec3 c = crumb * 1.5 * body + vec3(1.0, 0.72, 0.28) * glow * (1.0 - body) * 1.4;
            float o = uOn * vA, a = max(body, glow * 0.65) * o; if (a < 0.004) discard; gl_FragColor = vec4(c * o, a);
          }`,
        ...FX_BLEND,
      }),
    );
    this.mesh.material.uniforms = { ...G, uOn: { value: 0 } };
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 68;
    game.root.add(this.mesh);
    this.goal = null;
    this.field = null;
    this.t = 0;
    this.on = 0;
    this.list = [];
  }
  /** Where to: { x, z } on the island, or null. */
  set(goal) {
    const same = this.goal && goal && Math.hypot(this.goal.x - goal.x, this.goal.z - goal.z) < 2.5;
    this.goal = goal;
    if (!goal) this.field = null;
    else if (!same) this.field = this.fieldFor(goal);
    this.t = 0;
  }
  fieldFor(goal) {
    const cache = (this.cache ||= new Map()),
      key = `${Math.round(goal.x / 2)},${Math.round(goal.z / 2)}`;
    let f = cache.get(key);
    if (!f) {
      f = new Field(this.game.nav, goal.x, goal.z);
      cache.set(key, f);
      if (cache.size > 8) cache.delete(cache.keys().next().value);
    }
    return f;
  }
  /** Direction from a point towards the goal, or null while thinking. */
  heading(p, ahead = 5) {
    if (!this.field?.ready) return null;
    const w = this.field.walk(p.x, p.z, ahead, 1);
    const e = w.at(-1);
    return e ? { x: e[0] - p.x, z: e[1] - p.z, left: this.field.distance(p.x, p.z) } : null;
  }
  update(dt) {
    const g = this.game,
      u = this.mesh.material.uniforms.uOn;
    const want = this.goal && g.space.id === "island" && !g.cutscene && !g.player.ride && !this.hidden ? 1 : 0;
    this.on += Math.sign(want - this.on) * Math.min(Math.abs(want - this.on), dt * 1.5);
    u.value = this.on;
    this.mesh.visible = this.on > 0.01;
    if (this.field && !this.field.ready) {
      this.field.work(g.fast ? 1e9 : 2600);
      return;
    }
    if (!want || !this.field) return;
    this.t -= dt;
    if (this.t > 0) return;
    this.t = 0.35;
    const p = g.player.pos,
      left = this.field.distance(p.x, p.z);
    this.left = left;
    if (left < 5 || !Number.isFinite(left)) {
      this.geo.instanceCount = 0;
      return;
    }
    const w = this.field.walk(p.x, p.z, 46, 0.5);
    // Crumbs keep fixed places along the way so that they do not slide while you walk.
    let n = 0,
      acc = -3.2,
      off = left % 1.9;
    let next = off;
    for (let i = 1; i < w.length && n < MAX; i++) {
      acc += Math.hypot(w[i][0] - w[i - 1][0], w[i][1] - w[i - 1][1]);
      while (acc > next && n < MAX) {
        const [x, z] = w[i];
        const y = Math.max(g.world.ground.heightAt(x, z), g.world.ground.waterAt(x, z), g.space.solids.top(x, z, g.world.ground.heightAt(x, z) + 1));
        this.a.array.set([x, y, z, n], n * 4);
        n++;
        next += 1.9;
      }
    }
    this.geo.instanceCount = n;
    this.a.needsUpdate = true;
  }
}
