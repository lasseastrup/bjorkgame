// The child in the raincoat: running, jumping, swimming, gliding, hiding and painting.
// The rules are generous. Nothing hurts, nothing traps, every button does something nice.
import * as THREE from "three";
import { clamp, damp, dampAngle, lerp, smooth, wrapAngle } from "../core/math.js";
import { STEP } from "./space.js";

export const R = 0.28; // radius of the body
const WALK = 1.6,
  RUN = 5.5,
  SUPER = 10.8,
  JUMP = 7.7,
  JUMP2 = 8.6;

const tall = new THREE.Vector3();
export class Player {
  constructor(game, actor) {
    this.game = game;
    this.actor = actor;
    this.pos = actor.pos;
    this.vel = new THREE.Vector3();
    this.yaw = 0;
    this.want = new THREE.Vector2(); // wished direction on the ground, length 0..1
    this.grounded = true;
    this.coyote = 0;
    this.buffer = 0;
    this.airTime = 0;
    this.jumps = 0;
    this.superT = 0;
    this.superNow = 0;
    this.gliding = false;
    this.glideT = 0;
    this.swimming = false;
    this.bush = false;
    this.bushT = 0;
    this.drawn = 0; // caught by a drone: the hero is a drawing for a while
    this.drawnNow = 0;
    this.locked = 0; // cutscenes hold the hero still
    this.auto = null; // { x, z, speed, near, done } cutscenes and helpers can walk the hero
    this.rail = null;
    this.ride = null;
    this.weight = 1; // less than one: as slowly as one falls in dreams
    this.aloft = false; // somebody else moves the hero: hanging from a vacuum cleaner, or ("still") on an office chair
    this.swingT = 0;
    this.stepPhase = 0;
    this.stillT = 0;
    this.drift = { x: 0, z: 0 };
    this.lastSafe = new THREE.Vector3();
    this.powers = { super: false, prut: false, glide: false, snow: false, fly: false };
    this.floorY = 0;
    this.circle = 0;
    this.push = new THREE.Vector3();
    this.noControl = 0;
    this.speedScale = 1;
    this.size = 1; // four when Bette has been here: see game/powers.js
  }
  get space() {
    return this.game.space;
  }
  get free() {
    return !this.locked && !this.rail && !this.ride && !this.aloft && this.noControl <= 0;
  }
  get speed() {
    return Math.hypot(this.vel.x, this.vel.z);
  }
  place(x, z, yaw = this.yaw, y = null) {
    const f = this.space.floor(x, z, y ?? 999);
    this.pos.set(x, y ?? f, z);
    this.vel.set(0, 0, 0);
    this.yaw = yaw;
    this.actor.place(x, this.pos.y, z, yaw);
    this.lastSafe.copy(this.pos);
    this.grounded = true;
    this.rail = null;
    this.superT = 0;
    this.superNow = 0;
    return this;
  }
  lock() {
    this.locked++;
    return () => this.unlock();
  }
  unlock() {
    this.locked = Math.max(0, this.locked - 1);
  }
  /** Let the hero walk by itself; resolves in `auto.done`. */
  walkTo(x, z, { speed = 2.6, near = 0.25, face = null } = {}) {
    this.auto = { x, z, speed, near, face, done: false, t: 0 };
    return this.auto;
  }
  bounce(v, { sound = "bounce_1", keepJump = true } = {}) {
    this.vel.y = v;
    this.grounded = false;
    this.airTime = 0.2;
    this.coyote = 0;
    if (keepJump) this.jumps = 1;
    this.gliding = false;
    this.actor.hopStretch(1.2);
    this.game.audio.sfx(sound, { pos: this.pos });
    this.game.fx.ring(this.pos, "#ffffff", 0.7);
  }
  setBush(on) {
    if (this.bush === on || (on && (this.swimming || this.ride || this.drawn > 0))) return;
    this.bush = on;
    this.bushT = 0;
    this.game.onBush?.(on);
  }
  /** One simulation step. */
  step(dt, input) {
    if (!(Math.abs(this.pos.x) + Math.abs(this.pos.y) + Math.abs(this.pos.z) < 1e6)) this.pos.copy(this.lastSafe), this.vel.set(0, 0, 0);
    this.noControl = Math.max(0, this.noControl - dt);
    this.drawn = Math.max(0, this.drawn - dt);
    this.drawnNow = damp(this.drawnNow, this.drawn > 0 ? 1 : 0, 6, dt);
    this.bushT += dt;
    if (this.ride) return this.ride.step(dt, input);
    if (this.rail) return this.stepRail(dt);
    if (this.aloft) {
      this.grounded = this.aloft === "still";
      this.airTime = this.stillT = this.superT = this.superNow = 0;
      this.vel.set(0, 0, 0);
      return;
    }
    const g = this.game,
      sp = this.space,
      p = this.pos,
      v = this.vel;

    // --- Wishes
    let wx = 0,
      wz = 0,
      mag = 0,
      top = null;
    if (this.auto) {
      const a = this.auto,
        dx = a.x - p.x,
        dz = a.z - p.z,
        d = Math.hypot(dx, dz);
      a.t += dt;
      if (d < a.near || a.t > 14) {
        if (a.t > 14 && d > 1.5) this.place(a.x, a.z); // never wait for ever on a blocked path
        a.done = true;
        this.auto = null;
        if (a.face !== null) this.yaw = a.face;
      } else {
        wx = dx / d;
        wz = dz / d;
        mag = 1;
        top = Math.min(a.speed, 0.8 + d * 3);
      }
    } else if (this.free) {
      const m = input.move;
      mag = Math.min(1, Math.hypot(m.x, m.y));
      if (mag > 0.01) {
        const c = g.cam.yaw,
          s = Math.sin(c),
          k = Math.cos(c);
        // Forward is away from the camera.
        wx = (-s * m.y + k * m.x) / mag;
        wz = (-k * m.y - s * m.x) / mag;
      }
    }
    this.want.set(wx * mag, wz * mag);
    const control = this.free;

    // --- Super run: comes by itself when you keep going
    const straight = mag > 0.92 && (this.grounded || this.superNow > 0.3) && !this.bush && !this.swimming && this.drawn <= 0;
    if (this.powers.super && straight && control && sp.outside && this.speedScale > 0.8) this.superT += dt;
    else this.superT = Math.max(0, this.superT - dt * (this.grounded ? 5 : 1));
    const sup = this.superT > 0.9 ? 1 : 0;
    if (sup && this.superNow < 0.05) g.onSuper?.();
    this.superNow = damp(this.superNow, sup, sup ? 2.4 : 5, dt);

    let max = top ?? lerp(WALK, RUN, smooth(0.15, 0.95, mag));
    const S = this.size;
    max = lerp(max, SUPER, this.superNow) * this.speedScale * (1 + (S - 1) * 0.28);
    if (this.bush) max = Math.min(max, 2.1);
    if (this.drawn > 0) max = Math.min(max, 3.4);
    if (this.swimming) max = Math.min(max, 3.7);
    if (this.carrying) max = Math.min(max, 3.9);
    if (sp.pace) max *= sp.pace(p.x, p.z, p.y);
    const slope = this.grounded ? sp.slope(p.x, p.z) : 0;

    // --- Horizontal motion
    const tx = wx * max * (mag > 0.01 ? 1 : 0),
      tz = wz * max * (mag > 0.01 ? 1 : 0);
    const rate = this.gliding ? 3.2 : this.swimming ? 4.5 : this.grounded ? (mag > 0.01 ? 11 : 13) : 5.5;
    const k = 1 - Math.exp(-rate * dt);
    v.x += (tx - v.x) * k;
    v.z += (tz - v.z) * k;

    // --- Jumping: forgiving in both directions
    this.buffer = control && input.pressed.has("jump") ? 0.16 : Math.max(0, this.buffer - dt);
    this.coyote = this.grounded ? 0.13 : Math.max(0, this.coyote - dt);
    const held = control && input.down.has("jump");
    if (this.buffer > 0) {
      if (this.coyote > 0 || this.swimming) {
        this.buffer = 0;
        this.coyote = 0;
        this.grounded = false;
        this.airTime = 0;
        this.jumps = 1;
        v.y = this.swimming ? 6.6 : JUMP * (this.bush ? 0.75 : Math.sqrt(S));
        if (this.swimming) g.fx.splash(p, 0.7);
        this.swimming = false;
        this.actor.hopStretch(1);
        g.audio.sfx(["jump_1", "jump_2"], { pos: p });
        g.fx.dust(p, 5, sp.surface(p.x, p.z, p.y));
        g.stats && g.stats.jumps++;
      } else if (this.powers.prut && this.jumps < 2 && !this.gliding && this.airTime > 0.08 && !this.bush) {
        this.buffer = 0;
        this.jumps = 2;
        this.airTime = 0.05;
        v.y = JUMP2 * Math.sqrt(S);
        this.actor.hopStretch(1.5);
        g.onPrutJump?.();
      }
    }
    if (!held && v.y > 3.2 && this.airTime < 0.35 && this.jumps === 1 && this.airTime > 0) v.y -= 34 * this.weight * this.weight * dt; // short hop

    // --- Gliding in a bubble: hold jump while falling
    const canGlide = this.powers.glide && !this.grounded && !this.swimming && held && v.y < 1 && this.airTime > 0.22 && this.drawn <= 0 && !this.bush;
    if (canGlide && !this.gliding) {
      this.gliding = true;
      this.glideT = 0;
      g.onGlide?.(true);
    } else if (this.gliding && (!held || this.grounded || this.swimming)) {
      this.gliding = false;
      g.onGlide?.(false);
    }

    // --- Gravity
    if (!this.grounded || v.y > 0) {
      this.airTime += dt;
      if (this.gliding) {
        this.glideT += dt;
        v.y = damp(v.y, -1.15, 5, dt);
      } else v.y -= (v.y > 0 ? 21 : 27) * this.weight * dt;
      v.y = Math.max(v.y, -24);
    }
    if (this.push.lengthSq() > 1e-4) {
      v.add(this.push.multiplyScalar(1));
      this.push.set(0, 0, 0);
    }

    // --- Move, then make peace with the world
    const drift = this.drift;
    const far = sp.current(p.x, p.z, drift);
    if (far > 0.4 && this.swimming) g.onFarOut?.(far);
    const ox = p.x,
      oz = p.z,
      feet = p.y;
    let dx = (v.x + drift.x) * dt,
      dz = (v.z + drift.z) * dt;
    if (this.grounded && slope > 1.0) {
      // Steep: climbing gets heavy, and finally you slide down.
      const e = 0.5,
        gx = (sp.floor(p.x + e, p.z, feet) - sp.floor(p.x - e, p.z, feet)) / (2 * e),
        gz = (sp.floor(p.x, p.z + e, feet) - sp.floor(p.x, p.z - e, feet)) / (2 * e),
        l = Math.hypot(gx, gz) || 1;
      const up = (dx * gx + dz * gz) / l,
        heavy = smooth(1.05, 1.75, l);
      if (up > 0) {
        dx -= (gx / l) * up * heavy;
        dz -= (gz / l) * up * heavy;
      }
      const slide = smooth(1.5, 2.2, l) * 5 * dt;
      dx -= (gx / l) * slide;
      dz -= (gz / l) * slide;
    }
    p.x += dx;
    p.z += dz;
    if (sp.outside) sp.barrier?.(p, this);
    // Whoever is big steps over the fences
    let hit;
    if (S > 1.3) {
      const q = tall.set(p.x, p.y + (S - 1) * 0.42, p.z);
      hit = sp.solids.push(q, R * Math.sqrt(S), S);
      p.x = q.x;
      p.z = q.z;
    } else hit = sp.solids.push(p, R, 1.05);
    if (hit) {
      hit.onTouch?.(this);
      if (sup && Math.hypot(p.x - ox, p.z - oz) < Math.hypot(dx, dz) * 0.4) this.superT = 0;
    }
    if (!sp.outside) {
      // Never end up behind the wallpaper
      const safe = (this.lastIn ||= { x: ox, z: oz, sp });
      if (sp.lost(p.x, p.z)) {
        if (safe.sp === sp) {
          p.x = safe.x;
          p.z = safe.z;
        }
      } else Object.assign(safe, { x: p.x, z: p.z, sp });
      if (!(p.y > -8)) p.y = 3; // and never fall out of the world
    }
    let floor = sp.floor(p.x, p.z, feet);
    const up = STEP * S;
    if (floor > feet + up + 0.02 && !this.swimming) {
      // A wall of earth: slide along it instead.
      const fx = sp.floor(p.x, oz, feet),
        fz = sp.floor(ox, p.z, feet);
      if (fx <= feet + up) p.z = oz;
      else if (fz <= feet + up) p.x = ox;
      else {
        p.x = ox;
        p.z = oz;
      }
      floor = sp.floor(p.x, p.z, feet);
    }
    this.floorY = floor;

    // --- Water
    const water = sp.water(p.x, p.z),
      depth = water - floor;
    this.depth = depth;
    const deep = 0.72 * S,
      neck = 0.36 * S;
    if (depth > deep && p.y < water - neck + 0.1 && v.y <= 0.5) {
      if (!this.swimming) {
        this.swimming = true;
        this.grounded = false;
        this.jumps = 0;
        this.setBush(false);
        if (v.y < -2) {
          g.fx.splash(p, clamp(-v.y / 9, 0.4, 1.4), water);
          g.audio.sfx("splash_big", { pos: p });
        }
        g.onSwim?.(true);
      }
      p.y = damp(p.y, water - neck, 7, dt);
      v.y = 0;
      this.airTime = 0;
    } else {
      if (this.swimming) {
        this.swimming = false;
        g.onSwim?.(false);
        if (depth <= deep) {
          this.grounded = true;
          p.y = Math.max(p.y, floor);
        }
      }
      // --- Floor
      p.y += v.y * dt;
      const was = this.grounded;
      if (p.y <= floor || (was && v.y <= 0 && p.y - floor < 0.3 + this.speed * dt * 1.6)) {
        if (!was) {
          const f = clamp(-v.y / 13, 0, 1.4);
          if (this.airTime > 0.12) {
            this.actor.land(0.4 + f * 0.75);
            g.onLand?.(f, sp.surface(p.x, p.z, p.y));
          }
          this.jumps = 0;
        }
        p.y = p.y < floor ? floor : was ? damp(p.y, floor, 26, dt) : floor;
        if (p.y < floor) p.y = floor;
        v.y = 0;
        this.grounded = true;
        this.airTime = 0;
        if (slope < 0.7 && depth < 0.2 && !hit) this.lastSafe.copy(p);
      } else if (was) {
        this.grounded = false;
        if (this.jumps === 0) this.jumps = 1; // walking off an edge still leaves the second jump
      }
    }

    // --- Heading
    const s = Math.hypot(v.x, v.z);
    if (this.faceYaw !== undefined && this.faceYaw !== null && mag < 0.01) this.yaw = dampAngle(this.yaw, this.faceYaw, 9, dt);
    else if (mag > 0.01 && s > 0.2) this.yaw = dampAngle(this.yaw, Math.atan2(wx, wz), this.superNow > 0.5 ? 5 : this.gliding ? 4 : 12, dt);
    this.stillT = s < 0.35 && this.grounded ? this.stillT + dt : 0;
    this.feet(dt, s);
  }
  feet(dt, s) {
    if (!this.grounded && !this.swimming) return;
    const a = this.actor,
      half = Math.floor((a.phase + 0.35) / Math.PI);
    if (this.swimming) {
      this.stepPhase += dt * (0.6 + s * 0.5);
      if (this.stepPhase > 1) {
        this.stepPhase = 0;
        this.game.onStroke?.(s);
      }
      return;
    }
    if (half !== this.half && s > 0.7) this.game.onStep?.(this.space.surface(this.pos.x, this.pos.z, this.pos.y), s, half % 2 ? 1 : -1);
    this.half = half;
  }
  /** Ride a curve: { curve: THREE.Curve, speed, t, onDone, lift } */
  stepRail(dt) {
    const r = this.rail,
      L = (r.length ??= r.curve.getLength());
    r.v = damp(r.v ?? 1, r.speed, 1.2, dt);
    r.t = Math.min(1, (r.t ?? 0) + (r.v * dt) / L);
    const p = r.curve.getPointAt(r.t),
      q = r.curve.getTangentAt(Math.min(0.999, r.t));
    this.vel.set((p.x - this.pos.x) / dt, (p.y - this.pos.y) / dt, (p.z - this.pos.z) / dt).clampLength(0, 20);
    this.pos.copy(p);
    this.yaw = dampAngle(this.yaw, Math.atan2(q.x, q.z), 10, dt);
    this.grounded = true;
    if (r.t >= 1) {
      this.rail = null;
      this.grounded = false;
      r.onDone?.();
    }
  }
  /** Once per rendered frame. */
  present(dt) {
    const a = this.actor;
    a.puppet.u.uDrawn.value = this.drawnNow;
    if (this.ride) return; // the ride puts the hero in the saddle
    a.grounded = this.grounded || !!this.rail;
    a.swimming = this.swimming;
    a.scaleNow = this.size;
    a.yaw = this.yaw;
    a.yawGoal = null;
    a.update(dt);
  }
}
export { wrapAngle, RUN };
