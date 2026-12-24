// Living on a family's tablet. The screen must not go dark in the middle of a song, a story must not be lost
// because somebody pressed the button on the side, and if the tablet takes its drawing memory back, the island is
// simply drawn again.
const AGAIN = "bjorkgame.redrawn"; // when it last happened, in this tab only

const remember = (key, value) => {
  try {
    if (value === undefined) return sessionStorage.getItem(key);
    sessionStorage.setItem(key, value);
  } catch {
    return null; // forbidden in some frames
  }
};
/** Full screen: what is possible here, and whether it is on. iPads leave it as soon as a finger slides down. */
export const screenful = {
  get can() {
    return !!(document.fullscreenEnabled || document.webkitFullscreenEnabled) && !screenful.installed;
  },
  get on() {
    return !!(document.fullscreenElement || document.webkitFullscreenElement);
  },
  get installed() {
    return !!navigator.standalone || ["fullscreen", "standalone"].some((m) => matchMedia(`(display-mode: ${m})`).matches && !screenful.on);
  },
  set(on) {
    const d = document,
      e = d.documentElement;
    const p = on ? (e.requestFullscreen ?? e.webkitRequestFullscreen)?.call(e, { navigationUI: "hide" }) : (d.exitFullscreen ?? d.webkitExitFullscreen)?.call(d);
    return Promise.resolve(p).catch(() => {});
  },
};
export const isApple = () => /iPad|iPhone|iPod/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
export const isTouch = () => matchMedia("(pointer: coarse)").matches;

export class Device {
  constructor(game) {
    this.game = game;
    this.keepT = 0;
    this.touched = performance.now();
    this.lamp = null; // the lock that keeps the screen awake
    const leave = () => this.playing && game.keep();
    addEventListener("pagehide", leave);
    document.addEventListener("visibilitychange", () => (document.hidden ? leave() : this.lost && this.redraw()));
    for (const e of ["pointerdown", "keydown"]) addEventListener(e, () => (this.touched = performance.now()), { capture: true, passive: true });
    game.engine.canvas.addEventListener("webglcontextlost", () => this.redraw());
  }
  get playing() {
    return !!this.game.ui.playing && !!this.game.story?.main;
  }
  /** Once a frame. */
  update(dt) {
    const g = this.game;
    if (!this.playing) return;
    // The game saves whenever something has happened. A long walk counts as well.
    if (!g.paused && (this.keepT += dt) > 8 && g.story.calm()) {
      this.keepT = 0;
      g.keep();
    }
    this.light(!g.paused && !document.hidden && (g.cutscene > 0 || g.talking || performance.now() - this.touched < 240e3));
  }
  /** Keep the screen awake while somebody plays or listens. */
  light(on) {
    if (on === this.wantLight) return;
    this.wantLight = on;
    if (!on) {
      this.lamp?.release().catch(() => {});
      this.lamp = null;
    } else
      navigator.wakeLock
        ?.request("screen")
        .then((l) => {
          if (!this.wantLight) return l.release();
          this.lamp = l;
          // The browser puts it out when the page is hidden: light it again afterwards
          l.addEventListener("release", () => this.lamp === l && ((this.lamp = null), (this.wantLight = false)));
        })
        .catch(() => {});
  }
  /** The tablet has taken the drawing away. The story is saved, so everything can be drawn again. */
  redraw() {
    const g = this.game;
    if (!this.lost) {
      this.lost = true;
      if (this.playing) g.keep();
      g.audio.suspend(true);
      g.ui.redrawing?.();
    }
    if (document.hidden) return; // when somebody looks again
    // Twice in a short while: it was too much for it. Fewer leaves next time.
    const last = +(remember(AGAIN) || 0);
    if (Date.now() - last < 300e3) {
      const s = g.save.settings,
        order = ["low", "medium", "high", "ultra"],
        i = order.indexOf(g.engine.tier);
      s.quality = order[Math.max(0, i - 1)];
      g.save.writeSettings();
    }
    remember(AGAIN, Date.now());
    clearTimeout(this.again);
    this.again = setTimeout(() => location.reload(), 900);
  }
}
