// The child's photographs, pinned to the wall of the shop beside Mormor's old drawing.
import * as THREE from "three";
import { shader } from "../render/globals.js";
import { FX_BLEND } from "../render/fx.js";

const PLACES = [
  { z: 0.8, y: 1.9, tilt: 0.07, pin: "#e8574e" },
  { z: -0.62, y: 1.95, tilt: -0.06, pin: "#4f97cf" },
];
const W = 0.46; // the width of the paper in metres

function paper(pin) {
  return shader({
    uniforms: { uPic: { value: null }, uAspect: { value: 1.33 }, uPin: { value: new THREE.Color(pin) } },
    vertex: `varying vec2 vP; varying vec3 vN, vW; void main(){ vP = uv; vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; vN = normalize(mat3(modelMatrix) * normal); gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragment: `varying vec2 vP; varying vec3 vN, vW; uniform sampler2D uPic; uniform float uAspect; uniform vec3 uPin;
      float box(vec2 p, vec2 c, vec2 h){ vec2 d = abs(p - c) - h; return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0); }
      void main(){
        // Paper is 1 wide; the plane has a margin of 0.12 for the shadow
        float tall = 0.86 / uAspect + 0.07 + 0.2;
        vec2 p = (vP - 0.5) * vec2(1.24, tall + 0.24);
        float d = box(p, vec2(0.0), vec2(0.5, tall * 0.5)), aa = fwidth(p.x) + 0.0005;
        float shade = 0.42 * (1.0 - smoothstep(-0.02, 0.09, box(p, vec2(0.012, -0.03), vec2(0.49, tall * 0.5 - 0.01))));
        vec2 q = vec2(p.x / 0.86 + 0.5, (p.y - tall * 0.5 + 0.07) * uAspect / 0.86 + 1.0);
        float inside = step(0.0, min(min(q.x, 1.0 - q.x), min(q.y, 1.0 - q.y)));
        vec3 alb = vec3(0.93, 0.91, 0.86);
        if (inside > 0.5) { alb = texture2D(uPic, q).rgb; alb = mix(alb, vec3(0.93, 0.91, 0.86), 0.06); }
        float pin = length(p - vec2(0.0, tall * 0.5 - 0.035));
        vec3 n = normalize(vN), v = normalize(cameraPosition - vW);
        if (pin < 0.034) { alb = uPin * (1.0 + 0.5 * smoothstep(0.02, 0.0, length(p - vec2(-0.01, tall * 0.5 - 0.025)))); }
        vec3 o = storyLight(alb * 1.45, n, v, vW, 1.0, sunShadow(vW, n), 0.1, vec3(0.0), 0.1);
        float a = 1.0 - smoothstep(-aa, aa, d);
        gl_FragColor = vec4(o * a, max(a, shade)); }`,
    ...FX_BLEND,
    transparent: true,
    depthWrite: false,
  });
}

export class Pinned {
  constructor(room, album, allowed) {
    this.room = room;
    this.album = album;
    this.allowed = allowed;
    this.group = new THREE.Group();
    this.meshes = PLACES.map((p) => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), paper(p.pin));
      m.position.set(room.meta.x1 - 0.052, p.y, p.z); // on the wall to the right, in the frame of the room
      m.rotation.set(0, -Math.PI / 2, p.tilt, "YXZ");
      m.renderOrder = 31;
      m.visible = false;
      this.group.add(m);
      return m;
    });
    album.watchers.add(() => this.hang());
    this.hang();
  }
  /** Put up the pictures that belong there. */
  hang() {
    const list = this.allowed() ? this.album.wall(PLACES.length) : [];
    this.meshes.forEach((m, i) => {
      const p = list[i];
      if (m.userData.when === p?.when) return;
      m.userData.when = p?.when;
      m.visible = false;
      if (!p) return;
      const img = new Image();
      img.onload = () => {
        if (m.userData.when !== p.when) return;
        const t = new THREE.Texture(img);
        t.colorSpace = THREE.SRGBColorSpace;
        t.anisotropy = 4;
        t.needsUpdate = true;
        m.material.uniforms.uPic.value?.dispose();
        m.material.uniforms.uPic.value = t;
        const a = (m.material.uniforms.uAspect.value = img.width / img.height),
          k = a < 1 ? 0.8 : 1;
        m.scale.set(W * k * 1.24, W * k * (0.86 / a + 0.07 + 0.2 + 0.24), 1);
        m.visible = true;
      };
      img.src = p.url;
    });
  }
}
