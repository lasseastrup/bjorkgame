// Capes for superheroes. Mormor sews them.
import { SHAPE } from "../render/sheet.js";

const dots = (ink, list, shape = "dot") => (d, S) => {
  d.fillStyle = ink;
  for (const [x, y, r, a = 0] of list) SHAPE[shape](d, x * S, y * S, r * S, a), d.fill();
};
const SKY = [[0.14, 0.2, 0.022], [0.3, 0.12, 0.014], [0.72, 0.16, 0.02], [0.87, 0.3, 0.014], [0.12, 0.44, 0.014], [0.2, 0.72, 0.022], [0.84, 0.62, 0.02], [0.72, 0.84, 0.016], [0.42, 0.88, 0.018], [0.9, 0.84, 0.012], [0.5, 0.2, 0.015]];
export const CAPES = {
  helt: { name: "Superheltekappe", cloth: "#e23a32", lining: "#ffc52e", sign: "star", patch: "#ffc52e", ink: "#e23a32" },
  nat: { name: "Stjernekappe", cloth: "#34489c", lining: "#8fd0ff", sign: "moon", patch: "#22306f", ink: "#ffe27a", edge: "#ffe27a", pattern: dots("#ffe27a", SKY.map(([x, y, r]) => [x, y, r * 1.5, 0.3]), "star") },
  lyn: { name: "Lynkappe", cloth: "#8f49c8", lining: "#ffd23c", sign: "bolt", patch: "#ffd23c", ink: "#8f49c8" },
  pote: { name: "Potekappe", cloth: "#3f9d55", lining: "#fff0c8", sign: "paw", patch: "#fff0c8", ink: "#3f9d55" },
  /** Mormor's, from when she caught monsters. */
  fanger: { name: "Monsterfangerkappe", cloth: "#1f7f86", lining: "#ffb84a", sign: "muffin", patch: "#fff3d6", ink: "#d8557f", edge: "#ffcf6a" },
  regnbue: {
    name: "Regnbuekappe",
    cloth: "#ffffff",
    lining: "#ffd9ea",
    edge: "#ffffff",
    sign: "heart",
    patch: "#ffffff",
    ink: "#ff6f9c",
    pattern: (d, S) => ["#ef5a5a", "#ff9d3c", "#ffd23c", "#63c063", "#4fa3e8", "#9468d8", "#f07cc0"].forEach((c, i) => ((d.fillStyle = c), d.fillRect((i / 7) * S, 0, S / 7 + 1, S))),
  },
};
const line = 'stroke="#4a3426" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"',
  MARK = {
    muffin: (c) => `<g fill="${c}"><path d="M25 39h14l-2 11H27z"/><circle cx="27" cy="37" r="4"/><circle cx="37" cy="37" r="4"/><circle cx="32" cy="33.5" r="5"/><circle cx="32" cy="26.5" r="1.8"/></g>`,
    star: (c) => `<path d="M32 29l3 6 7 1-5 5 1 7-6-3-6 3 1-7-5-5 7-1z" fill="${c}"/>`,
    moon: (c) => `<path d="M36 29a10 10 0 1 0 0 19 8 8 0 1 1 0-19z" fill="${c}"/>`,
    bolt: (c) => `<path d="M35 27l-10 13h6l-2 10 10-13h-6z" fill="${c}"/>`,
    paw: (c) => `<g fill="${c}"><ellipse cx="32" cy="43" rx="6" ry="5"/><circle cx="24" cy="37" r="2.6"/><circle cx="29" cy="33" r="2.8"/><circle cx="35" cy="33" r="2.8"/><circle cx="40" cy="37" r="2.6"/></g>`,
    heart: (c) => `<path d="M32 49c-12-8-10-18-4-18 2 0 3 1 4 3 1-2 2-3 4-3 6 0 8 10-4 18z" fill="${c}"/>`,
  };
export function capeIcon(id) {
  const c = CAPES[id] ?? CAPES.helt,
    fill = id === "regnbue" ? "url(#kappebue)" : c.cloth;
  return `<svg class="ic" viewBox="0 0 64 64">${id === "regnbue" ? `<defs><linearGradient id="kappebue">${["#ef5a5a", "#ffd23c", "#63c063", "#4fa3e8", "#f07cc0"].map((h, i) => `<stop offset="${i / 4}" stop-color="${h}"/>`).join("")}</linearGradient></defs>` : ""}<path d="M21 12c7 4 15 4 22 0 5 12 9 26 13 42-7 4-11-1-16 1-5 2-11 2-16 0-5-2-9 3-16-1 4-16 8-30 13-42z" fill="${fill}" ${line}/><path d="M20 12c7 5 17 5 24 0" fill="none" stroke="${c.edge ?? c.lining}" stroke-width="6" stroke-linecap="round"/>${MARK[c.sign](c.ink === c.cloth ? c.lining : c.ink)}</svg>`;
}
