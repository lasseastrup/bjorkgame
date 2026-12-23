# The score of Pote & Magi, as code

Everything the game plays from `public/audio/music/` is composed in `tracks/`, played by the little
sample orchestra in `engine/`, mixed in a synthetic concert hall and encoded by `render.py`.
What the music is about and what every track is for: `docs/AUDIO.md`.

## Rendering

```sh
git clone --depth 1 https://github.com/sgossner/VSCO-2-CE           # the orchestra, about 3 GB
python -m venv venv && . venv/bin/activate
pip install numpy scipy soundfile numba matplotlib                  # and ffmpeg with libmp3lame

export VSCO_DIR=/path/to/VSCO-2-CE                                   # where the samples are
export MUSIC_CACHE=/path/to/some/disk                                # prepared samples (about 8 GB), mixes, reports
python render.py title                                               # one track
python render.py explore                                             # a group: explore, cellar, play, stings
python render.py all                                                 # everything
python render.py flight --check                                      # only proof-read the score
python render.py flight --encode                                     # only make the mp3 again
python render.py --verify                                            # measure the finished files
```

`MUSIC_OUT` sends the files somewhere other than `public/audio/music`. The first render of a track is
slow because its samples are being prepared; after that a minute of full orchestra takes about a
minute and 1.3 GB of memory.
Every render is reproducible: the "human" imprecision comes from random generators seeded by track and part.

A render prints what was measured: clashes in the score, balance between the parts, how far the tune
stands out, tuning of the solo parts against the score, loudness, true peak, loop seam, silence, and
whether the finished file really plays the score (its harmonies are compared with the notes in all
twelve transpositions). It draws `report/<track>.png` (waveform, level, spectrogram) and
`report/<track>_roll.png` (piano roll) in the cache folder.

## Where things are

| | |
| --- | --- |
| `tracks/tune.py` | Farvesangen, its harmonies, the call of colour, Hr. Grå's four notes |
| `tracks/*.py` | one module per track or group; `score()` returns a `Piece` |
| `engine/score.py` | pieces, parts and the compact notation (`"@mf D5:1 E5 F#5 \| A5:2 F#5:1 \|"`) |
| `engine/arrange.py` | arranger's helpers: pads with voice leading, arpeggios, runs, glissandi |
| `engine/patches.py`, `library.py`, `pitch.py` | which recordings make up which instrument |
| `pitchmap.json` | the measured pitch of 2149 recordings (file names are an octave off in most folders, single notes up to 44 cents; 85 without a trustworthy pitch are not used); `render.py --measure` makes it again |
| `engine/perform.py`, `sampler.py` | the players: legato, re-bowing, phrasing, round robins, timing |
| `engine/space.py` | seating plan, early reflections, the hall |
| `engine/mix.py`, `render.py` | balance, equaliser, bus compressor, limiter, encoding, manifest |
| `engine/lint.py`, `verify.py` | the ears: proof-reading and measuring |

## Conventions of the files

- Loops are `[last 0.5 s][loop][first 0.5 s]`, reverb tails wrapped round. Play from
  `loopStart = 0.25 s + offset` to `loopStart + loop`; `loop` is in the manifest.
- One-shots have `loop: null` and `pad: 0`. Markers are seconds into the file.
- Loops are mastered to −18 LUFS (`explore_pencil` and `night` a little below, they are quiet places),
  one-shots to −16 LUFS, true peak below −1.5 dBTP.
- `explore_*` and `solo_*` have the same length and may be mixed freely; so may `cellar_*`. The mono
  stems are mastered quieter than a full track, at the level where they belong in the group.
- `sneeze_build` stops dead and ends with 0.6 s of digital silence, on purpose.

## Credits

Composed, orchestrated and programmed for this game by Claude.

Orchestra: **VSCO 2 Community Edition** by Versilian Studios / Sam Gossner and Ivy Audio / Simon Dalzell,
sample cutting by Elan Hickler (Soundemote). Released as CC0 1.0; the makers ask to be credited, and they
deserve it: <http://vis.versilstudios.net/vsco-community.html>, <https://github.com/sgossner/VSCO-2-CE>
