// Coroutines on game time. Story code is written as generators:
//
//   function* scene(g) {
//     yield* g.say("mormor", "hello");
//     yield 0.5;                     // wait half a second
//     yield () => door.open;         // wait until true
//     yield all(a(), b());           // run together
//   }
//
// Because they advance with the fixed simulation step they pause with the game, can be
// skipped, and run at any speed in tests.
export class Task {
  constructor(gen, name = "") {
    this.stack = [gen];
    this.wait = null;
    this.done = false;
    this.name = name;
    this.value = undefined;
    this.error = null;
    this.cleanups = [];
  }
  onEnd(fn) {
    this.done ? fn() : this.cleanups.push(fn);
    return this;
  }
  step(dt) {
    let budget = 200; // guards against accidental endless zero-time loops
    while (!this.done && budget-- > 0) {
      const w = this.wait;
      if (w !== null) {
        if (typeof w === "number") {
          if (w > dt) {
            this.wait = w - dt;
            return;
          }
          dt -= Math.max(0, w);
          this.wait = null;
        } else if (typeof w === "function") {
          if (!w(dt)) return;
          this.wait = null;
          dt = 0;
        } else if (w instanceof Task) {
          if (!w.owned) w.step(dt);
          if (!w.done) return;
          this.wait = null;
          dt = 0;
        }
      }
      let r;
      try {
        r = this.stack.at(-1).next(this.value);
      } catch (e) {
        this.error = e;
        this.finish();
        throw e;
      }
      this.value = undefined;
      if (r.done) {
        this.stack.pop();
        this.value = r.value;
        if (!this.stack.length) this.finish();
        continue;
      }
      const y = r.value;
      if (y === undefined || y === null) {
        this.wait = 1e-6;
        return;
      }
      if (typeof y === "object" && typeof y.next === "function") this.stack.push(y);
      else this.wait = y;
    }
  }
  finish() {
    if (this.done) return;
    this.done = true;
    for (const f of this.cleanups.splice(0)) f();
  }
  /** Stop and run every `finally` block, innermost first. */
  cancel() {
    if (this.done) return;
    if (this.wait instanceof Task) this.wait.cancel();
    while (this.stack.length) this.stack.pop().return?.();
    this.finish();
  }
}

export function* all(...gens) {
  const tasks = gens.map((g) => new Task(g));
  try {
    yield (dt) => {
      let done = true;
      for (const t of tasks) {
        t.step(dt);
        done &&= t.done;
      }
      return done;
    };
  } finally {
    for (const t of tasks) t.cancel();
  }
}
/** Ends as soon as the first one ends; the others are cancelled. */
export function* race(...gens) {
  const tasks = gens.map((g) => new Task(g));
  let winner = -1;
  try {
    yield (dt) => {
      for (let i = 0; i < tasks.length; i++) {
        tasks[i].step(dt);
        if (tasks[i].done) {
          winner = i;
          return true;
        }
      }
      return false;
    };
  } finally {
    for (const t of tasks) t.cancel();
  }
  return winner;
}
/** Animate for `seconds`, calling fn(0..1). */
export function* over(seconds, fn, easing = (t) => t) {
  let t = 0;
  fn(easing(0));
  yield (dt) => {
    t = Math.min(1, t + dt / seconds);
    fn(easing(t));
    return t >= 1;
  };
}
export function* until(fn, timeout = Infinity) {
  let t = 0;
  let ok = false;
  yield (dt) => {
    t += dt;
    ok = !!fn(dt);
    return ok || t >= timeout;
  };
  return ok;
}

export class Scheduler {
  constructor() {
    this.tasks = [];
  }
  run(gen, name) {
    const t = gen instanceof Task ? gen : new Task(gen, name);
    this.tasks.push(t);
    return t;
  }
  step(dt) {
    for (const t of [...this.tasks]) if (!t.done) t.step(dt);
    this.tasks = this.tasks.filter((t) => !t.done);
  }
  cancelAll() {
    for (const t of this.tasks) t.cancel();
    this.tasks = [];
  }
}
