// The headquarters of the monster catchers from inside: a round room of cake under a roof of icing.
//
// Walls, furniture and baked light come from tools/rooms/hq.py. Here the crumb of the cake, the waffle floor and what one
// sees through the round windows are drawn; the island on the table lives in tablemap.js.
import * as THREE from "three";
import { G, GLSL_COMMON, GLSL_LIGHT, DEFINES, shader } from "../render/globals.js";
import { makeDust, makeHalos, makeVoid } from "../render/roomair.js";
import { Room, DAY, LAMP, FIRE, FLAME, FAIRY } from "./rooms.js";
import { TableMap } from "./tablemap.js";
import { clamp, damp, lerp, smooth, Spring } from "../core/math.js";

const V3 = THREE.Vector3,
  V4 = THREE.Vector4,
  C = (h, k = 1) => {
    const c = new THREE.Color(h);
    return new V3(c.r * k, c.g * k, c.b * k);
  };
export const NESTS = 9;

const HEAD = /* glsl */ `
  float cell(vec3 p, vec3 n){ vec3 w = pow(abs(n), vec3(4.0)); w /= w.x + w.y + w.z; return texture2D(uNoise, p.zy).g * w.x + texture2D(uNoise, p.xz).g * w.y + texture2D(uNoise, p.xy).g * w.z; }`;
const DETAIL = /* glsl */ `
  if (id == 72) { // cake: crumbs and air
    float big = step(4.6, length(vP.xz)), a = triR(vP * 0.30, n), b = triR(vP * 1.9 + 0.3, n), f = tri(vP * 2.6 + 0.7, n), h1 = cell(vP * 1.05 + 0.2 * b, n), h2 = cell(vP * 2.3 + 0.41, n), far = fwidth(vP.x) + fwidth(vP.y) + fwidth(vP.z), near = smoothstep(0.020, 0.006, far);
    float hol = smoothstep(0.32, 0.12, h1 + 0.2 * (b - 0.5)) * smoothstep(0.42, 0.52, a) + 0.7 * smoothstep(0.36, 0.12, h2) * near; hol = sat(hol);
    alb *= 0.86 + 0.28 * a + 0.16 * (f - 0.5) * near; alb = mix(alb, alb * vec3(0.72, 0.52, 0.34), hol * 0.8);
    // Two layers: strawberry jam and cream run all the way round between them
    if (big > 0.5) { float y = vP.y - 1.505 - 0.020 * (a - 0.5) - 0.020 * sin(atan(vP.x, vP.z) * 23.0), e = fwidth(y) + 0.002, cr = smoothstep(0.052 + e, 0.052 - e, abs(y - 0.012)), jam = smoothstep(e, -e, abs(y + 0.052) - 0.026 - 0.018 * b); alb = mix(alb, vec3(0.93, 0.84, 0.70), cr); alb = mix(alb, vec3(0.62, 0.035, 0.065) * (0.8 + 0.5 * b), jam); gloss = max(gloss, jam * 0.7); hol *= 1.0 - max(cr, jam); h += (cr * 0.012 + jam * 0.006); }
    h += b * 0.010 - hol * 0.007 + f * 0.002 * near; bump = 1.0; trans = 0.3 * (1.0 - big); fuzz = 0.3;
  } else if (id == 73) { // a waffle to walk on
    vec2 s = q / 0.46, g = floor(s), f = abs(fract(s) - 0.5) * 0.92; float m = 0.46 - max(f.x, f.y), e = length(fwidth(s)) * 0.5 + 1e-4, r = hash12(g + 3.0), bar = smoothstep(0.052 + e, 0.052 - e, m), side = smoothstep(0.13 + e, 0.05, m) * (1.0 - bar);
    float toast = triR(vec3(q * 0.16, 0.0).xzy, vec3(0.0, 1.0, 0.0)), fine = Na(q * 0.9); vec3 light = vec3(0.78, 0.41, 0.12), dark = vec3(0.38, 0.165, 0.045); alb = mix(light, dark, sat(0.10 + 0.55 * bar * smoothstep(0.25, 0.65, toast) + 0.45 * side + 0.28 * smoothstep(0.45, 0.8, toast))) * (0.86 + 0.16 * r) * (0.88 + 0.22 * fine);
    h = smoothstep(0.13, 0.045, m) * 0.030 + fine * 0.002; bump = 1.0 - smoothstep(0.03, 0.12, e); gloss = 0.16 * (1.0 - side); trans = 0.0;
  }`;

/** Sky, hills and the sea as one sees them through a round window; what is near moves more than what is far. */
function makeSky(u, own, list, door) {
  const pos = [],
    mid = [],
    yaw = [],
    out = [],
    idx = [];
  const add = (points, [x, y, z, a], isDoor = 0) => {
    const n0 = pos.length / 3,
      c = Math.cos(a),
      s = Math.sin(a);
    for (const [px, py] of [[0, 0], ...points]) pos.push(x + c * px, y + py, z - s * px), mid.push(x, y, z), yaw.push(a), out.push(isDoor);
    for (let i = 1; i <= points.length; i++) idx.push(n0, n0 + i, n0 + (i % points.length) + 1);
  };
  for (const w of list) add(Array.from({ length: 24 }, (_, i) => [Math.cos((i / 24) * 6.2832) * (w[4] + 0.02), Math.sin((i / 24) * 6.2832) * (w[4] + 0.02)]), w);
  const [x, y, z, a, w, h] = door;
  add([[-w, -h / 2], [w, -h / 2], [w, h / 2], [-w, h / 2]], [x, y + h / 2, z, a], 1);
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("aMid", new THREE.Float32BufferAttribute(mid, 3));
  g.setAttribute("aYaw", new THREE.Float32BufferAttribute(yaw, 1));
  g.setAttribute("aDoor", new THREE.Float32BufferAttribute(out, 1));
  g.setIndex(idx);
  const m = new THREE.Mesh(
    g,
    new THREE.ShaderMaterial({
      uniforms: { ...u, ...own },
      defines: { ...DEFINES },
      vertexShader: GLSL_COMMON + /* glsl */ `attribute vec3 aMid; attribute float aYaw, aDoor; varying vec3 vW; flat varying vec4 vM; flat varying float vDoor; void main(){ vDoor = aDoor; vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; vM = vec4((modelMatrix * vec4(aMid, 1.0)).xyz, aYaw); gl_Position = projectionMatrix * viewMatrix * w; }`,
      fragmentShader:
        GLSL_COMMON +
        GLSL_LIGHT +
        /* glsl */ `
      uniform vec3 uSunC; uniform vec4 uDay; uniform float uAwake, uSnow, uWet, uAjar; varying vec3 vW; flat varying vec4 vM; flat varying float vDoor;
      float N(vec2 p){ return texture2D(uNoise, p).r; }
      void main(){
        vec3 e = vM.xyz + (cameraPosition - vM.xyz) * vec3(1.0, 0.20, 1.0), d = vW - e; vec3 out_ = -vec3(sin(vM.w), 0.0, cos(vM.w)), side = vec3(cos(vM.w), 0.0, -sin(vM.w)); float f = max(dot(d, out_), 0.05), sx = dot(d, side) / f + vM.w * 1.3, h = d.y / f + 0.07, px = max(fwidth(h), fwidth(dot(d, side) / f)) + 1e-4, day = uDay.w;
        vec3 light = uDay.rgb * (0.25 + 0.75 * day) + uSunC * 0.35, c = mix(uDay.rgb * 1.22, uDay.rgb * vec3(0.50, 0.70, 1.0), smoothstep(-0.02, 0.5, h)); c = mix(c, uDay.rgb * vec3(0.72, 0.76, 0.80), uWet * 0.8);
        float cl = smoothstep(0.44, 0.70, N(vec2(sx * 0.30 + uTime * 0.0012, h * 0.85)) * 0.75 + N(vec2(sx * 0.85 - uTime * 0.002, h * 2.3)) * 0.3); c = mix(c, mix(uDay.rgb * 1.15, vec3(1.05), 0.35 * day) * (0.35 + 0.72 * day), cl * (0.25 + 0.6 * day));
        if (day < 0.75) { vec2 s = vec2(sx, h) * 22.0, q = fract(s) - 0.5; float k = hash12(floor(s) + 8.0); c += vec3(0.9, 0.95, 1.0) * (1.0 - day) * step(0.76, k) * spark(length(q - (k - 0.88) * 2.2), 0.13, px * 22.0); }
        vec3 grass = mix(vec3(0.20, 0.36, 0.09), vec3(0.75, 0.82, 0.92), uSnow); grass = mix(vec3(0.42, 0.41, 0.38), grass, uAwake);
        float sea = smoothstep(px, -px, h + 0.01); c = mix(c, mix(uDay.rgb * 0.9, vec3(0.10, 0.34, 0.46) * light * 1.2, 0.7), sea);
        float h1 = -0.03 + 0.16 * (N(vec2(sx * 0.21 + 0.13, 0.33)) - 0.30), h2 = -0.16 + 0.20 * (N(vec2(sx * 0.34 + 0.63, 0.71)) - 0.42), tr = 0.030 * smoothstep(0.35, 0.65, N(vec2(sx * 1.9, 0.4)));
        c = mix(c, mix(grass * vec3(0.8, 0.95, 1.1), uDay.rgb * 0.5, 0.35) * light, smoothstep(px, -px, h - h1 - tr * 0.6)); c = mix(c, grass * vec3(0.55, 0.75, 0.5) * light, smoothstep(px, -px, h - h2 - tr * 1.7)); c = mix(c, grass * (0.85 + 0.6 * N(vec2(sx * 1.3, h * 3.0))) * light, smoothstep(px, -px, h - h2 + 0.03));
        if (uWet > 0.01) { vec2 s = vec2(sx * 22.0 + h * 2.0, h * 2.0 + uTime * 2.6); float k = hash12(floor(s)), l = abs(fract(s.x) - 0.5); c += uDay.rgb * 0.10 * uWet * step(0.72, k) * smoothstep(0.16 + px * 22.0, 0.02, l) * smoothstep(0.5, 0.3, abs(fract(s.y) - 0.5)); }
        if (uSnow > 0.01) for (int i = 0; i < 2; i++) { float z = 6.0 + float(i) * 6.0; vec2 s = vec2(sx, h) * z + vec2(sin(uTime * 0.3 + float(i)) * 0.3, uTime * (0.45 + 0.1 * float(i))), q = fract(s) - 0.5; float k = hash12(floor(s)); c += vec3(0.9, 0.95, 1.0) * uDay.rgb * uSnow * step(0.55, k) * spark(length(q - (k - 0.77) * 1.4), 0.10, px * z) * 0.8; }
        gl_FragColor = vec4(max(c * 0.92, 0.0) * mix(1.0, uAjar, vDoor), 0.0);
      }`,
    }),
  );
  m.frustumCulled = false;
  m.renderOrder = 47;
  return m;
}

const FRONT = new V3(0, 3.2, 6),
  TOP = new V3(0, 3.0, 0),
  SKYAT = new V3(0, 2.4, -4.6),
  SHINE = new V3(0, 0.4, -0.6),
  TABLE = new V3(0, 0.9, 0.1),
  RED = C("#ff2b34"),
  MAPC = C("#ffe0a8"),
  SHEET = [1104, 512], // public/tex/hq_art.webp, made by tools/rooms/hqart.py
  ART = { portrait: [0, 0, 400, 512], board: [400, 0, 702, 512] },
  LEAN = Math.atan(0.055), // the walls of a paper cup
  AX = new V3();

/** The photograph of whoever started it all, and the plan on the board. */
function pictures(meta, base = import.meta.env?.BASE_URL ?? "/") {
  const g = new THREE.Group(),
    tex = new THREE.TextureLoader().load(`${base}tex/hq_art.webp`);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  for (const id in ART) {
    const [x, y, z, yaw, w, h] = meta[id],
      [a, b, c, d] = ART[id],
      m = new THREE.Mesh(
        new THREE.PlaneGeometry(w, h),
        shader({
          uniforms: { uPic: { value: tex }, uAt: { value: new V4((a + 2) / SHEET[0], 1 - (b + d - 2) / SHEET[1], (c - 4) / SHEET[0], (d - 4) / SHEET[1]) }, uFull: { value: new THREE.Vector2(w, h) }, uGlass: { value: id === "portrait" ? 1 : 0 } },
          vertex: `varying vec2 vP; varying vec3 vN, vW; void main(){ vP = position.xy; vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; vN = normalize(mat3(modelMatrix) * normal); gl_Position = projectionMatrix * viewMatrix * w; }`,
          fragment: `varying vec2 vP; varying vec3 vN, vW; uniform sampler2D uPic; uniform vec4 uAt; uniform vec2 uFull; uniform float uGlass;
            void main(){
              vec2 edge = uFull * 0.5 - abs(vP); vec3 alb = texture2D(uPic, uAt.xy + (vP / uFull + 0.5) * uAt.zw).rgb;
              float shade = 0.45 * smoothstep(0.05, 0.0, uFull.y * 0.5 - vP.y) + 0.25 * smoothstep(0.02, 0.0, min(edge.x, edge.y));
              vec3 n = normalize(vN), v = normalize(cameraPosition - vW), c = storyLight(alb * (1.25 + 0.4 * uGlass) * (1.0 - min(shade, 0.6)), n, v, vW, 1.0, 1.0, 0.0, vec3(0.0), 0.05);
              c += uGlass * pow(1.0 - max(dot(n, v), 0.0), 3.0) * 0.10 * uSkyCol;
              gl_FragColor = vec4(c, 1.0); }`,
        }),
      );
    m.position.set(x, y, z);
    m.rotation.set(-LEAN, yaw, 0, "YXZ");
    g.add(m);
  }
  return g;
}

export class HqRoom extends Room {
  static files = ["room_hq"];
  constructor(engine, files, art) {
    super(engine, "hq", new V3(7000, 0, 0), files, art);
    const { u, meta, origin } = this;
    this.half = 6.4;
    this.camera = { yaw: 0, pitch: 0.3, dist: 6.5, height: 0.75, fov: 46, swing: 0.62, at: new V3(origin.x, origin.y, origin.z - 0.35), follow: 0.42 };
    this.bounds = { minX: origin.x - 4.6, maxX: origin.x + 4.6, minZ: -4.4, maxZ: 11.5, maxY: 6 };
    this.walls = ["front"];
    this.lamp = null; // 0..1: how much the lamps give; null = by the clock
    this.awake = 1;
    this.alarm = 0; // 0..1: the cherry blinks
    this.hush = 0; // 0..1: everybody is asleep, and so are the lamps
    this.day = { sky: new V3(), sun: new V3() };
    this.warm = new V3();
    this.want = { door: 0, slot: 0, scope: 0, snow: 0, oven: 0.7, map: 1 };
    this.now = { door: new Spring(0, 80, 11), slot: new Spring(0, 160, 15), scope: new Spring(1, 46, 8), bell: new Spring(0, 30, 0.8), oven: 0.7, alarm: 0, map: 1, nest: new Float32Array(NESTS) };
    this.home = new Array(NESTS).fill(0); // who has moved in: its lamp is lit
    this.dim = new Array(NESTS).fill(1); // and whether it would rather have a smaller bulb
    const [w0, w1] = meta.windows;
    u.uWin.value.set(0, 1.9, 0, -4.4);
    u.uWinIn.value.set(0.7, 0.5, 1, 0);
    this.uOut = { uDay: { value: new V4(0.6, 0.8, 1, 1) }, uSunC: { value: new V3() }, uAwake: { value: 1 }, uSnow: { value: 0 }, uWet: { value: 0 }, uAjar: { value: 0 } };
    this.uVoid = { uVoid: { value: C("#2a1226") }, uVoid2: { value: C("#3a1c30") } };
    [w0, w1].forEach((w, i) => (u.uGate.value[i].set(w[0] - w[4] * 0.72, w[0] + w[4] * 0.72, w[1] - w[4] * 0.9, w[1] + w[4] * 0.9), u.uGateZ.value[i].set(w[2] + 0.1, 2, 2, 1)));
    this.halos = makeHalos(u, [...meta.halos, ...meta.fairy.map((f) => [...f, 0.16])], 0.13);
    this.group.add(this.halos, pictures(meta), makeSky(u, this.uOut, meta.windows, meta.door), makeVoid(u, this.uVoid, 30), makeDust(u, engine.q.shafts ? 130 : 60, [-4.6, 4.6, 0.2, 3.2, -4.4, 4.4]));
    this.group.updateMatrixWorld(true);
    const L = this.lamps;
    L.add("lamp", 0, 2.7, 0.1, 6.0, "#ffc98a", 1.3);
    L.add("left", -3.2, 2.3, 0.6, 4.2, "#ffc08a", 0.9);
    L.add("right", 3.2, 2.3, 0.6, 4.2, "#ffc08a", 0.9);
    L.add("map", 0, 1.0, 0.1, 2.2, "#ffe0a8", 0.7);
    L.add("oven", meta.spots.oven[0] * 1.05, 0.5, meta.spots.oven[2] * 1.05, 2.8, "#ff8a40", 1);
    L.add("alarm", 0, 3.2, 0, 9, "#ff2b34", 2.2);
    L.add("sky", 0, 2.2, -3.4, 5, "#cfe2f6", 0.6);
    for (let i = 0; i < NESTS; i++) {
      const s = meta.spots[`nest${i}`];
      L.add(`nest${i}`, s[0] * 0.93, s[1] + 0.5, s[2] * 0.93, 1.7, "#ffdca8", 1.2);
    }
    this.nestAt = Array.from({ length: NESTS }, (_, i) => new V3(...meta.spots[`nest${i}`]).multiply(new V3(0.95, 1, 0.95)).add(new V3(0, 0.55, 0)));
    this.ovenAt = new V3(meta.spots.oven[0] * 1.12, 0.5, meta.spots.oven[2] * 1.12);
  }
  /** The island on the table can only be made when there is an island. */
  island(world) {
    this.ground = world.ground;
    this.map = new TableMap(this, this.meta.table, world.items, ["low", "medium", "high", "ultra"].indexOf(this.engine.tier));
  }
  there(name, { x, z }) {
    return name === "front" ? Math.hypot(x, z) < this.meta.rw[0] - 0.05 : super.there(name);
  }
  /** Nobody wants to look out of the hole where the wall was. */
  outward(pos, at) {
    const x = pos[0] - this.origin.x,
      z = pos[2] - this.origin.z;
    return Math.hypot(x, z) > this.meta.rw[0] - 0.1 ? clamp((at.z - this.origin.z - z + 0.6) * 2.5, 0, 4) : 0;
  }
  look(name) {
    return { head: HEAD, detail: DETAIL, key: "hq", shadow: name === "_blind" || name === "hall" };
  }
  surfaceAt() {
    return "wood";
  }
  enter() {
    this.now.door.x = this.now.door.v = 0;
    return super.enter();
  }
  ring() {
    this.now.bell.kick(5.5);
  }
  light(dt, hour, night) {
    const cam = this.engine.camera.position;
    this.show("front", Math.hypot(cam.x - this.origin.x, cam.z - this.origin.z) < this.meta.rw[0] - 0.05);
    this.cull();
    let i = 0;
    while (i < DAY.length - 2 && DAY[i + 1][0] <= hour) i++;
    const a = DAY[i],
      b = DAY[i + 1],
      t = smooth(0, 1, (hour - a[0]) / (b[0] - a[0])),
      mix = (n) => lerp(a[n], b[n], t),
      { sky, sun } = this.day,
      { u, now, want } = this,
      T = this.time;
    sky.copy(a[1]).lerp(b[1], t);
    sun.copy(a[3]).lerp(b[3], t);
    const skyK = mix(2),
      sunK = mix(4) * (1 - 0.85 * this.uOut.uWet.value),
      az = (mix(5) * Math.PI) / 180,
      el = (mix(6) * Math.PI) / 180,
      day = mix(10),
      f = 0.62 + 0.2 * Math.sin(T * 7.3) + 0.12 * Math.sin(T * 13.7 + 1.3) + 0.08 * Math.sin(T * 23.1 + 4),
      l = (this.lampNow = damp(this.lampNow ?? this.lamp ?? mix(7), this.lamp ?? mix(7), 5, dt)),
      hush = (now.hush = damp(now.hush ?? 0, this.hush, 2.2, dt)),
      warm = (0.42 + 0.58 * l) * (1 - 0.86 * hush); // the doughnut is never quite out: this is a room without big windows
    now.oven = damp(now.oven, want.oven, 3, dt);
    now.map = damp(now.map, want.map, 3, dt);
    now.alarm = damp(now.alarm, this.alarm, 5, dt);
    const blink = now.alarm * (0.5 - 0.5 * Math.cos(T * 5.2)) ** 1.5;
    this.blink = blink;
    G.uSunDir.value.set(-Math.sin(az) * Math.cos(el), Math.sin(el), -Math.cos(az) * Math.cos(el));
    G.uSunCol.value.setRGB(sun.x * sunK, sun.y * sunK, sun.z * sunK);
    const w = this.warm.copy(sky).multiplyScalar(0.55 * skyK).addScaledVector(LAMP, 0.5 * warm + 0.12 * day);
    this.lit("sky", sky, skyK * 2.3, SKYAT, 0.9);
    this.lit("sun", sun, sunK * 1.1 * (0.25 + 0.75 * smooth(8, 24, mix(6))), SHINE, 0.3);
    this.lit("fill", w, 0.30, FRONT, 0.8);
    this.lit("lamp", LAMP, 0.92 * warm * (1 - 0.35 * now.alarm), TOP, 0.9);
    this.lit("alarm", RED, 2.6 * blink, TOP, 0.9);
    this.lit("map", MAPC, 0.75 * now.map * (1 - 0.9 * hush), TABLE, 0.9);
    const heat = now.oven * (0.5 + 0.7 * f) * (1 - 0.55 * hush);
    this.lit("oven", FIRE, heat * 0.8, this.ovenAt, 1);
    for (let k = 0; k < NESTS; k++) {
      now.nest[k] = damp(now.nest[k], this.home[k], 3, dt);
      this.lit(`nest${k}`, LAMP, 0.10 + 0.62 * now.nest[k], this.nestAt[k], 1);
      this.lamps[`nest${k}`].power = 0.75 * now.nest[k] * this.dim[k];
      u.uGlows.value[5 + k].copy(LAMP).multiplyScalar(0.12 + 2.7 * now.nest[k]);
    }
    // (not over the table: whoever stood on a lamp would be blinding, and everybody else with it)
    const far = Math.max(1, 2.7 / Math.max(0.05, Math.hypot(this.local.x, this.local.z)));
    this.ambient(this.local.x * far, this.local.z * far, 0.85, 0.75);
    G.uSkyCol.value.r += 0.06 * w.x;
    G.uSkyCol.value.g += 0.06 * w.y;
    G.uSkyCol.value.b += 0.06 * w.z;
    G.uCloudShade.value = 0;
    G.uFog.value.set(0.002, 0.0001, 0, 0.3);
    G.uFogCol.value.setRGB(w.x * 0.24, w.y * 0.2, w.z * 0.22);
    G.uFogSunCol.value.copy(G.uFogCol.value);
    G.uNight.value = night ?? 0;
    u.uEnvMid.value.copy(w).multiplyScalar(0.26);
    u.uEnvUp.value.copy(w).multiplyScalar(0.24);
    u.uEnvDown.value.set(0.1, 0.055, 0.03).multiplyScalar(0.4 + 0.6 * day + 0.4 * l * (1 - hush));
    u.uWinCol.value.copy(sky).multiplyScalar(skyK * (0.35 + 0.9 * day));
    for (const g of u.uGateCol.value) g.set(sun.x * sunK, sun.y * sunK, sun.z * sunK, 0.05);
    this.uOut.uDay.value.set(sky.x * (0.25 + 0.95 * day), sky.y * (0.25 + 0.95 * day), sky.z * (0.25 + 0.95 * day), day);
    this.uOut.uSunC.value.copy(sun).multiplyScalar(sunK * 0.45);
    this.uOut.uAwake.value = this.awake;
    this.uOut.uSnow.value = want.snow;
    const glow = u.uGlows.value;
    glow[0].copy(LAMP).multiplyScalar(3.4 * warm);
    glow[2].copy(RED).multiplyScalar(0.10 + 0.35 * l + 4.2 * blink);
    glow[3].copy(FLAME).multiplyScalar((1.2 + 0.9 * f) * (0.3 + 0.7 * l));
    glow[1].copy(FIRE).multiplyScalar(heat * 1.5);
    for (let n = 0; n < 5; n++) glow[24 + n].copy(FAIRY[n]).multiplyScalar(3.0 * (0.35 + 0.65 * l));
    const L = this.lamps;
    L.lamp.power = 1.25 * warm * (1 - 0.35 * now.alarm);
    L.left.power = L.right.power = 0.6 * warm;
    L.map.power = 0.5 * now.map * (1 - 0.9 * hush);
    L.oven.power = 0.9 * heat;
    L.alarm.power = 2.4 * blink;
    L.sky.power = 0.55 * skyK * day;
    L.sky.col.copy(sky);
    this.engine.focus.set(this.origin.x, 1.6, this.origin.z);
    const p = this.engine.post;
    p.exposure = 1;
    p.u.uBloom.value = 0.42;
    p.u.uVignette.value = 0.34;
    // The lamp over the dish follows the lamps in the room, and the red light runs over the hills
    this.map?.update(dt, AX.copy(LAMP).multiplyScalar(0.55 + 0.75 * warm).addScaledVector(sky, 0.25 * skyK).addScaledVector(RED, 1.3 * blink));
  }
  update(dt, time, focus) {
    this.time = time;
    if (focus) this.focus.copy(focus);
    const l = this.local.copy(this.focus).sub(this.origin),
      { want, now, j } = this,
      a = this.meta.door[3];
    AX.set(0, 1, 0);
    const ajar = Math.max(0, now.door.step(dt, want.door));
    j.door.quaternion.setFromAxisAngle(AX, -1.9 * ajar);
    this.uOut.uAjar.value = clamp(ajar * 8);
    const s = 0.27 * now.slot.step(dt, want.slot);
    j.slot.position.copy(j.slot.userData.rest);
    j.slot.position.x += Math.cos(a) * s;
    j.slot.position.z -= Math.sin(a) * s;
    j.scope.position.y = j.scope.userData.rest.y + 1.25 * now.scope.step(dt, 1 - want.scope);
    const swing = now.bell.step(dt, 0);
    j.bell.rotation.set(Math.cos(a) * swing * 0.12, 0, -Math.sin(a) * swing * 0.12);
    this.joints.dirty = true;
    this.lamps.update(dt, l.x, l.y + 0.7, l.z);
    this.joints.update();
  }
}
