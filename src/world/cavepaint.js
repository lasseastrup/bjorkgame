// The stone behind the waterfall. Somebody painted on it with earth and charcoal long before there was a shop:
// a hill with a house on it, and the one who lies underneath. There is room for more hands.
import * as THREE from "three";
import { mergeVertices } from "three/addons/utils/BufferGeometryUtils.js";
import { shader } from "../render/globals.js";
import { FALL } from "./gorge.js";
import { rng, spline2, TAU } from "../core/math.js";

const COAL = "#2b211d",
  RED = "#a8432a",
  OCHRE = "#d69433",
  CHALK = "#efe4cc";
// Coat colours of the friends: every new hand gets the next one
const HANDS = ["#d8483c", "#3f8fd0", "#53a83f", "#f0b429", "#9a5ac8", "#ef8a3a", "#f07fb0"];
const W = 3.5,
  H = 2.3,
  PX = 1120,
  PY = 736;

export class CavePainting {
  constructor(scene, rockMaterial) {
    this.shown = 0; // how much of it has come out of the dark
    this.group = new THREE.Group();
    this.group.position.set(FALL.x - 0.15, FALL.floor - 0.06, FALL.wall + 0.66);
    this.group.rotation.x = -0.13;
    scene.add(this.group);
    this.group.updateMatrixWorld(true);
    this.slab(rockMaterial);
    const c = (this.canvas = document.createElement("canvas"));
    c.width = PX;
    c.height = PY;
    this.c = c.getContext("2d");
    this.R = rng(12);
    this.paint();
    const t = (this.tex = new THREE.CanvasTexture(c));
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 4;
    this.mat = shader({
      uniforms: { uPaint: { value: t }, uShown: { value: 0 }, uGlow: { value: 0 } },
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
      blending: THREE.CustomBlending,
      blendSrc: THREE.SrcAlphaFactor,
      blendDst: THREE.OneMinusSrcAlphaFactor,
      // Old paint has kept its colour, whatever has happened to the rest of the world
      blendSrcAlpha: THREE.OneFactor,
      blendDstAlpha: THREE.OneMinusSrcAlphaFactor,
      vertex: `varying vec2 vUv; varying vec3 vW, vN; void main(){ vUv = uv; vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; vN = normalize(mat3(modelMatrix) * normal); gl_Position = projectionMatrix * viewMatrix * w; }`,
      fragment: /* glsl */ `
        uniform sampler2D uPaint; uniform float uShown, uGlow; varying vec2 vUv; varying vec3 vW, vN;
        void main(){
          vec4 p = texture2D(uPaint, vUv);
          float grain = texture2D(uNoise, vUv * vec2(2.1, 1.5)).a, worn = smoothstep(0.30, 0.46, grain + 0.10);
          // It appears from left to right, as if somebody walked past it with a lamp
          float front = uShown * 1.35 - vUv.x - (grain - 0.5) * 0.35, seen = smoothstep(0.0, 0.16, front), lamp = smoothstep(0.30, 0.04, abs(front - 0.12)) * step(uShown, 0.999);
          float a = p.a * mix(0.13, 1.0, seen) * mix(0.55, 1.0, worn);
          if (a < 0.01) discard;
          vec3 n = normalize(vN), v = normalize(cameraPosition - vW);
          vec3 c = storyLight(p.rgb, n, v, vW, 1.0, 0.55 * sunShadow(vW, n) + 0.3, 0.0, vec3(0.0), 0.0);
          c += p.rgb * (uGlow * 0.55 + lamp * vec3(3.2, 2.2, 0.9)) + vec3(1.0, 0.62, 0.2) * lamp * 0.35;
          gl_FragColor = vec4(applyFog(c, vW), a);
        }`,
    });
    const m = new THREE.Mesh(new THREE.PlaneGeometry(W * 0.94, H * 0.9).translate(0, H * 0.52, 0.405), this.mat);
    m.renderOrder = 31;
    this.group.add(m);
  }
  slab(material) {
    // A flat stone with soft, uneven edges
    const pts = [],
      R = rng(5),
      n = 11;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU + 0.2,
        q = 1 / Math.max(Math.abs(Math.cos(a)) / (W / 2 + 0.12), Math.abs(Math.sin(a)) / (H / 2 + 0.1));
      pts.push([Math.cos(a) * q * R.range(0.93, 1.03), H / 2 + Math.sin(a) * q * R.range(0.93, 1.04)]);
    }
    const shape = new THREE.Shape(spline2(pts, 0.09, true).map(([x, y]) => new THREE.Vector2(x, y)));
    let g = new THREE.ExtrudeGeometry(shape, { depth: 0.28, bevelEnabled: true, bevelSize: 0.1, bevelThickness: 0.11, bevelSegments: 5, steps: 3 });
    // Worn round by the water: no edges
    g.deleteAttribute("uv");
    g.deleteAttribute("normal");
    g = mergeVertices(g, 1e-3);
    g.computeVertexNormals();
    g.applyMatrix4(this.group.matrixWorld);
    const k = new Float32Array(g.attributes.position.count * 2);
    for (let i = 0; i < k.length; i += 2) (k[i] = 1), (k[i + 1] = 1.3);
    g.setAttribute("aShade", new THREE.BufferAttribute(k, 2));
    const m = new THREE.Mesh(g, material);
    m.renderOrder = 9;
    this.stone = m;
    this.group.parent.add(m);
  }

  // --- Finger paint -------------------------------------------------------------------------------------
  /** One stroke of a finger dipped in earth: thick where it starts, dry and broken where it ends. */
  line(pts, w = 9, color = COAL, closed = false) {
    const c = this.c,
      R = this.R,
      way = pts.length > 2 || closed ? spline2(pts, 3, closed) : Array.from({ length: 60 }, (_, i) => [pts[0][0] + ((pts[1][0] - pts[0][0]) * i) / 59, pts[0][1] + ((pts[1][1] - pts[0][1]) * i) / 59]);
    c.fillStyle = color;
    way.forEach(([x, y], i) => {
      const k = i / way.length,
        r = w * 0.5 * (1.1 - 0.35 * k) * (0.85 + 0.3 * R());
      c.globalAlpha = R() < 0.12 + 0.2 * k ? 0.25 : 0.62;
      c.beginPath();
      c.ellipse(x + (R() - 0.5) * 1.6, y + (R() - 0.5) * 1.6, r, r * (0.7 + 0.5 * R()), R() * 3, 0, TAU);
      c.fill();
    });
    c.globalAlpha = 1;
  }
  dots(x, y, r, n, size, color) {
    const c = this.c,
      R = this.R;
    c.fillStyle = color;
    for (let i = 0; i < n; i++) {
      const a = R() * TAU,
        d = r * Math.sqrt(R());
      c.globalAlpha = 0.2 + 0.5 * R();
      c.beginPath();
      c.arc(x + Math.cos(a) * d, y + Math.sin(a) * d, size * (0.4 + R()), 0, TAU);
      c.fill();
    }
    c.globalAlpha = 1;
  }
  arc(x, y, r, a0, a1, w, color, squash = 1) {
    const n = Math.max(6, Math.ceil((Math.abs(a1 - a0) * r) / 16)),
      p = [];
    for (let i = 0; i <= n; i++) {
      const a = a0 + ((a1 - a0) * i) / n;
      p.push([x + Math.cos(a) * r, y + Math.sin(a) * r * squash]);
    }
    this.line(p, w, color);
  }
  paint() {
    const PI = Math.PI,
      L = (p, w, c) => this.line(p, w, c),
      R = this.R;
    // He lies on his back: the hill is his forehead
    this.dots(240, 330, 120, 420, 5, OCHRE);
    this.dots(700, 410, 130, 420, 5, OCHRE);
    L([[70, 470], [78, 370], [130, 260], [220, 205], [310, 222], [352, 262]], 15, COAL); // forehead
    L([[352, 262], [372, 226], [418, 214], [452, 246], [440, 290], [404, 304]], 15, COAL); // the nose
    this.dots(412, 256, 30, 90, 5, RED);
    L([[404, 304], [420, 326], [452, 330]], 12, COAL); // lips
    this.arc(388, 344, 46, 0.1, 1.25, 11, COAL);
    this.arc(302, 292, 26, 0.25, PI - 0.3, 10, COAL); // an eye, fast asleep
    for (const a of [0.5, 1.1, 1.7, 2.3]) L([[302 + Math.cos(a) * 28, 292 + Math.sin(a) * 28], [302 + Math.cos(a) * 46, 292 + Math.sin(a) * 46]], 6, COAL);
    for (let i = 0; i < 9; i++) L([[440 + i * 13, 346 + i * 3], [452 + i * 15, 386 + (i % 3) * 14], [446 + i * 18, 424 + (i % 2) * 22]], 8, RED); // the beard
    L([[560, 420], [600, 340], [690, 292], [780, 330], [834, 420]], 15, COAL); // a good big tummy
    this.arc(692, 318, 10, 0, TAU, 6, COAL);
    L([[834, 420], [880, 440], [930, 430]], 13, COAL);
    for (let i = 0; i < 5; i++) this.arc(944 + i * 29, 404 + i * 11 - (i ? 0 : 16), i ? 17 : 26, PI * 0.95, TAU + 0.1, 11, COAL, 1.35); // toes
    // The house, with smoke
    L([[196, 204], [196, 158]], 9, RED);
    L([[262, 208], [262, 158]], 9, RED);
    L([[180, 166], [229, 112]], 10, RED);
    L([[229, 112], [280, 166]], 10, RED);
    L([[222, 206], [222, 178], [240, 178], [240, 206]], 6, COAL);
    L([[252, 122], [264, 96], [248, 78], [262, 56]], 6, CHALK);
    // Trees like hair
    for (const [x, y] of [[92, 330], [112, 282], [142, 238]]) {
      L([[x, y], [x - 26, y - 22]], 6, COAL);
      this.dots(x - 38, y - 32, 18, 50, 5, RED);
    }
    // He sleeps
    for (const [x, y, s] of [[486, 226, 13], [520, 184, 17], [562, 134, 22]]) this.line(Array.from({ length: 16 }, (_, i) => [x + Math.cos(i * 0.7) * s * (i / 15), y + Math.sin(i * 0.7) * s * (i / 15)]), 6, CHALK);
    // The sea at his feet
    for (let k = 0; k < 3; k++) L(Array.from({ length: 13 }, (_, i) => [590 + k * 36 + i * 38, 496 + k * 26 + (i % 2) * 14]), 8, k === 1 ? CHALK : COAL);
    L([[706, 604], [742, 588], [782, 604], [742, 620], [706, 604]], 7, RED);
    L([[782, 604], [804, 588]], 6, RED);
    L([[782, 604], [804, 620]], 6, RED);
    // The sun
    this.arc(930, 118, 34, 0, TAU, 10, OCHRE);
    for (let i = 0; i < 9; i++) L([[930 + Math.cos(i * 0.698) * 48, 118 + Math.sin(i * 0.698) * 48], [930 + Math.cos(i * 0.698) * 70, 118 + Math.sin(i * 0.698) * 70]], 7, OCHRE);
    // Seven small creatures dance on him
    const y = 246;
    this.arc(604, y + 10, 19, 0, TAU, 8, COAL); // Mos has leaves on his head
    L([[596, y - 12], [586, y - 30]], 6, RED);
    L([[610, y - 12], [622, y - 32]], 6, RED);
    this.arc(662, y - 14, 15, 0, TAU, 7, OCHRE); // Sol
    for (let i = 0; i < 7; i++) L([[662 + Math.cos(i * 0.9) * 20, y - 14 + Math.sin(i * 0.9) * 20], [662 + Math.cos(i * 0.9) * 31, y - 14 + Math.sin(i * 0.9) * 31]], 5, OCHRE);
    this.arc(722, y - 20, 24, 0, TAU, 5, CHALK); // Boble in his bubble
    this.arc(722, y - 18, 9, 0, TAU, 7, COAL);
    L([[772, y - 34], [764, y - 4], [778, y + 22], [792, y - 4], [784, y - 34]], 8, RED); // Prut
    L([[778, y - 36], [778, y - 52]], 6, COAL);
    for (let i = 0; i < 14; i++) L([[842 + Math.cos(i * 0.45) * 26, y + 26 + Math.sin(i * 0.45) * 30], [842 + Math.cos(i * 0.45) * 40, y + 26 + Math.sin(i * 0.45) * 44]], 6, CHALK); // Fnug
    this.dots(842, y + 20, 5, 8, 4, COAL);
    L([[540, y + 60], [530, y + 30], [552, y + 20], [574, y + 32], [566, y + 60]], 8, COAL); // Skyggehorn: ears, wings and one horn
    L([[552, y + 20], [556, y - 12]], 6, CHALK);
    L([[530, y + 34], [504, y + 14], [510, y + 44]], 6, COAL);
    // A small one with a big brush
    this.arc(148, 548, 15, 0, TAU, 8, COAL);
    L([[148, 564], [148, 612]], 9, COAL);
    L([[148, 612], [132, 648]], 8, COAL);
    L([[148, 612], [166, 646]], 8, COAL);
    L([[148, 580], [124, 600]], 7, COAL);
    L([[148, 580], [184, 566]], 7, COAL);
    L([[176, 590], [206, 520]], 7, RED);
    this.dots(210, 508, 14, 60, 5, RED);
    [RED, OCHRE, CHALK].forEach((c, i) => L([[232, 512 + i * 13], [300, 498 + i * 13], [380, 520 + i * 13], [470, 506 + i * 13]], 9, c));
    // And a cupcake with one eye
    L([[62, 610], [70, 646], [96, 646], [104, 610]], 7, COAL);
    this.arc(83, 598, 21, PI * 0.95, TAU + 0.15, 9, RED);
    this.arc(83, 596, 5, 0, TAU, 6, COAL);
    // The hands of those who were here before
    for (const [x, q, s, a, c] of [[330, 634, 0.8, -0.3, RED], [428, 640, 0.62, 0.2, OCHRE], [1046, 236, 0.7, 0.25, RED]]) this.hand(x, q, s, a, c, 0.55);
    R();
  }
  /** Five fingers and a palm. */
  hand(x, y, s, a, color, strength = 0.9, left = false) {
    const c = this.c,
      R = this.R;
    c.save();
    c.translate(x, y);
    c.rotate(a);
    c.scale(left ? -s : s, s);
    c.fillStyle = c.strokeStyle = color;
    c.lineCap = "round";
    c.globalAlpha = strength;
    c.beginPath();
    c.ellipse(0, 14, 29, 30, 0, 0, TAU);
    c.fill();
    for (const [b, l, w] of [[-1.05, 50, 15], [-0.36, 64, 14.5], [-0.06, 70, 15], [0.24, 65, 14], [0.55, 54, 12]]) {
      c.lineWidth = w;
      c.beginPath();
      c.moveTo(Math.sin(b) * 26, 8 - Math.cos(b) * 26);
      c.lineTo(Math.sin(b) * l, 8 - Math.cos(b) * l);
      c.stroke();
    }
    // Where the skin did not touch the stone
    c.globalCompositeOperation = "destination-out";
    for (let i = 0; i < 26; i++) {
      c.globalAlpha = 0.25 + 0.5 * R();
      c.beginPath();
      c.arc((R() - 0.5) * 56, (R() - 0.35) * 80, 1 + 3 * R(), 0, TAU);
      c.fill();
    }
    c.globalCompositeOperation = "source-over";
    c.restore();
    c.globalAlpha = 1;
  }
  /** Muffin has no hands, but he can jump into the paint. */
  paw(x = 194, y = 668, color = "#f07fb0") {
    const c = this.c;
    c.fillStyle = color;
    c.globalAlpha = 0.9;
    c.beginPath();
    c.ellipse(x, y, 17, 14, 0.2, 0, TAU);
    c.fill();
    for (const [dx, dy] of [[-15, -17], [0, -23], [15, -17]]) {
      c.beginPath();
      c.arc(x + dx, y + dy, 6, 0, TAU);
      c.fill();
    }
    c.globalAlpha = 1;
    if (this.tex) this.tex.needsUpdate = true;
    return this.at(x, y);
  }
  static ROOM = 9;
  /** Where hand number i goes: along the lower edge, where a child can reach. */
  place(i) {
    return { x: 246 + i * 92 + (i % 2) * 6, y: 652 - ((i * 37) % 23), a: (((i * 5) % 7) - 3) * 0.09, color: HANDS[i % HANDS.length] };
  }
  stamp(i) {
    const p = this.place(i);
    this.R = rng(100 + i);
    this.hand(p.x, p.y - 30, 0.66, p.a, p.color, 0.92, i % 3 === 2);
    if (this.tex) this.tex.needsUpdate = true;
  }
  /** From the picture to the world. */
  at(x, y) {
    return new THREE.Vector3((x / PX - 0.5) * W * 0.94, H * 0.52 + (0.5 - y / PY) * H * 0.9, 0.42).applyMatrix4(this.group.matrixWorld);
  }
  spot(i) {
    const p = this.place(i);
    return this.at(p.x, p.y - 30);
  }
}
