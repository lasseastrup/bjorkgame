// Hand-drawn little pictures. A child who cannot read yet plays by these.
const O = 'stroke="#4a3426" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"';
const o = 'stroke="#4a3426" stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round" fill="none"';
const I = {
  jump: `<path d="M20 12h13l1 17c5 1 13 3 14 10 .4 3-2 5-5 5H21c-3 0-4-2-4-5z" fill="#ffd23c" ${O}/><path d="M17 37h31" ${o}/><path d="M20 20h13" ${o}/><path d="M18 53c3-3 6 3 9 0s6 3 9 0 6 3 9 0" stroke="#4f97cf" stroke-width="4" stroke-linecap="round" fill="none"/>`,
  brush: `<path d="M44 7c4-3 10 2 8 7L34 36l-7-6z" fill="#c98446" ${O}/><path d="M27 30l7 6-3 5-9-7z" fill="#f0c04a" ${O}/><path d="M22 34l9 7c-1 9-9 15-21 15 5-4 4-8 5-13 1-4 4-7 7-9z" fill="#ff7db4" ${O}/><path d="M17 44c-1 5-2 8-5 11M24 46c-1 3-3 5-6 7" stroke="#fff" stroke-width="2.6" stroke-linecap="round" fill="none"/>`,
  hand: `<path d="M20 34V16c0-5 7-5 7 0v-4c0-5 7-5 7 0v4c0-5 7-4 7 0v5c0-4 7-4 7 1v16c0 11-6 18-15 18-8 0-12-4-16-11l-6-10c-3-5 3-8 6-4z" fill="#f7cfae" ${O}/><path d="M27 16v13M34 16v13M41 21v9" ${o}/>`,
  heart: `<path d="M32 54C10 39 8 25 14 17c5-7 14-6 18 2 4-8 13-9 18-2 6 8 4 22-18 37z" fill="#ff6b8b" ${O}/><path d="M18 22c1-3 4-4 6-3" stroke="#fff" stroke-width="3.4" stroke-linecap="round" fill="none"/>`,
  carrot: `<path d="M12 53c4-14 12-27 22-32l9 9c-5 10-18 19-31 23z" fill="#ff913b" ${O}/><path d="M35 21c-3-7 0-12 4-14 1 5 1 8 0 11 4-5 9-6 14-3-3 4-7 6-11 6 5 0 8 2 10 6-5 2-10 1-13-1" fill="#6fb84c" ${O}/><path d="M22 41l5 3M28 33l5 4" ${o}/>`,
  talk: `<path d="M10 14h44c3 0 4 2 4 4v22c0 3-2 5-5 5H33L20 56V45h-9c-3 0-5-2-5-5V18c0-3 2-4 4-4z" fill="#fff" ${O}/><path d="M20 29h.1M32 29h.1M44 29h.1" stroke="#4a3426" stroke-width="6" stroke-linecap="round"/>`,
  bush: `<path d="M12 48c-8 0-9-11-2-13-3-8 6-14 12-9 2-10 17-10 19 0 7-5 16 1 13 9 7 3 5 13-3 13z" fill="#6fae45" ${O}/><path d="M22 36c1-2 4-2 5 0M37 36c1-2 4-2 5 0" ${o}/><path d="M24 48v7h-6M40 48v7h6" ${o}/><path d="M17 34h.1M31 26h.1M46 31h.1" stroke="#e8483f" stroke-width="5" stroke-linecap="round"/>`,
  shell: `<path d="M32 55C16 52 7 41 9 29c1-7 5-8 7-4 0-9 7-14 11-8 1-8 9-8 10 0 4-6 11-1 11 8 2-4 6-3 7 4 2 12-7 23-23 26z" fill="#ffc9a8" ${O}/><path d="M32 53L17 26M32 53l-6-34M32 53l6-34M32 53l15-27" ${o}/>`,
  book: `<path d="M32 17c-6-5-14-6-23-5v36c9-1 17 0 23 5 6-5 14-6 23-5V12c-9-1-17 0-23 5z" fill="#fff6df" ${O}/><path d="M32 17v36" ${o}/><path d="M15 22c4 0 7 .4 11 2M15 30c4 0 7 .4 11 2" ${o}/><path d="M44 25c3-3 8 0 5 4l-6 6-5-7c-2-4 3-6 6-3z" fill="#ff7db4" ${O}/>`,
  pause: `<path d="M21 14v36M43 14v36" stroke="#4a3426" stroke-width="10" stroke-linecap="round"/>`,
  play: `<path d="M19 11c0-3 3-4 5-3l26 20c3 2 3 5 0 7L24 55c-2 2-5 1-5-2z" fill="#7cc653" ${O}/>`,
  skip: `<path d="M9 14c0-2 2-3 4-2l17 17c2 2 2 4 0 6L13 52c-2 1-4 0-4-2zM33 14c0-2 2-3 4-2l17 17c2 2 2 4 0 6L37 52c-2 1-4 0-4-2z" fill="#fff" ${O}/>`,
  gear: `<path d="M27 8h10l2 7 6 3 7-2 5 9-5 5v5l5 5-5 9-7-2-6 3-2 7H27l-2-7-6-3-7 2-5-9 5-5v-5l-5-5 5-9 7 2 6-3z" fill="#cfd8dc" ${O}/><circle cx="32" cy="33" r="8" fill="#fff" ${O}/>`,
  music: `<path d="M24 46V15l26-6v31" ${O} fill="none" stroke-width="4"/><ellipse cx="18" cy="47" rx="8" ry="6.5" fill="#8f76d6" ${O}/><ellipse cx="44" cy="41" rx="8" ry="6.5" fill="#8f76d6" ${O}/>`,
  sound: `<path d="M9 25h10l14-12v38L19 39H9z" fill="#ffd23c" ${O}/><path d="M41 24c4 4 4 12 0 16M48 17c8 8 8 22 0 30" ${o} stroke-width="3.6"/>`,
  voice: `<path d="M9 33C16 20 48 20 55 33c-7 16-39 16-46 0z" fill="#ff8a8a" ${O}/><path d="M9 33c12-4 34-4 46 0-10 5-36 5-46 0z" fill="#7a2c36" ${O}/><path d="M22 41c5-4 15-4 20 0-5 4-15 4-20 0z" fill="#ff6b8b"/>`,
  text: `<path d="M10 52L23 12h5l13 40M15 38h21" ${o} stroke-width="5"/><path d="M57 31v21M57 42c0-14-14-13-14 0s14 13 14 0z" ${o} stroke-width="4.5"/>`,
  home: `<path d="M8 32L32 11l24 21" ${O} fill="none" stroke-width="5"/><path d="M14 30v24h36V30L32 14z" fill="#ffe2a8" ${O}/><path d="M26 54V39h12v15z" fill="#c9744a" ${O}/>`,
  door: `<path d="M15 56V20c0-16 34-16 34 0v36z" fill="#c9744a" ${O}/><circle cx="42" cy="36" r="3" fill="#ffd23c" ${o}/><path d="M23 24c1-7 17-7 18 0z" fill="#bfe6f5" ${O}/>`,
  gate: `<path d="M7 20h7v37H7zM50 20h7v37h-7z" fill="#e9dfc8" ${O}/><path d="M17 27l4-5 4 5v28h-8zM28 24l4-5 4 5v31h-8zM39 27l4-5 4 5v28h-8z" fill="#fff" ${O}/><path d="M15 33h34M15 49h34" ${o} stroke-width="4"/><path d="M32 49c-9-6-9-11-7-14 2-3 6-2 7 1 1-3 5-4 7-1 2 3 2 8-7 14z" fill="#ff6b6b" ${O}/><path d="M22 13c5-8 15-9 21-3" stroke="#4a3426" stroke-width="8" stroke-linecap="round" fill="none"/><path d="M38 14l9 1 0-10z" fill="#7cc653" ${O}/><path d="M22 13c5-8 14-9 20-3" stroke="#7cc653" stroke-width="4" stroke-linecap="round" fill="none"/>`,
  muffinhus: `<path d="M13 34l6 24h26l6-24z" fill="#e2543f" ${O}/><path d="M22 36l3 21M42 36l-3 21" ${o}/><path d="M9 34c-5-8 2-14 8-13C18 9 46 9 47 21c6-1 13 5 8 13-8 4-38 4-46 0z" fill="#ff9cc2" ${O}/><path d="M27 58V46c0-7 10-7 10 0v12z" fill="#7a4c2a" ${O}/><circle cx="32" cy="8" r="6" fill="#e0202c" ${O}/><path d="M20 24h.1M42 22h.1M32 27h.1M27 18h.1M46 28h.1" stroke="#fff6c8" stroke-width="4.4" stroke-linecap="round"/>`,
  tromme: `<path d="M8 30v19c0 6 11 11 24 11s24-5 24-11V30z" fill="#2fc6c0" ${O}/><path d="M11 37l7 16 7-12 7 15 7-15 7 12 7-16" fill="none" stroke="#fff" stroke-width="3.6" stroke-linejoin="round" stroke-linecap="round"/><path d="M8 49c0 6 11 11 24 11s24-5 24-11v-4c-2 6-12 9-24 9S10 51 8 45z" fill="#ffd23c" ${O}/><ellipse cx="32" cy="30" rx="24" ry="9.5" fill="#ffd23c" ${O}/><ellipse cx="32" cy="29" rx="18" ry="6" fill="#fff6e2" ${o}/><path d="M53 5L22 24M11 5l31 19" stroke="#4a3426" stroke-width="7.6" stroke-linecap="round"/><path d="M53 5L22 24M11 5l31 19" stroke="#d99a5a" stroke-width="3.4" stroke-linecap="round"/><circle cx="20" cy="25" r="6" fill="#e8344a" ${O}/><circle cx="44" cy="25" r="6" fill="#e8344a" ${O}/>`,
  floejte: `<path d="M8 23h30c12 0 19 7 19 16s-7 16-17 16-16-7-17-16H8z" fill="#ffd23c" ${O}/><circle cx="40" cy="39" r="7" fill="#fff" ${O}/><path d="M22 23v7h9v-7" fill="#7a4c2a" ${o}/><path d="M44 6c5 2 5 7 1 9M54 9c5 3 5 9 1 12M33 8c3 2 3 5 1 7" ${o} stroke-width="3.6"/>`,
  postkasse: `<path d="M27 40h10v19H27z" fill="#a8743f" ${O}/><path d="M8 43V25c0-14 21-14 21 0v18z" fill="#e2543f" ${O}/><path d="M18 14h24c14 0 15 6 15 12v17H29V25c0-6-4-11-11-11z" fill="#4f97cf" ${O}/><path d="M29 31h28v12H29z" fill="#e2543f" ${O}/><path d="M13 27h11" ${o} stroke-width="4"/><path d="M46 36V8h11v8H46" fill="#ffd23c" ${O}/>`,
  gateShut: `<path d="M7 20h7v37H7zM50 20h7v37h-7z" fill="#e9dfc8" ${O}/><path d="M14 27l4-3 3 6v31l-7-5zM25 32l4-3 3 6v33l-7-6z" transform="translate(0 -5)" fill="#fff" ${O}/><path d="M14 32l18 9M14 46l18 11" ${o} stroke-width="4"/><path d="M45 13c-5-8-15-9-21-3" stroke="#4a3426" stroke-width="8" stroke-linecap="round" fill="none"/><path d="M29 14l-9 1 0-10z" fill="#ff913b" ${O}/><path d="M45 13c-5-8-14-9-20-3" stroke="#ff913b" stroke-width="4" stroke-linecap="round" fill="none"/>`,
  hatch: `<path d="M8 40l24-12 24 12-24 13z" fill="#5b4334" ${O}/><path d="M8 40l3-24 24-9-3 21z" fill="#c98446" ${O}/><path d="M27 35v14M37 33v14M27 40l10-2M27 46l10-2" ${o}/><circle cx="16" cy="25" r="3" fill="none" ${O}/>`,
  cheer: `<circle cx="32" cy="20" r="10" fill="#f7cfae" ${O}/><path d="M22 17c2-10 18-10 20 0-7 2-13 1-20 0z" fill="#6a4632" ${O}/><path d="M25 34L9 14M39 34l16-20" stroke="#4a3426" stroke-width="12" stroke-linecap="round"/><path d="M25 34L9 14M39 34l16-20" stroke="#8f76d6" stroke-width="6.5" stroke-linecap="round"/><path d="M23 32h18l5 23H18z" fill="#8f76d6" ${O}/>`,
  pin: `<path d="M32 38v20" ${o} stroke-width="5"/><path d="M22 8h20l-3 14c5 3 8 7 8 14H17c0-7 3-11 8-14z" fill="#e8574e" ${O}/>`,
  save: `<path d="M32 8v28M20 26l12 13 12-13" fill="none" stroke="#4a3426" stroke-width="13" stroke-linecap="round" stroke-linejoin="round"/><path d="M32 8v28M20 26l12 13 12-13" fill="none" stroke="#7cc653" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/><path d="M9 40v14h46V40" ${O} fill="none" stroke-width="5"/>`,
  bin: `<path d="M14 20h36l-4 36H18z" fill="#cfd8dc" ${O}/><path d="M9 18h46M25 17v-6h14v6M26 28l1 20M38 28l-1 20" ${o} stroke-width="3.4"/>`,
  up: `<path d="M32 9l18 20H39v25H25V29H14z" fill="#ffd23c" ${O}/>`,
  ball: `<circle cx="32" cy="32" r="22" fill="#ff6b5f" ${O}/><path d="M12 24c12 6 28 6 40 0M13 42c12-6 26-6 38 0" ${o}/><path d="M32 10c-7 14-7 30 0 44" ${o}/>`,
  wash: `<path d="M9 32h46l-5 19c-1 3-3 4-6 4H20c-3 0-5-1-6-4z" fill="#7fc8e8" ${O}/><circle cx="21" cy="25" r="8" fill="#fff" ${O}/><circle cx="34" cy="20" r="10" fill="#fff" ${O}/><circle cx="46" cy="26" r="6" fill="#fff" ${O}/>`,
  comb: `<path d="M10 22c0-5 4-8 9-8h26c5 0 9 3 9 8v4H10z" fill="#8f76d6" ${O}/><path d="M14 26v22M21 26v24M28 26v25M36 26v25M43 26v24M50 26v22" ${o} stroke-width="4"/>`,
  ice: `<path d="M20 36h24L32 60z" fill="#dca45c" ${O}/><path d="M26 38l9 14M38 38l-9 14" stroke="#a96c30" stroke-width="2"/><circle cx="24" cy="29" r="9.5" fill="#f48bb0" ${O}/><circle cx="40" cy="29" r="9.5" fill="#fbeec4" ${O}/><path d="M22 21c2-7 18-7 20 0-3 4-17 4-20 0z" fill="#fffdf6" ${O}/><path d="M25 14c0-12 14-12 14 0-3 3-11 3-14 0z" fill="#5b3620" ${O}/>`,
  apple: `<path d="M32 21c-6-6-21-5-22 10-1 13 9 26 17 25 3 0 3-1 5-1s2 1 5 1c8 1 18-12 17-25-1-15-16-16-22-10z" fill="#e8473d" ${O}/><path d="M32 21c0-6 1-9 4-13" ${o} stroke-width="4"/><path d="M36 13c4-7 12-7 16-5-3 7-10 9-16 5z" fill="#7cc653" ${O}/><path d="M17 33c0-5 2-7 5-8" stroke="#fff" stroke-opacity=".75" stroke-width="4" stroke-linecap="round" fill="none"/>`,
  pear: `<path d="M32 15c-7 0-8 6-9 12-2 6-10 9-10 18 0 8 8 13 19 13s19-5 19-13c0-9-8-12-10-18-1-6-2-12-9-12z" fill="#f2d650" ${O}/><path d="M32 15c0-5 1-7 3-10" ${o} stroke-width="4"/><path d="M35 11c4-6 11-6 15-4-3 6-9 8-15 4z" fill="#7cc653" ${O}/><path d="M20 45c0-5 3-7 6-10" stroke="#fff" stroke-opacity=".8" stroke-width="4" stroke-linecap="round" fill="none"/>`,
  plum: `<path d="M32 14c-12 0-20 9-20 21 0 13 9 22 20 22s20-9 20-22c0-12-8-21-20-21z" fill="#8a5cc4" ${O}/><path d="M34 15c8 11 8 30-1 42" ${o} stroke="#5f3a93" stroke-width="3"/><path d="M32 14c0-4 1-6 3-9" ${o} stroke-width="4"/><path d="M35 11c4-6 11-6 14-4-3 6-9 7-14 4z" fill="#7cc653" ${O}/><path d="M18 34c0-6 3-9 6-10" stroke="#fff" stroke-opacity=".7" stroke-width="4" stroke-linecap="round" fill="none"/>`,
  cherry: `<path d="M20 38c2-13 9-22 21-29M44 40C44 27 43 18 41 9" ${o} stroke="#5f8f35" stroke-width="4"/><circle cx="19" cy="45" r="12" fill="#e8344a" ${O}/><circle cx="44" cy="47" r="12" fill="#d3223c" ${O}/><path d="M41 9c-6-5-15-3-19 1 5 6 13 6 19-1z" fill="#7cc653" ${O}/><path d="M13 43c1-3 3-4 5-4M38 45c1-3 3-4 5-4" stroke="#fff" stroke-opacity=".8" stroke-width="3.4" stroke-linecap="round" fill="none"/>`,
  strawberry: `<path d="M11 27c-2 14 11 30 21 32 10-2 23-18 21-32-2-10-13-10-21-6-8-4-19-4-21 6z" fill="#ee3f46" ${O}/><path d="M21 34h.1M32 31h.1M43 34h.1M26 43h.1M38 43h.1M32 51h.1" stroke="#ffe08a" stroke-width="4.4" stroke-linecap="round"/><path d="M32 24c-6 2-13 1-16-4 5-3 9-3 12-1-1-4 0-8 4-11 4 3 5 7 4 11 3-2 7-2 12 1-3 5-10 6-16 4z" fill="#7cc653" ${O}/>`,
  raspberry: `<path d="M13 29c-1 14 9 28 19 29 10-1 20-15 19-29-3-10-35-10-38 0z" fill="#e8396a" ${O}/><g fill="#f4668d" stroke="#b01f4a" stroke-width="2"><circle cx="21" cy="29" r="6"/><circle cx="32" cy="28" r="6"/><circle cx="43" cy="29" r="6"/><circle cx="26" cy="38" r="6"/><circle cx="38" cy="38" r="6"/><circle cx="32" cy="48" r="6"/></g><path d="M32 23c-6 2-13 1-17-4 5-3 10-3 13-1-1-4 0-8 4-11 4 3 5 7 4 11 3-2 8-2 13 1-4 5-11 6-17 4z" fill="#7cc653" ${O}/>`,
  rainbow: `<path d="M7 50a25 25 0 0 1 50 0" fill="none" stroke="#4a3426" stroke-width="23"/><g fill="none" stroke-width="5"><path d="M-1 50a33 33 0 0 1 66 0" stroke="#ff5a4f" transform="matrix(.94 0 0 .94 1.9 3)"/><path d="M5 50a27 27 0 0 1 54 0" stroke="#ffc83a"/><path d="M10 50a22 22 0 0 1 44 0" stroke="#63c94f"/><path d="M15 50a17 17 0 0 1 34 0" stroke="#4aa8f0"/></g>`,
  puddle: `<path d="M6 48c0-8 12-12 26-12s26 4 26 12-12 11-26 11S6 56 6 48z" fill="#7fc8ee" ${O}/><path d="M20 48c3-3 9-4 14-4" stroke="#fff" stroke-width="4" stroke-linecap="round" fill="none"/><path d="M32 30c-5-7-5-11 0-19 5 8 5 12 0 19zM14 33c-5-4-6-7-5-14 6 3 8 7 5 14zM50 33c5-4 6-7 5-14-6 3-8 7-5 14z" fill="#8fd4f5" ${O}/>`,
  cookie: `<circle cx="32" cy="32" r="22" fill="#dfa35a" ${O}/><path d="M24 24h.1M39 22h.1M43 36h.1M30 38h.1M20 36h.1M35 48h.1" stroke="#5b3620" stroke-width="7" stroke-linecap="round"/>`,
  mushroom: `<path d="M24 34c-1 9-2 13-4 18h24c-2-5-3-9-4-18z" fill="#fff3da" ${O}/><path d="M7 34C9 8 55 8 57 34c-10 5-40 5-50 0z" fill="#e8574e" ${O}/><circle cx="22" cy="23" r="4.5" fill="#fff"/><circle cx="38" cy="19" r="5" fill="#fff"/><circle cx="47" cy="29" r="3.5" fill="#fff"/>`,
  bubble: `<circle cx="32" cy="32" r="23" fill="#bfeaf5" fill-opacity=".75" ${O}/><path d="M18 27c2-6 6-9 11-10" stroke="#fff" stroke-width="5" stroke-linecap="round" fill="none"/><circle cx="45" cy="42" r="3" fill="#fff"/>`,
  snow: `<circle cx="32" cy="33" r="21" fill="#fff" ${O}/><path d="M20 40c3 6 9 9 15 8M41 24c2 2 3 4 3 7" stroke="#a9cde6" stroke-width="4" stroke-linecap="round" fill="none"/>`,
  fly: `<path d="M32 40C24 22 12 16 4 20c4 3 4 6 4 9 4-2 7-1 9 2 3-2 6-1 8 3 2 3 4 5 7 6 3-1 5-3 7-6 2-4 5-5 8-3 2-3 5-4 9-2 0-3 0-6 4-9-8-4-20 2-28 20z" fill="#8a63d6" ${O}/><path d="M26 45c-1-9 13-9 12 0-1 6-11 6-12 0z" fill="#5a3aa6" ${O}/>`,
  lamb: `<path d="M16 42c-7-1-8-11-1-13 0-8 10-10 14-5 5-6 15-3 15 4 7 1 7 12 0 14z" fill="#fff" ${O}/><path d="M44 24c6-2 12 2 12 8 0 5-3 8-7 7-4 0-7-4-7-8z" fill="#4a3a3a" ${O}/><path d="M22 42v11M37 42v11" ${o} stroke-width="5"/>`,
  nut: `<path d="M13 28c1 15 9 26 19 28 10-2 18-13 19-28z" fill="#d99a52" ${O}/><path d="M9 28C10 12 54 12 55 28c-6 4-40 4-46 0z" fill="#8a5a34" ${O}/><path d="M32 15V7" ${o} stroke-width="4"/>`,
  slipper: `<path d="M6 45c0-11 6-17 14-17 5 0 9 3 15 3 4 0 6-7 12-7 8 0 11 8 11 17 0 5-3 8-8 8H12c-4 0-6-1-6-4z" fill="#e2577a" ${O}/><path d="M12 33c3 5 10 6 17 4" ${o}/><path d="M6 45h52" ${o}/><circle cx="46" cy="22" r="8" fill="#fff6ea" ${O}/>`,
  duck: `<path d="M9 36c7 3 12 2 18-1-6-12 3-24 14-21 7 2 9 9 6 14l9 2-9 5c5 12-6 20-19 20C16 55 9 47 9 36z" fill="#ffd23c" ${O}/><path d="M39 23h.1" stroke="#4a3426" stroke-width="5" stroke-linecap="round"/><path d="M47 28l10 2-9 5z" fill="#ff913b" ${O}/>`,
  hen: `<path d="M12 27c4 6 9 8 16 6-2-10 2-19 10-19 7 0 10 6 8 12 6 14-2 27-17 27-12 0-18-11-17-26z" fill="#fff" ${O}/><path d="M34 14c-1-7 4-8 5-3 3-4 7-2 5 4z" fill="#e8483f" ${O}/><path d="M46 22l9 3-9 4z" fill="#ffb02e" ${O}/><path d="M40 21h.1" stroke="#4a3426" stroke-width="5" stroke-linecap="round"/>`,
  frog: `<path d="M8 40c0-13 10-19 24-19s24 6 24 19c0 9-10 13-24 13S8 49 8 40z" fill="#7cc653" ${O}/><circle cx="19" cy="20" r="8" fill="#7cc653" ${O}/><circle cx="45" cy="20" r="8" fill="#7cc653" ${O}/><path d="M19 20h.1M45 20h.1" stroke="#4a3426" stroke-width="6" stroke-linecap="round"/><path d="M19 39c7 6 19 6 26 0" ${o}/>`,
  eye: `<path d="M5 33C16 14 48 14 59 33 48 51 16 51 5 33z" fill="#fff" ${O}/><circle cx="32" cy="32" r="10" fill="#4f97cf" ${O}/><circle cx="32" cy="32" r="4" fill="#2a1c14"/>`,
  rocket: `<path d="M27 38v21" ${o} stroke-width="4" stroke="#c98446"/><path d="M17 22h20v19H17z" fill="#e8574e" ${O}/><path d="M13 23L27 5l14 18z" fill="#ffd23c" ${O}/><path d="M17 32h20" stroke="#fff" stroke-width="4"/><path d="M50 12v12M44 18h12M52 38l5 5M57 38l-5 5" stroke="#ffb02e" stroke-width="4" stroke-linecap="round"/>`,
  star: `<path d="M32 6l8 17 18 2-13 13 3 19-16-9-16 9 3-19L6 25l18-2z" fill="#ffd23c" ${O}/>`,
  hat: `<path d="M12 45C17 21 28 8 45 9c-5 5-3 9 3 14 4 7 5 14 5 22z" fill="#e8483f" ${O}/><path d="M9 45c0-5 47-5 47 0v5c0 5-47 5-47 0z" fill="#fff" ${O}/><circle cx="47" cy="11" r="6" fill="#fff" ${O}/>`,
  map: `<path d="M8 16l16-6 16 6 16-6v38l-16 6-16-6-16 6z" fill="#fff6df" ${O}/><path d="M24 10v38M40 16v38" ${o}/><path d="M14 38c6-6 8 4 14-3s8 3 13-6 5-4 9-8" stroke="#e8574e" stroke-width="3.4" stroke-dasharray="1 7" stroke-linecap="round" fill="none"/>`,
  paw: `<ellipse cx="32" cy="42" rx="14" ry="12" fill="#c98446" ${O}/><ellipse cx="14" cy="28" rx="6" ry="8" fill="#c98446" ${O}/><ellipse cx="26" cy="17" rx="6" ry="8" fill="#c98446" ${O}/><ellipse cx="40" cy="17" rx="6" ry="8" fill="#c98446" ${O}/><ellipse cx="51" cy="29" rx="6" ry="8" fill="#c98446" ${O}/>`,
  back: `<path d="M28 12L10 32l18 20M12 32h42" ${o} stroke-width="8"/>`,
  ok: `<circle cx="32" cy="32" r="24" fill="#7cc653" ${O}/><path d="M20 33l8 9 17-20" ${o} stroke-width="8"/><path d="M20 33l8 9 17-20" fill="none" stroke="#fff" stroke-width="4.6" stroke-linejoin="round" stroke-linecap="round"/>`,
  close: `<path d="M16 16l32 32M48 16L16 48" ${o} stroke-width="9"/>`,
  full: `<path d="M12 25V12h13M39 12h13v13M52 39v13H39M25 52H12V39" ${o} stroke-width="9"/>`,
  mirror: `<ellipse cx="32" cy="27" rx="17" ry="20" fill="#cfeaf5" ${O}/><path d="M32 47v11M22 58h20" ${o} stroke-width="5"/><path d="M23 24c1-5 4-8 8-9" stroke="#fff" stroke-width="4" stroke-linecap="round" fill="none"/>`,
  tea: `<path d="M10 26h34v14c0 8-6 13-17 13S10 48 10 40z" fill="#fff" ${O}/><path d="M44 30c12-3 12 14 0 12" ${o} stroke-width="4"/><path d="M20 19c-3-4 3-5 0-10M32 19c-3-4 3-5 0-10" ${o}/>`,
  camera: `<path d="M8 20h11l4-7h18l4 7h11v32H8z" fill="#cfd8dc" ${O}/><circle cx="32" cy="35" r="10" fill="#4f97cf" ${O}/>`,
  bell: `<path d="M12 46c6-5 5-13 6-20C20 14 44 14 46 26c1 7 0 15 6 20z" fill="#ffd23c" ${O}/><path d="M27 51c1 5 9 5 10 0M32 15V9" ${o} stroke-width="4"/>`,
  light: `<path d="M22 30c-6-12 26-12 20 0l-4 12H26z" fill="#ffe27a" ${O}/><path d="M26 47h12M28 53h8M32 6v6M10 16l5 4M54 16l-5 4M7 33h7M50 33h7" ${o} stroke-width="4"/>`,
  sit: `<path d="M12 12v42M12 34h30v20M42 34V22" ${o} stroke-width="6"/><path d="M12 34h30" ${o} stroke-width="9" stroke="#c98446"/>`,
  look: `<circle cx="27" cy="27" r="17" fill="#cfeaf5" ${O}/><path d="M40 40l15 15" ${o} stroke-width="9"/>`,
  present: `<path d="M9 28h46v27H9z" fill="#e8574e" ${O}/><path d="M6 19h52v10H6z" fill="#ff7d70" ${O}/><path d="M32 19v36" stroke="#ffd23c" stroke-width="7"/><path d="M32 19c-14-3-13-14-6-12 5 1 6 7 6 12 0-5 1-11 6-12 7-2 8 9-6 12z" fill="#ffd23c" ${O}/>`,
  sloejfe: `<path d="M28 34L15 56l9-2 5 5 7-21M36 34l13 22-9-2-5 5-7-21" fill="#ffd23c" ${O}/><path d="M30 27C20 8 6 9 7 22c1 11 12 14 23 9M34 27c10-19 24-18 23-5-1 11-12 14-23 9" fill="#ffe27a" ${O}/><path d="M26 23h12v13H26z" fill="#ffc22e" ${O}/><path d="M13 20c1-3 4-4 7-2M51 20c-1-3-4-4-7-2" ${o}/>`,
  papir: `<path d="M8 12h46v42H8z" fill="#e2453c" ${O}/><path d="M18 22l1.6 3.4 3.7.4-2.8 2.5.8 3.7-3.3-1.9-3.3 1.9.8-3.7-2.8-2.5 3.7-.4zM16 41h.1M46 47h.1" fill="#ffd766" stroke="#ffd766" stroke-width="2.4" stroke-linecap="round"/><path d="M56 6L38 14l3 6-6 3 4 6-7 4 5 6-8 4 4 5-9 6c14 0 24-6 28-20 2-8 5-13 9-16z" fill="#fff" ${O}/><path d="M56 6c5 6 5 14 1 19-3 3-5 9-7 13-5 11-14 16-26 16 11-4 17-10 20-19 2-9 5-20 12-29z" fill="#ff8a7d" ${O}/>`,
  aeske: `<path d="M11 33h42v24H11z" fill="#f4dcae" ${O}/><path d="M32 40l2 4.4 4.7.5-3.5 3.2 1 4.6-4.2-2.4-4.2 2.4 1-4.6-3.5-3.2 4.7-.5z" fill="#ffc22e"/><path d="M8 24l44-13 3 10-44 13z" fill="#4f97cf" ${O}/><path d="M24 7l-2-4M36 6l1-4M13 13L9 9" stroke="#ffc22e" stroke-width="4" stroke-linecap="round"/>`,
  blinkesko: `<path d="M22 14h20l1 21c9 1 15 5 16 12v5H22c-2 0-3-1-3-3z" fill="#fff" ${O}/><path d="M21 14h22v7H21z" fill="#ffd9ec" ${O}/><path d="M18 50h42v3c0 3-1 4-3 4H21c-2 0-3-1-3-3z" fill="#dfe6ff" ${O}/><path d="M25 54h.1M33 54h.1" stroke="#ff4d5e" stroke-width="5" stroke-linecap="round"/><path d="M41 54h.1" stroke="#5be36a" stroke-width="5" stroke-linecap="round"/><path d="M49 54h.1M56 54h.1" stroke="#3fd6ff" stroke-width="5" stroke-linecap="round"/><path d="M10 40l-6-2M11 48H4M12 56l-6 3" stroke="#ffc22e" stroke-width="4" stroke-linecap="round"/>`,
  hjertekage: `<path d="M32 55C10 40 8 26 14 18c5-7 14-6 18 2 1-2 2-4 4-5-1 4 1 7 5 6 0 4 3 6 6 5 0 3 2 5 6 4-2 9-9 17-21 25z" fill="#b87035" ${O}/><path d="M32 48C18 38 14 29 18 23c3-4 9-3 13 3" stroke="#fff6e6" stroke-width="3.6" stroke-linecap="round" stroke-dasharray="1 6" fill="none"/><path d="M25 32h.1M36 32h.1" stroke="#4fa3e8" stroke-width="5" stroke-linecap="round"/><path d="M26 39c3 3 7 3 10 0" stroke="#e8303c" stroke-width="3.4" stroke-linecap="round" fill="none"/>`,
  bamse: `<path d="M17 40h30l-4 18H21z" fill="#fff" ${O}/><path d="M24 41l1 16M32 41v16M40 41l-1 16" stroke="#e2453c" stroke-width="4"/><path d="M13 40c-7-2-6-11 2-12-1-8 6-11 10-10 1-7 13-7 14 0 5-1 11 3 10 10 8 1 9 10 2 12-8 3-30 3-38 0z" fill="#ff9cca" ${O}/><path d="M37 13l4-6" ${o}/><circle cx="43" cy="6" r="4" fill="#ffd23c" ${O}/><path d="M26 31h.1M38 31h.1" stroke="#2a2030" stroke-width="6" stroke-linecap="round"/><path d="M29 36c2 2 4 2 6 0" ${o}/>`,
  // What the answers to Mormor are about (src/content/answers.js)
  sun: `<path d="M32 4v7M32 53v7M4 32h7M53 32h7M12 12l5 5M47 47l5 5M52 12l-5 5M17 47l-5 5" stroke="#4a3426" stroke-width="9" stroke-linecap="round"/><path d="M32 4v7M32 53v7M4 32h7M53 32h7M12 12l5 5M47 47l5 5M52 12l-5 5M17 47l-5 5" stroke="#ffb42e" stroke-width="4.4" stroke-linecap="round"/><circle cx="32" cy="32" r="15" fill="#ffd23c" ${O}/><path d="M26 30h.1M38 30h.1" stroke="#4a3426" stroke-width="5" stroke-linecap="round"/><path d="M26 37c3 4 9 4 12 0" ${o}/>`,
  moon: `<path d="M43 7C23 9 11 23 14 40c4 19 26 24 40 11C35 51 28 26 43 7z" fill="#ffe27a" ${O}/><path d="M49 19l2 4 4 .6-3 3 .8 4.3-3.8-2-3.8 2 .8-4.3-3-3 4-.6z" fill="#fff" stroke="#4a3426" stroke-width="2"/>`,
  zzz: `<g fill="none" stroke-linejoin="round" stroke-linecap="round"><path d="M8 36h17L8 56h17M31 21h14L31 38h14M48 7h10L48 19h10" stroke="#4a3426" stroke-width="9"/><path d="M8 36h17L8 56h17M31 21h14L31 38h14M48 7h10L48 19h10" stroke="#8fc3ff" stroke-width="4.4"/></g>`,
  laugh: `<circle cx="32" cy="32" r="24" fill="#ffd23c" ${O}/><path d="M16 27c2-6 9-6 11 0M37 27c2-6 9-6 11 0" ${o} stroke-width="3.6"/><path d="M15 35h34c0 21-34 21-34 0z" fill="#7a2c36" ${O}/><path d="M23 47c4-5 14-5 18 0-5 4-13 4-18 0z" fill="#ff6b8b"/>`,
  ghost: `<path d="M11 55V29C11 3 53 3 53 29v26l-8-6-6 7-7-6-7 6-6-7z" fill="#fff" ${O}/><path d="M24 27h.1M40 27h.1" stroke="#4a3426" stroke-width="8" stroke-linecap="round"/><ellipse cx="32" cy="38" rx="4.5" ry="5.5" fill="#4a3426"/>`,
  what: `<path d="M19 21c0-17 27-17 27 0 0 12-13 10-13 21" fill="none" stroke="#4a3426" stroke-width="14" stroke-linecap="round"/><path d="M33 55h.1" stroke="#4a3426" stroke-width="15" stroke-linecap="round"/><path d="M19 21c0-17 27-17 27 0 0 12-13 10-13 21" fill="none" stroke="#6fc3f0" stroke-width="8" stroke-linecap="round"/><path d="M33 55h.1" stroke="#6fc3f0" stroke-width="9" stroke-linecap="round"/>`,
  shh: `<circle cx="32" cy="30" r="24" fill="#ffd9b0" ${O}/><path d="M22 24h.1M42 24h.1" stroke="#4a3426" stroke-width="6" stroke-linecap="round"/><path d="M23 38h18" ${o} stroke-width="4"/><path d="M27 61V35c0-7 10-7 10 0v26z" fill="#f7b98a" ${O}/>`,
  fork: `<path d="M12 7v13c0 9 14 9 14 0V7M19 7v50" ${o} stroke-width="5"/><path d="M42 57V7c14 6 13 26 3 30" fill="#dfe6ea" ${O} stroke-width="4"/>`,
  monster: `<path d="M20 18L12 4l14 8M44 18l8-14-14 8" fill="#ffd23c" ${O}/><path d="M11 57C5 30 13 12 32 12s27 18 21 45l-7-6-7 6-7-6-7 6-7-6z" fill="#8a63d6" ${O}/><circle cx="32" cy="30" r="10" fill="#fff" ${O}/><path d="M32 31h.1" stroke="#4a3426" stroke-width="9" stroke-linecap="round"/><path d="M24 45c5 4 11 4 16 0" ${o}/>`,
  teeth: `<path d="M5 24c14-14 40-14 54 0-4 34-50 34-54 0z" fill="#7a2c36" ${O}/><path d="M8 25l6 11 7-11 7 12 6-12 7 12 6-12 6 11 4-11c-14-10-36-10-49 0z" fill="#fff" stroke="#4a3426" stroke-width="2.4" stroke-linejoin="round"/>`,
  cake: `<path d="M7 34l37-15 13 15v21H7z" fill="#ffe9b8" ${O}/><path d="M7 34l37-15 13 15z" fill="#ff9cca" ${O}/><path d="M9 45h46" stroke="#ff9cca" stroke-width="5"/><circle cx="37" cy="15" r="7" fill="#e8344a" ${O}/><path d="M39 8c1-3 4-4 7-4" ${o}/>`,
  gull: `<path d="M3 25c9-10 20-8 26 5C36 16 49 14 61 22c-11 1-18 7-21 17-3 10-14 11-18 1-3-8-9-14-19-15z" fill="#fff" ${O}/><path d="M61 22l-9 2M3 25l8 2" stroke="#4a3426" stroke-width="5" stroke-linecap="round"/><path d="M27 46l3 10 4-10z" fill="#ffb02e" ${O}/>`,
  prut: `<path d="M20 53C9 54 4 43 11 37 5 27 16 20 23 25c3-11 20-10 21 2 11-1 14 13 5 17 0 9-10 12-15 7-4 4-10 5-14 2z" fill="#ffb367" ${O}/><path d="M50 21c5-2 7-6 5-11M41 14c3-2 4-5 2-9" ${o} stroke-width="3.6"/><path d="M22 37c5-4 11 1 7 5" ${o}/>`,
  feather: `<path d="M54 6C29 7 13 21 14 44c23 3 39-12 40-38z" fill="#bfe6f5" ${O}/><path d="M7 58L43 18M23 40l1-12M28 35l13-1" ${o} stroke-width="3.4"/>`,
  bang: `<path d="M33 3l6 14 14-6-4 14 13 5-13 7 7 13-14-1-1 13-10-10-11 9-1-14-15 2 9-12L3 28l13-3-4-14 14 6z" fill="#ff913b" ${O}/><path d="M32 21v12M32 42h.1" stroke="#fff" stroke-width="7" stroke-linecap="round"/>`,
  glass: `<path d="M13 9h38l-5 48H18z" fill="#fff" ${O}/><path d="M17 27h30l-3 27H20z" fill="#8fd3f2"/><path d="M13 9h38l-5 48H18z" fill="none" ${O}/><path d="M24 34v10" stroke="#fff" stroke-width="4" stroke-linecap="round"/>`,
  sock: `<path d="M18 7h20v25c0 5 17 5 17 15 0 9-12 10-19 8-11-3-18-10-18-20z" fill="#ff7d9c" ${O}/><path d="M18 7h20v10H18z" fill="#fff" ${O}/><path d="M18 25h20M19 34c6 2 13 2 19-1" stroke="#fff" stroke-width="4"/>`,
  cup: `<path d="M8 30h37v13c0 9-7 14-18 14S8 52 8 43z" fill="#e8574e" ${O}/><path d="M45 34c13-2 12 15-1 14" ${o} stroke-width="4.4"/><path d="M10 30c-7-5-1-14 6-11 2-9 17-9 19 0 8-3 13 6 6 11z" fill="#fff" ${O}/><path d="M22 23h.1M31 25h.1" stroke="#8a5a34" stroke-width="5" stroke-linecap="round"/>`,
  scarf: `<path d="M9 9h17v17c0 9 29 2 29 18v12H39V45c0-8-30 0-30-18z" fill="#e2577a" ${O}/><path d="M9 17h17M10 31l15-6M27 41l3-12M42 44l9-10M39 52h16" stroke="#ffe08a" stroke-width="4"/><path d="M41 56v5M47 56v5M53 56v5" ${o}/>`,
  yarn: `<path d="M58 5L28 38M46 4L20 38" stroke="#4a3426" stroke-width="8" stroke-linecap="round"/><path d="M58 5L28 38M46 4L20 38" stroke="#ffd23c" stroke-width="3.4" stroke-linecap="round"/><circle cx="27" cy="39" r="20" fill="#ff7db4" ${O}/><path d="M10 33c12-4 26 2 32 16M9 43c9-3 20 2 24 14M20 21c12 3 22 12 26 22" ${o}/>`,
  fire: `<path d="M34 4c2 13 18 16 18 36 0 12-9 20-20 20S12 52 12 40c0-9 5-13 8-19 1 6 3 8 6 9 2-9 1-18 8-26z" fill="#ff6a2f" ${O}/><path d="M32 33c2 7 9 8 9 16 0 5-4 8-9 8s-9-3-9-8c0-7 7-9 9-16z" fill="#ffd23c"/>`,
  sandwich: `<path d="M7 42L32 9l25 33z" fill="#fff0d0" ${O}/><path d="M7 41c6 7 11-1 17 5s11-1 16 3 11-3 17-7v7H7z" fill="#7cc653" ${O}/><path d="M6 49h52v8H6z" fill="#e8b96a" ${O}/>`,
  dragon: `<path d="M20 15l4-11 6 9 7-9 3 11 9-4-2 12" fill="#ffd23c" ${O}/><path d="M9 46c-2-20 9-33 25-33 13 0 23 9 23 20 0 7-5 9-12 8l-8-1c-2 16-27 19-28 6z" fill="#6fbf4b" ${O}/><circle cx="35" cy="26" r="5" fill="#fff" ${O}/><path d="M50 30h.1" stroke="#4a3426" stroke-width="5" stroke-linecap="round"/><path d="M44 49c8-3 12 1 18 0-3 6-10 10-18 6z" fill="#ff7a2f" ${O}/>`,
  picture: `<path d="M6 10h52v44H6z" fill="#d9a441" ${O}/><path d="M13 17h38v30H13z" fill="#bfe6f5" ${O}/><path d="M14 46l12-16 10 11 6-7 8 12z" fill="#7cc653" ${O}/><circle cx="42" cy="25" r="4.5" fill="#ffd23c"/>`,
  crown: `<path d="M8 51V19l13 13L32 10l11 22 13-13v32z" fill="#ffc52e" ${O}/><path d="M8 43h48" ${o}/><path d="M20 47h.1M32 47h.1M44 47h.1" stroke="#e8344a" stroke-width="5" stroke-linecap="round"/>`,
  pust: `<g fill="none" stroke-linecap="round" stroke-linejoin="round"><path d="M6 25h32c10 0 11-14 1-14-6 0-8 6-4 8.5M4 37h46c12 0 12 16 1 16-6 0-9-6-5-9.5M9 49h20c9 0 9 12 0 12-4 0-6-4-3-7" stroke="#4a3426" stroke-width="10"/><path d="M6 25h32c10 0 11-14 1-14-6 0-8 6-4 8.5M4 37h46c12 0 12 16 1 16-6 0-9-6-5-9.5M9 49h20c9 0 9 12 0 12-4 0-6-4-3-7" stroke="#e4f5ff" stroke-width="5.2"/></g>`,
  sne: `<path d="M17 37C3 37 3 19 17 19 19 3 42 2 45 16c17-3 18 21 2 21z" fill="#eef5fb" ${O}/><g stroke-linecap="round" fill="none"><path d="M17 45v12M12 48l10 6M22 48l-10 6M34 50v12M29 53l10 6M39 53l-10 6M50 44v12M45 47l10 6M55 47l-10 6" stroke="#4a3426" stroke-width="6.5"/><path d="M17 45v12M12 48l10 6M22 48l-10 6M34 50v12M29 53l10 6M39 53l-10 6M50 44v12M45 47l10 6M55 47l-10 6" stroke="#9fdcff" stroke-width="3"/></g>`,
  cloud: `<path d="M17 40C3 40 3 22 17 22 19 6 42 5 45 19c17-3 18 21 2 21z" fill="#d6e2ec" ${O}/><path d="M20 47l-3 10M33 47l-3 10M46 47l-3 10" stroke="#4f97cf" stroke-width="5" stroke-linecap="round"/>`,
  elephant: `<ellipse cx="14" cy="27" rx="12" ry="15" fill="#a9bacb" ${O}/><ellipse cx="50" cy="27" rx="12" ry="15" fill="#a9bacb" ${O}/><path d="M16 26c0-22 32-22 32 0 0 9-4 13-8 15v9c0 12-15 12-16 2 0-4 6-5 7-1v-10c-9-1-15-6-15-15z" fill="#c3d1de" ${O}/><path d="M25 25h.1M39 25h.1" stroke="#4a3426" stroke-width="6" stroke-linecap="round"/>`,
  pancake: `<ellipse cx="32" cy="49" rx="28" ry="9" fill="#fff" ${O}/><path d="M10 40c0 12 44 12 44 0v-5H10z" fill="#d9964a" ${O}/><path d="M10 30c0 12 44 12 44 0v-5H10z" fill="#e8ae5c" ${O}/><ellipse cx="32" cy="24" rx="22" ry="9" fill="#ffd99a" ${O}/><path d="M22 22c4-5 20-6 22 0 2 4-2 5-2 12 0 4-6 4-6 0 0-5-12-4-14-12z" fill="#e8344a" stroke="#4a3426" stroke-width="2.2"/><path d="M27 14l10-2 3 7-10 3z" fill="#ffe27a" ${O}/>`,
  broccoli: `<path d="M24 34h16l-3 20c-1 5-9 5-10 0z" fill="#b5d67c" ${O}/><path d="M13 40C2 38 3 24 12 23 10 10 23 5 30 12c7-7 22-3 20 9 11 1 11 17 1 19-5 5-11 4-15 1-6 5-17 5-23-1z" fill="#4f9d3f" ${O}/><path d="M20 24h.1M30 20h.1M42 25h.1M26 32h.1M37 33h.1" stroke="#8fd06c" stroke-width="5" stroke-linecap="round"/>`,
  think: `<path d="M18 41C5 41 5 25 17 24c0-15 24-18 28-6 15-2 17 21 2 23z" fill="#fff" ${O}/><path d="M22 30h.1M32 30h.1M42 30h.1" stroke="#4a3426" stroke-width="6" stroke-linecap="round"/><circle cx="20" cy="49" r="5" fill="#fff" ${O}/><circle cx="12" cy="57" r="3" fill="#fff" stroke="#4a3426" stroke-width="2.4"/>`,
  tooth: `<path d="M11 23C10 6 24 7 32 11c8-4 22-5 21 12 0 11-6 13-7 24-1 11-10 13-11 2-1-6-1-9-3-9s-2 3-3 9c-1 11-10 9-11-2-1-11-7-13-7-24z" fill="#fff" ${O}/><path d="M19 21c0-4 2-6 5-6" stroke="#bfe0f0" stroke-width="4" stroke-linecap="round" fill="none"/>`,
  lock: `<path d="M20 32V21c0-17 24-17 24 0v11" ${o} stroke-width="7"/><path d="M11 29h42v28H11z" fill="#ffd23c" ${O}/><path d="M32 40v8" stroke="#4a3426" stroke-width="7" stroke-linecap="round"/>`,
  pillow: `<path d="M9 23C2 11 14 9 19 14h26c5-5 17-3 10 9-2 7-2 11 0 18 7 12-5 14-10 9H19c-5 5-17 3-10-9 2-7 2-11 0-18z" fill="#fff" ${O}/><path d="M22 25h13L22 39h13" ${o} stroke="#8fb7ff" stroke-width="4.4"/>`,
  cat: `<path d="M10 24L13 5l14 10h10L51 5l3 19c4 20-6 34-22 34S6 44 10 24z" fill="#ffb04f" ${O}/><path d="M22 31h.1M42 31h.1" stroke="#4a3426" stroke-width="7" stroke-linecap="round"/><path d="M29 40h6l-3 4zM32 44c-1 5-7 5-8 1M32 44c1 5 7 5 8 1M4 37l11 1M60 37l-11 1" ${o}/><path d="M27 15v7M32 14v9M37 15v7" stroke="#d9782a" stroke-width="3.6" stroke-linecap="round"/>`,
  foot: `<path d="M19 35c-2-14 24-15 25-1 1 7-4 10-4 17 0 11-16 11-17 0-1-7-3-10-4-16z" fill="#ffd0a8" ${O}/><circle cx="17" cy="17" r="7" fill="#ffd0a8" ${O}/><circle cx="29" cy="12" r="5" fill="#ffd0a8" ${O}/><circle cx="39" cy="13" r="4.4" fill="#ffd0a8" ${O}/><circle cx="47" cy="17" r="4" fill="#ffd0a8" ${O}/><circle cx="53" cy="24" r="3.6" fill="#ffd0a8" ${O}/>`,
  // Gråriget (src/story/pranks.js)
  knap: `<path d="M9 40h46v17H9z" fill="#cfd8dc" ${O}/><path d="M14 40c0-25 36-25 36 0z" fill="#e8344a" ${O}/><path d="M21 33c1-5 4-7 8-8" stroke="#fff" stroke-width="4.4" stroke-linecap="round" fill="none"/><path d="M8 14l7 6M32 4v9M56 14l-7 6" ${o} stroke-width="4.4"/>`,
  billet: `<path d="M13 6h38v45l-6.3 6-6.4-6-6.3 6-6.3-6-6.4 6-6.3-6z" fill="#fff6df" ${O}/><path d="M13 6h38v12H13z" fill="#4f97cf" ${O}/><path d="M24 27h16L31 45" ${o} stroke-width="6"/>`,
  stol: `<path d="M16 5h16c4 0 6 3 6 6l2 20H21c-3 0-5-2-6-5l-4-14c-1-4 1-7 5-7z" fill="#8a63d6" ${O}/><path d="M17 30h31c8 0 8 11 0 11H17c-8 0-8-11 0-11z" fill="#a987ea" ${O}/><path d="M32 41v9M14 54l18-5 18 5" ${o} stroke-width="5"/><path d="M13 57h.1M32 58h.1M51 57h.1" stroke="#4a3426" stroke-width="9" stroke-linecap="round"/>`,
  porridge: `<path d="M46 26L58 6" stroke="#4a3426" stroke-width="8" stroke-linecap="round"/><path d="M46 26L58 6" stroke="#c98446" stroke-width="3.6" stroke-linecap="round"/><path d="M6 31h52c0 16-11 26-26 26S6 47 6 31z" fill="#4f97cf" ${O}/><ellipse cx="32" cy="31" rx="26" ry="8" fill="#fff6df" ${O}/><path d="M26 28h11v6H26z" fill="#ffd23c" stroke="#4a3426" stroke-width="2.2"/>`,
  boots: `<path d="M10 9h15v28c7 1 13 4 13 11v7H10z" fill="#ffd23c" ${O}/><path d="M31 6h15v29c7 1 13 4 13 11v7H31z" fill="#ffd23c" ${O}/><path d="M31 47h28M10 49h21M31 14h15M10 17h15" ${o}/>`,
  down: `<path d="M8 12h12v12h12v12h12v12h12" ${o} stroke-width="5"/><path d="M52 14v16M45 24l7 8 7-8" stroke="#7cc653" stroke-width="7" stroke-linecap="round" stroke-linejoin="round" fill="none"/>`,
  slide: `<path d="M14 58V16M26 58V16M14 26h12M14 36h12M14 46h12" ${o} stroke-width="4"/><path d="M12 12h16c8 0 8 26 16 33 4 4 9 3 14 3v9c-10 1-18-1-23-8-7-10-7-27-13-27H12z" fill="#e8574e" ${O}/>`,
  fridge: `<path d="M16 8c0-3 2-4 4-4h24c2 0 4 1 4 4v50H16z" fill="#8fd0bd" ${O}/><path d="M16 25h32" ${o}/><path d="M22 13v7M22 31v12" ${o} stroke-width="4"/><path d="M36 44l2-4 2 4 4 .6-3 3 .8 4.4-3.8-2-3.8 2 .8-4.4-3-3z" fill="#fff" ${o}/><path d="M20 58v3M44 58v3" ${o} stroke-width="4"/>`,
  egg: `<path d="M32 7c11 0 19 17 19 29S43 58 32 58 13 48 13 36 21 7 32 7z" fill="#f0c79c" ${O}/><path d="M14 35l7-5 6 7 6-8 6 8 6-6 5 4" ${o} stroke-width="3.4"/>`,
  whisk: `<path d="M44 20L56 8" stroke="#4a3426" stroke-width="11" stroke-linecap="round"/><path d="M44 20L56 8" stroke="#e2503f" stroke-width="6" stroke-linecap="round"/><path d="M44 20C30 14 6 32 8 56c24 2 42-22 36-36z" fill="#f4f7f8" ${O}/><path d="M44 20C34 24 14 40 8 56M44 20C40 30 24 50 8 56" ${o}/>`,
  bowl: `<path d="M6 26h52c0 18-10 30-26 30S6 44 6 26z" fill="#f4ead2" ${O}/><path d="M9 38h46" stroke="#3f8fd6" stroke-width="5"/><path d="M6 26c8-7 44-7 52 0" fill="#fbe7ae" ${O}/><path d="M16 14c2-4 6-4 6-8M30 14c2-4 6-4 6-8M44 14c2-4 6-4 6-8" ${o}/>`,
  vend: `<path d="M8 44h34c0 9-5 12-11 12H19c-6 0-11-3-11-12z" fill="#4a4a56" ${O}/><path d="M42 47l16-6" stroke="#4a3426" stroke-width="8" stroke-linecap="round"/><path d="M42 47l16-6" stroke="#d99a50" stroke-width="3.6" stroke-linecap="round"/><path d="M11 31c4-7 24-9 28-4 1 4-22 11-28 4z" fill="#f0b95a" ${O}/><path d="M40 22C42 8 24 3 16 11M16 5v7h7" ${o} stroke-width="4"/>`,
  toilet: `<path d="M17 6h30v17H17z" fill="#fff" ${O}/><path d="M14 27h36c0 12-6 17-11 19l2 13H23l2-13c-5-2-11-7-11-19z" fill="#fff" ${O}/><path d="M12 24h40v6H12z" fill="#c9824a" ${O}/><circle cx="41" cy="14" r="2.6" fill="#ffd23c" ${o}/>`,
  tandborste: `<path d="M8 50L42 16" stroke="#4a3426" stroke-width="11" stroke-linecap="round"/><path d="M8 50L42 16" stroke="#4f97cf" stroke-width="6" stroke-linecap="round"/><path d="M38 11l15 15-5 5-15-15z" fill="#4f97cf" ${O}/><path d="M41 8l4-4 15 15-4 4z" fill="#fff" ${O}/><path d="M47 4c4-4 14 4 12 11" stroke="#8fe6e4" stroke-width="4" fill="none" stroke-linecap="round"/>`,
  kar: `<path d="M5 31h54c0 14-6 21-14 21H19C11 52 5 45 5 31z" fill="#58bccf" ${O}/><path d="M18 52l-3 7M46 52l3 7" ${o} stroke-width="4"/><path d="M11 31V13c0-7 11-7 11 0" ${o} stroke-width="4"/><path d="M26 31c-3-7 4-10 8-7 2-6 12-4 12 1 6-1 7 5 4 6z" fill="#fff" ${O}/><circle cx="42" cy="12" r="4.5" fill="#dff6ff" ${o}/>`,
  lava: `<path d="M4 47c5-5 9 3 14 0s9 3 14 0 9 3 14 0 9 3 14 0v13H4z" fill="#ff7a2c" ${O}/><path d="M33 6c2 8 14 13 14 25 0 9-7 14-15 14s-15-5-15-14c0-6 4-8 5-14 4 2 5 5 5 8 4-5 6-10 6-19z" fill="#ffb52e" ${O}/><path d="M32 26c5 5 6 8 6 11 0 4-3 6-6 6s-6-2-6-6c0-3 4-6 6-11z" fill="#fff0a8"/>`,
  grammofon: `<path d="M10 42h40v14H10z" fill="#a8683a" ${O}/><path d="M30 42l-4-9C12 30 8 20 13 9c12-4 25 0 28 12l-9 7 4 14z" fill="#ffd23c" ${O}/><ellipse cx="18" cy="18" rx="6" ry="9" transform="rotate(-32 18 18)" fill="#8a5a1c" ${o}/><path d="M50 14v14M50 14l8-2v12" ${o} stroke-width="3.6"/><circle cx="47" cy="29" r="3.4" fill="#4a3426"/><circle cx="55" cy="25" r="3.4" fill="#4a3426"/>`,
  kikkert: `<path d="M8 27l34-15 6 14-34 15z" fill="#e2543f" ${O}/><path d="M42 9l8-3 8 18-8 4z" fill="#ffd23c" ${O}/><path d="M30 33L18 59M30 33l12 26M30 33v26" ${o} stroke-width="4"/>`,
  seng: `<path d="M6 14v42M58 30v26" ${o} stroke-width="5"/><path d="M6 32h52v14H6z" fill="#4f97cf" ${O}/><path d="M10 24h14c4 0 5 3 5 8H10z" fill="#fff" ${O}/><path d="M44 6c-5 9 3 16 11 13-3 6-14 7-18 0-3-6 1-12 7-13z" fill="#ffe27a" ${O}/>`,
  kiste: `<path d="M8 30C8 8 56 8 56 30z" fill="#a8683a" ${O}/><path d="M8 30h48v25H8z" fill="#b9763f" ${O}/><path d="M17 15v40M47 15v40" stroke="#ffd23c" stroke-width="5"/><path d="M27 26h10v12H27z" fill="#ffd23c" ${O}/><path d="M32 31v3" ${o} stroke-width="4"/>`,
  brev: `<path d="M6 16h52v34H6z" fill="#fff6df" ${O}/><path d="M6 17l26 20 26-20M6 50l19-18M58 50L39 32" ${o}/><path d="M32 31l2.4 4.6 5.2.8-3.8 3.6.9 5.1L32 42.7l-4.7 2.4.9-5.1-3.8-3.6 5.2-.8z" fill="#e8574e" ${o}/>`,
  magnet: `<path d="M10 14h14v20c0 12 16 12 16 0V14h14v21c0 29-44 29-44 0z" fill="#e8483c" ${O}/><path d="M10 14h14v10H10zM40 14h14v10H40z" fill="#eef3f6" ${O}/><path d="M17 40c4 13 26 13 30 0" stroke="#ff9d86" stroke-width="4" stroke-linecap="round" fill="none"/><path d="M12 7l2-4M22 7l-2-4M42 7l2-4M52 7l-2-4" ${o}/>`,
  hole: `<path d="M6 42c0-11 11-17 26-17s26 6 26 17-11 16-26 16S6 53 6 42z" fill="#8a5a34" ${O}/><path d="M13 42c0-7 8-11 19-11s19 4 19 11-8 10-19 10-19-3-19-10z" fill="#2c1a5c"/><path d="M22 41l1.6 3.4 3.6.4-2.7 2.5.8 3.6-3.3-1.9-3.2 1.9.8-3.6-2.7-2.5 3.6-.4zM40 36l1.2 2.6 2.8.3-2.1 1.9.6 2.8-2.5-1.4-2.5 1.4.6-2.8-2.1-1.9 2.8-.3z" fill="#ffd84d"/><path d="M18 18c2-4-2-6 0-10M32 16c2-4-2-6 0-10M46 18c2-4-2-6 0-10" stroke="#a58bff" stroke-width="4" stroke-linecap="round" fill="none"/>`,
  hop: `<path d="M6 47c0-9 11-14 26-14s26 5 26 14-11 13-26 13S6 56 6 47z" fill="#8a5a34" ${O}/><path d="M13 47c0-6 8-9 19-9s19 3 19 9-8 8-19 8-19-2-19-8z" fill="#2c1a5c"/><path d="M32 6v32M20 28l12 14 12-14" stroke="#4a3426" stroke-width="11" stroke-linecap="round" stroke-linejoin="round" fill="none"/><path d="M32 6v32M20 28l12 14 12-14" stroke="#7cc653" stroke-width="6" stroke-linecap="round" stroke-linejoin="round" fill="none"/>`,
  needle: `<path d="M8 56L46 18" ${o} stroke-width="8"/><path d="M8 56L46 18" stroke="#eef3f6" stroke-width="4" stroke-linecap="round"/><path d="M43 14c5-6 13 2 7 7s-12-1-7-7z" fill="#eef3f6" ${O}/><path d="M47 17c12 2 10 16 0 17s-14 12-3 15 12 9 6 11" stroke="#e8483c" stroke-width="4" stroke-linecap="round" fill="none"/>`,
  hale: `<g fill="#4a3426"><circle cx="27" cy="57" r="7.3"/><circle cx="20" cy="50" r="9.8"/><circle cx="15.5" cy="41" r="11.8"/><circle cx="15.5" cy="31" r="13.3"/><circle cx="20.5" cy="21.5" r="14.3"/><circle cx="30.5" cy="15" r="14.3"/><circle cx="41.5" cy="15" r="13.3"/><circle cx="49.5" cy="21" r="11.3"/><circle cx="51.5" cy="29" r="8.3"/></g><circle cx="27" cy="57" r="4.5" fill="#ff5a5a"/><circle cx="20" cy="50" r="7" fill="#ff5a5a"/><circle cx="15.5" cy="41" r="9" fill="#ff9a2e"/><circle cx="15.5" cy="31" r="10.5" fill="#ffd93b"/><circle cx="20.5" cy="21.5" r="11.5" fill="#6fd45a"/><circle cx="30.5" cy="15" r="11.5" fill="#36c7d8"/><circle cx="41.5" cy="15" r="10.5" fill="#5a86ff"/><circle cx="49.5" cy="21" r="8.5" fill="#a064ff"/><circle cx="51.5" cy="29" r="5.5" fill="#ff62b0"/><path d="M23 15c3-4 8-6 12-6" stroke="#fff" stroke-width="3.4" stroke-linecap="round" fill="none" opacity=".75"/>`,
  turn: `<path d="M51 28C48 12 26 8 16 21M13 36c3 16 25 20 35 7" stroke="#4a3426" stroke-width="10" stroke-linecap="round" fill="none"/><path d="M51 28C48 12 26 8 16 21M13 36c3 16 25 20 35 7" stroke="#ffd23c" stroke-width="5" stroke-linecap="round" fill="none"/><path d="M10 10l3 16 15-5zM54 54l-3-16-15 5z" fill="#ffd23c" ${O}/>`,
  clock: `<circle cx="32" cy="32" r="25" fill="#fff" ${O}/><path d="M32 17v15l11 7" ${o} stroke-width="5"/><path d="M32 10h.1M54 32h.1M32 54h.1M10 32h.1" stroke="#e8574e" stroke-width="5" stroke-linecap="round"/>`,
};
export const ICONS = Object.keys(I);
/** A picture that is only drawn when it is wanted for the first time: a certain letter, say. */
const later = {};
export const addIcon = (name, make) => void (later[name] = make);
const drawn = (name) => (I[name] ??= later[name]?.()) ?? I.star;
export const icon = (name, cls = "") => `<svg class="ic ${cls}" viewBox="0 0 64 64" aria-hidden="true">${drawn(name)}</svg>`;

/** A paper blob with a pencilled edge, never twice the same. */
export function blob(seed = 1, { w = 100, h = 100, r = 0.5, wob = 0.03, fill = "#fffdf6", stroke = "#4a3426", sw = 2.6 } = {}) {
  let a = seed * 9301 + 49297;
  const rnd = () => ((a = (a * 9301 + 49297) % 233280) / 233280 - 0.5) * 2;
  const pts = [],
    m = sw * 1.5;
  if (r < 0.2) {
    // A sheet of paper, cut out by hand: soft corners and sides that are not quite straight
    const q = r * Math.min(w, h) * 1.25,
      bow = wob * Math.min(w, h) * 0.55;
    for (let c = 0; c < 4; c++) {
      const right = c === 0 || c === 1,
        down = c === 1 || c === 2,
        X = right ? w - m - q : m + q,
        Y = down ? h - m - q : m + q,
        k = q * (1 + rnd() * 0.16);
      for (let i = 0; i < 4; i++) {
        const t = ((c - 1) * Math.PI) / 2 + (i / 3) * (Math.PI / 2);
        pts.push([X + (right ? q - k : k - q) + Math.cos(t) * k, Y + (down ? q - k : k - q) + Math.sin(t) * k]);
      }
      // On the way to the next corner
      const side = c % 2 ? [-1, 0] : [0, 1],
        flip = c < 2 ? 1 : -1,
        len = (c % 2 ? w : h) - 2 * (m + q);
      const from = [c % 2 ? (flip > 0 ? w - m - q : m + q) : right ? w - m : m, c % 2 ? (down ? h - m : m) : flip > 0 ? m + q : h - m - q];
      for (const t of [0.3, 0.68]) pts.push([from[0] + side[0] * flip * len * t + (c % 2 ? 0 : rnd() * bow), from[1] + side[1] * flip * len * t + (c % 2 ? rnd() * bow : 0)]);
    }
  } else
    for (let i = 0; i < 18; i++) {
      const t = (i / 18) * Math.PI * 2,
        e = 2 / Math.max(0.12, r * 2),
        c = Math.cos(t),
        s = Math.sin(t);
      const x = Math.sign(c) * Math.abs(c) ** (2 / e),
        y = Math.sign(s) * Math.abs(s) ** (2 / e),
        k = 1 + rnd() * wob;
      pts.push([w / 2 + x * (w / 2 - m) * k, h / 2 + y * (h / 2 - m) * k]);
    }
  // A soft line through all of them; a long side never pulls a short corner out of shape
  const n = pts.length,
    way = (i) => {
      const p = pts[(i + n - 1) % n],
        q = pts[(i + 1) % n],
        l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1;
      return [(q[0] - p[0]) / l, (q[1] - p[1]) / l];
    };
  let d = `M${pts[0][0].toFixed(1)} ${pts[0][1].toFixed(1)}`;
  for (let i = 0; i < n; i++) {
    const p = pts[i],
      q = pts[(i + 1) % n],
      l = Math.hypot(q[0] - p[0], q[1] - p[1]) / 3,
      a = way(i),
      b = way((i + 1) % n);
    d += `C${(p[0] + a[0] * l).toFixed(1)} ${(p[1] + a[1] * l).toFixed(1)} ${(q[0] - b[0] * l).toFixed(1)} ${(q[1] - b[1] * l).toFixed(1)} ${q[0].toFixed(1)} ${q[1].toFixed(1)}`;
  }
  return `<svg class="blob" viewBox="0 0 ${w} ${h}" preserveAspectRatio="none" aria-hidden="true"><path d="${d}Z" fill="${fill}" stroke="${stroke}" stroke-width="${sw}" vector-effect="non-scaling-stroke"/></svg>`;
}

// --- The child: three ways to wear the hair, coloured by --hair and --skin ---
const h = 'stroke="#4a3426" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"';
const head = `<path d="M17 34c0 26 30 26 30 0V24H17z" fill="var(--skin, #f7d9bd)" ${h}/><path d="M25 37h.1M39 37h.1" stroke="#4a3426" stroke-width="5" stroke-linecap="round"/><path d="M28 45c2 2 6 2 8 0" fill="none" ${h}/>`;
export const HAIR = {
  buns: `<svg class="ic" viewBox="0 0 64 64"><circle cx="13" cy="15" r="9" fill="var(--hair, #9a6a48)" ${h}/><circle cx="51" cy="15" r="9" fill="var(--hair, #9a6a48)" ${h}/>${head}<path d="M15 34C12 8 52 8 49 34c-4-8-9-11-13-12-4 6-13 7-21 12z" fill="var(--hair, #9a6a48)" ${h}/></svg>`,
  short: `<svg class="ic" viewBox="0 0 64 64">${head}<path d="M14 36C8 6 56 4 50 36c-2-6-3-9-6-12-3 3-7 1-9-1-4 4-9 4-13 2-3 3-6 6-8 11z" fill="var(--hair, #9a6a48)" ${h}/></svg>`,
  long: `<svg class="ic" viewBox="0 0 64 64"><path d="M11 57C4 6 60 6 53 57z" fill="var(--hair, #9a6a48)" ${h}/>${head}<path d="M15 36C10 8 54 8 49 36c-3-8-7-11-17-13-9 2-14 5-17 13z" fill="var(--hair, #9a6a48)" ${h}/></svg>`,
};
// What the colours are for, in the colour that is chosen
export const PICK = {
  hair: `<svg class="ic" viewBox="0 0 64 64"><circle cx="14" cy="17" r="10" fill="var(--c)" ${h}/><circle cx="50" cy="17" r="10" fill="var(--c)" ${h}/><path d="M12 44C6 6 58 6 52 44c-4-11-9-16-15-18-5 8-14 10-25 18z" fill="var(--c)" ${h}/></svg>`,
  skin: `<svg class="ic" viewBox="0 0 64 64"><path d="M20 58c-5-9-11-18-12-24-1-4 5-6 7-2l5 8-3-26c0-5 7-5 8 0l3 17 1-21c0-5 8-5 8 0l1 21 5-16c2-5 8-3 7 2l-5 21 6-5c4-3 8 1 5 5-4 6-8 14-13 20z" fill="var(--c)" ${h}/></svg>`,
  outfit: `<svg class="ic" viewBox="0 0 64 64"><path d="M22 10c3 6 17 6 20 0l12 7 6 23-9 3-4-12 2 27H15l2-27-4 12-9-3 6-23z" fill="var(--c)" ${h}/><path d="M32 16v41" ${h}/><path d="M38 28h.1M38 38h.1M38 48h.1" stroke="#ffd23c" stroke-width="6" stroke-linecap="round"/></svg>`,
  shoes: `<svg class="ic" viewBox="0 0 64 64"><path d="M21 8h22l1 27c9 1 15 5 16 12v6H22c-3 0-4-1-4-4z" fill="var(--c)" ${h}/><path d="M18 52h42v3c0 2-1 3-3 3H21c-2 0-3-1-3-3z" fill="#fff1c4" ${h}/><path d="M20 8h24v8H20z" fill="#fff1c4" ${h}/><path d="M46 39c4 1 7 2 9 5" stroke="#fff" stroke-width="3.4" stroke-linecap="round" fill="none"/></svg>`,
};
