// Getting on and off a dragon-cat.
import * as THREE from "three";
import { beat, yawTo, over, v3, clamp, damp, ease, meet } from "./kit.js";
import { freeSpot } from "./quest.js";
import { Ride } from "../game/ride.js";

/** Up on his back. */
export function* mount(g, b, { quick = false } = {}) {
  const p = g.player,
    a = b.actor;
  const ride = new Ride(g, b);
  yield* g.scene(
    (function* () {
      meet(g, a);
      a.feel("happy");
      g.cam.two(g.hero, a, { side: 1, dist: 1.05, onto: 0.6 });
      const side = yawTo(b.pos, p.pos);
      a.lie = 1;
      yield beat(g, quick ? 0.2 : 0.5);
      // A hop, half a turn in the air, and a soft landing between the wings
      const from = p.pos.clone(),
        s = a.j.saddle;
      s?.updateWorldMatrix(true, false);
      const to = s ? v3().setFromMatrixPosition(s.matrixWorld) : b.pos.clone().add(v3(0, 1.4, 0));
      to.y -= 0.3;
      g.audio.sfx("jump_1", { pos: p.pos });
      g.hero.hopStretch(1.2);
      const hold = { curve: { getLength: () => 1, getPointAt: () => p.pos, getTangentAt: () => v3(Math.sin(b.actor.yaw), 0, Math.cos(b.actor.yaw)) }, speed: 0, t: 0 };
      p.rail = hold;
      yield* over(beat(g, 0.6), (t) => {
        p.pos.lerpVectors(from, to, t);
        p.pos.y += Math.sin(Math.PI * t) * 1.5;
      });
      p.rail = null;
      void side;
      ride.begin();
      ride.auto = (r) => (r.yaw = b.actor.yaw);
      g.audio.sfx("land_soft_1", { pos: p.pos });
      g.fx.hearts(p.pos, 3, 0.8);
      g.hero.feel("joy");
      a.lie = 0;
      yield beat(g, quick ? 0.25 : 0.7);
    })(),
    { skip: false },
  );
  ride.auto = null;
  ride.yaw = b.actor.yaw;
  g.cam.release(0.9);
  return ride;
}
/** Down again: a wide curve and four soft paws. */
export function* land(g, ride, spot, yaw = 0) {
  const p = g.player,
    b = ride.body,
    a = b.actor,
    free = p.lock();
  const A = ride.pos.clone(),
    y = g.spaces.island.floor(spot.x, spot.z, 999),
    Bp = v3(spot.x, y, spot.z);
  const d = A.distanceTo(Bp),
    dir = v3(Math.sin(ride.yaw), 0, Math.cos(ride.yaw)),
    end = v3(Math.sin(yaw), 0, Math.cos(yaw));
  const c = new THREE.CubicBezierCurve3(A, A.clone().addScaledVector(dir, d * 0.4), Bp.clone().addScaledVector(end, -d * 0.3).add(v3(0, Math.max(5, d * 0.2), 0)), Bp),
    T = beat(g, clamp(d / 12, 1.6, 6));
  let t = 0,
    flap = 0;
  ride.auto = (r, dt) => {
    t = Math.min(1, t + dt / T);
    const k = ease.sine(t),
      q = c.getPoint(k),
      w = c.getTangent(Math.min(0.999, k));
    const yy = Math.max(q.y, g.world.ground.heightAt(q.x, q.z));
    r.v = q.distanceTo(r.pos) / Math.max(dt, 1e-3);
    r.pos.set(q.x, yy, q.z);
    r.yaw = r.yaw + Math.atan2(Math.sin(Math.atan2(w.x, w.z) - r.yaw), Math.cos(Math.atan2(w.x, w.z) - r.yaw)) * Math.min(1, dt * 5);
    r.pitch = damp(r.pitch, t > 0.8 ? 0.35 : -0.1, 3, dt);
    r.bank = damp(r.bank, 0, 3, dt);
    if ((flap -= dt) < 0 && t > 0.6) {
      flap = 0.5;
      r.flap(0);
    }
  };
  yield () => t >= 1;
  a.fly = 0;
  g.cam.shake(0.25);
  g.audio.sfx("land_hard", { pos: Bp, gain: 0.5 });
  g.fx.dust(Bp, 16, "grass", 2);
  yield beat(g, 0.35);
  ride.end();
  b.held = false;
  b.place(spot.x, spot.z, a.yaw, y, "island");
  a.pitch = a.bank = 0;
  a.tilt.set(0, 0, 0);
  g.hero.tilt.set(0, 0, 0);
  const o = freeSpot(g, spot.x + Math.cos(a.yaw) * 2.4, spot.z - Math.sin(a.yaw) * 2.4, 0.4, { max: 3 });
  p.place(o.x, o.z, yawTo(o, spot));
  p.vel.y = 3;
  p.grounded = false;
  g.muffin.beside();
  g.cam.behind();
  g.cam.snap();
  free();
  g.engine.farDirty = true;
}
