// The island from the sky, as it looks this very moment: what is painted is painted, what is not is
// still a drawing. Taken between two frames, so nobody ever sees it on the screen; the book uses it
// as its map.
import * as THREE from "three";
import { G } from "../render/globals.js";
import { HALF } from "../world/map.js";

const LENS = 34;
let coast = null;

/** Where land ends, all the way round. */
function shore(ground) {
  if (coast) return coast;
  coast = [];
  for (let i = 0; i < 48; i++) {
    const a = (i / 48) * Math.PI * 2,
      x = Math.cos(a),
      z = Math.sin(a);
    let r = HALF - 2;
    while (r > 100 && ground.heightAt(x * r, z * r) < 0.1) r -= 3;
    coast.push([x * r, z * r]);
  }
  return coast;
}

/**
 * `shape` is width / height of the page. Returns the picture and `at(x, z)`, which tells where a place
 * on the island is in it, in per cent from the left and from the top.
 */
export function aerial(game, shape, fill = 0.93) {
  const E = game.engine;
  E.resize(); // the window may have been turned a moment ago
  const W = game.world,
    u = E.post.u,
    win = E.cssW / E.cssH,
    ex = Math.min(1, shape / win),
    ey = Math.min(1, win / shape), // the part of the window that is as wide or as tall as the page
    tilt = shape < 1 ? 1.2 : 0.96,
    lens = Math.tan((LENS * Math.PI) / 360),
    cam = new THREE.PerspectiveCamera(LENS, win, 60, 3200),
    v = new THREE.Vector3();
  const at = (x, z, y = Math.max(0, W.ground.heightAt(x, z))) => {
    v.set(x, y, z).project(cam);
    return [50 + (50 * v.x) / ex, 50 - (50 * v.y) / ey];
  };
  // Step back until all of the coast is on the page, and hold the island in the middle of it
  let d = 700,
    x0 = 0,
    z0 = 0;
  for (let i = 0; i < 9; i++) {
    cam.position.set(x0, Math.sin(tilt) * d, z0 + Math.cos(tilt) * d);
    cam.lookAt(x0, 0, z0);
    cam.updateMatrixWorld();
    const p = shore(W.ground).map(([x, z]) => at(x, z)),
      l = Math.min(...p.map((q) => q[0])),
      r = Math.max(...p.map((q) => q[0])),
      t = Math.min(...p.map((q) => q[1])),
      b = Math.max(...p.map((q) => q[1]));
    if (i === 8) break;
    x0 += (((l + r) / 2 - 50) / 100) * 2 * lens * win * ex * d;
    z0 += ((((t + b) / 2 - 50) / 100) * 2 * lens * ey * d) / Math.sin(tilt);
    d *= Math.max(r - l, b - t) / (100 * fill);
  }
  const room = game.space.room?.group,
    keep = { cam: E.camera, shown: W.shown, room: room?.visible, hour: W.sky.hour, focus: E.focus.clone(), all: u.uAllColour.value, dof: u.uDof.value.z, peek: G.uPeek.value.w, through: G.uThrough.value, lamp: G.uPortrait.value.clone(), fade: u.uFade.value, iris: u.uIris.value.w, deep: u.uDeep.value },
    middle = new THREE.Vector3();
  const cv = document.createElement("canvas");
  try {
    if (room) room.visible = false;
    W.shown = true;
    E.camera = cam;
    E.farDirty = true;
    W.sky.hour = 10.4;
    W.update(0, game.time, middle);
    G.uFog.value.x *= 0.1;
    G.uPeek.value.w = G.uThrough.value = u.uDof.value.z = u.uFade.value = u.uIris.value.w = 0;
    G.uPortrait.value.setRGB(0, 0, 0);
    u.uAllColour.value = game.allColour ?? 0;
    u.uDeep.value = W.sky.depth * 0.6;
    E.render(0);
    const w = E.canvas.width,
      h = E.canvas.height;
    cv.width = Math.round(w * ex);
    cv.height = Math.round(h * ey);
    cv.getContext("2d").drawImage(E.canvas, (w - cv.width) / 2, (h - cv.height) / 2, cv.width, cv.height, 0, 0, cv.width, cv.height);
  } finally {
    E.camera = keep.cam;
    if (room) room.visible = keep.room;
    W.shown = keep.shown;
    W.sky.hour = keep.hour;
    E.farDirty = true;
    G.uPeek.value.w = keep.peek;
    G.uThrough.value = keep.through;
    G.uPortrait.value.copy(keep.lamp);
    u.uAllColour.value = keep.all;
    u.uDof.value.z = keep.dof;
    u.uFade.value = keep.fade;
    u.uIris.value.w = keep.iris;
    u.uDeep.value = keep.deep;
    E.focus.copy(keep.focus);
    W.update(0, game.time, keep.focus);
    E.render(0); // and the screen looks as if nothing had happened
  }
  return { canvas: cv, at };
}
