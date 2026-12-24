// Small first times: hiding from a vacuum cleaner, trying out a new gift.
import { heard, until, beat, want, flat, v3, TILE } from "./kit.js";
import { wrapAngle } from "../core/math.js";

export class Lessons {
  constructor(story) {
    this.game = story.game;
    this.story = story;
  }
  /** A vacuum cleaner comes up the hill. Time slows down until the child has become a bush. */
  *bush() {
    const g = this.game,
      p = g.player;
    if (g.did("bush_told")) return;
    const d = this.story.scout ?? (this.story.scout = yield* this.story.waitFor(g.drones.add([[p.pos.x + 20, p.pos.z + 16]], "hill")));
    const a = p.yaw + 0.5,
      far = 21;
    d.place(p.pos.x + Math.sin(a) * far, p.pos.z + Math.cos(a) * far, a + Math.PI, null, "island");
    d.on = true;
    d.scripted = true;
    d.brain = null;
    d.actor.scan = 1;
    g.audio.sfx("drone_scan", { pos: d.pos });
    yield* g.scene(
      function* () {
        // Over the shoulder of the child, from a place where neither the porch nor a tree is in the way
        const tall = g.cam.portrait,
          lens = (side, back = 3.2) => {
            if (tall) (side *= 0.5), (back *= 1.35);
            return [p.pos.x - Math.sin(a) * back + Math.cos(a) * side, p.pos.y + 1.5, p.pos.z - Math.cos(a) * back - Math.sin(a) * side];
          },
          head = { x: p.pos.x, y: p.pos.y + 0.8, z: p.pos.z };
        const from = g.cam.best([[lens(1), 0], [lens(-1), 0.1], [lens(1.8, 2.6), 0.2], [lens(-1.8, 2.6), 0.3], [lens(2.4, 1.6), 0.5], [lens(-2.4, 1.6), 0.6]], [head, head, d.pos], [g.hero, d.actor, g.muffin.actor]);
        // Between the two of them, so that both are in the picture; on an upright phone that takes some turning
        const to = (q) => Math.atan2(q.x - from[0], q.z - from[2]),
          far = flat({ x: from[0], z: from[2] }, d.pos),
          mid = to(d.pos) + wrapAngle(to(p.pos) - to(d.pos)) * (tall ? 0.55 : 0.2);
        g.cam.cut(from, [from[0] + Math.sin(mid) * far, d.pos.y - 0.4, from[2] + Math.cos(mid) * far], 40);
        g.cam.faces = true;
        d.go(p.pos.x + Math.sin(a) * 11, p.pos.z + Math.cos(a) * 11, { speed: 3.2, near: 0.5, snap: false });
        g.muffin.startle();
        g.muffin.actor.feel("scared");
        yield* g.say("hill_4", { mood: "scared" });
        yield beat(g, 0.5);
      }.call(this),
      { skip: false },
    );
    g.canBush = true;
    g.danger = 0.5;
    g.ui.hint("bush");
    g.tell("hill_5", { prio: 3 });
    want(g, { press: "bush" });
    d.lampFollow = true;
    d.go(p.pos.x + Math.sin(a) * 6, p.pos.z + Math.cos(a) * 6, { speed: 0.5, near: 0.5, timeout: 60, snap: false });
    yield* until(() => p.bush, g.fast ? 0.1 : 40);
    if (!p.bush) p.setBush(true);
    want(g, null);
    g.ui.hint(null);
    const stay = g.on("bush", (on) => {
      if (!on && !g.did("bush_told")) p.setBush(true); // just this once: stay hidden
    });
    const free = p.lock();
    g.cam.manual = 0;
    try {
      yield beat(g, 0.5);
      d.go(p.pos.x + Math.sin(a) * 1.9, p.pos.z + Math.cos(a) * 1.9, { speed: 3, near: 0.3, snap: false });
      g.cam.cut([p.pos.x + Math.cos(a) * 4.2, p.pos.y + 1.5, p.pos.z - Math.sin(a) * 4.2], [p.pos.x + Math.sin(a) * 1, p.pos.y + 0.9, p.pos.z + Math.cos(a) * 1], 40, 0.8);
      yield* until(() => !d.target, g.fast ? 0.05 : 7);
      d.hover = 1.1;
      d.actor.facePoint(p.pos);
      // Nose to nose with a berry bush
      g.cam.cut([p.pos.x + Math.cos(a) * 2.5 + Math.sin(a) * 0.9, p.pos.y + 0.75, p.pos.z - Math.sin(a) * 2.5 + Math.cos(a) * 0.9].map((v, i) => (i === 1 ? v : i ? v - Math.sin(a) * 0.9 : v + Math.cos(a) * 0.9)), [p.pos.x + Math.sin(a) * 0.95, p.pos.y + 1.45, p.pos.z + Math.cos(a) * 0.95], 48);
      g.cam.film(3.5, 0.6);
      yield* g.say("dro_2", { actor: d.actor });
      g.audio.sfx("drone_scan", { pos: d.pos });
      yield beat(g, 1.1);
      d.actor.gesture?.("nod");
      yield* g.say("dro_3", { actor: d.actor });
      d.hover = 1.75;
      d.go(p.pos.x + Math.cos(a) * 26, p.pos.z - Math.sin(a) * 26, { speed: 4, near: 1, snap: false });
      yield beat(g, 1.8);
      g.muffin.actor.feel("joy");
      g.cam.cut([p.pos.x + Math.sin(a) * 2.9 - Math.cos(a) * 0.9, p.pos.y + 0.7, p.pos.z + Math.cos(a) * 2.9 + Math.sin(a) * 0.9], [p.pos.x, p.pos.y + 0.6, p.pos.z], 40);
      g.cam.film(3, 0.8);
      yield* g.say("hill_6");
      yield* g.say("hill_7");
      g.mark("bush_told");
    } finally {
      stay();
      free();
      g.cam.release(1);
      g.danger = 0;
      d.lampFollow = false;
      d.scripted = false;
      d.brain = (b, dt) => d.think(dt);
      d.route = this.story.routes?.hill?.[0] ?? [[d.pos.x, d.pos.z]];
      d.i = 0;
      d.set("patrol");
      d.calmFor = 12;
      g.keep();
    }
    p.setBush(false);
  }
  /** A new gift. The child may try it at once, or later and somewhere else: the story does not wait. */
  learn(id) {
    this.game.sched.run(this.power(id));
  }
  /** Mormor explains it, the right button waves, and the first time is worth a cheer. */
  *power(id) {
    const g = this.game,
      p = g.player;
    const L = { prut: ["pow_prut", "jump"], glide: ["pow_glide", "jump"], super: ["pow_super", "move"], snow: ["pow_snow", "act"], mush: ["pow_mush", null] }[id];
    g.audio.sting("sting_power", { duck: 0.4 });
    g.fx.burst(p.pos, 34, { y: 0.6, tile: [TILE.star, TILE.spark], size: 0.24, speed: 4 });
    g.fx.ring(p.pos, "#ffe27a", 2, 0.4, 0.9);
    if (id !== "mush") {
      p.powers[id] = true;
      g.mark(`power_${id}`);
    }
    g.goalLine = L[0];
    g.tell(L[0], { prio: 2 });
    if (!L[1]) return;
    yield beat(g, 0.4);
    const before = g.want,
      mine = { trick: id };
    g.ui.hint(L[1]);
    let did = false;
    try {
      if (id === "snow") yield beat(g, 4); // there may be nobody about to throw at
      else {
        want(g, mine);
        did = yield* heard(g, id, null, g.fast ? 4 : 16);
      }
    } finally {
      if (g.want === mine) want(g, before);
      g.ui.hint(null);
    }
    if (!did) return;
    yield beat(g, 0.5);
    g.audio.sfx("ui_star");
    g.fx.burst(p.pos, 16, { y: 0.7, tile: [TILE.star, TILE.spark], size: 0.2, speed: 3 });
    g.muffin.actor.gesture?.(id === "prut" ? "laugh" : "cheer");
  }
}
export { flat, v3 };
