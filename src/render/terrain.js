// Ground: one shared grid per level of detail, displaced in the vertex shader.
import * as THREE from "three";
import { G, shader, GLSL_RAIN } from "./globals.js";
import { SIZE, HALF } from "../world/map.js";

const CHUNK = 32,
  LODS = [64, 32, 16, 8];

const VERT = /* glsl */ `
  uniform sampler2D uHeightTex; attribute vec2 aOff; varying vec3 vWorld; varying float vLift;
  void main(){
    vec2 xz = aOff + position.xz * ${CHUNK}.0;
    float h = texture2D(uHeightTex, worldUV(xz)).r;
    vec3 p = vec3(xz.x, h + position.y, xz.y), n = vec3(0.0, 1.0, 0.0);
    vWorld = p; vLift = 0.0;
    if (uHillOn > 0.5) { vLift = dot(xz, xz) < HILL_R * HILL_R ? 1.0 : 0.0; hillLift(xz, p, n); vWorld = p; }
    gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
  }`;

export class Terrain {
  constructor(scene, ground, tex) {
    this.ground = ground;
    this.chunks = [];
    const n = SIZE / CHUNK;
    for (let j = 0; j < n; j++)
      for (let i = 0; i < n; i++) {
        const x = -HALF + (i + 0.5) * CHUNK,
          z = -HALF + (j + 0.5) * CHUNK;
        let lo = 1e9,
          hi = -1e9;
        for (let v = -8; v <= 8; v++)
          for (let u = -8; u <= 8; u++) {
            const h = ground.heightAt(x + u * 2, z + v * 2);
            lo = Math.min(lo, h);
            hi = Math.max(hi, h);
          }
        if (hi < -4.2) continue;
        const box = new THREE.Box3(new THREE.Vector3(x - 16, lo - 2, z - 16), new THREE.Vector3(x + 16, hi + 1, z + 16));
        this.chunks.push({ x, z, box, sphere: box.getBoundingSphere(new THREE.Sphere()) });
      }
    this.material = shader({
      uniforms: { uDetA: { value: tex.groundA }, uDetB: { value: tex.groundB } },
      vertex: VERT,
      fragment: GLSL_RAIN + /* glsl */ `
        uniform sampler2D uNormalTex, uSplatA, uSplatB, uWorldCol, uDetA, uDetB;
        uniform vec3 uZenith, uHorizon;
        varying vec3 vWorld; varying float vLift;
        void main(){
          vec3 wp = vWorld;
          vec2 xz = wp.xz;
          if (uHillOn > 0.5) { if (vLift > 0.001 && vLift < 0.999) discard; if (vLift > 0.5) xz = (inverse(uHill) * vec4(wp, 1.0)).xz; }
          if (offHoles(wp, 0.98, 0.99) < 0.5) discard;
          vec2 uv = worldUV(xz);
          vec4 a = texture2D(uSplatA, uv), b = texture2D(uSplatB, uv);
          a.a = max(a.a, winterAt(xz) * (1.0 - 0.62 * a.r)); // the paths are trodden
          vec2 nn = texture2D(uNormalTex, uv).rg * 2.0 - 1.0;
          vec3 n = normalize(vec3(nn.x, sqrt(max(0.05, 1.0 - dot(nn, nn))), nn.y));
          float dist = distance(cameraPosition, wp);
          float nz = texture2D(uNoise, xz * 0.031).r, nz2 = texture2D(uNoise, xz * 0.19).a;
          vec3 dA = texture2D(uDetA, xz * 0.23).rgb, dA2 = texture2D(uDetA, xz.yx * 0.061 + 0.4).rgb;
          vec3 dB = texture2D(uDetB, xz * 0.27).rgb, dB2 = texture2D(uDetB, xz.yx * 0.075 + 0.2).rgb;
          float far = smoothstep(18.0, 90.0, dist);
          vec3 det = mix(dA, dA2, 0.35 + 0.45 * far), detB = mix(dB, dB2, 0.35 + 0.45 * far);
          float steep = 1.0 - n.y, level = smoothstep(0.90, 0.965, n.y);

          vec3 grass = texture2D(uWorldCol, uv).rgb;
          grass = grassAlbedo(grass) * (0.62 + 0.76 * det.r);
          vec3 col = grass * (0.86 + 0.28 * nz);
          // Leaf litter: coppery beech leaves
          float lit = smoothstep(0.25, 0.75, b.g + (detB.r - 0.5) * 0.7);
          vec3 litter = mix(vec3(0.19, 0.105, 0.05), vec3(0.46, 0.235, 0.085), detB.r) * (0.75 + 0.5 * nz2);
          float darkwood = smoothstep(-105.0, -125.0, xz.y) * smoothstep(-65.0, -40.0, xz.x);
          litter = mix(litter, vec3(0.07, 0.085, 0.06) * (0.6 + detB.r), darkwood * 0.75);
          col = mix(col, litter, lit * 0.88);
          // Mud
          vec3 mud = mix(vec3(0.07, 0.065, 0.035), vec3(0.17, 0.15, 0.07), det.g);
          col = mix(col, mud, smoothstep(0.2, 0.7, b.b));
          // Sand
          vec3 sand = mix(vec3(0.47, 0.315, 0.15), vec3(0.80, 0.60, 0.335), det.b * 0.8 + nz * 0.25);
          { // Ripples that the wind has left
            float w = xz.x * 0.86 + xz.y * 0.5, warp = texture2D(uNoise, xz * 0.05).r * 5.0 + texture2D(uNoise, xz * 0.21).a * 1.1, r = sin((w + warp) * 5.2), dry = smoothstep(0.5, 1.3, wp.y) * smoothstep(0.45, 0.6, nz2 + nz * 0.5) * (1.0 - far);
            sand *= 1.0 + 0.10 * r * dry; n = normalize(n + vec3(0.86, 0.0, 0.5) * cos((w + warp) * 5.2) * 0.13 * dry * smoothstep(0.3, 0.7, a.g));
          }
          float wetSand = 1.0 - smoothstep(0.1, 0.85, wp.y + 0.12 * sin(xz.x * 0.4 + xz.y * 0.3));
          sand *= mix(1.0, 0.52, wetSand);
          float sm = smoothstep(0.3, 0.7, a.g + (det.b - 0.5) * 0.35);
          col = mix(col, sand, sm);
          // Trodden path
          float pm = smoothstep(0.28, 0.66, a.r + (det.g - 0.5) * 0.55);
          vec3 path = mix(vec3(0.30, 0.18, 0.09), vec3(0.66, 0.46, 0.26), det.g * 0.8 + nz * 0.25);
          col = mix(col, path, pm * (1.0 - sm * 0.6));
          // Rock, triplanar on steep ground. White chalk with flint bands on the western cliffs.
          float rm = smoothstep(0.32, 0.62, a.b + (detB.g - 0.5) * 0.4);
          float gloss = 0.0;
          if (rm > 0.01) {
            vec3 w = pow(abs(n), vec3(4.0)); w /= w.x + w.y + w.z;
            float r1 = texture2D(uDetB, wp.zy * 0.13).g * w.x + texture2D(uDetB, xz * 0.13).g * w.y + texture2D(uDetB, wp.xy * 0.13).g * w.z;
            float r2 = texture2D(uDetB, wp.zy * 0.034 + 0.3).g * w.x + texture2D(uDetB, xz * 0.034).g * w.y + texture2D(uDetB, wp.xy * 0.034 + 0.3).g * w.z;
            float r = r1 * 0.6 + r2 * 0.6;
            vec3 rock = mix(vec3(0.17, 0.16, 0.17), vec3(0.56, 0.52, 0.47), smoothstep(0.15, 0.95, r));
            rock = mix(rock, vec3(0.22, 0.30, 0.12), smoothstep(0.55, 0.9, n.y + (r2 - 0.5) * 0.5) * 0.65 * (1.0 - smoothstep(18.0, 26.0, wp.y)));
            float chalk = smoothstep(-158.0, -172.0, xz.x) * smoothstep(-110.0, -90.0, xz.y);
            float band = smoothstep(0.93, 1.0, sin(wp.y * 2.6 + r2 * 2.0 + nz * 3.0));
            vec3 ch = mix(vec3(0.80, 0.80, 0.74), vec3(1.0, 0.99, 0.94), r) * (1.0 - 0.55 * band);
            rock = mix(rock, ch, chalk);
            col = mix(col, rock, rm);
            n = normalize(n + vec3(r1 - 0.5, 0.0, r2 - 0.5) * 0.5 * rm);
          }
          // Snow
          float snm = smoothstep(0.25, 0.6, a.a + (detB.b - 0.5) * 0.35);
          float drift = 0.0;
          if (snm > 0.01) { // The wind lays snow in drifts: soft backs, blue hollows, fine ripples across
            vec2 q = xz + vec2(3.0, -2.0) * texture2D(uNoise, xz * 0.012).r;
            float w = dot(q, vec2(0.45, 0.89)), a1 = texture2D(uNoise, q * vec2(0.030, 0.062)).r * 9.0, r1 = w * 0.62 + a1, r2 = w * 4.6 + a1 * 1.7 + texture2D(uNoise, q * 0.17).a * 2.2;
            float fine = (1.0 - far) * smoothstep(0.35, 0.7, nz2);
            vec2 tip = vec2(0.45, 0.89) * (cos(r1) * 0.13 + cos(r2) * 0.05 * fine) * (1.0 - steep);
            n = normalize(n + vec3(tip.x, 0.0, tip.y) * snm);
            drift = dot(tip, normalize(uSunDir.xz + 1e-4)); // at noon light alone would not show it, so it is painted
          }
          vec3 snow = mix(vec3(0.40, 0.53, 0.76), vec3(0.70, 0.715, 0.735), smoothstep(0.0, 1.0, 0.62 + drift * 3.6 + (detB.b - 0.5) * 0.28 + (nz - 0.5) * 0.5));
          col = mix(col, snow, snm);
          float sparkle = 0.0;
          if (snm > 0.01 && dist < 34.0) { // Crystals that catch the sun one at a time as one walks by
            vec2 sc = xz * 7.0, id = floor(sc); float s1 = hash12(id), s2 = hash12(id + 31.7);
            vec3 look = normalize(cameraPosition - wp); float px = max(fwidth(sc.x), fwidth(sc.y));
            float turn = fract(s1 * 13.0 + s2 * 5.0 + dot(look.xz, vec2(5.1, 3.7)) + look.y * 2.0);
            sparkle = smoothstep(0.05 + px * 0.9, 0.0, length(fract(sc) - 0.5 - (vec2(s1, s2) - 0.5) * 0.8)) * smoothstep(0.93, 1.0, turn) * min(1.0, 0.09 / max(px, 0.02)) * snm * smoothstep(34.0, 16.0, dist);
          }
          gloss = max(wetSand * sm * 0.55, smoothstep(0.35, 0.8, b.b) * 0.5);
          n = normalize(n + vec3(det.r - 0.5, 0.0, dA2.r - 0.5) * 0.35 * (1.0 - snm) * (1.0 - far));
          // Rain: everything a little darker, and puddles where many feet have been (ground.puddleAt knows the same ones)
          float pool = 0.0, wet = uRain.y * (1.0 - snm), hue = 0.0, lie = 0.0;
          if (wet > 0.01) {
            float deep = texture2D(uNoise, xz * 0.105 + 0.37).r - mix(0.80, 0.585, uRain.y);
            pool = smoothstep(0.0, 0.022, deep) * smoothstep(0.42, 0.62, a.r) * level;
            lie = deep; float rim = smoothstep(-0.075, 0.0, deep) * smoothstep(0.30, 0.62, a.r) * level;
            col *= 1.0 - wet * (0.20 + 0.22 * max(pm, sm) + 0.26 * rim); col = mix(col, col * vec3(0.42, 0.44, 0.50), pool);
            vec3 ring = pool > 0.01 ? rainRings(xz, dist * 0.0011) : vec3(0.0);
            n = normalize(mix(n, vec3(ring.x * 0.55, 1.0, ring.y * 0.55), pool)); gloss = max(gloss, wet * (0.18 + 0.22 * pm)); gloss = mix(gloss, 0.86, pool);
            wet = ring.z;
          } else wet = 0.0;
          float boom = boomAt(xz).z; col = mix(col, vec3(1.0, 0.86, 0.46), sat(boom * 0.8)); // the ring of a drum runs by
          float ao = mix(1.0, 0.72, lit * 0.5) * mix(1.0, 0.8, pm * 0.3);
          vec3 v = normalize(cameraPosition - wp);
          float sh = sunShadow(wp, n) * cloudShadow(xz);
          vec3 c = storyLight(col, n, v, wp, ao, sh, gloss, vec3(0.0), 0.12 + 0.35 * snm);
          c += uSunCol * sparkle * 2.6 * sh;
          if (pool > 0.01) { // the sky lies in it
            vec3 r = reflect(-v, n); float up = sat(r.y), fr = 0.30 + 0.62 * pow(1.0 - sat(dot(n, v)), 3.0);
            vec3 mirror = mix(uHorizon, uZenith, pow(sat(up * 1.2), 0.7)); float cl = smoothstep(0.50, 0.74, texture2D(uNoise, r.xz / (up + 0.3) * 0.11 + 0.2).r);
            c = mix(c, mix(mirror, uSunCol * 0.40 + uFogCol * 0.40, cl * 0.6), pool * fr) + (uSkyCol * 0.35 + uSunCol * 0.12) * wet * pool;
            hue = pool * uRain.w;
            if (hue > 0.01) { // it has caught the colours of the rainbow
              // From the bank and inwards: red, yellow, green, blue, violet, and then the sky in the middle
              float x = lie * 9.0 + (texture2D(uNoise, xz * 0.13 + uTime * 0.004).r - 0.5) * 0.35;
              vec3 seven = sat(vec3(1.5 - abs(4.0 * x - 0.55) * 0.9, 1.35 - abs(4.0 * x - 1.75) * 0.8, 1.35 - abs(4.0 * x - 3.1) * 0.75)) + vec3(0.42, 0.0, 0.0) * smoothstep(0.22, 0.0, abs(x - 0.98));
              c = mix(c, seven * (uSkyCol * 0.75 + uSunCol * 0.34) + c * 0.30, hue * 0.85 * smoothstep(1.45, 0.95, x));
            }
          }
          float caus = smoothstep(0.05, -0.4, wp.y) * smoothstep(-6.0, -0.5, wp.y);
          if (caus > 0.0) { float q = texture2D(uNoise, xz * 0.16 + uTime * 0.03).g; float q2 = texture2D(uNoise, xz * 0.19 - uTime * 0.026).g; c += uSunCol * caus * pow(1.0 - abs(q - q2), 14.0) * 0.28 * sh; }
          if (boom > 0.003) { c += (uSunCol * 0.07 + uSkyCol * 0.08) * vec3(1.0, 0.86, 0.45) * boom; hue = max(hue, min(1.0, boom * 1.5)); }
          gl_FragColor = vec4(applyFog(c, wp), hue); // coloured, even in the drawing
        }`,
    });
    this.lods = LODS.map((seg) => {
      const geo = new THREE.InstancedBufferGeometry();
      const m = seg + 3,
        pos = [],
        idx = [];
      for (let j = 0; j < m; j++)
        for (let i = 0; i < m; i++) {
          const u = Math.min(seg, Math.max(0, i - 1)) / seg - 0.5,
            v = Math.min(seg, Math.max(0, j - 1)) / seg - 0.5;
          const skirt = i === 0 || j === 0 || i === m - 1 || j === m - 1;
          pos.push(u, skirt ? -1.6 : 0, v);
        }
      for (let j = 0; j < m - 1; j++)
        for (let i = 0; i < m - 1; i++) {
          const a = j * m + i,
            b = a + 1,
            c = a + m,
            d = c + 1;
          if ((i + j) & 1) idx.push(a, c, b, b, c, d);
          else idx.push(a, c, d, a, d, b);
        }
      geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
      geo.setIndex(idx);
      const off = new THREE.InstancedBufferAttribute(new Float32Array(this.chunks.length * 2), 2).setUsage(THREE.DynamicDrawUsage);
      geo.setAttribute("aOff", off);
      geo.instanceCount = 0;
      const mesh = new THREE.Mesh(geo, this.material);
      mesh.frustumCulled = false;
      mesh.renderOrder = 10; // after nearer, denser things have filled the depth buffer
      scene.add(mesh);
      return { geo, off, mesh, count: 0 };
    });
    // A coarse copy that only exists for the far shadow cascade (mountain and hill shadows).
    const sg = this.lods[2].geo.clone();
    const so = new Float32Array(this.chunks.length * 2);
    this.chunks.forEach((c, i) => so.set([c.x, c.z], i * 2));
    sg.setAttribute("aOff", new THREE.InstancedBufferAttribute(so, 2));
    sg.instanceCount = this.chunks.length;
    const depth = shader({ light: false, side: THREE.DoubleSide, vertex: VERT, fragment: `void main(){ gl_FragColor = vec4(1.0); }` });
    const sm = new THREE.Mesh(sg, depth);
    sm.customDepthMaterial = depth;
    sm.castShadow = true;
    sm.frustumCulled = false;
    sm.layers.set(1);
    scene.add(sm);
    this.frustum = new THREE.Frustum();
    this.m = new THREE.Matrix4();
    this.scale = 1;
  }
  update(camera) {
    this.m.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    this.frustum.setFromProjectionMatrix(this.m);
    for (const l of this.lods) l.count = 0;
    const p = camera.position;
    let visible = 0;
    for (const c of this.chunks) {
      if (!G.uHillOn.value && !this.frustum.intersectsBox(c.box)) continue;
      visible++;
      const d = c.box.distanceToPoint(p) * this.scale;
      const l = this.lods[d < 26 ? 0 : d < 75 ? 1 : d < 170 ? 2 : 3];
      l.off.array[l.count * 2] = c.x;
      l.off.array[l.count * 2 + 1] = c.z;
      l.count++;
    }
    for (const l of this.lods) {
      l.geo.instanceCount = l.count;
      l.mesh.visible = l.count > 0;
      l.off.clearUpdateRanges();
      l.off.addUpdateRange(0, l.count * 2);
      l.off.needsUpdate = true;
    }
    this.visible = visible;
  }
}
