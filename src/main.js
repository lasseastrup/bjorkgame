import '@fontsource/dm-sans/400.css';
import '@fontsource/dm-sans/500.css';
import '@fontsource/dm-sans/600.css';
import '@fontsource/dm-sans/700.css';
import '@fontsource/outfit/500.css';
import '@fontsource/outfit/600.css';
import './style.css';
import './child-ui.css';
import * as THREE from 'three';
import { icon } from './icons.js';
import { picture } from './pictures.js';
import { newGame, restoreGame, DEFAULT_HERO, TASKS, MONSTERS, MAX_ENERGY } from './state.js';
import { createGame } from './game.js';
import { makeHero } from './world.js';

const SAVE_KEY = 'bjorkgame.pote-og-magi.v1';
let saved = null;
try { saved = restoreGame(localStorage.getItem(SAVE_KEY)); } catch { /* The game also works without storage. */ }
const state = saved || newGame();
let draftHero = { ...state.hero }, started = false, soundOn = false, audioContext, toastTimer, game, currentZone = 'shop', nearbyMonster = null;
const $ = selector => document.querySelector(selector);
const app = $('#app');

app.innerHTML = `
  <canvas id="world" aria-label="3D-verden med dyrehandel, monstre og en hemmelig kælder"></canvas>
  <div class="vignette" aria-hidden="true"></div>
  <header class="topbar">
    <a class="brand" href="#" aria-label="Pote og magi"> <span class="brand-mark">${icon('paw')}</span><span>Pote <i>&</i> magi<small>BJØRKS VERDEN</small></span></a>
    <nav class="locations playing" aria-label="Vælg sted">
      <button data-zone="shop" class="selected">${picture('shop', true)}<span>Butik</span></button>
      <button data-zone="garden">${picture('forest', true)}<span>Skov</span></button>
      <button data-zone="basement">${picture('cage', true)}<span>Bur</span></button>
    </nav>
    <div class="utilities"><button id="mood" class="icon-button" aria-label="Skift til skumring" title="Skift til skumring">${icon('moon')}</button><button id="sound" class="icon-button" aria-label="Slå lyd til" title="Slå lyd til">${icon('mute')}</button><button id="help" class="icon-button" aria-label="Sådan spiller du" title="Sådan spiller du">${icon('help')}</button></div>
  </header>

  <section id="welcome" aria-labelledby="welcome-title">
    <div class="welcome-copy">
      <h1 id="welcome-title">Din butik.<br><em>Dit eventyr.</em></h1>
      <div class="picture-story" aria-label="Pas dyr, brug magi, fang monstre">${picture('food')}${icon('arrow')}${picture('bubble')}${icon('arrow')}${picture('cage')}</div>
      <section class="creator" aria-label="Lav din egen figur">
        <div class="creator-top"><h2>Lav din helt</h2><span class="tiny-star">✦</span></div>
        <div class="creator-main"><div class="hero-preview"><canvas id="hero-preview" aria-label="Din figurs udseende"></canvas><span>Din helt</span></div>
        <div class="creator-fields"><label for="hero-name">Navn</label><input id="hero-name" maxlength="18" autocomplete="off" placeholder="Dit heltenavn" />
          <fieldset><legend>Tøj</legend><div class="swatches" id="outfit-colors"></div></fieldset>
          <fieldset><legend>Hår</legend><div class="swatches" id="hair-colors"></div></fieldset>
          <fieldset><legend>Hud</legend><div class="swatches" id="skin-colors"></div></fieldset>
        </div></div>
        <div class="hairstyles" role="group" aria-label="Frisure"><button data-style="buns">To knolde</button><button data-style="short">Kort hår</button><button data-style="long">Langt hår</button></div>
      </section>
      <button id="start" class="primary start-button"><span>${saved ? 'Spil videre' : 'Spil'}</span>${icon('arrow')}</button>
    </div>
    <div class="secret-note">${picture('cage')}<strong>Shhh …</strong></div>
  </section>

  <main class="playing" aria-label="Spillets knapper">
    <div class="stats"><div class="stat energy">${icon('bolt')}<span><b id="energy">4</b><small> magi</small></span><div id="energy-dots" aria-hidden="true"></div></div><button class="stat collection-stat" id="collection" aria-label="Dine monstre"><div id="collection-faces"></div><span><b id="caught">0</b><small>/5</small></span></button></div>
    <aside class="quest-card">
      <button class="quest-heading" id="toggle-quests" aria-expanded="true">${picture('food', true)}<span><strong>Pas dyr</strong></span><span class="quest-chevron">−</span></button>
      <div class="quest-body"><div class="mission"><span>Fang 5 monstre</span><b id="mission-count">0/5</b></div><div class="mission-track"><span id="mission-progress"></span></div>
      <p class="task-title">Få magi ${icon('bolt')}</p><div class="task-list">${TASKS.map(t => `<button class="task" data-task="${t.id}" aria-label="${t.label}">${picture(t.id, true)}<span>${t.short}</span><b>+3 ${icon('bolt')}</b></button>`).join('')}</div></div>
    </aside>
    <div class="radar">${picture('drone', true)}<div><strong id="radar-label">Du er sikker</strong><div class="radar-track"><span id="radar-fill"></span></div></div><span class="radar-dot"></span></div>
    <div class="scene-label"><span class="scene-dot"></span><span id="scene-name">DYREHANDLEN</span><span class="scene-divider">/</span><span id="scene-detail">En helt almindelig arbejdsdag</span></div>
    <div class="controls-help"><span><kbd>W A S D</kbd> gå</span><span><kbd>mellemrum</kbd> magi</span><span>eller klik for at gå</span></div>
    <div class="bottom-controls">
      <div class="joystick" id="joystick" role="group" aria-label="Hold og træk for at gå"><span class="joystick-ring"></span><span id="joystick-knob">${icon('paw')}</span></div>
      <div class="action-stack"><div id="target-hint" class="target-hint">${picture('muffin', true)}<span>Find et monster</span></div><div class="action-row"><button id="hide" class="hide-button">${picture('hide', true)}<span>Gem</span><kbd>H</kbd></button><button id="cast" class="cast-button">${picture('bubble', true)}<span>Fang</span><kbd>␣</kbd></button><button id="interact" class="interact-button" hidden>${picture('food', true)}<span>Hjælp</span></button></div></div>
    </div>
    <div class="save-status" id="save-status">${icon('check')} Gemt</div>
  </main>
  <div id="toast" role="status" aria-live="polite"></div>
  <dialog id="modal"><button class="modal-close icon-button" aria-label="Luk">${icon('close')}</button><div id="modal-content"></div></dialog>
  <div id="webgl-error" hidden><h1>Spillet kunne ikke starte</h1><p>Prøv at åbne det i en nyere Chrome- eller Safari-browser med 3D slået til.</p></div>
`;

$('#hero-name').value = draftHero.name;
const palettes = {
  outfit: [['#9b83cb', 'Lilla'], ['#73a899', 'Grøn'], ['#de927e', 'Koral'], ['#e4ba65', 'Gul'], ['#80aabe', 'Blå']],
  hair: [['#654538', 'Brunt'], ['#dcb566', 'Blondt'], ['#342f38', 'Sort'], ['#cc837f', 'Rosa'], ['#a0633c', 'Rødt']],
  skin: [['#f7d1af', 'Lys'], ['#e9b18a', 'Gylden'], ['#bd805a', 'Brun'], ['#80533f', 'Mørk']],
};
for (const [key, colors] of Object.entries(palettes)) {
  $(`#${key}-colors`).innerHTML = colors.map(([color, label]) => `<button style="--swatch:${color}" data-color="${color}" aria-label="${label}" aria-pressed="${draftHero[key] === color}" title="${label}">${draftHero[key] === color ? icon('check') : ''}</button>`).join('');
  $(`#${key}-colors`).addEventListener('click', event => { const b = event.target.closest('button'); if (!b) return; draftHero[key] = b.dataset.color; updateAppearance(); });
}
document.querySelectorAll('[data-style]').forEach(b => b.addEventListener('click', () => { draftHero.style = b.dataset.style; updateAppearance(); }));

let previewRenderer, previewScene, previewCamera, previewHero, previewFrame;
function initializeHeroPreview() {
  previewRenderer = new THREE.WebGLRenderer({ canvas: $('#hero-preview'), antialias: true, alpha: true });
  previewRenderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.7)); previewRenderer.setSize(138, 165, false);
  previewRenderer.outputColorSpace = THREE.SRGBColorSpace;
  previewScene = new THREE.Scene(); previewScene.add(new THREE.HemisphereLight('#fff8eb', '#8e9c85', 3));
  const light = new THREE.DirectionalLight('#fff7e8', 3); light.position.set(-3, 5, 6); previewScene.add(light);
  previewCamera = new THREE.PerspectiveCamera(29, 138 / 165, 0.1, 50); previewCamera.position.set(1.9, 1.8, 4.7); previewCamera.lookAt(0, 1, 0);
  function draw(t) { if (started) return; previewFrame = requestAnimationFrame(draw); if (previewHero) previewHero.rotation.y = Math.sin(t * 0.0007) * 0.2; previewRenderer.render(previewScene, previewCamera); } draw(0);
}
function updateAppearance() {
  for (const key of Object.keys(palettes)) document.querySelectorAll(`#${key}-colors button`).forEach(b => { const selected = b.dataset.color === draftHero[key]; b.setAttribute('aria-pressed', selected); b.innerHTML = selected ? icon('check') : ''; });
  document.querySelectorAll('[data-style]').forEach(b => b.setAttribute('aria-pressed', b.dataset.style === draftHero.style));
  if (previewScene) { if (previewHero) previewScene.remove(previewHero); previewHero = makeHero(draftHero); previewScene.add(previewHero); }
}
function save() {
  if (!started) return;
  try { localStorage.setItem(SAVE_KEY, JSON.stringify(state)); $('#save-status').innerHTML = `${icon('check')} Gemt`; }
  catch { $('#save-status').textContent = 'Spillet er ikke gemt'; }
}
function refresh() {
  $('#energy').textContent = state.energy; $('#caught').textContent = state.captured.length;
  $('#collection-faces').innerHTML = MONSTERS.map(m => `<span class="${state.captured.includes(m.id) ? 'caught' : ''}">${picture(m.id, true)}</span>`).join('');
  $('#collection').setAttribute('aria-label', `${state.captured.length} af 5 monstre`);
  $('#energy-dots').innerHTML = Array.from({ length: MAX_ENERGY }, (_, i) => `<i class="${i < state.energy ? 'full' : ''}"></i>`).join('');
  $('#mission-count').textContent = `${state.captured.length}/5`; $('#mission-progress').style.width = `${state.captured.length * 20}%`;
  $('.energy').classList.toggle('empty', state.energy === 0);
  if (nearbyMonster) showTarget(nearbyMonster);
  if (currentZone === 'basement') $('#cast span').textContent = state.shield ? 'Låst' : 'Lås';
  save();
}
function toast(message, symbol = 'spark') {
  const pictures = { lock: 'cage', eye: 'drone', leaf: 'hide', paw: 'food', monster: 'muffin', spark: 'bubble' };
  const art = pictures[symbol] || (['food', 'water', 'boxes', ...MONSTERS.map(m => m.id)].includes(symbol) ? symbol : null);
  clearTimeout(toastTimer); $('#toast').innerHTML = `${art ? picture(art, true) : icon(symbol)}<span></span>`; $('#toast span').textContent = message;
  $('#toast').classList.add('visible'); toastTimer = setTimeout(() => $('#toast').classList.remove('visible'), 3400); speak(message);
}
function showTarget(monster) {
  $('#target-hint').innerHTML = `${picture(monster.id, true)}<span>${monster.name}</span><span class="bubble-pips" aria-label="${monster.danger - (state.hits[monster.id] || 0)} bobler">${'○'.repeat(monster.danger - (state.hits[monster.id] || 0))}</span>`;
}
function setQuestsExpanded(expanded) { $('.quest-card').classList.toggle('collapsed', !expanded); $('#toggle-quests').setAttribute('aria-expanded', expanded); $('.quest-chevron').textContent = expanded ? '−' : '+'; }
function danishVoice() { return window.speechSynthesis?.getVoices().find(v => /^da([-_]|$)/i.test(v.lang)); }
function speak(text) {
  const voice = danishVoice(); if (!soundOn || !voice) return;
  window.speechSynthesis.cancel(); const speech = new SpeechSynthesisUtterance(text); speech.lang = 'da-DK'; speech.voice = voice; speech.rate = 0.88; window.speechSynthesis.speak(speech);
}
function soundButton() { $('#sound').innerHTML = icon(soundOn ? 'sound' : 'mute'); $('#sound').setAttribute('aria-label', soundOn ? 'Slå lyd fra' : 'Slå lyd til'); $('#sound').title = soundOn ? 'Slå lyd fra' : 'Slå lyd til'; }
window.speechSynthesis?.addEventListener('voiceschanged', () => { if ($('#hear-guide')) $('#hear-guide').hidden = !danishVoice(); });
function playSound(type) {
  if (!soundOn) return;
  try {
    audioContext ||= new (window.AudioContext || window.webkitAudioContext)(); if (audioContext.state === 'suspended') audioContext.resume();
    const notes = type === 'catch' ? [523, 659, 784, 1047] : type === 'task' ? [440, 554, 659] : type === 'alert' ? [294, 247] : [659, 880];
    notes.forEach((f, i) => { const osc = audioContext.createOscillator(), gain = audioContext.createGain(), start = audioContext.currentTime + i * 0.09; osc.type = 'sine'; osc.frequency.setValueAtTime(f, start); gain.gain.setValueAtTime(0, start); gain.gain.linearRampToValueAtTime(0.06, start + 0.015); gain.gain.exponentialRampToValueAtTime(0.001, start + 0.25); osc.connect(gain); gain.connect(audioContext.destination); osc.start(start); osc.stop(start + 0.3); });
  } catch { soundOn = false; }
}
function openModal(html) { $('#modal-content').innerHTML = html; $('#modal').showModal(); game?.pause(true); }
function closeModal() { $('#modal').close(); game?.pause(false); window.speechSynthesis?.cancel(); }
$('.modal-close').addEventListener('click', closeModal);
$('#modal').addEventListener('cancel', () => game?.pause(false));
$('#modal').addEventListener('click', e => { if (e.target === $('#modal')) { const r = $('#modal').getBoundingClientRect(); if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) closeModal(); } });

try {
  initializeHeroPreview(); updateAppearance();
  game = createGame($('#world'), state, {
    change: refresh, toast, sound: playSound,
    zone(zone) {
      currentZone = zone; nearbyMonster = null;
      document.querySelectorAll('[data-zone]').forEach(b => { b.classList.toggle('selected', b.dataset.zone === zone); b.setAttribute('aria-pressed', b.dataset.zone === zone); });
      const labels = { shop: ['DYREHANDLEN', 'En helt almindelig arbejdsdag'], garden: ['MONSTERHAVEN', 'Her gemmer det mærkelige sig'], basement: ['DEN HEMMELIGE KÆLDER', 'Shhh … ingen må vide det'] };
      $('#scene-name').textContent = labels[zone][0]; $('#scene-detail').textContent = labels[zone][1];
      $('#hide').hidden = zone === 'basement'; $('.radar').hidden = zone === 'basement';
      $('#cast').innerHTML = zone === 'basement' ? `${picture('cage', true)}<span>${state.shield ? 'Låst' : 'Lås'}</span>` : `${picture('bubble', true)}<span>Fang</span><kbd>␣</kbd>`;
      $('#target-hint').innerHTML = zone === 'basement' ? `${picture('cage', true)}<span>Lås buret</span>` : `${picture('muffin', true)}<span>Find et monster</span>`;
    },
    hide(hidden) { $('#hide').classList.toggle('active', hidden); $('#hide').setAttribute('aria-pressed', hidden); $('#hide span').textContent = hidden ? 'Skjult' : 'Gem'; $('#radar-label').textContent = hidden ? 'Du er gemt' : 'Du er sikker'; },
    radar(value, hidden) { $('#radar-fill').style.width = `${value}%`; $('.radar').classList.toggle('warning', value > 20); $('#hide').classList.toggle('attention', value > 20 && !hidden); $('#radar-label').textContent = hidden ? 'Du er gemt' : value > 20 ? 'Gem dig!' : 'Du er sikker'; },
    nearby(monster, task, zone) {
      nearbyMonster = monster;
      if (monster) showTarget(monster);
      else $('#target-hint').innerHTML = zone === 'basement' ? `${picture('cage', true)}<span>Lås buret</span>` : task ? `${picture(task.id, true)}<span>Hjælp her</span>` : `${picture('muffin', true)}<span>Find et monster</span>`;
      $('#interact').hidden = !task || zone === 'basement'; if (task) $('#interact').innerHTML = `${picture(task.id, true)}<span>${task.short}</span>`;
    },
    needsMagic() { game.teleport('shop'); setQuestsExpanded(true); toast('Giv mad. Få magi!', 'food'); },
    win() { setTimeout(() => { openModal(`<h2>Du klarede det! ${icon('spark')}</h2><div class="win-monsters">${MONSTERS.map(m => picture(m.id)).join('')}</div><button class="primary" id="visit-cage">Se dine monstre ${icon('arrow')}</button>`); $('#visit-cage').onclick = () => { closeModal(); game.teleport('basement'); }; }, 850); },
  });
} catch (error) {
  console.error(error); $('#webgl-error').hidden = false; $('#start').disabled = true;
}
if (import.meta.env.DEV) window.bjorkDiagnostics = () => game?.inspect();

$('#start').addEventListener('click', () => {
  draftHero.name = $('#hero-name').value.trim().slice(0, 18) || DEFAULT_HERO.name; state.hero = { ...draftHero }; game.updateHero(draftHero);
  started = true; app.classList.add('started'); cancelAnimationFrame(previewFrame); previewRenderer?.dispose(); game.start(); save();
  if (window.innerWidth <= 760 || window.innerHeight < 550) setQuestsExpanded(false);
  let firstTime = true; try { firstTime = localStorage.getItem(`${SAVE_KEY}.guide`) !== '1'; } catch { /* Picture guide works without storage. */ }
  if (firstTime) showGuide(true); else toast(`Hej ${state.hero.name}!`, 'paw');
});
$('.brand').addEventListener('click', e => { e.preventDefault(); if (started) $('#help').click(); });
document.querySelectorAll('[data-zone]').forEach(b => b.addEventListener('click', () => game?.teleport(b.dataset.zone)));
document.querySelectorAll('[data-task]').forEach(b => b.addEventListener('click', () => { game?.goToTask(b.dataset.task); if (window.innerWidth <= 760 || window.innerHeight < 550) setQuestsExpanded(false); }));
$('#cast').addEventListener('click', () => game?.cast()); $('#hide').addEventListener('click', () => game?.toggleHide()); $('#interact').addEventListener('click', () => game?.interact());
$('#toggle-quests').addEventListener('click', () => { const isCollapsed = $('.quest-card').classList.toggle('collapsed'); $('#toggle-quests').setAttribute('aria-expanded', !isCollapsed); $('.quest-chevron').textContent = isCollapsed ? '+' : '−'; });
$('#sound').addEventListener('click', () => { soundOn = !soundOn; soundButton(); playSound('task'); if (soundOn) speak('Lyd er slået til.'); else window.speechSynthesis?.cancel(); });
let eveningOn = false;
$('#mood').addEventListener('click', () => { eveningOn = !eveningOn; game?.setEvening(eveningOn); $('#mood').innerHTML = icon(eveningOn ? 'sun' : 'moon'); $('#mood').setAttribute('aria-label', eveningOn ? 'Skift til solskin' : 'Skift til skumring'); $('#mood').title = eveningOn ? 'Skift til solskin' : 'Skift til skumring'; toast(eveningOn ? 'Nu er det aften.' : 'Nu er det dag.', eveningOn ? 'moon' : 'sun'); });
function showGuide(intro = false) {
  openModal(`<h2>Sådan gør du</h2><div class="picture-guide"><div>${picture('food')}<strong>1. Giv mad</strong><small>Få magi ${icon('bolt')}</small></div><div>${picture('bubble')}<strong>2. Fang monstre</strong><small>Tryk på Fang</small></div><div>${picture('hide')}<strong>3. Gem dig</strong><small>Stå stille</small></div><div>${picture('cage')}<strong>4. Lås buret</strong><small>Tryk på Lås</small></div></div><div class="walk-guide"><span aria-hidden="true">☝️</span> Tryk for at gå</div><div class="guide-actions"><button id="hear-guide" class="hear-button" ${danishVoice() ? '' : 'hidden'}>${icon('sound')} Hør</button><button id="guide-play" class="primary">${started ? 'Spil' : 'OK'} ${icon('arrow')}</button></div>${started && !intro ? '<details class="parent-tools"><summary>Til voksne</summary><p>WASD: gå · mellemrum: fang · H: gem</p><button id="restart" class="text-button">Nyt spil</button></details>' : ''}`);
  $('#guide-play').onclick = () => { try { localStorage.setItem(`${SAVE_KEY}.guide`, '1'); } catch { /* Optional local persistence. */ } closeModal(); if (intro) toast('Tryk på et billede.', 'food'); };
  $('#hear-guide').onclick = () => { soundOn = true; soundButton(); speak('Tryk der, hvor du vil gå. Giv dyrene mad. Så får du magi. Find et monster, og tryk Fang. Når dronen kommer, tryk Gem, og stå stille. Dine monstre bor i buret. Tryk Lås for at passe på dem.'); };
  if ($('#restart')) $('#restart').onclick = () => {
    $('#modal-content').innerHTML = `<h2>Start forfra?</h2><p>Alle monstre bliver fri.</p><button class="primary" id="confirm-restart">Ja</button><button class="text-button" id="cancel-restart">Nej</button>`;
    $('#cancel-restart').onclick = closeModal;
    $('#confirm-restart').onclick = () => { Object.assign(state, newGame(state.hero)); game.reset(); closeModal(); toast('Et nyt spil!', 'spark'); };
  };
}
$('#help').addEventListener('click', () => showGuide());
$('#collection').addEventListener('click', () => {
  openModal(`<h2>Dine monstre</h2><div class="monster-list">${MONSTERS.map(m => `<div class="monster-row ${state.captured.includes(m.id) ? 'found' : ''}">${picture(m.id)}<div><strong>${m.name}</strong><small class="bubble-pips" aria-label="${m.danger} bobler">${'○'.repeat(m.danger)}</small></div><b>${state.captured.includes(m.id) ? icon('check') : ''}</b></div>`).join('')}</div><button class="primary" id="see-basement">${picture('cage', true)} Se buret ${icon('arrow')}</button>`);
  $('#see-basement').onclick = () => { closeModal(); game.teleport('basement'); };
});

// Pointer capture supports one finger walking while a second finger casts a spell.
let joystickPointer = null;
const joystick = $('#joystick'), knob = $('#joystick-knob');
function moveJoystick(e) {
  if (e.pointerId !== joystickPointer) return;
  const r = joystick.getBoundingClientRect(), max = r.width * 0.31;
  let x = e.clientX - r.left - r.width / 2, y = e.clientY - r.top - r.height / 2;
  const length = Math.hypot(x, y); if (length > max) { x = x / length * max; y = y / length * max; }
  knob.style.transform = `translate(${x}px, ${y}px)`; game?.setJoystick(x / max, y / max);
}
joystick.addEventListener('pointerdown', e => { if (joystickPointer !== null) return; e.preventDefault(); joystickPointer = e.pointerId; joystick.setPointerCapture(e.pointerId); moveJoystick(e); });
joystick.addEventListener('pointermove', moveJoystick);
function releaseJoystick(e) { if (e && e.pointerId !== joystickPointer) return; joystickPointer = null; knob.style.transform = ''; game?.setJoystick(0, 0); }
joystick.addEventListener('pointerup', releaseJoystick); joystick.addEventListener('pointercancel', releaseJoystick); joystick.addEventListener('lostpointercapture', releaseJoystick);
window.addEventListener('blur', () => releaseJoystick());
window.setInterval(() => {
  if (!started || document.hidden) return;
  for (const task of TASKS) { const remaining = Math.max(0, 20 - Math.floor((Date.now() - (state.tasks[task.id] || 0)) / 1000)), b = $(`[data-task="${task.id}"]`); b.classList.toggle('done', remaining > 0); b.disabled = remaining > 0; b.querySelector('b').innerHTML = remaining ? `${remaining}s` : `+3 ${icon('bolt')}`; }
}, 500);
