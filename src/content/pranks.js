// Six ways to tease a king who has forbidden everything. Three of them are enough.
export const TOTAL = 3; // so many, and his patience is used up
export const PAINT = ["#ff5c86", "#ffb03c", "#ffe14a", "#6fd06a", "#4db4ff", "#b07cff"];
export const SHEETS = ["#fbf7ec", "#e9edf2", "#fffdf6", "#dfe3ea"]; // the paper that lies everywhere

/**
 * `at`: the thing itself, in the hall's own coordinates, and `h`: how high above it its picture floats. `r`: how near one must be.
 * The order is the order of the signs that are put up afterwards ("no_knap", "no_nummer" … in tools/rooms/grey.py).
 */
export const PRANKS = {
  knap: { at: [4.02, 0.9, -0.55], h: 0.75, r: 1.5, icon: "knap", label: "Tryk" },
  nummer: { at: [-5.3, 0.9, 0.8], h: 0.75, r: 1.6, icon: "billet", label: "Træk" },
  stol: { at: [-2.55, 0.6, 0.35], h: 0.95, r: 1.35, icon: "stol", label: "Kør" },
  busk: { at: [-2.2, 0.5, 2.95], h: 0.8, r: 1.5, icon: "bush", label: "Gem dig" },
  mal: { at: [-4.45, 0.9, -4.0], h: 0.9, r: 1.7, icon: "brush", label: "Mal" },
  prut: { at: [0, 0, 0.6], h: 1.6, r: 1.15, icon: "prut", label: "Prut", power: "prut" },
};
export const SIGNS = Object.keys(PRANKS);

/** Where the paper runs that comes out of the ticket machine: x, y, z, and which way it is wide there. Last it goes round the king. */
export const PAPER_WAY = [
  [-5.34, 0.85, 0.79, -0.62, 0, 0.79],
  [-5.16, 0.8, 0.93, -0.62, 0, 0.79],
  [-5.0, 0.42, 1.08, -0.62, 0, 0.79],
  [-4.82, 0.03, 1.3, -0.62, 0, 0.79],
  [-4.0, 0.015, 1.86, -0.2, 0, 1],
  [-3.0, 0.015, 1.7, 0.3, 0, 1],
  [-1.7, 0.015, 1.1, 0.7, 0, 0.8],
  [-0.75, 0.015, -0.2, 1, 0, 0.3],
  [-0.42, 0.02, -1.5, 1, 0, 0.1],
  [-0.36, 0.24, -1.95, 1, 0, 0],
  [-0.3, 0.42, -2.18, 1, 0, 0],
  [-0.24, 0.64, -2.44, 1, 0, 0],
  [-0.18, 1.2, -2.5, 1, 0, 0],
  [-0.12, 1.93, -2.56, 1, 0, 0],
  [0, 1.98, -2.95, 1, 0, 0.2],
  ...Array.from({ length: 27 }, (_, i) => {
    const a = Math.PI / 2 + ((i + 1) / 26) * Math.PI * 6.5, // this way round the numbers are on the outside
      r = 0.42 - (0.09 * i) / 26;
    return [Math.cos(a) * r, 1.98 + (0.95 * i) / 26, -3.72 + Math.sin(a) * r, 0, 1, 0];
  }),
];
/** Once round the hall on an office chair, between the ropes and the waste paper: x, z. */
export const CHAIR_WAY = [[-2.55, 0.35], [-3.4, 1.25], [-2.3, 1.72], [-0.6, 1.6], [1.05, 1.1], [1.75, 0.05], [0.9, -1.0], [-0.9, -1.2], [-2.9, -1.15], [-4.0, -0.4], [-3.5, 0.55]]; // prettier-ignore
