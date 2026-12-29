# The trailer of Pote & Magi, as code

Two and a half minutes of film, made of nothing but the game: every picture is drawn by the game's own engine, the voices and
the effects are the ones in `public/audio/`, and the music (`tools/audio/music/tracks/trailer.py`) is written to fit the cuts,
to the picture. Nothing in it is painted over or faked, but nobody could play it exactly like that either: the scenes are staged,
the way one stages a scene for a film.

```sh
npm ci && pip install numpy scipy pillow       # and ffmpeg
TRAILER=/some/big/disk node tools/trailer/make.mjs
```

`make.mjs` does everything that has not been done yet and ends with `pote-og-magi.mp4` (1920 × 1080, 30 pictures a second).
Filming is the slow part. Without a graphics card it is about four seconds a picture, and there are 4300 of them.
The music needs the sample orchestra, see `tools/audio/music/README.md`.

| | |
|---|---|
| `edit.py` | **the film**: which pictures of which shot are seen when, and where each piece of music begins. Everything else reads this |
| `shots/` | the scenes. Each file stages one or more clips: who stands where, what they do on which picture, what the camera does |
| `lib.js`, `rig.js` | the words the scenes are written in (`here`, `paint`, `F.look`, `F.roll` …), and the clockwork: one call, one picture |
| `film.mjs` | the camera. `film.mjs b2 --look 6` gives a small contact sheet in about a minute, for trying things out |
| `cards.mjs`, `titles.html` | what is written in the picture and when, and how the letters and the paint behind them move |
| `comp.py` | cuts, light, fades and words, put together. `comp.py x.jpg 0 900 --sheet 25 8` for a contact sheet of the first half minute |
| `mix.py` | the sound: what the game played by itself in each shot (`logs.py` lists it), the storyteller, what a cutting room adds, the score, and who steps back when somebody speaks. It tells which voices stand out least (9 dB above the rest is good); `make.mjs --sound` puts a new mix under the film without touching the pictures |
| `sound.py` | the mixing table itself: left and right, rooms, faders, and a master at −14 LUFS |
| `hear.py` | a speech recogniser (faster-whisper) listens to the finished sound and writes down what it understands of every line |

A few things that are good to know:

- **Time stands still between the pictures.** The game's clock moves by exactly 1/30 s for each picture, and `Math.random` is
  seeded, so the same scene looks the same tomorrow.
- **The effects are written down, not recorded.** While filming, the game notes which sound it would have played, how loud, from
  which side and in which room (`*.sound.json`). That is why the sound fits the picture without anybody having placed it by hand.
- **Two secrets are only hinted at**: what the hill is, and who the dragon used to know. Keep it that way in a new version.
- The child in the film is called Alma, but the name is never said or shown: every player gives the child a name of their own.
