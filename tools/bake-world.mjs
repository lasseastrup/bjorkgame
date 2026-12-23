// Bakes the island maps to public/world/island.bin (deflated) so phones never have to.
// Layout: JSON header length (u32) + JSON header + raw sections.
import { deflateSync } from "node:zlib";
import { mkdirSync, writeFileSync } from "node:fs";
import { bakeWorld } from "../src/world/map.js";
const t = Date.now();
const w = bakeWorld();
const N = w.height.length;
// Heights as 16-bit, delta-coded along rows so they deflate well. 1 unit = 4 mm.
const q = new Int16Array(N);
let min = 1e9,
  max = -1e9;
for (const h of w.height) {
  min = Math.min(min, h);
  max = Math.max(max, h);
}
let prev = 0;
for (let i = 0; i < N; i++) {
  if (i % w.res === 0) prev = 0;
  const v = Math.round(w.height[i] * 250);
  q[i] = v - prev;
  prev = v;
}
const plane = (a, n) => {
  // Store channels separately: much better compression than interleaved.
  const out = new Uint8Array(a.length);
  const m = a.length / n;
  for (let c = 0; c < n; c++) for (let i = 0; i < m; i++) out[c * m + i] = a[i * n + c];
  return out;
};
const sections = { height: new Uint8Array(q.buffer), A: plane(w.A, 4), B: plane(w.B, 4), colour: plane(w.colour, 4) };
const head = { res: w.res, cres: w.cres, sections: {} };
let off = 0;
for (const k in sections) {
  head.sections[k] = [off, sections[k].length];
  off += sections[k].length;
}
const hj = Buffer.from(JSON.stringify(head));
const len = Buffer.alloc(4);
len.writeUInt32LE(hj.length);
const raw = Buffer.concat([len, hj, ...Object.values(sections).map((s) => Buffer.from(s.buffer, s.byteOffset, s.byteLength))]);
const z = deflateSync(raw, { level: 9 });
mkdirSync("public/world", { recursive: true });
writeFileSync("public/world/island.bin", z);
console.log(`island.bin ${(z.length / 1e6).toFixed(2)} MB, heights ${min.toFixed(1)}..${max.toFixed(1)}, ${Date.now() - t} ms`);
