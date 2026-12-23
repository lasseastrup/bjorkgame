// Quick check of the whole program without a browser: do all imports exist?   node tools/dev/check.mjs
import { rolldown } from "rolldown";
const b = await rolldown({
  input: "src/main.js",
  external: [/\.css$/],
  plugins: [{ name: "css", load: (id) => (id.endsWith(".css") ? "" : null) }],
  onLog(level, log) {
    if (level === "warn" && !/EVAL|CIRCULAR|INEFFECTIVE/.test(log.code ?? "")) console.log(level, log.message?.slice(0, 600));
  },
});
const r = await b.generate({ format: "esm" });
console.log("ok", (r.output[0].code.length / 1e6).toFixed(2), "MB");
process.exit(0);
