// The animals in the shop: where they live, and which of them has a wish today. A happy animal sprinkles stardust.
// What happens then is in care.js.
import { wander } from "../game/body.js";
import { pick, TILE, reward } from "./kit.js";
import { Care } from "./care.js";
import { Fluff } from "./fluff.js";

const WHO = ["nulle", "boelle", "frumis", "pip", "pop", "kaptajn"];

export class Pets {
  constructor(home) {
    this.home = home;
    this.g = home.game;
    this.b = {};
    this.needs = {};
    this.busy = false;
    this.care = new Care(this);
    this.fluff = new Fluff(this);
  }
  get shop() {
    return this.home.shop;
  }
  async load() {
    const g = this.g;
    await Promise.all([this.fluff.load(), ...WHO.map(async (n) => (this.b[n] = await g.bring(n, { space: "shop", radius: 0.2, speed: n === "boelle" ? 2.6 : 1.1 })))]);
  }
  setup() {
    for (const n of WHO) this.settle(n);
    if (this.g.did("brush")) this.newNeeds();
    this.g.on("space", (id) => {
      if (id === "shop" && this.g.did("brush") && !this.busy && this.g.time - (this.last ?? -99) > 60) this.newNeeds();
    });
  }
  settle(n) {
    const b = this.b[n],
      s = this.shop.spot(n);
    b.at(s);
    b.space = "shop";
    b.solid = n !== "kaptajn";
    if (n === "kaptajn") {
      b.held = true;
      b.pos.set(s.x, s.y, s.z);
      b.brain = null;
    } else if (n === "frumis") {
      b.actor.lying = 1;
      b.brain = null;
      b.held = s.y > 0.2;
      if (b.held) b.pos.set(s.x, s.y, s.z);
    } else b.brain = wander(s, n === "boelle" ? 1.1 : 0.45, { pause: [2, 7], speed: n === "boelle" ? 1.8 : 0.7, hop: 0.15 });
  }
  /** Two or three animals have a wish each time the child comes home. */
  newNeeds() {
    const g = this.g;
    this.last = g.time;
    const all = ["boelle", "frumis", "pip", "kaptajn", "nulle"].filter((n) => !this.needs[n]);
    const fresh = g.did("cared_all") ? [] : all.filter((n) => !g.state.cared[n]);
    const list = [...fresh, ...all.sort(() => Math.random() - 0.5)].filter((n, i, l) => l.indexOf(n) === i).slice(0, 3);
    for (const n of list) this.wish(n);
  }
  wish(n) {
    const g = this.g,
      b = this.b[n],
      W = {
        nulle: { icon: "carrot", label: "Gulerod", run: () => this.care.feed() },
        boelle: { icon: "ball", label: "Kast", run: () => this.care.play(), say: "pet_1" },
        frumis: { icon: "comb", label: "Børst", run: () => this.care.groom(), say: "pet_2" },
        pip: { icon: "wash", label: "Vask", run: () => this.care.wash(), say: "pet_3" },
        kaptajn: { icon: "cookie", label: "Kiks", run: () => this.care.treat(), say: "pet_4" },
      }[n];
    if (n === "pip") this.b.pip.actor.dirty = this.b.pop.actor.dirty = 1;
    const off = g.act({
      space: "shop", pos: () => b.pos, r: 1.5, icon: W.icon, label: W.label, h: (b.actor.headHeight ?? 0.4) + 0.45, prio: 0.4, when: () => !this.busy && !this.home.story.locked,
      run: function* () {
        this.busy = true;
        const free = g.player.lock();
        try {
          if (W.say && !g.state.cared[n]) g.tell(W.say, { prio: 2 });
          yield* W.run();
          this.end(n);
        } finally {
          free();
          this.busy = false;
        }
        const m = this.home.mormor.actor;
        if (!g.did("told_good") && WHO.filter((k) => g.state.cared[k]).length >= 3) {
          g.mark("told_good");
          m.feel("love");
          g.tell("pet_5", { prio: 1 });
        }
      }.bind(this),
    });
    const wish = { off, icon: W.icon, t: Math.random() * 3 };
    this.needs[n] = wish;
    wish.show = g.prop({
      update: (dt) => {
        wish.t -= dt;
        if (wish.t < 0 && g.space.id === "shop" && !g.cutscene && !this.busy) {
          wish.t = 3.2;
          g.fx.emote(b.actor, TILE.heart, { color: "#ff8fb0", y: (b.actor.headHeight ?? 0.4) + 0.3, size: 0.24, life: 1.5 });
        }
      },
    });
  }
  /** After a kindness: hearts, dust, and the wish is gone. */
  end(n) {
    const g = this.g,
      b = this.b[n],
      w = this.needs[n];
    w?.off();
    if (w) g.props.delete(w.show);
    delete this.needs[n];
    g.state.cared[n] = (g.state.cared[n] ?? 0) + 1;
    g.stats.pets++;
    b.actor.feel("love");
    if (g.state.cared[n] > 1) g.tell(pick(["yes_1", "yes_2", "yes_3"]), { actor: this.home.mormor.actor });
    g.sched.run(reward(g, b.pos, 0.34, 14));
    g.keep();
    this.g.hook("cared", n);
  }
}
