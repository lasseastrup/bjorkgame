// Grass: patches of blades around the camera, grown in the vertex shader from the maps.
import * as THREE from "three";
import { shader, G } from "./globals.js";
import { KEEP_ALPHA } from "./flora.js";
import { rng } from "../core/math.js";

const CELL = 8;

function patch(blades, segs, seed) {
  const R = rng(seed);
  const geo = new THREE.InstancedBufferGeometry();
  const n = Math.ceil(Math.sqrt(blades)),
    vpb = segs * 2 + 1,
    total = n * n;
  const a = new Float32Array(total * vpb * 4),
    b = new Float32Array(total * vpb * 2),
    idx = [];
  // Shuffle so that drawing only the first part of the buffer thins the patch evenly.
  const order = Array.from({ length: total }, (_, i) => i);
  for (let i = total - 1; i > 0; i--) {
    const j = (R() * (i + 1)) | 0;
    [order[i], order[j]] = [order[j], order[i]];
  }
  let v = 0;
  for (let q = 0; q < total; q++) {
    const o = order[q],
      x = ((o % n) + R()) / n - 0.5,
      z = (((o / n) | 0) + R()) / n - 0.5,
      r1 = R(),
      r2 = R(),
      base = v;
    for (let i = 0; i <= segs; i++) {
      const t = i / segs;
      for (const s of i === segs ? [0] : [-1, 1]) {
        a.set([x, z, r1, r2], v * 4);
        b.set([s, t], v * 2);
        v++;
      }
    }
    for (let i = 0; i < segs; i++) {
      const k = base + i * 2;
      if (i === segs - 1) idx.push(k, k + 1, k + 2);
      else idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2);
    }
  }
  geo.setAttribute("position", new THREE.BufferAttribute(a, 4));
  geo.setAttribute("aV", new THREE.BufferAttribute(b, 2));
  geo.setIndex(v > 65535 ? new THREE.BufferAttribute(new Uint32Array(idx), 1) : new THREE.BufferAttribute(new Uint16Array(idx), 1));
  geo.userData.ipb = (segs * 2 - 1) * 3;
  return geo;
}

export class Grass {
  constructor(scene, ground, density = 1) {
    this.ground = ground;
    this.density = density;
    this.scaleU = { value: 1 };
    // near: until, blades, segments, width, height factor
    const defs = [
      [13, 2300, 4, 0.06],
      [30, 1050, 2, 0.095],
      [62, 400, 1, 0.19],
      [104, 130, 1, 0.38],
    ];
    this.lods = defs.map(([until, blades, segs, width], i) => {
      const geo = patch(blades, segs, 11 + i);
      const max = Math.ceil(((until * 2 + CELL * 2) / CELL) ** 2) + 8;
      const buf = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4).setUsage(THREE.DynamicDrawUsage);
      geo.setAttribute("aCell", buf);
      geo.instanceCount = 0;
      const mat = shader({
        vlight: true,
        side: THREE.DoubleSide,
        defines: { WIDTH: width.toFixed(4), WIDTH2: (defs[i + 1]?.[3] ?? width).toFixed(4), NEXT: ((defs[i + 1]?.[1] ?? 0) / blades).toFixed(3), FADE_OUT: until.toFixed(1), LODI: i },
        ...KEEP_ALPHA,
        uniforms: { uGrassScale: this.scaleU },
        vertex: /* glsl */ `
          uniform sampler2D uHeightTex, uNormalTex, uSplatA, uSplatB, uWorldCol; uniform float uGrassScale; uniform vec4 uPeek;
          attribute vec2 aV; attribute vec4 aCell; varying vec3 vC; varying vec3 vW; varying float vT;
          void main(){
            vec4 B = position4();
            float k = aCell.z; vec2 cs = k < 0.5 ? vec2(1.0, 0.0) : k < 1.5 ? vec2(0.0, 1.0) : k < 2.5 ? vec2(-1.0, 0.0) : vec2(0.0, -1.0);
            vec2 lp = mat2(cs.x, cs.y, -cs.y, cs.x) * B.xy;
            vec2 xz = aCell.xy + lp * ${CELL}.0;
            float r1 = B.z, r2 = B.w, t = aV.y;
            vec2 uv = worldUV(xz);
            vec4 sb = texture2D(uSplatB, uv), sa = texture2D(uSplatA, uv);
            float winter = winterAt(xz);
            float dens = sb.r * (1.0 - 0.86 * winter), tall = sb.a * (1.0 - 0.9 * winter);
            float dist = distance(cameraPosition.xz, xz);
            float alive = aliveAt(xz);
            // In the drawing only scattered pencil tufts stand; paint wakes the rest.
            float tuft = texture2D(uNoise, xz * 0.11).a;
            float keep = mix(smoothstep(0.5, 0.62, tuft) * 0.55, 1.0, smoothstep(0.08, 0.75, alive));
            float show = step(r1, dens * keep * 1.15 - 0.04);
            float h0 = texture2D(uHeightTex, uv).r;
            float dune = smoothstep(120.0, 140.0, xz.x) * smoothstep(-70.0, -50.0, xz.y) * smoothstep(95.0, 75.0, xz.y);
            float H = mix(0.17, 0.40, r2) * (0.66 + 0.55 * dens) + tall * tall * 0.55 * (0.5 + r2) + dune * 0.42;
            float wd = distance(xz, uWave.xy) - uWave.z;
            float pop = uWave.w * exp(-wd * wd * 0.06);
            H *= mix(0.55, 1.0, smoothstep(0.1, 0.9, alive)) * (1.0 + pop * 0.8);
            // Thin out towards the next level so the hand-over cannot be seen.
            float fade = smoothstep(FADE_OUT * 0.55, FADE_OUT, dist * uGrassScale), pick = fract(r1 * 17.31 + r2 * 3.7);
            float hollow = offHoles(vec3(xz.x, h0, xz.y), 1.0, 2.1);
            H *= show * (1.0 - fade * smoothstep(NEXT - 0.12, NEXT + 0.12, pick)) * hollow;
            #if LODI > 0
              H *= 1.12;
            #endif
            #if LODI == 0
              // Tall grass ducks under the line of sight: never a blade across the lens or somebody's face.
              vec2 ca = uPeek.xz - cameraPosition.xz, cd = xz - cameraPosition.xz;
              float along = sat(dot(cd, ca) / max(dot(ca, ca), 0.01)), off = length(cd - ca * along);
              float free = max(0.06, mix(cameraPosition.y - 0.10, uPeek.y - 0.22, along) - h0);
              H = min(H, mix(free, H, max(smoothstep(0.35, 0.9, off - 0.35 * along), smoothstep(6.0, 9.0, dist))));
              H = min(H, mix(max(0.05, cameraPosition.y - 0.14 - h0), H, smoothstep(0.7, 2.4, dist)));
            #endif
            vec2 nn = texture2D(uNormalTex, uv).rg * 2.0 - 1.0;
            vec3 gn = normalize(vec3(nn.x, sqrt(max(0.05, 1.0 - dot(nn, nn))), nn.y));
            // Blade frame: random heading, eased towards facing the viewer
            float a = r1 * 47.0 + r2 * 13.0; vec2 f = vec2(cos(a), sin(a));
            vec2 toCam = normalize(cameraPosition.xz - xz + 1e-3);
            vec2 side = normalize(vec2(-f.y, f.x) * 0.75 + vec2(-toCam.y, toCam.x) * (dot(vec2(-f.y, f.x), vec2(-toCam.y, toCam.x)) < 0.0 ? -0.75 : 0.75));
            float gust = gustAt(xz);
            float lean = (0.22 + 0.42 * r2) * H + tall * 0.12;
            vec2 bend = f * lean + uWind.xy * uWind.z * H * (gust * 0.95 + 0.12 + 0.10 * sin(uTime * 3.1 + r1 * 30.0 + xz.x * 0.6) * (0.4 + gust));
            vec3 boom = boomAt(xz);
            bend += boom.xy * H * 0.85; H *= 1.0 + 0.55 * boom.z;
            if (uBeat.x > 0.002) { float s = beatAt(xz, 0.0); bend += uBeat.zw * s * uBeat.x * H * 0.62; H *= 1.0 + uBeat.x * 0.26 * (s * s - 0.4); }
            float squash = 0.0;
            for (int i = 0; i < ${G.uPush.value.length}; i++) {
              vec3 d = vec3(xz.x, h0, xz.y) - uPush[i].xyz; float r = uPush[i].w, l = length(d.xz);
              float q = sat(1.0 - l / max(r, 0.01)) * step(abs(d.y), 1.2);
              bend += d.xz / max(l, 0.05) * q * H * 1.3; squash = max(squash, q);
            }
            float tt = t * t;
            vec3 p = vec3(xz.x, h0 - 0.03, xz.y);
            p.xz += bend * tt;
            float drop = sqrt(max(0.0, 1.0 - min(0.9, dot(bend, bend) / max(H * H, 1e-4)) * 0.75));
            p.y += H * t * mix(1.0, drop, t) * (1.0 - squash * 0.72);
            float w = mix(WIDTH, WIDTH2, fade) * (1.0 - tt * 0.86) * (0.7 + 0.6 * r2) * show * (1.0 + dune * -0.25) * step(0.01, hollow);
            p.xz += side * aV.x * w * 0.5;
            vec3 n = normalize(gn + vec3(side.x * aV.x, 0.0, side.y * aV.x) * 0.28 + vec3(bend.x, 0.0, bend.y) * 0.35 * t);
            vec3 lift = n; hillLift(xz, p, n);
            vec3 col = grassAlbedo(texture2D(uWorldCol, uv).rgb);
            float nz = texture2D(uNoise, xz * 0.031).r;
            col *= 0.86 + 0.28 * nz;
            vec3 root = col * 0.66, tip = col * mix(vec3(1.22, 1.12, 0.95), vec3(1.72, 1.32, 1.0), r1) + vec3(0.035, 0.03, 0.006) * r2;
            // Meadow seed heads turn the tall grass golden and pinkish at the tips.
            tip = mix(tip, vec3(0.62, 0.44, 0.24) * (0.7 + 0.6 * r2), smoothstep(0.35, 0.9, tall) * step(0.55, r1) * 0.8);
            tip = mix(tip, vec3(0.50, 0.55, 0.30), dune * 0.8); root = mix(root, vec3(0.20, 0.22, 0.10), dune * 0.7);
            vec3 alb = mix(root, tip, smoothstep(0.0, 1.0, t));
            alb = mix(alb, vec3(1.0, 0.86, 0.42), sat(boom.z * 0.85) * tt); // the ring of a drum is a wave of light
            float sh = sunShadowV(p + vec3(0.0, 0.12, 0.0)) * cloudShadow(xz);
            vec3 v = normalize(cameraPosition - p);
            float ao = mix(0.55, 1.0, t);
            vec3 c = storyLight(alb, n, v, p, ao, sh, 0.0, vec3(0.9, 1.0, 0.4) * t, 0.12);
            // Gusts flash silver as they pass.
            c += uSunCol * vec3(0.9, 1.0, 0.7) * gust * gust * tt * 0.10 * sh * uWind.z;
            c += (uSunCol * 0.09 + uSkyCol * 0.10) * vec3(1.0, 0.86, 0.45) * boom.z * tt;
            c = applyFog(c, p);
            vC = c; vW = p; vT = t;
            gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
          }`.replace("position4()", "vec4(aB)").replace("attribute vec2 aV;", "attribute vec4 aB; attribute vec2 aV;"),
        light: false,
        fragment: /* glsl */ `varying vec3 vC; varying vec3 vW; varying float vT; void main(){ gl_FragColor = vec4(vC, 0.0); }`,
      });
      geo.setAttribute("aB", geo.attributes.position);
      const mesh = new THREE.Mesh(geo, mat);
      mesh.frustumCulled = false;
      mesh.renderOrder = 6;
      scene.add(mesh);
      return { until, geo, buf, mesh, n: 0, full: geo.index.count, ipb: geo.userData.ipb };
    });
    this.frustum = new THREE.Frustum();
    this.m = new THREE.Matrix4();
    this.sphere = new THREE.Sphere(new THREE.Vector3(), CELL * 0.9);
    this.setDensity(density);
    // Which cells have any grass at all
    this.cells = new Map();
  }
  setDensity(d) {
    this.density = d;
    for (const l of this.lods) l.geo.setDrawRange(0, Math.floor((l.full / l.ipb) * Math.min(1, d)) * l.ipb);
  }
  info(i, j) {
    const k = i * 1000 + j;
    let c = this.cells.get(k);
    if (c === undefined) {
      const g = this.ground,
        x = (i + 0.5) * CELL,
        z = (j + 0.5) * CELL;
      let any = 0;
      for (let a = -4; a <= 4 && !any; a++) for (let b = -4; b <= 4; b++) if (g.grass(x + a, z + b) > 0.06) any = 1;
      c = any ? { x, z, y: g.heightAt(x, z), rot: Math.abs((i * 7 + j * 13) % 4) } : null;
      this.cells.set(k, c);
    }
    return c;
  }
  update(camera, scale = 1) {
    this.scaleU.value = scale;
    this.m.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    this.frustum.setFromProjectionMatrix(this.m);
    const p = camera.position,
      lods = this.lods,
      reach = lods.at(-1).until / scale;
    for (const l of lods) l.n = 0;
    const list = (this.list ||= []);
    list.length = 0;
    const i0 = Math.floor((p.x - reach) / CELL),
      i1 = Math.floor((p.x + reach) / CELL),
      j0 = Math.floor((p.z - reach) / CELL),
      j1 = Math.floor((p.z + reach) / CELL);
    for (let i = i0; i <= i1; i++)
      for (let j = j0; j <= j1; j++) {
        const c = this.info(i, j);
        if (!c) continue;
        const dx = c.x - p.x,
          dz = c.z - p.z,
          d = Math.max(0, Math.hypot(dx, dz, (c.y - p.y) * 0.8) - CELL * 0.5);
        if (d > reach) continue;
        this.sphere.center.set(c.x, c.y + 0.4, c.z);
        if (!G.uHillOn.value && !this.frustum.intersectsSphere(this.sphere)) continue;
        c.d = d;
        list.push(c);
      }
    list.sort((a, b) => a.d - b.d);
    for (const c of list) {
      const l = lods.find((q) => c.d * scale < q.until);
      if (!l || (l.n + 1) * 4 > l.buf.array.length) continue;
      l.buf.array.set([c.x, c.z, c.rot, 0], l.n * 4);
      l.n++;
    }
    for (const l of lods) {
      l.geo.instanceCount = l.n;
      l.mesh.visible = l.n > 0;
      l.buf.clearUpdateRanges();
      l.buf.addUpdateRange(0, l.n * 4);
      l.buf.needsUpdate = true;
    }
  }
}
