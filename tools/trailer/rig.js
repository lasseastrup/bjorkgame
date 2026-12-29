// Runs inside the game. One call of F.next() = one picture of the film.
(() => {
  const { game: g, engine: e, story: st, audio, world } = dev;
  let s = 1;
  const rnd = () => ((s = (s + 0x6d2b79f5) | 0), (((t) => ((t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t), ((t ^ (t >>> 14)) >>> 0) / 4294967296))(Math.imul(s ^ (s >>> 15), 1 | s))));
  Math.random = rnd;
  const F = (window.F = {
    fps: 30, t: 0, frame: 0, speed: 1, clip: null, clips: {}, log: [], loops: new Set(), notes: [], quiet: false, after: [], cams: null,
    seed: (n) => (s = n * 7919 + 17),
    now: () => F.t + Math.min(1, Math.max(0, (g.time - F.g0) / Math.max(1e-6, F.gdt))) / F.fps,
  });
  F.g0 = g.time; F.gdt = 1 / 30;
  // --- sound: nothing is played, everything is written down
  const recent = new Map(), last = {};
  audio.sfx = (id, { pos = null, gain = 1, rate = 1, vary = 0.05, delay = 0, reach = 26, loop = false, wet = 1, bus = null, limit = 0.045 } = {}) => {
    if (Array.isArray(id)) { const key = id[0]; let i; do i = (Math.random() * id.length) | 0; while (id.length > 1 && i === last[key]); last[key] = i; id = id[i]; }
    const h = { id, stopped: false, src: null, gainNow: gain, pos, reach, rate, setGain(v) { h.gainNow = v; }, setRate(v) { h.rate = v; }, stop(fade = 0.15) { if (h.stopped) return; h.stopped = true; if (h.ev) (h.ev.t1 = F.now()), (h.ev.fade = fade), F.loops.delete(h); } };
    const m = audio.man.sfx[id];
    if (!m || F.quiet) return h;
    const t = F.now();
    if (!loop && t - (recent.get(id) ?? -9) < limit) return h;
    recent.set(id, t);
    const a = audio.place(pos, reach), ev = { k: loop ? "loop" : "sfx", id, t: t + delay, g: +(a.g * gain).toFixed(4), pan: +a.pan.toFixed(3), rate: +(rate * (1 + (Math.random() - 0.5) * 2 * vary)).toFixed(4), wet, room: audio.room2 ?? "outside", song: bus === "song" };
    F.log.push(ev);
    if (loop) (h.ev = ev), (ev.auto = []), F.loops.add(h);
    return h;
  };
  audio.songBus ??= "song";
  audio.voice = (id, { gain = 1, pos = null } = {}) => {
    const m = audio.man.voice[id], h = { id, duration: m?.duration ?? 0, words: m?.words ?? null, env: m?.env ?? null, started: true, failed: !m, stopped: false, stop: () => { if (!h.stopped && ev) ev.t1 = F.now(); h.stopped = true; } };
    const ev = m && !F.quiet ? { k: "voice", id, t: F.now(), g: gain, pan: pos ? +(audio.place(pos, 40).pan * 0.7).toFixed(3) : 0, room: audio.room2 ?? "outside" } : null;
    if (ev) F.log.push(ev);
    return h;
  };
  audio.setRoom = (k) => (audio.room2 = k);
  audio.music = (set, gains) => (F.quiet || F.lastMusic === set ? 0 : (F.log.push({ k: "music", id: set, t: F.now() }), (F.lastMusic = set)));
  audio.sting = (id) => (F.log.push({ k: "sting", id, t: F.now() }), { duration: audio.man.music[id]?.duration ?? 0, markers: audio.man.music[id]?.markers ?? {}, stop() {}, t0: null });
  audio.update = (dt, cam) => { const E = cam.matrixWorld.elements, L = audio.listener; L.x = E[12]; L.y = E[13]; L.z = E[14]; L.rx = E[0]; L.rz = E[2]; };
  // --- a part of a line, spoken by somebody: mouth and log
  F.speak = (who, id, { from = 0, to = 1e9, gain = 1, pan = 0, room, mood, gesture } = {}) => {
    const a = typeof who === "string" ? g.cast[who] : who, m = audio.man.voice[id];
    if (!m) throw new Error("no voice " + id);
    to = Math.min(to, m.duration);
    const ev = { k: "voice", id, t: F.now(), from, to, g: gain, pan, room: room ?? audio.room2 ?? "outside" };
    F.log.push(ev);
    if (a && mood) a.feel(mood);
    if (a && gesture) a.gesture(gesture);
    if (a) { const t0 = F.t - (F.t - ev.t); F.mouths.push({ a, t0, from, to, env: m.env }); }
    return to - from;
  };
  F.mouths = [];
  const mouths = () => { F.mouths = F.mouths.filter((m) => { const t = F.t - m.t0 + m.from; if (t >= m.to) return (m.a.puppet.talk = 0), false; m.a.puppet.talk = +(m.env[Math.max(0, Math.floor((t + 0.03) * 20))] ?? 0) / 9; return true; }); };
  // --- the camera of the film: F.look((t) => ({ pos, look, fov, roll })) moves the director's shot of the game itself, picture by picture
  F.look = (fn) => { F.shot = fn; F.shotT = F.t; F.fresh = true; };
  F.free = () => { F.shot = null; };
  const aim = () => {
    const c = F.shot?.(F.t - F.shotT);
    if (!c) return;
    if (F.fresh || !g.cam.shot) { F.fresh = false; g.cam.cut(c.pos, c.look, c.fov ?? 40); if (c.film) g.cam.film(...c.film); if (c.nearest) g.cam.nearest = c.nearest; g.cam.wide = c.wide ?? 0.9; }
    const s = g.cam.shot;
    s.pos.set(...c.pos); s.look.set(...c.look); s.fov = c.fov ?? 40; s.roll = c.roll ?? 0;
    if (c.film) g.cam.film(...c.film);
  };
  // --- frames
  F.step = (draw) => {
    F.g0 = g.time; F.gdt = F.speed / F.fps;
    F.onFrame?.();
    mouths();
    aim();
    e.mute = true;
    g.frame(F.speed / F.fps);
    e.mute = false;
    for (const h of F.loops) { const a = audio.place(h.pos, h.reach); h.ev.auto.push([+F.t.toFixed(3), +(a.g * h.gainNow).toFixed(4), +a.pan.toFixed(3), +h.rate.toFixed(3)]); }
    F.owed = Math.min(0.25, (F.owed ?? 0) + 1 / F.fps); // what moves on the lens (a tongue, a breath) keeps time also when pictures are left out
    if (draw) e.render(F.owed), (F.owed = 0);
    F.t += 1 / F.fps;
  };
  F.start = (gen) => { F.gen = gen; F.pull(); };
  F.pull = () => { const r = F.gen.next(); F.now_ = r.done ? null : r.value; };
  /** The next picture that is to be kept: { name, i, img } or null when the film is over. `skim` = keep only every so many. */
  F.next = (q = 0.95, type = "image/jpeg", every = 1) => {
    const T = performance.now();
    while (F.now_) {
      const o = F.now_;
      if (!o.name || (F.only && !F.only.includes(o.name))) { // not in the film: only warm up the picture right before it begins
        const warm = !o.name ? o.left <= 4 && !o.dark : false; if (o.name) { const C = (F.clips[o.name] ??= { t0: F.t, n: 0 }); C.n++; F.clip = o.name; } F.step(warm); F.clip = null; F.pull();
        if (performance.now() - T > 8000) return { busy: true, t: F.t };
        continue;
      }
      const C = (F.clips[o.name] ??= { t0: F.t, n: 0 }), i = C.n++, R = F.cut?.[o.name], inside = !R || (i >= R[0] && i < R[1]), keep = inside && i % every === 0;
      F.clip = o.name;
      F.step(keep || (inside && every < 5) || (R && i >= R[0] - 4 && i < R[0]));
      if (R && i === R[1] - 1) { (F.cutDone ??= new Set()).add(o.name); if (F.cutDone.size === Object.keys(F.cut).length) F.gen = { next: () => ({ done: true }) }; }
      const out = { name: o.name, i, t: F.t };
      if (keep) out.img = e.canvas.toDataURL(type, q);
      F.clip = null;
      F.pull();
      if (keep) return out;
    }
    return null;
  };
  // words for shot scripts
  F.skip = function* (sec, fn) { const n = Math.round(sec * F.fps); for (let i = 0; i < n; i++) { fn?.(i / F.fps, i / n); yield { left: n - i }; } };
  F.until = function* (cond, max = 60) { const n = max * F.fps; for (let i = 0; i < n && !cond(); i++) yield { left: 99 }; if (!cond()) F.notes.push("until ran out: " + cond); };
  F.roll = function* (name, sec, fn) { const n = Math.round(sec * F.fps); for (let i = 0; i < n; i++) { fn?.(i / F.fps, i / n, i); yield { name }; } };
  F.rollUntil = function* (name, cond, max = 20) { const n = max * F.fps; for (let i = 0; i < n && !cond(); i++) yield { name }; };
  F.ready = async () => { await st.rest; for (let i = 0; i < 200 && !(st.hq?.monsters?.gab); i++) await new Promise((r) => setTimeout(r, 50)); };
  /** A calm summer's day on the finished island. */
  F.calm = (hour = 11) => {
    g.save.write = () => {}; g.keep = () => {}; if (st.after) st.after.evening = () => {};
    st.greeted = 1; F.quiet = true; g.fast = true; dev.sim(8); g.fast = false; g.hush(); g.lineQueue.length = 0;
    g.mood.hour = hour; g.mood.snapLight = true; F.quiet = false; e.post.u.uFade.value = 0; e.post.u.uIris.value.w = 0;
  };
  const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
  F.clamp = clamp; F.mix = (a, b, t) => a + (b - a) * t; F.mix3 = (a, b, t) => a.map((x, i) => x + (b[i] - x) * t);
  F.ease = (t) => ((t = clamp(t)), t * t * (3 - 2 * t)); F.out = (t) => 1 - (1 - clamp(t)) ** 3; F.in = (t) => clamp(t) ** 3;
  F.smooth = (a, b, x) => F.ease((x - a) / (b - a));
  return "ok";
})();
