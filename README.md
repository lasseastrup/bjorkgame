# Pote & magi

A Danish 3D adventure made from Bjørk's idea: work in a pet shop, earn magical powers through chores, catch monsters, and keep a secret monster cage beneath the shop hidden from drones.

Built with **Three.js** and **Vite**. All characters, environments, and props are modeled in code. No paid assets, accounts, or backend are needed. Optional synthesized sounds are enabled with the sound button. Fonts are bundled locally, with system-font fallbacks.

Play on GitHub Pages: **https://lasseastrup.github.io/bjorkgame/**

The Pages workflow tests and builds each push to `main`, uses the configured Pages base path, then deploys the static artifact. In repository Settings → Pages, the source is **GitHub Actions**.

## Run

```sh
npm ci
npm run dev -- --host 0.0.0.0 --port 3000 --strictPort
```

Requires Node.js 20.19+ or 22.12+. Open the URL printed by Vite. For an optimized static build:

```sh
npm run build
npm run preview -- --host 0.0.0.0 --port 3000 --strictPort
```

Deploy `dist/` to a static web host. If serving under a subpath, build with `npm run build -- --base=/bjorkgame/`.

## Play

- Customize your hero's name, clothes, skin, hair color, and hairstyle.
- Click/tap the ground to walk. On a phone, the joystick also supports moving while pressing a spell button with another finger.
- On a keyboard: **WASD/arrows** move, **Space** casts, **H** hides, and **E** helps a nearby animal or opens the nearby cellar hatch.
- Select a chore to walk there and complete it automatically. Each gives three magic points, capped at eight. Chores can be repeated after 20 seconds.
- Get within range of a monster and press **Fang**: strange harmless monsters need one bubble; silly medium-danger monsters need two; scary Skyggehorn needs three and can steal magic if it gets close.
- Hide and stay still when a drone's scanning light reaches you. Four seconds of detection triggers a raid that frees one captured monster.
- Visit the cellar to see your collection. The free magical lock blocks one raid, then needs renewing.
- Catch all five monsters to win. You can continue visiting the cellar and playing after winning.
- Progress is saved on the current browser/device using `localStorage`. The game stays playable if storage is unavailable. Help offers a confirmed progress reset.
- The moon/sun button switches between warm daylight and an atmospheric dusk, with glowing mushrooms, lanterns, and fireflies.
- A first-play picture guide shows the game loop using original colorful illustrations. Navigation uses **Butik**, **Skov**, and **Bur**; actions use **Fang**, **Gem**, and **Lås**. Chores are large picture buttons that close the phone's task panel after selection.
- Empty magic automatically brings the hero back to the shop and opens the chore pictures. Progress reset is tucked inside **Til voksne** and still needs confirmation.
- **Hør** appears in the picture guide only when the browser has a Danish speech-synthesis voice. It enables optional Danish spoken guidance; the game also works entirely through pictures and short labels when speech isn't available.

## The world

The handcrafted clearing has layered deciduous trees and pines, a shadowy monster grove, ferns, clustered flowers, instanced grass, a pond with animated ripples, and warm festoon lights above the shop. The camera moves closer and follows the hero during play. Static scenery is merged by material to reduce draw calls; GPU-less browsers automatically use lighter geometry, lighting, and resolution. A phone with hardware WebGL 2 acceleration provides the best visual quality. Third-party font and Three.js licenses are included in `public/THIRD_PARTY_LICENSES.txt`.

## Verification

```sh
npm test
npm run build
# With the server running and a system Chromium installed:
npm run test:browser
```

Set `CHROMIUM_PATH` for a non-default browser path and `TEST_BASE_URL` for a different server URL. Browser tests cover customization, chores, capture, the cellar, persistence, keyboard controls, and touch layouts. Screenshots are written to ignored `artifacts/`.

## Structure

- `src/state.js`: game rules and save validation, independent of rendering.
- `src/world.js`: procedural Three.js environment, characters, and lighting.
- `src/game.js`: movement, interaction, monster behavior, drone detection, and effects.
- `src/main.js`: Danish UI, customization, controls, storage, and audio.
- `src/style.css`: desktop and phone layouts.

The first version uses one patrolling drone, one island, and one cellar. There is no multiplayer or cross-device cloud save.
