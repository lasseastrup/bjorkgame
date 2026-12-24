// Scenes are generators on game time (src/core/co.js). If these rules hold, no scene can freeze the game.
import test from "node:test";
import assert from "node:assert/strict";
import { Task, Scheduler, all, race, over, until } from "../src/core/co.js";

const run = (s, seconds, dt = 1 / 60) => {
  for (let t = 0; t < seconds - 1e-9; t += dt) s.step(dt);
};

test("waits in seconds, for conditions and for each other", () => {
  const s = new Scheduler(),
    log = [];
  let door = false;
  s.run(
    (function* () {
      yield 0.5;
      log.push("half a second");
      yield () => door;
      log.push("the door is open");
      log.push(yield* (function* () {
        yield 0.1;
        return "an answer";
      })());
    })(),
  );
  run(s, 0.45);
  assert.deepEqual(log, []);
  run(s, 0.1);
  assert.deepEqual(log, ["half a second"]);
  door = true;
  run(s, 0.3);
  assert.deepEqual(log, ["half a second", "the door is open", "an answer"]);
  assert.equal(s.tasks.length, 0);
});

test("all waits for everybody, race for the fastest, and the losers clean up", () => {
  const s = new Scheduler(),
    log = [];
  const slow = function* () {
    try {
      yield 5;
      log.push("never");
    } finally {
      log.push("tidied");
    }
  };
  s.run(
    (function* () {
      yield* all(0.2, () => true, over(0.3, () => {}));
      log.push("all");
      log.push(yield* race(slow(), 0.1));
      log.push(yield* until(() => false, 0.2));
    })(),
  );
  run(s, 1);
  assert.deepEqual(log, ["all", "tidied", 1, false]);
});

test("a mistake in one scene is tidied up and does not stop the others", () => {
  const s = new Scheduler(),
    log = [];
  let heard = 0;
  s.onError = () => heard++;
  s.run(
    (function* () {
      try {
        yield* all(
          (function* () {
            yield 0.1;
            throw new Error("oops");
          })(),
        );
      } finally {
        log.push("tidied");
      }
    })(),
  );
  s.run(
    (function* () {
      yield 0.3;
      log.push("the others go on");
    })(),
  );
  run(s, 0.5);
  assert.deepEqual(log, ["tidied", "the others go on"]);
  assert.equal(heard, 1);
});

test("cancelling runs every finally, innermost first", () => {
  const log = [];
  const t = new Task(
    (function* () {
      try {
        yield* (function* () {
          try {
            yield 10;
          } finally {
            log.push("inner");
          }
        })();
      } finally {
        log.push("outer");
      }
    })(),
  );
  t.onEnd(() => log.push("end"));
  t.step(0.1);
  t.cancel();
  t.cancel();
  assert.deepEqual(log, ["inner", "outer", "end"]);
});

test("a task that is waited for runs at normal speed, and endless loops give up the frame", () => {
  const s = new Scheduler();
  let t = 0;
  const child = s.run(
    (function* () {
      yield (dt) => (t += dt) > 1;
    })(),
  );
  s.run(
    (function* () {
      yield child;
    })(),
  );
  run(s, 0.5);
  assert.ok(Math.abs(t - 0.5) < 0.03, `${t}`);
  s.run(
    (function* () {
      for (;;) yield 0;
    })(),
  );
  run(s, 0.1); // must return
});
