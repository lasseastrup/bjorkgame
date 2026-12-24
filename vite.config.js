import { createHash } from "node:crypto";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { defineConfig } from "vite";

const PUBLIC = new URL("./public/", import.meta.url).pathname;

/** Every file the game may ask for by name, with a stamp made from what is in it. */
function stamps() {
  const out = {};
  (function walk(dir) {
    for (const f of readdirSync(join(PUBLIC, dir))) {
      const p = dir ? `${dir}/${f}` : f;
      if (statSync(join(PUBLIC, p)).isDirectory()) walk(p);
      else if (dir && !p.startsWith("icons/")) out[p] = createHash("sha256").update(readFileSync(join(PUBLIC, p))).digest("base64url").slice(0, 8);
    }
  })("");
  return out;
}
/** The list of everything that is needed to play without a net (see src/core/offline.js). */
const offline = (files) => ({
  name: "offline-list",
  generateBundle(_, bundle) {
    const size = (o) => Buffer.byteLength(o.code ?? o.source),
      spare = /\.(map|woff)$|-(cyrillic|vietnamese|greek)/, // old browsers and other alphabets
      list = Object.values(bundle).filter((o) => o.fileName.startsWith("assets/") && !spare.test(o.fileName)).map((o) => [o.fileName, size(o)]);
    for (const p in files) list.push([`${p}?v=${files[p]}`, statSync(join(PUBLIC, p)).size]);
    list.unshift(["", statSync(new URL("./index.html", import.meta.url)).size]); // the page itself
    this.emitFile({ type: "asset", fileName: "offline.json", source: JSON.stringify(list) });
  },
});

export default defineConfig(({ command }) => {
  const files = command === "build" ? stamps() : {};
  return {
    define: { __FILES__: JSON.stringify(files) },
    plugins: [offline(files)],
    build: {
      target: "es2022",
      assetsInlineLimit: 0,
      chunkSizeWarningLimit: 4000,
      // One file with everything in it: a new version takes the old files away, and somebody may be in the middle of the story
      rolldownOptions: { output: { codeSplitting: false } },
    },
  };
});
