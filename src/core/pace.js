// Finds the best picture a machine can draw at full speed, from nothing but the time between two frames.
//
// When it gets too slow, it first finds out why: a short look at a much smaller picture. If that helps, the
// resolution comes down a little at a time (and later the number of leaves). If it does not, one step fewer
// leaves is tried. If nothing helps, the picture was never to blame (a tablet that saves its battery shows only
// thirty frames a second, whatever one does), and everything goes back to being beautiful.
const SLOW = 21,
  FAST = 17.5,
  BETTER = 0.88, // this much of the old time counts as help
  LEAST = 0.7;

export class Pace {
  constructor(tier = 2, { top = 3 } = {}) {
    this.top = top;
    this.begin(tier);
  }
  begin(tier, scale = 1) {
    this.tier = tier;
    this.scale = scale;
    this.mode = "watch";
    this.pixels = false; // it is known that a smaller picture helps
    this.capped = 0; // the frame time that nothing could help
    this.avg = 16;
    this.slow = this.fast = 0;
    this.bad = 9; // this size has been too much before
    this.patience = 3600;
    this.settle(90);
  }
  settle(frames) {
    this.wait = frames;
    this.seen = [];
    this.slow = this.fast = 0;
  }
  /** One frame took this long. True when `tier` or `scale` has changed. */
  frame(ms) {
    ms = Math.min(ms, 100);
    if (this.wait > 0) {
      this.wait--;
      return false;
    }
    if (this.mode === "watch") return this.watch(ms);
    this.seen.push(ms);
    if (this.seen.length < 30) return false;
    // The mean, but for the worst hiccups
    const t = this.seen.sort((a, b) => a - b).slice(0, 26).reduce((a, b) => a + b, 0) / 26;
    return this.judge(t < this.was.avg * BETTER);
  }
  watch(ms) {
    this.avg += (ms - this.avg) * 0.05;
    if (this.capped) {
      // The battery saver has been switched off, or it has become heavier than that
      if (this.avg < 20 || this.avg > this.capped * 1.35) this.capped = 0;
      return false;
    }
    if (this.avg > SLOW) {
      this.fast = 0;
      if (++this.slow <= 45) return false;
      if (this.raised) (this.patience = Math.min(28800, this.patience * 2)), (this.raised = false);
      this.bad = this.scale;
      if (this.pixels) return this.lower();
      if (this.tier === 0 && this.scale <= LEAST) return false;
      this.was = { tier: this.tier, scale: this.scale, avg: this.avg };
      this.mode = "smaller";
      this.scale *= 0.6;
      this.settle(12);
      return true;
    }
    this.slow = 0;
    if (this.avg >= FAST) return false;
    if (++this.fast < (this.scale + 0.05 > this.bad - 0.01 ? this.patience : 600)) return false;
    this.fast = 0;
    if (this.scale < 1) {
      this.scale = Math.min(1, this.scale + 0.05);
      this.raised = true;
      return true;
    }
    // A screen that shows 120 frames a second and gets them all: there is room for more
    if (this.avg < 9 && this.tier < this.top && !this.climbed) {
      this.climbed = true;
      this.tier++;
      this.settle(90);
      return true;
    }
    return false;
  }
  lower() {
    if (this.scale > LEAST + 0.02) this.scale = Math.max(LEAST, this.scale - 0.1);
    else if (this.tier > 0) this.tier--, (this.scale = 0.95), (this.bad = 9);
    else return false;
    this.avg = 17;
    this.settle(60);
    return true;
  }
  judge(better) {
    const { tier, scale, avg } = this.was,
      mode = this.mode;
    this.mode = "watch";
    this.avg = 17;
    if (mode === "smaller") {
      this.scale = scale;
      if (better) {
        this.pixels = true;
        return this.lower() || true;
      }
      if (tier > 0) {
        this.mode = "fewer";
        this.tier = tier - 1;
        this.settle(20);
        return true;
      }
    } else if (better) {
      this.settle(60);
      return false;
    }
    this.tier = tier;
    this.scale = scale;
    this.capped = this.avg = avg;
    this.settle(30);
    return true;
  }
}
