// The sign outside one's own room: a painted board with the child's name on it, every letter in a colour of its own.
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { toyMaterial, paintGeo, mergeToys } from "../game/brush.js";
import { sheetMaterial, SHAPE } from "../render/sheet.js";

const COLOURS = ["#ff6a5e", "#ffa63e", "#ffd94a", "#8edb62", "#63c8f2", "#a08cf5", "#f58ad2"],
  FONT = '800 150px Grandstander, "Baloo 2", system-ui, sans-serif',
  TALL = 0.27;

export class NameSign {
  constructor(room) {
    this.group = new THREE.Group();
    room.group.add(this.group);
    const { dx, x1, up, z1 } = room.meta;
    this.group.position.set((dx + x1) / 2 + 0.1, up - 0.13, z1 + 0.075);
    this.canvas = document.createElement("canvas");
    this.canvas.width = 1024;
    this.canvas.height = 224;
    this.print = new THREE.CanvasTexture(this.canvas);
    this.print.colorSpace = THREE.SRGBColorSpace;
    this.print.anisotropy = 8;
    this.board = new THREE.Mesh(new THREE.BufferGeometry(), toyMaterial());
    this.face = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), sheetMaterial({ print: this.print, gloss: 0.4, trans: 0 }));
    this.face.geometry.setAttribute("aTorn", new THREE.BufferAttribute(new Float32Array(4), 1));
    for (const m of [this.board, this.face]) (m.renderOrder = 30), this.group.add(m);
    this.name = null;
    // The letters are drawn again when their own type face has arrived
    document.fonts?.load(FONT, "BØ").then(() => {
      const n = this.name;
      this.name = null;
      this.write(n);
    });
  }
  write(name) {
    name = (name ?? "").trim().slice(0, 14);
    if (name === this.name) return;
    this.name = name;
    const c = this.canvas.getContext("2d"),
      W = this.canvas.width,
      H = this.canvas.height;
    c.font = FONT;
    c.textBaseline = "middle";
    c.lineJoin = "round";
    const gap = 8,
      letters = [...name.toUpperCase()],
      wide = letters.map((l) => c.measureText(l).width + gap),
      sum = wide.reduce((a, b) => a + b, 0),
      px = Math.min(W, (sum || 150) + 150), // how much of the canvas the board needs
      k = Math.min(1, (W - 150) / (sum || 1));
    c.fillStyle = "#2f4f77";
    c.fillRect(0, 0, W, H);
    c.fillStyle = "rgba(255,255,255,.05)";
    for (let i = 0; i < 9; i++) c.fillRect(0, i * 26 + 6, W, 3);
    const mid = (H * 0.52) | 0;
    c.save();
    c.translate(px / 2, mid);
    c.scale(k, k);
    let x = -sum / 2;
    letters.forEach((l, i) => {
      c.save();
      c.translate(x + wide[i] / 2, (i % 2 ? 5 : -5) + 4);
      c.rotate((i % 2 ? 1 : -1) * 0.045);
      c.textAlign = "center";
      c.lineWidth = 22;
      c.strokeStyle = "#1c3152";
      c.strokeText(l, 3, 6);
      c.lineWidth = 12;
      c.strokeStyle = "#fff6dc";
      c.strokeText(l, 0, 0);
      c.fillStyle = COLOURS[i % COLOURS.length];
      c.fillText(l, 0, 0);
      c.restore();
      x += wide[i];
    });
    c.restore();
    for (const [sx, a] of letters.length ? [[40, 0.2], [px - 40, -0.2]] : [[px / 2, 0]]) {
      SHAPE.star(c, sx, mid, letters.length ? 24 : 70, a);
      c.fillStyle = "#ffd94a";
      c.fill();
    }
    this.print.needsUpdate = true;
    const w = (px / H) * TALL,
      uv = this.face.geometry.attributes.uv;
    this.face.scale.set(w, TALL, 1);
    this.face.position.z = 0.0275;
    uv.setX(1, px / W);
    uv.setX(3, px / W);
    uv.needsUpdate = true;
    const rope = (s) => paintGeo(new THREE.CylinderGeometry(0.008, 0.008, 0.12, 7).translate(s * (w / 2 - 0.12), TALL / 2 + 0.05, 0), "#d9bd85"),
      nail = (s) => paintGeo(new THREE.SphereGeometry(0.018, 10, 8).translate(s * (w / 2 - 0.12), TALL / 2 + 0.115, 0.006), "#e0b04c");
    this.board.geometry.dispose();
    this.board.geometry = mergeToys([paintGeo(new RoundedBoxGeometry(w + 0.07, TALL + 0.07, 0.05, 4, 0.024), "#e0b04c"), ...[-1, 1].flatMap((s) => [rope(s), nail(s)])]);
  }
}
