// The kitchen over the shop: pancakes one makes oneself, in the shape one likes best, and a fridge somebody has moved into.
import * as THREE from "three";
import { toyMaterial, paintGeo, mergeToys } from "../game/brush.js";
import { item, become, toss } from "../game/items.js";
import { strokes } from "./care.js";
import { beat, over, until, all, v3, clamp, damp, lerp, smooth, ease, TILE, TAU } from "./kit.js";

const P = paintGeo,
  lathe = (pts, seg = 28) => new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(x, y)), seg),
  ball = (r, x = 0, y = 0, z = 0, sx = 1, sy = 1, sz = 1) => new THREE.SphereGeometry(r, 18, 14).scale(sx, sy, sz).translate(x, y, z);
/** The middle of the frying pan, and how big a pancake gets. */
const PAN = [-6.43, 0.937, -0.7],
  SIZE = 0.114,
  STOOL = 0.414,
  CEILING = 2.675;

// --- Pancakes ----------------------------------------------------------------------------------------------------------------
const N = 72,
  bump = (a, at, w) => Math.max(0, 1 - Math.abs(Math.atan2(Math.sin(a - at), Math.cos(a - at))) / w);
/** From an outline to "how far is it to the edge in this direction". */
function polar(points) {
  return (a) => {
    const c = Math.cos(a),
      s = Math.sin(a);
    let far = 0.2;
    points.forEach(([x0, y0], i) => {
      const [x1, y1] = points[(i + 1) % points.length],
        dx = x1 - x0,
        dy = y1 - y0,
        det = dx * s - dy * c;
      if (Math.abs(det) < 1e-9) return;
      const u = (y0 * c - x0 * s) / det,
        r = (x0 + dx * u) * c + (y0 + dy * u) * s;
      if (u >= 0 && u <= 1 && r > far) far = r;
    });
    return far;
  };
}
const heart = polar(
  Array.from({ length: 80 }, (_, i) => {
    const t = (i / 80) * TAU;
    return [Math.sin(t) ** 3 * 1.02, (13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t)) / 15.5 + 0.12];
  }),
);
/** What a pancake can look like: how far out the edge is, by the angle; 90 degrees is up. */
export const SHAPES = {
  hjerte: heart,
  stjerne: (a) => {
    const k = (((a - TAU / 4) / TAU) * 5 - Math.floor(((a - TAU / 4) / TAU) * 5)) * 2 - 1;
    return 0.56 + 0.56 * Math.abs(k) ** 1.5;
  },
  kat: (a) => 0.84 + 0.4 * bump(a, TAU * 0.25 - 0.62, 0.36) + 0.4 * bump(a, TAU * 0.25 + 0.62, 0.36),
};
const RAW = new THREE.Color("#fbe7ae"),
  GOLD = new THREE.Color("#e6a549"),
  BROWN = new THREE.Color("#a65f28"),
  EDGE = new THREE.Color("#f7dc9c"),
  tint = new THREE.Color(),
  RHO = [0.3, 0.56, 0.78, 0.92, 1],
  HIGH = [1, 1, 0.98, 0.84, 0.5];

export class Pancake {
  constructor(shape) {
    this.name = shape;
    this.shape = SHAPES[shape];
    const n = (1 + N * RHO.length) * 2,
      idx = [];
    this.geo = new THREE.BufferGeometry();
    this.geo.setAttribute("position", new THREE.BufferAttribute(new Float32Array(n * 3), 3));
    this.geo.setAttribute("normal", new THREE.BufferAttribute(new Float32Array(n * 3), 3));
    this.geo.setAttribute("aCol", new THREE.BufferAttribute(new Float32Array(n * 4), 4));
    const half = n / 2,
      at = (side, i, k) => side * half + 1 + i * N + (k % N);
    for (let k = 0; k < N; k++) {
      idx.push(0, at(0, 0, k), at(0, 0, k + 1), half, at(1, 0, k + 1), at(1, 0, k));
      for (let i = 0; i + 1 < RHO.length; i++) {
        const [a, b, c, d] = [at(0, i, k), at(0, i, k + 1), at(0, i + 1, k), at(0, i + 1, k + 1)];
        idx.push(a, c, d, a, d, b);
        const [e, f, g, h] = [a + half, b + half, c + half, d + half];
        idx.push(e, h, g, e, f, h);
      }
      const [a, b] = [at(0, RHO.length - 1, k), at(0, RHO.length - 1, k + 1)];
      idx.push(a, a + half, b + half, a, b + half, b);
    }
    this.geo.setIndex(idx);
    this.geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 0.4);
    this.mesh = new THREE.Mesh(this.geo, toyMaterial());
    this.mesh.renderOrder = 30;
    const s = new THREE.Mesh(this.geo, this.mesh.material);
    s.layers.set(2);
    s.castShadow = true;
    this.mesh.add(s);
    this.poured = 0; // 0..1 the batter draws the outline, once round
    this.top = 0; // how brown the upper side is, and the lower one
    this.low = 0;
    this.droop = 0; // the edge hangs down
    this.bites = [];
    this.redraw();
  }
  /** How far it is to the edge in this direction: only as far as the batter has come, and not where somebody has been. */
  edge(a) {
    const round = (((a - TAU / 4) % TAU) + TAU) % TAU;
    let r = this.shape(a) * smooth(0, 1, clamp((this.poured * 1.3 - (round / TAU) * 1) / 0.3));
    for (const b of this.bites) {
      const along = b.x * Math.cos(a) + b.y * Math.sin(a),
        off = b.x * b.x + b.y * b.y - along * along;
      if (along > 0 && off < b.r * b.r) r = Math.min(r, along - Math.sqrt(b.r * b.r - off) * (1 - 0.08 * Math.sin(a * 40)));
    }
    return Math.max(0.03, r);
  }
  redraw() {
    const { position, aCol, normal } = this.geo.attributes,
      half = position.count / 2,
      T = 0.017;
    for (let side = 0; side < 2; side++) {
      const cook = side ? this.low : this.top,
        put = (i, x, y, rho, h) => {
          const r2 = x * x + y * y,
            spots = clamp(0.5 + 0.5 * Math.sin(x * 9 + 2 * Math.sin(y * 7 + side)) * Math.sin(y * 11 + 1.7 * Math.sin(x * 6)) + 0.25 * Math.sin(x * 23 + y * 17));
          position.setXYZ(i, x * SIZE, (side ? 0.002 * rho ** 8 : T * h) - this.droop * r2 * SIZE * 0.62, -y * SIZE);
          tint.copy(GOLD).lerp(BROWN, spots * 0.75 * smooth(1, 0.7, rho));
          tint.lerp(RAW, 1 - cook).lerp(EDGE, smooth(0.86, 1, rho) * 0.75);
          aCol.setXYZW(i, tint.r, tint.g, tint.b, 0);
        };
      put(side * half, 0, 0, 0, 1);
      for (let k = 0; k < N; k++) {
        const a = (k / N) * TAU,
          r = this.edge(a);
        RHO.forEach((rho, i) => put(side * half + 1 + i * N + k, Math.cos(a) * r * rho, Math.sin(a) * r * rho, rho, HIGH[i]));
      }
    }
    position.needsUpdate = aCol.needsUpdate = true;
    this.geo.computeVertexNormals();
    normal.needsUpdate = true;
  }
  /** Turned over: what was below is above. All the shapes are the same from the back. */
  turned() {
    [this.top, this.low] = [this.low, this.top];
    this.redraw();
  }
  bite(x, y, r = 0.42) {
    this.bites.push({ x, y, r });
    this.redraw();
  }
}

// --- What one needs for them -------------------------------------------------------------------------------------------------
const make = (list) => {
  const m = new THREE.Mesh(mergeToys(list), toyMaterial()),
    s = new THREE.Mesh(m.geometry, m.material);
  m.renderOrder = 30;
  s.layers.set(2);
  s.castShadow = true;
  m.add(s);
  return m;
};
const bowl = () =>
  make([
    P(lathe([[0.001, 0], [0.045, 0], [0.052, 0.008], [0.092, 0.04], [0.112, 0.086], [0.118, 0.098], [0.112, 0.101], [0.104, 0.092], [0.084, 0.046], [0.04, 0.014], [0.001, 0.012]], 34), "#f4ead2"),
    P(new THREE.TorusGeometry(0.1, 0.0062, 8, 40).rotateX(Math.PI / 2).scale(1, 0.7, 1).translate(0, 0.056, 0), "#3f8fd6"),
    P(new THREE.TorusGeometry(0.108, 0.0045, 8, 40).rotateX(Math.PI / 2).scale(1, 0.7, 1).translate(0, 0.072, 0), "#e2503f"),
  ]);
const egg = () => make([P(new THREE.SphereGeometry(0.036, 20, 16).scale(1, 1.28, 1), "#e9bb8c")]);
const shell = (s) => make([P(new THREE.SphereGeometry(0.036, 18, 8, 0, TAU, s > 0 ? 0 : Math.PI / 2, Math.PI / 2).scale(1, 1.28, 1), "#e9bb8c"), P(new THREE.CircleGeometry(0.034, 18).rotateX((s * Math.PI) / 2).translate(0, -0.004 * s, 0), "#fff4e2")]);
const yolk = () => make([P(ball(0.024, 0, 0, 0, 1, 0.7, 1), "#ffb52e")]);
const whisk = () =>
  make([
    P(new THREE.CylinderGeometry(0.011, 0.014, 0.15, 12).translate(0, 0.02, 0), "#e2503f"),
    P(ball(0.015, 0, 0.097), "#f0c04a"),
    ...[0, 1, 2, 3].map((k) => P(new THREE.TorusGeometry(0.031, 0.0021, 6, 26).scale(1, 1.75, 1).rotateY((k * Math.PI) / 4).translate(0, -0.103, 0), "#dfe5ea")),
  ]);
const plate = () => make([P(lathe([[0.001, 0], [0.07, 0], [0.076, 0.005], [0.128, 0.016], [0.133, 0.02], [0.126, 0.021], [0.074, 0.01], [0.001, 0.009]], 40), "#fffaf0"), P(new THREE.TorusGeometry(0.114, 0.0035, 6, 44).rotateX(Math.PI / 2).scale(1, 0.6, 1).translate(0, 0.0175, 0), "#3f8fd6")]);

/** What is in the bowl: flour, with yolks in it, and stripes for as long as one has not stirred enough. */
class Batter {
  constructor() {
    const g = new THREE.RingGeometry(0.001, 0.098, 40, 6).rotateX(-Math.PI / 2);
    this.mesh = new THREE.Mesh(P(g, "#ffffff"), toyMaterial());
    this.mesh.renderOrder = 30;
    this.k = 0;
    this.redraw(0);
  }
  redraw(k) {
    const p = this.mesh.geometry.attributes.position,
      c = this.mesh.geometry.attributes.aCol;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i),
        z = p.getZ(i),
        r = Math.hypot(x, z) / 0.098,
        swirl = 0.5 + 0.5 * Math.sin(Math.atan2(z, x) * 3 + r * 7),
        m = smooth(0, 1, clamp(k * 1.6 - swirl * 0.6));
      tint.set("#fffaf0").lerp(RAW, m);
      c.setXYZW(i, tint.r, tint.g, tint.b, 0);
      p.setY(i, 0.012 * (1 - r) * (1 - k) + 0.004 * swirl * (1 - k));
    }
    p.needsUpdate = c.needsUpdate = true;
    this.mesh.geometry.computeVertexNormals();
  }
}

/** Where the lens is when pancakes are in the air. */
const FLIP = { cam: [-6.42, 1.16, 0.86], look: [-6.02, 1.24, -0.72], fov: 58, blur: 0.15, tall: { cam: [-6.42, 1.2, 1.15], look: [-6.03, 1.28, -0.72], fov: 50 } };
/** Berries on top: [x, y, which]. Whoever takes the bite gets the berry. */
const BERRIES = {
  hjerte: [[0, 0.1, "strawberry"], [-0.42, 0.42, "blue"], [0.42, 0.42, "blue"]],
  stjerne: [[0, 0.02, "strawberry"], ...[0, 1, 2, 3, 4].map((k) => [0.7 * Math.cos((k / 5 + 0.25) * TAU), 0.7 * Math.sin((k / 5 + 0.25) * TAU), "blue"])],
  kat: [[-0.33, 0.16, "blue"], [0.33, 0.16, "blue"], [0, -0.12, "rasp"], [-0.16, -0.36, "sauce", 0.5], [0.16, -0.36, "sauce", -0.5], [-0.62, -0.14, "sauce", -0.16], [-0.6, -0.3, "sauce", 0.16], [0.62, -0.14, "sauce", 0.16], [0.6, -0.3, "sauce", -0.16]],
};
const berry = (kind) =>
  kind === "strawberry"
    ? item("strawberry", 0.62)
    : make([kind === "blue" ? P(new THREE.SphereGeometry(0.0155, 16, 12).scale(1, 0.9, 1).translate(0, 0.012, 0), "#3a4a9c") : kind === "rasp" ? P(new THREE.IcosahedronGeometry(0.0165, 1).scale(1.15, 0.8, 0.9).translate(0, 0.011, 0), "#e0405f") : P(new THREE.CapsuleGeometry(0.0036, 0.036, 4, 8).rotateZ(Math.PI / 2).scale(1, 0.5, 1).translate(0, 0.002, 0), "#6a3a22")]);
/** Tilted forwards, with the ears (or whatever it has) at the back. */
const TIP = new THREE.Quaternion().setFromEuler(new THREE.Euler(0.36, 0, 0));

export class Kitchen {
  constructor(house) {
    this.house = house;
    this.g = house.g;
    this.stage = house.stage;
    house.add("cook", { icon: "pancake", label: "Pandekager", run: () => this.stage.play(this.pancakes()) });
    house.add("fridge", { r: 0.8, icon: "fridge", label: "Køleskab", run: () => this.stage.play(this.fridge()) });
  }
  sfx(id, o) {
    return this.g.audio.sfx(id, o);
  }
  *pancakes() {
    const { g, stage: s, house } = this,
      h = g.hero,
      m = g.muffin,
      pan = s.room.j.griddle,
      rest = pan.position.clone(),
      her = house.asleep ? null : house.mormor,
      first = !g.did("hus_pandekage"),
      stool = s.put(item("stool", 0.9), -5.8, 0, -0.7),
      B = s.put(bowl(), 0, 0, 0),
      batter = new Batter(),
      hands = { L: v3(0, 0, 0), R: v3(0, 0, 0) },
      at = v3(-6.03, 0.82, -0.7), // where the bowl is held
      grip = v3(0.262, 0.05, 0.056);
    let hold = "bowl",
      tilt = 0,
      lift = 0,
      turned = -1.35, // the handle of the pan is out of the way of the bowl
      right = null;
    B.add(batter.mesh);
    batter.mesh.position.y = 0.056;
    s.off.push(() => (pan.position.copy(rest), pan.rotation.set(0, 0, 0)));
    s.frame({ hero: [-5.8, -0.7, -Math.PI / 2, STOOL], muffin: [-5.42, -0.18, -1.9], cam: [-6.6, 1.52, 0.42], look: [-5.98, 0.97, -0.72], fov: 47, still: true, tall: { cam: [-6.62, 1.78, 0.66], look: [-5.96, 0.9, -0.74], fov: 44 } });
    h.feel("happy");
    h.stoop = 0.12;
    h.lookAt(() => (hold === "pan" ? null : B.position));
    m.actor.lookAt(() => h.pos);
    s.each((dt) => {
      B.position.copy(s.at(at.x, at.y, at.z));
      B.rotation.z = tilt;
      pan.position.y = rest.y + lift;
      pan.rotation.set(0, turned, -lift * 1.6);
      const o = s.room.origin;
      if (hold === "bowl") {
        const side = (z) => v3(0.02, 0.066, z * 0.115).applyEuler(B.rotation).add(B.position);
        hands.L.copy(side(1));
        if (!right) hands.R.copy(side(-1));
      } else if (hold === "pan") hands.L.set(o.x + pan.position.x + grip.x, o.y + pan.position.y + grip.y + grip.x * pan.rotation.z, o.z + pan.position.z + grip.z);
      if (right) hands.R.lerp(right, 1 - Math.exp(-22 * dt));
    });
    h.hand("L", () => hands.L).hand("R", () => hands.R);
    if (her && g.tally("sp_mad") === 1 && first) g.tell("hus_pa_7", { actor: her.actor, prio: 1 });
    yield beat(g, 0.5);

    // Two eggs
    const over_ = s.at(at.x, at.y + 0.2, at.z),
      rim = s.at(at.x + 0.02, at.y + 0.125, at.z - 0.1);
    yield* strokes(g, {
      n: 2,
      icon: "egg",
      label: "Knæk!",
      gap: 0.8,
      stroke: (i) => g.sched.run(this.egg(i, { over: over_, rim, bowl: B, aim: (q) => (right = q) })),
    });
    yield beat(g, 0.95);

    // Round and round
    const W = s.put(whisk()),
      turn = s.glide(0, 6),
      mid = s.at(at.x, at.y + 0.2, at.z);
    s.each(() => {
      if (!W.visible) return;
      const q = v3(Math.cos(turn.v) * 0.045, 0, Math.sin(turn.v) * 0.045);
      right = v3(mid.x + q.x * 0.6, mid.y + 0.012 * Math.sin(turn.v * 2), mid.z + q.z * 0.6);
      W.position.copy(hands.R);
      const tip = v3(B.position.x + q.x, B.position.y + 0.07, B.position.z + q.z).sub(W.position).normalize();
      W.quaternion.setFromUnitVectors(v3(0, -1, 0), tip);
      batter.mesh.rotation.y = -turn.v * 0.6;
    });
    yield* strokes(g, {
      n: 5,
      icon: "whisk",
      label: "Rør!",
      gap: 0.42,
      stroke: (i) => {
        turn.to += TAU * 1.2;
        this.sfx(["whisk_1", "whisk_2", "whisk_3"][i % 3], { pos: B.position, rate: 1 + i * 0.03 });
        batter.redraw((i + 1) / 5);
        for (const y of this.yolks ?? []) y.scale.setScalar(Math.max(0.01, 1 - (i + 1) * 0.3));
        if (i < 2) g.fx.puff(v3(B.position.x, B.position.y + 0.12, B.position.z), { color: "#fffdf6", n: 7 - i * 3, size: 0.13, speed: 0.4, up: 0.5 });
        if (i === 0) m.actor.gesture?.("shake");
      },
    });
    yield beat(g, 0.4);
    W.visible = false;
    right = null;
    for (const y of this.yolks ?? []) y.removeFromParent();
    this.yolks = null;

    // Which one shall it be?
    m.hop(3);
    g.tell("hus_pa_1", { actor: m.actor });
    const names = Object.keys(SHAPES),
      shape = names[yield* g.ui.choose([{ icon: "heart", text: "Hjerte" }, { icon: "star", text: "Stjerne" }, { icon: "cat", text: "Kat" }])];
    const C = new Pancake(shape),
      cake = s.put(C.mesh),
      pour = make([P(new THREE.CylinderGeometry(0.0065, 0.009, 1, 10).translate(0, 0.5, 0), "#fbe7ae")]),
      up = v3(0.43, 0, -0.9),
      yaw = Math.atan2(-up.x, -up.z); // the shape points away from the eye
    cake.visible = false;
    s.put(pour);
    pour.visible = false;
    const fly = { on: false, pos: v3(0, 0, 0), roll: 0 },
      Yaw = new THREE.Quaternion().setFromAxisAngle(v3(0, 1, 0), yaw),
      Roll = new THREE.Quaternion(),
      Tip = new THREE.Quaternion();
    s.each(() => {
      if (fly.on === "free") return;
      if (!fly.on) cake.position.set(s.room.origin.x + pan.position.x, s.room.origin.y + pan.position.y + 0.012, s.room.origin.z + pan.position.z);
      else cake.position.copy(fly.pos);
      cake.quaternion.copy(Tip.setFromAxisAngle(v3(0, 0, 1), fly.on ? 0 : pan.rotation.z)).multiply(Yaw).multiply(Roll.setFromAxisAngle(v3(0, 0, 1), fly.roll));
    });
    yield* strokes(g, { n: 1, icon: "bowl", label: "Hæld!", stroke: () => {} });
    g.sched.run(over(beat(g, 0.4), (k) => ((tilt = 1.12 * k), at.set(lerp(-6.03, -6.2, k), lerp(0.82, 1.04, k), -0.7)), ease.inOut));
    yield beat(g, 0.36);
    this.sfx("pan_pour", { pos: B.position });
    const fry = this.sfx("pan_sizzle", { loop: true, pos: s.at(...PAN), gain: 0.0 });
    s.off.push(() => fry.stop(0.3));
    fry.setGain?.(0.9);
    cake.visible = pour.visible = true;
    yield* over(beat(g, 1.9), (k) => {
      C.poured = k;
      C.redraw();
      const a = TAU / 4 + Math.min(1, k * 1.25) * TAU,
        r = C.shape(a) * SIZE * 0.55 * smooth(1, 0.84, k),
        x = Math.cos(a) * r,
        y = Math.sin(a) * r,
        q = v3(x, 0, -y).applyQuaternion(Yaw),
        lip = v3(-0.112, 0.09, 0).applyAxisAngle(v3(0, 0, 1), tilt);
      at.set(PAN[0] + q.x - lip.x, 1.04, PAN[2] + q.z);
      const from = s.at(at.x + lip.x, at.y + lip.y, at.z);
      pour.position.set(from.x, s.room.origin.y + PAN[1] + 0.01, from.z);
      pour.scale.set(1, Math.max(0.01, from.y - pour.position.y), 1);
      batter.mesh.scale.setScalar(1 - 0.5 * k);
    });
    pour.visible = false;
    yield* over(beat(g, 0.35), (k) => ((tilt = 1.12 * (1 - k)), at.set(lerp(at.x, -5.98, k), lerp(1.04, 0.86, k), -0.7)));
    g.tell("hus_pa_2");

    // It bubbles, and then it wants to be turned over
    const cook = s.each((dt) => {
      if (fly.on) return;
      const low = Math.min(1, C.low + dt * 0.5);
      if (low - C.low > 0.001 && Math.random() < 0.3) (C.low = low), C.redraw();
      else C.low = low;
      if (Math.random() < dt * 9) {
        const a = Math.random() * TAU,
          r = Math.random() ** 0.5 * SIZE * 0.6;
        g.fx.add({ x: cake.position.x + Math.cos(a) * r, y: cake.position.y + 0.022, z: cake.position.z + Math.sin(a) * r, vy: 0.02, g: 0, life: 0.35, size: 0.026 + Math.random() * 0.02, tile: TILE.ring, color: "#fff3cf", add: 0.1 });
      }
      if (Math.random() < dt * 3) g.fx.puff(cake.position, { color: "#fff8ea", n: 1, size: 0.12, speed: 0.1, up: 0.5 });
    });
    yield beat(g, 0.8);
    B.visible = false;
    hold = "pan";
    h.hand("R", null);
    h.lookAt(() => cake.position);
    m.actor.lookAt(() => cake.position);
    turned = 0;
    s.frame(FLIP);
    // The eye goes along up, and comes down with it
    let shot = g.cam.shot;
    const low = shot.look.y;
    s.each((dt) => {
      if (g.cam.shot === shot) shot.look.y = damp(shot.look.y, low + 0.43 * clamp(cake.position.y - s.room.origin.y - 1.15, 0, 1.5), 9, dt);
    });
    const push = function* () {
      yield* over(beat(g, 0.14), (k) => (lift = -0.05 * k));
      yield* over(beat(g, 0.11), (k) => (lift = lerp(-0.05, 0.07, k)));
      g.sched.run(over(beat(g, 0.3), (k) => (lift = 0.07 * (1 - k)), ease.outBack));
    };
    const flight = function* (to, high, time, turns) {
      const from = fly.pos.copy(cake.position).clone();
      fly.on = true;
      this.sfx("pan_flip", { pos: from, rate: 1.1 - high * 0.12 });
      yield* over(beat(g, time), (k) => {
        fly.pos.lerpVectors(from, to(), k);
        fly.pos.y += 4 * high * k * (1 - k);
        fly.roll = Math.PI * turns * k;
      });
      fly.roll = 0;
      if (turns % 2) C.turned();
    };
    const home = () => v3(s.room.origin.x + pan.position.x, s.room.origin.y + pan.position.y + 0.012, s.room.origin.z + pan.position.z),
      caught = () => {
        fly.on = false;
        lift = -0.03;
        g.sched.run(over(beat(g, 0.3), (k) => (lift = -0.03 * (1 - k)), ease.outBack));
        this.sfx("pan_pour", { pos: cake.position, gain: 0.5, rate: 1.4 }).stop(0.7);
        g.fx.puff(cake.position, { color: "#fff8ea", n: 5, size: 0.2, speed: 0.5, up: 0.4 });
      };
    const throwOnce = () => strokes(g, { n: 1, icon: "vend", label: "Vend!", stroke: () => {} });
    yield* throwOnce();
    yield* push();
    yield* flight.call(this, home, 0.55, 0.85, 1);
    caught();
    h.feel("joy");
    m.cheer();
    g.tell("hus_pa_3", { actor: m.actor });
    yield beat(g, 1.3);

    // The second time it goes a little too high
    if (first || Math.random() < 0.55) {
      const roof = s.at(-5.9, CEILING, -0.32);
      yield* throwOnce();
      yield* push();
      m.actor.lookAt(null);
      yield* flight.call(this, () => roof, 0.25, 0.42, 3);
      this.sfx("pan_splat", { pos: roof });
      g.cam.shake(0.18);
      g.fx.burst(roof, 10, { y: -0.03, tile: TILE.crumb, colors: ["#fbe7ae", "#e6a549"], size: 0.06, speed: 1.4, g: 6, add: 0 });
      h.feel("surprised");
      fry.setGain?.(0.35);
      h.lookAt(() => s.at(PAN[0], PAN[1], PAN[2])); // is it still in there?
      yield beat(g, 0.55);
      yield* g.say("hus_pa_4", { actor: m.actor });
      h.lookAt(() => cake.position);
      this.sfx("pan_peel", { pos: roof });
      yield* over(beat(g, 0.95), (k) => ((C.droop = 1.1 * k * k), C.redraw(), (fly.pos.y = roof.y - 0.05 * k * k)));
      // Whom will it land on?
      const tip = m.actor.j.tip,
        head = () => v3(0, 0, 0).setFromMatrixPosition(tip.matrixWorld);
      s.frame({ cam: [-6.52, 0.86, 0.86], look: [-5.66, 0.75, -0.34], fov: 53, blur: 0.15, tall: { cam: [-6.5, 0.95, 0.95], look: [-5.6, 0.62, -0.28], fov: 48 } });
      m.actor.yaw = -1.05;
      m.held = true;
      yield* over(beat(g, 0.5), (k) => (fly.pos.lerpVectors(roof, head(), k * k), cake.scale.setScalar(1 + 2 * k * k)));
      this.sfx("squish_1", { pos: m.pos });
      C.droop = 1.4;
      C.redraw();
      m.actor.feel("scared");
      fly.on = "free";
      const blind = s.each(() => this.hat(cake, m.actor));
      const p0 = m.pos.clone(),
        run = g.sched.run(over(beat(g, 3.1), (k) => {
          m.pos.set(p0.x + Math.sin(k * TAU * 2) * 0.26, p0.y + Math.abs(Math.sin(k * TAU * 5)) * 0.11, p0.z + (Math.cos(k * TAU * 2) - 1) * 0.16);
          m.actor.yaw = -1.05 + Math.sin(k * TAU * 3) * 0.7;
        }));
      h.feel("joy");
      h.gesture("laugh");
      yield* g.say("hus_pa_5", { actor: m.actor });
      yield* strokes(g, { n: 1, icon: "hand", label: "Tag den!", stroke: () => {} });
      run.cancel?.();
      m.pos.copy(p0);
      blind();
      C.droop = 0;
      C.redraw();
      cake.scale.setScalar(1);
      fly.on = true;
      m.actor.feel("happy");
      this.sfx("pan_peel", { pos: m.pos, rate: 1.5 });
      s.frame(FLIP);
      shot = g.cam.shot;
      yield* flight.call(this, home, 0.35, 0.6, 2);
      caught();
      fry.setGain?.(0.9);
      yield beat(g, 0.7);
    }
    yield* throwOnce();
    yield* push();
    g.fx.ribbon?.(cake.position, "#ffe27a");
    yield* flight.call(this, home, 0.95, 1.15, 5);
    caught();
    C.top = C.low = 1;
    C.redraw();
    this.sfx("stardust_8", { gain: 0.8 });
    g.fx.burst(cake.position, 16, { y: 0.05, tile: TILE.star, color: "#ffe27a", size: 0.12, speed: 1.6, life: 0.8, add: 1 });
    h.feel("joy");
    m.cheer();
    yield beat(g, 1.0);
    cook();
    fry.stop(0.3);
    stool.visible = false;
    hold = null;
    h.hand("L", null).hand("R", null);
    pan.position.copy(rest);
    lift = 0;
    yield* this.eat(C, fly, her);
    g.mark("hus_pandekage");
    g.stats.pancakes = (g.stats.pancakes ?? 0) + 1;
  }
  /** Like a hat that is far too big: it hangs down over the eye. */
  hat(cake, a, size = 3) {
    const m = this.hatM ??= new THREE.Matrix4();
    m.extractRotation(a.j.head.matrixWorld);
    cake.quaternion.setFromRotationMatrix(m).multiply(TIP);
    cake.position.set(0, 0.012, 0.09).applyMatrix4(m).add(new THREE.Vector3().setFromMatrixPosition(a.j.tip.matrixWorld));
    cake.scale.setScalar(size);
  }
  /** Tok, krrk, splup, and the shell flies over the shoulder. */
  *egg(i, { over: up, rim, bowl: B, aim }) {
    const { g, stage: s } = this,
      E = s.put(egg()),
      R = g.hero.j.handR,
      where = v3(0, 0, 0),
      follow = s.each(() => E.position.copy(where.copy(R.userData.rest).normalize().multiplyScalar(0.05).applyMatrix4(R.matrixWorld)));
    E.rotation.z = 0.5;
    aim(up.clone());
    yield beat(g, 0.16);
    aim(rim.clone());
    yield beat(g, 0.15);
    this.sfx(["egg_1", "egg_2"][i % 2], { pos: rim });
    g.cam.shake(0.03);
    aim(up.clone());
    yield beat(g, 0.24);
    E.visible = false;
    follow();
    const halves = [1, -1].map((k) => s.put(shell(k))),
      Y = s.put(yolk());
    Y.position.copy(up).y -= 0.05;
    for (const [k, q] of halves.entries()) q.position.copy(up).x += k ? 0.03 : -0.03;
    const from = Y.position.clone(),
      to = v3(B.position.x + (i ? 0.035 : -0.03), B.position.y + 0.07, B.position.z + (i ? -0.02 : 0.025));
    g.sched.run(over(beat(g, 0.2), (k) => Y.position.lerpVectors(from, to, k * k)));
    (this.yolks ||= []).push(Y);
    yield beat(g, 0.18);
    const back = s.at(-4.9 + 0.3 * i, 0.02, -0.9 - 0.3 * i);
    aim(null);
    yield* all(...halves.map((q, k) => toss(g, q, q.position.clone(), v3(back.x + k * 0.2, back.y, back.z + k * 0.1), { time: 0.55, height: 0.7, spin: 11, keep: false })));
  }
  /** At the table, all of us: a bite for me, a bite for you. */
  *eat(C, fly, M) {
    const { g, stage: s } = this,
      h = g.hero,
      m = g.muffin,
      cake = C.mesh,
      seat = (n) => s.room.spot(n),
      o = s.room.origin,
      dish = [-4.25, 0.646, 0.1],
      D = s.put(plate(), ...dish);
    s.room.show("laid", false);
    s.off.push(() => s.room.show("laid", true));
    fly.on = "free";
    D.scale.setScalar(1.55);
    cake.scale.setScalar(1.62);
    cake.position.copy(s.at(dish[0], dish[1] + 0.018, dish[2]));
    cake.rotation.set(0, 0.1, 0);
    h.feel("happy");
    if (M) {
      const q = seat("seatM");
      M.actor.knitting = 0;
      M.place(q.x, q.z, 0, q.y, "house");
      M.actor.seat = true; // (with a table in front of her she would not find out by herself)
      M.actor.feel("happy");
      M.actor.lookAt(() => cake.position);
      s.off.push(() => ((M.actor.seat = null), this.house.settle()));
    }
    const c = seat("seatC"),
      f = seat("seatF");
    s.frame({
      hero: [c.x - o.x, c.z - o.z, 1.45, 0.42], muffin: [f.x - o.x, f.z - o.z, -1.35, 0.43, true], still: true,
      cam: [-4.3, 1.72, 1.72], look: [-4.25, 0.76, -0.1], fov: 46, blur: 0.15, tall: { cam: [-4.25, 1.95, 5.0], look: [-4.25, 0.86, -0.1], fov: 38 },
    });
    h.gesture("sit", { hold: true });
    h.lookAt(() => cake.position);
    m.actor.lookAt(() => cake.position);
    yield beat(g, 0.5);
    // Berries!
    const top = BERRIES[C.name].map(([x, y, kind, turn = 0], i) => {
      const q = s.put(berry(kind)),
        at = v3(x * SIZE, 0.017, -y * SIZE).applyQuaternion(cake.quaternion).multiplyScalar(1.62).add(cake.position);
      q.rotation.set(0, cake.rotation.y + turn, 0);
      q.position.copy(at).y += 1.2;
      q.visible = false;
      g.sched.run(
        (function* () {
          yield beat(g, 0.07 * i);
          q.visible = true;
          yield* over(beat(g, 0.3), (k) => (q.position.y = at.y + 0.6 * (1 - k * k)));
          if (kind !== "sauce" || i % 2) g.audio.sfx("fluff_1", { pos: at, gain: 0.35, rate: 1.5 + 0.12 * i });
        })(),
      );
      return { q, x, y };
    });
    yield beat(g, 0.45 + 0.07 * top.length);
    const mouths = [
      { a: h, at: () => v3(h.pos.x + 0.2, h.pos.y + 0.46, h.pos.z), bite: [-0.72, 0.1] },
      { a: m.actor, at: () => v3(m.pos.x - 0.16, m.pos.y + 0.3, m.pos.z), bite: [0.78, 0.28] },
      ...(M ? [{ a: M.actor, at: () => v3(M.pos.x, M.pos.y + 0.52, M.pos.z + 0.24), bite: [0.1, 0.78] }] : []),
      { a: h, at: () => v3(h.pos.x + 0.2, h.pos.y + 0.46, h.pos.z), bite: [-0.35, -0.66] },
    ];
    yield* strokes(g, {
      n: mouths.length,
      icon: "fork",
      label: "Spis!",
      gap: 0.85,
      back: false,
      stroke: (i) => {
        const q = mouths[i],
          k = SIZE * 1.62,
          crumb = make([P(new THREE.CylinderGeometry(0.045, 0.045, 0.018, 12), "#e6a549")]),
          from = v3(cake.position.x + q.bite[0] * k, cake.position.y + 0.03, cake.position.z - q.bite[1] * k);
        C.bite(...q.bite, 0.5);
        for (const b of top) if (Math.hypot(b.x - q.bite[0], b.y - q.bite[1]) < 0.56 || i === mouths.length - 1) b.q.visible = false;
        if (i === mouths.length - 1) g.sched.run(over(beat(g, 0.34), (k) => cake.scale.setScalar(Math.max(0.01, 1.62 * (1 - k)))));
        g.sched.run(
          (function* () {
            yield* toss(g, crumb, from, q.at, { time: 0.34, height: 0.22, spin: 5 });
            g.audio.sfx("muffin_munch", { pos: q.at(), gain: 0.9, rate: q.a === h ? 1.15 : q.a === m.actor ? 1 : 0.86 });
            g.fx.burst(q.at(), 8, { y: 0, tile: TILE.crumb, colors: ["#e6a549", "#fbe7ae"], size: 0.05, speed: 0.8, g: 6, add: 0 });
            q.a.feel("joy");
            if (q.a !== h) q.a.gesture?.(q.a === m.actor ? "cheer" : "nod"); // (whoever sits stays sitting)
            if (q.a === m.actor) g.fx.hearts(m.pos, 4, 0.7);
          })(),
        );
      },
    });
    yield beat(g, 1.0);
    if (M) yield* g.say("hus_pa_6", { actor: M.actor, mood: "love" });
    g.fx.hearts(h.pos, 6, 0.9);
    yield beat(g, 0.5);
  }

  // --- The fridge ------------------------------------------------------------------------------------------------------------
  *fridge() {
    const { g, stage: s, house } = this,
      h = g.hero,
      m = g.muffin,
      R = s.room,
      o = R.origin,
      inn = R.spot("fridgeIn"),
      F = house.home.lives?.fnug?.b,
      stand = [-5.62, -1.12],
      face = Math.atan2(stand[0] - (inn.x - o.x), stand[1] - (inn.z - o.z)),
      mist = v3(inn.x + Math.sin(face) * 0.35, inn.y + 0.7, inn.z + Math.cos(face) * 0.35);
    // Seen from in there: dark, until somebody opens
    s.frame({ hero: [...stand, face + Math.PI], muffin: [-5.12, -1.0, face + Math.PI + 0.35], cam: [-6.5, 0.94, -2.01], look: [-5.52, 0.68, -1.02], fov: 56, blur: 0, tall: { cam: [-6.5, 0.94, -2.01], look: [-5.5, 0.66, -1.02], fov: 58 } });
    s.off.push(() => ((R.want.fridge = 0), this.sfx("fridge_close", { pos: inn })));
    const dim = s.glide(0.05, 9);
    s.each(() => (g.engine.post.dim = dim.v));
    h.gesture("give");
    s.see(h);
    m.actor.lookAt(() => g.engine.camera.position);
    yield beat(g, 0.45);
    R.want.fridge = 1;
    dim.to = 1;
    this.sfx("fridge_open", { pos: inn });
    s.each((dt) => {
      if (Math.random() < dt * 14) g.fx.add({ x: mist.x + (Math.random() - 0.5) * 0.5, y: mist.y + (Math.random() - 0.5) * 0.9, z: mist.z + (Math.random() - 0.5) * 0.3, vx: Math.sin(face) * 0.4, vy: -0.25, vz: Math.cos(face) * 0.4, g: 0.1, drag: 0.6, life: 1.6, size: 0.35, grow: 1.4, tile: TILE.puff, color: "#e8f6ff", a: 0.24, add: 0 });
      if (Math.random() < dt * 7) g.fx.add({ x: mist.x + (Math.random() - 0.5) * 0.7, y: mist.y + 0.5, z: mist.z + (Math.random() - 0.5) * 0.5, vx: Math.sin(face) * 0.3, vy: -0.2, vz: Math.cos(face) * 0.3, g: 0, life: 2, size: 0.07, tile: TILE.flake, color: "#ffffff", sway: 0.6, spin: 2 });
    });
    yield beat(g, 0.75);
    h.feel("surprised");
    m.actor.feel("surprised");
    if (F) {
      h.gesture("gasp");
      yield beat(g, 1.1);
      house.visit(F, inn.x - o.x, inn.z - o.z, face, inn.y - o.y, 0.36);
      s.off.push(() => house.home.settle("fnug"));
      F.actor.feel?.("happy");
      s.see(F.actor);
      s.frame({ hero: [-5.05, -1.35, face + Math.PI], muffin: [-4.9, -0.9, face + Math.PI], cam: [-5.47, 1.02, -0.93], look: [-6.21, 0.68, -2.06], fov: 54, blur: 0.2, tall: { cam: [-5.36, 1.06, -0.78], look: [-6.22, 0.7, -2.06], fov: 52 } });
      F.actor.gesture?.("wave");
      yield* g.say("hus_ko_1", { actor: F.actor });
      yield* g.say("hus_ko_2", { actor: F.actor });
    } else {
      h.gesture("shake");
      yield* g.say("hus_ko_3", { mood: "joy" });
    }
    const at = [-5.74, -1.29];
    // There is always an ice cream left
    const ice = s.put(item("ice3", 1.35)),
      from = v3(mist.x, mist.y - 0.1, mist.z),
      hand = () => v3(0, 0, 0).setFromMatrixPosition(h.j.handR.matrixWorld);
    s.frame({ hero: [...at, -0.2], muffin: [-5.12, -1.05, -0.5], cam: [-6.05, 1.05, 0.12], look: [-5.78, 0.72, -1.3], fov: 38, blur: 0.35, tall: { cam: [-6.05, 1.15, 0.3], look: [-5.78, 0.66, -1.3], fov: 40 } });
    s.see(h);
    h.feel("joy");
    h.gesture("ice", { hold: true });
    yield* toss(g, ice, from, () => hand().add(v3(0, 0.12, 0)), { time: 0.55, height: 0.3, spin: 0, keep: true });
    ice.rotation.set(0, 0, 0);
    this.sfx("pip_2", { pos: h.pos, gain: 0.5 });
    let left = 3;
    s.each(() => ice.position.copy(hand()).add(v3(0, 0.12, 0)));
    yield* strokes(g, {
      n: 4,
      icon: "ice",
      label: "Slik",
      gap: 0.6,
      back: false,
      stroke: () => {
        h.gesture("lick");
        if (left > 0) {
          this.sfx(["lick_1", "lick_2"], { pos: h.pos, gain: 0.9 });
          become(ice, `ice${--left}`);
          g.fx.burst(ice.position, 4, { y: 0.05, tile: TILE.drop, colors: ["#f48bb0", "#fbeec4"], size: 0.05, add: 0, g: 5, speed: 0.6 });
          return;
        }
        this.sfx("cone", { pos: h.pos, gain: 0.9 });
        g.fx.burst(ice.position, 12, { y: 0, tile: TILE.crumb, colors: ["#e0a75c", "#b97b38"], size: 0.07, add: 0, g: 6, speed: 0.8 });
        ice.visible = false;
        h.release("ice");
        h.feel("joy");
        h.gesture("cheer");
        g.fx.hearts(h.pos, 7, 1);
        m.cheer();
      },
    });
    yield beat(g, 1.1);
  }
}
