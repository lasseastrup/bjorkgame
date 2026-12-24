// The looking glass on the wardrobe door. Whoever stands in front of it is in it: the room is drawn once more, as an eye
// behind the glass sees it, through a window exactly as big as the glass. When nobody is near, the shader only hints at the
// room (see room.js).
import * as THREE from "three";
import { smooth } from "../core/math.js";

const V = THREE.Vector3,
  UP = new V(0, 1, 0),
  mid = new V(),
  n = new V(),
  side = new V(),
  eye = new V(),
  ball = new THREE.Sphere(),
  view = new THREE.Frustum(),
  PV = new THREE.Matrix4();
const LENS = [4.6, 3.4], // how near the lens has to come for a real picture: from none at all to all of it …
  CHILD = [3.0, 2.3]; // … or else the child

export class Mirror {
  /** `at`: the middle of the glass, w and h: its size, all as seen from the middle of the room. It faces +x while its door is shut. */
  constructor(room, { at, w, h, door }) {
    Object.assign(this, { room, at: new V(...at), w, h, door, turn: 0 });
    const c = (this.cam = new THREE.PerspectiveCamera());
    c.matrixAutoUpdate = c.matrixWorldAutoUpdate = false;
    this.none = room.u.tGlass.value;
  }
  /** Before the picture itself is drawn: is the glass in it, and who is in the glass? */
  draw(engine) {
    const { room, w, h, cam } = this,
      u = room.u,
      of = u.uGlassO.value,
      m = this.door.matrixWorld;
    mid.copy(this.at).sub(this.door.userData.bind).applyMatrix4(m);
    n.set(1, 0, 0).transformDirection(m);
    side.crossVectors(n, UP);
    eye.copy(engine.camera.position).sub(room.origin).sub(mid);
    const d = eye.dot(n),
      k = Math.max(smooth(...LENS, eye.length()), smooth(...CHILD, Math.hypot(room.local.x - mid.x, room.local.z - mid.z)));
    of.w = 0;
    if (d < 0.08 || k <= 0) return;
    ball.center.copy(mid).add(room.origin);
    ball.radius = h * 0.52;
    view.setFromProjectionMatrix(PV.multiplyMatrices(engine.camera.projectionMatrix, engine.camera.matrixWorldInverse));
    if (!view.intersectsSphere(ball)) return;
    of.set(mid.x - (side.x * w) / 2, mid.y - h / 2, mid.z - (side.z * w) / 2, k);
    u.uGlassX.value.set(side.x / w, h, side.z / w);
    // Half as often as the picture itself is quite enough
    if (this.target && (this.turn ^= 1)) return void (u.tGlass.value = this.target.texture);
    const tall = { low: 384, medium: 640, high: 1024, ultra: 1280 }[engine.tier];
    if (this.target?.height !== tall) {
      this.target?.dispose();
      this.target = new THREE.WebGLRenderTarget(Math.round((tall * w) / h), tall, { type: THREE.HalfFloatType, samples: engine.q.msaa });
    }
    // The eye behind the glass, and a lens that sees just what the glass lets through
    const l = -eye.dot(side) - w / 2,
      b = -eye.y - h / 2;
    eye.addScaledVector(n, -2 * d).add(mid).add(room.origin);
    cam.matrixWorld.makeBasis(side, UP, n.negate()).setPosition(eye);
    cam.matrixWorldInverse.copy(cam.matrixWorld).invert();
    cam.projectionMatrix.makePerspective(l, l + w, b + h, b, d, d + 16);
    cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert();
    const r = engine.renderer,
      was = r.shadowMap.autoUpdate;
    r.shadowMap.autoUpdate = false;
    u.tGlass.value = this.none;
    room.whole(cam, true);
    r.setRenderTarget(this.target);
    r.setClearColor(0x000000, 1);
    r.clear();
    r.render(engine.scene, cam);
    r.setRenderTarget(null);
    room.whole(engine.camera, false);
    r.shadowMap.autoUpdate = was;
    u.tGlass.value = this.target.texture;
  }
}
