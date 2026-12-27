// One idea of input for fingers, keyboard, mouse and gamepad.
//
//   move   {x, y}  -1..1, y forward (relative to the camera)
//   look   {x, y}  radians to turn the camera by this frame
//   down / pressed / released  sets of: jump, act, bush, book, shell, post, pause, pick1–3 (what to answer)
//   rub                 how far fingers, mouse, stick and arrow keys have been moved in all (1 = across the screen):
//                       whoever strokes a cat may do it with whatever is at hand
//
// The left half of a touch screen is a joystick that appears under the thumb; the right half
// turns the camera. Buttons are DOM elements that call press()/release().
import { clamp } from "./math.js";

const KEYS = {
  KeyW: "up", ArrowUp: "up", KeyS: "back", ArrowDown: "back", KeyA: "left", ArrowLeft: "left", KeyD: "right", ArrowRight: "right",
  Space: "jump", KeyE: "act", Enter: "act", NumpadEnter: "act", KeyF: "act",
  KeyC: "bush", KeyB: "bush", ShiftLeft: "bush", ShiftRight: "bush",
  KeyM: "book", Tab: "book", KeyH: "shell", KeyQ: "shell", KeyP: "pause", Escape: "pause", KeyT: "post", KeyR: "hq", KeyG: "power", KeyV: "power",
  Digit1: "pick1", Digit2: "pick2", Digit3: "pick3", Numpad1: "pick1", Numpad2: "pick2", Numpad3: "pick3",
};
const CROSS = { 14: "pick1", 12: "pick2", 15: "pick3" }; // while there is something to answer, the cross answers and does not walk
const PAD = { 0: "jump", 2: "act", 1: "act", 3: "bush", 8: "book", 9: "pause", 4: "shell", 5: "act", 7: "act", 6: "post", 11: "hq", 10: "power" };

export class Input {
  constructor(surface) {
    this.surface = surface;
    this.move = { x: 0, y: 0 };
    this.look = { x: 0, y: 0 };
    this.rub = 0;
    this.seen = new Map(); // where each pointer was last
    this.down = new Set();
    this.pressed = new Set();
    this.released = new Set();
    this.keys = new Set();
    this.mode = matchMedia("(pointer: coarse)").matches ? "touch" : "keys"; // what the hints should show
    this.stick = { id: null, x0: 0, y0: 0, x: 0, y: 0, active: false };
    this.drag = new Map();
    this.enabled = true;
    this.bot = null; // tests can drive the game: { move, press(name) }
    this.lookSpeed = 1;
    this.choosing = false; // three answers are on the screen
    this.onMode = null;
    this.bind();
  }
  setMode(m) {
    if (this.mode === m) return;
    this.mode = m;
    this.onMode?.(m);
  }
  press(name) {
    if (!this.down.has(name)) this.pressed.add(name);
    this.down.add(name);
  }
  release(name) {
    if (this.down.delete(name)) this.released.add(name);
  }
  bind() {
    const s = this.surface;
    addEventListener("keydown", (e) => {
      if (e.target.closest?.("input, textarea")) return;
      const k = KEYS[e.code];
      if (!k) return;
      if (e.code === "Tab" || k === "jump" || e.code.startsWith("Arrow")) e.preventDefault();
      this.setMode("keys");
      if (e.repeat) return;
      // Enter and space should still press a focused button in menus.
      if (e.target.closest?.("button, [role=button]") && (k === "jump" || k === "act") && e.target.closest(".menu")) return;
      this.keys.add(k);
      if (!["up", "back", "left", "right"].includes(k)) this.press(k);
    });
    addEventListener("keyup", (e) => {
      const k = KEYS[e.code];
      if (!k) return;
      this.keys.delete(k);
      this.release(k);
    });
    addEventListener("blur", () => this.clear());
    document.addEventListener("visibilitychange", () => document.hidden && this.clear());
    const end = (e) => {
      if (e.pointerType !== "mouse") this.seen.delete(e.pointerId);
      if (this.stick.id === e.pointerId) {
        this.stick.id = null;
        this.stick.active = false;
        this.stick.x = this.stick.y = 0;
      }
      const d = this.drag.get(e.pointerId);
      if (d) {
        this.drag.delete(e.pointerId);
        if (d.travel < 10 && performance.now() - d.t < 260) this.onTap?.(e.clientX, e.clientY, e.pointerType);
      }
    };
    s.addEventListener("pointerdown", (e) => {
      if (e.pointerType === "touch") this.setMode("touch");
      else this.setMode("keys");
      this.seen.set(e.pointerId, [e.clientX, e.clientY]);
      try {
        s.setPointerCapture(e.pointerId);
      } catch {
        // A synthetic pointer in tests cannot be captured; dragging still works.
      }
      if (e.pointerType === "touch" && e.clientX < innerWidth * 0.46 && this.stick.id === null && this.enabled) {
        Object.assign(this.stick, { id: e.pointerId, x0: e.clientX, y0: e.clientY, x: 0, y: 0, active: true });
        return;
      }
      this.drag.set(e.pointerId, { x: e.clientX, y: e.clientY, travel: 0, t: performance.now() });
    });
    s.addEventListener("pointermove", (e) => {
      const was = this.seen.get(e.pointerId);
      if (was) this.rub += Math.hypot(e.clientX - was[0], e.clientY - was[1]) / Math.min(innerWidth, innerHeight);
      this.seen.set(e.pointerId, [e.clientX, e.clientY]);
      if (this.stick.id === e.pointerId) {
        const R = this.stickRadius;
        let dx = e.clientX - this.stick.x0,
          dy = e.clientY - this.stick.y0;
        const l = Math.hypot(dx, dy);
        if (l > R) {
          // The stick follows the thumb, so it never runs out of room.
          this.stick.x0 += dx * (1 - R / l);
          this.stick.y0 += dy * (1 - R / l);
          dx *= R / l;
          dy *= R / l;
        }
        this.stick.x = dx / R;
        this.stick.y = dy / R;
        return;
      }
      const d = this.drag.get(e.pointerId);
      if (!d) return;
      const dx = e.clientX - d.x,
        dy = e.clientY - d.y;
      d.travel += Math.abs(dx) + Math.abs(dy);
      d.x = e.clientX;
      d.y = e.clientY;
      const k = (e.pointerType === "touch" ? 0.0058 : 0.0042) * this.lookSpeed;
      this.look.x -= dx * k;
      this.look.y -= dy * k * 0.75;
      this.onDrag?.(e.clientX, e.clientY, dx, dy);
    });
    s.addEventListener("pointerup", end);
    s.addEventListener("pointercancel", end);
    s.addEventListener("contextmenu", (e) => e.preventDefault());
    s.addEventListener("wheel", (e) => {
      e.preventDefault();
      this.zoom = clamp((this.zoom ?? 0) + Math.sign(e.deltaY) * 0.12, -1, 1);
    }, { passive: false });
  }
  get stickRadius() {
    return clamp(Math.min(innerWidth, innerHeight) * 0.13, 40, 74);
  }
  clear() {
    this.keys.clear();
    for (const k of [...this.down]) this.release(k);
    this.stick.id = null;
    this.stick.active = false;
    this.stick.x = this.stick.y = 0;
    this.drag.clear();
  }
  /** Call once per frame before the simulation. */
  poll(dt) {
    let x = (this.keys.has("right") ? 1 : 0) - (this.keys.has("left") ? 1 : 0),
      y = (this.keys.has("up") ? 1 : 0) - (this.keys.has("back") ? 1 : 0);
    if (this.stick.active) {
      x = this.stick.x;
      y = -this.stick.y;
      const l = Math.hypot(x, y),
        k = l < 0.12 ? 0 : clamp((l - 0.12) / 0.6) / l;
      x *= k;
      y *= k;
    }
    for (const p of navigator.getGamepads?.() ?? []) {
      if (!p?.connected) continue;
      const dz = (v) => (Math.abs(v) < 0.18 ? 0 : (v - Math.sign(v) * 0.18) / 0.82);
      const gx = dz(p.axes[0] ?? 0),
        gy = -dz(p.axes[1] ?? 0);
      if (gx || gy) {
        x = gx;
        y = gy;
        this.setMode("pad");
      }
      this.look.x -= dz(p.axes[2] ?? 0) * dt * 2.6;
      this.look.y -= dz(p.axes[3] ?? 0) * dt * 1.6;
      const was = (this.padWas ||= {});
      p.buttons.forEach((b, i) => {
        const n = PAD[i] ?? (this.choosing || this.down.has(CROSS[i]) ? CROSS[i] : undefined);
        if (n && b.pressed !== !!was[i]) {
          this.setMode("pad");
          b.pressed ? this.press(n) : this.release(n);
        }
        if (i >= 12 && i <= 15 && b.pressed && !(this.choosing && CROSS[i])) {
          if (i === 12) y = 1;
          if (i === 13) y = -1;
          if (i === 14) x = -1;
          if (i === 15) x = 1;
        }
        was[i] = b.pressed;
      });
    }
    const l = Math.hypot(x, y);
    if (l > 1) {
      x /= l;
      y /= l;
    }
    if (this.bot) {
      x = this.bot.move?.x ?? 0;
      y = this.bot.move?.y ?? 0;
    }
    if (!this.stick.active) this.rub += Math.hypot(x - (this.was?.x ?? 0), y - (this.was?.y ?? 0)) * 0.1;
    this.was = { x, y };
    this.move.x = this.enabled ? x : 0;
    this.move.y = this.enabled ? y : 0;
  }
  /** Call after the simulation has read this frame's events. */
  flush() {
    this.pressed.clear();
    this.released.clear();
    this.look.x = this.look.y = 0;
  }
}
