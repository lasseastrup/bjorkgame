// The weather: what a shower is made of, and that the puddles the child can jump into are the ones that are drawn.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { SHOWERS } from "../src/game/weather.js";
import { G, makeNoiseTexture } from "../src/render/globals.js";
import { Ground } from "../src/world/ground.js";

const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url));

test("it can rain, it can rain while the sun shines, and it always stops again", () => {
  const rain = SHOWERS.regn.flatMap(([w]) => w),
    both = SHOWERS.begge.flatMap(([w]) => w);
  assert.ok(rain.every((w) => w.rain && !w.bow && !w.open), "only rain");
  assert.ok(both.every((w) => w.bow && w.open), "sun all the way, and a rainbow");
  assert.ok(both[0].rain > 0 && both.at(-1).rain === 0, "the rainbow stays for a while when the rain has gone");
  for (const [name, steps] of Object.entries(SHOWERS)) {
    const longest = steps.reduce((t, [, , to]) => t + to, 0);
    assert.ok(longest < 180, `${name} lasts ${longest} seconds: a child would get tired of it`);
    for (const [w, from, to] of steps) assert.ok(from <= to && (!w.bow || w.open), name);
  }
});

test("there are puddles on the paths, none on the grass, and none when it is dry", () => {
  G.uNoise.value = makeNoiseTexture();
  const b = read("public/world/island.bin"),
    land = new Ground(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength));
  let path = 0,
    pools = 0;
  for (let x = -120; x < 140; x += 1.5)
    for (let z = -60; z < 140; z += 1.5) {
      const k = land.puddleAt(x, z, 1);
      assert.equal(land.puddleAt(x, z, 0), 0);
      if (land.path(x, z) < 0.2) assert.equal(k, 0, `a puddle in the grass at ${x}, ${z}`);
      else if (land.path(x, z) > 0.6 && land.slopeAt(x, z) < 0.3) path++, (pools += k > 0.5 ? 1 : 0);
    }
  assert.ok(pools / path > 0.1 && pools / path < 0.45, `${Math.round((100 * pools) / path)} % of the paths are under water`);
});

test("shader and feet mean the same puddles", () => {
  const glsl = read("src/render/terrain.js").toString(),
    js = read("src/world/ground.js").toString(),
    [, scale, off, dry, wet] = glsl.match(/xz \* ([\d.]+) \+ ([\d.]+)\)\.r - mix\(([\d.]+), ([\d.]+), uRain\.y\)/);
  for (const n of [`x * ${scale} + ${off}`, `z * ${scale} + ${off}`, `lerp(${+dry}, ${+wet}, wet)`]) assert.ok(js.includes(n), n);
});
