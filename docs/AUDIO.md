# Audio bible

Nothing here is stock music. The score is written for this game and rendered from the CC0
VSCO 2 Community Edition orchestral samples. Everything grows out of one lullaby.

## Farvesangen (the lullaby)

D major, 3/4. Mormor sings it to calm the monsters. **Each monster owns the phrase of its
own colour.** In the cellar the song therefore has holes until everybody is home, and the
first time it is ever sung complete is the moment it wakes the giant.

Verse 1

| Bars | Words | Melody (one entry per quarter; `-` = hold) | Chords | Owner |
| --- | --- | --- | --- | --- |
| 1–2 | Rød som et / æb-le | D4 E4 F#4 / A4 - F#4 | D / D | Muffin |
| 3–4 | blå som en / sø | B4 A4 G4 / E4 - - | G / A | Boble |
| 5–8 | grøn som en / skov på en / lil-le / ø | F#4 G4 A4 / B4 C#5 D5 / B4 - G4 / A4 - - | D / Bm / Em / A | Mos |
| 9–12 | gul som en / sol, der står / op i- / gen | B4 C#5 D5 / E5 D5 B4 / A4 - F#4 / B4 - - | G / G / D/F# / Bm | Sol |
| 13–16 | far-ver-ne / kom-mer, når / jeg får en / ven | G4 A4 B4 / A4 F#4 D4 / E4 F#4 E4 / D4 - - | Em / D/A / A7 / D | all |

Verse 2 (same melody)

| Bars | Words | Owner |
| --- | --- | --- |
| 1–4 | hvid som den / sne, der / fal-der så / blød | Fnug |
| 5–8 | sjov som en / gu-le-rod, / rund som et / brød | Prut |
| 9–12 | lil-la som / nat-ten, hvor / stjer-ner / bor | Skyggehorn |
| 13–16 | ver-den er / stør-re, end / no-gen / tror | all |

Verse 2, bars 7–8 use B4 A4 G4 / A4 - - ("rund som et / brød") and bars 1–2 use
D4 E4 F#4 / A4 - F#4 ("hvid som den / sne, der"), bars 3–4 B4 A4 G4 / E4 - -.
Bar 6 for Prut is B4 C#5 D5 ("gu-le-rod").

**Motifs.** *The call of colour*: D E F# A (1-2-3-5, rising). *Hr. Grå*: the same four notes
backwards and in minor, A F E D, played square and dry. When he is reunited with his monster the
motif turns round and becomes the call of colour. *Holger*: the call in very long notes, tuba,
contrabass, horns, timpani.

## Technical rules (music)

- Render at 44.1 kHz float, deliver MP3 (libmp3lame): stereo 128 kbps, mono stems 80 kbps.
- Loudness: −18 LUFS integrated for loops, −16 for one-shots, true peak below −1.5 dBTP.
- **Loops**: tails wrap round (render, then add everything past the loop end back on to the start).
  Deliver as `[last 0.5 s of loop][loop][first 0.5 s of loop]`. The player sets
  `loopStart = 0.25 s + offset`, `loopEnd = loopStart + loop length`, so codec padding never matters.
- Stems that belong together have identical length, tempo map and padding.
- `public/audio/music/manifest.json`: `{ id: { file, duration, loop: seconds|null, pad: 0.5, bpm,
  beatsPerBar, bars, group?, markers?: { name: seconds } } }`.

## Tracks

| id | Kind | Spec |
| --- | --- | --- |
| `title` | loop ≈ 64 s | "The drawing". 3/4, about 90 bpm. Glockenspiel music-box + harp state Farvesangen, tiny and close. Second half: solo flute, then warm strings underneath. Wonder, not sleepy. |
| `hub` | loop ≈ 60 s | Home on the hill. 3/4 lilt, about 126 bpm. Pizzicato strings, clarinet, bassoon, glock, soft upright piano. Cosy, humorous, Danish summer morning. |
| `explore_pencil` | loop, 48 bars 3/4 at 104 bpm (83.08 s) | Coloured-out world. Lonely upright piano, single harp notes, very quiet viola/cello bed, big reverb. Beautiful, spacious, a little sad. |
| `explore_color` | same length, same chords, in sync with the above | The same piece in full bloom: strings carrying a long melody, horns, woodwind runs, harp glissandi, pizzicato bass, light percussion. Crossfading from pencil to color must feel like the orchestra opening its eyes. |
| `solo_forest`, `solo_meadow`, `solo_beach`, `solo_bog`, `solo_mountain`, `solo_dark` | mono stems, same length and sync | One solo voice over the explore pair: flute (birdlike) / solo violin (fiddle, folk ornaments) / harp + oboe / bassoon + marimba (wobbly, funny) / glockenspiel + high violins (icy) / solo cello + low clarinet (mysterious). |
| `cellar_base` + `cellar_muffin`, `cellar_boble`, `cellar_mos`, `cellar_sol`, `cellar_fnug`, `cellar_prut`, `cellar_horn` | loop: 32 bars 3/4 at 132 bpm (43.64 s); mono stems, stereo base | Base: harp + contrabass pizz + soft organ pad playing the chords, plus bars 13–16 and 29–32 of the melody on celesta-like glock. Every monster stem = a small accompaniment figure on beats 2–3 all the way through **and** its own phrase as the melody. Muffin xylophone, Boble marimba with tremolo, Mos bassoon, Sol solo violin, Fnug piccolo + glock, Prut tuba, Skyggehorn cello section + horn. Any subset must sound good. |
| `play_mos` | loop ≈ 40 s | Hide and seek. Tiptoe pizzicato, bassoon giggles, triangle. |
| `play_sol` | loop ≈ 40 s | Tag. 2/4 gallop ≈ 160 bpm, xylophone, spiccato strings, fiddle. Pure joy. |
| `play_boble` | loop ≈ 48 s | Bouncing over the sea. Marimba and harp waltz, floating flute. |
| `play_prut` | loop ≈ 40 s | Oom-pah orchestra: tuba, bassoon, clarinet, woodblock. Dignified and ridiculous. |
| `play_fnug` | loop ≈ 32 s | 1-2-3-stop. Very light, ticking, glock + pizz. Must work when it is suddenly muted and resumed. |
| `drone` | loop ≈ 32 s | Being sneaked up on, comic. Low pizz, soft timpani, clarinet, marimba ticks, muted horn. |
| `graa` | loop ≈ 40 s | Hr. Grå's inspection. Square march, bassoon and muted trumpet, snare, too tidy. The A F E D motif. |
| `night` | loop ≈ 64 s | The dark forest. Sparse, low, enchanted rather than frightening. Farvesangen in D minor hides inside. |
| `flight` | loop ≈ 75 s | First flight over the coloured island. Full orchestra, broad 4/4, horns and strings soaring with Farvesangen in augmentation, harp glissandi, cymbal swells, timpani. The best 75 seconds in the game. |
| `threat` | loop ≈ 48 s | Storsugeren is coming. Low brass ostinato, anvil, timpani, tremolo strings, Grå's motif huge. |
| `wake` | one-shot ≈ 58 s | Markers: `rumble` 0.0, `crack` ≈ 10, `eyes` ≈ 20 (horns, the call of colour in long notes), `rise` ≈ 30 (enormous D major, everything), `calm` ≈ 50. |
| `finale` | loop ≈ 60 s | Flying at the nose. `flight` with urgency: spiccato, brass, key changes, builds. |
| `sneeze_build` | one-shot ≈ 7 s | Rising tremolo and timpani roll, stops dead. Silence of 0.6 s at the end. |
| `color` | one-shot ≈ 50 s | The sneeze has painted the world. Explosion, then Farvesangen triumphant, settling into warmth. |
| `reunion` | one-shot ≈ 64 s | Hr. Grå and his monster. Upright piano, solo violin, then strings. His motif turns round. Restrained and heartfelt. |
| `credits` | one-shot ≈ 110 s | Farvesangen as a song arrangement, 132 bpm: 4 bars intro, verse 1, verse 2, 8 bars of instrumental dance, verse 1 again at full power, tag. Leaves room for voices in the middle register; list the verse start times as markers. |
| `dans_tromme` + `dans_bas`, `dans_alle` | loop: 16 bars 4/4 at 116 bpm (33.10 s), three layers in sync | Everybody dances. Farvesangen as a street band: drums and clapping hands, then tuba, plucked basses and marimba, then trumpets, clarinets, fiddle and piccolo. At the end of every line the band stops, and the big drum answers: ba-da-BUM. |
| `vugge_boks` + `vugge_himmel` | loop: 24 bars 4/4 at 120 bpm (48 s), two layers in sync | Everybody sleeps. A music box that rocks and plays Farvesangen so slowly that one hardly knows it, and the sky behind it: muted strings, a flute that breathes, a horn in its sleep. It never leaves D, so that Mester Jakob can be played on the bells over it, any line at any time. |
| `jul` | one-shot ≈ 41 s | Christmas Eve. The dance round the tree: 220 bpm, 4/4, fiddle and accordion-like winds, faster and faster. Markers: `chorus`, `second`, `verse`, `last`, `end`. |
| `nytaar` | one-shot ≈ 50 s | Midnight on New Year's Eve: "Skuld gammel venskab", hand in hand. 108 bpm, 4/4. The clock strikes twelve while a fiddle begins, everybody joins in a fourth higher, and the call of colour has the last word. Markers: `verse`, `chorus`, `tag`, `end`. |
| `sting_friend` ≈ 5 s, `sting_wave` ≈ 6 s, `sting_nisse` ≈ 2.5 s, `sting_quest` ≈ 2.5 s, `sting_seen` ≈ 1.5 s, `sting_power` ≈ 4 s, `sting_title` ≈ 4 s | one-shots | Caught a friend; the colour wave; found a nisse; new goal; spotted by a drone; learned a new power; region title card. |

The trailer has a score of its own, which is not in the game: six pieces in `tools/audio/music/tracks/trailer.py`, written bar by bar
to the cuts in `tools/trailer/edit.py`. They are made of the same themes: the brush comes with Farvesangen, Hr. Grå with his four notes,
and the last six notes of the verse are not written, because Prut plays them himself.

## Sound effects

Mono MP3 (loops and ambiences may be stereo), 44.1 kHz, peak-normalised by category so the game can
play everything at gain 1: UI −20 LUFS-ish, foley −22, magic −17, voices of creatures −18, ambience −28,
huge things −14. Loops follow the same padding rule as music.

Delivered as single files in `public/audio/sfx/<id>.mp3` with `public/audio/sfx/manifest.json`:
`{ id: { file, duration, loop: seconds|null } }`. Numbered variations are separate ids (`step_grass_1`).

- **UI**: ui_tap, ui_back, ui_open (storybook opens), ui_close, ui_page_1..3, ui_star, ui_paint (soft brush stroke), ribbon_pull, paper_rip_1..4, box_peek, box_open, tissue_1..2 (a present is opened), shutter (an old instant camera and its little motor)
- **Movement**: step_grass_1..5, step_wood_1..5, step_stone_1..4, step_sand_1..4, step_snow_1..5, step_water_1..4, jump_1..2, land_soft_1..2, land_hard, splash_big, swim_loop, superrun_loop, glide_loop, bounce_1..3 (rubbery boing), slide_loop, cloth_flap
- **Magic**: brush_swing_1..3, paint_splash_1..4, bubble_shoot, bubble_wobble, bubble_pop_1..3, capture (bubble closes round a monster, joyful), stardust_1..8 (one sparkle per note of a D major pentatonic, rising), brush_full, color_wave (3.5 s whoosh with shimmer and paint), sketch_wipe (colour being sucked away), glow_loop
- **Pets**: rabbit_munch_1..3, rabbit_squeak, cat_meow_1..2, cat_purr_loop, dog_bark_1..3, dog_pant_loop, guinea_wheek_1..3, parrot_squawk_1..2, scrub_1..3, water_pour, ball_bounce, heart_pop, lick_1..2, cone (the last bite of an ice cream), burp (a very small one), sniff, rummage (a dog with his head in a toy box), rubber_duck, fluff_1..3 (a dust bunny wakes, is surprised, is happy)
- **Animals**: sheep_1..3, hen_1..3, duck_1..3, frog_1..3, gull_1..3, owl, bee_loop, cricket_loop, bird_a..f (six different small songbirds), chirp_1..4 (sparrows on a fence, all of them right), pip_1..2 (sanderlings in a hurry), squirrel
- **Weather**: rain_loop (stereo, a shower in summer), rain_roof_loop (the same rain from inside the shop), thunder_1..2 (far away and friendly), puddle_1..3 (both boots at once).
- **Ambience loops (≈ 24 s, stereo)**: amb_hill, amb_forest, amb_meadow, amb_beach (waves), amb_bog, amb_mountain (wind), amb_dark, amb_cellar (drips, warm hum, an extremely slow heartbeat you notice only later), amb_grey (the hall of Gråriget: a clock that is always right, the factory behind the wall, and to the right the stolen colours gurgling in their pipes), amb_high (wind while flying)
- **Drones**: drone_loop, drone_scan, drone_alert, drone_suck_loop, drone_confused, drone_freeze, drone_pop, drone_beep_1..4
- **Monsters**: muffin_chirp_1..5, muffin_munch, mos_giggle_1..4, bush_rustle_1..3, boble_blub_1..4, sol_dash_1..2, prut_1..6 (free comic farts, different lengths), prut_d, prut_e, prut_fs, prut_a, prut_b (tuned farts at D3 E3 F#3 A3 B3, musical enough to recognise the melody), prut_giant, fnug_rustle_1..2, fnug_sniff, horn_roar, horn_whimper_1..2, horn_purr_loop, wing_1..4
- **Holger**: heartbeat, snore_in, snore_out, rumble_loop, earth_crack, giant_rise, giant_groan, sneeze_up_1..3, sneeze_blast (6 s, magnificent), giant_step
- **Machine**: factory_loop, machine_loop, machine_horn, vacuum_loop, vacuum_choke, machine_break (falls apart comically: springs, bolts, hubcap)
- **Gråriget**: grey_slurp (the hose has got hold of a hood), grey_whoosh (down the pipe, or up it), grey_pop (a cork with a child in it), grey_steam (the kettle in his head), grey_needle (how cross he is), grey_stamp_1..2 (forbidden), grey_hammer_1..2 (a vacuum cleaner puts up a sign with its nose), grey_button (KA-CHONK, mep!), grey_squirt (all the colours at once, wet and in D major), grey_ticket (zrrt, ding dong), grey_printer (loop: it cannot stop), grey_chair (loop: five small wheels), grey_squeak_1..2. Dry and square, on his four notes A F E D
- **The house over the shop**: stair_1..4 (a wooden step that is also a key of a marimba; recorded at D4 A4 E5 B5, everything in between is played faster or slower), clock_tick / clock_tock, teeth (Mormor's, in a glass), egg_1..2, whisk_1..3, pan_pour, pan_sizzle (loop), pan_flip, pan_splat (the ceiling), pan_peel, fridge_open / fridge_close, flush, pipe_rumble (something is on its way up), lava_loop, lava_tss, gram_on, gram_loop (78 turns a minute), toothbrush_1..3, trunk_open, tap_loop, scope
- **The monster catchers**: whistle (a tin whistle in the shape of a muffin, with a pea in it), nogen_burp (somebody who is not there has eaten a cake), time_stop (a clock runs down, and the last stroke hangs in the air), time_go (it is wound up again), time_back (a few steps run backwards), klonk_1..3 (a pot has found a magnet), ting_1..2 (so has a teaspoon), magnet_loop (loop: a hum with a slow beat in it), magnet_push (wuum: the other side), clatter (half a kitchen comes down in a field), hole_open (the ground says "oop"), hole_close (and shuts its mouth), hole_fall (a slide whistle on its way down, with an echo), hole_pop (a cork, and up again), tunnel_loop (loop: the wind between two holes, and crystals that ring as one goes by), shift_1–3 (somebody becomes somebody else: a handful of wooden notes, shaken like a dice cup), echo_pop_1–3 (it was only a soap bubble that looked like somebody), film_burst (a soap film as big as a gate), pust_1–3 (somebody small blows as hard as they can), pust_alle (ten at once), plip_1–4 (a drop on a hat, tuned), paraply (an umbrella goes up), skypuf (somebody falls into a cloud), bum_1–3 (a very large drum, close by), bum_fjern (the same one from the other side of the island), bum_finger_1–2 (one finger, very softly), bum_kaempe (somebody much larger answers from under the hill), svamp (a toadstool to jump on, tuned: D4), klap_1–3 (hands), stamp_1–2 (boots), gab (the yawn itself, as large as a duvet), gaab_1..4 (it is catching: four children), klokke (the bell in the dream; it is a D, and everything else is played faster or slower), hane (somewhere behind the bakery it is morning)
- **World**: hatch_open, hatch_close, rug, door_creak, bell, windmill_loop, lighthouse_on, swing_1..2, knock, gate_open, gate_shut, mail_open, mail_close, mail_flag (tik-tik-tik, pling: there is post), mail_plop (a parcel that was too big), gate_stone, moonstone, lantern, stream_loop, waterfall_loop, fire_loop, snow_poof, snowball_throw, snowball_hit, leaves_1..3, apple, tree_shake (two hands on a trunk, and all the leaves), bite_1..3 (crisp), squish_1..2 (ripe), spit (a cherry stone, as far as it will go), conch, flag_loop, train_toy, firework_up, firework_burst_1..3, sleigh_bells

## Voices

`tools/voice/make.py` turns every line in `src/content/lines.js` into speech, listens to it with Whisper, takes the best of up to
four attempts, treats it so that it fits whoever says it, and writes the MP3 together with the time of every word and a curve for the
mouth. Two machines speak:

- **The first cast** (Mormor, Muffin, the seven friends, Hr. Grå, Holger, the child …) speaks with ElevenLabs.
- **The monster catchers and the monsters they find** speak with VoxCPM2 (`tools/voice/vox.py`), which is free and runs on an ordinary
  computer without a graphics card. Each voice is a clip in `tools/voice/cast/` that the model made up from a few words ("a girl of nine,
  brave, a little hoarse"). Nobody has lent their voice to it. The twins share one.

Whoever is `alle` is a crowd: each of them says the line alone, and then the words are laid on top of each other on a beat (`BEAT`), a few
thousandths of a second apart. "Walkie-talkie" in the direction of a line makes it thin and gives it a click at both ends. A line never holds the
name of the child, because the child may be called something else.
