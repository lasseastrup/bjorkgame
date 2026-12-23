# Sound effects

Every effect in the game is made here, in Python: 237 recipes, no hand editing. The list of ids comes from
[docs/AUDIO.md](../../../docs/AUDIO.md); the result is `public/audio/sfx/*.mp3` and `manifest.json`.

```bash
pip install numpy scipy soundfile numba pillow matplotlib      # and ffmpeg with libmp3lame
export VSCO_DIR=/path/to/vsco-2-ce                             # the recorded raw material, see Credits
python render.py step_grass_1        # one sound
python render.py 'prut_*' monsters   # patterns and groups
python render.py all -j 2            # everything
python check.py all --quiet          # measure the MP3 files; prints only what is wrong
python sheet.py out.png holger       # spectrograms, for the eyes
```

Rendering is repeatable: every sound draws its random numbers from its own name. Change a recipe and only that
sound changes.

## Where things are

| | |
|---|---|
| `recipes/` | one file per group in the list, one function per sound |
| `kit/things.py` | struck wood, stone, metal, rubber; grains, stick-slip, wind, whooshes, booms |
| `kit/water.py` | bubbles that ring at the pitch their size gives them, drops, splashes, streams |
| `kit/voice.py` | glottis and mouth: every creature, from Muffin to Holger |
| `kit/prut.py` | the science of farts |
| `kit/space.py` | rooms, forests, a valley |
| `kit/samples.py` | the recorded instruments |
| `kit/master.py` | loudness, limiter, loop padding, MP3 |

## The idea

**Colour is round, grey is square.** Things that belong to the island are wet, soft and tuned to D major (the key
of the music); stardust climbs the pentatonic scale, and the blackbird `bird_a` sings the call of colour, D E F# A.
Everything Hr. Grå's machines say is square, dry and nasal, on his own four notes A F E D.

A sound is built from a transient, a body, a tail and a little air. Numbered variations are played anew with other
sizes, timings and gestures, not pitched copies.

A tablet cannot play 40 Hz. Whatever is deep here also has a body between 100 and 500 Hz that makes the same movement.

## Delivery

Mono MP3 at 96 kbps, 44.1 kHz; loops 72; ambiences and the waterfall in stereo at 80; `color_wave`, `sneeze_blast` and
`machine_break` get 128.
Sounds begin within 4 ms and end in true silence.

Loudness (loudest 400 ms, or the whole loop) by category: UI −20 LUFS, foley −22, magic −17, voices −18,
ambience −28, huge −14, true peak below −1 dB. Some recipes shift this with `offset`, because a grasshopper should not
be as loud as a dog.

Loops are delivered as `[last 0.5 s][loop][first 0.5 s]`. `loop` in the manifest is the length of the loop itself, so
play with `loopStart = 0.25`, `loopEnd = 0.25 + loop`. `duration` is the whole file.

The songbirds are Danish: a blackbird, b great tit, c chaffinch, d skylark, e robin, f thrush nightingale.

## Judging sounds without ears

`listen.py --test` lets two neural networks listen: one names what it hears (AST, trained on AudioSet), the other says
how well a sound fits a description (CLAP). `expect.py` holds the description for each id. Some recipes contain
oddly exact numbers: they were found by an evolutionary search with these two as judges. The networks are a
development tool, and nothing from them is in the game. To use them, put `ast/` and `clap/` (ONNX exports of
`MIT/ast-finetuned-audioset-10-10-0.4593` and `laion/clap-htsat-unfused`) in a folder and set `EARS_DIR`.

## Credits

Everything is synthesised, except for these recordings, which are layered, bent and filtered into some of the
sounds:

**VSCO 2: Community Edition** 1.1.0 by Versilian Studios / Sam Gossner, with recordings by Simon Dalzell (Ivy Audio)
and sample cutting by Elan Hickler (Soundemote). Public domain, CC0 1.0.
<http://vis.versilstudios.net/vsco-community.html>

| Recording | Heard in |
|---|---|
| Glockenspiel, harp, marimba | stardust, stars, bells, everything that sparkles |
| Violin section, cello section, French horn, tuba, tenor trombone | swells under colour, Holger, the machine's horn, the conch |
| Old trombone, lip buzz without instrument | the farts, all of them |
| Bass drum, muted bass drum, bongos | big landings, booms, super-run |
| Brake drum, sheet metal hits, flexatones, vibraslap | the machine falling apart, the presses in `factory_loop` |
| Chain grinding round a wheel | `factory_loop` |
| Sleigh bells | `sleigh_bells` |
| Brick scraped over brick | `gate_stone`, `earth_crack`, `giant_rise` |
| Güiro, a notched gourd scraped with a stick, played at half speed | everything that creaks: `door_creak`, `hatch_open`, `swing_1..2`, `windmill_loop` |
| Bubbles in water | `stream_loop` |
