// Paper, ribbon and cloth: thin things with two sides. The front is printed, the back is its own colour, and where paper
// has been torn there is a white edge.
import * as THREE from "three";
import { shader } from "./globals.js";

/** `print`: a picture on the front (its metres are in uv). `through`: how much of it shows on the back. */
export function sheetMaterial({ print, back = "#fffaf0", through = 0.12, gloss = 0.3, trans = 0.18, tile = 1 } = {}) {
  return shader({
    side: THREE.DoubleSide,
    uniforms: {
      tPrint: { value: print },
      uBack: { value: new THREE.Color(back) },
      uSheet: { value: new THREE.Vector4(through, gloss, trans, tile) },
      uDrawnT: { value: 0 },
      uBright: { value: 0 },
    },
    vertex: /* glsl */ `attribute float aTorn; varying vec2 vU; varying vec3 vN, vW; varying float vT;
      void main(){ vU = uv; vT = aTorn; vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; vN = mat3(modelMatrix) * normal; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragment: /* glsl */ `varying vec2 vU; varying vec3 vN, vW; varying float vT; uniform sampler2D tPrint; uniform vec3 uBack; uniform vec4 uSheet; uniform float uDrawnT, uBright;
      void main(){ vec3 n = normalize(vN), v = normalize(cameraPosition - vW), p = texture2D(tPrint, vU * uSheet.w).rgb;
        vec3 A = gl_FrontFacing ? p : mix(uBack, p, uSheet.x); if (!gl_FrontFacing) n = -n;
        A = mix(A, vec3(0.97, 0.955, 0.92), smoothstep(0.35, 0.6, vT));
        float sh = sunShadow(vW, n);
        vec3 o = storyLight(A, n, v, vW, 1.0, sh, uSheet.y * (gl_FrontFacing ? 1.0 : 0.3), vec3(uSheet.z), 0.3) + A * (0.7 * kindShade(n) + shadeFill(n, sh) + uBright * (0.55 + 0.45 * n.y));
        gl_FragColor = vec4(applyFog(o, vW), 1.0 - uDrawnT); }`,
  });
}

/** A picture drawn by hand, once: `paint(c, size)` gets a canvas to draw on. */
export function printed(size, paint, { repeat = true } = {}) {
  const c = document.createElement("canvas");
  c.width = c.height = size;
  paint(c.getContext("2d"), size);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = repeat ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
  t.anisotropy = 8;
  return t;
}
/** Shapes for the prints: a path around (x, y), `r` big, turned by `a`. */
export const SHAPE = {
  /** A cupcake with a small ball on top: the sign of the monster catchers. */
  muffin(c, x, y, r) {
    c.beginPath();
    for (const [i, [px, py]] of [[-0.52, -0.06], [0.52, -0.06], [0.36, 0.92], [-0.36, 0.92]].entries()) c[i ? "lineTo" : "moveTo"](x + px * r, y + py * r);
    c.closePath();
    for (const [px, py, k] of [[-0.36, -0.12, 0.34], [0.36, -0.12, 0.34], [0, -0.36, 0.42], [0, -0.94, 0.15]]) c.moveTo(x + (px + k) * r, y + py * r), c.arc(x + px * r, y + py * r, k * r, 0, Math.PI * 2);
  },
  star(c, x, y, r, a = 0, n = 5, inner = 0.45) {
    c.beginPath();
    for (let i = 0; i < n * 2; i++) {
      const q = a + (i / n) * Math.PI - Math.PI / 2,
        k = i % 2 ? r * inner : r;
      c[i ? "lineTo" : "moveTo"](x + Math.cos(q) * k, y + Math.sin(q) * k);
    }
    c.closePath();
  },
  heart(c, x, y, r, a = 0) {
    c.beginPath();
    for (let i = 0; i <= 40; i++) {
      const t = (i / 40) * Math.PI * 2,
        px = (16 * Math.sin(t) ** 3 * r) / 17,
        py = (-(13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t)) * r) / 17;
      c[i ? "lineTo" : "moveTo"](x + px * Math.cos(a) - py * Math.sin(a), y + px * Math.sin(a) + py * Math.cos(a));
    }
    c.closePath();
  },
  dot(c, x, y, r) {
    c.beginPath();
    c.arc(x, y, r, 0, Math.PI * 2);
  },
  paw(c, x, y, r) {
    c.beginPath();
    c.ellipse(x, y + r * 0.28, r * 0.56, r * 0.46, 0, 0, Math.PI * 2);
    for (const [px, py, k] of [[-0.68, -0.12, 0.2], [-0.26, -0.55, 0.23], [0.26, -0.55, 0.23], [0.68, -0.12, 0.2]]) {
      c.moveTo(x + px * r + k * r, y + py * r);
      c.ellipse(x + px * r, y + py * r, k * r, k * r * 1.25, 0, 0, Math.PI * 2);
    }
  },
  bolt(c, x, y, r) {
    c.beginPath();
    for (const [i, [px, py]] of [[0.18, -1], [-0.62, 0.16], [-0.08, 0.16], [-0.24, 1], [0.62, -0.26], [0.08, -0.26], [0.42, -1]].entries()) c[i ? "lineTo" : "moveTo"](x + px * r, y + py * r);
    c.closePath();
  },
  moon(c, x, y, r) {
    c.beginPath();
    c.arc(x, y, r, 0.6, Math.PI * 2 - 0.6);
    c.arc(x + r * 0.52, y, r * 0.66, Math.PI * 2 - 1.02, 1.02, true);
    c.closePath();
  },
  flake(c, x, y, r) {
    c.beginPath();
    for (let i = 0; i < 6; i++) {
      const q = (i / 6) * Math.PI * 2,
        u = [Math.cos(q), Math.sin(q)];
      c.moveTo(x, y);
      c.lineTo(x + u[0] * r, y + u[1] * r);
      for (const s of [-1, 1]) {
        c.moveTo(x + u[0] * r * 0.55, y + u[1] * r * 0.55);
        c.lineTo(x + u[0] * r * 0.55 + Math.cos(q + s * 0.9) * r * 0.36, y + u[1] * r * 0.55 + Math.sin(q + s * 0.9) * r * 0.36);
      }
    }
  },
};
