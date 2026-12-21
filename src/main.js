import "@fontsource/dm-sans/500.css";
import "@fontsource/dm-sans/700.css";
import "@fontsource/outfit/600.css";
import "./app.css";
import * as THREE from "three";
import { icon } from "./icons.js";
import { picture } from "./pictures.js";
import { newGame, restoreGame, DEFAULT_HERO, MONSTERS } from "./state.js";
import { createGame } from "./game.js";
import { makeHero } from "./models.js";

const SAVE_KEY = "bjorkgame.pote-og-magi.v1";
let saved = null;
try {
  saved = restoreGame(localStorage.getItem(SAVE_KEY));
} catch {
  /* Storage is optional. */
}
const state = saved || newGame();
const $ = (s) => document.querySelector(s),
  app = $("#app");
let game,
  started = false,
  soundOn = false,
  eveningOn = false,
  audioContext,
  toastTimer,
  previewCleanup = null;
app.innerHTML = `
  <canvas id="world" aria-label="Gå på stien. Hjælp dyrene. Fang monstre."></canvas>
  <div class="vignette" aria-hidden="true"></div>
  <section id="welcome" aria-label="Pote og magi">
    <div class="title-mark" aria-hidden="true">${icon("paw")}</div>
    <h1>Pote <span>&</span><br>magi</h1>
    <div class="start-actions"><button id="start" class="primary" disabled>Skoven vågner …</button><button id="hero-start" class="quiet">Din helt</button></div>
  </section>
  <div id="hud" hidden>
    <button id="pause" class="round-button" aria-label="Pause"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5v14M16 5v14"/></svg></button>
    <button id="action" aria-label="Hjælp"><span class="action-icon">${icon("paw")}</span><span class="action-label">Hjælp</span><span class="action-pips" aria-hidden="true"></span></button>
  </div>
  <div id="hint" role="status" aria-live="polite"></div>
  <div id="stick" hidden aria-hidden="true"><i></i></div>
  <dialog id="modal" aria-labelledby="modal-title"><button id="close-modal" class="round-button" aria-label="Luk">${icon("close")}</button><div id="modal-content"></div></dialog>
  <div id="webgl-error" hidden><p>Skoven kunne ikke åbne.</p><p>Prøv at åbne spillet i Safari eller Chrome.</p><button class="primary" id="reload">Prøv igen</button></div>`;
function save() {
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify(state));
  } catch {
    /* A private tab can still play. */
  }
}
function speak(text) {
  const voice = window.speechSynthesis
    ?.getVoices()
    .find((v) => /^da([-_]|$)/i.test(v.lang));
  if (!soundOn || !voice) return;
  window.speechSynthesis.cancel();
  const s = new SpeechSynthesisUtterance(text);
  s.voice = voice;
  s.lang = "da-DK";
  s.rate = 0.88;
  window.speechSynthesis.speak(s);
}
function toast(text) {
  clearTimeout(toastTimer);
  $("#hint").textContent = text;
  $("#hint").classList.add("visible");
  toastTimer = setTimeout(() => $("#hint").classList.remove("visible"), 3600);
  speak(text);
}
function playSound(type) {
  if (!soundOn) return;
  try {
    audioContext ||= new (window.AudioContext || window.webkitAudioContext)();
    if (audioContext.state === "suspended") audioContext.resume();
    const notes =
      type === "catch"
        ? [523, 659, 784, 1047]
        : type === "task"
          ? [440, 554, 659]
          : type === "alert"
            ? [294, 247]
            : [659, 880];
    notes.forEach((f, i) => {
      const o = audioContext.createOscillator(),
        g = audioContext.createGain(),
        t = audioContext.currentTime + i * 0.09;
      o.type = "sine";
      o.frequency.setValueAtTime(f, t);
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(0.055, t + 0.015);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.3);
      o.connect(g);
      g.connect(audioContext.destination);
      o.start(t);
      o.stop(t + 0.32);
    });
  } catch {
    soundOn = false;
  }
}
function closeModal() {
  previewCleanup?.();
  previewCleanup = null;
  $("#modal").close();
  app.classList.remove("modal-open");
  game?.pause(false);
  window.speechSynthesis?.cancel();
}
function openModal(html) {
  previewCleanup?.();
  previewCleanup = null;
  $("#modal-content").innerHTML = html;
  if (!$("#modal").open) $("#modal").showModal();
  app.classList.add("modal-open");
  game?.pause(true);
  $("#hint").classList.remove("visible");
}
$("#close-modal").onclick = closeModal;
$("#modal").addEventListener("cancel", (e) => {
  e.preventDefault();
  closeModal();
});
$("#modal").addEventListener("click", (e) => {
  if (e.target !== $("#modal")) return;
  const r = $("#modal").getBoundingClientRect();
  if (
    e.clientX < r.left ||
    e.clientX > r.right ||
    e.clientY < r.top ||
    e.clientY > r.bottom
  )
    closeModal();
});
function showMenu() {
  openModal(`<h2 id="modal-title">En lille pause</h2><button class="primary resume" id="resume">Spil ${icon("arrow")}</button>
  <div class="menu-grid"><button id="edit-hero">${icon("heart")}<span>Din helt</span></button><button id="collection">${picture("muffin", true)}<span>Monstre <small>${state.captured.length}/5</small></span></button></div>
  <div class="travel-row" aria-label="Gå til"><button data-zone="shop">${picture("shop", true)}Butik</button><button data-zone="garden">${picture("forest", true)}Skov</button><button data-zone="basement">${picture("cage", true)}Kælder</button></div>
  <div class="settings-row"><button id="sound" aria-pressed="${soundOn}">${icon(soundOn ? "sound" : "mute")} Lyd</button><button id="mood" aria-pressed="${eveningOn}">${icon(eveningOn ? "sun" : "moon")} ${eveningOn ? "Dag" : "Aften"}</button><button id="help">${icon("help")} Hjælp</button></div>`);
  $("#resume").onclick = closeModal;
  $("#edit-hero").onclick = showHero;
  $("#collection").onclick = showCollection;
  document.querySelectorAll("#modal button[data-zone]").forEach(
    (b) =>
      (b.onclick = () => {
        closeModal();
        game.teleport(b.dataset.zone);
      }),
  );
  $("#sound").onclick = () => {
    soundOn = !soundOn;
    playSound("task");
    showMenu();
  };
  $("#mood").onclick = () => {
    eveningOn = !eveningOn;
    game.setEvening(eveningOn);
    closeModal();
  };
  $("#help").onclick = showHelp;
}
function showCollection() {
  openModal(
    `<h2 id="modal-title">Dine monstre</h2><div class="collection-grid">${MONSTERS.map((m) => `<div class="${state.captured.includes(m.id) ? "found" : "missing"}">${picture(m.id)}<span>${m.name}</span>${state.captured.includes(m.id) ? icon("check") : ""}</div>`).join("")}</div><button id="visit-cage" class="primary">Se buret ${icon("arrow")}</button>`,
  );
  $("#visit-cage").onclick = () => {
    closeModal();
    game.teleport("basement");
  };
}
function showHelp() {
  openModal(
    `<h2 id="modal-title">Sådan gør du</h2><div class="help-grid"><div>${picture("food")}<span>Hjælp dyrene</span></div><div>${picture("bubble")}<span>Fang monstre</span></div><div>${picture("hide")}<span>Gem dig</span></div></div><p class="walk-hint">Tryk der, hvor du vil gå.</p><button id="help-play" class="primary">Spil ${icon("arrow")}</button><details class="parent-tools"><summary>Til voksne</summary><p>Gå: WASD, piletaster eller træk på skærmen.<br>Handling: mellemrum. Gem: H. Pause: Esc.</p><p>Spillet gemmer selv på denne enhed.</p><button id="restart" class="quiet">Nyt spil</button></details>`,
  );
  $("#help-play").onclick = closeModal;
  $("#restart").onclick = () => {
    openModal(
      '<h2 id="modal-title">Start forfra?</h2><p>Alle monstre bliver fri.</p><button id="confirm-restart" class="primary">Ja</button><button id="cancel-restart" class="quiet">Nej</button>',
    );
    $("#cancel-restart").onclick = closeModal;
    $("#confirm-restart").onclick = () => {
      Object.assign(state, newGame(state.hero));
      game.reset();
      closeModal();
      toast("Hjælp kaninen.");
    };
  };
}
const palettes = {
  outfit: ["#9b83cb", "#d58e8c", "#769b79", "#779fb9", "#e2b960"],
  hair: ["#654538", "#302a29", "#c1985b", "#d3c4a0", "#b66e4c"],
  skin: ["#f3c9ac", "#e9b18a", "#c58b65", "#976249", "#634134"],
};
function showHero() {
  const draft = { ...state.hero };
  openModal(
    `<h2 id="modal-title">Din helt</h2><div class="hero-editor"><canvas id="hero-preview" aria-label="Din helt i 3D"></canvas><div class="hero-options"><label class="name-label" for="hero-name">Navn</label><input id="hero-name" maxlength="18" autocomplete="off"><div class="swatch-groups">${Object.entries(
      palettes,
    )
      .map(
        ([key, colors]) =>
          `<fieldset><legend>${{ outfit: "Tøj", hair: "Hår", skin: "Hud" }[key]}</legend><div class="swatches">${colors.map((c, i) => `<button data-color="${c}" data-part="${key}" style="--swatch:${c}" aria-label="${{ outfit: "Tøj", hair: "Hår", skin: "Hud" }[key]} ${i + 1}" aria-pressed="${draft[key] === c}"></button>`).join("")}</div></fieldset>`,
      )
      .join("")}</div><div class="hair-styles" aria-label="Frisure">${[
      ["buns", "● ●"],
      ["short", "◖"],
      ["long", "♧"],
    ]
      .map(
        ([key, symbol]) =>
          `<button data-style="${key}" aria-label="${{ buns: "Knolde", short: "Kort hår", long: "Langt hår" }[key]}" aria-pressed="${draft.style === key}">${symbol}</button>`,
      )
      .join(
        "",
      )}</div></div></div><button id="save-hero" class="primary">Klar ${icon("check")}</button>`,
  );
  $("#hero-name").value = draft.name;
  const c = $("#hero-preview"),
    r = new THREE.WebGLRenderer({ canvas: c, alpha: true, antialias: true });
  r.setPixelRatio(Math.min(devicePixelRatio, 1.5));
  r.setSize(c.clientWidth, c.clientHeight, false);
  r.toneMapping = THREE.ACESFilmicToneMapping;
  const s = new THREE.Scene(),
    cam = new THREE.PerspectiveCamera(
      35,
      c.clientWidth / c.clientHeight,
      0.1,
      30,
    );
  cam.position.set(1.7, 1.5, 4.4);
  cam.lookAt(0, 1.05, 0);
  s.add(new THREE.HemisphereLight("#fff8dc", "#6a7e63", 2.2));
  const light = new THREE.DirectionalLight("#fff0ce", 3);
  light.position.set(-3, 6, 5);
  s.add(light);
  let model = makeHero(draft);
  s.add(model);
  let frame;
  const render = (t) => {
    model.rotation.y = Math.sin(t * 0.0005) * 0.24;
    model.userData.body.position.y = Math.sin(t * 0.002) * 0.025;
    r.render(s, cam);
    frame = requestAnimationFrame(render);
  };
  frame = requestAnimationFrame(render);
  previewCleanup = () => {
    cancelAnimationFrame(frame);
    r.dispose();
    r.forceContextLoss();
  };
  function update() {
    s.remove(model);
    model = makeHero(draft);
    s.add(model);
    document
      .querySelectorAll("[data-color]")
      .forEach((b) =>
        b.setAttribute(
          "aria-pressed",
          draft[b.dataset.part] === b.dataset.color,
        ),
      );
    document
      .querySelectorAll("[data-style]")
      .forEach((b) =>
        b.setAttribute("aria-pressed", draft.style === b.dataset.style),
      );
  }
  document.querySelectorAll("[data-color]").forEach(
    (b) =>
      (b.onclick = () => {
        draft[b.dataset.part] = b.dataset.color;
        update();
      }),
  );
  document.querySelectorAll("[data-style]").forEach(
    (b) =>
      (b.onclick = () => {
        draft.style = b.dataset.style;
        update();
      }),
  );
  $("#save-hero").onclick = () => {
    draft.name = $("#hero-name").value.trim().slice(0, 18) || DEFAULT_HERO.name;
    game.updateHero(draft);
    save();
    closeModal();
  };
}
try {
  game = createGame($("#world"), state, {
    change: save,
    toast,
    sound: playSound,
    error(error) {
      console.error(error);
      $("#webgl-error").hidden = false;
      $("#start").disabled = true;
    },
    ready() {
      $("#start").disabled = false;
      $("#start").innerHTML = `Spil ${icon("arrow")}`;
      app.classList.add("ready");
    },
    context(action) {
      const b = $("#action");
      b.dataset.action = action.id;
      b.disabled = !!action.disabled;
      b.setAttribute("aria-label", action.label);
      b.classList.toggle("alert", !!action.alert);
      b.querySelector(".action-icon").innerHTML = icon(action.icon);
      b.querySelector(".action-label").textContent = action.label;
      b.querySelector(".action-pips").innerHTML =
        action.pips > 1 ? "<i></i>".repeat(action.pips) : "";
    },
    zone(zone) {
      app.dataset.location = zone;
    },
    hide(hidden) {
      app.classList.toggle("hiding", hidden);
    },
    radar(value) {
      app.classList.toggle("danger", value > 15);
    },
    win() {
      setTimeout(() => {
        openModal(
          `<h2 id="modal-title">Du klarede det!</h2><div class="win-monsters">${MONSTERS.map((m) => picture(m.id)).join("")}</div><button class="primary" id="win-visit">Se dine monstre ${icon("arrow")}</button>`,
        );
        $("#win-visit").onclick = () => {
          closeModal();
          game.teleport("basement");
        };
      }, 900);
    },
  });
} catch (error) {
  console.error(error);
  $("#webgl-error").hidden = false;
  $("#start").disabled = true;
}
if (import.meta.env.DEV) window.bjorkDiagnostics = () => game?.inspect();
$("#reload").onclick = () => location.reload();
$("#start").onclick = () => {
  started = true;
  app.classList.add("started");
  $("#welcome").hidden = true;
  $("#hud").hidden = false;
  game.start();
  save();
  toast(state.chores ? "Tryk på stien for at gå." : "Tryk på kaninen.");
};
$("#hero-start").onclick = showHero;
$("#pause").onclick = showMenu; // A second touch is not always converted to a browser click. Handle the
// pointer directly, retaining click activation for keyboards and assistive tools.
$("#action").onpointerdown = (e) => {
  if (e.button > 0 || e.currentTarget.disabled) return;
  e.preventDefault();
  game.interact();
};
$("#action").onclick = (e) => {
  if (e.detail === 0) game.interact();
};
window.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && started && !$("#modal").open) {
    e.preventDefault();
    showMenu();
  }
});

// A tap walks to a place. A drag becomes a thumbstick only while it is needed.
let finger = null,
  origin = null,
  dragging = false;
const canvas = $("#world"),
  stick = $("#stick");
canvas.addEventListener("contextmenu", (e) => e.preventDefault());
canvas.addEventListener("pointerdown", (e) => {
  if (!started || $("#modal").open || finger !== null || e.button > 0) return;
  finger = e.pointerId;
  origin = { x: e.clientX, y: e.clientY };
  dragging = false;
  canvas.setPointerCapture(e.pointerId);
});
canvas.addEventListener("pointermove", (e) => {
  if (e.pointerId !== finger) return;
  let x = e.clientX - origin.x,
    y = e.clientY - origin.y;
  const d = Math.hypot(x, y);
  if (d > 12) dragging = true;
  if (!dragging) return;
  stick.hidden = false;
  stick.style.left = `${origin.x}px`;
  stick.style.top = `${origin.y}px`;
  if (d > 42) {
    x = (x / d) * 42;
    y = (y / d) * 42;
  }
  stick.querySelector("i").style.transform = `translate(${x}px,${y}px)`;
  game.setJoystick(x / 42, y / 42);
});
function release(e, cancel = false) {
  if (e && e.pointerId !== finger) return;
  if (!cancel && finger !== null && !dragging) {
    const r = canvas.getBoundingClientRect();
    game.tap(origin.x - r.left, origin.y - r.top);
  }
  finger = null;
  origin = null;
  dragging = false;
  stick.hidden = true;
  game?.setJoystick(0, 0);
}
canvas.addEventListener("pointerup", (e) => release(e));
canvas.addEventListener("pointercancel", (e) => release(e, true));
canvas.addEventListener("lostpointercapture", (e) => release(e, true));
window.addEventListener("blur", () => release(null, true));
