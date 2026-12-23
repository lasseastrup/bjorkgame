// A place to look at the rooms: /tools/dev/rooms.html?room=shop|cellar
import * as THREE from "three";
import { Engine } from "../../src/core/engine.js";
import { G } from "../../src/render/globals.js";
import { Room } from "../../src/world/rooms.js";
import { cast } from "../../src/actors/cast.js";
const engine = new Engine(document.querySelector("#world"));
const one = (r) => { const t = new THREE.DataTexture(new Uint8Array([r, r, r, 255]), 1, 1); t.needsUpdate = true; return t; };
G.uRestore.value = one(255);
G.uHeightTex.value = one(0);
const name = new URLSearchParams(location.search).get("room") ?? "shop";
const room = await Room.load(name, engine, "/");
engine.scene.add(room.group);
room.enter();
const o = room.origin;
let time = 0;
const dev = {
  THREE, engine, room, G, actors: [], hour: 10, focus: new THREE.Vector3().copy(o),
  step(dt) { time += dt; G.uTime.value = time; for (const a of dev.actors) a.update(dt); room.hourNow = dev.hour; room.light(dt, dev.hour, dev.hour > 20.8 || dev.hour < 5.2 ? 1 : 0); room.update(dt, time, dev.focus); },
  frame(dt = 0.016) { dev.step(dt); engine.render(dt); return engine.renderer.info.render; },
  tick(s, dt = 1 / 30) { for (let t = 0; t < s - 1e-6; t += dt) dev.step(dt); },
  /** Look at a point of the room (room coordinates). */
  view(yaw, pitch, dist, tx = 0, ty = 0.8, tz = 0, fov = 40) { const c = engine.camera; c.fov = fov; c.updateProjectionMatrix(); c.position.set(o.x + tx + Math.sin(yaw) * Math.cos(pitch) * dist, ty + Math.sin(pitch) * dist, o.z + tz + Math.cos(yaw) * Math.cos(pitch) * dist); c.lookAt(o.x + tx, ty, o.z + tz); },
  /** The camera of the game, following somebody. */
  follow(p) { const k = room.camera; dev.focus.copy(p); dev.view(k.yaw, k.pitch, k.dist, p.x - o.x, p.y + k.height, p.z - o.z, k.fov); },
  async cast(n, x = 0, z = 0, yaw = 0, y = 0, opts) { const a = (await cast(n, engine.q, opts)).add(engine.scene); a.place(o.x + x, y, o.z + z, yaw); dev.actors.push(a); return a; },
  /** Several pictures at once: every function sets something up, then the view is drawn into its cell. */
  sheet(cols, list, settle = 0.3) {
    const c = engine.canvas, rows = Math.ceil(list.length / cols), W = innerWidth, H = innerHeight, w = Math.floor(W / cols), h = Math.floor(H / rows);
    let o = document.querySelector("#sheet");
    if (!o) { o = document.createElement("canvas"); o.id = "sheet"; o.style.cssText = "position:fixed;inset:0;z-index:9"; document.body.append(o); }
    o.width = W; o.height = H;
    const x = o.getContext("2d");
    c.style.width = `${w}px`; c.style.height = `${h}px`;
    engine.resize(true);
    list.forEach((f, i) => { f(); if (settle) dev.tick(settle, 0.05); dev.frame(); x.drawImage(c, (i % cols) * w, Math.floor(i / cols) * h, w, h); });
    c.style.width = "100vw"; c.style.height = "100vh";
    dev.sheeted = true;
  },
  put(a, spot) { const s = room.spot(spot); a.place(s.x, s.y, s.z, s.yaw); return a; },
};
window.dev = dev;
[dev.hero, dev.muffin] = await Promise.all([dev.cast("hero", 0.3, 0.6, 0.3), dev.cast("muffin", -0.5, 0.9, 0.5)]);
dev.follow(dev.hero.pos);
dev.tick(0.4);
dev.frame();
dev.frame();
window.ready = true;
