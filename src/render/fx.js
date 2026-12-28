// Sparkles, puffs, splashes, hearts, notes, rings on the ground, trails and light cones.
// One instanced draw call for every sprite, one for ribbons.
import * as THREE from "three";
import { G, GLSL_COMMON, GLSL_LIGHT, DEFINES, shader } from "./globals.js";
import { clamp, lerp, damp, smooth, TAU } from "../core/math.js";

export const TILE = { soft: 0, dot: 1, spark: 2, star: 3, heart: 4, puff: 5, ring: 6, drop: 7, leaf: 8, note: 9, flake: 10, feather: 11, petal: 12, paper: 13, bubble: 14, bang: 15, what: 16, zed: 17, note2: 18, swirl: 19, paw: 20, splat: 21, ray: 22, crumb: 23 };
const COLS = 8,
  ROWS = 4,
  CELL = 128;

function atlas() {
  const c = document.createElement("canvas");
  c.width = COLS * CELL;
  c.height = ROWS * CELL;
  const x = c.getContext("2d");
  const at = (i, fn) => {
    x.save();
    x.translate((i % COLS) * CELL + CELL / 2, Math.floor(i / COLS) * CELL + CELL / 2);
    x.beginPath();
    x.rect(-CELL / 2, -CELL / 2, CELL, CELL);
    x.clip();
    x.beginPath();
    x.fillStyle = x.strokeStyle = "#fff";
    x.lineCap = x.lineJoin = "round";
    fn(x);
    x.restore();
  };
  const glow = (r, stops) => {
    const g = x.createRadialGradient(0, 0, 0, 0, 0, r);
    for (const [t, a] of stops) g.addColorStop(t, `rgba(255,255,255,${a})`);
    x.fillStyle = g;
    x.fillRect(-64, -64, 128, 128);
  };
  const star = (n, R, r, off = -Math.PI / 2) => {
    x.beginPath();
    for (let i = 0; i < n * 2; i++) {
      const a = off + (i * Math.PI) / n,
        q = i % 2 ? r : R;
      x.lineTo(Math.cos(a) * q, Math.sin(a) * q);
    }
    x.closePath();
  };
  at(0, () => glow(62, [[0, 1], [0.25, 0.62], [0.55, 0.2], [1, 0]]));
  at(1, () => glow(56, [[0, 1], [0.78, 1], [0.92, 0.55], [1, 0]]));
  at(2, () => {
    glow(30, [[0, 1], [0.35, 0.6], [1, 0]]);
    x.fillStyle = "#fff";
    star(4, 60, 6);
    x.fill();
  });
  at(3, () => {
    x.lineWidth = 12;
    star(5, 48, 23);
    x.fill();
    x.stroke();
  });
  at(4, () => {
    x.moveTo(0, 44);
    x.bezierCurveTo(-70, -4, -46, -56, 0, -24);
    x.bezierCurveTo(46, -56, 70, -4, 0, 44);
    x.fill();
  });
  at(5, () => {
    for (let i = 0; i < 26; i++) {
      const a = i * 2.4,
        r = 30 * Math.sqrt(i / 26);
      x.save();
      x.translate(Math.cos(a) * r, Math.sin(a) * r);
      const g = x.createRadialGradient(0, 0, 0, 0, 0, 30);
      g.addColorStop(0, "rgba(255,255,255,.34)");
      g.addColorStop(1, "rgba(255,255,255,0)");
      x.fillStyle = g;
      x.fillRect(-32, -32, 64, 64);
      x.restore();
    }
  });
  at(6, () => {
    x.lineWidth = 7;
    x.arc(0, 0, 52, 0, TAU);
    x.stroke();
    x.globalAlpha = 0.35;
    x.lineWidth = 16;
    x.beginPath();
    x.arc(0, 0, 50, 0, TAU);
    x.stroke();
  });
  at(7, () => {
    x.moveTo(0, -52);
    x.bezierCurveTo(12, -18, 36, 2, 34, 22);
    x.arc(0, 20, 34, 0.05, Math.PI - 0.05);
    x.bezierCurveTo(-36, 2, -12, -18, 0, -52);
    x.fill();
  });
  at(8, () => {
    x.moveTo(-48, 10);
    x.bezierCurveTo(-20, -40, 30, -34, 52, -8);
    x.bezierCurveTo(26, 34, -18, 38, -48, 10);
    x.fill();
    x.globalCompositeOperation = "destination-out";
    x.lineWidth = 3;
    x.beginPath();
    x.moveTo(-42, 9);
    x.quadraticCurveTo(0, -4, 44, -8);
    x.stroke();
  });
  const note = (two) => {
    x.lineWidth = 9;
    x.beginPath();
    x.ellipse(-20, 34, 17, 13, -0.35, 0, TAU);
    x.fill();
    x.beginPath();
    x.moveTo(-5, 32);
    x.lineTo(-5, -44);
    if (two) {
      x.lineTo(38, -52);
      x.lineTo(38, 24);
      x.stroke();
      x.lineWidth = 16;
      x.beginPath();
      x.moveTo(-5, -38);
      x.lineTo(38, -46);
      x.stroke();
      x.beginPath();
      x.ellipse(23, 26, 17, 13, -0.35, 0, TAU);
      x.fill();
    } else {
      x.quadraticCurveTo(8, -20, 30, -14);
      x.stroke();
    }
  };
  at(9, () => note(false));
  at(18, () => note(true));
  at(10, () => {
    x.lineWidth = 7;
    for (let i = 0; i < 6; i++) {
      x.rotate(TAU / 6);
      x.beginPath();
      x.moveTo(0, 0);
      x.lineTo(0, -52);
      x.moveTo(-14, -42);
      x.lineTo(0, -28);
      x.lineTo(14, -42);
      x.stroke();
    }
  });
  at(11, () => {
    x.rotate(0.5);
    x.beginPath();
    x.moveTo(0, 56);
    x.bezierCurveTo(-34, 20, -26, -34, 4, -56);
    x.bezierCurveTo(30, -30, 28, 18, 0, 56);
    x.fill();
    x.globalCompositeOperation = "destination-out";
    x.lineWidth = 3;
    x.beginPath();
    x.moveTo(0, 58);
    x.quadraticCurveTo(-4, 0, 3, -48);
    x.stroke();
  });
  at(12, () => {
    x.moveTo(0, 46);
    x.bezierCurveTo(-52, 10, -34, -50, -8, -46);
    x.quadraticCurveTo(0, -34, 8, -46);
    x.bezierCurveTo(34, -50, 52, 10, 0, 46);
    x.fill();
  });
  at(13, () => x.fillRect(-34, -20, 68, 40));
  at(14, () => {
    const g = x.createRadialGradient(0, 0, 30, 0, 0, 54);
    g.addColorStop(0, "rgba(255,255,255,.05)");
    g.addColorStop(0.8, "rgba(255,255,255,.35)");
    g.addColorStop(0.95, "rgba(255,255,255,1)");
    g.addColorStop(1, "rgba(255,255,255,0)");
    x.fillStyle = g;
    x.fillRect(-64, -64, 128, 128);
    x.fillStyle = "#fff";
    x.beginPath();
    x.ellipse(-20, -22, 13, 8, -0.7, 0, TAU);
    x.fill();
  });
  const word = (s) => {
    x.font = "900 112px Grandstander, 'Arial Black', sans-serif";
    x.textAlign = "center";
    x.textBaseline = "middle";
    x.fillText(s, 0, 8);
  };
  at(15, () => word("!"));
  at(16, () => word("?"));
  at(17, () => word("z"));
  at(19, () => {
    x.lineWidth = 9;
    x.beginPath();
    for (let i = 0; i < 60; i++) {
      const a = i * 0.24,
        r = 4 + i * 0.8;
      x.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    x.stroke();
  });
  at(20, () => {
    x.beginPath();
    x.ellipse(0, 20, 27, 22, 0, 0, TAU);
    x.fill();
    for (const [a, b] of [[-32, -6], [-12, -28], [12, -28], [32, -6]]) {
      x.beginPath();
      x.ellipse(a, b, 11, 14, a * 0.012, 0, TAU);
      x.fill();
    }
  });
  at(21, () => {
    x.beginPath();
    for (let i = 0; i <= 90; i++) {
      const a = (i / 90) * TAU,
        r = 34 + 7 * Math.sin(a * 5 + 1) + 5 * Math.sin(a * 9 + 2) + 3 * Math.sin(a * 13);
      x.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    x.fill();
    for (const [a, r, s] of [[0.4, 52, 6], [1.9, 50, 8], [3.1, 54, 5], [4.4, 51, 7], [5.5, 53, 5]]) {
      x.beginPath();
      x.arc(Math.cos(a) * r, Math.sin(a) * r, s, 0, TAU);
      x.fill();
    }
  });
  at(22, () => {
    const g = x.createLinearGradient(-60, 0, 60, 0);
    g.addColorStop(0, "rgba(255,255,255,0)");
    g.addColorStop(0.5, "rgba(255,255,255,1)");
    g.addColorStop(1, "rgba(255,255,255,0)");
    x.fillStyle = g;
    x.fillRect(-62, -6, 124, 12);
  });
  at(23, () => {
    x.beginPath();
    for (const [a, r] of [[0, 36], [0.9, 30], [1.8, 40], [2.8, 30], [3.7, 38], [4.7, 31], [5.6, 37]]) x.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    x.closePath();
    x.lineWidth = 14;
    x.fill();
    x.stroke();
  });
  const t = new THREE.CanvasTexture(c);
  t.flipY = false;
  t.generateMipmaps = true;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.premultiplyAlpha = false;
  return t;
}

/** Colour with "over" or "add" chosen per sprite, alpha channel = always in colour. */
export const FX_BLEND = {
  blending: THREE.CustomBlending,
  blendEquation: THREE.AddEquation,
  blendSrc: THREE.OneFactor,
  blendDst: THREE.OneMinusSrcAlphaFactor,
  blendEquationAlpha: THREE.MaxEquation,
  blendSrcAlpha: THREE.OneFactor,
  blendDstAlpha: THREE.OneFactor,
  transparent: true,
  depthWrite: false,
};
const MAX = 1400;
const col = new THREE.Color();
const RAINBOW = ["#ff5a7a", "#ff9d3c", "#ffd93b", "#6fd46a", "#4cc7e8", "#7d8bff", "#c77bff"].map((c) => new THREE.Color(c));

export class Fx {
  constructor(scene) {
    this.scene = scene;
    this.list = [];
    this.space = null;
    const quad = new THREE.PlaneGeometry(1, 1),
      g = (this.geo = new THREE.InstancedBufferGeometry());
    g.index = quad.index;
    g.setAttribute("position", quad.attributes.position);
    this.buf = new THREE.InstancedInterleavedBuffer(new Float32Array(MAX * 16), 16).setUsage(THREE.DynamicDrawUsage);
    ["aA", "aB", "aC", "aD"].forEach((n, i) => g.setAttribute(n, new THREE.InterleavedBufferAttribute(this.buf, 4, i * 4)));
    g.instanceCount = 0;
    const mat = new THREE.ShaderMaterial({
      uniforms: { ...G, tAtlas: { value: atlas() } },
      defines: { ...DEFINES },
      vertexShader:
        GLSL_COMMON +
        "#define IN_VERTEX\n" +
        GLSL_LIGHT +
        /* glsl */ `
        attribute vec4 aA, aB, aC, aD; varying vec2 vQ; varying vec4 vCol; varying vec3 vK; varying vec3 vW; varying float vSun;
        void main(){
          vec2 q = position.xy; float c = cos(aC.x), s = sin(aC.x); vec2 r = mat2(c, s, -s, c) * q;
          vec3 p;
          if (aD.w > 0.5) { // lies on a surface with normal aD.xyz
            vec3 n = normalize(aD.xyz), t = normalize(cross(vec3(0.0, 0.0, 1.0), n) + vec3(1e-4, 0.0, 0.0)), b = cross(n, t);
            p = aA.xyz + (t * r.x + b * r.y) * aA.w + n * 0.03;
          } else {
            vec3 rt = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]), up = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
            if (dot(aD.xyz, aD.xyz) > 0.0) { // stretched along its motion
              vec3 f = normalize(cross(rt, up)); vec3 v = aD.xyz; float l = length(v); vec3 a = normalize(v - f * dot(v, f) + rt * 1e-3), sd = cross(f, a);
              p = aA.xyz + (sd * q.x + a * q.y * (1.0 + l)) * aA.w;
            } else p = aA.xyz + (rt * r.x + up * r.y) * aA.w;
          }
          vW = p; vQ = position.xy + 0.5; vQ.y = 1.0 - vQ.y; vCol = aB; vK = aC.yzw;
          vSun = aC.z < 0.99 ? sunShadowV(aA.xyz) : 1.0; // matter lies in the same shade as the ground around it
          vec2 cell = vec2(mod(floor(aC.y + 0.5), ${COLS}.0), floor((aC.y + 0.5) / ${COLS}.0)); vQ = (cell + mix(vec2(0.01), vec2(0.99), vQ)) / vec2(${COLS}.0, ${ROWS}.0);
          gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
        }`,
      fragmentShader:
        GLSL_COMMON +
        GLSL_LIGHT +
        /* glsl */ `
        uniform sampler2D tAtlas; varying vec2 vQ; varying vec4 vCol; varying vec3 vK; varying vec3 vW; varying float vSun;
        void main(){
          float a = texture2D(tAtlas, vQ).a * vCol.a; if (a < 0.003) discard;
          float add = vK.y; // 1 = light, 0 = matter
          vec3 lit = uSunCol * 0.62 * vSun + uSkyCol * 0.72 + pointLights(vW, vec3(0.0, 1.0, 0.0));
          vec3 c = mix(vCol.rgb * lit, vCol.rgb * 1.6, add);
          c = mix(applyFog(c, vW), c, add);
          // Alpha covers what is behind and also keeps the sprite in colour over the drawing.
          gl_FragColor = vec4(c * a, a * mix(1.0, 0.6, add));
        }`,
      ...FX_BLEND,
      side: THREE.DoubleSide,
    });
    this.mesh = new THREE.Mesh(g, mat);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 70;
    scene.add(this.mesh);
    this.ribbons = [];
    this.rainbow = 0;
  }
  /** The one way to make a sprite. */
  add(o) {
    if (this.list.length >= MAX) this.list.shift();
    const p = {
      x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, g: 0, drag: 0, life: 1, t: 0, size: 0.2, grow: 1, tile: 0, rot: 0, spin: 0, a: 1, add: 0, flat: null, stretch: 0, delay: 0, in: 0.08, out: 0.4, r: 1, gg: 1, b: 1, floor: null, bounce: 0, sway: 0, seed: Math.random() * 9, follow: null, ...o,
    };
    if (o.color !== undefined) {
      col.set(o.color);
      p.r = col.r;
      p.gg = col.g;
      p.b = col.b;
    }
    p.x0 = p.x;
    this.list.push(p);
    return p;
  }
  /** `flow`: when time stands still (0), whatever was in the air hangs there. What comes later lives as always. */
  update(real, flow = 1) {
    const a = this.buf.array;
    let n = 0;
    const L = this.list;
    let w = 0;
    if (flow < 1 && !this.stopped) for (const p of L) p.hangs = !p.free;
    this.stopped = flow < 1;
    for (let i = 0; i < L.length; i++) {
      const p = L[i],
        dt = p.hangs ? real * flow : real;
      if (p.delay > 0) {
        p.delay -= dt;
        L[w++] = p;
        continue;
      }
      p.t += dt;
      if (p.t >= p.life) {
        p.done?.(p);
        continue;
      }
      L[w++] = p;
      const k = p.t / p.life;
      if (p.home) {
        // Curves towards a moving target, faster and faster.
        const h = p.home,
          e = Math.min(1, k * k * 1.15);
        p.vx *= Math.exp(-2.5 * dt);
        p.vy *= Math.exp(-2.5 * dt);
        p.vz *= Math.exp(-2.5 * dt);
        p.x += p.vx * dt + (h.x - p.x) * e * Math.min(1, dt * 14);
        p.y += p.vy * dt + (h.y + (p.homeY ?? 0) - p.y) * e * Math.min(1, dt * 14);
        p.z += p.vz * dt + (h.z - p.z) * e * Math.min(1, dt * 14);
      } else {
        p.vy -= p.g * dt;
        if (p.drag) {
          const d = Math.exp(-p.drag * dt);
          p.vx *= d;
          p.vy *= d;
          p.vz *= d;
        }
        p.x += (p.vx + (p.sway ? Math.sin(p.t * 2.7 + p.seed) * p.sway : 0)) * dt;
        p.y += p.vy * dt;
        p.z += (p.vz + (p.sway ? Math.cos(p.t * 2.2 + p.seed * 2) * p.sway : 0)) * dt;
        if (p.floor !== null && p.y < p.floor) {
          p.y = p.floor;
          p.vy = -p.vy * p.bounce;
          p.vx *= 0.7;
          p.vz *= 0.7;
          if (p.splat) {
            this.splat(p, p.size * 2.4, p);
            p.t = p.life;
          }
        }
      }
      p.rot += p.spin * dt;
      const s = p.size * (p.grow === 1 ? 1 : lerp(1, p.grow, 1 - (1 - k) * (1 - k))) * (p.pulse ? 1 + 0.25 * Math.sin(p.t * p.pulse + p.seed) : 1);
      const al = p.a * smooth(0, p.in, p.t) * (1 - smooth(p.life - p.out, p.life, p.t)) * (p.twinkle ? 0.55 + 0.45 * Math.sin(p.t * p.twinkle + p.seed * 7) : 1);
      const q = n * 16;
      a[q] = p.x + (p.follow ? p.follow.x : 0);
      a[q + 1] = p.y + (p.follow ? p.follow.y : 0);
      a[q + 2] = p.z + (p.follow ? p.follow.z : 0);
      a[q + 3] = s;
      a[q + 4] = p.r;
      a[q + 5] = p.gg;
      a[q + 6] = p.b;
      a[q + 7] = al;
      a[q + 8] = p.rot;
      a[q + 9] = p.tile;
      a[q + 10] = p.add;
      a[q + 11] = 1;
      if (p.flat) {
        a[q + 12] = p.flat.x;
        a[q + 13] = p.flat.y;
        a[q + 14] = p.flat.z;
        a[q + 15] = 1;
      } else if (p.stretch) {
        a[q + 12] = p.vx * p.stretch;
        a[q + 13] = p.vy * p.stretch;
        a[q + 14] = p.vz * p.stretch;
        a[q + 15] = 0;
      } else a[q + 12] = a[q + 13] = a[q + 14] = a[q + 15] = 0;
      n++;
    }
    L.length = w;
    this.geo.instanceCount = n;
    this.mesh.visible = n > 0;
    this.buf.clearUpdateRanges();
    this.buf.addUpdateRange(0, n * 16);
    this.buf.needsUpdate = true;
    for (const r of this.ribbons) r.update(real);
  }
  clear() {
    this.list.length = 0;
  }
  // --- Recipes ---------------------------------------------------------------------------
  next() {
    return RAINBOW[this.rainbow++ % RAINBOW.length];
  }
  /** Little burst in all directions. */
  burst(p, n = 12, o = {}) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * TAU,
        e = Math.random() * (o.up ?? 1) - (o.down ?? 0.1),
        v = (o.speed ?? 3) * (0.5 + Math.random() * 0.7),
        c = o.colors ? o.colors[(Math.random() * o.colors.length) | 0] : o.color;
      this.add({
        x: p.x + (Math.random() - 0.5) * (o.spread ?? 0.2), y: p.y + (o.y ?? 0.4) + (Math.random() - 0.5) * (o.spread ?? 0.2), z: p.z + (Math.random() - 0.5) * (o.spread ?? 0.2),
        vx: Math.cos(a) * v * Math.sqrt(Math.max(0.05, 1 - e * e)), vy: e * v + (o.lift ?? 0.6), vz: Math.sin(a) * v * Math.sqrt(Math.max(0.05, 1 - e * e)),
        g: o.g ?? 4, drag: o.drag ?? 1.6, life: (o.life ?? 0.9) * (0.7 + Math.random() * 0.6), size: (o.size ?? 0.16) * (0.6 + Math.random() * 0.8), tile: Array.isArray(o.tile) ? o.tile[(Math.random() * o.tile.length) | 0] : (o.tile ?? TILE.spark),
        rot: Math.random() * TAU, spin: (Math.random() - 0.5) * (o.spin ?? 5), add: o.add ?? 1, grow: o.grow ?? 0.4, twinkle: o.twinkle ?? 0, a: o.a ?? 1, sway: o.sway ?? 0, out: o.out ?? 0.4, floor: o.floor ?? null, bounce: o.bounce ?? 0, ...(c instanceof THREE.Color ? { r: c.r, gg: c.g, b: c.b } : { color: c ?? this.next() }),
      });
    }
  }
  stardust(from, to, n = 14, onArrive) {
    for (let i = 0; i < n; i++) {
      const c = this.next(),
        a = Math.random() * TAU;
      this.add({ x: from.x, y: from.y + 0.35, z: from.z, vx: Math.cos(a) * 2.2, vy: 1.8 + Math.random() * 2, vz: Math.sin(a) * 2.2, life: 1.0 + i * 0.045, delay: i * 0.03, size: 0.2, tile: i % 3 ? TILE.spark : TILE.star, add: 1, spin: 4, r: c.r, gg: c.g, b: c.b, home: to, homeY: 0.75, out: 0.12, grow: 0.7, done: onArrive ? () => onArrive(i) : null });
    }
  }
  hearts(p, n = 5, y = 0.7) {
    for (let i = 0; i < n; i++) this.add({ x: p.x + (Math.random() - 0.5) * 0.5, y: p.y + y, z: p.z + (Math.random() - 0.5) * 0.5, vx: (Math.random() - 0.5) * 0.5, vy: 0.7 + Math.random() * 0.5, vz: (Math.random() - 0.5) * 0.5, sway: 0.5, life: 1.5 + Math.random() * 0.5, delay: i * 0.12, size: 0.2 + Math.random() * 0.1, tile: TILE.heart, color: i % 2 ? "#ff5c86" : "#ff8fb0", add: 0.35, grow: 1.4, out: 0.6 });
  }
  notes(p, y = 1, n = 1, color = null) {
    for (let i = 0; i < n; i++) {
      const c = color ? col.set(color).clone() : this.next();
      this.add({ x: p.x + (Math.random() - 0.5) * 0.4, y: p.y + y, z: p.z + (Math.random() - 0.5) * 0.4, vx: (Math.random() - 0.5) * 0.6, vy: 0.9, vz: (Math.random() - 0.5) * 0.6, sway: 0.7, life: 1.7, delay: i * 0.15, size: 0.26, tile: Math.random() < 0.5 ? TILE.note : TILE.note2, r: c.r, gg: c.g, b: c.b, add: 0.4, out: 0.7, rot: (Math.random() - 0.5) * 0.4 });
    }
  }
  dust(p, n = 4, surface = "grass", power = 1) {
    if (surface === "water") return this.splash(p, 0.35 * power);
    const c = { grass: "#b8c07a", sand: "#e3cfa0", snow: "#ffffff", stone: "#b9b4a8", wood: "#cdb796" }[surface] ?? "#c9c1a4";
    for (let i = 0; i < n; i++) {
      const a = Math.random() * TAU,
        v = (0.5 + Math.random()) * power;
      this.add({ x: p.x + Math.cos(a) * 0.12, y: p.y + 0.06, z: p.z + Math.sin(a) * 0.12, vx: Math.cos(a) * v, vy: 0.35 + Math.random() * 0.5, vz: Math.sin(a) * v, drag: 3.2, life: 0.5 + Math.random() * 0.35, size: (0.13 + 0.16 * power) * (0.7 + Math.random() * 0.6), grow: 2.3, tile: TILE.puff, color: c, a: 0.42, out: 0.45, rot: Math.random() * TAU, spin: 0.6 });
    }
    if (surface === "grass" && Math.random() < 0.5 * power) this.add({ x: p.x, y: p.y + 0.1, z: p.z, vx: (Math.random() - 0.5) * 1.6, vy: 1.8, vz: (Math.random() - 0.5) * 1.6, g: 6, drag: 1.2, life: 0.8, size: 0.09, tile: TILE.leaf, color: "#86b04a", spin: 6 });
  }
  splash(p, power = 1, y = null) {
    const h = y ?? p.y + 0.3;
    for (let i = 0; i < 6 + 14 * power; i++) {
      const a = Math.random() * TAU,
        v = (0.7 + Math.random() * 1.6) * power + 0.3;
      this.add({ x: p.x + Math.cos(a) * 0.2, y: h, z: p.z + Math.sin(a) * 0.2, vx: Math.cos(a) * v, vy: (1.6 + Math.random() * 3) * power + 0.6, vz: Math.sin(a) * v, g: 11, life: 0.75, size: 0.07 + 0.06 * Math.random(), tile: TILE.drop, color: "#dff4ff", add: 0.2, stretch: 0.08, out: 0.2 });
    }
    for (let i = 0; i < 2; i++) this.add({ x: p.x, y: h + 0.02, z: p.z, life: 0.9 + i * 0.3, delay: i * 0.12, size: 0.5, grow: 4 + 3 * power, tile: TILE.ring, color: "#eefaff", a: 0.7, flat: UP, out: 0.7 });
  }
  ring(p, color = "#ffffff", size = 1, y = 0.05, life = 0.5) {
    this.add({ x: p.x, y: p.y + y, z: p.z, life, size: size * 0.6, grow: 3.2, tile: TILE.ring, color, add: 0.6, a: 0.9, flat: UP, out: life * 0.8 });
  }
  splat(p, size = 0.6, c = null) {
    this.add({ x: p.x, y: p.y + 0.02, z: p.z, life: 2.4, size, grow: 1.12, tile: TILE.splat, rot: Math.random() * TAU, flat: UP, out: 1.2, a: 0.9, in: 0.03, ...(c ? { r: c.r, gg: c.gg ?? c.g, b: c.b } : {}) });
  }
  /** Paint thrown from the brush. */
  paint(from, dir, n = 22, floorAt = null) {
    for (let i = 0; i < n; i++) {
      const c = this.next(),
        s = (Math.random() - 0.5) * 1.5,
        v = 3.6 + Math.random() * 3.6,
        cs = Math.cos(s * 0.7),
        sn = Math.sin(s * 0.7),
        dx = dir.x * cs + dir.z * sn,
        dz = -dir.x * sn + dir.z * cs;
      const x = from.x + dx * 0.4,
        z = from.z + dz * 0.4;
      this.add({ x, y: from.y + 0.55 + Math.random() * 0.4, z, vx: dx * v, vy: 1.6 + Math.random() * 2.2, vz: dz * v, g: 12, life: 1.2, delay: Math.abs(s) * 0.05, size: 0.1 + Math.random() * 0.16, tile: i % 4 ? TILE.dot : TILE.drop, r: c.r, gg: c.g, b: c.b, add: 0.25, stretch: 0.05, out: 0.2, floor: floorAt ? floorAt(x + dx * 1.6, z + dz * 1.6) + 0.03 : null, splat: true });
    }
  }
  puff(p, { color = "#ffb066", n = 10, size = 0.5, y = 0.2, speed = 1.4, life = 0.9, up = 0.4 } = {}) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * TAU,
        v = speed * (0.3 + Math.random());
      this.add({ x: p.x + Math.cos(a) * 0.15, y: p.y + y + (Math.random() - 0.5) * 0.2, z: p.z + Math.sin(a) * 0.15, vx: Math.cos(a) * v, vy: (Math.random() - 0.3) * speed * 0.5 + up, vz: Math.sin(a) * v, drag: 2.6, life: life * (0.7 + Math.random() * 0.6), size: size * (0.7 + Math.random() * 0.6), grow: 2, tile: TILE.puff, color, a: 0.8, out: life * 0.6, rot: Math.random() * TAU, spin: Math.random() - 0.5 });
    }
  }
  confetti(p, n = 60, y = 2, spread = 3) {
    for (let i = 0; i < n; i++) {
      const c = this.next();
      this.add({ x: p.x + (Math.random() - 0.5) * spread, y: p.y + y + Math.random() * 1.5, z: p.z + (Math.random() - 0.5) * spread, vx: (Math.random() - 0.5) * 3, vy: Math.random() * 3, vz: (Math.random() - 0.5) * 3, g: 2.6, drag: 1.6, sway: 1, life: 3 + Math.random() * 1.5, size: 0.11 + Math.random() * 0.06, tile: Math.random() < 0.7 ? TILE.paper : TILE.star, r: c.r, gg: c.g, b: c.b, spin: (Math.random() - 0.5) * 9, rot: Math.random() * TAU, add: 0.1, delay: Math.random() * 0.4 });
    }
  }
  emote(actor, tile, { color = "#ffffff", size = 0.55, life = 1.2, y = null, add = 0.3 } = {}) {
    this.add({ x: 0, y: (y ?? (actor.headHeight ?? 0.8) + 0.65) , z: 0, vy: 0.35, drag: 3, life, size, grow: 1.12, tile, color, add, follow: actor.pos, out: 0.3, in: 0.06 });
  }
  /** A ribbon that follows a moving point: super run, brush strokes, flight. */
  ribbon(opts) {
    const r = new Ribbon(this.scene, opts);
    this.ribbons.push(r);
    return r;
  }
}
const UP = new THREE.Vector3(0, 1, 0),
  eye = new THREE.Vector3(),
  NEAR = 0.05;

/**
 * A stroke of paint in the air, after something that moves: round and wet where it is new, with a streak for every hair of
 * the brush, and dry and ragged where it ends. `solid` paint covers what is behind it; without it a little shines through.
 * `eye` (a function) says where the lens is: then the stroke always shows its broad side.
 */
class Ribbon {
  constructor(scene, { points = 36, width = 0.5, life = 0.6, rainbow = true, color = "#ffffff", order = 69, solid = false, eye = null } = {}) {
    this.eye = eye;
    this.n = points;
    this.width = width;
    this.life = life;
    this.gap = NEAR; // how far it is between two points: finds its own size, so that the whole stroke has room
    this.trail = [];
    const g = (this.geo = new THREE.BufferGeometry());
    this.pos = new Float32Array(points * 2 * 3);
    this.uv = new Float32Array(points * 2 * 4);
    g.setAttribute("position", new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute("aUv", new THREE.BufferAttribute(this.uv, 4).setUsage(THREE.DynamicDrawUsage));
    const idx = [];
    for (let i = 0; i < points - 1; i++) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
    g.setIndex(idx);
    this.mat = shader({
      uniforms: { uColor: { value: new THREE.Color(color) }, uRainbow: { value: rainbow ? 1 : 0 }, uSolid: { value: solid ? 1 : 0 }, uEnds: { value: new THREE.Vector2() }, uWide: { value: width } },
      vertex: `attribute vec4 aUv; varying vec4 vU; void main(){ vU = aUv; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }`,
      fragment: `varying vec4 vU; uniform vec3 uColor; uniform vec2 uEnds; uniform float uRainbow, uSolid, uWide;
        vec3 band(float x){ x = clamp(x, 0.0, 0.999) * 6.0; vec3 c[6]; c[0]=vec3(1.0,0.12,0.22); c[1]=vec3(1.0,0.42,0.06); c[2]=vec3(1.0,0.82,0.12); c[3]=vec3(0.22,0.78,0.22); c[4]=vec3(0.10,0.55,0.95); c[5]=vec3(0.52,0.22,0.92); int i = int(x); return c[i]; }
        float hairs(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(hash12(i), hash12(i + vec2(1.0, 0.0)), f.x), mix(hash12(i + vec2(0.0, 1.0)), hash12(i + 1.0), f.x), f.y); }
        float tip(float d, float v, float h){ vec2 q = vec2(max(0.0, 1.0 - d / uWide * 1.7), v * 2.0 - 1.0); return smoothstep(1.0, 0.84, dot(q, q) + 0.16 * (h - 0.5)); }
        void main(){
          float s = vU.x / uWide, v = vU.y; // along the stroke, counted in brush widths, and across it
          float h = 0.55 * hairs(vec2(s * 0.5, v * 12.0)) + 0.45 * hairs(vec2(s * 1.7 + 7.0, v * 29.0));
          float dry = 1.0 - smoothstep(0.0, 0.72, vU.z) * vU.w, a = smoothstep(dry - 0.16, dry + 0.02, h);
          a *= smoothstep(0.0, 0.045, min(v, 1.0 - v) - 0.07 * hairs(vec2(s * 2.3, v < 0.5 ? 3.5 : 9.5)));
          a *= tip(uEnds.x - vU.x, v, h) * tip(vU.x - uEnds.y, v, h); // round where the brush was set down, and where it is now
          vec3 c = (uRainbow > 0.5 ? band(v + (h - 0.5) * 0.10) : uColor) * (0.78 + 0.46 * h);
          c += 0.20 * smoothstep(0.70, 0.92, hairs(vec2(s * 0.7 + 20.0, v * 17.0 + 31.0))); // still wet
          gl_FragColor = mix(vec4(c * 1.2 * a, a * 0.84), vec4(c * a, a), uSolid);
        }`,
      side: THREE.DoubleSide,
      ...FX_BLEND,
    });
    this.mesh = new THREE.Mesh(g, this.mat);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = order;
    this.mesh.visible = false;
    scene.add(this.mesh);
  }
  /** Here is the brush now. `amount` 0..1: how much paint is on it. `dir`: which way it is wide (a vector; upright without one). */
  push(x, y, z, amount = 1, dir = null) {
    const T = this.trail,
      far = (p) => Math.hypot(p.x - x, p.y - y, p.z - z);
    if (T.length && far(T[0]) > 8) T.length = 0;
    if (!T.length) this.gap = NEAR;
    const [l, q] = T;
    if (this.eye && !dir && l) dir = this.broad(far(l) > 0.01 ? l : (q ?? l), l.d, x, y, z);
    if (q && far(q) < this.gap) return void Object.assign(l, { x, y, z, a: amount, t: 0, d: dir, s: q.s + far(q) });
    T.unshift({ x, y, z, a: amount, t: 0, d: dir, s: l ? l.s + far(l) : 0 });
    if (T.length <= this.n) return;
    if (T.pop().t < this.life * 0.95) this.gap *= 1.2;
  }
  /** Across the way it goes and across the way we look, and never turning over at once. */
  broad(from, last, x, y, z) {
    const e = this.eye(),
      d = new THREE.Vector3(x - from.x, y - from.y, z - from.z).cross(eye.set(x - e.x, y - e.y, z - e.z));
    if (d.lengthSq() < 1e-6) return last;
    d.normalize();
    if (last ? d.dot(last) < 0 : d.y < 0) d.negate(); // a rainbow begins with the red side up
    if (!last) return d;
    return d.lerp(last, 0.6).normalize();
  }
  update(dt) {
    const T = this.trail;
    for (const p of T) p.t += dt;
    while (T.length && T.at(-1).t > this.life) T.pop();
    const m = T.length;
    this.mesh.visible = m > 1;
    if (m < 2) return;
    this.mat.uniforms.uEnds.value.set(T[0].s, T[m - 1].s);
    this.mat.uniforms.uWide.value = this.width;
    for (let i = 0; i < this.n; i++) {
      const p = T[Math.min(i, m - 1)],
        d = p.d ?? UP,
        k = clamp(1 - p.t / this.life),
        w = this.width * (0.36 + 0.14 * k);
      this.pos.set([p.x - d.x * w, p.y - d.y * w, p.z - d.z * w, p.x + d.x * w, p.y + d.y * w, p.z + d.z * w], i * 6);
      this.uv.set([p.s, 1, k, p.a, p.s, 0, k, p.a], i * 8);
    }
    this.geo.attributes.position.needsUpdate = true;
    this.geo.attributes.aUv.needsUpdate = true;
  }
}

/** Soft round shadow straight below a body, so you can see where you will land. */
export class BlobShadows {
  constructor(scene, max = 48) {
    const quad = new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2),
      g = (this.geo = new THREE.InstancedBufferGeometry());
    g.index = quad.index;
    g.setAttribute("position", quad.attributes.position);
    this.a = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4).setUsage(THREE.DynamicDrawUsage);
    this.b = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4).setUsage(THREE.DynamicDrawUsage);
    g.setAttribute("aA", this.a);
    g.setAttribute("aB", this.b);
    this.max = max;
    this.n = 0;
    this.mesh = new THREE.Mesh(
      g,
      new THREE.ShaderMaterial({
        vertexShader: `attribute vec4 aA, aB; varying vec2 vQ; varying float vA; void main(){ vQ = position.xz; vA = aB.w; vec3 n = normalize(aB.xyz); vec3 t = normalize(vec3(n.y, -n.x, 0.0)), b = cross(t, n); vec3 p = aA.xyz + (t * position.x + b * position.z) * aA.w + n * 0.04; gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0); }`,
        fragmentShader: `varying vec2 vQ; varying float vA; void main(){ float d = length(vQ); float a = vA * smoothstep(1.0, 0.15, d); gl_FragColor = vec4(1.0 - a * vec3(0.72, 0.66, 0.55), 0.0); }`,
        blending: THREE.CustomBlending, blendSrc: THREE.ZeroFactor, blendDst: THREE.SrcColorFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor, transparent: true, depthWrite: false,
      }),
    );
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 28;
    scene.add(this.mesh);
  }
  begin() {
    this.n = 0;
  }
  add(x, y, z, r, a, nx = 0, ny = 1, nz = 0) {
    if (this.n >= this.max || a <= 0.01) return;
    this.a.array.set([x, y, z, r], this.n * 4);
    this.b.array.set([nx, ny, nz, a], this.n * 4);
    this.n++;
  }
  end() {
    this.geo.instanceCount = this.n;
    this.mesh.visible = this.n > 0;
    this.a.needsUpdate = this.b.needsUpdate = true;
  }
}
export { RAINBOW, damp };
