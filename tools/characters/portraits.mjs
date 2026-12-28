// Portraits of the cast for the interface: public/img/<who>.webp, 384 x 384, with real transparency.
//
//   node tools/characters/portraits.mjs                everybody whose model exists
//   node tools/characters/portraits.mjs horn sol       only these
//   node tools/characters/portraits.mjs --sheet /tmp/s.png [names]   and a contact sheet of all pictures
//   node tools/characters/portraits.mjs --draft --out /tmp/x [names] quick and rough, somewhere else
//
// Works through the screenshot service on :5198 (tools/dev/shotd.mjs; another PORT if you like) and starts
// one of its own when nobody answers there. Nothing is painted by hand: run it again whenever a model has
// changed. All of them take about eight minutes on four slow cores without a graphics card.
import fs from "node:fs";
import net from "node:net";
import path from "node:path";
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";
import { VOICES } from "../../src/content/lines.js";
import { KIDS } from "../../src/content/catchers.js";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const SIZE = 384,
  MAX_BYTES = 25000;

/**
 * How everybody sits for the picture.
 *   turn, tilt   degrees between nose and camera, and how far the camera looks down (+) or up (-)
 *   at, size     the middle of the picture: [joint, x, y, z], metres from that joint in the resting figure;
 *                and how many metres fit from edge to edge
 *   mood         by name, or the values of one (see MOODS in src/actors/rig.js)
 *   opts, props  what the class gets when it is made (colours, kind); properties to set afterwards
 *   joints       (j, a) => {}: a last touch to the joints, in every frame, after all acting
 *   pose         (a, T) => {}: once, before the figure settles; last: just before the picture is taken
 *   front        where he faces, in degrees, when that is not +z
 *   key, rim, fill   strength of the lamps; hue: colour of the rim
 *   film         [middle, edge]: how much a soap film covers (a smooth alpha also keeps the file small)
 */
const LOOKS = {
  mormor: { turn: 22, tilt: 3, at: ["head", -0.015, 0.175, 0], size: 0.67, mood: "happy", joints: (j) => void (j.head.rotation.z += 0.07) },
  muffin: {
    turn: 22,
    tilt: 5,
    at: ["body", 0.01, 0.355, 0],
    size: 0.86,
    mood: "happy",
    props: { glow: 0.25 },
    // The little lamp hangs down into the picture
    joints: (j) => ["ant1", "ant2", "ant3"].forEach((k, i) => (j[k].rotation.z -= [0.75, 0.55, 0.35][i])),
  },
  mos: { turn: 20, tilt: 2, at: ["head", 0.01, 0.135, 0], size: 0.93, mood: { open: 0.74, smile: 1, wide: 1.25, mouth: 0.12, blush: 0.5, low: 0.15, sparkle: 0.3 } },
  sol: {
    turn: 17,
    tilt: 2,
    at: ["head", 0.025, 0.115, 0],
    size: 0.97,
    fill: 0.8,
    hue: "#ff8f3a",
    props: { flare: 0.4 },
    mood: { open: 0.95, browY: 0.04, browT: -0.12, smile: 1, wide: 1.3, mouth: 0.4, blush: 0.55, sparkle: 0.5, low: 0.12 },
    joints: (j) => void (j.head.rotation.z -= 0.12),
  },
  boble: {
    turn: 14, // any further and the window mirrored in the bubble covers an eye
    tilt: 0,
    at: ["head", 0, 0.075, 0],
    size: 0.98,
    film: [0.12, 0.62],
    props: { lids: 1, droop: 0.05 },
    mood: { open: 1.05, smile: 1, wide: 1.1, blush: 0.6, sparkle: 0.7 },
    // Close together, with the tail along the inside of the bubble
    joints: (j) => {
      j.body.rotation.set(0.06, 0, 0.1);
      j.head.rotation.set(0, 0, 0.06);
      j.head.scale.setScalar(1.32);
      for (let i = 0; i < 3; i++) for (const s of "LR") j[`gill${i}${s}`].scale.multiplyScalar(0.8);
      for (let i = 1; i < 6; i++) j[`tail${i}`].rotation.z += 0.42;
    },
    last: (a, T) => {
      a.film.root.position.copy(T.aim);
      a.film.root.scale.setScalar(0.48);
      a.film.u.uThin.value = 0.5;
      a.film.u.uRainbow.value = 0.8;
    },
  },
  prut: { turn: 20, tilt: 0, at: ["head", -0.02, 0.02, 0], size: 0.86, mood: { open: 0.74, browY: 0.08, smile: 1, wide: 1.1, blush: 0.5, sparkle: 0.4 } },
  fnug: {
    turn: 20,
    tilt: 0,
    at: ["head", 0, 0.2, 0],
    size: 2.5,
    mood: { open: 1.05, browY: 0.04, browT: 0.16, smile: 0.85, wide: 0.9, blush: 0.9, sparkle: 0.8, pupil: 1.1 },
    // A face as big as his heart, and the robin right beside it
    joints: (j) => {
      j.face.scale.multiplyScalar(1.7);
      j.face.position.z += 0.1;
      j.face.position.y += 0.12;
      j.brow.position.y += 0.24;
      j.brow.position.z += 0.2;
      j.brow.scale.multiplyScalar(1.35);
      j.scarf.scale.multiplyScalar(1.3);
      j.scarf.position.y -= 0.12;
      j.bird.scale.multiplyScalar(1.7);
      j.bird.position.x += 0.12;
      j.bird.position.y -= 0.42;
      j.bird.position.z += 0.62;
    },
  },
  horn: {
    turn: 18,
    tilt: -2,
    at: ["head", 0.08, 0.475, 0.4],
    size: 3.5,
    rim: 1.7,
    mood: { open: 1.05, browY: 0.05, smile: 1, wide: 1.1, pupil: 1.3, sparkle: 0.8, blush: 0.5 },
    joints: (j) => {
      j.collar.position.y += 0.42;
      j.tag.position.y += 0.5;
      j.tag.position.z += 0.12;
      j.tag.scale.multiplyScalar(1.3);
      j.head.rotation.z += 0.08;
    },
  },
  graa: { turn: 13, tilt: 0, at: ["head", 0.015, 0.205, 0], size: 0.68, mood: { open: 0.7, browY: -0.035, browT: -0.3, smile: -0.55, wide: 0.85 } },
  snuser: {
    turn: 17,
    tilt: 4,
    at: ["head", 0.0, 0.05, 0.08],
    size: 0.56,
    mood: "neutral",
    joints: (j) => {
      j.head.rotation.z += 0.16;
      for (const [k, s] of [["L", 1], ["R", -1]]) (j[`ear${k}`].rotation.z -= s * 0.2), j[`ear${k}`].scale.multiplyScalar(0.62);
    },
  },
  holger: {
    // He is as big as the island and looks east: the real edge of the hill sits on his head, and a lawn on top
    front: 90,
    turn: 13,
    tilt: -3,
    at: ["head", 20, -5.2, -17],
    size: 55,
    mood: { open: 0.66, browY: 0.09, browT: 0.1, smile: 1, wide: 1.2, blush: 0.6, low: 0.15, sparkle: 0.6 },
    props: { awake: 1 },
    // Under a moustache like that, it is the moustache that smiles
    joints: (j) => {
      for (const [k, s] of [["L", 1], ["R", -1]]) {
        j[`stache2${k}`].position.y += 3.2;
        j[`stache2${k}`].rotation.z += s * 0.32;
        j[`stache${k}`].rotation.z += s * 0.1;
        j[`lip${k}`].position.y += 2.4;
        j[`cheek${k}`].position.y += 1.2;
      }
    },
    pose: async (a, T) => {
      a.matrixFor(0, 0, 0);
      const { THREE, scene, things } = T,
        V = THREE.Vector3,
        { Hill } = await T.import("/src/game/hill.js"),
        { shader } = await T.import("/src/render/globals.js"),
        high = (r) => 18.3 + 5.4 * (1 - (r / 27.5) ** 2),
        { rim } = Hill.prototype.build.call({ game: { world: { ground: { heightAt: (x, z) => high(Math.hypot(x, z)) } } } });
      const P = [], N = [], C = [];
      const leaf = (at, dir, side, len, wide, bend, n, c) => {
        for (let k = 0; k < 3; k++)
          for (const [t, s] of [[k, -1], [k + 1, -1], [k, 1], [k, 1], [k + 1, -1], [k + 1, 1]]) {
            const u = t / 3,
              w = s * wide * (1 - u * u) * 0.5;
            P.push(at.x + dir.x * len * u + bend.x * u * u + side.x * w, at.y + dir.y * len * u + bend.y * u * u + side.y * w, at.z + dir.z * len * u + bend.z * u * u + side.z * w);
            N.push(n.x, n.y, n.z);
            const l = 0.45 + 0.75 * u;
            C.push(c[0] * l, c[1] * l, c[2] * l);
          }
      };
      for (let i = 0; i < 7000; i++) {
        const w = (Math.random() - 0.5) * 3.6,
          r = i % 2 ? 26 + Math.random() * 2.2 : 28 * Math.sqrt(Math.random()),
          out = new V(Math.cos(w), 0, Math.sin(w)),
          at = out.clone().multiplyScalar(r).setY(high(r) - 0.3),
          n = new V(out.x * (0.2 + r / 40), 1, out.z * (0.2 + r / 40)).normalize(),
          dir = n.clone().add(new V(Math.random() - 0.5, 0, Math.random() - 0.5).multiplyScalar(0.7)).normalize(),
          len = 1.5 + 1.7 * Math.random(),
          g = Math.random();
        leaf(at, dir, new V(-out.z, 0, out.x), len, 0.55, out.clone().multiplyScalar(len * 0.5).setY(-len * (r > 26 ? 0.95 : 0.3)), n, [0.13 + 0.16 * g, 0.27 + 0.17 * g, 0.035]);
      }
      for (let i = 0; i < 26; i++) {
        const w = (i / 25 - 0.5) * 2.9 + 0.1 * Math.sin(i * 5),
          r = 22.5 + 3.6 * Math.abs(Math.sin(i * 2.4)),
          at = new V(Math.cos(w) * r, high(r) + 2.1, Math.sin(w) * r),
          to = new V(Math.cos(w), 0.55, Math.sin(w)).normalize(),
          s = new V(-Math.sin(w), 0, Math.cos(w)),
          up = new V().crossVectors(s, to);
        for (let k = 0; k < 8; k++) {
          const q = (k / 8) * 6.283,
            d = s.clone().multiplyScalar(Math.cos(q)).addScaledVector(up, Math.sin(q));
          leaf(at, d, new V().crossVectors(d, to), 1.15, 0.75, new V(), to, i % 4 ? [0.95, 0.93, 0.88] : [0.95, 0.45, 0.55]);
          leaf(at.clone().addScaledVector(to, 0.15), d, new V().crossVectors(d, to), 0.45, 0.5, new V(), to, [1.2, 0.72, 0.06]);
        }
      }
      const geo = new THREE.BufferGeometry();
      for (const [k, v] of [["position", P], ["normal", N], ["tint", C]]) geo.setAttribute(k, new THREE.Float32BufferAttribute(v, 3));
      const lawn = new THREE.Mesh(
        geo,
        shader({
          side: THREE.DoubleSide,
          uniforms: {},
          vertex: `attribute vec3 tint; varying vec3 vN, vW, vC; void main(){ vC = tint; vN = normal; vW = position; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }`,
          fragment: `varying vec3 vN, vW, vC; void main(){ vec3 n = normalize(vN), v = normalize(cameraPosition - vW); gl_FragColor = vec4(storyLight(vC, n, v, vW, 1.0, 1.0, 0.25, vec3(0.0), 0.0), 1.0); }`,
        }),
      );
      lawn.frustumCulled = false;
      scene.add(rim, lawn);
      things.push(rim, lawn);
    },
  },
  kaptajn: { turn: 20, tilt: 0, at: ["head", 0.005, 0.005, 0.02], size: 0.245, key: 0.85, mood: "happy" },
  nisse: {
    turn: 20,
    tilt: 2,
    at: ["head", 0.03, 0.165, 0],
    size: 0.268,
    key: 0.8,
    opts: { kind: "beard", seed: 3, skin: "#f0b68c", hair: "#ffffff" },
    mood: "joy",
    // The tip of the hat folds down beside him
    joints: (j) => {
      j.hat1.scale.y *= 0.84;
      j.hat2.scale.setScalar(0.74);
      j.hat2.rotation.z = -0.55;
      j.hat3.rotation.z = -1.95;
      j.hat4.rotation.z = -0.5;
    },
  },
  nulle: {
    turn: 20,
    tilt: 3,
    at: ["head", 0.02, 0.022, 0.02],
    size: 0.355,
    mood: { open: 1.02, browY: 0.05, browT: -0.12, smile: 1, wide: 1.1, blush: 0.5, sparkle: 0.6 },
    // One ear listens, the other one could not care less
    joints: (j) => {
      j.earL.rotation.z = 1.25;
      j.ear2L.rotation.z = -0.35;
      j.ear3L.rotation.z = -1.15;
      j.earR.rotation.z = -0.05;
    },
  },
  frumis: { turn: 20, tilt: 0, at: ["head", 0, 0.012, 0.02], size: 0.33, mood: "proud" },
  boelle: { turn: 20, tilt: 0, at: ["head", 0.02, 0.03, 0.03], size: 0.345, mood: "happy" },
  pip: { file: "marsvin", turn: 24, tilt: 3, at: ["head", 0.0, 0.01, 0.0], size: 0.26, mood: "happy" },
  // Hr. Grå when the colours have come back to him
  georg: { cast: "graa", turn: 13, tilt: 0, at: ["head", -0.05, 0.225, 0], size: 0.74, props: { colour: 1 }, mood: { open: 0.95, browY: 0.05, browT: 0.12, smile: 1, wide: 1.15, blush: 0.5, sparkle: 0.5 } },
};
// The monster catchers, all of them made from the same child: the head with its hair, and a hat if there is one
const FACES = {
  karla: { turn: 20, mood: "happy", size: 0.62 },
  selma: { turn: -20, mood: { open: 0.9, browY: 0.03, browT: -0.22, smile: 1, wide: 1.25, mouth: 0.25, blush: 0.5, sparkle: 0.4 }, size: 0.62 },
  viggo: { turn: 18, mood: { open: 1.02, browY: 0.05, browT: 0.22, smile: 0.7, wide: 0.9, blush: 0.6, sparkle: 0.5 } },
  ib: { turn: 22, mood: "joy" },
  bo: { turn: -22, mood: "happy" },
  noor: { turn: -16, tilt: 3, mood: { open: 0.9, browY: 0.04, smile: 0.8, wide: 0.9, blush: 0.4, sparkle: 0.7 }, size: 0.68, up: 0.045 },
  fie: { turn: 20, mood: "joy" },
  anton: { turn: -18, tilt: 1, mood: "surprised", size: 0.7, up: 0.03 },
  malle: { turn: 16, mood: { open: 0.95, browY: 0.06, smile: 1, wide: 1.3, mouth: 0.55, blush: 0.6, sparkle: 0.6 }, size: 0.6 },
};
for (const id in FACES) {
  const { up = 0, ...f } = FACES[id],
    { look, hat, size } = KIDS[id];
  LOOKS[id] = {
    cast: "kid",
    file: "hero",
    tilt: 2,
    at: ["head", 0, 0.165 + up, 0],
    size: 0.6,
    opts: { look, size, hat },
    // A hat sits on the head joint, wherever that has turned
    pose: async (a, T) => {
      const hat = a.portraitHat;
      if (!hat) return;
      const { makeHat, onHead } = await T.import("/src/content/hats.js"),
        m = makeHat(hat);
      m.matrixAutoUpdate = false;
      T.scene.add(m);
      T.things.push(m);
      a.wearing = () => (m.matrix.multiplyMatrices(a.j.head.matrixWorld, onHead), (m.matrixWorldNeedsUpdate = true));
    },
    last: (a) => {
      a.root.updateMatrixWorld(true);
      a.wearing?.();
    },
    props: { portraitHat: hat },
    ...f,
  };
}
LOOKS.nogen = { turn: 18, tilt: 2, at: ["head", 0, 0.105, 0], size: 0.72, mood: "happy" };
// Without her flag: beside the face it would only be a red corner of the picture
LOOKS.bette = { turn: -20, tilt: -2, at: ["head", 0, 0.118, 0], size: 0.585, mood: "proud", joints: (j) => void (j.flag.scale.setScalar(0.001), (j.armR.rotation.z += 0.5)) };
LOOKS.tik = { turn: 20, tilt: 2, at: ["head", 0, 0.085, 0], size: 0.66, mood: "happy" };
LOOKS.magne = { turn: 20, tilt: 1, at: ["head", 0, 0.165, 0], size: 1.02, mood: "happy", joints: (j) => void ((j.armL.rotation.x -= 0.5), (j.armR.rotation.x -= 0.5)) };
LOOKS.hulda = { turn: 24, tilt: 1, at: ["head", 0, 0.115, 0], size: 0.70, mood: "happy", pose: (a) => a.equip(true) };
LOOKS.ogsaa = { turn: 24, tilt: 1, at: ["head", -0.02, 0.115, 0], size: 0.68, mood: "happy" };
LOOKS.bum = { turn: 18, tilt: 1, at: ["head", 0, -0.02, 0], size: 0.8, mood: "happy" };
LOOKS.gab = { turn: 16, tilt: 1, at: ["head", 0.02, 0.17, 0], size: 1.36, mood: { open: 0.62, browY: 0.05, browT: 0.1, smile: 0.8, wide: 1.05, blush: 0.6, low: 0.2, sparkle: 0.5 } };
LOOKS.tot = { turn: 20, tilt: 2, at: ["head", 0, -0.025, 0], size: 0.76, mood: "happy", key: 0.72, pose: (a) => (a.glad = a.s.glad = 0.55) };

/** When everybody shouts at once: [who, x, y, size] as parts of the picture, the ones in front last. Made of the finished portraits. */
const GROUP = { alle: [["noor", 0.5, 0.33, 0.52], ["viggo", 0.82, 0.55, 0.62], ["selma", 0.18, 0.55, 0.62], ["karla", 0.5, 0.68, 0.76]] };

/** Colours of the badges for those who have no voice of their own. */
const COLOURS = { nulle: "#f6cf9b", frumis: "#e9b7cf", boelle: "#bfe0a8" };

// ------------------------------------------------------------------------------------------------------
// In the browser: these two functions are sent to the studio page as text, so they stand on their own.

/** One sitter: light, camera, four renders, and out comes a picture with alpha. */
async function shoot(dev, S) {
  const { THREE, engine, G, sky, floor, rig } = dev,
    R = engine.renderer,
    V = THREE.Vector3,
    rad = (d) => (d * Math.PI) / 180,
    col = (c, k = 1) => new THREE.Color(c).multiplyScalar(k);
  // An empty studio
  sky.dome.visible = sky.clouds.visible = floor.visible = false;
  document.querySelector("#strip")?.remove();
  window.sitter?.clear();
  dev.actors.length = 0;
  const things = [];
  window.sitter = { clear: () => things.forEach((o) => (o.isObject3D ? o.removeFromParent() : o.remove())) };
  // The same picture every time
  const chance = Math.random;
  let seed = 20 + S.who.length * 7;
  Math.random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  try {
    const a = await dev.cast(S.cast ?? S.who, S.opts ?? {}),
      p = a.puppet;
    things.push(a);
    a.habits = null;
    a.t = 2;
    a.place(0, 0, 0, 0);
    // The nose points straight ahead; only the eyes look into the camera
    if (!S.front) a.lookPoint = new V(0, (a.headHeight ?? 0.8) * a.scaleNow, 1000);
    // Camera: a long lens, and the sitter looks into it
    const LENS = 17,
      cam = engine.camera,
      eye = new V(),
      aim = new V();
    const place = () => {
      const [joint, x, y, z] = S.at,
        b = a.j[joint].userData.bind,
        k = a.scaleNow,
        turn = rad(S.turn + (S.front ?? 0)),
        tilt = rad(S.tilt ?? 0),
        d = S.size / 2 / Math.tan(rad(LENS / 2));
      aim.set((b.x + x) * k, (b.y + y) * k, (b.z + z) * k).add(a.pos);
      aim.y += a.offset?.y ?? 0;
      eye.set(Math.sin(turn) * Math.cos(tilt), Math.sin(tilt), Math.cos(turn) * Math.cos(tilt)).multiplyScalar(d).add(aim);
      cam.position.copy(eye);
      cam.up.set(0, 1, 0);
      cam.lookAt(aim);
      cam.fov = LENS;
      cam.aspect = 1;
      cam.updateProjectionMatrix();
      cam.updateMatrixWorld(true);
    };
    place();
    Object.defineProperty(p, "lookAtPoint", { configurable: true, get: () => eye, set() {} });
    if (typeof S.mood === "object") rig.MOODS.portrait = S.mood;
    a.feel(typeof S.mood === "object" ? "portrait" : S.mood);
    const tools = { THREE, things, scene: engine.scene, aim, import: (f) => import(/* @vite-ignore */ f) };
    Object.assign(a, S.props);
    const face = p.face;
    p.face = function (dt) {
      face.call(p, dt);
      S.joints?.(a.j, a);
    };
    await S.pose?.(a, tools);
    for (let t = 0; t < 2.5; t += 1 / 60) {
      p.nextBlink = 99;
      p.blinkT = undefined;
      p.blink = 0;
      dev.tick(1 / 60);
    }
    place();
    await S.last?.(a, tools);

    // Light: a soft key from the front, a little to the side; a warm lamp behind, on the other side
    const yaw = rad(S.turn + (S.front ?? 0)),
      sun = (az, el) => G.uSunDir.value.set(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el));
    sky.setHour(10);
    sky.apply(0);
    G.uTime.value = 7;
    G.uCloudShade.value = 0;
    G.uFog.value.x = 0;
    G.uNight.value = 0;
    G.uZenith.value.set("#5f9bd8");
    G.uHorizon.value.set("#e9eef2");
    G.uFogCol.value.set("#dfe6ea");
    const black = col(0),
      lamps = {
        key: () => {
          sun(yaw + 0.62, 0.72);
          G.uSunCol.value.copy(col("#fff0d6", 1.62 * (S.key ?? 1)));
          G.uSkyCol.value.copy(col("#a9bfdc", 0.86 * (S.fill ?? 1)));
          G.uGroundCol.value.copy(col("#a58c7c", 0.62 * (S.fill ?? 1)));
          G.uPortrait.value.copy(col("#ffe9d2", 0.20 * (S.fill ?? 1)));
          G.uPortraitDir.value.set(Math.sin(yaw), 0.15, Math.cos(yaw)).normalize();
        },
        rim: () => {
          sun(yaw + Math.PI - 0.75, 0.62);
          G.uSunCol.value.copy(col(S.hue ?? "#ffb268", 3.0 * (S.rim ?? 1)));
          for (const k of ["uSkyCol", "uGroundCol", "uPortrait"]) G[k].value.copy(black);
        },
        none: () => {
          for (const k of ["uSunCol", "uSkyCol", "uGroundCol", "uPortrait"]) G[k].value.copy(black);
        },
      };
    // Four renders in linear light. On black and on white: their difference is exactly how much is covered.
    // Key and rim lamp are added up afterwards; what shines by itself is taken out of the second one.
    const K = S.draft ? 2 : 4,
      N = S.px * K,
      half = S.size * 0.95,
      near = engine.near,
      target = () => new THREE.WebGLRenderTarget(N, N, { type: THREE.HalfFloatType, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
    G.uResolution.value.set(N, N);
    near.userData.half = half;
    const sc = near.shadow.camera;
    sc.left = sc.bottom = -half;
    sc.right = sc.top = half;
    sc.updateProjectionMatrix();
    engine.focus.copy(aim);
    const render = (lamp, paper) => {
      const t = target();
      lamps[lamp]();
      engine.farDirty = true;
      engine.updateShadows();
      R.setRenderTarget(t);
      R.setClearColor(paper, paper ? 1 : 0);
      R.clear();
      R.render(engine.scene, cam);
      return t;
    };
    render("key", 0x000000).dispose(); // the first one only warms up the shadow maps
    engine.updateShadows();
    const onBlack = render("key", 0x000000),
      onWhite = render("key", 0xffffff),
      rim = render("rim", 0x000000),
      own = render("none", 0x000000);
    const quad = new THREE.Mesh(
      new THREE.PlaneGeometry(2, 2),
      new THREE.ShaderMaterial({
        depthTest: false,
        depthWrite: false,
        uniforms: { a: { value: onBlack.texture }, b: { value: onWhite.texture }, c: { value: rim.texture }, d: { value: own.texture }, uFilm: { value: new THREE.Vector2(...(S.film ?? [0, 0])) } },
        vertexShader: `void main(){ gl_Position = vec4(position.xy, 0.0, 1.0); }`,
        fragmentShader: `
          uniform sampler2D a, b, c, d; uniform vec2 uFilm;
          // The look of the game (see src/render/post.js)
          vec3 tone(vec3 x){ x = max(x, 0.0) * 0.92; vec3 p = x * (2.51 * x + 0.03), q = x * (2.43 * x + 0.59) + 0.14; return min(p / q, 1.0); }
          vec3 grade(vec3 c){ float l = dot(c, vec3(0.30, 0.59, 0.11)); c = mix(vec3(l), c, 1.1); c *= mix(vec3(1.0), vec3(1.03, 1.0, 0.95), 0.6); return max(c + vec3(0.012, 0.016, 0.045) * (1.0 - smoothstep(0.0, 0.45, l)), 0.0); }
          vec3 srgb(vec3 c){ return mix(c * 12.92, 1.055 * pow(max(c, 1e-5), vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c)); }
          void main(){
            vec2 p = gl_FragCoord.xy / ${(S.px / 2).toFixed(1)} - 1.0; float thin = mix(uFilm.x, uFilm.y, smoothstep(0.5, 0.98, length(p)));
            ivec2 o = ivec2(gl_FragCoord.xy) * ${K}; vec3 sum = vec3(0.0); float cover = 0.0;
            for (int y = 0; y < ${K}; y++) for (int x = 0; x < ${K}; x++) {
              ivec2 q = o + ivec2(x, y); vec3 k = texelFetch(a, q, 0).rgb, w = texelFetch(b, q, 0).rgb;
              float al = clamp(1.0 - dot(w - k, vec3(1.0 / 3.0)), 0.0, 1.0);
              vec3 lit = max(k + texelFetch(c, q, 0).rgb - texelFetch(d, q, 0).rgb, 0.0);
              vec3 on = tone(lit); // light without a body (a glow, a soap film) covers as much as it is bright
              float shine = max(on.r, max(on.g, on.b)) * step(al, 0.98);
              if (uFilm.y > 0.0 && shine > 0.002) { // a soap film is evenly thin: only its pale colours swirl, and the windows mirrored in it are bright
                float hi = smoothstep(0.45, 0.85, shine), f = mix(thin, 0.92, hi);
                sum += mix(vec3(1.0), on / shine, 0.6 * (1.0 - hi)) * f; cover += f; continue;
              }
              al = max(al, shine);
              if (al > 0.004) { sum += grade(tone(lit / al)) * al; cover += al; }
            }
            vec3 col = sum / max(cover, 1e-4); float al = cover / ${(K * K).toFixed(1)};
            // WebP keeps alpha without loss, so in a soap film it gets few steps; the colour makes up for the difference
            if (uFilm.y > 0.0 && al < 0.97) { float few = ceil(al * 20.0 - 0.01) / 20.0; col *= al / max(few, 1e-4); al = few; }
            // Whatever does not fit ends in the curve of the badge, never in the straight edge of the picture
            al *= smoothstep(0.996, 0.984, length(p));
            gl_FragColor = vec4(srgb(clamp(col, 0.0, 1.0)), al);
          }`,
      }),
    );
    quad.frustumCulled = false;
    const small = new THREE.WebGLRenderTarget(S.px, S.px, { depthBuffer: false }),
      flat = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1),
      px = new Uint8Array(S.px * S.px * 4);
    R.setRenderTarget(small);
    R.setClearColor(0x000000, 0);
    R.clear();
    R.render(quad, flat);
    R.readRenderTargetPixels(small, 0, 0, S.px, S.px, px);
    R.setRenderTarget(null);
    for (const t of [onBlack, onWhite, rim, own, small]) t.dispose();
    quad.material.dispose();
    // Upside down, and how well does it sit in the circle?
    const image = new ImageData(S.px, S.px),
      box = [1, 1, -1, -1];
    let edge = 0,
      rimPx = 0,
      veil = 0,
      soft = 0,
      n = 0;
    for (let y = 0; y < S.px; y++)
      for (let x = 0; x < S.px; x++) {
        const i = ((S.px - 1 - y) * S.px + x) * 4,
          o = (y * S.px + x) * 4;
        for (let c = 0; c < 4; c++) image.data[o + c] = px[i + c];
        const u = (x / S.px) * 2 - 1,
          v = 1 - (y / S.px) * 2,
          r = Math.hypot(u, v);
        if (v > 0 && r > 0.965 && r < 0.98) rimPx++, (edge += px[i + 3] > 127);
        if (px[i + 3] > 0 && px[i + 3] < 16) veil++;
        if (px[i + 3] > 15 && px[i + 3] < 240) soft++;
        if (px[i + 3] < 128) continue;
        box[0] = Math.min(box[0], u);
        box[1] = Math.min(box[1], v);
        box[2] = Math.max(box[2], u);
        box[3] = Math.max(box[3], v);
        n++;
      }
    const cv = document.createElement("canvas");
    cv.width = cv.height = S.px;
    cv.getContext("2d").putImageData(image, 0, 0);
    let q = 0.84,
      url;
    const bytes = () => ((url = cv.toDataURL("image/webp", q)), ((url.length - 23) * 3) / 4);
    while (bytes() > S.maxBytes && q > 0.45) q -= 0.03;
    return { url, q: +q.toFixed(2), box: box.map((v) => +v.toFixed(2)), full: +((n / S.px / S.px) * 100).toFixed(0), edge: +((edge / rimPx) * 100).toFixed(0), soft, veil: +((veil / S.px / S.px) * 100).toFixed(1) };
  } finally {
    Math.random = chance;
  }
}

/** Several heads in one badge. */
async function crowd(dev, list, px, maxBytes) {
  const cv = document.createElement("canvas"),
    x = cv.getContext("2d");
  cv.width = cv.height = px;
  x.imageSmoothingQuality = "high";
  x.beginPath();
  x.arc(px / 2, px / 2, px * 0.498, 0, 7);
  x.clip();
  for (const [url, u, v, s] of list) {
    const im = new Image();
    im.src = url;
    await im.decode();
    x.drawImage(im, (u - s / 2) * px, (v - s / 2) * px, s * px, s * px);
  }
  let q = 0.86,
    url;
  do url = cv.toDataURL("image/webp", (q -= 0.02));
  while (((url.length - 23) * 3) / 4 > maxBytes && q > 0.45);
  return url;
}

/** All pictures as they are used: round badges of 96 and 52 px, and the silhouette of somebody not met yet. */
async function sheet(dev, list) {
  const cols = 8,
    w = 120,
    h = 232,
    cv = document.createElement("canvas"),
    x = cv.getContext("2d");
  cv.width = cols * w;
  cv.height = Math.ceil(list.length / cols) * h;
  x.fillStyle = "#fbf6ea";
  x.fillRect(0, 0, cv.width, cv.height);
  x.font = "600 12px sans-serif";
  x.textAlign = "center";
  x.imageSmoothingQuality = "high";
  await Promise.all(
    list.map(async (s, i) => {
      const im = new Image();
      im.src = s.url;
      await im.decode();
      const X = (i % cols) * w + w / 2,
        Y = Math.floor(i / cols) * h;
      const disc = (cx, cy, r) => {
        x.save();
        x.beginPath();
        x.arc(cx, cy, r, 0, 7);
        x.fillStyle = s.colour;
        x.fill();
        x.clip();
        x.drawImage(im, cx - r, cy - r, 2 * r, 2 * r);
        x.restore();
      };
      disc(X, Y + 54, 48);
      disc(X - 22, Y + 134, 26);
      x.save();
      x.filter = "brightness(0) opacity(0.3)";
      x.drawImage(im, X + 8, Y + 108, 52, 52);
      x.restore();
      x.fillStyle = "#3a2a20";
      x.fillText(s.who, X, Y + 180);
      x.fillStyle = "#8a7a6a";
      x.fillText(`${(s.bytes / 1024).toFixed(1)} KB`, X, Y + 196);
    }),
  );
  return cv.toDataURL("image/png");
}

// ------------------------------------------------------------------------------------------------------
const args = process.argv.slice(2),
  flag = (name) => {
    const i = args.indexOf(name);
    return i < 0 ? null : args.splice(i, 2)[1];
  };
const sheetTo = flag("--sheet"),
  outDir = path.resolve(flag("--out") ?? path.join(ROOT, "public/img")),
  draft = args.includes("--draft"),
  names = args.filter((n) => !n.startsWith("--"));
for (const n of names) if (!LOOKS[n] && !GROUP[n]) throw new Error(`Nobody here is called "${n}". I know: ${Object.keys(LOOKS).join(", ")}`);

let port = +(process.env.PORT || 5198),
  own = null;
const ask = async (o) => {
  const r = await fetch(`http://localhost:${port}`, { method: "POST", body: JSON.stringify({ page: process.env.PAGE || "portraits", url: "tools/dev/studio.html?q=ultra", w: 480, h: 480, ...o }) });
  return r.json();
};
const awake = () =>
  new Promise((ok) => {
    const c = net.connect(port, "localhost", () => (c.end(), ok(true))).on("error", () => ok(false));
  });
if (!(await awake())) {
  port = 5388;
  own = spawn(process.execPath, [path.join(ROOT, "tools/dev/shotd.mjs")], { cwd: ROOT, env: { ...process.env, PORT: port }, stdio: ["ignore", "pipe", "inherit"] });
  await new Promise((ok, no) => {
    own.stdout.on("data", (d) => /ready/.test(d) && ok());
    own.on("exit", (c) => no(new Error(`The screenshot service stopped (${c})`)));
  });
}
const source = (S) => `({${Object.entries(S).map(([k, v]) => `${JSON.stringify(k)}: ${typeof v === "function" ? String(v).replace(/^(async )?(\w+)\(/, (m, as = "", n) => (n === "function" ? m : `${as ?? ""}function(`)) : JSON.stringify(v)}`).join(", ")}})`;
let bad = 0,
  first = true;
try {
  fs.mkdirSync(outDir, { recursive: true });
  for (const who of names.length ? names : [...Object.keys(LOOKS), ...Object.keys(GROUP)]) {
    if (GROUP[who]) {
      const list = GROUP[who].map(([id, ...at]) => [`data:image/webp;base64,${fs.readFileSync(path.join(outDir, `${id}.webp`)).toString("base64")}`, ...at]),
        r = await ask({ js: `return (${crowd.toString()})(dev, ${JSON.stringify(list)}, ${draft ? 192 : SIZE}, ${MAX_BYTES})` });
      if (!r.value) throw new Error(r.error ?? `no ${who}`);
      const data = Buffer.from(r.value.split(",")[1], "base64");
      fs.writeFileSync(path.join(outDir, `${who}.webp`), data);
      console.log(`${who.padEnd(8)} ${(data.length / 1024).toFixed(1).padStart(5)} KB  put together from ${GROUP[who].map((q) => q[0]).join(", ")}`);
      continue;
    }
    if (!fs.existsSync(path.join(ROOT, `public/models/${LOOKS[who]?.file ?? LOOKS[who]?.cast ?? who}.mdl`))) {
      console.log(`${who.padEnd(8)} has no model yet, left out`);
      continue;
    }
    const S = { who, px: draft ? 192 : SIZE, draft, maxBytes: MAX_BYTES, ...LOOKS[who] };
    const r = await ask({ reload: first, js: `return (${shoot.toString()})(dev, ${source(S)})` });
    first = false;
    if (!r.value?.url) {
      bad++;
      console.log(`${who.padEnd(8)} went wrong: ${r.error ?? ""}\n${(r.logs ?? []).join("\n")}`);
      continue;
    }
    if (r.logs?.length) console.log(r.logs.join("\n"));
    const data = Buffer.from(r.value.url.split(",")[1], "base64");
    fs.writeFileSync(path.join(outDir, `${who}.webp`), data);
    const { box, q, edge, full, soft, veil } = r.value;
    console.log(`${who.padEnd(8)} ${(data.length / 1024).toFixed(1).padStart(5)} KB  q ${q}  box ${box.join(" ")}  fills ${full} %, touches ${edge} % of the upper rim, ${soft} soft pixels  (${(r.ms / 1000).toFixed(0)} s)`);
    if (veil > 1) console.log(`         look at this one: ${veil} % of it is a hardly visible veil, the background should be empty`);
  }
  if (sheetTo) {
    const list = [...Object.keys(LOOKS), ...Object.keys(GROUP)]
      .map((who) => [who, path.join(outDir, `${who}.webp`)])
      .filter(([, f]) => fs.existsSync(f))
      .map(([who, f]) => {
        const d = fs.readFileSync(f);
        return { who, colour: VOICES[who]?.color ?? COLOURS[who] ?? "#dddddd", bytes: d.length, url: `data:image/webp;base64,${d.toString("base64")}` };
      });
    const r = await ask({ js: `return (${sheet.toString()})(dev, ${JSON.stringify(list)})` });
    if (!r.value) throw new Error(r.error ?? "no sheet");
    fs.writeFileSync(sheetTo, Buffer.from(r.value.split(",")[1], "base64"));
    console.log(`Contact sheet: ${sheetTo}`);
  }
  await ask({ js: "sitter.clear(); dev.engine.renderer.forceContextLoss(); return 1" }); // gives the memory back; the next run starts afresh
} finally {
  own?.kill();
}
process.exitCode = bad ? 1 : 0;
