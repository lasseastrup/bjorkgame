// Getting on and off a dragon-cat.
import * as THREE from "three";
import { beat, yawTo, over, v3, clamp, damp, ease, meet } from "./kit.js";
import { freeSpot } from "./quest.js";
import { Ride } from "../game/ride.js";

/**
 * Up on a cat as big as a house: he bows until his chin is almost on the ground, one hop onto his head, up in the air, and
 * down his neck as on a slide. The first time she lands back to front. `yaw`: the way he takes off, if not straight ahead.
 */
export function* mount(g, b, { quick = false, yaw = null } = {}) {
  const p = g.player,
    a = b.actor,
    cam = g.cam,
    ride = new Ride(g, b);
  yield* g.scene(
    (function* () {
      meet(g, a);
      a.feel("happy");
      a.nuzzle = 1;
      // She stands in front of his nose, whatever they are standing on: a meadow, a hillside, or the head of a giant
      const w = yawTo(b.pos, p.pos),
        ground = (q) => g.world.ground.heightAt(q.x, q.z),
        up0 = p.pos.y - ground(p.pos),
        y = b.pos.y,
        at = (ahead, side, up) => v3(b.pos.x + Math.sin(w) * ahead + Math.cos(w) * side, y + up, b.pos.z + Math.cos(w) * ahead - Math.sin(w) * side),
        feet = at(clamp(Math.hypot(p.pos.x - b.pos.x, p.pos.z - b.pos.z), 2.3, 2.9), 0, 0);
      feet.y = Math.abs(up0) < 0.4 ? ground(feet) + up0 : p.pos.y;
      p.pos.copy(feet);
      p.rail = { speed: 0, v: 0, t: 0, curve: { getLength: () => 1, getPointAt: () => p.pos, getTangentAt: () => v3(-Math.sin(w), 0, -Math.cos(w)) } };
      // From the side and low: his big head comes down into the picture. Then the picture goes up with her
      const mid = at(1, 0, 0),
        D = cam.portrait ? 8.8 : 6.2,
        from = (turn, d, up) => [mid.x + Math.sin(w + turn) * d, y + up, mid.z + Math.cos(w + turn) * d],
        head = (q, r = 0.4) => [q.x, q.y, q.z, r];
      const low = cam.best(
        [1, -1].flatMap((s, i) => [1.42, 1.1, 1.8].map((t, n) => [from(s * t, D, 1.15), n * 0.4 + i * 0.1])),
        [v3(feet.x, feet.y + 0.8, feet.z), at(0.7, 0, 2.2), at(1.5, 0, 5.2)],
        [g.hero, a],
      );
      const one = cam.fit(low, [head(p.pos), head(at(2.5, 0, 1.1)), head(at(1, 0, 3.3)), head(at(-0.2, 0, 2.6))]);
      cam.cut(low, one.look, one.fov);
      cam.faces = true;
      cam.wide = 1.8;
      cam.film(D, 0.4);
      const purr = g.audio.sfx("horn_purr_loop", { loop: true, gain: 0.6, pos: b.pos });
      yield beat(g, quick ? 0.8 : 1.15);
      // Hop!
      const here = p.pos.clone(),
        to = v3();
      g.audio.sfx("jump_1", { pos: p.pos });
      g.hero.hopStretch(1.2);
      g.hero.feel("joy");
      yield* over(beat(g, 0.44), (t) => {
        p.pos.lerpVectors(here, ride.back(0, to), t);
        p.pos.y += Math.sin(Math.PI * t) * 0.8;
      });
      ride.board();
      g.hero.land(0.9);
      g.audio.sfx("land_soft_1", { pos: b.pos });
      yield beat(g, quick ? 0.1 : 0.35);
      // Up she goes
      a.nuzzle = 0;
      a.lookAt(null);
      g.audio.sfx("wing_2", { pos: b.pos, rate: 1.25, gain: 0.6 });
      const high = low.map((v, i) => (i === 1 ? y + 3.5 : [mid.x, 0, mid.z][i] + (v - [mid.x, 0, mid.z][i]) * 1.06)),
        two = cam.fit(high, [head(at(2.2, 0, 5.9)), head(at(2.2, 0, 4.4)), head(at(-0.5, 0, 3.4))]);
      g.sched.run(cam.move(high, two.look, { time: beat(g, 0.55), fov: two.fov, easing: ease.out }));
      yield* over(beat(g, 0.5), () => (a.gentle = 0));
      // … and down the slide
      const swish = g.audio.sfx("slide_loop", { loop: true, gain: 0.5, rate: 1.25, pos: b.pos });
      yield* over(beat(g, 0.62), (t) => {
        a.gentle = 0;
        ride.climb.u = t * t * (1.6 - 0.6 * t);
        if (quick) ride.climb.turn = Math.PI * (1 - ease.inOut(t));
      });
      swish?.stop?.(0.15);
      g.audio.sfx("land_soft_2", { pos: b.pos });
      g.hero.land(1);
      if (!quick) {
        // Back to front!
        const look = at(0.2, cam.portrait ? 0.1 : 0.42, 4.45);
        cam.cut(cam.back(at(-2.5, 0.9, 4.9), look, 1.4), look, 41);
        cam.film(cam.portrait ? 3.9 : 2.8, 0.7);
        g.hero.feel("surprised");
        a.lookAt(at(-1.3, 2.9, 4.2));
        yield* over(beat(g, 0.95), () => (a.gentle = 0));
        a.lookAt(null);
        g.audio.sfx("jump_2", { pos: b.pos });
        yield* over(beat(g, 0.42), (t) => {
          ride.climb.turn = Math.PI * (1 - ease.inOut(t));
          ride.climb.up = Math.sin(Math.PI * t) * 0.42;
        });
        g.audio.sfx("land_soft_1", { pos: b.pos });
        g.hero.land(0.9);
      }
      g.hero.feel("joy");
      g.fx.hearts(g.hero.pos, 3, 0.8);
      purr?.stop?.(0.6);
      ride.begin();
      ride.auto = (r) => (r.yaw = b.actor.yaw);
      yield beat(g, quick ? 0.25 : 0.7);
    })(),
    { skip: false },
  );
  ride.auto = null;
  ride.yaw = b.actor.yaw = yaw ?? b.actor.yaw;
  if (quick) {
    // Seen from the side he would be out of the picture before the lens is behind him: cut on the first beat of his wings
    g.cam.release(0);
    g.cam.behind(ride.yaw);
    g.cam.snap();
  } else g.cam.release(0.9);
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
