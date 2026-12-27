// What people draw on their letters. 1024 x 768, wax crayons (src/game/crayon.js), and everybody in their own way: Sol in a
// great hurry, Hr. Grå with a ruler, Boble until he forgets what it was going to be.
const INK = "#3a2a2c";
const TAU = Math.PI * 2;

/** Everybody as they see themselves (or each other). x, y: the middle of the body; r: how big. */
export const WHO = {
  muffin(k, x, y, r) {
    const cup = [[x - r * 0.74, y + r * 0.2], [x + r * 0.74, y + r * 0.2], [x + r * 0.52, y + r], [x - r * 0.52, y + r]];
    k.shape(cup, "#fff3f4", "#c8436f", { soft: false, w: r * 0.06 });
    for (const q of [-0.42, 0, 0.42]) k.line([[x + q * r * 1.24, y + r * 0.24], [x + q * r, y + r * 0.96]], "#e2447a", r * 0.17, { soft: false });
    const top = [];
    for (let i = 0; i <= 9; i++) {
      const a = Math.PI * (1 + i / 9),
        b = i % 3 === 1 ? 1.08 : 1;
      top.push([x + Math.cos(a) * r * 0.95 * b, y + r * 0.2 + Math.sin(a) * r * 1.12 * b]);
    }
    k.shape([...top, [x + r * 0.5, y + r * 0.34], [x, y + r * 0.26], [x - r * 0.5, y + r * 0.34]], "#ff8fc4", "#d2578f", { w: r * 0.07, angle: 0.3 });
    k.eye(x, y - r * 0.26, r * 0.34, { iris: "#9a6fe0" }).line(k.round(x, y + r * 0.02, r * 0.2, r * 0.13, 6, 0.3, Math.PI - 0.3), "#a02a52", r * 0.06);
    k.dot(x + r * 0.2, y - r * 1.08, r * 0.13, "#ffd23c");
  },
  mos(k, x, y, r) {
    const b = [];
    for (let i = 0; i < 22; i++) {
      const a = (i / 22) * TAU,
        q = i % 2 ? 1 : 0.86;
      b.push([x + Math.cos(a) * r * q, y + Math.sin(a) * r * 0.92 * q]);
    }
    k.shape(b, "#5dae3e", "#2f7a2b", { w: r * 0.07, angle: -1 });
    // Kurt the snail lives up there
    k.line([[x - r * 0.3, y - r * 0.86], [x + r * 0.16, y - r * 0.9], [x + r * 0.26, y - r * 1.1]], "#c99a5e", r * 0.1).line(Array.from({ length: 15 }, (_, i) => [x - r * 0.06 + Math.cos(i * 0.8) * (r * 0.24 - i * r * 0.015), y - r * 1.08 + Math.sin(i * 0.8) * (r * 0.22 - i * r * 0.014)]), "#b5562e", r * 0.06);
    for (const s of [-1, 1]) k.eye(x + s * r * 0.3, y - r * 0.2, r * 0.22, { iris: "#e08a1e", to: [0.8, -0.1] });
    k.line(k.round(x + r * 0.02, y + r * 0.16, r * 0.36, r * 0.24, 7, 0.25, Math.PI - 0.25), "#23481f", r * 0.07).dot(x - r * 0.12, y + r * 0.4, r * 0.08, "#fffdf6");
  },
  sol(k, x, y, r) {
    for (let i = 0; i < 17; i++) {
      const a = (i / 17) * TAU + 0.1;
      k.line([[x + Math.cos(a) * r * 1.05, y + Math.sin(a) * r * 1.05], [x + Math.cos(a + 0.06) * r * (i % 2 ? 1.75 : 1.45), y + Math.sin(a + 0.06) * r * (i % 2 ? 1.75 : 1.45)]], i % 3 ? "#ffb81c" : "#ff8a1c", r * 0.16);
    }
    k.ball(x, y, r, "#ffd62e", "#f09a10", { w: r * 0.1, angle: 0.5 });
    for (const s of [-1, 1]) k.dot(x + s * r * 0.34, y - r * 0.16, r * 0.15, INK).dot(x + s * r * 0.34 - r * 0.05, y - r * 0.22, r * 0.05, "#fff");
    k.line(k.round(x, y + r * 0.12, r * 0.42, r * 0.38, 7, 0.1, Math.PI - 0.1), "#c4371e", r * 0.1).dot(x - r * 0.66, y + r * 0.2, r * 0.12, "#ff8a6a").dot(x + r * 0.66, y + r * 0.2, r * 0.12, "#ff8a6a");
  },
  boble(k, x, y, r) {
    k.line(k.round(x, y, r * 1.3), "#8fd8ee", r * 0.07, { closed: true }).line(k.round(x, y, r * 1.12, r * 1.12, 6, -2.5, -1.7), "#e6a8ee", r * 0.1);
    for (const s of [-1, 1]) for (const q of [-0.5, 0, 0.5]) k.line([[x + s * r * 0.5, y - r * 0.2 + q * r * 0.3], [x + s * r * 0.95, y - r * 0.3 + q * r * 0.8]], "#ff9fb4", r * 0.12);
    k.ball(x, y - r * 0.18, r * 0.62, "#6fdcd6", "#2a9aa6", { w: r * 0.07, ry: r * 0.5 }).ball(x, y + r * 0.56, r * 0.3, "#8fe8e0", "#2a9aa6", { w: r * 0.06, ry: r * 0.36 });
    for (const s of [-1, 1]) k.dot(x + s * r * 0.3, y - r * 0.24, r * 0.11, INK);
    k.line(k.round(x, y - r * 0.08, r * 0.26, r * 0.18, 6, 0.2, Math.PI - 0.2), "#1e6a78", r * 0.06);
  },
  prut(k, x, y, r) {
    k.ball(x, y, r, "#f58a1e", "#c25e10", { w: r * 0.07, angle: 0.4 });
    k.shape([[x - r * 0.3, y - r * 0.92], [x + r * 0.34, y - r * 0.92], [x + r * 0.3, y - r * 1.5], [x - r * 0.26, y - r * 1.5]], "#5a3f78", INK, { soft: false, w: r * 0.05 }).line([[x - r * 0.54, y - r * 0.92], [x + r * 0.56, y - r * 0.92]], "#4a3264", r * 0.12, { soft: false });
    for (const s of [-1, 1]) k.eye(x + s * r * 0.3, y - r * 0.28, r * 0.18, { iris: "#6faf3a" });
    k.line(k.round(x + r * 0.3, y - r * 0.28, r * 0.27), "#c9971e", r * 0.05, { closed: true });
    for (const s of [-1, 1]) k.line([[x, y + r * 0.06], [x + s * r * 0.3, y + r * 0.02], [x + s * r * 0.58, y + r * 0.14], [x + s * r * 0.7, y - r * 0.02]], "#8a3f14", r * 0.12);
    k.shape([[x, y + r * 0.5], [x - r * 0.3, y + r * 0.34], [x - r * 0.3, y + r * 0.68]], "#3fbfc0", null, { soft: false, w: 8 }).shape([[x, y + r * 0.5], [x + r * 0.3, y + r * 0.34], [x + r * 0.3, y + r * 0.68]], "#3fbfc0", null, { soft: false, w: 8 });
  },
  fnug(k, x, y, r) {
    const b = [];
    for (let i = 0; i < 26; i++) b.push([x + Math.cos((i / 26) * TAU) * r * (i % 2 ? 1 : 0.9), y + Math.sin((i / 26) * TAU) * r * 1.05 * (i % 2 ? 1 : 0.9)]);
    k.shape(b, "#dff0fb", "#7fb2d8", { w: r * 0.06, angle: 1.1 });
    k.ball(x, y - r * 0.28, r * 0.46, "#a9d2f0", null, { ry: r * 0.36, w: 14 });
    k.line([[x - r * 0.8, y + r * 0.34], [x, y + r * 0.46], [x + r * 0.8, y + r * 0.34]], "#e0403a", r * 0.2);
    for (let i = -2; i < 3; i++) k.line([[x + i * r * 0.32, y + r * 0.34], [x + i * r * 0.32 + 4, y + r * 0.52]], "#fff6ea", r * 0.08, { soft: false });
  },
  horn(k, x, y, r) {
    for (const s of [-1, 1]) {
      k.shape([[x + s * r * 0.36, y - r * 0.6], [x + s * r * 0.9, y - r * 1.05], [x + s * r * 0.84, y - r * 0.3]], "#6b3fb0", "#3a1f6e", { soft: false, w: r * 0.05 });
      k.line([[x + s * r * 0.3, y - r * 0.72], [x + s * r * 0.42, y - r * 1.16], [x + s * r * 0.7, y - r * 1.36]], "#4a3a34", r * 0.15);
      k.shape([[x + s * r * 0.8, y + r * 0.2], [x + s * r * 1.9, y - r * 0.7], [x + s * r * 1.75, y + r * 0.1], [x + s * r * 1.5, y + r * 0.14], [x + s * r * 1.4, y + r * 0.5], [x + s * r * 1.1, y + r * 0.44]], "#8a5fd0", "#3a1f6e", { soft: false, w: r * 0.05 });
    }
    k.ball(x, y, r, "#7a4cc4", "#3a1f6e", { w: r * 0.07, ry: r * 0.88, angle: -0.3 });
    for (const s of [-1, 1]) k.eye(x + s * r * 0.38, y - r * 0.12, r * 0.28, { iris: "#ffcf3c", ink: "#2a144e" });
    k.dot(x, y + r * 0.24, r * 0.1, "#ff8fb0").line([[x - r * 0.3, y + r * 0.4], [x - r * 0.1, y + r * 0.52], [x, y + r * 0.36], [x + r * 0.1, y + r * 0.52], [x + r * 0.3, y + r * 0.4]], "#2a144e", r * 0.06);
  },
};

const tiny = (who, k, x, y, r) => WHO[who](k, x, y, r);
/** The same people on a stamp or a sticker, no bigger than a coin. */
export const FACE = {
  muffin: (k, x, y, r) => tiny("muffin", k, x, y, r * 0.95),
  mos: (k, x, y, r) => tiny("mos", k, x, y + r * 0.12, r),
  sol: (k, x, y, r) => tiny("sol", k, x, y, r * 0.72),
  boble: (k, x, y, r) => tiny("boble", k, x, y, r * 0.84),
  prut: (k, x, y, r) => tiny("prut", k, x, y + r * 0.24, r * 0.86),
  fnug: (k, x, y, r) => (tiny("fnug", k, x, y, r), [-1, 1].forEach((s) => k.dot(x + s * r * 0.2, y - r * 0.3, r * 0.09, INK))),
  horn: (k, x, y, r) => tiny("horn", k, x, y + r * 0.26, r * 0.74),
  snuser(k, x, y, r) {
    k.shape([[x - r * 0.8, y - r * 0.62], [x + r * 0.8, y - r * 0.62], [x + r * 0.8, y + r * 0.8], [x - r * 0.8, y + r * 0.8]], "#d5dde2", "#5a6a74", { soft: false, w: r * 0.08, angle: 0 });
    k.ball(x, y + r * 0.1, r * 0.5, "#5fc4ea", "#2a6a8c", { w: r * 0.08 }).dot(x - r * 0.14, y - r * 0.06, r * 0.12, "#fff");
    for (const s of [-1, 1]) k.line([[x + s * r * 0.5, y - r * 0.62], [x + s * r * 0.72, y - r * 1.02]], "#5a6a74", r * 0.1);
  },
  maage(k, x, y, r) {
    k.ball(x, y, r * 0.86, "#fdfaf2", "#8a8f98", { w: r * 0.07 }).shape([[x + r * 0.2, y - r * 0.06], [x + r * 1.24, y + r * 0.22], [x + r * 0.2, y + r * 0.42]], "#ffb52e", "#c9761a", { soft: false, w: r * 0.06 }).dot(x + r * 0.12, y - r * 0.26, r * 0.12, INK);
    k.shape([[x - r * 0.8, y - r * 0.42], [x + r * 0.62, y - r * 0.6], [x + r * 0.36, y - r * 1.06], [x - r * 0.56, y - r * 0.98]], "#e2392e", "#8f1f1a", { soft: false, w: r * 0.06 });
  },
  graa(k, x, y, r) {
    k.ball(x, y + r * 0.18, r * 0.76, "#d6d6d8", "#5a5a60", { w: r * 0.06 }).shape([[x - r * 0.5, y - r * 0.4], [x + r * 0.5, y - r * 0.4], [x + r * 0.42, y - r * 1.02], [x - r * 0.42, y - r * 1.02]], "#77777c", "#4b4b50", { soft: false, w: r * 0.05 });
    k.line([[x - r * 0.95, y - r * 0.38], [x + r * 0.95, y - r * 0.38]], "#4b4b50", r * 0.14, { soft: false });
    for (const s of [-1, 1]) k.dot(x + s * r * 0.28, y, r * 0.09, "#3a3a40").line([[x, y + r * 0.34], [x + s * r * 0.3, y + r * 0.28], [x + s * r * 0.52, y + r * 0.44]], "#5a5a60", r * 0.14);
  },
  georg(k, x, y, r) {
    k.ball(x, y + r * 0.1, r * 0.78, "#f7cfae", "#8a5a34", { w: r * 0.06 }).shape([[x - r * 0.82, y], [x - r * 0.74, y - r * 0.7], [x, y - r * 0.98], [x + r * 0.76, y - r * 0.66], [x + r * 0.82, y], [x + r * 0.4, y - r * 0.4], [x - r * 0.3, y - r * 0.34]], "#e0592a", "#a03a14", { w: r * 0.06 });
    for (const s of [-1, 1]) k.dot(x + s * r * 0.28, y + r * 0.06, r * 0.09, INK).line([[x, y + r * 0.36], [x + s * r * 0.3, y + r * 0.3], [x + s * r * 0.5, y + r * 0.42]], "#c04a1c", r * 0.14);
  },
  holger(k, x, y, r) {
    k.shape([[x - r, y + r * 0.8], [x - r * 0.8, y - r * 0.3], [x, y - r * 0.8], [x + r * 0.8, y - r * 0.3], [x + r, y + r * 0.8]], "#7fae4a", "#4a7a2c", { w: r * 0.07 });
    for (const s of [-1, 1]) k.eye(x + s * r * 0.34, y - r * 0.02, r * 0.18, { iris: "#8a6a1e" });
    k.ball(x, y + r * 0.28, r * 0.2, "#c98a62").line(k.round(x, y + r * 0.44, r * 0.34, r * 0.18, 6, 0.2, Math.PI - 0.2), "#4a3a22", r * 0.07);
  },
  nisse(k, x, y, r) {
    k.ball(x, y + r * 0.32, r * 0.58, "#f7cfae", null, { w: r * 0.16 }).shape([[x - r * 0.7, y + r * 0.02], [x + r * 0.7, y + r * 0.02], [x + r * 0.2, y - r * 0.72], [x + r * 0.62, y - r * 1.06]], "#e03a30", "#a01f1c", { w: r * 0.07 });
    k.line([[x - r * 0.7, y + r * 0.04], [x + r * 0.7, y + r * 0.04]], "#fffdf6", r * 0.2, { soft: false }).dot(x + r * 0.64, y - r * 1.04, r * 0.16, "#fffdf6");
    for (const s of [-1, 1]) k.dot(x + s * r * 0.22, y + r * 0.34, r * 0.08, INK);
    k.line(k.round(x, y + r * 0.48, r * 0.2, r * 0.16, 6, 0.2, Math.PI - 0.2), INK, r * 0.07);
  },
  foto(k, x, y, r) {
    k.shape([[x - r * 0.94, y - r * 0.46], [x + r * 0.94, y - r * 0.46], [x + r * 0.94, y + r * 0.7], [x - r * 0.94, y + r * 0.7]], "#ffb52e", "#8a5a14", { soft: false, w: r * 0.07 }).shape([[x - r * 0.3, y - r * 0.46], [x + r * 0.3, y - r * 0.46], [x + r * 0.22, y - r * 0.76], [x - r * 0.22, y - r * 0.76]], "#d98a1e", "#8a5a14", { soft: false, w: r * 0.06 });
    k.ball(x, y + r * 0.12, r * 0.42, "#8fd0ff", "#2a5a8c", { w: r * 0.09 }).dot(x - r * 0.12, y, r * 0.11, "#fff");
  },
};

/** Bird feet, going somewhere. */
const feet = (k, pts, color) =>
  pts.forEach(([x, y, a]) => {
    const p = (l, q) => [x + Math.cos(a + q) * l, y + Math.sin(a + q) * l];
    for (const q of [-0.55, 0, 0.55]) k.line([[x, y], p(46, q)], color, 9);
    k.line([[x, y], p(-20, 0)], color, 9);
  });

/** name: { draw, paper, hand, wax } */
export const DRAWINGS = {
  mos: {
    paper: "#f7f6dc",
    draw(k) {
      k.line([[90, 690], [360, 676], [700, 700], [940, 680]], "#8a6a3a", 14);
      for (let i = 0; i < 26; i++) k.line([[100 + i * 33, 690], [96 + i * 33 + k.off(10), 650 - k.rnd() * 24]], i % 3 ? "#6fb045" : "#3f8a34", 9);
      WHO.mos(k, 560, 440, 220);
      k.word("BUSK", 200, 240, 104, "#2f7a2b", { angle: -0.08 }).line([[210, 320], [250, 400], [322, 432]], "#2f7a2b", 13).line([[282, 392], [326, 434], [270, 458]], "#2f7a2b", 13, { soft: false });
      for (const s of [-1, 1]) k.shape([[560 + s * 90 - 34, 632], [560 + s * 90 + 20, 632], [560 + s * 90 + 26, 676], [560 + s * 90 + 62, 700], [560 + s * 90 - 34, 700]], "#f2c12e", "#8a6a12", { w: 8 });
    },
  },
  sol: {
    paper: "#fffbe0",
    hand: 2,
    draw(k) {
      WHO.sol(k, 590, 400, 150);
      for (const [x, a] of [[520, 0.9], [650, -0.7]]) k.line([[x, 540], [x + a * 60, 620], [x + a * 130, 640]], "#f09a10", 26);
      for (let i = 0; i < 6; i++) k.line([[60 + k.rnd() * 60, 330 + i * 62], [230 + k.rnd() * 100, 326 + i * 62]], ["#ff8a1c", "#ffc21c", "#ff5f4a"][i % 3], 13);
      k.word("HEJ", 190, 130, 116, "#ff5f4a", { angle: -0.12, wob: 2 }).word("HEJ", 460, 100, 92, "#ff8a1c", { angle: 0.05, wob: 2 }).word("HEJ!", 830, 130, 128, "#e8452e", { angle: 0.1, wob: 2 });
    },
  },
  boble: {
    paper: "#f3fbfb",
    draw(k) {
      WHO.boble(k, 240, 470, 132);
      k.word("KÆRE", 260, 170, 96, "#2a9aa6", { angle: -0.05 });
      // … and then he forgot it
      k.line([[430, 180], [500, 170], [560, 190], [620, 176], [680, 210], [720, 250]], "#5fc4d0", 10).line([[744, 290], [770, 330]], "#8fd8ee", 8).dot(790, 380, 6, "#a9e2f0").dot(800, 430, 4, "#c4ecf6");
      for (const [x, y, r] of [[440, 340, 26], [520, 420, 16], [470, 520, 20], [600, 330, 12]]) k.line(k.round(x, y, r), "#8fd8ee", 6, { closed: true });
      k.shape([[850, 640], [790, 612], [740, 640], [790, 668]], "#ff9f5a", "#c25e10", { w: 7 }).shape([[850, 640], [894, 612], [894, 668]], "#ff9f5a", "#c25e10", { w: 7, soft: false }).dot(766, 634, 6, INK);
    },
  },
  prut: {
    paper: "#fff4e2",
    draw(k) {
      for (let i = 0; i < 5; i++) k.line([[420, 200 + i * 38], [660, 150 + i * 38], [960, 190 + i * 38]], "#8a6a4a", 5);
      for (const [x, y, up] of [[520, 260, 1], [612, 210, 1], [712, 270, 1], [806, 190, -1], [900, 250, 1]]) {
        k.shape(k.round(x, y, 27, 20), INK, null, { w: 8 }).line([[x + up * 23, y], [x + up * 23, y - up * 104]], INK, 9, { soft: false });
        if (up > 0) k.line([[x + 23, y - 104], [x + 52, y - 74], [x + 46, y - 44]], INK, 9);
      }
      // Where the notes come from
      for (const [x, y, r] of [[450, 500, 62], [530, 470, 76], [610, 510, 58], [520, 560, 60]]) k.ball(x, y, r, "#b9cf4a", null, { w: 18, under: 0.35, alpha: 0.5 });
      k.line([[390, 540], [440, 560], [470, 540], [520, 580]], "#7a8f1e", 9).line([[560, 440], [600, 410], [590, 380], [640, 350]], "#7a8f1e", 9);
      WHO.prut(k, 230, 480, 150);
      k.word("HILSEN PRUT", 700, 670, 82, "#c25e10", { angle: -0.03 });
    },
  },
  fnug: {
    paper: "#eef6fb",
    draw(k) {
      k.line([[60, 680], [340, 664], [700, 684], [970, 668]], "#9cc4e0", 12);
      WHO.fnug(k, 560, 420, 230);
      // He has found something to hide behind
      k.line([[560, 690], [560, 200]], "#8a5a34", 34);
      for (let i = 0; i < 4; i++) k.shape([[560, 130 + i * 92], [560 - 60 - i * 20, 250 + i * 92], [560 + 60 + i * 20, 250 + i * 92]], "#3f8f4c", "#1f5f34", { soft: false, w: 8 });
      for (const s of [-1, 1]) k.eye(560 + s * 150, 352, 25, { iris: "#5a8fc0", to: [-s * 0.5, 0] });
      for (let i = 0; i < 22; i++) {
        const [x, y] = [70 + k.rnd() * 890, 60 + k.rnd() * 560];
        if (Math.abs(x - 560) < 300 && y > 150) continue;
        for (let j = 0; j < 3; j++) k.line([[x - Math.cos(j * 1.05) * 17, y - Math.sin(j * 1.05) * 17], [x + Math.cos(j * 1.05) * 17, y + Math.sin(j * 1.05) * 17]], "#7fb2d8", 6);
      }
      k.word("hej", 160, 620, 46, "#7fa6c4", { weight: 600 });
    },
  },
  horn: {
    paper: "#f3ecff",
    draw(k) {
      k.word("JEG", 230, 170, 210, "#5a34a4", { angle: -0.05 }).word("ER", 690, 160, 200, "#7a4cc4", { angle: 0.04 }).word("STOR", 512, 620, 300, "#5a34a4", { angle: -0.02 });
      WHO.horn(k, 520, 400, 82);
      for (const [x, y, r] of [[90, 380, 34], [260, 420, 24], [900, 330, 36], [820, 440, 22], [440, 240, 18], [960, 60, 24]]) k.star(x, y, r, "#ffc93c");
    },
  },
  muffin: {
    paper: "#fff0f6",
    draw(k) {
      WHO.muffin(k, 640, 420, 190);
      k.word("KÆRE", 230, 200, 100, "#d2578f", { angle: -0.08 }).word("MUFFIN", 270, 320, 100, "#d2578f", { angle: -0.05 });
      for (const [x, y, r, a] of [[160, 480, 44, -0.2], [320, 560, 34, 0.2], [900, 180, 50, 0.25], [900, 640, 36, -0.2], [430, 130, 26, 0.1]]) k.heart(x, y, r, "#ff6a9f", a);
      k.word("SØD", 210, 660, 84, "#ff8fc4", { angle: 0.05 });
    },
  },
  graa: {
    paper: "#e9e8e6",
    hand: 0,
    wax: 0.3,
    draw(k) {
      const G = "#6a6a70";
      k.word("FARVER", 512, 120, 92, G, { wob: 0, weight: 700, gap: 0.04 }).word("ER FORBUDT", 512, 226, 92, G, { wob: 0, weight: 700, gap: 0.04 });
      ["#77777c", "#8e8e93", "#a5a5a9", "#bcbcbf", "#cfcfd2"].forEach((c, i) => k.line(k.round(330, 600, 210 - i * 28, 210 - i * 28, 20, Math.PI, TAU), c, 25));
      k.line([[96, 640], [566, 350]], "#4b4b50", 22, { soft: false }).line([[96, 350], [566, 640]], "#4b4b50", 22, { soft: false });
      k.line(k.round(800, 500, 128), "#8a8a90", 10, { closed: true }).line(k.round(800, 500, 108), "#8a8a90", 5, { closed: true }).word("HR. GRÅ", 800, 500, 56, "#7c7c82", { wob: 0, angle: -0.22 });
      k.scrawl(640, 676, 320, 1, "#8a8a90", { th: 5 });
    },
  },
  georg: {
    paper: "#fffdf8",
    hand: 0.35,
    wax: 0.6,
    draw(k) {
      k.line([[300, 110], [724, 110], [724, 520], [300, 520]], "#8a8a90", 9, { closed: true, soft: false });
      k.ball(512, 316, 78, "#e8322e", null, { w: 16, under: 0.9 });
      k.word("EN RØD PRIK", 512, 588, 66, "#6a6a70", { weight: 700 }).word("AF GEORG", 512, 668, 50, "#9a9aa0", { weight: 600 });
    },
  },
  holger: {
    paper: "#eee3c4",
    draw(k) {
      // His thumb. It looks like something
      const E = "#7a5a34";
      for (let i = 0; i < 11; i++) k.line(k.round(512, 640, 390 - i * 35, 430 - i * 38, 26, Math.PI * 1.02, TAU - 0.06), i % 2 ? "#8f6c40" : E, 15, { jitter: 5 });
      k.shape([[456, 214], [568, 214], [568, 130], [456, 130]], "#4f97cf", INK, { soft: false, w: 8 }).shape([[430, 136], [512, 60], [594, 136]], "#d9a23a", INK, { soft: false, w: 8 });
      k.fill([[498, 214], [528, 214], [528, 170], [498, 170]], "#c4372e", { soft: false, w: 8 }).line([[566, 92], [584, 62], [574, 40], [600, 18]], "#9a9aa0", 8);
      k.word("HILSEN BAKKEN", 512, 706, 78, "#5a4022", { angle: 0.01 });
    },
  },
  snuser: {
    paper: "#eef3f6",
    hand: 0,
    wax: 0.4,
    draw(k) {
      k.word("KÆRE BUSK", 512, 110, 96, "#4a7f9c", { wob: 0, font: "Andika", weight: 700, gap: 0.05 });
      // A bush as a machine sees it
      const b = [];
      for (let i = 0; i < 12; i++) b.push([360 + Math.cos((i / 12) * TAU + 0.26) * 170, 420 + Math.sin((i / 12) * TAU + 0.26) * 150]);
      k.shape(b, "#6fb84c", "#2f7a2b", { soft: false, w: 10, angle: 0 });
      for (const x of [300, 390]) k.shape([[x - 24, 570], [x + 24, 570], [x + 24, 620], [x + 52, 648], [x - 24, 648]], "#f2c12e", "#8a6a12", { soft: false, w: 8 });
      for (const [x, y, r] of [[610, 300, 54], [560, 210, 26], [650, 410, 30]]) k.heart(x, y, r, "#e8405a");
      k.shape([[760, 330], [900, 330], [900, 470], [760, 470]], "#d5dde2", "#5a6a74", { soft: false, w: 10, angle: 0 }).ball(830, 400, 48, "#5fc4ea", "#2a6a8c", { w: 9 }).line([[830, 470], [830, 540], [786, 566]], "#5a6a74", 24, { soft: false }).line([[780, 330], [750, 286]], "#5a6a74", 9).line([[880, 330], [910, 286]], "#5a6a74", 9);
      for (let i = 0; i < 26; i++) k.line([[620 + i * 12, 630], [620 + i * 12, 700]], "#3a4a54", i % 3 ? 3 : 8, { soft: false });
    },
  },
  maager: {
    paper: "#f6f2e6",
    draw(k) {
      feet(k, [[90, 640, -0.5], [180, 540, -0.4], [270, 600, -0.6], [350, 470, -0.5], [450, 520, -0.4], [520, 390, -0.6], [620, 430, -0.3]], "#d9822a");
      feet(k, [[120, 200, 0.3], [230, 160, 0.2], [330, 250, 0.4], [450, 210, 0.2], [560, 270, 0.3]], "#d9822a");
      k.shape([[700, 380], [900, 380], [800, 700]], "#d9a05a", "#9a6a2e", { soft: false, w: 10 });
      for (let i = 1; i < 4; i++) k.line([[700 + i * 40, 384], [770 + i * 22, 600 - i * 30]], "#a8722e", 6).line([[900 - i * 40, 384], [830 - i * 22, 600 - i * 30]], "#a8722e", 6);
      k.ball(752, 320, 74, "#ffd0dc", "#d87a94", { w: 9 }).ball(850, 320, 74, "#fff3c8", "#d9b45a", { w: 9 }).ball(800, 220, 78, "#7a4a30", "#4a2a1a", { w: 9 });
      k.word("!", 930, 210, 150, "#e8452e");
    },
  },
  nisser: {
    paper: "#fffaf0",
    draw(k) {
      let n = 0;
      for (let j = 0; j < 4; j++)
        for (let i = 0; i < 6; i++, n++) {
          const x = 135 + i * 150 + k.off(14),
            y = 170 + j * 140 + k.off(10);
          k.ball(x, y + 24, 30, "#f7cfae", null, { w: 9 }).shape([[x - 36, y + 8], [x + 36, y + 8], [x + 12, y - 34], [x + 32, y - 62]], "#e03a30", "#a01f1c", { w: 6 }).line([[x - 36, y + 8], [x + 36, y + 8]], "#fffdf6", 11, { soft: false }).dot(x + 32, y - 64, 10, "#fffdf6");
          k.dot(x - 11, y + 26, 4, INK).dot(x + 11, y + 26, 4, INK).line(k.round(x, y + 32, 9, 8, 5, 0.2, Math.PI - 0.2), INK, 4);
          if (n === 15) k.line([[x + 34, y + 44], [x + 64, y + 6]], "#e03a30", 14);
        }
      k.word("find os!", 512, 706, 58, "#a01f1c", { weight: 700 });
    },
  },
};
