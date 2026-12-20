const paths = {
  paw: '<ellipse cx="12" cy="16" rx="5.5" ry="4.2"/><ellipse cx="5.5" cy="9" rx="2.3" ry="3" transform="rotate(-20 5.5 9)"/><ellipse cx="11.5" cy="5.5" rx="2.3" ry="3"/><ellipse cx="18" cy="8" rx="2.3" ry="3" transform="rotate(20 18 8)"/>',
  spark: '<path d="m12 2 2.8 7.2L22 12l-7.2 2.8L12 22l-2.8-7.2L2 12l7.2-2.8Z"/>',
  bolt: '<path d="m13 2-9 12h7l-1 8 10-13h-7z"/>',
  home: '<path d="m3 10 9-7 9 7v11H3Z"/><path d="M9 21v-8h6v8M2 10h20"/>',
  leaf: '<path d="M20 3C7 1 1 7 5 15s17 4 15-12Z"/><path d="m4 21 11-11"/>',
  lock: '<rect x="5" y="10" width="14" height="11" rx="3"/><path d="M8 10V7a4 4 0 0 1 8 0v3M12 14v3"/>',
  arrow: '<path d="M4 12h15m-6-6 6 6-6 6"/>',
  carrot: '<path d="m14 7 3 3c3 3-10 11-13 10-1-3 7-16 10-13Zm0-1V2m3 5 4-4M7 12l3 2"/>',
  drop: '<path d="M12 2S5 10 5 15a7 7 0 0 0 14 0c0-5-7-13-7-13Z"/><path d="M8 15a4 4 0 0 0 4 4"/>',
  box: '<path d="m3 7 9-5 9 5v11l-9 4-9-4Zm0 0 9 5 9-5M12 12v10M8 4l9 5"/>',
  check: '<path d="m5 12 4 4L19 6"/>',
  close: '<path d="m6 6 12 12M6 18 18 6"/>',
  sound: '<path d="M3 9h4l5-5v16l-5-5H3ZM16 8c3 2 3 6 0 8m3-11c5 4 5 10 0 14"/>',
  mute: '<path d="M3 9h4l5-5v16l-5-5H3ZM16 9l6 6m-6 0 6-6"/>',
  help: '<circle cx="12" cy="12" r="9"/><path d="M9 8a3 3 0 0 1 6 1c0 2-3 2-3 5m0 3v.1"/>',
  eye: '<path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/>',
  heart: '<path d="M12 21S1 14 3 7c1-5 7-5 9 0 2-5 8-5 9 0 2 7-9 14-9 14Z"/>',
  monster: '<path d="M5 10 3 3l6 4m6 0 6-4-2 7M4 13a8 8 0 0 1 16 0v7H4Z"/><path d="M8 13v2m8-2v2m-6 3h4"/>',
  gear: '<circle cx="12" cy="12" r="4"/><path d="m12 2 2 3 4-1 1 4 3 2-2 4 1 4-4 1-3 3-3-3-4 1-1-4-3-2 2-4-1-4 4-1Z"/>',
  moon: '<path d="M20 15.8A9 9 0 0 1 8.2 4a9 9 0 1 0 11.8 11.8Z"/><path d="m17 2 .7 2.3L20 5l-2.3.7L17 8l-.7-2.3L14 5l2.3-.7Z"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5"/>',
};
export function icon(name, cls = '') {
  return `<svg class="icon ${cls}" viewBox="0 0 24 24" fill="${['paw', 'spark', 'bolt'].includes(name) ? 'currentColor' : 'none'}" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths[name] || paths.spark}</svg>`;
}
