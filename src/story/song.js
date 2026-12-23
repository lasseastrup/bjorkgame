// What the end of the story shares with its closing song: who is who, the clock of the music, the words.
import { v3, pick, TILE, TAU } from "./kit.js";

export const ORDER = ["muffin", "boble", "mos", "sol", "fnug", "prut", "horn"];
export const COLOUR = { muffin: "#ff8fc4", boble: "#58d8e8", mos: "#8fdc4a", sol: "#ffd23c", fnug: "#cfe8ff", prut: "#ff9a3c", horn: "#a98cff" };
/** Everybody sings a waltz of 132 beats a minute: this long is one bar. */
export const BAR = (3 * 60) / 132;

/** Follows a piece of music, so that pictures can be cut on its beats. */
export class Cue {
  constructor(g, id) {
    this.g = g;
    this.s = g.audio.sting(id, { duck: 0 });
    this.t = 0;
    this.last = g.time;
  }
  get now() {
    const g = this.g,
      c = g.audio.ctx;
    if (this.s.t0 !== null && c && c.state === "running") return c.currentTime - this.s.t0;
    this.t += g.time - this.last;
    this.last = g.time;
    return this.t;
  }
  *at(t) {
    const g = this.g;
    if (g.fast) return void (yield 0.01);
    yield () => this.now >= t || g.rush > 1;
  }
}
/** Farvesangen: bar, length in bars, words, colour of the one who owns the line. */
export const VERSES = [
  [
    [0, 2, "Rød som et æble,", "#ff7a6b"],
    [2, 2, "blå som en sø,", "#6fc8f0"],
    [4, 4, "grøn som en skov på en lille ø,", "#9fdc6a"],
    [8, 4, "gul som en sol, der står op igen –", "#ffd84a"],
    [12, 4, "farverne kommer, når jeg får en ven.", "#ffb3d4"],
  ],
  [
    [0, 4, "Hvid som den sne, der falder så blød,", "#eaf5ff"],
    [4, 4, "sjov som en gulerod, rund som et brød,", "#ffb066"],
    [8, 4, "lilla som natten, hvor stjerner bor –", "#c2a6ff"],
    [12, 4, "verden er større, end nogen tror.", "#ffe9a8"],
  ],
];
export function firework(g, at, size = 1.4) {
  const c = g.fx.next().clone?.() ?? g.fx.next(),
    c2 = g.fx.next();
  g.audio.sfx(pick(["firework_burst_1", "firework_burst_2", "firework_burst_3"]), { pos: null, gain: 0.35, delay: 0.1 });
  const heart = Math.random() < 0.25,
    n = 64;
  for (let i = 0; i < n; i++) {
    let x, y, z;
    if (heart) {
      const t = (i / n) * TAU;
      x = 0.062 * 16 * Math.sin(t) ** 3;
      y = 0.062 * (13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t));
      z = 0;
    } else {
      const u = Math.random() * 2 - 1,
        a = Math.random() * TAU,
        s = Math.sqrt(1 - u * u);
      x = Math.cos(a) * s;
      y = u;
      z = Math.sin(a) * s;
    }
    const v = (heart ? 13 : 11 + Math.random() * 3) * size,
      k = i % 3 ? c : c2;
    g.fx.add({ x: at.x, y: at.y, z: at.z, vx: x * v, vy: y * v, vz: z * v, drag: 1.5, g: 1.6, life: 1.9 + Math.random() * 0.7, size: 0.9 * size, tile: i % 4 ? TILE.spark : TILE.star, r: k.r, gg: k.g, b: k.b, add: 1, twinkle: 7, out: 0.9 });
  }
}
