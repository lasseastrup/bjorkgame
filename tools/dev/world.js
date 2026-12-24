import * as THREE from "three";
import { Engine } from "../../src/core/engine.js";
import { World } from "../../src/world/world.js";

const canvas = document.querySelector("#world");
const engine = new Engine(canvas);
const world = new World(engine);
const base = import.meta.env.BASE_URL;
await world.load(base);
let time = 0;
const focus = new THREE.Vector3(0, 24, 0);
engine.camera.position.set(0, 32, 40);
engine.camera.lookAt(0, 25, 0);
const dev = { engine, world, THREE, focus, frame(dt = 0.016) { time += dt; world.update(dt, time, focus); engine.render(dt); } };
window.dev = dev;
dev.frame();
dev.frame();
window.ready = true;
if (!new URLSearchParams(location.search).has("still")) { const loop = () => { dev.frame(); requestAnimationFrame(loop); }; loop(); }
