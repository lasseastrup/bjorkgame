// A camera with manners: it follows, looks where you are going, keeps out of the ground, and
// hands over to the director for cutscenes.
import * as THREE from "three";
import { clamp, damp, dampAngle, lerp, smooth, wrapAngle, noise2, ease } from "../core/math.js";

const V = THREE.Vector3;
const tmp = new V(),
  tmp2 = new V(),
  m4 = new THREE.Matrix4(),
  UP = new V(0, 1, 0);

const AIR = 0.74; // with less room than this (of the full arm) the camera looks for another place
const UPRIGHT = 1.32; // a phone held upright sees less to the sides, so the lens is opened by this much

export class CameraRig {
  constructor(game, camera) {
    this.game = game;
    this.cam = camera;
    this.yaw = 0; // the camera stands at +yaw behind the hero
    this.pitch = 0.3;
    this.dist = 6.2;
    this.target = new V();
    this.manual = 0;
    this.trauma = 0;
    this.fov = 48;
    this.fovKick = 0;
    this.t = 0;
    this.pos = new V();
    this.quat = new THREE.Quaternion();
    this.shot = null; // director's picture { pos, look, fov, roll }
    this.nearest = 0.12;
    this.mix = 0; // 0 follow, 1 shot
    this.mixRate = 0;
    this.lookYaw = 0;
    this.distNow = 6;
    this.lookBias = null; // a point of interest pulls the view a little
    this.dof = 0;
    this.dofNow = 0;
    this.dofAt = 6;
    this.height = 0.95;
    this.preset = null; // rooms: { yaw, pitch, dist, fov, height, stage: seen from the front only, round: worth seeing all the way round }
    this.turn = null; // the way to what comes next (see toward)
    this.peek = null; // a glance to the side (see glance)
    this.aimed = -9;
    this.handheld = 1;
    this.dip = this.dipNow = 0; // how far the picture moves up (in heights of it), because something is written below
  }
  get portrait() {
    return this.cam.aspect < 0.85;
  }
  snap() {
    const p = this.game.player.pos;
    this.target.set(p.x, p.y + this.height, p.z);
    if (this.game.space.outside && !this.game.player.ride) this.yaw = this.roomy(this.yaw);
    this.follow(0);
    this.mix = this.shot ? 1 : 0;
    this.write(0);
  }
  /** Look over the hero's shoulder in the direction of travel. */
  behind(yaw = this.game.player.yaw, pitch = 0.3) {
    this.pitch = pitch;
    this.yaw = this.roomy(wrapAngle(yaw + Math.PI));
    this.manual = 0;
    this.turn = null;
    this.aimed = this.game.time; // somebody has chosen this view on purpose
  }
  /** What comes next belongs in the picture: after a scene the view turns towards it. Whoever turns it themselves decides. */
  toward(q) {
    const p = this.game.player,
      dx = q.x - p.pos.x,
      dz = q.z - p.pos.z,
      d = Math.hypot(dx, dz);
    if (p.ride || this.photo || this.preset?.at || this.manual > 0 || d < 1.4) return;
    if (this.preset?.stage) return this.glance(dx);
    let yaw = wrapAngle(Math.atan2(dx, dz) + Math.PI);
    // Close by it would hide behind the child: a little to the side, whichever is the shorter way round
    if (d < 6) yaw = wrapAngle(yaw + Math.sign(wrapAngle(this.yaw - yaw) || 1) * Math.min(0.42, Math.abs(wrapAngle(this.yaw - yaw))));
    if (!this.preset) yaw = this.roomy(yaw);
    if (this.shot && this.mix > 0.6) this.yaw = yaw; // nobody sees it turn
    this.turn = { yaw, t: 1.6 };
  }
  /** The shop is a stage and is seen from the front: the picture slides sideways until it is there, waits a moment and comes back. */
  glance(dx) {
    const p = this.preset,
      wide = p.dist * Math.cos(p.pitch) * Math.tan((p.fov * Math.PI) / 360) * (this.portrait ? UPRIGHT : 1) * this.cam.aspect,
      x = Math.max(0, Math.abs(dx) - wide * 0.25) * Math.sign(dx);
    if (Math.abs(x) > 0.3 && !this.peek) this.peek = { x, t: 0 };
  }
  shake(amount) {
    this.trauma = Math.min(1, this.trauma + amount);
  }
  // --- Director's tools -----------------------------------------------------------------
  /** Cut to (or, with seconds, glide into) a picture. */
  cut(pos, look, fov = 40, seconds = 0) {
    this.turn = this.peek = null;
    this.track = null; // whose face the picture follows when it moves up or down
    this.lift = 0;
    this.wide = 0.9; // how much room the picture needs around its middle: leaves give way
    this.faces = false; // it looks at somebody: walls in between give way as well
    this.nearest = 0.12; // how near something may be and still be in the picture
    this.dof = 0;
    this.drift = 0;
    const s = { pos: new V(...arr(pos)), look: new V(...arr(look)), fov, roll: 0 };
    if (seconds > 0 && !this.open(this.cam.position, s.pos)) seconds = 0;
    if (this.shot && seconds > 0) {
      const a = { pos: this.shot.pos.clone(), look: this.shot.look.clone(), fov: this.shot.fov };
      // From the horizon to somebody near: the picture turns past them on its way, not past the clouds
      const far = a.look.distanceTo(a.pos),
        near = s.look.distanceTo(s.pos) * 1.4;
      if (far > near) a.look.sub(a.pos).multiplyScalar(near / far).add(a.pos);
      this.glide = { a, b: s, t: 0, T: seconds };
      this.shot = { ...s, pos: a.pos.clone(), look: a.look.clone(), fov: a.fov };
    } else {
      this.glide = null;
      this.shot = s;
    }
    this.mixGoal = 1;
    if (seconds === 0) (this.mix = 1), (this.dofNow = 0); // a cut is sharp at once
    else this.mixRate = 1 / seconds;
    return this;
  }
  /** Remembers this picture. What comes back cuts to it again. */
  bookmark() {
    const { track, lift, wide, faces, nearest, drift, dof, dofAt } = this,
      s = this.glide?.b ?? this.shot,
      at = s && [s.pos.toArray(), s.look.toArray(), s.fov];
    return () => {
      if (!at) return this.release(0.8);
      this.cut(...at);
      Object.assign(this, { track, lift, wide, faces, nearest, drift, dof, dofAt, dofNow: dof });
    };
  }
  /** From which side of a face one also sees it turn to the other one: for close(). */
  sideOf(who, other, yaw = 0.42) {
    const s = this.shot;
    if (!s) return yaw;
    // The lens stays on its side of the line between the two
    const ax = other.pos.x - who.pos.x,
      az = other.pos.z - who.pos.z;
    return ax * (s.pos.z - who.pos.z) - az * (s.pos.x - who.pos.x) > 0 ? -yaw : yaw;
  }
  /** Can the lens glide straight from here to there? If a post, a tree or a hill is in the way, a clean cut is better. */
  open(a, b) {
    const sp = this.game.space,
      q = (this._probe ||= { x: 0, y: 0, z: 0 });
    if (!sp.outside) return true;
    for (let i = 1; i < 10; i++) {
      const x = (q.x = lerp(a.x, b.x, i / 10)),
        z = (q.z = lerp(a.z, b.z, i / 10)),
        y = lerp(a.y, b.y, i / 10);
      q.y = y - 0.1;
      sp.solids.push(q, 0.4, 0.2);
      if (Math.hypot(q.x - x, q.z - z) > 0.01 || sp.floor(x, z, y) > y - 0.15) return false;
    }
    return true;
  }
  /** Coroutine: move from the present picture (or `from`) to another. */
  move(pos, look, { fov = this.shot?.fov ?? 40, time = 3, from = null, easing = ease.sine } = {}) {
    if (from) this.cut(from[0], from[1], from[2] ?? fov);
    else if (!this.shot) this.hold();
    const a = { pos: this.shot.pos.clone(), look: this.shot.look.clone(), fov: this.shot.fov },
      b = { pos: new V(...arr(pos)), look: new V(...arr(look)), fov };
    // It belongs to the picture there is right now, even if it only starts to move in the next one
    const mine = this.shot,
      step = (dt) => {
        t = Math.min(1, t + dt / time);
        const k = easing(t);
        if (this.shot !== mine) return true; // the director has cut to something else
        this.shot.pos.lerpVectors(a.pos, b.pos, k);
        this.shot.look.lerpVectors(a.look, b.look, k);
        this.shot.fov = lerp(a.fov, b.fov, k);
        return t >= 1;
      };
    let t = 0;
    this.glide = null;
    return (function* () {
      yield step;
    })();
  }
  /** Freeze the present view as a shot, so that a move can start from it. */
  hold() {
    const f = new V(0, 0, -1).applyQuaternion(this.cam.quaternion);
    this.cut(this.cam.position, this.cam.position.clone().addScaledVector(f, 6), this.cam.fov);
    this.shot.look.copy(this.cam.position).addScaledVector(f, 6);
    return this;
  }
  /** Fly along a smooth line of [pos, look] pairs. */
  *fly(keys, { time = 8, fov = 45, easing = ease.sine } = {}) {
    const P = new THREE.CatmullRomCurve3(keys.map((k) => new V(...arr(k[0]))), false, "centripetal"),
      L = new THREE.CatmullRomCurve3(keys.map((k) => new V(...arr(k[1]))), false, "centripetal");
    this.cut(keys[0][0], keys[0][1], fov);
    const mine = this.shot;
    let t = 0;
    yield (dt) => {
      t = Math.min(1, t + dt / time);
      if (this.shot !== mine) return true;
      P.getPoint(easing(t), this.shot.pos);
      L.getPoint(easing(t), this.shot.look);
      return t >= 1;
    };
  }
  /** Frame two people talking (or one person listening). Angles are chosen for clear faces. */
  two(a, b, { side = 1, dist = 1, height = 0, fov = 34, seconds = 0, onto = 0.5, open = null } = {}) {
    // Somebody as big as a haystack hides his own face from the side: look over the small one's shoulder
    const big = (who) => (who.radius ?? 0.3) > 0.9;
    // Somebody tiny is best seen from close by, with the other one behind
    const tiny = (who) => (who.headHeight ?? 0.8) * (who.scaleNow ?? 1) < 0.4;
    if (tiny(a) !== tiny(b) && this.stack(...(tiny(a) ? [a, b] : [b, a]), { side, seconds, picky: true })) return this;
    // … and on an upright phone always: side by side everybody would be small. We see the face of the one who matters most
    open ??= big(b) ? 1.22 : big(a) ? -0.1 : !this.portrait ? 0.62 : onto < 0.5 ? -0.12 : 1.12;
    const pa = eye(a, tmp),
      pb = eye(b, tmp2);
    const dx = pb.x - pa.x,
      dz = pb.z - pa.z,
      gap = Math.hypot(dx, dz) || 1;
    const size = Math.max(a.headHeight ?? 0.8, b.headHeight ?? 0.8);
    const mx = lerp(pa.x, pb.x, onto),
      mz = lerp(pa.z, pb.z, onto),
      my = lerp(pa.y, pb.y, onto);
    const D = (gap * 0.62 + size * 1.9 + 0.6) * dist * (!this.portrait ? 1 : big(a) || big(b) ? 1.55 : 1.15) * (34 / fov),
      mid = { x: mx, y: my, z: mz };
    // Try the wanted side first, then turn a little, then the other side; and if all of that is blocked, nearer or higher up
    const small = !big(a) && !big(b),
      pos = this.best(
        [[1, 0.12], [0.72, 0.12], [1, 0.42], [0.76, 0.6]].flatMap(([k, over], n) =>
          [0, 0.35, -0.35, 0.7, -0.7].flatMap((t) => [[side, t, 0], [-side, t, 1.2]]).map(([s, t, cost]) => {
            const yaw = Math.atan2(dx, dz) + s * (Math.PI / 2 + (open - 0.5) * 1.1 + t),
              d = D * k;
            return [[mx + Math.sin(yaw) * d, my + over * d + height, mz + Math.cos(yaw) * d], cost + Math.abs(t) + n];
          }),
        ),
        [pa.clone(), pb.clone(), mid],
        [a, b],
      );
    const far = Math.hypot(pos[0] - mx, pos[1] - my, pos[2] - mz);
    let need = fov,
      ax = mx,
      az = mz;
    if (this.portrait) {
      // Upright there is little room at the sides: aim exactly between them, and leave space for shoulders and ears
      const w = (who) => Math.max((who.headHeight ?? 0.8) * 0.3, (who.radius ?? 0.3) * (big(who) ? 0.7 : 1)) + 0.05,
        f = this.fit(pos, [[pa.x, pa.y, pa.z, w(a)], [pb.x, pb.y, pb.z, w(b)]]),
        k = Math.hypot(mx - pos[0], mz - pos[2]) / Math.hypot(f.look[0] - pos[0], f.look[2] - pos[2]);
      need = Math.max(fov, small ? f.need : Math.min(f.need, 58));
      ax = pos[0] + (f.look[0] - pos[0]) * k;
      az = pos[2] + (f.look[2] - pos[2]) * k;
    } else if (small) need = Math.max(fov, this.angle(pos, mid, [pa, pb], size * 0.3));
    if (small) {
      // Both faces belong in the picture: open the lens if they stand far apart. Would they be tiny (or at the very edge),
      // then rather a good look at the one who matters most
      const tall = 2 * far * Math.tan((need * Math.PI) / 360) * (this.portrait ? UPRIGHT : 1),
        main = onto <= 0.5 ? a : b,
        h = main.headHeight ?? 0.8;
      if (need > 60 || (h > 0.55 ? h : size) / tall < (this.portrait ? 0.115 : 0.17)) return this.close(main, { yaw: side * 0.4, dist: 1.1, seconds });
    }
    fov = need;
    this.cut(pos, [ax, my - size * 0.12, az], fov, seconds);
    this.watch([a, 1 - onto, pa.y], [b, onto, pb.y]);
    this.wide = gap * 0.6 + 0.55;
    this.faces = true;
    this.apart(a, b, pos, seconds);
    return this.film(far, 0.6);
  }
  /** Muffin does not stand in front of a picture of the hero and somebody else. */
  apart(a, b, pos, seconds) {
    const g = this.game,
      m = g.muffin;
    if ((a === g.hero || b === g.hero) && a !== m?.actor && b !== m?.actor) m?.aside({ x: pos[0], z: pos[2] }, (a === g.hero ? b : a).pos, seconds === 0);
  }
  /** Somebody tiny and somebody taller: the tiny one right in front of the lens, the other one behind, both of them whole. */
  stack(tiny, tall, { side = 1, dist = 1, seconds = 0, picky = false } = {}) {
    const t = eye(tiny, tmp).clone(),
      o = eye(tall, tmp2).clone(),
      size = t.y - tiny.pos.y,
      away = Math.atan2(t.x - o.x, t.z - o.z),
      d = (0.75 + size * 1.6) * dist,
      turn = this.portrait ? 0.24 : 0.55,
      pos = this.best(
        [turn, turn + 0.35, turn + 0.7].flatMap((a, i) =>
          [side, -side].map((s, j) => {
            const yaw = away + s * a;
            return [[t.x + Math.sin(yaw) * d, tiny.pos.y + 0.36 + size * 0.5, t.z + Math.cos(yaw) * d], i * 0.4 + j * 0.3];
          }),
        ),
        [t, o],
        [tiny, tall],
      ),
      w = 0.12 + size * 0.4;
    if (picky && this.cost > 2.5) return null; // something is in the way: then rather side by side
    const { look, fov } = this.fit(pos, [
      [t.x, tiny.pos.y, t.z, w],
      [t.x, t.y + size * 0.6, t.z, w],
      [o.x, o.y + (tall.headHeight ?? 0.8) * 0.45, o.z, 0.34],
    ]);
    this.cut(pos, look, fov, seconds);
    this.watch([tall, 0.5, o.y]);
    this.apart(tall, tiny, pos, seconds);
    this.wide = Math.hypot(o.x - t.x, o.z - t.z) * 0.6 + 0.55;
    this.faces = true;
    return this.film(Math.sqrt(d * Math.hypot(o.x - pos[0], o.z - pos[2])), 0.25);
  }
  /** Where to look from here, and how far to open the lens, for all of these to be in the picture: [x, y, z, half their width]. */
  fit(pos, points, air = 0.05) {
    const base = Math.atan2(points[0][0] - pos[0], points[0][2] - pos[2]);
    let [l, r, lo, hi] = [9, -9, 9, -9];
    for (const [x, y, z, w = 0] of points) {
      const far = Math.max(0.2, Math.hypot(x - pos[0], z - pos[2])),
        yaw = wrapAngle(Math.atan2(x - pos[0], z - pos[2]) - base),
        half = Math.atan(w / far),
        up = Math.atan((y - pos[1]) / far);
      (l = Math.min(l, yaw - half)), (r = Math.max(r, yaw + half)), (lo = Math.min(lo, up)), (hi = Math.max(hi, up));
    }
    const yaw = base + (l + r) / 2,
      up = (lo + hi) / 2,
      tan = Math.max(Math.tan((hi - lo) / 2 + air), Math.tan((r - l) / 2 + air) / this.cam.aspect) / (this.portrait ? UPRIGHT : 1);
    const need = (Math.atan(tan) * 360) / Math.PI;
    return { look: [pos[0] + Math.sin(yaw) * 3, pos[1] + Math.tan(up) * 3, pos[2] + Math.cos(yaw) * 3], need, fov: clamp(need, 26, 62) };
  }
  /** The same picture for a phone held upright: `k` times as far back, so that everybody is still in it. */
  back(pos, look, k = 1.7) {
    if (!this.portrait) return pos;
    const [p, l] = [arr(pos), arr(look)];
    return p.map((v, i) => l[i] + (v - l[i]) * k);
  }
  /** How far open the lens must be (in degrees) for all of these to be in a picture of `mid`, with a little air at the sides. */
  angle(pos, mid, points, air = 0.3) {
    const x = mid.x - pos[0],
      z = mid.z - pos[2],
      l = Math.hypot(x, z) || 1;
    let side = 0;
    for (const p of points) {
      const px = p.x - pos[0],
        pz = p.z - pos[2],
        away = (px * x + pz * z) / l;
      side = Math.max(side, away > 0.3 ? (Math.abs(px * z - pz * x) / l + air) / away : 99);
    }
    return (Math.atan(side / this.cam.aspect) * 360) / Math.PI;
  }
  /** A close look at somebody's face. */
  close(a, { yaw = 0.45, dist = 1, height = 0.05, fov = 30, seconds = 0, down = 0.06, up = 0 } = {}) {
    if (a === this.game.muffin?.actor) this.game.muffin.pose();
    const p = eye(a, tmp),
      h = a.headHeight ?? 0.8,
      D = Math.min(1.1 + h * 2.1, 0.55 + h * 2.9) * dist * (this.portrait ? 1.5 : 1),
      s = yaw < 0 ? -1 : 1;
    p.y += up; // where the face is about to be
    // The wanted side first, then turned a little; else nearer with the lens open wider, or looking down over a fence
    const pos = this.best(
      [[1, 0], [0.7, 0], [1, 0.42], [0.48, 0]].flatMap(([k, over], n) =>
        [yaw, -yaw, yaw + s * 0.4, -yaw - s * 0.4, yaw + s * 0.8, -yaw - s * 0.8, yaw + s * 1.2, -yaw - s * 1.2].map((y, i) => {
          const w = (a.yaw ?? 0) + y,
            d = D * k;
          return [[p.x + Math.sin(w) * d, p.y + (height + over) * d, p.z + Math.cos(w) * d], i * 0.22 + n * 0.5];
        }),
      ),
      [p.clone()],
      [a],
    );
    const far = Math.hypot(pos[0] - p.x, pos[1] - p.y, pos[2] - p.z),
      near = far / D;
    if (near < 0.85) fov = Math.max(fov, Math.min(52, (Math.atan(Math.tan((fov * Math.PI) / 360) / near) * 360) / Math.PI));
    this.cut(pos, [p.x, p.y - h * down, p.z], fov, seconds);
    this.watch([a, 1, p.y - up]);
    this.faces = true;
    return this.film(far, 0.9);
  }
  /** Keep a face in the picture when somebody big bows down or stands up. */
  watch(...who) {
    const list = who.filter(([a, w]) => a?.faceY !== undefined && w > 0.05);
    this.track = list.length ? list : null;
    this.lift = this.rising();
  }
  rising() {
    let y = 0;
    for (const [a, w, y0] of this.track ?? []) y += (a.pos.y + a.faceY - y0) * w;
    return y;
  }
  /** What a camera crew would do: sharp on the face, soft behind it, and very slowly closer. */
  film(distance, blur) {
    this.focusOn(distance, blur);
    if (!this.glide) this.dofNow = blur;
    this.drift = 1;
    return this;
  }
  /** The first of several places from which the faces can really be seen. */
  best(places, faces, who) {
    let win = null,
      low = 1e9;
    for (const [pos, cost] of places) {
      this.clear(pos);
      const c = cost + this.backstage(pos, faces[0]) + faces.reduce((n, f) => n + this.clutter(pos, f, who), 0) / faces.length;
      if (c < low - 1e-6) (low = c), (win = pos);
      if (c < 0.05) break;
    }
    this.cost = low; // how good was it?
    return win;
  }
  /** From outside the doll's house there is night around the picture: beside it when one looks along the missing wall, and on
   *  an upright phone always above and below. */
  backstage(pos, at) {
    const r = this.game.space.room;
    if (r?.outward) return r.outward(pos, at);
    if (!r?.there || r.there("front", { x: pos[0] - r.origin.x, z: pos[2] - r.origin.z })) return 0;
    return this.portrait ? 1.6 : Math.abs(at.x - pos[0]) > 0.5 * Math.abs(at.z - pos[2]) ? 0.6 : 0;
  }
  /** How much stands between the lens and a face: people, furniture, trees, hills. 0 = nothing. */
  clutter(pos, at, who) {
    const g = this.game,
      sp = g.space,
      dx = at.x - pos[0],
      dy = at.y - pos[1],
      dz = at.z - pos[2],
      l2 = dx * dx + dz * dz || 1;
    let c = 0;
    for (const a of [g.hero, ...[...g.bodies].filter((b) => b.space === sp.id && b.on !== false && !b.hidden).map((b) => b.actor)]) {
      const own = who.includes(a);
      if (!a?.shown || a.radius > 5 || (own && !(a.radius > 0.9))) continue; // (the giant is a landscape)
      for (const o of outline(a)) {
        // Somebody big who is being filmed can hide the small one beside him, but not his own face
        if (own && Math.hypot(at.x - o.x, at.z - o.z) < o.r + 0.3) continue;
        const r = Math.max(0.2, o.r * 0.9),
          px = o.x - pos[0],
          pz = o.z - pos[2],
          near = Math.hypot(px, pz),
          q = (px * dx + pz * dz) / l2;
        if (near < r + 0.3) c += 6; // the lens would be inside somebody
        else if (q > 0.02 && q < 0.95) {
          const off = Math.hypot(px - dx * q, pz - dz * q),
            y = pos[1] + dy * q;
          if (off < r && y > a.pos.y - 0.1 && y < o.top + 0.25) c += 5;
          else if (near < 1.05 && off < r + near * 0.5) c += 2.4;
        }
      }
    }
    if (sp.room?.inTheWay) return c + sp.room.inTheWay(pos, at) * 3; // indoors: every lamp and shelf counts
    const q = (this._probe ||= { x: 0, y: 0, z: 0 });
    let hits = 0;
    for (let i = 0; i < 10; i++) {
      const t = i / 11,
        x = (q.x = pos[0] + dx * t),
        z = (q.z = pos[2] + dz * t),
        y = pos[1] + dy * t;
      q.y = y - 0.1;
      sp.solids.push(q, 0.1, 0.2);
      if (Math.hypot(q.x - x, q.z - z) > 0.002) hits += i ? 1 : 4; // right in front of the lens is the worst place of all
      if (sp.outside && sp.floor(x, z, y) > y - 0.08) hits++;
    }
    return c + (hits ? 3 + Math.min(hits, 8) : 0);
  }
  clear(pos) {
    const s = this.game.space,
      b = s.room?.bounds;
    if (b) {
      pos[0] = clamp(pos[0], b.minX, b.maxX);
      pos[2] = clamp(pos[2], b.minZ, b.maxZ);
      pos[1] = Math.min(pos[1], b.maxY ?? 99);
    }
    pos[1] = Math.max(pos[1], s.floor(pos[0], pos[2], pos[1]) + 0.35, s.water(pos[0], pos[2]) + 0.3);
  }
  release(seconds = 1.2) {
    this.glide = null;
    if (this.shot && this.game.space.outside && !this.game.player.ride) this.yaw = this.roomy(this.yaw);
    else if (this.shot && this.preset && !this.turn && this.mix > 0.9) this.yaw = this.preset.yaw; // nobody sees it turn back
    this.mixGoal = 0;
    this.mixRate = seconds > 0 ? 1 / seconds : 1e9;
    if (seconds <= 0) {
      this.mix = 0;
      this.shot = null;
    }
    this.dof = 0;
    return this;
  }
  /** Does the picture look the other way than the child will? A swing right through everybody's heads makes one dizzy, a cut
   *  does not. On a stage that begins sooner: out past the corner of the doll's house there is only the night. */
  opposite() {
    const f = tmp.set(0, 0, -1).applyQuaternion(this.quat),
      d = tmp2.subVectors(this.shot.look, this.shot.pos);
    return f.x * d.x + f.z * d.z < (this.preset?.stage ? 0.25 : -0.35) * Math.hypot(f.x, f.z) * Math.hypot(d.x, d.z);
  }
  focusOn(distance, amount = 1) {
    this.dofAt = distance;
    this.dof = amount;
  }
  // --- Every frame ----------------------------------------------------------------------
  update(dt, input) {
    this.t += dt;
    const live = !this.shot || this.mixGoal === 0;
    if (live && !this.game.player.ride) this.steer(dt, input);
    this.follow(dt);
    if (this.shot && this.mixGoal === 0 && this.mix > 0.6 && this.opposite()) (this.mix = 0), (this.shot = null);
    if (this.glide) {
      const g = this.glide;
      g.t = Math.min(1, g.t + dt / g.T);
      const k = ease.sine(g.t);
      this.shot.pos.lerpVectors(g.a.pos, g.b.pos, k);
      this.shot.look.lerpVectors(g.a.look, g.b.look, k);
      this.shot.fov = lerp(g.a.fov, g.b.fov, k);
      if (g.t >= 1) this.glide = null;
    }
    if (this.mixGoal !== undefined) {
      const d = this.mixGoal - this.mix,
        s = this.mixRate * dt;
      this.mix = Math.abs(d) <= s ? this.mixGoal : this.mix + Math.sign(d) * s;
      if (this.mix === 0 && this.mixGoal === 0) this.shot = null;
    }
    if (this.track) this.lift = damp(this.lift, this.rising(), 5, dt);
    if (this.drift > 0 && this.shot && !this.glide) {
      this.drift = Math.max(0, this.drift - dt * 0.09);
      this.shot.pos.lerp(this.shot.look, dt * 0.011 * this.drift);
    }
    this.write(dt);
  }
  steer(dt, input) {
    const pl = this.game.player,
      l = input.look;
    if (Math.abs(l.x) + Math.abs(l.y) > 1e-4) {
      this.yaw += l.x;
      this.pitch = clamp(this.pitch - l.y, -0.12, 1.15);
      this.manual = 2.2;
    }
    this.manual = Math.max(0, this.manual - dt);
    const turn = this.turn;
    if (turn) {
      turn.t -= dt;
      if (this.manual > 0 || (turn.t <= 0 && !this.preset)) this.turn = null;
      else this.yaw = dampAngle(this.yaw, turn.yaw, 4, dt);
    }
    if (this.preset) {
      const p = this.preset;
      if (this.manual > 0) {
        if (p.round) this.turn = { yaw: this.yaw, t: 0 };
        else this.yaw = p.yaw + clamp(wrapAngle(this.yaw - p.yaw), -(p.swing ?? 1.1), p.swing ?? 1.1);
        this.pitch = clamp(this.pitch, 0.1, 0.9);
      } else {
        // Once turned, a room stays turned until the next scene, or up on the stick would suddenly be another way
        if (!this.turn) this.yaw = dampAngle(this.yaw, p.yaw, 1.6, dt);
        this.pitch = damp(this.pitch, p.pitch, 1.6, dt);
      }
      this.yaw = wrapAngle(this.yaw);
      return;
    }
    if (this.manual <= 0) {
      const s = pl.speed;
      if (s > 0.6) {
        // Drift round behind the direction of travel; running at the camera leaves it alone.
        const diff = wrapAngle(Math.atan2(pl.vel.x, pl.vel.z) + Math.PI - this.yaw);
        const k = Math.sin(clamp(diff, -Math.PI, Math.PI)) * (Math.abs(diff) > 2.5 ? 0.4 : 1);
        // … but not into a wall
        const tight = this.game.space.outside && this.arm(this.yaw + Math.sign(k) * 0.3) < this.dist * AIR;
        if (!tight) this.yaw += k * dt * lerp(0.5, 1.75, smooth(1, 6, s)) * (1 + pl.superNow * 0.6);
        // A lower view when climbing, a higher one when going down.
        const slope = clamp(pl.vel.y / Math.max(3, s), -0.5, 0.5);
        this.pitch = damp(this.pitch, clamp((pl.gliding ? 0.42 : 0.27) - slope * 0.35 - (this.sky ?? 0), 0.02, 0.75), 0.9, dt);
      }
      if (this.lookBias) {
        const b = this.lookBias,
          d = Math.hypot(b.x - pl.pos.x, b.z - pl.pos.z);
        if (d > 1.5 && d < (b.reach ?? 40)) this.yaw = dampAngle(this.yaw, Math.atan2(b.x - pl.pos.x, b.z - pl.pos.z) + Math.PI, (b.pull ?? 0.5) * (s < 0.6 ? 1.4 : 0.6), dt);
      }
    }
    // Squeezed against a house? Swing round to the nearest side with air
    if (this.manual <= 0 && this.game.space.outside) {
      const room = this.arm(this.yaw) / this.dist;
      if (room < AIR && (pl.speed > 0.4 || room < 0.4)) {
        this.airT = (this.airT ?? 0) - dt;
        if (this.airT <= 0 || this.air == null) {
          this.air = this.roomy(this.yaw);
          this.airT = 0.3;
        }
        this.yaw = dampAngle(this.yaw, this.air, lerp(7, 2.5, room), dt);
      } else this.air = null;
    }
    this.yaw = wrapAngle(this.yaw);
  }
  follow(dt) {
    const pl = this.game.player,
      p = pl.pos,
      sp = this.game.space,
      z = this.game.input.zoom ?? 0;
    const ahead = pl.ride ? 0 : 0.16;
    const shoot = this.photo; // the child is taking pictures: closer, and a longer lens
    const S = pl.size,
      h = (shoot?.height ?? this.preset?.height ?? this.height) * S;
    tmp.set(p.x + pl.vel.x * ahead, p.y + h, p.z + pl.vel.z * ahead);
    if (shoot) (tmp.x += Math.cos(this.yaw) * shoot.side), (tmp.z -= Math.sin(this.yaw) * shoot.side);
    if (this.peek) {
      // There and back in three seconds; at once when the child sets off
      const k = this.peek,
        T = 3.2;
      k.t += dt;
      if (pl.speed > 0.6 || this.manual > 0) k.t = Math.max(k.t, T - 0.8);
      tmp.x += k.x * smooth(0.5, 1.2, k.t) * (1 - smooth(T - 0.8, T, k.t));
      if (k.t >= T || !this.preset?.stage) this.peek = null;
    }
    const stay = shoot ? null : this.preset?.at; // a seat in the front row: the picture belongs to a place, not to the child
    if (stay) {
      const f = this.preset.follow ?? 0.25;
      tmp.set(lerp(stay.x, tmp.x, f), lerp(stay.y + h, tmp.y, f), lerp(stay.z, tmp.z, f));
    }
    if (dt === 0) this.target.copy(tmp);
    else {
      this.target.x = damp(this.target.x, tmp.x, 9, dt);
      this.target.z = damp(this.target.z, tmp.z, 9, dt);
      this.target.y = damp(this.target.y, tmp.y, pl.grounded || pl.swimming ? 9 : tmp.y < this.target.y - 1.6 ? 11 : 3.2, dt);
      if (this.target.distanceTo(tmp) > 14) this.target.copy(tmp);
    }
    if (pl.ride?.camera) return pl.ride.camera(this, dt);
    const base = (shoot ? shoot.dist : stay ? this.preset.dist * (this.portrait ? 1.45 : 1) : (this.preset?.dist ?? (this.portrait ? 6.6 : 5.3))) * S ** 0.9 * (1 + z * 0.55) + pl.superNow * 1.3 + (pl.gliding ? 1.2 : 0);
    this.dist = damp(this.dist, base, 3, dt || 1);
    const cp = Math.cos(this.pitch),
      dx = Math.sin(this.yaw) * cp,
      dy = Math.sin(this.pitch),
      dz = Math.cos(this.yaw) * cp;
    // Shorten the arm when the ground or a house is in the way.
    let D = stay ? this.dist : this.arm(this.yaw);
    this.distNow = dt === 0 ? D : damp(this.distNow, D, D < this.distNow ? 16 : 3, dt);
    D = this.distNow;
    // No room at all: then up along the wall, looking down
    const over = stay ? 0 : Math.max(0, 1.9 - D) * 1.2;
    this.pos.set(this.target.x + dx * D, this.target.y + dy * D + over, this.target.z + dz * D);
    if (sp.outside) {
      this.pos.y = Math.max(this.pos.y, this.game.world.ground.heightAt(this.pos.x, this.pos.z) + 0.45, sp.water(this.pos.x, this.pos.z) + 0.35);
      const rock = this.game.world.ground;
      if (shoot) {
        // The boots belong in the picture too: over the brow of a hill the lens is lifted
        let up = this.pos.y;
        for (let u = 0.25; u < 1; u += 0.1) up = Math.max(up, p.y + 0.1 + (rock.heightAt(lerp(this.target.x, this.pos.x, u), lerp(this.target.z, this.pos.z, u)) + 0.3 - p.y) / u);
        this.pos.y = Math.min(up, this.pos.y + 3);
      }
      // Up along a cliff there can be a rock that sticks out
      for (let k = 0; k < 9 && rock.inRock?.(this.pos.x, this.pos.y, this.pos.z); k++) this.pos.lerp(this.target, 0.16);
    } else sp.room.clampCamera?.(this.pos);
    this.fovKick = damp(this.fovKick, pl.superNow * 11 + (pl.gliding ? 4 : 0), 4, dt || 1);
    this.fov = damp(this.fov ?? 48, (shoot?.fov ?? this.preset?.fov ?? 48) + this.fovKick, shoot || this.fov < 44 ? 6 : 60, dt || 1);
    const to = shoot ? tmp.set(this.target.x, p.y + shoot.aim, this.target.z) : this.target;
    m4.lookAt(this.pos, to, UP);
    this.quat.setFromRotationMatrix(m4);
    this.focusPoint = this.target;
  }
  /** The big friends nearby: the lens goes round them as it goes round a house. Whoever carries the child does not count. */
  large() {
    const g = this.game,
      list = (this._large ||= []);
    list.length = 0;
    for (const { actor: a, space, hidden, on } of g.bodies) {
      const r = a?.radius ?? 0;
      if (r < 1 || r > 5 || space !== g.space.id || hidden || on === false || !a.shown) continue;
      list.push(...outline(a, 1.05));
    }
    return list;
  }
  /** How long the arm can be in this direction before it runs into a hill or a house. */
  arm(yaw, from = this.target) {
    const sp = this.game.space,
      L = this.dist,
      // Taking pictures it looks from low down in the grass: there a rise in the ground lifts the lens (see follow)
      air = this.photo ? -0.7 : 0.42;
    if (!sp.outside) return L;
    const cp = Math.cos(this.pitch),
      dx = Math.sin(yaw) * cp,
      dy = Math.sin(this.pitch),
      dz = Math.cos(yaw) * cp;
    let under = sp.solids.wall(from.x, from.y, from.z, 0.1); // the head can be under a rock that sticks out
    const friends = this.photo ? [] : this.large().filter((f) => Math.hypot(f.x - from.x, f.z - from.z) > f.r + 0.15);
    for (let i = 1; i <= 10; i++) {
      const t = (i / 10) * L,
        x = from.x + dx * t,
        y = from.y + dy * t,
        z = from.z + dz * t;
      if (y < this.game.world.ground.heightAt(x, z) + air) return Math.max(1.5, t - 0.45);
      if (friends.some((f) => y < f.top && Math.hypot(f.x - x, f.z - z) < f.r)) return Math.max(1.1, t - L / 8);
      if (!sp.solids.wall(x, y, z, 0.26)) under = false;
      else if (!under || t > 1.3) return under ? 0.4 : Math.max(0.4, t - L / 10);
    }
    return L;
  }
  /** The direction closest to the wanted one with room for the camera. */
  roomy(yaw) {
    const p = this.game.player.pos,
      from = { x: p.x, y: p.y + this.height, z: p.z },
      need = this.dist * 0.92;
    let best = yaw,
      most = 0;
    for (const o of [0, 0.4, -0.4, 0.8, -0.8, 1.15, -1.15, 1.5, -1.5, 2, -2, 2.6, -2.6]) {
      const L = this.arm(yaw + o, from);
      if (L >= need) return wrapAngle(yaw + o);
      if (L > most + 0.3) (most = L), (best = yaw + o);
    }
    return wrapAngle(best);
  }
  write(dt) {
    const c = this.cam;
    let fov = this.fov;
    c.position.copy(this.pos);
    c.quaternion.copy(this.quat);
    if (this.shot && this.mix > 0) {
      const s = this.shot,
        k = ease.sine(this.mix);
      const from = (this._from ||= new V()).copy(s.pos),
        to = (this._to ||= new V()).copy(s.look);
      from.y += this.lift * 0.75;
      to.y += this.lift;
      m4.lookAt(from, to, UP);
      const q = (this._q ||= new THREE.Quaternion()).setFromRotationMatrix(m4);
      const hh = this.handheld * 0.0032;
      q.multiply((this._q2 ||= new THREE.Quaternion()).setFromEuler((this._e ||= new THREE.Euler()).set(noise2(this.t * 0.35, 1) * hh, noise2(this.t * 0.3, 7) * hh, noise2(this.t * 0.2, 3) * hh * 0.6 + (s.roll ?? 0))));
      c.position.lerp(from, k);
      c.quaternion.slerp(q, k);
      fov = lerp(fov, s.fov, k);
    }
    // A phone held upright sees less to the sides, so open the lens.
    if (this.portrait) fov = 2 * Math.atan(Math.tan((fov * Math.PI) / 360) * UPRIGHT) * (180 / Math.PI);
    this.dipNow = damp(this.dipNow, this.dip, 5, dt);
    if (this.dipNow > 1e-3) c.quaternion.multiply((this._q3 ||= new THREE.Quaternion()).setFromEuler((this._e2 ||= new THREE.Euler()).set((-this.dipNow * fov * Math.PI) / 180, 0, 0)));
    if (this.trauma > 0) {
      const s = this.trauma * this.trauma * 0.055,
        t = this.t * 26;
      c.quaternion.multiply((this._q3 ||= new THREE.Quaternion()).setFromEuler((this._e2 ||= new THREE.Euler()).set(noise2(t, 11) * s, noise2(t, 23) * s, noise2(t, 37) * s)));
      this.trauma = Math.max(0, this.trauma - dt * 0.9);
    }
    const near = this.shot ? this.nearest : 0.12;
    if (Math.abs(c.fov - fov) > 1e-3 || c.near !== near) {
      c.fov = fov;
      c.near = near;
      c.updateProjectionMatrix();
    }
    this.dofNow = damp(this.dofNow, this.dof, 5, dt || 1);
    this.game.engine.post.u.uDof.value.set(this.dofAt, 0.9 + this.dofAt * 0.12, this.dofNow, 0);
  }
}
/** Somebody as seen from above: a circle or, for a big cat, one for the head in front and one for the long body behind. */
function outline(a, k = 1) {
  const r = a.radius ?? 0.35,
    h = (a.headHeight ?? 0.8) * (a.scaleNow ?? 1);
  if (h < 3) return [{ x: a.pos.x, z: a.pos.z, r: r * k, top: a.pos.y + h * k }];
  return [[0.85, 0.85, 1.1], [-0.6, 1.05, 0.72]].map(([ahead, w, up]) => ({ x: a.pos.x + Math.sin(a.yaw) * r * ahead, z: a.pos.z + Math.cos(a.yaw) * r * ahead, r: r * w, top: a.pos.y + h * up }));
}
const arr = (v) => (Array.isArray(v) ? v : [v.x, v.y, v.z]);
function eye(a, out) {
  // Actors know their head height; anything else is a point.
  if (a.pos) return out.set(a.pos.x, a.pos.y + (a.headHeight ?? 0.8) * (a.scaleNow ?? 1), a.pos.z);
  return out.set(a.x, a.y, a.z);
}
