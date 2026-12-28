// Falling through the way between two holes, with everybody who jumped in too. The child steers, catches the biscuits that
// float about, and comes past what others have lost in there: a clock that runs backwards, a rubber duck, half a kitchen.
import * as THREE from "three";
import { item } from "../game/items.js";
import { paintGeo } from "../game/brush.js";
import { WIDE, at } from "../world/tunnel.js";
import { kitchen } from "./hunts/kitchen.js";
import { sph, toy } from "./hunts/things.js";
import { beat, damp, v3, wrapAngle, TILE } from "./kit.js";

const LOST = ["clock", "duck", "teacup", "slipper", "kettle", "ball", "lantern", "balloon", "ladle", "shell", "stool", "letter", "pan", "blinkesko", "sponge", "bell"],
  IRON = new Set(["kettle", "ladle", "pan", "bell"]);
/** An alarm clock that has given up. */
const clock = () => {
  const disc = (r, h, z, col) => paintGeo(new THREE.CylinderGeometry(r, r, h, 24).rotateX(Math.PI / 2).translate(0, 0, z), col),
    bar = (l, a, w = 0.012) => paintGeo(new THREE.BoxGeometry(w, l, 0.008).translate(0, l * 0.4, 0.054).rotateZ(a), "#3b2a4d"),
    list = [disc(0.15, 0.08, 0, "#e2475b"), disc(0.128, 0.012, 0.042, "#fff8e6"), bar(0.075, 0.9, 0.018), bar(0.105, -2.2), disc(0.014, 0.02, 0.055, "#ffce4a")];
  for (const s of [-1, 1]) {
    list.push(paintGeo(sph(0.058, s * 0.088, 0.145, 0, 1, 0.75, 1), "#ffce4a"), paintGeo(sph(0.026, s * 0.085, -0.15, 0), "#ffce4a"));
  }
  for (let i = 0; i < 12; i++) list.push(paintGeo(new THREE.BoxGeometry(0.008, i % 3 ? 0.012 : 0.022, 0.006).translate(0, 0.108, 0.05).rotateZ((i * Math.PI) / 6), "#3b2a4d"));
  return toy(list);
};

/** From when the picture opens in there until it has closed again. Call it with the picture closed, inside a scene. */
export function* ride(g, { far = "#8fd0ff", seconds = 5.2, mates = [], crumbs = 12, lines = [] } = {}) {
  const room = g.story.hq.tunnel,
    p = g.player,
    h = g.hero,
    o = room.origin,
    T = g.fast ? 0.3 : seconds,
    speed = 13,
    vel = { x: 0, z: 0 },
    off = { x: 0, z: 0.2 },
    list = [],
    M = g.muffin,
    along = M.on && M.mode !== "stay",
    all = [...mates, ...(along ? [M] : [])],
    keep = { mode: M.mode, tilt: h.tilt.clone() };
  let t = 0,
    got = 0,
    loop = null;
  g.setSpace("tunnel");
  room.start({ far, length: T * speed * 0.93, speed });
  p.aloft = true;
  p.place(o.x, o.z, 0, o.y);
  h.stopGestures();
  h.gesture("whee");
  h.feel("joy");
  if (along) M.mode = "scene";
  all.forEach((b, i) => {
    const a = 2.2 + (i * 2 * Math.PI * 0.84) / Math.max(1, all.length),
      r = all.length > 4 ? 1.75 : 1.35;
    b.fall = { a, r, y: -0.7 - (i % 3) * 0.85, s: Math.random() * 6 };
    b.stop();
    b.place(o.x + Math.sin(a) * r, o.z + Math.cos(a) * r, a + Math.PI, o.y + b.fall.y, "tunnel");
    b.held = true;
    b.grounded = false;
    b.hidden = false;
    b.actor.shown = true;
    b.wasNear = undefined;
    b.actor.feel("joy");
    b.actor.gesture(i % 2 ? "whee" : "cheer", { hold: true });
  });
  const add = (mesh, depth, a, r, o2) => {
    g.root.add(mesh);
    list.push({ mesh, depth, a, r, spin: v3(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).multiplyScalar(3.2), rise: 0, ...o2 });
  };
  const n = g.fast ? 0 : Math.round(T * 1.7),
    from = (Math.random() * LOST.length) | 0;
  for (let i = 0; i < n; i++) {
    const kind = LOST[(from + i * 5) % LOST.length];
    add(kind === "clock" ? clock() : IRON.has(kind) ? kitchen(kind, 1.25) : item(kind, 1.5), 7 + ((T * speed - 16) * (i + Math.random() * 0.5)) / n, i * 2.4, 1.55 + 0.65 * Math.random(), { rise: 3 + Math.random() * 3 });
  }
  // A string of biscuits that winds down in front of whoever falls
  const turn = Math.random() * 6;
  for (let i = 0; i < (g.fast ? 0 : crumbs); i++) add(item("cookie", 1.7), 12 + ((T * speed - 26) * i) / Math.max(1, crumbs - 1), turn + i * 0.55, 0.75 + 0.35 * Math.sin(i), { cookie: true, rise: 2.5 });
  const place = () => {
    for (const q of list) {
      q.mesh.visible = q.depth - room.fallen < 46 && !q.gone;
      at(q.mesh.position, room, q.depth, q.a, q.r);
    }
  };
  place();
  g.cam.cut([o.x, o.y + 3.0, o.z + 1.62], [o.x, o.y - 0.25, o.z - 0.12], 60);
  const shot = g.cam.shot;
  g.cam.snap();
  try {
    loop = g.audio.sfx("tunnel_loop", { loop: true, gain: 0.8 });
    yield 0.03;
    g.sched.run(g.iris(true, 0.35));
    for (const l of lines) g.sched.run(l);
    let closed = false;
    while (true) {
      const dt = Math.min(0.05, yield* step());
      t += dt;
      const move = g.input.move,
        c = 1 - Math.exp(-5 * dt);
      vel.x += (move.x * 3.4 - vel.x) * c;
      vel.z += (-move.y * 3.4 - vel.z) * c;
      off.x += vel.x * dt;
      off.z += vel.z * dt;
      const l = Math.hypot(off.x, off.z);
      if (l > WIDE) (off.x *= WIDE / l), (off.z *= WIDE / l);
      p.pos.set(o.x + off.x, o.y + 0.1 * Math.sin(t * 2.3), o.z + off.z);
      p.yaw = wrapAngle(0.35 * Math.sin(t * 1.1) + vel.x * 0.18);
      h.tilt.x = damp(h.tilt.x, -0.78 + vel.z * 0.09, 6, dt); // on the back, and looking up
      h.tilt.z = damp(h.tilt.z, -vel.x * 0.13 + 0.12 * Math.sin(t * 1.7), 6, dt);
      for (const b of all) {
        const f = b.fall,
          a = f.a + t * 0.32,
          r = f.r + 0.12 * Math.sin(t * 1.3 + f.s);
        b.pos.set(o.x + Math.sin(a) * r, o.y + f.y + 0.32 * Math.sin(t * 1.6 + f.s), o.z + Math.cos(a) * r);
        b.actor.yaw = a + Math.PI + 0.5 * Math.sin(t + f.s);
        b.actor.tilt.z = 0.35 * Math.sin(t * 1.9 + f.s);
        b.actor.tilt.x = -0.6 + 0.3 * Math.sin(t * 1.4 + f.s * 2);
      }
      for (const q of list) {
        q.depth += q.rise * dt;
        q.a += dt * 0.25;
        q.mesh.rotation.x += q.spin.x * dt;
        q.mesh.rotation.y += q.spin.y * dt;
        q.mesh.rotation.z += q.spin.z * dt;
      }
      place();
      for (const q of list)
        if (q.cookie && !q.gone && Math.abs(q.mesh.position.y - p.pos.y - 0.5) < 0.6 && Math.hypot(q.mesh.position.x - p.pos.x, q.mesh.position.z - p.pos.z) < 0.62) {
          q.gone = true;
          got++;
          g.audio.sfx("stardust_" + Math.min(8, got), { gain: 0.8 });
          g.fx.burst(q.mesh.position, 9, { tile: TILE.star, colors: ["#ffd84d", "#fff3c4", "#ffb0d8"], size: 0.2, speed: 1.8, up: 3.5, life: 0.6, add: true, y: 0 });
          h.squash?.kick?.(1.2);
        }
      if (g.cam.shot === shot) {
        shot.pos.x = o.x + off.x * 0.55 + 0.05 * Math.sin(t * 5.1);
        shot.pos.z = o.z + 1.62 + off.z * 0.4;
        shot.look.x = o.x + off.x * 0.72;
        shot.look.z = o.z - 0.12 + off.z * 0.6;
      }
      if (!closed && t > T - 0.42) (closed = true), g.sched.run(g.iris(false, 0.36));
      if (t >= T || g.rush > 1) break;
    }
  } finally {
    loop?.stop?.(0.25);
    g.engine.post.u.uIris.value.set(0.5, 0.5, 0, 1);
    for (const q of list) q.mesh.removeFromParent();
    h.tilt.copy(keep.tilt);
    for (const b of all) {
      b.held = false;
      b.actor.tilt.set(0, 0, 0);
      b.actor.stopGestures();
      delete b.fall;
    }
    if (along) M.mode = keep.mode;
    h.stopGestures();
  }
  return got;
}
function* step() {
  let d = 0;
  yield (dt) => ((d = dt), true);
  return d;
}

/** From one hole to another place on the island, all the way through. `to`: { x, z, far? } where one comes up. */
export function* travel(g, hole, to, { seconds = 3.8, mates = [], keep = false, r = 0.85, slow = false, before = null, after = null } = {}) {
  const H = g.holes;
  let up = null;
  yield* g.scene((function* () {
    yield* H.sink(hole, { slow });
    if (!keep) H.close(hole, true);
    yield* ride(g, { seconds, mates, far: to.far });
    before?.();
    g.setSpace("island");
    up = H.open(to.x, to.z, { r, now: true, quiet: true, traps: false });
    yield* H.rise(up, { yaw: to.yaw ?? null, to: to.land ?? null });
    after?.(up);
  })());
  yield beat(g, 0.5);
  H.close(up);
  return up;
}
