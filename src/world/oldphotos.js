// Mormor's three old photographs, framed, on the front wall of the shop: the wall that is not there as
// long as you look into the room from outside, so nobody ever thinks of it. Two of them are not quite still.
// The pictures are taken in the game and developed by tools/rooms/photographs.{mjs,py}.
import * as THREE from "three";
import { shader } from "../render/globals.js";
import { toyMaterial, paintGeo, mergeToys } from "../game/brush.js";
import { damp } from "../core/math.js";

const SHEET = [1728, 1024];
// at, again: where the print is on the sheet, and the print of a moment later. x, y: where it hangs in the room (metres).
const PRINTS = {
  house: { at: [0, 0], size: [640, 512], x: 1.64, y: 1.52, h: 0.64, wood: "#8f5c30", tilt: 0.012 },
  boy: { at: [640, 0], again: [640, 512], size: [384, 512], x: 0.62, y: 1.45, h: 0.7, wood: "#c79a3c", tilt: -0.022 },
  hill: { at: [1024, 0], again: [1024, 512], size: [704, 512], x: -0.44, y: 1.54, h: 0.62, wood: "#8c3b2e", tilt: 0.01 },
};
const WALL = 3.722,
  MAT = 0.04,
  WOOD = 0.05;

/** A picture frame round an opening of w x h: a rounded profile that follows the edge, with mitred corners. */
function frame(w, h, colour) {
  // [how far out from the opening, how far from the wall]
  const prof = [[0, 0.012], [0.003, 0.02], [0.011, 0.023], [0.017, 0.019], [0.024, 0.024], [0.034, 0.031], [0.043, 0.029], [0.049, 0.02], [WOOD, 0]];
  const parts = [],
    corner = (k, o) => [(k === 0 || k === 3 ? -1 : 1) * (w / 2 + o), (k < 2 ? -1 : 1) * (h / 2 + o)];
  for (let k = 0; k < 4; k++) {
    const pos = [],
      idx = [];
    for (const [o, z] of prof) {
      const a = corner(k, o),
        b = corner((k + 1) % 4, o);
      pos.push(a[0], a[1], z, b[0], b[1], z);
    }
    for (let i = 0; i < prof.length - 1; i++) idx.push(i * 2, i * 2 + 2, i * 2 + 1, i * 2 + 1, i * 2 + 2, i * 2 + 3);
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    g.setIndex(idx);
    g.computeVertexNormals();
    parts.push(paintGeo(g, colour));
  }
  return mergeToys(parts);
}
const print = (tex, p, w, h) => {
  const rect = (q) => new THREE.Vector4((q[0] + 3) / SHEET[0], 1 - (q[1] + p.size[1] - 3) / SHEET[1], (p.size[0] - 6) / SHEET[0], (p.size[1] - 6) / SHEET[1]);
  return shader({
    uniforms: { uPic: { value: tex }, uA: { value: rect(p.at) }, uB: { value: rect(p.again ?? p.at) }, uLater: { value: 0 }, uFull: { value: new THREE.Vector2(w, h) } },
    vertex: `varying vec2 vP; varying vec3 vN, vW; void main(){ vP = position.xy; vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; vN = normalize(mat3(modelMatrix) * normal); gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragment: `varying vec2 vP; varying vec3 vN, vW; uniform sampler2D uPic; uniform vec4 uA, uB; uniform float uLater; uniform vec2 uFull;
      void main(){
        vec2 half2 = uFull * 0.5, photo = uFull - ${(MAT * 2).toFixed(3)}, q = vP / photo + 0.5, edge = half2 - abs(vP);
        vec3 alb = mix(texture2D(uPic, uA.xy + clamp(q, 0.0, 1.0) * uA.zw).rgb, texture2D(uPic, uB.xy + clamp(q, 0.0, 1.0) * uB.zw).rgb, uLater);
        vec2 o = abs(vP) - photo * 0.5; float mount = smoothstep(-0.0006, 0.0006, max(o.x, o.y)), bevel = smoothstep(0.004, 0.0, max(o.x, o.y));
        alb = mix(alb, vec3(0.86, 0.81, 0.70) * mix(1.0, 1.08, bevel), mount);
        // The frame throws a little shade on the picture, most of it from above
        float shade = 0.50 * smoothstep(0.030, 0.0, half2.y - vP.y) + 0.30 * smoothstep(0.014, 0.0, min(edge.x, edge.y));
        vec3 n = normalize(vN), v = normalize(cameraPosition - vW), c = storyLight(alb * 1.42 * (1.0 - min(shade, 0.6)), n, v, vW, 1.0, sunShadow(vW, n), 0.0, vec3(0.0), 0.08);
        float gl = pow(1.0 - max(dot(n, v), 0.0), 3.0); c += gl * 0.10 * uSkyCol; // old glass
        gl_FragColor = vec4(c, 1.0); }`,
  });
};

export class OldPhotos {
  constructor(game, room) {
    this.game = game;
    this.room = room;
    this.group = new THREE.Group();
    this.group.visible = false;
    this.later = { boy: 0, hill: 0 }; // 0..1: how much we see of the second print
    this.goal = { boy: 0, hill: 0 };
    this.waving = 0; // seconds left
    this.mats = {};
    const tex = new THREE.TextureLoader().load(`${import.meta.env?.BASE_URL ?? "/"}tex/old_photos.webp`);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;
    const wood = toyMaterial();
    for (const [id, p] of Object.entries(PRINTS)) {
      const w = (p.h * p.size[0]) / p.size[1] + MAT * 2,
        h = p.h + MAT * 2,
        g = new THREE.Group(),
        pic = new THREE.Mesh(new THREE.PlaneGeometry(w, h), (this.mats[id] = print(tex, p, w, h))),
        f = new THREE.Mesh(frame(w - 0.006, h - 0.006, p.wood), wood);
      pic.position.z = 0.008;
      g.add(pic, f);
      g.position.set(p.x, p.y, WALL);
      g.rotation.set(0, Math.PI, p.tilt, "YXZ");
      this.group.add(g);
    }
    room.group.add(this.group);
    game.prop(this);
  }
  /** A picture in the world: its middle, and how large it is with its frame. */
  at(id) {
    const p = PRINTS[id],
      o = this.room.origin;
    return { x: o.x + p.x, y: o.y + p.y, z: o.z + WALL, w: (p.h * p.size[0]) / p.size[1] + (MAT + WOOD) * 2, h: p.h + (MAT + WOOD) * 2 };
  }
  wave(seconds) {
    this.waving = seconds;
  }
  peek(on) {
    this.goal.hill = on ? 1 : 0;
  }
  update(dt) {
    const e = this.game.engine.camera.position,
      o = this.room.origin;
    // Hangs on a wall that is only there while the lens is inside
    this.group.visible = this.game.space.id === "shop" && e.z - o.z < 3.6;
    if (!this.group.visible) return;
    this.t = (this.t ?? 0) + dt;
    this.waving = Math.max(0, this.waving - dt);
    this.goal.boy = this.waving > 0 ? +(Math.sin(this.t * 8.5) > 0) : 0;
    for (const id of ["boy", "hill"]) {
      this.later[id] = damp(this.later[id], this.goal[id], id === "boy" ? 16 : 11, dt);
      this.mats[id].uniforms.uLater.value = this.later[id];
    }
  }
}
