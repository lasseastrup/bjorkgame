import * as THREE from 'three';
import { setupScene, buildWorld, makeHero, ball } from './world.js';
import { MONSTERS, TASKS, castAt, completeTask, droneRaid, secureCage } from './state.js';

export function createGame(canvas, state, events) {
  const { renderer, scene, camera, sun, ambient, fill } = setupScene(canvas);
  const world = buildWorld(scene);
  let hero = makeHero(state.hero); scene.add(hero); hero.position.set(-2.2, 0.22, 3);
  let active = false, zone = 'shop', hiding = false, target = null, pendingTask = null;
  let detection = 0, raidGrace = 14, castCooldown = 0, bumpCooldown = 0, time = 0, lastTime = 0, animId;
  let width = 0, height = 0, mobile = false, paused = false;
  let evening = 0, targetEvening = 0;
  const daySky = new THREE.Color('#e6ecdf'), nightSky = new THREE.Color('#7b8fa8');
  const daySun = new THREE.Color('#fff0d7'), nightSun = new THREE.Color('#e9bbba');
  const keys = new Set(), joystick = { x: 0, y: 0 }, particles = [], projectiles = [];
  const raycaster = new THREE.Raycaster(), pointer = new THREE.Vector2(), plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -0.22);
  const cameraTarget = new THREE.Vector3(-0.2, 0, 0);
  const cameraOffset = new THREE.Vector3(23, 30, 34);
  const marker = new THREE.Mesh(new THREE.RingGeometry(0.25, 0.34, 24), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.8, depthWrite: false }));
  marker.rotation.x = -Math.PI / 2; marker.visible = false; scene.add(marker);
  const selection = new THREE.Mesh(new THREE.RingGeometry(0.78, 0.84, 40), new THREE.MeshBasicMaterial({ color: '#fff3b8', transparent: true, opacity: 0.9, depthWrite: false }));
  selection.rotation.x = -Math.PI / 2; scene.add(selection);
  function resize() {
    width = canvas.clientWidth; height = canvas.clientHeight; mobile = width < 760;
    renderer.setSize(width, height, false);
    const halfH = mobile ? 9 : active ? 10.7 : Math.max(14.5, 23 / (width / height));
    const offset = mobile ? 0 : -2.7;
    camera.left = -halfH * width / height + offset; camera.right = halfH * width / height + offset;
    camera.top = halfH; camera.bottom = -halfH; camera.updateProjectionMatrix();
  }
  const resizeObserver = new ResizeObserver(resize); resizeObserver.observe(canvas); resize();
  function updateHero(config) {
    scene.remove(hero); const pos = hero.position.clone(); hero = makeHero(config); hero.position.copy(pos); scene.add(hero); state.hero = { ...config };
  }
  function sync() {
    for (const m of world.monsters) m.mesh.visible = !state.captured.includes(m.def.id);
    for (const m of world.caged) m.mesh.visible = state.captured.includes(m.def.id);
    world.lock.material.color.set(state.shield ? '#aaca84' : '#e5c779');
    events.change(state);
  }
  function burst(position, color = '#f8e6a1', count = 18) {
    for (let i = 0; i < count; i++) {
      const m = ball(scene, 0.06 + Math.random() * 0.06, color, position.x, position.y + 0.8, position.z);
      m.castShadow = false;
      particles.push({ mesh: m, life: 0.7 + Math.random() * 0.6, velocity: new THREE.Vector3((Math.random() - 0.5) * 3, 1 + Math.random() * 2.5, (Math.random() - 0.5) * 3) });
    }
  }
  function teleport(nextZone) {
    if (!active) return;
    zone = nextZone; target = null; pendingTask = null; marker.visible = false; hiding = false; keys.clear(); joystick.x = joystick.y = 0;
    world.outside.visible = zone !== 'basement'; world.basement.visible = zone === 'basement';
    if (zone === 'basement') hero.position.set(1, 0.22, 3.5);
    else if (zone === 'garden') hero.position.set(3.1, 0.22, 3.6);
    else hero.position.set(-2.2, 0.22, 3);
    raidGrace = Math.max(raidGrace, 5); detection = 0; events.zone(zone); events.hide(false); events.radar(0, false);
    if (zone === 'basement') events.toast(state.captured.length ? 'Her bor dine fangede monstre. Lås buret med magi!' : 'Her er dit hemmelige bur. Fang et monster i haven!', 'lock');
    sync();
  }
  function nearestMonster() {
    if (zone === 'basement') return null;
    let best = null, distance = Infinity;
    for (const m of world.monsters) if (m.mesh.visible) { const d = hero.position.distanceTo(m.mesh.position); if (d < distance) { distance = d; best = m; } }
    return best ? { ...best, distance } : null;
  }
  function cast() {
    if (!active || paused || castCooldown > 0) return;
    if (zone === 'basement') { secureCage(state); sync(); burst(new THREE.Vector3(0, 1.5, 0), '#c9e6a4'); events.sound('task'); events.toast('Magisk lås! Buret kan nu modstå ét droneangreb.', 'lock'); return; }
    const monster = nearestMonster();
    if (!monster || monster.distance > 4.5) { events.toast('Gå lidt tættere på et monster, og brug boblemagi.', 'spark'); return; }
    if (!state.energy) { events.toast('Du mangler magi. Hjælp et dyr i butikken for at få mere!', 'bolt'); return; }
    hiding = false; events.hide(false); castCooldown = 0.65;
    hero.rotation.y = Math.atan2(monster.mesh.position.x - hero.position.x, monster.mesh.position.z - hero.position.z);
    const result = castAt(state, monster.def.id);
    const bubble = new THREE.Mesh(new THREE.SphereGeometry(0.33, 16, 12), new THREE.MeshPhysicalMaterial({ color: '#e0cfef', transparent: true, opacity: 0.55, roughness: 0.05, metalness: 0.1 }));
    bubble.position.copy(hero.position).add(new THREE.Vector3(0, 1, 0)); scene.add(bubble);
    projectiles.push({ mesh: bubble, start: bubble.position.clone(), end: monster.mesh.position.clone().add(new THREE.Vector3(0, 0.8, 0)), t: 0, color: monster.def.color });
    events.sound('cast'); sync();
    if (result.caught) {
      events.toast(`${monster.def.name} er fanget! Dit monster venter i kælderen.`, 'monster'); events.sound('catch');
      if (result.won) { burst(hero.position, '#f4c778', 50); events.win(); }
    } else events.toast(`${monster.def.name}: ${monster.def.danger - state.hits[monster.def.id]} bobler mere!`, 'spark');
  }
  function taskAction(id) {
    const result = completeTask(state, id);
    if (!result.ok) { events.toast('Det har du lige ordnet. Prøv en anden opgave!', 'heart'); return; }
    const task = TASKS.find(t => t.id === id);
    burst(new THREE.Vector3(task.x, 0.5, task.z), '#fbe095'); sync(); events.sound('task');
    events.toast(`${task.label} — klaret! Du fik 3 magi.`, 'bolt');
  }
  function goToTask(id) {
    if (!active || paused) return;
    if (zone !== 'shop') teleport('shop');
    const task = TASKS.find(t => t.id === id); if (!task) return;
    target = new THREE.Vector3(task.x, 0.22, task.z); pendingTask = id; marker.position.copy(target); marker.position.y = 0.26; marker.visible = true;
  }
  function interact() {
    if (!active || paused) return;
    if (zone === 'basement') return cast();
    const task = TASKS.find(t => Math.hypot(hero.position.x - t.x, hero.position.z - t.z) < 2);
    if (task) taskAction(task.id);
    else if (Math.hypot(hero.position.x + 5, hero.position.z + 1.4) < 2.1) teleport('basement');
    else events.toast('Tryk på en opgave, så går din figur derhen.', 'paw');
  }
  function toggleHide() { if (!active || paused || zone === 'basement') return; hiding = !hiding; events.hide(hiding); if (hiding) { target = null; pendingTask = null; marker.visible = false; events.toast('Du er skjult! Bliv stille, til dronen er væk.', 'leaf'); } }
  function onKeyDown(e) {
    if (e.target.closest('input, select, textarea, dialog') || !active || paused) return;
    if ([' ', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.key)) e.preventDefault();
    const key = e.key.toLowerCase(); keys.add(key);
    if (!e.repeat) { if (key === ' ') cast(); if (key === 'e') interact(); if (key === 'h') toggleHide(); }
  }
  function resetInput() { keys.clear(); joystick.x = joystick.y = 0; lastTime = 0; }
  window.addEventListener('keydown', onKeyDown); const onKeyUp = e => keys.delete(e.key.toLowerCase()); window.addEventListener('keyup', onKeyUp);
  window.addEventListener('blur', resetInput); document.addEventListener('visibilitychange', resetInput);
  let pointerStart = null;
  canvas.addEventListener('pointerdown', e => { pointerStart = [e.clientX, e.clientY]; });
  canvas.addEventListener('pointerup', e => {
    if (!active || paused || !pointerStart || Math.hypot(e.clientX - pointerStart[0], e.clientY - pointerStart[1]) > 12) return;
    pointerStart = null;
    const rect = canvas.getBoundingClientRect(); pointer.set((e.clientX - rect.left) / rect.width * 2 - 1, -(e.clientY - rect.top) / rect.height * 2 + 1); raycaster.setFromCamera(pointer, camera);
    const hit = new THREE.Vector3(); if (!raycaster.ray.intersectPlane(plane, hit)) return;
    hit.x = THREE.MathUtils.clamp(hit.x, zone === 'basement' ? -7.5 : -10.8, zone === 'basement' ? 7.5 : 13);
    hit.z = THREE.MathUtils.clamp(hit.z, zone === 'basement' ? 1 : -7.2, zone === 'basement' ? 6.5 : 11);
    target = hit; pendingTask = null; marker.position.copy(hit); marker.position.y = 0.25; marker.visible = true;
  });
  function clampPosition(pos) {
    pos.x = THREE.MathUtils.clamp(pos.x, zone === 'basement' ? -7.5 : -10.8, zone === 'basement' ? 7.5 : 13);
    pos.z = THREE.MathUtils.clamp(pos.z, zone === 'basement' ? 0.8 : -7.2, zone === 'basement' ? 6.5 : 11);
    // Keep feet out of the pond; the rest of the open cutaway stays freely walkable.
    if (zone !== 'basement') {
      const dx = (pos.x - 9.4) / 2.7, dz = (pos.z + 6.5) / 2.05, dist = Math.hypot(dx, dz);
      if (dist < 1) { const a = Math.atan2(dz, dx); pos.x = 9.4 + Math.cos(a) * 2.7; pos.z = -6.5 + Math.sin(a) * 2.05; }
    }
  }
  let lastNearby = '', lastRadar = -1;
  function tick(now) {
    animId = requestAnimationFrame(tick);
    const dt = lastTime ? Math.min((now - lastTime) / 1000, 0.15) : 0; lastTime = now;
    const running = active && !paused && !document.hidden;
    if (!paused && !document.hidden) time += dt;
    if (running) {
      castCooldown = Math.max(0, castCooldown - dt); bumpCooldown = Math.max(0, bumpCooldown - dt); raidGrace = Math.max(0, raidGrace - dt);
      let dx = (keys.has('d') || keys.has('arrowright') ? 1 : 0) - (keys.has('a') || keys.has('arrowleft') ? 1 : 0) + joystick.x;
      let dy = (keys.has('s') || keys.has('arrowdown') ? 1 : 0) - (keys.has('w') || keys.has('arrowup') ? 1 : 0) + joystick.y;
      const direction = new THREE.Vector3(dx * 0.828 + dy * 0.56, 0, -dx * 0.56 + dy * 0.828);
      if (direction.length() > 0.1) { target = null; pendingTask = null; marker.visible = false; }
      else if (target) {
        direction.subVectors(target, hero.position); direction.y = 0;
        if (direction.length() < 0.3) { target = null; marker.visible = false; direction.set(0, 0, 0); if (pendingTask) { taskAction(pendingTask); pendingTask = null; } }
      }
      const moving = direction.length() > 0.1;
      if (moving) {
        if (hiding) { hiding = false; events.hide(false); }
        const step = target ? Math.min(direction.length(), dt * 4.1) : dt * 4.1;
        direction.normalize(); hero.position.addScaledVector(direction, step); clampPosition(hero.position);
        const desired = Math.atan2(direction.x, direction.z), diff = Math.atan2(Math.sin(desired - hero.rotation.y), Math.cos(desired - hero.rotation.y)); hero.rotation.y += diff * Math.min(dt * 14, 1);
      }
      hero.userData.body.position.y = hiding ? -0.3 : moving ? Math.abs(Math.sin(time * 10)) * 0.1 : Math.sin(time * 2) * 0.025;
      hero.userData.body.scale.y = hiding ? 0.8 : 1;
      hero.userData.arms.forEach((a, i) => { a.rotation.x = moving ? Math.sin(time * 10 + i * Math.PI) * 0.5 : 0; });
      hero.userData.legs.forEach((l, i) => { l.rotation.x = moving ? Math.sin(time * 10 + i * Math.PI) * 0.35 : 0; });
      if (zone !== 'basement') {
        const droneDistance = Math.hypot(hero.position.x - world.drone.position.x, hero.position.z - world.drone.position.z);
        const seen = droneDistance < 2.65 && !hiding && raidGrace === 0;
        detection = THREE.MathUtils.clamp(detection + dt * (seen ? 26 : -32), 0, 100);
        if (detection >= 100) {
          const result = droneRaid(state); detection = 0; raidGrace = 12; sync();
          if (result.blocked) events.toast('Din magiske lås stoppede dronen! Lås buret igen i kælderen.', 'lock');
          else if (result.escaped) events.toast(`Åh! Dronen befriede ${MONSTERS.find(m => m.id === result.escaped).name}. Du kan fange det igen.`, 'eye');
          else events.toast('Dronen kiggede i dit tomme bur og fløj væk. Pyha!', 'eye');
          events.sound('alert');
        }
        const radarValue = Math.round(detection);
        if (radarValue !== lastRadar) { lastRadar = radarValue; events.radar(radarValue, hiding); }
      }
      const near = nearestMonster();
      const nearbyTask = TASKS.find(t => zone !== 'basement' && Math.hypot(hero.position.x - t.x, hero.position.z - t.z) < 2);
      const info = zone === 'basement' ? 'basement' : near && near.distance < 4.5 ? near.def.id : nearbyTask ? nearbyTask.id : '';
      if (info !== lastNearby) { events.nearby(near && near.distance < 4.5 ? near.def : null, nearbyTask, zone); lastNearby = info; }
      selection.visible = Boolean(near && near.distance < 4.5 && zone !== 'basement');
      if (selection.visible) { selection.position.copy(near.mesh.position); selection.position.y = 0.24; selection.material.color.set(near.def.danger === 3 ? '#d9b5ed' : '#fff3b8'); }
    } else selection.visible = false;
    for (const m of world.monsters) {
      if (!m.mesh.visible || paused) continue;
      const phase = MONSTERS.indexOf(m.def) * 2.2;
      if (running && zone !== 'basement' && m.def.danger === 3 && !hiding && m.mesh.position.distanceTo(hero.position) < 4.4 && hero.position.x > 1.8) {
        const v = hero.position.clone().sub(m.mesh.position); v.y = 0;
        if (v.length() > 1) m.mesh.position.addScaledVector(v.normalize(), dt * 1.05);
        if (m.mesh.position.distanceTo(hero.position) < 1.3 && bumpCooldown === 0) {
          bumpCooldown = 4; state.energy = Math.max(0, state.energy - 1);
          const push = hero.position.clone().sub(m.mesh.position).normalize(); hero.position.addScaledVector(push, 1.6); clampPosition(hero.position);
          events.toast('Uha! Skyggehorn stjal 1 magi. Brug bobler, eller løb væk!', 'bolt'); events.sound('alert'); sync();
        }
      } else {
        m.mesh.position.x = THREE.MathUtils.lerp(m.mesh.position.x, m.def.x + Math.sin(time * 0.38 + phase) * 0.65, Math.min(1, dt * 2));
        m.mesh.position.z = THREE.MathUtils.lerp(m.mesh.position.z, m.def.z + Math.cos(time * 0.3 + phase) * 0.65, Math.min(1, dt * 2));
      }
      m.mesh.userData.body.position.y = Math.sin(time * 2.5 + phase) * 0.12;
      m.mesh.rotation.y = Math.sin(time * 0.55 + phase) * 0.45 + 0.35;
    }
    for (const [i, m] of world.caged.entries()) m.mesh.userData.body.position.y = Math.sin(time * 2 + i) * 0.08;
    const droneAngle = time * 0.19;
    world.drone.position.set(4.5 + Math.sin(droneAngle) * 6.2, 4.1 + Math.sin(time * 2) * 0.1, 2 + Math.cos(droneAngle) * 4.6);
    world.drone.rotation.y = Math.cos(droneAngle) * 0.3; world.rotors.forEach(r => { r.rotation.y = time * 35; });
    world.scanRing.position.set(world.drone.position.x, 0.24, world.drone.position.z);
    world.fireflies.rotation.y = Math.sin(time * 0.09) * 0.08;
    world.fireflies.position.y = Math.sin(time * 0.5) * 0.15;
    world.ripples.forEach((ring, i) => { const scale = 1 + ((time * 0.2 + i * 0.3) % 1); ring.scale.set(scale, scale * 0.7, 1); ring.material.opacity = (2 - scale) * 0.4; });
    world.taskMarkers.forEach(({ mesh, jewel, task }, i) => { mesh.position.y = 1.85 + Math.sin(time * 2 + i) * 0.1; jewel.rotation.y = time; mesh.visible = !state.tasks[task.id] || Date.now() - state.tasks[task.id] > 20000; });
    for (let i = particles.length - 1; i >= 0; i--) { const p = particles[i]; if (paused) continue; p.life -= dt; p.velocity.y -= dt * 3; p.mesh.position.addScaledVector(p.velocity, dt); p.mesh.scale.setScalar(Math.max(0, p.life)); if (p.life <= 0) { scene.remove(p.mesh); particles.splice(i, 1); } }
    for (let i = projectiles.length - 1; i >= 0; i--) {
      const p = projectiles[i]; if (paused) continue; p.t += dt * 3.2; p.mesh.position.lerpVectors(p.start, p.end, Math.min(1, p.t)); p.mesh.scale.setScalar(1 + p.t);
      if (p.t >= 1) { burst(p.end, p.color); scene.remove(p.mesh); p.mesh.geometry.dispose(); p.mesh.material.dispose(); projectiles.splice(i, 1); }
    }
    const desiredTarget = active && zone !== 'basement' ? hero.position.clone().add(new THREE.Vector3(0, 0, -1.6)) : zone === 'basement' ? new THREE.Vector3(0, 0, -0.8) : new THREE.Vector3(-0.2, 0, -0.1);
    cameraTarget.lerp(desiredTarget, Math.min(1, dt * 5)); camera.position.copy(cameraTarget).add(cameraOffset); camera.lookAt(cameraTarget);
    evening = THREE.MathUtils.lerp(evening, targetEvening, Math.min(1, dt * 2));
    scene.background.copy(daySky).lerp(nightSky, evening); scene.fog.color.copy(scene.background);
    ambient.intensity = 2.5 - evening * 1.25; sun.intensity = 2.7 - evening * 1.4;
    sun.color.copy(daySun).lerp(nightSun, evening); fill.intensity = 1 + evening * 0.4;
    renderer.render(scene, camera);
  }
  sync(); animId = requestAnimationFrame(tick);
  return {
    inspect() { return { active, paused, hidden: document.hidden, target: target?.toArray(), player: hero.position.toArray(), pendingTask, drawCalls: renderer.info.render.calls, triangles: renderer.info.render.triangles }; },
    start() { active = true; raidGrace = 14; resize(); sync(); events.zone(zone); },
    cast, interact, goToTask, toggleHide, teleport, updateHero,
    setEvening(value) { targetEvening = value ? 1 : 0; },
    setJoystick(x, y) { joystick.x = x; joystick.y = y; },
    pause(value) { paused = value; resetInput(); },
    reset() { detection = 0; raidGrace = 14; sync(); teleport('shop'); },
    destroy() { cancelAnimationFrame(animId); resizeObserver.disconnect(); window.removeEventListener('keydown', onKeyDown); window.removeEventListener('keyup', onKeyUp); window.removeEventListener('blur', resetInput); document.removeEventListener('visibilitychange', resetInput); renderer.dispose(); },
  };
}
