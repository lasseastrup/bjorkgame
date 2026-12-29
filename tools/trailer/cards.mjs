// What is written in the picture, and when. (`a`/`b`: first picture, and the one after the last; from edit.py)
import { EDIT } from "./where.mjs";
export const AT = Object.fromEntries(EDIT.cuts.filter((c) => c.name).map((c) => [c.name, [c.a, c.b, c.src]]));
const W = "#ffffff", Y = "#ffd23c", all = 999;
const on = (shot, from = 0, to = all) => ({ a: AT[shot][0] + from, b: Math.min(AT[shot][1], AT[shot][0] + to) });
const step = (...q) => (t) => { let k = q[0][1]; for (const [f, v] of q) if (t >= f) { const u = Math.min(1, (t - f) / 5), o = 1 + 2.7 * (u - 1) ** 3 + 1.7 * (u - 1) ** 2; k = k + (v - k) * o; } return k; };
const ck = (t) => Math.max(0, t);
export const CARDS = [
  { kind: "caption", ...on("b0p", 2), b: AT.b0b[1], words: [["Én", Y, 0], ["pensel.", W, 6]], y: 1000 },
  { kind: "caption", ...on("b0c", 68), words: [["Syv", Y, 0], ["venner.", W, 10]], y: 250 },
  { kind: "label", ...on("b1", 6), name: "Muffin", sub: "Er ikke en kage", color: "#ff8fc4", x: 70, y: 880 },
  { kind: "label", ...on("b2", 13), name: "Boble", sub: "Glemmer lidt undervejs", color: "#6fdcdc", x: 90, y: 250 },
  { kind: "label", ...on("b3", 8), name: "Mos", sub: "Bedst til gemmeleg", color: "#a8d957", x: 64, y: 142 },
  { kind: "label", ...on("b4", 14), name: "Sol", sub: "Kan ikke sidde stille", color: "#ffcf33", x: 80, y: 880 },
  { kind: "label", ...on("b5", 12), name: "Fnug", sub: "Stor og meget genert", color: "#a9d4f7", x: 80, y: 890 },
  { kind: "label", ...on("b6", 6), name: "Prut", sub: "Musiker", color: "#ffab57", x: 80, y: 200 },
  { kind: "caption", ...on("c1", 14), words: [["Én", Y, 0], ["sur", W, 7], ["mand.", W, 15]], y: 1000 },
  { kind: "form", ...on("c3", 5), rows: [["NAVN:", "HR. GRÅ", 6], ["YNDLINGSFARVE:", "NEJ", 24]], tab: 380, x: 70, y: 820, w: 740 },
  { kind: "label", ...on("c5", 8), name: "Mormor", sub: "Dårlig til at lyve", color: "#ffd58a", x: 80, y: 200 },
  { kind: "caption", ...on("d0c", 0, 30), words: [["Ti", Y, 0], ["børn.", W, 7]], y: 1000 },
  { kind: "caption", ...on("d0c", 30), words: [["Ni", Y, 0], ["monstre.", W, 7]], y: 1000 },
  { kind: "label", ...on("d1", 2), name: "Nogen", sub: "Den, ingen kunne se", color: "#8fe6cf", x: 70, y: 952, size: 104, hollow: true, alpha: 0.5 },
  { kind: "label", ...on("d2", 0), name: "Bette", sub: "Den største i sin familie", color: "#ff7fab", x: 900, y: 930, live: 60, pivot: 0, scale: step([0, 0.5], [22, 0.78], [46, 1.22]) },
  { kind: "label", ...on("d3", 2), name: "Magne", sub: "Den, alting hænger fast i", color: "#ff8a6e", x: 80, y: 138, live: 60, move: (t) => { let r = 0, x = 0; for (const h of [15, 19, 43]) if (t >= h) { const u = t - h; r += 0.05 * Math.exp(-u / 4) * Math.cos(u * 1.9); x += 16 * Math.exp(-u / 4) * Math.cos(u * 1.6); } return [x, 0, r]; } },
  { kind: "label", ...on("d4", 2), name: "Hulda", sub: "Hende med hul i lommen", color: "#b3a4f0", x: 80, y: 200 },
  { kind: "label", ...on("d5", 0), name: "Også", sub: "Den, der ligner alle", color: "#ffa6da", x: 80, y: 200 },
  { kind: "label", ...on("d5", 9), name: "Også", sub: "Den, der ligner alle", color: "#ffa6da", x: 104, y: 404, size: 104 },
  { kind: "label", ...on("d5", 18), name: "Også", sub: "Den, der ligner alle", color: "#ffa6da", x: 124, y: 578, size: 84 },
  { kind: "label", ...on("d6", 1), name: "Tik", sub: "Den, der kan standse tiden", color: "#ffc24a", x: 80, y: 200, live: 40, hang: [0, 0.17, 0.42], time: (t) => t * 1.3 },
  { kind: "label", ...on("d7", 2), name: "Tot", sub: "Den lille sky, der græder", color: "#9cc4f0", x: 70, y: 890, size: 104 },
  { kind: "label", ...on("d8", 0), name: "Bum", sub: "Den, der får alt til at danse", color: "#3fd2cb", x: 80, y: 200, live: 60, scale: (t) => 1 + 0.09 * Math.exp(-(t % 15) / 4) },
  { kind: "label", ...on("d9", 6, 104), name: "Gab", sub: "Den, der bor under sengen", color: "#8f93ec", x: 80, y: 200, live: 98, move: (t) => { const u = Math.max(0, t - 34) / 60; return [-14 * u, 60 * u * u, -0.075 * u * u]; } },
  { kind: "label", ...on("e1c", 3), name: "Skyggehorn", sub: "Slet ikke farlig", color: "#c9a6ff", x: 1080, y: 950 },
  { kind: "caption", ...on("e4", 2, 62), words: [["Og", W, 0], ["en", W, 5], ["hel", W, 10], ["masse", W, 15], ["kage.", Y, 22]], y: 205, size: 140 },
  { kind: "logo", ...on("e4", 120), y: 450, tag: "Farverne venter på dig.", where: "Spil det lige i browseren – på computer, tablet eller telefon" },
];
