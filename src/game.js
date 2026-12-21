import * as THREE from "three";
import { setupScene, buildWorld } from "./scene.js";
import { makeHero, ball } from "./models.js";
import {
  WORLD,
  CLEARINGS,
  terrainHeight,
  floorHeight,
  findRoute,
  moveSafely,
  nearestWalkable,
} from "./geography.js";
import {
  MONSTERS,
  TASKS,
  castAt,
  completeTask,
  droneRaid,
  secureCage,
} from "./state.js";

export function createGame(canvas, state, events) {
  const {
    renderer,
    scene,
    camera,
    sun,
    ambient,
    fill,
    composer,
    software,
    highQuality,
  } = setupScene(canvas);
  const world = buildWorld(scene);
  function contactShadows(root) {
    root.traverse((o) => {
      if (o.isMesh) o.castShadow = false;
    });
  }
  [
    ...world.monsters.map((m) => m.mesh),
    ...world.caged.map((m) => m.mesh),
    world.drone,
    world.bunny,
  ].forEach(contactShadows);
  let hero = makeHero(state.hero);
  scene.add(hero);
  contactShadows(hero);
  hero.position.set(-5.4, 0.28, 2.8);
  let active = false,
    paused = false,
    zone = "shop",
    hiding = false,
    target = null,
    route = [],
    pendingTask = null;
  let detection = 0,
    raidGrace = 18,
    castCooldown = 0,
    bumpCooldown = 0,
    time = 0,
    lastTime = 0,
    animId;
  let width = 0,
    height = 0,
    mobile = false,
    evening = 0,
    targetEvening = 0,
    currentAction = null,
    lastAction = "";
  const keys = new Set(),
    joystick = { x: 0, y: 0 },
    particles = [],
    projectiles = [];
  const raycaster = new THREE.Raycaster(),
    pointer = new THREE.Vector2(),
    plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -0.22);
  const cameraTarget = new THREE.Vector3(-5, 1.4, -2.6),
    cameraOffset = new THREE.Vector3(9, 10, 18);
  const droneAnchor = new THREE.Vector2(4.5, 2);
  let shadowAnchor = "";
  const marker = new THREE.Mesh(
    new THREE.RingGeometry(0.19, 0.23, 24),
    new THREE.MeshBasicMaterial({
      color: "#fff2bd",
      transparent: true,
      opacity: 0.8,
      depthWrite: false,
    }),
  );
  marker.rotation.x = -Math.PI / 2;
  marker.visible = false;
  scene.add(marker);
  const selection = new THREE.Mesh(
    new THREE.RingGeometry(0.78, 0.82, 40),
    new THREE.MeshBasicMaterial({
      color: "#fff3b8",
      transparent: true,
      opacity: 0.7,
      depthWrite: false,
    }),
  );
  selection.rotation.x = -Math.PI / 2;
  scene.add(selection);
  const daySky = new THREE.Color("#a9c5be"),
    nightSky = new THREE.Color("#526782");
  const daySun = new THREE.Color("#ffe3b1"),
    nightSun = new THREE.Color("#c2c9ed");

  function resize() {
    width = canvas.clientWidth;
    height = canvas.clientHeight;
    mobile = width < height;
    if (software)
      renderer.setPixelRatio(
        Math.min(
          highQuality ? 1 : 0.75,
          Math.sqrt((highQuality ? 270000 : 150000) / (width * height)),
        ),
      );
    renderer.setSize(width, height, false);
    composer.setPixelRatio(renderer.getPixelRatio());
    composer.setSize(width, height);
    camera.aspect = width / height;
    camera.fov = mobile ? 55 : 45;
    camera.updateProjectionMatrix();
  }
  const resizeObserver = new ResizeObserver(resize);
  resizeObserver.observe(canvas);
  resize();
  function updateHero(config) {
    const pos = hero.position.clone(),
      rotation = hero.rotation.y;
    scene.remove(hero);
    hero = makeHero(config);
    hero.position.copy(pos);
    hero.rotation.y = rotation;
    scene.add(hero);
    contactShadows(hero);
    state.hero = { ...config };
  }
  function sync() {
    for (const m of world.monsters)
      m.mesh.visible = !state.captured.includes(m.def.id);
    for (const m of world.caged)
      m.mesh.visible = state.captured.includes(m.def.id);
    world.lock.material.color.set(state.shield ? "#aaca84" : "#e5c779");
    events.change(state);
    lastAction = "";
  }
  function burst(position, color = "#f8e6a1", count = 14) {
    for (let i = 0; i < count; i++) {
      const m = ball(
        scene,
        0.045 + Math.random() * 0.06,
        color,
        position.x,
        position.y + 0.8,
        position.z,
      );
      m.castShadow = false;
      particles.push({
        mesh: m,
        life: 0.7 + Math.random() * 0.6,
        velocity: new THREE.Vector3(
          (Math.random() - 0.5) * 3,
          1 + Math.random() * 2.5,
          (Math.random() - 0.5) * 3,
        ),
      });
    }
  }
  function resetInput() {
    keys.clear();
    joystick.x = joystick.y = 0;
    lastTime = 0;
  }
  function teleport(nextZone) {
    if (!active) return;
    zone = nextZone;
    target = null;
    route = [];
    pendingTask = null;
    marker.visible = false;
    hiding = false;
    resetInput();
    world.outside.visible = zone !== "basement";
    world.basement.visible = zone === "basement";
    if (zone === "basement") hero.position.set(1, 0.22, 3.5);
    else if (zone === "garden") hero.position.set(2.5, 0.22, 4.5);
    else hero.position.set(-5.4, 0.28, 2.8);
    cameraTarget.copy(hero.position).add(new THREE.Vector3(0, 1, -1.4));
    raidGrace = Math.max(raidGrace, 7);
    detection = 0;
    events.zone(zone);
    events.hide(false);
    events.radar(0, false);
    sun.shadow.needsUpdate = true;
    if (zone === "basement")
      events.toast(
        state.captured.length
          ? "Dine monstre bor her."
          : "Her skal monstrene bo.",
      );
    sync();
  }
  function nearestMonster() {
    if (zone === "basement") return null;
    let best = null,
      distance = Infinity;
    for (const m of world.monsters)
      if (m.mesh.visible) {
        const d = hero.position.distanceTo(m.mesh.position);
        if (d < distance) {
          distance = d;
          best = m;
        }
      }
    return best ? { ...best, distance } : null;
  }
  function readyTask(task) {
    return !state.tasks[task.id] || Date.now() - state.tasks[task.id] >= 20000;
  }
  function walkTo(x, z, task = null) {
    route =
      zone === "basement" ? [{ x, z }] : findRoute(hero.position, { x, z });
    if (!route.length) return;
    const destination = route.at(-1),
      first = route.shift();
    target = new THREE.Vector3(first.x, 0, first.z);
    pendingTask = task;
    hiding = false;
    events.hide(false);
    marker.position.set(
      destination.x,
      zone === "basement"
        ? 0.29
        : floorHeight(destination.x, destination.z) + 0.06,
      destination.z,
    );
    marker.visible = true;
  }
  function goToTask(id) {
    if (!active || paused) return;
    if (zone === "basement") teleport("shop");
    const task = TASKS.find((t) => t.id === id);
    if (task) walkTo(task.x, task.z, task.id);
  }
  function cast() {
    if (!active || paused || castCooldown > 0) return;
    if (!state.energy) {
      findMagic();
      return;
    }
    const monster = nearestMonster();
    if (!monster || monster.distance > 4.5) return;
    hiding = false;
    events.hide(false);
    castCooldown = 0.65;
    target = null;
    route = [];
    marker.visible = false;
    hero.rotation.y = Math.atan2(
      monster.mesh.position.x - hero.position.x,
      monster.mesh.position.z - hero.position.z,
    );
    const result = castAt(state, monster.def.id);
    const bubble = new THREE.Mesh(
      new THREE.SphereGeometry(0.33, 24, 16),
      new THREE.MeshPhysicalMaterial({
        color: "#e0cfef",
        transparent: true,
        opacity: 0.65,
        roughness: 0.05,
        metalness: 0.2,
        iridescence: 1,
      }),
    );
    bubble.position.copy(hero.position).add(new THREE.Vector3(0, 1, 0));
    scene.add(bubble);
    projectiles.push({
      mesh: bubble,
      start: bubble.position.clone(),
      end: monster.mesh.position.clone().add(new THREE.Vector3(0, 0.8, 0)),
      t: 0,
      color: monster.def.color,
    });
    events.sound("cast");
    sync();
    if (result.caught) {
      events.toast(`${monster.def.name} fanget!`);
      events.sound("catch");
      if (result.won) {
        burst(hero.position, "#f4c778", 35);
        events.win();
      }
    }
  }
  function taskAction(id) {
    const result = completeTask(state, id);
    if (!result.ok) return;
    const task = TASKS.find((t) => t.id === id);
    burst(new THREE.Vector3(task.x, 0.5, task.z), "#fbe095");
    sync();
    events.sound("task");
    events.toast(
      state.chores === 1 ? "Tak! Nu kan du fange monstre." : "Mere magi!",
    );
  }
  function findMagic() {
    const task = TASKS.find(readyTask);
    if (task) {
      goToTask(task.id);
      events.toast("Hjælp dyrene. Få magi.");
    } else events.toast("Dyrene er mætte. Vent lidt.");
  }
  function toggleHide() {
    if (!active || paused || zone === "basement") return;
    hiding = !hiding;
    events.hide(hiding);
    if (hiding) {
      target = null;
      route = [];
      pendingTask = null;
      marker.visible = false;
      events.toast("Shhh … stå stille.");
    }
    lastAction = "";
  }
  function actionContext() {
    if (zone === "basement") {
      if (Math.hypot(hero.position.x - 6.8, hero.position.z - 5.2) < 2.5)
        return { id: "up", label: "Op", icon: "home" };
      return state.shield
        ? { id: "up", label: "Op", icon: "home" }
        : { id: "lock", label: "Lås", icon: "lock" };
    }
    if (hiding) return { id: "hide", label: "Frem", icon: "leaf" };
    if (
      detection > 1 ||
      (raidGrace === 0 &&
        Math.hypot(
          hero.position.x - world.drone.position.x,
          hero.position.z - world.drone.position.z,
        ) < 3.4)
    )
      return { id: "hide", label: "Gem", icon: "leaf", alert: true };
    const task = TASKS.filter(readyTask).find(
      (t) => Math.hypot(hero.position.x - t.x, hero.position.z - t.z) < 1.9,
    );
    if (task) return { id: task.id, label: task.short, icon: task.icon };
    if (Math.hypot(hero.position.x + 5, hero.position.z + 1.4) < 1.65)
      return { id: "down", label: "Ned", icon: "lock" };
    const m = nearestMonster();
    if (m && m.distance < 4.5)
      return state.energy
        ? {
            id: "cast",
            label: "Fang",
            icon: "spark",
            pips: m.def.danger - (state.hits[m.def.id] || 0),
          }
        : { id: "magic", label: "Mad", icon: "carrot" };
    return state.chores === 0 || !state.energy
      ? { id: "magic", label: "Hjælp", icon: "paw" }
      : {
          id: "find",
          label: "Find",
          icon: state.captured.length === 5 ? "lock" : "spark",
        };
  }
  function interact() {
    if (!active || paused) return;
    const action = actionContext();
    if (action.id === "cast") cast();
    else if (action.id === "hide") toggleHide();
    else if (action.id === "down") teleport("basement");
    else if (action.id === "up") teleport("shop");
    else if (action.id === "lock") {
      if (state.shield) return;
      secureCage(state);
      sync();
      burst(new THREE.Vector3(0, 1.5, 0), "#c9e6a4");
      events.sound("task");
      events.toast("Buret er låst.");
    } else if (action.id === "magic") findMagic();
    else if (action.id === "find") {
      const m = nearestMonster();
      if (m) {
        const v = hero.position.clone().sub(m.mesh.position).normalize();
        walkTo(m.mesh.position.x + v.x * 2, m.mesh.position.z + v.z * 2);
      } else teleport("basement");
    } else taskAction(action.id);
  }
  function onKeyDown(e) {
    if (
      e.target.closest("input, select, textarea, dialog") ||
      !active ||
      paused
    )
      return;
    if (
      [" ", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].includes(e.key)
    )
      e.preventDefault();
    const key = e.key.toLowerCase();
    keys.add(key);
    if (!e.repeat) {
      if (key === " " || key === "e") interact();
      if (key === "h") toggleHide();
    }
  }
  window.addEventListener("keydown", onKeyDown);
  const onKeyUp = (e) => keys.delete(e.key.toLowerCase());
  window.addEventListener("keyup", onKeyUp);
  window.addEventListener("blur", resetInput);
  document.addEventListener("visibilitychange", resetInput);
  function screenPoint(x, y, z) {
    const v = new THREE.Vector3(x, y, z).project(camera);
    return {
      x: ((v.x + 1) * width) / 2,
      y: ((1 - v.y) * height) / 2,
      visible: v.z < 1 && v.z > -1,
    };
  }
  function tap(x, y) {
    if (!active || paused) return;
    const options =
      zone === "basement"
        ? [
            { id: "up", x: 6.8, y: 1, z: 5.2 },
            { id: "lock", x: 0, y: 1.4, z: 0 },
          ]
        : [
            ...TASKS.filter(readyTask).map((t) => ({ ...t, y: 0.65 })),
            ...(readyTask(TASKS[0])
              ? [{ id: "food", x: -7.7, y: 0.9, z: 0.25 }]
              : []),
            ...world.monsters
              .filter((m) => m.mesh.visible)
              .map((m) => ({
                id: m.def.id,
                x: m.mesh.position.x,
                z: m.mesh.position.z,
                y: m.mesh.position.y + 1.1,
                monster: true,
              })),
            { id: "down", x: -5, y: 0.35, z: -1.4 },
          ];
    const picked = options
      .map((o) => ({ ...o, p: screenPoint(o.x, o.y, o.z) }))
      .filter((o) => o.p.visible)
      .sort(
        (a, b) =>
          Math.hypot(a.p.x - x, a.p.y - y) - Math.hypot(b.p.x - x, b.p.y - y),
      )[0];
    if (picked && Math.hypot(picked.p.x - x, picked.p.y - y) < 46) {
      if (picked.id === "up") {
        teleport("shop");
        return;
      }
      if (picked.id === "down") {
        walkTo(-5, -1.4);
        return;
      }
      if (picked.id === "lock") {
        walkTo(0, 1.3);
        return;
      }
      if (picked.monster) {
        const v = hero.position
          .clone()
          .sub(new THREE.Vector3(picked.x, 0.22, picked.z))
          .normalize();
        walkTo(picked.x + v.x * 2, picked.z + v.z * 2);
        return;
      }
      goToTask(picked.id);
      return;
    }
    const r = canvas.getBoundingClientRect();
    pointer.set((x / r.width) * 2 - 1, (-y / r.height) * 2 + 1);
    raycaster.setFromCamera(pointer, camera);
    const hit = new THREE.Vector3();
    if (zone === "basement") {
      if (!raycaster.ray.intersectPlane(plane, hit)) return;
    } else {
      const ground = raycaster.intersectObject(world.terrainMesh, false)[0];
      if (!ground) return;
      hit.copy(ground.point);
    }
    clampPosition(hit);
    walkTo(hit.x, hit.z);
  }
  function clampPosition(pos) {
    if (zone === "basement") {
      pos.x = THREE.MathUtils.clamp(pos.x, -7.5, 7.5);
      pos.z = THREE.MathUtils.clamp(pos.z, 0.8, 6.5);
    } else {
      const point = nearestWalkable(pos.x, pos.z);
      pos.x = point.x;
      pos.z = point.z;
    }
  }
  let renderedPaused = false,
    frameMs = 0;
  function tick(now) {
    animId = requestAnimationFrame(tick);
    const dt = lastTime ? Math.min((now - lastTime) / 1000, 0.3) : 0;
    lastTime = now;
    if (document.hidden || (paused && renderedPaused)) return;
    renderedPaused = paused;
    const running = active && !paused;
    if (!paused) time += dt;
    if (running) {
      castCooldown = Math.max(0, castCooldown - dt);
      bumpCooldown = Math.max(0, bumpCooldown - dt);
      raidGrace = Math.max(0, raidGrace - dt);
      const dx =
        (keys.has("d") || keys.has("arrowright") ? 1 : 0) -
        (keys.has("a") || keys.has("arrowleft") ? 1 : 0) +
        joystick.x;
      const dy =
        (keys.has("s") || keys.has("arrowdown") ? 1 : 0) -
        (keys.has("w") || keys.has("arrowup") ? 1 : 0) +
        joystick.y;
      const direction = new THREE.Vector3(
        dx * 0.865 + dy * 0.5,
        0,
        -dx * 0.5 + dy * 0.865,
      );
      if (direction.length() > 0.1) {
        target = null;
        route = [];
        pendingTask = null;
        marker.visible = false;
      } else if (target) {
        direction.subVectors(target, hero.position);
        direction.y = 0;
        if (direction.length() < 0.09) {
          const next = route.shift();
          target = next ? new THREE.Vector3(next.x, 0, next.z) : null;
          direction.set(0, 0, 0);
          if (target) {
            direction.subVectors(target, hero.position);
            direction.y = 0;
          } else {
            marker.visible = false;
            if (pendingTask) {
              taskAction(pendingTask);
              pendingTask = null;
            }
          }
        }
      }
      const moving = direction.length() > (target ? 0.01 : 0.1);
      if (moving) {
        if (hiding) {
          hiding = false;
          events.hide(false);
        }
        const step = target ? Math.min(direction.length(), dt * 4.1) : dt * 4.1;
        direction.normalize();
        const desiredPosition = hero.position
          .clone()
          .addScaledVector(direction, step);
        if (zone === "basement") {
          hero.position.copy(desiredPosition);
          clampPosition(hero.position);
        } else {
          const point = moveSafely(hero.position, desiredPosition);
          hero.position.x = point.x;
          hero.position.z = point.z;
        }
        const desired = Math.atan2(direction.x, direction.z),
          diff = Math.atan2(
            Math.sin(desired - hero.rotation.y),
            Math.cos(desired - hero.rotation.y),
          );
        hero.rotation.y += diff * Math.min(dt * 14, 1);
      }
      hero.position.y =
        zone === "basement"
          ? 0.11
          : floorHeight(hero.position.x, hero.position.z);
      hero.userData.body.position.y = hiding
        ? -0.3
        : moving
          ? Math.abs(Math.sin(time * 10)) * 0.1
          : Math.sin(time * 2) * 0.025;
      hero.userData.body.scale.y = hiding ? 0.8 : 1;
      hero.userData.arms.forEach((a, i) => {
        a.rotation.x = moving ? Math.sin(time * 10 + i * Math.PI) * 0.5 : 0;
      });
      hero.userData.legs.forEach((l, i) => {
        l.rotation.x = moving ? Math.sin(time * 10 + i * Math.PI) * 0.35 : 0;
      });
      if (zone !== "basement") {
        const seen =
          Math.hypot(
            hero.position.x - world.drone.position.x,
            hero.position.z - world.drone.position.z,
          ) < 2.65 &&
          !hiding &&
          raidGrace === 0;
        detection = THREE.MathUtils.clamp(
          detection + dt * (seen ? 23 : -32),
          0,
          100,
        );
        if (detection >= 100) {
          const result = droneRaid(state);
          detection = 0;
          raidGrace = 16;
          sync();
          events.toast(
            result.blocked
              ? "Låsen holdt!"
              : result.escaped
                ? "Et monster slap fri!"
                : "Pyha!",
          );
          events.sound("alert");
        }
        events.radar(Math.round(detection), hiding);
      }
      currentAction = actionContext();
      const key = JSON.stringify(currentAction);
      if (key !== lastAction) {
        lastAction = key;
        events.context(currentAction);
      }
      const near = nearestMonster();
      selection.visible = !!(
        near &&
        near.distance < 4.5 &&
        currentAction.id === "cast"
      );
      if (selection.visible) {
        selection.position.copy(near.mesh.position);
        selection.position.y =
          terrainHeight(near.mesh.position.x, near.mesh.position.z) + 0.04;
      }
    } else selection.visible = false;
    for (const m of world.monsters) {
      if (!m.mesh.visible || paused) continue;
      const phase = MONSTERS.indexOf(m.def) * 2.2;
      if (
        running &&
        zone !== "basement" &&
        m.def.danger === 3 &&
        !hiding &&
        m.mesh.position.distanceTo(hero.position) < 4.4 &&
        hero.position.x > 1.8
      ) {
        const v = hero.position.clone().sub(m.mesh.position);
        v.y = 0;
        if (v.length() > 1)
          m.mesh.position.addScaledVector(v.normalize(), dt * 1.05);
        if (
          m.mesh.position.distanceTo(hero.position) < 1.3 &&
          bumpCooldown === 0
        ) {
          bumpCooldown = 4;
          state.energy = Math.max(0, state.energy - 1);
          hero.position.addScaledVector(
            hero.position.clone().sub(m.mesh.position).normalize(),
            1.6,
          );
          clampPosition(hero.position);
          events.toast("Løb!");
          events.sound("alert");
          sync();
        }
      } else {
        m.mesh.position.x = THREE.MathUtils.lerp(
          m.mesh.position.x,
          m.def.x + Math.sin(time * 0.38 + phase) * 0.65,
          Math.min(1, dt * 2),
        );
        m.mesh.position.z = THREE.MathUtils.lerp(
          m.mesh.position.z,
          m.def.z + Math.cos(time * 0.3 + phase) * 0.65,
          Math.min(1, dt * 2),
        );
      }
      m.mesh.position.y =
        terrainHeight(m.mesh.position.x, m.mesh.position.z) + 0.08;
      m.mesh.userData.body.position.y = Math.sin(time * 2.5 + phase) * 0.12;
      m.mesh.rotation.y = Math.sin(time * 0.55 + phase) * 0.45 + 0.35;
    }
    for (const [i, m] of world.caged.entries())
      m.mesh.userData.body.position.y = Math.sin(time * 2 + i) * 0.08;
    const a = time * 0.19;
    const nearbyClearing = CLEARINGS.reduce(
      (best, c) =>
        Math.hypot(c.x - hero.position.x, c.z - hero.position.z) <
        Math.hypot(best.x - hero.position.x, best.z - hero.position.z)
          ? c
          : best,
      CLEARINGS[0],
    );
    const patrolCenter =
      nearbyClearing.id === "village" ? { x: 4.5, z: 2 } : nearbyClearing;
    droneAnchor.lerp(
      new THREE.Vector2(patrolCenter.x, patrolCenter.z),
      Math.min(1, dt * 0.025),
    );
    const droneX = droneAnchor.x + Math.sin(a) * 6.2,
      droneZ = droneAnchor.y + Math.cos(a) * 4.6;
    world.drone.position.set(
      droneX,
      terrainHeight(droneX, droneZ) + 4.1 + Math.sin(time * 2) * 0.1,
      droneZ,
    );
    world.drone.rotation.y = Math.cos(a) * 0.3;
    world.rotors.forEach((r) => (r.rotation.y = time * 35));
    world.scanRing.position.set(
      world.drone.position.x,
      terrainHeight(world.drone.position.x, world.drone.position.z) + 0.04,
      world.drone.position.z,
    );
    world.beam.material.color.set(detection > 0 ? "#f4af83" : "#fbe8ab");
    world.scanRing.material.opacity = detection > 0 ? 0.5 : 0.15;
    world.fireflies.position.y = Math.sin(time * 0.5) * 0.15;
    world.update(time, hero.position, camera.position, cameraTarget);
    world.taskMarkers.forEach(({ mesh, jewel, task }, i) => {
      mesh.position.y = 1.6 + Math.sin(time * 2 + i) * 0.1;
      jewel.rotation.y = time;
      mesh.visible =
        zone !== "basement" &&
        readyTask(task) &&
        (state.chores === 0 ? i === 0 : !state.energy);
    });
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      if (paused) continue;
      p.life -= dt;
      p.velocity.y -= dt * 3;
      p.mesh.position.addScaledVector(p.velocity, dt);
      p.mesh.scale.setScalar(Math.max(0, p.life));
      if (p.life <= 0) {
        scene.remove(p.mesh);
        particles.splice(i, 1);
      }
    }
    for (let i = projectiles.length - 1; i >= 0; i--) {
      const p = projectiles[i];
      if (paused) continue;
      p.t += dt * 3.2;
      p.mesh.position.lerpVectors(p.start, p.end, Math.min(1, p.t));
      p.mesh.scale.setScalar(1 + p.t);
      if (p.t >= 1) {
        burst(p.end, p.color);
        scene.remove(p.mesh);
        p.mesh.geometry.dispose();
        p.mesh.material.dispose();
        projectiles.splice(i, 1);
      }
    }
    const desired = active
      ? hero.position.clone().add(new THREE.Vector3(0, 1.3, -1.7))
      : new THREE.Vector3(-5.3, 1.8, -2.8);
    cameraTarget.lerp(desired, Math.min(1, dt * 4));
    const offset = active
      ? zone === "basement"
        ? new THREE.Vector3(3.3, 7, 10)
        : new THREE.Vector3(10, 11.5, 17.5)
      : new THREE.Vector3(mobile ? 8 : 11, 10, mobile ? 19 : 21);
    cameraOffset.lerp(offset, Math.min(1, dt * 3));
    camera.position.copy(cameraTarget).add(cameraOffset);
    camera.lookAt(cameraTarget);
    evening = THREE.MathUtils.lerp(evening, targetEvening, Math.min(1, dt * 2));
    scene.background.copy(daySky).lerp(nightSky, evening);
    scene.fog.color.copy(scene.background);
    scene.fog.density = zone === "basement" ? 0.035 : 0.012;
    ambient.intensity = zone === "basement" ? 0.6 : 1.15 - evening * 0.6;
    sun.intensity = zone === "basement" ? 0.65 : 3.4 - evening * 2.2;
    sun.color.copy(daySun).lerp(nightSun, evening);
    fill.intensity = 0.55 + evening * 0.15;
    const shadowX = Math.round(hero.position.x / 8) * 8,
      shadowZ = Math.round(hero.position.z / 8) * 8;
    const nextShadowAnchor = `${shadowX},${shadowZ},${zone}`;
    if (shadowAnchor !== nextShadowAnchor) {
      shadowAnchor = nextShadowAnchor;
      sun.target.position.set(shadowX, 0, shadowZ);
      sun.position.set(shadowX - 14, 28, shadowZ + 12);
      sun.target.updateMatrixWorld();
      sun.shadow.needsUpdate = true;
    }
    renderer.info.reset();
    const renderStart = performance.now();
    composer.render();
    frameMs = performance.now() - renderStart;
  }
  sync();
  world.ready
    .then(() => {
      sun.shadow.autoUpdate = false;
      sun.shadow.needsUpdate = true;
      events.ready();
      animId = requestAnimationFrame(tick);
    })
    .catch((error) => events.error(error));
  return {
    inspect() {
      return {
        frameMs,
        highQuality,
        active,
        paused,
        zone,
        software,
        target: target?.toArray(),
        player: hero.position.toArray(),
        pendingTask,
        route: route.map((p) => [p.x, p.z]),
        world: {
          bounds: WORLD,
          forest: { ...world.forest.stats },
          cameraDistance: cameraOffset.length(),
        },
        action: currentAction,
        state: JSON.parse(JSON.stringify(state)),
        drawCalls: renderer.info.render.calls,
        triangles: renderer.info.render.triangles,
        points: {
          food: screenPoint(-7, 0.65, 0.6),
          hatch: screenPoint(-5, 0.35, -1.4),
          stairs: screenPoint(6.8, 1, 5.2),
          ...Object.fromEntries(
            world.monsters.map((m) => [
              m.def.id,
              screenPoint(
                m.mesh.position.x,
                m.mesh.position.y + 1.1,
                m.mesh.position.z,
              ),
            ]),
          ),
        },
      };
    },
    start() {
      active = true;
      raidGrace = 18;
      resize();
      sync();
      events.zone(zone);
    },
    tap,
    interact,
    cast,
    goToTask,
    toggleHide,
    teleport,
    updateHero,
    setEvening(value) {
      targetEvening = value ? 1 : 0;
    },
    setJoystick(x, y) {
      joystick.x = x;
      joystick.y = y;
    },
    pause(value) {
      paused = value;
      renderedPaused = false;
      resetInput();
    },
    reset() {
      detection = 0;
      raidGrace = 18;
      sync();
      teleport("shop");
    },
    destroy() {
      cancelAnimationFrame(animId);
      resizeObserver.disconnect();
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
      window.removeEventListener("blur", resetInput);
      document.removeEventListener("visibilitychange", resetInput);
      renderer.dispose();
      composer.dispose();
    },
  };
}
