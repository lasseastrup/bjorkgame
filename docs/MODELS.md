# Making characters, animals, buildings and rooms

Everything you see is sculpted in Python as signed distance fields (`tools/characters/sculpt.py`),
meshed, given baked shade and skin weights, and written to `public/models/<name>.mdl`. The game reads
that file with `src/actors/rig.js`. There are no hand-made 3D files, no textures per model and no
external assets. **Look at `tools/characters/hero.py`, `tools/characters/muffin.py`,
`src/actors/cast.js` and `src/actors/actor.js` first: they set the style and show the whole path.**

## Style

Think *a film-quality children's picture book made of real toys*: Ghibli warmth, Animal Crossing
proportions, Pixar materials. Big simple shapes, big heads, small hands and feet, soft edges, one
funny idea per character that reads as a silhouette from 40 m. Never realistic, never too scary for the youngest, always Danish in detail (thatch, half-timber, dunes, wool, rubber boots).

* Units are metres, y up, everybody **faces +z**, feet at y = 0. The hero is 1.15 m tall.
* Albedo colours: **use saturated mid-tones, not pastels**. The light and tone curve brighten things a
  lot: `#f56aa8` renders as candy pink, `#ffc0dc` as nearly white. Whites: `#e9e2d4`, blacks `#2a2630`.
* Vary colour inside a part (`color=` per shape, `.paint(shape, colour, soft)`): lighter belly,
  darker back, warm cheeks. Flat single-colour parts look like plastic.
* Everything gets details at three scales: silhouette, medium (pockets, buttons, stitches, toes),
  small (from the shader: knitting, moss, wood grain, fur).
* Budgets (triangles / file): big monster 16k / 170 KB, person 16k / 170 KB, pet 8k / 90 KB,
  small critter 2–3k / 35 KB, big building 40k / 450 KB, prop 0.3–4k / 5–40 KB.

## The toolkit in one minute

```python
from sculpt import *
m = Model("name")
m.joint("body", None, (0, .2, 0)).joint("head", "body", (0, .5, 0))   # name, parent, pivot
m.pair("armL", "body", (.2, .4, 0))                                    # mirrors to armR
p = m.part("fluff", "#f56aa8", 2600, 88, kind="plain", gloss=0, trans=.35, fur=.05, soft=.05)
#            name, colour, triangles, sampling resolution, material kind ... fur in metres,
#            soft = how gradually skin weights blend between joints, group="base" (or an optional group)
p.add(shape, "joint", k=.03, color=None, fur=None)    # k = softness of the union
p.both(shape, "armL", k=.03)                          # also mirrored (x -> -x) on armR
p.cut(shape, k=.01)                                   # carve
p.paint(shape, "#colour", soft, fur=None)             # repaint where shape < 0 (feathered)
m.eye("head", (x, y, z), radius, iris=, iris2=, ring=, lid=, size=.8, pupil=.55, white=, slit=0, emit=0, squash=, aim=, turn=)
m.meta["anything"] = ...                              # free JSON, arrives as data.meta
m.build("public/models/name.mdl")
```
Shapes: `ball(c, r | [rx,ry,rz])`, `limb(a, b, ra, rb)`, `tube(points, radii)`, `box(c, half, round)`,
`cone(y0, y1, r0, r1, c=(x,z), round=, squash=)`, `ring(c, R, r, axis=, squash=)`,
`lathe([(y, r)...], c=, squash=)`, `plane(n, d)`; methods `.turned(rot(rx,ry,rz), about)`, `.cut`, `.join`,
`.within`, `.grow`, `.shell`, `.bump(fn, amount)`, `.mirrored()`. `Slide(("hips", y0), ("chest", y1))` can be
given instead of a joint so weights glide along an axis. `noise(p, freq, seed)` for lumpy surfaces.

Material kinds: `plain face outfit hair skin knit metal glass glow galaxy stripes jelly cloth moss stone accent`
(see `KIND` in sculpt.py and the matching `id ==` branches in `src/render/character.js`).
`face` parts get a mouth (and optionally drawn eyes) painted by the shader in bind space, see `setFace` in rig.js.
`glow` is lit by the uniform `uGlow` (animate it). A `pattern` option (GLSL `vec3 pattern(vec3 alb, vec3 bindPos,
vec3 bindNormal, int id)`) adds stripes and spots for one character without touching the shared shader.

Run with the prepared Python: `PYTHONPATH=tools/characters nice -n 5 $VENV/bin/python tools/characters/<name>.py`.
(numpy, scipy, scikit-image, fast-simplification and meshoptimizer.)

Every figure is saved twice in one file (`tools/characters/lean.py`): the fine triangles, in an order in which a graphics card
works out 0.7 corners for each of them and not 1.7, and a coarse list on the same corners, a quarter as long and never further
from the real surface than one hundredth of the figure. `Puppet.detail` in rig.js takes the coarse one for shadows and for
whoever is lower than 170 pixels in the picture (sooner on a slow machine), and paints no more layers of fur than there are
pixels for. Whoever is outside the picture is not drawn at all.

## Movement

`src/actors/actor.js` has `Humanoid`, `Hopper`, `Quadruped` (and `Actor` to write your own `animate(dt)`).
Actors measure how fast they are being moved and animate themselves: game code only changes `actor.pos` and
calls `actor.update(dt)`. Also: `feel(mood)` (see `MOODS` in rig.js), `gesture(name, {hold})`, `lookAt(vec3)`, `face(yaw)`,
`place(x,y,z,yaw)`, `grounded`, `land()`, `puppet.talk` (0..1 mouth from the voice), `jiggle(joint, {...})` for anything that dangles.
Overlap, squash and stretch, anticipation, breathing, blinking and looking around are what make them alive.
Anything special is a plain 0..1 property the game can set and the actor eases towards.

## Seeing your work

A screenshot service runs on `localhost:5198` (do not restart it; it is shared). Your own tab: pass a unique `page` name.
```bash
curl -s -m 110 localhost:5198 -d "$(node -e 'console.log(JSON.stringify({page:"NAME",url:"tools/dev/studio.html?q=medium",w:900,h:600,reload:true,js:process.argv[1],out:"/abs/out.png"}))' \
 'const a = await dev.cast("muffin"); window.A = a; a.place(0,0,0,.4); dev.half = 2; dev.view(.3,.1,4,.5,26); dev.tick(.6); dev.frame(); return 1')"
```
`reload:true` picks up changed files. State (`window.A`) survives between calls without reload. `logs` in the answer must be empty.
`dev.view(yaw, pitch, distance, targetY, fov, targetX, targetZ)`, `dev.tick(seconds)` runs actors, `dev.frame()` draws,
`dev.half` = half size of the shadow area (raise it for big things), `dev.az/el` sun direction, `dev.hour`.
`dev.strip(cols, rows, step, w, h)` puts many frames in one picture: use it for walk cycles, moods and gestures.
The renderer is a software one on a shared 4-core machine: keep pictures small (≤ 900×600), run one heavy thing at a time.

**Always look at the picture and be your own harshest art director**: front, three-quarter, side and back; idle, walk,
run; the moods happy, joy, sad, scared, surprised, angry, asleep. Iterate until you would be proud to see it in a cinema.

## Buildings and props (`src/world/props.js`, `src/render/prop.js`)

Rooms are made in `tools/rooms` (`shop.py`, `cellar.py`; the flat pictures in `pictures.py`), and the three old photographs on
the shop's front wall are taken inside the game and developed afterwards (`photographs.mjs`, then `photographs.py`).

Same file format, own material: it belongs to the *drawing*, so it is written with alpha 0 (`KEEP_ALPHA`, see
flora.js) and becomes coloured when the ground does. Rooms (inside) are always in colour (alpha 1).
```js
const mill = await prop("windmill", engine);      // loads public/models/windmill.mdl
mill.place(x, y, z, yaw, scale).add(parent);      // parent: THREE.Object3D
mill.j.sails.rotation.z += dt; mill.dirty();      // moving joints
mill.update(dt);                                  // self-animation (sails, flags, smoke wobble)
mill.solids                                       // after place(): world-space colliders
mill.spot("door")                                 // after place(): world-space THREE.Vector3 (with .yaw)
```
`m.meta["solids"]`: local colliders, circles `{"x","z","r","y0","y1"}` or boxes `{"x","z","hx","hz","yaw","y0","y1"}` (yaw in radians;
y1 is a top you can stand on). `m.meta["spots"]`: `{"door":[x,y,z,yaw]}`.
