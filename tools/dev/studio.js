// A photo studio for characters: /tools/dev/studio.html
import * as THREE from "three";
import { Engine } from "../../src/core/engine.js";
import { Sky } from "../../src/render/sky.js";
import { loadTexture } from "../../src/world/world.js";
import { shader, G } from "../../src/render/globals.js";
import * as rig from "../../src/actors/rig.js";
import { cast } from "../../src/actors/cast.js";
import "../../src/actors/kids.js";
import "../../src/actors/small.js";
const engine = new Engine(document.querySelector("#world"));
const one = (r, g = 0, b = 0, a = 255) => { const t = new THREE.DataTexture(new Uint8Array([r, g, b, a]), 1, 1); t.needsUpdate = true; return t; };
G.uRestore.value = one(255);
G.uHeightTex.value = one(0);
const [cloudsA, cloudsB] = await Promise.all(["clouds_a", "clouds_b"].map((n) => loadTexture(`/tex/${n}.webp`)));
const sky = new Sky(engine.scene, { cloudsA, cloudsB });
sky.fogDensity = 0.0005;
G.uCloudShade.value = 0;
const floor = new THREE.Mesh(new THREE.CircleGeometry(60, 64).rotateX(-Math.PI / 2), shader({
  vertex: `varying vec3 vW; void main(){ vW = position; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }`,
  fragment: `varying vec3 vW; uniform vec3 uFloor; void main(){ vec3 n = vec3(0.0, 1.0, 0.0); float g = texture2D(uNoise, vW.xz * 0.4).r; vec3 c = storyLight(uFloor * (0.9 + 0.2 * g), n, normalize(cameraPosition - vW), vW, 1.0, sunShadow(vW, n), 0.0, vec3(0.0), 0.0); gl_FragColor = vec4(applyFog(c, vW), 1.0); }`,
  uniforms: { uFloor: { value: new THREE.Color("#8fb46a") } } }));
engine.scene.add(floor);
let time = 0;
const dev = {
  THREE, engine, sky, floor, G, rig, actors: [],
  sun(az, el) { sky.apply(0); G.uSunDir.value.set(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el)); },
  az: 0.7, el: 0.75, hour: 10,
  frame(dt = 0.016) {
    time += dt; G.uTime.value = time; sky.setHour(dev.hour); sky.apply(dt); G.uCloudShade.value = 0;
    G.uSunDir.value.set(Math.sin(dev.az) * Math.cos(dev.el), Math.sin(dev.el), Math.cos(dev.az) * Math.cos(dev.el));
    for (const a of dev.actors) a(dt);
    engine.near.userData.half = dev.half ?? 3; const c = engine.near.shadow.camera; c.left = c.bottom = -(dev.half ?? 3); c.right = c.top = dev.half ?? 3; c.updateProjectionMatrix();
    engine.post.u.uAllColour.value = 1;
    engine.render(dt);
  },
  run(s, dt = 1 / 30) { for (let t = 0; t < s; t += dt) { time += dt; G.uTime.value = time; for (const a of dev.actors) a(dt); } dev.frame(0.001); },
  view(yaw, pitch, dist, ty = 0.5, fov = 28, tx = 0, tz = 0) { const c = engine.camera; c.fov = fov; c.updateProjectionMatrix(); c.position.set(tx + Math.sin(yaw) * Math.cos(pitch) * dist, ty + Math.sin(pitch) * dist, tz + Math.cos(yaw) * Math.cos(pitch) * dist); c.lookAt(tx, ty, tz); engine.focus?.set?.(tx, 0, tz); },
};
// A film strip: n frames in one picture. step(i) advances the action.
dev.strip = (cols, rows, step, w = 300, h = 300) => {
  const c = document.createElement("canvas"); c.width = cols * w; c.height = rows * h; const x = c.getContext("2d"), src = engine.renderer.domElement;
  for (let i = 0; i < cols * rows; i++) { step(i); dev.frame(0.0001); const s = Math.min(src.width / w, src.height / h), sw = w * s, sh = h * s; x.drawImage(src, (src.width - sw) / 2, (src.height - sh) / 2, sw, sh, (i % cols) * w, Math.floor(i / cols) * h, w, h); }
  c.style.cssText = "position:fixed;left:0;top:0;width:100vw;height:auto;z-index:9"; document.querySelector("#strip")?.remove(); c.id = "strip"; document.body.append(c);
};
dev.unstrip = () => document.querySelector("#strip")?.remove();
dev.tick = (s, dt = 1 / 60) => { for (let t = 0; t < s - 1e-6; t += dt) { time += dt; G.uTime.value = time; for (const a of dev.actors) a(dt); } };
dev.cast = async (name, opts) => { const a = (await cast(name, engine.q, opts)).add(engine.scene); dev.actors.push((dt) => a.update(dt)); return a; };
window.dev = dev;
dev.view(0.5, 0.15, 6);
dev.frame(); dev.frame();
window.ready = true;
