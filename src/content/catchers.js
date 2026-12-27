// The other children who catch monsters. All of them are made from the same figure as the hero, but nobody looks like
// anybody else: hair, coat, boots, hats and what they carry around tell them apart, also from far away.

/** `seat`: where in the headquarters they like to be. `with`: whom they go with when the catchers split up. */
export const KIDS = {
  karla: { look: { style: "curls", hair: "#2c2523", skin: "#96613f", outfit: "#e0483f", shoes: "#f7c325" }, gear: ["wheels", "horn"], cape: true },
  selma: { look: { style: "plaits", hair: "#b4603a", skin: "#f7cfae", outfit: "#f0b429", shoes: "#e0483f" }, gear: ["net"], cape: true },
  viggo: { look: { style: "short", hair: "#c9964a", skin: "#f7cfae", outfit: "#4f97cf", shoes: "#56a84f", specs: true }, gear: ["sack"], size: 0.93 },
  ib: { look: { style: "short", hair: "#e2cd9a", skin: "#efb78b", outfit: "#5fa862", shoes: "#e0483f", other: "#3f8fd6" }, gear: [] },
  bo: { look: { style: "short", hair: "#e2cd9a", skin: "#efb78b", outfit: "#ef8a3a", shoes: "#3f8fd6", other: "#e0483f" }, gear: [] },
  noor: { look: { style: "long", hair: "#2c2523", skin: "#c98d62", outfit: "#6f5fb8", shoes: "#f08bbd" }, gear: ["lantern"], hat: "strik" },
  fie: { look: { style: "pony", hair: "#6a4632", skin: "#c98d62", outfit: "#e88ab8", shoes: "#8f76d6" }, gear: [], size: 0.76 },
  anton: { look: { style: "curls", hair: "#b4603a", skin: "#f7cfae", outfit: "#58b8a8", shoes: "#f7c325" }, gear: [], size: 0.74, hat: "sydvest" },
  malle: { look: { style: "plaits", hair: "#2c2523", skin: "#63412f", outfit: "#f7c325", shoes: "#56a84f" }, gear: [], size: 0.72 },
};
export const LITTLE = ["fie", "anton", "malle"];
export const TEAM = ["selma", "viggo"];
