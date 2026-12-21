# Pote & magi

A Danish Three.js adventure made from Bjørk's idea: help the animals in a pet shop, earn magic, catch strange monsters, and keep a secret monster cellar safe from drones.

**Play: https://lasseastrup.github.io/bjorkgame/**

The game uses Three.js with a wider perspective camera and a 160 × 144 metre playable forest, 48 times the original area. Winding trails link the pet shop, a fern glade, a flower meadow, lakes, a lookout, and a softly glowing stone ruin. More than 1,600 trees surround the paths, with wind-blown leaves, dense grass, ferns, flowers, mossy rocks, and logs.

The forest includes real CC0 glTF models and textures from [Poly Haven](https://polyhaven.com/). Sources and license links are in `public/models/CREDITS.txt` and `public/materials/CREDITS.txt`. All assets are served locally with the game. Characters, trees, grass, and buildings are generated in code. Fonts and Three.js licenses are included in `public/THIRD_PARTY_LICENSES.txt`.

## Play

The only permanent controls are **Pause** and **one action button**. Its picture and short Danish label change with the situation. There are no quest panels, resource bars, navigation tabs, or mandatory tutorial dialogs over the world.

- Press **Spil**. Tap the rabbit or its bowl to help it and earn magic.
- Tap the ground to walk. Drag anywhere on the world to bring up a temporary thumbstick. A second finger can press the action button while walking.
- Approach a monster and press **Fang**. Harmless strange monsters need one bubble; silly monsters need two; Skyggehorn needs three.
- If a drone approaches, the action becomes **Gem**. Hide and stand still. Moving reveals the hero again.
- Walk to the shop's wooden hatch and press **Ned**. **Lås** protects the cellar against one drone raid. Tap the stairs or approach them and press **Op** to leave.
- **Hjælp/Mad** finds an available animal task when magic is empty. **Find** guides the player to the next monster, routing around trees, buildings, and lakes. Use **Pause → Butik** to return home quickly.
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
npm run test:forest
```

Set `CHROMIUM_PATH` or `TEST_BASE_URL` when needed. `TEST_MODE=desktop` or `TEST_MODE=mobile` selects a subset. Browser checks cover the minimal HUD, customization, touching physical pet stations, the cellar hatch, capture, hiding, saves, recovery from empty magic, and phone portrait/landscape layouts. The forest check follows the helper beyond the original map, catches a distant monster, and returns home. Use `TEST_MODE=mobile npm run test:forest` for the phone version. Screenshots go to ignored `artifacts/`.

## Structure and performance

- `src/scene.js`: terrain, cottage, landmarks, water, lighting, and postprocessing.
- `src/forest.js`: tree batches, streamed grass patches, and downloaded plant/rock models.
- `src/geography.js`: shared map, terrain elevations, obstacles, and walking routes.
- `src/models.js`: character models and shared geometry/material helpers.
- `src/game.js`: movement, context actions, world picking, camera, monsters, and drones.
- `src/main.js` / `src/app.css`: Danish menus, temporary thumbstick, storage, and audio.
- `src/state.js`: game rules and save validation, independent of rendering.

Vegetation is instanced in spatial chunks and culled by distance. Distant trees use lightweight crown cards; the detailed leaves are reserved for nearby trees. Twenty-five grass patches are recycled around the player as she explores. Foreground branches and crowns clear the view of the hero; nearby trunk bases remain visible so obstacles are easy to see. Static meshes are merged by material, scenery shadows follow the player and are cached between moves, and characters use soft contact shadows. Hardware renderers get ambient occlusion, antialiasing, and restrained bloom. Software renderers use simpler lighting, fewer distant plants, and a lower resolution. Rendering stops while paused. Hardware-accelerated WebGL provides the best experience; a software-only cloud browser is much slower and is not representative of a phone's GPU.

There are six clearings, three ponds/lakes, one patrolling drone, and one cellar. There is no multiplayer or cross-device cloud save.
