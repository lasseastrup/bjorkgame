// Pictures of the places Hulda's holes lead to: public/img/sted_<id>.webp, 288 x 288, taken in the game itself.
//
//   node tools/dev/places.mjs [forest beach …] [--sheet /tmp/s.jpg]
//
// Works through the screenshot service on :5198 (tools/dev/shotd.mjs; another PORT if you like) and starts one of its own
// when nobody answers there. Run it again when a place has changed.
import fs from "node:fs";
import net from "node:net";
import path from "node:path";
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../.."),
  SIZE = 288,
  MAX = 21000; // bytes

// The hour, where the camera stands and what it looks at (heights above the ground, or `true` last: above the sea), how far it is open
const VIEWS = {
  hjem: [11, [8.5, 2.6, 10], [-0.9, 3.7, -4], 40],
  hq: [10, [14.5, 1.7, 3.5], [11.4, 3.1, -10], 37],
  forest: [10.6, [-112, 1.3, 36], [-126, 3.0, 25], 42],
  meadow: [11, [88, 2.3, 110], [55, 4.4, 129], 25],
  beach: [14.6, [196, 1.9, 2], [189.2, 11, -46], 27, true],
  bog: [18.2, [121, 1.9, -87.5], [122, 2.1, -102], 38],
  mountain: [12.6, [-150, 60, -60], [-108, 46, -134], 38, true],
  dark: [22.6, [24, 1.8, -156], [13, 2.6, -172], 34],
};

// A story that is over: every land has its colours and its grass
const DONE = "prologue rug brush outside hill jul gave_1 gave_2 gave_3 gave_4 gave_5 gave_6 gave_7 blink hjerte bamse clue_heart post_box seen_forest for_met for_nuts for_helped bubble_told home_told seen_meadow mea_met mea_helped power_super rig_busk rig_stol rig_knap rig_told seen_beach bea_met clue_toes bea_helped bob_met power_glide fart_by inspected mail_nat seen_bog bog_met bog_helped prut_met power_prut seen_mountain mou_met fire_lit mou_helped fnug_met power_snow gate_told gate_open seen_dark stones horn_met horn_home_flown home_horn robbed giant_up sneeze reunited epilogue after_told bush_told free_told gate_shut",
  SAVE = JSON.stringify({ v: 2, name: "", done: Object.fromEntries(DONE.split(" ").map((k) => [k, true])), friends: Object.fromEntries("muffin mos sol boble prut fnug horn".split(" ").map((k) => [k, true])) });

/** Runs in the page of the game. */
async function shoot(dev, views, size, max) {
  const g = dev.game,
    e = dev.engine,
    st = dev.story;
  await st.rest;
  g.save.write = () => {};
  const S = (s) => dev.sim(s, { dt: 0.05 }),
    L = g.world.ground,
    out = {},
    c = document.createElement("canvas"),
    x = c.getContext("2d");
  c.width = c.height = size;
  S(3);
  st.greeted = 1;
  g.fast = true;
  S(12);
  g.fast = false;
  for (let k = 0; k < 60 && (g.cutscene || k < 3); k++) S(0.5);
  g.hush();
  g.lineQueue.length = 0;
  g.setSpace("island");
  g.allColour = g.skyColour = 1;
  g.allRate = 60;
  const { toadstool } = await import("/src/story/hunts/things.js");
  for (const [id, [hour, cam, look, fov, sea]] of Object.entries(views)) {
    const at = (p) => [p[0], p[1] + (sea ? (p === cam && id === "beach" ? L.heightAt(p[0], p[2]) : 0) : L.heightAt(p[0], p[2])), p[2]],
      a = at(cam),
      b = at(look),
      more = [];
    g.player.place(cam[0], cam[2], 0);
    g.hero.root.visible = g.muffin.actor.root.visible = false;
    g.mood.hour = hour;
    g.mood.snapLight = true;
    if (id === "forest")
      for (const [d, s, k] of [[5.2, -0.75, 0.8], [6.0, -1.75, 0.5], [4.6, 0.15, 0.3]]) {
        const w = Math.atan2(look[0] - cam[0], look[2] - cam[2]),
          m = toadstool(),
          px = cam[0] + Math.sin(w) * d - Math.cos(w) * s,
          pz = cam[2] + Math.cos(w) * d + Math.sin(w) * s;
        m.position.set(px, L.heightAt(px, pz) - 0.02, pz);
        m.scale.setScalar(k);
        g.root.add(m);
        more.push(m);
      }
    g.cam.cut(a, b, fov);
    S(1.4);
    for (let i = 0; i < 2; i++) {
      e.camera.position.set(...a);
      e.camera.lookAt(...b);
      e.camera.fov = fov;
      e.camera.updateProjectionMatrix();
      e.camera.updateMatrixWorld();
      dev.world.update(0, g.time, g.focus);
      e.render(0.016);
    }
    x.drawImage(e.canvas, 0, 0, size, size);
    for (const m of more) m.removeFromParent();
    let q = 0.9;
    do out[id] = c.toDataURL("image/webp", (q -= 0.04));
    while (out[id].length * 0.75 > max && q > 0.4);
  }
  return out;
}

const args = process.argv.slice(2),
  s = args.indexOf("--sheet"),
  sheet = s >= 0 ? args.splice(s, 2)[1] : null,
  names = args.length ? args : Object.keys(VIEWS);
let port = +(process.env.PORT || 5198),
  own = null;
const answers = (p) => new Promise((ok) => net.connect(p, "127.0.0.1").on("connect", function () { this.end(), ok(true); }).on("error", () => ok(false)));
if (!(await answers(port))) {
  own = spawn(process.execPath, [path.join(ROOT, "tools/dev/shotd.mjs")], { cwd: ROOT, env: { ...process.env, PORT: port }, stdio: ["ignore", "pipe", "inherit"] });
  await new Promise((ok, no) => {
    own.stdout.on("data", (d) => /ready/.test(d) && ok());
    own.on("exit", (c) => no(new Error(`The screenshot service stopped (${c})`)));
  });
}
try {
  const views = Object.fromEntries(names.map((n) => [n, VIEWS[n]])),
    size = { w: SIZE * 2, h: SIZE * 2 },
    ask = async (o) => (await fetch(`http://127.0.0.1:${port}`, { method: "POST", body: JSON.stringify({ page: "places", url: "?still&play&q=high", ...o }) })).json();
  await ask({ fresh: true, ...size, js: `localStorage.setItem("bjorkgame.pote-og-magi.v2", ${JSON.stringify(SAVE)})` });
  const r = await ask({ reload: true, js: `return (${shoot.toString()})(dev, ${JSON.stringify(views)}, ${SIZE}, ${MAX})` });
  if (!r.value) throw new Error(r.error ?? "no pictures");
  for (const [id, url] of Object.entries(r.value)) {
    const data = Buffer.from(url.split(",")[1], "base64");
    fs.writeFileSync(path.join(ROOT, `public/img/sted_${id}.webp`), data);
    console.log(id.padEnd(9), (data.length / 1024).toFixed(1), "KB");
  }
  if (sheet) {
    const js = `const l=${JSON.stringify(Object.values(r.value))}; const c=document.createElement('canvas'); c.width=${SIZE}*4; c.height=${SIZE}*Math.ceil(l.length/4); const x=c.getContext('2d'); let i=0; for(const u of l){ const m=new Image(); m.src=u; await m.decode(); x.drawImage(m,(i%4)*${SIZE},((i/4)|0)*${SIZE}); i++; } return c.toDataURL('image/jpeg',.9)`,
      q = await ask({ js });
    fs.writeFileSync(sheet, Buffer.from(q.value.split(",")[1], "base64"));
  }
} finally {
  own?.kill();
}
