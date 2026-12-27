// Takes Mormor's three old photographs inside the game: house.jpg, boy.jpg and hill.jpg. The fourth, catcher.jpg, is the
// one on the wall of the headquarters: whoever caught the first monster.
//
//   node tools/dev/shotd.mjs &                                  the screenshot service, on :5198 (or PORT)
//   node tools/rooms/photographs.mjs /tmp/shots [boy]           the pictures, in colour (or only one of them)
//   python3 tools/rooms/photographs.py /tmp/shots               develops them into public/tex/old_photos.webp
//   python3 tools/rooms/hqart.py /tmp/shots                     and the fourth into public/tex/hq_art.webp
//
// Everything in them is the island itself: a bathing hut plays the first house on the hill, and the hero
// plays both the girl and the boy.
import fs from "node:fs";
import path from "node:path";

const out = path.resolve(process.argv[2] ?? "photographs"),
  port = process.env.PORT ?? 5198;
fs.mkdirSync(out, { recursive: true });

const stage = /* js */ `
  await dev.story.rest;
  const g = dev.game, at = g.story.place.at, y = 24, { prop } = await import("/src/world/props.js");
  g.hush();
  g.story.main?.cancel(); // a new game would tell its own story, in its own light
  g.setSpace("island");
  Object.assign(g, { allColour: 1, allRate: 60, skyColour: 1 });
  // An empty island: no shop, no Christmas, nobody at home
  for (const k of ["shop", "christmas_tree", "snowman", "present0", "present1", "present2", "mailbox", "flagpole", "well"]) at[k]?.place(0, -400, 0, 0, 1);
  for (const b of g.bodies) { b.hidden = true; b.actor && (b.actor.shown = false); b.brain = null; }
  g.hero.shown = false;
  g.muffin.mode = "stay";
  const mk = async (n, ...a) => { const p = await prop(n, dev.engine, {}); p.place(...a); p.add(g.world.scene); };
  const child = async (look, x, z, yaw, py = null) => {
    const b = await g.bring("old", { model: "hero", space: "island", actor: { look } });
    b.place(x, z, yaw, py, "island");
    b.held = py != null;
    b.actor.shown = true;
    b.actor.feel("joy");
    return b;
  };
  const light = async (x, z, hour) => { // the game knows where we are after a second; only then does it take the light at its word
    g.player.place(x, z, 0);
    g.mood.hour = hour;
    for (const s of [1.2, 0.3]) { await dev.sim(s, { dt: 1 / 30 }); g.mood.snapLight = true; }
    await dev.sim(0.3, { dt: 1 / 30 });
  };
  const take = async (who, how, cam, then) => {
    g.cam.cut(...cam, 0);
    await dev.sim(0.4, { dt: 1 / 30 });
    who.actor.gesture(how, { hold: true });
    await dev.sim(then, { dt: 1 / 30 });
    g.hush();
    dev.engine.farDirty = true;
    for (let i = 0; i < 3; i++) dev.engine.render(0.016);
    return dev.engine.canvas.toDataURL("image/jpeg", 0.96);
  };
  const GIRL = { style: "long", outfit: "#c9584e", hair: "#7a4a2a", skin: "#efc09b", hat: null };
  const BOY = { style: "short", outfit: "#4f97cf", hair: "#b5502a", skin: "#f2c6a2", hat: null };
`;
const PICTURES = {
  house: [1024, 768, /* js */ `
    await light(3, 9, 15.6);
    await mk("beach_hut", -0.1, y, -2.6, 0.14, 1.12);
    await mk("wheelbarrow", -2, y, -0.3, 2.5, 1);
    await mk("crate", 2.35, y, -2.1, 0.3, 0.9);
    await mk("bucket", 1.95, y, -0.6, 0.3, 1);
    return take(await child(GIRL, 1, 0.35, 0.1, 24), "cheer", [[0.55, y + 1, 4.7], [0.2, y + 1.2, -2], 42], 0.75);`],
  hill: [1152, 768, /* js */ `
    await light(56, 6, 8);
    await mk("beach_hut", 17, g.world.ground.heightAt(17, 1) - 0.62, 0.5, 1.5, 1.7);
    return take(await child(GIRL, 41.6, -4.4, 1.3), "wave", [[69, 13.4, 8], [23, 16.6, 1.2], 37], 0.7);`],
  // In front of the white gable by the lighthouse, in the evening sun. The shadow is laid on in the darkroom.
  boy: [768, 1024, /* js */ `
    const n = [-0.83, 0.56], s = [n[1], -n[0]], pt = (a, b) => [190 + n[0] * a + s[0] * b, -46 + n[1] * a + s[1] * b], wall = 5.3, y0 = 6.2;
    await light(...pt(7, 0), 18.9);
    const p = pt(wall + 0.95, -0.72), c = pt(wall + 4.6, -0.35), t = pt(wall, 0), b = await child(BOY, ...p, Math.atan2(n[0], n[1]) + 0.12);
    b.actor.lookAt(() => ({ x: c[0] + s[0] * 2.2, y: y0 + 3.2, z: c[1] + s[1] * 2.2 }));
    return take(b, "cheer", [[c[0], y0 + 1.15, c[1]], [t[0], y0 + 1.32, t[1]], 34], 0.6);`], // upright windows see a third more than this number says
  // The same girl, with the cape that lies in the trunk, a net, and a muffin behind her that is a little too big
  catcher: [800, 1024, /* js */ `
    const { KIDS } = await import("/src/content/catchers.js"), { Gear } = await import("/src/actors/kids.js"), { item, hold } = await import("/src/game/items.js"), door = g.story.place.spot("hq", "mat");
    KIDS.old = { look: GIRL, gear: ["net"], cape: true };
    await light(door.x, door.z + 3, 15.2);
    for (const k of ["shop", "flagpole"]) at[k]?.place(0, -400, 0, 0, 1);
    const b = await g.bring("old", { model: "kid", space: "island", actor: { look: GIRL } }), a = b.actor, x = door.x - 0.12, z = door.z + 0.95;
    new Gear(g, a, "old");
    b.place(x, z, 0.02, null, "island");
    a.shown = true;
    a.feel("proud");
    hold(g, item("muffin", 0.9), { joint: "handL", at: [0.01, -0.03, 0.05], actor: a });
    a.hand("L", () => b.pos.clone().set(x + 0.2, b.pos.y + 0.56, z + 0.27));
    a.hand("R", () => b.pos.clone().set(x - 0.2, b.pos.y + 0.38, z + 0.12));
    a.lookAt(() => ({ x: x - 0.1, y: b.pos.y + 0.95, z: z + 4 }));
    return take(b, "none", [[x - 0.12, b.pos.y + 0.78, z + 2.5], [x + 0.02, b.pos.y + 0.8, z], 31], 1.2);`],
};
for (const [name, [w, h, js]] of Object.entries(PICTURES)) {
  if (process.argv[3] && process.argv[3] !== name) continue;
  const r = await fetch(`http://localhost:${port}`, { method: "POST", body: JSON.stringify({ page: "photographs", url: "?still&q=high&play", w, h, reload: true, js: stage + js }) }).then((a) => a.json());
  if (!r.value) throw new Error(`${name}: ${r.error ?? JSON.stringify(r.logs)}`);
  fs.writeFileSync(path.join(out, `${name}.jpg`), Buffer.from(r.value.split(",")[1], "base64"));
  console.log(path.join(out, `${name}.jpg`));
}
