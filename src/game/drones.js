// Hr. Grå's flying vacuum cleaners. They look for colour with a round lamp, they are easily
// fooled by a bush, and nothing they do can take anything away for good.
import * as THREE from "three";
import { G, GLSL_COMMON } from "../render/globals.js";
import { FX_BLEND, TILE } from "../render/fx.js";
import { Body } from "./body.js";
import { cast } from "../actors/cast.js";
import { toyMaterial } from "./brush.js";
import { clamp, damp, dampAngle, lerp, smooth, wrapAngle, TAU } from "../core/math.js";

const SEG = 28;
const tmp = new THREE.Vector3();
const HUE = { calm: new THREE.Color("#bdf3ff"), ask: new THREE.Color("#ffe066"), alarm: new THREE.Color("#ff6a4d"), suck: new THREE.Color("#d8b8ff") },
  /** Lamps above a dance floor. */
  DISCO = ["#ff3d7f", "#ffb21f", "#4dff6a", "#2fd8ff", "#8f5bff", "#fff04a"].map((c) => new THREE.Color(c));

/** The lamp: a cone of light and the round spot it makes on the ground. */
class Lamp {
  constructor(scene) {
    const n = 1 + SEG * 2 + SEG + 1;
    this.pos = new Float32Array(n * 3);
    const k = new Float32Array(n * 2);
    // 0: centre, 1..SEG inner ring, SEG+1..2SEG outer ring | cone: top points then uses outer ring copies
    const idx = [];
    k.set([0, 0], 0);
    for (let i = 0; i < SEG; i++) {
      k.set([0.72, 0], (1 + i) * 2);
      k.set([1, 0], (1 + SEG + i) * 2);
      const a = 1 + i,
        b = 1 + ((i + 1) % SEG);
      idx.push(0, a, b, a, a + SEG, b, b, a + SEG, b + SEG);
    }
    const base = 1 + SEG * 2;
    for (let i = 0; i < SEG; i++) {
      k.set([1, 1], (base + i) * 2);
      idx.push(n - 1, base + i, base + ((i + 1) % SEG));
    }
    k.set([0, 1], (n - 1) * 2);
    this.n = n;
    const g = (this.geo = new THREE.BufferGeometry());
    g.setAttribute("position", new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute("aK", new THREE.BufferAttribute(k, 2));
    g.setIndex(idx);
    this.u = { ...G, uCol: { value: new THREE.Color() }, uA: { value: 0 }, uClub: { value: 0 } };
    this.mesh = new THREE.Mesh(
      g,
      new THREE.ShaderMaterial({
        uniforms: this.u,
        vertexShader: GLSL_COMMON + `attribute vec2 aK; varying vec2 vK; varying vec3 vW; void main(){ vK = aK; vW = position; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }`,
        fragmentShader:
          GLSL_COMMON +
          `varying vec2 vK; varying vec3 vW; uniform vec3 uCol; uniform float uA, uClub;
          void main(){ float a; vec3 c = uCol;
            if (vK.y > 0.5) { float n = texture2D(uNoise, vW.xz * 0.12 + vec2(uTime * 0.03, vW.y * 0.1)).r; a = pow(1.0 - vK.x, mix(1.2, 1.9, uClub)) * 0.30 + mix(0.05, 0.022, uClub); a *= 0.6 + 0.8 * n; }
            else { float d = vK.x; a = 0.20 + 0.10 * sin(d * 18.0 - uTime * 5.0) * d + 0.75 * smoothstep(0.86, 0.94, d) * smoothstep(1.0, 0.97, d); }
            a *= uA; gl_FragColor = vec4(c * a * 1.25, a * (1.0 - 0.35 * uClub)); }`,
        side: THREE.DoubleSide,
        ...FX_BLEND,
      }),
    );
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 66;
    this.mesh.visible = false;
    scene.add(this.mesh);
  }
  update(top, x, z, r, floorAt, alpha, colour, quick = 0.2) {
    this.mesh.visible = alpha > 0.01;
    if (!this.mesh.visible) return;
    const p = this.pos;
    p.set([x, floorAt(x, z) + 0.06, z], 0);
    for (let i = 0; i < SEG; i++) {
      const a = (i / SEG) * TAU,
        c = Math.cos(a),
        s = Math.sin(a);
      const x1 = x + c * r * 0.72,
        z1 = z + s * r * 0.72,
        x2 = x + c * r,
        z2 = z + s * r,
        y2 = floorAt(x2, z2) + 0.06;
      p.set([x1, floorAt(x1, z1) + 0.06, z1], (1 + i) * 3);
      p.set([x2, y2, z2], (1 + SEG + i) * 3);
      p.set([x2, y2, z2], (1 + SEG * 2 + i) * 3);
    }
    p.set([top.x, top.y, top.z], (this.n - 1) * 3);
    this.geo.attributes.position.needsUpdate = true;
    this.u.uCol.value.lerp(colour, quick);
    this.u.uA.value = alpha;
  }
  remove() {
    this.mesh.removeFromParent();
    this.geo.dispose();
  }
}

export class Drone extends Body {
  constructor(game, actor, { path, region, speed = 1.5, id = 0 }) {
    super(game, actor, { hover: 1.75, speed, solid: false, reach: 80, radius: 0.35, rate: 3.2 });
    this.id = id;
    this.route = path;
    this.i = 0;
    this.region = region;
    this.state = "patrol";
    this.t = 0;
    this.doubt = 0;
    this.calmFor = 0;
    this.lamp = new Lamp(game.root);
    this.lampA = 1;
    this.spot = { x: 0, z: 0, r: 1.55 };
    this.swing = Math.random() * 9;
    this.friend = false;
    this.hoverNow = this.hover;
    this.party = null; // { i, n }: one of so many lamps above the dance floor
    this.homeward = 0;
    this.brain = (b, dt) => this.think(dt);
    this.place(path[0][0], path[0][1], 0, null, "island");
  }
  set(state) {
    if (this.state === state) return;
    this.state = state;
    this.t = 0;
    const a = this.actor;
    a.alarm = state === "chase" || state === "alert" ? 1 : 0;
    a.scan = state === "look" || state === "patrol" ? 1 : 0;
    a.dizzy = state === "confused" ? 1 : 0;
  }
  say(id, prio = 0) {
    const g = this.game;
    if (this.dist(g.player.pos) < 22) g.tell(id, { actor: this.actor, prio, keep: 2.5 });
  }
  beep(id = null) {
    this.game.audio.sfx(id ?? ["drone_beep_1", "drone_beep_2", "drone_beep_3", "drone_beep_4"], { pos: this.pos, gain: 0.7 });
  }
  /** Is the hero in the light? */
  sees() {
    if (this.game.player.unseen || this.game.player.size > 1.5) return false; // see game/powers.js
    const p = this.game.player.pos,
      d = Math.hypot(p.x - this.spot.x, p.z - this.spot.z);
    return d < this.spot.r + 0.15 && Math.abs(p.y - this.pos.y) < 5;
  }
  nearDab(max) {
    let best = null,
      bd = max;
    for (const d of this.game.world.ground.dabs) {
      if (d.busy && d.busy !== this) continue;
      const q = Math.hypot(d[0] - this.home[0], d[1] - this.home[1]) * 0.35 + Math.hypot(d[0] - this.pos.x, d[1] - this.pos.z);
      if (q < bd) {
        bd = q;
        best = d;
      }
    }
    return best;
  }
  get home() {
    return this.route[this.i % this.route.length];
  }
  think(dt) {
    const g = this.game,
      p = g.player,
      a = this.actor;
    this.t += dt;
    this.swing += dt;
    if (this.party) return this.disco(dt);
    if (this.homeward > 0) return this.goHome(dt);
    if (this.nap || this.napping) return this.snooze(dt);
    this.calmFor = Math.max(0, this.calmFor - dt);
    const d = this.dist(p.pos),
      away = g.space.id !== "island" || g.cutscene || p.ride || g.noDrones;
    let lookYaw = null,
      hover = 1.75 + Math.sin(this.swing * 1.7) * 0.1,
      reach = 2.0;
    if (this.friend) {
      this.befriended(dt, d);
      return;
    }
    if (g.decoys && !away && this.state !== "snow" && this.muddled(dt)) return;
    // Somebody as big as a house: that is not in the instructions
    if (p.size > 1.5 && !away && d < 13 && this.state !== "snow" && !this.fright) {
      this.fright = 4;
      this.doubt = 0;
      this.set("patrol");
      this.beep("drone_scan");
      g.fx.emote(a, TILE.bang, { color: "#ff8f5e", y: 0.75 });
      const w = Math.atan2(this.pos.x - p.pos.x, this.pos.z - p.pos.z);
      this.go(this.pos.x + Math.sin(w) * 15, this.pos.z + Math.cos(w) * 15, { speed: 7.5, near: 1, timeout: 3, snap: false });
    }
    this.fright = Math.max(0, (this.fright ?? 0) - dt);
    if (this.state === "snow") {
      hover = 0.02;
      if (this.t > 13) {
        a.snow = 0;
        this.set("patrol");
        g.audio.sfx("snow_poof", { pos: this.pos });
        g.fx.burst(this.pos, 16, { tile: TILE.flake, color: "#ffffff", size: 0.16, add: 0.2 });
        this.calmFor = 6;
      } else if (this.t > 5 && !this.said) {
        this.said = true;
        this.say("dro_10", 1);
      }
      this.stop();
    } else if (this.state === "patrol") {
      const q = this.route[this.i % this.route.length];
      if (!this.target) {
        if (this.t > (this.rest ?? 0)) {
          this.i++;
          const n = this.route[this.i % this.route.length];
          this.go(n[0], n[1], { speed: this.speed, near: 0.6, timeout: 60, snap: false });
          this.t = 0;
          this.rest = 2.2 + Math.random() * 1.8;
          if (d < 16 && Math.random() < 0.4) this.say("dro_1");
        } else lookYaw = Math.atan2(q[0] - this.pos.x, q[1] - this.pos.z) + Math.sin(this.swing * 0.9) * 1.4;
      } else this.t = 0;
      if (!away && this.calmFor <= 0) {
        if (this.sees() && p.drawn <= 0) {
          if (p.bush && p.stillT > 0.15) {
            this.set("look");
            this.stop();
          } else {
            this.doubt += dt * (p.bush ? 0.55 : 1.7);
            if (this.doubt > 0.28 && !this.asked) {
              this.asked = true;
              this.beep("drone_scan");
              g.fx.emote(a, TILE.what, { color: "#ffe066", y: 0.75 });
              if (p.bush) this.say("dro_12", 1);
              else if (Math.random() < 0.6) this.say("dro_2");
            }
            this.stop();
            if (this.doubt >= 1) this.alarm();
          }
        } else {
          this.doubt = Math.max(0, this.doubt - dt * 0.7);
          if (!this.doubt) this.asked = false;
          const dab = d < 60 && this.nearDab(17);
          if (dab) {
            this.dab = dab;
            dab.busy = this;
            this.set("fetch");
            this.beep();
            g.fx.emote(a, TILE.bang, { color: "#ffe066", y: 0.75 });
            this.say("dro_4");
          }
        }
      }
    } else if (this.state === "look") {
      // "A bush. Boring."
      lookYaw = Math.atan2(p.pos.x - this.pos.x, p.pos.z - this.pos.z);
      hover = lerp(1.75, 1.15, smooth(0.3, 1.2, this.t) * (1 - smooth(2.2, 2.9, this.t)));
      if (!p.bush && !p.unseen) {
        this.doubt = 0.6;
        this.set("patrol");
      } else if (p.speed > 0.5) {
        this.doubt += dt * 0.5;
        if (!this.asked) {
          this.asked = true;
          g.fx.emote(a, TILE.what, { color: "#ffe066", y: 0.75 });
          this.say(Math.random() < 0.5 ? "dro_12" : "dro_6", 1);
        }
        if (this.doubt > 1) this.alarm();
        this.t = Math.min(this.t, 1.2);
      } else if (this.t > 0.7 && !this.judged) {
        this.judged = true;
        this.say(this.asked ? "dro_7" : "dro_3", 1);
        this.beep();
      }
      if (this.t > 2.9 && this.state === "look") {
        this.judged = this.asked = false;
        this.doubt = 0;
        this.calmFor = 7;
        this.set("patrol");
        g.hook("fooled", this);
      }
    } else if (this.state === "alert") {
      lookYaw = Math.atan2(p.pos.x - this.pos.x, p.pos.z - this.pos.z);
      hover = 2.3;
      if (this.t > 0.75) this.set("chase");
    } else if (this.state === "chase") {
      lookYaw = Math.atan2(p.pos.x - this.pos.x, p.pos.z - this.pos.z);
      const hidden = p.bush && d > 1.7 && !(this.sees() && p.speed > 0.6);
      const lost = d > 15 || p.swimming || away;
      if (hidden || lost) {
        this.gone = (this.gone ?? 0) + dt;
        if (this.gone > (hidden ? 0.35 : 0.8)) {
          this.gone = 0;
          this.stop();
          this.set("confused");
          g.audio.sfx("drone_confused", { pos: this.pos });
          this.say("dro_11", 1);
        }
      } else {
        this.gone = 0;
        this.go(p.pos.x, p.pos.z, { speed: Math.min(4.5, 3 + this.t * 0.5), near: 0.35, timeout: 9, snap: false });
        reach = Math.min(2.0, Math.max(0.4, d));
        if (d < 1.15 && p.drawn <= 0 && !p.ride && p.grounded) this.suck();
        else if (this.t > 11) this.set("confused");
      }
    } else if (this.state === "confused") {
      lookYaw = this.actor.yaw + 2;
      if (this.t > 2.6) {
        this.set("patrol");
        this.doubt = 0;
        this.asked = false;
        this.calmFor = 5;
        this.target = null;
        this.t = 99;
      }
    } else if (this.state === "happy") {
      hover = 2 + Math.abs(Math.sin(this.t * 5)) * 0.3;
      if (this.t > 2) {
        this.set("patrol");
        this.calmFor = 13;
        this.t = 99;
      }
    } else if (this.state === "fetch") {
      const q = this.dab;
      if (!q || !g.world.ground.dabs.includes(q)) {
        this.endSuck();
        this.set("patrol");
      } else if (Math.hypot(q[0] - this.pos.x, q[1] - this.pos.z) > 0.9) {
        if (!this.target) this.go(q[0], q[1], { speed: this.speed * 1.5, near: 0.7, timeout: 30, snap: false });
        if (!away && this.sees() && p.drawn <= 0 && !p.bush) {
          q.busy = null;
          this.stop();
          this.set("patrol");
          this.doubt = 0.5;
        }
      } else {
        this.stop();
        hover = 1.0;
        reach = 0.1;
        if (!this.sucking) {
          this.sucking = g.audio.sfx("drone_suck_loop", { loop: true, pos: this.pos, gain: 0.7 });
          this.r0 = q[2];
          this.t = 0;
        }
        const k = this.t / 2.6;
        if (Math.random() < dt * 26) this.slurp(q[0], q[1], q[2]);
        if ((this.eraseT = (this.eraseT ?? 0) + dt) > 0.15) {
          this.eraseT = 0;
          g.world.ground.erase(q, this.r0 * (1 - k));
        }
        if (k >= 1) {
          this.endSuck();
          this.say("dro_8");
          this.set("happy");
        }
      }
    }
    if (this.state !== "fetch" && this.sucking) this.endSuck();
    if (lookYaw !== null && !this.target) a.yaw = dampAngle(a.yaw, lookYaw, 3.4, dt);
    else if (lookYaw !== null) a.yaw = dampAngle(a.yaw, lookYaw, 6, dt);
    this.hover = damp(this.hover, hover, 3, dt);
    // The lamp swings slowly from side to side
    const sw = this.state === "patrol" ? Math.sin(this.swing * 1.1) * 0.5 : 0,
      w = a.yaw + sw;
    this.spot.x = damp(this.spot.x, this.pos.x + Math.sin(w) * reach, 9, dt);
    this.spot.z = damp(this.spot.z, this.pos.z + Math.cos(w) * reach, 9, dt);
    if (Math.hypot(this.spot.x - this.pos.x, this.spot.z - this.pos.z) > 6) {
      this.spot.x = this.pos.x;
      this.spot.z = this.pos.z;
    }
  }
  /** Six of the same child, and only one of them is real (see game/powers.js). It takes the nearest, and that was a soap bubble. */
  muddled(dt) {
    const g = this.game,
      a = this.actor,
      near = (r) => g.decoys.list.filter((c) => this.dist(c.pos) < r).sort((x, y) => this.dist(x.pos) - this.dist(y.pos))[0];
    if (this.state === "confused") {
      this.puzzled = (this.puzzled ?? 0) - dt;
      a.yaw += dt * 5;
      if (this.puzzled > 0) return true;
      this.set("patrol");
      this.t = 99;
    }
    const had = this.prey;
    if (!g.decoys.list.includes(had)) this.prey = near(had ? 14 : 9.5);
    const c = this.prey;
    if (!c || this.dist(c.pos) > 17) {
      this.prey = null;
      if (had) this.puzzle(2.2);
      return !!had;
    }
    this.endSuck();
    if (this.state !== "chase") {
      this.set("chase");
      this.doubt = 0;
      this.beep("drone_alert");
      g.fx.emote(a, TILE.what, { color: "#ffe066", y: 0.8 });
    }
    this.go(c.pos.x, c.pos.z, { speed: Math.min(5.2, 3.4 + this.t * 0.6), near: 0.3, timeout: 1, snap: false });
    this.hover = damp(this.hover, 1.55, 3, dt);
    const d = this.dist(c.pos),
      k = Math.min(1.6, d) / Math.max(0.01, d);
    this.spot.x = damp(this.spot.x, this.pos.x + (c.pos.x - this.pos.x) * k, 9, dt);
    this.spot.z = damp(this.spot.z, this.pos.z + (c.pos.z - this.pos.z) * k, 9, dt);
    if (d < 0.95) {
      this.prey = null;
      g.decoys.pop(c);
      this.puzzle(1.5);
      g.stats.fooled = (g.stats.fooled ?? 0) + 1;
    }
    return true;
  }
  /** It says nothing about music in the instructions. So when Bum drums (see story/hunts/bum.js) they hang above the child and shine. */
  disco(dt) {
    const g = this.game,
      p = g.player.pos,
      a = this.actor,
      q = this.party,
      { i, n } = q,
      eye = g.engine.camera.position,
      at = g.dance.at,
      beat = Math.floor(at),
      k = at - beat,
      end = Math.floor(at / 4) % 4 === 3 && at % 4 >= 1.5, // the band stops, and the big drum answers
      // In a bow behind the child, seen from the lens, where one can see them all
      w = Math.atan2(p.x - eye.x, p.z - eye.z) + ((i + 0.5) / n - 0.5) * (g.cam.portrait ? 1.5 : 2.6) + 0.22 * Math.sin(at * 0.39 + i * 2),
      r = 4.1 + 0.5 * Math.sin(at * 0.31 + i * 2.6),
      x = p.x + Math.sin(w) * r,
      z = p.z + Math.cos(w) * r,
      far = Math.hypot(x - this.pos.x, z - this.pos.z),
      up = far > 5 ? 5.4 : 2.75 + 0.45 * (i % 2);
    this.go(x, z, { speed: clamp(far * 2.4, 0.4, 14), near: 0.12, timeout: 1, snap: false });
    // Above the child, not above the ground: on a hillside that is not the same
    this.hover = damp(this.hover, Math.max(1.3, up + p.y - Math.max(g.world.ground.heightAt(this.pos.x, this.pos.z), g.space.water(this.pos.x, this.pos.z))), 3.2, dt);
    if (far < 2.4 && !q.lit) {
      q.lit = true; // tjik, tjik, tjik, tjik
      g.audio.sfx("lantern", { pos: this.pos, gain: 0.6, rate: 1.1 + i * 0.12, vary: 0, limit: 0 });
    }
    // A quarter of a turn on every beat, like a robot, and at the end of the line they all look at the child
    const face = Math.atan2(p.x - this.pos.x, p.z - this.pos.z);
    a.yaw = dampAngle(a.yaw, end || far > 3 ? face : (beat * (i % 2 ? -1 : 1) + i) * (TAU / 4), 15, dt);
    // The spots walk round on the grass, and meet at the child's boots just before the last BUM
    const s = (i / n) * TAU - at * (TAU / 8) * 0.91,
      out = end ? (at % 4 < 3 ? 0 : smooth(0, 0.35, at % 1) * 2.4) : 1.9 + 0.5 * Math.sin(at * 0.7 + i);
    this.spot.x = damp(this.spot.x, p.x + Math.sin(s) * out, 11, dt);
    this.spot.z = damp(this.spot.z, p.z + Math.cos(s) * out, 11, dt);
    this.spot.r = 1.05 + 0.45 * (1 - k) ** 2;
    a.club = DISCO[(i + beat) % DISCO.length];
  }
  /** The dance is over: home, before anybody asks what it is doing here. */
  goHome(dt) {
    const [x, z] = this.home,
      p = this.game.player.pos,
      far = this.dist(p) > 46;
    this.homeward -= dt;
    this.hover = damp(this.hover, 3, 2, dt);
    this.go(x, z, { speed: 9, near: 0.8, timeout: 1, snap: false });
    if (Math.hypot(x - this.pos.x, z - this.pos.z) > 1.6 && !far && this.homeward > 0) return;
    if (far || this.homeward <= 0) this.place(x, z, this.actor.yaw, null, "island");
    this.homeward = 0;
    this.stop();
    this.calmFor = 8;
    this.doubt = 0;
    this.t = 99;
  }
  /** Where did that child go? */
  puzzle(seconds) {
    this.stop();
    this.set("confused");
    this.puzzled = seconds;
    this.game.audio.sfx("drone_confused", { pos: this.pos });
    this.say("dro_11", 1);
  }
  endSuck() {
    this.sucking?.stop();
    this.sucking = null;
    if (this.dab) this.dab.busy = null;
    this.dab = null;
  }
  slurp(x, z, r) {
    const c = this.game.fx.next(),
      a = Math.random() * TAU,
      q = Math.random() * r;
    this.game.fx.add({ x: x + Math.cos(a) * q, y: this.game.world.ground.heightAt(x, z) + 0.1, z: z + Math.sin(a) * q, vy: 0.6, life: 0.75, size: 0.16, tile: TILE.dot, r: c.r, gg: c.g, b: c.b, add: 0.3, home: this.pos, homeY: -0.15, grow: 0.3, out: 0.1 });
  }
  alarm() {
    const g = this.game;
    this.set("alert");
    this.doubt = 0;
    this.asked = false;
    this.gone = 0;
    this.stop();
    g.audio.sfx("drone_alert", { pos: this.pos });
    g.audio.sting("sting_seen", { duck: 0.8, gain: 0.7 });
    g.fx.emote(this.actor, TILE.bang, { color: "#ff6a4d", y: 0.8, size: 0.7 });
    this.say("dro_5", 1);
    g.muffin.startle();
    g.hook("seen", this);
  }
  /** Caught: the colours are sucked off the hero, who becomes a drawing for a while. (See src/story/captive.js for the long way.) */
  suck() {
    const g = this.game,
      p = g.player;
    if (g.capture?.(this)) return; // … or taken all the way to Gråriget
    p.drawn = 6.5;
    p.noControl = 0.7;
    p.vel.set((p.pos.x - this.pos.x) * 3, 3.4, (p.pos.z - this.pos.z) * 3);
    p.grounded = false;
    g.audio.sfx("sketch_wipe", { gain: 0.9 });
    g.cam.shake(0.35);
    g.hero.feel("surprised");
    for (let i = 0; i < 26; i++) this.slurp(p.pos.x, p.pos.z, 0.6);
    this.say("dro_8", 1);
    this.set("happy");
    this.calmFor = 13;
    g.hook("caught", this);
  }
  snowed() {
    const g = this.game;
    this.endSuck();
    this.stop();
    this.set("snow");
    this.said = false;
    this.actor.snow = 1;
    this.actor.alarm = 0;
    g.audio.sfx("snow_poof", { pos: this.pos });
    g.audio.sfx("drone_freeze", { pos: this.pos, delay: 0.1 });
    g.fx.burst(this.pos, 34, { tile: [TILE.flake, TILE.puff], color: "#ffffff", size: 0.24, add: 0.15, speed: 3.5 });
    this.say("dro_9", 1);
    g.hook("snowed", this);
  }
  /** Somebody yawned, and there is nothing about that in the instructions either. */
  snooze(dt) {
    const a = this.actor,
      g = this.game;
    if (!this.napping) {
      this.endSuck();
      this.stop();
      this.set("patrol");
      this.asked = false;
      this.doubt = this.zed = a.alarm = a.scan = a.dizzy = a.snow = 0;
      a.feel("asleep");
      this.beep("drone_confused");
    }
    this.napping = (this.napping ?? 0) + dt;
    if (!this.nap) {
      this.napping = 0;
      this.calmFor = 7;
      a.tilt.set(0, 0, 0);
      a.scan = this.friend ? 0 : 1;
      a.feel(this.friend ? "happy" : "neutral");
      g.fx.emote(a, TILE.what, { color: "#ffe066", y: 0.75 });
      return void this.beep();
    }
    const z = this.napping;
    this.hover = damp(this.hover, 0.42 + 0.07 * Math.sin(z * 2.1), 1.5, dt);
    a.tilt.z = damp(a.tilt.z, 0.2 + 0.08 * Math.sin(z * 1.05), 2, dt);
    a.tilt.x = damp(a.tilt.x, 0.16, 2, dt);
    if (z < this.zed) return;
    this.zed = z + 3;
    g.audio.sfx("drone_scan", { pos: this.pos, gain: 0.35, rate: 0.5, reach: 14 });
    g.fx.emote(a, TILE.zed, { color: "#aeb6ff", y: 0.5 });
  }
  /** When a region has its colours back, its vacuum cleaners get a taste for them. */
  befriend() {
    if (this.friend) return;
    this.endSuck();
    this.friend = true;
    this.set("patrol");
    this.actor.alarm = this.actor.dizzy = this.actor.snow = this.actor.scan = 0;
    this.actor.happy = 1;
    this.actor.tint?.(["#ff9ec7", "#ffd23c", "#8fdc6a", "#7ccdf0", "#c9a6ff"][this.id % 5]);
    // Boioioing: a spring comes loose, a surprised little ding, and it is somebody else
    this.game.audio.sfx("drone_pop", { pos: this.pos, gain: 0.7, delay: 0.2 * (this.id % 5), limit: 0 });
    this.hover = 1.4;
    this.spoke = 0;
  }
  befriended(dt, d) {
    if (!this.target && this.t > (this.rest ?? 2)) {
      const h = this.route[(Math.random() * this.route.length) | 0],
        a = Math.random() * TAU;
      this.go(h[0] + Math.cos(a) * 5, h[1] + Math.sin(a) * 5, { speed: 1.1, near: 0.6, timeout: 20, snap: false });
      this.rest = 3 + Math.random() * 5;
      this.t = 0;
    }
    this.spoke = Math.max(0, this.spoke - dt);
    if (d < 4.5 && !this.spoke) {
      this.spoke = 40;
      this.say(this.invite?.() ? "rig_tur" : Math.random() < 0.5 ? "dro_13" : "dro_14");
      this.beep();
    }
    if (d < 40 && Math.random() < dt * 1.6) {
      const c = this.game.fx.next();
      this.game.fx.add({ x: this.pos.x, y: this.pos.y - 0.2, z: this.pos.z, vx: (Math.random() - 0.5) * 0.6, vy: -0.2, vz: (Math.random() - 0.5) * 0.6, sway: 0.5, life: 2, size: 0.12, tile: Math.random() < 0.5 ? TILE.petal : TILE.heart, r: c.r, gg: c.g, b: c.b, add: 0.2, spin: 2 });
    }
    this.hover = damp(this.hover, 1.4 + Math.sin(this.swing * 2) * 0.14, 3, dt);
  }
  present(dt, cam) {
    super.present(dt, cam);
    const g = this.game,
      d = this.dist(g.player.pos);
    const on = this.party ? this.party.lit : !this.friend && !this.dark && !this.napping && this.state !== "snow" && d < 60 && !g.noDrones && !this.homeward;
    this.lampA = damp(this.lampA, on ? (this.party ? 1.75 - 0.75 * G.uNight.value : 1) : 0, 6, dt);
    this.lamp.u.uClub.value = this.party ? 1 : 0;
    if (this.scripted && this.lampFollow !== false) {
      const w = this.actor.yaw + Math.sin(g.time * 1.1) * 0.35;
      this.spot.x = damp(this.spot.x, this.pos.x + Math.sin(w) * 2.4, 9, dt);
      this.spot.z = damp(this.spot.z, this.pos.z + Math.cos(w) * 2.4, 9, dt);
    }
    const lens = this.actor.j.lens ?? this.actor.j.head ?? this.actor.j.body;
    tmp.setFromMatrixPosition(lens.matrixWorld);
    const sp = g.spaces.island;
    this.lamp.update(tmp, this.spot.x, this.spot.z, this.spot.r, (x, z) => Math.max(sp.ground.heightAt(x, z), sp.water(x, z)), this.lampA, this.party ? this.actor.club ?? HUE.calm : this.state === "chase" || this.state === "alert" ? HUE.alarm : this.state === "fetch" ? HUE.suck : this.doubt > 0.1 || this.state === "look" ? HUE.ask : HUE.calm, this.party ? 0.5 : 0.2);
    if (d < 34 && !this.loop) this.loop = g.audio.sfx("drone_loop", { loop: true, pos: this.pos, gain: 0.35, reach: 9 });
    else if (d > 42 && this.loop) {
      this.loop.stop();
      this.loop = null;
    }
    this.loop?.setRate?.(this.state === "chase" ? 1.35 : 1);
    if (!!this.party !== !!this.hushed) (this.hushed = !!this.party), this.loop?.setGain?.(this.party ? 0.08 : 0.35);
  }
  remove() {
    this.endSuck();
    this.loop?.stop();
    this.lamp.remove();
    super.remove();
  }
}

/** All vacuum cleaners on the island, and the snowballs that turn them into snowmen. */
export class Drones {
  constructor(game) {
    this.game = game;
    this.list = [];
    this.balls = [];
    game.drones = this;
    game.snowTarget = () => this.aim();
    game.throwSnow = () => this.throwAt(this.aim());
  }
  async add(route, region) {
    const a = await cast("snuser", this.game.engine.q, {}, this.game.base);
    const d = new Drone(this.game, a, { path: route, region, id: this.list.length, speed: 1.4 + (this.list.length % 3) * 0.15 });
    this.list.push(d);
    this.born?.(d);
    return d;
  }
  near(p, r) {
    return this.list.filter((d) => !d.friend && d.dist(p) < r);
  }
  /** Lamps for a dance floor: the nearest ones come flying. Whoever is a snowman has got to stay one. */
  dance(n = 4) {
    const g = this.game,
      p = g.player.pos;
    if (g.noDrones || !g.space.outside) return [];
    const come = this.list.filter((d) => !d.scripted && !d.party && d.on !== false && d.state !== "snow" && d.space === "island").sort((a, b) => a.dist(p) - b.dist(p)).slice(0, n);
    come.forEach((d, i) => {
      const w = Math.atan2(d.pos.x - p.x, d.pos.z - p.z);
      d.endSuck();
      d.stop();
      d.set("patrol");
      d.actor.scan = 0;
      if (d.dist(p) > 36) d.place(p.x + Math.sin(w) * 34, p.z + Math.cos(w) * 34, w + Math.PI, null, "island"), (d.hover = 6);
      Object.assign(d, { party: { i, n: come.length }, homeward: 0, doubt: 0, asked: false, prey: null });
      d.actor.feel("joy");
      d.beep();
    });
    return come;
  }
  /** And home again. */
  rest(list) {
    for (const d of list) {
      if (!d.party) continue;
      Object.assign(d, { party: null, homeward: 14 });
      Object.assign(d.spot, { r: 1.55 });
      d.actor.club = null;
      d.actor.scan = d.friend ? 0 : 1;
      d.actor.feel(d.friend ? "happy" : "neutral");
    }
  }
  befriend(region) {
    for (const d of this.list) if (!region || d.region === region) d.befriend();
  }
  aim() {
    const p = this.game.player;
    if (!p.powers.snow || p.bush || p.swimming) return null;
    let best = null,
      bs = 14;
    for (const d of this.list) {
      if (d.friend || d.state === "snow") continue;
      const q = d.dist(p.pos);
      if (q > 13) continue;
      const a = Math.abs(wrapAngle(Math.atan2(d.pos.x - p.pos.x, d.pos.z - p.pos.z) - p.yaw));
      const s = q + a * 2.5;
      if (s < bs) {
        bs = s;
        best = d;
      }
    }
    return best;
  }
  throwAt(d) {
    const g = this.game,
      p = g.player;
    if (!d || this.cool > 0) return;
    this.cool = 0.5;
    p.yaw = Math.atan2(d.pos.x - p.pos.x, d.pos.z - p.pos.z);
    g.hero.gesture("throw", { speed: 1.2 });
    g.audio.sfx("snowball_throw", { pos: p.pos, delay: 0.18 });
    const m = (this.pool ||= []).pop() ?? snowball();
    m.visible = false;
    g.root.add(m);
    this.balls.push({ m, d, t: -0.24, from: null });
  }
  step(dt) {
    this.cool = Math.max(0, (this.cool ?? 0) - dt);
    const g = this.game;
    let danger = 0;
    for (const d of this.list) {
      if (d.friend || d.state === "snow") continue;
      const q = d.dist(g.player.pos);
      if (g.space.id !== "island" || q > 60) continue;
      const v = d.state === "chase" || d.state === "alert" ? 1 : d.state === "look" ? 0.62 : clamp(d.doubt) * 0.8 + 0.3 * smooth(13, 5, q);
      danger = Math.max(danger, v);
    }
    g.danger = g.cutscene ? 0 : danger;
    for (const b of [...this.balls]) {
      b.t += dt;
      if (b.t < 0) continue;
      if (!b.from) {
        b.from = g.hero.puppet.jointWorld("handR", new THREE.Vector3());
        b.m.visible = true;
      }
      const T = 0.22 + b.d.dist(b.from) * 0.045,
        k = Math.min(1, b.t / T);
      b.m.position.lerpVectors(b.from, b.d.pos, k);
      b.m.position.y += Math.sin(Math.PI * k) * (0.5 + T * 1.6);
      b.m.rotation.x += dt * 14;
      if (Math.random() < dt * 50) g.fx.add({ x: b.m.position.x, y: b.m.position.y, z: b.m.position.z, life: 0.5, size: 0.08, tile: TILE.dot, color: "#ffffff", g: 2 });
      if (k >= 1) {
        g.root.remove(b.m);
        this.pool.push(b.m);
        this.balls.splice(this.balls.indexOf(b), 1);
        g.audio.sfx("snowball_hit", { pos: b.d.pos });
        b.d.snowed();
      }
    }
  }
}
function snowball() {
  const g = new THREE.IcosahedronGeometry(0.13, 2),
    n = g.attributes.position.count,
    c = new Float32Array(n * 4).fill(1);
  for (let i = 0; i < n; i++) c[i * 4 + 3] = 0;
  g.setAttribute("aCol", new THREE.BufferAttribute(c, 4));
  const m = new THREE.Mesh(g, toy());
  m.renderOrder = 30;
  m.frustumCulled = false;
  return m;
}
let toyMat = null;
const toy = () => (toyMat ||= toyMaterial());
