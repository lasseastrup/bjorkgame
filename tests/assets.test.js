import test from "node:test";
import assert from "node:assert/strict";
import { readFile, stat } from "node:fs/promises";
import { resolve } from "node:path";

test("all downloaded glTF buffers and textures are bundled for offline asset loading", async () => {
  for (const name of [
    "fern_02",
    "periwinkle_plant",
    "rock_moss_set_01",
    "tree_stump_01",
  ]) {
    const directory = resolve("public/models", name);
    const model = JSON.parse(
      await readFile(resolve(directory, "model.gltf"), "utf8"),
    );
    for (const entry of [...model.buffers, ...model.images]) {
      assert.ok(
        entry.uri && !/^https?:/.test(entry.uri),
        "Models must not depend on third-party hosts",
      );
      const file = await stat(resolve(directory, entry.uri));
      assert.ok(file.size > 0);
      if (entry.byteLength) assert.equal(file.size, entry.byteLength);
    }
  }
});
