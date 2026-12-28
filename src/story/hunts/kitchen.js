// Everything of iron in the kitchen, and what it does when Magne is near: it flies through the air, says klonk, and stays.
// All of it lies with its back against z = 0 and looks out along +z, so that it can stick to anything round.
import * as THREE from "three";
import { G, shader } from "../../render/globals.js";
import { mergeToys, paintGeo as P } from "../../game/brush.js";
import { sph, lathe, pipe } from "./things.js";
import { clamp, damp, TILE, TAU } from "../kit.js";

const V = THREE.Vector3,
  Q = THREE.Quaternion,
  M = THREE.Matrix4,
  STEEL = "#cfd8df",
  BRASS = "#eab23a",
  up = (g) => g.rotateX(Math.PI / 2), // what was turned on a lathe stands up along +z
  steel = (g, c = STEEL) => P(g, c, 1),
  ring = (r, t, z, seg = 30) => new THREE.TorusGeometry(r, t, 7, seg).translate(0, 0, z);

/** Enamel and steel: the fourth number of the colour says how much of it is a mirror. */
let mat = null;
const shiny = () =>
  (mat ??= shader({
    uniforms: { uZenith: G.uZenith, uHorizon: G.uHorizon },
    side: THREE.DoubleSide,
    vertex: `attribute vec4 aCol; varying vec4 vC; varying vec3 vN, vW; void main(){ vC = aCol; vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; vN = normalize(mat3(modelMatrix) * normal); gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragment: `varying vec4 vC; varying vec3 vN, vW; uniform vec3 uZenith, uHorizon;
      void main(){ vec3 n = normalize(vN), v = normalize(cameraPosition - vW); if (dot(n, v) < 0.0) n = -n;
        float sh = sunShadow(vW, n); vec3 r = reflect(-v, n);
        vec3 env = mix(uGroundCol * 1.2, mix(uHorizon, uZenith, sat(r.y)), smoothstep(-0.15, 0.2, r.y));
        vec3 hard = vC.rgb * (env * 1.15 + uSunCol * 0.34 * sh * sat(dot(n, uSunDir))) + uSunCol * pow(sat(dot(r, uSunDir)), 48.0) * 1.7 * sh + pointLights(vW, n) * vC.rgb;
        vec3 soft = storyLight(vC.rgb, n, v, vW, 1.0, sh, 0.72, vec3(0.0), 0.35) + vC.rgb * 0.45 * kindShade(n);
        gl_FragColor = vec4(applyFog(mix(soft, hard + vC.rgb * 0.35 * kindShade(n), vC.a), vW), 1.0); }`,
  }));

/** A pot: enamel outside, white inside, a red edge and two ears. */
const pot = (col, edge, r, h) => [
  P(up(lathe([[0.001, 0], [r * 0.93, 0], [r, h * 0.12], [r * 1.02, h]], 30)), col),
  P(up(lathe([[r * 0.96, h], [r * 0.93, h * 0.14], [r * 0.85, 0.008], [0.001, 0.008]], 30)), "#fbf5e6"),
  P(ring(r, 0.0065, h), edge),
  ...[1, -1].map((s) => P(pipe([[s * r * 0.98, -0.03, h * 0.72], [s * (r + 0.034), -0.022, h * 0.76], [s * (r + 0.034), 0.022, h * 0.76], [s * r * 0.98, 0.03, h * 0.72]], 0.008, 12), edge)),
];
const lid = (col, r) => [P(up(lathe([[r, 0], [r * 1.02, 0.006], [r * 0.72, 0.026], [0.001, 0.038]], 30)), col), P(ring(r, 0.005, 0.004), "#fbf5e6"), P(sph(0.017, 0, 0, 0.055, 1, 1, 0.8, 12), "#33303a"), P(up(lathe([[0.007, 0.03], [0.007, 0.05]], 8)), "#33303a")];
/** From above it is a spoon; the bowl looks out. */
const spoon = (l, w, col = STEEL) => [
  steel(sph(w, 0, l * 0.5 - w * 1.3, 0.010, 0.86, 1.3, 0.34, 16), col),
  steel(pipe([[0, l * 0.5 - w * 2.45, 0.010], [0, l * 0.12, 0.017], [0, -l * 0.3, 0.010], [0, -l * 0.5, 0.013]], w * 0.19, 14, 6).scale(1.5, 1, 0.8), col),
];
export const MAKE = {
  teaspoon: () => spoon(0.15, 0.019),
  spoon: () => spoon(0.215, 0.027),
  wooden: () => spoon(0.29, 0.03).map((g) => P(g, "#c98a4b", 0)),
  fork: () => [
    steel(pipe([[0, 0.012, 0.012], [0, -0.03, 0.017], [0, -0.075, 0.010], [0, -0.108, 0.012]], 0.0052, 12, 6).scale(1.5, 1, 0.8)),
    steel(sph(0.019, 0, 0.022, 0.011, 1, 1, 0.3, 12)),
    ...[-1.5, -0.5, 0.5, 1.5].map((i) => steel(pipe([[i * 0.0095, 0.028, 0.011], [i * 0.0105, 0.055, 0.015], [i * 0.0105, 0.09, 0.006]], 0.0029, 8, 5))),
  ],
  ladle: () => [
    steel(up(lathe([[0.001, 0], [0.028, 0.004], [0.042, 0.02], [0.046, 0.04]], 20)).translate(0, 0.12, 0)),
    steel(ring(0.046, 0.003, 0.04, 22).translate(0, 0.12, 0)),
    steel(pipe([[0, 0.078, 0.038], [0, 0.02, 0.044], [0, -0.1, 0.03], [0, -0.17, 0.018], [0, -0.182, 0.030]], 0.0062, 18, 6)),
  ],
  whisk: () => [
    steel(pipe([[0, -0.15, 0.02], [0, -0.05, 0.02]], 0.011, 6, 8)),
    ...[0, 1, 2, 3].map((i) => {
      const a = (i / 4) * Math.PI,
        c = Math.cos(a) * 0.036,
        s = Math.sin(a) * 0.036;
      return steel(pipe([[0, -0.05, 0.02], [c * 0.8, 0.03, 0.036 + s * 0.8], [c, 0.075, 0.036 + s], [0, 0.118, 0.036], [-c, 0.075, 0.036 - s], [-c * 0.8, 0.03, 0.036 - s * 0.8], [0, -0.05, 0.02]], 0.0024, 26, 4));
    }),
  ],
  pot: () => pot("#4c9bd8", "#24508a", 0.115, 0.125),
  redpot: () => pot("#e2503c", "#8f2418", 0.145, 0.15),
  /** With the lid on, and that is how it flies. */
  covered: () => [...pot("#6cbf6a", "#2f7a45", 0.125, 0.12), ...lid("#6cbf6a", 0.124).map((g) => g.translate(0, 0, 0.122))],
  lid: () => lid("#e2503c", 0.13),
  pan: () => [
    P(up(lathe([[0.001, 0], [0.112, 0], [0.135, 0.034], [0.129, 0.034], [0.107, 0.007], [0.001, 0.007]], 32)), "#3d3b46"),
    steel(ring(0.132, 0.003, 0.034, 32), "#8d8c99"),
    P(pipe([[0, -0.122, 0.024], [0, -0.17, 0.034], [0, -0.3, 0.043]], 0.0125, 10, 8), "#26242d"),
    steel(ring(0.012, 0.0035, 0.043, 14).translate(0, -0.312, 0)),
  ],
  colander: () => {
    const l = [steel(up(lathe([[0.001, 0], [0.05, 0.003], [0.098, 0.03], [0.128, 0.075], [0.136, 0.105]], 32))), steel(ring(0.136, 0.0055, 0.105, 34)), steel(ring(0.042, 0.005, 0, 20))];
    for (const s of [1, -1]) l.push(steel(pipe([[s * 0.132, -0.03, 0.1], [s * 0.168, -0.022, 0.1], [s * 0.168, 0.022, 0.1], [s * 0.132, 0.03, 0.1]], 0.006, 12)));
    // The holes: dark dots in three rows
    for (const [r, z, n] of [[0.076, 0.0145, 10], [0.106, 0.040, 14], [0.126, 0.072, 16]])
      for (let i = 0; i < n; i++) {
        const a = ((i + (n % 4) * 0.2) / n) * TAU;
        l.push(P(sph(0.0062, Math.cos(a) * r, Math.sin(a) * r, z, 1, 1, 1, 7), "#2f353d"));
      }
    return l;
  },
  kettle: () => [
    P(up(lathe([[0.001, 0], [0.085, 0], [0.105, 0.03], [0.098, 0.08], [0.058, 0.122], [0.03, 0.13], [0.001, 0.138]], 30)), "#f2c32f"),
    P(sph(0.015, 0, 0, 0.15), "#33303a"),
    P(pipe([[0, 0.09, 0.045], [0, 0.135, 0.075], [0, 0.165, 0.118]], 0.017, 10), "#f2c32f"),
    P(pipe([[0, 0.066, 0.115], [0, 0.05, 0.19], [0, -0.03, 0.2], [0, -0.075, 0.105]], 0.0095, 18), "#33303a"),
    P(ring(0.1, 0.004, 0.036), "#b98412"),
  ],
  tray: () => [
    steel(new THREE.CylinderGeometry(1, 1, 1, 6).scale(0.0001, 0.0001, 0.0001)),
    ...[0, 1, 2, 3, 4, 5].flatMap((i) => {
      const x = ((i % 3) - 1) * 0.078,
        y = (i < 3 ? 1 : -1) * 0.04;
      return [steel(up(lathe([[0.001, 0], [0.024, 0], [0.035, 0.032]], 16)).translate(x, y, 0), "#aab6c0"), steel(ring(0.035, 0.0028, 0.032, 18).translate(x, y, 0))];
    }),
    steel(pipe([[-0.118, -0.078, 0.032], [0.118, -0.078, 0.032], [0.122, 0, 0.032], [0.118, 0.078, 0.032], [-0.118, 0.078, 0.032], [-0.122, 0, 0.032], [-0.118, -0.078, 0.032]], 0.006, 44, 6)),
  ],
  key: () => [
    steel(ring(0.03, 0.008, 0.012, 20).translate(0, 0.08, 0), BRASS),
    steel(pipe([[0, 0.052, 0.012], [0, -0.09, 0.012]], 0.0075, 4, 8), BRASS),
    ...[-0.082, -0.058].map((y) => steel(new THREE.BoxGeometry(0.034, 0.014, 0.010).translate(0.018, y, 0.012), BRASS)),
  ],
  bell: () => [
    steel(up(lathe([[0.064, 0], [0.056, 0.012], [0.04, 0.04], [0.034, 0.066], [0.016, 0.084], [0.001, 0.088]], 26)), BRASS),
    steel(ring(0.013, 0.0045, 0.098, 14).rotateX(0), BRASS),
    steel(ring(0.063, 0.004, 0.001, 26), "#b9801f"),
  ],
  horseshoe: () => [steel(pipe([[-0.05, -0.066, 0.01], [-0.066, 0.0, 0.01], [-0.046, 0.06, 0.01], [0, 0.082, 0.01], [0.046, 0.06, 0.01], [0.066, 0.0, 0.01], [0.05, -0.066, 0.01]], 0.0125, 30, 8).scale(1, 1, 0.7), "#8c93a0")],
  belt: () => [
    P(pipe([[-0.24, 0.02, 0.006], [-0.12, -0.02, 0.012], [0, 0.0, 0.008], [0.1, 0.02, 0.012], [0.2, -0.01, 0.006]], 0.017, 30, 8).scale(1, 1, 0.32), "#7a4526"),
    steel(pipe([[0.19, -0.034, 0.01], [0.245, -0.034, 0.01], [0.245, 0.022, 0.01], [0.19, 0.022, 0.01], [0.19, -0.034, 0.01]], 0.0055, 26, 6), BRASS),
  ],
};
/** What says ting, and what says klonk. */
const THIN = new Set(["teaspoon", "spoon", "fork", "whisk", "key", "bell", "belt", "horseshoe", "ladle"]);
/** On a child's head, upside down: what, how big it must be to fit over the hair, and how deep it is. */
const HATS = { pot: [2.6, 0.125], colander: [2.35, 0.105], redpot: [2.05, 0.15] };
export function hat(kind) {
  const [size, deep] = HATS[kind];
  return { kind, size, slot: { joint: "head", p: new V(0, 0.215 + deep * size, -0.045), q: new Q().setFromEuler(new THREE.Euler(Math.PI / 2 - 0.13, 0.05, 0)) } };
}
const geos = {};
export function kitchen(name, scale = 1) {
  const g = (geos[name] ??= mergeToys(MAKE[name]())),
    m = new THREE.Mesh(g, shiny()),
    s = new THREE.Mesh(g, m.material);
  m.renderOrder = 30;
  m.scale.setScalar(scale);
  s.layers.set(2);
  s.castShadow = true;
  s.raycast = () => {};
  m.add(s);
  m.kind = name;
  return m;
}
export const klonk = (g, name, pos, gain = 0.8) =>
  THIN.has(name)
    ? g.audio.sfx(["ting_1", "ting_2"], { pos, gain: gain * 0.9, vary: 0.12, limit: 3 })
    : g.audio.sfx(["klonk_1", "klonk_2", "klonk_3"], { pos, gain, vary: 0.1, limit: 3 });

const Z = new V(0, 0, 1),
  q1 = new Q(),
  q2 = new Q(),
  v1 = new V(),
  v2 = new V(),
  one = new V(1, 1, 1),
  m1 = new M(),
  m2 = new M();
/** A place on something round. `ball`: { joint, at: where its joint is, c, r }, all as it was sculpted; `a`: round it from the front (0) over its left (1.57); `e`: up. */
export function place(ball, a, e = 0, roll = 0, out = 0) {
  const n = new V(Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e)),
    [x, y, z] = ball.r,
    p = new V(n.x * x, n.y * y, n.z * z),
    q = new V(n.x / x, n.y / y, n.z / z).normalize(); // straight out from the skin
  p.addScaledVector(q, out);
  // The long way of it points up, as far as the slope allows
  const Y = new V(0, 1, 0).addScaledVector(q, -q.y);
  if (Y.lengthSq() < 1e-3) Y.set(0, 0, -1);
  Y.normalize();
  const X = new V().crossVectors(Y, q);
  return { joint: ball.joint, p: p.add(new V(...ball.c)).sub(new V(...ball.at)), q: q2.setFromRotationMatrix(m1.makeBasis(X, Y, q)).clone().multiply(q1.setFromAxisAngle(Z, roll)) };
}

/**
 * All that iron. `pull(kind, from, …)`: it comes from there and sticks to its place on somebody. `push()`: it flies off again.
 * It moves in the picture, so when the time stands still it does as well.
 */
export class Iron {
  constructor(g) {
    this.g = g;
    this.list = [];
    this.streak = 0;
    g.props.add(this);
  }
  /** `to`: { actor, slot } or a function that says where. `T` seconds, `high` metres over the straight line.
   *  `way(k, goal, out)`: a road of its own, k from 0 to 1. */
  pull(kind, from, to, { T = 1.5, high = 1.2, wait = 0, scale = 1, spin = 9, land = null, sound = 0.8, streak = true, way = null } = {}) {
    const mesh = kitchen(kind, scale),
      o = { kind, mesh, scale, state: "fly", t: -wait, T, from: from.clone(), to, high, land, sound, streak, way, axis: new V(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).normalize(), spin, q0: new Q().random(), v: new V() };
    mesh.matrixAutoUpdate = false;
    mesh.visible = wait <= 0;
    this.g.root.add(mesh);
    this.list.push(o);
    return o;
  }
  /** It sits there from the start. */
  stick(kind, actor, slot, scale = 1) {
    const o = this.pull(kind, new V(), { actor, slot }, { scale });
    o.state = "stuck";
    o.shake = 0;
    return o;
  }
  get stuck() {
    return this.list.filter((o) => o.state === "stuck");
  }
  /** Where it belongs right now, as a matrix. */
  goal(o, out) {
    const { to } = o;
    if (typeof to === "function") return out.compose(to(), o.q0, v2.copy(one).multiplyScalar(o.scale));
    const j = to.actor.j[to.slot.joint];
    return out.compose(to.slot.p, to.slot.q, v2.copy(one).multiplyScalar(o.scale)).premultiply(j.matrixWorld);
  }
  /** All that sits somewhere (or what `which` picks) is thrown off, away from `c`, mostly along `yaw`. */
  push(c, { yaw = null, wide = 1.1, speed = 8, lift = 5, which = null, gap = 0.012 } = {}) {
    let i = 0;
    for (const o of this.list) {
      if ((o.state !== "stuck" && o.state !== "fly") || (which && !which(o))) continue;
      o.mesh.visible = true;
      o.mesh.updateMatrixWorld(true);
      o.mesh.matrix.decompose(v1, o.q0, v2);
      const a = yaw === null ? Math.atan2(v1.x - c.x, v1.z - c.z) + (Math.random() - 0.5) * 0.5 : yaw + (Math.random() - 0.5) * 2 * wide,
        k = 0.65 + Math.random() * 0.75;
      Object.assign(o, { state: "off", t: -i++ * gap, from: v1.clone(), bounced: 0, axis: o.axis.set(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).normalize(), spin: 8 + Math.random() * 10 });
      o.v.set(Math.sin(a) * speed * k, lift * (0.7 + Math.random() * 0.7), Math.cos(a) * speed * k);
    }
  }
  /** What lies about gets up again and flies after `to`, one after the other. */
  rise(to, { gap = 0.11, T = 2.2, high = 3, land = null } = {}) {
    let i = 0;
    for (const o of this.list) {
      if (o.state !== "off" && o.state !== "lie") continue;
      o.mesh.matrix.decompose(o.from, o.q0, v2);
      Object.assign(o, { state: "fly", t: -(i++ * gap), T: T + Math.random() * 0.4, to, high: high * (0.6 + Math.random() * 0.8), land: land ?? ((q) => this.drop(q)), sound: 0, streak: true, spin: 6 });
    }
    return i * gap + T;
  }
  drop(o) {
    o.mesh.removeFromParent();
    this.list.splice(this.list.indexOf(o), 1);
  }
  update(dt) {
    const g = this.g;
    this.streak -= dt;
    const trail = this.streak <= 0 && dt > 0;
    if (trail) this.streak = 0.035;
    for (const o of [...this.list]) {
      const { mesh } = o;
      o.t += dt;
      if (o.size && o.t > 0) o.scale = damp(o.scale, o.size, 7, dt); // on its way to something smaller
      if (o.state === "stuck") {
        this.goal(o, mesh.matrix);
        if (o.shake > 0) {
          // It has just hit, and it still rings
          o.shake = Math.max(0, o.shake - dt * 2.6);
          mesh.matrix.multiply(m2.makeRotationZ(Math.sin(o.t * 70) * 0.16 * o.shake * o.shake));
        }
      } else if (o.state === "fly") {
        if (o.t < 0) continue;
        mesh.visible = true;
        const k = clamp(o.t / o.T),
          e = 0.35 * k + 0.65 * k * k * k; // faster and faster the closer it gets
        this.goal(o, m1).decompose(v1, q1, v2);
        const at = o.way ? o.way(k, v1, v2) : v2.lerpVectors(o.from, v1, e);
        if (!o.way) at.y += Math.sin(Math.PI * Math.pow(e, 0.8)) * o.high;
        q2.setFromAxisAngle(o.axis, o.t * o.spin).multiply(o.q0).slerp(q1, clamp((k - 0.72) / 0.28));
        mesh.matrix.compose(at, q2, mesh.scale.setScalar(o.scale));
        if (trail && o.streak) g.fx.add({ x: at.x, y: at.y, z: at.z, life: 0.42, size: 0.085, grow: -0.12, tile: TILE.soft, color: "#ffffff", a: 0.55, add: 0.6 });
        if (k >= 1) {
          if (typeof o.to === "function") {
            o.land ? o.land(o) : this.drop(o);
            continue;
          }
          o.state = "stuck";
          o.shake = 1;
          if (o.sound) klonk(g, o.kind, v1.clone(), o.sound);
          g.fx.burst(v1, 5, { y: 0, spread: 0.02, tile: TILE.spark, color: "#fff3c4", size: 0.12, speed: 1.4, life: 0.35 });
          o.land?.(o);
        }
      } else if (o.state === "off") {
        if (o.t < 0) continue;
        o.v.y -= 13 * dt;
        o.from.addScaledVector(o.v, dt);
        const y = g.space.floor(o.from.x, o.from.z, o.from.y + 1) + 0.03;
        if (o.from.y < y && o.v.y < 0) {
          o.from.y = y;
          if (o.bounced++ < 2) klonk(g, o.kind, o.from.clone(), 0.5 / o.bounced);
          o.v.set(o.v.x * 0.5, -o.v.y * 0.34, o.v.z * 0.5);
          o.spin *= 0.45;
          if (o.bounced > 3 || Math.abs(o.v.y) < 0.6) (o.state = "lie"), (o.spin = 0), (o.t = 0);
        }
        // On the last bounce it lies down on its back
        o.q0.premultiply(q2.setFromAxisAngle(o.axis, o.spin * dt));
        if (o.bounced > 1 || o.state === "lie") o.q0.slerp(flatOn(o), 1 - Math.exp(-12 * dt));
        mesh.matrix.compose(o.from, o.q0, mesh.scale.setScalar(o.scale));
      } else if (o.t < 0.5) {
        o.q0.slerp(flatOn(o), 1 - Math.exp(-14 * dt));
        mesh.matrix.compose(o.from, o.q0, mesh.scale.setScalar(o.scale));
      }
      mesh.matrixWorldNeedsUpdate = true;
    }
  }
  remove() {
    this.g.props.delete(this);
    for (const o of this.list.splice(0)) o.mesh.removeFromParent();
  }
}
/** Its back on the ground, turned as it happened to lie. */
function flatOn(o) {
  o.turn ??= Math.random() * TAU;
  return q1.setFromAxisAngle(v1.set(1, 0, 0), -Math.PI / 2).premultiply(q2.setFromAxisAngle(v1.set(0, 1, 0), o.turn));
}
