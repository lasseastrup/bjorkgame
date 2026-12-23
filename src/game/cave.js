// The secret behind the waterfall: a dry ledge, and a stone that somebody painted on a very long time ago.
// The drones never dared to fly through the water, so here the colours are still in their places, even in a drawing.
// And there is room on the stone for more hands.
import { CavePainting } from "../world/cavepaint.js";
import { FALL } from "../world/gorge.js";
import { TILE } from "../render/fx.js";
import { atWord } from "../story/kit.js";
import { clamp, damp, ease } from "../core/math.js";

const X = FALL.x - 0.15,
  Y = FALL.floor,
  Z = FALL.wall + 1.07; // the face of the stone

export class Cave {
  constructor(game) {
    this.game = game;
  }
  load() {
    const g = this.game,
      s = g.stats,
      room = CavePainting.ROOM;
    const art = (this.art = new CavePainting(g.world.scene, g.world.fall.stone));
    for (let i = 0; i < Math.min(s.hands ?? 0, room); i++) art.stamp(i);
    if (s.hands > 0) art.paw();
    art.shown = this.seen ? 1 : 0;
    const front = { x: X, y: Y, z: Z + 1 };
    g.act({ space: "island", pos: front, r: 2.3, prio: 0.1, icon: "eye", label: "Kig", h: 1.7, when: () => this.fresh, run: () => g.scene(this.look()) });
    g.act({ space: "island", pos: front, r: 2.1, icon: "hand", label: "Hånd", h: 1.5, when: () => !this.fresh && !this.busy && (s.hands ?? 0) < room, run: () => this.hand() });
    g.prop({
      update: (dt) => {
        const u = art.mat.uniforms;
        u.uShown.value = art.shown;
        art.glow = damp(art.glow ?? 0, this.busy ? 1 : 0.25, 2, dt);
        u.uGlow.value = art.glow;
      },
    });
  }
  /** 0 = never been here, 1 = has seen it, 2 = has seen it and knows who it is. */
  get seen() {
    return +(this.game.state.done.cave ?? 0);
  }
  /** Something new to say about it? */
  get fresh() {
    return this.seen < (this.game.did("sneeze") ? 2 : 1);
  }
  *look() {
    const g = this.game,
      p = g.player,
      m = g.muffin,
      art = this.art,
      first = !this.seen,
      known = g.did("sneeze"),
      grey = g.world.ground.restoredAt(FALL.x, FALL.pool.z) < 0.5;
    this.busy = true;
    try {
      if (first) art.shown = 0;
      // Along the ledge, with the stone on one side and the water on the other
      g.cam.cut([X - 3.9, Y + 1.05, Z + 0.75], [X - 0.4, Y + 1.0, Z + 0.55], 46);
      const way = p.walkTo(X - 1.15, Z + 1.0);
      let waited = 0;
      yield (dt) => way.done || (waited += dt) > 2.5;
      p.yaw = Math.PI - 0.35;
      // Muffin stands at the other end, where he does not hide anything
      if (m?.on && m.mode === "follow") {
        m.staged = { x: X, z: Z };
        m.place(X + 1.75, Z + 0.7, Math.PI + 0.5);
      }
      g.hero.feel("surprised");
      g.hero.gesture("gasp");
      if (first) {
        const told = g.sched.run(g.say(grey ? "fald_6" : "fald_1"));
        yield* atWord(g, 1);
        // The colours come out of the dark, from one end to the other
        g.audio.sfx("moonstone", { gain: 0.7 });
        g.cam.cut([X - 1.25, Y + 1.32, Z + 1.35], [X - 1.25, Y + 1.24, Z], 52);
        const pan = g.sched.run(g.cam.move([X + 1.2, Y + 1.32, Z + 1.35], [X + 1.2, Y + 1.24, Z], { time: 5.4 }));
        let t = 0;
        yield (dt) => {
          t += dt / 5.2;
          art.shown = clamp(ease.sine(clamp(t)));
          return t >= 1;
        };
        yield pan;
        yield told;
      }
      // All of it
      art.shown = 1;
      g.cam.cut([X + 0.55, Y + 1.5, Z + 2.5], [X, Y + 1.12, Z], 60);
      g.sched.run(g.cam.move([X + 0.1, Y + 1.36, Z + 2.2], [X - 0.1, Y + 1.14, Z], { time: 7, fov: 56 }));
      g.hero.feel(known ? "joy" : "surprised");
      if (known) {
        g.hero.gesture("laugh");
        g.fx.hearts(g.hero.pos, 5, 1.1);
      } else g.hero.gesture("think");
      yield* g.say(known ? "fald_3" : "fald_2");
      if (!(g.stats.hands > 0)) {
        g.sched.run(g.cam.move([X - 0.62, Y + 0.66, Z + 1.1], [X - 0.86, Y + 0.52, Z], { time: 4.5, fov: 42, from: [[X - 0.4, Y + 0.8, Z + 1.5], [X - 0.9, Y + 0.55, Z], 47] }));
        g.hero.feel("happy");
        yield* g.say("fald_4");
      }
    } finally {
      this.busy = false;
      art.shown = 1;
      g.mark("cave", known ? 2 : 1);
    }
  }
  /** One hand in a new colour, on the stone for ever. */
  *hand() {
    const g = this.game,
      p = g.player,
      s = g.stats,
      i = s.hands ?? 0,
      q = this.art.spot(i),
      color = this.art.place(i).color;
    if (i >= CavePainting.ROOM) return;
    this.busy = true;
    const free = p.lock();
    try {
      const way = p.walkTo(q.x + 0.06, q.z + 0.5, { near: 0.12 });
      let waited = 0;
      yield (dt) => way.done || (waited += dt) > 1.5;
      p.yaw = Math.PI;
      yield 0.12;
      g.hero.gesture("give", { speed: 1.3 });
      yield 0.34;
      this.art.stamp(i);
      s.hands = i + 1;
      g.audio.sfx(["paint_splash_1", "paint_splash_2"], { pos: q, gain: 0.8, rate: 1.25 });
      g.audio.sfx(`stardust_${1 + (i % 8)}`, { pos: q, gain: 0.6, delay: 0.12 });
      g.fx.burst(q, 16, { tile: TILE.dot, colors: [color, "#fff3da"], size: 0.05, add: 0.1, up: 0.9, v: 0.9, g: 4 });
      g.fx.burst(q, 5, { tile: TILE.star, colors: [color], size: 0.12, add: 0.4, up: 0.8, v: 0.6 });
      yield 0.35;
      g.hero.feel("joy");
      if (!i && g.muffin?.on) {
        // And somebody without hands
        const d = this.art.paw();
        g.muffin.hop?.(5);
        g.audio.sfx("paint_splash_3", { pos: d, gain: 0.6, rate: 1.7 });
        g.fx.burst(d, 12, { tile: TILE.dot, colors: ["#ff8fb8", "#fff3da"], size: 0.05, add: 0.1, up: 0.8, v: 0.8, g: 4 });
        g.fx.hearts(d, 4, 0.2);
        g.tell("fald_5", { prio: 1 });
      }
      g.keep();
      yield 0.3;
    } finally {
      this.busy = false;
      free();
    }
  }
}
