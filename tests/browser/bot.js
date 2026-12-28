// A robot child. It plays the game the way a child does: looks at what the game asks for
// (`game.want`), walks there and presses the big button. Runs inside the page, without pictures.
//
//   const bot = new Bot(dev);  bot.play(60, () => dev.game.did("mos_met"))
//   bot.wander = 6;            it comes to everybody from a side of its own choosing, a few metres away
//   bot.eyes = new Eyes(dev);  it looks at the picture as well (see eyes.js)
//   bot.sight = new Sight(dev); it notices when something could not be drawn (see sight.js)
export class Bot {
  constructor(dev) {
    this.dev = dev;
    this.g = dev.game;
    this.g.sched.strict = true;
    dev.audio.unlock = () => {}; // a robot has no ears, and its clock runs faster than any song
    this.log = [];
    this.path = null;
    this.t = 0;
    this.pressT = 0;
    this.bumpT = 0;
    this.side = 1;
    this.last = "";
    this.stuckFor = 0;
    this.record = true;
    this.wander = 0;
  }
  note(text) {
    if (this.last === text) return;
    this.last = text;
    this.log.push(`${this.g.time.toFixed(1)} ${text}`);
  }
  tap(k, hold = 0.05) {
    const i = this.g.input;
    if (i.down.has(k)) return;
    i.press(k);
    this.holds ||= {};
    this.holds[k] = hold;
  }
  /** World direction to thumb-stick direction. */
  steer(wx, wz, mag = 1) {
    const c = this.g.cam.yaw,
      s = Math.sin(c),
      k = Math.cos(c),
      l = Math.hypot(wx, wz) || 1;
    wx /= l;
    wz /= l;
    this.g.input.bot = { move: { x: (k * wx - s * wz) * mag, y: -(s * wx + k * wz) * mag } };
  }
  still() {
    this.g.input.bot = { move: { x: 0, y: 0 } };
  }
  /** One frame of play. */
  step(dt) {
    const g = this.g,
      p = g.player,
      i = g.input;
    this.t += dt;
    this.pressT -= dt;
    for (const k in this.holds ?? {}) if ((this.holds[k] -= dt) <= 0) (i.release(k), delete this.holds[k]);
    this.still();
    if (g.ui.paper || g.paused) return;
    // Questions with pictures: always the first, when nobody has told us how to choose
    const c = g.ui.e.choices;
    if (!c.hidden && c.children.length && (this.askT = (this.askT ?? 0) + dt) > 0.4) {
      this.askT = 0;
      const q = c.children[this.pick?.(c.children.length) ?? 0];
      this.note(`choose ${q.textContent}`);
      q.click();
      return;
    }
    // And Mormor gets an answer
    const a = g.ui.e.answers;
    if (!a.hidden && a.children.length && !a.classList.contains("done") && (this.sayT = (this.sayT ?? 0) + dt) > 0.7) {
      this.sayT = 0;
      const q = a.children[this.pick?.(a.children.length) ?? 0];
      this.note(`answer ${q.textContent}`);
      q.click();
    }
    this.hurry(dt);
    if (g.cutscene || this.caught()) return;
    if (p.ride) return this.fly(dt);
    const w = g.want;
    if (!w) return;
    if (!p.free && !(w.press === "act" && (w.song || w.tickle))) return;
    if (w.trick) return this.trick(w.trick);
    if (w.press && !w.pos) {
      if (this.pressT <= 0) {
        this.tap(w.press);
        this.pressT = 0.35;
      }
      return;
    }
    if (!w.pos) return;
    let q = typeof w.pos === "function" ? w.pos() : w.pos;
    const space = w.space ?? g.space.id;
    if (space !== g.space.id) return this.travel(space);
    const d = Math.hypot(q.x - p.pos.x, q.z - p.pos.z);
    if (w.redlight) {
      if (d > (w.r ?? 1)) return this.still();
    }
    if (this.wander && this.roundabout(w, q, d, dt)) return;
    if (d < (w.r ?? 1.5) && Math.abs((q.y ?? p.pos.y) - p.pos.y) < 2.6) {
      if (w.press && this.pressT <= 0) {
        if (d > 0.3) this.steer(q.x - p.pos.x, q.z - p.pos.z, 0.2);
        this.tap(w.press);
        this.pressT = 0.5;
      }
      return;
    }
    if (w.hopOn) return this.hopOn(q, d);
    if (w.pier && p.pos.x > w.pier.x - 3) return this.leap(q, d);
    this.go(q, d, dt);
  }
  /** What cannot wait: one's own eyes are closing, a yawn comes rolling, there is one big button and nothing else. */
  hurry(dt) {
    const g = this.g,
      yawn = g.yawns.coming(g.player.pos);
    if (g.lids.k > 0.6) this.tap("act");
    if (yawn && yawn.t < 0.25 && g.player.grounded && !g.player.locked) this.tap("jump");
    this.solo = g.button?.solo && g.button.label ? (this.solo ?? 0) + dt : 0;
    if (this.solo > 0.9) (this.solo = 0), this.tap("act");
  }
  /** Once in every story it lets itself be carried off, or it might never get to see Gråriget. */
  caught() {
    const g = this.g,
      st = this.dev.story,
      d = !g.stats.captured && st.roaming && g.friendCount > 1 && st.captive?.may && g.drones.list.find((d) => !d.friend);
    if (!d) return false;
    d.pos.copy(g.player.pos).add({ x: 2, y: 2, z: 2 });
    return st.captive.take(d);
  }
  /** Children come from every side: first a few steps round whatever the game is pointing at. */
  roundabout(w, q, d, dt) {
    const g = this.g,
      p = g.player.pos,
      n = `${g.said?.length} ${Object.keys(g.state.done).length}`;
    if (g.space.id !== "island" || d > 14 || w.redlight || w.hopOn || w.hop || w.push || w.chase || w.sneak || w.swat) return false;
    if (!this.side0 || this.side0.n !== n) {
      this.side0 = { n, t: 0, at: null };
      for (let i = 0; i < 12 && !this.side0.at; i++) {
        const a = Math.random() * Math.PI * 2,
          r = this.wander * (0.6 + Math.random() * 0.6),
          x = q.x + Math.sin(a) * r,
          z = q.z + Math.cos(a) * r;
        if (g.nav.cost[g.nav.cell(z) * g.nav.N + g.nav.cell(x)] > 0 && g.nav.path(p.x, p.z, x, z, { limit: 6000 })) this.side0.at = { x, z };
      }
    }
    const s = this.side0;
    s.t += dt;
    if (!s.at || s.t > 14) return false;
    const e = Math.hypot(s.at.x - p.x, s.at.z - p.z);
    if (e < 1.2) return (s.at = null), false;
    this.go(s.at, e, dt);
    return true;
  }
  travel(space) {
    const g = this.g,
      h = this.dev.story.home;
const at = h.way(space);
    const p = g.player.pos,
      d = Math.hypot(at.x - p.x, at.z - p.z);
    this.note(`travel ${g.space.id} -> ${space}`);
    if (d < 1.1) {
      if (this.pressT <= 0) {
        this.tap("act");
        this.pressT = 0.6;
      }
    } else this.go(at, d, 1 / 60);
  }
  go(q, d, dt) {
    const g = this.g,
      p = g.player;
    let tx = q.x,
      tz = q.z;
    if (g.space.id === "island" && d > 6) {
      this.replan = (this.replan ?? 0) - dt;
      if (!this.path || this.replan < 0 || Math.hypot(this.path.goal.x - q.x, this.path.goal.z - q.z) > 4) {
        const l = g.nav.path(p.pos.x, p.pos.z, q.x, q.z);
        this.path = { goal: { x: q.x, z: q.z }, list: l ?? [[q.x, q.z]], i: 0 };
        this.replan = 5;
      }
      const L = this.path.list;
      while (this.path.i < L.length - 1 && Math.hypot(L[this.path.i][0] - p.pos.x, L[this.path.i][1] - p.pos.z) < 2.2) this.path.i++;
      [tx, tz] = L[this.path.i];
    } else if (g.space.id !== "island" && d > 0.9) {
      this.replan = (this.replan ?? 0) - dt;
      if (!this.path || this.replan < 0 || Math.hypot(this.path.goal.x - q.x, this.path.goal.z - q.z) > 0.8) {
        this.path = { goal: { x: q.x, z: q.z }, list: this.indoors(p.pos, q), i: 0 };
        this.replan = 1.5;
      }
      const L = this.path.list;
      while (this.path.i < L.length - 1 && Math.hypot(L[this.path.i][0] - p.pos.x, L[this.path.i][1] - p.pos.z) < 0.4) this.path.i++;
      [tx, tz] = L[this.path.i];
    } else this.path = null;
    let wx = tx - p.pos.x,
      wz = tz - p.pos.z;
    // Stuck against something: a hop and a step aside
    const moved = Math.hypot(p.pos.x - (this.ox ?? 0), p.pos.z - (this.oz ?? 0));
    this.stuck = moved < 0.6 * dt ? (this.stuck ?? 0) + dt : Math.max(0, (this.stuck ?? 0) - dt * 3);
    this.ox = p.pos.x;
    this.oz = p.pos.z;
    if (this.stuck > 0.5) {
      this.tap("jump", 0.2);
      this.bumpT = 0.8;
      this.side = -this.side;
      this.stuck = 0;
      this.replan = 0;
      this.stuckFor++;
    }
    if (this.bumpT > 0) {
      this.bumpT -= dt;
      const a = Math.atan2(wx, wz) + this.side * 1.2;
      wx = Math.sin(a);
      wz = Math.cos(a);
    }
    this.steer(wx, wz, d < 1.2 ? 0.55 : 1);
  }
  /** The way round the furniture: breadth first on a fine grid. */
  indoors(a, b) {
    const sp = this.g.space,
      C = 0.3,
      N = 90,
      ox = Math.round(a.x / C) - N / 2,
      oz = Math.round(a.z / C) - N / 2,
      key = (i, j) => j * N + i,
      from = new Int32Array(N * N).fill(-2),
      y = this.g.player.pos.y;
    const free = (i, j) => {
      const q = { x: (i + ox) * C, y, z: (j + oz) * C },
        x = q.x,
        z = q.z;
      sp.solids.push(q, 0.24, 1.05);
      return Math.hypot(q.x - x, q.z - z) < 0.07 && sp.floor(x, z, y + 0.4) < y + 0.5;
    };
    const gi = Math.round(b.x / C) - ox,
      gj = Math.round(b.z / C) - oz,
      queue = [key(N / 2, N / 2)];
    from[queue[0]] = -1;
    let best = queue[0],
      bd = 1e9;
    for (let h = 0; h < queue.length; h++) {
      const k = queue[h],
        i = k % N,
        j = (k / N) | 0,
        d = Math.hypot(i - gi, j - gj);
      if (d < bd) (bd = d), (best = k);
      if (d < 1) break;
      for (const [u, v] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, 1], [1, -1], [-1, -1]]) {
        const x = i + u,
          z = j + v;
        if (x < 0 || z < 0 || x >= N || z >= N || from[key(x, z)] !== -2 || !free(x, z)) continue;
        if (u && v && (!free(i + u, j) || !free(i, j + v))) continue;
        from[key(x, z)] = k;
        queue.push(key(x, z));
      }
    }
    const out = [[b.x, b.z]];
    for (let k = best; k >= 0; k = from[k]) out.unshift([((k % N) + ox) * C, (((k / N) | 0) + oz) * C]);
    return out.length > 2 ? out.slice(1) : out;
  }
  hopOn(q, d) {
    const p = this.g.player;
    // Run up, jump, and land on the cap
    this.steer(q.x - p.pos.x, q.z - p.pos.z, d < 0.5 ? 0.3 : d < 2 ? 0.75 : 1);
    if (p.grounded && d < 2.4 && d > 0.6 && this.pressT <= 0) {
      this.tap("jump", 0.3);
      this.pressT = 0.8;
    }
  }
  leap(q, d) {
    const p = this.g.player;
    this.steer(q.x - p.pos.x, q.z - p.pos.z, d < 0.8 ? 0.4 : 1);
    if (p.grounded && this.pressT <= 0) {
      this.tap("jump", 0.35);
      this.pressT = 0.5;
    }
  }
  trick(id) {
    const g = this.g,
      p = g.player;
    if (id === "super") {
      const a = (this.runA ??= Math.random() * 6.28);
      if (p.speed < 1 && this.t % 2 < 0.02) this.runA += 1.3;
      return this.steer(Math.sin(this.runA), Math.cos(this.runA), 1) ?? a;
    }
    if (id === "prut") {
      if (this.pressT <= 0) {
        this.tap("jump", 0.06);
        this.pressT = p.grounded ? 0.3 : 0.6;
      }
      return;
    }
    if (id === "glide" && this.pressT <= 0) {
      if (p.grounded) this.tap("jump", 1.6);
      this.pressT = 2;
    }
  }
  fly() {
    const g = this.g;
    if (g.button && this.pressT <= 0) {
      this.tap("act");
      this.pressT = 0.4;
    }
  }
  /** Play for a while. `until` ends it early. Returns true if it did. */
  async play(seconds, until = null, { dt = 1 / 30, wall = 50000 } = {}) {
    const g = this.g,
      eng = this.dev.engine;
    eng.mute = true;
    let ok = false,
      n = 0;
    const t0 = performance.now();
    for (let t = 0; t < seconds; t += dt) {
      // Let files arrive
      if (n++ % 40 === 0) await new Promise((r) => setTimeout(r, 0));
      if (performance.now() - t0 > wall) break;
      if (this.dev.story.main && !this.dev.story.loaded) {
        await new Promise((r) => setTimeout(r, 100));
        t -= dt;
        continue;
      }
      this.step(dt);
      g.frame(dt);
      this.eyes?.tick();
      await this.sight?.tick(dt);
      if (this.record) {
        const m = g.said?.length ?? 0;
        if (m !== this.saidN) {
          for (const id of (g.said ?? []).slice(this.saidN ?? 0)) this.log.push(`${g.time.toFixed(1)} "${id}"`);
          this.saidN = m;
        }
        const k = Object.keys(g.state.done).length;
        if (k !== this.doneN) {
          this.doneN = k;
          if (k) this.note(`done: ${Object.keys(g.state.done).at(-1)}`);
        }
      }
      if (until?.()) {
        ok = true;
        break;
      }
    }
    g.input.bot = null;
    eng.mute = false;
    return ok;
  }
}
