export const MAX_ENERGY = 8;
export const MONSTERS = [
  {
    id: "muffin",
    name: "Muffin",
    color: "#efa4c5",
    kind: "weird",
    danger: 1,
    mood: "Mærkelig",
    x: 4,
    z: 2,
  },
  {
    id: "mos",
    name: "Mos",
    color: "#a5c777",
    kind: "silly",
    danger: 2,
    mood: "Fjollet",
    x: 23,
    z: -6,
  },
  {
    id: "luna",
    name: "Skyggehorn",
    color: "#514069",
    kind: "scary",
    danger: 3,
    mood: "Uhyggelig",
    x: 47,
    z: -39,
  },
  {
    id: "sol",
    name: "Sol",
    color: "#f5cb6b",
    kind: "silly",
    danger: 2,
    mood: "Fjollet",
    x: 54,
    z: 29,
  },
  {
    id: "boble",
    name: "Boble",
    color: "#82c7d2",
    kind: "weird",
    danger: 1,
    mood: "Mærkelig",
    x: -29,
    z: 40,
  },
];
export const TASKS = [
  { id: "food", label: "Giv mad", short: "Mad", x: -7, z: 0.6, icon: "carrot" },
  {
    id: "water",
    label: "Giv vand",
    short: "Vand",
    x: -3.2,
    z: 0.5,
    icon: "drop",
  },
  {
    id: "boxes",
    label: "Pak mad",
    short: "Pak",
    x: -7.5,
    z: -3.6,
    icon: "box",
  },
];
export const DEFAULT_HERO = {
  name: "Bjørk",
  outfit: "#9b83cb",
  hair: "#654538",
  skin: "#e9b18a",
  style: "buns",
};
export function newGame(hero = DEFAULT_HERO) {
  return {
    version: 1,
    hero: { ...hero },
    energy: 4,
    captured: [],
    hits: {},
    tasks: {},
    chores: 0,
    shield: false,
    won: false,
  };
}
export function completeTask(state, id, now = Date.now()) {
  if (!TASKS.some((t) => t.id === id)) return { ok: false, reason: "unknown" };
  if (state.tasks[id] && now - state.tasks[id] < 20000)
    return { ok: false, reason: "cooldown" };
  state.tasks[id] = now;
  state.energy = Math.min(MAX_ENERGY, state.energy + 3);
  state.chores++;
  return { ok: true };
}
export function castAt(state, id) {
  if (!MONSTERS.some((m) => m.id === id) || state.captured.includes(id))
    return { ok: false, reason: "target" };
  if (state.energy < 1) return { ok: false, reason: "energy" };
  state.energy--;
  state.hits[id] = (state.hits[id] || 0) + 1;
  if (state.hits[id] < MONSTERS.find((m) => m.id === id).danger)
    return { ok: true, caught: false };
  state.captured.push(id);
  delete state.hits[id];
  state.won = state.captured.length === MONSTERS.length;
  return { ok: true, caught: true, won: state.won };
}
export function droneRaid(state) {
  if (state.shield) {
    state.shield = false;
    return { blocked: true };
  }
  const escaped = state.captured.pop() || null;
  if (escaped) state.won = false;
  return { blocked: false, escaped };
}
export function secureCage(state) {
  state.shield = true;
}
export function restoreGame(raw) {
  try {
    const saved = JSON.parse(raw);
    if (saved?.version !== 1 || !saved.hero || !Array.isArray(saved.captured))
      return null;
    const hero = { ...DEFAULT_HERO };
    if (typeof saved.hero.name === "string")
      hero.name = saved.hero.name.trim().slice(0, 18) || "Bjørk";
    for (const key of ["outfit", "hair", "skin"])
      if (/^#[0-9a-f]{6}$/i.test(saved.hero[key])) hero[key] = saved.hero[key];
    if (["buns", "short", "long"].includes(saved.hero.style))
      hero.style = saved.hero.style;
    const state = newGame(hero);
    state.energy = Number.isFinite(saved.energy)
      ? Math.max(0, Math.min(MAX_ENERGY, Math.floor(saved.energy)))
      : 4;
    state.captured = [...new Set(saved.captured)].filter((id) =>
      MONSTERS.some((m) => m.id === id),
    );
    state.chores = Number.isFinite(saved.chores)
      ? Math.max(0, Math.floor(saved.chores))
      : 0;
    state.shield = saved.shield === true;
    state.won = state.captured.length === MONSTERS.length;
    for (const monster of MONSTERS)
      if (
        Number.isInteger(saved.hits?.[monster.id]) &&
        saved.hits[monster.id] > 0 &&
        saved.hits[monster.id] < monster.danger &&
        !state.captured.includes(monster.id)
      )
        state.hits[monster.id] = saved.hits[monster.id];
    for (const task of TASKS)
      if (Number.isFinite(saved.tasks?.[task.id]))
        state.tasks[task.id] = saved.tasks[task.id];
    return state;
  } catch {
    return null;
  }
}
