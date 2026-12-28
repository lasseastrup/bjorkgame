// Anybody who is not the hero: walks, hops, floats, follows and keeps their feet on the ground.
import * as THREE from "three";
import { clamp, damp, dampAngle, wrapAngle, smooth } from "../core/math.js";
import { G } from "../render/globals.js";

const dir = { x: 0, z: 0 };

export class Body {
  constructor(game, actor, o = {}) {
    this.game = game;
    this.actor = actor;
    this.pos = actor.pos;
    this.space = o.space ?? game.space?.id ?? "island";
    this.vel = new THREE.Vector3();
    this.r = o.radius ?? actor.radius ?? 0.3;
    this.solid = o.solid ?? true; // is stopped by walls and stones
    this.hover = o.hover ?? 0; // > 0 floats this high above the ground
    this.speed = o.speed ?? 2.4;
    this.rate = o.rate ?? 8;
    this.turn = o.turn ?? 9;
    this.reach = o.reach ?? 75; // further away than this it sleeps
    this.always = !!o.always;
    this.timeless = !!o.timeless; // goes on when time stands still (see flow.js)
    this.target = null;
    this.grounded = true;
    this.air = 0;
    this.active = true;
    this.brain = o.brain ?? null; // fn(body, dt)
    this.wade = o.wade ?? 0.35;
    this.swims = o.swims ?? false;
    this.on = true;
    game.bodies.add(this);
    actor.add(game.root);
  }
  get yaw() {
    return this.actor.yaw;
  }
  get shown() {
    return this.actor.shown;
  }
  get spaceObj() {
    return this.game.spaces[this.space];
  }
  place(x, z, yaw = this.actor.yaw, y = null, space = this.space) {
    this.space = space;
    const s = this.spaceObj;
    this.actor.place(x, y ?? (s ? s.floor(x, z, 999) : 0) + this.hover, z, yaw);
    this.vel.set(0, 0, 0);
    this.target = null;
    this.grounded = true;
    return this;
  }
  at(p, yaw = p.yaw) {
    return this.place(p.x, p.z, yaw, p.y);
  }
  /** Walk to a point. Yield the result in a story to wait for the arrival. */
  go(x, z, { speed = this.speed, near = 0.25, face = null, timeout = 25, path = false, snap = true } = {}) {
    const t = (this.target = { x, z, speed, near, face, done: false, t: 0, timeout, snap });
    if (path) t.path = this.game.nav?.path(this.pos.x, this.pos.z, x, z);
    t.i = 1;
    return () => t.done;
  }
  goTo(p, o) {
    return this.go(p.x, p.z, { face: p.yaw ?? null, ...o });
  }
  stop() {
    if (this.target) this.target.done = true;
    this.target = null;
    this.vel.x = this.vel.z = 0;
    return this;
  }
  hop(v = 4.5) {
    if (!this.grounded) return this;
    this.vel.y = v;
    this.grounded = false;
    this.air = 0;
    this.actor.hopStretch?.(0.8);
    return this;
  }
  dist(p) {
    return Math.hypot(this.pos.x - p.x, this.pos.z - p.z);
  }
  step(dt) {
    if (!this.on) return;
    this.brain?.(this, dt);
    if (this.held) return; // carried by someone
    const p = this.pos,
      v = this.vel,
      t = this.target;
    let wx = 0,
      wz = 0;
    if (t && !t.done) {
      t.t += dt;
      let gx = t.x,
        gz = t.z,
        last = true;
      if (t.path && t.i < t.path.length) {
        while (t.i < t.path.length - 1 && Math.hypot(t.path[t.i][0] - p.x, t.path[t.i][1] - p.z) < 1) t.i++;
        gx = t.path[t.i][0];
        gz = t.path[t.i][1];
        last = t.i === t.path.length - 1;
      }
      const dx = gx - p.x,
        dz = gz - p.z,
        d = Math.hypot(dx, dz);
      if ((last && d < t.near) || t.t > t.timeout) {
        if (t.t > t.timeout && t.snap && d > 1.2) this.place(t.x, t.z);
        if (t.face !== null) this.actor.face(t.face);
        t.done = true;
        if (this.target === t) this.target = null;
      } else {
        const s = Math.min(t.speed, last ? 0.35 + d * 3.2 : t.speed);
        wx = (dx / d) * s;
        wz = (dz / d) * s;
        this.actor.yawGoal = null;
        this.actor.yaw = dampAngle(this.actor.yaw, Math.atan2(dx, dz), this.turn, dt);
      }
    }
    const k = 1 - Math.exp(-this.rate * (this.grounded || this.hover ? 1 : 0.35) * dt);
    v.x += (wx - v.x) * k;
    v.z += (wz - v.z) * k;
    const s = this.spaceObj;
    if (!s) return;
    p.x += v.x * dt;
    p.z += v.z * dt;
    if (this.solid && (v.x || v.z)) s.solids.push(p, this.r, 0.8);
    let floor = s.floor(p.x, p.z, p.y);
    const w = s.water(p.x, p.z);
    if (this.swims && w - floor > 0.12) floor = w - (this.draft ?? 0.06);
    else if (this.hover) floor = Math.max(floor, w);
    if (this.hover) {
      p.y = damp(p.y, floor + this.hover, 4, dt);
      return;
    }
    if (this.grounded && v.y <= 0) {
      if (p.y - floor > 0.6) {
        this.grounded = false;
        this.air = 0;
      } else p.y = damp(p.y, floor, 22, dt);
    }
    if (!this.grounded || v.y > 0) {
      this.air += dt;
      v.y -= 20 * dt;
      p.y += v.y * dt;
      if (p.y <= floor && v.y <= 0) {
        p.y = floor;
        this.actor.land?.(clamp(-v.y / 9, 0.2, 1.2));
        v.y = 0;
        this.grounded = true;
        this.onLand?.();
      }
    }
  }
  present(dt, cam) {
    const a = this.actor;
    a.grounded = this.grounded || !!this.hover;
    const d = cam.position.distanceTo(this.pos);
    a.puppet.detail?.(d, (G.uResolution.value.y * cam.projectionMatrix.elements[5]) / (2 * Math.max(d, 0.1)), this.game.engine.q.lod);
    a.update(dt);
  }
  remove() {
    this.on = false;
    this.game.bodies.delete(this);
    this.actor.remove();
  }
}

/** Little life for animals: stroll about, stop, look, sometimes hop. */
export function wander(home, radius, { pause = [1.5, 5], speed = null, hop = 0, flee = 0, fleeSpeed = 4 } = {}) {
  let wait = Math.random() * 3;
  return (b, dt) => {
    const pl = b.game.player;
    if (flee > 0 && pl && b.game.space.id === b.space) {
      const d = b.dist(pl.pos);
      if (d < flee && pl.speed > 1.2 && !pl.bush && !pl.unseen) {
        const a = Math.atan2(b.pos.x - pl.pos.x, b.pos.z - pl.pos.z) + (Math.random() - 0.5) * 0.6;
        b.go(b.pos.x + Math.sin(a) * 3, b.pos.z + Math.cos(a) * 3, { speed: fleeSpeed, timeout: 1.4, snap: false });
        wait = 1 + Math.random();
        return;
      }
    }
    if (b.target) return;
    wait -= dt;
    if (wait > 0) return;
    wait = pause[0] + Math.random() * (pause[1] - pause[0]);
    if (hop && Math.random() < hop) {
      b.hop(3 + Math.random());
      return;
    }
    const a = Math.random() * Math.PI * 2,
      r = Math.sqrt(Math.random()) * radius,
      x = home.x + Math.cos(a) * r,
      z = home.z + Math.sin(a) * r;
    const s = b.spaceObj;
    if (s && !b.swims && s.water(x, z) - s.floor(x, z, 999) > 0.1) return;
    b.go(x, z, { speed: speed ?? b.speed, timeout: 6, snap: false });
  };
}
export { dir, smooth, wrapAngle };
