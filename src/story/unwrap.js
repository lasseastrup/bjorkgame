// Opening a present with one's own hands: pull the bow, tear the paper off in long strips, peep under the lid, and there
// it lies. A press, a click and rubbing all count, and whoever only wants to watch does not have to wait for ever.
import { QUIET, strokes } from "./care.js";
import { become } from "../game/items.js";
import { PRESENTS, inBox, nameOf, own, picture } from "../content/presents.js";
import { beat, clamp, ease, lerp, over, smooth, v3, yawTo, TAU, TILE } from "./kit.js";

const GOLD = ["#ffe27a", "#ffffff", "#ffc52e"];

/**
 * The parcel `p` stands where it is to be opened, with its front (+z) towards the lens. The hero kneels behind it and Muffin
 * waits beside it. `words`: which of Muffin's lines are said this time. Afterwards the lid is gone, `p.inside` has the thing in
 * it, and the hands are free. Returns how to find a place seen from the parcel: x to the left of the hero, z towards the lens.
 */
export function* unwrap(g, p, { inside = null, words = [], light = false } = {}) {
  const S = stage(g, p),
    { at, big, s } = S,
    o = p.root.position,
    h = g.hero,
    m = g.muffin,
    a = v3(0, 0, 0),
    b = v3(0, 0, 0),
    hands = (L, R) => h.hand("L", L).hand("R", R),
    sounds = (id, gain = 1, rate = 1) => g.audio.sfx(id, { pos: o, gain, rate }),
    bits = (x, y, z, n, colors, more = {}) => g.fx.burst(p.world(x, y, z), n, { y: 0, tile: TILE.paper, colors, size: 0.075 * Math.sqrt(s), speed: 1.7, up: 1.4, g: 4.5, life: 1.1, spread: 0.1 * s, spin: 6, add: 0, ...more });
  let drop = null;
  try {
    g.button = QUIET; // eager hands press all the time: that is for the present, not for skipping what Muffin says
    const q = at(0, 0, -Math.max(0.39, 0.2 * s + 0.15)),
      f = at(-(0.2 * s + 0.44), 0, -0.02);
    p.loosen();
    g.player.place(q.x, q.z, S.yaw, S.floor);
    m.mode = "scene";
    m.place(f.x, f.z, yawTo(f, at(0, 0, 0.5)), S.floor, g.space.id);
    if (!big) h.gesture("kneel", { hold: true });
    h.lookAt(() => at(0, 0.3 * s + 0.16, 0.7));
    h.feel("happy");
    m.actor.feel("happy");
    m.actor.lookAt?.(() => p.world(0, 0.2, 0, b));

    // The bow. An end of it in each hand
    const all = [[0, big ? 1.12 : 0.92, -0.2 * s - 0.2, 0.3], [0, 0, 0.2 * s, 0.24 * s], [-(0.2 * s + 0.44), 0.7, 0, 0.26]],
      near = [0.5, big ? 1.35 : 1.12, g.cam.portrait ? 2.5 + s * 0.4 : 1.65 + s * 0.35];
    S.cut(near, all);
    g.sched.run(S.push(near, all, 0.9, 7));
    h.stoop = big ? 0 : 0.2;
    hands(() => p.end(0, a), () => p.end(1, b));
    yield beat(g, 0.5);
    if (words.includes(1)) g.sched.run(g.say("gave_1", { mood: "joy" }));
    yield* strokes(g, {
      n: 1, icon: "sloejfe", label: "Træk", nudge: 8, back: false,
      stroke: () => {
        sounds("ribbon_pull");
        g.sched.run(p.untie());
        h.feel("joy");
        m.hop(2.4);
      },
    }); // prettier-ignore
    h.stoop = -0.1;
    yield 0.46;
    hands(() => at(0.36, 0.66, -0.12), () => at(-0.36, 0.66, -0.12));
    g.fx.burst(p.world(0, 0.32, 0), 8, { y: 0, tile: TILE.star, colors: GOLD, size: 0.12, speed: 1.6, life: 0.7, add: 1 });
    yield 0.34;

    // The paper. One long strip for every pull, with one hand and then the other
    const L = () => p.world(0.13, 0.33, -0.1, a),
      R = () => p.world(-0.13, 0.33, -0.1, b);
    h.stoop = 0.12;
    hands(L, R);
    if (words.includes(2)) g.sched.run(g.say("gave_2", { mood: "joy" }));
    yield* strokes(g, {
      n: 4, icon: "papir", label: "Riv", gap: 0.52, nudge: 5, back: false,
      stroke: (i) => {
        const T = 0.5,
          t = p.rip(i, T),
          x = (t.x[0][0] + t.x[0].at(-1)) / 2,
          left = x > 0,
          k = left ? "L" : "R",
          v = left ? a : b;
        sounds(`paper_rip_${i + 1}`, 0.9);
        bits(x, 0.24, 0.2, 7, [p.wrap.paper, p.wrap.paper, "#fffaf0", p.wrap.ink]);
        h.stoop = 0.34;
        g.sched.run(
          (function* () {
            // The hand goes with the paper as far as it can reach, and then up in the air with it
            h.hand(k, () => (t.tip ? p.world(t.tip.x + x, t.tip.y, t.tip.z, v) : left ? L() : R()));
            yield T * 0.62;
            h.stoop = -0.12;
            yield T * 0.38;
            bits(x, 0.36, -0.1, 5, [p.wrap.paper, "#fffaf0"], { up: 2.2 });
            h.hand(k, () => at(left ? 0.42 : -0.42, big ? 1.05 : 0.8, -0.2 * s - 0.2));
            yield 0.2;
            h.hand(k, left ? L : R);
            h.stoop = 0.12;
          })(),
        );
        h.feel("joy");
        h.hopStretch(0.35);
        m.hop(2.2 + i * 0.5);
        if (i % 2) sounds(["muffin_chirp_1", "muffin_chirp_3"][i >> 1], 0.6);
        g.cam.shake(0.05);
      },
    }); // prettier-ignore
    yield 0.8;

    // The lid. First only a little, for it is so exciting
    p.nest(true);
    if (inside) p.inside.add(inside);
    hands(() => p.world(0.2, 0.28 + 0.05 * (p.gap ?? 0), -0.1, a), () => p.world(-0.2, 0.28 + 0.05 * (p.gap ?? 0), -0.1, b));
    h.feel("surprised");
    S.cut([0.3, 0.86 + 0.12 * s, 1.0 + 0.5 * s + (g.cam.portrait ? 0.9 : 0)], [[0, big ? 1.12 : 0.86, -0.2 * s - 0.2, 0.26], [0, 0.02, 0.2 * s, 0.24 * s], [-(0.2 * s + 0.44), 0.66, 0, 0.2]]);
    if (words.includes(3)) g.sched.run(g.say("gave_3", { mood: "surprised" }));
    yield* strokes(g, {
      n: 1, icon: "aeske", label: "Kig", nudge: 5, back: false,
      stroke: () => {
        sounds("box_peek");
        sounds(["mos_giggle_1", "mos_giggle_3"][words.length % 2], 0.45, 1.7);
        g.sched.run(p.peek());
        h.stoop = 0.42;
        m.hop(1.6);
        for (let j = 0; j < 7; j++) {
          const w = p.world((j - 3) * 0.055, 0.25, 0.19);
          g.fx.add({ x: w.x, y: w.y, z: w.z, vy: 0.25 + 0.2 * Math.random(), life: 0.6, size: 0.1 + 0.1 * Math.random(), tile: j % 2 ? TILE.star : TILE.spark, color: GOLD[j % 3], add: 1, twinkle: 0.4 });
          g.fx.add({ x: w.x, y: w.y, z: w.z, life: 0.5, size: 0.34 * s, tile: TILE.soft, color: "#ffd978", alpha: 0.5, add: 1 });
        }
      },
    }); // prettier-ignore
    yield 0.62;
    h.stoop = 0;
    yield* strokes(g, {
      n: 1, icon: "aeske", label: "Åbn", nudge: 5, back: false,
      stroke: () => {
        sounds("box_open");
        drop = fling(g, p);
        hands(() => at(0.4, big ? 1.1 : 0.84, -0.2 * s - 0.12), () => at(-0.4, big ? 1.1 : 0.84, -0.2 * s - 0.12));
        h.feel("joy");
        for (let n = 0; n < 6; n++) g.audio.sfx(`stardust_${1 + n}`, { gain: 0.45, delay: n * 0.07 });
        g.fx.burst(p.world(0, 0.24, 0), light ? 46 : 26, { y: 0, spread: 0.12 * s, speed: light ? 3 : 2.1, up: 1.6, size: 0.15, tile: [TILE.star, TILE.spark, TILE.flake], colors: [...GOLD, p.wrap.paper], life: 1.2, g: 1.4, add: 1 });
      },
    }); // prettier-ignore
    yield 0.66;
    if (words.includes(4)) {
      // The lid had to land somewhere
      const c = [-(0.2 * s + 0.1), 0.62, 1.7 + (g.cam.portrait ? 0.5 : 0)];
      S.cut(c, [[-(0.2 * s + 0.44), 0.02, 0, 0.3], [-(0.2 * s + 0.44), 0.86, 0, 0.3]]);
      h.feel("joy");
      yield* g.say("gave_4", { mood: "surprised" });
    }
    hands(null, null);
    return { ...S, drop };
  } finally {
    g.button = null;
    h.stoop = 0;
    h.hand("L", null).hand("R", null);
    h.lookAt(null);
    m.actor.lookAt?.(null);
  }
}

/** Places and pictures as the parcel sees them. */
export function stage(g, p) {
  const o = p.root.position.clone(),
    yaw = p.root.rotation.y,
    [sin, cos] = [Math.sin(yaw), Math.cos(yaw)],
    at = (x, y, z) => v3(o.x + cos * x + sin * z, o.y + y, o.z - sin * x + cos * z),
    lens = (e, pts) => {
      const q = at(...e),
        f = g.cam.fit([q.x, q.y, q.z], pts.map(([x, y, z, w]) => { const r = at(x, y, z); return [r.x, r.y, r.z, w]; })); // prettier-ignore
      return [q, f.look, f.fov];
    };
  return {
    at,
    yaw,
    s: p.size,
    big: p.size > 1.4,
    floor: g.space.outside ? null : o.y,
    lens,
    cut(e, pts) {
      g.cam.cut(...lens(e, pts));
      g.cam.faces = true;
    },
    /** A slow step nearer. */
    push(e, pts, k, time) {
      const mid = pts.reduce((s, q) => s.map((v, i) => v + q[i] / pts.length), [0, 0, 0]),
        [q, look, fov] = lens(e.map((v, i) => lerp(mid[i], v, k)), pts);
      return g.cam.move(q, look, { time, fov });
    },
  };
}

/** The lid flies through the air and comes down over Muffin's face. Returns a function that takes it away again. */
function fling(g, p) {
  const l = p.lid,
    m = g.muffin,
    j = m.actor.j.head,
    from = v3(0, 0, 0),
    to = v3(0, 0, 0),
    s = p.size;
  g.root.attach(l);
  from.copy(l.position);
  let t = 0;
  const prop = g.prop({
    update: (dt) => {
      const last = t,
        w = m.actor.yaw;
      t = Math.min(1, t + dt / 0.66);
      to.set(0, 0, 0).applyMatrix4(j.matrixWorld);
      to.x += Math.sin(w) * 0.2;
      to.z += Math.cos(w) * 0.2;
      to.y += 0.04 + 0.05 * s;
      l.position.lerpVectors(from, to, ease.inOut(t));
      l.position.y = lerp(from.y, to.y, t) + 0.66 * 4 * t * (1 - t);
      l.rotation.set(1.12 - TAU * (1 - ease.inOut(t)) - 1.12 * (1 - t), w, 0.4 * Math.sin(t * Math.PI), "YXZ");
      l.scale.setScalar(s);
      if (t >= 1 && last < 1) {
        m.actor.hopStretch?.(-1.2);
        m.actor.feel("surprised");
        g.audio.sfx("box_peek", { pos: to, gain: 0.8, rate: 1.25 });
        g.fx.puff(to, { n: 5, size: 0.2 });
      }
    },
  });
  return () => {
    g.props.delete(prop);
    p.root.add(l);
  };
}

/**
 * A present with something of one's own in it, from the bow to the first try. `home`: [x, y, z, yaw], where the parcel stands
 * afterwards. Whatever is skipped has happened all the same.
 */
export function* present(story, p, id, { words = [], home = null, turn = 0 } = {}) {
  const g = story.game,
    q = PRESENTS[id];
  try {
    const S = yield* unwrap(g, p, { inside: inBox(id), words });
    yield* look(story, p, id, S);
    yield* TRY[q.kind](story, p, id, S, turn);
    yield beat(g, 0.8);
  } finally {
    p.lid.removeFromParent();
    own(story, id);
    g.hero.release();
    g.hero.stopGestures();
    g.hero.hand("L", null).hand("R", null);
    g.hero.feel("happy");
    g.muffin.actor.feel("happy");
    p.stand();
    if (home) p.at(...home);
  }
}
/** From above, down among the tissue paper: there it is, and somebody says what it is. */
function* look(story, p, id, { at, s, drop }) {
  const g = story.game,
    h = g.hero,
    e = at(0.03, 1.02 * s + 0.2, 0.5 * s),
    l = at(0, 0.13 * s, 0.03);
  h.stoop = -0.14;
  h.feel("surprised");
  h.lookAt(() => at(0, 0.1, 0.05));
  const up = g.cam.portrait ? 1.35 : 1;
  g.cam.cut(l.clone().lerp(e, up), l, 32);
  g.sched.run(g.cam.move(l.clone().lerp(e, up * 0.84), l, { time: 3, fov: 32 }));
  g.audio.sfx("tissue_1", { gain: 0.8 });
  g.audio.sting("sting_nisse", { duck: 0.35 });
  const { ic, svg } = picture(id);
  g.ui.toast({ ic, svg, text: nameOf(id), sub: PRESENTS[id].from });
  yield beat(g, 1.2);
  yield* strokes(g, { n: 1, icon: "hand", label: "Tag", nudge: 6, back: false, stroke: () => g.audio.sfx("tissue_2", { gain: 0.8 }) });
  h.stoop = 0;
  h.lookAt(null);
  h.release("kneel");
  drop?.();
  p.lid.removeFromParent();
}
/** Up out of the box, round in the air, and to `to` (a function that says where). */
function* rise(g, p, m, to, { size = 1, turns = 1 } = {}) {
  const from = p.world(0, 0.12, 0),
    s0 = m.scale.x * p.size,
    q = v3(0, 0, 0),
    r0 = m.rotation.x,
    y0 = p.root.rotation.y,
    glint = () => g.fx.add({ x: m.position.x + (Math.random() - 0.5) * 0.3, y: m.position.y + (Math.random() - 0.3) * 0.3, z: m.position.z + (Math.random() - 0.5) * 0.3, vy: 0.3, life: 0.8, size: 0.12, tile: TILE.star, color: g.fx.next(), add: 0.6 });
  g.root.add(m);
  yield* over(beat(g, 0.95), (t) => {
    m.position.copy(from);
    m.position.y += 0.86 * ease.out(t);
    m.rotation.set(r0 * (1 - smooth(0.1, 0.8, t)), y0 + t * TAU * 0.5 * turns, 0);
    m.scale.setScalar(lerp(s0, size, t));
    glint();
  });
  const a = m.position.clone();
  yield* over(beat(g, 0.65), (t) => {
    q.copy(to());
    m.position.lerpVectors(a, q, ease.inOut(t));
    m.position.y += Math.sin(t * Math.PI) * 0.3;
    m.rotation.y = y0 + (1 - ease.out(1 - t)) * 0 + TAU * 0.5 * turns * (1 + ease.inOut(t));
    glint();
  });
}
/** She stands beside the box now, and Muffin has found a good place to see it all from. */
function stand(g, S, { x = 0, z = 0.1, turn = 0, muffin = [-0.62, 0.02] } = {}) {
  const q = S.at(x, 0, z),
    f = S.at(...[muffin[0], 0, muffin[1]]);
  g.hero.stopGestures();
  g.player.place(q.x, q.z, S.yaw + turn, S.floor);
  g.hero.fresh = true;
  g.muffin.place(f.x, f.z, yawTo(f, S.at(0.2, 0, 1.4)), S.floor, g.space.id);
  g.muffin.actor.fresh = true;
  return q;
}
const party = (g, n = 40) => {
  g.audio.sfx("ui_star");
  g.fx.confetti(g.hero.pos, n, 1.4, 2.4);
};

const TRY = {
  /** Down on the head it was made for. */
  *hat(story, p, id, S) {
    const g = story.game,
      h = g.hero,
      m = p.inside.children[0];
    const said = g.sched.run(g.say(PRESENTS[id].line, { actor: null, far: true }));
    try {
      p.root.visible = true;
      stand(g, S, { x: 0.1, z: -0.62, muffin: [-0.55, -0.35] });
      const e = [0.75, 0.95, 2.3 + (g.cam.portrait ? 0.9 : 0)],
        all = [[0.1, 1.35, -0.62, 0.34], [0, 0.02, 0.2, 0.3], [-0.55, 0.6, -0.35, 0.25]];
      S.cut(e, all);
      g.sched.run(S.push(e, all, 0.88, 4));
      h.feel("surprised");
      h.lookAt(() => m.position);
      yield* rise(g, p, m, () => v3(h.pos.x, h.pos.y + 1.04, h.pos.z), { turns: 2 });
      m.removeFromParent();
      own(story, id);
      h.lookAt(null);
      h.hopStretch(1);
      h.gesture("cheer");
      h.feel("love");
      g.cam.close(h, { yaw: 0.3, dist: 1.15 });
      party(g);
      g.muffin.cheer();
      yield said;
    } finally {
      m.removeFromParent();
    }
  },

  /** Fists on the hips, and then the wind comes. */
  *cape(story, p, id, S) {
    const g = story.game,
      h = g.hero,
      m = p.inside.children[0];
    try {
      stand(g, S, { x: 0.05, z: -0.6, muffin: [-0.62, -0.45] });
      const e = [0.8, 0.9, 2.2 + (g.cam.portrait ? 0.9 : 0)],
        all = [[0.05, 1.3, -0.6, 0.34], [0, 0.02, 0.2, 0.3], [-0.62, 0.6, -0.45, 0.25]];
      S.cut(e, all);
      h.feel("surprised");
      h.lookAt(() => m.position);
      g.sched.run(rise(g, p, m, () => v3(h.pos.x, h.pos.y + 0.62, h.pos.z), { turns: 2 }));
      yield beat(g, 1.6);
      m.removeFromParent();
      own(story, id);
      g.audio.sfx("cloth_flap", { gain: 1 });
      g.fx.burst(h.pos, 34, { y: 0.6, tile: [TILE.star, TILE.spark], colors: GOLD, size: 0.16, speed: 2.8, life: 0.9, add: 1 });
      // A hero as heroes stand: seen from below, fists on the hips, with the cape in the wind
      h.lookAt(null);
      h.feel("proud");
      p.root.visible = false;
      const tall = g.cam.portrait,
        x = tall ? 0.1 : 0.42,
        turn = -0.95,
        wind = S.at(6.6, 0, -3.4).sub(S.at(0, 0, 0)).setY(1.5),
        by = (k) => () => v3(k, 0.02, 0.12).applyMatrix4(h.j.hips.matrixWorld);
      stand(g, S, { x, z: -0.3, turn, muffin: tall ? [-0.5, -1.1] : [-0.62, -0.25] });
      g.muffin.actor.yaw = S.yaw + 1.15;
      g.muffin.actor.feel("love");
      const c = story.cape;
      c?.settle();
      h.hand("L", by(0.185)).hand("R", by(-0.185));
      const q = [x - 0.35, 0.26, tall ? 1.75 : 1.15],
        me = [[x, 1.2, -0.3, 0.26], [x, 0.03, -0.3, 0.3], [x + 0.5, 0.7, -0.5, 0.14], ...(tall ? [] : [[-0.62, 0.6, -0.25, 0.22]])];
      S.cut(q, me);
      g.sched.run(S.push(q, me, 0.86, 4.5));
      g.audio.sting("sting_power", { duck: 0.4 });
      const blow = g.sched.run(
        (function* () {
          for (let t = 0; ; ) {
            yield (dt) => ((t += dt), true);
            c?.wind.copy(wind).multiplyScalar(smooth(0, 0.5, t) * (1 + 0.3 * Math.sin(t * 3.1)));
            if (c) c.gust = 0.8;
          }
        })(),
      );
      try {
        const said = g.sched.run(g.say(PRESENTS[id].line, { actor: null, far: true }));
        yield beat(g, 3.7);
        blow.cancel();
        c?.wind.set(0, 0, 0);
        h.hand("L", null).hand("R", null);
        h.feel("joy");
        g.muffin.actor.feel("joy");
        if (g.space.outside) {
          // "Run, and it will fly!" The lens runs after her, and then beside her
          const from = S.at(2.35, 0, -0.5),
            a = S.at(2.65, 0, 9.2),
            f = S.at(1.3, 0, 0.6),
            track = (t) => {
              const w = h.yaw + Math.PI + lerp(0.2, 1.25, ease.inOut(clamp(t / 2))),
                d = tall ? 2.3 : 1.85;
              return [[h.pos.x + Math.sin(w) * d, h.pos.y + 0.8, h.pos.z + Math.cos(w) * d], [h.pos.x, h.pos.y + 0.56, h.pos.z], 38];
            };
          g.player.place(from.x, from.z, yawTo(from, a), S.floor);
          c?.settle();
          g.muffin.place(f.x, f.z, yawTo(f, a), S.floor, g.space.id);
          const run = g.player.walkTo(a.x, a.z, { speed: 4.9, near: 0.4 });
          let t = 0;
          g.cam.cut(...track(0));
          yield (dt) => {
            const [e, l] = track((t += dt)),
              shot = g.cam.shot;
            if (shot) shot.pos.set(...e), shot.look.set(...l);
            return run.done || t > 2.6;
          };
          g.player.auto = null;
        }
        yield said;
        g.cam.close(h, { yaw: 0.35, dist: 1.2 });
        h.gesture("cheer");
        h.feel("joy");
        g.muffin.cheer();
        party(g);
        yield beat(g, 1);
      } finally {
        blow.cancel();
        p.root.visible = true;
        if (c) c.wind.set(0, 0, 0), (c.gust = 0);
      }
    } finally {
      m.removeFromParent();
    }
  },

  /** Jump, and they light up. */
  *boots(story, p, id, S) {
    const g = story.game,
      h = g.hero,
      m = p.inside.children[0];
    try {
      const q = stand(g, S, { x: 0.05, z: -0.6, muffin: [-0.66, -0.4] }),
        e = [0.7, 0.8, 2.2 + (g.cam.portrait ? 0.9 : 0)],
        all = [[0.05, 1.2, -0.6, 0.34], [0, 0.02, 0.2, 0.3], [-0.62, 0.6, -0.45, 0.25]];
      S.cut(e, all);
      h.feel("surprised");
      h.lookAt(() => m.position);
      yield* rise(g, p, m, () => v3(h.pos.x, h.pos.y + 0.1, h.pos.z), { turns: 2, size: 0.9 });
      m.removeFromParent();
      own(story, id);
      h.lookAt(null);
      h.feel("joy");
      const said = g.sched.run(g.say(PRESENTS[id].line, { actor: null, far: true })),
        y = h.pos.y,
        low = [0.42, 0.24, 0.72 + (g.cam.portrait ? 0.35 : 0)],
        feet = [[0.05, 0.62, -0.6, 0.2], [0.05, -0.04, -0.6, 0.34]];
      S.cut(low, feet);
      p.root.visible = false; // nothing between the lens and the boots
      for (let n = 0; n < 5; n++) {
        if (n === 3) S.cut(e, all), (p.root.visible = true);
        const high = 0.16 + 0.06 * n;
        g.audio.sfx("jump_1", { gain: 0.35, rate: 1 + n * 0.05 });
        h.hopStretch(0.7);
        yield* over(beat(g, 0.44), (t) => (g.player.pos.set(q.x, y + high * 4 * t * (1 - t), q.z), (g.player.yaw = S.yaw + (n > 2 ? ease.inOut(t) * TAU : 0))));
        g.player.pos.y = y;
        h.land(0.8);
        const c = h.flash(0, 1.25);
        g.audio.sfx("land_soft_1", { gain: 0.6 });
        g.audio.sfx(`stardust_${1 + (n % 8)}`, { gain: 0.5 });
        g.fx.ring(q, c, 0.8 + n * 0.12, 0.03, 0.5);
        g.fx.burst(q, 12, { y: 0.06, tile: [TILE.star, TILE.spark], colors: [c, "#ffffff"], size: 0.13, speed: 2, life: 0.6, add: 1 });
        if (n > 1) g.muffin.hop(3);
      }
      h.gesture("cheer");
      party(g);
      yield said;
    } finally {
      p.root.visible = true;
      m.removeFromParent();
    }
  },

  /** Somebody has been there before. They share the rest. */
  *cake(story, p, id, S) {
    const g = story.game,
      h = g.hero,
      m = p.inside.children[0],
      f = g.muffin.actor;
    try {
      stand(g, S, { x: 0.12, z: -0.55, turn: -0.35, muffin: [-0.42, -0.42] });
      const e = [0.1, 0.72, 1.5 + (g.cam.portrait ? 0.9 : 0)],
        all = [[0.12, 1.06, -0.55, 0.3], [0.12, 0.3, -0.55, 0.3], [-0.42, 0.66, -0.42, 0.28]];
      S.cut(e, all);
      g.sched.run(S.push(e, all, 0.88, 8));
      // Held out so that everybody can see it, then up to one mouth and over to the other
      const show = S.at(-0.17, 0.6, -0.16),
        way = show.clone(),
        mouth = () => v3(-0.03, 0.07, 0.17).applyMatrix4(h.j.head.matrixWorld),
        his = () => v3(0.02, -0.06, 0.24).applyMatrix4(f.j.head.matrixWorld);
      let to = () => show,
        bite = 0;
      h.hand("R", () => way);
      g.root.add(m);
      m.scale.setScalar(0.86);
      const keep = g.prop({
        update: (dt) => {
          bite = Math.max(0, bite - dt * 5);
          way.lerp(to(), 1 - Math.exp(-11 * dt));
          m.position.set(0, 0, 0).applyMatrix4(h.j.handR.matrixWorld);
          m.position.y += 0.085;
          m.rotation.set(-0.08, S.yaw - 0.05, 0.1 + bite * 0.35);
        },
      });
      try {
        h.lookAt(() => m.position);
        h.feel("surprised");
        f.lookAt?.(() => m.position);
        yield beat(g, 1);
        f.lookAt?.(null);
        yield* g.say(PRESENTS[id].line, { mood: "happy" });
        h.feel("joy");
        const eat = (who, next) => {
          g.audio.sfx("muffin_munch", { gain: 0.9, rate: who === h ? 1.15 : 1 });
          g.fx.burst(m.position, 12, { y: 0, tile: TILE.dot, colors: ["#a8642c", "#c98446", "#fffaf0"], size: 0.05, speed: 1.2, g: 6, life: 0.7, spread: 0.03, add: 0 });
          who.feel("joy");
          who.hopStretch?.(0.4);
          bite = 1;
          if (next) become(m, next);
          else m.visible = false;
        };
        // One for the hero, and one for the one who could not wait, and then there is no more
        to = () => mouth().setY(mouth().y - 0.13);
        yield beat(g, 0.5);
        eat(h, "hjerte1");
        yield beat(g, 0.75);
        to = () => his().setY(his().y - 0.12);
        h.lookAt(() => g.muffin.pos);
        f.lookAt?.(() => m.position);
        yield beat(g, 0.55);
        eat(f, null);
        g.muffin.hop(3);
        yield beat(g, 0.3);
      } finally {
        g.props.delete(keep);
        h.hand("R", null);
        f.lookAt?.(null);
      }
      h.lookAt(null);
      h.stopGestures();
      h.feel("love");
      f.feel("love");
      g.fx.hearts(h.pos, 6, 0.9);
      g.fx.hearts(g.muffin.pos, 6, 0.6);
      h.gesture("laugh");
      yield beat(g, 1.4);
    } finally {
      m.removeFromParent();
    }
  },

  /** Two of a kind. */
  *teddy(story, p, id, S) {
    const g = story.game,
      h = g.hero,
      m = p.inside.children[0],
      f = g.muffin.actor;
    try {
      stand(g, S, { x: 0.14, z: -0.55, turn: -0.2, muffin: [-0.44, -0.4] });
      const e = [-0.1, 0.78, 1.6 + (g.cam.portrait ? 0.9 : 0)],
        all = [[0.14, 1.08, -0.55, 0.3], [0.14, 0.24, -0.55, 0.3], [-0.44, 0.7, -0.4, 0.3]];
      S.cut(e, all);
      g.sched.run(S.push(e, all, 0.86, 9));
      g.root.add(m);
      let k = 0;
      const keep = g.prop({
        update: (dt) => {
          k = clamp(k + dt / 0.7);
          const c = h.j.chest.matrixWorld;
          m.position.set(0, -0.17, lerp(0.3, 0.17, ease.inOut(k))).applyMatrix4(c);
          m.rotation.set(0.08, S.yaw - 0.2, 0.08 * Math.sin(g.time * 3));
          m.scale.setScalar(0.95);
        },
      });
      h.hand("L", () => v3(0.092, -0.135, 0.19).applyMatrix4(h.j.chest.matrixWorld)).hand("R", () => v3(-0.092, -0.135, 0.19).applyMatrix4(h.j.chest.matrixWorld));
      try {
        h.feel("love");
        f.lookAt?.(() => m.position);
        f.feel("surprised");
        g.muffin.hop(2);
        yield beat(g, 1);
        yield* g.say(PRESENTS[id].line, { mood: "joy" });
        g.muffin.cheer();
        g.fx.hearts(m.position, 8, 0.2);
        for (let n = 0; n < 3; n++) {
          // The little one hops as well, when somebody helps it
          g.muffin.hop(3);
          g.audio.sfx(["muffin_chirp_2", "muffin_chirp_1", "muffin_chirp_3"][n], { gain: 0.6, rate: 1.35 });
          yield beat(g, 0.5);
        }
        party(g, 24);
        yield beat(g, 0.8);
      } finally {
        g.props.delete(keep);
        f.lookAt?.(null);
      }
    } finally {
      m.removeFromParent();
    }
  },
};
