// Twenty-four nisser have hidden all over the island. One for every day of an advent calendar.
import { makeHat, HATS, HAT_LIST } from "../content/hats.js";
import { hatIcon } from "../content/hats.js";
import { beat, flat, yawTo, TILE, pick, meet } from "./kit.js";
import { freeSpot } from "./quest.js";
import { PLACES as P } from "../world/map.js";
import { FALL } from "../world/gorge.js";

// [x, z, how it hides, height above the ground]. Behind things, on things, inside things.
export const NISSE_AT = [
  [6.6, -9.5], [-9, 6], [22, -22], [-26, 14], [37, 9], // the hill
  [P.swing.x + 4, P.swing.z - 5], [-146, 18], [-128, 44], [P.cliff.x + 4, P.cliff.z + 5], // the forest
  [P.lake.x - 34, P.lake.z + 6], // the lake
  [P.windmill.x - 7, P.windmill.z + 6], [P.farm.x - 9, P.farm.z + 4], [118, 146], [82, 88], // the meadow
  [P.toes.x + 9, P.toes.z + 6], [P.lighthouse.x + 6, P.lighthouse.z - 6], [168, -22], [P.bubbleIsle.x + 2.4, P.bubbleIsle.z + 2.6], // the beach
  [P.bogHut.x - 5, P.bogHut.z - 4], [140, -112], [108, -72], // the bog
  [FALL.x + 3.5, FALL.wall + 1.75], [-128, -124], [P.peak.x + 1.5, P.peak.z + 3], // the mountain
];

export class Nisser {
  constructor(story) {
    this.story = story;
    this.game = story.game;
    this.list = [];
  }
  get found() {
    return this.game.state.nisser.length;
  }
  async load() {
    const g = this.game;
    this.list = await Promise.all(
      NISSE_AT.map(async (at, i) => {
        if (g.state.nisser.includes(i)) return null;
        const b = await g.bring(`nisse${i}`, { model: "nisse", actor: { groups: [i % 3 === 1 ? "braids" : "beard"], tint: i }, space: "none", radius: 0.18, speed: 2.4, solid: false, reach: 46 });
        b.n = i;
        return b;
      }),
    );
  }
  wake() {
    const g = this.game;
    this.list.forEach((b, i) => {
      if (!b) return;
      const [x, z] = NISSE_AT[i],
        q = freeSpot(g, x, z, 0.3, { max: 4, slope: 0.9 });
      b.place(q.x, q.z, Math.random() * 6.28, null, "island");
      b.home = q;
      b.t = Math.random() * 4;
      b.actor.hide = 1;
      b.brain = (s, dt) => this.peep(s, dt);
      b.off = g.act({ space: "island", pos: b.pos, r: 1.8, icon: "hat", label: "Fundet!", h: 0.9, prio: 0.4, run: () => this.find(b) });
      b.swat = { pos: b.pos, r: 0.7, space: "island", hit: () => g.sched.run(this.find(b)) };
      g.swats.add(b.swat);
    });
  }
  /** Only the hat sticks up. Now and then they giggle, and peep when you are not looking. */
  peep(b, dt) {
    const g = this.game,
      d = flat(b.pos, g.player.pos);
    if (b.caught) return;
    b.t -= dt;
    b.actor.facePoint(g.player.pos);
    b.actor.hide = d < 9 && Math.sin(g.time * 1.3 + b.n) > 0.55 ? 0.45 : 1;
    if (b.t < 0 && d < 17) {
      b.t = 4.5 + Math.random() * 4;
      g.audio.sfx(["mos_giggle_1", "mos_giggle_2"], { pos: b.pos, rate: 1.75, gain: 0.55 });
      b.actor.giggle?.();
      g.fx.notes(b.pos, 0.7, 1, "#ff8f8f");
    }
  }
  *find(b) {
    const g = this.game;
    if (b.caught) return;
    b.caught = true;
    b.off();
    g.swats.delete(b.swat);
    g.state.nisser.push(b.n);
    g.keep();
    const n = this.found,
      a = b.actor;
    b.brain = null;
    a.hide = 0;
    const free = g.player.lock();
    try {
      meet(g, a);
      b.hop(6);
      a.feel("joy");
      a.gesture("cheer");
      g.hero.gesture("cheer");
      g.audio.sting("sting_nisse", { duck: 0.5 });
      g.fx.confetti(b.pos, 40, 1, 2.6);
      g.fx.ring(b.pos, "#ff8f8f", 1.4, 0.1, 0.7);
      g.ui.toast({ ic: "hat", text: `${n} af 24 nisser` });
      yield beat(g, 0.3);
      yield* g.say(`nis_${1 + (n % 5)}`, { mood: "joy" });
    } finally {
      free();
    }
    const h = HAT_LIST.find((k) => HATS[k].at === n);
    if (h) {
      g.state.hats.push(h);
      g.keep();
      yield beat(g, 0.3);
      yield* this.present(b, h);
    }
    if (n === 24) {
      g.fx.confetti(g.player.pos, 120, 3, 5);
      yield* g.say("nis_all");
      this.story.after?.allNisser?.();
    }
    // Home to the others, with a skip and a hop
    const w = yawTo(g.player.pos, b.pos);
    b.go(b.pos.x + Math.sin(w) * 9, b.pos.z + Math.cos(w) * 9, { speed: 4, timeout: 3, snap: false });
    yield beat(g, 1.4);
    g.fx.burst(b.pos, 22, { y: 0.4, tile: [TILE.star, TILE.flake], colors: ["#ff8f8f", "#ffffff", "#ffe27a"], size: 0.18 });
    g.audio.sfx("ui_star", { pos: b.pos, gain: 0.5 });
    b.remove();
    this.list[b.n] = null;
  }
  *present(b, h) {
    const g = this.game,
      p = g.player,
      hat = makeHat(h);
    g.root.add(hat);
    g.audio.sfx("ui_star");
    let t = 0;
    const a = b.pos.clone();
    yield (dt) => {
      t = Math.min(1, t + dt / beat(g, 1.1));
      const k = t * t * (3 - 2 * t);
      hat.position.set(a.x + (p.pos.x - a.x) * k, a.y + 0.7 + Math.sin(t * 3.14) * 1 + 0.6 * k, a.z + (p.pos.z - a.z) * k);
      hat.rotation.y += dt * 7;
      if (Math.random() < dt * 40) g.fx.add({ x: hat.position.x, y: hat.position.y, z: hat.position.z, vy: 0.2, life: 0.8, size: 0.14, tile: TILE.star, color: "#ffe27a", add: 1, spin: 4 });
      return t >= 1;
    };
    hat.removeFromParent();
    g.state.look.hat = h;
    this.story.wearHat(h);
    g.hero.hopStretch(1);
    g.ui.toast({ img: null, ic: "hat", text: HATS[h].name, sub: "Ny hat!" });
    g.keep();
    yield* g.say("nis_hat");
  }
}
export { hatIcon, pick };
