// The picture is only held steady while the camera moves, and what is held must be the right place of the last picture.
import test from "node:test";
import assert from "node:assert/strict";
import { Matrix4, PerspectiveCamera, Vector3, Vector4 } from "three";
import { Steady } from "../src/render/steady.js";
import { G } from "../src/render/globals.js";

const DT = 1 / 60;
function setup() {
  const s = new Steady((fragment, uniforms) => ({ fragment, uniforms })),
    cam = new PerspectiveCamera(50, 16 / 9, 0.12, 2400),
    drawn = [],
    post = { hdr: { texture: 1, depthTexture: 2 }, blit: (m, t) => drawn.push([m.uniforms.uKeep.value, t]) };
  s.setSize(1280, 720);
  const frame = (move, dt = DT) => {
    move?.(cam);
    cam.updateMatrixWorld();
    const held = s.look(cam, dt);
    if (held) s.run(post, dt);
    return held;
  };
  frame();
  frame();
  return { s, cam, drawn, frame };
}

test("a camera that stands still leaves the picture alone", () => {
  const { frame, drawn } = setup();
  for (let i = 0; i < 10; i++) assert.equal(frame(), false);
  assert.equal(drawn.length, 0);
});

test("it is held while the camera turns or walks, and lets go soon after", () => {
  for (const move of [(c) => c.rotateY(0.004), (c) => c.translateX(0.05)]) {
    const { frame, drawn } = setup();
    assert.equal(frame(move), true);
    assert.equal(drawn.length, 0, "there is nothing yet to compare the first picture with");
    for (let i = 0; i < 5; i++) frame(move);
    assert.equal(drawn.length, 5);
    assert.ok(drawn.every(([keep]) => keep > 0.6 && keep < 0.85));
    let n = 0;
    while (frame()) assert.ok(++n < 30);
    assert.ok(n > 3, "it does not let go with a jerk");
    assert.ok(drawn.at(-1)[0] < 0.1);
  }
});

test("a cut, or a picture taken out of the flow, is never mixed with the one before", () => {
  const { frame, drawn } = setup();
  const go = (c) => c.rotateY(0.004);
  for (let i = 0; i < 4; i++) frame(go);
  const n = drawn.length;
  for (const cut of [(c) => c.position.set(40, 3, 9), (c) => c.rotateY(1), (c) => ((c.fov = 25), c.updateProjectionMatrix())]) assert.equal(frame(cut), false);
  assert.equal(frame(go, 0), false);
  assert.equal(drawn.length, n);
  frame(go);
  assert.equal(drawn.length, n, "the first picture after a cut stands alone");
});

test("a place in the world is found where it was in the last picture", () => {
  const { s, cam, frame } = setup();
  frame((c) => c.rotateY(0.01));
  const before = new Matrix4().multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse);
  frame((c) => (c.rotateY(0.013), c.translateZ(-0.07), c.translateX(0.03)));
  const now = new Matrix4().multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse);
  for (const p of [[1, 0.5, -9], [-3, 2, -40], [0.4, -1, -3]]) {
    const at = new Vector3(...p).applyMatrix4(now), // where it is on the screen, and how deep
      was = new Vector4(at.x, at.y, at.z, 1).applyMatrix4(s.mat.uniforms.uTo.value),
      right = new Vector3(...p).applyMatrix4(before);
    assert.ok(Math.abs(was.x / was.w - right.x) < 1e-4 && Math.abs(was.y / was.w - right.y) < 1e-4);
  }
});

test("what stands on the hill is found again while the hill rises", () => {
  const { s, cam, frame } = setup();
  const tree = new Vector3(4, 1, -12), // where it stood before the hill got up
    lift = (y, nod) => G.uHill.value.makeRotationZ(nod).setPosition(0, y, 0);
  try {
    G.uHillOn.value = 1;
    lift(2, 0.01);
    frame((c) => c.rotateY(0.01));
    const before = tree.clone().applyMatrix4(G.uHill.value).project(cam);
    lift(2.1, 0.013);
    frame((c) => c.position.set(0, 0.1, 0));
    const at = tree.clone().applyMatrix4(G.uHill.value).project(cam),
      u = s.mat.uniforms,
      was = new Vector4(at.x, at.y, at.z, 1).applyMatrix4(u.uToHill.value),
      home = new Vector4(at.x, at.y, at.z, 1).applyMatrix4(u.uBase.value);
    assert.ok(Math.abs(was.x / was.w - before.x) < 1e-4 && Math.abs(was.y / was.w - before.y) < 1e-4);
    assert.ok(Math.hypot(home.x / home.w - tree.x, home.z / home.w - tree.z) < 0.01, "and it is known to belong to the hill");
  } finally {
    G.uHillOn.value = 0;
    G.uHill.value.identity();
  }
});

test("from one room straight into another: what was borrowed from the world outside finds its way back", async () => {
  const { Game } = await import("../src/game/game.js");
  const world = { light: "sun" },
    room = (name) => ({
      group: { visible: false },
      enter() {
        this.saved ??= world.light;
        world.light = name;
      },
      leave() {
        world.light = this.saved;
        this.saved = null;
      },
    }),
    g = Object.assign(Object.create(Game.prototype), {
      spaces: { island: { outside: true }, shop: { room: room("shop lamps") }, cellar: { room: room("candles") } },
      world: {},
      cam: {},
      player: {},
      engine: {},
      audio: { setRoom() {} },
      hook() {},
    });
  for (const [to, light] of [["shop", "shop lamps"], ["cellar", "candles"], ["shop", "shop lamps"], ["shop", "shop lamps"], ["island", "sun"], ["cellar", "candles"], ["island", "sun"]]) {
    g.setSpace(to);
    assert.equal(world.light, light, to);
    for (const k of ["shop", "cellar"]) assert.equal(g.spaces[k].room.group.visible, k === to);
  }
});
