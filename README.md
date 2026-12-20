# Pote & magi

A Danish Three.js adventure made from Bjørk's idea: help the animals in a pet shop, earn magic, catch strange monsters, and keep a secret monster cellar safe from drones.

**Play: https://lasseastrup.github.io/bjorkgame/**

The game uses a close perspective camera, a wooded clearing with a timber cottage, wind-blown leaves and grass, textured terrain, a pond, fireflies, and a hidden cellar. Characters and scenery are modeled in code. The ground, bark, and moss materials are real CC0 textures from [Poly Haven](https://polyhaven.com/); attribution and source links are in `public/materials/CREDITS.txt`. Fonts and Three.js licenses are included in `public/THIRD_PARTY_LICENSES.txt`.

## Play

The only permanent controls are **Pause** and **one action button**. Its picture and short Danish label change with the situation. There are no quest panels, resource bars, navigation tabs, or mandatory tutorial dialogs over the world.

- Press **Spil**. Tap the rabbit or its bowl to help it and earn magic.
- Tap the ground to walk. Drag anywhere on the world to bring up a temporary thumbstick. A second finger can press the action button while walking.
- Approach a monster and press **Fang**. Harmless strange monsters need one bubble; silly monsters need two; Skyggehorn needs three.
- If a drone approaches, the action becomes **Gem**. Hide and stand still. Moving reveals the hero again.
- Walk to the shop's wooden hatch and press **Ned**. **Lås** protects the cellar against one drone raid. Tap the stairs or approach them and press **Op** to leave.
- **Hjælp/Mad** finds an available animal task when magic is empty. **Find** helps the player approach the next monster.
- Open **Pause** to customize the hero, see the monster collection, use travel shortcuts, toggle evening or sound, or get picture help. Reset is behind **Hjælp → Til voksne** and requires confirmation.
- Keyboard: **WASD/arrows** walk, **Space/E** use the current action, **H** hides, and **Esc** pauses.

Chores award three magic points (maximum eight) and can be repeated after 20 seconds. Drones release one captured monster if the hero stays in their light for too long. Catch all five to win, then continue exploring. Progress saves automatically in the current browser's `localStorage`; no account or backend is needed. Optional speech uses a Danish system voice when one is available.

## Development

Node.js 20.19+ or 22.12+ is required.

```sh
npm ci
npm run dev -- --host 0.0.0.0 --port 3000 --strictPort
npm test
npm run build -- --base=/bjorkgame/
```

GitHub Actions tests, builds, and deploys each push to `main`. Repository Settings → Pages must use **GitHub Actions**. The production artifact is `dist/`; the workflow supplies the Pages subpath to Vite.

With the dev server running and system Chromium installed:

```sh
npm run test:browser
```

Set `CHROMIUM_PATH` or `TEST_BASE_URL` when needed. `TEST_MODE=desktop` or `TEST_MODE=mobile` selects a subset. Browser checks cover the minimal HUD, customization, touching physical pet stations, the cellar hatch, capture, hiding, saves, recovery from empty magic, and phone portrait/landscape layouts. Screenshots go to ignored `artifacts/`.

## Structure and performance

- `src/scene.js`: terrain, cottage, plants, water, lighting, and postprocessing.
- `src/models.js`: character models and shared geometry/material helpers.
- `src/game.js`: movement, context actions, world picking, camera, monsters, and drones.
- `src/main.js` / `src/app.css`: Danish menus, temporary thumbstick, storage, and audio.
- `src/state.js`: game rules and save validation, independent of rendering.

Vegetation uses instancing; static meshes are merged by material. Static scenery shadows are cached and characters use soft contact shadows. Hardware renderers get ambient occlusion, antialiasing, and restrained bloom. Software renderers use simpler lighting, fewer distant plants, and a lower resolution. Rendering stops while paused. Hardware-accelerated WebGL provides the best experience; a software-only cloud browser is much slower and is not representative of a phone's GPU.

There is one clearing, one patrolling drone, and one cellar. There is no multiplayer or cross-device cloud save.
