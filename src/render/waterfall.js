// The waterfall in Himmelbjerget: three curtains of water that fall as fast as water does, foam where they land,
// mist, drops, and a rainbow that comes back together with the colours. All of it is moved by the graphics card.
import * as THREE from "three";
import { shader } from "./globals.js";
import { FALL, BROOK } from "../world/gorge.js";
import { rng, TAU, lerp } from "../core/math.js";

const { x: X, top: TOP, land: LAND, pool: POOL } = FALL;
const TIME = 1.55; // seconds from the hole to the pool
// Water belongs to the drawing: it leaves the note of what is coloured as it was.
const WET = {
  transparent: true,
  side: THREE.DoubleSide,
  blending: THREE.CustomBlending,
  blendSrc: THREE.SrcAlphaFactor,
  blendDst: THREE.OneMinusSrcAlphaFactor,
  blendSrcAlpha: THREE.ZeroFactor,
  blendDstAlpha: THREE.OneFactor,
};

export class Waterfall {
  constructor(scene, ground, water, tex) {
    this.group = new THREE.Group();
    scene.add(this.group);
    this.rock(ground.gorgeWall, tex);
    // The pool and the brook are ordinary water
    water.add(scene, water.disc(POOL.x, POOL.z, POOL.rx * 1.12, POOL.rz * 1.12, POOL.y, 1));
    water.add(scene, water.ribbon(BROOK, 0.78, 2.3));
    this.hole();
    this.curtains();
    this.foam();
    this.mist();
    this.bow();
  }
  add(geo, mat, order) {
    const m = new THREE.Mesh(geo, mat);
    m.renderOrder = order;
    this.group.add(m);
    return m;
  }
  /** The same stone as the rest of the mountain, dark and shining where the water splashes on it. */
  rock({ pos, shade, idx }, tex) {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute("aShade", new THREE.Float32BufferAttribute(shade, 2));
    g.setIndex(idx);
    g.computeVertexNormals();
    const m = this.add(
      g,
      shader({
        side: THREE.DoubleSide,
        uniforms: { uDetB: { value: tex.groundB } },
        vertex: `attribute vec2 aShade; varying vec2 vS; varying vec3 vW, vN; void main(){ vS = aShade; vW = position; vN = normal; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }`,
        fragment: /* glsl */ `
          uniform sampler2D uDetB; varying vec2 vS; varying vec3 vW, vN;
          void main(){
            vec3 v = normalize(cameraPosition - vW), n = normalize(vN); if (dot(n, v) < 0.0) n = -n;
            vec3 f = normalize(cross(dFdx(vW), dFdy(vW))); if (dot(f, v) < 0.0) f = -f; n = normalize(mix(n, f, 0.3));
            vec3 w = pow(abs(n), vec3(4.0)); w /= w.x + w.y + w.z;
            float r1 = texture2D(uDetB, vW.zy * 0.13).g * w.x + texture2D(uDetB, vW.xz * 0.13).g * w.y + texture2D(uDetB, vW.xy * 0.13).g * w.z;
            float r2 = texture2D(uDetB, vW.zy * 0.034 + 0.3).g * w.x + texture2D(uDetB, vW.xz * 0.034).g * w.y + texture2D(uDetB, vW.xy * 0.034 + 0.3).g * w.z;
            float nz = texture2D(uNoise, vW.xy * 0.05).r;
            vec3 rock = mix(vec3(0.17, 0.16, 0.17), vec3(0.56, 0.52, 0.47), smoothstep(0.10, 0.85, (r1 + r2) * 0.6)) * vS.y;
            float low = 1.0 - smoothstep(20.0, 27.0, vW.y + nz * 5.0);
            rock = mix(rock, vec3(0.20, 0.30, 0.10) * (0.7 + 0.6 * r1), max(smoothstep(0.45, 0.8, n.y + (r2 - 0.5) * 0.4), 0.55 * smoothstep(0.52, 0.66, nz) * low) * (1.0 - smoothstep(30.0, 36.0, vW.y)));
            rock = mix(rock, vec3(0.62, 0.66, 0.72), smoothstep(0.5, 0.75, n.y) * smoothstep(33.0, 38.0, vW.y));
            float wet = smoothstep(4.6, 1.6, abs(vW.x - (${X.toFixed(1)})) + (nz - 0.5) * 3.0) * smoothstep(-91.0, -92.6, vW.z); wet = max(wet, smoothstep(1.4, 0.2, vW.y - ${FALL.floor.toFixed(1)} + (nz - 0.5)) * 0.7);
            rock *= mix(1.0, 0.52, wet);
            float sh = sunShadow(vW, n) * cloudShadow(vW.xz);
            vec3 c = storyLight(rock, n, v, vW, vS.x, sh * mix(0.45, 1.0, vS.x), wet * 0.62, vec3(0.0), 0.12);
            gl_FragColor = vec4(applyFog(c, vW), 0.0);
          }`,
      }),
      9,
    );
    this.stone = m.material;
    // It throws and catches shadows like everything else
    const s = new THREE.Mesh(g, m.material);
    s.layers.set(2);
    s.castShadow = true;
    s.raycast = () => {};
    this.group.add(s);
  }
  /** The dark cleft that the water comes out of. */
  hole() {
    const g = new THREE.CircleGeometry(1, 28);
    const p = g.attributes.position;
    for (let i = 1; i < p.count; i++) {
      const a = Math.atan2(p.getY(i), p.getX(i)),
        r = 1 + 0.12 * Math.sin(a * 3 + 1) + 0.08 * Math.sin(a * 5);
      p.setXY(i, p.getX(i) * r * 1.55, p.getY(i) * r * 1.25);
    }
    g.rotateX(-0.1).translate(X, TOP.y + 0.35, TOP.z + 0.16);
    this.add(g, shader({ side: THREE.DoubleSide, vertex: `varying vec3 vW; void main(){ vW = position; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }`, fragment: `varying vec3 vW; void main(){ gl_FragColor = vec4(applyFog(vec3(0.012, 0.016, 0.026) * (uSkyCol + uSunCol * 0.3), vW), 0.0); }` }), 4);
  }
  curtains() {
    const pos = [],
      dat = [],
      idx = [],
      NX = 12,
      NT = 44;
    // [half width at the top, at the bottom, metres in front, seed]
    [[1.15, 2.1, -0.32, 0.61], [1.0, 1.85, 0, 0.13], [1.05, 2.25, 0.3, 0.83]].forEach(([w0, w1, out, seed], layer) => {
      for (let j = 0; j <= NT; j++) {
        const t = j / NT,
          w = lerp(w0, w1, t ** 0.8);
        for (let i = 0; i <= NX; i++) {
          const u = (i / NX) * 2 - 1;
          pos.push(X + u * w, TOP.y - (TOP.y - POOL.y + 0.1) * t * t - 0.12 * u * u * (1 - t), TOP.z - 0.1 + (LAND - TOP.z + 0.1) * t + out * (0.15 + 0.85 * t) + 0.34 * (1 - u * u) * t);
          dat.push(u, t, layer, seed);
          if (i < NX && j < NT) {
            const a = layer * (NT + 1) * (NX + 1) + j * (NX + 1) + i,
              b = a + NX + 1;
            idx.push(a, b, a + 1, a + 1, b, b + 1);
          }
        }
      }
    });
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute("aFall", new THREE.Float32BufferAttribute(dat, 4));
    g.setIndex(idx);
    this.water = this.add(
      g,
      shader({
        ...WET,
        depthWrite: true,
        vertex: /* glsl */ `
          attribute vec4 aFall; varying vec4 vF; varying vec3 vW;
          void main(){
            vec3 p = position; float t = aFall.y, run = t * 7.0 - uTime * ${(7 / TIME).toFixed(3)};
            p.x += (sin(run * 1.3 + aFall.w * 20.0) * 0.05 + sin(uTime * 0.7 + aFall.w * 9.0) * 0.05) * t;
            p.z += sin(run * 2.1 + aFall.x * 3.0 + aFall.w * 11.0) * 0.07 * t;
            vF = aFall; vW = p; gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
          }`,
        fragment: /* glsl */ `
          varying vec4 vF; varying vec3 vW;
          void main(){
            float u = vF.x, t = vF.y, wide = 0.55 + 0.45 * t;
            // Seen in time instead of metres the water falls evenly, so the pattern can simply glide
            float run = t - uTime * ${(1 / TIME).toFixed(4)};
            vec2 q = vec2(u * wide + vF.w * 3.7, run);
            float a = texture2D(uNoise, q * vec2(0.50, 0.17)).r, b = texture2D(uNoise, q * vec2(0.19, 0.047) + 0.37).a, c = texture2D(uNoise, q * vec2(0.43, 0.125) + 0.11).a;
            float n = a * 0.55 + b * 0.45, edge = 1.0 - abs(u);
            float body = smoothstep(0.02, 0.20, edge * (0.75 + 0.25 * t) - 0.06 + (n - 0.5) * (0.55 + 0.75 * t));
            // Behind and in front of the curtain there are only strands
            if (vF.z < 0.5) body *= smoothstep(0.40, 0.52, b); else if (vF.z > 1.5) body *= smoothstep(0.50, 0.60, n * 0.6 + c * 0.4) * smoothstep(0.02, 0.2, t);
            // It opens for the child, on both sides of the water
            vec3 to = uPlayer.xyz + vec3(0.0, 0.5, 0.0) - cameraPosition, r = vW - cameraPosition; float far = length(to), along = dot(r, to / far), off = length(r - to / far * along);
            if (along < far + 0.4) body *= smoothstep(0.7, 2.1, off + (n - 0.5) * 1.1);
            body *= smoothstep(0.5, 2.8, distance(cameraPosition, vW)); // and never right in front of the lens
            if (body < 0.03) discard;
            vec3 col = mix(vec3(0.045, 0.30, 0.44), vec3(0.24, 0.60, 0.74), smoothstep(0.34, 0.56, n + 0.08 * t));
            float white = smoothstep(0.50, 0.62, b * 0.5 + c * 0.42 + 0.10 * t + 0.05 * smoothstep(0.35, 0.0, edge));
            white = max(white, smoothstep(0.86, 1.0, t + (c - 0.5) * 0.2));
            // Close by, every strand is made of finer ones
            float near = smoothstep(11.0, 4.0, distance(cameraPosition, vW)), fine = texture2D(uNoise, q * vec2(1.15, 0.36) + 0.7).a;
            white = mix(white, sat(white + (fine - 0.5) * 2.4) * 0.92, near);
            col = mix(col, vec3(0.80, 0.86, 0.90), white);
            vec3 v = normalize(cameraPosition - vW), nn = normalize(vec3((b - 0.5) * 1.6 + u * 0.5, 0.25, 1.0));
            float sh = sunShadow(vW, nn) * cloudShadow(vW.xz), inside = smoothstep(0.1, -0.35, v.z);
            vec3 o = storyLight(col, nn, v, vW, 1.0, sh, 0.30 * (1.0 - white), vec3(0.4, 0.5, 0.5), 0.25);
            // From behind the daylight shines through it like through a window
            o = mix(o, mix(vec3(0.05, 0.40, 0.55), vec3(0.42, 0.78, 0.88), white * 0.7 + fine * 0.3) * (uSunCol * 0.42 + uSkyCol * 0.5), inside * 0.85);
            o += uNight * vec3(0.09, 0.15, 0.27) * (0.2 + 0.8 * white); // silver in the moonlight
            gl_FragColor = vec4(applyFog(o, vW), body * mix(mix(0.90, 1.0, white), 0.62 + 0.25 * white, inside));
          }`,
      }),
      42,
    );
  }
  /** Boiling white where it lands, and rings that run out over the pool. */
  foam() {
    const pos = [],
      dat = [],
      idx = [],
      n = 48,
      m = 9;
    for (let j = 0; j <= m; j++)
      for (let i = 0; i <= n; i++) {
        const a = (i / n) * TAU,
          k = j / m,
          x = POOL.x + Math.cos(a) * POOL.rx * k,
          z = POOL.z + Math.sin(a) * POOL.rz * k;
        pos.push(x, POOL.y + 0.03, z);
        dat.push(x - X, z - LAND - 0.15, k);
        if (i < n && j < m) {
          const q = j * (n + 1) + i;
          idx.push(q, q + 1, q + n + 1, q + 1, q + n + 2, q + n + 1);
        }
      }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute("aAt", new THREE.Float32BufferAttribute(dat, 3));
    g.setIndex(idx);
    this.add(
      g,
      shader({
        ...WET,
        depthWrite: false,
        vertex: /* glsl */ `
          attribute vec3 aAt; varying vec3 vA, vW;
          void main(){ vec3 p = position; float d = length(vec2(max(abs(aAt.x) - 1.5, 0.0), aAt.y)); p.y += 0.07 * sin(d * 5.0 - uTime * 6.5) * exp(-d * 0.9); vA = aAt; vW = p; gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0); }`,
        fragment: /* glsl */ `
          varying vec3 vA, vW;
          void main(){
            float d = length(vec2(max(abs(vA.x) - 1.5, 0.0), vA.y));
            vec2 q = vA.xy * 0.085, away = normalize(vec2(vA.x * 0.6, vA.y) + 1e-3) * uTime * 0.028;
            float cells = texture2D(uNoise, q * 1.3 - away).g, fine = texture2D(uNoise, q * 3.1 - away * 2.0).a;
            float boil = smoothstep(1.15, 0.35, d + (fine - 0.5) * 1.5);
            float ring = smoothstep(0.35, 0.85, sin(d * 4.4 - uTime * 4.2 + (fine - 0.5) * 5.0)) * smoothstep(3.6, 0.9, d) * smoothstep(0.38, 0.56, fine + 0.10);
            float lace = smoothstep(0.36, 0.5, cells) * smoothstep(3.4, 0.7, d) * 0.9;
            float f = max(boil, max(ring * 0.75, lace)) * smoothstep(1.0, 0.88, vA.z);
            if (f < 0.02) discard;
            float sh = sunShadow(vW, vec3(0.0, 1.0, 0.0)) * cloudShadow(vW.xz);
            vec3 c = vec3(0.90, 0.95, 0.97) * (uSunCol * 0.55 * (0.35 + 0.65 * sh) + uSkyCol * 0.62);
            gl_FragColor = vec4(applyFog(c, vW), f * 0.94);
          }`,
      }),
      41,
    );
  }
  mist() {
    const R = rng(77),
      quad = new THREE.PlaneGeometry(2, 2),
      g = new THREE.InstancedBufferGeometry(),
      N = 34,
      DROPS = 70,
      a = [],
      b = [];
    g.setAttribute("position", quad.attributes.position);
    g.setIndex(quad.index);
    for (let i = 0; i < N; i++) {
      const u = R.range(-1, 1);
      a.push(X + u * 1.9, POOL.y + 0.1, LAND + R.range(-0.2, 0.5), 0);
      b.push(u * 0.5 + R.range(-0.15, 0.15), R.range(0.5, 1.25), R.range(0.1, 0.65), R());
    }
    for (let i = 0; i < DROPS; i++) {
      const u = R.range(-1, 1);
      a.push(X + u * 1.9, POOL.y + 0.05, LAND + R.range(-0.1, 0.4), 1);
      b.push(u * 0.9 + R.range(-0.5, 0.5), R.range(1.7, 3.6), R.range(-0.3, 1.5), R());
    }
    g.setAttribute("aFrom", new THREE.InstancedBufferAttribute(new Float32Array(a), 4));
    g.setAttribute("aGo", new THREE.InstancedBufferAttribute(new Float32Array(b), 4));
    g.instanceCount = N + DROPS;
    g.boundingSphere = new THREE.Sphere(new THREE.Vector3(X, POOL.y + 2, LAND), 7);
    this.add(
      g,
      shader({
        ...WET,
        blendSrc: THREE.OneFactor,
        depthWrite: false,
        vlight: true,
        vertex: /* glsl */ `
          attribute vec4 aFrom, aGo; varying vec2 vQ; varying vec4 vA; varying vec3 vW; varying float vSun;
          void main(){
            float drop = aFrom.w, life = mix(3.6, 0.42 * aGo.y * 0.55, drop), age = fract(uTime / life + aGo.w), s = age * life;
            vec3 c = aFrom.xyz + vec3(aGo.x, 0.0, aGo.z) * s;
            c.y += mix(aGo.y * (1.0 - exp(-s * 0.9)) * 1.9, aGo.y * s - 4.6 * s * s, drop);
            c.xz += uWind.xy * uWind.z * 0.10 * s * s * (1.0 - drop);
            float size = mix(0.45 + 1.5 * sqrt(age), 0.045 * (1.0 - 0.5 * age), drop);
            vec3 right = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]), up = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
            vSun = 0.25 + 0.75 * sunShadowV(c + vec3(0.0, 0.6, 0.0));
            vW = c + (right * position.x + up * position.y) * size; vQ = position.xy;
            vA = vec4(mix(0.26 * sin(3.1416 * pow(age, 0.7)), 0.9, drop), drop, aGo.w, smoothstep(1.2, 4.5, distance(cameraPosition, c)));
            vec3 to = uPlayer.xyz + vec3(0.0, 0.5, 0.0) - cameraPosition, r = c - cameraPosition; float far = length(to), along = dot(r, to / far);
            if (along < far) vA.w *= smoothstep(0.6, 2.8, length(r - to / far * along));
            gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.0);
          }`,
        fragment: /* glsl */ `
          varying vec2 vQ; varying vec4 vA; varying vec3 vW; varying float vSun;
          void main(){
            float r = length(vQ); if (r > 1.0) discard;
            float soft = pow(1.0 - r * r, 1.6) * (0.55 + 0.9 * texture2D(uNoise, vQ * 0.11 + vA.z * 3.0 + vec2(0.0, uTime * 0.01)).a);
            float a = vA.x * mix(soft, smoothstep(1.0, 0.7, r), vA.y) * mix(vA.w, 1.0, vA.y);
            vec3 c = vec3(0.92, 0.96, 1.0) * (uSunCol * 0.42 * vSun + uSkyCol * 0.7);
            gl_FragColor = vec4(applyFog(c, vW) * a, a);
          }`,
      }),
      65,
    );
  }
  /** Red outside, violet inside; and faintly, further out, the other way round. A pale one at night. */
  bow() {
    const pos = [],
      dat = [],
      idx = [],
      n = 40;
    [[4.35, 0.95, 1, 0.62], [6.0, 0.95, -1, 0.2]].forEach(([r, w, way, k], s) => {
      for (let i = 0; i <= n; i++) {
        const a = (i / n) * Math.PI;
        for (const e of [0, 1]) {
          pos.push(Math.cos(a) * (r + e * w), Math.sin(a) * (r + e * w), 0);
          dat.push(way > 0 ? e : 1 - e, i / n, k);
        }
        if (i < n) {
          const q = s * (n + 1) * 2 + i * 2;
          idx.push(q, q + 1, q + 2, q + 1, q + 3, q + 2);
        }
      }
    });
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute("aBow", new THREE.Float32BufferAttribute(dat, 3));
    g.setIndex(idx);
    g.boundingSphere = new THREE.Sphere(new THREE.Vector3(X, POOL.y + 3, POOL.z), 9);
    this.add(
      g,
      shader({
        ...WET,
        blendSrc: THREE.OneFactor,
        depthWrite: false,
        vertex: /* glsl */ `
          attribute vec3 aBow; varying vec3 vB, vW;
          void main(){
            // It always stands in front of whoever looks at it, as rainbows do
            vec3 c = vec3(${X.toFixed(1)} + 0.6, ${(POOL.y - 0.4).toFixed(2)}, ${(POOL.z - 0.5).toFixed(2)}); vec2 d = normalize(cameraPosition.xz - c.xz);
            d = normalize(mix(vec2(0.0, 1.0), d, 0.8));
            vW = c + vec3(d.y, 0.0, -d.x) * position.x + vec3(0.0, position.y, 0.0); vB = aBow; gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.0);
          }`,
        fragment: /* glsl */ `
          varying vec3 vB, vW;
          void main(){
            float x = clamp(vB.x, 0.0, 1.0) * 5.999; vec3 c[6]; c[0] = vec3(0.34, 0.10, 0.80); c[1] = vec3(0.06, 0.36, 0.95); c[2] = vec3(0.10, 0.75, 0.30); c[3] = vec3(1.0, 0.88, 0.10); c[4] = vec3(1.0, 0.45, 0.05); c[5] = vec3(1.0, 0.10, 0.16);
            float y = max(x - 0.5, 0.0); int i = int(y), j = min(i + 1, 5); vec3 band = mix(c[i], c[j], smoothstep(0.0, 1.0, fract(y)));
            float ends = smoothstep(0.02, 0.22, vB.y) * smoothstep(0.98, 0.78, vB.y), rim = smoothstep(0.0, 0.16, vB.x) * smoothstep(1.0, 0.86, vB.x);
            float mist = 0.55 + 0.6 * texture2D(uNoise, vW.xy * 0.045 + vec2(0.0, -uTime * 0.02)).r;
            float a = vB.z * ends * rim * mist * restoreAt(vec2(${X.toFixed(1)}, ${POOL.z.toFixed(1)})) * mix(1.0, 0.5, uNight) * smoothstep(2.0, 7.0, distance(cameraPosition, vW)) * smoothstep(90.0, 45.0, distance(cameraPosition, vW));
            if (a < 0.004) discard;
            // The moon makes rainbows too. They are nearly white.
            band = mix(band * (0.55 + 0.45 * dot(uSunCol, vec3(0.33))), mix(vec3(0.30, 0.38, 0.52), band, 0.32) * 0.55, uNight);
            gl_FragColor = vec4(band * a, a * mix(0.42, 0.2, uNight));
          }`,
      }),
      66,
    );
  }
}
