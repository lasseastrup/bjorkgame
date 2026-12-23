// While somebody is still building the real thing: a round floor where the cellar will be, and a
// quiet stone in place of a figure that is missing. The game never stops because of a file.
import * as THREE from "three";
import { shader } from "../render/globals.js";

const SPOTS = {
  arrive: [0, 0, 7, 3.14], ladder: [-3, 0, 8, 0], slideTop: [6, 0, 6, 3.6], slideEnd: [3, 0, 5, 3.6], stage: [0, 0, 0, 0], centre: [0, 0, 0, 0], table: [0, 0, -2.4, 0], lampHide: [-6, 0, 2, 1.5],
  muffin: [2, 0, 2, 3.5], mos: [-7, 0, -3, 1.2], sol: [7, 0, -3, -1.2], boble: [-4, 0, -8, 0.4], prut: [4, 0, -8, -0.4], fnug: [-8, 0, 3, 1.6], horn: [0, 0, -10, 0],
};
export class PlainRoom {
  constructor(name, origin = new THREE.Vector3(3000, 0, 0)) {
    this.name = name;
    this.origin = origin;
    this.group = new THREE.Group();
    this.group.position.copy(origin);
    this.solids = [];
    this.spots = {};
    for (const [k, [x, y, z, yaw]] of Object.entries(SPOTS)) {
      const p = new THREE.Vector3(x + origin.x, y + origin.y, z + origin.z);
      p.yaw = yaw;
      this.spots[k] = p;
      const v = p.clone();
      v.z += 2;
      v.yaw = yaw;
      this.spots[`${k}View`] = v;
    }
    const m = shader({
      vertex: "varying vec3 vW; void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }",
      fragment: "varying vec3 vW; void main(){ float c = mod(floor(vW.x) + floor(vW.z), 2.0); gl_FragColor = vec4(mix(vec3(0.16, 0.1, 0.08), vec3(0.22, 0.15, 0.1), c), 1.0); }",
    });
    const g = new THREE.Mesh(new THREE.CircleGeometry(15, 48).rotateX(-Math.PI / 2), m);
    g.renderOrder = 10;
    this.group.add(g);
    this.camera = { pitch: 0.45, yaw: 0, dist: 7 };
    this.slide = null;
  }
  spot(n) {
    return this.spots[n] ?? this.spots.centre;
  }
  heightAt(x, z) {
    return Math.hypot(x - this.origin.x, z - this.origin.z) < 14 ? this.origin.y : this.origin.y + 4;
  }
  light() {}
  update() {}
  enter() {}
  leave() {}
}
/** Places a room has not named (yet): put them somewhere sensible on its floor. */
export function fillSpots(room) {
  const o = room.origin;
  for (const [k, [x, y, z, yaw]] of Object.entries(SPOTS))
    for (const [n, dz] of [[k, 0], [`${k}View`, 2]]) {
      if (room.spots[n]) continue;
      const p = new THREE.Vector3(x + o.x, y + o.y, z + dz + o.z);
      p.yaw = yaw;
      room.spots[n] = p;
    }
  return room;
}
