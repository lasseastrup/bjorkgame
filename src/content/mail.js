// Who writes to the blue house on the hill, in the order it comes. Everybody has their own paper, their own sticker and their
// own way of drawing (content/drawings.js), and something happens when the letter is opened (`does`, see story/post.js).
// What they write is spoken with their own voice: brev_<id>. `then`: what is said about it afterwards.
import { PRESENTS } from "./presents.js";
import { WRAP } from "../game/parcel.js";
import { letterIcon, parcelIcon } from "../game/letters.js";
import { addIcon } from "../ui/icons.js";

const friend = (id) => (g) => !!g.state.friends[id],
  before = (g) => !g.did("finale"),
  after = (g) => g.did("epilogue");

export const MAIL = [
  { id: "mos", name: "Brev fra en busk", paper: "#a9d676", ink: "#2f7a2b", lining: "#fff3c0", dots: "dot", does: "leaves", then: [["brev_mos_m", "happy"]] },
  { id: "nat", parcel: "purple" },
  { id: "maager", name: "Brev fra mågerne", face: "maage", paper: "#9ed3ea", ink: "#2f6f9c", lining: "#ffffff", dots: "dot", does: "gulls" },
  { id: "sol", name: "Brev fra Sol", when: friend("sol"), paper: "#ffd766", ink: "#e8742a", lining: "#ff9c6a", dots: "star", does: "sun", then: [["brev_sol_m", "joy"]] },
  { id: "snuser", name: "Brev fra en støvsuger", when: (g) => g.did("bush_told") && before(g), paper: "#cfdbe2", ink: "#3f7f9c", lining: "#ffb3c0", dots: "heart", does: "robot", then: [["brev_snuser_m", "joy"]] },
  { id: "boble", name: "Brev fra Boble", when: friend("boble"), paper: "#a5e6e0", ink: "#2a9aa6", lining: "#ffd3dc", dots: "dot", does: "bubble", then: [["brev_boble_m", "love"]] },
  { id: "pote", parcel: "orange", when: (g) => g.friendCount >= 3 },
  { id: "prut", name: "Brev fra Prut", when: friend("prut"), paper: "#ffb56b", ink: "#a8480e", lining: "#5a3f78", dots: "star", does: "music", then: [["brev_prut_m", "joy"]] },
  { id: "graa", name: "Brev fra Hr. Grå", when: (g) => g.friendCount >= 3 && before(g), paper: "#b9b9bd", ink: "#4b4b50", lining: "#8e8e93", dots: "dot", does: "plane" },
  { id: "fnug", name: "Brev fra Fnug", when: friend("fnug"), paper: "#dcecf8", ink: "#4f86b8", lining: "#7fb2d8", dots: "star", does: "snow", then: [["brev_fnug_m", "love"]] },
  { id: "lyn", parcel: "yellow", when: friend("sol") },
  { id: "nisser", name: "Brev fra nisserne", face: "nisse", when: (g) => g.state.nisser.length < 24, paper: "#f0645a", ink: "#a01f1c", lining: "#fff3dc", dots: "star", does: "tiny" },
  { id: "muffin", name: "Brev til Muffin", paper: "#ffa9d0", ink: "#d2578f", lining: "#ffffff", dots: "heart", does: "hearts", then: [["brev_muffin_m", "happy"], ["brev_muffin_2", "proud"]] },
  { id: "horn", name: "Brev fra Skyggehorn", when: friend("horn"), paper: "#c9b2f2", ink: "#5a34a4", lining: "#6b3fb0", dots: "star", does: "big" },
  { id: "georg", name: "Brev fra Georg", when: after, paper: "#f6efe2", ink: "#c04a1c", lining: "#e8322e", dots: "dot", does: "dot", then: [["brev_georg_m", "love"]] },
  { id: "holger", name: "Brev fra bakken", when: after, paper: "#c8b98a", ink: "#5a4022", lining: "#7fae4a", dots: "dot", does: "shake", then: [["brev_holger_m", "scared"]] },
  { id: "regnbue", parcel: "blue", when: after },
];
MAIL.forEach((q, i) => {
  q.n = i + 1; // what the save remembers
  q.face ??= q.id;
  q.draw ??= q.id;
  q.seed = i + 3;
  q.icon = `${q.parcel ? "pakke" : "brev"}_${q.id}`;
  addIcon(q.icon, () => (q.parcel ? parcelIcon(WRAP[q.parcel]) : letterIcon(q)));
  if (q.parcel) q.name = "Pakke";
});
/** When everything has been read there are still postcards: with the child's own photographs on them. */
export const CARD = { id: "foto", n: 99, name: "Postkort", face: "foto", draw: null, icon: "brev_foto", seed: 40, paper: "#ffe9b8", ink: "#c9761a", lining: "#8fd0ff", dots: "heart", does: "hearts", then: [["brev_foto_m", "love"]] };
addIcon(CARD.icon, () => letterIcon(CARD));

export const pieceOf = (n) => (n === CARD.n ? CARD : (MAIL[n - 1] ?? null));
/** The next one that has not come yet. */
export const nextPiece = (g) => MAIL.find((q) => !g.state.done[`mail_${q.id}`] && (!q.when || q.when(g)) && !(q.parcel && PRESENTS[q.id].kind === "cape" && g.state.capes.includes(q.id))) ?? null;
