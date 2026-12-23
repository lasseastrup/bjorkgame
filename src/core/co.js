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

// Anything that can be yielded can also be a whole task: a generator, seconds, a condition.
const steps = (x) =>
  typeof x?.next === "function"
    ? x
    : (function* () {
        yield x;
      })();
export class Task {
  constructor(gen, name = "") {
    this.stack = [steps(gen)];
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
    try {
      this.advance(dt);
    } catch (e) {
      this.error = e;
      this.unwind();
      throw e;
    }
  }
  advance(dt) {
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
      const r = this.stack.at(-1).next(this.value);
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
    if (!this.done) this.unwind();
  }
  unwind() {
    if (this.wait instanceof Task) this.wait.cancel();
    this.wait = null;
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
    this.strict = false; // tests want to hear about every error at once
    this.onError = (e) => console.error(e);
  }
  run(gen, name) {
    const t = gen instanceof Task ? gen : new Task(gen, name);
    t.owned = true; // whoever waits for it must not push it forward as well
    this.tasks.push(t);
    return t;
  }
  step(dt) {
    for (const t of [...this.tasks]) {
      if (t.done) continue;
      if (this.strict) t.step(dt);
      else
        try {
          t.step(dt);
        } catch (e) {
          this.onError(e, t); // one broken scene must not stop the world
        }
    }
    this.tasks = this.tasks.filter((t) => !t.done);
  }
  cancelAll() {
    for (const t of this.tasks) t.cancel();
    this.tasks = [];
  }
}
