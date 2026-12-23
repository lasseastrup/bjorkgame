// The little life of each prop: what swings, turns, glows or answers to a property.
// Entry: { file, setup(p, opts), placed(p), update(p, dt, t), groups, solids(p), shadow, farShadow,
//          nearReach, reach, margin, material, make }
// update returns true when joints have moved. A prop with nothing to do has no entry and costs nothing.
// p.drive(key, start, { k, c, min, max }, apply) makes a property that joints follow softly.
import { G } from "../render/globals.js";
import { clamp } from "../core/math.js";
import { PLACES } from "./map.js";

export const PROPS = {};

/** Wind at this moment: strength 0..1 and direction, about the same as the grass feels. */
const gust = (p, t) => 0.45 + 0.3 * Math.sin(t * 0.7 + (p.seed ??= Math.random() * 6)) + 0.25 * Math.sin(t * 1.9 + p.seed * 2);
const windYaw = () => Math.atan2(G.uWind.value.x, G.uWind.value.y);
const close = (p, d = 45) => (p.distance ?? 0) < d;

/** Something that hangs and swings about an axis. push(v) gives it a knock (radians per second). */
function pendulum(p, joint, axis, { length = 0.5, damp = 0.5, wind = 0.5, max = 1.2, rest = 0 } = {}) {
  const o = p.j[joint];
  let a = 0,
    w = 0;
  return {
    push: (v) => (w += v),
    get angle() {
      return a;
    },
    step(dt, t) {
      dt = Math.min(dt, 0.04);
      const g = wind ? wind * gust(p, t) * (0.6 + 0.4 * Math.sin(t * 2.6 + p.seed)) : 0;
      w += ((-9.8 / length) * Math.sin(a) - w * damp * 2 + g * 2.4) * dt;
      a = clamp(a + w * dt, -max, max);
      o.rotation[axis] = rest + a;
      return Math.abs(a) + Math.abs(w) > 1e-3;
    },
  };
}

// The shop: open 0..1 (door), pushFlap() (a cat goes through), knock() (the sign swings).
PROPS.shop = {
  setup(p) {
    p.drive("open", 0, { k: 34, c: 8.5 }, (v) => (p.j.door.rotation.y = v * 1.8));
    p.board = pendulum(p, "sign", "x", { length: 0.7, damp: 0.25, wind: 0.5 });
    p.hatch = pendulum(p, "flap", "x", { length: 0.25, damp: 1.6, wind: 0 });
    p.knock = (v = 3) => p.board.push(v);
    p.pushFlap = (v = 9) => p.hatch.push(v);
  },
  update(p, dt, t) {
    if (!close(p, 60)) return false;
    p.board.step(dt, t);
    p.hatch.step(dt, t);
    p.j.vane.rotation.y = windYaw() - Math.PI / 2 - p.root.rotation.y + 0.35 * Math.sin(t * 0.5) + 0.2 * Math.sin(t * 1.3);
    return true;
  },
};

// Dannebrog on its pole. raise 0..1: from a bundle at the foot to the top. opts.pennant: the long one.
PROPS.flagpole = {
  groups: ["flag"],
  margin: 1.4,
  setup(p, o) {
    if (o.pennant) p.drapes = 1;
    p.drive("raise", o.raise ?? 1, { k: 3.2, c: 3.4 }, (v) => {
      const f = p.j.flag,
        s = clamp((v - 0.02) * 5, 0.04, 1);
      f.position.y = 1.55 + v * (o.pennant ? 5.62 : 5.52);
      f.scale.set(s, 0.35 + 0.65 * s, s);
    });
  },
  update(p, dt, t) {
    if (!close(p, 130) || (p.raise === 0 && p.raiseNow < 0.01)) return false;
    const to = windYaw() - Math.PI / 2 - p.root.rotation.y + 0.25 * Math.sin(t * 0.37 + 1) + 0.12 * Math.sin(t * 1.1);
    p.turn = p.turn === undefined ? to : p.turn + (to - p.turn) * Math.min(1, dt * 1.5);
    p.j.flag.rotation.y = p.turn;
    return true;
  },
};
// Letterbox: mail 0..1 (the little flag goes up), open 0..1 (the lid).
PROPS.mailbox = {
  setup(p) {
    p.drive("mail", 0, { k: 120, c: 11 }, (v) => (p.j.flag.rotation.x = -v * 1.57));
    p.drive("open", 0, { k: 90, c: 9 }, (v) => (p.j.door.rotation.x = v * 1.9));
  },
};
/**
 * Signpost with 1 to 4 arms and a picture on each. Left alone it points at the three or four nearest
 * places by itself. opts.arms = [["shell", yaw], ["sun", { x, z }], ...]: a heading in the world (0 = +z)
 * or a place to point at. Pictures: beech, sun, shell, mushroom, mountain, moon, paw.
 * p.arms = [...] changes them, p.wiggle(i) shakes one. Every copy in a set points its own way.
 */
const SIGNS = { paw: PLACES.shop, beech: PLACES.forestGlade, sun: PLACES.farm, shell: PLACES.jetty, mushroom: PLACES.bogStage, mountain: PLACES.plateau, moon: PLACES.gate };
PROPS.signpost = {
  single: true,
  setup(p, o) {
    p.springs = [0, 1, 2, 3].map(() => ({ a: 0, w: 0 }));
    p.yaws = [0, 0, 0, 0];
    let own = o.arms ?? null;
    p.point = () => {
      const { x, z } = p.root.position;
      let list = own;
      if (!list)
        list = Object.entries(SIGNS)
          .map(([k, q]) => ({ k, q, d: Math.hypot(q.x - x, q.z - z) }))
          .filter((s) => s.d > 34)
          .sort((a, b) => a.d - b.d)
          .slice(0, 3)
          .map((s) => [s.k, s.q]);
      p.shownArms = list.slice(0, 4);
      for (const k in SIGNS) p.j[`icon_${k}`].scale.setScalar(0);
      for (let i = 0; i < 4; i++) {
        const a = p.j[`arm${i}`],
          [k, to] = p.shownArms[i] ?? [];
        a.scale.setScalar(k ? 1 : 0);
        p.yaws[i] = (typeof to === "object" ? Math.atan2(to.x - x, to.z - z) : (to ?? 0)) - p.root.rotation.y;
        a.rotation.y = p.yaws[i];
        const q = p.j[`icon_${k}`];
        if (!q) continue;
        a.add(q);
        q.position.set(0, 0, 0.42);
        q.scale.setScalar(1);
      }
    };
    Object.defineProperty(p, "arms", { get: () => p.shownArms, set: (list) => ((own = list ?? null), p.point(), p.dirty()) });
    p.wiggle = (i, v = 3) => (p.springs[i].w += v);
    p.point();
  },
  placed(p) {
    p.point();
    p.dirty();
  },
  update(p, dt) {
    let moved = false;
    dt = Math.min(dt, 0.03);
    p.springs.forEach((s, i) => {
      if (Math.abs(s.a) + Math.abs(s.w) < 1e-3) return;
      s.w += (-90 * s.a - 5 * s.w) * dt;
      s.a += s.w * dt;
      p.j[`arm${i}`].rotation.y = p.yaws[i] + s.a;
      moved = true;
    });
    return moved;
  },
};
// Garden gate: open -1..1 (both ways).
PROPS.gate_small = {
  setup(p) {
    p.drive("open", 0, { k: 26, c: 5.5, min: -1, max: 1 }, (v) => (p.j.gate.rotation.y = -v * 1.75));
  },
};
// Well: down 0..1 lowers the bucket into the water.
PROPS.well = {
  setup(p) {
    p.drive("down", 0, { k: 7, c: 5.5 }, (v) => {
      p.j.bucket.position.y = 1.24 - v * 0.98;
      p.j.rope.scale.y = 1 + v * 3.75;
      p.j.crank.rotation.x = v * 14;
    });
  },
};

// The mill: speed 0..1 (sails), cap = yaw of the cap in the mill's own space. A sail reaches 2.4 m above the gallery.
PROPS.windmill = {
  margin: 1.15,
  setup(p, o) {
    p.speed = o.speed ?? 0.5;
    p.drive("cap", 0, { k: 2, c: 2.4, min: -9, max: 9 }, (v) => (p.j.cap.rotation.y = v));
  },
  update(p, dt) {
    p.speedNow = (p.speedNow ?? p.speed) + (p.speed - (p.speedNow ?? p.speed)) * Math.min(1, dt * 0.8);
    if (p.speedNow < 0.002 || p.tooFar) return false;
    p.j.sails.rotation.z -= p.speedNow * 1.5 * dt;
    return true;
  },
};
// The farmhouse: the stork turns its head now and then. p.clap() makes it rattle its bill (a nod).
PROPS.farm = {
  setup(p) {
    p.nod = 0;
    p.clap = () => (p.nod = 1);
  },
  update(p, dt, t) {
    if (!close(p, 60)) return false;
    p.nod = Math.max(0, p.nod - dt * 0.7);
    p.j.stork.rotation.set(-0.12 * p.nod * (1 + Math.sin(t * 26)), 0.5 * Math.sin(t * 0.23) + 0.25 * Math.sin(t * 0.61), 0);
    return true;
  },
};
// Scarecrow: wave 0..1 lifts its left arm and waves; the crow hops off with p.crow = false.
PROPS.scarecrow = {
  setup(p) {
    p.drive("wave", 0, { k: 30, c: 7 }, () => {});
    p.crow = true;
  },
  update(p, dt, t) {
    if (!close(p, 40)) return false;
    const g = gust(p, t),
      w = p.waveNow;
    p.j.body.rotation.set(0.03 * Math.sin(t * 1.3), 0.06 * Math.sin(t * 0.7) * g, 0.05 * Math.sin(t * 1.1) * g);
    p.j.armL.rotation.z = 0.06 * Math.sin(t * 1.7 + 1) * g + w * (0.75 + 0.35 * Math.sin(t * 9));
    p.j.armR.rotation.z = 0.08 * Math.sin(t * 1.5) * g;
    p.j.head.rotation.set(0, 0.25 * Math.sin(t * 0.5), 0.05 * Math.sin(t * 0.9) + 0.18 * w);
    p.j.crowbody.scale.setScalar(p.crow ? 1 : 0);
    p.j.crowbody.rotation.y = Math.sin(t * 0.9) > 0.6 ? 0.7 : 0;
    p.j.crowbody.position.y = 0.09 + Math.max(0, Math.sin(t * 5)) * 0.03 * (Math.sin(t * 0.4) > 0.8 ? 1 : 0);
    return true;
  },
};
// Water trough with a pump: pump 0..1 pushes the handle down.
PROPS.trough = {
  setup(p) {
    p.drive("pump", 0, { k: 60, c: 9 }, (v) => (p.j.handle.rotation.x = -v * 0.75));
  },
};
// Hen house: lid 0..1. Two hens peck by themselves.
PROPS.henhouse = {
  setup(p) {
    p.drive("lid", 0, { k: 40, c: 8 }, (v) => (p.j.lid.rotation.z = v * 1.1));
  },
  update(p, dt, t) {
    if (!close(p, 35)) return false;
    ["hen", "hen2"].forEach((k, i) => {
      const s = Math.sin(t * 0.6 + i * 2.3),
        peck = s > 0.2 ? Math.max(0, Math.sin(t * 9 + i)) : 0;
      p.j[k].rotation.set(peck * 0.75, 0.6 * Math.sin(t * 0.33 + i * 3), 0);
    });
    return true;
  },
};
// Hay cart: roll turns the wheels (radians).
PROPS.cart = {
  setup(p) {
    p.drive("roll", 0, { k: 200, c: 28, min: -1e6, max: 1e6 }, (v) => (p.j.wheels.rotation.x = v));
  },
};

// --- The giant shows ---------------------------------------------------------------------------
/** Toes that curl when they are tickled: springs, one per joint. */
function toeLife(joints, sign) {
  return {
    setup(p) {
      p.curl = joints.map(() => ({ a: 0, w: 0 }));
      // wiggle(): all of them; wiggle(2): one; wiggle(position): the nearest one, and its neighbours a little
      p.wiggle = (which, v = 5) => {
        joints.forEach((k, i) => {
          let f = which === undefined || which === i ? 1 : 0;
          if (which?.x !== undefined) {
            const q = p.jointWorld(k);
            f = Math.max(0, 1.15 - Math.hypot(q.x - which.x, q.z - which.z) / 4);
          }
          p.curl[i].w += v * f;
        });
      };
    },
    update(p, dt) {
      let moved = false;
      dt = Math.min(dt, 0.03);
      p.curl.forEach((s, i) => {
        if (Math.abs(s.a) + Math.abs(s.w) < 1e-3) return;
        s.w += (-130 * s.a - 5 * s.w) * dt;
        s.a += s.w * dt;
        const o = p.j[joints[i]];
        o.rotation.x = sign * s.a * 0.55;
        o.scale.set(1 + 0.12 * Math.abs(s.a), 1 - 0.1 * Math.abs(s.a), 1 + 0.12 * Math.abs(s.a));
        moved = true;
      });
      return moved;
    },
  };
}
PROPS.toes = toeLife(["tip0", "tip1", "tip2", "tip3", "tip4"], -1);
PROPS.toe = toeLife(["tip"], 1);

// --- By the sea --------------------------------------------------------------------------------
// Lighthouse: on 0..1 (the lamp and its two beams), turns by itself while it is on.
PROPS.lighthouse = {
  margin: 1.02,
  reach: 900,
  setup(p, o) {
    p.lamp(0, "#ffd890", 0);
    p.u.uGlow.value.setScalar(0);
    p.drive("on", o.on ?? 1, { k: 6, c: 5 }, (v) => v < 0.02 && (p.lamp(0, null, 0), p.u.uGlow.value.setScalar(0)));
  },
  update(p, dt) {
    if (p.onNow < 0.01) return false;
    p.lamp(0, null, p.onNow * (0.8 + 0.7 * G.uNight.value));
    p.u.uGlow.value.setScalar(p.onNow * clamp((G.uNight.value - 0.1) * 2.2, 0, 1)); // the beams
    p.j.lamp.rotation.y += dt * 0.55 * p.onNow;
    return true;
  },
};
/** Afloat: rocks on the water. Out of it (a boat pulled up on the sand) it lies on its side. */
function floating(joint, { heave = 0.05, roll = 0.06, pitch = 0.05, speed = 1, beached = null } = {}) {
  return {
    setup(p, o) {
      p.afloat = o.afloat ?? true;
      p.nudge = 0; // give it a push: p.nudge = 1
    },
    placed(p) {
      p.afloat = p.opts.afloat ?? (beached ? p.root.position.y < 0.3 : true);
      const j = p.j[joint];
      if (!p.afloat && beached) {
        j.position.y = beached.y;
        j.rotation.set(0, 0, beached.roll);
        beached.also?.(p);
        p.dirty();
      }
    },
    update(p, dt, t) {
      if (!p.afloat || !close(p, 90)) return false;
      const j = p.j[joint],
        q = (p.root.position.x + p.root.position.z) * 0.3,
        n = 1 + p.nudge * 2.5;
      p.nudge = Math.max(0, p.nudge - dt * 0.6);
      j.position.y = heave * n * (Math.sin(t * 1.3 * speed + q) + 0.4 * Math.sin(t * 2.3 * speed));
      j.rotation.set(pitch * n * Math.sin(t * 1.1 * speed + q + 1), 0, roll * n * Math.sin(t * 0.9 * speed + q));
      return true;
    },
  };
}
// Rowboat: row (any number, one stroke per 2π) moves the oars; afloat (by itself below y 0.3), nudge 0..1.
PROPS.rowboat = floating("hull", {
  beached: {
    y: 0.2,
    roll: 0.17,
    also(p) {
      p.j.oarL.rotation.set(0, -1.35, 0.1);
      p.j.oarR.rotation.set(0, 1.35, 0.3);
    },
  },
});
{
  const base = PROPS.rowboat;
  PROPS.rowboat = {
    ...base,
    setup(p, o) {
      base.setup(p, o);
      p.row = 0;
    },
    update(p, dt, t) {
      if (!base.update(p, dt, t)) return false;
      const a = p.row,
        s = Math.sin(a) * 0.5,
        l = Math.cos(a) * 0.16;
      p.j.oarL.rotation.set(0, s, l * (p.row ? 1 : 0));
      p.j.oarR.rotation.set(0, -s, -l * (p.row ? 1 : 0));
      return true;
    },
  };
}
PROPS.buoy = floating("float", { heave: 0.09, roll: 0.14, pitch: 0.11, speed: 1.15 });
PROPS.parasol = {
  setup(p) {
    p.seed = 1;
  },
  update(p, dt, t) {
    if (!close(p, 40)) return false;
    p.j.top.rotation.set(0.018 * Math.sin(t * 1.7), 0, 0.022 * Math.sin(t * 1.3 + 1));
    return true;
  },
};
// Ice cream cart: ring() the bell; the big cone turns slowly.
PROPS.icecream_cart = {
  setup(p) {
    p.dong = pendulum(p, "bell", "z", { length: 0.12, damp: 1.4, wind: 0 });
    p.ring = (v = 14) => p.dong.push(v);
  },
  update(p, dt, t) {
    if (!close(p, 35)) return false;
    p.dong.step(dt, t);
    p.j.cone.rotation.y += dt * 0.5;
    return true;
  },
};

// --- The bog -----------------------------------------------------------------------------------
/** Strings of coloured bulbs: lamps 0..3 burn by themselves when it gets dark. */
const FAIRY = ["#ffb45e", "#ff6f9c", "#5fe0b4", "#a583ff"];
const fairyLights = (p) => FAIRY.forEach((c, i) => p.lamp(i, c, null));
PROPS.bog_hut = { setup: fairyLights };
// Concert stage: note(i, amount) makes footlight i (0..4) flash and fade.
PROPS.bog_stage = {
  setup(p) {
    fairyLights(p);
    p.lamp(4, "#ffb87a", null).lamp(5, "#ffb45e", null);
    p.beats = [0, 0, 0, 0, 0];
    p.note = (i, v = 1.6) => (p.beats[i] = v);
  },
  update(p, dt) {
    p.beats.forEach((v, i) => {
      if (v <= 0) return;
      const n = (p.beats[i] = v - dt * 1.6);
      p.lamp(i, null, n > 0.02 ? n : ((p.beats[i] = 0), null));
    });
    return false;
  },
};
// Mushroom drum: hit(v) makes the cap bounce, glow 0..1 lights the skin.
PROPS.music_shroom = {
  setup(p, o) {
    p.b = { a: 0, w: 0 };
    p.hit = (v = 1) => (p.b.w -= 9 * v);
    p.lamp(0, o.accent ?? "#ffd9a0", 0);
    p.drive("glow", 0, { k: 200, c: 24 }, (v) => p.lamp(0, null, v * 1.4));
  },
  update(p, dt) {
    const s = p.b;
    if (Math.abs(s.a) + Math.abs(s.w) < 1e-3) return false;
    dt = Math.min(dt, 0.025);
    s.w += (-320 * s.a - 9 * s.w) * dt;
    s.a = clamp(s.a + s.w * dt, -0.5, 0.45);
    p.j.cap.scale.set(1 - s.a * 0.35, 1 + s.a * 0.8, 1 - s.a * 0.35);
    p.j.cap.position.y = 0.4 + s.a * 0.12;
    return true;
  },
};

// --- The mountain ------------------------------------------------------------------------------
/** A small flag on a stick: the joint turns with the wind. */
const vane = (joint, reach = 60) => ({
  update(p, dt, t) {
    if (!close(p, reach)) return false;
    p.j[joint].rotation.y = windYaw() - Math.PI / 2 - p.root.rotation.y + 0.3 * Math.sin(t * 0.7) + 0.15 * Math.sin(t * 1.9);
    return true;
  },
});
PROPS.cairn = vane("flag");
PROPS.sandcastle = vane("flag", 30);
// Ice arch: two cold lanterns that burn at night.
PROPS.snow_gate = {
  setup(p) {
    p.lamp(0, "#8fd8ff", null).lamp(1, "#8fd8ff", null);
  },
};
// The horn: blow(v) makes it tremble.
PROPS.echo_horn = {
  setup(p) {
    p.air = 0;
    p.blow = (v = 1) => (p.air = v);
  },
  update(p, dt, t) {
    if (p.air <= 0) return false;
    p.air = Math.max(0, p.air - dt * 0.8);
    p.j.horn.rotation.x = -0.05 * p.air * (1 + 0.3 * Math.sin(t * 55));
    p.j.horn.scale.setScalar(1 + 0.02 * p.air * Math.sin(t * 60));
    return true;
  },
};
