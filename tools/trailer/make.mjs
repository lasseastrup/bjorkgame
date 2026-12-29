// The whole trailer, from the game to the finished film. What is already there is not made again, so it can be stopped and
// started as one likes. Filming takes most of the time: about four seconds a picture without a graphics card, 4300 pictures.
//
//   node tools/trailer/make.mjs                    → WORK/pote-og-magi.mp4
//   node tools/trailer/make.mjs --again b6,c2      film these clips once more
//   node tools/trailer/make.mjs --jobs 3           three cameras at a time (otherwise two)
//   node tools/trailer/make.mjs --list             only tell what is missing
//   node tools/trailer/make.mjs --sound            mix the sound again and put it under the film that is there
//   node tools/trailer/make.mjs --patch 962-1022   put these pictures of the film together again (a new label, say), and leave the rest
//
// It needs ffmpeg, a Python with numpy, scipy and Pillow (PYTHON=…), and for the music what tools/audio/music needs (VSCO_DIR=…).
import { execFileSync, spawn } from "node:child_process";
import { createWriteStream, existsSync, mkdirSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { cpus } from "node:os";
import { join } from "node:path";
import { EDIT, HERE, PYTHON, ROOT, WORK } from "./where.mjs";

const A = process.argv.slice(2), opt = (k, d) => (A.includes("--" + k) ? A[A.indexOf("--" + k) + 1] : d);

/** One line is one run of the camera: which shot, which clips of it, how good, and what else it has to know. */
const RUNS = [
  ["a", "a1 a3", "ultra", "--save", "fresh"],
  ["a", "a4a a4b a4c a5", "ultra", "--save", "fresh"],
  ["a6", "a6a a6b", "high", "--save", "fresh"],
  ["b0", "b0p b0a b0b b0c", "ultra"],
  ["b1", "b1", "ultra"],
  ["b1", "b2 b3", "high"],
  ["b2", "b4 b5", "high"],
  ["b2", "b6 b7a b7b", "high"],
  ["c1", "c1 c2 c3 c5 c4 c6", "high"],
  ["c2", "c7a c7b c7c c7d", "high"],
  ["c2", "c8", "high"],
  ["c2", "c9", "high"],
  ["d0", "d0b d0c", "high"],
  ["d1", "d1 d2 d3", "high"],
  ["d1", "d4 d5 d6", "high"],
  ["d1", "d7 d8", "high"],
  ["d1", "d9", "high"],
  ["e1", "e1a e1b e1c e1d", "high"],
  ["e2", "e2a e2b", "ultra"],
  ["e2", "e2c e2d", "ultra"],
  ["e3", "e3a e3b", "high", "--date", "2026-12-24"],
  ["e4", "e4", "high"],
  ["f", "f", "high"],
  ["m", "m1 m2b m3", "high"],
  ["m", "m4 m5b m6 m7", "high"],
];

const run = (what, cmd, args, env = {}) =>
  new Promise((ok, no) => {
    mkdirSync(`${WORK}/logs`, { recursive: true });
    const t = Date.now(), log = `${WORK}/logs/${what.replace(/\W+/g, "_")}.log`, out = createWriteStream(log), p = spawn(cmd, args, { cwd: ROOT, env: { ...process.env, TRAILER: WORK, ...env } });
    p.stdout.pipe(out), p.stderr.pipe(out);
    p.on("error", no);
    p.on("exit", (c) => (console.log(`${c ? "FAILED " : "done   "} ${what}, ${((Date.now() - t) / 60000).toFixed(1)} min${c ? `: see ${log}` : ""}`), c ? no(new Error(what)) : ok()));
  });
const together = async (n, tasks) => Promise.all(Array.from({ length: n }, async () => { for (let t; (t = tasks.shift()); ) await t(); }));

const FILM = `${WORK}/pote-og-magi.mp4`;
/** The sound under the pictures. */
const lay = (what, ...pictures) => run(what, "ffmpeg", ["-v", "error", "-y", ...pictures, "-i", `${WORK}/sound.wav`, "-map", "0:v", "-map", "1:a", "-c:v", "copy", "-c:a", "aac", "-b:a", "256k", "-movflags", "+faststart", "-metadata", "title=Pote & Magi", "-metadata:s:a:0", "language=dan", `${WORK}/joined.mp4`]).then(() => renameSync(`${WORK}/joined.mp4`, FILM));

if (A.includes("--sound")) {
  await run("sound", PYTHON, [join(HERE, "mix.py")]);
  await lay("new sound", "-i", FILM);
  process.exit();
}

const compose = (what, to, a, b) => run(what, PYTHON, [join(HERE, "comp.py"), to, `${a}`, `${b}`, "--crf", opt("crf", "17"), "--preset", "slow"]);
const list = (files) => (writeFileSync(`${WORK}/parts.txt`, files.map((f) => `file '${f}'\n`).join("")), ["-f", "concat", "-safe", "0", "-i", `${WORK}/parts.txt`]);

if (A.includes("--patch")) {
  // the film can be cut without loss wherever a whole picture is stored: at every cut, and every two seconds
  const keys = execFileSync("ffprobe", ["-v", "error", "-select_streams", "v", "-show_entries", "packet=pts_time,flags", "-of", "csv=p=0", FILM], { encoding: "utf8", maxBuffer: 1e8 })
    .split("\n").filter((l) => l.includes("K")).map((l) => Math.round(parseFloat(l) * 30)).sort((a, b) => a - b);
  const want = opt("patch").split(",").map((r) => r.split("-").map(Number)).map(([a, b]) => [keys.findLast((k) => k <= a), keys.find((k) => k >= b) ?? EDIT.end]);
  const at = [...new Set(want.flat())].filter((f) => f > 0 && f < EDIT.end).sort((a, b) => a - b), edges = [0, ...at, EDIT.end], piece = (i) => `${WORK}/piece_${i}.mp4`;
  await run("words", "node", [join(HERE, "titles.mjs")]);
  await run("cut up", "ffmpeg", ["-v", "error", "-y", "-i", FILM, "-map", "0:v", "-c", "copy", "-f", "segment", "-segment_frames", at.join(","), "-reset_timestamps", "1", `${WORK}/piece_%d.mp4`]);
  await together(3, at.concat(EDIT.end).map((b, i) => [i, edges[i], b]).filter(([, a, b]) => want.some(([p, q]) => a >= p && b <= q)).map(([i, a, b]) => () => compose(`pictures ${a} to ${b}`, piece(i), a, b)));
  await run("sound", PYTHON, [join(HERE, "mix.py")]);
  await lay("join", ...list(edges.slice(1).map((_, i) => piece(i))));
  edges.slice(1).forEach((_, i) => rmSync(piece(i)));
  process.exit();
}

// 1. the pictures
const need = Object.fromEntries(EDIT.cuts.filter((c) => c.name).map((c) => [c.name, c.need])), again = (opt("again", "") || "").split(",");
const missing = (clip) => { const [a, b] = need[clip], gone = []; for (let i = a; i < b; i++) if (again.includes(clip) || !existsSync(`${WORK}/full/${clip}/${String(i).padStart(5, "0")}.jpg`)) gone.push(i); return gone; };
const lost = Object.keys(need).filter((n) => !RUNS.some((r) => r[1].split(" ").includes(n)));
if (lost.length) throw new Error(`nobody films ${lost}`);
const films = RUNS.map(([shot, clips, q, ...more]) => ({ shot, q, more, cut: clips.split(" ").map((c) => [c, missing(c)]).filter(([, m]) => m.length).map(([c, m]) => `${c}:${m[0]}-${m.at(-1) + 1}`) })).filter((f) => f.cut.length);
for (const f of films) console.log("to film", f.shot, f.cut.join(" "));
if (A.includes("--list")) process.exit();
await together(+opt("jobs", 2), films.map((f) => () => run(`film ${f.shot} ${f.cut.map((c) => c.split(":")[0]).join(" ")}`, "node", [join(HERE, "film.mjs"), f.shot, "--cut", f.cut.join(","), "--q", f.q, ...f.more])));

// 2. the music, the written words, the sound
for (const k of "abcdef") if (!existsSync(`${WORK}/mcache/mix/trailer_${k}.wav`)) await run(`music ${k}`, PYTHON, [`${ROOT}/tools/audio/music/render.py`, `trailer_${k}`], { MUSIC_CACHE: `${WORK}/mcache`, MUSIC_OUT: `${WORK}/mout` });
await run("words", "node", [join(HERE, "titles.mjs")]);
await run("sound", PYTHON, [join(HERE, "mix.py")]);

// 3. the film: put together in as many parts as there are heads in the computer, then joined, and the sound laid under it
const parts = Math.max(1, Math.min(6, cpus().length - 1)), name = (i) => `${WORK}/part_${i}.mp4`, edge = (i) => (i === parts ? EDIT.end : Math.round((EDIT.end * i) / parts / 60) * 60);
await together(parts, Array.from({ length: parts }, (_, i) => () => compose(`part ${i}`, name(i), edge(i), edge(i + 1))));
await lay("join", ...list(Array.from({ length: parts }, (_, i) => name(i))));
for (let i = 0; i < parts; i++) rmSync(name(i));
console.log(FILM);
