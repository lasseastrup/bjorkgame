// The little life of each prop: what swings, turns, glows or answers to a property.
// Entry: { file, setup(p, opts), placed(p), update(p, dt, t), groups, solids(p), shadow, farShadow,
//          nearReach, reach, margin, material, make }
// update returns true when joints have moved. A prop with nothing to do has no entry and costs nothing.
// p.drive(key, start, { k, c, min, max }, apply) makes a property that joints follow softly.
import { G } from "../render/globals.js";
import { clamp, smooth } from "../core/math.js";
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
  groups: (o) => [o.pennant ? "pennant" : "flag"],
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
// Garden gate: open -1..1 (both ways). Its collider goes away while it stands open.
PROPS.gate_small = {
  setup(p) {
    p.drive("open", 0, { k: 26, c: 5.5, min: -1, max: 1 }, (v) => {
      p.j.gate.rotation.y = -v * 1.75;
      p.bar("gate", Math.abs(v) < 0.4);
    });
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

// --- The dark forest ---------------------------------------------------------------------------
// Stone gate: lamp(i, colour, amount) for the five lamps 0..4 (dark until then), open 0..1 slides the
// slabs aside (and takes their colliders away), runes 0..1 lights the carving; opening lights it too.
PROPS.gate = {
  setup(p, o) {
    for (let i = 0; i < 5; i++) p.lamp(i, "#ffffff", 0);
    p.lamp(5, "#9a7cff", 0).lamp(6, "#a890ff", null);
    const shine = () => p.lamp(5, null, 1.25 * Math.max(p.runesNow ?? 0, clamp((p.openNow ?? 0) * 3, 0, 1)));
    p.drive("runes", o.runes ?? 0, { k: 5, c: 4 }, shine);
    p.drive("open", o.open ?? 0, { k: 1.5, c: 2.6 }, (v, s) => {
      for (const [k, d] of [["doorL", -1], ["doorR", 1]]) {
        const j = p.j[k],
          r = j.userData.rest;
        j.position.set(r.x + d * v * 1.52, r.y + Math.min(0.03, Math.abs(s) * 0.05) * Math.sin(v * 160 + d), r.z);
        p.bar(k, v < 0.62);
      }
      shine();
    });
  },
};
// Ruin: glow 0..1 for the star chart in the floor and the runes; a faint shine of its own at night.
PROPS.ruin = {
  setup(p, o) {
    p.lamp(5, "#9a7cff", 0).lamp(6, "#b7a6ff", 0);
    p.drive("glow", o.glow ?? 0, { k: 4, c: 3.6 }, () => (p.seen = -1));
  },
  update(p, dt, t) {
    const v = p.glowNow * 1.35 + 0.22 * G.uNight.value * (1 + 0.35 * Math.sin(t * 0.9));
    if (Math.abs(v - (p.seen ?? -1)) > 0.004) (p.seen = v), p.lamp(5, null, v * 0.8).lamp(6, null, v);
    return false;
  },
};
// Moon stone: glow 0..1; in a set: lit 0..1 for each copy.
PROPS.moonstone = {
  setup(p, o) {
    p.lamp(0, "#c4adff", p.items ? null : 0);
    if (!p.items) p.drive("glow", o.glow ?? 0, { k: 5, c: 4 }, (v) => p.lamp(0, null, v * 1.4));
  },
};
/** A lantern that hangs in a joint and swings a little; its lamps burn at night. */
PROPS.lantern_post = {
  setup(p) {
    p.lamp(0, "#d0b0ff", null).lamp(1, "#ffe08a", null);
    p.hang = pendulum(p, "lamp", "z", { length: 0.45, damp: 0.35, wind: 0.5 });
    p.knock = (v = 3) => p.hang.push(v);
  },
  update(p, dt, t) {
    if (!close(p, 40)) return false;
    p.hang.step(dt, t);
    return true;
  },
};

// --- Toys --------------------------------------------------------------------------------------
// Swing: `swing` is its angle in radians (+ = forwards, +z); 0 lets the wind play with it, push(v) gives it a shove.
// The branch comes from +x. At its place in the beech wood the swing turns itself so the branch reaches the old oak.
const OAK = { x: PLACES.swing.x + 4.5, z: PLACES.swing.z + 4.5 };
PROPS.swing = {
  margin: 1.1,
  setup(p) {
    p.swing = 0;
    p.sway = pendulum(p, "seat", "x", { length: 3.3, damp: 0.09, wind: 0.05, max: 1.2 });
    p.push = (v = 1.2) => p.sway.push(-v);
  },
  placed(p) {
    const { x, z } = p.root.position,
      d = Math.hypot(OAK.x - x, OAK.z - z);
    if (p.opts.free || d > 9 || d < 2) return;
    p.root.rotation.y = Math.atan2(-(OAK.z - z), OAK.x - x);
    p.dirty();
  },
  update(p, dt, t) {
    if (p.swing) return (p.j.seat.rotation.x = -p.swing), true;
    if (!close(p, 60)) return false;
    return p.sway.step(dt, t);
  },
};
// Seesaw: tilt -1..1 (+ = the blue end, +x, goes down).
PROPS.seesaw = {
  setup(p) {
    p.drive("tilt", 0.6, { k: 14, c: 3.2, min: -1, max: 1 }, (v) => (p.j.plank.rotation.z = -v * 0.27));
  },
};
// Bell: push(v) rings it.
PROPS.bell = {
  setup(p) {
    p.ding = pendulum(p, "bell", "x", { length: 0.35, damp: 0.45, wind: 0.05, max: 0.9 });
    p.push = (v = 4) => p.ding.push(v);
  },
  update(p, dt, t) {
    if (!close(p, 45)) return false;
    const live = p.ding.step(dt, t);
    p.j.clapper.rotation.x = -0.6 * p.ding.angle;
    return live;
  },
};
// Kite: flies by itself, height 0..1 (1 = 9 m up), never quite still.
PROPS.kite = {
  margin: 1.6,
  shadow: true,
  setup(p, o) {
    p.drive("height", o.height ?? 1, { k: 0.8, c: 1.6 }, () => {});
  },
  update(p, dt, t) {
    if (!close(p, 120)) return false;
    const w = windYaw() - p.root.rotation.y,
      g = gust(p, t),
      up = 1.2 + p.heightNow * 7.6 + 0.7 * p.heightNow * Math.sin(t * 0.8) + 0.3 * Math.sin(t * 1.7),
      out = 2.2 + 4.2 * p.heightNow + 0.6 * Math.sin(t * 0.5),
      side = (1.6 * Math.sin(t * 0.43) + 0.7 * Math.sin(t * 1.1)) * p.heightNow,
      k = p.j.kite,
      l = p.j.line;
    k.position.set(Math.sin(w) * out + Math.cos(w) * side, up, Math.cos(w) * out - Math.sin(w) * side);
    k.rotation.set(0.45 + 0.1 * Math.sin(t * 2.1), w + Math.PI + 0.12 * side, -0.16 * side + 0.05 * Math.sin(t * 3.3) * g, "YXZ");
    // The line runs from the peg to the kite
    const dx = k.position.x - l.position.x,
      dy = k.position.y - l.position.y,
      dz = k.position.z - l.position.z,
      L = Math.hypot(dx, dy, dz);
    l.scale.set(1, L, 1);
    l.rotation.set(Math.acos(dy / L), Math.atan2(dx, dz), 0, "YXZ");
    return true;
  },
};
PROPS.picnic = vane("flag", 25);
// Campfire: burn 0..1.
PROPS.campfire = {
  setup(p, o) {
    p.lamp(0, "#ff6a24", 0);
    p.drive("burn", o.burn ?? 0, { k: 6, c: 4 }, (v) => {
      p.j.flame.scale.set(0.55 + 0.45 * v, v, 0.55 + 0.45 * v).multiplyScalar(v < 0.02 ? 0 : 1);
      p.lamp(0, null, v * 1.3);
    });
  },
  update(p, dt, t) {
    if (p.burnNow < 0.02 || !close(p, 50)) return false;
    const v = p.burnNow,
      f = 1 + 0.08 * Math.sin(t * 11) + 0.06 * Math.sin(t * 17.3);
    p.j.flame.scale.set(0.55 + 0.45 * v, v * f, 0.55 + 0.45 * v);
    p.lamp(0, null, v * (1.1 + 0.25 * Math.sin(t * 7.1) + 0.15 * Math.sin(t * 13)));
    return true;
  },
};
// Balloon: string (metres, 0.3..4); free() lets go: it sails off and is gone when p.gone is true.
PROPS.balloon = {
  margin: 1.5,
  setup(p, o) {
    p.string = o.string ?? 1.2;
    p.free = () => (p.loose = 0.01);
    p.back = () => ((p.loose = 0), (p.gone = false), (p.shown = true));
  },
  update(p, dt, t) {
    if (!close(p, 60) || p.gone) return false;
    const b = p.j.balloon,
      l = p.j.line,
      g = gust(p, t),
      a = 0.16 * Math.sin(t * 0.9 + p.seed) + 0.1 * g,
      c = 0.14 * Math.sin(t * 0.7 + p.seed * 2);
    if (p.loose) p.loose += dt;
    const up = p.loose ? p.loose * p.loose * 0.9 + p.loose * 0.6 : 0;
    b.position.set(Math.sin(a) * p.string, 0.08 + p.string + up, Math.sin(c) * p.string);
    b.rotation.set(c * 0.8, 0, -a * 0.8);
    l.position.y = 0.08 + up;
    l.scale.y = p.string;
    l.rotation.set(c, 0, -a);
    if (up > 60) (p.gone = true), (p.shown = false);
    return true;
  },
};
PROPS.wheelbarrow = {
  setup(p) {
    p.drive("roll", 0, { k: 200, c: 28, min: -1e6, max: 1e6 }, (v) => (p.j.wheel.rotation.x = v));
  },
};
// Treasure chest: open 0..1; the gold begins to shine.
PROPS.treasure_chest = {
  setup(p, o) {
    p.lamp(0, "#ffc24a", 0);
    p.drive("open", o.open ?? 0, { k: 38, c: 6.5 }, (v) => {
      p.j.lid.rotation.x = -clamp(v, -0.02, 1.2) * 1.9;
      p.lamp(0, null, clamp(v, 0, 1) * 0.75);
    });
  },
};
// Jar of stardust: fill 0..1, glow 0..1.
PROPS.star_jar = {
  setup(p, o) {
    p.lamp(0, "#ffd86a", 0.5);
    p.drive("fill", o.fill ?? 1, { k: 30, c: 7 }, (v) => p.j.stars.scale.set(v > 0.01 ? 1 : 0, Math.max(0.02, v), v > 0.01 ? 1 : 0));
    p.drive("glow", o.glow ?? 0.5, { k: 40, c: 10 }, (v) => p.lamp(0, null, v * 1.4));
  },
};

// --- December ----------------------------------------------------------------------------------
// Christmas tree: candles null (by themselves in the dark) or 0..1, star 0..1.
PROPS.christmas_tree = {
  setup(p, o) {
    p.lamp(1, "#ffc864", null).lamp(2, "#ffd860", 0.35);
    p.drive("star", o.star ?? 0.35, { k: 12, c: 6 }, (v) => p.lamp(2, null, v * 1.5));
    Object.defineProperty(p, "candles", { get: () => p.wax ?? null, set: (v) => p.lamp(1, null, (p.wax = v)) });
    if (o.candles !== undefined) p.candles = o.candles;
  },
};
// Snowman: wave 0..1, hat 0..1 (lifts it politely).
PROPS.snowman = {
  setup(p) {
    p.drive("wave", 0, { k: 30, c: 7 }, () => {});
    p.drive("hat", 0, { k: 60, c: 9 }, (v) => {
      p.j.hat.position.y = p.j.hat.userData.rest.y + v * 0.16;
      p.j.hat.rotation.z = v * 0.35;
    });
  },
  update(p, dt, t) {
    if (!close(p, 30)) return false;
    p.j.armL.rotation.z = p.waveNow * (0.35 + 0.4 * Math.sin(t * 9));
    p.j.head.rotation.set(0.03 * Math.sin(t * 0.9), 0.14 * Math.sin(t * 0.4), 0.05 * Math.sin(t * 0.7) + 0.1 * p.waveNow);
    return true;
  },
};
// Kransekage: eaten 0..12, from the lowest ring up. The tower drops a step, wobbles, and is still a tower.
PROPS.kransekage = {
  setup(p, o) {
    const N = 12,
      H = 0.04;
    p.drive("eaten", o.eaten ?? 0, { k: 150, c: 10, max: N }, (v, s) => {
      for (let i = 0; i < N; i++) {
        const j = p.j[`r${i}`];
        j.position.y = j.userData.rest.y - H * Math.min(v, i);
        j.scale.setScalar(Math.max(0.001, clamp(i + 1 - v)));
        j.rotation.z = s * 0.006 * Math.max(0, i - v);
        j.position.x = -j.rotation.z * H * Math.max(0, i - v) * 0.5;
      }
      const f = p.j.flag;
      f.position.y = f.userData.rest.y - H * Math.min(v, N);
      f.rotation.z = s * 0.006 * (N - v);
    });
  },
};
// A bucket of rockets: jiggle(v) when one of them leaves.
PROPS.rockets = {
  setup(p) {
    p.shaking = 0;
    p.jiggle = (v = 1) => (p.shaking = v);
  },
  update(p, dt, t) {
    if (!p.shaking) return false;
    p.shaking = Math.max(0, p.shaking - dt * 1.8);
    p.j.root.rotation.z = Math.sin(t * 41) * 0.05 * p.shaking;
    p.j.root.rotation.x = Math.sin(t * 33) * 0.04 * p.shaking;
    return true;
  },
};
// Advent wreath: candles 0..4, how many are lit.
PROPS.advent_wreath = {
  setup(p, o) {
    let n = 0;
    Object.defineProperty(p, "candles", {
      get: () => n,
      set(v) {
        n = clamp(Math.round(v), 0, 4);
        for (let i = 0; i < 4; i++) p.lamp(i + 1, "#ffc864", i < n ? 1 : 0);
      },
    });
    p.candles = o.candles ?? 0;
  },
};

// --- The nose ----------------------------------------------------------------------------------
// When Holgers Høj stands up there is no cave any more: it was his nose! What lay around it slides into
// the hole he leaves behind, under the dust of the crack, and is back when he has lain down again.
PROPS.nose_cave = {
  placed(p) {
    p.homeY = p.root.position.y;
    p.sunk = 0;
  },
  update(p) {
    if (p.homeY === undefined || (!G.uHillOn.value && !p.sunk)) return false;
    const e = G.uHill.value.elements,
      { x, z } = p.root.position,
      lift = G.uHillOn.value ? e[1] * x + e[5] * p.homeY + e[9] * z + e[13] - p.homeY : 0,
      sunk = smooth(0.25, 2.1, lift);
    if (sunk === p.sunk) return false;
    p.sunk = sunk;
    p.root.position.y = p.homeY - 8 * sunk;
    p.shown = sunk < 1;
    return true;
  },
};

// --- Where the grass has to go -----------------------------------------------------------------
// Circles [x, z, r] in the prop's own space, cleared of blades when it is put down out of doors.
for (const [id, mow] of Object.entries({
  nose_cave: [[0, 2.7, 1.3], [0, 1.5, 1.5], [0, 0.3, 1.4], [0, -0.8, 1.1]],
  well: [[0, 0, 1.05]],
  campfire: [[0, 0, 1.0]],
  picnic: [[0, 0, 1.35]],
  spring_basin: [[0, 0, 2.6]],
  bog_stage: [[0, 0, 6.2]],
  ruin: [[0, 0, 5.8]],
  swing: [[0, 0, 0.9]],
  seesaw: [[-1.5, 0, 0.6], [1.5, 0, 0.6]],
  henhouse: [[0, 0.6, 0.9]],
  sandcastle: [[0, 0, 1.0]],
  icecream_cart: [[0, 0.2, 1.5], [0.2, 2.3, 2.3], [-1.9, 1.5, 1.3], [2.0, 1.3, 1.2], [0.6, 4.6, 1.5], [1.0, 6.4, 1.2]], // where the queue stands
  christmas_tree: [[0, 0, 1.4]],
  chair: [[0, 0, 0.5]],
  kransekage: [[0, 0, 0.6]],
  rockets: [[0, 0, 0.35]],
  gate: [[0, 0, 2.2], [0, 1.6, 1.8], [0, -1.6, 1.8]],
}))
  (PROPS[id] ??= {}).mow = mow;

// Things that lie flat follow the slope they are put down on (half their width).
for (const [id, lay] of Object.entries({ picnic: 1, sled: 0.8, campfire: 0.8, sandcastle: 0.9, wheelbarrow: 0.6, treasure_chest: 0.4, crate: 0.3 })) (PROPS[id] ??= {}).lay = lay;

// How far above the water around it something at least has to stand (its origin).
(PROPS.spring_basin ??= {}).dry = -0.2;

// --- Out at sea --------------------------------------------------------------------------------
// The world's biggest vacuum cleaner has a file of its own: src/world/storsuger.js.
PROPS.storsuger = { late: () => import("./storsuger.js").then((m) => m.STORSUGER) };

/**
 * The headquarters of the monster catchers, which looks like a muffin. open (door) and peep (the hatch in it) 0..1;
 * alarm 0..1: how much the cherry blinks. watch = {x, z} | null: what the periscope looks at; duck 0..1 pulls it in.
 */
PROPS.hq = {
  margin: 1.1,
  setup(p) {
    p.drive("open", 0, { k: 34, c: 8.5 }, (v) => {
      p.j.door.rotation.y = -v * 1.9;
      p.bar("door", v < 0.5);
      p.lamp(8, null, smooth(0.02, 0.4, v)); // the room behind it
    });
    p.drive("peep", 0, { k: 160, c: 15 }, (v) => (p.j.slot.position.x = p.j.slot.userData.rest.x + v * 0.345));
    p.drive("duck", 0, { k: 90, c: 11 }, (v) => (p.j.scope.position.y = p.j.scope.userData.rest.y - v * 1.02));
    p.board = pendulum(p, "sign", "x", { length: 0.6, damp: 0.25, wind: 0.5 });
    p.knock = (v = 3) => p.board.push(v);
    ["#ffd23a", "#49cdee", "#fff2d8", "#7fe05a", "#ff8a5a"].forEach((c, i) => p.lamp(1 + i, c, null));
    p.lamp(6, "#ff1f3c", 0).lamp(8, "#c98a4c", 0);
    p.alarm = 0;
    p.yaw = 0;
  },
  update(p, dt, t) {
    if (!close(p, 160)) return false;
    // The cherry glows a little at night. When somebody has seen a monster, it blinks: two quick ones, and a rest
    const k = (t * 0.9) % 1,
      flash = Math.max(smooth(0.0, 0.06, k) * (1 - smooth(0.1, 0.24, k)), smooth(0.28, 0.34, k) * (1 - smooth(0.38, 0.58, k)));
    p.flash = p.alarm * flash;
    p.lamp(6, null, 0.2 * G.uNight.value + p.flash * 1.5);
    if (!close(p, 60)) return false;
    p.board.step(dt, t);
    const w = p.watch,
      e = p.root.position,
      want = w ? Math.atan2(w.x - e.x, w.z - e.z) - p.root.rotation.y : 1.9 * Math.sin(t * 0.23) + 0.5 * Math.sin(t * 0.61 + 1);
    let d = (want - p.yaw) % (Math.PI * 2);
    if (d > Math.PI) d -= Math.PI * 2;
    if (d < -Math.PI) d += Math.PI * 2;
    p.yaw += d * Math.min(1, dt * (w ? 4 : 1.2));
    p.j.scope.rotation.y = p.yaw;
    p.j.cherry.rotation.z = 0.05 * p.alarm * Math.sin(t * 21) * flash;
    return true;
  },
};
