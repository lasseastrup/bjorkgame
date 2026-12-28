// Everything you hear. Music is made of layers that run in step, effects sit in the world,
// voices are streamed and gently push the rest aside.
//
// Loop files are delivered as [last 0.5 s][loop][first 0.5 s], so looping from 0.25 s inside
// is seamless whatever padding the decoder adds.
import { clamp, damp, smooth } from "./math.js";
import { get } from "./load.js";
import { isApple } from "./device.js";

const RATE = 32000;
const now = () => performance.now() / 1000;

export class Audio {
  constructor(base) {
    this.base = base;
    this.ctx = null;
    this.ready = false;
    this.man = { music: {}, sfx: {}, voice: {} };
    this.buf = new Map(); // url → { promise, buffer, size, used }
    this.volume = { master: 1, music: 0.8, sfx: 1, voice: 1 };
    this.layers = new Map(); // playing music layers
    this.wantMusic = { set: null, gains: {} };
    this.amb = new Map();
    this.loops = new Set();
    this.listener = { x: 0, y: 0, z: 0, rx: 1, rz: 0 };
    this.duck = 1;
    this.duckGoal = 1;
    this.speaking = 0;
    this.muted = false;
    this.cap = isApple() || (navigator.deviceMemory || 8) <= 4 ? 110e6 : 220e6; // Safari never tells, and closes a page that takes too much
    this.recent = new Map();
    this.last = {};
    this.tape = 1; // how fast the music turns: 1 = as always, 0 = the gramophone has run down
    this.tapeWas = 1;
  }
  async init() {
    const list = (k) => get(`${this.base}audio/${k}/manifest.json`, "json").catch(() => ({}));
    const [music, sfx, voice] = await Promise.all([list("music"), list("sfx"), list("voice")]);
    this.man = { music, sfx, voice };
    return this;
  }
  /** Must be called from a tap or a key press. */
  unlock() {
    if (this.ctx) {
      if (this.ctx.state !== "running" && !this.paused) this.ctx.resume(); // also after a phone call
      return;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    // This is a story that is told. It must be heard on an iPad whose bell is switched off, just like a film.
    if (navigator.audioSession) navigator.audioSession.type = "playback";
    let c;
    try {
      c = this.ctx = new AC({ latencyHint: "interactive" });
    } catch {
      return;
    }
    const G = (v, to) => {
      const g = c.createGain();
      g.gain.value = v;
      g.connect(to);
      return g;
    };
    const lim = c.createDynamicsCompressor();
    lim.threshold.value = -9;
    lim.knee.value = 8;
    lim.ratio.value = 9;
    lim.attack.value = 0.004;
    lim.release.value = 0.18;
    lim.connect(c.destination);
    this.master = G(this.volume.master, lim);
    this.duckBus = G(1, this.master);
    this.musicBus = G(this.volume.music, this.duckBus);
    this.ambBus = G(this.volume.sfx, this.duckBus);
    this.sfxBus = G(this.volume.sfx, this.master);
    this.voiceBus = G(this.volume.voice, this.master);
    this.songBus = G(1, this.sfxBus); // birds: heard over the music, and polite when somebody speaks
    // Rooms: one reverb whose size is chosen by the place.
    this.verb = c.createConvolver();
    this.verbOut = G(0, this.master);
    this.verb.connect(this.verbOut);
    this.verbIn = G(1, this.verb);
    this.setRoom("outside");
    this.ready = true;
    c.resume?.();
    this.onReady?.();
  }
  setVolumes(v) {
    Object.assign(this.volume, v);
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this.master.gain.setTargetAtTime(this.muted ? 0 : this.volume.master, t, 0.05);
    this.musicBus.gain.setTargetAtTime(this.volume.music, t, 0.05);
    this.ambBus.gain.setTargetAtTime(this.volume.sfx, t, 0.05);
    this.sfxBus.gain.setTargetAtTime(this.volume.sfx, t, 0.05);
    this.voiceBus.gain.setTargetAtTime(this.volume.voice, t, 0.05);
  }
  mute(on) {
    this.muted = on;
    this.setVolumes({});
  }
  suspend(on) {
    this.paused = on;
    if (!this.ctx) return;
    on ? this.ctx.suspend() : this.ctx.resume();
  }
  setRoom(kind) {
    if (!this.ctx || this.room === kind) return;
    this.room = kind;
    const [len, decay, wet, damping] = { outside: [0.9, 3.2, 0.1, 0.5], forest: [1.4, 3, 0.2, 0.45], shop: [0.5, 4, 0.14, 0.6], house: [0.6, 4, 0.13, 0.6], cellar: [2.8, 2.2, 0.42, 0.35], high: [1.2, 3, 0.05, 0.5], grey: [3.4, 2.4, 0.3, 0.3], dream: [3.8, 1.9, 0.46, 0.4] }[kind] ?? [0.9, 3, 0.1, 0.5];
    const c = this.ctx,
      n = (len * c.sampleRate) | 0,
      b = c.createBuffer(2, n, c.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const d = b.getChannelData(ch);
      let lp = 0;
      for (let i = 0; i < n; i++) {
        const k = i / n;
        lp += ((Math.random() * 2 - 1) * (1 - k) ** decay - lp) * (1 - damping * (0.4 + 0.6 * k));
        d[i] = lp * (i < 200 ? i / 200 : 1);
      }
    }
    this.verb.buffer = b;
    this.verbOut.gain.setTargetAtTime(wet, c.currentTime, 0.2);
  }

  // --- Buffers ---------------------------------------------------------------------------
  load(kind, id) {
    const m = this.man[kind][id];
    if (!m) return Promise.reject(new Error(`no ${kind} ${id}`));
    const url = `${this.base}audio/${kind}/${m.file}`;
    let e = this.buf.get(url);
    if (!e) {
      e = { url, kind, used: now(), size: 0, buffer: null };
      e.promise = get(url)
        .then((a) => {
          const OAC = window.OfflineAudioContext || window.webkitOfflineAudioContext;
          const dec = kind === "music" ? new OAC(2, 1, RATE) : this.ctx || new OAC(1, 1, 44100);
          return dec.decodeAudioData(a);
        })
        .then((b) => {
          e.buffer = b;
          e.size = b.length * b.numberOfChannels * 4;
          this.trim();
          return b;
        })
        .catch((err) => {
          this.buf.delete(url);
          throw err;
        });
      e.promise.catch(() => {});
      this.buf.set(url, e);
    }
    e.used = now();
    return e.promise;
  }
  preload(kind, ids) {
    return Promise.allSettled(ids.map((i) => this.load(kind, i)));
  }
  trim() {
    let sum = 0;
    for (const e of this.buf.values()) sum += e.size;
    if (sum < this.cap) return;
    const busy = new Set([...this.layers.values()].map((l) => l.url));
    for (const e of [...this.buf.values()].sort((a, b) => a.used - b.used)) {
      if (sum < this.cap * 0.8) break;
      if (busy.has(e.url) || !e.buffer || (e.kind === "sfx" && e.size < 1.5e6)) continue;
      sum -= e.size;
      this.buf.delete(e.url);
    }
  }

  // --- Effects ---------------------------------------------------------------------------
  /** Pan and loudness for a point in the world. */
  place(p, reach = 26) {
    if (!p) return { g: 1, pan: 0 };
    const L = this.listener,
      dx = p.x - L.x,
      dy = (p.y ?? L.y) - L.y,
      dz = p.z - L.z,
      d = Math.hypot(dx, dy, dz);
    const side = d > 0.01 ? (dx * L.rx + dz * L.rz) / d : 0;
    const k = clamp(1 - d / (reach * 2.4));
    return { g: (k * k) / (1 + (d / reach) ** 2 * 1.6), pan: clamp(side * smooth(0.5, 7, d) * 0.75, -1, 1) };
  }
  /** For so many seconds there is something worth hearing: the music makes room for it. */
  listen(seconds) {
    this.listenT = Math.max(this.listenT ?? 0, seconds);
  }
  /** Play an effect. A list picks one that was not used last time. */
  sfx(id, { pos = null, gain = 1, rate = 1, vary = 0.05, delay = 0, reach = 26, loop = false, wet = 1, bus = null, limit = 0.045 } = {}) {
    if (Array.isArray(id)) {
      const key = id[0];
      let i;
      do i = (Math.random() * id.length) | 0;
      while (id.length > 1 && i === this.last[key]);
      this.last[key] = i;
      id = id[i];
    }
    const h = { id, stopped: false, src: null, gainNow: gain, pos, setGain() {}, setRate() {}, stop() { this.stopped = true; } };
    const m = this.man.sfx[id];
    if (!m || !this.ready || this.silent) return h;
    const t = now();
    if (!loop && t - (this.recent.get(id) ?? -9) < limit) return h;
    this.recent.set(id, t);
    const start = (b) => {
      if (h.stopped || !this.ctx) return;
      const c = this.ctx,
        s = c.createBufferSource(),
        g = c.createGain(),
        p = c.createStereoPanner?.();
      s.buffer = b;
      s.playbackRate.value = rate * (1 + (Math.random() - 0.5) * 2 * vary);
      const a = this.place(pos, reach);
      g.gain.value = loop ? 0 : a.g * gain;
      s.connect(g);
      if (p) {
        p.pan.value = a.pan;
        g.connect(p);
      }
      const out = p ?? g;
      out.connect(bus ?? this.sfxBus);
      if (wet > 0) out.connect(this.verbIn);
      if (loop) {
        const L = m.loop ?? b.duration;
        s.loop = true;
        s.loopStart = m.loop ? 0.25 : 0;
        s.loopEnd = m.loop ? 0.25 + L : b.duration;
        s.start(c.currentTime + delay, m.loop ? 0.25 + Math.random() * L * 0.9 : 0);
        g.gain.setTargetAtTime(a.g * gain, c.currentTime, 0.12);
        this.loops.add(h);
      } else s.start(c.currentTime + delay);
      Object.assign(h, {
        src: s,
        node: g,
        pan: p,
        reach,
        loop,
        setGain(v) { h.gainNow = v; },
        setRate(v) { s.playbackRate.setTargetAtTime(v, c.currentTime, 0.08); },
        stop: (fade = 0.15) => {
          if (h.stopped) return;
          h.stopped = true;
          this.loops.delete(h);
          g.gain.cancelScheduledValues(c.currentTime);
          g.gain.setTargetAtTime(0, c.currentTime, fade / 3);
          s.stop(c.currentTime + fade + 0.1);
        },
      });
      s.onended = () => {
        this.loops.delete(h);
        out.disconnect();
      };
    };
    const e = this.buf.get(`${this.base}audio/sfx/${m.file}`);
    if (e?.buffer) {
      e.used = t;
      start(e.buffer);
    } else {
      // Too late is worse than silent for short sounds that were not loaded yet.
      this.load("sfx", id).then((b) => (loop || now() - t < 0.35 + (m.duration > 1.5 ? 0.6 : 0)) && start(b)).catch(() => {});
    }
    return h;
  }
  /** Background sound beds: { amb_forest: 0.8, ... } cross-faded. */
  ambience(gains) {
    this.wantAmb = gains;
  }

  // --- Music ------------------------------------------------------------------------------
  /**
   * music("hub") one loop · music("explore", { explore_pencil: 1, explore_color: 0, solo_forest: .5 })
   * layers with the same `group` start together and stay in step. null = silence.
   */
  music(set, gains = null, { fade = 1.6 } = {}) {
    this.wantMusic = { set, gains: gains ?? (set ? { [set]: 1 } : {}), fade };
  }
  /** Where in a piece of music we are: { t: seconds into it, loop: how long it is }. Null when nobody can hear it. */
  clock(id) {
    const L = this.layers.get(id),
      m = this.man?.music[id];
    if (!L?.src || !m?.loop || !this.ready || this.silent || this.ctx.state !== "running") return null;
    return { t: (((this.ctx.currentTime - this.clocks[L.group]) % m.loop) + m.loop) % m.loop, loop: m.loop };
  }
  stepMusic(dt) {
    if (!this.ready || this.silent) return;
    const c = this.ctx,
      W = this.wantMusic;
    for (const id in W.gains) {
      if (this.layers.has(id) || W.gains[id] <= 0.001) continue;
      const m = this.man.music[id];
      if (!m) continue;
      const L = { id, gain: 0, node: null, src: null, group: m.group ?? id, url: `${this.base}audio/music/${m.file}` };
      this.layers.set(id, L);
      this.load("music", id).then((b) => {
        if (!this.layers.has(id)) return;
        const s = c.createBufferSource(),
          g = c.createGain();
        s.buffer = b;
        g.gain.value = 0;
        s.playbackRate.value = this.tapeWas;
        s.connect(g).connect(this.musicBus);
        if (m.loop) {
          // Join the clock of the group so that layers stay locked together.
          const clocks = (this.clocks ||= {});
          const mate = [...this.layers.values()].find((o) => o !== L && o.src && o.group === L.group);
          if (!mate) clocks[L.group] = c.currentTime + 0.06;
          const when = c.currentTime + 0.06,
            at = (((when - clocks[L.group]) % m.loop) + m.loop) % m.loop;
          s.loop = true;
          const lead = 0.25 + (b.duration - m.duration > 0.02 ? 0.02 : 0);
          s.loopStart = lead;
          s.loopEnd = lead + m.loop;
          // The first bar starts 0.5 s into the file.
          let off = 0.5 + at;
          if (off >= s.loopEnd) off -= m.loop;
          s.start(when, off);
        } else s.start();
        L.src = s;
        L.node = g;
        s.onended = () => this.layers.get(id) === L && !m.loop && this.layers.delete(id);
      }).catch(() => this.layers.delete(id));
    }
    // All layers slow down together, and the clocks of their groups wait for them
    const tape = this.tape < 0.015 ? 0 : this.tape;
    if (this.tapeWas !== 1) for (const k in this.clocks ?? {}) this.clocks[k] += dt * (1 - this.tapeWas);
    if (tape !== this.tapeWas) {
      this.tapeWas = tape;
      for (const L of this.layers.values()) L.src?.playbackRate.setTargetAtTime(tape, c.currentTime, 0.02);
      this.ambBus.gain.setTargetAtTime(this.volume.sfx * Math.min(1, tape * 1.6), c.currentTime, 0.05);
    }
    const turning = Math.min(1, tape * 3);
    for (const L of [...this.layers.values()]) {
      const want = W.gains[L.id] ?? 0,
        rate = dt / (W.fade || 1.6);
      L.gain += clamp(want - L.gain, -rate, rate);
      if (L.node) L.node.gain.setTargetAtTime(Math.sin((L.gain * Math.PI) / 2) ** 1.2 * (this.stingDuck ?? 1) * turning, c.currentTime, 0.04);
      if (want <= 0.001 && L.gain <= 0.001) {
        // Keep silent stems of a group running only while the group plays.
        const alive = Object.entries(W.gains).some(([k, v]) => v > 0.001 && (this.man.music[k]?.group ?? k) === L.group);
        if (!alive || !(L.id in W.gains)) {
          L.src?.stop();
          this.layers.delete(L.id);
        }
      }
    }
  }
  /** A one-shot piece on top of (or instead of) the loops. Returns { duration, markers, stop }. */
  sting(id, { gain = 1, duck = 0.25 } = {}) {
    const m = this.man.music[id];
    const h = { duration: m?.duration ?? 0, markers: m?.markers ?? {}, stop() {}, t0: null };
    if (!m || !this.ready || this.silent) return h;
    this.load("music", id).then((b) => {
      const c = this.ctx,
        s = c.createBufferSource(),
        g = c.createGain();
      s.buffer = b;
      g.gain.value = gain;
      s.connect(g).connect(this.musicBus);
      s.start();
      h.t0 = c.currentTime;
      this.stings = (this.stings ?? 0) + 1;
      this.stingGoal = duck;
      h.stop = (fade = 0.6) => {
        g.gain.setTargetAtTime(0, c.currentTime, fade / 3);
        s.stop(c.currentTime + fade);
      };
      s.onended = () => {
        if (--this.stings <= 0) this.stingGoal = 1;
      };
    }).catch(() => {});
    return h;
  }

  // --- Voices ------------------------------------------------------------------------------
  /** Speak a line. Returns { duration, words, env, time() , stop() }. Works without sound too. */
  voice(id, { gain = 1, pos = null } = {}) {
    const m = this.man.voice[id];
    const h = { id, duration: m?.duration ?? 0, words: m?.words ?? null, env: m?.env ?? null, t0: now(), started: !m, failed: !m, stopped: false, stop: () => { h.stopped = true; } };
    if (!m || !this.ready || this.silent) {
      h.started = true;
      h.failed = true;
      return h;
    }
    this.load("voice", id).then((b) => {
      if (h.stopped) return;
      const c = this.ctx,
        s = c.createBufferSource(),
        g = c.createGain(),
        p = c.createStereoPanner?.();
      s.buffer = b;
      g.gain.value = gain;
      s.connect(g);
      if (p) {
        p.pan.value = pos ? this.place(pos, 40).pan * 0.7 : 0;
        g.connect(p);
      }
      const out = p ?? g;
      out.connect(this.voiceBus);
      const send = c.createGain();
      send.gain.value = { cellar: 0.55, grey: 0.44 }[this.room] ?? 0.3;
      out.connect(send).connect(this.verbIn);
      s.start();
      h.started = true;
      h.at = c.currentTime + (c.outputLatency || 0);
      this.speaking++;
      s.onended = () => {
        this.speaking = Math.max(0, this.speaking - 1);
        h.ended = true;
      };
      h.stop = () => {
        h.stopped = true;
        g.gain.setTargetAtTime(0, c.currentTime, 0.03);
        s.stop(c.currentTime + 0.12);
      };
    }).catch(() => {
      h.started = true;
      h.failed = true;
    });
    return h;
  }

  // --- Every frame --------------------------------------------------------------------------
  update(dt, cam) {
    if (!this.ready) return;
    const e = cam.matrixWorld.elements,
      L = this.listener;
    L.x = e[12];
    L.y = e[13];
    L.z = e[14];
    L.rx = e[0];
    L.rz = e[2];
    this.listenT = Math.max(0, (this.listenT ?? 0) - dt);
    const low = this.speaking > 0 ? 0.46 : this.listenT > 0 ? 0.62 : 1;
    this.duck = damp(this.duck, low, this.speaking > 0 ? 9 : 2.2, dt);
    this.songDuck = damp(this.songDuck ?? 1, this.speaking > 0 ? 0.4 : 1, 5, dt);
    this.songBus.gain.setTargetAtTime(this.songDuck, this.ctx.currentTime, 0.03);
    this.duckBus.gain.setTargetAtTime(this.duck, this.ctx.currentTime, 0.03);
    this.stingDuck = damp(this.stingDuck ?? 1, this.stingGoal ?? 1, 3, dt);
    this.stepMusic(dt);
    const W = this.wantAmb ?? {};
    for (const id in W)
      if (W[id] > 0.01 && !this.amb.has(id) && this.man.sfx[id]) this.amb.set(id, { h: this.sfx(id, { loop: true, gain: 0, bus: this.ambBus, wet: 0, vary: 0 }), g: 0 });
    for (const [id, a] of this.amb) {
      a.g = damp(a.g, W[id] ?? 0, 1.1, dt);
      a.h.setGain(a.g);
      if (a.g < 0.004 && !(W[id] > 0.01)) {
        a.h.stop(0.3);
        this.amb.delete(id);
      }
    }
    for (const h of this.loops) {
      if (!h.node) continue;
      const a = this.place(h.pos, h.reach);
      h.node.gain.setTargetAtTime(a.g * h.gainNow, this.ctx.currentTime, 0.06);
      if (h.pan) h.pan.pan.setTargetAtTime(a.pan, this.ctx.currentTime, 0.06);
    }
  }
}
