// Pencil strokes. A tile of lines in three tones (r light, g middle, b dark), drawn one by one the
// way a hand does it: a little crooked, soft at both ends, never quite the same distance apart.
// Each tone keeps the strokes of the lighter one, so shading can deepen without lines jumping.
import * as THREE from "three";

export const HATCH_LINES = 28; // strokes across the tile
const SIZE = 512;

export function makeHatch() {
  let s = 20201;
  const R = () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const c = document.createElement("canvas");
  c.width = c.height = SIZE;
  const x = c.getContext("2d", { willReadFrequently: true }),
    out = new Uint8Array(SIZE * SIZE * 4),
    W = SIZE / HATCH_LINES;
  x.fillStyle = "#000";
  x.fillRect(0, 0, SIZE, SIZE);
  x.lineCap = "round";
  const stroke = (cx, y0, len, dark) => {
    const tilt = (R() - 0.5) * 0.07,
      bow = (R() - 0.5) * 9,
      w = W * (0.17 + R() * 0.13),
      n = 26,
      at = (t) => [cx + tilt * len * (t - 0.5) + bow * (4 * t * (1 - t) - 0.6), y0 + len * t];
    // Drawn again at the neighbours, so that the tile has no edges
    for (const ox of [-SIZE, 0, SIZE])
      for (const oy of [-SIZE, 0, SIZE]) {
        if (cx + ox < -30 || cx + ox > SIZE + 30 || y0 + oy > SIZE + 9 || y0 + len + oy < -9) continue;
        for (let i = 0; i < n; i++) {
          const t = i / n,
            [ax, ay] = at(t),
            [bx, by] = at((i + 1) / n),
            press = Math.min(1, t * 9 + 0.25) * Math.min(1, (1 - t) * 3.2 + 0.05);
          x.strokeStyle = `rgba(255,255,255,${dark * (0.35 + 0.65 * press)})`;
          x.lineWidth = w * (0.55 + 0.75 * press);
          x.beginPath();
          x.moveTo(ax + ox, ay + oy);
          x.lineTo(bx + ox, by + oy);
          x.stroke();
        }
      }
  };
  const columns = Array.from({ length: HATCH_LINES }, (_, i) => i);
  // Light: every third line with holes. Middle: two of three. Dark: all of them, and a few on top.
  const groups = [0, 1, 2].map((k) => columns.filter((i) => [0, 2, 1][i % 3] === k));
  groups.forEach((g, tone) => {
    for (const i of g) {
      let y = R() * SIZE;
      const parts = tone === 0 ? 1 : 2;
      for (let k = 0; k < parts; k++) {
        const len = (SIZE / parts) * (0.62 + R() * 0.42);
        stroke((i + 0.5 + (R() - 0.5) * 0.5) * W, y, len, 0.62 + R() * 0.3);
        y = (y + SIZE / parts + R() * 26) % SIZE;
      }
    }
    if (tone === 2) for (let i = 0; i < 16; i++) stroke(R() * SIZE, R() * SIZE, 150 + R() * 200, 0.5);
    const d = x.getImageData(0, 0, SIZE, SIZE).data;
    for (let i = 0; i < SIZE * SIZE; i++) out[i * 4 + tone] = d[i * 4];
  });
  const t = new THREE.DataTexture(out, SIZE, SIZE, THREE.RGBAFormat, THREE.UnsignedByteType);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.magFilter = THREE.LinearFilter;
  t.generateMipmaps = true;
  t.needsUpdate = true;
  return t;
}

export const HATCH_GLSL = /* glsl */ `
  uniform sampler2D tHatch, uHeightTex; uniform vec2 uPencil; // pixels per metre one metre away, pixels between strokes
  // Strokes that stick to the world but always lie equally close on the paper.
  vec3 hatch(vec2 q, float ang, float f, float seed){
    float lv = log2(f), l0 = floor(lv), k = lv - l0;
    float ca = cos(ang), sa = sin(ang); vec2 p = vec2(ca * q.x - sa * q.y, sa * q.x + ca * q.y) / ${HATCH_LINES.toFixed(1)} + seed;
    float mip = log2(${(SIZE / HATCH_LINES).toFixed(3)} / uPencil.y) - k;
    return mix(textureLod(tHatch, p * exp2(l0), max(mip, 0.0)).rgb, textureLod(tHatch, p * exp2(l0 + 1.0) + 0.37, max(mip + 1.0, 0.0)).rgb, smoothstep(0.3, 0.7, k));
  }
  float tones(vec3 t, float a){ a = clamp(a, 0.0, 1.0) * 3.0; return a < 1.0 ? t.r * a : a < 2.0 ? mix(t.r, t.g, a - 1.0) : mix(t.g, t.b, a - 2.0); }
  // How much a surface squeezes strokes of this direction together, seen from here
  float squeeze(vec2 v2, float vy, float ang, float ground){ float c = dot(vec2(cos(ang), -sin(ang)), v2); return mix(0.85, sqrt(max(c * c * vy * vy + 1.0 - c * c, 0.004)), ground); }
`;
