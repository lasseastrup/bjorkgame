// The whole island on a cake dish: the map in the headquarters of the monster catchers.
//
// It is not a picture. Hills, lakes and paths are read from the same maps as the island outside, and so is the colour:
// what the child has painted out there is painted in here, too. Little woods, houses and a lighthouse stand on it, and
// where a monster has been seen a candle burns.
import * as THREE from "three";
import { GLSL_COMMON, GLSL_LIGHT, DEFINES } from "../render/globals.js";
import { PLACES as P } from "./map.js";
import { mergeToys, paintGeo } from "../game/brush.js";
import { Spring, clamp, damp, rng } from "../core/math.js";

export const REACH = 258; // metres of the world from the middle of the dish to its rim
const STEEP = 1.45, // the hills are a little higher than they should be, as on every good map
  LIFT = 0.007, // so far from the middle of the world a millimetre is nothing: the sea keeps well clear of the porcelain
  PINS = 6;

const WORLD = /* glsl */ `
  uniform vec4 uDish, uLakeAt; uniform float uLakeY; uniform vec3 uOrigin, uMapLight; uniform sampler2D uHeightTex, uWorldCol, uSplatA, uSplatB;
  uniform vec4 uPins[${PINS}]; uniform vec3 uPinCol[${PINS}];
  #define MAPK (uDish.w / ${REACH.toFixed(1)})
  float rawH(vec2 w){ return texture2D(uHeightTex, worldUV(w)).r; }
  bool lakeAt(vec2 w){ return length((w - uLakeAt.xy) / uLakeAt.zw) < 1.0; }
  float topAt(vec2 w){ float h = rawH(w), y = lakeAt(w) ? uLakeY : 0.0; return max(h, y); }
  // From the world to the dish
  vec3 onDish(vec3 w){ return uOrigin + uDish.xyz + vec3(w.x, w.y * ${STEEP.toFixed(2)}, w.z) * MAPK; }`;
const LIGHT = /* glsl */ `
  // The lamp hangs over the table, and the windows are behind it.
  vec3 tableLight(vec3 alb, vec3 n, float wet, vec3 p){
    vec3 l = uOrigin + uDish.xyz + vec3(-0.25, 2.1, 0.5) - p; l = normalize(l); vec3 v = normalize(cameraPosition - p);
    vec3 c = alb * (uSkyCol * (0.62 + 0.38 * n.y) + uGroundCol * 0.25 + uMapLight * (0.22 + 0.95 * sat(dot(n, l)))); float s = pow(sat(dot(reflect(-v, n), l)), 60.0);
    return c * 0.86 + (uMapLight + uSkyCol * 0.4) * s * wet * 0.8;
  }`;

function relief(u, n) {
  const pos = [],
    id = new Int32Array((n + 1) * (n + 1)).fill(-1),
    idx = [];
  for (let j = 0; j <= n; j++)
    for (let i = 0; i <= n; i++) {
      let x = (i / n) * 2 - 1,
        z = (j / n) * 2 - 1;
      const r = Math.hypot(x, z),
        e = 1.6 / n;
      if (r > 1 + e) continue;
      if (r > 1 - e) (x /= r), (z /= r); // the last points stand on the rim itself
      id[j * (n + 1) + i] = pos.length / 3;
      pos.push(x, 0, z);
    }
  for (let j = 0; j < n; j++)
    for (let i = 0; i < n; i++) {
      const a = id[j * (n + 1) + i],
        b = id[j * (n + 1) + i + 1],
        c = id[(j + 1) * (n + 1) + i + 1],
        d = id[(j + 1) * (n + 1) + i];
      if (a >= 0 && d >= 0 && c >= 0) idx.push(a, d, c);
      if (a >= 0 && c >= 0 && b >= 0) idx.push(a, c, b);
      if (a < 0 && b >= 0 && c >= 0 && d >= 0) idx.push(b, d, c);
      if (c < 0 && a >= 0 && b >= 0 && d >= 0) idx.push(a, d, b);
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  const m = new THREE.Mesh(
    g,
    new THREE.ShaderMaterial({
      uniforms: u,
      defines: { ...DEFINES },
      vertexShader:
        GLSL_COMMON +
        WORLD +
        /* glsl */ `
        varying vec2 vXz; varying vec3 vW;
        void main(){ vec2 w = position.xz * ${REACH.toFixed(1)}; vXz = w; vec3 p = onDish(vec3(w.x, topAt(w), w.y)); p.y -= step(0.9999, dot(position.xz, position.xz)) * ${LIFT.toFixed(4)}; vW = p; gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0); }`,
      fragmentShader:
        GLSL_COMMON +
        GLSL_LIGHT +
        WORLD +
        LIGHT +
        /* glsl */ `
        varying vec2 vXz; varying vec3 vW;
        void main(){
          vec2 w = vXz; float px = max(length(dFdx(w)), length(dFdy(w))), e = max(1.6, px); float h = rawH(w), lake = lakeAt(w) ? 1.0 : 0.0, sea = 1.0 - smoothstep(-0.05 - px * 0.05, 0.35 + px * 0.05, h), wet = max(sea, lake * (1.0 - smoothstep(uLakeY - 0.2, uLakeY + 0.3, h)));
          vec3 n = normalize(vec3((rawH(w - vec2(e, 0.0)) - rawH(w + vec2(e, 0.0))) * ${STEEP.toFixed(2)}, 2.0 * e, (rawH(w - vec2(0.0, e)) - rawH(w + vec2(0.0, e))) * ${STEEP.toFixed(2)}));
          vec4 a = texture2D(uSplatA, worldUV(w)), b = texture2D(uSplatB, worldUV(w)); float f = texture2D(uNoise, w * 0.021).r, f2 = texture2D(uNoise, w * 0.09).a;
          vec3 c = grassAlbedo(texture2D(uWorldCol, worldUV(w)).rgb) * (0.86 + 0.36 * f); c = mix(c, c * vec3(0.62, 0.70, 0.62), b.g * 0.7); c = mix(c, vec3(0.62, 0.44, 0.10), b.a * 0.25); c = mix(c, vec3(0.055, 0.045, 0.06), b.b * 0.6);
          c = mix(c, vec3(0.74, 0.58, 0.34), a.g); c = mix(c, vec3(0.32, 0.29, 0.30) * (0.8 + 0.5 * f2), a.b); c = mix(c, vec3(0.62, 0.42, 0.24), smoothstep(0.35, 0.7, a.r)); c = mix(c, vec3(0.86, 0.90, 0.96), a.a);
          // Water: icing-blue, with a pale line where it meets the land
          float deep = smoothstep(0.0, -5.0, h); vec3 blue = mix(vec3(0.10, 0.44, 0.52), vec3(0.030, 0.17, 0.33), deep); float foam = smoothstep(0.05, 0.0, abs(fract((h + 0.35 * f2) * 0.42 - uTime * 0.05) - 0.5) - 0.40) * smoothstep(-3.2, -0.2, h) * sea; blue = mix(blue, vec3(0.75, 0.88, 0.90), foam * 0.4);
          n = normalize(mix(n, vec3(0.0, 1.0, 0.0) + 0.10 * vec3(f2 - 0.45, 0.0, texture2D(uNoise, w * 0.05 + uTime * 0.004).r - 0.45), wet)); c = mix(c, blue, wet);
          // What nobody has painted yet is paper and pencil
          float on = restoreAt(w), l = dot(c, vec3(0.3, 0.6, 0.1)), hatch = smoothstep(0.42, 0.60, texture2D(uNoise, vec2(w.x * 0.075 + w.y * 0.05, w.y * 0.006)).a) * (1.0 - n.y * 0.75) * (1.0 - smoothstep(1.2, 4.0, px)); vec3 paper = vec3(0.70, 0.66, 0.57) * (0.60 + 0.55 * smoothstep(0.0, 0.5, l)) * (1.0 - 0.7 * hatch); paper = mix(paper, vec3(0.50, 0.52, 0.53) * (0.9 + 0.2 * f), wet); paper *= 1.0 - 0.5 * smoothstep(0.9, 0.0, abs(h - 0.15) / (0.35 + px * 0.25));
          c = mix(paper, c, on);
          // Rings around the places where a monster has been seen
          vec3 glow = vec3(0.0); for (int i = 0; i < ${PINS}; i++) if (uPins[i].z > 0.01) { float d = distance(w, uPins[i].xy), t = fract(uTime * 0.45 + uPins[i].w); float ring = smoothstep(2.4 + px, 0.6, abs(d - 6.0 - 34.0 * t)) * (1.0 - t) * (1.0 - t), core = smoothstep(16.0, 2.0, d); glow += uPinCol[i] * uPins[i].z * (ring * 1.1 + core * 0.55); }
          vec3 o = tableLight(c, n, wet * mix(0.4, 1.0, on), vW) + glow * (0.35 + c); float rim = smoothstep(${REACH.toFixed(1)}, ${(REACH - 5).toFixed(1)}, length(w)); gl_FragColor = vec4(o * (0.6 + 0.4 * rim), 0.0);
        }`,
    }),
  );
  m.frustumCulled = false;
  m.name = "map";
  return m;
}

/** Small things that stand on the map, all from one list of [x, z, size, turn, r, g, b]. */
function crowd(u, geo, list) {
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute("position", geo.attributes.position);
  g.setAttribute("normal", geo.attributes.normal);
  g.setIndex(geo.index);
  const a = new Float32Array(list.length * 4),
    b = new Float32Array(list.length * 3);
  list.forEach((l, i) => (a.set(l.slice(0, 4), i * 4), b.set(l.slice(4, 7), i * 3)));
  g.setAttribute("aAt", new THREE.InstancedBufferAttribute(a, 4));
  g.setAttribute("aTint", new THREE.InstancedBufferAttribute(b, 3));
  g.instanceCount = list.length;
  const m = new THREE.Mesh(
    g,
    new THREE.ShaderMaterial({
      uniforms: u,
      defines: { ...DEFINES },
      vertexShader:
        GLSL_COMMON +
        WORLD +
        /* glsl */ `
        attribute vec4 aAt; attribute vec3 aTint; varying vec3 vN, vW, vC; varying float vOn, vY;
        void main(){ float c = cos(aAt.w), s = sin(aAt.w); vec3 q = position * aAt.z; q.xz = mat2(c, -s, s, c) * q.xz; vec3 n = normal; n.xz = mat2(c, -s, s, c) * n.xz; vN = n; vC = aTint; vY = position.y; vOn = restoreAt(aAt.xy);
          vec3 p = onDish(vec3(aAt.x, topAt(aAt.xy), aAt.y)) + q * MAPK; vW = p; gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0); }`,
      fragmentShader:
        GLSL_COMMON +
        GLSL_LIGHT +
        WORLD +
        LIGHT +
        /* glsl */ `
        varying vec3 vN, vW, vC; varying float vOn, vY;
        void main(){ vec3 n = normalize(vN); float l = dot(vC, vec3(0.3, 0.6, 0.1)); vec3 c = mix(vec3(0.66, 0.62, 0.54) * (0.55 + 0.9 * l), vC, vOn) * (0.72 + 0.4 * sat(vY)); gl_FragColor = vec4(tableLight(c, n, 0.0, vW), 0.0); }`,
    }),
  );
  m.frustumCulled = false;
  return m;
}
const lin = (hex) => {
  const c = new THREE.Color(hex);
  return [c.r, c.g, c.b];
};

export class TableMap {
  /** `room`: has u (uniforms of the room) and group; `at`: [x, y, z, radius] of the dish in the room; `items`: what grows on the island. */
  constructor(room, at, items, tier = 2) {
    this.room = room;
    this.at = at = [at[0], at[1] + LIFT, at[2], at[3]];
    const L = P.lake;
    this.u = {
      ...room.u,
      uDish: { value: new THREE.Vector4(...at) },
      uLakeAt: { value: new THREE.Vector4(L.x, L.z, L.rx * 1.1, L.rz * 1.1) },
      uLakeY: { value: L.y },
      uMapLight: { value: new THREE.Vector3(1, 0.8, 0.55) },
      uPins: { value: Array.from({ length: PINS }, (_, i) => new THREE.Vector4(0, 0, 0, i * 0.37)) },
      uPinCol: { value: Array.from({ length: PINS }, () => new THREE.Vector3(1, 0.4, 0.2)) },
    };
    this.group = new THREE.Group();
    this.group.add(relief(this.u, tier > 1 ? 150 : 96));
    // One tree for every eighth out there: a wood is still a wood
    const R = rng(12),
      cone = new THREE.ConeGeometry(0.42, 1.15, 6, 1).translate(0, 0.6, 0),
      ball = new THREE.IcosahedronGeometry(0.5, 1).translate(0, 0.62, 0),
      spruces = [],
      leafy = [],
      every = tier > 1 ? 7 : 14;
    ball.setIndex([...ball.attributes.position.array.keys()].slice(0, ball.attributes.position.count));
    for (const [k, list] of Object.entries(items)) {
      const m = /^(beech|oak|birch|willow|apple|pear|plum|cherry|spruce|snowspruce)\d$/.exec(k)?.[1];
      if (!m) continue;
      const stride = Math.max(1, Math.round(list.length / Math.max(1, Math.ceil(list.length / every))));
      for (let i = 0; i < list.length; i += stride) {
        const t = list[i],
          x = t.x ?? t[0],
          z = t.z ?? t[2] ?? t[1],
          s = 11 + 5 * R(),
          tint = m === "spruce" ? lin("#2f6b3d") : m === "snowspruce" ? lin("#b9d2c8") : m === "birch" ? lin("#9cb84a") : m === "willow" ? lin("#7d9a4a") : lin(["#5f9a3a", "#6fa53c", "#4f8a38"][Math.floor(R() * 3)]);
        if (Math.hypot(x, z) > REACH - 8) continue;
        (/spruce/.test(m) ? spruces : leafy).push([x, z, s, R() * 6, ...tint]);
      }
    }
    if (spruces.length) this.group.add(crowd(this.u, cone, spruces));
    if (leafy.length) this.group.add(crowd(this.u, ball, leafy));
    this.count = { spruces: spruces.length, leafy: leafy.length };
    this.toys();
    this.pins = Array.from({ length: PINS }, (_, i) => this.pin(i));
    this.glow = 1;
    this.group.traverse((o) => (o.renderOrder = o.renderOrder || 2));
    room.group.add(this.group);
    this.group.position.set(-room.origin.x, -room.origin.y, -room.origin.z); // the shaders know the way themselves
    this.group.updateMatrixWorld(true);
  }
  /** Where a place on the island is on the dish, in the world. */
  where(x, z, up = 0, out = new THREE.Vector3()) {
    const k = this.at[3] / REACH,
      g = this.room.ground,
      y = g ? Math.max(0, g.heightAt(x, z)) : 0,
      o = this.room.origin;
    return out.set(o.x + this.at[0] + x * k, o.y + this.at[1] + y * STEEP * k + up, o.z + this.at[2] + z * k);
  }
  /** The places one looks for: our house, the headquarters, the lighthouse … */
  toys() {
    const box = (w, h, d, c, x = 0, y = 0, z = 0) => paintGeo(new THREE.BoxGeometry(w, h, d).translate(x, y + h / 2, z), c),
      cone = (r, h, n, c, x = 0, y = 0, z = 0, t = 0) => paintGeo(new THREE.ConeGeometry(r, h, n).rotateY(t).translate(x, y + h / 2, z), c),
      cyl = (a, b, h, c, x = 0, y = 0, z = 0, n = 12) => paintGeo(new THREE.CylinderGeometry(a, b, h, n).translate(x, y + h / 2, z), c),
      ball = (r, c, x, y, z, s = 1) => paintGeo(new THREE.SphereGeometry(r, 12, 8).scale(1, s, 1).translate(x, y, z), c);
    const T = {
      shop: [P.shop, [box(15, 8, 9, "#f0d9b0"), box(15.4, 1, 9.4, "#3f7fb0", 0, 7), cone(11.6, 8, 4, "#b98a3e", 0, 8, 0, Math.PI / 4), box(2, 5, 2, "#b5553a", 4, 11)]],
      hq: [{ x: P.hq.x + 13, z: P.hq.z - 3 }, [cyl(5.6, 4.2, 6, "#d8433f", 0, 0, 0, 16), ball(7, "#f59ac0", 0, 7, 0, 0.62), ball(4.4, "#f7b2d0", 0, 10.4, 0, 0.7), ball(1.9, "#e0202c", 0, 14.2, 0)]],
      lighthouse: [P.lighthouse, [cyl(2.6, 4.2, 16, "#f4efe4"), cyl(3.1, 3.5, 4, "#d8433f", 0, 6), cyl(2.8, 2.8, 3.4, "#ffd95e", 0, 16), cone(3.8, 4, 12, "#d8433f", 0, 19)]],
      windmill: [P.windmill, [cyl(3, 4.8, 11, "#f1e6d0", 0, 0, 0, 8), ball(3.4, "#8a5a34", 0, 11.4, 0), box(1, 18, 0.6, "#fff6e4", 0, 3.4, 4), box(18, 1, 0.6, "#fff6e4", 0, 12, 4)]],
      farm: [P.farm, [box(13, 5, 8, "#c5443f"), cone(10.6, 5.5, 4, "#8a5a34", 0, 5, 0, Math.PI / 4)]],
      factory: [P.factory, [box(22, 9, 14, "#8d939b"), cyl(1.8, 2.4, 20, "#777d86", -6, 0, 0), cyl(1.8, 2.4, 24, "#777d86", 0, 0, 2), cyl(1.8, 2.4, 17, "#777d86", 6, 0, -1)]],
      bogHut: [P.bogHut, [box(7, 5, 6, "#7a5a3e"), cone(7, 6, 4, "#5f7a44", 0, 5, 0, Math.PI / 4)]],
      ruin: [P.ruin, [cyl(5, 5.6, 9, "#a8a4a0", 0, 0, 0, 10), box(3, 13, 3, "#b5b1ab", 6, 0, 2)]],
      peak: [P.peak, [cyl(0.5, 0.5, 13, "#7a4a2a"), box(7, 4.4, 0.6, "#d8433f", 3.6, 8.4)]],
    };
    this.landmarks = {};
    for (const [k, [at, parts]] of Object.entries(T)) {
      if (!at || Math.hypot(at.x, at.z) > REACH) continue;
      const g = mergeToys(parts),
        col = g.attributes.aCol.array,
        m = crowd(this.u, new THREE.BoxGeometry(1, 1, 1), [[at.x, at.z, 1, 0, 1, 1, 1]]);
      // The same as the trees, with a colour in every corner
      const geo = m.geometry,
        n = g.attributes.position.count,
        tint = new Float32Array(n * 3);
      for (let i = 0; i < n; i++) tint.set(col.slice(i * 4, i * 4 + 3), i * 3);
      geo.setAttribute("position", g.attributes.position);
      geo.setAttribute("normal", g.attributes.normal);
      geo.setAttribute("aTint", new THREE.BufferAttribute(tint, 3));
      geo.setIndex(g.index);
      this.group.add((this.landmarks[k] = m));
    }
  }
  /** A birthday candle that says: here! */
  pin(i) {
    const list = [
        paintGeo(new THREE.CylinderGeometry(0.011, 0.013, 0.12, 9).translate(0, 0.06, 0), "#fff6e4"),
        paintGeo(new THREE.CylinderGeometry(0.0135, 0.0142, 0.018, 9).translate(0, 0.03, 0), "#f59ac0"),
        paintGeo(new THREE.CylinderGeometry(0.0122, 0.0132, 0.018, 9).translate(0, 0.066, 0), "#f59ac0"),
        paintGeo(new THREE.CylinderGeometry(0.0118, 0.0124, 0.018, 9).translate(0, 0.1, 0), "#f59ac0"),
        paintGeo(new THREE.SphereGeometry(0.013, 9, 7).scale(1, 2.1, 1).translate(0, 0.152, 0), "#ffb02e", 1),
      ],
      m = new THREE.Mesh(
        mergeToys(list),
        new THREE.ShaderMaterial({
          uniforms: { ...this.u, uSelf: { value: new THREE.Vector3(1, 0.5, 0.2) } },
          defines: { ...DEFINES },
          vertexShader: GLSL_COMMON + `attribute vec4 aCol; varying vec4 vC; varying vec3 vN, vW; void main(){ vC = aCol; vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; vN = normalize(mat3(modelMatrix) * normal); gl_Position = projectionMatrix * viewMatrix * w; }`,
          fragmentShader: GLSL_COMMON + GLSL_LIGHT + WORLD + LIGHT + `uniform vec3 uSelf; varying vec4 vC; varying vec3 vN, vW; void main(){ vec3 c = tableLight(mix(vC.rgb, vC.rgb * uSelf * 1.4, 1.0 - step(0.5, vC.a) - step(0.9, vC.g)), normalize(vN), 0.3, vW); gl_FragColor = vec4(mix(c, uSelf * (2.2 + 0.7 * sin(uTime * 11.0)) + 0.25, vC.a), 1.0); }`,
        }),
      );
    m.frustumCulled = false;
    m.visible = false;
    this.group.add(m);
    return { i, m, on: 0, k: new Spring(0, 190, 11), x: 0, z: 0 };
  }
  /** Lights a candle at a place on the island; `colour` is a three.js colour. Without a place it goes out. */
  mark(i, at, colour = "#ff8a3c") {
    const p = this.pins[i];
    if (!at) return void (p.on = 0);
    if (p.x !== at.x || p.z !== at.z) p.k.x = 0;
    (p.x = at.x), (p.z = at.z), (p.on = 1);
    const c = new THREE.Color(colour);
    this.u.uPinCol.value[i].set(c.r, c.g, c.b);
    p.m.material.uniforms.uSelf.value.set(c.r, c.g, c.b);
  }
  clear() {
    for (const p of this.pins) p.on = 0;
  }
  update(dt, lamp) {
    this.glow = damp(this.glow, this.pins.some((p) => p.on) ? 1.15 : 1, 2, dt);
    this.u.uMapLight.value.copy(lamp).multiplyScalar(this.glow);
    for (const p of this.pins) {
      const k = Math.max(0, p.k.step(dt, p.on));
      p.m.visible = k > 0.01;
      this.u.uPins.value[p.i].set(p.x, p.z, clamp(k), p.i * 0.37);
      if (!p.m.visible) continue;
      this.where(p.x, p.z, 0, p.m.position);
      p.m.scale.setScalar(k * 1.5);
      p.m.updateMatrixWorld(true);
    }
  }
}
