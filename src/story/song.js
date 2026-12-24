// What the end of the story shares with its closing song: who is who, the clock of the music, the words.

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
