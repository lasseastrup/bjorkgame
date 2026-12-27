// Stairs that can be played: every step is a note, from the lowest C to the B under the ceiling, and the floor above is the
// last one. Whoever walks there plays: the child, Muffin an octave higher and very softly, Mormor an octave lower.
const MAJOR = [0, 2, 4, 5, 7, 9, 11],
  /** The bars that were recorded; the others are one of these, played a little faster or slower. */
  BARS = [[1, 62], [2, 69], [3, 76], [4, 83]],
  RAINBOW = ["#ef5a4e", "#f5923e", "#ffd23c", "#7ccf5a", "#4fb7e8", "#6b7ae0", "#c86fd6"];
/** Step 0 is the lowest, 14 the floor above. */
export const noteOf = (k) => 60 + 12 * Math.floor(k / 7) + MAJOR[k % 7];

export class Stairs {
  constructor(g) {
    this.g = g;
    this.on = new Map(); // who stands on which step
  }
  play(k, { pos, oct = 0, gain = 0.6 } = {}) {
    const n = noteOf(k),
      [id, m] = BARS.reduce((a, b) => (Math.abs(b[1] - n) < Math.abs(a[1] - n) ? b : a));
    this.g.audio.sfx(`stair_${id}`, { pos, gain, vary: 0, rate: 2 ** ((n - m) / 12 + oct), limit: 0.02 });
  }
  step() {
    const g = this.g,
      room = g.space.room,
      p = g.player,
      m = g.muffin,
      her = g.story.home?.mormor;
    if (!room?.stepAt) return;
    this.foot(room, p, p.grounded, 0, 0.6);
    if (m.on && m.space === g.space.id && !m.held) this.foot(room, m, m.grounded, 1, 0.16);
    if (her?.on && her.space === g.space.id) this.foot(room, her, her.grounded, -1, 0.3);
  }
  foot(room, b, grounded, oct, gain) {
    const was = this.on.get(b) ?? { k: -1, last: -1, at: 0, room };
    if (was.room !== room) Object.assign(was, { room, k: -1, last: -1 });
    this.on.set(b, was);
    const k = grounded ? room.stepAt(b.pos) : -2; // -2: in the air. Whoever hops on one step plays it again
    if (k === was.k) return;
    was.k = k;
    const g = this.g,
      n = room.meta.stairs.n,
      mine = b === g.player;
    if (k >= 0) {
      Object.assign(was, { last: k % n, at: g.time });
      room.press(k);
      this.play(k % n, { pos: b.pos, oct, gain });
      if (mine) g.fx.notes(b.pos, 0.35, 1, RAINBOW[k % n % 7]);
    } else if (k === -1 && was.last >= n - 2 && g.time - was.at < 0.8) {
      was.last = -1; // up on the floor: the last note
      this.play(n, { pos: b.pos, oct, gain });
      if (mine) g.fx.notes(b.pos, 0.6, 3, "#ffe27a");
    }
  }
}
