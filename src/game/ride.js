// Flying on Skyggehorn. He finds the way more or less by himself; the child leans, flaps and
// screams with joy. It is not possible to crash.
import * as THREE from "three";
import { G, GLSL_COMMON } from "../render/globals.js";
import { FX_BLEND, TILE } from "../render/fx.js";
import { clamp, damp, dampAngle, lerp, smooth, wrapAngle, TAU } from "../core/math.js";

const V = THREE.Vector3,
  tmp = new V(),
  tmp2 = new V(),
  m4 = new THREE.Matrix4(),
  UP = new V(0, 1, 0);

/** His neck is a slide: joint, height and how far ahead, when he stands at rest. */
const SEATS = [["head", 5.38, 2.72], ["head", 5.44, 2.2], ["neck2", 4.58, 1.42], ["neck", 4.1, 0.96], ["saddle", 4.02, 0.44]],
  slide = new THREE.CatmullRomCurve3(SEATS.map(() => new V()), false, "centripetal");
export class Ride {
  constructor(game, body, { speed = 13.5, yaw = body.actor.yaw } = {}) {
    this.game = game;
    this.body = body;
    this.pos = body.pos.clone();
    this.yaw = yaw;
    this.pitch = 0;
    this.v = 5;
    this.cruise = speed;
    this.vy = 0;
    this.bank = 0;
    this.flapT = 0;
    this.boost = 0;
    this.t = 0;
    this.goal = null; // { x, y, z } he is glad to help you reach
    this.help = 1;
    this.ceiling = 105;
    this.lookYaw = 0;
    this.lookPitch = 0;
    this.trail = [];
  }
  /** On his forehead, and he is still on the ground. u: 0 = in front of his ears … 1 = in the saddle; turn: PI = back to front; up: a hop. */
  board() {
    this.take();
    this.climb = { u: 0, turn: Math.PI, up: 0 };
    return this;
  }
  take() {
    const g = this.game,
      p = g.player,
      b = this.body;
    b.held = true;
    b.brain = null;
    b.stop();
    b.always = true;
    p.setBush(false);
    p.ride = this;
    p.rail = null;
    p.vel.set(0, 0, 0);
    p.grounded = true;
    p.swimming = false;
    p.gliding = false;
    g.hero.gesture("ride", { hold: true });
  }
  begin() {
    const g = this.game,
      b = this.body;
    this.take();
    this.climb = null;
    b.actor.fly = 1;
    b.actor.curl = 0;
    b.actor.tremble = 0;
    this.wind = g.audio.sfx("glide_loop", { loop: true, gain: 0.5 });
    this.ribbons ||= [-1, 1].map((s) => ({ s, r: g.fx.ribbon({ points: 80, width: 0.55, life: 1.2, eye: () => g.engine.camera.position }) }));
    this.ribbonsOn = true;
    g.engine.farDirty = true;
    return this;
  }
  end() {
    const g = this.game,
      p = g.player;
    if (p.ride === this) p.ride = null;
    this.wind?.stop(0.4);
    this.wind = null;
    for (const q of this.ribbons ?? []) q.r.remove?.();
    this.ribbons = null;
    g.hero.release("ride");
    g.hero.stopGestures();
    this.body.always = false;
    p.noControl = 0;
  }
  flap(power = 1) {
    if (this.flapT > 0.16) return;
    this.flapT = 0.42;
    this.vy = Math.max(this.vy, 0) + 5.4 * power;
    this.boost = Math.min(1, this.boost + 0.28);
    const a = this.body.actor;
    a.flapNow ? a.flapNow() : (a.flap = 1);
    this.game.audio.sfx(["wing_1", "wing_2", "wing_3", "wing_4"], { pos: this.pos, gain: 0.8, vary: 0.08 });
    this.game.hook("flap");
  }
  step(dt, input) {
    const g = this.game,
      p = g.player,
      b = this.body,
      a = b.actor,
      q = this.pos;
    this.t += dt;
    if (this.climb) {
      this.yaw = p.yaw = a.yaw;
      p.pos.copy(q);
      return;
    }
    if (this.auto) {
      // A story holds the reins: this.auto(ride, dt) sets pos, yaw, pitch, bank
      this.auto(this, dt);
    } else {
      const m = p.locked ? { x: 0, y: 0 } : input.move;
      if (!p.locked && input.pressed.has("jump")) this.flap();
      let turn = -m.x * 1.35,
        climb = m.y * 0.75;
      // He steers towards the next ring, most when the child does nothing
      if (this.goal) {
        const dx = this.goal.x - q.x,
          dz = this.goal.z - q.z,
          d = Math.hypot(dx, dz),
          dy = this.goal.y - q.y;
        const e = wrapAngle(Math.atan2(dx, dz) - this.yaw),
          quiet = 1 - 0.75 * Math.min(1, Math.abs(m.x) * 1.3),
          quietY = 1 - 0.7 * Math.min(1, Math.abs(m.y) * 1.3);
        turn += clamp(e * 2.1, -1.55, 1.55) * this.help * quiet;
        climb += clamp((dy / Math.max(6, d)) * 1.9, -0.9, 0.9) * this.help * quietY;
      }
      // The sea is wide: he turns round by himself
      const far = Math.hypot(q.x, q.z);
      if (far > (this.border ?? 262)) turn += clamp(wrapAngle(Math.atan2(-q.x, -q.z) - this.yaw) * 1.6, -1.8, 1.8) * smooth(this.border ?? 262, (this.border ?? 262) + 40, far);
      this.turn = damp(this.turn ?? 0, clamp(turn, -1.9, 1.9), 3.6, dt);
      this.yaw += this.turn * dt;
      this.boost = damp(this.boost, 0, 0.55, dt);
      const v = this.cruise * (1 + 0.55 * this.boost) - this.pitch * 5;
      this.v = damp(this.v, v, 1.3, dt);
      this.vy = damp(this.vy, climb * this.v * 0.72, 1.7, dt);
      const ground = Math.max(g.world.ground.heightAt(q.x, q.z), g.world.ground.waterAt(q.x, q.z), g.world.ground.heightAt(q.x + Math.sin(this.yaw) * 14, q.z + Math.cos(this.yaw) * 14)) + (this.clear ?? 3.4);
      if (q.y < ground + 3) this.vy += (ground + 3 - q.y) * 9 * dt;
      if (q.y < ground) q.y = damp(q.y, ground, 7, dt);
      if (q.y > this.ceiling) this.vy -= (q.y - this.ceiling) * 4 * dt;
      this.avoid?.(q, dt, this);
      q.x += Math.sin(this.yaw) * this.v * dt;
      q.z += Math.cos(this.yaw) * this.v * dt;
      q.y += this.vy * dt;
      this.pitch = damp(this.pitch, clamp(this.vy / 14, -0.6, 0.7), 4, dt);
      this.bank = damp(this.bank, clamp(this.turn * 0.42, -0.75, 0.75), 3.6, dt);
    }
    this.flapT = Math.max(0, this.flapT - dt);
    if (this.flapT <= 0 && a.flap) a.flap = 0;
    // Low over the water he draws a line in it
    const w = g.world.ground.waterAt(q.x, q.z);
    if (g.world.ground.heightAt(q.x, q.z) < w && q.y - w < 6 && Math.random() < dt * 22) g.fx.ring({ x: q.x + (Math.random() - 0.5) * 2, y: w, z: q.z + (Math.random() - 0.5) * 2 }, "#f2fbff", 1.4, 0.03, 1);
    b.actor.pos.copy(q);
    a.yaw = this.yaw;
    a.yawGoal = null;
    a.pitch = this.pitch;
    a.bank = this.bank;
    a.grounded = false;
    p.pos.copy(q);
    p.vel.set(Math.sin(this.yaw) * this.v, this.vy, Math.cos(this.yaw) * this.v);
    p.yaw = this.yaw;
  }
  /** Where somebody sits on him, however he holds his head just now: 0 = on his forehead, 1 = in the saddle. */
  back(u, to) {
    const j = this.body.actor.j;
    if (!j.saddle) return to.copy(this.pos).add(tmp2.set(0, 1.1, 0));
    SEATS.forEach(([joint, y, z], i) => {
      j[joint].updateWorldMatrix(true, false);
      slide.points[i].set(0, y, z).sub(j[joint].userData.bind).applyMatrix4(j[joint].matrixWorld);
    });
    slide.getPoint(u, to);
    to.y -= 0.44;
    return to;
  }
  /** After Skyggehorn has been posed: put the hero in the saddle. Called by game.present. */
  seat(dt) {
    const g = this.game,
      a = this.body.actor,
      h = g.hero,
      c = this.climb;
    this.back(c ? c.u : 1, h.pos);
    h.pos.y += c ? c.up : 0;
    h.yaw = this.yaw + (c ? c.turn : 0);
    h.tilt.x = c ? -0.4 * Math.sin(Math.PI * c.u) : -this.pitch * 0.8; // down a slide one leans back
    h.tilt.z = -this.bank * 0.7;
    void dt;
    if (this.ribbons && this.ribbonsOn) {
      const c = Math.cos(this.yaw),
        n = Math.sin(this.yaw);
      for (const { s: k, r } of this.ribbons) {
        const wing = a.j[k < 0 ? "wingTipL" : "wingTipR"];
        if (wing) tmp.setFromMatrixPosition(wing.matrixWorld);
        else tmp.set(this.pos.x + c * k * 2.6, this.pos.y + 0.9 - k * this.bank * 2, this.pos.z - n * k * 2.6);
        r.push(tmp.x, tmp.y, tmp.z, clamp((this.v - 8) / 8, 0, 1));
      }
    }
  }
  camera(rig, dt) {
    const g = this.game,
      l = g.input.look,
      q = this.pos,
      port = rig.portrait;
    this.lookYaw = clamp(this.lookYaw + l.x, -2.4, 2.4);
    this.lookPitch = clamp(this.lookPitch - l.y, -0.5, 0.9);
    if (Math.abs(l.x) + Math.abs(l.y) < 1e-4) {
      this.lookYaw = damp(this.lookYaw, 0, 1.2, dt);
      this.lookPitch = damp(this.lookPitch, 0, 1.2, dt);
    }
    this.camYaw = this.camYaw === undefined || dt === 0 ? this.yaw : dampAngle(this.camYaw, this.yaw, 3.1, dt);
    const D = (port ? 10.5 : 8.4) + this.boost * 1.2,
      w = this.camYaw + Math.PI + this.lookYaw,
      up = 0.3 - this.pitch * 0.35 + this.lookPitch;
    tmp.set(q.x, q.y + 1.5, q.z);
    rig.pos.set(tmp.x + Math.sin(w) * Math.cos(up) * D, tmp.y + Math.sin(up) * D, tmp.z + Math.cos(w) * Math.cos(up) * D);
    const floor = Math.max(g.world.ground.heightAt(rig.pos.x, rig.pos.z), g.world.ground.waterAt(rig.pos.x, rig.pos.z)) + 0.8;
    if (rig.pos.y < floor) rig.pos.y = floor;
    tmp2.set(q.x + Math.sin(this.yaw) * 5, q.y + 1.2 + this.pitch * 3, q.z + Math.cos(this.yaw) * 5);
    if (Math.abs(this.lookYaw) > 0.05) tmp2.lerp(tmp, Math.min(1, Math.abs(this.lookYaw)));
    m4.lookAt(rig.pos, tmp2, UP);
    rig.quat.setFromRotationMatrix(m4);
    rig.quat.multiply((this._q ||= new THREE.Quaternion()).setFromAxisAngle((this._z ||= new V(0, 0, 1)), this.bank * 0.28));
    rig.fov = 52 + this.boost * 9 + clamp((this.v - 12) * 0.5, -2, 6);
    rig.yaw = wrapAngle(this.camYaw + Math.PI);
    rig.target.copy(tmp);
    rig.focusPoint = rig.target;
  }
}

/** A row of rainbow rings in the air. */
let ringMat = null,
  ringGeo = null;
export class Rings {
  constructor(game, points, { r = 4.2, onPass = null, show = 4 } = {}) {
    this.game = game;
    this.r = r;
    this.onPass = onPass;
    this.show = show;
    this.i = 0;
    this.got = 0;
    ringGeo ??= new THREE.TorusGeometry(1, 0.05, 10, 56);
    ringMat ??= () =>
      new THREE.ShaderMaterial({
        uniforms: { ...G, uK: { value: 0 }, uHot: { value: 0 } },
        vertexShader: GLSL_COMMON + `varying vec3 vO, vW, vN; void main(){ vO = position; vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; vN = normalize(mat3(modelMatrix) * normal); gl_Position = projectionMatrix * viewMatrix * w; }`,
        fragmentShader: GLSL_COMMON + `varying vec3 vO, vW, vN; uniform float uK, uHot; void main(){ float a = atan(vO.y, vO.x) / 6.2831; vec3 c = 0.55 + 0.5 * cos(6.2831 * (a * 2.0 - uTime * 0.35 + vec3(0.0, 0.33, 0.67)));
          float f = pow(1.0 - abs(dot(normalize(vN), normalize(cameraPosition - vW))), 2.0); c = mix(c, vec3(1.0, 0.93, 0.7), 0.25 + 0.5 * uHot); float s = step(0.5, fract(a * 24.0 - uTime * 1.2)) * 0.25; gl_FragColor = vec4(c * (1.1 + f * 1.4 + s + uHot) * uK, 0.85 * uK); }`,
        ...FX_BLEND,
      });
    const P = points.map((q) => new V(...(Array.isArray(q) ? q : [q.x, q.y, q.z])));
    this.list = P.map((q, i) => {
      const m = new THREE.Mesh(ringGeo, ringMat());
      m.renderOrder = 66;
      m.frustumCulled = false;
      m.position.copy(q);
      const a = P[Math.max(0, i - 1)],
        b = P[Math.min(P.length - 1, i + 1)];
      m.lookAt(tmp.copy(q).add(b).sub(a));
      m.visible = false;
      game.world.scene.add(m);
      return { m, q, k: 0, hit: 0 };
    });
    game.props.add(this);
  }
  get next() {
    return this.list[this.i]?.q ?? null;
  }
  get done() {
    return this.i >= this.list.length;
  }
  update(dt) {
    const g = this.game,
      p = g.player.ride?.pos ?? g.player.pos;
    this.list.forEach((o, i) => {
      const on = i >= this.i && i < this.i + this.show ? 1 : 0;
      o.k = damp(o.k, on, 4, dt);
      o.m.visible = o.k > 0.02;
      const near = i === this.i ? 1 + 0.06 * Math.sin(g.time * 6) : 1;
      o.m.scale.setScalar(this.r * (0.6 + 0.4 * o.k) * near + o.hit * 5);
      o.hit = o.hit > 0 ? o.hit + dt * 2.2 : 0;
      o.m.material.uniforms.uK.value = o.k * (i === this.i ? 1 : 0.55) * (1 - smooth(0, 1, o.hit));
      o.m.material.uniforms.uHot.value = i === this.i ? 0.5 + 0.5 * Math.sin(g.time * 6) : 0;
    });
    if (this.done) return;
    const o = this.list[this.i],
      d = p.distanceTo(o.q);
    const pass = d < this.r * 1.12;
    // Missed it? Never mind, on to the next one.
    this.best = Math.min(this.best ?? 1e9, d);
    if (pass || (this.best < 16 && d > this.best + 9)) {
      if (pass) {
        o.hit = 0.01;
        this.got++;
        const c = g.fx;
        for (let i = 0; i < 44; i++) {
          const a = (i / 44) * TAU,
            col = c.next();
          tmp.set(Math.cos(a) * this.r, Math.sin(a) * this.r, 0).applyQuaternion(o.m.quaternion);
          c.add({ x: o.q.x + tmp.x, y: o.q.y + tmp.y, z: o.q.z + tmp.z, vx: tmp.x * 0.9, vy: tmp.y * 0.9, vz: tmp.z * 0.9, drag: 1, life: 1.1, size: 0.5, tile: TILE.star, add: 1, r: col.r, gg: col.g, b: col.b, spin: 4 });
        }
        g.audio.sfx(`stardust_${1 + (this.i % 8)}`, { gain: 1 });
        g.audio.sfx("brush_swing_2", { gain: 0.4 });
        if (g.player.ride) g.player.ride.boost = Math.min(1, g.player.ride.boost + 0.5);
      }
      this.best = 1e9;
      this.i++;
      this.onPass?.(this.i, pass);
    }
  }
  remove() {
    this.game.props.delete(this);
    for (const o of this.list) {
      o.m.removeFromParent();
      o.m.material.dispose();
    }
  }
}
export { lerp };
