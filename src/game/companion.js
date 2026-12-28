// Muffin: always near, always curious. Follows, runs ahead when there is a way to show, hides
// when the vacuum cleaners come, and rides on the hero's head when there is no ground.
import * as THREE from "three";
import { Body } from "./body.js";
import { clamp, damp, dampAngle, wrapAngle } from "../core/math.js";
import { TILE } from "../render/fx.js";

const tmp = new THREE.Vector3();

export class Companion extends Body {
  constructor(game, actor) {
    super(game, actor, { radius: 0.22, speed: 6, rate: 7, reach: 1e9, always: false, timeless: true });
    this.lead = 0;
    this.idle = 0;
    this.up = 0; // 0 on the ground, 1 on the head
    this.size = 0.8;
    this.mode = "follow";
    this.side = 1;
    this.brain = (b, dt) => this.think(dt);
    this.sayT = 14;
    actor.scaleNow = this.size;
    actor.onStep = () => {
      if (!this.grounded) return;
      game.audio.sfx("land_soft_1", { pos: this.pos, gain: 0.1, rate: 1.7 });
      const on = game.space.outside && !this.held && game.space.surface(this.pos.x, this.pos.z, this.pos.y);
      if (on === "sand" || on === "snow") game.prints.add(this.pos.x, this.pos.z, this.actor.yaw, 1, { kind: 1, size: 0.2, strength: 0.9 });
    };
  }
  get mode() {
    return this.does;
  }
  /** follow, stay or scene. Whoever has something else to do does not sit on the hero's head any longer. */
  set mode(to) {
    this.does = to;
    if (to !== "follow") this.down();
  }
  down() {
    if (this.up > 0) (this.held = false), (this.actor.scaleNow = this.size);
    this.from = null;
    this.up = this.liftT = 0;
  }
  /** On her own feet, next to the hero. */
  beside() {
    const p = this.game.player,
      a = p.yaw + 2.3;
    const s = this.game.space,
      x = p.pos.x + Math.sin(a) * 0.9,
      z = p.pos.z + Math.cos(a) * 0.9;
    this.space = s.id;
    this.down();
    this.held = false;
    this.place(x, z, p.yaw, s.outside ? null : s.floor(x, z, p.pos.y + 0.3), s.id); // indoors there may be another floor above
  }
  /** The lens looks at her: she stays where she is until the next picture. */
  pose() {
    if (this.mode !== "follow" || this.up > 0) return;
    if (this.target?.own) this.stop();
    this.staged = { x: this.pos.x + Math.sin(this.actor.yaw) * 3, z: this.pos.z + Math.cos(this.actor.yaw) * 3, firm: this.dist(this.game.player.pos) > 2.3 };
  }
  /** Stand here and look over there for the rest of the scene, however far away the hero is. */
  stay(x, z, at) {
    this.place(x, z, Math.atan2(at.x - x, at.z - z), null, this.game.space.id);
    this.staged = { x: at.x, z: at.z, firm: true };
  }
  /** In a picture of the hero and somebody else: stand behind them, never in front of the lens. */
  aside(lens, other, now = true) {
    const g = this.game,
      h = g.player.pos;
    if (this.mode !== "follow" || !this.on) return;
    if (this.up > 0) {
      // Just climbing down from the hero's head: when the picture changes she has done so already
      const p = g.player;
      if (!now || !p.grounded || p.swimming || p.ride || p.rail) return;
      this.down();
    }
    const ax = h.x - lens.x,
      az = h.z - lens.z,
      al = Math.hypot(ax, az) || 1,
      bx = h.x - other.x,
      bz = h.z - other.z,
      bl = Math.hypot(bx, bz) || 1;
    // `along`: 1 = the lens is behind the other one, -1 = it looks over the hero's own shoulder
    const along = (ax * bx + az * bz) / (al * bl),
      side = Math.sign(az * bx - ax * bz) || 1, // the side of the picture away from the other one
      best = along > 0.75 ? [0.75, 0, 0.5] : along < -0.25 ? [0.35, 0, 0.8] : [0.7, 0.6, 0];
    // … and if there is a wall, a pond or the edge of a stage: somewhere else, only never in front of anybody
    const inFront = (q, to, r) => {
        const x = to.x - lens.x,
          z = to.z - lens.z,
          t = ((q.x - lens.x) * x + (q.z - lens.z) * z) / (x * x + z * z || 1);
        return t > 0 && t < 0.97 && Math.hypot(q.x - lens.x - x * t, q.z - lens.z - z * t) < r;
      },
      q = [best, [0, 0, 0.8], [0.8, 0, 0.3], [0.8, 0, -0.3], [0, 0, -0.8], [0.4, 0.8, 0], [0, 1.1, 0]]
        .map(([far, back, out]) => ({ x: h.x + (ax / al) * far + (bx / bl) * back + ((side * az) / al) * out, y: h.y, z: h.z + (az / al) * far + (bz / bl) * back - ((side * ax) / al) * out }))
        .find((q) => {
          g.space.solids.push(q, 0.25, 0.8);
          return Math.abs(g.space.floor(q.x, q.z, h.y + 0.8) - h.y) < 0.7 && g.space.water(q.x, q.z) < h.y + 0.1 && Math.hypot(q.x - other.x, q.z - other.z) > 0.6 && !inFront(q, other, 0.5) && !inFront(q, h, 0.3);
        });
    if (!q) return;
    if (now) this.place(q.x, q.z, Math.atan2(other.x - q.x, other.z - q.z), null, g.space.id);
    else this.go(q.x, q.z, { speed: 3, near: 0.2 });
    this.staged = other;
  }
  think(dt) {
    const g = this.game,
      p = g.player,
      a = this.actor;
    this.space = g.space.id;
    if (this.mode !== "follow") return;
    if (this.staged) {
      if (g.cutscene && g.cam.shot && (this.staged.firm || this.dist(p.pos) < 2.4)) {
        if (!this.target) a.yaw = dampAngle(a.yaw, Math.atan2(this.staged.x - this.pos.x, this.staged.z - this.pos.z), 5, dt);
        a.scaleNow = damp(a.scaleNow, this.size, 8, dt);
        return;
      }
      this.staged = null;
    }
    const d = this.dist(p.pos),
      dy = p.pos.y - this.pos.y;
    // No ground? Then up on the head.
    const lift = p.size > 1.5 || p.swimming || p.gliding || p.ride || p.rail || p.superNow > 0.45 || (!p.grounded && p.airTime > 0.5);
    this.liftT = lift ? (this.liftT ?? 0) + dt : 0;
    const up = this.liftT > 0.12 || (this.up > 0.02 && !p.grounded);
    if (up || this.up > 0) {
      this.up = clamp(this.up + (up ? dt * 4.5 : -dt * 5));
      this.held = this.up > 0.02;
      if (this.held) {
        const j = g.hero.j.head;
        tmp.set(0, 0.26, -0.02).applyMatrix4(j.matrixWorld);
        this.from ||= this.pos.clone();
        const k = this.up;
        a.scaleNow = this.size * (1 - 0.32 * k) * Math.min(2.4, p.size ** 0.6); // small enough to sit there
        this.pos.lerpVectors(this.from, tmp, k * k * (3 - 2 * k));
        this.pos.y += Math.sin(Math.PI * k) * 0.8;
        a.yaw = dampAngle(a.yaw, p.yaw, 9, dt);
        this.vel.set(0, 0, 0);
        this.grounded = true;
        if (this.up <= 0.03 && !up) {
          this.held = false;
          this.from = null;
          this.up = 0;
          this.grounded = false;
          this.vel.set(Math.sin(p.yaw + 2.2) * 2, 3, Math.cos(p.yaw + 2.2) * 2);
        }
        return;
      }
    }
    this.from = null;
    a.scaleNow = damp(a.scaleNow, this.size, 8, dt);
    if (d > 6.5 && p.speed > 3 && g.chatty && !g.cutscene && g.time - (this.puffed ?? 40) > 150) {
      this.puffed = g.time;
      g.tell("muf_4");
    }
    if (d > 16 || Math.abs(dy) > 7) {
      this.beside();
      g.fx.puff(this.pos, { color: "#ffb0d6", n: 6, size: 0.3 });
      return;
    }
    if (this.stairs(dt, dy)) return;
    // Hiding together
    if (p.bush) {
      this.target = null;
      this.go(p.pos.x - Math.sin(p.yaw) * 0.35, p.pos.z - Math.cos(p.yaw) * 0.35, { speed: 4, near: 0.12 });
      a.feel("scared");
      this.actor.puppet.lookAt(null);
      return;
    }
    // Look! Here!
    const show = g.help.at;
    if (show) {
      if (this.dist(show) > 0.5) this.target = { x: show.x, z: show.z, speed: 6.5, near: 0.3, face: null, done: false, t: 0, timeout: 3, snap: false, own: true };
      else a.yaw = dampAngle(a.yaw, Math.atan2(p.pos.x - this.pos.x, p.pos.z - this.pos.z), 8, dt);
      a.feel("happy");
      return;
    }
    const still = p.stillT > 0.4;
    this.idle = still ? this.idle + dt : 0;
    const way = still || p.speed < 3 ? g.crumbs.heading(p.pos, 5) : null;
    let tx, tz, sp;
    if (way && this.idle > 2.2 && way.left > 9 && g.goal && !g.near) {
      // Show the way: hop a little ahead and look back.
      const l = Math.hypot(way.x, way.z) || 1;
      tx = p.pos.x + (way.x / l) * 3.4;
      tz = p.pos.z + (way.z / l) * 3.4;
      sp = 4;
      this.lead = damp(this.lead, 1, 3, dt);
    } else {
      this.lead = damp(this.lead, 0, 3, dt);
      // Beside the hero, never between the hero and the camera.
      const ry = g.cam.yaw,
        right = Math.sign((this.pos.x - p.pos.x) * Math.cos(ry) - (this.pos.z - p.pos.z) * Math.sin(ry)) || 1;
      if (Math.abs((this.pos.x - p.pos.x) * Math.cos(ry) - (this.pos.z - p.pos.z) * Math.sin(ry)) > 0.4) this.side = right;
      const s = this.side * 1.15,
        fwd = p.speed > 1 ? 0.35 + p.speed * 0.12 : 0.3;
      tx = p.pos.x + Math.cos(ry) * s - Math.sin(ry) * fwd;
      tz = p.pos.z - Math.sin(ry) * s - Math.cos(ry) * fwd;
      sp = clamp(p.speed * 1.2 + d * 2.2, 2.4, 12);
    }
    const e = Math.hypot(tx - this.pos.x, tz - this.pos.z);
    if (e > (p.speed > 0.8 ? 0.35 : 0.8)) {
      const w = g.space.water(tx, tz) - g.space.floor(tx, tz, this.pos.y + 1);
      if (w < 0.3) this.target = { x: tx, z: tz, speed: sp, near: 0.25, face: null, done: false, t: 0, timeout: 3, snap: false, own: true };
    } else if (!this.target && p.speed < 0.3) {
      const f = this.lead > 0.5 || !g.near ? p.pos : null;
      if (f) a.yaw = dampAngle(a.yaw, Math.atan2(f.x - this.pos.x, f.z - this.pos.z) + (this.lead > 0.5 && Math.sin(g.time * 1.3) > 0 ? Math.PI : 0), 5, dt);
    }
    if (dy > 0.55 && this.grounded && d < 2.4) this.hop(5.4 + dy);
    if (!p.grounded && this.grounded && p.airTime < 0.1 && d < 3 && Math.random() < 0.6) this.hop(4.6);
    if (!g.cutscene && !g.talking && a.mood !== "neutral" && (this.moodT = (this.moodT ?? 0) + dt) > 3.5) {
      this.moodT = 0;
      a.feel("neutral");
    }
    this.chatter(dt, still);
  }
  /** Up and down stairs in single file, in the hero's footsteps. */
  stairs(dt, dy) {
    const g = this.game,
      p = g.player,
      r = g.space.room;
    if (!r?.stepAt) return false;
    const way = (this.way ||= []),
      last = way[way.length - 1];
    if (last && last.distanceToSquared(p.pos) > 2) way.length = 0;
    if (!last || last.distanceToSquared(p.pos) > 0.02) way.push(p.pos.clone()), way.length > 70 && way.shift();
    if (Math.abs(dy) < 0.5 && r.stepAt(p.pos) < 0 && r.stepAt(this.pos) < 0) return (this.lostT = 0), false;
    let i = -1,
      near = 1.4;
    way.forEach((c, k) => {
      const e = c.distanceToSquared(this.pos);
      if (e < near) (near = e), (i = k);
    });
    if (i < 0) {
      if ((this.lostT = (this.lostT ?? 0) + dt) > 1.4) {
        this.lostT = 0;
        this.beside();
        g.fx.puff(this.pos, { color: "#ffb0d6", n: 6, size: 0.3 });
      }
      return Math.abs(dy) > 1.2;
    }
    this.lostT = 0;
    const c = way[Math.max(0, Math.min(i + 2, way.length - 4))];
    this.target = { x: c.x, z: c.z, speed: clamp(1.1 + (way.length - i) * 0.14, 1.2, 4.2), near: 0.08, face: null, done: false, t: 0, timeout: 3, snap: false, own: true };
    return true;
  }
  /** Small talk when nothing else is going on. */
  chatter(dt, still) {
    const g = this.game;
    if (g.cutscene || g.talking || !g.chatty) return;
    this.sayT -= dt;
    if (this.sayT > 0) return;
    this.sayT = 26 + Math.random() * 34;
    if (this.lead > 0.5 && Math.random() < 0.6) return g.tell("muf_5");
    const pool = still ? ["muf_3", "muf_2", "muf_6", "muf_7"] : ["muf_1", "muf_2", "muf_6", "muf_7"];
    const id = pool[(Math.random() * pool.length) | 0];
    if (id !== this.lastSaid) g.tell((this.lastSaid = id));
  }
  cheer() {
    this.actor.feel("joy");
    this.moodT = 0;
    this.hop(5);
    this.game.audio.sfx(["muffin_chirp_1", "muffin_chirp_2", "muffin_chirp_3"], { pos: this.pos });
  }
  startle() {
    this.actor.feel("surprised");
    this.moodT = 0;
    this.hop(4);
    this.game.fx.emote(this.actor, TILE.bang, { color: "#ffd84d", y: 0.95 });
  }
}
export { wrapAngle };
